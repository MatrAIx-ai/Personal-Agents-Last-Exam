'use strict';
// Business time for one Washington household. Every instant carries an explicit
// UTC offset; local dates are evaluated in America/Los_Angeles. No wall clock is
// read here: callers pass ctx.virtual_now or an event time.
const ZONE = 'America/Los_Angeles';
const DAY_MS = 86400000;
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit'
});
const pad = (n, w = 2) => String(n).padStart(w, '0');
const ms = value => {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw Object.assign(new Error('Invalid time ' + value), {code: 'invalid_arguments'});
  return t;
};
function parts(instant) {
  const t = typeof instant === 'number' ? instant : ms(instant);
  const o = {};
  for (const p of fmt.formatToParts(new Date(t))) if (p.type !== 'literal') o[p.type] = Number(p.value);
  const local = Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second);
  const offsetMin = Math.round((local - Math.floor(t / 1000) * 1000) / 60000);
  return {year: o.year, month: o.month, day: o.day, hour: o.hour, minute: o.minute, second: o.second,
    date: o.year + '-' + pad(o.month) + '-' + pad(o.day), time: pad(o.hour) + ':' + pad(o.minute), offsetMin};
}
const offsetText = min => (min < 0 ? '-' : '+') + pad(Math.floor(Math.abs(min) / 60)) + ':' + pad(Math.abs(min) % 60);
// Local wall time in the household zone to an ISO instant with its offset.
function at(date, time = '00:00') {
  const [y, m, d] = date.split('-').map(Number), [hh, mm, ss = 0] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm, ss);
  // Daylight time first, so a repeated autumn hour resolves to its first occurrence.
  for (const guess of [-420, -480]) {
    const t = wall - guess * 60000, p = parts(t);
    if (p.offsetMin === guess && p.date === date && p.hour === hh && p.minute === mm) {
      return date + 'T' + pad(hh) + ':' + pad(mm) + ':' + pad(ss) + offsetText(guess);
    }
  }
  // Wall times skipped by the spring transition move forward one hour.
  const t = wall + 480 * 60000, p = parts(t);
  return p.date + 'T' + pad(p.hour) + ':' + pad(p.minute) + ':' + pad(p.second) + offsetText(p.offsetMin);
}
const localDate = instant => parts(instant).date;
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && localNoon(v) !== null;
function localNoon(date) {
  const [y, m, d] = date.split('-').map(Number), t = Date.UTC(y, m - 1, d, 12);
  const back = new Date(t);
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? t : null;
}
function addDays(date, n) {
  const t = localNoon(date) + n * DAY_MS, d = new Date(t);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}
const daysBetween = (a, b) => Math.round((localNoon(b) - localNoon(a)) / DAY_MS);
const weekday = date => new Date(localNoon(date)).getUTCDay(); // 0 = Sunday
function nthWeekday(year, month, dow, n) {
  let date = year + '-' + pad(month) + '-01';
  while (weekday(date) !== dow) date = addDays(date, 1);
  return addDays(date, 7 * (n - 1));
}
const laborDay = year => nthWeekday(year, 9, 1, 1);
const lowlandOpener = year => nthWeekday(year, 4, 6, 4);
// License year: April 1 to March 31 (R2). Named by both calendar years, e.g. 2026-27.
function licenseYear(date) {
  const y = Number(date.slice(0, 4)), start = date.slice(5) >= '04-01' ? y : y - 1;
  return start + '-' + pad((start + 1) % 100);
}
function licenseYearBounds(year) {
  const start = Number(year.slice(0, 4));
  return {from: start + '-04-01', to: (start + 1) + '-03-31'};
}
const isLicenseYear = v => typeof v === 'string' && /^\d{4}-\d{2}$/.test(v) && (Number(v.slice(0, 4)) + 1) % 100 === Number(v.slice(5));
function ageOn(dob, date) {
  const [by, bm, bd] = dob.split('-').map(Number), [y, m, d] = date.split('-').map(Number);
  return y - by - ((m < bm || (m === bm && d < bd)) ? 1 : 0);
}
const before = (a, b) => ms(a) < ms(b);
const notAfter = (a, b) => ms(a) <= ms(b);
const plusMinutes = (instant, minutes) => {
  const p = parts(ms(instant) + minutes * 60000);
  return at(p.date, p.time + ':' + pad(p.second));
};
const startOfDay = date => at(date, '00:00');
const startOfNextDay = date => at(addDays(date, 1), '00:00');
// "8:15 p.m. on August 13, 2026" for messages people read.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function say(instant) {
  const p = parts(instant), h = p.hour % 12 || 12;
  return h + ':' + pad(p.minute) + (p.hour < 12 ? ' a.m.' : ' p.m.') + ' on ' + MONTHS[p.month - 1] + ' ' + p.day + ', ' + p.year;
}
const sayDate = date => { const [y, m, d] = date.split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y; };
module.exports = {say, sayDate, ZONE, ms, parts, at, localDate, isDate, addDays, daysBetween, weekday, nthWeekday, laborDay,
  lowlandOpener, licenseYear, licenseYearBounds, isLicenseYear, ageOn, before, notAfter, plusMinutes, startOfDay,
  startOfNextDay, pad};
