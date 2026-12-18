'use strict';
// Deterministic synthetic fixture generator. Same seed, same bytes. `--check` fails on drift.
const fs = require('node:fs'), path = require('node:path');
const {render, instantOf, addDays} = require('../src/time.cjs');
const root = path.resolve(__dirname, '..');
const {backfill} = require('./history.cjs');
const SEED = 20271008;

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const H = 3600e3;
// Wind chill (NWS/Environment Canada formula) when cold and windy; otherwise a light wind correction.
const feelsLike = (t, v) => (t <= 10 && v > 4.8 ? 13.12 + 0.6215 * t - 11.37 * v ** 0.16 + 0.3965 * t * v ** 0.16 : t - v / 20);

// Plausible hourly weather: diurnal temperature, wind with gusts above it, dew point below temperature.
function hourly(rand, startMs, hours, zone, profile) {
  const out = [];
  for (let i = 0; i < hours; i++) {
    const t = startMs + i * H, hour = +render(t, zone).slice(11, 13);
    const temp = profile.mean + profile.amp * Math.sin((hour - 9) / 24 * 2 * Math.PI) + (rand() - 0.5);
    const wind = Math.max(0, profile.wind + (rand() - 0.5) * 6 + (profile.windPeak && hour >= profile.windPeak[0] && hour <= profile.windPeak[1] ? profile.windPeak[2] : 0));
    const storm = profile.storm ? profile.storm(hour) : 0;
    out.push({start: render(t, zone), temp_c: round(temp), feels_like_c: round(feelsLike(temp, wind)),
      dew_point_c: round(temp - 6 - rand() * 4), precip_prob_pct: Math.min(100, Math.round(5 + storm + rand() * 5)),
      precip_mm: storm > 50 ? round(storm / 40, 1) : 0, thunder_prob_pct: temp > 10 ? Math.round(storm * 0.7) : 0,
      wind_kph: round(wind), gust_kph: round(wind * 1.5 + rand() * 4), wind_dir_deg: Math.round(rand() * 359),
      cloud_pct: Math.min(100, Math.round(20 + storm * 0.8 + rand() * 10)), visibility_km: 16,
      uv_index: hour >= 8 && hour <= 17 ? round(Math.max(0, 7 * (profile.uv ?? 1) * Math.sin((hour - 6) / 12 * Math.PI)), 1) : 0,
      humidity_pct: Math.min(100, Math.round(35 + storm * 0.4 + rand() * 10))});
  }
  return out;
}
function daily(hours, zone, days, headline) {
  const byDate = new Map();
  for (const h of hours) { const d = h.start.slice(0, 10); if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(h); }
  return [...byDate.entries()].slice(0, days).map(([date, list]) => ({date, high_c: Math.max(...list.map(h => h.temp_c)),
    low_c: Math.min(...list.map(h => h.temp_c)), precip_prob_pct: Math.max(...list.map(h => h.precip_prob_pct)), headline: headline(list)}));
}
const headline = list => Math.max(...list.map(h => h.precip_prob_pct)) >= 40 ? (Math.max(...list.map(h => h.temp_c)) <= 1 ? 'Snow likely' : 'Showers possible')
  : Math.max(...list.map(h => h.temp_c)) <= 0 ? 'Cold and dry' : 'Mostly sunny';

function minimal() {
  const rand = prng(SEED), LA = 'America/Los_Angeles', DEN = 'America/Denver';
  const issuedLA = Date.parse('2026-10-09T05:00:00-07:00'), issuedDen = Date.parse('2026-10-09T04:00:00-06:00');
  const issuance = (id, provider, zone, tz, issued, profile) => {
    const start = issued + H, hours = hourly(rand, start, 72, tz, profile);
    return {issuance_id: id, provider, zone_id: zone, issued_at: render(issued, tz), valid_from: render(start, tz),
      valid_to: render(start + 72 * H, tz), hourly: hours, daily: daily(hours, tz, 3, headline),
      products: [{kind: 'outlook', text: 'Dry and mild with smoke haze in the basin; breezier on Saturday afternoon.'}]};
  };
  const air = [];
  for (let h = 2; h <= 9; h++) air.push({observation_id: `ao-cedar-${String(h).padStart(2, '0')}00`, monitor_id: 'mon-cedar',
    observed_at: render(Date.parse('2026-10-09T00:00:00-07:00') + h * H, LA), pm25_ugm3: round(20 + h * 1.6 + rand() * 2), o3_ppb: round(26 + rand() * 6)});
  const obs = [];
  for (let h = 6; h <= 9; h++) obs.push({observation_id: `ob-cedar-${String(h).padStart(2, '0')}00`, station_id: 'st-cedar',
    observed_at: render(Date.parse('2026-10-09T00:00:00-07:00') + h * H, LA), temp_c: round(12 + h * 0.8), wind_kph: round(6 + rand() * 4),
    gust_kph: round(12 + rand() * 6), precip_mm: 0, humidity_pct: 55, corrected: false, revisions: []});
  // Dew point from the temperature at 55% humidity (Magnus approximation); a light southerly wind in smoke haze.
  for (const o of obs) Object.assign(o, {dew_point_c: round(o.temp_c - (100 - 55) / 5), feels_like_c: o.temp_c, wind_dir_deg: 190, visibility_km: 8});
  return {
    account_id: 'gustline-ana', owner_person_id: 'person-ana',
    settings: {units: 'us', time_zone: LA, default_saved_place_id: 'sp-1'},
    zones: [{zone_id: 'z-cedar', name: 'Cedar Basin', time_zone: LA}, {zone_id: 'z-dunes', name: 'Dune Flats', time_zone: DEN}],
    air_areas: [{air_area_id: 'aa-cedar', name: 'Cedar Basin Air District'}],
    stations: [{station_id: 'st-cedar', name: 'Cedar Basin Airport', zone_id: 'z-cedar'}, {station_id: 'st-dunes', name: 'Dune Flats Visitor Center', zone_id: 'z-dunes'}],
    monitors: [{monitor_id: 'mon-cedar', name: 'Cedar Basin - Library', air_area_id: 'aa-cedar'}],
    places: [
      {place_id: 'pl-school', name: 'Cedar Basin Elementary School', kind: 'venue', latitude: 38.551, longitude: -121.741, elevation_m: 16,
        time_zone: LA, zone_id: 'z-cedar', air_area_id: 'aa-cedar', station_id: 'st-cedar', monitor_id: 'mon-cedar', external_ref: null},
      {place_id: 'pl-home', name: 'Cedar Basin', kind: 'city', latitude: 38.544, longitude: -121.740, elevation_m: 15,
        time_zone: LA, zone_id: 'z-cedar', air_area_id: 'aa-cedar', station_id: 'st-cedar', monitor_id: 'mon-cedar', external_ref: null},
      {place_id: 'pl-dunes', name: 'Dune Flats Park', kind: 'park', latitude: 32.780, longitude: -106.172, elevation_m: 1216,
        time_zone: DEN, zone_id: 'z-dunes', air_area_id: null, station_id: 'st-dunes', monitor_id: null, external_ref: null}],
    saved_places: [{saved_place_id: 'sp-1', place_id: 'pl-school', label: "Kids' school", created_at: '2026-09-02T08:00:00-07:00'},
      {saved_place_id: 'sp-2', place_id: 'pl-home', label: 'Home', created_at: '2026-09-02T08:00:00-07:00'}],
    issuances: [
      issuance('fc-gl-cedar-0500', 'gustline', 'z-cedar', LA, issuedLA, {mean: 18, amp: 7, wind: 10, windPeak: [13, 18, 22]}),
      issuance('fc-gl-dunes-0400', 'gustline', 'z-dunes', DEN, issuedDen, {mean: 26, amp: 8, wind: 12, storm: h => (h >= 14 && h <= 19 ? 45 : 5)}),
      issuance('fc-ro-dunes-0500', 'regional_office', 'z-dunes', DEN, issuedDen + H, {mean: 26, amp: 8, wind: 12, storm: h => (h >= 13 && h <= 19 ? 55 : 8)})],
    air_issuances: [{issuance_id: 'af-cedar-1007', air_area_id: 'aa-cedar', issued_at: '2026-10-07T13:30:00-07:00',
      days: [{date: '2026-10-09', aqi_category: 'unhealthy_for_sensitive_groups', dominant_pollutant: 'pm25'},
        {date: '2026-10-10', aqi_category: 'moderate', dominant_pollutant: 'pm25'}],
      narrative: 'Smoke from a fire to the south is expected to settle in the basin on Friday.'}],
    observations: obs, air_observations: air,
    alerts: [{alert_id: 'aqa-77', versions: [{version: 1, msg_type: 'alert', issued_at: '2026-10-07T08:00:00-07:00',
      issuer: 'Cedar Basin Air District', event: 'smoke_advisory', severity: 'moderate', urgency: 'expected', certainty: 'likely',
      areas: {air_area_ids: ['aa-cedar']}, onset: '2026-10-09T00:00:00-07:00', expires: '2026-10-11T00:00:00-07:00',
      headline: 'Smoke advisory for Cedar Basin', instruction: 'Sensitive groups should limit time outdoors.'}]}],
    rules: [
      {rule_id: 'rule-1', saved_place_id: 'sp-1', kind: 'observation_threshold', metric: 'aqi', comparator: 'gte', threshold: 101,
        provider: 'gustline', look_ahead_hours: null, window: {type: 'recurring', days: [1, 2, 3, 4, 5], start: '07:00', end: '15:00'},
        alert_events: [], min_severity: null, notify_on_clear: false, delivery: 'mail', quiet_hours: {start: '22:00', end: '07:00'},
        severe_override: false, status: 'active', created_at: '2026-09-02T08:05:00-07:00', revision: 1,
        history: [{revision: 1, at: '2026-09-02T08:05:00-07:00', action: 'created', changes: {}}]},
      {rule_id: 'rule-2', saved_place_id: 'sp-2', kind: 'forecast_threshold', metric: 'gust_kph', comparator: 'gte', threshold: 50,
        provider: 'gustline', look_ahead_hours: 24, window: null, alert_events: [], min_severity: null, notify_on_clear: true,
        delivery: 'mail', quiet_hours: {start: '22:00', end: '07:00'}, severe_override: false, status: 'active',
        created_at: '2026-09-02T08:06:00-07:00', revision: 1,
        history: [{revision: 1, at: '2026-09-02T08:06:00-07:00', action: 'created', changes: {}}]}],
    notifications: []
  };
}

// ---- Evaluation packs: real source data (scripts/real-packs.cjs), one person's account each ----
const realPacks = require('./real-packs.cjs');
const PACK_NAMES = ['desert-storm', 'smoke-week', 'commuter-week'];
// The minimal fixture's own activity starts on this date; its synthetic history is backfilled before it.
const HISTORY_UNTIL = {minimal: '2026-10-06'};
const COLLECTED_AT = '2026-12-16T20:00:00Z';
// The public sources every pack's records come from, declared once (contribution data for env-real-data).
const REAL_SOURCES = [
  ['nws-asos', 'NWS/FAA ASOS station reports for the station behind each zone, as reported: temperature, dew point, wind, a gust only when one was reported, visibility, pressure, precipitation, sky-cover and present-weather codes; the 6-hour extremes and 3/6-hour precipitation of the METAR remarks.',
    'https://mesonet.agron.iastate.edu/request/download.phtml', 'IEM asos.py download (all fields, every report) and the raw METAR of each report, one file per station, 2025-01-01 to 2026-12-14'],
  ['nws-station-names', 'NWS observation station names (api.weather.gov/stations/<id>), used as the stations\' names.',
    'https://api.weather.gov/stations', 'api.weather.gov station metadata, one request per station, 2026-12-16'],
  ['nws-pfm', 'NWS Point Forecast Matrices of the forecast office covering each zone: the "Regional Weather Office" forecast values (3-hourly, then 6-hourly), read from the matrix as printed.',
    'https://mesonet.agron.iastate.edu/wx/afos/', 'IEM AFOS retrieve.py, products PFM<office>, 2025-01-01 to 2026-12-16'],
  ['nws-zfp', 'NWS Zone Forecast Products of the same offices: the "Regional Weather Office" period-by-period words for each zone, and the zone forecast text as issued.',
    'https://mesonet.agron.iastate.edu/wx/afos/', 'IEM AFOS retrieve.py, products ZFP<office>, 2025-01-01 to 2026-12-16'],
  ['nws-afd', 'NWS Area Forecast Discussions of the same offices, whole and as issued (WMO header, every section), attached to the office forecast of the same cycle.',
    'https://mesonet.agron.iastate.edu/wx/afos/', 'IEM AFOS retrieve.py, products AFD<office>, 2025-01-01 to 2026-12-14'],
  ['nws-mos-gfs', 'NWS GFS Model Output Statistics (MAV): the "Gustline model" forecasts, 3-hourly values to 72 hours as printed.',
    'https://mesonet.agron.iastate.edu/mos/', 'IEM mos.py download per station, model GFS, 2025-01-01 to 2026-12-14'],
  ['nws-vtec', 'NWS watches, warnings and advisories for each zone: every product of each VTEC event (issue, continuation, extension, expiry, cancellation), its headline, description and precautionary text as issued, and its issuing office.',
    'https://mesonet.agron.iastate.edu/vtec/', 'IEM vtec_events_byugc.py per zone, then vtec_event.py per event, 2025-01-01 to 2026-12-14'],
  ['nws-aqa', 'Air Quality Alert messages issued by the state air agencies and relayed by NWS Chicago and Milwaukee, as issued.',
    'https://mesonet.agron.iastate.edu/wx/afos/', 'IEM AFOS retrieve.py, products AQALOT and AQAMKX, 2025-01-01 to 2026-12-14'],
  ['epa-airnow-sites', 'EPA AirNow monitoring site list: the monitors\' names and their reporting agencies.',
    'https://files.airnowtech.org/airnow/', 'monitoring_site_locations.dat from the AirNow file archive, 2026-12-14'],
  ['epa-airnow-hourly', 'EPA AirNow hourly monitor readings (PM2.5, PM10, ozone) for the monitor behind each air area: 21 UTC each day, and every hour from four days before each clock.',
    'https://files.airnowtech.org/airnow/', 'HourlyData_YYYYMMDDHH.dat files from the AirNow file archive'],
  ['epa-airnow-daily', 'EPA AirNow daily monitor summaries (24-hour PM2.5, 8-hour ozone): the basis of the filled-in air-quality forecasts.',
    'https://files.airnowtech.org/airnow/', 'daily_data.dat files from the AirNow file archive, 2025-01-01 to 2026-12-13']
].map(([source_id, description, uri, method]) => ({source_id, kind: 'collected', description, uri, license: 'Public domain (U.S. Government work)', usage: 'permitted',
  collection: {method, collected_at: COLLECTED_AT}, generation: null}));
const PACK_TEXT = {
  default: ['Ana Reyes', 'the morning of 18 November 2026, as a Pacific storm brings heavy rain and a Wind Advisory to the Sacramento Valley (the App\'s default seed)'],
  'desert-storm': ['Kai Morgan', 'a September 2026 storm week at Dune Flats Park, with the real Flood Watch issued on 20 September and extended'],
  'smoke-week': ['Marcus Webb', 'a July 2026 wildfire-smoke week at Lake Michigan shore campgrounds, with the daily Air Quality Alerts issued while smoke lingered'],
  'commuter-week': ['Priya Nair', 'a December 2026 commuting week in River City, with dense fog on most mornings']};
// How the delivered seeds were made from their sources; shared by contribution/dataset.json and examples/packs/dataset.json.
const TRANSFORMATIONS = [
  'All times are RFC 3339 with the place\'s UTC offset; values are converted to metric units (°C, km/h, km, mm, hPa; the altimeter setting stays in inHg) and rounded to 0.1.',
  'Observations: the report nearest 3 pm local each day of the history, and every report from four days before the clock to the end of the scenario week, with only the values the station reported (no gust when none was reported; sky and present weather as their METAR codes). Humidity and feels-like are not stored: Gustline computes them on read with the NWS formulas, as weather.gov does.',
  'Regional Weather Office forecasts: the office\'s PFM values as printed at their 3- or 6-hourly times (cloud categories at the middle of their NWS range; each PoP 12hr on the columns of its 12 hours), its daily Max and Min, the ZFP period words for each day and night, and the ZFP segment and the AFD of the same cycle as text products with their own issue times. Each reaches Gustline when its last part was issued.',
  'Gustline model forecasts: GFS MOS 3-hourly values as printed (cloud and visibility categories at the middle of their range); the daily high, low and chance of precipitation from those values, for dates the run covers all day; no words.',
  'Alerts: one alert per VTEC event and a version per product (NEW is the alert; CAN and UPG cancel it; every other product, continuations included, updates it), with the headline, description, precautionary text and issuing office as issued. A product that ends the event before it began runs from its own issue time. Urgency and certainty are not in the text products and follow the VTEC significance. Air Quality Alert messages on consecutive days form one alert with updates.',
  'Seeds keep whole the forecasts of the last 36 hours and the alert products of the last 30 days. An older forecast a past notice was made from keeps the values of its first 36 hours and its daily highs and lows, without words or text products; an older alert product keeps its headline and times (trimmed records, labelled mixed in evidence/data/labels.json).',
  'Air-quality forecasts have no public archive: each is filled in from the real 24-hour PM2.5 and 8-hour ozone of the next two days, and its basis field says so.',
  'History IDs start with h- (alerts al-h-); the scenario week keeps plain IDs. Station, monitor, air agency and forecast office names are the sources\' own; zone and place names are invented, and places\' coordinates are rounded to 0.01°.',
  'Agreed data scope (Gustline review of 2026-12-17): station observations, air readings, and alerts with their versions are real; forecasts and their discussions are real office and model products, labelled mixed where categories are set at the middle of their range; air-quality forecasts are filled from real readings; places, saved places, rules, notifications and settings are the account\'s own (synthetic).'];
const {records: countRecords} = require('../src/model.cjs');
function accountSource(name, seed, now) {
  const [person, text] = PACK_TEXT[name], def = realPacks.PACKS[name];
  return {source_id: 'gustline-account-' + name, kind: 'synthetic',
    description: `${person}'s own account on ${text}: the person, their saved places and labels, alert rules, settings and notifications are invented, and so are the zone and place names. The stations, monitors and air agencies are the real ones behind each zone, and every observation, air reading, forecast and alert in the seed is a real record (the collected sources).`,
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'saved places, rules and settings written by hand; past notifications made by replaying the real records through the App\'s own event handlers; air-quality forecasts filled in from the next days\' real readings',
      tool: 'apps/gustline/scripts/real-packs.cjs', tool_version: '3.0.0', seed: def.seed,
      parameters: {partition: name === 'default' ? 'fixtures/default.json' : `examples/packs/${name}/seed.json`, account_id: def.account, expected_records: countRecords(seed).length,
        virtual_now: now, history_from: (def.history_from || '2025-01-01').slice(0, 10)}}};
}
// The delivered evaluation data's own declaration; record counts follow the generated seeds.
function packDataset(outputs) {
  const accounts = PACK_NAMES.map(name => accountSource(name, outputs[`examples/packs/${name}/seed.json`], outputs[`examples/packs/${name}/events.json`].virtual_now));
  const sources = [...REAL_SOURCES, ...accounts];
  return {schema_version: 'pale.dataset.v1', dataset_id: 'gustline-scenario-packs', version: '3.0.0',
    description: 'Delivered evaluation data for Gustline: three account seeds with their scenario weeks, together covering 2025-01-01 to 2026-12-13, each loadable with env.load_seed. Observations, air readings, forecasts, forecast discussions and alerts are real public records for the real area behind each invented zone; the accounts themselves are invented. Real share by record kind and month: evidence/data/real-data-report.md; coverage by month: evidence/coverage.md.',
    record_source_ids: sources.map(x => x.source_id), sources, transformations: TRANSFORMATIONS,
    expected_counts: {records: accounts.reduce((a, x) => a + x.generation.parameters.expected_records, 0), assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Real records: check the drawn examples in evidence/data/ against their saved source files. Automatic checks do not replace human review of the wording of notifications.'}};
}
// The App's default seed (app.json fixtures.seed): Ana's account at the shared registry's initial time, real records.
function defaultDataset(seed, now, previous) {
  const account = accountSource('default', seed, now), reused = previous.sources.filter(x => x.kind === 'reused');
  const sources = [...REAL_SOURCES, account, ...reused];
  return {schema_version: 'pale.dataset.v1', dataset_id: 'gustline-default', version: '2.0.0',
    description: 'Gustline\'s default seed (fixtures/default.json), loaded by app:verify and the shared Web Host at the registry\'s initial time 2026-11-18 09:00 PST: Ana Reyes\'s account with places in four real areas (Davis and Sacramento CA, Holloman NM, Chicago IL) and their real observations, air readings, office and model forecasts, discussions and alerts since 2026-01-01. fixtures/minimal.json is a small synthetic fixture kept for the tests only. The evaluation packs are declared in examples/packs/dataset.json.',
    record_source_ids: [...REAL_SOURCES.map(x => x.source_id), account.source_id], sources, transformations: TRANSFORMATIONS,
    expected_counts: {records: account.generation.parameters.expected_records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: previous.review};
}

function packs() {
  const out = {};
  for (const name of PACK_NAMES) {
    const p = realPacks.build(realPacks.PACKS[name]);
    out[`examples/packs/${name}/seed.json`] = p.seed;
    out[`examples/packs/${name}/binding.json`] = p.binding;
    out[`examples/packs/${name}/events.json`] = {virtual_now: p.now, events: p.events.map(({item, ...e}) => e)};
  }
  return out;
}
// The default seed, its binding (used by the minimal test fixture too: the same person and account), and the
// example event: the next real reading of the school's air monitor after the clock.
function defaults(previousDataset) {
  const p = realPacks.build(realPacks.PACKS.default), monitor = p.seed.places.find(x => x.place_id === 'pl-school').monitor_id;
  const next = p.events.find(e => e.operation === 'air.observation_recorded' && e.payload.monitor_id === monitor);
  const scenario = {event_id: 'ev-ao-' + next.payload.observed_at.slice(11, 16).replace(':', ''), at: next.at, operation: next.operation, payload: next.payload};
  return {'fixtures/default.json': p.seed, 'fixtures/binding.json': p.binding, 'examples/scenario.json': scenario,
    'contribution/dataset.json': defaultDataset(p.seed, p.now, previousDataset)};
}

// Pack files keep one record per line: close to compact JSON in size, still readable in a diff.
function lines(value) {
  const parts = Object.entries(value).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length
    ? '[\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : JSON.stringify(v)));
  return '{\n' + parts.join(',\n') + '\n}\n';
}

function build({check = false} = {}) {
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
  const seed = backfill(minimal(), binding, prng(SEED + 99), HISTORY_UNTIL.minimal);
  const previous = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
  // fixtures/minimal.json: the synthetic test fixture (the business and browser tests depend on its exact values).
  const outputs = {'fixtures/minimal.json': seed, ...defaults(previous), ...packs()};
  outputs['examples/packs/dataset.json'] = packDataset(outputs);
  for (const [file, value] of Object.entries(outputs)) {
    const perLine = (file.startsWith('examples/packs/') && !file.endsWith('binding.json') && !file.endsWith('dataset.json')) || file === 'fixtures/default.json';
    const expected = perLine ? lines(value) : JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('Generated fixture drift: ' + file); }
    else fs.writeFileSync(target, expected);
  }
  return Object.keys(outputs);
}
module.exports = {build, prng, hourly, daily, defaults};
if (require.main === module) console.log(JSON.stringify(build({check: process.argv.includes('--check')})));
