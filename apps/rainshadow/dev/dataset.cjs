#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/dataset.cjs          write datasets/full-window/ (the period seeds, their clocks, the provenance) and
//                                 contribution/dataset.json
//   node dev/dataset.cjs --check  exit 1 if a committed file differs from a fresh build
//
// The full-window evaluation dataset: one account's use of Rainshadow from 1 January 2025 to 31 December 2026. The account
// lives among six forecast points of the National Weather Service's Denver/Boulder and San Francisco Bay Area offices (the
// first collection, dev/noaa.cjs); around them every seed has 46 further points, 52 in all under ten forecast offices, with
// their newest forecasts, reports and alerts, the offices' and the national centers' text products, the nation's hazards and
// a radar and a satellite picture at its clock (the second collection, dev/national.cjs). Until the
// dataset clock (Thursday 17 December 2026, 20:00 in Denver, the evening the records were collected) every forecast,
// observation, air-quality forecast and alert is a real one, as dev/noaa.cjs read it from the archived pages; the
// account (its saved places, preferences, watches and acknowledgements, and the notices and activity the App writes
// from them) is the scripted history of the smoke fixture (dev/history.cjs, dev/build-fixture.cjs) on these real
// places; after the clock, to the end of the year, everything is synthetic.
//
// The account's history and the world's records are replayed in time order through the App's own business functions
// (the forecasts and alert messages as events, the account's actions as tool calls), so that every notice, watch
// evaluation and activity row follows the App's rules. Observations change nothing in the account and are added to
// the records directly. The replay is then cut into seeds, one a month: each holds the month's records, what they
// refer to and the account as it was at the month's end, its clock; the December seed ends at the dataset clock and a
// last seed carries the synthetic rest of the year. One env.load_seed request is capped at 2 MiB; every seed is
// below it.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const plugin = require('../plugin.cjs');
const { compile } = require('../tests/schema-validator.cjs');
const { HOUR, DAY, isoAt, localDate, localMinutes, localToInstant, addDays, ms } = require('../src/util.cjs');
const { alertStatus, alertOpen, watchOpen, latestMessage, effectiveMessage } = require('../src/model.cjs');
const { toTable, headlineOf } = require('../src/rows.cjs');
const { reported } = require('../src/metar.cjs');
const fx = require('./build-fixture.cjs'), H = require('./history.cjs');

const VERSION = '3.0.0', SEED = 20251217;
const range = (min, max) => ({ min, max });
const SKY_CLASSES = {
  nws: { CL: range(0, 5), FW: range(5, 25), SC: range(25, 50), B1: range(50, 69), B2: range(69, 87), OV: range(87, 100) },
  'gfs-mos': { CL: range(0, 0), FW: range(1, 25), SC: range(26, 50), BK: range(51, 99), OV: range(100, 100) },
};
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'datasets/full-window');
const REC = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'sources/noaa-records.json.gz'))).toString('utf8'));
// The second collection (dev/national.cjs): 46 more forecast points of eight more offices, and at every seed's clock the
// forecasts, reports and products in effect for all 52 points, the offices' and national centers' text products, the
// national hazard map and the pictures.
const NAT = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'sources/national-records.json.gz'))).toString('utf8'));
const WP = REC.world, REAL_END = ms(REC.real_end), bare = ({ pages, page, ...x }) => x;
// The six points the account's history plays on come first, with what the second collection adds to them: their office,
// their county (some products are written for counties) and the ZIP codes and towns the search finds them by.
const MORE = new Map(NAT.world.places.map(p => [p.id, p]));
const worldPlace = ({ short, known, wfo, pfm, ...p }) => p;
const W = {
  offices: NAT.world.offices.map(bare),
  places: [...WP.places.map(p => { const m = MORE.get(p.id); return { ...bare(p), zone_ids: [...p.zone_ids, m.zone_ids.at(-1)], office_id: m.office_id, zip_codes: m.zip_codes, towns: m.towns }; }),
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
const START = '2025-01-01', END = '2026-12-31', CLOCK = isoAt(REAL_END, A), END_CLOCK = iso(END, '20:00', A);
const schemas = { seed: compile(require('../schemas/seed.schema.json'), path.join(ROOT, 'schemas')), event: compile(require('../schemas/events.schema.json'), path.join(ROOT, 'schemas')) };
const tools = new Map(require('../tools.json').map(t => [t.name, compile(t.inputSchema, ROOT)]));

// ---- the fixture's world, and what stands for it here ---------------------------------------------------------------
const PLACE = { 'pl-wren-lake': 'pl-granby', 'pl-quillmere': 'pl-rocky-mountain-airport', 'pl-cinderhorn-pass': 'pl-copper-mountain', 'pl-port-brindle': 'pl-san-francisco-airport', 'pl-marrowby': 'pl-oakland-airport', 'pl-tamsin-heights': 'pl-livermore-airport' };
const SOURCE = { 'src-pfo': 'nws', 'src-skyline': 'gfs-mos', 'src-aqb': 'airnow' };
const SHORT = { ...Object.fromEntries(NAT.world.places.filter(p => !p.known).map(p => [p.id, p.short])), 'pl-granby': 'granby', 'pl-rocky-mountain-airport': 'bjc', 'pl-copper-mountain': 'copper', 'pl-san-francisco-airport': 'sfo', 'pl-oakland-airport': 'oak', 'pl-livermore-airport': 'lvk' };
const TZ = Object.fromEntries(W.places.map(p => [p.id, p.timezone]));
const MOM = 'pl-oakland-airport', CABIN = 'pl-copper-mountain', LAKE = 'pl-granby';
// Thresholds the account holder gave in km/h, in the miles per hour she uses with this account.
const MPH = { 60: 40, 70: 45 };
const compact = t => isoAt(t, 'UTC').slice(0, 16).replace(/[-:T]/g, '');

// ---- a seeded generator for the synthetic rest of the year ----------------------------------------------------------
let state = SEED;
function rand() { state = (state + 0x6D2B79F5) | 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

// ---- the replay: the App's business functions on one working state ---------------------------------------------------
// Like tests/harness.cjs, but without a copy of the whole state per call: the App's seed rules still run after every
// event (applyEvent checks them), tool arguments are checked against tools.json, and the state schema per seed.
function replay(seed, now) {
  let data = seed, requests = 0;
  const ctx = { app_id: 'rainshadow', run_id: 'dataset', role: 'agent', virtual_now: now, binding: fx.binding };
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
    preferences: { units: 'us', default_source_id: 'nws', default_air_source_id: 'airnow', timezone: A, quiet_hours: { enabled: false, start: '22:00', end: '07:00' }, email_notices: false },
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
const air = new Map(REC.air.map(a => [a.place_id + '|' + a.issue_date, a]));

const PROV = { issuances: {}, observations: {}, alerts: {}, national: {}, left_out: [] };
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
// AirNow gives the forecast's issue date, not its time: the forecast arrives at the time the timeline has it (10:00).
function airEvent(eventId, t, a) {
  const tz = TZ[a.place_id], id = 'aq-' + SHORT[a.place_id] + '-' + a.issue_date.replace(/-/g, '');
  PROV.issuances[id] = { label: 'mixed', source: 'epa-airnow', fields: ['issued_at'], reason: 'AirNow publishes the forecast\'s issue date, not its time; the time of day (10:00 local) is the dataset\'s.', pages: a.pages.map(pageOf), area: a.area };
  return {
    event_id: eventId, at: isoAt(t, tz), operation: 'rainshadow.forecast.issued',
    payload: { issuance_id: id, source_id: 'airnow', place_id: a.place_id, issued_at: isoAt(t, tz), products: [{ title: 'AirNow forecast for ' + a.area, issuer: a.agency || 'AirNow' }], daily: a.rows },
  };
}

// The fixture's scripted world records: its forecasts become the real ones of their place and time (scheduled on their
// own, at the real issue time); its observations and alerts are left out, the real ones being added on their own.
function scriptedForecasts() {
  const out = [], fake = { data: { watches: [], alerts: [], saved_places: [], issuances: [], places: [], notices: [] }, ctx: {}, advance() {}, call() {}, event(ev) { if (ev.operation === 'rainshadow.forecast.issued') out.push(ev); } };
  for (const s of fx.steps) { try { s.run(fake, 'scan'); } catch { /* an account step needs the replayed state: not a forecast */ } }
  return out.map(ev => ({ t: ms(ev.at), place: PLACE[ev.payload.place_id], source: SOURCE[ev.payload.source_id] }));
}
// What the timeline asks for at time t, as the real record: a forecast of the office or of the guidance issued by
// then, or AirNow's forecast of that day.
function realFor(want) {
  const { t, place, source } = want, tz = TZ[place];
  if (t >= REAL_END) return null;
  if (source === 'airnow') {
    const a = air.get(place + '|' + localDate(t, tz));
    if (!a || !a.rows.length) { PROV.left_out.push({ at: isoAt(t, tz), what: 'air-quality forecast', place, reason: a ? 'AirNow gave categories only, no AQI number, that day' : 'no AirNow forecast for the reporting area that day' }); return null; }
    return { kind: 'air', t: at(localDate(t, tz), '10:00', tz), a };
  }
  const real = newest(source, place, t, want.within ?? (source === 'gfs-mos' ? DAY : 4 * DAY));
  if (!real) { PROV.left_out.push({ at: isoAt(t, tz), what: source + ' forecast', place, reason: 'no forecast products for the point by then' }); return null; }
  return { kind: 'forecast', t: ms(real.issued_at), real };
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
  // the time it was issued (AirNow's at 10:00 of its day).
  const wants = [...scriptedForecasts(), ...background(), ...monthEnds(), ...lastWeek(), ...accountForecasts()].sort((a, b) => a.t - b.t);
  const scheduled = new Map();
  for (const w of wants) {
    const r = realFor(w);
    if (!r) continue;
    const key = r.kind === 'air' ? 'aq|' + r.a.place_id + '|' + r.a.issue_date : issuanceId(r.real);
    if (!scheduled.has(key)) scheduled.set(key, r);
  }
  for (const r of [...scheduled.values()].sort((a, b) => a.t - b.t)) push(1, r.t, (app, id) => app.event(r.kind === 'air' ? airEvent(id, r.t, r.a) : forecastEvent(id, r.t, r.real)));
  account(me(2));
  realAlerts(push);
  acknowledgements(me(4));
  continuation(push, me(2));
  return all.sort((a, b) => a.t - b.t || a.group - b.group || a.order - b.order);
}

// The steady records a weather app keeps, as the earlier dataset scheduled them: the air-quality forecasts for her
// mother's town every Monday and for Livermore every other Thursday, and the forecast office's issuance for Rocky
// Mountain Airport every other Monday.
function background() {
  const out = [];
  for (let date = '2025-01-06'; date <= '2026-12-14'; date = addDays(date, 7)) out.push({ t: at(date, '10:00', B), place: MOM, source: 'airnow' });
  for (let date = '2025-01-16'; date <= '2026-12-17'; date = addDays(date, 14)) out.push({ t: at(date, '10:00', B), place: 'pl-livermore-airport', source: 'airnow' });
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

// The week the pages open on, 11 to 17 December 2026: the forecast office's morning and afternoon issuances for every
// place (the afternoon one only, before the last three days), GFS MOS every morning and the Bay Area's air quality daily.
function lastWeek() {
  const out = [];
  for (const place of FOLLOWED) {
    const tz = place.timezone;
    for (let date = '2026-12-11'; date <= '2026-12-17'; date = addDays(date, 1)) {
      for (const hhmm of date >= '2026-12-15' ? ['06:00', '18:00'] : ['18:00']) out.push({ t: Math.min(at(date, hhmm, tz), REAL_END - 1), place: place.id, source: 'nws', within: 9 * HOUR });
      out.push({ t: Math.min(at(date, '12:00', tz), REAL_END - 1), place: place.id, source: 'gfs-mos', within: 12 * HOUR });
      if (tz === B) out.push({ t: at(date, '10:00', tz), place: place.id, source: 'airnow' });
    }
  }
  return out;
}

// The account holder's own plans between the fixture's end and the clock, on these places: a walk with her mother on
// Thanksgiving, the drive up on 4 December, and on the evening of the clock the next day's drive and Saturday's walk.
function accountForecasts() {
  return [[MOM, at('2026-11-25', '15:30', B)], [MOM, at('2026-11-26', '04:30', B)], [CABIN, at('2026-12-04', '05:30', A)], [CABIN, at('2026-12-04', '13:30', A)]]
    .map(([place, t]) => ({ t, place, source: 'nws', within: 2 * DAY }));
}
function account(me) {
  me(at('2026-11-25', '20:15', A), 'watches.create', { id: MOM, label: 'Thanksgiving walk', start: iso('2026-11-26', '10:00', B), end: iso('2026-11-26', '12:00', B), conditions: [{ variable: 'pop', value: 40 }] });
  me(at('2026-12-04', '06:50', A), 'watches.create', { id: CABIN, label: 'Drive up Friday', start: iso('2026-12-04', '15:00', A), end: iso('2026-12-04', '20:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 40, unit: 'mph' }] });
  me(at('2026-12-17', '19:20', A), 'watches.create', { id: CABIN, label: 'Drive up Friday', start: iso('2026-12-18', '15:00', A), end: iso('2026-12-18', '20:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 40, unit: 'mph' }, { variable: 'alert', category: 'winter', min_severity: 'severe' }] });
  me(at('2026-12-17', '19:35', A), 'watches.create', { id: MOM, label: 'Mom\'s walk', start: iso('2026-12-19', '10:00', B), end: iso('2026-12-19', '13:00', B), conditions: [{ variable: 'pop', value: 40 }, { variable: 'aqi', value: 101 }] });
}

// Every real alert thread: each product that named one of the zones is a message of its thread, as an App event.
const KEEP_MESSAGE = ['message_id', 'type', 'sent_at', 'event', 'severity', 'urgency', 'certainty', 'onset', 'ends', 'headline', 'description', 'instruction', 'product_id', 'action', 'vtec', 'title', 'office', 'issued', 'ugc', 'codes', 'areas'];
const mixedAlert = changed => ({
  fields: ['messages.severity', 'messages.urgency', 'messages.certainty', ...changed],
  reason: 'The archive keeps the text products, not their CAP messages: severity, urgency and certainty are set from the event type (warning: severe, likely, expected; watch: severe, possible, future; advisory: moderate or minor, likely, expected; statement: minor)' + (changed.length ? '; web addresses in the text are written without "https://", "http://" or "www.", which the real-data check does not admit' : '') + '.',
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

// ---- after the clock: the synthetic rest of the year -------------------------------------------------------------------
// No source had these records when the others were collected. The forecasts take the shape of the forecast office's
// (three-hourly rows to 60 hours, then six-hourly, °F and mph, 12-hour chances, no words), from the last real
// issuance of each place as a base and a few weather systems the story needs.
const CLIMATE = { 'pl-granby': [27, -2], 'pl-rocky-mountain-airport': [45, 19], 'pl-copper-mountain': [19, -1], 'pl-san-francisco-airport': [58, 45], 'pl-oakland-airport': [58, 43], 'pl-livermore-airport': [57, 36] };
function synthIssuance(placeId, sourceId, t0, sys = {}) {
  const tz = TZ[placeId], [hi, lo] = CLIMATE[placeId], hourly = [], daily = [];
  const bump = t => (sys.center === undefined ? 0 : Math.exp(-(((t - sys.center) / HOUR / (sys.width ?? 6)) ** 2)));
  const first = Math.ceil(t0 / (3 * HOUR)) * 3 * HOUR;
  const tempAt = t => { const h = localMinutes(t, tz) / 60, day = (Math.cos((2 * Math.PI * (h - 15)) / 24) + 1) / 2; return Math.round(lo + (hi - lo) * day - (sys.cool ?? 6) * bump(t) + (sys.warm ?? 0)); };
  for (let t = first; t < first + 7 * DAY; t += t < first + 60 * HOUR ? 3 * HOUR : 6 * HOUR) {
    const s = bump(t), pop = Math.min(100, Math.round(((sys.base ?? 5) + (sys.pop ?? 0) * s) / 10) * 10), cover = pop >= 60 ? 'OV' : pop >= 30 ? 'B2' : pop >= 15 ? 'B1' : s > 0.1 ? 'SC' : 'FW';
    const sky = { OV: 'cloudy', B2: 'mostly_cloudy', B1: 'mostly_cloudy', SC: 'partly_cloudy', FW: 'mostly_clear' }[cover];
    const row = { start: isoAt(t, tz), sky, temp_f: tempAt(t), dewpoint_f: tempAt(t) - between(4, 12), wind_from: sys.from ?? 'W' };
    if (sourceId === 'gfs-mos') row.wind_kt = Math.round((sys.wind ?? 6) * (0.4 + s)); else row.wind_mph = Math.round((sys.wind ?? 6) * (0.4 + s));
    if (sys.gust && s > 0.3) row[sourceId === 'gfs-mos' ? 'gust_kt' : 'gust_mph'] = Math.round(sys.gust * s);
    Object.assign(row, { pop, pop_hours: 12, clouds: cover === 'B1' || cover === 'B2' ? (sourceId === 'gfs-mos' ? 'BK' : cover) : cover });
    if (pop >= 30) row.wx = { [hi < 40 ? 'snow' : 'rain']: pop >= 70 ? 'L' : 'C' };
    hourly.push(row);
  }
  for (let d = localDate(t0, tz), k = 0; k < 7; d = addDays(d, 1), k++) {
    const noon = at(d, '14:00', tz), night = at(addDays(d, 1), '05:00', tz);
    daily.push({ date: d, high_f: tempAt(noon), low_f: tempAt(night), pop_day: Math.min(100, Math.round(((sys.base ?? 5) + (sys.pop ?? 0) * bump(noon)) / 10) * 10), pop_night: Math.min(100, Math.round(((sys.base ?? 5) + (sys.pop ?? 0) * bump(night)) / 10) * 10) });
  }
  const id = (sourceId === 'nws' ? 'iss-nws-' : 'iss-mos-') + SHORT[placeId] + '-' + compact(t0);
  PROV.issuances[id] = { label: 'synthetic', reason: 'after the collection on 17 December 2026: no source had a forecast for this time' };
  return { issuance_id: id, source_id: sourceId, place_id: placeId, issued_at: isoAt(t0, tz), products: [{ title: sourceId === 'nws' ? 'Point Forecast Matrices (synthetic)' : 'GFS MOS guidance (synthetic)', issuer: 'Rainshadow dataset generator' }], elements: sourceId === 'nws' ? ['temp', 'dewpoint', 'wind', 'gust', 'pop', 'sky'] : ['temp', 'dewpoint', 'wind', 'pop', 'sky'], hourly, daily };
}
const SYNTH_ALERT = {
  'High Wind Warning': ['wind', 'severe', 'West winds 30 to 40 mph with gusts up to 75 mph expected in the mountains.', 'People should avoid being outside in forested areas and around trees and branches. Use caution if you must drive.'],
  'Wind Advisory': ['wind', 'moderate', 'South winds 20 to 30 mph with gusts up to 45 mph expected along the bay shoreline.', 'Use extra caution when driving, especially if operating a high profile vehicle. Secure outdoor objects.'],
  'Coastal Flood Advisory': ['flood', 'minor', 'Minor coastal flooding expected during the morning high tide along the bay shoreline.', 'Do not drive through flooded roadways. Move vehicles parked in low-lying areas.'],
  'Winter Storm Warning': ['winter', 'severe', 'Heavy snow expected. Total snow accumulations between 12 and 20 inches. Winds gusting as high as 50 mph.', 'If you must travel, keep an extra flashlight, food, and water in your vehicle in case of an emergency.'],
};
function continuation(push, me) {
  const event = (t, ev) => push(2, t, (app, id) => app.event(ev(id)));
  const issue = (placeId, sourceId, t, sys) => event(t, id => ({ event_id: id, at: isoAt(t, TZ[placeId]), operation: 'rainshadow.forecast.issued', payload: synthIssuance(placeId, sourceId, t, sys) }));
  const observe = (placeId, t, values) => SYNTH_OBS.push({ place_id: placeId, observed_at: isoAt(t, TZ[placeId]), ...values });
  const thread = (id, zones, sent, name, onset, ends, more = {}) => {
    const [category, severity, description, instruction] = SYNTH_ALERT[name], tz = zones[0].startsWith('CO') ? A : B;
    PROV.alerts[id] = { label: 'synthetic', reason: 'after the collection on 17 December 2026: no source had alerts for this time' };
    const msg = (k, type, t, extra = {}) => ({ message_id: id + '-m' + k, type, sent_at: isoAt(t, tz), ...extra });
    const fields = (on, off, head) => ({ event: name, severity, urgency: 'expected', certainty: 'likely', onset: isoAt(on, tz), ends: isoAt(off, tz), headline: head, description, instruction });
    event(sent, eid => ({ event_id: eid, at: isoAt(sent, tz), operation: 'rainshadow.alert.issued', payload: { alert_id: id, source_id: 'nws', category, zone_ids: zones, message: msg(1, 'alert', sent, fields(onset, ends, name.toUpperCase() + ' IN EFFECT')) } }));
    let k = 1;
    for (const u of more.updates ?? []) { k++; const kk = k; event(u.at, eid => ({ event_id: eid, at: isoAt(u.at, tz), operation: 'rainshadow.alert.updated', payload: { alert_id: id, message: msg(kk, 'update', u.at, fields(onset, u.ends, name.toUpperCase() + ' REMAINS IN EFFECT')) } })); }
    if (more.cancel) { k++; const kk = k; event(more.cancel, eid => ({ event_id: eid, at: isoAt(more.cancel, tz), operation: 'rainshadow.alert.cancelled', payload: { alert_id: id, message: msg(kk, 'cancel', more.cancel, { headline: name.toUpperCase() + ' IS CANCELLED', description: 'The front weakened offshore and winds stayed below advisory levels.' }) } })); }
  };
  const watchOf = (app, label, start) => { const w = app.data.watches.find(x => x.label === label && x.start === start); if (!w) throw Error('No watch ' + label + ' ' + start); return w; };
  const ack = (t, id) => me(t, 'alerts.acknowledge', app => { const a = app.data.alerts.find(x => x.id === id); return a && alertOpen(a, t) ? { id, message_id: latestMessage(a).message_id } : null; });
  // 18 December: gusts on Friday, so the drive moves to Saturday and the watch with it.
  const gusty = { center: at('2026-12-18', '18:00', A), width: 6, wind: 30, gust: 70, pop: 30, base: 10, cool: 4, from: 'W' };
  thread('al-2026-12-18-hw-copper', ['COZ034'], at('2026-12-17', '22:00', A), 'High Wind Warning', at('2026-12-18', '12:00', A), at('2026-12-19', '03:00', A));
  issue(CABIN, 'nws', at('2026-12-18', '03:45', A), gusty);
  ack(at('2026-12-18', '07:10', A), 'al-2026-12-18-hw-copper');
  me(at('2026-12-18', '12:05', A), 'watches.update', app => ({ id: watchOf(app, 'Drive up Friday', iso('2026-12-18', '15:00', A)).id, patch: { label: 'Drive up Saturday', start: iso('2026-12-19', '08:00', A), end: iso('2026-12-19', '12:00', A) } }));
  issue(CABIN, 'nws', at('2026-12-18', '15:45', A), gusty);
  issue(CABIN, 'nws', at('2026-12-19', '03:45', A), { ...gusty, wind: 10, gust: 0 });
  observe(CABIN, at('2026-12-19', '09:40', A), { conditions: 'partly_cloudy', temp_f: 12, wind_mph: 9 });
  // Christmas with her mother.
  thread('al-2026-12-21-wi-bay', ['CAZ508', 'CAZ509'], at('2026-12-21', '10:00', B), 'Wind Advisory', at('2026-12-22', '04:00', B), at('2026-12-22', '20:00', B), { cancel: at('2026-12-22', '09:00', B) });
  thread('al-2026-12-23-cf-bay', ['CAZ508'], at('2026-12-23', '15:00', B), 'Coastal Flood Advisory', at('2026-12-24', '07:00', B), at('2026-12-24', '13:00', B));
  ack(at('2026-12-23', '18:10', A), 'al-2026-12-23-cf-bay');
  const showers = { center: at('2026-12-24', '17:00', B), width: 5, pop: 45, wind: 10, base: 10, cool: 3, from: 'S' };
  issue(MOM, 'gfs-mos', at('2026-12-23', '04:00', B), showers);
  me(at('2026-12-23', '19:30', A), 'watches.create', { id: MOM, label: 'Christmas Eve walk', start: iso('2026-12-24', '13:00', B), end: iso('2026-12-24', '15:00', B), source_id: 'gfs-mos', conditions: [{ variable: 'pop', value: 40 }] });
  issue(MOM, 'gfs-mos', at('2026-12-24', '04:00', B), { ...showers, center: at('2026-12-24', '19:00', B) });
  observe(MOM, at('2026-12-24', '14:10', B), { conditions: 'mostly_cloudy', temp_f: 56, wind_mph: 8 });
  // Notices at 22:15 over the holidays: quiet hours now start at 21:30.
  me(at('2026-12-27', '09:10', A), 'preferences.update', { patch: { quiet_hours: { enabled: true, start: '21:30', end: '07:00' } } });
  // The New Year storm, in effect at the end of the year, and the drive she watches for New Year's Day.
  thread('al-2026-12-29-ws-copper', ['COZ034'], at('2026-12-29', '14:00', A), 'Winter Storm Warning', at('2026-12-31', '12:00', A), at('2027-01-01', '18:00', A), { updates: [{ at: at('2026-12-31', '09:00', A), ends: at('2027-01-02', '06:00', A) }] });
  ack(at('2026-12-29', '18:30', A), 'al-2026-12-29-ws-copper');
  const newYear = { center: at('2027-01-01', '03:00', A), width: 10, wind: 25, gust: 55, pop: 85, base: 10, cool: 8, from: 'NW' };
  issue(CABIN, 'nws', at('2026-12-30', '15:45', A), newYear);
  me(at('2026-12-30', '19:45', A), 'watches.create', { id: CABIN, label: 'Drive up New Year\'s Day', start: iso('2027-01-01', '09:00', A), end: iso('2027-01-01', '13:00', A), conditions: [{ variable: 'wind_gust', op: 'gte', value: 40, unit: 'mph' }, { variable: 'alert', category: 'winter', min_severity: 'severe' }] });
  for (const [placeId, sys] of [[CABIN, newYear], ['pl-rocky-mountain-airport', { ...newYear, wind: 10, gust: 0, pop: 60 }], [LAKE, { ...newYear, wind: 12, gust: 0, pop: 70 }], [MOM, { center: at('2027-01-02', '02:00', B), width: 7, pop: 65, wind: 15, cool: 3, from: 'S' }]]) {
    issue(placeId, 'nws', at(END, '03:45', TZ[placeId]), sys);
    issue(placeId, 'gfs-mos', at(END, '04:00', TZ[placeId]) + 2 * HOUR, sys);
    issue(placeId, 'nws', at(END, '15:45', TZ[placeId]), sys);
    observe(placeId, at(END, '17:50', TZ[placeId]), { conditions: placeId === MOM ? 'mostly_cloudy' : 'cloudy', temp_f: CLIMATE[placeId][0] - 6, wind_mph: 12 });
  }
  me(at(END, '18:20', A), 'alerts.acknowledge', app => { const a = app.data.alerts.find(x => x.id === 'al-2026-12-29-ws-copper'); return { id: a.id, message_id: latestMessage(a).message_id }; });
}
const SYNTH_OBS = [];

// ---- the fixture's calls on this account: its places, its sources, its units --------------------------------------
function translate(name, args) {
  if (!args) return null;
  const out = JSON.parse(JSON.stringify(args));
  if (out.id && PLACE[out.id]) out.id = PLACE[out.id];
  if (out.source_id && SOURCE[out.source_id]) out.source_id = SOURCE[out.source_id];
  if (out.aq_source_id && SOURCE[out.aq_source_id]) out.aq_source_id = SOURCE[out.aq_source_id];
  if (out.patch?.default_source_id) out.patch.default_source_id = SOURCE[out.patch.default_source_id] ?? out.patch.default_source_id;
  if (out.patch?.default_air_source_id) out.patch.default_air_source_id = SOURCE[out.patch.default_air_source_id] ?? out.patch.default_air_source_id;
  if (out.patch?.source_id) out.patch.source_id = SOURCE[out.patch.source_id] ?? out.patch.source_id;
  for (const list of [out.conditions, out.patch?.conditions]) for (const c of list ?? []) {
    if (c.unit === 'km/h') { c.unit = 'mph'; c.value = MPH[c.value] ?? Math.round(c.value / 1.609344 / 5) * 5; }
    if (c.unit === 'C') { c.unit = 'F'; c.value = Math.round(c.value * 9 / 5 + 32); }
    if (c.unit === 'mm') { c.unit = 'in'; c.value = Math.round(c.value / 25.4 * 100) / 100; }
  }
  // Acknowledgements of the fixture's own alerts: its alerts are not part of this dataset.
  if (name === 'alerts.acknowledge' && !REC.threads.some(a => a.id === out.id)) return null;
  return out;
}

// ---- build: the replay, then the seeds ---------------------------------------------------------------------------------
function build() {
  Object.assign(PROV, { issuances: {}, observations: {}, alerts: {}, national: {}, left_out: [] });
  SYNTH_OBS.length = 0;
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
  return { seeds, final: app.data };
}

// One seed a month, each with its clock at 20:00 in Denver on the month's last day; December ends at the dataset
// clock, and the synthetic rest of the year is a seed of its own.
function periods() {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate(), date = y + '-' + String(m).padStart(2, '0') + '-' + String(last).padStart(2, '0');
    const clock = y === 2026 && m === 12 ? CLOCK : iso(date, '20:00', A);
    out.push({ name: date.slice(0, 7), clock, clockMs: ms(clock) });
  }
  out.push({ name: '2026-12-late', clock: END_CLOCK, clockMs: ms(END_CLOCK), synthetic: true });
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
  const alerts = d.alerts.filter(a => a.messages.some(m => inside(m.sent_at)) || alertOpen(a, to) || wantAlerts.has(a.id));
  const wantIssuances = new Set(watches.flatMap(w => [w.evaluation.issuance?.id, w.evaluation.aq_issuance?.id]).filter(Boolean));
  // The latest issuance of each source for each place, so that a seed opens on its places' current forecasts.
  const latest = new Map();
  for (const i of d.issuances) { const k = i.place_id + '|' + i.source_id; if (!latest.has(k) || ms(i.issued_at) > ms(latest.get(k).issued_at)) latest.set(k, i); }
  for (const i of latest.values()) wantIssuances.add(i.id);
  const issuances = d.issuances.filter(i => inside(i.issued_at) || wantIssuances.has(i.id));
  const more = atClock(period), known = new Set(realObservations(from, to).map(o => o.id));
  const observations = [...realObservations(from, to), ...more.observations.filter(o => !known.has(o.id)), ...(period.synthetic ? synthObservations() : [])];
  issuances.push(...more.issuances);
  alerts.push(...more.alerts);
  const seed = {
    account_id: d.account_id, owner_person_id: d.owner_person_id, offices: d.offices, products: more.products, hazard_maps: more.hazard_maps, pictures: more.pictures, zones: d.zones,
    places: d.places.map(p => ({ ...p, drought: more.drought.get(p.id) })), sources: d.sources, issuances, observations, alerts, preferences: d.preferences, saved_places: d.saved_places, acknowledgements: acks,
    watches: watches.sort((a, b) => (a.id < b.id ? -1 : 1)), notices, activity: d.activity.filter(r => inside(r.at)),
  };
  // One env.load_seed request holds 2 MiB: the further products go in one by one, in their order, up to 16 KiB below it.
  let size = Buffer.byteLength(JSON.stringify(seed));
  for (const { product, take } of more.further) {
    const { page, ...own } = product, bytes = Buffer.byteLength(JSON.stringify(own)) + 1;
    if (size + bytes > SEED_BYTES) { PROV.left_out.push({ at: period.clock, what: 'text product', product: product.id, reason: 'the seed would pass the size of one request' }); continue; }
    seed.products.push(take()); size += bytes;
  }
  if (!schemas.seed(seed)) throw Error('Seed ' + period.name + ' does not match the seed schema' + (process.env.WHY ? ': ' + require(process.env.WHY)(seed) : ''));
  plugin.validateSeed({ app_id: 'rainshadow', run_id: 'dataset', role: 'infra', virtual_now: period.clock, binding: fx.binding }, seed);
  return { name: period.name, clock: period.clock, synthetic: !!period.synthetic, seed };
}

// ---- what the second collection holds for a seed's clock ------------------------------------------------------------------
// The 46 further points' newest forecasts, the hourly reports before the clock for all 52 (24 hours in the default seed, six
// in the others), the products in effect for the further points' zones and every point's county, the text products, the
// national hazard map and the pictures. The synthetic last seed keeps the map, products and pictures of the 17 December
// clock (nothing newer was collected), and those points' last real forecasts and reports.
const natPage = k => NAT.pages[k];
const CHANGED = new Map();
for (const c of NAT.clocks) for (const t of c.threads) for (const f of t.changed) (CHANGED.get(t.id) ?? CHANGED.set(t.id, new Set()).get(t.id)).add(f);
const SEED_BYTES = 2 * 1024 * 1024 - 16 * 1024;
function atClock(period) {
  const c = NAT.clocks.find(x => x.name === (period.synthetic ? '2026-12' : period.name)), hours = period.name === '2026-12' ? 24 : 6, out = {};
  if (!period.synthetic && ms(c.clock) !== period.clockMs) throw Error('The clock of ' + period.name + ' is not the second collection\'s');
  out.issuances = c.issuances.map(({ pages, ...i }) => { PROV.issuances[i.id] = { label: 'real', source: 'noaa-nws-iem', pages: pages.map(natPage) }; return { ...i, daily: i.daily.map(lean) }; });
  out.observations = c.observations.filter(o => ms(o.observed_at) > ms(c.clock) - hours * HOUR).map(({ page, ...o }) => {
    const id = 'ob-' + SHORT[o.place_id] + '-' + compact(ms(o.observed_at));
    PROV.observations[id] ??= { label: 'real', source: 'noaa-nws-iem', page: natPage(page) };
    return { ...o, id };
  });
  out.alerts = period.synthetic ? [] : c.threads.map(t => {
    PROV.alerts[t.id] = { label: 'mixed', source: 'noaa-nws-iem', page: natPage(t.page), ...mixedAlert([...CHANGED.get(t.id) ?? []].sort()) };
    return { id: t.id, source_id: t.source_id, category: t.category, zone_ids: t.zone_ids, ...(t.polygon ? { polygon: t.polygon } : {}), messages: t.messages.map(m => Object.fromEntries(KEEP_MESSAGE.filter(k => m[k] !== undefined).map(k => [k, m[k]]))) };
  });
  const record = (x, source) => { const { page, ...r } = x; PROV.national[r.id] = r.note ? { label: 'mixed', source, page: natPage(page), fields: ['text', 'note'], reason: (r.type === 'CWF' ? 'A coastal waters forecast has a segment for each of the office\'s marine zones (9 to 22 KB): the seeds keep its synopsis and the waters beside the office\'s forecast points here' : 'A fire weather forecast has a segment for each of the office\'s fire weather zones (14 to 146 KB): the seeds keep its discussion, its outlook and the segments of the office\'s forecast points here') + ', as published (note); a web address in them is written without its scheme and "www.".' } : { label: 'real', source, page: natPage(page) }; return r; };
  out.products = c.products.filter(p => !p.further).map(p => record(p, 'noaa-nws-iem'));
  // The other products and the points' drought classes are added to the finished seed, the products while they fit.
  out.further = c.products.filter(p => p.further).map(({ further, ...p }) => ({ product: p, take: () => record(p, 'noaa-nws-iem') }));
  out.drought = new Map(c.drought.map(({ place_id, page, ...x }) => [place_id, x]));
  out.hazard_maps = [record(c.hazard_map, 'noaa-nws-iem')].map(h => ({ id: h.id, valid_at: h.valid_at, source: 'NWS watches, warnings and advisories in effect, as archived by the Iowa Environmental Mesonet', hazards: h.hazards }));
  out.pictures = c.pictures.map(p => record(p, 'noaa-nws-iem'));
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
  return out.map(({ page, ...o }) => {
    PROV.observations[o.id] = { label: 'real', source: 'noaa-nws-iem', page: pageOf(page) };
    return o;
  });
}
function synthObservations() {
  return SYNTH_OBS.map(o => {
    const id = 'ob-' + SHORT[o.place_id] + '-' + compact(ms(o.observed_at));
    PROV.observations[id] = { label: 'synthetic', reason: 'after the collection on 17 December 2026: no station report was available' };
    return { id, source_id: 'nws', ...o };
  });
}

// ---- the labels: one per record of every seed (env-real-data) ---------------------------------------------------------
// Real and mixed records name the collected source, the page they were read from (its SHA-256 and when it was
// collected); mixed ones the fields the dataset changed and why; synthetic ones why there is no source record.
const SOURCE_OF = { 'noaa-nws-iem': 'noaa-nws-iem', 'epa-airnow': 'epa-airnow' };
function pageLabel(label, source, pages, extra = {}) {
  const first = pages[0];
  // page: the raw file under the collection folder; its address is in sources/noaa-records.json.gz (pages).
  return { label, source_id: source, page_sha256: first.sha256, collected_at: first.collected_at, page: first.page, ...(pages.length > 1 ? { more_pages: pages.slice(1).map(x => ({ page: x.page, sha256: x.sha256 })) } : {}), ...extra };
}
function labelOf(map, id) {
  const p = map[id];
  if (!p) throw Error('No provenance for ' + id);
  if (p.label === 'synthetic') return { label: 'synthetic', reason: p.reason };
  const pages = p.pages || [p.page];
  return pageLabel(p.label, SOURCE_OF[p.source] || p.source, pages, p.label === 'mixed' ? { fields: p.fields, reason: p.reason } : {});
}
// The account's own records (private kinds; their reasons are in evidence/data/real-data.json) are synthetic.
const PRIVATE_LABEL = { label: 'synthetic' };
function labels(seeds) {
  const out = new Map();
  const put = (id, label) => { const k = String(id), known = out.get(k); if (known && JSON.stringify(known) !== JSON.stringify(label)) throw Error('Two labels for ' + k); out.set(k, label); };
  for (const o of NAT.world.offices) put(o.id, pageLabel('real', 'nws-api', o.pages.map(natPage)));
  const found = 'zip_codes and towns, by which the search finds the point, from the Census Bureau\'s and GeoNames\' lists (source census-geonames)';
  // The class of drought of a place is another source's: its weekly values are in a page of their own.
  const dry = new Map(NAT.clocks[0].drought.map(x => [x.place_id, natPage(x.page)])), droughtNote = '; the drought class is the U.S. Drought Monitor\'s at the point (us-drought-monitor), on the newest map out by the seed\'s clock';
  for (const p of NAT.world.places) if (!p.known) put(p.id, pageLabel('real', 'nws-api', [...p.pages.map(natPage), dry.get(p.id)], { reason_note: found + droughtNote }));
  for (const z of NAT.world.zones) if (!WP.zones.some(x => x.id === z.id)) put(z.id, pageLabel('real', 'nws-api', z.pages.map(natPage)));
  for (const p of WP.places) put(p.id, pageLabel('real', 'nws-api', [...[...p.pages.slice(1), p.pages[0]].map(pageOf), dry.get(p.id)], { reason_note: 'name, position and elevation as the Point Forecast Matrices print them; county, time zone, zones and station from api.weather.gov; ' + found + droughtNote }));
  for (const z of WP.zones) put(z.id, pageLabel('real', 'nws-api', z.pages.map(pageOf)));
  for (const s of seeds) {
    const d = s.seed;
    for (const i of d.issuances) put(i.id, labelOf(PROV.issuances, i.id));
    for (const o of d.observations) put(o.id, labelOf(PROV.observations, o.id));
    for (const a of d.alerts) put(a.id, labelOf(PROV.alerts, a.id));
    for (const x of [...d.products, ...d.hazard_maps, ...d.pictures]) put(x.id, labelOf(PROV.national, x.id));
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
  const { seeds } = build(), out = {}, clocks = {}, sizes = {};
  for (const s of seeds) {
    const name = 'seeds/' + s.name + '.json', text = JSON.stringify(s.seed) + '\n';
    out['datasets/full-window/' + name] = text; clocks[name] = s.clock; sizes[name] = { bytes: Buffer.byteLength(text), sha256: sha(text), records: plugin.objects(s.seed).length, synthetic_period: s.synthetic };
  }
  out['datasets/full-window/clocks.json'] = JSON.stringify({ description: 'The clock (virtual_now) to load each seed with: 20:00 in Denver on the last day of its month; the December seed ends at the dataset clock (17 December 2026, 20:00 in Denver, the evening the records were collected) and the last seed at the end of the window.', default: DEFAULT, clocks }, null, 2) + '\n';
  const real = Object.values(PROV), count = (map, label) => Object.values(map).filter(x => x.label === label).length;
  const kinds = map => ({ real: count(map, 'real'), mixed: count(map, 'mixed'), synthetic: count(map, 'synthetic') });
  const provenance = {
    schema: 'rainshadow.provenance.v2',
    description: 'Where the records of the seeds come from. Each record\'s own label, source page and SHA-256 are in evidence/data/labels.json; this file gives the counts, the places and zones behind the dataset, the records the timeline asked for that no source had, and the seeds.',
    real_records_until: REC.real_end, collection: REC.collection, second_collection: NAT.collection, counts: { issuances: kinds(PROV.issuances), observations: kinds(PROV.observations), alerts: kinds(PROV.alerts), products: Object.keys(PROV.national).filter(k => !/^(hazards|radar|satellite)-/.test(k)).length, hazard_maps: Object.keys(PROV.national).filter(k => k.startsWith('hazards-')).length, pictures: Object.keys(PROV.national).filter(k => /^(radar|satellite)-/.test(k)).length, left_out: PROV.left_out.length },
    offices: W.offices.map(o => ({ id: o.id, name: o.name, points: W.places.filter(p => p.office_id === o.id).length })),
    places: W.places.map(p => ({ id: p.id, name: p.name, region: p.region, office_id: p.office_id, zone_ids: p.zone_ids, station: p.station.id })), zones: W.zones,
    left_out: PROV.left_out, seeds: sizes,
  };
  void real;
  out['datasets/full-window/sources/provenance.json'] = JSON.stringify(provenance, null, 1) + '\n';
  out['evidence/data/labels.json'] = labels(seeds);
  const def = seeds.find(x => 'seeds/' + x.name + '.json' === DEFAULT).seed;
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: 'rainshadow-full-window', version: VERSION,
    description: 'Full-window evaluation dataset for Rainshadow: one account\'s use of the App from 1 January 2025 to 31 December 2026, in ' + seeds.length + ' seeds, one a month (datasets/full-window/seeds/, each with its clock in clocks.json). The world is ' + W.places.length + ' forecast points of ' + W.offices.length + ' forecast offices of the National Weather Service (' + W.offices.map(o => o.name.replace(/^NWS /, '') + ' ' + W.places.filter(p => p.office_id === o.id).length).join('; ') + '); at every clock each point has its newest forecast, its station\'s reports and the alerts for its zones, each office its text products, and the nation its map of watches, warnings and advisories, a radar mosaic and a satellite picture. The account\'s own places are among six points of the Denver/Boulder and San Francisco Bay Area offices, for which the whole window is held: every alert, daily reports and the forecasts the account read. Until the dataset clock, 17 December 2026 at 20:00 in Denver, every one of these records is real, as published; the account (saved places, preferences, watches, acknowledgements) and the notices and activity the App writes from it are synthetic, and so are the records after the clock (the last seed). The default seed (fixtures.seed in app.json) is ' + DEFAULT + '; expected_counts are its records. The smoke-test fixture fixtures/minimal.json is synthetic and separate.',
    record_source_ids: ['noaa-nws-iem', 'nws-api', 'epa-airnow', 'us-drought-monitor', 'census-geonames', 'rainshadow-dataset-generator'],
    sources: [{
      source_id: 'noaa-nws-iem', kind: 'collected',
      description: 'National Weather Service records as the Iowa Environmental Mesonet archives them, 1 January 2025 to 17 December 2026. For the account\'s six points: Point Forecast Matrices and Zone Forecast Products of the Denver/Boulder and San Francisco Bay Area offices (the forecast office\'s issuances), GFS MOS guidance, the ASOS reports of their stations (KGNB, KBJC, KCCU, KSFO, KOAK, KLVK) and every watch, warning and advisory (VTEC event) of eight public zones and three fire weather zones, with all their products. For all ' + W.places.length + ' points of the ' + W.offices.length + ' offices, at each of the ' + NAT.clocks.length + ' clocks: the matrices and zone forecasts in effect, the station reports of the 24 hours before, the VTEC events in effect or announced for the points\' zones and counties, the text products of the offices (forecast discussions, hazardous weather outlooks, aerodrome, climate, marine, surf zone, fire weather and recreational forecasts, river, buoy, storm, drought and balloon reports, as far as an office issues them) and of the national centers (convective and fire weather outlooks to day 8, short range, extended, rainfall, snow, monthly and seasonal discussions, tropical outlooks, coded surface charts, offshore and high seas forecasts, convective SIGMETs, the UV index, tsunami messages, space weather), the map of every watch, warning and advisory in the nation, the NEXRAD mosaic and a GOES infrared picture.',
      uri: 'https://mesonet.agron.iastate.edu/', license: 'Public domain: works of the U.S. National Weather Service (17 U.S.C. 105), as archived by the Iowa Environmental Mesonet', usage: 'permitted',
      collection: { method: 'Requested with the account owner\'s browser from the archive (api/1/nws/afos/list.json, api/1/nwstext, api/1/mos.json, cgi-bin/request/asos.py, json/vtec_events_byugc.py, json/vtec_event.py) into a raw folder kept outside the repository: ' + REC.collection.pages + ' pages on ' + REC.collection.first_page_at.slice(0, 10) + ', read by dev/noaa.cjs into sources/noaa-records.json.gz, and ' + NAT.collection.pages + ' pages on ' + NAT.collection.first_page_at.slice(0, 10) + ' and ' + NAT.collection.last_page_at.slice(0, 10) + ' (UTC; also api/1/vtec/county_zone.json, api/1/vtec/events_status.json, the n0q radar service and the GOES archive), read by dev/national.cjs into sources/national-records.json.gz. Every record\'s page and its SHA-256 are in evidence/data/labels.json.', collected_at: REC.collection.first_page_at },
      generation: null,
    }, {
      source_id: 'nws-api', kind: 'collected',
      description: 'The National Weather Service\'s API records of the forecast offices, points, stations, forecast and fire weather zones and counties, and its forecast icons: the offices\' names, addresses and telephones, the places\' regions, zones and stations, and the pages\' weather pictures.',
      uri: 'https://api.weather.gov/', license: 'Public domain: works of the U.S. National Weather Service', usage: 'permitted',
      collection: { method: 'Requested with the account owner\'s browser (api.weather.gov/points, /stations, /offices, /zones/forecast, /zones/fire, /zones/county, /icons) into the same raw folder, on the same two days.', collected_at: REC.collection.first_page_at },
      generation: null,
    }, {
      source_id: 'epa-airnow', kind: 'collected',
      description: 'AirNow\'s air-quality forecasts (AQI) of the reporting areas Oakland, Livermore, San Francisco and, on three days, Rocky Mountain National Park, from the daily reportingarea.dat files, the days forecast with an AQI number (the days given only a category, and Denver-Boulder\'s forecasts, which give categories only, are left out).',
      uri: 'https://files.airnowtech.org/airnow/', license: 'Public U.S. EPA AirNow data, used under the AirNow Data Use Guidelines: preliminary data; credit to the reporting agencies (Bay Area Air District, National Park Service) and the EPA AirNow program', usage: 'permitted',
      collection: { method: 'Range requests on files.airnowtech.org/airnow/YYYY/YYYYMMDD/reportingarea.dat with the account owner\'s browser, into the same raw folder.', collected_at: REC.collection.first_page_at },
      generation: null,
    }, {
      source_id: 'us-drought-monitor', kind: 'collected',
      description: 'The class of the U.S. Drought Monitor (D0 to D4, or none) at each of the ' + W.places.length + ' forecast points on its weekly maps from 24 December 2024 to 15 December 2026; a seed has the newest map published by its clock.',
      uri: 'https://droughtmonitor.unl.edu/', license: 'Free to use with credit: the U.S. Drought Monitor is jointly produced by the National Drought Mitigation Center at the University of Nebraska-Lincoln, the U.S. Department of Agriculture and the National Oceanic and Atmospheric Administration; credited on the About page', usage: 'permitted',
      collection: { method: 'Requested by position from the Iowa Environmental Mesonet (api/1/usdm_bypoint.json) with the account owner\'s browser, into the same raw folder.', collected_at: NAT.collection.last_page_at },
      generation: null,
    }, {
      source_id: 'census-geonames', kind: 'collected',
      description: 'The ZIP codes and towns each forecast point is the nearest point of, by which the place search finds it: the U.S. Census Bureau\'s ZIP Code Tabulation Areas and GeoNames\' cities of 4,000 people or more, each within 20 km of the point (a point with none has its nearest ZIP code).',
      uri: 'https://www.geonames.org/', license: 'ZIP codes: public domain (U.S. Census Bureau). Towns: GeoNames, CC BY 4.0; credited on the About page', usage: 'permitted',
      collection: { method: 'The Census Bureau\'s gazetteer file through the npm package us-zip-centroids 1.2.0 and GeoNames\' cities through the npm package all-the-cities 3.1.0.', collected_at: NAT.collection.first_page_at },
      generation: null,
    }, {
      source_id: 'rainshadow-dataset-generator', kind: 'synthetic',
      description: 'Generated by dev/dataset.cjs: the account\'s history (dev/history.cjs and dev/build-fixture.cjs: saved places, preferences, watches, acknowledgements) on the real places, the notices and activity rows the App writes from it, and every record after the dataset clock (17 December 2026, 20:00 in Denver) to the end of 2026.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'the scripted history replayed through the App business functions with the real records at their own times; seeded generator (mulberry32) for the synthetic rest of the year', tool: 'dev/dataset.cjs', tool_version: VERSION, seed: SEED,
        parameters: { seeds: seeds.length, default_seed: DEFAULT, clock: CLOCK, end_clock: END_CLOCK, provenance: provenance.counts } },
    }],
    transformations: [
      'Reading (dev/noaa.cjs): forecast rows at the hours the Point Forecast Matrices and GFS MOS give them, in their units (degrees F, mph or knots, inches); a 12-hour (PFM) or 6-hour (MOS) chance of precipitation and amount on the rows of the period it covers, marked with its length; gusts only where forecast; the day and night words of the Zone Forecast Product\'s periods, each period on its date by its name; observations as the METAR reports give them (degrees C, knots, statute miles, inches of mercury), with the report itself; every alert product a message of its event\'s thread, its own headline and text, its zone line and event codes; a text product whole, as issued.',
      'Stored short, read the same: a forecast\'s hours as the lines the matrices print (src/rows.cjs), a station\'s report as its METAR alone (src/metar.cjs), a period\'s headline as the first sentence of its words. The fire weather forecasts keep their discussion, outlook and the segments of the points\' zones, the coastal waters forecasts of five offices their synopsis and the waters beside the points, and say so (label mixed).',
      'Changed values, named per record in evidence/data/labels.json (label mixed): alert messages\' CAP severity, urgency and certainty, set from the event type because the archive keeps the text products, not their CAP messages; web addresses in alert texts written without "https://", "http://" or "www."; AirNow forecasts\' time of day (AirNow gives the issue date only).',
      'Selection: the forecasts the account\'s history and a steady schedule ask for (the newest issued by each time), every forecast office issuance of the last week, the report nearest noon of every day, every report of the last three days, hourly reports of two Task weeks and of the account\'s watch windows, and every alert thread of the zones (' + REC.collection.alert_events + ' events).',
      'Selection for all ' + W.places.length + ' points, the same rule at every clock: the matrices and the zone forecast in effect at the clock; the hourly reports before it (24 hours in the default seed, six in the others); every VTEC event in effect or announced for the points\' public and fire zones and counties; of each product type the newest issued before the clock (the three newest discussions of the Denver/Boulder and San Francisco Bay Area offices); the hazard map, the drought classes and the pictures of the clock. The products of the third round (evening of 27 December 2026) go in in a fixed order while a seed stays 16 KiB below the 2 MiB of one request; those that no longer fit are listed in sources/provenance.json (left_out).',
      'Seeds: the replay is cut into one seed a month; each holds its month\'s records, the records they refer to and the latest forecast of each place and source, with the account as it was at the month\'s clock (compact JSON), and the second collection\'s records at that clock.',
    ],
    expected_counts: { records: plugin.objects(def).length, assets: 0 },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks (the seed rules after every replayed event, the seed schema per seed, dev/noaa.cjs --check and dev/national.cjs --check against the raw folder, dev/coverage.cjs, the env-real-data check, tests/dataset.integration.cjs) do not replace human review of the reading of the products and of the account\'s history.' },
  };
  out['contribution/dataset.json'] = JSON.stringify(dataset, null, 2) + '\n';
  return out;
}

module.exports = { build, files, periods, CLOCK, END_CLOCK, START, END, DEFAULT, PROV, REC };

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
