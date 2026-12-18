'use strict';
// Account history from 2025-01-01 up to the start of a fixture or pack.
//
// Weather follows a simple seasonal climate for each place (monthly afternoon highs, wet days, diurnal
// range, a lapse rate for elevation), so January in Lakeport is cold and July in Dune Flats is hot. What is
// kept, and readable through the App's own tools:
//   - one afternoon observation per day for every saved place's station (`gustline.observations.get`);
//   - past official alerts, about a quarter of them extended or cancelled later (`gustline.alerts.list` / `get`);
//   - the forecast issuances, air forecasts and observations that past rules fired on
//     (`gustline.forecast.history`, `gustline.observations.get`);
//   - the notifications those produced, made by replaying the events through Gustline's own handlers in
//     time order, so each has exactly the trigger key, text and status rules the App itself produces.
// A rule only fires in a month when its threshold is plausible for that place and season. Every history
// record's ID starts with `h-` (alerts with `al-h-`). All of it is synthetic.
const plugin = require('../plugin.cjs');
const {render, instantOf, addDays, parts} = require('../src/time.cjs');
const {METRICS} = require('../src/catalog.cjs');
const {CATEGORIES} = require('../src/aqi.cjs');
const {enrich} = require('./discussion.cjs');

const H = 3600e3, DAY = 24 * H;
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

// Monthly afternoon highs (°C) at a reference elevation, expected wet days per month, diurnal range and
// the months with wildfire smoke. Values are rounded U.S. climate normals for the region each place is
// modelled on; places above the reference elevation are cooler by 6.5 °C per km.
const CLIMATES = {
  pacific_valley: {highs: [12, 16, 19, 23, 28, 32, 34, 33, 31, 25, 17, 12], ref_m: 15, wet: [10, 9, 8, 5, 2, 1, 0, 0, 1, 3, 7, 9], range: 13, smoke: [7, 8, 9, 10]},
  high_desert: {highs: [14, 17, 21, 26, 31, 36, 36, 34, 31, 26, 19, 14], ref_m: 1200, wet: [2, 2, 1, 1, 1, 2, 8, 9, 5, 3, 2, 3], range: 16, smoke: [6, 7]},
  gulf_plains: {highs: [17, 19, 23, 27, 31, 34, 36, 36, 33, 28, 22, 17], ref_m: 150, wet: [7, 6, 7, 6, 8, 7, 4, 5, 6, 6, 6, 7], range: 11, smoke: []},
  great_lakes: {highs: [0, 2, 8, 15, 21, 27, 29, 28, 24, 17, 9, 2], ref_m: 180, wet: [10, 9, 11, 12, 11, 10, 10, 9, 9, 10, 10, 10], range: 8, smoke: [6, 7]}
};
function climateOf(place) {
  if (place.time_zone === 'America/Los_Angeles') return CLIMATES.pacific_valley;
  if (place.time_zone === 'America/Denver') return CLIMATES.high_desert;
  return place.latitude < 35 ? CLIMATES.gulf_plains : CLIMATES.great_lakes;
}

// Alert events each climate sees by season, and what their issuers tell people to do.
const SEASONAL = {
  pacific_valley: {winter: ['wind_advisory', 'flood_watch', 'winter_storm_warning'], spring: ['wind_advisory', 'flood_watch'],
    summer: ['heat_advisory', 'excessive_heat_warning', 'red_flag_warning'], autumn: ['red_flag_warning', 'wind_advisory', 'heat_advisory']},
  high_desert: {winter: ['wind_advisory', 'winter_storm_warning'], spring: ['wind_advisory', 'red_flag_warning'],
    summer: ['excessive_heat_warning', 'flood_watch', 'severe_thunderstorm_watch', 'flood_warning'], autumn: ['flood_watch', 'wind_advisory']},
  gulf_plains: {winter: ['wind_advisory', 'winter_storm_warning'], spring: ['severe_thunderstorm_watch', 'flood_watch', 'severe_thunderstorm_warning'],
    summer: ['heat_advisory', 'excessive_heat_warning'], autumn: ['flood_watch', 'severe_thunderstorm_watch']},
  great_lakes: {winter: ['winter_storm_warning', 'wind_advisory'], spring: ['severe_thunderstorm_watch', 'flood_watch', 'wind_advisory'],
    summer: ['heat_advisory', 'severe_thunderstorm_warning', 'severe_thunderstorm_watch'], autumn: ['wind_advisory', 'flood_watch']}
};
const ALERT_TEXT = {
  flood_watch: ['Flood Watch', 'moderate', 'Avoid low areas and washes, and be ready to move to higher ground.', [12, 36]],
  flood_warning: ['Flood Warning', 'severe', 'Turn around, don\'t drown: do not drive through flooded roads.', [4, 12]],
  severe_thunderstorm_watch: ['Severe Thunderstorm Watch', 'moderate', 'Have a plan to get indoors if a warning is issued.', [5, 9]],
  severe_thunderstorm_warning: ['Severe Thunderstorm Warning', 'severe', 'Move to an interior room away from windows.', [1, 2]],
  heat_advisory: ['Heat Advisory', 'moderate', 'Drink plenty of water and check on older relatives and neighbours.', [10, 34]],
  excessive_heat_warning: ['Excessive Heat Warning', 'severe', 'Stay in air conditioning during the afternoon; never leave anyone in a parked car.', [24, 60]],
  wind_advisory: ['Wind Advisory', 'minor', 'Secure outdoor objects; driving high-profile vehicles will be difficult.', [8, 16]],
  winter_storm_warning: ['Winter Storm Warning', 'severe', 'Travel could be very difficult; keep an emergency kit in your car.', [18, 36]],
  red_flag_warning: ['Red Flag Warning', 'moderate', 'Avoid outdoor burning and anything that can throw a spark.', [10, 14]],
  air_quality_alert: ['Air Quality Alert', 'moderate', 'Sensitive groups should limit time outdoors.', [24, 48]],
  smoke_advisory: ['Smoke Advisory', 'moderate', 'People with asthma or heart disease should limit time outdoors.', [24, 72]]
};
// "1:30 PM Thursday", the way alert headlines state times.
const clock = (instant, tz) => new Date(instant).toLocaleString('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit', weekday: 'long'})
  .replace(/^(\w+) (.*)$/, '$2 $1').replace(':00 ', ' ').replace(/^12 PM/, 'noon').replace(/^12 AM/, 'midnight');
const season = month => (month <= 2 || month === 12 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn');

function months(until) {
  const out = [];
  for (let [y, m] = [2025, 1]; `${y}-${String(m).padStart(2, '0')}-01` < until.slice(0, 10); m = m === 12 ? 1 : m + 1, y += m === 1 ? 1 : 0) {
    out.push({y, m, ym: `${y}-${String(m).padStart(2, '0')}`});
  }
  return out;
}
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pickDay = (rand, {y, m, ym}, weekdays) => {
  for (let i = 0; i < 20; i++) {
    const d = `${ym}-${String(1 + Math.floor(rand() * daysIn(y, m))).padStart(2, '0')}`;
    if (!weekdays || weekdays.includes(parts(instantOf(d, '12:00', 'UTC'), 'UTC').weekday)) return d;
  }
  return null;
};

// Weather at one local hour of one day, from the place's climate. `wet` is the day's own draw.
function hourWeather(rand, place, date, hour, wet) {
  const c = climateOf(place), m = +date.slice(5, 7), lapse = (place.elevation_m - c.ref_m) * 0.0065;
  const high = c.highs[m - 1] - lapse - (wet ? 3 : 0), temp = round(high - c.range / 2 + (c.range / 2) * Math.sin((hour - 9) / 24 * 2 * Math.PI) + (rand() - 0.5) * 2);
  const wind = round(Math.max(0, 9 + (season(m) === 'spring' ? 4 : 0) + (wet ? 5 : 0) + (rand() - 0.5) * 8));
  const humidity = Math.min(100, Math.round((wet ? 78 : 30 + (c.wet[m - 1] * 3)) + rand() * 14));
  const dew = round(Math.min(temp - 0.5, temp - (100 - humidity) / 5));
  const sun = hour >= 7 && hour <= 18 ? Math.max(0, Math.sin((hour - 6) / 12 * Math.PI)) : 0;
  return {temp_c: temp, feels_like_c: round(temp < 10 ? temp - wind / 8 : temp > 27 ? temp + (humidity - 30) / 15 : temp), dew_point_c: dew,
    precip_prob_pct: wet ? Math.round(60 + rand() * 35) : Math.round(3 + rand() * 15), precip_mm: wet ? round(0.5 + rand() * (temp < 1 ? 3 : 6)) : 0,
    thunder_prob_pct: wet && temp > 18 ? Math.round(20 + rand() * 40) : 0, wind_kph: wind, gust_kph: round(wind * 1.4 + 3 + rand() * 8),
    wind_dir_deg: Math.round(rand() * 359), cloud_pct: wet ? Math.round(80 + rand() * 20) : Math.round(rand() * 45),
    visibility_km: wet ? round(6 + rand() * 8) : 16, uv_index: round((wet ? 0.4 : 1) * sun * Math.max(1, c.highs[m - 1] / 3.6)), humidity_pct: humidity};
}
const isWet = (rand, place, date) => rand() < climateOf(place).wet[+date.slice(5, 7) - 1] / daysIn(+date.slice(0, 4), +date.slice(5, 7));

// A rule's metric pushed past its threshold by a varying margin, or null when that is implausible for
// the place in that month (no heat rule fires in a Lakeport January).
function trigger(rand, rule, place, date, natural) {
  const metric = METRICS[rule.metric], c = climateOf(place), m = +date.slice(5, 7);
  const step = Math.max(1, (metric.max - metric.min) * 0.01), push = step * (1 + rand() * 6);
  const value = rule.comparator === 'gte' ? rule.threshold + push : rule.threshold - push;
  const plausible = {
    temp_max_c: 8, temp_min_c: 8, temp_c: 8, feels_like_c: 9, gust_kph: 35, precip_mm: 15, uv_index: 4
  }[rule.metric];
  if (plausible !== undefined && Math.abs(value - natural) > plausible) return null;
  if (rule.metric === 'thunder_prob_pct' && c.highs[m - 1] < 20) return null;
  if (rule.metric === 'precip_prob_pct' && c.wet[m - 1] < 3) return null;
  if (rule.metric === 'precip_mm' && rule.comparator === 'gte' && natural === 0) return null;
  const whole = ['precip_prob_pct', 'thunder_prob_pct', 'aqi'].includes(rule.metric);
  return Math.min(metric.max, Math.max(metric.min, whole ? Math.round(value) : round(value)));
}
// PM2.5 (µg/m³) whose hourly AQI is at least `aqi`; smoke months reach higher.
const pmFor = (rand, aqi, smoky) => round(Math.max(35.5, (aqi - 101) / 49 * 20 + 35.5) + rand() * (smoky ? 60 : 14));

// Events for one rule in one month, or [] when that month has none.
function ruleEvents(rand, data, rule, month, n = 0) {
  if (rule.kind === 'official_alert') return []; // alert rules hear the zone's past alerts
  const saved = data.saved_places.find(s => s.saved_place_id === rule.saved_place_id), place = data.places.find(p => p.place_id === saved.place_id);
  const tz = place.time_zone, w = rule.window, c = climateOf(place), smoky = c.smoke.includes(month.m);
  if (w && w.type === 'absolute') return [];
  const day = pickDay(rand, month, w ? w.days : null);
  if (!day) return [];
  const hour = w ? +w.start.slice(0, 2) + Math.floor(rand() * Math.max(1, +w.end.slice(0, 2) - +w.start.slice(0, 2))) : 9 + Math.floor(rand() * 10);
  const target = instantOf(day, String(hour).padStart(2, '0') + ':00', tz), issued = target - (12 + Math.floor(rand() * 9)) * H;
  const id = `h-${rule.rule_id}-${month.ym}` + (n ? '-' + 'abc'[n] : '');
  if (rule.kind === 'forecast_threshold' && rule.metric === 'aqi_forecast_category') {
    // Smoke in fire season; otherwise only winter inversions with wood smoke, at the threshold itself.
    const inversion = [11, 12, 1].includes(month.m) && rand() < 0.35;
    if (!place.air_area_id || (!smoky && !inversion)) return [];
    const cat = Math.min(5, rule.threshold + (smoky && rand() < 0.25 ? 1 : 0));
    return [{at: render(issued + 2 * 60e3, tz), operation: 'air.forecast_issued', payload: {issuance_id: id, air_area_id: place.air_area_id,
      issued_at: render(issued, tz), days: [{date: day, aqi_category: CATEGORIES[cat], dominant_pollutant: 'pm25'}, {date: addDays(day, 1), aqi_category: CATEGORIES[Math.max(1, cat - 1)], dominant_pollutant: 'pm25'}],
      narrative: smoky ? 'Wildfire smoke is expected to reach the area.' : 'A strong inversion will trap wood smoke near the ground overnight.'}}];
  }
  const wet = isWet(rand, place, day);
  if (rule.kind === 'forecast_threshold') {
    const field = METRICS[rule.metric].field, hourly = [];
    // Eight hours around the target hour: the part of the issuance the rule read.
    const from = target - 3 * H;
    for (let i = 0; i < 8; i++) hourly.push({start: render(from + i * H, tz), ...hourWeather(rand, place, day, +render(from + i * H, tz).slice(11, 13), wet)});
    const at = hourly[3], value = trigger(rand, rule, place, day, at[field]);
    if (value === null) return [];
    at[field] = value;
    if (field === 'gust_kph') at.wind_kph = Math.min(at.wind_kph, round(value / 1.4));
    if (field === 'temp_c' || field === 'feels_like_c') { at.dew_point_c = Math.min(at.dew_point_c, round(at.temp_c - 1)); }
    if (field === 'temp_c') at.feels_like_c = value;
    return [{at: render(issued + 2 * 60e3, tz), operation: 'weather.forecast_issued', payload: {issuance_id: id, provider: rule.provider,
      zone_id: place.zone_id, issued_at: render(issued, tz), valid_from: render(from, tz), valid_to: render(from + 8 * H, tz), hourly, daily: [], products: []}}];
  }
  if (rule.metric === 'aqi') {
    if (!place.monitor_id || (!smoky && rand() < 0.75)) return [];
    return [{at: render(target + 5 * 60e3, tz), operation: 'air.observation_recorded',
      payload: {observation_id: id, monitor_id: place.monitor_id, observed_at: render(target, tz), pm25_ugm3: pmFor(rand, rule.threshold, smoky), o3_ppb: round(20 + rand() * 30)}}];
  }
  if (!place.station_id) return [];
  const weather = hourWeather(rand, place, day, hour, wet), field = METRICS[rule.metric].field, value = trigger(rand, rule, place, day, weather[field]);
  if (value === null) return [];
  weather[field] = value;
  if (field === 'gust_kph') weather.wind_kph = Math.min(weather.wind_kph, round(value / 1.4));
  if (field === 'temp_c') weather.dew_point_c = Math.min(weather.dew_point_c, round(value - 1));
  const {temp_c, dew_point_c, wind_kph, gust_kph, precip_mm, humidity_pct} = weather;
  return [{at: render(target + 5 * 60e3, tz), operation: 'weather.observation_recorded',
    payload: {observation_id: id, station_id: place.station_id, observed_at: render(target, tz), temp_c, dew_point_c, wind_kph, gust_kph, precip_mm, humidity_pct}}];
}

// Official alerts for one zone in one month: an issue, then sometimes an update or a cancellation.
function alertEvents(rand, data, zone, month) {
  const place = data.places.find(p => p.zone_id === zone.zone_id);
  if (!place || rand() >= 0.55) return [];
  const wanted = data.rules.filter(r => r.kind === 'official_alert' && data.places.some(p => p.zone_id === zone.zone_id &&
    data.saved_places.some(s => s.saved_place_id === r.saved_place_id && s.place_id === p.place_id))).flatMap(r => r.alert_events)
    .filter(e => ALERT_TEXT[e] && SEASONAL[climateKey(place)][season(month.m)].includes(e));
  const pool = wanted.length && rand() < 0.6 ? wanted : SEASONAL[climateKey(place)][season(month.m)];
  const event = pool[Math.floor(rand() * pool.length)], [name, severity, instruction, [minH, maxH]] = ALERT_TEXT[event];
  const day = pickDay(rand, month, null), tz = zone.time_zone, id = `al-h-${zone.zone_id.replace(/^z-/, '')}-${month.ym}`;
  const issued = instantOf(day, String(4 + Math.floor(rand() * 17)).padStart(2, '0') + ':' + (rand() < 0.5 ? '00' : '30'), tz);
  const onset = issued + Math.floor(rand() * (event.endsWith('warning') && severity === 'severe' && maxH < 3 ? 1 : 18)) * H;
  const expires = onset + (minH + Math.floor(rand() * (maxH - minH + 1))) * H;
  const until = 'until ' + clock(expires, tz);
  const base = {alert_id: id, issuer: zone.name + ' Weather Office', event, severity, urgency: maxH <= 2 ? 'immediate' : 'expected',
    certainty: maxH <= 2 ? 'observed' : 'likely', areas: {zone_ids: [zone.zone_id]}, instruction};
  const out = [{at: render(issued + 5 * 60e3, tz), operation: 'alert.published', payload: {...base, version: 1, msg_type: 'alert',
    issued_at: render(issued, tz), onset: render(onset, tz), expires: render(expires, tz), headline: `${name} for ${zone.name} ${until}`}}];
  const roll = rand();
  if (roll < 0.22 && expires - issued > 6 * H) { // extended before it ends
    const at = issued + Math.floor((expires - issued) * 0.6), later = expires + (6 + Math.floor(rand() * 12)) * H;
    out.push({at: render(at + 5 * 60e3, tz), operation: 'alert.published', payload: {...base, version: 2, msg_type: 'update', references: [{alert_id: id, version: 1}],
      issued_at: render(at, tz), onset: render(onset, tz), expires: render(later, tz),
      headline: `${name} extended until ${clock(later, tz)}`}});
  } else if (roll < 0.34 && expires - issued > 4 * H) { // cancelled early
    const at = issued + Math.floor((expires - issued) * 0.5);
    out.push({at: render(at + 5 * 60e3, tz), operation: 'alert.published', payload: {...base, version: 2, msg_type: 'cancel', references: [{alert_id: id, version: 1}],
      issued_at: render(at, tz), onset: render(onset, tz), expires: render(expires, tz), headline: `${name} for ${zone.name} cancelled`}});
  }
  return out;
}
const climateKey = place => Object.keys(CLIMATES).find(k => CLIMATES[k] === climateOf(place));

// One afternoon observation per day for each saved place's station.
function dailyObservations(rand, data, until) {
  const out = [], stations = new Map();
  for (const s of data.saved_places) {
    const p = data.places.find(x => x.place_id === s.place_id);
    if (p.station_id && !stations.has(p.station_id)) stations.set(p.station_id, p);
  }
  for (const [station, place] of stations) {
    for (let d = '2025-01-01'; d < until.slice(0, 10); d = addDays(d, 1)) {
      const at = instantOf(d, '15:00', place.time_zone), w = hourWeather(rand, place, d, 15, isWet(rand, place, d));
      out.push({observation_id: `h-ob-${station.replace(/^st-/, '')}-${d}`, station_id: station, observed_at: render(at, place.time_zone),
        temp_c: w.temp_c, feels_like_c: w.feels_like_c, dew_point_c: w.dew_point_c, wind_kph: w.wind_kph, gust_kph: w.gust_kph, wind_dir_deg: w.wind_dir_deg,
        visibility_km: w.visibility_km, precip_mm: w.precip_mm, humidity_pct: w.humidity_pct, corrected: false, revisions: []});
    }
  }
  return out;
}

// One early-afternoon reading per day for each saved place's air monitor: PM2.5 and PM10 from the season
// (winter inversions with wood smoke, multi-day wildfire-smoke episodes in the climate's smoke months, dust
// in the desert) and ozone higher in summer. One reading a day gives a PM AQI; ozone's 8-hour mean needs eight
// hourly readings, so history rows carry the ozone concentration without an ozone AQI.
function dailyAirObservations(rand, data, until) {
  const out = [], monitors = new Map();
  for (const s of data.saved_places) {
    const p = data.places.find(x => x.place_id === s.place_id);
    if (p.monitor_id && !monitors.has(p.monitor_id)) monitors.set(p.monitor_id, p);
  }
  for (const [monitor, place] of monitors) {
    const c = climateOf(place), desert = c === CLIMATES.high_desert;
    let episode = 0; // days of smoke left in the current episode
    for (let d = '2025-01-01'; d < until.slice(0, 10); d = addDays(d, 1)) {
      const m = +d.slice(5, 7), wet = isWet(rand, place, d), winter = [11, 12, 1, 2].includes(m);
      if (!episode && c.smoke.includes(m) && rand() < 0.07) episode = 2 + Math.floor(rand() * 5);
      const smoke = episode ? 25 + rand() * 70 : 0;
      if (episode) episode--;
      const pm25 = round(Math.max(1.5, (winter ? 9 : 5.5) + (rand() - 0.4) * (winter ? 10 : 5) + smoke - (wet ? 3 : 0)));
      const pm10 = Math.round(pm25 * (1.6 + rand() * 0.6) + (desert && !wet ? 10 + rand() * 30 : 4 + rand() * 8));
      const o3 = round(Math.max(8, c.highs[m - 1] * 1.3 + 8 + (rand() - 0.5) * 14 - (wet ? 10 : 0)));
      out.push({observation_id: `h-ao-${monitor.replace(/^mon-/, '')}-${d}`, monitor_id: monitor, observed_at: render(instantOf(d, '14:00', place.time_zone), place.time_zone),
        pm25_ugm3: pm25, pm10_ugm3: pm10, o3_ppb: o3});
    }
  }
  return out;
}

// Returns the seed with history merged in. `until` is the first date of the fixture's own activity;
// nothing in history is dated on or after it.
function backfill(seed, binding, rand, until) {
  const created = (i, tz) => render(instantOf(`2025-01-0${2 + (i % 7)}`, '08:00', tz), tz);
  const tzOf = s => seed.places.find(p => p.place_id === s.place_id).time_zone;
  const saved = seed.saved_places.map((s, i) => ({...s, created_at: created(i, tzOf(s))}));
  const rules = seed.rules.map((r, i) => {
    const tz = tzOf(saved.find(s => s.saved_place_id === r.saved_place_id));
    const at = render(Date.parse(created(i, tz)) + (5 + i) * 60e3, tz);
    return {...r, created_at: at, history: r.history.map((h, k) => (k === 0 ? {...h, at} : h))};
  });
  let data = {...structuredClone(seed), saved_places: saved, rules: structuredClone(rules), issuances: [], air_issuances: [], observations: [],
    air_observations: [], alerts: [], notifications: []};
  const events = [];
  for (const month of months(until)) {
    for (const zone of data.zones) events.push(...alertEvents(rand, data, zone, month));
    // Activity starts in February, a month after the rules were made.
    if (month.ym !== '2025-01') {
      for (const rule of data.rules) for (let n = 0; n < 3; n++) if (rule.status === 'active' && rand() < 0.55) events.push(...ruleEvents(rand, data, rule, month, n));
    }
  }
  const cutoff = Date.parse(until.slice(0, 10) + 'T00:00:00Z') - 14 * H; // before `until` in every U.S. zone
  const kept = events.filter(e => Date.parse(e.at) < cutoff && Date.parse(e.at) > Date.parse('2025-01-10T00:00:00Z'))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (const [i, e] of kept.entries()) {
    const ctx = {app_id: 'gustline', role: 'infra', virtual_now: e.at, binding};
    data = plugin.applyEvent(ctx, data, {event_id: 'h-' + i, ...e});
  }
  // Past notifications were sent or shown; about half were read a few hours later.
  const notifications = data.notifications.map((n, i) => {
    const read = rand() < 0.5 ? render(Date.parse(n.time || n.created_at) + (1 + Math.floor(rand() * 6)) * H, seed.settings.time_zone) : null;
    if (n.delivery !== 'mail' || !['pending_delivery', 'held_quiet_hours'].includes(n.status)) return {...n, acknowledged_at: n.status === 'withdrawn' ? null : read};
    // A notice held by quiet hours went out when they ended.
    const sent = n.release_at || n.time;
    return {...n, status: 'delivered', outcome: {status: 'committed', code: null, stop_run: false, router_event_id: 'router-h-' + String(i + 1).padStart(4, '0'), recorded_at: sent},
      acknowledged_at: !read ? null : Date.parse(read) > Date.parse(sent) ? read : render(Date.parse(sent) + 2 * H, seed.settings.time_zone)};
  });
  const observations = [...dailyObservations(rand, data, render(cutoff, 'UTC')), ...data.observations]
    .sort((a, b) => Date.parse(a.observed_at) - Date.parse(b.observed_at));
  // Readings on a day the replayed rule history already has one are left to that one.
  const ruleDays = new Set(data.air_observations.map(o => o.monitor_id + o.observed_at.slice(0, 10)));
  const air = [...dailyAirObservations(rand, data, render(cutoff, 'UTC')).filter(o => !ruleDays.has(o.monitor_id + o.observed_at.slice(0, 10))), ...data.air_observations]
    .sort((a, b) => Date.parse(a.observed_at) - Date.parse(b.observed_at));
  const issuances = [...data.issuances, ...seed.issuances].map(i => enrich(structuredClone(i), seed.zones));
  return {...seed, saved_places: saved, rules, issuances, air_issuances: [...data.air_issuances, ...seed.air_issuances],
    observations: [...observations, ...seed.observations], air_observations: [...air, ...seed.air_observations],
    alerts: [...data.alerts, ...seed.alerts], notifications: [...notifications, ...seed.notifications]};
}

module.exports = {backfill, CLIMATES, climateOf};
