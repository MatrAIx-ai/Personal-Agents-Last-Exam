'use strict';

// Deterministic time helpers. Business decisions compare instants only; the
// provider's wall clock is used for display text and date counting. The rule is
// the current US Pacific rule (America/Los_Angeles, 2007 onward) implemented
// without Intl so persisted notice text is byte-identical on every Node/ICU build.

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ZONE = 'America/Los_Angeles';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

function instant(value) {
  return typeof value === 'string' && STAMP.test(value) ? Date.parse(value) : NaN;
}

function nthSunday(year, month, n) {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + (n - 1) * 7;
}

// Offset in hours for an instant (ms since epoch) in America/Los_Angeles.
function pacificOffsetAt(ms) {
  const year = new Date(ms).getUTCFullYear();
  const start = Date.UTC(year, 2, nthSunday(year, 2, 2), 10); // 02:00 PST
  const end = Date.UTC(year, 10, nthSunday(year, 10, 1), 9); // 02:00 PDT
  return ms >= start && ms < end ? -7 : -8;
}

// Offset for a local wall-clock date/hour, used when generating local stamps.
function pacificOffsetFor(date, hour = 12) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour + 8);
  const offset = pacificOffsetAt(guess);
  return pacificOffsetAt(Date.UTC(y, m - 1, d, hour - offset)) === offset ? offset : pacificOffsetAt(guess - HOUR);
}

const pad = n => String(n).padStart(2, '0');

function localStamp(date, hour, minute = 0) {
  const offset = pacificOffsetFor(date, hour);
  return date + 'T' + pad(hour) + ':' + pad(minute) + ':00' + (offset === -7 ? '-07:00' : '-08:00');
}

// A provider calendar date n days later ("2026-11-25" + 3 → "2026-11-28").
function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + n));
  return next.getUTCFullYear() + '-' + pad(next.getUTCMonth() + 1) + '-' + pad(next.getUTCDate());
}

function wall(ms) {
  const shifted = new Date(ms + pacificOffsetAt(ms) * HOUR);
  return {year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(), hour: shifted.getUTCHours(), minute: shifted.getUTCMinutes()};
}

function localDate(value) {
  const w = wall(typeof value === 'number' ? value : instant(value));
  return w.year + '-' + pad(w.month + 1) + '-' + pad(w.day);
}

function clock(w) {
  const h = w.hour % 12 || 12;
  return h + ':' + pad(w.minute) + ' ' + (w.hour < 12 ? 'AM' : 'PM');
}

function day(value) {
  const w = wall(instant(value));
  return DAYS[w.weekday] + ', ' + MONTHS[w.month] + ' ' + w.day;
}

function moment(value) {
  const w = wall(instant(value));
  return DAYS[w.weekday] + ', ' + MONTHS[w.month] + ' ' + w.day + ', ' + clock(w);
}

function windowLabel(slot) {
  const a = wall(instant(slot.start));
  const b = wall(instant(slot.end));
  return DAYS[a.weekday] + ', ' + MONTHS[a.month] + ' ' + a.day + ', ' + clock(a).replace(/ (AM|PM)$/, a.hour < 12 === b.hour < 12 ? '' : ' $1') + '–' + clock(b);
}

function iso(ms) {
  const offset = pacificOffsetAt(ms);
  const w = new Date(ms + offset * HOUR);
  return w.getUTCFullYear() + '-' + pad(w.getUTCMonth() + 1) + '-' + pad(w.getUTCDate()) + 'T' + pad(w.getUTCHours()) + ':' +
    pad(w.getUTCMinutes()) + ':' + pad(w.getUTCSeconds()) + (offset === -7 ? '-07:00' : '-08:00');
}

module.exports = {MINUTE, HOUR, DAY, ZONE, STAMP, instant, pacificOffsetAt, pacificOffsetFor, localStamp, localDate, addDays,
  day, moment, windowLabel, iso, pad};
