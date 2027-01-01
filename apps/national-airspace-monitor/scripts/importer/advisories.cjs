'use strict';
// Normalizes collected ATCSCC advisory lists into trimmed advisory records. Input shape (the collector's
// output): { label, source, days: [{ date, crawled, items: [{ n, ctl, date, title, send, full, eff, sig, msg, raw, failed }] }],
// mostRecent }. The advisory text is kept verbatim (msg from the detail page, else the list-page text in raw).
const { sendTime, sha256, iso, ms, DAY_MS } = require('../../src/util.cjs');

const ADV_SOURCE_URL = 'https://www.fly.faa.gov/adv/advADB.jsp';
const ARTCC = /^Z[A-Z]{2}$/, CANADIAN_FIR = /^CZ[A-Z]$/;
// XXX is the placeholder facility of a hotline notice ("XXX/XXX"); SKI is the "SKI COUNTRY" pseudo element of ZDV.
const NOT_AIRPORT = new Set(['DCC', 'PCT', 'SCT', 'NCT', 'ALL', 'FCA', 'APT', 'AND', 'THE', 'GDP', 'AFP', 'CNX', 'RWY', 'XXX', 'SKI']);
// FAA location identifier for an airport token: three letters, or a four-letter ICAO code with the K (US) or
// CY (Canada) prefix removed so it matches the status feed's identifiers. ARTCCs, FIRs, TRACONs and pseudo
// elements are not airports.
function airportCode(token) {
  const t = String(token || '').trim().toUpperCase();
  if (/^CY[A-Z]{2}$/.test(t)) return t.slice(1);
  if (/^K[A-Z]{3}$/.test(t)) return t.slice(1);
  if (!/^[A-Z]{3}$/.test(t) || ARTCC.test(t) || CANADIAN_FIR.test(t) || NOT_AIRPORT.has(t)) return null;
  return t;
}
function classify(title) {
  const t = title.toUpperCase();
  if (/^OPERATIONS PLAN/.test(t)) return { type: 'operations_plan', action: 'info' };
  if (/AIRSPACE FLOW PROGRAM/.test(t)) return { type: 'airspace_flow_program', action: /CNX/.test(t) ? 'cancel' : /PROPOSED/.test(t) ? 'proposed' : 'issue' };
  if (/GROUND DELAY PROGRAM|CDM COMPRESSION/.test(t)) return { type: 'ground_delay_program', action: /CNX/.test(t) ? 'cancel' : /PROPOSED/.test(t) ? 'proposed' : /COMPRESSION/.test(t) ? 'revision' : 'issue' };
  if (/GROUND STOP|GS CNX/.test(t)) return { type: 'ground_stop', action: /CNX|CANCELLATION/.test(t) ? 'cancel' : 'issue' };
  if (/REROUTE|ROUTE|_RQD|CDRS?\b|CDRS?_|SWAP|CAPPING|TUNNELING|NRP|NATOTS|FCA RQD/.test(t)) return { type: 'route', action: /CANCEL/.test(t) ? 'cancel' : 'issue' };
  if (/\b(ARRIVAL|DEPARTURE|SCHEDULING) DELAYS\b|ARRIVAL AND SCHEDULING DELAYS/.test(t)) return { type: 'general', action: /CNX/.test(t) ? 'cancel' : 'issue', subtype: 'airport_delay' };
  return { type: 'general', action: 'info' };
}
// Airports an advisory is about: the CDM control element of type APT, the destination airports of a ground
// stop, airport codes in the facility field and the airport codes that open a delay title.
function airportsOf(item, text) {
  const out = new Set();
  const ctl = /CTL ELEMENT: (\S+) ELEMENT TYPE: APT/.exec(text);
  if (ctl && airportCode(ctl[1])) out.add(airportCode(ctl[1]));
  const dest = /DESTINATION AIRPORT: ((?:[A-Z]{3,4}[ ,]+)+?)(?=[A-Z ]*:|RELEASED|FACILITIES)/.exec(text + ' ');
  if (dest) for (const tok of dest[1].split(/[ ,]+/)) if (airportCode(tok)) out.add(airportCode(tok));
  for (const tok of String(item.ctl || '').split('/')) if (airportCode(tok)) out.add(airportCode(tok));
  for (const code of delayTitleAirports(item.title)) out.add(code);
  return [...out].sort();
}
// "SFO AIRPORT ARRIVAL DELAYS", "IAH/HOU AIRPORT ARRIVAL DELAYS", "PSP, TRM AND UDD AIRPORT ARRIVAL DELAYS".
// Regional titles ("NORTH EAST AIRPORTS ...", "EWR SATELLITE AIRPORTS ...") name no single airport.
function delayTitleAirports(title) {
  const m = /^((?:[A-Z]{3})(?:(?:\s*[,/]\s*|\s+AND\s+)[A-Z]{3})*) AIRPORTS? (?:ARRIVAL AND SCHEDULING|ARRIVAL|DEPARTURE|SCHEDULING) DELAYS(?: CNX)?\s*$/.exec(String(title || '').trim().toUpperCase());
  if (!m) return [];
  return m[1].split(/\s*[,/]\s*|\s+AND\s+/).map(airportCode).filter(Boolean);
}
function facilitiesOf(item, text) {
  const out = new Set();
  for (const tok of String(item.ctl || '').split('/')) if (ARTCC.test(tok)) out.add(tok);
  const c = /CONSTRAINED FACILITIES: ((?:Z[A-Z]{2}[ ,/]*)+)/.exec(text);
  if (c) for (const tok of c[1].split(/[ ,/]+/)) if (ARTCC.test(tok)) out.add(tok);
  return [...out].sort();
}
function advisoryDate(item, day) {
  const m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(item.date || '');
  if (m) return `20${m[3]}-${m[1]}-${m[2]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(item.date || '')) return item.date;
  return day.date;
}
// "2026-12-06 about 10:01 UTC" or "2026-12-06T1711Z" -> RFC 3339 and a precision label.
function captureTime(text) {
  let m = /^(\d{4}-\d{2}-\d{2}) (about )?(\d{2}):(\d{2}) UTC$/.exec(String(text || '').trim());
  if (m) return { at: `${m[1]}T${m[3]}:${m[4]}:00Z`, precision: m[2] ? 'approximate' : 'minute' };
  m = /^(\d{4}-\d{2}-\d{2})T(\d{2})(\d{2})Z$/.exec(String(text || '').trim());
  if (m) return { at: `${m[1]}T${m[2]}:${m[3]}:00Z`, precision: 'minute' };
  return null;
}
// "061711-070030" (ddhhmm-ddhhmm, UTC) relative to the advisory's send time.
function effective(eff, ref) {
  const m = /^(\d{2})(\d{4})-(\d{2})(\d{4})$/.exec(eff || '');
  if (!m) return null;
  const { dayTime } = require('../../src/util.cjs');
  const start = dayTime(ref, m[1], m[2]); let end = start ? dayTime(start, m[3], m[4]) : null;
  if (end && ms(end) < ms(start)) end = iso(ms(end) + DAY_MS);
  return start ? { start, end } : null;
}

function normalizeFile(file, json, warnings) {
  if (!Array.isArray(json.days)) throw Error(`${file}: not an advisory list (no days array).`);
  if (json.label && json.label !== 'REAL') throw Error(`${file}: label is ${json.label}; only REAL collections are imported (generated records come from the generator).`);
  const out = [];
  const take = (raw, day, dayCapture) => {
    // A record without list fields (the "mostRecent" capture) takes facility and title from its header line.
    const h = /^(?:ATCSCC ADVZY \d{1,3} )?(\S+) \d{2}\/\d{2}\/\d{4} (.+)$/.exec(raw.full || '');
    const item = { ...raw, ctl: raw.ctl ?? (h ? h[1] : ''), title: raw.title ?? (h ? h[2] : '') };
    if (!item.title) { warnings.push(`${file}: advisory ${day.date} ${item.n} has no title; skipped.`); return; }
    if (item.failed) { warnings.push(`${file}: advisory ${day.date} ${item.n} failed to load at capture; skipped.`); return; }
    const text = item.msg ?? item.raw;
    if (!text) { warnings.push(`${file}: advisory ${day.date} ${item.n} has no text; skipped.`); return; }
    const issued = sendTime(item.send) || (item.sig ? sendTime(item.sig.replace(/^(\d{2})\/(\d{2})\/(\d{2})/, '$2/$3/$1')) : null);
    if (!issued) { warnings.push(`${file}: advisory ${day.date} ${item.n} has no send time; skipped.`); return; }
    const date = advisoryDate(item, day), n = String(item.n).padStart(3, '0');
    const cap = captureTime(item.captured) || dayCapture;
    const cls = classify(item.title);
    out.push({
      advisory_id: `nam-adv-${date.replace(/-/g, '')}-${n}`, number: n, date, facility: item.ctl || '', header: item.full || '', title: item.title,
      type: cls.type, action: cls.action, subtype: cls.subtype || null, issued_at: issued,
      effective: effective(item.eff, issued), signature: item.sig || null,
      text, text_capture: item.msg ? 'detail_page' : 'list_page',
      airports: airportsOf(item, text), facilities: facilitiesOf(item, text),
      links: { replaces: [], cancels: [] },
      provenance: { kind: 'real', source_id: null, source_url: ADV_SOURCE_URL, source_note: json.source || null, captured_at: cap ? cap.at : null,
        capture_time_precision: cap ? cap.precision : 'unknown', record_sha256: sha256(JSON.stringify(raw)), issued_at_basis: sendTime(item.send) ? 'send_time' : 'signature' }
    });
  };
  for (const day of json.days) {
    const dayCapture = captureTime(day.crawled);
    for (const item of day.items || []) take(item, day, dayCapture);
  }
  if (json.mostRecent && json.mostRecent.n) take(json.mostRecent, { date: json.mostRecent.date }, captureTime(json.mostRecent.captured));
  return out;
}
// The final collection's advisory records, one JSON object per line (advisories-deduped.jsonl): { date, n, ctl, title,
// full, eff, send, sig, msg, source, source_url, captured_at, provenance, raw_file, sha256[, parse_error] }, read from
// the detail page of each advisory. The collector split the page text at a line of its own choosing, so the title
// field runs on past the advisory title: the title is the text before the page's "MESSAGE:" or "RAW TEXT:" label and
// the advisory text is everything after it, with the page footer removed. Route and plan pages ("RAW TEXT") carry no
// send time field; their time comes from the signature line at the end of the text ("041635-041859 26/12/04 16:35
// DCCOPS.x") where the page has one, else from another capture of the same advisory or, last, from the advisory
// numbered after it (inferIssued). The collector's page to text conversion drops everything from a "<" to the next
// ">" (the route segment markers ">FIX FIX<" and what follows them), so a text that still holds a ">" is incomplete;
// an earlier capture of the same advisory is preferred over it (merge).
const PAGE_FOOTER = ' FAA.gov Home | Privacy Policy';
const PAGE_LABEL = / (MESSAGE|RAW TEXT):(?: |$)/;
const SIGNATURE_LINE = /(\d{6}-\d{6}) (\d{2})\/(\d{2})\/(\d{2}) (\d{2}:\d{2})(?: \S+)?\s*$/;
const INCOMPLETE_NOTE = 'The collector\'s page to text conversion dropped the spans from "<" to the next ">" (route segment markers); this text is incomplete.';
const baseName = f => String(f || '').split(/[\\/]/).pop() || null;
function normalizeJsonl(file, text, warnings) {
  const out = [], skipped = { parse_error: [], no_text: [], bad_line: 0 };
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    let raw;
    try { raw = JSON.parse(line); } catch { skipped.bad_line++; return; }
    if (raw.label && raw.label !== 'REAL') throw Error(`${file}: line ${i + 1} is labelled ${raw.label}; only REAL collections are imported.`);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : null, n = raw.n === undefined || raw.n === null ? null : String(raw.n).padStart(3, '0');
    if (!date || !n) { skipped.bad_line++; return; }
    const id = `nam-adv-${date.replace(/-/g, '')}-${n}`;
    if (raw.parse_error || !raw.title) { skipped.parse_error.push(id); return; }
    let page = raw.title + (raw.msg ? ' ' + raw.msg : '');
    const foot = page.indexOf(PAGE_FOOTER);
    if (foot >= 0) page = page.slice(0, foot);
    const label = PAGE_LABEL.exec(page);
    const title = (label ? page.slice(0, label.index) : page).trim();
    const body = label ? page.slice(label.index + label[0].length).trim() : String(raw.msg || '').trim();
    if (!body || body === 'No message.') { skipped.no_text.push(id); return; }
    const full = String(raw.full || '');
    const header = full.endsWith(raw.title) ? (full.slice(0, full.length - raw.title.length) + title).trim() : `ATCSCC ADVZY ${n} ${raw.ctl || ''} ${date.slice(5, 7)}/${date.slice(8, 10)}/${date.slice(0, 4)} ${title}`.replace(/\s+/g, ' ');
    const sigLine = label && label[1] === 'RAW TEXT' ? SIGNATURE_LINE.exec(body) : null;
    const signature = raw.sig || (sigLine ? `${sigLine[2]}/${sigLine[3]}/${sigLine[4]} ${sigLine[5]}` : null);
    const issued = sendTime(raw.send) || (signature ? sendTime(signature.replace(/^(\d{2})\/(\d{2})\/(\d{2})/, '$2/$3/$1')) : null);
    const eff = raw.eff || (sigLine ? sigLine[1] : null);
    const cls = classify(title);
    const item = { ctl: raw.ctl || '', title };
    const complete = !body.includes('>');
    out.push({
      advisory_id: id, number: n, date, facility: raw.ctl || '', header, title,
      type: cls.type, action: cls.action, subtype: cls.subtype || null, issued_at: issued,
      effective: issued ? effective(eff, issued) : null, signature,
      text: body, text_capture: 'detail_page',
      airports: airportsOf(item, body), facilities: facilitiesOf(item, body),
      links: { replaces: [], cancels: [] },
      provenance: { kind: 'real', source_id: null, source_url: raw.source_url || ADV_SOURCE_URL, source_note: raw.source || null, captured_at: raw.captured_at || null,
        capture_time_precision: raw.captured_at ? 'second' : 'unknown', record_sha256: sha256(line), raw_sha256: raw.sha256 || null, raw_file_name: baseName(raw.raw_file),
        issued_at_basis: raw.send ? 'send_time' : raw.sig ? 'signature' : sigLine ? 'signature_line_in_text' : null, text_complete: complete, ...(complete ? {} : { text_note: INCOMPLETE_NOTE }),
        _eff: eff }
    });
  });
  if (skipped.parse_error.length) warnings.push(`${file}: ${skipped.parse_error.length} records have no advisory on the saved page (collector parse_error "header not found"; the page reads "NO Advisory."); not imported: ${skipped.parse_error.join(', ')}.`);
  if (skipped.no_text.length) warnings.push(`${file}: ${skipped.no_text.length} records have no advisory text (the page reads "No message."); not imported unless another capture has the text: ${skipped.no_text.join(', ')}.`);
  if (skipped.bad_line) warnings.push(`${file}: ${skipped.bad_line} lines are not advisory records; skipped.`);
  return { records: out, skipped };
}

// One record per advisory ID. A repeat with the same text is the same record seen twice (the earliest capture
// is kept); a repeat with different text keeps, in order: a complete text over an incomplete one, the detail-page
// text over the list-page text, text that keeps its line breaks, then the later capture. A kept record without a
// send time takes the send time, effective time and signature of the other capture.
function merge(records, warnings) {
  const byId = new Map();
  const complete = x => (x.provenance.text_complete === false ? 0 : 1);
  const takeTime = (keep, other) => {
    if (keep.issued_at || !other.issued_at) return keep;
    return { ...keep, issued_at: other.issued_at, effective: other.effective, signature: other.signature, provenance: { ...keep.provenance, issued_at_basis: 'other_capture', issued_at_from: other.provenance.source_id } };
  };
  for (const r of records) {
    const prior = byId.get(r.advisory_id);
    if (!prior) { byId.set(r.advisory_id, r); continue; }
    if (prior.text === r.text) { const keep = (r.provenance.captured_at || '') < (prior.provenance.captured_at || '') ? r : prior; byId.set(r.advisory_id, takeTime(keep, keep === r ? prior : r)); continue; }
    const rank = x => [complete(x), x.text_capture === 'detail_page' ? 1 : 0, x.text.includes('\n') ? 1 : 0, ms(x.provenance.captured_at) || 0];
    const better = (x, y) => { const a = rank(x), b = rank(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
    const keep = better(r, prior) ? r : prior, other = keep === r ? prior : r;
    warnings.push(`advisory ${r.advisory_id} captured with different texts; kept the ${keep.text_capture === 'detail_page' ? 'detail-page' : 'list-page'} capture of ${keep.provenance.captured_at}${keep.text.includes('\n') ? ' (line breaks kept)' : ''}${complete(other) ? '' : ' over an incomplete text'}.`);
    byId.set(r.advisory_id, takeTime(keep, other));
  }
  const all = [...byId.values()];
  inferIssued(all, warnings);
  for (const r of all) { if (r.provenance._eff !== undefined) { if (!r.effective && r.issued_at) r.effective = effective(r.provenance._eff, r.issued_at); delete r.provenance._eff; } }
  return all.filter(r => r.issued_at).sort((a, b) => a.issued_at.localeCompare(b.issued_at) || a.advisory_id.localeCompare(b.advisory_id));
}
// Advisories are numbered in order of issue within a UTC day. A record with no send time in any capture takes the
// send time of the next numbered advisory of its day (or of the first advisory of the next day) that has one: the
// latest time it can have been issued, so it is never shown before it existed. issued_at_bounds gives the send time
// of the advisory numbered before it as the earliest possible time.
function inferIssued(records, warnings) {
  const timed = records.filter(r => r.issued_at).sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));
  const key = r => r.date + '-' + r.number;
  let inferred = 0, none = [];
  for (const r of records) {
    if (r.issued_at) continue;
    const k = key(r);
    const next = timed.find(x => key(x) > k), prev = [...timed].reverse().find(x => key(x) < k);
    if (!next || (prev && next.issued_at < prev.issued_at)) { none.push(r.advisory_id); continue; }
    r.issued_at = next.issued_at;
    r.provenance = { ...r.provenance, issued_at_basis: 'next_numbered_advisory', issued_at_bounds: { after: prev ? prev.issued_at : null, before: next.issued_at, from_advisories: [prev ? prev.advisory_id : null, next.advisory_id] } };
    inferred++;
  }
  if (inferred) warnings.push(`${inferred} advisories have no send time in any capture (route and plan pages without a signature line); each takes the send time of the next numbered advisory (provenance.issued_at_basis next_numbered_advisory, with the bounds).`);
  if (none.length) warnings.push(`${none.length} advisories have no send time and no later advisory to bound it; not imported: ${none.join(', ')}.`);
}
// Text references: "REPLACES ADVZY 028", "REPLACES ADVZY 029 AND ADVZY 031", "CANCELS ADVZY 012",
// "THIS ADVISORY CANCELS ADVISORY#39", and reroute cancellations that name the FCA they cancel.
function link(records) {
  const byId = new Map(records.map(r => [r.advisory_id, r]));
  const ref = (r, n) => {
    const num = String(n).padStart(3, '0');
    // A number above the advisory's own number refers to the previous day's list.
    let date = r.date;
    if (Number(num) >= Number(r.number)) date = iso(ms(r.date + 'T00:00:00Z') - DAY_MS).slice(0, 10);
    const id = `nam-adv-${date.replace(/-/g, '')}-${num}`;
    return byId.has(id) ? id : null;
  };
  for (const r of records) {
    const t = r.text;
    for (const m of t.matchAll(/REPLACES (?:ATCSCC )?(?:ADVZY|ADZY|ADVISORY) ?#?(\d{1,3})((?:,? AND (?:ADVZY|ADZY|ADVISORY) ?#?\d{1,3})*)/g)) {
      for (const n of [m[1], ...[...(m[2] || '').matchAll(/(\d{1,3})/g)].map(x => x[1])]) { const id = ref(r, n); if (id && !r.links.replaces.includes(id)) r.links.replaces.push(id); }
    }
    for (const m of t.matchAll(/CANCELS (?:ATCSCC )?(?:ADVZY|ADZY|ADVISORY) ?#?(\d{1,3})/g)) { const id = ref(r, m[1]); if (id && !r.links.cancels.includes(id)) r.links.cancels.push(id); }
    if (r.type === 'route' && r.action === 'cancel') {
      const fca = /(FCA\d{3}:\S+) HAS BEEN CANCELLED/.exec(t);
      if (fca) {
        const target = records.filter(x => x !== r && x.issued_at <= r.issued_at && x.action !== 'cancel' && (x.title.includes(fca[1]) || x.header.includes(fca[1]))).at(-1);
        if (target && !r.links.cancels.includes(target.advisory_id)) r.links.cancels.push(target.advisory_id);
      }
    }
  }
}
module.exports = { normalizeFile, normalizeJsonl, merge, inferIssued, link, classify, airportCode, delayTitleAirports, captureTime, ADV_SOURCE_URL };
