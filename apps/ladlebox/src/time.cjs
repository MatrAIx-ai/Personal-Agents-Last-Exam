'use strict';
// Calendar and time-zone arithmetic. Pure functions over instants (ms) and
// local wall-clock values; nothing here reads the system clock.
const {fail} = require('./domain-utils.cjs');

const DAY = 86400000;
const formatters = new Map();
function formatter(zone) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'}));
  }
  return formatters.get(zone);
}
function validZone(zone) {
  try { formatter(zone); return true; } catch { return false; }
}
// Wall-clock parts of an instant in a zone.
function parts(ms, zone) {
  const out = {};
  for (const p of formatter(zone).formatToParts(new Date(ms))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return out;
}
function offsetMinutes(ms, zone) {
  const p = parts(ms, zone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}
// Instant of a local wall-clock time. A time skipped by a DST jump moves forward;
// an ambiguous time resolves to the earlier instant.
function zonedInstant(date, hhmm, zone) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const before = offsetMinutes(guess - DAY / 2, zone), after = offsetMinutes(guess + DAY / 2, zone);
  const valid = [before, after].map(o => guess - o * 60000).filter(ms => offsetMinutes(ms, zone) * 60000 === guess - ms);
  // In a spring-forward gap no candidate is valid; the pre-transition offset lands after the gap.
  return valid.length ? Math.min(...valid) : guess - before * 60000;
}
const pad = n => String(n).padStart(2, '0');
// RFC 3339 text with the zone's offset at that instant.
function iso(ms, zone) {
  const p = parts(ms, zone), off = offsetMinutes(ms, zone), sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}
function localDate(ms, zone) {
  const p = parts(ms, zone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}
function parse(text) {
  const ms = Date.parse(text);
  if (!Number.isFinite(ms)) fail('invalid_arguments', 'Invalid timestamp.');
  return ms;
}
// Date arithmetic on YYYY-MM-DD strings (calendar days, zone independent).
function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * DAY);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
function isoWeekday(date) {
  const [y, m, d] = date.split('-').map(Number);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1; // 1 = Monday
}
// ISO week identifiers: "2026w47" in records, "2026-W47" in routes.
function weekOf(date) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const day = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - day + 3); // Thursday of this week
  const year = t.getUTCFullYear();
  const first = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((t - first) / DAY - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return `${year}w${pad(week)}`;
}
const WEEK_RE = /^(\d{4})w(\d{2})$/;
function validWeek(id) {
  const m = WEEK_RE.exec(id || '');
  return !!m && Number(m[2]) >= 1 && weekOf(mondayOf(id)) === id;
}
function mondayOf(week) {
  const m = WEEK_RE.exec(week);
  if (!m) fail('invalid_arguments', 'Week IDs look like 2026w49.');
  const year = Number(m[1]), n = Number(m[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * DAY + (n - 1) * 7 * DAY);
  return `${monday.getUTCFullYear()}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`;
}
function dateInWeek(week, weekday) { return addDays(mondayOf(week), weekday - 1); }
function addWeeks(week, n) { return weekOf(addDays(mondayOf(week), 7 * n)); }
function weekIndex(week) { return Math.round(Date.parse(mondayOf(week) + 'T00:00:00Z') / (7 * DAY)); }
function weeksBetween(a, b) { return weekIndex(b) - weekIndex(a); }
function routeWeek(week) { return week.replace('w', '-W'); }
function fromRouteWeek(text) {
  const m = /^(\d{4})-W(\d{2})$/.exec(text || '');
  return m ? `${m[1]}w${m[2]}` : null;
}

module.exports = {DAY, validZone, parts, offsetMinutes, zonedInstant, iso, localDate, parse, addDays, isoWeekday,
  weekOf, validWeek, mondayOf, dateInWeek, addWeeks, weekIndex, weeksBetween, routeWeek, fromRouteWeek};
