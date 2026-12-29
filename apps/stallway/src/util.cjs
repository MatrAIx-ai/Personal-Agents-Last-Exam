'use strict';
// App-owned helpers: no persistence, no runtime import.
const APP = 'stallway', ZONE = 'America/Chicago', ZONE_NAME = 'Central Time';
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
const FLOOR = '2025-01-01T00:00:00-06:00';
const OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const fold = value => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('en-US');
const dollars = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);

// ---- calendar: dates are YYYY-MM-DD in the buyer's zone, whatever offset a timestamp was written with ----
const DATE = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'}), dates = new Map();
function localDate(iso) {
  let out = dates.get(iso);
  if (!out) { const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(DATE.format(new Date(iso))); out = m[3] + '-' + m[1] + '-' + m[2]; if (dates.size > 20000) dates.clear(); dates.set(iso, out); }
  return out;
}
// The last day something runs: an end at midnight belongs to the day before.
const lastDay = iso => localDate(new Date(ms(iso) - 1000).toISOString());
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
// Days on which carriers do not move parcels: weekends and the federal holidays as observed in 2025, 2026 and January 2027.
const HOLIDAYS = new Set(['2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-10-13', '2025-11-11', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15']);
const isBusinessDay = date => { const day = new Date(date + 'T00:00:00Z').getUTCDay(); return day !== 0 && day !== 6 && !HOLIDAYS.has(date); };
function addBusinessDays(date, n) { let d = date, left = n; while (left > 0) { d = addDays(d, 1); if (isBusinessDay(d)) left -= 1; } return d; }
const DAY = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'}), DAY_YEAR = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});
// With `now`, a day of another year says its year.
const sayDate = (date, now) => DAY.format(new Date(date + 'T00:00:00Z')) + (now && localDate(now).slice(0, 4) !== date.slice(0, 4) ? ', ' + date.slice(0, 4) : ''), sayDateYear = date => DAY_YEAR.format(new Date(date + 'T00:00:00Z'));
const TIME = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true});
const sayTime = iso => TIME.format(new Date(iso)) + ' ' + ZONE_NAME;

// Splits `cents` over `weights` so that the parts always add up to the whole (largest remainder, earlier rows first).
function split(cents, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  if (!total) return weights.map(() => 0);
  const raw = weights.map(w => cents * w / total), parts = raw.map(Math.floor);
  let left = cents - parts.reduce((a, b) => a + b, 0);
  for (const i of raw.map((_, i) => i).sort((a, b) => raw[b] - parts[b] - (raw[a] - parts[a]) || a - b)) { if (left <= 0) break; parts[i] += 1; left -= 1; }
  return parts;
}
// What `n` more units are worth after `done` units, so that all units together are worth exactly `cents`.
const slice = (cents, quantity, done, n) => Math.round(cents * (done + n) / quantity) - Math.round(cents * done / quantity);
function hash(value) { let a = 0x811c9dc5, b = 0x01000193; for (const c of JSON.stringify(value)) { const x = c.codePointAt(0); a = Math.imul(a ^ x, 0x01000193) >>> 0; b = Math.imul(b ^ x, 0x5bd1e995) >>> 0; b ^= b >>> 15; } return a.toString(36) + (b >>> 0).toString(36); }
function log(ctx, step, details = {}) { try { if (typeof ctx?.log === 'function') ctx.log(step, details); } catch { /* diagnostics never decide a result */ } }
module.exports = {APP, ZONE, fail, copy, ms, FLOOR, OFFSET, fold, dollars, count, localDate, lastDay, addDays, daysBetween, isBusinessDay, addBusinessDays, sayDate, sayDateYear, sayTime, split, slice, hash, log};
