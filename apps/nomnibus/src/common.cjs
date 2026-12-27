'use strict';
// Shared helpers: errors and codes, the America/Chicago clock, dates, money, IDs, acted-by and history, lookups.
const crypto = require('node:crypto');
const APP = 'nomnibus';
const PREFIX = APP + '.';

// ---- errors ------------------------------------------------------------------------------
const CODES = Object.freeze([
  'not_found', 'invalid_arguments', 'invalid_event', 'invalid_seed', 'unknown_tool', 'not_implemented', 'duplicate_id',
  'not_published', 'invalid_options', 'allergen_mismatch', 'tag_mismatch', 'unknown_ingredient',
  'day_locked', 'not_on_menu', 'dish_unavailable', 'invalid_lines', 'day_skipped', 'nothing_to_confirm', 'same_office', 'over_budget', 'payment_required',
  'company_closed', 'already_skipped', 'not_skipped', 'card_expired', 'nothing_due',
  'not_delivered', 'report_window_closed', 'remake_too_late', 'already_reported', 'rating_window_closed', 'invalid_rating',
  'duplicate_schedule', 'unknown_restaurant', 'restaurant_count', 'week_started', 'not_scheduled', 'already_cancelled', 'already_delivered',
  'not_future', 'not_ordered', 'invalid_transition', 'order_cancelled', 'invalid_policy', 'effective_in_past', 'unknown_office',
  'already_declined', 'refunded', 'not_pending', 'amount_too_high'
]);
const KNOWN = new Set(CODES);
function fail(code, message) {
  if (!KNOWN.has(code)) throw new Error('Unknown business code ' + code + ': ' + message);
  const error = new Error(message);
  error.code = code;
  throw error;
}
const copy = value => structuredClone(value);
function log(ctx, step, details = {}) {
  if (ctx && typeof ctx.log === 'function') try {ctx.log(step, details);} catch {}
}

// ---- America/Chicago clock (US rules since 2007) ---------------------------------------------
const MINUTE = 60000, HOUR = 3600000, DAY = 86400000;
const parse = value => Date.parse(value);
function now(ctx) {
  const t = Date.parse(ctx.virtual_now);
  if (!Number.isFinite(t)) fail('invalid_arguments', 'The run clock is not a valid time.');
  return t;
}
const asOf = ctx => ctx.virtual_now;
const nthSunday = (year, month, n) => {const first = new Date(Date.UTC(year, month, 1)).getUTCDay(); return 1 + (7 - first) % 7 + 7 * (n - 1);};
// DST from the second Sunday of March 02:00 CST (08:00 UTC) to the first Sunday of November 02:00 CDT (07:00 UTC).
function dstRange(year) {
  return [Date.UTC(year, 2, nthSunday(year, 2, 2), 8), Date.UTC(year, 10, nthSunday(year, 10, 1), 7)];
}
function offsetAt(ms) {
  const [start, end] = dstRange(new Date(ms).getUTCFullYear());
  return ms >= start && ms < end ? -300 : -360;
}
const pad = (n, w = 2) => String(n).padStart(w, '0');
// 2026-12-02T15:00:00-06:00
function isoLocal(ms) {
  const off = offsetAt(ms), d = new Date(ms + off * MINUTE), a = Math.abs(off);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':'
    + pad(d.getUTCSeconds()) + (off < 0 ? '-' : '+') + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
}
const localDate = ms => isoLocal(ms).slice(0, 10);
const localTime = ms => isoLocal(ms).slice(11, 16);
// Local wall time on a date to the instant (no gap or overlap at the times this App uses).
function toInstant(date, hhmm) {
  const [y, m, d] = date.split('-').map(Number), [h, min] = hhmm.split(':').map(Number);
  const asCst = Date.UTC(y, m - 1, d, h + 6, min);
  return offsetAt(asCst) === -300 ? Date.UTC(y, m - 1, d, h + 5, min) : asCst;
}
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
function isDate(value) {
  const m = typeof value === 'string' ? value.match(DATE_RE) : null;
  if (!m) return false;
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3];
}
function dateArg(value, what) {
  if (!isDate(value)) fail('invalid_arguments', what + ' "' + String(value).slice(0, 40) + '" is not a date like 2026-12-07.');
  return value;
}
const dateMs = date => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
const addDays = (date, n) => new Date(dateMs(date) + n * DAY).toISOString().slice(0, 10);
const weekdayIndex = date => new Date(dateMs(date)).getUTCDay(); // 0 Sunday .. 6 Saturday
const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdayKey = date => WEEKDAY_KEYS[weekdayIndex(date)];
const weekdayName = date => WEEKDAY_NAMES[weekdayIndex(date)];
const mondayOf = date => addDays(date, -((weekdayIndex(date) + 6) % 7));
const isWeekday = date => {const w = weekdayIndex(date); return w >= 1 && w <= 5;};
// "Thursday, December 3, 2026"
const longDate = date => weekdayName(date) + ', ' + MONTHS[+date.slice(5, 7) - 1] + ' ' + +date.slice(8, 10) + ', ' + date.slice(0, 4);
const monthDay = date => MONTHS[+date.slice(5, 7) - 1] + ' ' + +date.slice(8, 10);
// "3:00 PM"
function clock12(ms) {
  const [h, m] = localTime(ms).split(':').map(Number);
  return (h % 12 || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM');
}
const zoneAbbr = ms => offsetAt(ms) === -300 ? 'CDT' : 'CST';
const dollars = cents => (cents < 0 ? '-$' : '$') + Math.floor(Math.abs(cents) / 100) + '.' + pad(Math.abs(cents) % 100);

// ---- IDs (DESIGN §1.9) -------------------------------------------------------------------------
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const dayId = date => 'day-' + date;
const orderId = date => 'ord-' + date;
const chargeId = date => 'chg-' + date;
const lineId = (date, n) => 'ln-' + date + '-' + n;
const dateOfId = (id, prefix) => {const d = typeof id === 'string' && id.startsWith(prefix + '-') ? id.slice(prefix.length + 1) : null; return isDate(d) ? d : null;};
// Next sequential ID: highest existing number of that prefix + 1, four digits.
function nextId(prefix, ids) {
  let max = 0;
  for (const id of ids) {
    const m = typeof id === 'string' && id.match(new RegExp('^' + prefix + '-(\\d+)$'));
    if (m) max = Math.max(max, +m[1]);
  }
  return prefix + '-' + pad(max + 1, 4);
}

// ---- acted-by and history (DESIGN §1.1) ---------------------------------------------------------
const toolBy = requestId => ({actor:'agent', id:requestId});
const eventBy = (event, actor) => ({actor, id:event.event_id});
const systemBy = (rule, id) => ({actor:'system', id, rule});
const label = by => by.actor === 'agent' || by.actor === 'employee' ? 'you' : by.actor === 'system' ? 'autopilot' : by.actor;
// key of derived values: request_id of a tool write, event_id otherwise.
const keyOf = by => by.id;
function record(target, at, action, by, detail) {
  const entry = {at, action, by:copy(by)};
  if (detail !== undefined && detail !== null) entry.detail = String(detail).slice(0, 300);
  target.history.push(entry);
  return entry;
}

// ---- lookups ------------------------------------------------------------------------------------
const find = (list, key, id) => list.find(x => x[key] === id) || null;
function byId(list, key, id, what) {
  const found = find(list, key, id);
  if (!found) fail('not_found', what + ' ' + String(id).slice(0, 100) + ' does not exist.');
  return found;
}
// Cached per data object: maps of the catalog and company records (data is replaced, never mutated in the catalog, between calls).
const cache = new WeakMap();
function index(data) {
  let ix = cache.get(data);
  if (ix && ix.dishes === data.dishes && ix.ingredients === data.ingredients && ix.components === data.components && ix.restaurants === data.restaurants) return ix.maps;
  const maps = {
    ingredient:new Map(data.ingredients.map(x => [x.ingredient_id, x])),
    component:new Map(data.components.map(x => [x.component_id, x])),
    restaurant:new Map(data.restaurants.map(x => [x.restaurant_id, x])),
    dish:new Map(data.dishes.map(x => [x.dish_id, x])),
    office:new Map(data.offices.map(x => [x.office_id, x]))
  };
  cache.set(data, {dishes:data.dishes, ingredients:data.ingredients, components:data.components, restaurants:data.restaurants, maps});
  return maps;
}

const invalidate = data => cache.delete(data);

module.exports = {invalidate, APP, PREFIX, CODES, fail, copy, log, MINUTE, HOUR, DAY, parse, now, asOf, offsetAt, isoLocal, localDate, localTime, toInstant, isDate, dateArg,
  dateMs, addDays, weekdayIndex, weekdayKey, weekdayName, mondayOf, isWeekday, longDate, monthDay, clock12, zoneAbbr, dollars, MONTHS,
  sha256, dayId, orderId, chargeId, lineId, dateOfId, nextId, toolBy, eventBy, systemBy, label, keyOf, record, find, byId, index};
