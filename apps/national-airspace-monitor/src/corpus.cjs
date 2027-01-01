'use strict';
// Read-only status corpus: dataset/corpus.json is the single source of truth (written by scripts/import-corpus.cjs),
// loaded once per process and shared by every run. Nothing here writes. Every read is gated by the run's virtual
// now: an advisory exists from its send time, an event from its first source (issuing advisory or capture), a planned
// item from the first plan that lists it; values in effect are the latest revision at or before now, and a
// cancellation counts only once the cancelling advisory was sent. Nothing later than now is shown.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { fail, ms, utcDate } = require('./util.cjs');

const FILE = path.join(__dirname, '../dataset/corpus.json');
const KINDS = ['ground_stop', 'ground_delay_program', 'airspace_flow_program', 'closure', 'delay', 'deicing'];
const ADVISORY_TYPES = ['ground_stop', 'ground_delay_program', 'airspace_flow_program', 'route', 'general', 'operations_plan'];

let cache = null;
function corpus() {
  if (cache) return cache;
  const bytes = fs.readFileSync(FILE), raw = JSON.parse(bytes.toString('utf8'));
  const advById = new Map(raw.advisories.map(a => [a.advisory_id, a]));
  const reverse = new Map();
  for (const a of raw.advisories) for (const [rel, list] of [['replaced_by', a.links.replaces], ['cancelled_by', a.links.cancels]]) for (const id of list) {
    const r = reverse.get(id) || { replaced_by: [], cancelled_by: [] };
    r[rel].push(a.advisory_id); reverse.set(id, r);
  }
  const programsOf = new Map();
  for (const e of raw.events) for (const id of e.advisory_ids) programsOf.set(id, [...(programsOf.get(id) || []), e.event_id]);
  cache = {
    raw, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), dataset_id: raw.dataset_id,
    advisories: raw.advisories, advById, reverse, programsOf,
    events: raw.events, eventById: new Map(raw.events.map(e => [e.event_id, e])),
    planned: raw.planned, plannedById: new Map(raw.planned.map(p => [p.planned_id, p])),
    airports: raw.airports, airportByCode: new Map(raw.airports.map(a => [a.code, a])),
    captures: raw.captures, coverageByDay: new Map(raw.coverage.days.map(d => [d.date, d]))
  };
  return cache;
}

// ---------------------------------------------------------------- airports
function airport(code, what = 'Airport') {
  const a = corpus().airportByCode.get(String(code || '').toUpperCase());
  if (!a) fail('unknown_airport', `${what} ${code} is not in the airport catalog.`);
  return a;
}
const airportIdentity = a => ({ code: a.code, name: a.name, name_source: a.name_source, advisory_name: a.advisory_name, city: a.city, subdivision: a.subdivision, country: a.country,
  lat: a.lat, lon: a.lon, coordinates_source: a.coordinates_source, coordinates_available: a.lat !== null && a.lon !== null, tz: a.tz });

// ---------------------------------------------------------------- events at a time
// The run overlay (src/overlay.cjs, written by events) adds events and changes; corpus-only callers pass none.
function eventView(e, now, changes = []) {
  const t = ms(now);
  if (ms(e.visible_from) > t) return null;
  const revs = e.revisions.filter(r => ms(r.at) <= t);
  const extra = changes.filter(c => c.event_id === e.event_id && ms(c.at) <= t);
  let cur = { ...revs.at(-1) };
  const revisions = revs.map(r => ({ at: r.at, source: r.source, end: r.end, avg_delay_min: r.avg_delay_min, max_delay_min: r.max_delay_min, min_delay_min: r.min_delay_min, reason: r.reason, trend: r.trend }));
  let cancelledAt = e.cancel_known_at && ms(e.cancel_known_at) <= t ? e.cancelled_at : null;
  let cancelAdvisory = cancelledAt ? e.cancel_advisory_id : null;
  for (const c of extra) {
    if (c.change === 'revise') { cur = { ...cur, ...c.fields }; revisions.push({ at: c.at, source: { kind: 'run_event', event_id: c.run_event_id, advisory_id: c.advisory_id || null }, ...c.fields }); }
    if (c.change === 'cancel') { cancelledAt = c.at; cancelAdvisory = c.advisory_id || null; }
  }
  const end = cur.end || null, start = cur.start || e.start;
  const endsAt = [end, cancelledAt].filter(Boolean).map(ms);
  const effectiveEnd = endsAt.length ? Math.min(...endsAt) : null;
  const status = t < ms(start) ? 'scheduled' : effectiveEnd !== null && t >= effectiveEnd ? 'ended' : 'active';
  const advisoryIds = e.advisory_ids.filter(id => { const a = corpus().advById.get(id); return !a || ms(a.issued_at) <= t; });
  for (const c of extra) if (c.advisory_id && !advisoryIds.includes(c.advisory_id)) advisoryIds.push(c.advisory_id);
  return {
    event_id: e.event_id, kind: e.kind, airport: e.airport, element: e.element, direction: e.direction, status,
    ended_reason: status === 'ended' ? (cancelledAt !== null && ms(cancelledAt) <= (end ? ms(end) : Infinity) ? 'cancelled' : 'expired') : null,
    scope: e.scope, reason: cur.reason ?? e.reason, reason_text: e.reason_text, notam: e.notam,
    start, end, end_basis: e.basis === 'status_feed' && status === 'active' && e.end_basis !== 'stated' ? 'open' : e.end_basis, cancelled_at: cancelledAt, cancel_advisory_id: cancelAdvisory,
    avg_delay_min: cur.avg_delay_min ?? null, max_delay_min: cur.max_delay_min ?? null, min_delay_min: cur.min_delay_min ?? null, total_delay_min: cur.total_delay_min ?? null,
    trend: cur.trend ?? null, probability_of_extension: cur.probability_of_extension ?? null, program_rate: cur.program_rate ?? null, facilities_included: cur.facilities_included ?? null,
    feed_reason: e.feed_reason || null, basis: e.basis, delay_basis: e.delay_basis || null, visible_from: e.visible_from,
    revisions, advisory_ids: advisoryIds, provenance: e.provenance
  };
}
// While a status-feed entry is still listed, its end is not known yet: a computed end (next capture or last capture
// plus 30 minutes) is never shown before it is reached.
function publicView(e, now, changes) {
  const v = eventView(e, now, changes);
  if (!v) return null;
  if (v.status === 'active' && e.basis === 'status_feed' && e.end_basis !== 'stated') v.end = null;
  return v;
}

// ---------------------------------------------------------------- advisories
function advisoryVisible(a, now) { return ms(a.issued_at) <= ms(now); }
function findAdvisory(id, now, extra = []) {
  const a = corpus().advById.get(id);
  if (!a || !advisoryVisible(a, now)) fail('not_found', `Advisory ${id} does not exist or was not issued by the current time.`);
  return a;
}
function advisorySummary(a) {
  return { advisory_id: a.advisory_id, number: a.number, date: a.date, issued_at: a.issued_at, facility: a.facility, title: a.title, header: a.header, type: a.type, action: a.action,
    airports: a.airports, provenance_kind: a.provenance.kind };
}
function advisoryDetail(a, now) {
  if (a.provenance.kind === 'run_event') return { ...advisorySummary(a), effective: a.effective, signature: a.signature, text: a.text, text_capture: a.text_capture, facilities: a.facilities,
    replaces: a.links.replaces, cancels: a.links.cancels, replaced_by: [], cancelled_by: [], program_ids: [], program_advisories: [], provenance: a.provenance };
  const t = ms(now), rev = corpus().reverse.get(a.advisory_id) || { replaced_by: [], cancelled_by: [] };
  const vis = ids => ids.filter(id => ms(corpus().advById.get(id).issued_at) <= t);
  // Advisories in the same program chain (issue, revisions, cancellation) visible at now.
  const chain = new Set();
  const programIds = corpus().programsOf.get(a.advisory_id) || [];
  for (const pid of programIds) { const e = corpus().eventById.get(pid); if (e && ms(e.visible_from) <= t) for (const id of e.advisory_ids) if (id !== a.advisory_id) chain.add(id); }
  return { ...advisorySummary(a), effective: a.effective, signature: a.signature, text: a.text, text_capture: a.text_capture, facilities: a.facilities,
    replaces: a.links.replaces, cancels: a.links.cancels, replaced_by: vis(rev.replaced_by), cancelled_by: vis(rev.cancelled_by),
    program_ids: programIds.filter(id => { const e = corpus().eventById.get(id); return e && ms(e.visible_from) <= t; }),
    program_advisories: vis([...chain]).sort(), provenance: a.provenance };
}

// ---------------------------------------------------------------- planned
function plannedView(p, now) {
  const t = ms(now);
  if (ms(p.visible_from) > t) return null;
  const listings = p.listings.filter(l => ms(l.at) <= t);
  const start = ms(p.window.start), end = p.window.end ? ms(p.window.end) : null;
  const dropped = p.dropped_at && ms(p.dropped_at) <= t ? p.dropped_at : null;
  let outcome = null;
  if (p.outcome_event_id) { const e = corpus().eventById.get(p.outcome_event_id); if (e && ms(e.visible_from) <= t) outcome = p.outcome_event_id; }
  // A proposed program that has been issued is no longer planned: the program itself is the event.
  const status = outcome ? 'issued' : dropped || (end !== null && t >= end) ? 'past' : t < start ? 'upcoming' : 'in_window';
  return { planned_id: p.planned_id, kind: p.kind, program_kind: p.program_kind || null, airports: p.airports, element: p.element, text: p.text, likelihood: p.likelihood,
    window: p.window, status, dropped_from_plan_at: dropped, avg_delay_min: p.avg_delay_min ?? null, max_delay_min: p.max_delay_min ?? null, reason: p.reason ?? null,
    first_listed_advisory_id: listings[0].advisory_id, last_listed_advisory_id: listings.at(-1).advisory_id, listed_count: listings.length,
    outcome_event_id: outcome, provenance: p.provenance };
}

// ---------------------------------------------------------------- coverage
// What the dataset holds for a UTC day: real records, the labelled generated fill, or nothing.
function coverage(day) {
  const d = corpus().coverageByDay.get(day);
  if (!d) return { date: day, status: 'outside_window', note: 'The dataset window is ' + corpus().raw.window.from + ' to ' + corpus().raw.window.to + '; nothing is known for this day.' };
  const notes = { real: 'Collected records for this day.', generated_fill: 'No records were collected for this day; it holds a small labelled generated set (ground delay programs and arrival delays only).',
    missing: 'No records were collected for this day and none were generated; absence of events is not evidence of normal operations.',
    not_collected_yet: 'Not collected yet (after the last collected day); absence of events is not evidence of normal operations.' };
  // A day on which the source itself returned nothing (the FAA advisories database listed no advisory) says so.
  const zero = d.source_zero_return ? { source_zero_return: true, source_note: d.source_note } : {};
  return { date: day, status: d.status, real_advisories: d.real_advisories, generated_advisories: d.generated_advisories, captures: d.captures,
    note: notes[d.status] + (d.source_zero_return && d.status !== 'real' ? ' ' + d.source_note : ''), ...zero };
}
function lastUpdated(now, extraTimes = []) {
  const t = ms(now);
  let best = null, source = null;
  for (const c of corpus().captures) if (ms(c.captured_at) <= t && (!best || ms(c.captured_at) > ms(best))) { best = c.captured_at; source = 'status capture'; }
  // Advisories are sorted by issue time; the last one at or before now.
  const list = corpus().advisories;
  let lo = 0, hi = list.length - 1, hit = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (ms(list[mid].issued_at) <= t) { hit = mid; lo = mid + 1; } else hi = mid - 1; }
  if (hit >= 0 && (!best || ms(list[hit].issued_at) > ms(best))) { best = list[hit].issued_at; source = 'advisory ' + list[hit].advisory_id; }
  for (const x of extraTimes) if (ms(x.at) <= t && (!best || ms(x.at) > ms(best))) { best = x.at; source = x.source; }
  return { at: best, source };
}
module.exports = { corpus, KINDS, ADVISORY_TYPES, airport, airportIdentity, eventView: publicView, findAdvisory, advisoryVisible, advisorySummary, advisoryDetail, plannedView, coverage, lastUpdated, utcDate };
