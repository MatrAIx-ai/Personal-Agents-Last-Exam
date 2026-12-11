#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/dataset.cjs          write datasets/full-window/{seed.json,clock.json,dataset.json}
//   node dev/dataset.cjs --check  exit 1 if the committed files differ from a fresh build
// Builds the full-window evaluation dataset: the fixture's scripted history (January 2025 to
// 20 November 2026, dev/history.cjs and the three detailed days of dev/build-fixture.cjs),
// continued to 31 December 2026, with the steady records a weather app keeps in between:
// the Regional Air Board's air-quality outlooks for Marrowby (the account holder's mother's
// town) and Tamsin Heights, and a forecast-office issuance for Quillmere every other Monday.
// Everything is replayed in time order through the App's own business functions, like the fixture.
//
// Real records: before REAL_END (10 December 2026, 17:00 in Denver, the day the records were
// collected) every forecast issuance, observation and air-quality forecast of that timeline is
// replaced by the real one for its place and time, and the alerts are the weather service's real
// watches, warnings and advisories for the places' zones (dev/noaa.cjs converts them from NOAA/NWS
// and AirNow archives into datasets/full-window/sources/noaa-records.json.gz). Each fictional
// place stands for one real forecast point, station and air-quality area; places, zones and
// people stay invented. What no source covers stays synthetic: the account's saved places,
// preferences, watches and acknowledgements (and the notices the App writes from them), records
// a source does not have, and everything after REAL_END. datasets/full-window/sources/provenance.json
// names the source of every real record. Deterministic: a seeded generator, no wall clock.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const { fixture, plugin } = require('../tests/harness.cjs');
const { HOUR, isoAt, localDate, localMinutes, localToInstant, addDays } = require('../src/util.cjs');
const { alertStatus, watchOpen } = require('../src/model.cjs');
const fx = require('./build-fixture.cjs'), H = require('./history.cjs');

const SEED = 20250103, VERSION = '1.0.0';
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window');
const A = 'America/Denver', B = 'America/Los_Angeles';
const at = (date, hhmm, tz) => localToInstant(date, hhmm, tz);
const iso = (date, hhmm, tz) => isoAt(at(date, hhmm, tz), tz);
const START = '2025-01-01', END = '2026-12-31', CLOCK = iso(END, '20:00', A);
const { P } = fx;
const compact = date => date.replace(/-/g, '');

// ---- the real records -----------------------------------------------------------------------
const REAL = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'sources/noaa-records.json.gz'))).toString('utf8'));
const REAL_END = Date.parse('2026-12-11T00:00:00Z');
const synthetic = t => t >= REAL_END;   // a scripted record at instant t stays synthetic

// ---- a small seeded generator ---------------------------------------------------------------
let state = SEED;
function rand() { state = (state + 0x6D2B79F5) | 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = list => list[Math.floor(rand() * list.length)];
const chance = p => rand() < p;
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

// ---- the steps: the fixture's, then the steady records, then the last six weeks ---------------
// A step is { t, group, order, run(app, id) }. The fixture's steps keep their own IDs
// (seed-ev-NNN, seed-req-NNN); the others are numbered per group: bg- for the steady records,
// ext- for the last six weeks, noaa- for the real alert messages and acc- for the account's
// acknowledgements of them. The history's scripted watch outcomes (its unnumbered check steps)
// were written for its toy weather and are not checked against the real weather.
function timeline() {
  state = SEED;
  const all = [], fixtureSteps = [...fx.steps].sort((a, b) => a.t - b.t || a.order - b.order);
  let n = 0;
  for (const s of fixtureSteps) if (s.numbered) all.push({ t: s.t, group: 0, order: all.length, id: 'seed-ev-' + String(++n).padStart(3, '0'), run: s.run });
  const counters = { 1: 0, 2: 0, 3: 0, 4: 0 }, prefix = { 1: 'bg-ev-', 2: 'ext-ev-', 3: 'noaa-ev-', 4: 'acc-ev-' };
  const push = (group, t, run, numbered = true) => all.push({ t, group, order: all.length, id: numbered ? prefix[group] + String(++counters[group]).padStart(4, '0') : null, run });
  const evt = group => (t, tz, operation, payload) => push(group, t, (app, id) => app.event({ event_id: id, at: isoAt(t, tz), operation: 'rainshadow.' + operation, payload }));
  const me = group => (t, name, args) => push(group, t, (app, id) => { app.advance(isoAt(t, A)); app.call(name, { ...(typeof args === 'function' ? args(app) : args), request_id: id.replace('-ev-', '-req-') }); });   // the account holder acts on Denver time
  background(evt(1), fixtureSteps);
  extension(evt(2), me(2), (t, run) => push(2, t, run, false));
  realAlerts(evt(3));
  accountAcknowledgements(me(4));
  return all.sort((a, b) => a.t - b.t || a.group - b.group || a.order - b.order);
}

// The real alerts: every message of every thread dev/noaa.cjs kept, as the App's alert events.
function realAlerts(event) {
  for (const a of REAL.alerts) {
    const tz = a.id.includes('-bou-') ? A : B;
    a.messages.forEach((m, k) => {
      const t = Date.parse(m.sent_at);
      if (k === 0) event(t, tz, 'alert.issued', { alert_id: a.id, source_id: a.source_id, category: a.category, zone_ids: a.zone_ids, message: m });
      else event(t, tz, m.type === 'cancel' ? 'alert.cancelled' : 'alert.updated', { alert_id: a.id, message: m });
    });
  }
}

// The account holder's acknowledgements of real alerts, as the history has her do: every flood
// alert for her mother's house, and the winter storm and blizzard warnings for the pass her cabin
// road crosses, a few hours after they arrive (at 07:30 when they arrive at night); never one that
// has ended or been cancelled by then. The delay comes from the seeded generator.
function accountAcknowledgements(me) {
  const MOM = ['z-marrow', 'z-saltgrass-coast'], CABIN = ['z-cinder', 'z-quill-high'];
  for (const a of REAL.alerts) {
    const first = a.messages[0], shares = list => a.zone_ids.some(z => list.includes(z));
    if (!((a.category === 'flood' && shares(MOM)) || (a.category === 'winter' && ['severe', 'extreme'].includes(first.severity) && shares(CABIN)))) continue;
    let t = Date.parse(first.sent_at) + between(60, 240) * 60000;
    const minute = localMinutes(t, A);
    if (minute >= 22 * 60 || minute < 7 * 60 + 30) t = localToInstant(minute >= 22 * 60 ? addDays(localDate(t, A), 1) : localDate(t, A), '07:30', A);
    const last = a.messages.filter(m => Date.parse(m.sent_at) <= t).at(-1);
    if (synthetic(t) || last.type === 'cancel' || Date.parse(last.ends) <= t) continue;
    me(t, 'alerts.acknowledge', { id: a.id, message_id: last.message_id });
  }
}

// An alert thread: the first message, updates, at most one cancel. Same wording as the history.
function threadOf(event) {
  return (id, tz, [date, hhmm], name, zones, onset, ends, more = {}) => {
    if (!synthetic(at(date, hhmm, tz))) return;   // before REAL_END the alerts are the real ones
    const [category, severity, description, instruction] = H.WORDING[name];
    const fields = (n, sev, on, off, extra = {}) => ({
      event: n, severity: sev, urgency: extra.urgency ?? 'expected', certainty: extra.certainty ?? 'likely', onset: iso(on[0], on[1], tz), ends: iso(off[0], off[1], tz),
      headline: extra.headline ?? n + ' from ' + H.spoken(on[0], on[1]) + ' to ' + H.spoken(off[0], off[1]), description: extra.description ?? H.WORDING[n][2], instruction: extra.instruction ?? H.WORDING[n][3],
    });
    let t = at(date, hhmm, tz), k = 1, sev = more.severity ?? severity, on = onset, off = ends, current = name;
    event(t, tz, 'alert.issued', { alert_id: id, source_id: more.source ?? (category === 'air_quality' ? 'src-aqb' : 'src-pfo'), category, zone_ids: zones, message: fx.message(id + '-m1', 'alert', t, tz, fields(current, sev, on, off, { ...more, description: more.description ?? description, instruction: more.instruction ?? instruction })) });
    for (const u of more.updates ?? []) {
      t = at(u.at[0], u.at[1], tz); k += 1; current = u.event ?? current; sev = u.severity ?? (u.event ? H.WORDING[u.event][1] : sev); on = u.onset ?? on; off = u.ends ?? off;
      event(t, tz, 'alert.updated', { alert_id: id, message: fx.message(id + '-m' + k, 'update', t, tz, fields(current, sev, on, off, { urgency: u.urgency, certainty: u.certainty, description: u.description, headline: u.headline ?? (u.event ? current + ' until ' + H.spoken(off[0], off[1]) : current + ' now lasts until ' + H.spoken(off[0], off[1])) })) });
    }
    if (more.cancel) { t = at(more.cancel.at[0], more.cancel.at[1], tz); k += 1; event(t, tz, 'alert.cancelled', { alert_id: id, message: fx.message(id + '-m' + k, 'cancel', t, tz, { headline: current + ' cancelled', description: more.cancel.description }) }); }
  };
}

// ---- steady records -----------------------------------------------------------------------------
// The times are the history's; before REAL_END each record is replaced by the real one (realize()),
// so the scripted values below are used only from 11 December 2026 on.
// Smoke episodes along the coast, as the history's air-quality alerts described them: [first, last, peak].
const SMOKE = [['2025-08-19', '2025-08-23', 135], ['2025-09-03', '2025-09-05', 110], ['2025-09-17', '2025-09-20', 150], ['2026-07-29', '2026-08-01', 120], ['2026-08-19', '2026-08-21', 95], ['2026-09-16', '2026-09-19', 105]];
function aqiOn(date) {
  const month = +date.slice(5, 7), smoke = SMOKE.find(([a, b]) => date >= a && date <= b);
  if (smoke) return Math.max(55, smoke[2] - between(0, 25));
  const base = month === 12 || month <= 2 ? 42 : month <= 5 ? 30 : month <= 9 ? 46 : 36;   // winter inversions, clean spring, summer ozone
  return Math.max(12, base + between(-12, 14));
}
function background(event, fixtureSteps) {
  // Times at which the scripted history already issues something (an air-quality forecast for Marrowby at 10:00, say).
  const taken = new Set(fixtureSteps.map(s => s.t));
  // 1. The Regional Air Board's weekly outlook for Marrowby: every Monday at 10:00 (seven days when scripted).
  for (let date = '2025-01-06'; date <= '2026-12-28'; date = addDays(date, 7)) {
    const t = at(date, '10:00', B);
    if (taken.has(t)) continue;
    event(t, B, 'forecast.issued', H.archAir(P, 'marrow', date, Array.from({ length: 7 }, (_, d) => aqiOn(addDays(date, d)))));
  }
  //    And its outlook for Tamsin Heights, inland, where smoke and summer ozone settle: every
  //    other Thursday, in the weeks without a Quillmere issuance. (Issuances are capped at 400
  //    in a seed; this leaves room for a Task's own.)
  for (let date = '2025-01-16'; date <= '2026-12-24'; date = addDays(date, 14)) {
    const t = at(date, '10:00', B);
    if (taken.has(t)) continue;
    event(t, B, 'forecast.issued', H.archAir(P, 'tamsin', date, Array.from({ length: 7 }, (_, d) => Math.max(12, aqiOn(addDays(date, d)) + (+date.slice(5, 7) >= 6 && +date.slice(5, 7) <= 9 ? 8 : -4)))));
  }
  // 2. The forecast office's Quillmere issuance on every other Monday at 03:00 (24 hours, 5 days).
  for (let date = '2025-01-06'; date <= END; date = addDays(date, 14)) {
    const month = +date.slice(5, 7), summer = month >= 6 && month <= 8, winter = month === 12 || month <= 2;
    const sys = chance(0.4) ? { center: at(date, '03:00', A) + between(6, 60) * HOUR, width: between(3, 8), pop: between(35, 80), thunder: summer ? 0.45 : 0.1, wind: between(3, 9), gust: between(4, 12), cool: winter ? 5 : 3 } : { base: 5, warm: winter ? -1 : 0 };
    event(at(date, '03:00', A), A, 'forecast.issued', H.archIssuance(P, 'quill', 'src-pfo', date, '03:00', sys));
  }
}

// ---- 21 November to 31 December 2026 --------------------------------------------------------------
function extension(event, me, step) {
  const thread = threadOf(event);
  const issue = (key, source, date, hhmm, sys) => event(at(date, hhmm, P[key].tz), P[key].tz, 'forecast.issued', H.archIssuance(P, key, source, date, hhmm, sys));
  const observe = (key, date, hhmm, sys, change) => event(at(date, hhmm, P[key].tz), P[key].tz, 'observation.recorded', H.archObservation(P, key, date, hhmm, sys, change));
  const air = (key, date, values) => event(at(date, '10:00', P[key].tz), P[key].tz, 'forecast.issued', H.archAir(P, key, date, values));
  const watchOf = (app, label, start) => { const w = app.data.watches.find(x => x.label === label && x.start === start); if (!w) throw Error('No watch ' + label + ' ' + start); return w; };
  const ack = (date, hhmm, id) => synthetic(at(date, hhmm, A)) && me(at(date, hhmm, A), 'alerts.acknowledge', app => { const a = app.data.alerts.find(x => x.id === id); return { id, message_id: a.messages.at(-1).message_id }; });
  const CABIN = P.cinder.id, MOM = P.marrow.id, LAKE = P.wren.id, PASS = ['z-cinder'], HIGH = ['z-quill-high', 'z-cinder'], COAST = ['z-saltgrass-coast'], BAY = ['z-marrow'];

  // Saturday 21 November: the hike and Mom's walk the fixture's last afternoon set watches for.
  const storm = { center: at('2026-11-21', '20:00', A), width: 6, pop: 75, thunder: 0.1, wind: 8, gust: 10, cool: 3 };
  issue('wren', 'src-pfo', '2026-11-21', '03:00', storm);
  observe('wren', '2026-11-21', '12:10', storm);
  observe('marrow', '2026-11-21', '09:30', { base: 5 }, { conditions: 'mostly_clear' });
  air('marrow', '2026-11-21', [48, 41, 37]);
  observe('cinder', '2026-11-21', '21:30', storm, { conditions: 'snow' });
  // Thanksgiving week: a storm on the pass, and a walk with Mom on the coast.
  thread('al-20261124-1', A, ['2026-11-24', '13:00'], 'Winter Storm Warning', PASS, ['2026-11-25', '06:00'], ['2026-11-26', '18:00'], {
    updates: [{ at: ['2026-11-25', '15:00'], ends: ['2026-11-27', '06:00'], certainty: 'observed', description: 'Heavy snow continues over the pass through Thursday night.' }],
  });
  ack('2026-11-24', '18:05', 'al-20261124-1');
  const coastRain = { center: at('2026-11-26', '15:00', B), width: 5, pop: 60, thunder: 0.1, wind: 6, gust: 8, cool: 2 };
  issue('marrow', 'src-pfo', '2026-11-25', '15:00', coastRain);
  me(at('2026-11-25', '20:15', A), 'watches.create', { id: MOM, label: 'Thanksgiving walk', start: iso('2026-11-26', '10:00', B), end: iso('2026-11-26', '12:00', B), conditions: [{ variable: 'pop', value: 40 }] });
  issue('marrow', 'src-pfo', '2026-11-26', '03:00', { ...coastRain, center: at('2026-11-26', '13:00', B) });
  observe('marrow', '2026-11-26', '11:40', coastRain);
  // December on the pass and at home.
  thread('al-20261201-1', B, ['2026-12-01', '09:00'], 'Coastal Flood Advisory', BAY, ['2026-12-02', '08:00'], ['2026-12-02', '14:00'], { description: 'King tides may flood low roads and parking areas along the bay shore.' });
  ack('2026-12-01', '12:20', 'al-20261201-1');
  const breeze = { center: at('2026-12-04', '17:00', A), width: 5, wind: 2, gust: 2, pop: 30, base: 10, cool: 2 };
  issue('cinder', 'src-pfo', '2026-12-04', '03:00', breeze);
  me(at('2026-12-04', '06:50', A), 'watches.create', { id: CABIN, label: 'Drive up Friday', start: iso('2026-12-04', '15:00', A), end: iso('2026-12-04', '20:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 60, unit: 'km/h' }] });
  issue('cinder', 'src-pfo', '2026-12-04', '15:00', { ...breeze, wind: 3, gust: 3 });
  observe('cinder', '2026-12-04', '17:20', breeze);
  thread('al-20261208-1', A, ['2026-12-08', '05:00'], 'Dense Fog Advisory', ['z-quill-valley'], ['2026-12-08', '05:00'], ['2026-12-08', '10:00'], { urgency: 'immediate', certainty: 'observed' });
  thread('al-20261210-1', A, ['2026-12-10', '14:00'], 'Cold Weather Advisory', ['z-quill-valley', 'z-quill-high'], ['2026-12-11', '22:00'], ['2026-12-12', '10:00'], { urgency: 'future' });
  thread('al-20261214-1', A, ['2026-12-14', '13:00'], 'Winter Storm Warning', PASS, ['2026-12-15', '12:00'], ['2026-12-16', '18:00'], {
    updates: [{ at: ['2026-12-15', '22:00'], event: 'Blizzard Warning', ends: ['2026-12-16', '12:00'], urgency: 'immediate', certainty: 'observed' }],
  });
  // 18 December: gusts on Friday, so the drive moves to Saturday and the watch with it.
  const gusty = { center: at('2026-12-18', '18:00', A), width: 6, wind: 6, gust: 9, pop: 35, base: 10, cool: 2 };
  thread('al-20261217-1', A, ['2026-12-17', '11:00'], 'High Wind Warning', HIGH, ['2026-12-18', '12:00'], ['2026-12-19', '03:00']);
  ack('2026-12-17', '12:30', 'al-20261217-1');
  issue('cinder', 'src-pfo', '2026-12-18', '03:00', gusty);
  me(at('2026-12-18', '06:50', A), 'watches.create', { id: CABIN, label: 'Drive up Friday', start: iso('2026-12-18', '15:00', A), end: iso('2026-12-18', '20:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 60, unit: 'km/h' }] });
  me(at('2026-12-18', '12:05', A), 'watches.update', app => ({ id: watchOf(app, 'Drive up Friday', iso('2026-12-18', '15:00', A)).id, patch: { label: 'Drive up Saturday', start: iso('2026-12-19', '08:00', A), end: iso('2026-12-19', '12:00', A) } }));
  issue('cinder', 'src-pfo', '2026-12-18', '15:00', gusty);
  issue('cinder', 'src-pfo', '2026-12-19', '03:00', { ...gusty, wind: 1, gust: 1 });
  observe('cinder', '2026-12-19', '09:40', { ...gusty, wind: 1, gust: 1 });
  // Christmas at Mom's on the coast.
  thread('al-20261221-1', B, ['2026-12-21', '10:00'], 'Wind Advisory', COAST, ['2026-12-22', '04:00'], ['2026-12-22', '20:00'], { description: 'South gusts are expected along the coast ahead of a front.', cancel: { at: ['2026-12-22', '09:00'], description: 'The front weakened offshore and winds stayed below advisory levels.' } });
  thread('al-20261223-1', B, ['2026-12-23', '15:00'], 'Coastal Flood Advisory', BAY, ['2026-12-24', '07:00'], ['2026-12-24', '13:00']);
  ack('2026-12-23', '18:10', 'al-20261223-1');
  const showers = { center: at('2026-12-24', '17:00', B), width: 4, pop: 45, wind: 5, gust: 6, cool: 2 };
  issue('marrow', 'src-skyline', '2026-12-23', '18:00', showers);
  me(at('2026-12-23', '19:30', A), 'watches.create', { id: MOM, label: 'Christmas Eve walk', start: iso('2026-12-24', '13:00', B), end: iso('2026-12-24', '15:00', B), source_id: 'src-skyline', conditions: [{ variable: 'pop', value: 40 }] });
  issue('marrow', 'src-skyline', '2026-12-24', '06:00', { ...showers, center: at('2026-12-24', '19:00', B) });
  observe('marrow', '2026-12-24', '14:10', { ...showers, center: at('2026-12-24', '19:00', B) });
  // Notices at 22:15 over the holidays: quiet hours now start at 21:30.
  me(at('2026-12-27', '09:10', A), 'preferences.update', { patch: { quiet_hours: { enabled: true, start: '21:30', end: '07:00' } } });
  // The New Year storm, in effect at the clock, and the drive she watches for New Year's Day.
  thread('al-20261229-1', A, ['2026-12-29', '14:00'], 'Winter Storm Warning', PASS, ['2026-12-31', '12:00'], ['2027-01-01', '18:00'], {
    updates: [{ at: ['2026-12-31', '09:00'], ends: ['2027-01-02', '06:00'], description: 'Heavy snow will last into Saturday morning over the pass.' }],
  });
  ack('2026-12-29', '18:30', 'al-20261229-1');
  const newYear = { center: at('2027-01-01', '03:00', A), width: 10, wind: 9, gust: 13, pop: 85, base: 10, cool: 4 };
  issue('cinder', 'src-pfo', '2026-12-30', '15:00', newYear);
  me(at('2026-12-30', '19:45', A), 'watches.create', { id: CABIN, label: 'Drive up New Year\'s Day', start: iso('2027-01-01', '09:00', A), end: iso('2027-01-01', '13:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 60, unit: 'km/h' }, { variable: 'alert', category: 'winter', min_severity: 'severe' }] });
  // The last day: every place's air-quality forecast, and both sources for the four places she follows.
  for (const key of Object.keys(P)) air(key, END, [aqiOn(END), aqiOn(addDays(END, 1)), aqiOn(addDays(END, 2))].map(v => key === 'cinder' ? Math.max(12, v - 20) : v));
  // Marrowby: Pacific rain reaching the bay late on New Year's Day, after a calm, cool last day of the year.
  const bayRain = { center: at('2027-01-02', '02:00', B), width: 7, pop: 65, wind: 7, gust: 10, cool: 2, warm: -1 };
  for (const [key, sys] of [['cinder', newYear], ['quill', { ...newYear, wind: 2, gust: 2, pop: 70 }], ['wren', { ...newYear, wind: 3, gust: 3, pop: 65 }], ['marrow', bayRain]]) {
    issue(key, 'src-pfo', END, '03:00', sys);
    issue(key, 'src-skyline', END, '06:00', { ...sys, ...(sys.pop ? { pop: sys.pop - 10 } : {}) });
    issue(key, 'src-pfo', END, '15:00', { ...sys, ...(sys.center ? { center: sys.center - 2 * HOUR } : {}) });
    observe(key, END, '17:50', sys);
  }
  me(at(END, '18:20', A), 'alerts.acknowledge', app => { const a = app.data.alerts.find(x => x.id === 'al-20261229-1'); return { id: a.id, message_id: a.messages.at(-1).message_id }; });
  step(at(END, '19:00', A), app => { const w = watchOf(app, 'Drive up New Year\'s Day', iso('2027-01-01', '09:00', A)); if (!watchOpen(w, at(END, '19:00', A))) throw Error('The New Year watch should be open at the clock.'); });
}

// ---- replay -----------------------------------------------------------------------------------
// Before REAL_END each scripted forecast issuance, observation and air-quality forecast is replaced
// by the real record for its place and time (or left out when no source has one), and the scripted
// alerts and their acknowledgements are left out: the alerts are the real ones of realAlerts().
// Every replacement and omission is written to the provenance record.
function realize(app) {
  const event = app.event.bind(app), call = app.call.bind(app), realIds = new Set(REAL.alerts.map(a => a.id)), dropped = new Set();
  const prov = { issuances: {}, observations: {}, alerts: {}, left_out: [] };
  const leave = (ev, reason) => { prov.left_out.push({ event_id: ev.event_id, at: ev.at, operation: ev.operation.replace('rainshadow.', ''), id: ev.payload.issuance_id || ev.payload.observation_id || ev.payload.alert_id, reason }); };
  app.event = ev => {
    const t = Date.parse(ev.at), op = ev.operation.replace('rainshadow.', ''), p = ev.payload;
    if (op.startsWith('alert.')) {
      if (realIds.has(p.alert_id)) return event(ev);
      if (synthetic(t) && !dropped.has(p.alert_id)) { if (op === 'alert.issued') prov.alerts[p.alert_id] = { kind: 'synthetic' }; return event(ev); }
      dropped.add(p.alert_id); return leave(ev, 'scripted alert before the real-records date: the alerts are the real ones');
    }
    if (synthetic(t) || !['forecast.issued', 'observation.recorded'].includes(op)) {
      if (op === 'forecast.issued') prov.issuances[p.issuance_id] = { kind: 'synthetic' };
      if (op === 'observation.recorded') prov.observations[p.observation_id] = { kind: 'synthetic' };
      return event(ev);
    }
    if (op === 'observation.recorded') {
      const r = REAL.observations[p.place_id + '|' + new Date(t).toISOString()];
      if (!r) return leave(ev, 'no station report in the three hours before it');
      prov.observations[p.observation_id] = { kind: 'real', station: r.station, report_utc: r.report_utc, sources: r.urls };
      const tz = P[Object.keys(P).find(k => P[k].id === p.place_id)].tz;
      return event({ ...ev, payload: { observation_id: p.observation_id, place_id: p.place_id, source_id: p.source_id, observed_at: isoAt(Date.parse(r.report_utc), tz), temp_c: r.temp_c, wind_kph: r.wind_kph, gust_kph: r.gust_kph, conditions: r.conditions, ...(r.humidity !== undefined ? { humidity: r.humidity } : {}) } });
    }
    const key = p.place_id + '|' + new Date(Date.parse(p.issued_at)).toISOString();
    if (p.source_id === 'src-aqb') {
      const r = REAL.air[p.place_id + '|' + p.issued_at.slice(0, 10)];
      if (!r) return leave(ev, REAL.problems.some(x => x.startsWith('only categories') && x.includes(p.place_id + '|' + p.issued_at.slice(0, 10))) ? 'AirNow gave only AQI categories, no AQI number, that day' : 'no AirNow forecast for the reporting area that day');
      prov.issuances[p.issuance_id] = { kind: r.derived.length ? 'mixed' : 'real', area: r.area, sources: r.urls, ...(r.derived.length ? { category_only_days: r.derived } : {}) };
      return event({ ...ev, payload: { ...p, daily: r.rows } });
    }
    const r = (p.source_id === 'src-pfo' ? REAL.forecasts : REAL.guidance)[key];
    if (!r) return leave(ev, 'no forecast products for the point at that time');
    prov.issuances[p.issuance_id] = p.source_id === 'src-pfo' ? { kind: 'real', products: [r.pfm, r.zfp], sources: r.urls } : { kind: 'mixed', station: r.station, runtime: r.runtime, sources: r.urls };
    const [h, d] = [p.hourly.length, p.daily.length];
    return event({ ...ev, payload: { ...p, hourly: r.hourly.slice(0, h), daily: r.daily.slice(0, d) } });
  };
  app.call = (name, args) => {
    if (name === 'alerts.acknowledge' && (dropped.has(args.id) || !args.message_id)) return null;
    return call(name, args);
  };
  for (const a of REAL.alerts) prov.alerts[a.id] = { kind: 'real', vtec: a.vtec, event: a.event_url, zones: a.real_zones, messages: Object.fromEntries(a.sources.map(x => [x.message_id, { action: x.action, source: x.url }])) };
  return prov;
}

function build() {
  const app = fixture({ seed: fx.base(), now: iso(START, '00:00', A), binding: fx.binding, deferStateSchema: true });
  const prov = realize(app);
  const steps = timeline(), stats = { fixture: 0, background: 0, extension: 0, real_alerts: 0, acknowledgements: 0 };
  for (const s of steps) { s.run(app, s.id); if (s.id) stats[['fixture', 'background', 'extension', 'real_alerts', 'acknowledgements'][s.group]]++; }
  app.advance(CLOCK);
  app.verify();
  return { data: app.data, stats, prov };
}

function describe(data) {
  const T = Date.parse(CLOCK), by = (list, key) => Object.fromEntries(Object.entries(list.reduce((o, x) => (o[key(x)] = (o[key(x)] || 0) + 1, o), {})).sort(([a], [b]) => (a < b ? -1 : 1)));
  return {
    regions: 2, time_zones: [A, B], places: data.places.length, zones: data.zones.length, sources: data.sources.length,
    issuances: data.issuances.length, issuances_by_source: by(data.issuances, i => i.source_id), issuances_by_place: by(data.issuances, i => i.place_id),
    observations: data.observations.length, alerts: data.alerts.length, alert_messages: data.alerts.reduce((n, a) => n + a.messages.length, 0), alerts_by_status_at_clock: by(data.alerts, a => alertStatus(a, T)),
    saved_places_at_clock: data.saved_places.length, acknowledgements: data.acknowledgements.length, watches: data.watches.length, notices: data.notices.length, activity_rows: data.activity.length,
    window: [START, END], clock: CLOCK,
  };
}
function files() {
  const { data, stats, prov } = build(), seed = JSON.stringify(data) + '\n', sha = crypto.createHash('sha256').update(seed).digest('hex');
  const records = zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'sources/noaa-records.json.gz')));
  const count = (map, kind) => Object.values(map).filter(x => x.kind === kind).length, kinds = map => ({ real: count(map, 'real'), mixed: count(map, 'mixed'), synthetic: count(map, 'synthetic') });
  const provenance = {
    schema: 'rainshadow.provenance.v1',
    description: 'Where every forecast issuance, observation and alert of seed.json comes from. kind "real": converted from the source records named; "mixed": real numbers with words written from them (Skyline Weather); "synthetic": written by dev/dataset.cjs (records after the real-records date). Every other record (places, zones, sources, saved places, preferences, watches, acknowledgements, notices, activity) is synthetic: the account and the App\'s own log of it.',
    real_records_until: new Date(REAL_END).toISOString(),
    collection: { ...REAL.raw, kept: 'outside the repository, as docs/gui-standard.md allows for raw material' },
    conversion: { tool: 'dev/noaa.cjs', file: 'sources/noaa-records.json.gz', json_sha256: crypto.createHash('sha256').update(records).digest('hex'), problems: REAL.problems },
    mapping: REAL.mapping, names: REAL.names,
    counts: { issuances: kinds(prov.issuances), observations: kinds(prov.observations), alerts: kinds(prov.alerts), left_out: prov.left_out.length },
    records: { issuances: prov.issuances, observations: prov.observations, alerts: prov.alerts },
    left_out: prov.left_out,
  };
  const collected = REAL.collected_at, raw = REAL.raw.file + ' (' + REAL.raw.bytes + ' bytes, sha256 ' + REAL.raw.sha256 + ')';
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: 'rainshadow-full-window', version: VERSION,
    description: 'Full-window evaluation dataset for Rainshadow: one account\'s use of the app from 1 January 2025 to 31 December 2026 in a two-region world of invented places, each standing for a real forecast point, station and air-quality area. Until 10 December 2026 the forecasts, observations, air-quality forecasts and alerts are real NOAA/National Weather Service and AirNow records for those points and zones (place names anonymised); the account\'s saved places, preferences, watches and acknowledgements, and every record after 10 December 2026, are synthetic. Separate from the smoke fixture (fixtures/minimal.json).',
    record_source_ids: ['noaa-nws-iem', 'epa-airnow', 'rainshadow-full-window-generator'],
    sources: [{
      source_id: 'noaa-nws-iem', kind: 'collected',
      description: 'National Weather Service records for the forecast points, stations and zones the fictional places stand for (Granby, Rocky Mountain Metropolitan Airport and Copper Mountain for the Denver/Boulder office; San Francisco, Oakland and Livermore airports for the San Francisco Bay Area office), 1 January 2025 to 10 December 2026: Point Forecast Matrices and Zone Forecast Products (the forecast office\'s issuances), GFS MOS guidance (Skyline Weather\'s numbers), ASOS station reports (observations) and the watch, warning and advisory products of the VTEC events for the eight zones (alerts), from the Iowa Environmental Mesonet\'s archive. Per-record sources: sources/provenance.json.',
      uri: 'https://mesonet.agron.iastate.edu/', license: 'Public domain: works of the U.S. National Weather Service (U.S. Government works, 17 U.S.C. 105), as archived by the Iowa Environmental Mesonet', usage: 'permitted',
      collection: { method: 'Requested with the account owner\'s browser from the archive (cgi-bin/afos/retrieve.py, api/1/nwstext, json/vtec_events_byugc.py, json/vtec_event.py, cgi-bin/request/asos.py, api/1/mos.json) into the raw file ' + raw + ', kept outside the repository; converted by dev/noaa.cjs into sources/noaa-records.json.gz.', collected_at: collected },
      generation: null,
    }, {
      source_id: 'epa-airnow', kind: 'collected',
      description: 'Air-quality forecasts (AQI) of the AirNow reporting areas the places stand for (Rocky Mountain National Park, Denver-Boulder, San Francisco, Oakland, Livermore), issued on the days of the Regional Air Board\'s outlooks, from the daily reportingarea.dat files; the days forecast with an AQI number (the days given only a category are left out).',
      uri: 'https://files.airnowtech.org/airnow/', license: 'Public U.S. EPA AirNow data, used under the AirNow Data Use Guidelines: preliminary, not fully verified data; credit to the reporting air-quality agencies and the EPA AirNow program', usage: 'permitted',
      collection: { method: 'Requested with the account owner\'s browser (range requests on files.airnowtech.org/airnow/YYYY/YYYYMMDD/reportingarea.dat) into the same raw file ' + raw + '; converted by dev/noaa.cjs.', collected_at: collected },
      generation: null,
    }, {
      source_id: 'rainshadow-full-window-generator', kind: 'synthetic',
      description: 'Generated by dev/dataset.cjs: the invented places, zones and sources; the account\'s history (dev/history.cjs and dev/build-fixture.cjs: saved places, preferences, watches, acknowledgements) and the notices and activity rows the App writes from it; the words of Skyline Weather\'s days (from its real numbers); and every record after 10 December 2026 (a scripted continuation to 31 December 2026 from closed-form toy models with seeded weather systems). No real person.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'scripted history and continuation, with the real records in place of the scripted ones until 10 December 2026, replayed through the App business functions (mulberry32 generator)', tool: 'dev/dataset.cjs with dev/build-fixture.cjs, dev/history.cjs and dev/noaa.cjs', tool_version: VERSION, seed: SEED, parameters: { ...describe(data), events: stats, provenance: provenance.counts } },
    }],
    transformations: [
      'Conversion (dev/noaa.cjs): numbers from degrees F, mph, knots and inches to degrees C, km/h and mm; the Point Forecast Matrices\' 3-hourly columns interpolated to hours, an hour\'s chance of precipitation from its column\'s chance category and the 12-hour amount shared over the hours that name a precipitation type; daily rows from the Zone Forecast Product\'s periods (its own words, in its units) with the Matrices\' highs, lows and 12-hour chances; issuances before November 2026 keep the core hourly fields. Skyline Weather\'s issuances are GFS MOS numbers with day words written from them (mixed). An observation is the station\'s newest report at most three hours before the scripted time. An alert is the products that started, extended, upgraded or cancelled a VTEC event (continuations left out), with CAP severity, urgency and certainty set from the product type and the texts cut to the App\'s limits.',
      'Anonymisation: real place, county, road and agency names in the words are replaced by fictional ones (the list is in sources/provenance.json), an alert\'s WHERE names the fictional zones and links become plain words. No person is named in the kept texts.',
      'Selection: the issuances, observations and air-quality forecasts are those of the scripted timeline (its places, dates and times); the alerts are those for a zone of a place saved when they were issued: every warning and watch, and the advisories in a category of that place\'s alert rule (' + REAL.counts.alerts + ' of ' + REAL.counts.alert_events + ' events). Scripted records no source covers are left out, not invented: sources/provenance.json lists ' + prov.left_out.length + '.',
      'None for the seed: seed.json is the App state exactly as the replay leaves it, written as compact JSON (sha256 ' + sha + ').',
    ],
    expected_counts: { records: plugin.objects(data).length, assets: 0 },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks (seed rules after every step, the state schema at the end, dev/noaa.cjs --check against the raw file, dev/coverage.cjs with real, mixed and synthetic shares by family and month, tests/dataset.integration.cjs) do not replace human review: the conversion of the real records, the anonymisation of their words, and that the account and every person are fictional. The account\'s actions were written for the history\'s toy weather, so some of them no longer follow from the real forecasts.' },
  };
  return { 'seed.json': seed, 'clock.json': JSON.stringify({ initial_time: CLOCK }, null, 2) + '\n', 'dataset.json': JSON.stringify(dataset, null, 2) + '\n', 'sources/provenance.json': JSON.stringify(provenance, null, 1) + '\n' };
}

function main() {
  const out = files();
  if (process.argv.includes('--check')) {
    const bad = Object.entries(out).filter(([name, text]) => !fs.existsSync(path.join(OUT, name)) || fs.readFileSync(path.join(OUT, name), 'utf8') !== text).map(([n]) => n);
    if (bad.length) { console.error('datasets/full-window differs from dev/dataset.cjs: ' + bad.join(', ')); process.exit(1); }
    console.log('datasets/full-window matches dev/dataset.cjs.');
    return;
  }
  fs.mkdirSync(path.join(OUT, 'sources'), { recursive: true });
  for (const [name, text] of Object.entries(out)) fs.writeFileSync(path.join(OUT, name), text);
  const d = JSON.parse(out['dataset.json']).sources[2].generation.parameters;
  console.log('Wrote datasets/full-window: seed.json ' + Buffer.byteLength(out['seed.json']) + ' bytes; ' + JSON.stringify(d.events) + '; provenance ' + JSON.stringify(d.provenance));
}

module.exports = { build, CLOCK, START, END };
if (require.main === module) main();
