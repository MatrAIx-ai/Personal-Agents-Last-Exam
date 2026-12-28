'use strict';
// Derives airport event records, planned events and the airport catalog from advisories and status captures.
// Rules (also in dataset/README.md):
// - Programs (ground stops, ground delay programs, airspace flow programs) come from the issuing advisory. A later
//   issuing advisory for the same element, kind and scope whose period starts no later than the program's current
//   end is a revision (extension or update); a cancellation advisory ends the latest program of that element, kind
//   and scope at its cancel time. Generated advisories never revise or cancel a real program and the reverse.
// - Status captures add observations to the program their advisory reference (or element and time) names. Entries
//   no advisory explains become events of their own: consecutive captures that list the same entry form one event,
//   from the first capture that lists it to the first later capture that does not; after the last capture (or a gap
//   of more than 60 minutes between captures) the end is the last capture plus 30 minutes (end_basis says which).
// - Closures come from the NOTAM the capture carries: the window is the NOTAM validity, the reason text is kept
//   verbatim and the scope is read from the NOTAM wording (full closure or a partial one).
// - Event IDs: <prefix>-<element>-<UTC date of start, yyyymmdd>-<k>, k counting from 1 in order of start time for
//   the same prefix, element and date. Prefixes: gs, gdp, afp, cl, dly, dice.
const { iso, ms, MIN, HOUR, DAY_MS, period, compact, utcDate } = require('../../src/util.cjs');
const { airportCode, delayTitleAirports } = require('./advisories.cjs');
const { notamWindow } = require('./snapshots.cjs');

const PREFIX = { ground_stop: 'gs', ground_delay_program: 'gdp', airspace_flow_program: 'afp', closure: 'cl', delay: 'dly', deicing: 'dice' };
const RUN_GAP = 60 * MIN, AFTER_LAST = 30 * MIN;
const grab = (text, re) => { const m = re.exec(text); return m ? m[1].trim() : null; };
const int = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

// ---------------------------------------------------------------- scopes
// Who a program or closure applies to. Only "full" applies to every scheduled airline flight; trip matching
// (src/matching.cjs) uses applies_to_scheduled_airline.
function programScope(adv) {
  const t = adv.title.toUpperCase();
  const subs = /\b([A-Z]{3}) SUBS?\b(?: ONLY)?/.exec(t);
  if (subs) return { code: 'carrier_subset', qualifier: subs[0], applies_to_scheduled_airline: false, carrier: subs[1] };
  const cat = /\bCAT (I{1,3})\b/.exec(t);
  if (cat) return { code: 'aircraft_category', qualifier: cat[0], applies_to_scheduled_airline: false, carrier: null };
  return { code: 'full', qualifier: null, applies_to_scheduled_airline: true, carrier: null };
}
function closureScope(text) {
  const t = String(text || '').toUpperCase();
  const q = /(?:CLSD|CLOSED)\s+(TO\s+.+?)(?:\s+EXC\b.*)?$/.exec(t.trim());
  if (!q) return { code: 'full', qualifier: null, applies_to_scheduled_airline: true, carrier: null };
  const qualifier = q[1].trim();
  if (/\bGA\b|GENERAL AVIATION/.test(qualifier)) return { code: 'general_aviation_only', qualifier, applies_to_scheduled_airline: false, carrier: null };
  if (/VTOL|HELICOPTER|ACFT TYPE|\b[A-Z]{1,2}-\d+\b/.test(qualifier)) return { code: 'aircraft_type', qualifier, applies_to_scheduled_airline: false, carrier: null };
  return { code: 'other_partial', qualifier, applies_to_scheduled_airline: false, carrier: null };
}

// ---------------------------------------------------------------- advisory parsing
function programFields(adv) {
  const t = adv.text, ref = adv.issued_at;
  const p = s => (s ? period(s, ref) : null);
  const totals = /NEW TOTAL, MAXIMUM, AVERAGE DELAYS: (\d+) \/ (\d+) \/ (\d+)/.exec(t);
  const reason = grab(t, /IMPACTING CONDITION: (.+?)(?= COMMENTS:|$)/) || grab(t, /REASON: (.+?)(?= REMARKS:| EXPECT|$)/);
  let window = null;
  if (adv.type === 'ground_stop') window = p(grab(t, /GROUND STOP PERIOD: (\d{2}\/\d{4}Z?\s*-\s*\d{2}\/\d{4}Z?)/)) || p(grab(t, /EVENT TIME: (\d{2}\/\d{4}\s*-\s*(?:\d{1,2}\/)?(?:\d{4})?)/));
  else window = p(grab(t, /(?:ANTICIPATED )?CUMULATIVE PROGRAM PERIOD: (\d{2}\/\d{4}Z\s*-\s*\d{2}\/\d{4}Z)/)) || p(grab(t, /(?:ARRIVALS|ENTRY) ESTIMATED FOR: (\d{2}\/\d{4}Z\s*-\s*\d{2}\/\d{4}Z)/));
  return {
    start: window ? window.start : null, end: window ? window.end : null, reason,
    avg_delay_min: int(grab(t, /(?:ANTICIPATED )?AVERAGE DELAY: (\d+)/)) ?? (totals ? int(totals[3]) : null),
    max_delay_min: int(grab(t, /(?:ANTICIPATED )?MAXIMUM DELAY: (\d+)/)) ?? (totals ? int(totals[2]) : null),
    total_delay_min: totals ? int(totals[1]) : null,
    probability_of_extension: grab(t, /PROBABILITY OF EXTENSION: (\w+)/),
    program_rate: grab(t, /PROGRAM RATE: (\S+)/),
    facilities_included: grab(t, /(?:DEP )?FACILITIES INCLUDED: (.+?)(?= PREVIOUS| EXPECT| REASON| SCOPE| RELEASED|$)/)
  };
}
function cancelTime(adv) {
  const t = adv.text;
  const c = grab(t, /(?:GS|GDP|AFP) CNX PERIOD: (\d{2}\/\d{4}Z?\s*-\s*(?:\d{2}\/\d{4}Z?)?)/) || grab(t, /EVENT TIME: (\d{2}\/\d{4}\s*-\s*(?:\d{1,2}\/)?(?:\d{4})?)/);
  const p = c ? period(c, adv.issued_at) : null;
  return p ? p.start : adv.issued_at;
}
function elementsOf(adv) {
  const ctl = /CTL ELEMENT: (\S+)/.exec(adv.text);
  if (ctl) return [airportCode(ctl[1]) || ctl[1]];
  const dest = /DESTINATION AIRPORT: ((?:[A-Z]{3,4}[ ,]+)+?)(?=[A-Z ]*:|RELEASED|FACILITIES)/.exec(adv.text + ' ');
  if (dest) { const list = dest[1].split(/[ ,]+/).map(airportCode).filter(Boolean); if (list.length) return list; }
  return adv.airports.length === 1 ? adv.airports : [];
}
const isAirport = el => /^[A-Z]{3}$/.test(el);

function newEvent(kind, element, fields) {
  return { event_id: null, kind, airport: kind === 'airspace_flow_program' || !isAirport(element) ? null : element, element, scope: null, reason: null, start: null, end: null,
    end_basis: 'stated', cancelled_at: null, cancel_known_at: null, cancel_advisory_id: null, visible_from: null, revisions: [], advisory_ids: [], captures: [], basis: 'advisory', direction: null,
    notam: null, reason_text: null, provenance: { kind: 'real' }, ...fields };
}
function revision(at, source, f) {
  return { at, source, start: f.start ?? null, end: f.end ?? null, reason: f.reason ?? null, avg_delay_min: f.avg_delay_min ?? null, max_delay_min: f.max_delay_min ?? null,
    min_delay_min: f.min_delay_min ?? null, total_delay_min: f.total_delay_min ?? null, probability_of_extension: f.probability_of_extension ?? null, program_rate: f.program_rate ?? null,
    trend: f.trend ?? null, facilities_included: f.facilities_included ?? null };
}
const kindOf = provenance => provenance.kind;
// Event and planned records point at their advisories; their provenance only says real or generated (and by what).
const slim = p => (p.kind === 'generated' ? { kind: 'generated', generator: p.generator, generator_version: p.generator_version, seed: p.seed } : { kind: 'real' });

function programsFromAdvisories(advisories, events, warnings) {
  const open = [];
  const latest = (kind, element, scopeCode, prov, before) => open.filter(e => e.kind === kind && e.element === element && (scopeCode === null || e.scope.code === scopeCode) && e.provenance.kind === prov && ms(e.visible_from) <= ms(before)).at(-1);
  for (const adv of advisories) {
    if (!['ground_stop', 'ground_delay_program', 'airspace_flow_program'].includes(adv.type) || adv.action === 'proposed') continue;
    const prov = kindOf(adv.provenance);
    for (const element of elementsOf(adv)) {
      if (adv.action === 'cancel') {
        const scope = programScope(adv);
        const target = latest(adv.type, element, scope.code === 'full' ? null : scope.code, prov, adv.issued_at);
        if (!target || target.cancelled_at) { warnings.push(`cancellation ${adv.advisory_id} for ${element}: no open ${adv.type} found in the collected window (the program began before collection).`); continue; }
        target.cancelled_at = cancelTime(adv); target.cancel_known_at = adv.issued_at; target.cancel_advisory_id = adv.advisory_id; target.advisory_ids.push(adv.advisory_id);
        continue;
      }
      const f = programFields(adv);
      if (!f.start) { warnings.push(`advisory ${adv.advisory_id}: no program period found; kept as an advisory only.`); continue; }
      const scope = programScope(adv);
      const prior = latest(adv.type, element, scope.code, prov, adv.issued_at);
      const priorEnd = prior ? effectiveEnd(prior) : null;
      if (prior && !prior.cancelled_at && (adv.action === 'revision' || (priorEnd !== null && ms(f.start) <= ms(priorEnd)))) {
        prior.revisions.push(revision(adv.issued_at, { kind: 'advisory', advisory_id: adv.advisory_id }, { ...prior.revisions.at(-1), ...stripNull(f), start: prior.start }));
        if (f.end) prior.end = f.end;
        if (f.reason) prior.reason = f.reason;
        prior.advisory_ids.push(adv.advisory_id);
        continue;
      }
      if (adv.action === 'revision') { warnings.push(`revision ${adv.advisory_id} for ${element}: no open program found.`); continue; }
      const e = newEvent(adv.type, element, { scope, reason: f.reason, start: f.start, end: f.end, visible_from: adv.issued_at, advisory_ids: [adv.advisory_id], provenance: slim(adv.provenance) });
      e.revisions.push(revision(adv.issued_at, { kind: 'advisory', advisory_id: adv.advisory_id }, f));
      open.push(e); events.push(e);
    }
  }
}
const stripNull = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
function effectiveEnd(e) {
  const ends = [e.end, e.cancelled_at].filter(Boolean).map(ms);
  return ends.length ? iso(Math.min(...ends)) : null;
}

// "USERS CAN EXPECT ARRIVAL DELAYS ... OF UP TO 30 MINUTES DUE TO THUNDERSTORMS" / "OF 30 TO 60 MINUTES".
function delaysFromAdvisories(advisories, events) {
  for (const adv of advisories) {
    if (adv.subtype !== 'airport_delay') continue;
    const airports = delayTitleAirports(adv.title);
    if (!airports.length) continue;
    const t = adv.text, prov = kindOf(adv.provenance);
    if (adv.action === 'cancel') {
      for (const a of airports) {
        const target = events.filter(e => e.kind === 'delay' && e.basis === 'advisory' && e.airport === a && e.provenance.kind === prov && !e.cancelled_at && ms(e.visible_from) <= ms(adv.issued_at)).at(-1);
        if (target) { target.cancelled_at = cancelTime(adv); target.cancel_known_at = adv.issued_at; target.cancel_advisory_id = adv.advisory_id; target.advisory_ids.push(adv.advisory_id); }
      }
      continue;
    }
    const w = period(grab(t, /EVENT TIME: (\d{2}\/\d{4}\s*-\s*(?:\d{1,2}\/)?(?:\d{4})?)/), adv.issued_at);
    if (!w) continue;
    const range = /OF (\d+) TO (\d+) (MINUTES|HOURS?)/.exec(t), upTo = /UP TO (\d+) (MINUTES|HOURS?)/.exec(t);
    const unit = u => (/HOUR/.test(u) ? 60 : 1);
    const min = range ? Number(range[1]) * unit(range[3]) : null, max = range ? Number(range[2]) * unit(range[3]) : upTo ? Number(upTo[1]) * unit(upTo[2]) : null;
    const reason = grab(t, /DUE TO (.+?)\.(?: |$)/);
    const title = adv.title.toUpperCase();
    const direction = /DEPARTURE DELAYS/.test(title) ? 'departure' : 'arrival';
    for (const a of airports) {
      // No readable end: shown for 4 hours from its start (end_basis says so) rather than for ever.
      const e = newEvent('delay', a, { scope: { code: 'full', qualifier: null, applies_to_scheduled_airline: true, carrier: null }, reason, start: w.start, end: w.end || iso(ms(w.start) + 4 * HOUR),
        end_basis: w.end ? 'stated' : 'no_end_stated_plus_4h', visible_from: adv.issued_at, advisory_ids: [adv.advisory_id], direction, delay_basis: /SCHEDULING/.test(title) ? 'scheduling' : 'advisory_expected', provenance: slim(adv.provenance) });
      e.revisions.push(revision(adv.issued_at, { kind: 'advisory', advisory_id: adv.advisory_id }, { start: w.start, end: e.end, reason, min_delay_min: min, max_delay_min: max }));
      events.push(e);
    }
  }
}

// ---------------------------------------------------------------- captures
function fromCaptures(captures, advisories, events, warnings) {
  const sorted = [...captures].sort((a, b) => a.captured_at.localeCompare(b.captured_at));
  const advById = new Map(advisories.map(a => [a.advisory_id, a]));
  const runs = new Map(); // key -> current run event
  const closures = new Map();
  let previous = null;
  const capSource = c => ({ kind: 'capture', captured_at: c.captured_at });
  for (const cap of sorted) {
    const seen = new Set(), at = cap.captured_at;
    const gap = previous && ms(at) - ms(previous.captured_at) > RUN_GAP;
    for (const entry of cap.entries) {
      if (entry.type === 'closure') {
        const w = notamWindow(entry.notam) || { start: entry.start, end: entry.end };
        const key = (/^!\S+ \d{2}\/\d{3}/.exec(entry.notam || '') || [entry.airport + '|' + w.start])[0];
        if (!closures.has(key)) {
          const scope = closureScope(entry.text || entry.notam);
          const e = newEvent('closure', entry.airport, { scope, reason: entry.text, reason_text: entry.text, notam: entry.notam, start: w.start, end: w.end, visible_from: w.start && ms(w.start) < ms(at) ? w.start : at,
            basis: 'status_feed', provenance: { kind: 'real', source_url: cap.source_url, captured_at: at } });
          e.revisions.push(revision(at, capSource(cap), { start: w.start, end: w.end, reason: entry.text }));
          closures.set(key, e); events.push(e);
        }
        const e = closures.get(key);
        if (!e.captures.includes(at)) e.captures.push(at);
        continue;
      }
      if (entry.type === 'ground_stop' || entry.type === 'ground_delay_program') {
        // A capture entry linked to an advisory, or matching an advisory program active at capture time.
        let target = null;
        if (entry.advisory) {
          const id = `nam-adv-${entry.advisory.date.replace(/-/g, '')}-${entry.advisory.n}`;
          target = events.find(e => e.kind === entry.type && e.advisory_ids.includes(id) && e.element === entry.airport) || null;
          if (!target && !advById.has(id)) warnings.push(`capture ${at}: ${entry.type} at ${entry.airport} names advisory ${id}, which is not in the collected advisories.`);
        }
        if (!target) target = events.find(e => e.kind === entry.type && e.element === entry.airport && e.basis === 'advisory' && e.provenance.kind === 'real'
          && ms(e.start) <= ms(at) && (!effectiveEnd(e) || ms(effectiveEnd(e)) >= ms(at)) && ms(e.visible_from) <= ms(at)) || null;
        if (target) {
          const last = target.revisions.at(-1);
          const obs = { start: entry.start || last.start, end: entry.end || last.end, reason: last.reason, avg_delay_min: entry.avg_delay_min ?? last.avg_delay_min, max_delay_min: entry.max_delay_min ?? last.max_delay_min,
            total_delay_min: entry.total_delay_min ?? last.total_delay_min, probability_of_extension: entry.probability_of_extension ?? last.probability_of_extension, program_rate: entry.program_rate ?? last.program_rate, facilities_included: last.facilities_included };
          const changed = ['end', 'avg_delay_min', 'max_delay_min', 'total_delay_min', 'probability_of_extension', 'program_rate'].some(k => (obs[k] ?? null) !== (last[k] ?? null));
          if (changed) { target.revisions.push(revision(at, capSource(cap), obs)); if (entry.end) target.end = entry.end; }
          if (!target.captures.includes(at)) target.captures.push(at);
          target.feed_reason = entry.reason || target.feed_reason || null;
          continue;
        }
      }
      // Entries no advisory explains: runs over consecutive captures.
      const key = [entry.type, entry.airport, entry.direction || ''].join('|');
      seen.add(key);
      let run = runs.get(key);
      const values = { start: entry.start || null, end: entry.end || null, reason: entry.reason, avg_delay_min: entry.avg_delay_min ?? null, max_delay_min: entry.max_delay_min ?? null,
        min_delay_min: entry.min_delay_min ?? null, trend: entry.trend ?? null };
      if (run && gap) { closeRun(run, previous.captured_at, 'capture_gap'); runs.delete(key); run = null; }
      if (!run) {
        run = newEvent(entry.type, entry.airport, { scope: { code: 'full', qualifier: null, applies_to_scheduled_airline: true, carrier: null }, reason: entry.reason, start: entry.start || at, end: entry.end || null,
          end_basis: entry.end ? 'stated' : 'open', visible_from: at, basis: 'status_feed', direction: entry.direction || null, provenance: { kind: 'real', source_url: cap.source_url, captured_at: at } });
        run.revisions.push(revision(at, capSource(cap), { ...values, start: run.start }));
        runs.set(key, run); events.push(run);
      } else {
        const last = run.revisions.at(-1);
        if (['end', 'reason', 'avg_delay_min', 'max_delay_min', 'min_delay_min', 'trend'].some(k => (values[k] ?? null) !== (last[k] ?? null))) run.revisions.push(revision(at, capSource(cap), { ...values, start: run.start }));
        if (entry.end) run.end = entry.end;
      }
      run.captures.push(at); run.last_seen = at;
    }
    for (const [key, run] of runs) if (!seen.has(key)) { closeRun(run, at, 'not_listed_in_next_capture'); runs.delete(key); }
    previous = cap;
  }
  for (const run of runs.values()) closeRun(run, iso(ms(run.last_seen) + AFTER_LAST), 'last_capture_plus_30m');
}
function closeRun(run, end, basis) {
  if (run.end_basis === 'stated' && run.end) { if (basis !== 'last_capture_plus_30m' && ms(end) < ms(run.end)) { run.cancelled_at = end; run.cancel_known_at = end; run.end_basis = 'stated_then_' + basis; } return; }
  run.end = end; run.end_basis = basis;
}

// ---------------------------------------------------------------- planned events
const OPS_HEADERS = ['STAFFING TRIGGER(S):', 'TERMINAL CONSTRAINTS:', 'TERMINAL ACTIVE:', 'TERMINAL PLANNED:', 'EN ROUTE CONSTRAINTS:', 'EN ROUTE ACTIVE:', 'EN ROUTE PLANNED:',
  'CDRS/SWAP/CAPPING/TUNNELING/HOTLINE/DIVERSION RECOVERY:', 'RUNWAY/EQUIPMENT/POSSIBLE SYSTEM IMPACT REPORTS(SIRs):', 'AIRSPACE FLOW PROGRAM(S) ACTIVE:', 'AIRSPACE FLOW PROGRAM(S) PLANNED:',
  'PLANNED LAUNCH/REENTRY:', 'FLIGHT CHECK(S):', 'VIP MOVEMENT:', 'NEXT PLANNING WEBINAR:'];
function section(text, header) {
  const i = text.indexOf(header);
  if (i < 0) return null;
  const rest = text.slice(i + header.length);
  let end = rest.length;
  for (const h of OPS_HEADERS) { const j = rest.indexOf(h); if (j >= 0 && j < end) end = j; }
  return rest.slice(0, end).trim();
}
function timedItems(body) {
  if (!body || /^NONE\b/.test(body)) return [];
  const marks = [...body.matchAll(/(?:^|\s)(AFTER|UNTIL) (\d{4}) -/g)];
  return marks.map((m, i) => ({ qualifier: m[1], hhmm: m[2], text: body.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : body.length).trim() }));
}
function planned(advisories, warnings) {
  const out = [], byKey = new Map();
  const add = (key, item, adv) => {
    const prior = byKey.get(key);
    if (prior) { prior.listings.push({ advisory_id: adv.advisory_id, at: adv.issued_at }); return; }
    const p = { planned_id: null, ...item, listings: [{ advisory_id: adv.advisory_id, at: adv.issued_at }], visible_from: adv.issued_at,
      provenance: slim(adv.provenance) };
    byKey.set(key, p); out.push(p);
  };
  for (const adv of advisories) {
    if (adv.type === 'operations_plan') {
      const ev = /EVENT TIME: (\d{2})\/(\d{4})/.exec(adv.text);
      const base = ev ? require('../../src/util.cjs').dayTime(adv.issued_at, ev[1], ev[2]) : adv.issued_at;
      const at = hhmm => { const d = new Date(ms(base)); let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), Number(hhmm.slice(0, 2)), Number(hhmm.slice(2))); if (t < ms(base) - 2 * HOUR) t += DAY_MS; return iso(t); };
      for (const [header, kind] of [['TERMINAL PLANNED:', 'terminal_planned'], ['AIRSPACE FLOW PROGRAM(S) PLANNED:', 'afp_planned']]) {
        for (const it of timedItems(section(adv.text, header))) {
          const target = /-\s*([A-Z0-9/]+)/.exec(it.text);
          const elements = target ? target[1].split('/').filter(Boolean) : [];
          const airports = kind === 'terminal_planned' ? elements.map(airportCode).filter(Boolean) : [];
          let t = at(it.hhmm);
          if (it.qualifier === 'UNTIL' && ms(t) < ms(adv.issued_at)) t = iso(ms(t) + DAY_MS);
          add(`${kind}|${utcDate(base)}|${it.text}`, { kind, airports, element: elements[0] || null, text: it.text, likelihood: grab(it.text, /\b(POSSIBLE|PROBABLE|EXPECTED|LIKELY)\b/),
            window: { start: it.qualifier === 'AFTER' ? t : adv.issued_at, end: it.qualifier === 'UNTIL' ? t : null } }, adv);
        }
      }
      const sirs = section(adv.text, 'RUNWAY/EQUIPMENT/POSSIBLE SYSTEM IMPACT REPORTS(SIRs):') || '';
      for (const m of sirs.matchAll(/\b([A-Z]{3}) - (RWY [0-9LRC/ ]+?) CLOSED UNTIL (\d{2})\/(\d{2})\/(\d{2}) (\d{2})(\d{2})Z/g)) {
        const until = `20${m[5]}-${m[3]}-${m[4]}T${m[6]}:${m[7]}:00Z`;
        add(`rwy|${m[1]}|${m[2]}|${until}`, { kind: 'runway_closure', airports: [m[1]], element: m[1], text: m[0], likelihood: null, window: { start: adv.issued_at, end: until } }, adv);
      }
    } else if (adv.action === 'proposed') {
      const f = programFields(adv);
      for (const el of elementsOf(adv)) {
        add(`proposed|${adv.advisory_id}|${el}`, { kind: 'proposed_program', program_kind: adv.type, airports: isAirport(el) ? [el] : [], element: el, text: adv.title, likelihood: 'PROPOSED',
          window: { start: f.start || adv.issued_at, end: f.end }, avg_delay_min: f.avg_delay_min, max_delay_min: f.max_delay_min, reason: f.reason }, adv);
      }
    }
  }
  // An operations plan item stays current until the first later operations plan that no longer lists it.
  const plans = advisories.filter(a => a.type === 'operations_plan');
  for (const p of out) {
    if (!['terminal_planned', 'afp_planned', 'runway_closure'].includes(p.kind)) { p.dropped_at = null; continue; }
    const last = p.listings.at(-1).at;
    const next = plans.find(a => ms(a.issued_at) > ms(last) && a.provenance.kind === p.provenance.kind);
    p.dropped_at = next ? next.issued_at : null;
  }
  // IDs: pl-<UTC date first listed>-<k> in listing order.
  const counts = new Map();
  for (const p of out) {
    const d = compact(utcDate(p.visible_from)), k = (counts.get(d) || 0) + 1;
    counts.set(d, k); p.planned_id = `pl-${d}-${k}`;
  }
  return out;
}

// ---------------------------------------------------------------- IDs and the airport catalog
function assignIds(events) {
  const order = [...events].sort((a, b) => (PREFIX[a.kind] + a.element).localeCompare(PREFIX[b.kind] + b.element) || ms(a.start) - ms(b.start) || ms(a.visible_from) - ms(b.visible_from)
    || String(a.advisory_ids[0] || a.notam || '').localeCompare(String(b.advisory_ids[0] || b.notam || '')));
  const counts = new Map();
  for (const e of order) {
    const base = `${PREFIX[e.kind]}-${e.element.toLowerCase().replace(/[^a-z0-9]/g, '')}-${compact(utcDate(e.start))}`;
    const k = (counts.get(base) || 0) + 1;
    counts.set(base, k); e.event_id = `${base}-${k}`;
  }
  events.sort((a, b) => ms(a.start) - ms(b.start) || a.event_id.localeCompare(b.event_id));
}
function catalog(advisories, events, plannedItems, captures) {
  const codes = new Set();
  for (const a of advisories) a.airports.forEach(c => codes.add(c));
  for (const e of events) if (e.airport) codes.add(e.airport);
  for (const p of plannedItems) p.airports.forEach(c => codes.add(c));
  const coords = new Map();
  for (const c of [...captures].sort((a, b) => a.captured_at.localeCompare(b.captured_at))) for (const [code, a] of Object.entries(c.airports)) {
    codes.add(code);
    if (a.lat !== null && a.lon !== null) coords.set(code, { name: a.name, lat: a.lat, lon: a.lon, source: { kind: 'status_capture', captured_at: c.captured_at, source_url: c.source_url } });
    else if (a.name && !coords.has(code)) coords.set(code, { name: a.name, lat: null, lon: null, source: { kind: 'status_capture', captured_at: c.captured_at, source_url: c.source_url } });
  }
  // Names as the advisories write them ("INTO THE ORLANDO AIRPORT"), from single-airport delay advisories.
  const named = new Map();
  for (const a of advisories) {
    if (a.provenance.kind !== 'real') continue;
    const codesIn = delayTitleAirports(a.title);
    if (codesIn.length !== 1) continue;
    const m = /(?:INTO|FROM|AT) THE ([A-Z][A-Z .'/-]+?) AIRPORT/.exec(a.text);
    if (m && m[1] !== codesIn[0]) { const map = named.get(codesIn[0]) || new Map(); map.set(m[1], (map.get(m[1]) || 0) + 1); named.set(codesIn[0], map); }
  }
  const canadian = new Set();
  for (const a of advisories) for (const tok of String(a.facility).split('/').concat((/CTL ELEMENT: (\S+)/.exec(a.text) || [])[1] || [])) if (/^CY[A-Z]{2}$/.test(tok)) canadian.add(tok.slice(1));
  return [...codes].sort().map(code => {
    const c = coords.get(code), n = named.get(code);
    return { code, name: c ? c.name : null, advisory_name: n ? [...n.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0][0] : null,
      lat: c ? c.lat : null, lon: c ? c.lon : null, coordinates_source: c && c.lat !== null ? c.source : null, country: canadian.has(code) ? 'CA' : null };
  });
}
function derive({ advisories, captures, warnings }) {
  const events = [];
  programsFromAdvisories(advisories, events, warnings);
  delaysFromAdvisories(advisories, events);
  fromCaptures(captures, advisories, events, warnings);
  assignIds(events);
  const plannedItems = planned(advisories, warnings);
  // A proposed program links to the program issued for the same element after it, if any.
  for (const p of plannedItems.filter(x => x.kind === 'proposed_program')) {
    const next = events.find(e => e.kind === p.program_kind && e.element === p.element && e.provenance.kind === p.provenance.kind && ms(e.visible_from) >= ms(p.visible_from) && ms(e.visible_from) - ms(p.visible_from) < 6 * HOUR);
    p.outcome_event_id = next ? next.event_id : null;
  }
  return { events, planned: plannedItems, airports: catalog(advisories, events, plannedItems, captures) };
}
module.exports = { derive, programScope, closureScope, effectiveEnd, PREFIX };
