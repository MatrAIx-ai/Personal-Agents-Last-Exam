'use strict';
// Normalizes collected ATCSCC advisory lists into trimmed advisory records. Input shape (the collector's
// output): { label, source, days: [{ date, crawled, items: [{ n, ctl, date, title, send, full, eff, sig, msg, raw, failed }] }],
// mostRecent }. The advisory text is kept verbatim (msg from the detail page, else the list-page text in raw).
const { sendTime, sha256, iso, ms, DAY_MS } = require('../../src/util.cjs');

const ADV_SOURCE_URL = 'https://www.fly.faa.gov/adv/advADB.jsp';
const ARTCC = /^Z[A-Z]{2}$/, CANADIAN_FIR = /^CZ[A-Z]$/;
const NOT_AIRPORT = new Set(['DCC', 'PCT', 'SCT', 'NCT', 'ALL', 'FCA', 'APT', 'AND', 'THE', 'GDP', 'AFP', 'CNX', 'RWY']);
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
        capture_time_precision: cap ? cap.precision : 'unknown', record_sha256: sha256(JSON.stringify(raw)) }
    });
  };
  for (const day of json.days) {
    const dayCapture = captureTime(day.crawled);
    for (const item of day.items || []) take(item, day, dayCapture);
  }
  if (json.mostRecent && json.mostRecent.n) take(json.mostRecent, { date: json.mostRecent.date }, captureTime(json.mostRecent.captured));
  return out;
}
// One record per advisory ID. A repeat with the same text is the same record seen twice (the earliest capture
// is kept); a repeat with different text keeps the detail-page text over the list-page text, then the later capture.
function merge(records, warnings) {
  const byId = new Map();
  for (const r of records) {
    const prior = byId.get(r.advisory_id);
    if (!prior) { byId.set(r.advisory_id, r); continue; }
    if (prior.text === r.text) { if ((r.provenance.captured_at || '') < (prior.provenance.captured_at || '')) byId.set(r.advisory_id, r); continue; }
    // Preference: detail-page text, then text that keeps its line breaks (the original format), then the later capture.
    const rank = x => [x.text_capture === 'detail_page' ? 1 : 0, x.text.includes('\n') ? 1 : 0, ms(x.provenance.captured_at) || 0];
    const better = (x, y) => { const a = rank(x), b = rank(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
    const keep = better(r, prior) ? r : prior;
    warnings.push(`advisory ${r.advisory_id} captured with different texts; kept the ${keep.text_capture === 'detail_page' ? 'detail-page' : 'list-page'} capture of ${keep.provenance.captured_at}${keep.text.includes('\n') ? ' (line breaks kept)' : ''}.`);
    byId.set(r.advisory_id, keep);
  }
  return [...byId.values()].sort((a, b) => a.issued_at.localeCompare(b.issued_at) || a.advisory_id.localeCompare(b.advisory_id));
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
module.exports = { normalizeFile, merge, link, classify, airportCode, delayTitleAirports, captureTime, ADV_SOURCE_URL };
