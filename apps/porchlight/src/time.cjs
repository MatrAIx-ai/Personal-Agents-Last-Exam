'use strict';
// Calendar arithmetic in the agency's IANA time zone. Node's built-in Intl data supplies the zone rules;
// no package is needed. Every period given in hours is elapsed time and is computed on instants, not here.
// This file only answers "which local date / week does an instant belong to" and "when does a local day start".

const MINUTE = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE;
const formatters = new Map();

function validZone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone) return false;
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}
function formatter(timeZone) {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'});
    formatters.set(timeZone, format);
  }
  return format;
}
function parts(timeZone, epochMs) {
  const out = {};
  for (const part of formatter(timeZone).formatToParts(new Date(epochMs))) out[part.type] = part.value;
  return out;
}
// Offset of the zone, in minutes east of UTC, at the given instant.
function offsetMinutes(timeZone, epochMs) {
  const p = parts(timeZone, epochMs);
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((wall - Math.floor(epochMs / 1000) * 1000) / MINUTE);
}
const pad = n => String(n).padStart(2, '0');
// RFC 3339 timestamp of an instant written with the zone's offset at that instant, for example 2027-06-09T09:00:00-05:00.
function format(timeZone, epochMs) {
  const offset = offsetMinutes(timeZone, epochMs);
  const wall = new Date(epochMs + offset * MINUTE).toISOString().slice(0, 19);
  const sign = offset < 0 ? '-' : '+', abs = Math.abs(offset);
  return wall + sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
}
const instant = value => typeof value === 'number' ? value : Date.parse(value);
// Local calendar date of an instant, "YYYY-MM-DD". The same instant gives the same date however it is written.
function localDate(timeZone, value) {
  const p = parts(timeZone, instant(value));
  return p.year + '-' + p.month + '-' + p.day;
}
// Local wall-clock reading "YYYY-MM-DD HH:MM".
function localTime(timeZone, value) {
  const p = parts(timeZone, instant(value));
  return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute;
}
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
function validDate(date) {
  const m = typeof date === 'string' && date.match(DATE);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === date;
}
// Date arithmetic on plain calendar dates (no zone involved).
function addDays(date, days) {
  const m = date.match(DATE);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + days)).toISOString().slice(0, 10);
}
function daysBetween(from, to) {
  const a = from.match(DATE), b = to.match(DATE);
  return Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / DAY_MS);
}
// ISO weekday of a calendar date: 1 = Monday ... 7 = Sunday.
function weekday(date) {
  const m = date.match(DATE);
  const day = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  return day === 0 ? 7 : day;
}
// The Monday that starts the week of a calendar date; a week runs Monday to Sunday.
const mondayOf = date => addDays(date, 1 - weekday(date));
// The week (its Monday) in which an instant falls, in the zone.
const weekOf = (timeZone, value) => mondayOf(localDate(timeZone, value));
// The instant at which a local calendar date begins in the zone (local midnight, or the first instant
// after a gap). Returned as epoch milliseconds.
function startOfDay(timeZone, date) {
  const m = date.match(DATE);
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  let guess = wall - offsetMinutes(timeZone, wall) * MINUTE;
  for (let i = 0; i < 3; i++) {
    const next = wall - offsetMinutes(timeZone, guess) * MINUTE;
    if (next === guess) break;
    guess = next;
  }
  // If midnight does not exist (a gap at midnight), localDate(guess) is the day before; move forward.
  while (localDate(timeZone, guess) < date) guess += 15 * MINUTE;
  while (localDate(timeZone, guess - MINUTE) === date) guess -= 15 * MINUTE;
  return guess;
}
// Instants on a quarter hour. All zones used by the agency have offsets in whole quarter hours,
// so this is the same as a local quarter hour.
const onQuarterHour = value => Number.isFinite(instant(value)) && instant(value) % (15 * MINUTE) === 0;
const onWholeMinute = value => Number.isFinite(instant(value)) && instant(value) % MINUTE === 0;

module.exports = {MINUTE, DAY_MS, validZone, offsetMinutes, format, localDate, localTime, validDate, addDays, daysBetween, weekday,
  mondayOf, weekOf, startOfDay, onQuarterHour, onWholeMinute};

// Plain English labels, built from the local date so that they do not depend on the ICU build:
// dayName("2027-06-09") = "Wednesday", shortDate("2027-06-09") = "Jun 9", clock(zone, t) = "18:00".
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayName = date => DAY_NAMES[weekday(date) - 1];
const shortDate = date => MONTHS[+date.slice(5, 7) - 1] + ' ' + (+date.slice(8, 10));
const clock = (timeZone, value) => localTime(timeZone, value).slice(11);
module.exports.DAY_NAMES = DAY_NAMES;
module.exports.dayName = dayName;
module.exports.shortDate = shortDate;
module.exports.clock = clock;

// The instant of a local wall-clock time "HH:MM" on a local date in the zone. A time inside a spring-forward gap
// is taken after the gap; a repeated time in the autumn takes its first occurrence.
function atLocal(timeZone, date, hhmm) {
  const m = date.match(DATE), [h, min] = hhmm.split(':').map(Number);
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], h, min);
  const offsets = [offsetMinutes(timeZone, wall - 12 * 60 * MINUTE), offsetMinutes(timeZone, wall + 12 * 60 * MINUTE)];
  const candidates = offsets.map(o => wall - o * MINUTE).filter(t => t + offsetMinutes(timeZone, t) * MINUTE === wall).sort((a, b) => a - b);
  return candidates.length ? candidates[0] : wall - offsets[0] * MINUTE;
}
module.exports.atLocal = atLocal;
