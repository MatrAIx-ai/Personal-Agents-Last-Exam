'use strict';
// America/Denver calendar helpers. Offsets come from Intl (the IANA rules: 2026-03-08 02:00 -> 03:00, 2026-11-01
// 02:00 -> 01:00); every text is composed from numeric parts, so output is identical on Node 18, 22 and 24 and does not
// depend on the process time zone. Dates are 'YYYY-MM-DD' local dates; instants are ms or ISO strings with an offset.
const TZ = 'America/Denver';
const MINUTE = 60e3, HOUR = 3600e3, DAY = 86400e3;
const fmt = new Intl.DateTimeFormat('en-US', {timeZone:TZ, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit'});
const WEEKDAYS = Object.freeze(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);
const WEEKDAY_NAMES = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
const MONTH_NAMES = Object.freeze(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December']);
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const TIME = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;
const pad = (n, w = 2) => String(n).padStart(w, '0');

const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function isDate(value) {
  const m = typeof value === 'string' && DATE.exec(value);
  return !!m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= lastDayOfMonth(+m[1], +m[2]);
}
function splitDate(date) {
  if (!isDate(date)) throw new Error('Invalid local date ' + date);
  return [Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))];
}
const isTime = value => {
  const m = typeof value === 'string' && TIME.exec(value);
  return !!m && +m[1] < 24 && +m[2] < 60 && (m[3] === undefined || +m[3] < 60);
};
// An instant: finite ms, or an ISO date-time with Z or an offset. A bare date or an offset-less time is refused, so a
// local date can never pass for an instant (Date.parse would read '2027-01-05' as UTC midnight, January 4 here).
function parse(value) {
  const ms = typeof value === 'number' ? value : typeof value === 'string' && INSTANT.test(value) ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms)) throw new Error('Invalid instant ' + value);
  return ms;
}
// Local minus UTC in minutes (-420 MST, -360 MDT). Denver changes offset only on whole UTC hours, so one Intl lookup
// per UTC hour is exact.
const offsets = new Map();
function offsetMinutes(value) {
  const ms = parse(value), h = Math.floor(ms / HOUR);
  let off = offsets.get(h);
  if (off === undefined) {
    const at = h * HOUR, p = {};
    for (const x of fmt.formatToParts(new Date(at))) if (x.type !== 'literal') p[x.type] = Number(x.value);
    off = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour === 24 ? 0 : p.hour, p.minute, p.second) - at) / MINUTE);
    if (offsets.size > 100000) offsets.clear();
    offsets.set(h, off);
  }
  return off;
}
function parts(value) {
  const ms = Math.floor(parse(value) / 1000) * 1000, t = new Date(ms + offsetMinutes(ms) * MINUTE);
  return {y:t.getUTCFullYear(), m:t.getUTCMonth() + 1, d:t.getUTCDate(), hh:t.getUTCHours(), mm:t.getUTCMinutes(),
    ss:t.getUTCSeconds(), ms};
}
const dateOf = p => pad(p.y, 4) + '-' + pad(p.m) + '-' + pad(p.d);
const localDate = value => dateOf(parts(value));
const localTime = value => { const p = parts(value); return pad(p.hh) + ':' + pad(p.mm); };
// A local date as given, or the local date of an instant.
const toDate = value => (typeof value === 'string' && DATE.test(value) ? (splitDate(value), value) : localDate(value));
function iso(value) {
  const p = parts(value), off = offsetMinutes(p.ms), a = Math.abs(off);
  return dateOf(p) + 'T' + pad(p.hh) + ':' + pad(p.mm) + ':' + pad(p.ss) + (off < 0 ? '-' : '+') + pad(Math.floor(a / 60)) +
    ':' + pad(a % 60);
}
const dayIndex = date => { const [y, m, d] = splitDate(date); return Date.UTC(y, m - 1, d) / DAY; };
const fromIndex = i => { const t = new Date(i * DAY); return dateOf({y:t.getUTCFullYear(), m:t.getUTCMonth() + 1, d:t.getUTCDate()}); };
const weekday = value => WEEKDAYS[new Date(dayIndex(toDate(value)) * DAY).getUTCDay()];
const addDays = (date, n) => fromIndex(dayIndex(toDate(date)) + n);
// Local calendar dates from a (inclusive) to b (exclusive); 2026-03-05 -> 2026-04-05 is 31 although 30 d 23 h elapse.
const daysBetween = (a, b) => dayIndex(toDate(b)) - dayIndex(toDate(a));
// Same day of month n months later (or earlier), clamped to the month's last day.
function addMonths(date, n) {
  const [y, m, d] = splitDate(toDate(date)), i = y * 12 + (m - 1) + n, ny = Math.floor(i / 12), nm = i - ny * 12 + 1;
  return dateOf({y:ny, m:nm, d:Math.min(d, lastDayOfMonth(ny, nm))});
}
// Last local date of a 'YYYY-MM' month (or of a date's month).
function endOfMonth(value) {
  const ym = typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : toDate(value).slice(0, 7);
  const [y, m] = splitDate(ym + '-01');
  return ym + '-' + pad(lastDayOfMonth(y, m));
}
// Whole years of age on a local date.
function ageOn(birthDate, value) {
  const [by, bm, bd] = splitDate(birthDate), [y, m, d] = splitDate(toDate(value));
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
// Instant of a local wall time. An ambiguous time (fall back) takes the first, daylight instance; a nonexistent time
// (spring forward) moves forward by the gap, so 02:30 on 2026-03-08 is 03:30 MDT.
function atLocal(date, time = '00:00') {
  if (!isTime(time)) throw new Error('Invalid local time ' + time);
  const [y, m, d] = splitDate(date), t = TIME.exec(time);
  const wall = Date.UTC(y, m - 1, d, Number(t[1]), Number(t[2]), Number(t[3] || 0));
  const offs = [...new Set([offsetMinutes(wall - DAY), offsetMinutes(wall + DAY)])].sort((a, b) => b - a);
  for (const off of offs) if (offsetMinutes(wall - off * MINUTE) === off) return wall - off * MINUTE;
  return wall - Math.min(...offs) * MINUTE;
}
const startOfDay = date => atLocal(toDate(date), '00:00');
const endOfDay = date => atLocal(toDate(date), '23:59:59');
// Text: 'January 5, 2027', 'January 4', 'Tuesday, November 24, 2026', '6:00 PM' (an instant or 'HH:MM'), 'MST' / 'MDT'.
const longDate = value => { const [y, m, d] = splitDate(toDate(value)); return MONTH_NAMES[m - 1] + ' ' + d + ', ' + y; };
const monthDay = value => { const [, m, d] = splitDate(toDate(value)); return MONTH_NAMES[m - 1] + ' ' + d; };
const weekdayDate = value => WEEKDAY_NAMES[WEEKDAYS.indexOf(weekday(value))] + ', ' + longDate(value);
function clock(value) {
  let hh, mm;
  if (typeof value === 'string' && isTime(value)) [hh, mm] = [Number(value.slice(0, 2)), Number(value.slice(3, 5))];
  else ({hh, mm} = parts(value));
  return (hh % 12 === 0 ? 12 : hh % 12) + ':' + pad(mm) + ' ' + (hh < 12 ? 'AM' : 'PM');
}
const abbr = value => (offsetMinutes(value) === -360 ? 'MDT' : 'MST');
// A length of real time to the minute: '13 h 30 min', '23 h', '45 min'.
function duration(ms) {
  const m = Math.round(Math.abs(ms) / MINUTE), h = Math.floor(m / 60), r = m % 60;
  return (ms < 0 ? '-' : '') + (h ? h + ' h' + (r ? ' ' : '') : '') + (r || !h ? r + ' min' : '');
}
// UTC stamp for iCalendar: 20261125T010000Z.
const utcStamp = value => new Date(Math.floor(parse(value) / 1000) * 1000).toISOString().replace(/[-:]/g, '').replace('.000', '');
module.exports = {TZ, MINUTE, HOUR, DAY, WEEKDAYS, WEEKDAY_NAMES, MONTH_NAMES, isDate, isTime, parse, offsetMinutes, parts,
  localDate, localTime, toDate, iso, weekday, addDays, daysBetween, addMonths, lastDayOfMonth, endOfMonth, ageOn, atLocal,
  startOfDay, endOfDay, longDate, monthDay, weekdayDate, clock, abbr, duration, utcStamp};
