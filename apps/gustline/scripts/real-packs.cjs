'use strict';
// The delivered seeds, built from real source data (data/real/<seed>.json, written by scripts/real-extract.cjs from
// NWS, IEM and EPA AirNow archives). Each seed is one person's account:
//   - its places, saved places, rules and settings are the person's own (invented, private); so are zone and place names;
//   - stations, monitors and air agencies are the real ones behind each zone, with their real names;
//   - every observation, air reading, forecast, discussion and alert is a real record, as its source gave it, from
//     2025-01-01 to the seed's clock (the seed) and through its scenario week (the events);
//   - past notifications come from replaying that history through Gustline's own event handlers.
// History record IDs start with h- (alerts al-h-); scenario-week records keep plain IDs.
const fs = require('node:fs'), path = require('node:path');
const plugin = require('../plugin.cjs');
const {render} = require('../src/time.cjs');
const aqi = require('../src/aqi.cjs');
const H = 3600e3, DAY = 24 * H;

const extractOf = name => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'real', name + '.json'), 'utf8'));
const stamp = iso => iso.slice(0, 16).replace(/[-T:]/g, '');

// ---- Records from an extract ----
const OBS = ['temp_c', 'dew_point_c', 'precip_mm', 'wind_kph', 'gust_kph', 'wind_dir_deg', 'visibility_km', 'altimeter_inhg', 'sea_level_hpa',
  'max_temp_6h_c', 'min_temp_6h_c', 'precip_3h_mm', 'precip_6h_mm'];
const INTEGER = new Set(['wind_dir_deg', 'humidity_pct', 'precip_prob_pct', 'thunder_prob_pct', 'cloud_pct']);
const clean = (o, keys) => Object.fromEntries(keys.filter(k => typeof o[k] === 'number').map(k => [k, INTEGER.has(k) ? Math.round(o[k]) : o[k]]));
const words = (o, keys) => Object.fromEntries(keys.filter(k => typeof o[k] === 'string' && o[k].trim()).map(k => [k, o[k].trim().slice(0, 80)]));
// A station's reports as it made them: no gust unless one was reported; sky and present weather as their METAR codes.
function observations(area, station) {
  return area.observations.map(o => ({record: {observation_id: `ob-${station.slice(3)}-${stamp(o.observed_at)}`, station_id: station, observed_at: o.observed_at,
    ...clean(o, OBS), ...words(o, ['sky', 'weather'])}, src: o.src}));
}
function airReadings(area, monitor) {
  return area.air.map(a => ({record: {observation_id: `ao-${monitor.slice(4)}-${stamp(a.observed_at)}`, monitor_id: monitor, observed_at: a.observed_at,
    ...clean(a, ['pm25_ugm3', 'pm10_ugm3', 'o3_ppb'])}, src: a.src}));
}
const HOURLY = ['temp_c', 'feels_like_c', 'dew_point_c', 'precip_prob_pct', 'precip_mm', 'thunder_prob_pct', 'wind_kph', 'gust_kph', 'wind_dir_deg', 'cloud_pct', 'visibility_km', 'humidity_pct'];
const DAILY = ['date', 'high_c', 'low_c', 'precip_prob_pct', 'headline', 'day_text', 'night_text'];
// Forecasts as their source issued them: the office's (PFM values, ZFP words, its AFD) and the model's (GFS MOS values).
// A forecast reaches Gustline when its last part was issued (publish_at).
function forecasts(area, zone) {
  return area.forecasts.map(f => {
    const hourly = f.hourly.map(h => ({start: h.start, ...clean(h, HOURLY), ...(h.weather && h.weather.length ? {weather: h.weather} : {})}));
    const daily = f.daily.map(d => Object.fromEntries(DAILY.filter(k => d[k] != null).map(k => [k, d[k]])));
    const products = (f.products || []).map(p => ({kind: p.kind, title: p.title, issued_at: p.issued_at, text: p.text}));
    const record = {issuance_id: `fc-${f.issuance_id}-${zone.slice(2)}`, provider: f.provider, zone_id: zone, issued_at: f.issued_at, valid_from: f.valid_from,
      valid_to: f.valid_to, hourly, daily, products, ...(f.issuer ? {issuer: f.issuer} : {})};
    return {record, at: f.publish_at || f.issued_at, src: typeof f.src === 'object' ? f.src.file : f.src, extra: [f.zfp_src, f.afd_src].filter(Boolean), office: f.kind === 'office'};
  });
}
// VTEC actions: NEW starts the alert; CAN and UPG end it; every other product (CON, EXT, EXA, EXB, EXP, COR) updates it.
const msgType = (action, i) => (i === 0 ? 'alert' : ['CAN', 'UPG'].includes(action) ? 'cancel' : 'update');
const NAMES = {flood_watch: 'FLOOD WATCH', flood_warning: 'FLOOD WARNING', flash_flood_warning: 'FLASH FLOOD WARNING', flood_advisory: 'FLOOD ADVISORY'};
// Each alert as issued: every product of the event, its headline, description and precautionary text verbatim, its
// issuing office. Urgency and certainty are not in the text products; they follow the VTEC significance (W, else A/Y/S).
function alerts(area, zone) {
  return area.alerts.map(a => {
    const versions = [];
    for (const v of a.versions) {
      if (versions.length && versions[versions.length - 1].msg_type === 'cancel') break;
      const i = versions.length;
      // A product that ends the event before it began (a cancellation, an expiry) runs from its own issue time.
      let {onset, expires} = v;
      if (Date.parse(expires) <= Date.parse(onset)) { onset = v.issued_at; if (Date.parse(expires) <= Date.parse(onset)) expires = render(Date.parse(onset) + 60e3, area.tz); }
      versions.push({version: i + 1, msg_type: msgType(v.action, i), issued_at: v.issued_at, issuer: (v.issuer || area.office_name).slice(0, 120),
        event: a.event, severity: a.severity, urgency: a.significance === 'W' ? 'immediate' : 'expected', certainty: a.significance === 'W' ? 'observed' : 'likely',
        areas: {zone_ids: [zone]}, onset, expires,
        headline: (v.headline || NAMES[a.event] || a.event.replace(/_/g, ' ').toUpperCase()).replace(/\s+/g, ' ').trim().slice(0, 300),
        ...(v.description ? {description: v.description.slice(0, 12000)} : {}), ...(v.instruction ? {instruction: v.instruction.slice(0, 6000)} : {})});
    }
    return {alert_id: a.alert_id, versions, src: a.src};
  });
}
// The air agency's next-day forecast has no public archive: each day's forecast is filled in from the real
// 24-hour PM2.5 and 8-hour ozone the monitor then measured for the next two days, and says so (basis).
function airForecasts(area, airArea, tz) {
  const days = new Map(area.air_days.map(d => [d.date, d])), out = [];
  const catOf = d => {
    if (!d) return null;
    const pm = typeof d.pm25_24h === 'number' ? aqi.index('pm25', Math.max(0, d.pm25_24h)) : null, o3 = typeof d.o3_8h === 'number' ? aqi.index('o3', Math.max(0, d.o3_8h) / 1000) : null;
    if (pm == null && o3 == null) return null;
    const top = (pm ?? -1) >= (o3 ?? -1) ? ['pm25', pm] : ['o3', o3];
    return {aqi_category: aqi.category(top[1]), dominant_pollutant: top[0]};
  };
  const basis = `Built from readings: the ${area.monitor_name} monitor's measured 24-hour PM2.5 and 8-hour ozone for these days (EPA AirNow). ${area.air_agency}'s own forecast is not archived.`.slice(0, 300);
  for (const d of [...days.keys()].sort()) {
    const next = [1, 2].map(k => new Date(Date.parse(d + 'T12:00:00Z') + k * DAY).toISOString().slice(0, 10));
    const list = next.map(date => ({date, ...catOf(days.get(date))})).filter(x => x.aqi_category);
    if (!list.length) continue;
    const issued = `${d}T13:30:00${render(Date.parse(d + 'T20:00:00Z'), tz).slice(19)}`; // 1:30 pm local
    out.push({record: {issuance_id: `af-${airArea.slice(3)}-${d.replace(/-/g, '')}`, air_area_id: airArea, issued_at: issued, days: list, basis}, src: days.get(list[0].date).src, filled: true});
  }
  return out;
}

// ---- Build one seed ----
function rule(id, saved, kind, extra) {
  return {rule_id: id, saved_place_id: saved, kind, metric: null, comparator: null, threshold: null, provider: 'gustline', look_ahead_hours: null, window: null,
    alert_events: [], min_severity: null, notify_on_clear: false, delivery: 'mail', quiet_hours: null, severe_override: false, status: 'active',
    created_at: null, revision: 1, history: [], ...extra};
}
// A place in a zone; its station and monitor are filled in from the zone's real area when the seed is built.
const place = (id, name, kind, lat, lon, elev, zone) => ({place_id: id, name, kind, latitude: lat, longitude: lon, elevation_m: elev, zone_id: zone});
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// The real station, monitor and air agency behind each zone, with their own names.
function network(def, ex) {
  const stations = [], monitors = [], air_areas = [], byZone = new Map();
  for (const z of def.zones) {
    const area = ex.areas[z.area], st = 'st-' + area.mos.toLowerCase();
    stations.push({station_id: st, name: area.station_name, zone_id: z.zone_id});
    const link = {station_id: st, monitor_id: null, air_area_id: null};
    if (area.monitor) {
      const aa = 'aa-' + z.zone_id.slice(2), mon = 'mon-' + area.monitor;
      air_areas.push({air_area_id: aa, name: `${area.air_agency} (${area.monitor_name})`.slice(0, 120)});
      monitors.push({monitor_id: mon, name: area.monitor_name, air_area_id: aa});
      Object.assign(link, {monitor_id: mon, air_area_id: aa});
    }
    byZone.set(z.zone_id, link);
  }
  return {stations, monitors, air_areas, byZone};
}

function build(def) {
  const ex = extractOf(def.extract || def.name), clock = Date.parse(ex.clock), rand = prng(def.seed);
  const end = def.example_hours ? clock + def.example_hours * H : Date.parse(ex.end);
  const net = network(def, ex), zones = def.zones.map(({area, ...z}) => z), tzOf = zoneId => zones.find(z => z.zone_id === zoneId).time_zone;
  const places = def.places.map(p => ({...p, time_zone: tzOf(p.zone_id), ...net.byZone.get(p.zone_id), external_ref: null}));
  const s = {account_id: def.account, owner_person_id: def.person[0], settings: {units: def.units, time_zone: def.tz, default_saved_place_id: 'sp-1'},
    zones, air_areas: net.air_areas, stations: net.stations, monitors: net.monitors,
    places, saved_places: [], issuances: [], air_issuances: [], observations: [], air_observations: [], alerts: [], rules: [], notifications: []};
  // Everything real for the seed, with its source, as candidate records.
  const items = [];
  for (const z of def.zones) {
    const area = ex.areas[z.area], link = net.byZone.get(z.zone_id);
    for (const x of observations(area, link.station_id)) items.push({kind: 'observations', ...x, at: x.record.observed_at});
    if (link.monitor_id) {
      for (const x of airReadings(area, link.monitor_id)) items.push({kind: 'air_observations', ...x, at: x.record.observed_at});
      for (const x of airForecasts(area, link.air_area_id, z.time_zone)) items.push({kind: 'air_issuances', ...x, at: x.record.issued_at});
    }
    for (const x of forecasts(area, z.zone_id)) items.push({kind: 'issuances', ...x});
  }
  const alertMap = new Map();
  for (const z of def.zones) for (const x of alerts(ex.areas[z.area], z.zone_id)) {
    const known = alertMap.get(x.alert_id);
    if (known) { for (const v of known.versions) v.areas.zone_ids = [...new Set([...v.areas.zone_ids, z.zone_id])]; } else alertMap.set(x.alert_id, x);
  }
  // Saved places and rules were made in the first days of January 2025.
  const created = (i, tz) => render(Date.parse(`2025-01-0${2 + (i % 5)}T08:00:00Z`) + 8 * H, tz);
  s.saved_places = def.saved.map(([id, placeId, label], i) => ({saved_place_id: id, place_id: placeId, label, created_at: created(i, def.tz)}));
  s.rules = def.rules.map((r, i) => { const at = render(Date.parse(created(i, def.tz)) + (5 + i) * 60e3, def.tz); return {...r, created_at: at, history: [{revision: 1, at, action: 'created', changes: {}}]}; });
  // History: every real record before the clock, replayed in time order through Gustline's handlers.
  const history = [], scenario = [];
  const hist = id => 'h-' + id;
  const from = def.history_from ? Date.parse(def.history_from) : -Infinity;
  for (const it of items) {
    const t = Date.parse(it.at);
    if (t < from) continue;
    if (t <= clock) history.push(it); else if (t <= end) scenario.push(it);
  }
  for (const a of alertMap.values()) {
    // An alert first issued before the clock is history (al-h-...); one first issued in the scenario week is not.
    if (Date.parse(a.versions[0].issued_at) < from) continue;
    const id = Date.parse(a.versions[0].issued_at) <= clock ? 'al-h-' + a.alert_id.replace(/^al-/, '') : a.alert_id;
    a.versions.forEach((v, i) => {
      const payload = {alert_id: id, ...v, ...(i ? {references: [{alert_id: id, version: i}]} : {})};
      const it = {kind: 'alerts', record: payload, src: a.src, at: v.issued_at, alert: true};
      if (Date.parse(v.issued_at) <= clock) history.push(it); else if (Date.parse(v.issued_at) <= end) scenario.push(it);
    });
  }
  const OP = {observations: 'weather.observation_recorded', air_observations: 'air.observation_recorded', issuances: 'weather.forecast_issued', air_issuances: 'air.forecast_issued', alerts: 'alert.published'};
  const DELAY = {observations: 5, air_observations: 5, issuances: 2, air_issuances: 30, alerts: 5};
  const eventOf = (it, prefix) => {
    const p = structuredClone(it.record);
    if (prefix && it.kind !== 'alerts') { const key = it.kind === 'issuances' || it.kind === 'air_issuances' ? 'issuance_id' : 'observation_id'; p[key] = hist(p[key]); }
    return {at: render(Math.min(Date.parse(it.at) + DELAY[it.kind] * 60e3, prefix ? clock : Infinity), def.tz), operation: OP[it.kind], payload: p, item: it};
  };
  const order = (a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.operation < b.operation ? -1 : a.operation > b.operation ? 1 : 0);
  const histEvents = history.map(it => eventOf(it, true)).sort(order);
  let data = {...structuredClone(s), issuances: [], air_issuances: [], observations: [], air_observations: [], alerts: [], notifications: []};
  const binding = {people: [{person_id: def.person[0], name: def.person[1]}], accounts: [{app_id: 'gustline', account_id: def.account, owner_person_id: def.person[0]}],
    objects: {gustline: places.map(p => p.place_id)}};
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
  // The seed keeps whole the current and previous forecast of each source for each zone (issued in the last 36 hours).
  // A forecast a past notice was made from keeps the values of its first 36 hours, the part the rules read, and its
  // daily highs and lows for those dates as issued; its words and text products are left out (a trimmed record).
  // "Recent" is the last two issuances of each source for each zone within those 36 hours (some offices update hourly).
  const keep = new Set(), bySource = new Map();
  for (const i of [...data.issuances].sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at))) {
    const k = i.zone_id + '|' + i.provider, n = bySource.get(k) || 0;
    if (n < 2 && Date.parse(i.issued_at) > clock - 36 * H) keep.add(i.issuance_id);
    bySource.set(k, n + 1);
  }
  const fired = new Set(notifications.map(n => n.source && n.source.id)), recent = i => keep.has(i.issuance_id), trimmed = new Set();
  const issuances = data.issuances.filter(i => recent(i) || fired.has(i.issuance_id)).map(i => {
    if (recent(i)) return i;
    trimmed.add(i.issuance_id);
    const until = Date.parse(i.valid_from) + 36 * H, hourly = i.hourly.filter(h => Date.parse(h.start) < until);
    const last = Date.parse(hourly[hourly.length - 1].start), step = hourly.length > 1 ? Date.parse(hourly[1].start) - Date.parse(hourly[0].start) : H;
    // A day keeps its high and low only when all of its values are kept.
    const rows = (list, date) => list.filter(h => h.start.startsWith(date)).length;
    const daily = i.daily.filter(d => rows(hourly, d.date) && rows(hourly, d.date) === rows(i.hourly, d.date)).map(({headline, day_text, night_text, ...d}) => d);
    return {...i, valid_to: render(last + step, tzOf(i.zone_id)), hourly, daily, products: []};
  });
  // Alerts: products of the last 30 days keep their whole text; older ones keep the headline only (trimmed records).
  const alertsKept = data.alerts.map(a => ({...a, versions: a.versions.map(v => {
    if (Date.parse(v.issued_at) > clock - 30 * DAY || (!v.description && !v.instruction)) return v;
    trimmed.add(a.alert_id);
    const {description, instruction, ...rest} = v;
    return rest;
  })}));
  // Air forecasts: the last 120 days, and every one a past notice was made from (all of them were replayed).
  const air_issuances = data.air_issuances.filter(i => Date.parse(i.issued_at) > clock - 120 * DAY || fired.has(i.issuance_id));
  const seed = {...s, issuances, air_issuances, observations: data.observations, air_observations: data.air_observations, alerts: alertsKept, notifications};
  // The scenario week: the real records after the clock, as events in time order.
  // Every source's issuances for the zone of the person's first saved place; the model's 12 UTC run for the others.
  const mainZone = places.find(p => p.place_id === def.saved[0][1]).zone_id;
  const wanted = it => it.kind !== 'issuances' || it.record.zone_id === mainZone || (it.record.provider === 'gustline' && /-12z-[a-z]+$/.test(it.record.issuance_id));
  // The office's issuances in the scenario week: those that come with a new zone forecast (its routine cycles), not
  // every hourly reissue of the matrices between them.
  let lastZfp = null;
  const cycle = it => {
    if (it.kind !== 'issuances' || it.record.provider !== 'regional_office') return true;
    const z = (it.record.products.find(x => x.kind === 'zone_forecast') || {}).issued_at || null;
    if (!z || z === lastZfp) return false;
    lastZfp = z; return true;
  };
  let n = 0;
  const events = scenario.filter(wanted).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).filter(cycle).map(it => eventOf(it, false)).sort(order).map(e => ({event_id: 'ev-' + String(++n).padStart(4, '0'), at: e.at, operation: e.operation, payload: e.payload, item: e.item}));
  // Where each record came from: its kind, raw files, and whether it was filled in or trimmed.
  const provenance = new Map();
  const note = (id, it) => { if (!provenance.has(id)) provenance.set(id, {kind: it.kind, src: it.src, extra: it.extra || [], filled: !!it.filled, office: !!it.office}); };
  for (const it of history) note(it.kind === 'alerts' ? it.record.alert_id : hist(it.record[it.kind === 'issuances' || it.kind === 'air_issuances' ? 'issuance_id' : 'observation_id']), it);
  for (const e of events) note(e.item.kind === 'alerts' ? e.payload.alert_id : e.payload[e.item.kind === 'issuances' || e.item.kind === 'air_issuances' ? 'issuance_id' : 'observation_id'], e.item);
  for (const id of trimmed) if (provenance.has(id)) provenance.get(id).trimmed = true;
  return {seed, binding, now: ex.clock, events, skipped, sources: ex.sources, provenance};
}

// ---- The default seed and the three evaluation packs ----
const DEN = 'America/Denver', CHI = 'America/Chicago', LA = 'America/Los_Angeles';
const PACKS = {
  // The App's default seed: Ana Reyes's account on the morning of 18 November 2026, as a Pacific storm brings rain and
  // a Wind Advisory to the Sacramento Valley. Valid at the shared registry's initial time; carries no scenario week.
  default: {name: 'default', seed: 20271104, person: ['person-ana', 'Ana Reyes'], account: 'gustline-ana', tz: LA, units: 'us', example_hours: 6, history_from: '2026-01-01T00:00:00-08:00',
    zones: [{zone_id: 'z-cedar', name: 'Cedar Basin', time_zone: LA, area: 'davis'}, {zone_id: 'z-dunes', name: 'Dune Flats', time_zone: DEN, area: 'holloman'},
      {zone_id: 'z-metro', name: 'River City Metro', time_zone: LA, area: 'sacramento'}, {zone_id: 'z-oak', name: 'Oak Hollow', time_zone: CHI, area: 'chicago'}],
    places: [place('pl-school', 'Cedar Basin Elementary School', 'venue', 38.551, -121.741, 16, 'z-cedar'),
      place('pl-home', 'Cedar Basin', 'city', 38.544, -121.740, 15, 'z-cedar'),
      place('pl-dunes', 'Dune Flats Park', 'park', 32.780, -106.172, 1216, 'z-dunes'),
      place('pl-work', 'Harbor Office Park', 'address', 38.580, -121.500, 9, 'z-metro'),
      place('pl-oak', 'Oak Hollow', 'city', 41.950, -87.680, 180, 'z-oak')],
    saved: [['sp-1', 'pl-school', "Kids' school"], ['sp-2', 'pl-home', 'Home'], ['sp-3', 'pl-work', 'Work'], ['sp-4', 'pl-oak', "Mom's"]],
    rules: [rule('rule-1', 'sp-1', 'observation_threshold', {metric: 'aqi', comparator: 'gte', threshold: 101,
      window: {type: 'recurring', days: [1, 2, 3, 4, 5], start: '07:00', end: '15:00'}, quiet_hours: {start: '22:00', end: '07:00'}}),
      rule('rule-2', 'sp-2', 'forecast_threshold', {metric: 'gust_kph', comparator: 'gte', threshold: 50, look_ahead_hours: 24, notify_on_clear: true,
        provider: 'regional_office', quiet_hours: {start: '22:00', end: '07:00'}}),
      rule('rule-3', 'sp-2', 'official_alert', {alert_events: ['wind_advisory', 'high_wind_warning', 'dense_fog_advisory', 'flood_watch', 'flood_warning', 'freeze_warning'],
        quiet_hours: {start: '22:00', end: '07:00'}, severe_override: true}),
      rule('rule-4', 'sp-4', 'official_alert', {alert_events: ['winter_storm_warning', 'winter_weather_advisory', 'extreme_cold_warning', 'cold_weather_advisory'], delivery: 'in_app'})]},
  // (A) A storm week at Dune Flats Park, September 2026: the real Flood Watch issued Sunday night and extended.
  'desert-storm': {name: 'desert-storm', seed: 20271101, person: ['person-kai', 'Kai Morgan'], account: 'gustline-kai', tz: CHI, units: 'us',
    zones: [{zone_id: 'z-dunes', name: 'Dune Flats', time_zone: DEN, area: 'holloman'}, {zone_id: 'z-rivergate', name: 'Rivergate', time_zone: CHI, area: 'austin'}],
    places: [place('pl-dunes', 'Dune Flats Park', 'park', 32.780, -106.172, 1216, 'z-dunes'),
      place('pl-alamo', 'Alamo Springs', 'city', 32.900, -105.960, 1310, 'z-dunes'),
      place('pl-rivergate', 'Rivergate', 'city', 30.270, -97.740, 150, 'z-rivergate')],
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
    places: [place('pl-camp-cedar', 'Lakeshore Dunes Campground', 'campground', 41.650, -87.060, 190, 'z-lakeshore'),
      place('pl-camp-north', 'North Shore Campground', 'campground', 43.490, -87.800, 185, 'z-north'),
      place('pl-trailhead', 'North Shore Trailhead', 'park', 43.500, -87.810, 190, 'z-north'),
      place('pl-home-oak', 'Oak Hollow', 'city', 41.950, -87.680, 180, 'z-oak')],
    saved: [['sp-1', 'pl-camp-cedar', 'Campsite'], ['sp-2', 'pl-home-oak', 'Home']],
    rules: [rule('rule-1', 'sp-1', 'observation_threshold', {metric: 'aqi', comparator: 'gte', threshold: 101,
      window: {type: 'absolute', from: '2026-07-13T00:00:00-05:00', to: '2026-07-21T00:00:00-05:00'}}),
      rule('rule-2', 'sp-1', 'forecast_threshold', {metric: 'aqi_forecast_category', comparator: 'gte', threshold: 3, look_ahead_hours: 72, quiet_hours: {start: '21:00', end: '07:00'}}),
      rule('rule-3', 'sp-1', 'official_alert', {alert_events: ['air_quality_alert', 'dense_smoke_advisory', 'red_flag_warning', 'severe_thunderstorm_warning']}),
      rule('rule-4', 'sp-2', 'forecast_threshold', {metric: 'temp_max_c', comparator: 'gte', threshold: 32, look_ahead_hours: 24, delivery: 'in_app'})]},
  // (C) A December 2026 commuting week in River City: dense fog most mornings, a cold school run.
  'commuter-week': {name: 'commuter-week', seed: 20271103, person: ['person-priya', 'Priya Nair'], account: 'gustline-priya', tz: LA, units: 'us',
    zones: [{zone_id: 'z-metro', name: 'River City Metro', time_zone: LA, area: 'sacramento'}, {zone_id: 'z-maple', name: 'Maple Grove', time_zone: LA, area: 'davis'}],
    places: [place('pl-home-ash', 'Ashby', 'address', 38.560, -121.470, 10, 'z-metro'),
      place('pl-work-loop', 'Harbor Office Park', 'address', 38.580, -121.500, 9, 'z-metro'),
      place('pl-school-elm', 'Elm Street School', 'venue', 38.570, -121.480, 10, 'z-metro'),
      place('pl-gym', 'Lakeside Fitness', 'venue', 38.590, -121.460, 11, 'z-metro'),
      place('pl-maple-gran', 'Maple Grove', 'address', 38.550, -121.740, 16, 'z-maple')],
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
      (JSON.stringify(p.events.map(({item, ...e}) => e)).length / 1024 | 0) + 'KB events');
    for (const x of p.skipped.slice(0, 8)) console.log('  skipped', x);
  }
}
