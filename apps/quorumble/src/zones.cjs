'use strict';
// Time zones through Node's ICU (Intl.DateTimeFormat): validity, offsets, local parts, local wall times to instants
// (spring-forward gaps and fall-back overlaps refused), offset ISO strings and the long formats of notices and invitations.
// Words (weekdays, months, AM/PM) come from fixed tables, so every Node version prints the same bytes.
const c = require('./common.cjs');

const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/;
const formatters = new Map();
function formatter(zone) {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric'});
    formatters.set(zone, f);
  }
  return f;
}
const canonical = new Map();
// The canonical IANA name of a zone Node's ICU knows; invalid_time_zone otherwise (a RangeError from Intl).
// Offset strings such as +05:00 are refused on every Node version.
function validZone(zone) {
  if (canonical.has(zone)) return canonical.get(zone);
  if (typeof zone !== 'string' || !ZONE_PATTERN.test(zone)) c.fail('invalid_time_zone', 'Time zone "' + String(zone).slice(0, 100) + '" is not an IANA zone such as America/Chicago.');
  let name;
  try {name = new Intl.DateTimeFormat('en-US', {timeZone:zone}).resolvedOptions().timeZone;} catch (e) {
    if (e instanceof RangeError) c.fail('invalid_time_zone', 'Time zone "' + zone.slice(0, 100) + '" is not an IANA zone such as America/Chicago.');
    throw e;
  }
  canonical.set(zone, name);
  return name;
}
const isZone = zone => {try {validZone(zone); return true;} catch {return false;}};

// {year, month, day, hour, minute, second, weekday (0 = Sunday)} of an instant in a zone.
function localParts(ms, zone) {
  const out = {};
  for (const p of formatter(zone).formatToParts(new Date(ms))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  if (out.hour === 24) out.hour = 0;
  out.weekday = new Date(Date.UTC(out.year, out.month - 1, out.day)).getUTCDay();
  return out;
}
// Offset from UTC in minutes (east positive) at an instant.
function offsetAt(ms, zone) {
  const p = localParts(ms, zone), whole = Math.floor(ms / 1000) * 1000;
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - whole) / c.MINUTE);
}
const pad = (n, w = 2) => String(n).padStart(w, '0');
const offsetText = minutes => (minutes < 0 ? '-' : '+') + pad(Math.floor(Math.abs(minutes) / 60)) + ':' + pad(Math.abs(minutes) % 60);
// 2026-12-03T09:00:00-06:00: the instant written in the zone's local time with its offset.
function isoInZone(ms, zone) {
  const p = localParts(ms, zone);
  return p.year + '-' + pad(p.month) + '-' + pad(p.day) + 'T' + pad(p.hour) + ':' + pad(p.minute) + ':' + pad(p.second) + offsetText(offsetAt(ms, zone));
}
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
// A local wall time 'YYYY-MM-DDTHH:MM' in a zone to its instant (ms). Throws invalid_time when malformed,
// nonexistent_local_time in a spring-forward gap and ambiguous_local_time in a fall-back overlap.
function toInstant(local, zone) {
  const name = validZone(zone), m = typeof local === 'string' ? local.match(LOCAL) : null;
  const [y, mo, d, h, mi, s] = m ? m.slice(1).map(v => v === undefined ? 0 : Number(v)) : [];
  if (!m || mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate() || h > 23 || mi > 59 || s > 59) {
    c.fail('invalid_time', 'Local time "' + String(local).slice(0, 64) + '" is not a wall time like 2026-12-03T09:00.');
  }
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const offsets = new Set([offsetAt(wall - c.DAY, name), offsetAt(wall, name), offsetAt(wall + c.DAY, name)]);
  const hits = [...new Set([...offsets].map(o => wall - o * c.MINUTE))].filter(t => {
    const p = localParts(t, name);
    return p.year === y && p.month === mo && p.day === d && p.hour === h && p.minute === mi && p.second === s;
  }).sort((a, b) => a - b);
  if (!hits.length) c.fail('nonexistent_local_time', local + ' does not exist in ' + name + ': the clocks skip that hour (daylight saving time starts).');
  if (hits.length > 1) c.fail('ambiguous_local_time', local + ' happens twice in ' + name + ' (daylight saving time ends): give start as an instant, either ' +
    isoInZone(hits[0], name) + ' or ' + isoInZone(hits[1], name) + '.');
  return hits[0];
}

// ---- long formats ("Thursday, December 3, 2026, 9:00 AM Central Time") ----------------------------
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// The dataset's five zones (and New York) are fixed; any other zone uses ICU's generic name with its spaces normalized.
const ZONE_NAMES = {'America/Chicago':'Central Time', 'America/Toronto':'Eastern Time', 'America/New_York':'Eastern Time', 'America/Los_Angeles':'Pacific Time',
  'Europe/Lisbon':'Western European Time', 'Asia/Singapore':'Singapore Standard Time'};
const clean = s => s.replace(/[   ]/g, ' ');
function zoneName(zone) {
  if (ZONE_NAMES[zone]) return ZONE_NAMES[zone];
  try {
    const p = new Intl.DateTimeFormat('en-US', {timeZone:zone, timeZoneName:'longGeneric'}).formatToParts(0).find(x => x.type === 'timeZoneName');
    return p ? clean(p.value) : zone;
  } catch {return zone;}
}
const clock12 = p => ((p.hour + 11) % 12 + 1) + ':' + pad(p.minute);
const meridiem = p => p.hour < 12 ? 'AM' : 'PM';
const timeOfDay = (ms, zone) => {const p = localParts(ms, zone); return clock12(p) + ' ' + meridiem(p);};
const longDay = (ms, zone) => {const p = localParts(ms, zone); return WEEKDAYS[p.weekday] + ', ' + MONTHS[p.month - 1] + ' ' + p.day + ', ' + p.year;};
const shortDay = (ms, zone) => {const p = localParts(ms, zone); return WEEKDAYS[p.weekday].slice(0, 3) + ', ' + MONTHS[p.month - 1].slice(0, 3) + ' ' + p.day + ', ' + p.year;};
const longDate = (ms, zone) => longDay(ms, zone) + ', ' + timeOfDay(ms, zone) + ' ' + zoneName(zone);
// The meeting-zone time, followed by her zone's when the two differ.
const longDateBoth = (ms, zone, herZone) => longDate(ms, zone) + (herZone && herZone !== zone ? ' (' + longDate(ms, herZone) + ')' : '');
// "9:31 to 10:14 AM Central Time"; minutes are truncated, and AM/PM is written once when both ends share it.
function timeRange(startMs, endMs, zone) {
  const a = localParts(startMs, zone), b = localParts(endMs, zone);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  const end = (sameDay ? '' : longDay(endMs, zone) + ', ') + clock12(b) + ' ' + meridiem(b);
  return (sameDay && meridiem(a) === meridiem(b) ? clock12(a) : clock12(a) + ' ' + meridiem(a)) + ' to ' + end + ' ' + zoneName(zone);
}

module.exports = {validZone, isZone, localParts, offsetAt, offsetText, isoInZone, toInstant, zoneName, timeOfDay, longDay, shortDay, longDate, longDateBoth, timeRange,
  WEEKDAYS, MONTHS};
