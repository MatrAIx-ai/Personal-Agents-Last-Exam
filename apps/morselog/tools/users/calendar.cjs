'use strict';
// Where and when the synthetic users live: the ten cities with their time zones, holidays and observances by date, and the sun
// (Ramadan's meals follow it). Local wall-clock times are written with the offset their zone has at that moment.
const {addDays, daysBetween} = require('../../src/common.cjs');

const CITIES = {
  nyc: {name: 'New York City', dir: 'new-york-city', tz: 'America/New_York', lat: 40.71, lon: -74.01, hot: [6, 9], cold: [11, 3]},
  la: {name: 'Los Angeles', dir: 'los-angeles', tz: 'America/Los_Angeles', lat: 34.05, lon: -118.24, hot: [7, 10], cold: [12, 2]},
  chi: {name: 'Chicago', dir: 'chicago', tz: 'America/Chicago', lat: 41.88, lon: -87.63, hot: [6, 8], cold: [11, 4]},
  hou: {name: 'Houston', dir: 'houston', tz: 'America/Chicago', lat: 29.76, lon: -95.37, hot: [5, 10], cold: [12, 2]},
  phx: {name: 'Phoenix', dir: 'phoenix', tz: 'America/Phoenix', lat: 33.45, lon: -112.07, hot: [5, 10], cold: [12, 2]},
  phl: {name: 'Philadelphia', dir: 'philadelphia', tz: 'America/New_York', lat: 39.95, lon: -75.17, hot: [6, 9], cold: [11, 3]},
  sat: {name: 'San Antonio', dir: 'san-antonio', tz: 'America/Chicago', lat: 29.42, lon: -98.49, hot: [5, 10], cold: [12, 2]},
  sd: {name: 'San Diego', dir: 'san-diego', tz: 'America/Los_Angeles', lat: 32.72, lon: -117.16, hot: [7, 10], cold: [12, 2]},
  dal: {name: 'Dallas', dir: 'dallas', tz: 'America/Chicago', lat: 32.78, lon: -96.8, hot: [5, 9], cold: [12, 2]},
  sj: {name: 'San Jose', dir: 'san-jose', tz: 'America/Los_Angeles', lat: 37.34, lon: -121.89, hot: [6, 9], cold: [12, 2]}
};

// Single days, by name. A menu line, a note or a special day may name any of them.
const HOLIDAYS = {
  new_year: ['2025-01-01', '2026-01-01'], three_kings: ['2025-01-06', '2026-01-06'], orthodox_christmas: ['2025-01-07', '2026-01-07'], pongal: ['2025-01-14', '2026-01-14'],
  mlk: ['2025-01-20', '2026-01-19'], lunar_new_year: ['2025-01-29', '2026-02-17'], super_bowl: ['2025-02-09', '2026-02-08'], valentines: ['2025-02-14', '2026-02-14'],
  mardi_gras: ['2025-03-04', '2026-02-17'], ash_wednesday: ['2025-03-05', '2026-02-18'], holi: ['2025-03-14', '2026-03-04'], purim: ['2025-03-14', '2026-03-03'], st_patrick: ['2025-03-17', '2026-03-17'],
  nowruz: ['2025-03-20', '2026-03-20'], eid_fitr: ['2025-03-30', '2026-03-20'], seder: ['2025-04-12', '2025-04-13', '2026-04-01', '2026-04-02'], good_friday: ['2025-04-18', '2026-04-03'],
  easter: ['2025-04-20', '2026-04-05'], orthodox_easter: ['2025-04-20', '2026-04-12'], cinco_de_mayo: ['2025-05-05', '2026-05-05'], mothers_day: ['2025-05-11', '2026-05-10'],
  memorial_day: ['2025-05-26', '2026-05-25'], eid_adha: ['2025-06-06', '2026-05-27'], dragon_boat: ['2025-05-31', '2026-06-19'], fathers_day: ['2025-06-15', '2026-06-21'],
  juneteenth: ['2025-06-19', '2026-06-19'], july4: ['2025-07-04', '2026-07-04'], labor_day: ['2025-09-01', '2026-09-07'], onam: ['2025-09-05', '2026-08-26'],
  ethiopian_new_year: ['2025-09-11', '2026-09-11'], rosh_hashanah: ['2025-09-22', '2025-09-23', '2026-09-11', '2026-09-12'], yom_kippur: ['2025-10-02', '2026-09-21'],
  mid_autumn: ['2025-10-06', '2026-09-25'], diwali: ['2025-10-20', '2026-11-08'], halloween: ['2025-10-31', '2026-10-31'], muertos: ['2025-11-02', '2026-11-02'],
  thanksgiving: ['2025-11-27'], guadalupe: ['2025-12-12'], nochebuena: ['2025-12-24'], christmas: ['2025-12-25'], new_years_eve: ['2025-12-31']
};
// Stretches of days that change how some people eat.
const PERIODS = {
  ramadan: [['2025-03-01', '2025-03-29'], ['2026-02-18', '2026-03-19']], lent: [['2025-03-05', '2025-04-19'], ['2026-02-18', '2026-04-04']],
  orthodox_lent: [['2025-03-03', '2025-04-19'], ['2026-02-23', '2026-04-11']], great_fast: [['2025-02-24', '2025-04-19'], ['2026-02-16', '2026-04-11']],
  passover: [['2025-04-13', '2025-04-20'], ['2026-04-02', '2026-04-09']], navratri: [['2025-09-22', '2025-10-01'], ['2026-10-11', '2026-10-19']],
  hanukkah: [['2025-12-14', '2025-12-22']], xmas_season: [['2025-12-15', '2026-01-02']], rodeo: [['2025-03-04', '2025-03-23'], ['2026-03-02', '2026-03-22']],
  fiesta: [['2025-04-24', '2025-05-04'], ['2026-04-16', '2026-04-26']], state_fair: [['2025-09-26', '2025-10-19'], ['2026-09-25', '2026-10-18']], summer_break: [['2025-06-09', '2025-08-15'], ['2026-06-08', '2026-08-14']]
};
const onDate = new Map();
for (const [name, dates] of Object.entries(HOLIDAYS)) for (const d of dates) (onDate.get(d) || onDate.set(d, []).get(d)).push(name);
const holidaysOn = date => onDate.get(date) || [];
const inPeriod = (name, date) => PERIODS[name].some(([a, b]) => date >= a && date <= b);

const dow = date => (daysBetween('1970-01-01', date) + 4) % 7;                                   // 0 = Sunday
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const inMonths = ([a, b], m) => (a <= b ? m >= a && m <= b : m >= a || m <= b);

// ---- local time ----
const formats = new Map();
function wallClock(tz, ms) {
  let f = formats.get(tz);
  if (!f) formats.set(tz, f = new Intl.DateTimeFormat('en-US', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}));
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}
const offsetText = min => (min < 0 ? '-' : '+') + String(Math.floor(Math.abs(min) / 60)).padStart(2, '0') + ':' + String(Math.abs(min) % 60).padStart(2, '0');
const offsets = new Map();
function offsetAt(tz, ms) {                      // minutes east of UTC, looked up once per zone and quarter day
  const key = tz + Math.floor(ms / 21600000);
  if (offsets.has(key)) return offsets.get(key);
  const at = t => Math.round((Date.parse(wallClock(tz, t) + ':00Z') - Math.floor(t / 60000) * 60000) / 60000);
  const start = Math.floor(ms / 21600000) * 21600000, a = at(start), b = at(start + 21599999);
  if (a === b) offsets.set(key, a);              // a quarter day in which the clocks change is never cached
  return a === b ? a : at(ms);
}
// stamp(tz, date, minutes after local midnight) -> "YYYY-MM-DDTHH:MM:00±hh:mm"; minutes may run past midnight.
function stamp(tz, date, minutes) {
  const d = addDays(date, Math.floor(minutes / 1440)), m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const wall = d + 'T' + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), utc = Date.parse(wall + ':00Z');
  let off = offsetAt(tz, utc);
  off = offsetAt(tz, utc - off * 60000);
  return wall + ':00' + offsetText(off);
}
// The same instant written in a zone.
function inZone(tz, ms) { const off = offsetAt(tz, ms); return new Date(ms + off * 60000).toISOString().slice(0, 19) + offsetText(off); }
const minutesOf = s => Number(s.slice(11, 13)) * 60 + Number(s.slice(14, 16));

// Sunrise and sunset in local minutes (the sunrise equation; good to a few minutes, which is all a diary shows).
function sun(city, date) {
  const rad = Math.PI / 180, n = daysBetween('2000-01-01', date), J = n - city.lon / 360, M = (357.5291 + .98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * rad) + .02 * Math.sin(2 * M * rad), L = (M + C + 282.9372) % 360, transit = J + .0053 * Math.sin(M * rad) - .0069 * Math.sin(2 * L * rad);
  const decl = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad)), H = Math.acos((Math.sin(-.833 * rad) - Math.sin(city.lat * rad) * Math.sin(decl)) / (Math.cos(city.lat * rad) * Math.cos(decl))) / rad;
  const local = j => { const ms = (j + .5 + 10957) * 86400000; return Math.round((ms + offsetAt(city.tz, ms) * 60000 - Date.parse(date + 'T00:00:00Z')) / 60000); };
  return {rise: local(transit - H / 360), set: local(transit + H / 360)};
}

module.exports = {CITIES, HOLIDAYS, PERIODS, DAYS, holidaysOn, inPeriod, dow, inMonths, stamp, inZone, wallClock, minutesOf, sun};
