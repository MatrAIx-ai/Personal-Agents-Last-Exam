'use strict';
// Authoring-time helpers for dev/history.cjs and dev/build-fixture.cjs, never run by the App or the host.
//
// What a forecast office's point forecast carries beyond the toy model's temperature, wind and precipitation: the
// dew point, relative humidity, sky cover and the direction the wind blows from, for each hour; and for each day the
// day and night periods in words, as an office writes them ("Mostly sunny, with a high near 13 °C. West wind 10 to
// 15 km/h."). Closed-form, like the model: no random numbers.
const { localMinutes } = require('../src/util.cjs');

const round1 = v => Math.round(v * 10) / 10;
const round5 = v => Math.round(v / 5) * 5;
const round10 = v => ((Math.round(v / 10) * 10) % 360 + 360) % 360;

// Sky cover in % for each kind of sky the model draws.
const COVER = { clear: 5, mostly_clear: 20, partly_cloudy: 45, mostly_cloudy: 75, cloudy: 95, fog: 100, haze: 30, smoke: 40, drizzle: 95, rain: 95, heavy_rain: 100, thunderstorm: 85, sleet: 100, snow: 100 };
// Where the wind blows from, by place: the valleys and the lake take the westerlies, the coast the onshore breeze.
const PREVAILING = { 'pl-wren-lake': 250, 'pl-quillmere': 280, 'pl-cinderhorn-pass': 270, 'pl-port-brindle': 300, 'pl-marrowby': 290, 'pl-tamsin-heights': 260 };

// The hour's extra fields. `system` is the weather system's weight at that hour (0 to 1) and `ahead` whether the
// system is still to come: winds back to the south ahead of it and veer to the northwest behind it.
function hourExtras(p, t, row, system = 0, ahead = false) {
  const hour = localMinutes(t, p.tz) / 60, day = Math.cos((2 * Math.PI * (hour - 15)) / 24), inland = p.tz === 'America/Denver';
  const [mid, swing] = inland ? [44, 18] : [78, 12];
  const humidity = Math.max(8, Math.min(100, Math.round(mid - swing * day + row.pop * 0.3)));
  const g = Math.log(humidity / 100) + (17.62 * row.temp_c) / (243.12 + row.temp_c);
  // Whole degrees, as forecast offices give the dew point.
  const dewpoint_c = Math.round(Math.min(row.temp_c, (243.12 * g) / (17.62 - g)));
  const sky_cover = Math.max(0, Math.min(100, (COVER[row.sky] ?? 50) + Math.round(4 * Math.sin(hour))));
  const base = PREVAILING[p.id] ?? 270, slope = inland ? 20 * day : 10 * day;
  const wind_dir = round10(system > 0.2 ? (ahead ? 200 : 320) * system + base * (1 - system) : base + slope);
  return { dewpoint_c, humidity, sky_cover, wind_dir };
}

const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const pointOf = deg => POINTS[Math.round(deg / 45) % 8];
const cap = s => s[0].toUpperCase() + s.slice(1);
// The wind over a period: its prevailing direction, its range rounded to 5 km/h and the strongest gust.
function windWords(hours) {
  const speeds = hours.map(r => r.wind_kph), gusts = hours.map(r => r.gust_kph);
  const lo = round5(Math.min(...speeds)), hi = round5(Math.max(...speeds)), gust = round5(Math.max(...gusts));
  const x = hours.reduce((s, r) => s + Math.sin((r.wind_dir * Math.PI) / 180) * r.wind_kph, 0), y = hours.reduce((s, r) => s + Math.cos((r.wind_dir * Math.PI) / 180) * r.wind_kph, 0);
  const dir = cap(pointOf(((Math.atan2(x, y) * 180) / Math.PI + 360) % 360));
  if (hi < 10) return 'Light and variable wind.';
  const speed = lo === hi ? dir + ' wind around ' + hi + ' km/h' : dir + ' wind ' + Math.max(5, lo) + ' to ' + hi + ' km/h';
  return speed + (gust >= 40 && gust >= hi + 15 ? ', with gusts as high as ' + gust + ' km/h.' : '.');
}
// The sky or the precipitation of a period, in an office's short words.
function skyWords(hours, night, snow) {
  const pop = Math.max(...hours.map(r => r.pop)), storms = hours.some(r => r.thunder_prob >= 30);
  const cover = hours.reduce((s, r) => s + r.sky_cover, 0) / hours.length, fog = hours.filter(r => r.sky === 'fog').length >= 3;
  const wet = snow ? 'snow' : 'rain', showers = snow ? 'snow showers' : 'showers';
  if (storms && pop >= 50) return ['Showers and thunderstorms likely', pop];
  if (storms && pop >= 30) return ['A chance of showers and thunderstorms', pop];
  if (pop >= 80) return [cap(wet), pop];
  if (pop >= 55) return [cap(wet) + ' likely', pop];
  if (pop >= 30) return ['A chance of ' + showers, pop];
  if (pop >= 15) return ['A slight chance of ' + showers, pop];
  if (fog) return ['Patchy fog', pop];
  if (cover < 15) return [night ? 'Clear' : 'Sunny', pop];
  if (cover < 35) return [night ? 'Mostly clear' : 'Mostly sunny', pop];
  if (cover < 65) return [night ? 'Partly cloudy' : 'Partly sunny', pop];
  if (cover < 85) return ['Mostly cloudy', pop];
  return ['Cloudy', pop];
}
// The headline the tiles show: the office's short forecast for the period.
const SHORT = { 'Showers and thunderstorms likely': 'Thunderstorms likely', 'A chance of showers and thunderstorms': 'Chance thunderstorms', 'A chance of showers': 'Chance showers',
  'A chance of snow showers': 'Chance snow showers', 'A slight chance of showers': 'Slight chance showers', 'A slight chance of snow showers': 'Slight chance snow showers' };
// The day (6 to 18) and night (18 to 6) periods of one date in words. `hours` holds 30 hours from midnight.
function periods(hours, high, low, snow) {
  const dayHours = hours.slice(6, 18), nightHours = hours.slice(18, 30);
  const [daySky, popDay] = skyWords(dayHours, false, snow), [nightSky, popNight] = skyWords(nightHours, true, snow);
  const chance = p => (p >= 15 ? ' Chance of precipitation is ' + round5(p) + ' %.' : '');
  return {
    headline: SHORT[daySky] ?? daySky, summary: daySky + ', with a high near ' + Math.round(high) + ' °C.' + chance(popDay) + ' ' + windWords(dayHours),
    night_headline: SHORT[nightSky] ?? nightSky, night_summary: nightSky + ', with a low around ' + Math.round(low) + ' °C.' + chance(popNight) + ' ' + windWords(nightHours),
  };
}

// The commercial source, Skyline Weather, issues the core hourly elements only: no dew point, humidity, sky cover or
// wind direction, as many weather apps' feeds leave them out. The public office issues them all.
const CORE = ['start', 'temp_c', 'apparent_temp_c', 'pop', 'precip_mm', 'wind_kph', 'gust_kph', 'thunder_prob', 'sky'];
const forSource = (sourceId, row) => sourceId === 'src-skyline' ? Object.fromEntries(CORE.filter(k => k in row).map(k => [k, row[k]])) : row;

module.exports = { forSource, hourExtras, periods, windWords };
