'use strict';
// App-owned domain utilities. No persistence, authentication or platform runtime.
const crypto = require('node:crypto');
const fail = (code, message) => {const error = new Error(message); error.code = code; throw error;};
const copy = value => structuredClone(value);
const instant = value => Date.parse(value);
// Every stored timestamp carries its UTC offset (or Z), so its instant never depends on the host time zone.
const OFFSET_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const hasOffset = value => typeof value === 'string' && OFFSET_TIME.test(value) && Number.isFinite(Date.parse(value));

// The milliseconds of a UTC calendar time. Unlike Date.UTC, which reads the years 0 to 99 as 1900 to 1999, every year
// stays itself, so the first days of the calendar (0001-01-01) are not taken for 1901.
function utcMs(y, m, d, h = 0, mi = 0, s = 0) {
  const t = new Date(Date.UTC(2000, 0, 1, h, mi, s));
  t.setUTCFullYear(y, m, d);
  return t.getTime();
}
// Wall-clock parts of an instant in a time zone, and the zone's offset from UTC (minutes) at that instant. The era is
// read too, so a local time before the year 1 (the first hours of 0001-01-01 UTC seen west of Greenwich) is year 0,
// and 1 BC is year 0, 2 BC year -1, as in ISO 8601.
const clocks = new Map();
function wallParts(ms, timeZone) {
  if (!clocks.has(timeZone)) {
    clocks.set(timeZone, new Intl.DateTimeFormat('en-US', {timeZone, hourCycle: 'h23', era: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'}));
  }
  const p = Object.fromEntries(clocks.get(timeZone).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const year = /^B/.test(p.era || '') ? 1 - +p.year : +p.year;
  return {year, month: +p.month, day: +p.day, hour: +p.hour % 24, minute: +p.minute, second: +p.second, weekday: p.weekday};
}
function offsetMinutes(ms, timeZone) {
  const p = wallParts(ms, timeZone);
  return Math.round((utcMs(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}
const two = n => String(n).padStart(2, '0');
const four = n => String(n).padStart(4, '0');
// The calendar day of an instant in a time zone.
function localDate(value, timeZone) {
  const p = wallParts(typeof value === 'number' ? value : instant(value), timeZone);
  return four(p.year) + '-' + two(p.month) + '-' + two(p.day);
}
// The instant of a local date and HH:MM in a time zone (the host's own zone never matters).
function zonedInstant(date, hhmm, timeZone) {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number), wall = utcMs(y, m - 1, d, h, mi);
  let ms = wall - offsetMinutes(wall, timeZone) * 60000;
  const second = wall - offsetMinutes(ms, timeZone) * 60000;
  if (second !== ms) ms = second;
  return ms;
}
// An instant written as local time in the zone with its offset, e.g. 2026-11-30T16:00:00-08:00.
function zonedTime(value, timeZone) {
  const ms = typeof value === 'number' ? value : instant(value), p = wallParts(ms, timeZone), off = offsetMinutes(ms, timeZone);
  const sign = off < 0 ? '-' : '+', abs = Math.abs(off);
  return four(p.year) + '-' + two(p.month) + '-' + two(p.day) + 'T' + two(p.hour) + ':' + two(p.minute) + ':' + two(p.second)
    + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
// An instant in UTC without milliseconds, e.g. 2026-12-01T00:00:00Z.
const utc = value => new Date(typeof value === 'number' ? value : instant(value)).toISOString().replace(/\.\d{3}Z$/, 'Z');
// An IANA zone name (Area/Location or UTC). Node 22 also accepts offsets such as +05:00 and Node 18 does not, so names
// must start with a letter.
function validTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(timeZone)) return false;
  try {new Intl.DateTimeFormat('en-US', {timeZone}); return true;} catch {return false;}
}
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
// A calendar date some days away; null when it would fall outside the years 0000 to 9999 that the tools' four-digit
// dates can name (the day after 9999-12-31 has no such date).
const FIRST_DAY = Date.parse('0000-01-01T00:00:00Z'), LAST_DAY = Date.parse('9999-12-31T00:00:00Z');
const addDays = (date, days) => {
  const t = Date.parse(date + 'T00:00:00Z') + days * 86400000;
  return t < FIRST_DAY || t > LAST_DAY ? null : new Date(t).toISOString().slice(0, 10);
};
const daysBetween = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
const weekday = date => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(date + 'T00:00:00Z').getUTCDay()];

// Agent-created objects get IDs derived from the account and the write's request_id: stable across a retry, and
// independent of how many records exist (a count would reveal records dated after the clock).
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
// Inserts a record into a list kept in time order (by key), after every record at or before its time. A write at an
// earlier clock lands before the seed's later records instead of after them.
function insertByTime(list, item, key) {
  let i = list.length;
  while (i > 0 && instant(list[i - 1][key]) > instant(item[key])) i--;
  list.splice(i, 0, item);
  return item;
}
// A list in time order (timeOf gives each record's time), oldest first or newest first. Records of one instant keep the
// order they were added, their place in the stored list, and newest first puts the one added last first: never the order
// of their IDs, since an ID a write makes hashes its request, so a tie (two changes at one clock time) would come back in
// a different order from one run to the next. list must be in stored order (a filter of it keeps that order).
function timeOrder(list, timeOf, {newestFirst = false} = {}) {
  const dir = newestFirst ? -1 : 1;
  return list.map((x, i) => [x, i]).sort(([a, i], [b, j]) => dir * (instant(timeOf(a)) - instant(timeOf(b)) || i - j)).map(([x]) => x);
}
const round1 = n => Math.round(n * 10) / 10;
const round3 = n => Math.round(n * 1000) / 1000;

module.exports = {fail, copy, instant, hasOffset, wallParts, localDate, zonedInstant, zonedTime, utc, validTimeZone, validDate, addDays, daysBetween,
  weekday, newId, references, personName, person, insertByTime, timeOrder, round1, round3};
