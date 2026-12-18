'use strict';
// Stored values keep the unit their source published them in, named by the field's suffix
// (temp_f or temp_c, wind_mph, wind_kt or wind_kph, precip_in or precip_mm). Results are
// converted to the account's units and name them; a value already in the account's unit is
// returned exactly as stored. Thresholds are compared on unrounded converted values.

const UNIT_NAMES = {
  metric: { temperature: 'C', wind: 'km/h', precipitation: 'mm' },
  us: { temperature: 'F', wind: 'mph', precipitation: 'in' },
};
// The stored fields of each quantity, by the unit their suffix names.
const FIELDS = {
  temp: { kind: 'temperature', fields: { temp_c: 'C', temp_f: 'F' } },
  apparent_temp: { kind: 'temperature', fields: { apparent_temp_c: 'C', apparent_temp_f: 'F' } },
  dewpoint: { kind: 'temperature', fields: { dewpoint_c: 'C', dewpoint_f: 'F' } },
  wind_chill: { kind: 'temperature', fields: { wind_chill_f: 'F', wind_chill_c: 'C' } },
  heat_index: { kind: 'temperature', fields: { heat_index_f: 'F', heat_index_c: 'C' } },
  high: { kind: 'temperature', fields: { high_c: 'C', high_f: 'F' } },
  low: { kind: 'temperature', fields: { low_c: 'C', low_f: 'F' } },
  max_6h: { kind: 'temperature', fields: { max_6h_c: 'C', max_6h_f: 'F' } },
  min_6h: { kind: 'temperature', fields: { min_6h_c: 'C', min_6h_f: 'F' } },
  wind: { kind: 'wind', fields: { wind_kph: 'km/h', wind_mph: 'mph', wind_kt: 'kt' } },
  gust: { kind: 'wind', fields: { gust_kph: 'km/h', gust_mph: 'mph', gust_kt: 'kt' } },
  precip: { kind: 'precipitation', fields: { precip_mm: 'mm', precip_in: 'in' } },
  precip_3h: { kind: 'precipitation', fields: { precip_3h_mm: 'mm', precip_3h_in: 'in' } },
  precip_6h: { kind: 'precipitation', fields: { precip_6h_mm: 'mm', precip_6h_in: 'in' } },
};
const TO_BASE = { C: v => v, F: v => (v - 32) * 5 / 9, 'km/h': v => v, mph: v => v * 1.609344, kt: v => v * 1.852, mm: v => v, in: v => v * 25.4 };
const FROM_BASE = { C: v => v, F: v => v * 9 / 5 + 32, 'km/h': v => v, mph: v => v / 1.609344, kt: v => v / 1.852, mm: v => v, in: v => v / 25.4 };
const convertUnit = (value, from, to) => (from === to ? value : FROM_BASE[to](TO_BASE[from](value)));
const DECIMALS = { C: 1, F: 1, 'km/h': 1, mph: 1, kt: 1, mm: 1, in: 2 };
const round = (value, decimals) => { const f = 10 ** decimals; return Math.round((value + Number.EPSILON) * f) / f; };

// The stored value of a quantity in a row and the unit it was stored in, or null.
function stored(row, quantity) {
  for (const [field, unit] of Object.entries(FIELDS[quantity].fields)) if (row[field] !== undefined && row[field] !== null) return { value: row[field], unit };
  return null;
}
const has = (row, quantity) => stored(row, quantity) !== null;
// The value of a quantity in a row for display in the account's units: exactly as stored when
// the units agree, otherwise converted and rounded. undefined when the row has none.
function shownOf(row, quantity, units) {
  const s = stored(row, quantity);
  if (!s) return undefined;
  const unit = UNIT_NAMES[units][FIELDS[quantity].kind];
  return s.unit === unit ? s.value : round(convertUnit(s.value, s.unit, unit), DECIMALS[unit]);
}
// The value of a quantity in a given unit, unrounded (for thresholds). null when the row has none.
function valueIn(row, quantity, unit) {
  const s = stored(row, quantity);
  return s ? convertUnit(s.value, s.unit, unit) : null;
}

// Watch condition variables: stored quantity, quantity kind and the units a threshold may use.
// `none` is the value a row's missing entry stands for when the issuance forecasts that element
// (a blank gust cell is no gust); otherwise a missing entry leaves the hour unevaluated.
const VARIABLES = {
  pop: { quantity: 'pop', kind: 'percent', units: ['%'], element: 'pop' },
  thunder_prob: { quantity: 'thunder_prob', kind: 'percent', units: ['%'], element: 'thunder' },
  precip: { quantity: 'precip', kind: 'precipitation', units: ['mm', 'in'], element: 'precip' },
  wind_gust: { quantity: 'gust', kind: 'wind', units: ['km/h', 'mph'], element: 'gust', none: true },
  wind_speed: { quantity: 'wind', kind: 'wind', units: ['km/h', 'mph'], element: 'wind' },
  temp: { quantity: 'temp', kind: 'temperature', units: ['C', 'F'], element: 'temp' },
  apparent_temp: { quantity: 'apparent_temp', kind: 'temperature', units: ['C', 'F'], element: 'apparent_temp' },
  aqi: { quantity: 'aqi', kind: 'index', units: ['index'] },
};
// A row's value of a watch variable in the threshold's unit, unrounded; null when the row has none.
function variableValue(row, variable, unit) {
  const q = VARIABLES[variable].quantity;
  if (q === 'pop' || q === 'thunder_prob') return row[q] ?? null;
  return valueIn(row, q, unit);
}
// Unit a threshold gets when the caller names none: the account's unit for that quantity.
function defaultUnit(variable, units) {
  const v = VARIABLES[variable];
  return v.units.length === 1 ? v.units[0] : UNIT_NAMES[units][v.kind];
}
const meets = (op, value, threshold) => (op === 'lte' ? value <= threshold : value >= threshold);

const AQI_BANDS = [[50, 'Good'], [100, 'Moderate'], [150, 'Unhealthy for Sensitive Groups'], [200, 'Unhealthy'], [300, 'Very Unhealthy'], [500, 'Hazardous']];
const aqiCategory = aqi => AQI_BANDS.find(([max]) => aqi <= max)[1];

const SEVERITY = ['minor', 'moderate', 'severe', 'extreme'];
const CATEGORY = ['flood', 'storm', 'winter', 'wind', 'temperature', 'fire', 'air_quality', 'other'];
const severityRank = s => SEVERITY.indexOf(s);

module.exports = {
  UNIT_NAMES, FIELDS, convertUnit, round, stored, has, shownOf, valueIn, VARIABLES, variableValue, defaultUnit, meets, aqiCategory, SEVERITY, CATEGORY, severityRank,
};
