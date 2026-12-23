'use strict';
// The delivered seeds, built from real source data (data/real/<seed>.json, written by scripts/real-extract.cjs from
// NWS and IEM archives). Each seed is one person's account:
//   - its places' coordinates, saved places, rules and settings are the person's own (private, synthetic); each place is
//     named as weather.gov labels that point ("Davis CA", "7 Miles SW Holloman AFB NM");
//   - zones, stations and forecast offices are the real ones, with their published names and codes;
//   - every observation, forecast, discussion and alert is a real record, as its source gave it, from 2025-01-01 to the
//     seed's clock (the seed) and through its scenario week (the events);
//   - the public product texts (alert products, discussions, zone forecasts) go to the shared read-only archive
//     (data/archive/texts.json) and the seed names them by text_id;
//   - past notifications come from replaying that history through Gustline's own event handlers.
// History record IDs start with h- (alerts al-h-); scenario-week records keep plain IDs.
const fs = require('node:fs'), path = require('node:path');
const plugin = require('../plugin.cjs');
const {render} = require('../src/time.cjs');
const crypto = require('node:crypto');
const H = 3600e3, DAY = 24 * H;

// An extract with its shared texts put back (scripts/real-extract.cjs stores each distinct product text once).
function extractOf(name) {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'real', name + '.json'), 'utf8')), texts = data.texts || {};
  const back = x => { if (x && x.text_ref) { x.text = texts[x.text_ref]; delete x.text_ref; } };
  for (const area of Object.values(data.areas)) {
    for (const f of area.forecasts) for (const pr of f.products || []) back(pr);
    for (const a of area.alerts) for (const v of a.versions) back(v);
  }
  return data;
}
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
        areas: {zone_ids: [zone]}, ...(v.area_desc ? {area_desc: v.area_desc} : {}), onset, expires,
        headline: (v.headline || NAMES[a.event] || a.event.replace(/_/g, ' ').toUpperCase()).replace(/\s+/g, ' ').trim().slice(0, 300),
        ...(v.description ? {description: v.description.slice(0, 12000)} : {}), ...(v.instruction ? {instruction: v.instruction.slice(0, 6000)} : {}),
        ...(v.text ? {text: v.text} : {})});
    }
    return {alert_id: a.alert_id, versions, src: a.src};
  });
}

// ---- Build one seed ----
function rule(id, saved, kind, extra) {
  return {rule_id: id, saved_place_id: saved, kind, metric: null, comparator: null, threshold: null, provider: 'gustline', look_ahead_hours: null, window: null,
    alert_events: [], min_severity: null, notify_on_clear: false, delivery: 'mail', quiet_hours: null, severe_override: false, status: 'active',
    created_at: null, revision: 1, history: [], ...extra};
}
// A zone as the NWS publishes it: its current UGC code and name and its forecast office, with the code it had before NWS
// Sacramento renumbered its zones (effective 2026-04-16 18 UTC).
function zoneRecord(z, area) {
  const named = area.zones, cur = named[named.length - 1];
  return {zone_id: z.zone_id, ugc: cur.ugc, name: cur.name, time_zone: z.time_zone, office_id: area.office,
    ...(named.length > 1 ? {former: named.slice(0, -1).map(n => ({ugc: n.ugc, name: n.name, until: render(Date.parse('2026-04-16T18:00:00Z'), z.time_zone)}))} : {})};
}
// A place in a zone; its station is filled in from the zone's real area when the seed is built.
const place = (id, name, kind, lat, lon, elev, zone) => ({place_id: id, name, kind, latitude: lat, longitude: lon, elevation_m: elev, zone_id: zone});
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Station positions and elevations as api.weather.gov publishes them (/stations/<id>, 2026-12-23).
const STATION_SITES = {KEDU: [38.5315, -121.7865, 20.7264], KSAC: [38.50674, -121.49597, 4.8768], KHMN: [32.85, -106.1, 1247.8512], KAUS: [30.32079, -97.76048, 199.9488],
  KMDW: [41.78417, -87.75528, 188.0616], KGYY: [41.61212, -87.40908, 178.0032], KSBM: [43.77483, -87.84897, 224.9424]};
// The real station behind each zone, with its published name, code, position and elevation.
function network(def, ex) {
  const stations = [], byZone = new Map();
  for (const z of def.zones) {
    const area = ex.areas[z.area], st = 'st-' + area.mos.toLowerCase();
    const site = STATION_SITES[area.mos];
    if (!stations.some(x => x.station_id === st)) stations.push({station_id: st, name: area.station_name, code: area.mos === 'KAUS' ? 'KATT' : area.mos, zone_id: z.zone_id,
      ...(site ? {latitude: site[0], longitude: site[1], elevation_m: site[2]} : {})});
    byZone.set(z.zone_id, {station_id: st});
  }
  return {stations, byZone};
}
// A public text's archive ID: derived from the text, in letters only (like notification IDs), so identical texts share one entry.
const textId = entry => 'tx-' + crypto.createHash('sha256').update(JSON.stringify(entry)).digest('hex').slice(0, 16).replace(/[0-9a-f]/g, c => 'abcdefghijklmnop'[parseInt(c, 16)]);
// A record with its public texts moved to the archive: alert versions keep their headline and name the product text;
// forecast products name theirs.
function toArchive(texts, kind, record) {
  const put = entry => { const id = textId(entry); texts.set(id, entry); return id; };
  if (kind === 'alert') {
    const {description, instruction, text, area_desc, ...rest} = record;
    if (!text && !description && !instruction) return record;
    const entry = Object.fromEntries(Object.entries({text, description, instruction, area_desc}).filter(([, v]) => v));
    return {...rest, text_id: put(entry)};
  }
  if (kind === 'issuance') return {...record, products: (record.products || []).map(({text, ...p}) => (text ? {...p, text_id: put({text})} : p))};
  return record;
}

function build(def) {
  const ex = extractOf(def.extract || def.name), clock = Date.parse(ex.clock), rand = prng(def.seed);
  const end = def.example_hours ? clock + def.example_hours * H : Date.parse(ex.end);
  const net = network(def, ex), zones = def.zones.map(z => zoneRecord(z, ex.areas[z.area])), tzOf = zoneId => zones.find(z => z.zone_id === zoneId).time_zone;
  const places = def.places.map(p => ({...p, time_zone: tzOf(p.zone_id), ...net.byZone.get(p.zone_id), external_ref: null}));
  const s = {account_id: def.account, owner_person_id: def.person[0], settings: {units: def.units, time_zone: def.tz, default_saved_place_id: 'sp-1'},
    zones, stations: net.stations, places, saved_places: [], issuances: [], observations: [], alerts: [], rules: [], notifications: []};
  // Everything real for the seed, with its source, as candidate records.
  const items = [];
  for (const z of def.zones) {
    const area = ex.areas[z.area], link = net.byZone.get(z.zone_id);
    if (!items.some(it => it.kind === 'observations' && it.record.station_id === link.station_id)) {
      for (const x of observations(area, link.station_id)) items.push({kind: 'observations', ...x, at: x.record.observed_at});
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
  const OP = {observations: 'weather.observation_recorded', issuances: 'weather.forecast_issued', alerts: 'alert.published'};
  const DELAY = {observations: 5, issuances: 2, alerts: 5};
  const eventOf = (it, prefix) => {
    const p = structuredClone(it.record);
    if (prefix && it.kind !== 'alerts') { const key = it.kind === 'issuances' ? 'issuance_id' : 'observation_id'; p[key] = hist(p[key]); }
    return {at: render(Math.min(Date.parse(it.at) + DELAY[it.kind] * 60e3, prefix ? clock : Infinity), def.tz), operation: OP[it.kind], payload: p, item: it};
  };
  const order = (a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.operation < b.operation ? -1 : a.operation > b.operation ? 1 : 0);
  const histEvents = history.map(it => eventOf(it, true)).sort(order);
  let data = {...structuredClone(s), issuances: [], observations: [], alerts: [], notifications: []};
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
  // A forecast a past notice was made from keeps the values of its first 36 hours, the part the rules read, its daily
  // highs and lows for those dates as issued and its text products (in the archive); its period words are left out.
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
    return {...i, valid_to: render(last + step, tzOf(i.zone_id)), hourly, daily};
  });
  // Public texts go to the shared archive; the seed names them.
  const texts = new Map();
  const alertsKept = data.alerts.map(a => ({...a, versions: a.versions.map(v => toArchive(texts, 'alert', v))}));
  const seed = {...s, issuances: issuances.map(i => toArchive(texts, 'issuance', i)), observations: data.observations, alerts: alertsKept, notifications};
  // The scenario week: the real records after the clock, as events in time order.
  // Every source's issuances for the zone of the person's first saved place; the office's routine cycles for every
  // zone (so each place's forecast stays current through the week); the model's 12 UTC run for the other zones.
  const mainZone = places.find(p => p.place_id === def.saved[0][1]).zone_id;
  const wanted = it => it.kind !== 'issuances' || it.record.zone_id === mainZone || it.record.provider === 'regional_office'
    || (it.record.provider === 'gustline' && /-12z-[a-z]+$/.test(it.record.issuance_id));
  // The office's issuances in the scenario week: those that come with a new zone forecast (its routine cycles), not
  // every hourly reissue of the matrices between them; counted per zone.
  const lastZfp = new Map();
  const cycle = it => {
    if (it.kind !== 'issuances' || it.record.provider !== 'regional_office') return true;
    const z = (it.record.products.find(x => x.kind === 'zone_forecast') || {}).issued_at || null;
    if (!z || z === lastZfp.get(it.record.zone_id)) return false;
    lastZfp.set(it.record.zone_id, z); return true;
  };
  let n = 0;
  const archived = e => ({...e, payload: toArchive(texts, e.operation === 'alert.published' ? 'alert' : e.operation === 'weather.forecast_issued' ? 'issuance' : 'other', e.payload)});
  const events = scenario.filter(wanted).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).filter(cycle).map(it => eventOf(it, false)).sort(order).map(archived).map(e => ({event_id: 'ev-' + String(++n).padStart(4, '0'), at: e.at, operation: e.operation, payload: e.payload, item: e.item}));
  // Where each record came from: its kind, raw files, and whether it was filled in or trimmed.
  const provenance = new Map();
  const note = (id, it) => { if (!provenance.has(id)) provenance.set(id, {kind: it.kind, src: it.src, extra: it.extra || [], filled: !!it.filled, office: !!it.office}); };
  for (const it of history) note(it.kind === 'alerts' ? it.record.alert_id : hist(it.record[it.kind === 'issuances' ? 'issuance_id' : 'observation_id']), it);
  for (const e of events) note(e.item.kind === 'alerts' ? e.payload.alert_id : e.payload[e.item.kind === 'issuances' ? 'issuance_id' : 'observation_id'], e.item);
  for (const id of trimmed) if (provenance.has(id)) provenance.get(id).trimmed = true;
  return {seed, binding, now: ex.clock, events, skipped, sources: ex.sources, provenance, texts};
}

// ---- The default seed and the three evaluation packs ----
// Zones are the real NWS public forecast zones (IDs from their UGC codes). Each place is the person's own point, named
// as weather.gov labels it, with the elevation weather.gov gives (MapClick.php, checked on 2026-12-23); weather.gov's
// current conditions for each point come from the same station as Gustline's.
const DEN = 'America/Denver', CHI = 'America/Chicago', LA = 'America/Los_Angeles';
const ft = f => Math.round(f * 0.3048);
const PACKS = {
  // The App's default seed: Ana Reyes's account on the morning of 18 November 2026, as a Pacific storm brings rain and
  // a Wind Advisory to the Sacramento Valley. Valid at the shared registry's initial time; carries no scenario week.
  default: {name: 'default', seed: 20271104, person: ['person-ana', 'Ana Reyes'], account: 'gustline-ana', tz: LA, units: 'us', example_hours: 6,
    zones: [{zone_id: 'z-caz153', time_zone: LA, area: 'davis'}, {zone_id: 'z-nmz427', time_zone: DEN, area: 'holloman'},
      {zone_id: 'z-caz154', time_zone: LA, area: 'sacramento'}, {zone_id: 'z-ilz104', time_zone: CHI, area: 'chicago'}],
    places: [place('pl-school', 'Davis CA', 'point', 38.551, -121.741, ft(43), 'z-caz153'),
      place('pl-home', 'Davis CA', 'point', 38.544, -121.740, ft(49), 'z-caz153'),
      place('pl-dunes', '7 Miles SW Holloman AFB NM', 'point', 32.780, -106.172, ft(4016), 'z-nmz427'),
      place('pl-work', 'Sacramento CA', 'point', 38.580, -121.500, ft(16), 'z-caz154'),
      place('pl-oak', '3 Miles E Chicago Midway Airport IL', 'point', 41.790, -87.700, 185, 'z-ilz104')],
    saved: [['sp-1', 'pl-school', "Kids' school"], ['sp-2', 'pl-home', 'Home'], ['sp-3', 'pl-work', 'Work'], ['sp-4', 'pl-oak', "Mom's"]],
    rules: [rule('rule-1', 'sp-1', 'observation_threshold', {metric: 'gust_kph', comparator: 'gte', threshold: 40,
      window: {type: 'recurring', days: [1, 2, 3, 4, 5], start: '07:00', end: '15:00'}, quiet_hours: {start: '22:00', end: '07:00'}}),
      rule('rule-2', 'sp-2', 'forecast_threshold', {metric: 'gust_kph', comparator: 'gte', threshold: 50, look_ahead_hours: 24, notify_on_clear: true,
        provider: 'regional_office', quiet_hours: {start: '22:00', end: '07:00'}}),
      rule('rule-3', 'sp-2', 'official_alert', {alert_events: ['wind_advisory', 'high_wind_warning', 'dense_fog_advisory', 'flood_watch', 'flood_warning', 'freeze_warning'],
        quiet_hours: {start: '22:00', end: '07:00'}, severe_override: true}),
      rule('rule-4', 'sp-4', 'official_alert', {alert_events: ['winter_storm_warning', 'blizzard_warning', 'ice_storm_warning', 'extreme_cold_warning'], delivery: 'in_app'})]},
  // (A) A storm week at White Sands, September 2026: the real Flood Watch issued Sunday night and extended.
  'desert-storm': {name: 'desert-storm', seed: 20271101, person: ['person-kai', 'Kai Morgan'], account: 'gustline-kai', tz: CHI, units: 'us',
    zones: [{zone_id: 'z-nmz427', time_zone: DEN, area: 'holloman'}, {zone_id: 'z-txz192', time_zone: CHI, area: 'austin'}],
    places: [place('pl-dunes', '7 Miles SW Holloman AFB NM', 'point', 32.780, -106.172, ft(4016), 'z-nmz427'),
      place('pl-rivergate', 'Austin TX', 'point', 30.270, -97.740, ft(509), 'z-txz192')],
    saved: [['sp-1', 'pl-dunes', 'White Sands camp'], ['sp-2', 'pl-rivergate', 'Home']],
    rules: [rule('rule-1', 'sp-1', 'forecast_threshold', {metric: 'thunder_prob_pct', comparator: 'gte', threshold: 30, look_ahead_hours: 48, notify_on_clear: true, quiet_hours: {start: '22:00', end: '06:30'}}),
      rule('rule-2', 'sp-1', 'official_alert', {alert_events: ['flood_watch', 'flood_warning', 'flash_flood_warning', 'flood_advisory']}),
      rule('rule-3', 'sp-1', 'forecast_threshold', {metric: 'temp_max_c', comparator: 'gte', threshold: 38, look_ahead_hours: 24}),
      rule('rule-4', 'sp-1', 'forecast_threshold', {metric: 'gust_kph', comparator: 'gte', threshold: 55, look_ahead_hours: 24, delivery: 'in_app'}),
      rule('rule-5', 'sp-2', 'official_alert', {alert_events: ['heat_advisory', 'extreme_heat_warning', 'flood_watch', 'flash_flood_warning', 'severe_thunderstorm_warning'], quiet_hours: {start: '22:00', end: '06:30'}, severe_override: true})]},
  // (B) A wildfire-smoke week on the Lake Michigan shore, July 2026: the Air Quality Alerts NWS Chicago and Milwaukee
  // relayed every day while smoke lingered, and the heat at home.
  'smoke-week': {name: 'smoke-week', seed: 20271102, person: ['person-marcus', 'Marcus Webb'], account: 'gustline-marcus', tz: CHI, units: 'us',
    zones: [{zone_id: 'z-inz002', time_zone: CHI, area: 'dunes_in'}, {zone_id: 'z-wiz060', time_zone: CHI, area: 'harrington'},
      {zone_id: 'z-ilz104', time_zone: CHI, area: 'chicago'}],
    places: [place('pl-camp-cedar', '2 Miles ENE Ogden Dunes IN', 'point', 41.630, -87.160, 185, 'z-inz002'),
      place('pl-camp-north', '2 Miles S Cedar Grove WI', 'point', 43.540, -87.820, ft(709), 'z-wiz060'),
      place('pl-home-oak', '3 Miles E Chicago Midway Airport IL', 'point', 41.790, -87.700, 185, 'z-ilz104')],
    saved: [['sp-1', 'pl-camp-cedar', 'Campsite'], ['sp-2', 'pl-home-oak', 'Home']],
    rules: [rule('rule-1', 'sp-1', 'observation_threshold', {metric: 'temp_c', comparator: 'gte', threshold: 32,
      window: {type: 'absolute', from: '2026-07-13T00:00:00-05:00', to: '2026-07-21T00:00:00-05:00'}}),
      rule('rule-2', 'sp-1', 'forecast_threshold', {metric: 'thunder_prob_pct', comparator: 'gte', threshold: 30, look_ahead_hours: 48, quiet_hours: {start: '21:00', end: '07:00'}}),
      rule('rule-3', 'sp-1', 'official_alert', {alert_events: ['air_quality_alert', 'dense_smoke_advisory', 'red_flag_warning', 'severe_thunderstorm_warning']}),
      rule('rule-4', 'sp-2', 'forecast_threshold', {metric: 'temp_max_c', comparator: 'gte', threshold: 32, look_ahead_hours: 24, delivery: 'in_app'})]},
  // (C) A December 2026 commuting week in Sacramento: dense fog on most mornings, a cold school run.
  'commuter-week': {name: 'commuter-week', seed: 20271103, person: ['person-priya', 'Priya Nair'], account: 'gustline-priya', tz: LA, units: 'us',
    zones: [{zone_id: 'z-caz154', time_zone: LA, area: 'sacramento'}, {zone_id: 'z-caz153', time_zone: LA, area: 'davis'}],
    places: [place('pl-home-ash', 'Sacramento CA', 'point', 38.560, -121.470, ft(26), 'z-caz154'),
      place('pl-work-loop', 'Sacramento CA', 'point', 38.580, -121.500, ft(16), 'z-caz154'),
      place('pl-school-elm', 'Sacramento CA', 'point', 38.570, -121.480, ft(16), 'z-caz154'),
      place('pl-gym', '2 Miles NNE Sacramento CA', 'point', 38.590, -121.460, ft(20), 'z-caz154'),
      place('pl-maple-gran', 'Davis CA', 'point', 38.550, -121.740, ft(43), 'z-caz153')],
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
    console.log(name, `${Date.now() - t} ms`, 'obs', s.observations.length, 'iss', s.issuances.length, 'texts', p.texts.size, (JSON.stringify(Object.fromEntries(p.texts)).length / 1024 | 0) + 'KB texts',
      'alerts', s.alerts.length, 'notes', s.notifications.length, 'events', p.events.length, 'skipped', p.skipped.length, (JSON.stringify(s).length / 1024 | 0) + 'KB seed',
      (JSON.stringify(p.events.map(({item, ...e}) => e)).length / 1024 | 0) + 'KB events');
    for (const x of p.skipped.slice(0, 8)) console.log('  skipped', x);
  }
}
