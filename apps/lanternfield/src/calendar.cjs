'use strict';
// One calendar per listing. A night is unavailable only because of a recorded booking or a recorded host block:
// the dataset's bookings of other guests and host blocks (generated), the account's own bookings, and host
// blocks, unblocks and host-cancellation blocks applied by events (data.overlay.calendar_ops, in order).
// There is no other source of unavailability. Prices: the dataset nightly price, replaced by the latest price
// change event covering the night. Every calendar change bumps the listing's calendar version, which expires
// earlier quotes and change previews.
const D = require('./dataset.cjs');
const { nightsOf } = require('./util.cjs');

const occupancyCache = new Map(), blockCache = new Map();
// Dataset bookings that hold nights: confirmed, and not one of the loaded account's own (the seed holds those).
function datasetOccupancy(listingId, accountId) {
  const key = listingId + '|' + accountId;
  if (!occupancyCache.has(key)) {
    const m = new Map();
    for (const s of D.load().staysByListing.get(listingId) || []) {
      if (s.status !== 'confirmed' || s.account_ref === accountId) continue;
      for (const n of nightsOf(s.check_in, s.check_out)) m.set(n, s.stay_id);
    }
    occupancyCache.set(key, m);
  }
  return occupancyCache.get(key);
}
function datasetBlocks(listingId) {
  if (!blockCache.has(listingId)) {
    const m = new Map();
    for (const b of D.load().blocksByListing.get(listingId) || []) for (const n of nightsOf(b.from, b.to)) m.set(n, b.block_id);
    blockCache.set(listingId, m);
  }
  return blockCache.get(listingId);
}
const ownStays = (data, listingId, exclude) => data.bookings.filter(b => b.kind === 'stay' && b.status === 'confirmed' && b.listing_id === listingId && b.booking_id !== exclude);

// Status of one night with the record that causes it.
function night(data, listingId, date, exclude = null) {
  for (const b of ownStays(data, listingId, exclude)) if (b.check_in <= date && date < b.check_out) return { status: 'booked', source: { kind: 'booking', id: b.booking_id } };
  const stay = datasetOccupancy(listingId, data.account_id).get(date);
  if (stay) return { status: 'booked', source: { kind: 'stay', id: stay } };
  const blockId = datasetBlocks(listingId).get(date);
  let blocked = blockId ? { kind: 'host_block', id: blockId } : null;
  for (const op of data.overlay.calendar_ops) {
    if (op.listing_id !== listingId || !(op.from <= date && date < op.to)) continue;
    if (op.kind === 'block') blocked = { kind: op.origin === 'host_cancellation' ? 'host_cancellation_block' : 'host_block', id: op.op_id };
    else if (op.kind === 'unblock') blocked = null;
  }
  return blocked ? { status: 'blocked', source: blocked } : { status: 'available', source: null };
}
function price(data, listingId, date) {
  let p = D.basePrice(listingId, date);
  for (const op of data.overlay.calendar_ops) if (op.kind === 'price' && op.listing_id === listingId && op.from <= date && date < op.to) p = op.nightly_price_cents;
  return p;
}
const version = (data, listingId) => data.overlay.calendar_versions[listingId] || 0;
function inCalendar(date) {
  const c = D.load().rules.calendar;
  return date >= c.first_night && date <= c.last_night;
}
// The first night in [checkIn, checkOut) that is not available, or null.
function firstUnavailable(data, listingId, checkIn, checkOut, exclude = null) {
  for (const n of nightsOf(checkIn, checkOut)) { const s = night(data, listingId, n, exclude); if (s.status !== 'available') return { date: n, ...s }; }
  return null;
}
module.exports = { night, price, version, inCalendar, firstUnavailable, datasetOccupancy };
