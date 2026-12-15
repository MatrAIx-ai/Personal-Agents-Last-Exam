'use strict';
// The three evaluation packs, built from real source data (data/real/<pack>.json, written by
// scripts/real-extract.cjs from NWS, IEM and EPA AirNow archives). Each pack is one person's account:
//   - its places, saved places, rules and settings are the person's own (invented, private);
//   - every observation, air reading, forecast, discussion and alert is a real record for the real area
//     behind each invented zone, from 2025-01-01 to the pack's clock (the seed) and through its scenario week
//     (the events);
//   - past notifications come from replaying that history through Gustline's own event handlers.
// History record IDs start with h- (alerts al-h-); scenario-week records keep plain IDs.
const fs = require('node:fs'), path = require('node:path');
const plugin = require('../plugin.cjs');
const {render} = require('../src/time.cjs');
const aqi = require('../src/aqi.cjs');
const {enrich} = require('./discussion.cjs');
const H = 3600e3, DAY = 24 * H;
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

const extractOf = name => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'real', name + '.json'), 'utf8'));
const stamp = iso => iso.slice(0, 16).replace(/[-T:]/g, '');
const tzOf = (zones, zoneId) => zones.find(z => z.zone_id === zoneId).time_zone;

// ---- Records from an extract ----
const OBS = ['temp_c', 'feels_like_c', 'dew_point_c', 'precip_mm', 'wind_kph', 'gust_kph', 'wind_dir_deg', 'visibility_km', 'humidity_pct'];
const INTEGER = new Set(['wind_dir_deg', 'humidity_pct', 'precip_prob_pct', 'thunder_prob_pct', 'cloud_pct']);
const clean = (o, keys) => Object.fromEntries(keys.filter(k => typeof o[k] === 'number').map(k => [k, INTEGER.has(k) ? Math.round(o[k]) : o[k]]));
function observations(area, station) {
  return area.observations.map(o => ({record: {observation_id: `ob-${station.slice(3)}-${stamp(o.observed_at)}`, station_id: station, observed_at: o.observed_at,
    ...clean(o, OBS)}, src: o.src}));
}
function airReadings(area, monitor) {
  return area.air.map(a => ({record: {observation_id: `ao-${monitor.slice(4)}-${stamp(a.observed_at)}`, monitor_id: monitor, observed_at: a.observed_at,
    ...clean(a, ['pm25_ugm3', 'pm10_ugm3', 'o3_ppb'])}, src: a.src}));
}
const HOURLY = ['temp_c', 'feels_like_c', 'dew_point_c', 'precip_prob_pct', 'precip_mm', 'thunder_prob_pct', 'wind_kph', 'gust_kph', 'wind_dir_deg', 'cloud_pct', 'visibility_km', 'uv_index', 'humidity_pct'];
function expand(h, tz) {
  const out = [], start = Date.parse(h.start);
  for (let i = 0; i < h.hours; i++) out.push({start: render(start + i * H, tz), ...clean(Object.fromEntries(HOURLY.map(k => [k, h[k] ? h[k][i] : null])), HOURLY)});
  return out;
}
function forecasts(area, zone, zones) {
  const tz = tzOf(zones, zone);
  return area.forecasts.map(f => {
    const hourly = expand(f.hourly, tz), daily = f.daily.map(d => ({...d}));
    const products = f.afd ? [{kind: 'discussion', text: f.afd.discussion}, ...(f.afd.outlook ? [{kind: 'outlook', text: f.afd.outlook}] : [])] : [];
    const issuance = {issuance_id: `fc-${f.issuance_id}-${zone.slice(2)}`, provider: f.provider, zone_id: zone, issued_at: f.issued_at, valid_from: f.valid_from,
      valid_to: render(Date.parse(hourly[hourly.length - 1].start) + H, tz), hourly, daily, products};
    // The model's own discussion is worded from its numbers (scripts/discussion.cjs); the office's is its real text.
    if (!f.afd) enrich(issuance, zones);
    else { const kept = issuance.products; enrich(issuance, zones); issuance.products = kept; }
    return {record: issuance, src: f.src, afd: f.afd ? f.afd.src : null};
  });
}
const sentence = text => (text || '').toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(nws|aqi|pm2\.5|cdt|cst|mdt|mst|pdt|pst|edt|est|am|pm|usg)\b/g, w => w.toUpperCase())
  .replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b/g, w => w[0].toUpperCase() + w.slice(1));
const NAMES = {flood_watch: 'Flood Watch', flood_warning: 'Flood Warning', flash_flood_warning: 'Flash Flood Warning', flood_advisory: 'Flood Advisory'};
function alerts(area, zone) {
  return area.alerts.map(a => {
    const versions = a.versions.map((v, i) => ({version: i + 1, msg_type: i === 0 ? 'alert' : ['CAN', 'UPG'].includes(v.action) ? 'cancel' : 'update',
      issued_at: v.issued_at, issuer: a.event === 'air_quality_alert' ? 'State air quality agency, relayed by the National Weather Service' : 'National Weather Service',
      event: a.event, severity: a.severity, urgency: a.significance === 'W' ? 'immediate' : 'expected', certainty: a.significance === 'W' ? 'observed' : 'likely',
      areas: {zone_ids: [zone]}, onset: v.onset, expires: v.expires, headline: sentence(v.headline || (NAMES[a.event] || a.event.replace(/_/g, ' '))).slice(0, 200),
      ...(v.instruction ? {instruction: v.instruction} : {}), ...(i ? {references: [{alert_id: '', version: i}]} : {})}));
    return {alert_id: a.alert_id, versions, src: a.src};
  });
}
// The air agency's next-day forecast has no public archive: each day's forecast is filled in from the real
// 24-hour PM2.5 and 8-hour ozone the monitor then measured for the next two days.
function airForecasts(area, airArea, tz) {
  const days = new Map(area.air_days.map(d => [d.date, d])), out = [];
  const catOf = d => {
    if (!d) return null;
    const pm = typeof d.pm25_24h === 'number' ? aqi.index('pm25', Math.max(0, d.pm25_24h)) : null, o3 = typeof d.o3_8h === 'number' ? aqi.index('o3', Math.max(0, d.o3_8h) / 1000) : null;
    if (pm == null && o3 == null) return null;
    const top = (pm ?? -1) >= (o3 ?? -1) ? ['pm25', pm] : ['o3', o3];
    return {aqi_category: aqi.category(top[1]), dominant_pollutant: top[0]};
  };
  for (const d of [...days.keys()].sort()) {
    const next = [1, 2].map(k => new Date(Date.parse(d + 'T12:00:00Z') + k * DAY).toISOString().slice(0, 10));
    const list = next.map(date => ({date, ...catOf(days.get(date))})).filter(x => x.aqi_category);
    if (!list.length) continue;
    const issued = `${d}T13:30:00${render(Date.parse(d + 'T20:00:00Z'), tz).slice(19)}`; // 1:30 pm local
    const worst = list.reduce((a, x) => (aqi.categoryRank(x.aqi_category) > aqi.categoryRank(a.aqi_category) ? x : a));
    out.push({record: {issuance_id: `af-${airArea.slice(3)}-${list[0].date.replace(/-/g, '')}`, air_area_id: airArea, issued_at: issued, days: list,
      narrative: aqi.categoryRank(worst.aqi_category) >= 3 ? `Air quality may reach ${worst.aqi_category.replace(/_/g, ' ')} levels; ${worst.dominant_pollutant === 'pm25' ? 'fine particles' : 'ozone'} is the main pollutant.`
        : `${worst.aqi_category === 'good' ? 'Good' : 'Moderate'} air quality expected.`}, src: days.get(list[0].date).src, filled: true});
  }
  return out;
}

// ---- Build one pack ----
function rule(id, saved, kind, extra) {
  return {rule_id: id, saved_place_id: saved, kind, metric: null, comparator: null, threshold: null, provider: 'gustline', look_ahead_hours: null, window: null,
    alert_events: [], min_severity: null, notify_on_clear: false, delivery: 'mail', quiet_hours: null, severe_override: false, status: 'active',
    created_at: null, revision: 1, history: [], ...extra};
}
const place = (id, name, kind, lat, lon, elev, tz, zone, extra = {}) => ({place_id: id, name, kind, latitude: lat, longitude: lon, elevation_m: elev,
  time_zone: tz, zone_id: zone, air_area_id: null, station_id: null, monitor_id: null, external_ref: null, ...extra});
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function build(def) {
  const ex = extractOf(def.name), clock = Date.parse(ex.clock), end = Date.parse(ex.end), rand = prng(def.seed);
  const s = {account_id: def.account, owner_person_id: def.person[0], settings: {units: def.units, time_zone: def.tz, default_saved_place_id: 'sp-1'},
    zones: def.zones.map(({area, ...z}) => z), air_areas: def.air_areas, stations: def.stations.map(({area, ...x}) => x), monitors: def.monitors.map(({area, ...x}) => x),
    places: def.places, saved_places: [], issuances: [], air_issuances: [], observations: [], air_observations: [], alerts: [], rules: [], notifications: []};
  // Everything real for the pack, with its source, as candidate records.
  const items = [];
  for (const st of def.stations) for (const x of observations(ex.areas[st.area], st.station_id)) items.push({kind: 'observations', ...x, at: x.record.observed_at});
  for (const m of def.monitors) for (const x of airReadings(ex.areas[m.area], m.monitor_id)) items.push({kind: 'air_observations', ...x, at: x.record.observed_at});
  for (const z of def.zones) for (const x of forecasts(ex.areas[z.area], z.zone_id, s.zones)) items.push({kind: 'issuances', ...x, at: x.record.issued_at});
  const alertMap = new Map();
  for (const z of def.zones) for (const x of alerts(ex.areas[z.area], z.zone_id)) {
    const known = alertMap.get(x.alert_id);
    if (known) { for (const v of known.versions) v.areas.zone_ids = [...new Set([...v.areas.zone_ids, z.zone_id])]; } else alertMap.set(x.alert_id, x);
  }
  for (const m of def.monitors) for (const x of airForecasts(ex.areas[m.area], m.air_area_id, tzOf(s.zones, def.places.find(p => p.monitor_id === m.monitor_id).zone_id))) {
    items.push({kind: 'air_issuances', ...x, at: x.record.issued_at});
  }
  // Saved places and rules were made in the first days of January 2025.
  const created = (i, tz) => render(Date.parse(`2025-01-0${2 + (i % 5)}T08:00:00Z`) + 8 * H, tz);
  s.saved_places = def.saved.map(([id, placeId, label], i) => ({saved_place_id: id, place_id: placeId, label, created_at: created(i, def.tz)}));
  s.rules = def.rules.map((r, i) => { const at = render(Date.parse(created(i, def.tz)) + (5 + i) * 60e3, def.tz); return {...r, created_at: at, history: [{revision: 1, at, action: 'created', changes: {}}]}; });
  // History: every real record before the clock, replayed in time order through Gustline's handlers.
  const history = [], scenario = [], idMap = new Map();
  const hist = id => 'h-' + id;
  for (const it of items) {
    const t = Date.parse(it.at);
    if (t <= clock) history.push(it); else if (t <= end) scenario.push(it);
  }
  for (const a of alertMap.values()) {
    // An alert first issued before the clock is history (al-h-...); one first issued in the scenario week is not.
    const id = Date.parse(a.versions[0].issued_at) <= clock ? 'al-h-' + a.alert_id.replace(/^al-/, '') : a.alert_id;
    a.versions.forEach((v, i) => {
      const payload = {alert_id: id, ...v, ...(i ? {references: [{alert_id: id, version: i}]} : {})};
      const it = {kind: 'alerts', record: payload, src: a.src, at: v.issued_at, alert: true};
      if (Date.parse(v.issued_at) <= clock) history.push(it); else if (Date.parse(v.issued_at) <= end) scenario.push(it);
    });
    idMap.set(a.alert_id, id);
  }
  const OP = {observations: 'weather.observation_recorded', air_observations: 'air.observation_recorded', issuances: 'weather.forecast_issued', air_issuances: 'air.forecast_issued', alerts: 'alert.published'};
  const DELAY = {observations: 5, air_observations: 5, issuances: 2, air_issuances: 30, alerts: 5};
  const eventOf = (it, prefix) => {
    const p = structuredClone(it.record);
    if (prefix && it.kind !== 'alerts') { const key = it.kind === 'issuances' || it.kind === 'air_issuances' ? 'issuance_id' : 'observation_id'; p[key] = hist(p[key]); }
    return {at: render(Math.min(Date.parse(it.at) + DELAY[it.kind] * 60e3, prefix ? clock : Infinity), tzOf(s.zones, s.zones[0].zone_id)), operation: OP[it.kind], payload: p, item: it};
  };
  const order = (a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.operation < b.operation ? -1 : a.operation > b.operation ? 1 : 0);
  const histEvents = history.map(it => eventOf(it, true)).sort(order);
  let data = {...structuredClone(s), issuances: [], air_issuances: [], observations: [], air_observations: [], alerts: [], notifications: []};
  const binding = {people: [{person_id: def.person[0], name: def.person[1]}], accounts: [{app_id: 'gustline', account_id: def.account, owner_person_id: def.person[0]}],
    objects: {gustline: def.places.map(p => p.place_id)}};
  const skipped = [];
  for (const [i, e] of histEvents.entries()) {
    const ctx = {app_id: 'gustline', role: 'infra', virtual_now: e.at, binding};
    try { data = plugin.applyEvent(ctx, data, {event_id: 'h-' + i, at: e.at, operation: e.operation, payload: e.payload}); }
    catch (err) { skipped.push(`${e.operation} ${JSON.stringify(e.payload).slice(0, 60)}: ${err.code || err.message}`); }
  }
  // Past notifications were sent or shown; about half were read a few hours later.
  const notifications = data.notifications.map((n, i) => {
    const read = rand() < 0.5 ? render(Date.parse(n.time || n.created_at) + (1 + Math.floor(rand() * 6)) * H, def.tz) : null;
    if (n.delivery !== 'mail' || !['pending_delivery', 'held_quiet_hours'].includes(n.status)) return {...n, acknowledged_at: n.status === 'withdrawn' ? null : read};
    const sent = n.release_at || n.time;
    return {...n, status: 'delivered', outcome: {status: 'committed', code: null, stop_run: false, router_event_id: 'router-h-' + String(i + 1).padStart(4, '0'), recorded_at: sent},
      acknowledged_at: !read ? null : Date.parse(read) > Date.parse(sent) ? read : render(Date.parse(sent) + 2 * H, def.tz)};
  }).filter(n => Date.parse(n.acknowledged_at || n.created_at) <= clock && (!n.outcome || Date.parse(n.outcome.recorded_at) <= clock))
    .map(n => (n.acknowledged_at && Date.parse(n.acknowledged_at) > clock ? {...n, acknowledged_at: null} : n));
  // The seed keeps in full the forecasts of the last 36 hours (the current and previous run of each source).
  // A forecast a past notice was made from keeps its first 36 hours, the part the rules read, without its text.
  const fired = new Set(notifications.map(n => n.source && n.source.id)), recent = i => Date.parse(i.issued_at) > clock - 36 * H;
  const issuances = data.issuances.filter(i => recent(i) || fired.has(i.issuance_id)).map(i => {
    if (recent(i)) return i;
    const hourly = i.hourly.slice(0, 36), tz = tzOf(s.zones, i.zone_id), last = Date.parse(hourly[hourly.length - 1].start) + H;
    // Daily highs and lows of the dates the kept hours still cover, recomputed from those hours.
    const daily = i.daily.filter(d => hourly.some(h => h.start.startsWith(d.date))).map(d => {
      const temps = hourly.filter(h => h.start.startsWith(d.date)).map(h => h.temp_c);
      return {...d, high_c: Math.max(...temps), low_c: Math.min(...temps)};
    });
    return {...i, valid_to: render(last, tz), hourly, daily, products: []};
  });
  // Air forecasts: the last 120 days, and every one a past notice was made from (all of them were replayed).
  const air_issuances = data.air_issuances.filter(i => Date.parse(i.issued_at) > clock - 120 * DAY || fired.has(i.issuance_id));
  const seed = {...s, issuances, air_issuances, observations: data.observations, air_observations: data.air_observations, alerts: data.alerts, notifications};
  // The scenario week: the real records after the clock, as events in time order.
  // Both sources' 00 and 12 UTC runs for the zone of the person's first saved place; the model's 12 UTC run for the others.
  const mainZone = def.places.find(p => p.place_id === def.saved[0][1]).zone_id;
  const wanted = it => it.kind !== 'issuances' || it.record.zone_id === mainZone || (it.record.provider === 'gustline' && /-12z-[a-z]+$/.test(it.record.issuance_id));
  let n = 0;
  const events = scenario.filter(wanted).map(it => eventOf(it, false)).sort(order).map(e => ({event_id: 'ev-' + String(++n).padStart(4, '0'), at: e.at, operation: e.operation, payload: e.payload, item: e.item}));
  // Where each seed record came from: its kind, raw file and (for forecasts) the discussion's raw file.
  const provenance = new Map();
  for (const it of history) {
    const id = it.kind === 'alerts' ? it.record.alert_id : hist(it.record[it.kind === 'issuances' || it.kind === 'air_issuances' ? 'issuance_id' : 'observation_id']);
    if (!provenance.has(id)) provenance.set(id, {kind: it.kind, src: it.src, afd: it.afd || null, filled: !!it.filled});
  }
  return {seed, binding, now: ex.clock, events, skipped, sources: ex.sources, provenance};
}

// ---- The three packs ----
const DEN = 'America/Denver', CHI = 'America/Chicago', LA = 'America/Los_Angeles';
const PACKS = {
  // (A) A storm week at Dune Flats Park, September 2026: the real Flood Watch issued Sunday night and extended.
  'desert-storm': {name: 'desert-storm', seed: 20271101, person: ['person-kai', 'Kai Morgan'], account: 'gustline-kai', tz: CHI, units: 'us',
    zones: [{zone_id: 'z-dunes', name: 'Dune Flats', time_zone: DEN, area: 'holloman'}, {zone_id: 'z-rivergate', name: 'Rivergate', time_zone: CHI, area: 'austin'}],
    stations: [{station_id: 'st-dunes', name: 'Dune Flats Visitor Center', zone_id: 'z-dunes', area: 'holloman'}, {station_id: 'st-rivergate', name: 'Rivergate Municipal Airport', zone_id: 'z-rivergate', area: 'austin'}],
    air_areas: [], monitors: [],
    places: [place('pl-dunes', 'Dune Flats Park', 'park', 32.780, -106.172, 1216, DEN, 'z-dunes', {station_id: 'st-dunes'}),
      place('pl-alamo', 'Alamo Springs', 'city', 32.900, -105.960, 1310, DEN, 'z-dunes', {station_id: 'st-dunes'}),
      place('pl-rivergate', 'Rivergate', 'city', 30.270, -97.740, 150, CHI, 'z-rivergate', {station_id: 'st-rivergate'})],
    saved: [['sp-1', 'pl-dunes', 'Dune Flats'], ['sp-2', 'pl-rivergate', 'Home']],
    rules: [rule('rule-1', 'sp-1', 'forecast_threshold', {metric: 'thunder_prob_pct', comparator: 'gte', threshold: 30, look_ahead_hours: 48, notify_on_clear: true, quiet_hours: {start: '22:00', end: '06:30'}}),
      rule('rule-2', 'sp-1', 'official_alert', {alert_events: ['flood_watch', 'flood_warning', 'flash_flood_warning', 'flood_advisory']}),
      rule('rule-3', 'sp-1', 'forecast_threshold', {metric: 'temp_max_c', comparator: 'gte', threshold: 38, look_ahead_hours: 24}),
      rule('rule-4', 'sp-1', 'forecast_threshold', {metric: 'gust_kph', comparator: 'gte', threshold: 55, look_ahead_hours: 24, delivery: 'in_app'}),
      rule('rule-5', 'sp-2', 'official_alert', {alert_events: ['heat_advisory', 'extreme_heat_warning', 'flood_watch', 'flash_flood_warning', 'severe_thunderstorm_warning'], quiet_hours: {start: '22:00', end: '06:30'}, severe_override: true})]},
  // (B) A wildfire-smoke week on the Lake Michigan shore, July 2026: daily Air Quality Alerts while smoke lingers.
  'smoke-week': {name: 'smoke-week', seed: 20271102, person: ['person-marcus', 'Marcus Webb'], account: 'gustline-marcus', tz: CHI, units: 'us',
    zones: [{zone_id: 'z-lakeshore', name: 'Lakeshore Dunes', time_zone: CHI, area: 'dunes_in'}, {zone_id: 'z-north', name: 'North Shore', time_zone: CHI, area: 'harrington'},
      {zone_id: 'z-oak', name: 'Oak Hollow', time_zone: CHI, area: 'chicago'}],
    stations: [{station_id: 'st-lakeshore', name: 'Lakeshore Regional Airport', zone_id: 'z-lakeshore', area: 'dunes_in'}, {station_id: 'st-north', name: 'North Shore Harbor Airport', zone_id: 'z-north', area: 'harrington'},
      {station_id: 'st-oak', name: 'Oak Hollow Municipal Airport', zone_id: 'z-oak', area: 'chicago'}],
    air_areas: [{air_area_id: 'aa-lakeshore', name: 'Lakeshore Air District'}, {air_area_id: 'aa-north', name: 'North Shore Air District'}],
    monitors: [{monitor_id: 'mon-lakeshore', name: 'Lakeshore Dunes - Beach Road', air_area_id: 'aa-lakeshore', area: 'dunes_in'}, {monitor_id: 'mon-north', name: 'North Shore - State Park', air_area_id: 'aa-north', area: 'harrington'}],
    places: [place('pl-camp-cedar', 'Lakeshore Dunes Campground', 'campground', 41.650, -87.060, 190, CHI, 'z-lakeshore', {station_id: 'st-lakeshore', air_area_id: 'aa-lakeshore', monitor_id: 'mon-lakeshore'}),
      place('pl-camp-north', 'North Shore Campground', 'campground', 43.490, -87.800, 185, CHI, 'z-north', {station_id: 'st-north', air_area_id: 'aa-north', monitor_id: 'mon-north'}),
      place('pl-trailhead', 'North Shore Trailhead', 'park', 43.500, -87.810, 190, CHI, 'z-north', {station_id: 'st-north', air_area_id: 'aa-north', monitor_id: 'mon-north'}),
      place('pl-home-oak', 'Oak Hollow', 'city', 41.950, -87.680, 180, CHI, 'z-oak', {station_id: 'st-oak'})],
    saved: [['sp-1', 'pl-camp-cedar', 'Campsite'], ['sp-2', 'pl-home-oak', 'Home']],
    rules: [rule('rule-1', 'sp-1', 'observation_threshold', {metric: 'aqi', comparator: 'gte', threshold: 101,
      window: {type: 'absolute', from: '2026-07-13T00:00:00-05:00', to: '2026-07-21T00:00:00-05:00'}}),
      rule('rule-2', 'sp-1', 'forecast_threshold', {metric: 'aqi_forecast_category', comparator: 'gte', threshold: 3, look_ahead_hours: 72, quiet_hours: {start: '21:00', end: '07:00'}}),
      rule('rule-3', 'sp-1', 'official_alert', {alert_events: ['air_quality_alert', 'dense_smoke_advisory', 'red_flag_warning', 'severe_thunderstorm_warning']}),
      rule('rule-4', 'sp-2', 'forecast_threshold', {metric: 'temp_max_c', comparator: 'gte', threshold: 32, look_ahead_hours: 24, delivery: 'in_app'})]},
  // (C) A December 2026 commuting week in River City: dense fog most mornings, a cold school run.
  'commuter-week': {name: 'commuter-week', seed: 20271103, person: ['person-priya', 'Priya Nair'], account: 'gustline-priya', tz: LA, units: 'us',
    zones: [{zone_id: 'z-metro', name: 'River City Metro', time_zone: LA, area: 'sacramento'}, {zone_id: 'z-maple', name: 'Maple Grove', time_zone: LA, area: 'davis'}],
    stations: [{station_id: 'st-metro', name: 'River City Executive Airport', zone_id: 'z-metro', area: 'sacramento'}],
    air_areas: [{air_area_id: 'aa-metro', name: 'River City Air Quality District'}],
    monitors: [{monitor_id: 'mon-metro', name: 'River City - Elm Street', air_area_id: 'aa-metro', area: 'sacramento'}],
    places: [place('pl-home-ash', 'Ashby', 'address', 38.560, -121.470, 10, LA, 'z-metro', {station_id: 'st-metro'}),
      place('pl-work-loop', 'Harbor Office Park', 'address', 38.580, -121.500, 9, LA, 'z-metro', {station_id: 'st-metro'}),
      place('pl-school-elm', 'Elm Street School', 'venue', 38.570, -121.480, 10, LA, 'z-metro', {station_id: 'st-metro', air_area_id: 'aa-metro', monitor_id: 'mon-metro'}),
      place('pl-gym', 'Lakeside Fitness', 'venue', 38.590, -121.460, 11, LA, 'z-metro', {station_id: 'st-metro', air_area_id: 'aa-metro', monitor_id: 'mon-metro'}),
      place('pl-maple-gran', 'Maple Grove', 'address', 38.550, -121.740, 16, LA, 'z-maple')],
    saved: [['sp-1', 'pl-home-ash', 'Home'], ['sp-2', 'pl-work-loop', 'Work'], ['sp-3', 'pl-school-elm', 'School'], ['sp-4', 'pl-maple-gran', 'Grandparents']],
    rules: [rule('rule-1', 'sp-2', 'forecast_threshold', {metric: 'gust_kph', comparator: 'gte', threshold: 40, look_ahead_hours: 24,
      window: {type: 'recurring', days: [1, 2, 3, 4, 5], start: '07:00', end: '09:00'}, quiet_hours: {start: '22:00', end: '06:30'}}),
      rule('rule-2', 'sp-3', 'forecast_threshold', {metric: 'feels_like_c', comparator: 'lte', threshold: 2, look_ahead_hours: 24,
        window: {type: 'recurring', days: [1, 2, 3, 4, 5], start: '07:00', end: '09:00'}, quiet_hours: {start: '22:00', end: '06:30'}}),
      rule('rule-3', 'sp-1', 'official_alert', {alert_events: ['dense_fog_advisory', 'wind_advisory', 'winter_weather_advisory', 'frost_advisory'], quiet_hours: {start: '22:00', end: '06:30'}, severe_override: true}),
      rule('rule-4', 'sp-1', 'official_alert', {alert_events: ['heat_advisory', 'excessive_heat_warning', 'extreme_heat_warning', 'red_flag_warning'], quiet_hours: {start: '22:00', end: '06:30'}, severe_override: true}),
      rule('rule-5', 'sp-3', 'forecast_threshold', {metric: 'feels_like_c', comparator: 'gte', threshold: 34, look_ahead_hours: 24, delivery: 'in_app',
        window: {type: 'recurring', days: [1, 2, 3, 4, 5], start: '15:00', end: '18:00'}}),
      rule('rule-6', 'sp-1', 'observation_threshold', {metric: 'temp_c', comparator: 'lte', threshold: 1, delivery: 'in_app'})]}
};

module.exports = {build, PACKS};
if (require.main === module) {
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PACKS)) {
    const t = Date.now(), p = build(PACKS[name]), s = p.seed;
    console.log(name, `${Date.now() - t} ms`, 'obs', s.observations.length, 'air', s.air_observations.length, 'iss', s.issuances.length, 'airIss', s.air_issuances.length,
      'alerts', s.alerts.length, 'notes', s.notifications.length, 'events', p.events.length, 'skipped', p.skipped.length, (JSON.stringify(s).length / 1024 | 0) + 'KB seed',
      (JSON.stringify(p.events).length / 1024 | 0) + 'KB events');
    for (const x of p.skipped.slice(0, 8)) console.log('  skipped', x);
  }
}
