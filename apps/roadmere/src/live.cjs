'use strict';
// The rates and opening times as the run sees them: catalog rates with the run's
// event overlay applied. The overlay lives in App state (rate_changes and
// location_closures, written by events); the catalog itself never changes.
const K = require('./catalog.cjs');

// The rate change in effect for a location, pickup date and class (the latest
// applied one), or null.
function rateChange(data, location, date, cls) {
  let hit = null;
  for (const c of data.rate_changes || []) if (c.location_code === location && c.pickup_date === date && c.class_code === cls) hit = c;
  return hit;
}
// A catalog row with a rate change's totals in place of the crawled ones. The
// displayed daily rates follow the new totals.
function changedRow(row, change, taxRate) {
  return {
    ...row, pay_now_total_cents: change.pay_now_total_cents, pay_later_total_cents: change.pay_later_total_cents,
    pay_now_offered: change.pay_now_total_cents != null,
    pay_now_daily_display_cents: change.pay_now_total_cents != null ? K.derivedDaily(change.pay_now_total_cents, taxRate) : row.pay_now_daily_display_cents,
    pay_later_daily_display_cents: K.derivedDaily(change.pay_later_total_cents, taxRate),
  };
}
// { row, rate_event_id } for a pickup date and class as the run sees it now.
function liveRow(data, location, date, cls) {
  const row = K.rateRow(location, date, cls);
  if (!row) return { row: null, rate_event_id: null };
  const change = rateChange(data, location, date, cls);
  return change ? { row: changedRow(row, change, K.locationByCode(location).tax_rate), rate_event_id: change.event_id } : { row, rate_event_id: null };
}
// The row a stored reservation was priced on (its rate_event_id names the rate change, if any).
function pricedRow(data, location, date, cls, rateEventId) {
  const row = K.rateRow(location, date, cls);
  if (!row || rateEventId == null) return row;
  const change = (data.rate_changes || []).find(c => c.event_id === rateEventId && c.location_code === location && c.pickup_date === date && c.class_code === cls);
  return change ? changedRow(row, change, K.locationByCode(location).tax_rate) : null;
}

// The closure that a local time at a location falls inside, or null. Closures
// are [closed_from, closed_until) instants.
function closureAt(data, location, local) {
  const t = K.localInstant(local);
  for (const c of data.location_closures || []) {
    if (c.location_code === location && t >= Date.parse(c.closed_from) && t < Date.parse(c.closed_until)) return c;
  }
  return null;
}
const closureFor = (data, pickupLocation, pickupAt, dropoffLocation, returnAt) => closureAt(data, pickupLocation, pickupAt) || closureAt(data, dropoffLocation, returnAt);

module.exports = { rateChange, changedRow, liveRow, pricedRow, closureAt, closureFor };
