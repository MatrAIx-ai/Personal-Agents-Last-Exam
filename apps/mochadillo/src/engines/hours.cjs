'use strict';
// Store hours, closures and order timing (DESIGN.md sections 3 Stores and hours, 4.2 and 6 store.hours_changed).
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');

const MIN = zone.MINUTE;
const pad = n => String(n).padStart(2, '0');
function storeOf(data, store) {
  if (typeof store !== 'string') return store;
  const s = data.stores.find(x => x.store_id === store);
  if (!s) fail('not_found', 'There is no store ' + store + '.');
  return s;
}
// '06:00' -> '6:00 AM'.
function wall(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return (h % 12 === 0 ? 12 : h % 12) + ':' + pad(m) + (h < 12 ? ' AM' : ' PM');
}
const when = t => zone.clock(t) + ' on ' + zone.longDate(t);
const MODE_NAMES = {in_store:'in store', drive_thru:'drive-thru', curbside:'curbside'};

// Hours on local date D: a store calendar entry, else a chain entry (store_id null), else weekly[weekday(D)]; null = closed.
function hoursOn(data, store, date) {
  const st = storeOf(data, store);
  let own = null, chain = null;
  for (const e of data.calendar) {
    if (e.date !== date) continue;
    if (e.store_id === st.store_id) own = e;
    else if (e.store_id === null) chain = e;
  }
  const entry = own || chain;
  if (entry) return entry.hours ? {open:entry.hours.open, close:entry.hours.close, entry_id:entry.entry_id, name:entry.name} : null;
  const w = st.weekly[zone.weekday(date)];
  return w ? {open:w.open, close:w.close, entry_id:null, name:null} : null;
}
function dayName(data, st, date) {
  const e = data.calendar.find(x => x.date === date && x.store_id === st.store_id) || data.calendar.find(x => x.date === date && x.store_id === null);
  return e ? ' (' + e.name + ')' : '';
}
const hoursText = h => (h ? 'hours ' + wall(h.open) + ' to ' + wall(h.close) : 'closed all day');
function openInterval(data, st, date) {
  const h = hoursOn(data, st, date);
  return h ? [zone.atLocal(date, h.open), zone.atLocal(date, h.close)] : null;
}
// The store is closed on [from, until) of each closure.
function closureAt(data, store, at) {
  const st = storeOf(data, store), t = zone.parse(at);
  return data.closures.find(c => c.store_id === st.store_id && zone.parse(c.from) <= t && t < zone.parse(c.until)) || null;
}
function closureOverlapping(data, store, from, to) {
  const st = storeOf(data, store), a = zone.parse(from), b = zone.parse(to);
  return data.closures.find(c => c.store_id === st.store_id && zone.parse(c.from) < b && zone.parse(c.until) > a) || null;
}
function isOpen(data, store, at) {
  const st = storeOf(data, store), t = zone.parse(at), span = openInterval(data, st, zone.localDate(t));
  return span !== null && span[0] <= t && t < span[1] && !closureAt(data, st, t);
}
// Open over the whole of [from, to): inside one day's hours and overlapping no closure. For a scheduled window this is
// validateSeed rule 5: window_start >= open, window_end <= close, no closure with from < window_end and until > window_start.
function openThrough(data, store, from, to) {
  const st = storeOf(data, store), a = zone.parse(from), b = zone.parse(to), span = openInterval(data, st, zone.localDate(a));
  return span !== null && a < b && span[0] <= a && b <= span[1] && !closureOverlapping(data, st, a, b);
}
// First instant >= at when the store is open, looking `days` local days ahead; null when none.
function nextOpen(data, store, at, days = 14) {
  const st = storeOf(data, store), t0 = zone.parse(at), d0 = zone.localDate(t0);
  for (let i = 0; i <= days; i++) {
    const date = zone.addDays(d0, i), span = openInterval(data, st, date);
    if (!span) continue;
    let t = Math.max(t0, span[0]);
    while (t < span[1]) {
      const c = closureAt(data, st, t);
      if (!c) return t;
      t = zone.parse(c.until);
    }
  }
  return null;
}
// On-arrival check-in closes 15 minutes before that day's close; null on a closed day.
function checkInBy(data, store, date) {
  const h = hoursOn(data, store, date);
  return h ? zone.atLocal(date, h.close) - data.program.check_in_margin_min * MIN : null;
}

function checkMode(data, store, mode, kind) {
  const st = storeOf(data, store);
  if (!st.modes.includes(mode)) {
    fail('mode_not_offered', st.name + ' offers ' + st.modes.map(m => MODE_NAMES[m] || m).join(', ') + ' pickup, not ' + (MODE_NAMES[mode] || mode) + '.');
  }
  if (kind === 'on_arrival' && !st.on_arrival) fail('mode_not_offered', st.name + ' does not offer on-arrival orders.');
}
function parseOrNull(value) {
  if (typeof value !== 'string') return null;
  try { return zone.parse(value); } catch (e) { return null; }
}

// Timing of a new order: mode_not_offered, then invalid_pickup_time / store_closed. Returns the stored timing fields.
function validateTiming(data, {store, mode, timing}, now) {
  const st = storeOf(data, store), t = zone.parse(now), p = data.program, kind = timing ? timing.kind : null;
  checkMode(data, st, mode, kind);
  const date = zone.localDate(t);
  if (kind === 'asap') {
    const until = t + p.asap_margin_min * MIN;
    if (!openThrough(data, st, t, until)) {
      const h = hoursOn(data, st, date), cl = closureOverlapping(data, st, t, until);
      const why = !isOpen(data, st, t) ? 'it is closed at ' + when(t)
        : 'it closes at ' + (cl ? zone.clock(cl.from) : wall(h.close)) + ', less than ' + p.asap_margin_min + ' minutes after ' + zone.clock(t);
      fail('store_closed', 'ASAP orders need ' + st.name + ' open now and for ' + p.asap_margin_min + ' more minutes; ' + why + ' (' + hoursText(h) + dayName(data, st, date) + ').');
    }
    return {timing:{kind, window_start:null, window_end:null}, release_at:null, check_in_by:null, quoted_ready_at:zone.iso(t + st.lead_min * MIN)};
  }
  if (kind === 'scheduled') {
    const s = p.scheduled, ws = parseOrNull(timing.window_start);
    if (ws === null) fail('invalid_pickup_time', 'A scheduled order needs window_start as an ISO date-time; got ' + JSON.stringify(timing.window_start) + '.');
    if (ws % (s.window_min * MIN) !== 0) fail('invalid_pickup_time', 'Pickup windows start on ' + s.window_min + '-minute marks; ' + zone.clock(ws) + ' is not one.');
    const lo = t + s.min_ahead_min * MIN, hi = t + s.max_ahead_hours * zone.HOUR;
    if (ws < lo || ws > hi) {
      fail('invalid_pickup_time', 'A scheduled window starts ' + s.min_ahead_min + ' minutes to ' + s.max_ahead_hours + ' hours ahead (' + when(lo) + ' to ' + when(hi) +
        '); ' + when(ws) + ' is outside that.');
    }
    const we = ws + s.window_min * MIN, release = ws - st.lead_min * MIN, wsDate = zone.localDate(ws);
    if (!openThrough(data, st, release, we)) {
      fail('store_closed', st.name + ' is not open for the whole span from kitchen release at ' + zone.clock(release) + ' to the window end at ' + zone.clock(we) + ' on ' +
        zone.longDate(ws) + ' (' + hoursText(hoursOn(data, st, wsDate)) + dayName(data, st, wsDate) + (closureOverlapping(data, st, release, we) ? ', closure in effect' : '') + ').');
    }
    return {timing:{kind, window_start:zone.iso(ws), window_end:zone.iso(we)}, release_at:zone.iso(release), check_in_by:null, quoted_ready_at:zone.iso(ws)};
  }
  if (kind === 'on_arrival') {
    const by = checkInBy(data, st, date);
    if (by === null) fail('invalid_pickup_time', st.name + ' is closed on ' + zone.longDate(t) + dayName(data, st, date) + ', so no on-arrival order can be placed today.');
    if (t >= by) fail('invalid_pickup_time', 'On-arrival orders at ' + st.name + ' must be placed before check-in closes at ' + zone.clock(by) + ' (15 minutes before closing); it is ' + zone.clock(t) + '.');
    const next = nextOpen(data, st, t, 0);
    if (next === null || next >= by) fail('store_closed', st.name + ' does not open again before check-in closes at ' + zone.clock(by) + ' on ' + zone.longDate(t) + '.');
    return {timing:{kind, window_start:null, window_end:null}, release_at:null, check_in_by:zone.iso(by), quoted_ready_at:null};
  }
  fail('invalid_pickup_time', 'Timing kind must be asap, scheduled or on_arrival; got ' + JSON.stringify(kind) + '.');
}

// Local dates touched by [from, until) (a closure); an override touches its one date.
function datesBetween(from, until) {
  const a = zone.localDate(from), b = zone.localDate(zone.parse(until) - 1), out = [a];
  for (let d = a; d < b;) out.push(d = zone.addDays(d, 1));
  return out;
}
// store.hours_changed, on the data after the override or closure is stored: is this placed / accepted / preparing order
// now outside hours? scheduled -> the window fails openThrough (rule 5); asap or checked-in on-arrival -> the store is
// not open at `at` (when `at`'s date was affected); on-arrival not checked in and placed on an affected date ->
// check_in_by is recomputed from that date's hours (returned, not stored) and the order is outside when it is <= at or
// no open minute remains in [at, check_in_by).
function outsideHours(data, {order, dates}, at) {
  const t = zone.parse(at), affected = new Set(dates), st = storeOf(data, order.store_id), kind = order.timing.kind;
  if (kind === 'scheduled') return {outside:!openThrough(data, st, order.timing.window_start, order.timing.window_end), check_in_by:null};
  if (kind === 'asap' || order.check_in) return {outside:affected.has(zone.localDate(t)) && !isOpen(data, st, t), check_in_by:null};
  const date = zone.localDate(order.placed_at);
  if (!affected.has(date)) return {outside:false, check_in_by:null};
  const by = checkInBy(data, st, date);
  if (by === null) return {outside:true, check_in_by:null};
  const next = by > t ? nextOpen(data, st, t, 0) : null;
  return {outside:next === null || next >= by, check_in_by:zone.iso(by)};
}

module.exports = {wall, hoursOn, closureAt, closureOverlapping, isOpen, openThrough, nextOpen, checkInBy, checkMode, validateTiming, datesBetween, outsideHours};
