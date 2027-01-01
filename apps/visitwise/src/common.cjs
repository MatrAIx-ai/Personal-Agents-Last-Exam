'use strict';
// Shared helpers: coded errors, deterministic ids, date ranges, dated records and a stable hash. Time and dates are in
// time.cjs (re-exported here): "now" is always ctx.virtual_now, and every wall time takes its office's zone.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const time = require('./time.cjs');
const {isDate, daysBetween, dateRange} = time;

const APP = 'visitwise';
const HOLD_TTL_MINUTES = 10;   // a package constant, returned on every hold receipt
// A hold ends when it is released (released_at) or booked (appointment_id). Ended holds stay on record for
// visitwise.holds.get but no longer hold their slot.
const holdEnded = h => Boolean(h.released_at || h.appointment_id);
const MAX_RANGE_DAYS = 14;     // availability and search ranges, inclusive
const BOOK_AHEAD_DAYS = 365;   // the last day that can be looked at or booked, counted from today

// ---- deterministic ids -------------------------------------------------------------------------
// Generated kinds use <prefix><zero-padded number>. data.counters keeps the last number used, so a deleted record's id
// is never reused; without a counter the highest existing id is the starting point.
const coveragesOf = data => data.household.patients.flatMap(p => p.coverages);
const ID_FORMATS = {
  hold: ['hold-', 4, d => d.holds], appointment: ['appt-', 4, d => d.appointments], notice: ['ntc-', 4, d => d.notices],
  fee: ['fee-', 4, d => d.fees], review: ['rvw-', 4, d => d.reviews], saved: ['sav-', 4, d => d.saved],
  patient: ['pat-', 3, d => d.household.patients], coverage: ['cov-', 3, coveragesOf],
  change: ['chg-', 4, d => d.provider_changes], reset: ['rst-', 4, d => d.password_resets]
};
function idNumber(kind, id) {
  const [prefix] = ID_FORMATS[kind];
  return id.startsWith(prefix) && /^\d{1,9}$/.test(id.slice(prefix.length)) ? Number(id.slice(prefix.length)) : null;
}
function highestId(data, kind) {
  let max = 0;
  for (const r of ID_FORMATS[kind][2](data) || []) { const n = idNumber(kind, r.id); if (n !== null && n > max) max = n; }
  return max;
}
function nextId(data, kind) {
  const [prefix, width] = ID_FORMATS[kind];
  data.counters = data.counters || {};
  const next = Math.max(data.counters[kind] || 0, highestId(data, kind)) + 1;
  data.counters[kind] = next;
  return prefix + String(next).padStart(width, '0');
}
// Before a record is deleted: the counter keeps its number, so the id is never given out again.
function keepId(data, kind) {
  data.counters = data.counters || {};
  data.counters[kind] = Math.max(data.counters[kind] || 0, highestId(data, kind));
}

// ---- dates ----------------------------------------------------------------------------------------
function requireDate(value, label) {
  if (!isDate(value)) fail('invalid_arguments', 'The ' + label + ' is not a calendar date (YYYY-MM-DD).');
  return value;
}
// A range of days to book in: it starts no earlier than `first` and no later than BOOK_AHEAD_DAYS after it.
function checkBookable(from, to, first) {
  const dates = checkRange(from, to);
  if (from < first) fail('invalid_date_range', 'The dates start on ' + from + ', before today (' + first + ').');
  if (daysBetween(first, from) > BOOK_AHEAD_DAYS) fail('invalid_date_range', 'The dates start on ' + from + '. Visits can be booked up to a year ahead.');
  return dates;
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
// Dated records [from, to): active on d when from <= d and (to is null or d < to). A null from (a published plan list
// without dates) is open-ended too.
const activeOn = (record, d) => (record.from === null || record.from === undefined || record.from <= d) &&
  (record.to === null || record.to === undefined || d < record.to);

// ---- stable hash and text -------------------------------------------------------------------------
const FNV_START = 0x811c9dc5;
// FNV-1a, 32 bits. fnvAdd continues a hash, so a shared prefix (a slot id up to its date) is hashed once.
function fnvAdd(h, text) {
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const fnv1a32 = text => fnvAdd(FNV_START, text);
// Lower-case, accents removed, for search matching.
const fold = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tokens = text => fold(text).split(/[^a-z0-9]+/).filter(Boolean);
// A readable id part from a whole name; a very long one keeps its start and ends in a digest of the full text.
function slug(text) {
  const s = fold(text).replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.length <= 90 ? s : s.slice(0, 80) + '-' + fnv1a32(text).toString(16).padStart(8, '0');
}
const byText = key => (a, b) => { const x = fold(key(a)), y = fold(key(b)); return x < y ? -1 : x > y ? 1 : 0; };
const round1 = x => Math.round(x * 10) / 10;
const round2 = x => Math.round(x * 100) / 100;

module.exports = {APP, HOLD_TTL_MINUTES, holdEnded, MAX_RANGE_DAYS, BOOK_AHEAD_DAYS, ID_FORMATS, fail, copy, log, idNumber, highestId, nextId, keepId,
  requireDate, checkRange, checkBookable, ageOn, activeOn, FNV_START, fnvAdd, fnv1a32, fold, tokens, slug, byText, round1, round2, ...time};
