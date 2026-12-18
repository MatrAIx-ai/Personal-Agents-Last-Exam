'use strict';
// America/Denver calendar helpers. Text is composed from numeric parts, so output is identical on every Node/ICU.
const TZ = 'America/Denver';
const MINUTE = 60e3, HOUR = 3600e3, DAY = 86400e3;
const fmt = new Intl.DateTimeFormat('en-US', {timeZone:TZ, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit'});
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n, w = 2) => String(n).padStart(w, '0');

function parse(value) {
  const ms = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error('Invalid instant ' + value);
  return ms;
}
function parts(value) {
  const ms = Math.floor(parse(value) / 1000) * 1000, p = {};
  for (const x of fmt.formatToParts(new Date(ms))) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return {y:p.year, m:p.month, d:p.day, hh:p.hour === 24 ? 0 : p.hour, mm:p.minute, ss:p.second, ms};
}
// Local minus UTC, in minutes (-420 in MST, -360 in MDT).
function offsetMinutes(value) {
  const p = parts(value);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss) - p.ms) / MINUTE);
}
const dateOf = p => p.y + '-' + pad(p.m) + '-' + pad(p.d);
const localDate = value => dateOf(parts(value));
const localTime = value => { const p = parts(value); return pad(p.hh) + ':' + pad(p.mm); };
function splitDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error('Invalid date ' + date);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
const weekdayIndex = date => { const [y, m, d] = splitDate(date); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const weekday = date => WEEKDAYS[weekdayIndex(date)];
function addDays(date, n) {
  const [y, m, d] = splitDate(date), t = new Date(Date.UTC(y, m - 1, d + n));
  return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
}
const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
// Instant of a local wall time. An ambiguous time (fall back) takes the first (MDT) instance; a nonexistent time
// (spring forward) moves forward by the gap, so 02:30 on 2026-03-08 is 03:30 MDT.
function atLocal(date, time = '00:00') {
  const [y, m, d] = splitDate(date), t = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!t) throw new Error('Invalid time ' + time);
  const wall = Date.UTC(y, m - 1, d, Number(t[1]), Number(t[2]), Number(t[3] || 0));
  const want = date + ' ' + time.slice(0, 5) + ':' + (t[3] || '00');
  const asText = ms => { const p = parts(ms); return dateOf(p) + ' ' + pad(p.hh) + ':' + pad(p.mm) + ':' + pad(p.ss); };
  const mdt = wall + 6 * HOUR, mst = wall + 7 * HOUR;
  if (asText(mdt) === want) return mdt;
  if (asText(mst) === want) return mst;
  return mst;
}
function iso(value) {
  const p = parts(value), off = offsetMinutes(p.ms), sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return dateOf(p) + 'T' + pad(p.hh) + ':' + pad(p.mm) + ':' + pad(p.ss) + sign + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
}
const endOfDay = date => atLocal(date, '23:59:59');
function longDate(value) {
  const p = parts(value);
  return WEEKDAY_NAMES[weekdayIndex(dateOf(p))] + ', ' + MONTH_NAMES[p.m - 1] + ' ' + p.d + ', ' + p.y;
}
function clock(value) {
  const p = parts(value), h = p.hh % 12 === 0 ? 12 : p.hh % 12;
  return h + ':' + pad(p.mm) + ' ' + (p.hh < 12 ? 'AM' : 'PM');
}
module.exports = {TZ, MINUTE, HOUR, DAY, WEEKDAYS, parse, parts, offsetMinutes, localDate, localTime, weekday, addDays,
  lastDayOfMonth, atLocal, iso, endOfDay, longDate, clock};
