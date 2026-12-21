'use strict';
// Shared helpers: coded errors, deterministic ids, calendar dates, America/Los_Angeles local time and a stable hash.
// "Now" is always ctx.virtual_now; nothing here reads the wall clock.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');

const APP = 'visitwise';
const TZ = 'America/Los_Angeles';
const HOLD_TTL_MINUTES = 10;   // a package constant, returned on every hold receipt
// A hold ends when it is released (released_at) or booked (appointment_id). Ended holds stay on record for
// visitwise.holds.get but no longer hold their slot.
const holdEnded = h => Boolean(h.released_at || h.appointment_id);
const MAX_RANGE_DAYS = 14;     // availability and search ranges, inclusive

// ---- deterministic ids -------------------------------------------------------------------------
// Generated kinds use <prefix><zero-padded number>. data.counters keeps the last number used, so a deleted hold's id is
// never reused; without a counter the highest existing id is the starting point.
const ID_FORMATS = {hold: ['hold-', 4, 'holds'], appointment: ['appt-', 4, 'appointments'], notice: ['ntc-', 4, 'notices'],
  fee: ['fee-', 4, 'fees']};
function idNumber(kind, id) {
  const [prefix] = ID_FORMATS[kind];
  return id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)) ? Number(id.slice(prefix.length)) : null;
}
function highestId(data, kind) {
  let max = 0;
  for (const r of data[ID_FORMATS[kind][2]] || []) { const n = idNumber(kind, r.id); if (n !== null && n > max) max = n; }
  return max;
}
function nextId(data, kind) {
  const [prefix, width] = ID_FORMATS[kind];
  data.counters = data.counters || {};
  const next = Math.max(data.counters[kind] || 0, highestId(data, kind)) + 1;
  data.counters[kind] = next;
  return prefix + String(next).padStart(width, '0');
}

// ---- calendar dates (YYYY-MM-DD, local to the metro) ----------------------------------------------
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
function requireDate(value, label) {
  if (!isDate(value)) fail('invalid_arguments', 'The ' + label + ' is not a calendar date (YYYY-MM-DD).');
  return value;
}
// Day numbers are cached per date string (availability asks for the same few dates many times per call).
const dayNumbers = new Map();
function dayNumber(value) {
  let n = dayNumbers.get(value);
  if (n === undefined) {
    n = Date.UTC(+value.slice(0, 4), +value.slice(5, 7) - 1, +value.slice(8, 10)) / 86400000;
    if (dayNumbers.size > 20000) dayNumbers.clear();
    dayNumbers.set(value, n);
  }
  return n;
}
const addDays = (value, n) => new Date((dayNumber(value) + n) * 86400000).toISOString().slice(0, 10);
const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
// ISO weekday: 1 = Monday ... 7 = Sunday.
const isoWeekday = value => new Date(dayNumber(value) * 86400000).getUTCDay() || 7;
function dateRange(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
// An inclusive local-date range of at most MAX_RANGE_DAYS (invalid_date_range otherwise).
function checkRange(from, to) {
  requireDate(from, 'start date'); requireDate(to, 'end date');
  if (to < from) fail('invalid_date_range', 'The date range ends before it starts.');
  if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) fail('invalid_date_range', 'A date range covers at most ' + MAX_RANGE_DAYS + ' days.');
  return dateRange(from, to);
}
function ageOn(birthDate, onDate) {
  const [by, bm, bd] = birthDate.split('-').map(Number), [y, m, d] = onDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
// Dated records [from, to): active on d when from <= d and (to is null or d < to). A null from (v2 seeds: no published
// start) is open-ended too.
const activeOn = (record, d) => (record.from === null || record.from === undefined || record.from <= d) &&
  (record.to === null || record.to === undefined || d < record.to);
const minutesOf = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const HHMM = Array.from({length: 1440}, (_, m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
const hhmmOf = minutes => HHMM[minutes] ?? String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');

// ---- local time in America/Los_Angeles (DST-safe, via the built-in ICU) -----------------------------
// Only numeric fields are read from Intl, so results do not depend on locale text or ICU spacing.
const partsFormat = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function wallClock(ms) {
  const p = {};
  for (const part of partsFormat.formatToParts(new Date(ms))) p[part.type] = part.value;
  const hour = p.hour === '24' ? 0 : Number(p.hour);
  return {date: p.year + '-' + p.month + '-' + p.day, hour, minute: Number(p.minute), second: Number(p.second)};
}
// Offset of local time from UTC in minutes at an instant (-480 for PST, -420 for PDT).
function offsetAt(ms) {
  const w = wallClock(ms), asUtc = Date.UTC(+w.date.slice(0, 4), +w.date.slice(5, 7) - 1, +w.date.slice(8, 10), w.hour, w.minute, w.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}
const offsetText = minutes => (minutes < 0 ? '-' : '+') + String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0') + ':' +
  String(Math.abs(minutes) % 60).padStart(2, '0');
// RFC 3339 local spelling of an instant, e.g. 2026-11-19T14:30:00-08:00.
function localIso(ms) {
  const w = wallClock(ms);
  return w.date + 'T' + hhmmOf(w.hour * 60 + w.minute) + ':' + String(w.second).padStart(2, '0') + offsetText(offsetAt(ms));
}
// Per local date: a fixed offset, or null on the two DST-change days (resolved per minute below).
const dayOffsets = new Map();
function fixedOffset(date) {
  if (!dayOffsets.has(date)) {
    const base = dayNumber(date) * 86400000;
    // Local midnight and 23:59 are within 8 h of UTC midnight + 8 h / + 32 h for any US offset.
    const a = offsetAt(base + 8 * 3600000), b = offsetAt(base + 32 * 3600000 - 60000);
    dayOffsets.set(date, a === b ? a : null);
  }
  return dayOffsets.get(date);
}
// The instant (ms) of a local wall time, or null when it does not exist (the spring-forward hour). A repeated
// fall-back time resolves to its first occurrence (daylight time).
function localToMs(date, minutes) {
  const wall = dayNumber(date) * 86400000 + minutes * 60000, fixed = fixedOffset(date);
  if (fixed !== null) return wall - fixed * 60000;
  for (const candidate of [-420, -480].map(o => wall - o * 60000)) {
    const w = wallClock(candidate);
    if (w.date === date && w.hour * 60 + w.minute === minutes) return candidate;
  }
  return null;
}
// The local spelling of a slot boundary on a date (cheap on ordinary days: no Intl call).
function localStamp(date, minutes, ms) {
  const fixed = fixedOffset(date);
  if (fixed === null || minutes >= 1440) return localIso(ms);
  return date + 'T' + hhmmOf(minutes) + ':00' + offsetText(fixed);
}
const nowMs = ctx => Date.parse(ctx.virtual_now);
const nowIso = ctx => localIso(nowMs(ctx));
// The local date of virtual_now, cached per instant string (Intl formatting is the slow part of a read).
const todays = new Map();
function today(ctx) {
  let d = todays.get(ctx.virtual_now);
  if (d === undefined) {
    d = wallClock(nowMs(ctx)).date;
    if (todays.size > 1000) todays.clear();
    todays.set(ctx.virtual_now, d);
  }
  return d;
}
// Per local date: midnight as a UTC wall number, the fixed offset (null on DST days) and its RFC 3339 suffix.
const dayInfos = new Map();
function dayInfo(date) {
  let info = dayInfos.get(date);
  if (!info) {
    const fixed = fixedOffset(date);
    info = {date, wall: dayNumber(date) * 86400000, fixed, suffix: fixed === null ? null : offsetText(fixed), compact: date.replace(/-/g, '')};
    if (dayInfos.size > 20000) dayInfos.clear();
    dayInfos.set(date, info);
  }
  return info;
}
const localDateOf = instant => wallClock(Date.parse(instant)).date;

// Human-readable local time for notice text, built from numbers so it is identical on every Node/ICU version:
// "Thu, Nov 19, 2026 at 2:30 PM".
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function spokenTime(instant) {
  const w = wallClock(Date.parse(instant)), h = w.hour % 12 || 12;
  return WEEKDAYS[isoWeekday(w.date) - 1] + ', ' + MONTHS[+w.date.slice(5, 7) - 1] + ' ' + Number(w.date.slice(8, 10)) + ', ' +
    w.date.slice(0, 4) + ' at ' + h + ':' + String(w.minute).padStart(2, '0') + ' ' + (w.hour < 12 ? 'AM' : 'PM');
}

// ---- stable hash and text -------------------------------------------------------------------------
function fnv1a32(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
// Lower-case, accents removed, for search matching.
const fold = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const round1 = x => Math.round(x * 10) / 10;
const round2 = x => Math.round(x * 100) / 100;

module.exports = {APP, TZ, HOLD_TTL_MINUTES, holdEnded, MAX_RANGE_DAYS, ID_FORMATS, fail, copy, log, idNumber, highestId, nextId,
  isDate, requireDate, addDays, daysBetween, isoWeekday, dateRange, checkRange, ageOn, activeOn, minutesOf, hhmmOf,
  wallClock, offsetAt, localIso, fixedOffset, localToMs, localStamp, nowMs, nowIso, today, dayInfo, localDateOf, spokenTime,
  fnv1a32, fold, round1, round2};
