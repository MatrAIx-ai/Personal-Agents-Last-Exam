'use strict';
// Values Gustline computes from a reported or forecast record when the source does not give them, the way
// weather.gov shows them: relative humidity from temperature and dew point (Magnus), and the feels-like
// temperature as the NWS wind chill (≤ 50 °F, wind > 3 mph) or heat index (≥ 80 °F), else the temperature.
// Records store what their source gave; these are computed on read and in rule checks, never stored.
const round1 = v => Math.round(v * 10) / 10;
const humidity = (t, td) => (typeof t !== 'number' || typeof td !== 'number' ? null
  : Math.min(100, Math.round(100 * Math.exp(17.625 * td / (243.04 + td)) / Math.exp(17.625 * t / (243.04 + t)))));
function feelsLike(tc, kph, rh) {
  if (typeof tc !== 'number') return null;
  const f = tc * 9 / 5 + 32, mph = (kph || 0) / 1.609344;
  if (f <= 50 && mph > 3) return round1(((35.74 + 0.6215 * f - 35.75 * mph ** 0.16 + 0.4275 * f * mph ** 0.16) - 32) * 5 / 9);
  if (f >= 80 && typeof rh === 'number') {
    const R = rh, hi = -42.379 + 2.04901523 * f + 10.14333127 * R - 0.22475541 * f * R - 6.83783e-3 * f * f - 5.481717e-2 * R * R
      + 1.22874e-3 * f * f * R + 8.5282e-4 * f * R * R - 1.99e-6 * f * f * R * R;
    return round1((Math.max(f, hi) - 32) * 5 / 9);
  }
  return tc;
}
// The record with humidity_pct and feels_like_c filled in when absent (a copy; the record is not changed).
function withDerived(record) {
  const out = {...record};
  if (typeof out.humidity_pct !== 'number') { const h = humidity(out.temp_c, out.dew_point_c); if (h !== null) out.humidity_pct = h; }
  if (typeof out.feels_like_c !== 'number') { const f = feelsLike(out.temp_c, out.wind_kph, out.humidity_pct); if (f !== null) out.feels_like_c = f; }
  return out;
}
module.exports = {withDerived, humidity, feelsLike};
