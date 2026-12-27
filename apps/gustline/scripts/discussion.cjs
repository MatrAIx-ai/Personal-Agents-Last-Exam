'use strict';
// Forecast wording derived from an issuance's own numbers, so the text never disagrees with the values:
//   - `day_text` / `night_text` for each daily period (the words of a detailed forecast; the page adds the
//     high or low in the reader's units);
//   - a forecast discussion product: key messages, then a discussion of the next days, signed by the issuer.
// Nothing here draws random numbers, so adding it does not move any other generated value.
const {render} = require('../src/time.cjs');
const {PROVIDERS} = require('../src/catalog.cjs');

const hourOf = h => +h.start.slice(11, 13);
const max = (list, k) => Math.max(...list.map(h => h[k] ?? 0));
const mean = (list, k) => list.reduce((a, h) => a + (h[k] ?? 0), 0) / list.length;
const DIRS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const dirName = deg => DIRS[Math.round(((deg % 360) + 360) % 360 / 45) % 8];

// Sky and weather words for a set of hours, the way a forecaster states them.
function sky(list, night) {
  const pop = max(list, 'precip_prob_pct'), cold = mean(list, 'temp_c') <= 1, thunder = max(list, 'thunder_prob_pct'), cloud = mean(list, 'cloud_pct');
  if (pop >= 60) return thunder >= 30 ? 'Showers and thunderstorms likely' : cold ? 'Snow likely' : 'Rain likely';
  if (pop >= 30) return thunder >= 20 ? 'A chance of showers and thunderstorms' : cold ? 'A chance of snow' : 'A chance of showers';
  if (cloud >= 75) return night ? 'Cloudy' : 'Mostly cloudy';
  if (cloud >= 45) return night ? 'Mostly cloudy' : 'Partly sunny';
  if (cloud >= 20) return night ? 'Partly cloudy' : 'Mostly sunny';
  return night ? 'Clear' : 'Sunny';
}
function wind(list) {
  const w = mean(list, 'wind_kph'), g = max(list, 'gust_kph'), dir = dirName(mean(list, 'wind_dir_deg'));
  if (w < 6) return g >= 30 ? 'Light wind, with occasional gusts.' : 'Light and variable wind.';
  const breezy = w >= 25 ? 'Windy, with a' : w >= 15 ? 'Breezy, with a' : 'A';
  return `${breezy} ${dir} wind${g >= 40 ? ', gusting at times' : ''}.`;
}
function periodText(list, night) {
  if (!list.length) return null;
  const pop = max(list, 'precip_prob_pct');
  const chance = pop >= 20 ? ` Chance of precipitation is ${Math.round(pop / 10) * 10}%.` : '';
  return `${sky(list, night)}. ${wind(list)}${chance}`;
}

// Fills day_text and night_text for daily periods that do not have them, from the issuance's hours.
function describeDays(issuance, tz) {
  for (const d of issuance.daily) {
    const day = issuance.hourly.filter(h => h.start.slice(0, 10) === d.date && hourOf(h) >= 6 && hourOf(h) < 18);
    const night = issuance.hourly.filter(h => (h.start.slice(0, 10) === d.date && hourOf(h) >= 18) ||
      (render(Date.parse(h.start) - 6 * 3600e3, tz).slice(0, 10) === d.date && hourOf(h) < 6));
    if (!d.day_text && day.length) d.day_text = periodText(day, false);
    if (!d.night_text && night.length) d.night_text = periodText(night, true);
  }
}

const stamp = (iso, tz) => new Date(iso).toLocaleString('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit', weekday: 'short',
  month: 'short', day: 'numeric', year: 'numeric', timeZoneName: 'short'}).replace(/,/g, '');
const listOf = a => (a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const dayName = (date, tz) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {weekday: 'long', timeZone: 'UTC'});

// A forecast discussion in the familiar sections. `zone` is the zone record; `tz` its time zone.
function discussion(issuance, zone, tz) {
  const by = PROVIDERS[issuance.provider].name, hours = issuance.hourly;
  const days = issuance.daily.length ? issuance.daily : [...new Set(hours.map(h => h.start.slice(0, 10)))].map(date => {
    const list = hours.filter(h => h.start.slice(0, 10) === date);
    return {date, high_c: max(list, 'temp_c'), low_c: Math.min(...list.map(h => h.temp_c)), precip_prob_pct: max(list, 'precip_prob_pct')};
  });
  const wet = days.filter(d => d.precip_prob_pct >= 40), gustMax = max(hours, 'gust_kph'), hi = Math.max(...days.map(d => d.high_c)), lo = Math.min(...days.map(d => d.low_c));
  const key = [];
  if (wet.length) key.push(`Precipitation is most likely ${listOf(wet.map(d => dayName(d.date, tz)))}; plan for wet roads.`);
  else key.push('Dry weather continues through the period.');
  if (gustMax >= 50) key.push(`Gusty wind, with gusts up to ${Math.round(gustMax)} km/h in exposed areas.`);
  if (lo <= 0) key.push('Freezing temperatures overnight; protect pipes and sensitive plants.');
  else if (hi >= 35) key.push('Hot afternoons; limit strenuous activity in the heat of the day.');
  const lines = days.map(d => `${dayName(d.date, tz)}: highs near ${Math.round(d.high_c)} C, lows near ${Math.round(d.low_c)} C` +
    (d.precip_prob_pct >= 20 ? `, chance of precipitation ${d.precip_prob_pct}%.` : '.'));
  const trend = days.length > 1 ? (days[days.length - 1].high_c - days[0].high_c >= 3 ? 'A warming trend follows as high pressure builds.'
    : days[0].high_c - days[days.length - 1].high_c >= 3 ? 'Cooler air arrives toward the end of the period.' : 'Little day-to-day change in temperature is expected.') : '';
  const wrap = s => s.replace(/(.{1,66})(\s+|$)/g, '$1\n').trimEnd();
  const text = [`Forecast Discussion`, `${by}, ${zone.name}`, stamp(issuance.issued_at, tz), '',
    '.KEY MESSAGES...', '', ...key.map(k => wrap(' - ' + k).replace(/\n/g, '\n   ')), '', '&&', '',
    '.DISCUSSION...', '', wrap(`${sky(hours.slice(0, 12), false)} to start the period. ${trend}`.trim()), '', ...lines.map(wrap), '', '&&', '', '$$'].join('\n');
  return {kind: 'discussion', text};
}

// Adds the wording to one issuance in place (idempotent).
function enrich(issuance, zones) {
  const zone = zones.find(z => z.zone_id === issuance.zone_id);
  if (!zone) return issuance;
  describeDays(issuance, zone.time_zone);
  issuance.products = issuance.products || [];
  if (!issuance.products.some(p => p.kind === 'discussion')) issuance.products.push(discussion(issuance, zone, zone.time_zone));
  return issuance;
}

module.exports = {enrich, periodText, discussion};
