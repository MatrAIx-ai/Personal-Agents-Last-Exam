'use strict';
// Small shared helpers: coded errors, ids from counters, calendar dates and rounding.
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');

const APP = 'morselog';
const MEALS = ['uncategorized', 'breakfast', 'lunch', 'dinner', 'snacks'];
const MAX_RANGE_DAYS = 92;

// Ids are deterministic: each kind has a counter in data.counters holding the last number used.
const ID_FORMATS = {
  entry: ['ent-', 6], custom_food: ['cf-', 4], recipe: ['rcp-', 4],
  target_version: ['tv-', 4], biometric: ['bio-', 6], catalog_correction: ['cc-', 4],
  exercise: ['ex-', 6], water: ['wat-', 6], fast: ['fast-', 4], weight_goal: ['wg-', 4], custom_measure: ['cm-', 4],
  macro_template: ['mt-', 4], schedule: ['ms-', 4], day_target: ['dt-', 4], saved_meal: ['meal-', 4], repeat_item: ['rep-', 4],
  favorite: ['fav-', 4], grant: ['share-', 4], proposal: ['prop-', 4], notice: ['ntc-', 6], period: ['per-', 4]
};
function nextId(data, kind) {
  const [prefix, width] = ID_FORMATS[kind];
  data.counters[kind] = (data.counters[kind] ?? 0) + 1;      // a counter added later is absent until its first use
  return prefix + String(data.counters[kind]).padStart(width, '0');
}
// The numeric part of an id written in a counter's format, or null for ids in any other format.
function idNumber(kind, id) {
  const [prefix] = ID_FORMATS[kind];
  const match = id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length));
  return match ? Number(id.slice(prefix.length)) : null;
}

// ---- calendar dates (YYYY-MM-DD, no time zone) ----
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
function requireDate(value, label = 'date') {
  if (!isDate(value)) fail('invalid_arguments', 'The ' + label + ' is not a calendar date (YYYY-MM-DD).');
  return value;
}
const dayNumber = value => Date.UTC(...value.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0))) / 86400000;
function addDays(value, n) {
  return new Date((dayNumber(value) + n) * 86400000).toISOString().slice(0, 10);
}
const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
// Validates an inclusive date range for range reads.
function checkRange(from, to) {
  requireDate(from, 'start date'); requireDate(to, 'end date');
  if (from > to) fail('invalid_date_range', 'The range ends before it starts.');
  if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) fail('range_too_large', 'A range covers at most ' + MAX_RANGE_DAYS + ' days.');
}
// Whole years of age on a date.
function ageOn(birthDate, onDate) {
  const [by, bm, bd] = birthDate.split('-').map(Number), [y, m, d] = onDate.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

// ---- instants -> local dates ----
const formatters = new Map();
function localDate(instant, timeZone) {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'});
    formatters.set(timeZone, format);
  }
  const date = new Date(instant), text = format.format(date);
  if (/^\d{4}-\d\d-\d\d$/.test(text)) return text;   // en-CA writes ISO dates; some ICU versions did not
  const parts = Object.fromEntries(format.formatToParts(date).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}
function validTimeZone(timeZone) {
  try { localDate('2026-01-01T00:00:00Z', timeZone); return true; } catch { return false; }
}
// "Today" is the local date of the run's virtual clock in the profile's zone.
const today = (ctx, data) => localDate(ctx.virtual_now, data.profile.time_zone);

// Derived values are reported with 6 significant digits so float noise (140.00000000000003) never leaks.
const round = x => (x === null || x === undefined ? x : Number(Number(x).toPrecision(6)) + 0);
// Stored per-100 g values keep 10 significant digits so per-serving round trips stay exact at 6.
const store = x => Number(Number(x).toPrecision(10)) + 0;

// The words a person files a recipe or a custom food under: trimmed, each once regardless of case.
function checkTags(list) {
  const seen = new Set(), out = [];
  for (const t of list) {
    const tag = t.trim(), key = tag.toLocaleLowerCase('en-US');
    if (!tag) fail('invalid_arguments', 'A tag cannot be blank.');
    if (!seen.has(key)) { seen.add(key); out.push(tag); }
  }
  return out;
}

module.exports = {APP, checkTags, MEALS, MAX_RANGE_DAYS, ID_FORMATS, fail, copy, log, nextId, idNumber, isDate, requireDate, addDays,
  daysBetween, checkRange, ageOn, localDate, validTimeZone, today, round, store};
