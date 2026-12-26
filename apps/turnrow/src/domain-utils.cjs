'use strict';
// App-owned domain utilities. No persistence, authentication or platform runtime.
const crypto = require('node:crypto');
const fail = (code, message) => {const error = new Error(message); error.code = code; throw error;};
const copy = value => structuredClone(value);
const instant = value => Date.parse(value);
// Every stored timestamp carries its UTC offset (or Z), so its instant never depends on the host time zone.
const OFFSET_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const hasOffset = value => typeof value === 'string' && OFFSET_TIME.test(value) && Number.isFinite(Date.parse(value));
const HOUR = 3600000;
const atOrBefore = (value, now) => value !== null && value !== undefined && instant(value) <= instant(now);

// Calendar dates (the from and to filters) are days in the account's time zone.
const formats = new Map();
function localDate(value, timeZone) {
  if (!formats.has(timeZone)) {
    formats.set(timeZone, new Intl.DateTimeFormat('en-US', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}));
  }
  const parts = Object.fromEntries(formats.get(timeZone).formatToParts(new Date(instant(value))).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}
// Wall-clock parts of an instant in a time zone, and the zone's offset from UTC (minutes) at that instant.
const clocks = new Map();
function wallParts(ms, timeZone) {
  if (!clocks.has(timeZone)) {
    clocks.set(timeZone, new Intl.DateTimeFormat('en-US', {timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'}));
  }
  const p = Object.fromEntries(clocks.get(timeZone).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {year: +p.year, month: +p.month, day: +p.day, hour: +p.hour % 24, minute: +p.minute, second: +p.second};
}
function offsetMinutes(ms, timeZone) {
  const p = wallParts(ms, timeZone);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}
// The instant of a local date and HH:MM in a time zone (the host's own zone never matters).
function zonedInstant(date, hhmm, timeZone) {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number), wall = Date.UTC(y, m - 1, d, h, mi);
  let ms = wall - offsetMinutes(wall, timeZone) * 60000;
  const second = wall - offsetMinutes(ms, timeZone) * 60000;
  if (second !== ms) ms = second;
  return ms;
}
// An instant written as local time in the zone with its offset, e.g. 2026-12-10T15:00:00-08:00.
function zonedTime(ms, timeZone) {
  const p = wallParts(ms, timeZone), off = offsetMinutes(ms, timeZone), two = n => String(n).padStart(2, '0');
  const sign = off < 0 ? '-' : '+', abs = Math.abs(off);
  return p.year + '-' + two(p.month) + '-' + two(p.day) + 'T' + two(p.hour) + ':' + two(p.minute) + ':' + two(p.second)
    + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
// A time an Agent sends (a listing's in-hand or expiry time, an alert's expiry) must lie in the calendar Turnrow keeps:
// not before 2025-01-01 in the account's zone (the proposal's lower bound on history, which validateSeed requires of
// every stored time) and not after 9999-12-31 23:59:59 there, so that it can be written in that zone with a four-digit
// year and named with the zone's abbreviation (CET or CEST; time-zone data ends with the year 9999). Outside, the write
// is refused as invalid_deadline, never stored.
function outsideCalendar(value, timeZone) {
  const t = instant(value);
  return t < zonedInstant('2025-01-01', '00:00', timeZone) || t >= zonedInstant('9999-12-31', '23:59', timeZone) + 60000;
}
function validTimeZone(timeZone) {
  try {new Intl.DateTimeFormat('en-US', {timeZone}); return true;} catch {return false;}
}
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
// A time shifted by whole hours, written in the time zone with its offset.
const plusHours = (value, hours, timeZone) => zonedTime(instant(value) + hours * HOUR, timeZone);

// A write's or event's time, written in the account's time zone with its offset.
const stampOf = (data, now) => zonedTime(instant(now), data.time_zone);

// Money is integer cents. A rate is in basis points (1200 = 12%), rounded half up to the cent.
const rate = (cents, bp) => Math.floor((cents * bp + 5000) / 10000);
const dollars = cents => '€' + (cents / 100).toFixed(2);

// Agent-created objects get IDs derived from the account and the write's request_id: stable across a retry,
// and independent of how many records exist (a count would reveal records dated after the clock).
function newId(prefix, accountId, requestId, taken) {
  const base = prefix + '-' + crypto.createHash('sha256').update(accountId + '\n' + requestId).digest('hex').slice(0, 12);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = base + '-' + n;
  return id;
}

function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
}
const personName = (ctx, id) => ctx.binding.people.find(p => p.person_id === id)?.name ?? null;
const person = (ctx, id) => ({person_id: id, name: personName(ctx, id)});

// Seat IDs are <section>-<row>-<number>.
function seatParts(seatId) {
  const m = /^([A-Z0-9]{1,8})-([A-Z0-9]{1,3})-([1-9][0-9]{0,3})$/.exec(seatId);
  return m ? {section_id: m[1], row: m[2], number: Number(m[3])} : null;
}
const seatOrder = (a, b) => {
  const x = seatParts(a), y = seatParts(b);
  return x.section_id.localeCompare(y.section_id) || x.row.localeCompare(y.row) || x.number - y.number;
};

module.exports = {fail, copy, instant, hasOffset, HOUR, atOrBefore, localDate, zonedInstant, zonedTime, outsideCalendar, validTimeZone, validDate, plusHours, stampOf, rate, dollars,
  newId, references, personName, person, seatParts, seatOrder};
