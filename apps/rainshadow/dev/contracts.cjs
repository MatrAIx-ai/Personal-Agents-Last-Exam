'use strict';
// Single source for Rainshadow's business contracts. `node dev/build.cjs` writes
// tools.json, schemas/seed.schema.json, schemas/events.schema.json and
// schemas/state.schema.json from this file; `--check` reports drift.
// Only keywords supported by the public schema validator are used.

const APP = 'rainshadow';
const VERSION = '1.0.0';
const CORE_API = '1.2.0';

const SEVERITY = ['minor', 'moderate', 'severe', 'extreme'];
const CATEGORY = ['flood', 'storm', 'winter', 'wind', 'temperature', 'fire', 'air_quality', 'other'];
const URGENCY = ['immediate', 'expected', 'future', 'past', 'unknown'];
const CERTAINTY = ['observed', 'likely', 'possible', 'unlikely', 'unknown'];
const SKY = ['clear', 'mostly_clear', 'partly_cloudy', 'mostly_cloudy', 'cloudy', 'fog', 'haze', 'smoke', 'drizzle', 'rain', 'heavy_rain', 'thunderstorm', 'sleet', 'snow'];
const VARIABLE = ['pop', 'thunder_prob', 'precip', 'wind_gust', 'wind_speed', 'temp', 'apparent_temp'];
const UNIT = ['%', 'mm', 'in', 'km/h', 'mph', 'C', 'F'];
const NOTICE_KIND = ['alert.issued', 'alert.updated', 'alert.cancelled', 'watch.triggered', 'watch.cleared'];
// Rainshadow has no clock event: time is the environment's (an event's own `at`, or Core's env.advance_time).
const EVENTS = ['forecast.issued', 'observation.recorded', 'alert.issued', 'alert.updated', 'alert.cancelled'].map(x => APP + '.' + x);

// ---- builders -------------------------------------------------------------
const str = (min = 1, max = 200) => ({ type: 'string', minLength: min, maxLength: max });
// Record IDs use the character set Mail accepts for object references, so any record can be named in a notice.
const id = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const idArg = str(1, 100);
// Caller-chosen request and event IDs are stored as given.
const callRef = str(1, 100);
const ts = { type: 'string', format: 'date-time' };
const date = { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' };
const hhmm = { type: 'string', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' };
const bool = { type: 'boolean' };
const int = (min, max) => ({ type: 'integer', minimum: min, ...(max === undefined ? {} : { maximum: max }) });
const num = (min, max) => ({ type: 'number', minimum: min, maximum: max });
const en = (...values) => ({ enum: values });
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const arr = (items, extra = {}) => ({ type: 'array', items, ...extra });
const nullable = schema => ({ anyOf: [{ type: 'null' }, schema] });
const describe = (schema, description) => ({ ...schema, description });
const NUM = { type: 'number' };

// ---- stored records (seed / state data) -------------------------------------
const zone = obj({ id, name: str(1, 300), type: en('public', 'fire', 'county'), office: str(1, 120), timezone: str(1, 60) }, ['id', 'name']);
// A forecast point and, when its source names them, its position, its forecast office and the station whose reports
// are its current conditions.
const station = obj({ id: str(1, 8), name: str(1, 120), lat: num(-90, 90), lon: num(-180, 180), elevation_m: num(-500, 9000) }, ['id', 'name']);
const PLACE_REQUIRED = ['id', 'name', 'region', 'timezone', 'zone_ids'];
const placeFields = {
  id, name: str(1, 120), region: str(1, 120), timezone: str(1, 64), zone_ids: arr(id, { minItems: 1, maxItems: 8, uniqueItems: true }),
  lat: num(-90, 90), lon: num(-180, 180), elevation_ft: num(-1500, 30000), office: str(1, 120), office_id: id, station,
  drought: describe(obj({ valid_on: date, class: nullable(en('D0', 'D1', 'D2', 'D3', 'D4')) }), 'The U.S. Drought Monitor at the point: the date its map is valid for, and the class from D0 (abnormally dry) to D4 (exceptional drought), null for none.'),
};
const place = obj(placeFields, PLACE_REQUIRED);
// A source may define its classes of cloud cover (CL, FW, SC, B1, B2, BK, OV) as ranges of sky cover in per cent.
const CLOUD = ['CL', 'FW', 'SC', 'B1', 'B2', 'BK', 'OV'];
const skyClasses = obj(Object.fromEntries(CLOUD.map(c => [c, obj({ min: num(0, 100), max: num(0, 100) })])), []);
const source = obj({ id, name: str(1, 120), sky_classes: skyClasses }, ['id', 'name']);
// Values keep the unit their source published them in, named by the field's suffix (temp_f or temp_c, wind_mph, wind_kt
// or wind_kph, precip_in or precip_mm); one unit per quantity. A row carries only what the source published.
const temp = (c, f) => ({ [c.replace('*', 'c')]: num(-90, 60), [c.replace('*', 'f')]: num(-130, 140), ...(f || {}) });
const oneTemperature = [{ required: ['temp_c'] }, { required: ['temp_f'] }];
const speed = base => ({ [base + '_kph']: num(0, 500), [base + '_mph']: num(0, 320), [base + '_kt']: num(0, 270) });
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const code = describe({ type: 'string', pattern: '^[A-Z+]{1,3}$' }, 'A category as the source writes it.');
// An hour of a forecast. pop and precip cover pop_hours and precip_hours hours that contain the row when the source
// publishes them for a period (a 12-hour chance), one hour otherwise; thunder_prob likewise. clouds and wx are the
// source's own codes (cloud cover, and the chance categories of each weather type); sky is the cloud cover in the
// App's words.
const hourlyRow = {
  ...obj({
    start: ts, sky: en(...SKY), ...temp('temp_*'), apparent_temp_c: num(-110, 70), apparent_temp_f: num(-166, 158),
    dewpoint_c: num(-90, 40), dewpoint_f: num(-130, 104), wind_chill_c: num(-110, 60), wind_chill_f: num(-166, 140), heat_index_c: num(-90, 80), heat_index_f: num(-130, 176),
    humidity: num(0, 200), ...speed('wind'), wind_dir: num(0, 360), wind_from: en(...COMPASS), wind_char: en('LT', 'GN', 'BZ', 'WY', 'VW', 'SD', 'HF'), ...speed('gust'),
    pop: num(0, 100), pop_hours: int(1, 24), precip_mm: num(0, 500), precip_in: num(0, 20), precip_hours: int(1, 24),
    thunder_prob: num(0, 100), thunder_hours: int(1, 24), sky_cover: num(0, 100), clouds: en(...CLOUD),
    wx: obj({ rain: code, rain_showers: code, snow: code, snow_showers: code, tstms: code, drizzle: code, freezing_rain: code, freezing_drizzle: code, sleet: code, obvis: code, precip_type: code }, []),
  }, ['start', 'sky']),
  anyOf: oneTemperature,
};
// The same hours as the matrices and the guidance print them: the first row's hour, each row's distance from it in hours,
// and a line of text per element with a value for every row, "-" where the source published nothing; "CL*7" is a value seven
// times, "0-35" every hour to the 35th and "38-68/3" every third (src/rows.cjs). sky may be left out
// where clouds gives the class or sky_cover the per cent; pop_hours, precip_hours and thunder_hours hold for the whole line. The plugin checks that
// every line has a value per row and that its numbers lie in the ranges above (src/rows.cjs, tableFault).
const R = hourlyRow.properties;
const cell = v => (v.enum ? '(' + v.enum.join('|') + ')' : v.pattern ? v.pattern.slice(1, -1) : '-?[0-9]{1,3}([.][0-9]{1,2})?');
const TIMES = '([*][1-9][0-9]{0,2})?', DISTANCES = { type: 'string', pattern: '^0(-[1-9][0-9]{0,2}(/[1-9][0-9]?)?)?( [1-9][0-9]{0,2}(-[1-9][0-9]{0,2}(/[1-9][0-9]?)?)?)*$', maxLength: 1200 };
const line = v => ({ type: 'string', pattern: '^(-|' + cell(v) + ')' + TIMES + '( (-|' + cell(v) + ')' + TIMES + ')*$', maxLength: 2400 });
const PERIOD_FIELDS = ['pop_hours', 'precip_hours', 'thunder_hours'];
const hoursTable = {
  ...obj({
    start: ts, offsets: DISTANCES,
    ...Object.fromEntries(Object.entries(R).filter(([k]) => !['start', 'wx', ...PERIOD_FIELDS].includes(k)).map(([k, v]) => [k, line(v)])),
    ...Object.fromEntries(PERIOD_FIELDS.map(k => [k, R[k]])),
    wx: obj(Object.fromEntries(Object.entries(R.wx.properties).map(([k, v]) => [k, line(v)])), []),
  }, ['start', 'offsets']),
  anyOf: oneTemperature,
};
// A day of a forecast: the day period's name, headline and words, and optionally the night's, as a forecast office
// writes its periods (WEDNESDAY, WEDNESDAY NIGHT), with the high, the low and the 12-hour chances when published.
const dailyRow = obj({
  date, day_name: str(1, 60), headline: str(1, 160), summary: str(1, 1200), night_name: str(1, 60), night_headline: str(1, 160), night_summary: str(1, 1200),
  high_c: num(-90, 60), high_f: num(-130, 140), low_c: num(-90, 60), low_f: num(-130, 140), pop_day: num(0, 100), pop_night: num(0, 100),
}, ['date']);
// The products an issuance was read from, as their source names and dates them.
const product = obj({ id: str(1, 120), title: str(1, 120), issued_at: ts, issuer: str(1, 160) }, ['title']);
const ELEMENT = ['temp', 'dewpoint', 'humidity', 'apparent_temp', 'wind_chill', 'heat_index', 'wind', 'gust', 'pop', 'precip', 'thunder', 'sky'];
const issuance = obj({
  id, source_id: id, place_id: id, issued_at: ts, products: arr(product, { minItems: 1, maxItems: 8 }), elements: arr(en(...ELEMENT), { uniqueItems: true }),
  hourly: arr(hourlyRow, { maxItems: 240 }), hours: hoursTable,
  daily: arr(dailyRow, { maxItems: 16 }),
}, ['id', 'source_id', 'place_id', 'issued_at']);
// A station's report, with the values it published (a METAR gives degrees C, knots, statute miles and inches of mercury),
// the report itself, and conditions, its weather and sky in the App's words.
const skyLayer = obj({ cover: en('SKC', 'CLR', 'FEW', 'SCT', 'BKN', 'OVC', 'VV', 'NSC', 'NCD'), base_ft: int(0, 100000) }, ['cover']);
const OBSERVED = {
  ...temp('temp_*'), dewpoint_c: num(-90, 40), dewpoint_f: num(-130, 104), humidity: num(0, 100), ...speed('wind'), wind_dir: num(0, 360), wind_variable: bool, ...speed('gust'),
  visibility_mi: num(0, 100), altimeter_inhg: num(25, 35), pressure_mb: num(850, 1100), sky: arr(skyLayer, { maxItems: 6 }), weather: str(1, 60),
  max_6h_c: num(-90, 60), max_6h_f: num(-130, 140), min_6h_c: num(-90, 60), min_6h_f: num(-130, 140),
  precip_in: num(0, 20), precip_mm: num(0, 500), precip_3h_in: num(0, 30), precip_3h_mm: num(0, 750), precip_6h_in: num(0, 40), precip_6h_mm: num(0, 1000),
  station: str(1, 8), report_type: en('routine', 'special'), metar: str(1, 400),
};
// An observation may be the station's report alone (metar): its values, and conditions, are then read from the report.
const observedBy = [...oneTemperature, { required: ['metar'] }];
const observation = { ...obj({ id, place_id: id, source_id: id, observed_at: ts, conditions: en(...SKY), ...OBSERVED }, ['id', 'place_id', 'source_id', 'observed_at']), anyOf: observedBy };
// A station's reports of one local day of its place, one a line as they were sent, oldest first. Each report carries its own
// day and time (UTC), so the lines are read as observations without anything beside them (src/logs.cjs).
const stationLog = obj({ id: { type: 'string', pattern: '^log-[a-z0-9-]{1,60}-[0-9]{8}$' }, place_id: id, source_id: id, date, reports: str(20, 40000) });
// An alert message: one product of the event. Its headline, description (what, where, when, impacts) and instruction
// (the precautionary actions) are the product's own words; title, office, issued, ugc (the zone line), codes (the event
// codes under it, one a line) and areas (the zones' names) are the product's header lines as written, and action and vtec
// the VTEC action and code of this event.
const alertMessage = obj({
  message_id: id, type: en('alert', 'update', 'cancel'), sent_at: ts, event: str(1, 120), severity: en(...SEVERITY),
  urgency: en(...URGENCY), certainty: en(...CERTAINTY), onset: ts, ends: ts, headline: str(1, 300), description: str(1, 8000),
  instruction: str(1, 4000), product_id: str(1, 120), action: en('NEW', 'CON', 'EXT', 'EXA', 'EXB', 'UPG', 'CAN', 'EXP', 'COR', 'ROU'), vtec: str(1, 80),
  title: str(1, 160), office: str(1, 160), issued: str(1, 80), ugc: str(1, 600), codes: str(1, 800), areas: str(1, 2000),
}, ['message_id', 'type', 'sent_at', 'headline', 'description']);
// polygon ([longitude, latitude] points) is the area of a storm-based product, which lists whole counties.
const polygon = arr(arr(num(-180, 180), { minItems: 2, maxItems: 2 }), { minItems: 3, maxItems: 60 });
const alert = obj({
  id, source_id: id, category: en(...CATEGORY), zone_ids: arr(id, { minItems: 1, maxItems: 16, uniqueItems: true }), polygon,
  messages: arr(alertMessage, { minItems: 1, maxItems: 50 }),
}, ['id', 'source_id', 'category', 'zone_ids', 'messages']);
// A forecast office, a text product as published (of an office, or without office_id of a national center), the map of the
// hazards in effect in the nation at a time (each event with its colour on the weather service's map and its zones, in the
// products' own zone notation), and a radar or satellite picture among the App's files.
const office = obj({ id, name: str(1, 120), issuer: str(1, 160), timezone: str(1, 60), address: str(1, 300), phone: str(1, 80), website: str(1, 120) }, ['id', 'name', 'issuer', 'timezone']);
const textProduct = obj({ id, type: { type: 'string', pattern: '^[A-Z0-9]{3,6}$' }, office_id: id, station: str(3, 4), title: str(1, 160), issuer: str(1, 160), issued_at: ts, events: arr(str(1, 120), { minItems: 1, maxItems: 12, uniqueItems: true }), note: str(1, 300), text: str(1, 120000) }, ['id', 'type', 'title', 'issuer', 'issued_at', 'text']);
const colour = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };
const hazardMap = obj({
  id, valid_at: ts, source: str(1, 200),
  hazards: arr(obj({ event: str(1, 120), color: colour, zones: { type: 'string', minLength: 6, maxLength: 40000, pattern: '^[A-Z0-9>-]+$' } }, ['event', 'zones']), { maxItems: 200 }),
});
// office_id: the radar picture around an office; element, day and ends_at: a map of NOAA's air quality guidance, the forecast
// day of its run (1 to 3) and the end of the hours it covers; element, period and ends_at: a map of the National Digital
// Forecast Database, the highest or lowest temperature of a day or the chance of precipitation of twelve hours.
const PICTURE = ['radar', 'satellite', 'air_quality', 'forecast_map'], AIR = ['ozone_8h', 'ozone_1h', 'pm25_day', 'pm25_1h', 'high', 'low', 'pop'];
const picture = obj({ id, kind: en(...PICTURE), office_id: id, element: en(...AIR), day: int(1, 3), period: int(1, 14), valid_at: ts, ends_at: ts, title: str(1, 160), file: { type: 'string', pattern: '^/img/[A-Za-z0-9_./-]+$' }, width: int(1, 10000), height: int(1, 10000), credit: str(1, 300) },
  ['id', 'kind', 'valid_at', 'title', 'file', 'width', 'height', 'credit']);
// A river gauge near an office's forecast points: the level (a stage, a tide height, a pool) of the hours before the seed's
// clock with the newest report, and the newest river forecast; flow where the gauge reports it. The hours are lines, as the
// hours of a forecast are: a first instant, each value's distance from it in hours, and the values, "-" for none.
const amounts = { type: 'string', pattern: '^(-|-?[0-9]{1,7}([.][0-9]{1,4})?)' + TIMES + '( (-|-?[0-9]{1,7}([.][0-9]{1,4})?)' + TIMES + ')*$', maxLength: 4000 };
const levels = more => obj({ ...more, start: ts, offsets: DISTANCES, level: amounts, flow: amounts }, [...Object.keys(more), 'start', 'offsets', 'level']);
const LEVEL = { type: 'number', minimum: -10000, maximum: 1000000 };
const floodStages = obj({ action: LEVEL, minor: LEVEL, moderate: LEVEL, major: LEVEL }, []);
const gauge = obj({
  id, lid: { type: 'string', pattern: '^[A-Z0-9]{5}$' }, name: str(1, 160), county: str(1, 80), office_id: id, lat: num(-90, 90), lon: num(-180, 180), parameter: str(1, 60), unit: str(1, 12), flow_unit: str(1, 12),
  flood_stages: floodStages, latest: obj({ at: ts, level: LEVEL, flow: LEVEL }, ['at', 'level']), observed: levels({}), forecast: levels({ issued_at: ts }),
}, ['id', 'lid', 'name', 'office_id', 'lat', 'lon', 'parameter', 'unit', 'latest', 'observed']);
const quietHours = obj({ enabled: bool, start: hhmm, end: hhmm });
const preferences = obj({ units: en('metric', 'us'), default_source_id: id, timezone: str(1, 64), quiet_hours: quietHours, email_notices: bool });
const alertRule = obj({ categories: arr(en(...CATEGORY), { maxItems: 8, uniqueItems: true }), min_severity: en(...SEVERITY), paused: bool });
const savedPlace = obj({ place_id: id, label: str(1, 80), alert_rule: alertRule, saved_at: ts });
const acknowledgement = obj({ alert_id: id, message_id: id, acknowledged_at: ts });
const thresholdCondition = obj({ variable: en(...VARIABLE), op: en('gte', 'lte'), value: num(-200, 1000), unit: en(...UNIT) });
const alertCondition = obj({ variable: { const: 'alert' }, category: en('any', ...CATEGORY), min_severity: en(...SEVERITY) });
const condition = { anyOf: [thresholdCondition, alertCondition] };
const match = obj({
  start: ts, alert_id: id, message_id: id, value: { type: 'number' }, unit: en(...UNIT),
  severity: en(...SEVERITY), category: en(...CATEGORY),
}, []);
const conditionResult = obj({ index: int(0, 5), evaluable: bool, met: bool, matches: arr(match, { maxItems: 240 }) });
const issuanceRef = obj({ id, issued_at: ts });
// What one evaluation used: the issuance for the hourly conditions, and the window hours it covered or missed.
const evaluation = obj({
  status: en('no_data', 'clear', 'triggered'), evaluated_at: ts,
  cause: obj({ kind: str(1, 60), request_id: callRef, event_id: callRef }, ['kind']),
  issuance: nullable(issuanceRef),
  hours: obj({ considered: int(0, 240), missing: arr(ts, { maxItems: 240 }), frozen: bool }, ['considered', 'missing']),
  conditions: arr(conditionResult, { maxItems: 6 }),
}, ['status', 'evaluated_at']);
const linkedObject = obj({ app_id: str(1, 100), object_type: str(1, 60), object_id: str(1, 150) }, ['app_id', 'object_id']);
const watch = obj({
  id, seq: int(0), label: str(1, 80), place_id: id, source_id: id, start: ts, end: ts,
  conditions: arr(condition, { minItems: 1, maxItems: 6 }), linked_object: linkedObject,
  created_at: ts, updated_at: ts, cancelled_at: ts, evaluation,
}, ['id', 'label', 'place_id', 'source_id', 'start', 'end', 'conditions', 'created_at', 'evaluation']);
const noticeObject = obj({ type: en('alert', 'watch'), id });
const notice = obj({
  id, seq: int(0), kind: en(...NOTICE_KIND), created_at: ts, object: noticeObject, message_id: id,
  place_ids: arr(id, { maxItems: 50, uniqueItems: true }), severity: en(...SEVERITY), title: str(1, 200), body: str(1, 2000),
  release_at: ts, cause: obj({ event_id: callRef }, []), wire: { type: 'object' },
}, ['id', 'kind', 'created_at', 'release_at', 'object', 'place_ids', 'title', 'body']);
const activity = obj({
  seq: int(1), at: ts, actor: en('agent', 'event'), action: str(1, 80), object_id: str(1, 150),
  request_id: callRef, event_id: callRef, details: { type: 'object' },
}, ['seq', 'at', 'actor', 'action', 'object_id']);

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Rainshadow account and world records',
  description: 'History accepted by env.load_seed and kept as App data. World records (zones, places, sources, issuances, observations, alerts, and optionally the daily logs of the stations\' reports, the forecast offices, their text products, the national hazard map, river gauges and the pictures) and one account (preferences, saved places, acknowledgements, watches, notices, activity). Every record in a seed counts as already issued. Time-based states are not stored: a notice carries its release time and a watch its window end, and both are read against the environment clock.',
  ...obj({
    account_id: id, owner_person_id: id,
    offices: arr(office, { maxItems: 150 }), products: arr(textProduct, { maxItems: 600 }), hazard_maps: arr(hazardMap, { maxItems: 10 }), gauges: arr(gauge, { maxItems: 300 }), pictures: arr(picture, { maxItems: 80 }),
    zones: arr(zone, { maxItems: 300 }), places: arr(place, { maxItems: 200 }), sources: arr(source, { minItems: 1, maxItems: 20 }),
    issuances: arr(issuance, { maxItems: 600 }), observations: arr(observation, { maxItems: 6000 }), station_logs: arr(stationLog, { maxItems: 3000 }), alerts: arr(alert, { maxItems: 600 }),
    preferences, saved_places: arr(savedPlace, { maxItems: 50 }), acknowledgements: arr(acknowledgement, { maxItems: 1000 }),
    watches: arr(watch, { maxItems: 500 }), notices: arr(notice, { maxItems: 2000 }), activity: arr(activity, { maxItems: 20000 }),
  }, ['account_id', 'owner_person_id', 'zones', 'places', 'sources', 'issuances', 'observations', 'alerts', 'preferences', 'saved_places', 'acknowledgements', 'watches', 'notices', 'activity']),
};

// ---- incoming events ------------------------------------------------------------
const envelope = (operation, payload) => obj({ event_id: str(1, 100), at: ts, operation: { const: operation }, payload });
const fullMessage = type => obj({
  ...alertMessage.properties, type: { const: type },
}, ['message_id', 'type', 'sent_at', 'event', 'severity', 'urgency', 'certainty', 'onset', 'ends', 'headline', 'description']);
const M = alertMessage.properties;
const cancelMessage = obj({
  message_id: id, type: { const: 'cancel' }, sent_at: ts, headline: M.headline, description: M.description, instruction: M.instruction,
  product_id: M.product_id, action: M.action, vtec: M.vtec, title: M.title, office: M.office, issued: M.issued, ugc: M.ugc, codes: M.codes, areas: M.areas,
}, ['message_id', 'type', 'sent_at', 'headline', 'description']);
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Rainshadow incoming events',
  description: 'Events Infra may apply with env.apply_event. Each is handled at its own `at`. There is no clock event: Infra moves time with an event or with Core\'s env.advance_time, which runs no App code.',
  type: 'object',
  oneOf: [
    envelope(EVENTS[0], obj({
      issuance_id: id, source_id: id, place_id: id, issued_at: ts, products: issuance.properties.products, elements: issuance.properties.elements,
      hourly: issuance.properties.hourly, hours: hoursTable, daily: issuance.properties.daily,
    }, ['issuance_id', 'source_id', 'place_id', 'issued_at'])),
    envelope(EVENTS[1], { ...obj({ observation_id: id, place_id: id, source_id: id, observed_at: ts, conditions: en(...SKY), ...OBSERVED }, ['observation_id', 'place_id', 'source_id', 'observed_at']), anyOf: observedBy }),
    envelope(EVENTS[2], obj({ alert_id: id, source_id: id, category: en(...CATEGORY), zone_ids: alert.properties.zone_ids, polygon, message: fullMessage('alert') }, ['alert_id', 'source_id', 'category', 'zone_ids', 'message'])),
    envelope(EVENTS[3], obj({ alert_id: id, message: fullMessage('update') })),
    envelope(EVENTS[4], obj({ alert_id: id, message: cancelMessage })),
  ],
};

// ---- tool results ---------------------------------------------------------------------
const version = obj({ epoch: int(1), revision: int(0) });
const unitNames = obj({ temperature: en('C', 'F'), wind: en('km/h', 'mph'), precipitation: en('mm', 'in') });
const placeRef = obj({ id, name: str(1, 120), region: str(1, 120), timezone: str(1, 64) });
const sourceRef = obj({ id, name: str(1, 120) });
// A place found by a ZIP code or a town names it (match), with its position and its distance: the place is the forecast
// point nearest to it.
const placeOut = obj({ ...placeFields, saved: bool, label: nullable(str(1, 80)), match: obj({ by: en('zip_code', 'town'), text: str(1, 120), lat: num(-90, 90), lon: num(-180, 180), distance_mi: int(0) }) }, [...PLACE_REQUIRED, 'saved', 'label']);
const savedPlaceOut = obj({ ...placeFields, label: str(1, 80), alert_rule: alertRule, saved_at: ts, open_watches: int(0) }, [...PLACE_REQUIRED, 'label', 'alert_rule', 'saved_at', 'open_watches']);
const issuanceOut = obj({ id, issued_at: ts, is_latest: bool, products: issuance.properties.products, elements: issuance.properties.elements, first_hour: ts, last_hour: ts, first_date: date, last_date: date }, ['id', 'issued_at', 'is_latest']);
const H = hourlyRow.properties;
const hourlyOut = obj({
  start: ts, temp: NUM, apparent_temp: NUM, dewpoint: NUM, wind_chill: NUM, heat_index: NUM, humidity: num(0, 200),
  wind: NUM, wind_dir: H.wind_dir, wind_from: H.wind_from, wind_char: H.wind_char, gust: NUM,
  pop: num(0, 100), pop_hours: H.pop_hours, precip: NUM, precip_hours: H.precip_hours, thunder_prob: num(0, 100), thunder_hours: H.thunder_hours,
  sky: en(...SKY), sky_cover: num(0, 100), sky_cover_min: num(0, 100), sky_cover_max: num(0, 100), clouds: H.clouds, wx: H.wx,
}, ['start', 'sky']);
const D = dailyRow.properties;
const dailyOut = obj({ date, day_name: D.day_name, headline: D.headline, summary: D.summary, night_name: D.night_name, night_headline: D.night_headline, night_summary: D.night_summary,
  high: NUM, low: NUM, pop_day: num(0, 100), pop_night: num(0, 100) }, ['date']);
const O = observation.properties;
const observationOut = obj({
  id, source_id: id, observed_at: ts, age_minutes: int(0), temp: NUM, dewpoint: NUM, wind: NUM, wind_dir: O.wind_dir, wind_variable: bool, gust: NUM,
  conditions: en(...SKY), humidity: nullable(num(0, 100)), visibility_mi: O.visibility_mi, altimeter_inhg: O.altimeter_inhg, pressure_mb: O.pressure_mb,
  sky: O.sky, weather: O.weather, max_6h: NUM, min_6h: NUM, precip: NUM, precip_3h: NUM, precip_6h: NUM, station: O.station, report_type: O.report_type, metar: O.metar,
}, ['id', 'source_id', 'observed_at', 'age_minutes', 'conditions', 'humidity']);
// An office's days carry the precipitation its forecast gives for the day and for the night, and the wind and the sky at
// midday, where it gives them.
const { wind: W1, wind_dir: W2, wind_from: W3, wind_char: W4, gust: W5, sky: S1, sky_cover: S2, sky_cover_min: S3, sky_cover_max: S4 } = hourlyOut.properties;
const officeDay = obj({ ...dailyOut.properties, precip_day: num(0, 500), precip_night: num(0, 500), midday: obj({ at: ts, wind: W1, wind_dir: W2, wind_from: W3, wind_char: W4, gust: W5, sky: S1, sky_cover: S2, sky_cover_min: S3, sky_cover_max: S4 }, ['at', 'wind', 'sky']) }, dailyOut.required);
const coverageReason = nullable(en('no_issuance', 'outside_issuance', 'partial'));
const alertSummary = obj({
  id, source_id: id, category: en(...CATEGORY), zone_ids: alert.properties.zone_ids, status: en('upcoming', 'active', 'expired', 'cancelled'),
  event: str(1, 120), severity: en(...SEVERITY), urgency: en(...URGENCY), certainty: en(...CERTAINTY), onset: ts, ends: ts, headline: str(1, 300),
  latest_message_id: id, latest_message_type: en('alert', 'update', 'cancel'), message_count: int(1), acknowledged: bool,
  zones: arr(obj({ id, name: str(1, 300) }), { maxItems: 100 }), office_id: nullable(str(1, 120)), timezone: str(1, 60), place_ids: arr(id, { maxItems: 200 }),
});
const alertDetail = obj({
  ...alertSummary.properties, source: sourceRef, polygon, messages: alert.properties.messages,
  acknowledgements: arr(obj({ message_id: id, acknowledged_at: ts }), { maxItems: 50 }),
  affected_places: arr(obj({ id, name: str(1, 120), saved: bool, label: nullable(str(1, 80)) }), { maxItems: 200 }),
}, [...Object.keys(alertSummary.properties), 'source', 'messages', 'acknowledgements', 'affected_places']);
const officeOut = obj({
  ...office.properties, places: arr(obj({ id, name: str(1, 120), region: str(1, 120), lat: place.properties.lat, lon: place.properties.lon }, ['id', 'name', 'region'])),
  product_types: arr(obj({ type: textProduct.properties.type, name: str(1, 120), count: int(1) })),
}, ['id', 'name', 'issuer', 'timezone', 'places', 'product_types']);
const productRef = { id, type: textProduct.properties.type, name: str(1, 120), office_id: nullable(id), station: nullable(str(3, 4)), title: str(1, 160), issuer: str(1, 160), issued_at: ts, is_latest: bool };
const gaugeSummary = { id, lid: gauge.properties.lid, name: gauge.properties.name, county: nullable(gauge.properties.county), office_id: id, lat: gauge.properties.lat, lon: gauge.properties.lon, parameter: gauge.properties.parameter, unit: gauge.properties.unit,
  flow_unit: nullable(gauge.properties.flow_unit), flood_stages: nullable(floodStages), flood_category: nullable(en('none', 'action', 'minor', 'moderate', 'major')), latest: obj({ at: ts, level: LEVEL, flow: nullable(LEVEL) }), highest_forecast: nullable(obj({ at: ts, level: LEVEL })), forecast_issued_at: nullable(ts) };
const levelRow = obj({ at: ts, level: nullable(LEVEL), flow: nullable(LEVEL) });
const watchOut = obj({
  id, label: str(1, 80), status: en('no_data', 'clear', 'triggered', 'ended', 'cancelled'), place: placeRef, source_id: id,
  start: ts, end: ts, conditions: watch.properties.conditions, linked_object: nullable(linkedObject),
  created_at: ts, updated_at: nullable(ts), cancelled_at: nullable(ts), evaluation,
});
const noticeOut = obj({
  id, kind: en(...NOTICE_KIND), state: en('held', 'released'), created_at: ts, release_at: ts,
  object: noticeObject, message_id: nullable(id), place_ids: notice.properties.place_ids, severity: nullable(en(...SEVERITY)),
  title: str(1, 200), body: str(1, 2000), email_copy: bool,
});
const preferencesOut = obj({ ...preferences.properties, unit_names: unitNames, in_quiet_hours: bool });

// ---- tool inputs --------------------------------------------------------------------------
const conditionIn = {
  anyOf: [
    obj({ variable: en(...VARIABLE), op: en('gte', 'lte'), value: num(-200, 1000), unit: en(...UNIT) }, ['variable', 'value']),
    obj({ variable: { const: 'alert' }, category: en('any', ...CATEGORY), min_severity: en(...SEVERITY) }, ['variable']),
  ],
};
const conditionsIn = describe(arr(conditionIn, { minItems: 1, maxItems: 6 }),
  'One to six alternative conditions; one met condition in one hour is enough. Threshold: {variable, op (gte default, or lte), value, unit}. variable is pop or thunder_prob (%), precip (mm or in, over the hours the source gives it for: precip_hours), wind_gust or wind_speed (km/h or mph), or temp or apparent_temp (C or F). An hour counts when the issuance forecasts the variable for it; an hour without a gust in a forecast that gives gusts has none. unit defaults to the account units. Alert: {variable: "alert", category (default any), min_severity (default minor)} is met by an upcoming or active alert that affects the place and overlaps the window.');
const alertRuleIn = obj({ categories: alertRule.properties.categories, min_severity: alertRule.properties.min_severity, paused: bool }, []);
const unitsIn = describe(en('metric', 'us'), 'Units of this result; defaults to the account\'s units.');
const windowStart = describe(ts, 'Window start, ISO 8601 with a UTC offset.');
const windowEnd = describe(ts, 'Window end (exclusive), ISO 8601 with a UTC offset.');
const cursor = describe(str(1, 100), 'Opaque value from next_cursor of the previous page.');
const write = { expected_version: describe(version, 'Version from the latest result you read. A stale version is rejected with stale_version.'), request_id: describe(str(1, 100), 'Unique ID for this write. Repeating it with the same input returns the stored result.') };

const READ = 'rainshadow.read', WRITE = 'rainshadow.write';
const tool = (name, read_only, resource_target, description, input, required, output, outputRequired = Object.keys(output)) => ({
  name: APP + '.' + name, description, scope: read_only ? READ : WRITE, resource_target, read_only,
  input: { ...input, ...(read_only ? {} : write) },
  required: [...required, ...(read_only ? [] : ['expected_version', 'request_id'])],
  output, outputRequired,
});

const TOOLS = [
  tool('places.search', true, 'gazetteer',
    'Search for a place by the name or region of a forecast point (case-insensitive substring), by a five-digit ZIP code or by a town of the United States ("Berkeley, CA", or "Springfield" for every town of that name). Returns forecast points, each with its time zone, alert zones and whether it is saved in this account. For a ZIP code or a town the place is the forecast point nearest to it, and match gives the ZIP code or town, its position and the distance in miles; one place can answer for several towns. Exact names come first. No side effects.',
    { query: describe(str(1, 100), 'A place name or region, a ZIP code, or a town with or without its state.'), office_id: describe(idArg, 'Only places of this forecast office.'), limit: int(1, 50) }, ['query'],
    { places: arr(placeOut), total: int(0) }),
  tool('places.list', true, 'current account',
    'List the saved places of this account with their label, alert rule (categories, minimum severity, paused) and the number of open watches. No side effects.',
    {}, [], { places: arr(savedPlaceOut) }),
  tool('sources.list', true, 'forecast sources',
    'List the forecast sources. is_default marks the account\'s default source. No side effects.',
    {}, [], { sources: arr(obj({ ...source.properties, is_default: bool, issuance_count: int(0), latest_issued_at: nullable(ts) }, ['id', 'name', 'is_default', 'issuance_count', 'latest_issued_at'])) }),
  tool('forecast.issuances', true, 'place',
    'List the forecast issuances stored for a place, newest first, a page at a time (total counts them all). Each issuance is one source\'s forecast at one issue time, with the products it was read from when the source names them. id is the place ID. No side effects.',
    { id: describe(idArg, 'Place ID.'), source_id: describe(idArg, 'Only issuances from this source.'), limit: int(1, 100), cursor }, ['id'],
    {
      place: placeRef,
      issuances: arr(obj({
        id, source_id: id, issued_at: ts, is_latest: bool,
        hourly: nullable(obj({ count: int(1), start: ts, end: ts })), daily: nullable(obj({ count: int(1), start_date: date, end_date: date })), products: issuance.properties.products,
      }, ['id', 'source_id', 'issued_at', 'is_latest', 'hourly', 'daily'])),
      total: int(0), next_cursor: nullable(str(1, 100)),
    }),
  tool('forecast.hourly', true, 'place',
    'Read hourly forecast rows for a place and window from one issuance. By default this is the latest issuance of the account default source, read from the current hour; issuance_id returns an earlier one, read from its own first hour unless start is given. The result always names the issuance (id, issued_at, is_latest, and its products and the elements it forecasts when the source names them). Rows are returned as issued, in the account units, with only what the source published: a source that forecasts every third hour has a row every third hour, a row without gust forecasts none, and pop, precip and thunder_prob cover pop_hours, precip_hours and thunder_hours hours when the source gives them for a period (a 12-hour chance of precipitation). clouds and wx are the source\'s own codes; sky_cover_min and sky_cover_max are the range of sky cover, in per cent, that a class of clouds stands for when the source defines it. coverage.missing lists requested hours the issuance does not contain. Rainshadow never interpolates and never falls back to another source. id is the place ID. No side effects.',
    {
      id: describe(idArg, 'Place ID.'), start: windowStart, end: windowEnd, source_id: describe(idArg, 'Forecast source; defaults to the account default source.'),
      issuance_id: describe(idArg, 'A specific issuance for this place instead of the latest.'), units: unitsIn, limit: int(1, 240), cursor,
    }, ['id'],
    {
      place: placeRef, source: sourceRef, issuance: nullable(issuanceOut), units: unitNames, start: ts, end: ts, rows: arr(hourlyOut),
      coverage: obj({ requested_hours: int(0), covered_hours: int(0), missing: arr(ts, { maxItems: 240 }), reason: coverageReason }),
      next_cursor: nullable(str(1, 100)),
    }),
  tool('forecast.daily', true, 'place',
    'Read daily forecast rows for a place from one issuance: the day and night periods as the source names and words them (day_name, headline, summary; night_name, night_headline, night_summary), the high, the low and the day and night chances of precipitation, each only when the source gives it. The headline is the first sentence of the period\'s words. The window selects the local dates it touches; without a start an earlier issuance is read from its own first day. id is the place ID. No side effects.',
    {
      id: describe(idArg, 'Place ID.'), start: windowStart, end: windowEnd, source_id: describe(idArg, 'Forecast source; defaults to the account default source.'),
      issuance_id: describe(idArg, 'A specific issuance for this place instead of the latest.'), units: unitsIn,
    }, ['id'],
    {
      place: placeRef, source: sourceRef, issuance: nullable(issuanceOut), units: unitNames, start: ts, end: ts,
      rows: arr(dailyOut),
      coverage: obj({ requested_days: int(0), covered_days: int(0), missing: arr(date, { maxItems: 32 }), reason: coverageReason }),
    }),
  tool('conditions.get', true, 'place',
    'Read the newest observation for a place and its age in minutes, with what the station reported (temperature, dew point, wind, gusts when reported, visibility, pressure, sky, weather and the report itself). observation is null when the place has none. With start or end it also lists the observations in that window, newest first, a page at a time (by default the three days before end). id is the place ID. No side effects.',
    {
      id: describe(idArg, 'Place ID.'), source_id: describe(idArg, 'Only observations from this source.'), start: windowStart,
      end: describe(ts, 'Window end (exclusive), ISO 8601 with a UTC offset; defaults to now.'), units: unitsIn, limit: int(1, 500), cursor,
    }, ['id'],
    {
      place: obj(placeFields, PLACE_REQUIRED), units: unitNames, observation: nullable(observationOut),
      start: ts, end: ts, observations: arr(observationOut), total: int(0), next_cursor: nullable(str(1, 100)),
    }, ['place', 'units', 'observation']),
  tool('alerts.list', true, 'place',
    'List the alerts that affect a place (they share an alert zone), or without id the alerts of every zone, that overlap the window (by default the next 7 days), oldest onset first, a page at a time. Cancelled and expired alerts are hidden unless include_closed is true; with it, a window in the past reads the archive. Status is upcoming before onset, active until ends, then expired; cancelled after a cancel message. id is the place ID. No side effects.',
    { id: describe(idArg, 'Place ID; omit it for every zone.'), zone_id: describe(idArg, 'Only alerts for this zone.'), start: windowStart, end: windowEnd, include_closed: bool, limit: int(1, 500), cursor }, [],
    { place: placeRef, start: ts, end: ts, alerts: arr(alertSummary), total: int(0), next_cursor: nullable(str(1, 100)) }, ['start', 'end', 'alerts', 'total', 'next_cursor']),
  tool('alerts.get', true, 'alert thread',
    'Read one alert thread: every message in order (alert, update, cancel), its current status, the acknowledgement history and the places it affects. id is the alert ID. No side effects.',
    { id: describe(idArg, 'Alert ID.') }, ['id'], { alert: alertDetail }),
  tool('watches.list', true, 'current account',
    'List the weather watches of this account with their current status and latest evaluation. A watch reads ended once its window end has passed. Ended and cancelled watches are hidden unless include_closed is true. No side effects.',
    { place_id: describe(idArg, 'Only watches on this place.'), include_closed: bool }, [], { watches: arr(watchOut) }),
  tool('watches.get', true, 'watch',
    'Read one watch: place, window, forecast source, conditions, status and the evaluation record, which names the issuance used, the hours covered or missed and what met each condition. id is the watch ID. No side effects.',
    { id: describe(idArg, 'Watch ID.') }, ['id'], { watch: watchOut }),
  tool('notices.list', true, 'current account',
    'List the notices Rainshadow wrote for this account, newest first: alert notices for saved places and watch notices. Every notice has a release time: the time it was written, or the end of the quiet period it was written in. It reads held before that time and released from then on. With id, only that notice is listed (an empty list when there is none). total counts the notices that match. No side effects.',
    { id: describe(idArg, 'Only this notice.'), kind: en(...NOTICE_KIND), state: en('held', 'released'), since: describe(ts, 'Only notices created at or after this time.'), limit: int(1, 100), cursor }, [],
    { notices: arr(noticeOut), total: int(0, 1000000), next_cursor: nullable(str(1, 100)) }),
  tool('preferences.get', true, 'current account',
    'Read the account preferences: units, default source, home time zone, quiet hours and whether notices are also emailed. No side effects.',
    {}, [], { preferences: preferencesOut }),
  tool('offices.list', true, 'forecast offices',
    'List the weather service\'s forecast offices in the data, each with its name as issuer, its time zone and address, its forecast points and the kinds of text products held. No side effects.',
    {}, [], { offices: arr(officeOut) }),
  tool('offices.get', true, 'forecast office',
    'Read one forecast office with the weather at each of its forecast points: the newest observation, and the days from today of the newest issuance of a source (the account\'s default source unless source_id names another), with their highs, lows, chances of precipitation and headlines. With at, each point also has hour: the hour of that issuance that holds at this time, the last one at or before it (null where the issuance has none in the six hours before). id is the office ID, for example MTR. No side effects.',
    { id: describe(idArg, 'Office ID.'), source_id: describe(idArg, 'Source of the days; defaults to the account default source.'), at: describe(ts, 'A time with its offset, for the hour of the forecast that holds then, for example 2026-12-18T12:00:00-08:00.'), units: unitsIn }, ['id'],
    { office: officeOut, source: sourceRef, units: unitNames, points: arr(obj({ place: obj(placeFields, PLACE_REQUIRED), observation: nullable(observationOut), issuance_id: nullable(id), issued_at: nullable(ts), hour: nullable(hourlyOut), days: arr(officeDay) }, ['place', 'observation', 'issuance_id', 'issued_at', 'days'])) }),
  tool('products.list', true, 'text products',
    'List the weather service\'s text products, newest first, a page at a time, without their text unless with_text is true: an office\'s (forecast discussions, hazardous weather outlooks, aviation, coastal, surf and fire weather forecasts, climate, river, buoy and storm reports) or, with national true, those of the national centers (short range, extended, rainfall and snow discussions; convective, fire weather, tropical, climate and UV outlooks; offshore and high seas forecasts; convective SIGMETs, tsunami messages, space weather). type is the AWIPS type (AFD, HWO, TAF, CLI, CF6, CWF, SRF, FWF, RVA, OMR, LSR, PMDSPD, SWODY1, QPFERD …) and station the station of a TAF, CLI, CF6 or MAN. No side effects.',
    { office_id: describe(idArg, 'Only products of this office.'), type: describe(str(3, 6), 'Only this type.'), station: describe(str(3, 4), 'Only this station.'), national: describe(bool, 'true: only the national centers\' products.'), with_text: describe(bool, 'true: give each product\'s text too.'), limit: int(1, 200), cursor }, [],
    { products: arr(obj({ ...productRef, events: textProduct.properties.events, note: textProduct.properties.note, text: textProduct.properties.text }, Object.keys(productRef))), total: int(0), next_cursor: nullable(str(1, 100)) }),
  tool('products.get', true, 'text product',
    'Read one text product as published (note says when the data holds only a part of it), with the IDs of its other versions (the same office, type and station), newest first. Name it by id, or give a type, with office_id or station where the type has several, for the latest one. Errors: not_found, invalid_arguments. No side effects.',
    { id: describe(idArg, 'Product ID.'), type: describe(str(3, 6), 'The latest product of this type.'), office_id: describe(idArg, 'Of this office.'), station: describe(str(3, 4), 'Of this station.') }, [], { product: obj({ ...productRef, events: textProduct.properties.events, note: textProduct.properties.note, text: textProduct.properties.text, versions: arr(obj({ id, issued_at: ts })) }, [...Object.keys(productRef), 'text', 'versions']) }),
  tool('hazards.get', true, 'national hazards',
    'Read the watches, warnings and advisories in effect across the nation: each event with the weather service\'s map colour and the zones and counties it covers. valid_at is the time of the map; the forecast zones of the App\'s own places follow their alert threads, whose IDs are in alert_ids; product_ids names products in effect for the event elsewhere, with their full text (products.get). No side effects.',
    { state: describe({ type: 'string', pattern: '^[A-Z]{2}$' }, 'Only zones of this state or marine area (the first two letters of a zone ID).') }, [],
    { valid_at: ts, source: nullable(str(1, 200)), hazards: arr(obj({ event: str(1, 120), color: nullable(colour), zones: arr(id), alert_ids: arr(id), product_ids: arr(id) })), total: int(0) }),
  tool('gauges.list', true, 'river gauges',
    'List the river gauges held near the forecast offices\' points, an office\'s with office_id: the newest reported level (a stage, a tide height or a pool, in unit) and flow, the flood stages where the gauge has them and the flood category the newest level is in, and the highest level of the newest river forecast. No side effects.',
    { office_id: describe(idArg, 'Only gauges of this forecast office.') }, [], { gauges: arr(obj(gaugeSummary)), total: int(0) }),
  tool('gauges.get', true, 'river gauge',
    'Read one river gauge with the levels and flows of the hours before now, oldest first, and the rows of its newest river forecast. id is the gauge ID from gauges.list or the gauge\'s five-character identifier (lid). Errors: not_found. No side effects.',
    { id: describe(idArg, 'Gauge ID, or its identifier (lid), for example BATN6.') }, ['id'], { gauge: obj({ ...gaugeSummary, observed: arr(levelRow), forecast: arr(levelRow) }) }),
  tool('pictures.list', true, 'pictures',
    'List the pictures held, newest first, with the time each is valid at and its file on the App\'s pages: the national radar mosaic and the mosaic around each forecast office (office_id), a satellite picture, the maps of NOAA\'s air quality guidance (element, the forecast day and ends_at), and the maps of the National Digital Forecast Database (element high, low or pop, the period and ends_at). No side effects.',
    { kind: en(...PICTURE), office_id: describe(idArg, 'Only the radar picture around this office.') }, [], { pictures: arr(picture) }),

  tool('places.save', false, 'current account',
    'Save a gazetteer place in this account under a label of the user\'s own, with an alert rule: which alert categories and minimum severity produce a notice for this place, and whether the rule is paused. id is the place ID. Errors: not_found, already_saved.',
    { id: describe(idArg, 'Place ID from places.search.'), label: str(1, 80), alert_rule: alertRuleIn }, ['id'],
    { id, place: savedPlaceOut }),
  tool('places.update', false, 'current account',
    'Change the label or alert rule of a saved place. Only the fields present in patch change. id is the place ID. Errors: not_found.',
    { id: describe(idArg, 'Place ID of a saved place.'), patch: obj({ label: str(1, 80), alert_rule: alertRuleIn }, []) }, ['id', 'patch'],
    { id, place: savedPlaceOut }),
  tool('places.remove', false, 'current account',
    'Remove a saved place and its alert rule. A place that an open watch still uses cannot be removed. id is the place ID. Errors: not_found, place_in_use.',
    { id: describe(idArg, 'Place ID of a saved place.') }, ['id'], { id, removed: { const: true } }),
  tool('preferences.update', false, 'current account',
    'Change account preferences. Only the fields present in patch change. Units change how values are returned, not what is stored. Quiet hours hold new notices until they end, except notices for extreme alerts; notices already written keep their release time. Errors: not_found (an unknown default source), invalid_timezone, invalid_window (quiet hours that start and end at the same time).',
    {
      patch: obj({
        units: en('metric', 'us'), default_source_id: idArg, timezone: describe(str(1, 64), 'IANA time zone, for example America/Denver.'),
        quiet_hours: obj({ enabled: bool, start: hhmm, end: hhmm }, []), email_notices: bool,
      }, []),
    }, ['patch'],
    { id, preferences: preferencesOut }),
  tool('alerts.acknowledge', false, 'alert thread',
    'Acknowledge the latest message of an upcoming or active alert on behalf of the user. An update clears the acknowledgement. id is the alert ID. Errors: not_found, stale_message (message_id is not the latest message), already_acknowledged, invalid_state (the alert is cancelled or expired).',
    { id: describe(idArg, 'Alert ID.'), message_id: describe(idArg, 'The message that was read; it must be the latest one.') }, ['id', 'message_id'],
    { id, message_id: id, acknowledged_at: ts }),
  tool('watches.create', false, 'place',
    'Create a weather watch on a saved place: a time window, a forecast source and one to six alternative conditions. Rainshadow evaluates it at once (status no_data, clear or triggered) and again whenever a new issuance of its source or an alert message arrives, and writes a notice when it becomes triggered or goes from triggered to clear. The watch ends when its window ends. id is the place ID; the result id is the new watch ID. Errors: not_found (the place is not saved, or the source is unknown), invalid_window (window already over, longer than 10 days, or start not before end), limit_exceeded (more than 20 open watches), invalid_arguments (a unit that does not fit its variable).',
    {
      id: describe(idArg, 'Place ID of a saved place.'), start: windowStart, end: windowEnd, conditions: conditionsIn,
      source_id: describe(idArg, 'Forecast source to follow; defaults to the account default source.'),
      label: str(1, 80), linked_object: describe(linkedObject, 'Optional opaque reference supplied by the caller, for example a Calendar event. Rainshadow never reads it.'),
    }, ['id', 'start', 'end', 'conditions'],
    { id, watch: watchOut }),
  tool('watches.update', false, 'watch',
    'Change an open watch. Only the fields present in patch change. The watch is evaluated again and no notice is written, because the user caused the change. id is the watch ID. Errors: not_found, invalid_state (the watch is ended or cancelled), invalid_window, invalid_arguments (an empty patch).',
    {
      id: describe(idArg, 'Watch ID.'),
      patch: obj({ label: str(1, 80), start: windowStart, end: windowEnd, conditions: conditionsIn, source_id: idArg, linked_object: nullable(linkedObject) }, []),
    }, ['id', 'patch'],
    { id, watch: watchOut }),
  tool('watches.cancel', false, 'watch',
    'Cancel an open watch. It keeps its history and writes no further notices. id is the watch ID. Errors: not_found, invalid_state (already ended or cancelled).',
    { id: describe(idArg, 'Watch ID.') }, ['id'], { id, watch: watchOut }),
];

const failure = obj({ status: { type: 'string' }, message: { type: 'string' }, applied: { const: false }, version, current_version: version }, ['status', 'message', 'applied', 'version']);
function toolsJson() {
  return TOOLS.map(t => ({
    name: t.name, description: t.description, scope: t.scope, resource_target: t.resource_target, read_only: t.read_only,
    inputSchema: obj(t.input, t.required),
    outputSchema: {
      type: 'object',
      anyOf: [
        obj({ status: en('ok', 'committed'), app_id: { const: APP }, version, duplicate: bool, ...t.output }, ['status', 'app_id', 'version', ...t.outputRequired]),
        failure,
      ],
    },
  }));
}

// Core state envelope, identical to the provided template apart from App identity.
function stateSchema(template) {
  const s = JSON.parse(JSON.stringify(template));
  s.properties.package_version = { const: VERSION };
  s.properties.core_api_version = { const: CORE_API };
  s.properties.app_id = { const: APP };
  return s;
}

module.exports = {
  APP, VERSION, CORE_API, SEVERITY, CATEGORY, URGENCY, CERTAINTY, SKY, VARIABLE, UNIT, NOTICE_KIND, EVENTS,
  seed, events, toolsJson, stateSchema,
};
