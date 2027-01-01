#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/dataset.cjs          write datasets/full-window/ (the seeds, their clocks and accounts, the provenance),
//                                 contribution/dataset.json and evidence/data/labels.json
//   node dev/dataset.cjs --check  exit 1 if a committed file differs from a fresh build
//
// The full-window evaluation dataset, 1 January 2025 to 30 December 2026: 25 national seeds, one a month and one for the
// end of 2026, and 65 city seeds, six or seven for each of the ten standard cities. Every public record is a real one, as
// dev/noaa.cjs, dev/national.cjs and dev/cities.cjs read it from the archived pages; each account (its saved places,
// preferences, watches and acknowledgements, and the notices and activity the App writes from them) is invented.
//
// A national seed holds the nation at its evening clock: for the 76 forecast points of fourteen forecast offices the
// newest forecast, the hourly digital forecast, the reports of the days before and the products in effect, the offices'
// and the national centers' text products, the map of the nation's hazards with their texts, river gauges and pictures.
// Its account is Maya's, who lives among six points of the Denver/Boulder and San Francisco Bay Area offices (the first
// collection): the scripted history of the smoke fixture (dev/history.cjs, dev/build-fixture.cjs) on these real places.
// The city seeds are dev/city-seeds.cjs's.
//
// An account's history and the world's records are replayed in time order through the App's own business functions (the
// forecasts and alert messages as events, the account's actions as tool calls), so that every notice, watch evaluation
// and activity row follows the App's rules. The replay is then cut into seeds: each holds its period's records, what they
// refer to and the account as it was at the period's end, its clock. One env.load_seed request is capped at 2 MiB; every
// seed is below it.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const plugin = require('../plugin.cjs');
const { compile } = require('../tests/schema-validator.cjs');
const { HOUR, DAY, isoAt, localDate, localMinutes, localToInstant, addDays, ms } = require('../src/util.cjs');
const { alertOpen, watchOpen, latestMessage, sharesZone } = require('../src/model.cjs');
const { toTable, headlineOf } = require('../src/rows.cjs');
const { reported } = require('../src/metar.cjs');
const { DEFAULT_CLOCK } = require('./noaa.cjs');
const BINDING = require('../fixtures/binding.json');
const fx = require('./build-fixture.cjs'), H = require('./history.cjs'), CITY = require('./city-seeds.cjs');

const VERSION = '4.0.0', SEED = 20251217;
const range = (min, max) => ({ min, max });
const SKY_CLASSES = {
  nws: { CL: range(0, 5), FW: range(5, 25), SC: range(25, 50), B1: range(50, 69), B2: range(69, 87), OV: range(87, 100) },
  'gfs-mos': { CL: range(0, 0), FW: range(1, 25), SC: range(26, 50), BK: range(51, 99), OV: range(100, 100) },
};
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window');
const REC = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'sources/noaa-records.json.gz'))).toString('utf8'));
// Every seed's evening (dev/national.cjs): the forecasts, reports, products, gauges and pictures of all 76 points and the
// nation at the 25 clocks.
const NAT = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'sources/national-records.json.gz'))).toString('utf8'));
const WP = REC.world, REAL_END = ms(REC.real_end), DEFAULT_AT = DEFAULT_CLOCK, bare = ({ pages, page, ...x }) => x;
// The six points the account's history plays on come first, with what the second collection adds to them: their office,
// and their county (some products are written for counties).
const MORE = new Map(NAT.world.places.map(p => [p.id, p]));
const worldPlace = ({ short, known, by_zone, wfo, pfm, ...p }) => p;
const W = {
  offices: NAT.world.offices.map(bare),
  places: [...WP.places.map(p => { const m = MORE.get(p.id); return { ...bare(p), zone_ids: [...p.zone_ids, m.zone_ids.at(-1)], office_id: m.office_id }; }),
    ...NAT.world.places.filter(p => !p.known).map(p => worldPlace(bare(p)))],
  zones: [...WP.zones.map(bare), ...NAT.world.zones.filter(z => !WP.zones.some(x => x.id === z.id)).map(bare)],
  // What a class of cloud cover stands for, in per cent of the sky: the forecast matrices' classes as the "PFM
  // Specifications" define them, the MOS guidance's as MDL's technical bulletin does (in eighths of the sky).
  sources: WP.sources.map(s => ({ ...s, ...(SKY_CLASSES[s.id] ? { sky_classes: SKY_CLASSES[s.id] } : {}) })),
};
const FOLLOWED = W.places.slice(0, WP.places.length);
const A = 'America/Denver', B = 'America/Los_Angeles';
const at = (date, hhmm, tz) => localToInstant(date, hhmm, tz);
const iso = (date, hhmm, tz) => isoAt(at(date, hhmm, tz), tz);
const START = '2025-01-01', END = '2026-12-30', CLOCK = isoAt(DEFAULT_AT, A), END_CLOCK = isoAt(REAL_END, A);
const schemas = { seed: compile(require('../schemas/seed.schema.json'), path.join(ROOT, 'schemas')), event: compile(require('../schemas/events.schema.json'), path.join(ROOT, 'schemas')) };
const tools = new Map(require('../tools.json').map(t => [t.name, compile(t.inputSchema, ROOT)]));

// ---- the fixture's world, and what stands for it here ---------------------------------------------------------------
const PLACE = { 'pl-wren-lake': 'pl-granby', 'pl-quillmere': 'pl-rocky-mountain-airport', 'pl-cinderhorn-pass': 'pl-copper-mountain', 'pl-port-brindle': 'pl-san-francisco-airport', 'pl-marrowby': 'pl-oakland-airport', 'pl-tamsin-heights': 'pl-livermore-airport' };
const SOURCE = { 'src-pfo': 'nws', 'src-skyline': 'gfs-mos' };
const SHORT = { ...Object.fromEntries(NAT.world.places.filter(p => !p.known).map(p => [p.id, p.short])), 'pl-granby': 'granby', 'pl-rocky-mountain-airport': 'bjc', 'pl-copper-mountain': 'copper', 'pl-san-francisco-airport': 'sfo', 'pl-oakland-airport': 'oak', 'pl-livermore-airport': 'lvk' };
const TZ = Object.fromEntries(W.places.map(p => [p.id, p.timezone]));
const MOM = 'pl-oakland-airport', CABIN = 'pl-copper-mountain', LAKE = 'pl-granby';
// Thresholds the account holder gave in km/h, in the miles per hour she uses with this account.
const MPH = { 60: 40, 70: 45 };
const compact = t => isoAt(t, 'UTC').slice(0, 16).replace(/[-:T]/g, '');

// ---- a seeded generator for the hours between an alert and its acknowledgement ---------------------------------------
let state = SEED;
function rand() { state = (state + 0x6D2B79F5) | 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

// ---- the replay: the App's business functions on one working state ---------------------------------------------------
// Like tests/harness.cjs, but without a copy of the whole state per call: the App's seed rules still run after every
// event (applyEvent checks them), tool arguments are checked against tools.json, and the state schema per seed.
function replay(seed, now) {
  let data = seed, requests = 0;
  const ctx = { app_id: 'rainshadow', run_id: 'dataset', role: 'agent', virtual_now: now, binding: BINDING };
  return {
    ctx,
    get data() { return data; },
    get now() { return ctx.virtual_now; },
    event(ev) {
      if (!schemas.event(ev)) throw Error('Event does not match the events schema: ' + ev.event_id + ' ' + JSON.stringify(ev).slice(0, 300));
      if (ms(ev.at) < ms(ctx.virtual_now)) throw Error('Event ' + ev.event_id + ' at ' + ev.at + ' is before the clock ' + ctx.virtual_now);
      data = plugin.applyEvent({ ...ctx, role: 'infra', virtual_now: ev.at }, data, ev);
      ctx.virtual_now = ev.at;
    },
    call(name, args) {
      const full = 'rainshadow.' + name, input = { request_id: 'unit-' + (++requests), ...args };
      if (!tools.get(full)({ expected_version: { epoch: 1, revision: 0 }, ...input })) throw Error('Arguments do not match ' + full + ': ' + JSON.stringify(args));
      const out = plugin.handleTool(ctx, data, full, input);
      data = out.data;
      return out.result;
    },
    advance(t) { if (ms(t) > ms(ctx.virtual_now)) ctx.virtual_now = t; },
  };
}

function base() {
  return {
    account_id: 'rainshadow-maya', owner_person_id: 'person-maya',
    offices: W.offices, zones: W.zones, places: W.places, sources: W.sources, issuances: [], observations: [], alerts: [],
    // The account as it was opened: nothing saved, no quiet hours and no email copies yet; US units.
    preferences: { units: 'us', default_source_id: 'nws', timezone: A, quiet_hours: { enabled: false, start: '22:00', end: '07:00' }, email_notices: false },
    saved_places: [], acknowledgements: [], watches: [], notices: [], activity: [],
  };
}

// ---- the real records, by what the timeline asks for ------------------------------------------------------------------
const PAGES = REC.pages;
const issuances = { nws: [], 'gfs-mos': [] };
for (const i of REC.issuances) issuances[i.source_id].push(i);
for (const list of Object.values(issuances)) list.sort((a, b) => ms(a.issued_at) - ms(b.issued_at));
const issuanceId = i => (i.source_id === 'nws' ? 'iss-nws-' : 'iss-mos-') + SHORT[i.place_id] + '-' + compact(ms(i.issued_at));
// The newest issuance of a source for a place issued at or before t (and, for guidance, at most a day before it).
function newest(source, placeId, t, within = Infinity) {
  let best = null;
  for (const i of issuances[source]) if (i.place_id === placeId && ms(i.issued_at) <= t && t - ms(i.issued_at) <= within) best = i;
  return best;
}

const PROV = { issuances: {}, observations: {}, logs: {}, alerts: {}, national: {}, left_out: [] };
const pageOf = k => PAGES[k];
// A day as the seeds store it: a headline that is the first sentence of its words is left to the App to read from them.
function lean(day) {
  const { headline, night_headline, ...d } = day, out = {};
  for (const k of Object.keys(day)) if (!(k === 'headline' && headline === headlineOf(d.summary ?? '')) && !(k === 'night_headline' && night_headline === headlineOf(d.night_summary ?? ''))) out[k] = day[k];
  return out;
}
function forecastEvent(eventId, t, real) {
  const tz = TZ[real.place_id], id = issuanceId(real);
  PROV.issuances[id] = { label: 'real', source: 'noaa-nws-iem', pages: real.pages.map(pageOf), products: real.products.map(p => p.id) };
  return {
    event_id: eventId, at: isoAt(t, tz), operation: 'rainshadow.forecast.issued',
    payload: { issuance_id: id, source_id: real.source_id, place_id: real.place_id, issued_at: real.issued_at, products: real.products, elements: real.elements, hours: toTable(real.hourly), daily: real.daily.map(lean) },
  };
}
// The fixture's scripted world records: its forecasts become the real ones of their place and time (scheduled on their
// own, at the real issue time); its observations and alerts are left out, the real ones being added on their own.
function scriptedForecasts() {
  const out = [], fake = { data: { watches: [], alerts: [], saved_places: [], issuances: [], places: [], notices: [] }, ctx: {}, advance() {}, call() {}, event(ev) { if (ev.operation === 'rainshadow.forecast.issued') out.push(ev); } };
  for (const s of fx.steps) { try { s.run(fake, 'scan'); } catch { /* an account step needs the replayed state: not a forecast */ } }
  return out.map(ev => ({ t: ms(ev.at), place: PLACE[ev.payload.place_id], source: SOURCE[ev.payload.source_id] }));
}
// What the timeline asks for at time t, as the real record: a forecast of the office or of the guidance issued by then.
function realFor(want) {
  const { t, place, source } = want, tz = TZ[place];
  const real = newest(source, place, t, want.within ?? (source === 'gfs-mos' ? DAY : 4 * DAY));
  if (!real) { PROV.left_out.push({ at: isoAt(t, tz), what: source + ' forecast', place, reason: 'no forecast products for the point by then' }); return null; }
  return { t: ms(real.issued_at), real };
}

// ---- the timeline -----------------------------------------------------------------------------------------------------
// A step is { t, group, order, id, run(app, id) }. The fixture's own steps keep their numbering (seed-ev-NNN); the
// others are numbered per group.
function timeline() {
  state = SEED;
  const all = [], fixtureSteps = [...fx.steps].filter(s => s.numbered).sort((a, b) => a.t - b.t || a.order - b.order);
  let n = 0;
  for (const s of fixtureSteps) all.push({ t: s.t, group: 0, order: all.length, id: 'seed-ev-' + String(++n).padStart(3, '0'), run: s.run });
  const counters = {}, prefix = { 1: 'fc-ev-', 2: 'ext-ev-', 3: 'nws-ev-', 4: 'acc-ev-' };
  const push = (group, t, run) => all.push({ t, group, order: all.length, id: prefix[group] + String(counters[group] = (counters[group] || 0) + 1).padStart(4, '0'), run });
  const me = group => (t, name, args) => push(group, t, (app, id) => {
    app.advance(isoAt(t, A));
    const a = typeof args === 'function' ? args(app) : args;
    if (a) app.call(name, { ...a, request_id: id.replace('-ev-', '-req-') });
  });
  // The forecasts the history, the steady schedule, the last week and the account's plans ask for, each once, at
  // the time it was issued.
  const wants = [...scriptedForecasts(), ...background(), ...monthEnds(), ...lastWeek(), ...holidayWeeks(), ...accountForecasts()].sort((a, b) => a.t - b.t);
  const scheduled = new Map();
  for (const w of wants) {
    const r = realFor(w);
    if (!r) continue;
    const key = issuanceId(r.real);
    if (!scheduled.has(key)) scheduled.set(key, r);
  }
  for (const r of [...scheduled.values()].sort((a, b) => a.t - b.t)) push(1, r.t, (app, id) => app.event(forecastEvent(id, r.t, r.real)));
  account(me(2));
  realAlerts(push);
  acknowledgements(me(4));
  return all.sort((a, b) => a.t - b.t || a.group - b.group || a.order - b.order);
}

// The steady records a weather app keeps: the forecast office's issuance for Rocky Mountain Airport every other Monday.
function background() {
  const out = [];
  for (let date = '2025-01-06'; date <= '2026-12-14'; date = addDays(date, 14)) out.push({ t: at(date, '05:00', A), place: 'pl-rocky-mountain-airport', source: 'nws', within: DAY });
  return out;
}

// The evening each monthly seed is loaded at (the last day of the month, 20:00 in Denver): the forecast office's
// latest issuance for every place, so that every seed opens with the forecast of its evening.
function monthEnds() {
  const out = [];
  for (let m = '2025-01'; m <= '2026-11'; m = addDays(m + '-28', 7).slice(0, 7)) {
    const [y, mo] = m.split('-').map(Number), last = new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
    for (const place of FOLLOWED) {
      out.push({ t: at(last, '19:59', A), place: place.id, source: 'nws', within: DAY });
      // June and July 2025, when the account read GFS MOS by default: its afternoon run too.
      if (m === '2025-06' || m === '2025-07') out.push({ t: at(last, '19:59', A), place: place.id, source: 'gfs-mos', within: 12 * HOUR });
    }
  }
  return out;
}

// The days the default seed opens on: for her mother's house and the cabin the forecast office's afternoon issuance of 11
// to 14 December and both issuances of the 15th to the 17th, for the other four places the afternoon one of the last three
// days, and GFS MOS of the last three mornings.
function lastWeek() {
  const out = [];
  for (const place of FOLLOWED) for (let date = '2026-12-11'; date <= '2026-12-17'; date = addDays(date, 1)) {
    const tz = place.timezone, own = place.id === MOM || place.id === CABIN, last = date >= '2026-12-15';
    for (const hhmm of last && own ? ['06:00', '18:00'] : own || last ? ['18:00'] : []) out.push({ t: Math.min(at(date, hhmm, tz), DEFAULT_AT - 1), place: place.id, source: 'nws', within: 9 * HOUR });
    if (last && (own || date === '2026-12-17')) out.push({ t: Math.min(at(date, '12:00', tz), DEFAULT_AT - 1), place: place.id, source: 'gfs-mos', within: 12 * HOUR });
  }
  return out;
}
// The days the last seed opens on, 18 to 30 December 2026: the morning issuance for her mother's house and the cabin
// every day with GFS MOS on the last, for the other places on the last day.
function holidayWeeks() {
  const out = [];
  for (const place of FOLLOWED) for (let date = '2026-12-18'; date <= END; date = addDays(date, 1)) {
    const own = place.id === MOM || place.id === CABIN;
    if (own || date === END) out.push({ t: Math.min(at(date, '12:00', place.timezone), REAL_END - 1), place: place.id, source: 'nws', within: 9 * HOUR });
    if (own && date === END) out.push({ t: at(date, '12:00', place.timezone), place: place.id, source: 'gfs-mos', within: 12 * HOUR });
  }
  return out;
}

// The account holder's own plans between the fixture's end and the clock, on these places: a walk with her mother on
// Thanksgiving, the drive up on 4 December, and on the evening of the clock the next day's drive and Saturday's walk.
function accountForecasts() {
  return [...[[MOM, at('2026-11-25', '15:30', B)], [MOM, at('2026-11-26', '04:30', B)], [CABIN, at('2026-12-04', '05:30', A)], [CABIN, at('2026-12-04', '13:30', A)]]
    .map(([place, t]) => ({ t, place, source: 'nws', within: 2 * DAY })), ...['2026-12-22', '2026-12-23', '2026-12-24'].map(d => ({ t: at(d, '12:00', B), place: MOM, source: 'gfs-mos', within: DAY }))];
}
function account(me) {
  me(at('2026-11-25', '20:15', A), 'watches.create', { id: MOM, label: 'Thanksgiving walk', start: iso('2026-11-26', '10:00', B), end: iso('2026-11-26', '12:00', B), conditions: [{ variable: 'pop', value: 40 }] });
  me(at('2026-12-04', '06:50', A), 'watches.create', { id: CABIN, label: 'Drive up Friday', start: iso('2026-12-04', '15:00', A), end: iso('2026-12-04', '20:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 40, unit: 'mph' }] });
  me(at('2026-12-17', '19:20', A), 'watches.create', { id: CABIN, label: 'Drive up Friday', start: iso('2026-12-18', '15:00', A), end: iso('2026-12-18', '20:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 40, unit: 'mph' }, { variable: 'alert', category: 'winter', min_severity: 'severe' }] });
  me(at('2026-12-17', '19:35', A), 'watches.create', { id: MOM, label: 'Mom\'s walk', start: iso('2026-12-19', '10:00', B), end: iso('2026-12-19', '13:00', B), conditions: [{ variable: 'pop', value: 40 }, { variable: 'alert', category: 'air_quality', min_severity: 'moderate' }] });
  holidays(me);
}
// After the default clock, on the real forecasts and alerts of the last two weeks of 2026: gusts and a winter weather
// advisory on the pass bring the drive home forward a day; Christmas with her mother, between coastal floods; the flight
// home a day before the wind storm of the 29th; and on the evening of the last clock the plans for New Year at the cabin.
const watchOf = (app, label, start) => { const w = app.data.watches.find(x => x.label === label && x.start === start); if (!w) throw Error('No watch ' + label + ' ' + start); return w.id; };
function holidays(me) {
  const gust = value => ({ variable: 'wind_gust', op: 'gte', value, unit: 'mph' });
  // A week of coastal flood messages every few hours: no more copies by email.
  me(at('2026-12-19', '18:30', A), 'preferences.update', { patch: { email_notices: false } });
  me(at('2026-12-19', '18:40', A), 'watches.create', { id: CABIN, label: 'Drive home Monday', start: iso('2026-12-21', '10:00', A), end: iso('2026-12-21', '15:00', A), conditions: [gust(40), { variable: 'alert', category: 'winter', min_severity: 'moderate' }] });
  me(at('2026-12-20', '08:20', A), 'watches.update', app => ({ id: watchOf(app, 'Drive home Monday', iso('2026-12-21', '10:00', A)), patch: { label: 'Drive home Sunday', start: iso('2026-12-20', '12:00', A), end: iso('2026-12-20', '17:00', A) } }));
  me(at('2026-12-21', '19:30', A), 'watches.create', { id: MOM, label: 'Landing in Oakland', start: iso('2026-12-23', '09:00', B), end: iso('2026-12-23', '13:00', B), conditions: [gust(35), { variable: 'pop', value: 60 }] });
  me(at('2026-12-22', '21:05', A), 'watches.create', { id: MOM, label: 'Christmas Eve walk', start: iso('2026-12-24', '13:00', B), end: iso('2026-12-24', '15:00', B), source_id: 'gfs-mos', conditions: [{ variable: 'pop', value: 40 }] });
  me(at('2026-12-24', '20:10', B), 'watches.create', { id: MOM, label: 'Walk after Christmas', start: iso('2026-12-26', '10:00', B), end: iso('2026-12-26', '13:00', B), conditions: [{ variable: 'pop', value: 40 }] });
  me(at('2026-12-25', '18:35', B), 'watches.update', app => ({ id: watchOf(app, 'Walk after Christmas', iso('2026-12-26', '10:00', B)), patch: { start: iso('2026-12-27', '11:00', B), end: iso('2026-12-27', '14:00', B) } }));
  // Notices at 22:15 over the holidays: quiet hours now start at 21:30.
  me(at('2026-12-27', '09:10', B), 'preferences.update', { patch: { quiet_hours: { enabled: true, start: '21:30', end: '07:00' } } });
  me(at('2026-12-27', '12:30', B), 'watches.create', { id: MOM, label: 'Flight home Tuesday', start: iso('2026-12-29', '16:00', B), end: iso('2026-12-29', '20:00', B), conditions: [gust(40), { variable: 'alert', category: 'wind', min_severity: 'severe' }] });
  me(at('2026-12-28', '08:15', B), 'watches.update', app => ({ id: watchOf(app, 'Flight home Tuesday', iso('2026-12-29', '16:00', B)), patch: { label: 'Flight home Monday', start: iso('2026-12-28', '16:00', B), end: iso('2026-12-28', '20:00', B) } }));
  me(at(END, '19:45', A), 'watches.create', { id: CABIN, label: 'Drive up New Year\'s Day', start: iso('2027-01-01', '09:00', A), end: iso('2027-01-01', '13:00', A), conditions: [gust(40), { variable: 'alert', category: 'winter', min_severity: 'severe' }] });
  me(at(END, '19:52', A), 'watches.create', { id: CABIN, label: 'Drive down Sunday', start: iso('2027-01-03', '11:00', A), end: iso('2027-01-03', '16:00', A), conditions: [{ variable: 'pop', value: 60 }, { variable: 'alert', category: 'winter', min_severity: 'moderate' }] });
}

// Every real alert thread: each product that named one of the zones is a message of its thread, as an App event.
const KEEP_MESSAGE = ['message_id', 'type', 'sent_at', 'event', 'severity', 'urgency', 'certainty', 'onset', 'ends', 'headline', 'description', 'instruction', 'product_id', 'action', 'vtec', 'title', 'office', 'issued', 'ugc', 'codes', 'areas'];
const mixedAlert = changed => ({
  fields: ['messages.severity', 'messages.urgency', 'messages.certainty', ...changed],
  reason: 'The archive keeps the text products, not their CAP messages: severity, urgency and certainty are set from the event type (warning: severe, likely, expected; watch: severe, possible, future; advisory: moderate or minor, likely, expected; statement: minor)' + (changed.length ? '; web addresses in the text are written without "https://", "http://" or "www." and a telephone number as "(number left out)", because the real-data check admits neither' : '') + '.',
});
function realAlerts(push) {
  for (const a of REC.threads) {
    const tz = a.id.includes('-bou-') ? A : B, messages = a.messages.filter(m => ms(m.sent_at) <= REAL_END);
    if (!messages.length) continue;
    PROV.alerts[a.id] = { label: 'mixed', source: 'noaa-nws-iem', page: pageOf(a.page), vtec: a.vtec, products: a.products,
      ...mixedAlert(a.changed) };
    messages.forEach((m, k) => {
      const message = Object.fromEntries(KEEP_MESSAGE.filter(x => m[x] !== undefined).map(x => [x, m[x]]));
      const ev = id => ({ event_id: id, at: m.sent_at, operation: 'rainshadow.' + (k === 0 ? 'alert.issued' : m.type === 'cancel' ? 'alert.cancelled' : 'alert.updated'),
        payload: k === 0 ? { alert_id: a.id, source_id: a.source_id, category: a.category, zone_ids: a.zone_ids, message } : { alert_id: a.id, message } });
      push(3, ms(m.sent_at), (app, id) => app.event(ev(id)));
    });
  }
}

// The account holder's acknowledgements, as the history has her: every flood alert for her mother's house, and the
// winter storm and blizzard warnings for the pass her cabin road crosses, one to four hours after they arrive (at
// 07:30 when they arrive at night); never one that has ended or been cancelled by then, nor for a place not saved.
function acknowledgements(me) {
  for (const a of REC.threads) {
    const first = a.messages[0];
    const mom = a.category === 'flood' && a.zone_ids.some(z => W.places.find(p => p.id === MOM).zone_ids.includes(z));
    const cabin = ['Winter Storm Warning', 'Blizzard Warning'].includes(first.event) && a.zone_ids.some(z => W.places.find(p => p.id === CABIN).zone_ids.includes(z));
    if (!mom && !cabin) continue;
    let t = ms(first.sent_at) + between(60, 240) * 60000;
    const minute = localMinutes(t, A);
    if (minute >= 22 * 60 || minute < 7 * 60 + 30) t = at(minute >= 22 * 60 ? addDays(localDate(t, A), 1) : localDate(t, A), '07:30', A);
    if (t >= REAL_END) continue;
    me(t, 'alerts.acknowledge', app => {
      const thread = app.data.alerts.find(x => x.id === a.id), saved = app.data.saved_places.some(s => s.place_id === (mom ? MOM : CABIN));
      if (!thread || !saved || !alertOpen(thread, t)) return null;
      return { id: a.id, message_id: latestMessage(thread).message_id };
    });
  }
}

// ---- the fixture's calls on this account: its places, its sources, its units --------------------------------------
function translate(name, args) {
  if (!args) return null;
  const out = JSON.parse(JSON.stringify(args));
  if (out.id && PLACE[out.id]) out.id = PLACE[out.id];
  if (out.source_id && SOURCE[out.source_id]) out.source_id = SOURCE[out.source_id];
  if (out.patch?.default_source_id) out.patch.default_source_id = SOURCE[out.patch.default_source_id] ?? out.patch.default_source_id;
  if (out.patch?.source_id) out.patch.source_id = SOURCE[out.patch.source_id] ?? out.patch.source_id;
  for (const list of [out.conditions, out.patch?.conditions]) for (const c of list ?? []) {
    if (c.unit === 'km/h') { c.unit = 'mph'; c.value = MPH[c.value] ?? Math.round(c.value / 1.609344 / 5) * 5; }
    if (c.unit === 'C') { c.unit = 'F'; c.value = Math.round(c.value * 9 / 5 + 32); }
    if (c.unit === 'mm') { c.unit = 'in'; c.value = Math.round(c.value / 25.4 * 100) / 100; }
    // The forecast offices forecast no feels-like temperature: the heat of her mother's walks is read from the temperature.
    if (c.variable === 'apparent_temp') c.variable = 'temp';
  }
  // Acknowledgements of the fixture's own alerts: its alerts are not part of this dataset.
  if (name === 'alerts.acknowledge' && !REC.threads.some(a => a.id === out.id)) return null;
  return out;
}

// ---- build: the replay, then the seeds ---------------------------------------------------------------------------------
// only and finish: for a look at the parts of the seeds while authoring.
let close = null;
function build({ only, finish: own } = {}) {
  close = own ?? finish;
  Object.assign(PROV, { issuances: {}, observations: {}, logs: {}, alerts: {}, national: {}, left_out: [] });
  // The replay opens before the window: a few events of New Year's Day 2025 were announced on 31 December 2024.
  const app = replay(base(), iso('2024-12-30', '00:00', A));
  const steps = timeline();
  // The fixture's steps call event() and call() with its own world: their records become the real ones, their
  // places, sources and units this account's. The dataset's own steps call the replay directly.
  // A real forecast that two scheduled times both map to is stored once.
  const stored = new Set();
  const once = ev => {
    if (!ev) return;
    if (ev.operation === 'rainshadow.forecast.issued') { if (stored.has(ev.payload.issuance_id)) return; stored.add(ev.payload.issuance_id); }
    app.event(ev);
  };
  const fixtureRunner = {
    get data() { return app.data; }, ctx: app.ctx, advance: t => app.advance(t),
    event: () => {},   // the fixture's world records: scheduled as real ones (forecasts) or left out
    call: (name, args) => { const a = translate(name, args); return a ? app.call(name, a) : null; },
  };
  const ownRunner = { get data() { return app.data; }, ctx: app.ctx, advance: t => app.advance(t), event: once, call: (name, args) => app.call(name, args) };
  const cuts = periods(), seeds = [];
  let next = 0;
  for (const s of steps) {
    while (next < cuts.length && s.t > cuts[next].clockMs) { app.advance(cuts[next].clock); seeds.push(slice(app.data, cuts[next], seeds.length ? cuts[next - 1] : null)); next++; }
    const runner = s.group === 0 ? fixtureRunner : ownRunner;
    try { s.run(runner, s.id); } catch (e) { e.message = 'step ' + s.id + ' at ' + isoAt(s.t, A) + ': ' + e.message; throw e; }
  }
  while (next < cuts.length) { app.advance(cuts[next].clock); seeds.push(slice(app.data, cuts[next], next ? cuts[next - 1] : null)); next++; }
  if (only !== 'national') for (const slug of CITY.slugs()) seeds.push(...CITY.seedsOf(slug, parts()));
  return { seeds, final: app.data };
}

// One seed a month, each with its clock at 20:00 in Denver on the month's last day; the December seed, the default, ends at
// 20:00 on the 17th, and the last one at 20:00 on 30 December, the evening the records were collected.
function periods() {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate(), date = y + '-' + String(m).padStart(2, '0') + '-' + String(last).padStart(2, '0');
    const clock = y === 2026 && m === 12 ? CLOCK : iso(date, '20:00', A);
    out.push({ name: date.slice(0, 7), clock, clockMs: ms(clock) });
  }
  out.push({ name: '2026-12-late', clock: END_CLOCK, clockMs: ms(END_CLOCK) });
  return out;
}

// The records of one period and what they refer to, with the account as it is at the period's clock.
function slice(data, period, previous) {
  const from = previous ? previous.clockMs : -Infinity, to = period.clockMs, inside = t => ms(t) > from && ms(t) <= to;
  const d = JSON.parse(JSON.stringify(data));
  const watches = d.watches.filter(w => inside(w.created_at) || (w.updated_at && inside(w.updated_at)) || (w.cancelled_at && inside(w.cancelled_at)) || watchOpen(w, to) || ms(w.end) > from && ms(w.start) <= to);
  const notices = d.notices.filter(n => inside(n.created_at));
  const acks = d.acknowledgements.filter(a => inside(a.acknowledged_at));
  const wantAlerts = new Set([...acks.map(a => a.alert_id), ...notices.filter(n => n.object.type === 'alert').map(n => n.object.id),
    ...watches.flatMap(w => w.evaluation.conditions.flatMap(c => c.matches.map(m => m.alert_id).filter(Boolean)))]);
  for (const n of notices) if (n.object.type === 'watch' && !watches.some(w => w.id === n.object.id)) watches.push(d.watches.find(w => w.id === n.object.id));
  // The alerts of the month for her saved places' zones, those in effect or announced, and those her records name.
  const near = d.places.filter(p => d.saved_places.some(s => s.place_id === p.id));
  const alerts = d.alerts.filter(a => (a.messages.some(m => inside(m.sent_at)) && near.some(p => sharesZone(p, a))) || alertOpen(a, to) || wantAlerts.has(a.id));
  const wantIssuances = new Set(watches.map(w => w.evaluation.issuance?.id).filter(Boolean));
  // The latest issuance of each source for each place, so that a seed opens on its places' current forecasts.
  const latest = new Map();
  for (const i of d.issuances) { const k = i.place_id + '|' + i.source_id; if (!latest.has(k) || ms(i.issued_at) > ms(latest.get(k).issued_at)) latest.set(k, i); }
  for (const i of latest.values()) wantIssuances.add(i.id);
  // The last seed has the most alerts: of the forecasts of her places it keeps those of its last week and those her watches name.
  const recent = i => period.name !== '2026-12-late' || ms(i.issued_at) > to - 7 * DAY;
  const issuances = d.issuances.filter(i => (inside(i.issued_at) && recent(i)) || wantIssuances.has(i.id));
  const c = NAT.clocks.find(x => x.name === period.name);
  if (ms(c.clock) !== period.clockMs) throw Error('The clock of ' + period.name + ' is not the collection\'s');
  const more = clockRecords(c, {}), own = realObservations(from, to).map(o => ({ ...o, page: pageOf(o.page) })), six = new Set(own.map(o => o.place_id));
  const mine = CITY.logsOf([...c.observations.filter(o => six.has(o.place_id)).map(o => ({ ...o, page: natPage(o.page) })), ...own], NAT.world.places), known = new Set(mine.map(l => l.place_id));
  for (const l of mine) PROV.logs[l.id] ??= { label: 'real', source: 'noaa-nws-iem', page: l.page };
  issuances.push(...more.issuances);
  alerts.push(...more.alerts);
  // The reports of the six points come from the first collection with the clock's, those of the others from the clock's.
  const logs = [...mine.map(({ page, ...l }) => l), ...more.station_logs.filter(l => !known.has(l.place_id))], days3 = new Map([...more.three_days].filter(([id]) => !known.has(id)));
  const seed = {
    account_id: d.account_id, owner_person_id: d.owner_person_id, offices: d.offices, products: more.products, hazard_maps: more.hazard_maps, gauges: more.gauges, pictures: more.pictures, zones: d.zones,
    places: d.places.map(p => ({ ...p, drought: more.drought.get(p.id) })), sources: d.sources, issuances, observations: [], station_logs: logs, alerts, preferences: d.preferences, saved_places: d.saved_places, acknowledgements: acks,
    watches: watches.sort((a, b) => (a.id < b.id ? -1 : 1)), notices, activity: d.activity.filter(r => inside(r.at)),
  };
  return close(period, seed, more.further, days3);
}
// One env.load_seed request holds 2 MiB: the further products go in one by one, in their order, up to 48 KiB below it. The
// rest of the request is the binding, the policies and the App's bundle, which the runtime's verifier sends beside the seed.
const SEED_BYTES = 2 * 1024 * 1024 - 48 * 1024;
const BUSY = ['LAX', 'DFW', 'DEN', 'JFK', 'EWR', 'LGA', 'MDW', 'IAD', 'BWI', 'FLL', 'HOU', 'AUS'];
function finish(period, seed, further, days3 = new Map()) {
  let size = Buffer.byteLength(JSON.stringify(seed));
  if (size > SEED_BYTES) throw Error('Seed ' + period.name + ' holds ' + size + ' bytes without the further products');
  // First, for an office with text products of fewer than five kinds (the zone forecasts of its points are one, the texts of
  // alerts none), the shortest that give it another kind; then the others in their order.
  const regular = p => !/^(NPW|WSW|CFW|MWW|MWS|SMW|RFW|FFA|FLW|FLS|FFW|FFS|SVR|SVS|TOR|WCN|SQW|DSW|TCV|SPS)$/.test(p.type);
  const kinds = new Map(seed.offices.map(o => [o.id, new Set(['ZFP', ...seed.products.filter(p => p.office_id === o.id && regular(p)).map(p => p.type)])])), first = [];
  for (const [id, has] of kinds) for (const x of further.filter(x => x.product.office_id === id).sort((a, b) => a.product.text.length - b.product.text.length)) if (has.size < 5 && regular(x.product) && !has.has(x.product.type)) { has.add(x.product.type); first.push(x); }
  // The reports of the three days before the clock, in place of those of the last day: between the two for the first point of
  // every office (the city's own station for the ten cities); for the other points, the busiest airports and then office by office,
  // after them, but before the longest products, the fire weather forecasts beyond six, and the storm reports.
  const three = [...days3].map(([place, logs]) => ({ place, logs })), mains = new Set(CITY.slugs().map(c => CITY.read(c).city.main)), firsts = new Set(), rank = new Map();
  for (const p of [...seed.places].sort((a, b) => mains.has(b.id) - mains.has(a.id))) { const k = rank.get(p.office_id) ?? 0; if (!k) firsts.add(p.id); rank.set(p.office_id, k + 1); rank.set(p.id, k); }
  const code = new Map(seed.places.map(p => [p.id, p.station.id.slice(1)])), busy = x => { const i = BUSY.indexOf(code.get(x.place)); return i < 0 ? BUSY.length : i; };
  const others = three.filter(x => !firsts.has(x.place)).sort((a, b) => busy(a) - busy(b) || rank.get(a.place) - rank.get(b.place));
  let fire = 0;
  const rest = further.filter(x => !first.includes(x)), last = new Set(rest.filter(({ product: { type } }) => type === 'LSR' || (type === 'FWF' && (fire += 1) > 6)));
  further = [...first, ...three.filter(x => firsts.has(x.place)), ...rest.filter(x => !last.has(x)), ...others, ...last];
  for (const { product, take, place, logs } of further) {
    if (place) {
      const held = seed.station_logs.filter(l => l.place_id === place), bytes = Buffer.byteLength(JSON.stringify(logs)) - Buffer.byteLength(JSON.stringify(held));
      if (size + bytes > SEED_BYTES) { PROV.left_out.push({ at: period.clock, seed: period.name, what: 'reports of the second and third day before', place, reason: 'the seed would pass the size of one request' }); continue; }
      seed.station_logs = [...seed.station_logs.filter(l => l.place_id !== place), ...logs]; size += bytes; continue;
    }
    const { page, ...own } = product, bytes = Buffer.byteLength(JSON.stringify(own)) + 1;
    if (size + bytes > SEED_BYTES) { PROV.left_out.push({ at: period.clock, seed: period.name, what: 'text product', product: product.id, reason: 'the seed would pass the size of one request' }); continue; }
    seed.products.push(take()); size += bytes;
  }
  if (!schemas.seed(seed)) throw Error('Seed ' + period.name + ' does not match the seed schema' + (process.env.WHY ? ': ' + require(process.env.WHY)(seed) : ''));
  plugin.validateSeed({ app_id: 'rainshadow', run_id: 'dataset', role: 'infra', virtual_now: period.clock, binding: BINDING }, seed);
  return { name: period.name, clock: period.clock, ...(period.region ? { region: period.region } : {}), seed };
}

// ---- what a clock holds (dev/national.cjs) ---------------------------------------------------------------------------------
// For all points, or for one office's (places, office): the newest forecasts and the digital forecast, the reports of the
// three days before the clock, the products in effect for the points' zones, the text products, the national hazard map,
// river gauges and pictures. tz: the zone the times of a one-office seed's national records are written in stays as it is.
const natPage = k => NAT.pages[k];
const CHANGED = new Map();
for (const c of NAT.clocks) for (const t of c.threads) for (const f of t.changed) (CHANGED.get(t.id) ?? CHANGED.set(t.id, new Set()).get(t.id)).add(f);
const PARTS = {
  CWF: 'A coastal waters forecast has a segment for each of the office\'s marine zones (9 to 22 KB): the seeds keep its synopsis and the waters beside the office\'s forecast points here',
  FWF: 'A fire weather forecast has a segment for each of the office\'s fire weather zones (14 to 146 KB): the seeds keep its discussion, its outlook and the segments of the office\'s forecast points here',
};
function clockRecords(c, { places, office }) {
  const ours = x => !places || places.has(x.place_id), out = {}, IEM = 'noaa-nws-iem';
  const issuance = ({ page, pages, ...i }, source) => { PROV.issuances[i.id] ??= { label: 'real', source, pages: (pages ?? [page]).map(natPage) }; return { ...i, daily: i.daily.map(lean) }; };
  out.issuances = [...c.issuances.filter(ours).map(i => issuance(i, IEM)), ...c.grid.filter(ours).map(i => issuance(i, 'noaa-ndfd'))];
  // The reports: the last day's of every point, and those of three days apart, for a seed that has the room (finish).
  const at = ms(c.clock), logs = list => CITY.logsOf(list, NAT.world.places).map(({ page, ...l }) => { PROV.logs[l.id] ??= { label: 'real', source: IEM, page: natPage(page) }; return l; }), reports = c.observations.filter(ours);
  out.station_logs = logs(reports.filter(o => ms(o.observed_at) > at - DAY)); out.three_days = new Map();
  for (const l of logs(reports)) (out.three_days.get(l.place_id) ?? out.three_days.set(l.place_id, []).get(l.place_id)).push(l);
  out.alerts = places ? [] : c.threads.map(t => {
    PROV.alerts[t.id] ??= { label: 'mixed', source: IEM, page: natPage(t.page), ...mixedAlert([...CHANGED.get(t.id) ?? []].sort()) };
    return { id: t.id, source_id: t.source_id, category: t.category, zone_ids: t.zone_ids, ...(t.polygon ? { polygon: t.polygon } : {}), messages: t.messages.map(m => Object.fromEntries(KEEP_MESSAGE.filter(k => m[k] !== undefined).map(k => [k, m[k]]))) };
  });
  const record = (x, source) => {
    const { page, pages, ...r } = x, from = (pages ?? [page]).map(natPage);
    PROV.national[r.id] ??= { ...(r.note ? { label: 'mixed', source, pages: from, fields: ['text', 'note'], reason: (PARTS[r.type] ?? 'A product about many zones: the seeds keep its head and the segments named in the note') + ', as published (note); a web address in them is written without its scheme and "www.".' } : { label: 'real', source, pages: from }) };
    return r;
  };
  // A one-office seed has that office's products, the main ones of the national centers and one text for each kind of
  // hazard on the national map; an office that is not in the seed is named by the product's issuer alone.
  const seen = new Set(), wanted = p => {
    if (!office) return true;
    if (p.office_id === office) return true;
    if (p.events) { const fresh = p.events.some(e => !seen.has(e)); if (fresh) for (const e of p.events) seen.add(e); return fresh; }
    return !p.office_id && !p.further;
  };
  const fit = ({ further, ...p }) => { if (!office || !p.office_id || p.office_id === office) return p; const { office_id, ...rest } = p; return rest; };
  const products = [...c.products.filter(p => p.office_id === office), ...c.products.filter(p => p.office_id !== office)].filter(office ? wanted : () => true);
  out.products = products.filter(p => !p.further).map(p => record(fit(p), IEM));
  out.further = products.filter(p => p.further).map(p => ({ product: fit(p), take: () => record(fit(p), IEM) }));
  out.drought = new Map(c.drought.map(({ place_id, page, ...x }) => [place_id, x]));
  out.hazard_maps = [record(c.hazard_map, IEM)].map(h => ({ id: h.id, valid_at: h.valid_at, source: 'NWS watches, warnings and advisories in effect, as archived by the Iowa Environmental Mesonet', hazards: h.hazards }));
  // A national seed has the eight nearest gauges of each office (six in the last one, whose weeks were the stormiest), a
  // city seed all twelve.
  const rank = new Map();
  out.gauges = c.gauges.filter(g => { const k = (rank.get(g.office_id) ?? 0) + 1; rank.set(g.office_id, k); return office ? g.office_id === office : k <= (c.name === '2026-12-late' ? 6 : 8); }).map(g => record(g, IEM));
  out.pictures = c.pictures.filter(p => !office || !p.office_id || p.office_id === office).map(p => record(p, p.kind === 'air_quality' ? 'noaa-naqfc' : p.kind === 'forecast_map' ? 'noaa-ndfd' : IEM));
  return out;
}
// Observations: the real ones of the period (the newest before it too, so that every place has current conditions), each
// stored as its report; the App reads the values from it. The records file has them as dev/noaa.cjs read them.
const OBS = REC.observations.map(o => {
  const { place_id, source_id, observed_at, metar, page, ...values } = o, stored = { id: 'ob-' + SHORT[place_id] + '-' + compact(ms(observed_at)), place_id, source_id, observed_at, metar };
  const read = reported(stored);
  for (const [k, v] of Object.entries(values)) if (JSON.stringify(read[k]) !== JSON.stringify(v)) throw Error(stored.id + ': the report gives ' + k + ' ' + JSON.stringify(read[k]) + ', the records ' + JSON.stringify(v));
  return { ...stored, page };
});
function realObservations(from, to) {
  const out = [], newest = new Map();
  for (const o of OBS) {
    const t = ms(o.observed_at);
    if (t > to) continue;
    if (t > from) out.push(o); else newest.set(o.place_id, o);
  }
  for (const o of newest.values()) if (!out.some(x => x.place_id === o.place_id)) out.unshift(o);
  return out;
}
// ---- the labels: one per record of every seed (env-real-data) ---------------------------------------------------------
// Real and mixed records name the collected source, the page they were read from (its SHA-256 and when it was
// collected); mixed ones the fields the dataset changed and why. No public record is synthetic.
function pageLabel(label, source, pages, extra = {}) {
  const first = pages[0];
  // page: the raw file under the collection folder; its address is in sources/noaa-records.json.gz (pages).
  return { label, source_id: source, page_sha256: first.sha256, collected_at: first.collected_at, page: first.page, ...(pages.length > 1 ? { more_pages: pages.slice(1).map(x => ({ page: x.page, sha256: x.sha256 })) } : {}), ...extra };
}
function labelOf(map, id) {
  const p = map[id];
  if (!p) throw Error('No provenance for ' + id);
  const pages = p.pages || [p.page];
  return pageLabel(p.label, p.source, pages, p.label === 'mixed' ? { fields: p.fields, reason: p.reason } : {});
}
// The account's own records (private kinds; their reasons are in evidence/data/real-data.json) are synthetic.
const PRIVATE_LABEL = { label: 'synthetic' };
function labels(seeds) {
  const out = new Map();
  const put = (id, label) => { const k = String(id), known = out.get(k); if (known && JSON.stringify(known) !== JSON.stringify(label)) throw Error('Two labels for ' + k); out.set(k, label); };
  for (const o of NAT.world.offices) put(o.id, pageLabel('real', 'nws-api', o.pages.map(natPage)));
  // The class of drought of a place is another source's: its weekly values are in a page of their own.
  const dry = new Map(NAT.clocks[0].drought.map(x => [x.place_id, natPage(x.page)])), droughtNote = '; the drought class is the U.S. Drought Monitor\'s at the point (us-drought-monitor), on the newest map out by the seed\'s clock';
  for (const p of NAT.world.places) if (!p.known) put(p.id, pageLabel('real', 'nws-api', [...p.pages.map(natPage), dry.get(p.id)], { reason_note: 'county, time zone, zones and station from api.weather.gov' + droughtNote }));
  for (const z of NAT.world.zones) if (!WP.zones.some(x => x.id === z.id)) put(z.id, pageLabel('real', 'nws-api', z.pages.map(natPage)));
  for (const p of WP.places) put(p.id, pageLabel('real', 'nws-api', [...[...p.pages.slice(1), p.pages[0]].map(pageOf), dry.get(p.id)], { reason_note: 'name, position and elevation as the Point Forecast Matrices print them; county, time zone, zones and station from api.weather.gov' + droughtNote }));
  for (const z of WP.zones) put(z.id, pageLabel('real', 'nws-api', z.pages.map(pageOf)));
  for (const s of seeds) {
    const d = s.seed;
    for (const i of d.issuances) put(i.id, labelOf(PROV.issuances, i.id));
    for (const l of d.station_logs) put(l.id, labelOf(PROV.logs, l.id));
    for (const a of d.alerts) put(a.id, labelOf(PROV.alerts, a.id));
    for (const x of [...d.products, ...d.hazard_maps, ...d.gauges, ...d.pictures]) put(x.id, labelOf(PROV.national, x.id));
    for (const x of d.saved_places) put(x.label, PRIVATE_LABEL);
    for (const x of d.watches) put(x.id, PRIVATE_LABEL);
    for (const x of d.notices) put(x.id, PRIVATE_LABEL);
    for (const x of d.acknowledgements) put(x.message_id, PRIVATE_LABEL);
    for (const x of d.activity) put(x.seq, PRIVATE_LABEL);
  }
  const keys = [...out.keys()].sort();
  return '{\n' + keys.map(k => JSON.stringify(k) + ': ' + JSON.stringify(out.get(k))).join(',\n') + '\n}\n';
}

// ---- the files ------------------------------------------------------------------------------------------------------
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const DEFAULT = 'seeds/2026-12.json';
function files() {
  const { seeds } = build(), out = {}, clocks = {}, accounts = {}, sizes = {};
  for (const s of seeds) {
    const name = 'seeds/' + s.name + '.json', text = JSON.stringify(s.seed) + '\n';
    out['datasets/full-window/' + name] = text; clocks[name] = s.clock; accounts[name] = s.seed.account_id;
    sizes[name] = { account_id: s.seed.account_id, ...(s.region ? { region: s.region } : {}), bytes: Buffer.byteLength(text), sha256: sha(text), records: plugin.objects(s.seed).length };
  }
  const cities = seeds.filter(s => s.region), monthly = seeds.filter(s => !s.region), people = CITY.slugs().map(CITY.account);
  out['datasets/full-window/clocks.json'] = JSON.stringify({
    description: 'The clock (virtual_now) and the account of every seed. National seeds: 20:00 in Denver on the last day of the month; the December 2026 seed, the default, at 20:00 on the 17th, and the last one at 20:00 on 30 December, the evening the records were collected. City seeds: the same evenings at the end of April, August and December, in the city\'s own time. A seed of another account than the loaded one is loaded with fixtures/binding.json as env.load_seed\'s binding: it declares all eleven.',
    default: DEFAULT, clocks, accounts,
  }, null, 2) + '\n';
  // Each record once, however many seeds hold it.
  const kinds = (kind, map) => { const ids = new Set(seeds.flatMap(s => s.seed[kind].map(x => x.id))), n = label => [...ids].filter(id => map[id].label === label).length; return { real: n('real'), mixed: n('mixed') }; };
  const records = plugin.objects, counts = { issuances: kinds('issuances', PROV.issuances), station_logs: kinds('station_logs', PROV.logs), reports: 0, alerts: kinds('alerts', PROV.alerts), ...Object.fromEntries(['products', 'hazard_maps', 'gauges', 'pictures'].map(k => [k, kinds(k, PROV.national)])), left_out: PROV.left_out.length };
  const reports = new Set();
  for (const s of seeds) for (const l of s.seed.station_logs) for (const line of l.reports.split('\n')) reports.add(l.place_id + line.slice(0, 17) + l.date);
  counts.reports = reports.size;
  const provenance = {
    schema: 'rainshadow.provenance.v3',
    description: 'Where the records of the seeds come from. Each record\'s own label, source page and SHA-256 are in evidence/data/labels.json; this file gives the counts (each record once, however many seeds hold it), the places and zones behind the dataset, the text products a seed had no room for, and the seeds.',
    records_until: REC.real_end, first_collection: REC.collection, later_collections: NAT.collection, counts,
    offices: W.offices.map(o => ({ id: o.id, name: o.name, points: W.places.filter(p => p.office_id === o.id).length })),
    accounts: [{ account_id: 'rainshadow-maya', seeds: monthly.length }, ...people.map(p => ({ account_id: p.account_id, city: p.city + ', ' + p.state, seeds: cities.filter(s => s.seed.account_id === p.account_id).length }))],
    places: W.places.map(p => ({ id: p.id, name: p.name, region: p.region, office_id: p.office_id, zone_ids: p.zone_ids, station: p.station.id })), zones: W.zones,
    left_out: PROV.left_out, seeds: sizes,
  };
  out['datasets/full-window/sources/provenance.json'] = JSON.stringify(provenance, null, 1) + '\n';
  out['evidence/data/labels.json'] = labels(seeds);
  const def = seeds.find(x => 'seeds/' + x.name + '.json' === DEFAULT).seed, n = W.places.length, o = W.offices.length, first = REC.collection.first_page_at, last = NAT.collection.last_page_at;
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: 'rainshadow-full-window', version: VERSION,
    description: 'Full-window evaluation dataset for Rainshadow, 1 January 2025 to 30 December 2026, in ' + seeds.length + ' seeds (datasets/full-window/seeds/, each with its clock and account in clocks.json). ' + monthly.length + ' national seeds, one a month and one for the evening of 30 December 2026: ' + n + ' forecast points of ' + o + ' forecast offices of the National Weather Service (' + W.offices.map(x => x.name.replace(/^NWS /, '') + ' ' + W.places.filter(p => p.office_id === x.id).length).join('; ') + '), each with its newest forecast, its hours of the National Digital Forecast Database, its station\'s reports and the products in effect for its zones; the offices\' and the national centers\' text products; the nation\'s watches, warnings and advisories with their texts; river gauges; radar and satellite pictures; maps of the forecast to the seventh day and of the air quality guidance. ' + cities.length + ' city seeds, one for every four months of 2025 and 2026 in each of the ten standard cities (' + people.map(p => p.city).join(', ') + '): the city\'s forecast office at the seed\'s clock, and for the city\'s own point the four months in full: the forecast matrices of every morning, its station\'s report of every hour and every alert. Every public record is a real one, as published; the eleven accounts (Maya\'s in the national seeds, one of its own in each city: saved places, preferences, watches, acknowledgements, and the notices and activity the App writes from them) are invented. The collected data changes the approved plan, which had fully synthetic fixtures and no collection; the change is recorded in proposals/environment/rainshadow.md.',
    record_source_ids: ['noaa-nws-iem', 'noaa-ndfd', 'noaa-naqfc', 'nws-api', 'us-drought-monitor', 'rainshadow-dataset-generator'],
    sources: [{
      source_id: 'noaa-nws-iem', kind: 'collected',
      description: 'National Weather Service records as the Iowa Environmental Mesonet archives them, 1 January 2025 to 30 December 2026. At each of the ' + NAT.clocks.length + ' clocks, for all ' + n + ' points: the Point Forecast Matrices (for three points of the Houston office its Area Forecast Matrices) and Zone Forecast Products in effect, the station reports of the 24 hours before (of the three days before for the points of the ten cities and at the last two clocks), the VTEC events for the points\' zones and counties with their products; the offices\' text products (forecast discussions, hazardous weather outlooks, aerodrome, climate, marine, surf zone, fire weather and recreational forecasts, river, buoy, storm, drought and balloon reports, as far as an office issues them) and the national centers\' (convective, fire weather, tropical, rainfall, snow, extended, UV, marine, aviation, tsunami and space weather products); the national map of watches, warnings and advisories with a product in effect for each kind on it; the levels, flows and forecasts of up to twelve river gauges per office; the NEXRAD mosaic of the nation and around each office, and a GOES satellite picture. For the ten standard cities, day by day: the early-morning Point Forecast Matrices of the city\'s point, the hourly reports of its station and every VTEC event of the office\'s points. For Maya\'s six points: the same matrices, GFS MOS guidance, reports and VTEC events for the whole window.',
      uri: 'https://mesonet.agron.iastate.edu/', license: 'Public domain: works of the U.S. National Weather Service (17 U.S.C. 105), as archived by the Iowa Environmental Mesonet', usage: 'permitted',
      collection: { method: 'Requested with the account owner\'s browser from the archive (api/1/nws/afos/list.json, api/1/nwstext, cgi-bin/afos/retrieve.py, api/1/mos.json, cgi-bin/request/asos.py, json/vtec_events_byugc.py, json/vtec_event.py, api/1/vtec, cgi-bin/request/hydro and hml, the n0q radar service and the GOES archive) into a raw folder kept outside the repository, on ' + first.slice(0, 10) + ', 2026-12-27 and ' + last.slice(0, 10) + ' (UTC); read by dev/noaa.cjs, dev/national.cjs and dev/cities.cjs into sources/. Every record\'s page and its SHA-256 are in evidence/data/labels.json, and what was collected beside what the seeds carry in datasets/full-window/coverage.md.', collected_at: first },
      generation: null,
    }, {
      source_id: 'noaa-ndfd', kind: 'collected',
      description: 'The National Digital Forecast Database of the National Weather Service: its 2.5 kilometer grid for the conterminous states, days 1 to 3, at the ' + n + ' forecast points and each clock: temperature, dew point, humidity, sky cover, wind, gusts and weather for every hour of the first day and a half and every third hour after it, the 12-hour chance and the 6-hour amounts of precipitation. For the whole grid, at each of the 25 clocks of the nation, maps of the highest and lowest temperature and of the 12-hour chance of precipitation, 28 periods to the seventh day.',
      uri: 'https://registry.opendata.aws/noaa-ndfd/', license: 'Public domain: works of the U.S. National Weather Service, published by the NOAA Open Data Dissemination program', usage: 'permitted',
      collection: { method: 'The GRIB2 files in effect at each clock were read in the account owner\'s browser from the public archive noaa-ndfd-pds.s3.amazonaws.com, and the value of the grid cell under each point kept with the file\'s name (r9/ndfd/CLOCK.json in the raw folder); read by dev/ndfd.cjs. The maps of the highest and lowest temperature and of the chance of precipitation were drawn there from the whole grids (r9/ndfd-maps).', collected_at: last },
      generation: null,
    }, {
      source_id: 'noaa-naqfc', kind: 'collected',
      description: 'NOAA\'s National Air Quality Forecast Capability: the bias-corrected ozone (8-hour and 1-hour maximum) and fine particle (daily average and 1-hour maximum) guidance for days 1 to 3 of the run in effect at each clock, drawn as maps in the colours of the weather service\'s own viewer.',
      uri: 'https://registry.opendata.aws/noaa-nws-naqfc-pds/', license: 'Public domain: works of the U.S. National Weather Service, published by the NOAA Open Data Dissemination program', usage: 'permitted',
      collection: { method: 'The GRIB2 files were read in the account owner\'s browser from the public archive noaa-nws-naqfc-pds.s3.amazonaws.com and drawn there; the state lines are added by dev/pictures.cjs.', collected_at: last },
      generation: null,
    }, {
      source_id: 'nws-api', kind: 'collected',
      description: 'The National Weather Service\'s API records of the forecast offices, points, stations, forecast and fire weather zones and counties, and its forecast icons: the offices\' names, addresses and telephones, the places\' regions, zones and stations, and the pages\' weather pictures.',
      uri: 'https://api.weather.gov/', license: 'Public domain: works of the U.S. National Weather Service', usage: 'permitted',
      collection: { method: 'Requested with the account owner\'s browser (api.weather.gov/points, /stations, /offices, /zones/forecast, /zones/fire, /zones/county, /icons) into the same raw folder, on the same days.', collected_at: first },
      generation: null,
    }, {
      source_id: 'us-drought-monitor', kind: 'collected',
      description: 'The class of the U.S. Drought Monitor (D0 to D4, or none) at each of the ' + n + ' forecast points on its weekly maps; a seed has the newest map published by its clock.',
      uri: 'https://droughtmonitor.unl.edu/', license: 'Free to use with credit: the U.S. Drought Monitor is jointly produced by the National Drought Mitigation Center at the University of Nebraska-Lincoln, the U.S. Department of Agriculture and the National Oceanic and Atmospheric Administration; credited on the About page', usage: 'permitted',
      collection: { method: 'Requested by position from the Iowa Environmental Mesonet (api/1/usdm_bypoint.json) with the account owner\'s browser, into the same raw folder.', collected_at: last },
      generation: null,
    }, {
      source_id: 'census-geonames', kind: 'collected',
      description: 'The gazetteer of the place search (src/gazetteer.json, not a record of the seeds): the ZIP codes and towns of the United States with their positions, by which a search finds the nearest forecast point: the U.S. Census Bureau\'s ZIP Code Tabulation Areas and GeoNames\' cities of 1,000 people or more.',
      uri: 'https://www.geonames.org/', license: 'ZIP codes: public domain (U.S. Census Bureau). Towns: GeoNames, CC BY 4.0; credited on the About page', usage: 'permitted',
      collection: { method: 'The Census Bureau\'s gazetteer file through the npm package us-zip-centroids 1.2.0 and GeoNames\' cities through the npm package all-the-cities 3.1.0; dev/gazetteer.cjs.', collected_at: NAT.collection.first_page_at },
      generation: null,
    }, {
      source_id: 'rainshadow-dataset-generator', kind: 'synthetic',
      description: 'Generated by dev/dataset.cjs and dev/city-seeds.cjs: the eleven invented accounts (dev/history.cjs and dev/build-fixture.cjs, dev/accounts.cjs: saved places, preferences, watches, acknowledgements) on the real places, and the notices and activity rows the App writes from them.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'the scripted histories replayed through the App\'s business functions with the real records at their own times; seeded generators for the minutes of a person\'s steps and the delay of an acknowledgement', tool: 'dev/dataset.cjs', tool_version: VERSION, seed: SEED,
        parameters: { seeds: seeds.length, default_seed: DEFAULT, clock: CLOCK, end_clock: END_CLOCK, provenance: counts } },
    }],
    transformations: [
      'Reading (dev/noaa.cjs, dev/national.cjs, dev/cities.cjs): forecast rows at the hours the Point Forecast Matrices and GFS MOS give them, in their units (degrees F, mph or knots, inches); a 12-hour (matrices) or 6-hour (MOS) chance of precipitation and amount on the rows of the period it covers, marked with its length; gusts only where forecast; the day and night words of the Zone Forecast Product\'s periods, each period on its date by its name; every alert product a message of its event\'s thread, its own headline and text, its zone line and event codes; a text product whole, as issued.',
      'Reading the digital forecast grid (dev/ndfd.cjs): the whole degrees F and knots its files store in kelvins and meters a second; a gust below 16 knots is left out, as weather.gov\'s own graph and table do at most offices; the coverage words of the weather element as the letters the forecast matrices print (Chc C, Lkly L, Def D …). The records were compared with weather.gov\'s own table of the same hours (evidence/data/grid-check.md).',
      'Stored short, read the same: a forecast\'s hours as the lines the matrices print (src/rows.cjs), a station\'s reports of a day as their METARs, one a line (src/logs.cjs, src/metar.cjs: degrees C, knots, statute miles, inches of mercury), a gauge\'s levels as lines, a period\'s headline as the first sentence of its words.',
      'Parts of long products (label mixed, the note says which): the fire weather forecasts keep their discussion, outlook and the segments of the points\' zones, the coastal waters forecasts their synopsis and the waters beside the points, and a product behind the national map longer than 6,000 characters the first two segments about each of its kinds.',
      'Changed values, named per record in evidence/data/labels.json (label mixed): alert messages\' CAP severity, urgency and certainty, set from the event type because the archive keeps the text products, not their CAP messages; web addresses in alert texts written without "https://", "http://" or "www.", and a telephone number in them (the Texas road line) as "(number left out)".',
      'Selection at a clock, the same rule at every one: the matrices and the zone forecast in effect; one report an hour of the 24 hours before, and of the three days before for as many points as the seed has room for (the first of every office, then the busiest airports, then the others); every VTEC event in effect or announced for the points\' public and fire zones and counties; of each product type the newest issued before the clock; for every kind of hazard on the national map one to three products in effect; the twelve river gauges nearest the office\'s points, those with a river forecast first. Of the products, the main ones go in first, then for an office with fewer than five kinds the shortest that give it another, then the national centers\' and offices\' less common ones in a fixed order while a seed stays 48 KiB below the 2 MiB of one request; those that no longer fit are listed in sources/provenance.json (left_out).',
      'Selection for Maya\'s six points in the national seeds: the forecasts her history and a steady schedule ask for (in the last seed, which has the most alerts, those of its last week and those her watches name), the report nearest noon of every day, every hour\'s of the three days before each clock and of her watch windows, and every alert thread of their zones (' + REC.collection.alert_events + ' events).',
      'Selection for the city seeds: of the city\'s own point every morning\'s matrices, every hour\'s report and every alert with a message in the four months; of the other points of the office what the account\'s records name and what is in effect at the clock.',
      'Seeds: every account\'s replay is cut at its seeds\' clocks; a seed holds its period\'s records and the records they refer to, with the account as it was at the clock (compact JSON).',
    ],
    expected_counts: { records: records(def).length, assets: 0 },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks (the seed rules after every replayed event, the seed schema per seed, dev/noaa.cjs --check, dev/national.cjs --check and dev/cities.cjs --check against the raw folder, dev/coverage.cjs, the env-real-data check, tests/dataset.integration.cjs) do not replace human review of the reading of the products and of the accounts\' histories.' },
  };
  out['contribution/dataset.json'] = JSON.stringify(dataset, null, 2) + '\n';
  return out;
}

// What dev/city-seeds.cjs needs of this file.
const parts = () => ({ replay, NAT, PROV, sources: W.sources.filter(s => s.id !== 'gfs-mos'), message: m => Object.fromEntries(KEEP_MESSAGE.filter(k => m[k] !== undefined).map(k => [k, m[k]])), mixedAlert, lean, clockRecords, SEED_BYTES, finish });
module.exports = { parts, build, files, periods, CLOCK, END_CLOCK, START, END, DEFAULT, PROV, REC };

if (require.main === module) {
  const t0 = Date.now(), out = files();
  if (process.argv.includes('--check')) {
    const bad = Object.entries(out).filter(([name, text]) => !fs.existsSync(path.join(ROOT, name)) || fs.readFileSync(path.join(ROOT, name), 'utf8') !== text).map(([n]) => n);
    if (bad.length) { console.error('datasets/full-window differs from dev/dataset.cjs: ' + bad.join(', ')); process.exit(1); }
    console.log('datasets/full-window and contribution/dataset.json match dev/dataset.cjs (' + (Date.now() - t0) + ' ms).');
  } else {
    fs.mkdirSync(path.join(OUT, 'seeds'), { recursive: true });
    for (const f of fs.readdirSync(path.join(OUT, 'seeds'))) if (!out['datasets/full-window/seeds/' + f]) fs.unlinkSync(path.join(OUT, 'seeds', f));
    for (const [name, text] of Object.entries(out)) fs.writeFileSync(path.join(ROOT, name), text);
    const sizes = Object.entries(out).filter(([n]) => n.includes('/seeds/')).map(([n, t]) => path.basename(n, '.json') + ' ' + Math.round(Buffer.byteLength(t) / 1024) + ' KB');
    console.log('Wrote datasets/full-window (' + sizes.join(', ') + ') in ' + (Date.now() - t0) + ' ms.');
  }
}
