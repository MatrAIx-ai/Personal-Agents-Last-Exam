'use strict';
// Authoring-time reader of the National Digital Forecast Database's grid at the forecast points, used by dev/national.cjs;
// never run by the App or the host.
//
// The weather service publishes its digital forecast as GRIB2 files, one per element: temperature, dew point, humidity,
// sky cover, wind, gust and weather for every hour of the first day and a half and every third hour after it, the chance
// of precipitation for twelve hours and the amount of liquid for six. NOAA keeps every file (noaa-ndfd-pds, a public archive on
// Amazon S3). The contributor's browser read the files in effect at each seed's clock (the 2.5 kilometer grid of the
// conterminous states, days 1 to 3) and kept the value of the grid cell under each forecast point: r9/ndfd/CLOCK.json.
// A file stores whole degrees Fahrenheit as tenths of a kelvin and whole knots as tenths of a meter a second; they are
// written here as the whole numbers they were. The weather service's own hourly graph and table print these same values:
// at the clock of 30 December 2026 all of them were compared (evidence/data/grid-check.md).
const { isoAt } = require('../src/util.cjs');
const { toTable } = require('../src/rows.cjs');
const HOUR = 3600000;

// The weather element: each grid value numbers a string of the file's own table, "Chc:RW:-:<NoVis>:^SChc:T:<NoInten>:…",
// the kinds of weather with their coverage. They become the letters the forecast matrices print for them.
const COVER = { SChc: 'S', Iso: 'IS', Chc: 'C', Sct: 'SC', Lkly: 'L', Num: 'NM', Def: 'D', Wide: 'WD', Ocnl: 'O', Patchy: 'PA', Areas: 'AR', Brf: 'BR', Frq: 'FQ', Inter: 'IN', Pds: 'PD' };
const KIND = { R: 'rain', RW: 'rain_showers', L: 'drizzle', ZL: 'freezing_drizzle', ZR: 'freezing_rain', IP: 'sleet', S: 'snow', SW: 'snow_showers', IC: 'snow', T: 'tstms' };
// Obstructions to vision, with the matrices' letters: patchy fog PF, areas of fog AF, widespread fog F, and so on.
const OBVIS = { F: 'F', FR: 'FR', ZF: 'ZF', ZY: 'ZY', H: 'H', K: 'K', BD: 'BD', BN: 'BN', BS: 'BS', IF: 'IF', VA: 'VA', WP: 'WP' };
function weather(words) {
  const wx = {};
  if (!words || words.startsWith('<NoCov>:<NoWx>')) return wx;
  for (const part of words.split('^')) {
    const [cover, type] = part.split(':'), letter = COVER[cover];
    if (!letter) continue;
    if (KIND[type]) wx[KIND[type]] ??= letter;
    else if (OBVIS[type]) wx.obvis ??= (letter === 'PA' ? 'P' : letter === 'AR' ? 'A' : '') + OBVIS[type];
  }
  return wx;
}
// The table of strings of a weather file (the "local use" section of its GRIB2 message): a count of letters, their size
// in bits, and the letters, a zero byte after each string.
function strings(section) {
  const b = Buffer.from(section, 'base64'), n = b.readUInt32BE(8), bits = b[18], out = [''];
  let acc = 0, have = 0, at = 20;
  for (let i = 0; i < n; i++) {
    while (have < bits) { acc = ((acc << 8) | b[at++]) & 0xffffff; have += 8; }
    have -= bits;
    const c = (acc >> have) & ((1 << bits) - 1);
    if (c) out[out.length - 1] += String.fromCharCode(c); else out.push('');
  }
  return out;
}
const fahrenheit = k => Math.round(k * 9 / 5 - 459.67), knots = v => Math.round(v * 1.9438445);
// weather.gov's graph and table leave a gust below 16 knots blank at most offices; such a gust is left out here too, so
// that an hour with no gust reads the same on every page and in every tool.
const GUST = 16;

// The hours at one point: raw is the page of one clock ({ files: { element: { key, ref, rows: [{ ft, end, v, s2 }] } } }),
// k the point's place in it.
function hoursAt(raw, k, tz) {
  const f = raw.files, at = new Map(), row = t => at.get(t) ?? at.set(t, {}).get(t);
  const each = (el, put) => { for (const r of f[el]?.rows ?? []) if (r.v[k] !== null && r.v[k] !== undefined) put(row(f[el].ref + r.ft * HOUR), r.v[k], r); };
  each('temp', (o, v) => { o.temp_f = fahrenheit(v); });
  each('td', (o, v) => { o.dewpoint_f = fahrenheit(v); });
  each('rhm', (o, v) => { o.humidity = Math.min(100, Math.round(v)); });
  each('sky', (o, v) => { o.sky_cover = Math.max(0, Math.min(100, Math.round(v))); });
  each('wdir', (o, v) => { o.wind_dir = Math.round(v) % 360 || 360; });
  each('wspd', (o, v) => { o.wind_kt = knots(v); });
  each('wgust', (o, v) => { if (knots(v) >= GUST) o.gust_kt = knots(v); });
  each('apt', (o, v) => { const feels = fahrenheit(v), t = o.temp_f; if (t === undefined) return; if (t <= 50) o.wind_chill_f = Math.min(t, feels); else if (t >= 80) o.heat_index_f = Math.max(t, feels); });
  const tables = new Map();
  each('wx', (o, v, r) => { if (!tables.has(r)) tables.set(r, strings(r.s2)); const wx = weather(tables.get(r)[v]); if (Object.keys(wx).length) o.wx = wx; });
  // A chance of precipitation belongs to the hours of the twelve it covers, an amount to those of its six; the hour that
  // starts where one period ends and the next begins belongs to the next, as in weather.gov's graph and table.
  const spans = (el, hours, scale) => (f[el]?.rows ?? []).filter(r => r.v[k] !== null).map(r => ({ from: r.end - hours * HOUR, to: r.end, v: scale(r.v[k]) }));
  const pop = spans('pop12', 12, v => Math.round(v)), qpf = spans('qpf', 6, v => Math.round(v / 25.4 * 100) / 100);
  const covering = (list, t) => list.find(x => t >= x.from && t < x.to);
  const rows = [];
  for (const [t, o] of [...at].sort((a, b) => a[0] - b[0])) {
    if (o.temp_f === undefined || o.sky_cover === undefined) continue;
    const p = covering(pop, t), q = covering(qpf, t), { wx, wind_dir, ...rest } = o;
    const out = { start: isoAt(t, tz), ...rest, ...(wind_dir !== undefined && o.wind_kt ? { wind_dir } : {}) };
    if (p) Object.assign(out, { pop: p.v, pop_hours: 12 });
    if (q) Object.assign(out, { precip_in: q.v, precip_hours: 6 });
    if (wx) out.wx = wx;
    rows.push(out);
  }
  return rows;
}
// A clock's issuance at one point: the grid as the newest of its files was sent.
function issuance(raw, k, place, id) {
  const hourly = hoursAt(raw, k, place.timezone);
  if (!hourly.length) return null;
  const sent = Math.max(...Object.values(raw.files).map(f => Date.parse(f.sent))), has = c => hourly.some(r => r[c] !== undefined);
  const elements = [['temp', 'temp_f'], ['dewpoint', 'dewpoint_f'], ['humidity', 'humidity'], ['wind', 'wind_kt'], ['pop', 'pop'], ['precip', 'precip_in'], ['sky', 'sky_cover']].filter(([, c]) => has(c)).map(([e]) => e);
  return {
    id: id(sent), source_id: 'ndfd', place_id: place.id, issued_at: isoAt(sent, place.timezone),
    products: [{ id: 'NDFD CONUS 2.5 km ' + new Date(sent).toISOString().slice(0, 16).replace('T', ' ') + 'Z', title: 'National Digital Forecast Database, 2.5 km grid', issued_at: isoAt(sent, place.timezone), issuer: 'National Weather Service' }],
    elements: [...elements, 'gust'], hours: toTable(hourly), daily: [],
  };
}
module.exports = { issuance, hoursAt, weather, strings, GUST };
