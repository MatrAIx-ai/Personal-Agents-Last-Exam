'use strict';
// App-owned domain utilities. No persistence, authentication or platform runtime.
const crypto = require('node:crypto');
const fail = (code, message) => {const error = new Error(message); error.code = code; throw error;};
const copy = value => structuredClone(value);
const text = (value, max = 10000) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const instant = value => Date.parse(value);
// Every stored timestamp carries its UTC offset (or Z), so its instant never depends on the host time zone.
const OFFSET_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const hasOffset = value => typeof value === 'string' && OFFSET_TIME.test(value) && Number.isFinite(Date.parse(value));

// Calendar dates (hiked_on, entry dates, plan dates) are days in the area's time zone.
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
// An instant written as local time in the zone with its offset, e.g. 2026-07-15T09:15:00-07:00.
function zonedTime(ms, timeZone) {
  const p = wallParts(ms, timeZone), off = offsetMinutes(ms, timeZone), two = n => String(n).padStart(2, '0');
  const sign = off < 0 ? '-' : '+', abs = Math.abs(off);
  return p.year + '-' + two(p.month) + '-' + two(p.day) + 'T' + two(p.hour) + ':' + two(p.minute) + ':' + two(p.second)
    + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
function validTimeZone(timeZone) {
  try {new Intl.DateTimeFormat('en-US', {timeZone}); return true;} catch {return false;}
}
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
// Seasons are month-day ranges that recur every year; from > until wraps past December 31.
const validMonthDay = value => typeof value === 'string' && /^\d{2}-\d{2}$/.test(value) && validDate('2024-' + value);
function inSeason(from, until, date) {
  const md = date.slice(5);
  return from <= until ? md >= from && md <= until : md >= from || md <= until;
}
const addDays = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);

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
const round2 = n => Math.round(n * 100) / 100;

// A timestamp shown to the Agent: a time after the run clock is not shown (null), since it has not happened yet.
const shown = (value, now) => value !== null && instant(value) <= instant(now) ? value : null;

module.exports = {fail, copy, text, instant, hasOffset, localDate, zonedInstant, zonedTime, validTimeZone, validDate, validMonthDay, inSeason, addDays,
  newId, references, personName, person, round2, shown};
