'use strict';
// App-owned domain utilities. No persistence, authentication or platform runtime.
const crypto = require('node:crypto');
const fail = (code, message) => {const error = new Error(message); error.code = code; throw error;};
const copy = value => structuredClone(value);
const instant = value => Date.parse(value);
// Every stored timestamp carries its UTC offset (or Z), so its instant never depends on the host time zone.
const OFFSET_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const hasOffset = value => typeof value === 'string' && OFFSET_TIME.test(value) && Number.isFinite(Date.parse(value));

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
// The instant of a wall-clock time in a time zone (the host's own zone never matters).
function wallInstant(year, month, day, hour, minute, second, timeZone) {
  const wall = Date.UTC(year, month - 1, day, hour, minute, second);
  let ms = wall - offsetMinutes(wall, timeZone) * 60000;
  const second2 = wall - offsetMinutes(ms, timeZone) * 60000;
  if (second2 !== ms) ms = second2;
  return ms;
}
// A calendar day (YYYY-MM-DD) in a time zone.
function localDate(value, timeZone) {
  const p = wallParts(instant(value), timeZone), two = n => String(n).padStart(2, '0');
  return p.year + '-' + two(p.month) + '-' + two(p.day);
}
// The start of a local day, as an instant.
const dayStart = (date, timeZone) => {const [y, m, d] = date.split('-').map(Number); return wallInstant(y, m, d, 0, 0, 0, timeZone);};
const addDays = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
// An instant written as local time in the zone with its offset, e.g. 2026-11-25T09:00:00-08:00.
function zonedTime(ms, timeZone) {
  const p = wallParts(ms, timeZone), off = offsetMinutes(ms, timeZone), two = n => String(n).padStart(2, '0');
  const sign = off < 0 ? '-' : '+', abs = Math.abs(off);
  return p.year + '-' + two(p.month) + '-' + two(p.day) + 'T' + two(p.hour) + ':' + two(p.minute) + ':' + two(p.second)
    + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
// The same local wall-clock time a number of calendar months earlier (the day is clamped to the month's last day).
function monthsBefore(ms, months, timeZone) {
  const p = wallParts(ms, timeZone);
  let year = p.year, month = p.month - months;
  while (month < 1) {month += 12; year--;}
  const day = Math.min(p.day, new Date(Date.UTC(year, month, 0)).getUTCDate());
  return wallInstant(year, month, day, p.hour, p.minute, p.second, timeZone) + ms % 1000;
}
function validTimeZone(timeZone) {
  try {new Intl.DateTimeFormat('en-US', {timeZone}); return true;} catch {return false;}
}
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;

// Agent-created objects get IDs derived from the account and the write's request_id (an event's from its event_id):
// stable across a retry, and independent of how many records exist (a count would reveal records dated after the clock).
function newId(prefix, accountId, key, taken) {
  const base = prefix + '-' + crypto.createHash('sha256').update(accountId + '\n' + key).digest('hex').slice(0, 12);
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

module.exports = {fail, copy, instant, hasOffset, wallParts, wallInstant, localDate, dayStart, addDays, zonedTime, monthsBefore, validTimeZone,
  validDate, newId, references, personName, person};
