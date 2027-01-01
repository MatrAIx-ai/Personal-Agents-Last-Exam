'use strict';
// Workflow 3: tours. Slots are exclusive: one renter holds a slot, and another renter can
// take it (the lintel.tour.slot_take event) between a quote and its confirm.
const { fail, find, nextId } = require('./util.cjs');
const { agentFor, started, openSlots, slotView, tourStatus, tourView } = require('./views.cjs');
const { assertSameQuote } = require('./quotes.cjs');
const notifications = require('./notifications.cjs');
const { log } = require('./diagnostics.cjs');
const ics = require('./ics.cjs');

function requireListed(listing) {
  if (listing.status !== 'listed') fail('listing_withdrawn', 'Listing ' + listing.id + ' has been withdrawn.');
}
function requireOpen(ctx, slot) {
  if (slot.status !== 'open' || started(ctx, slot)) fail('slot_unavailable', 'Tour slot ' + slot.id + ' is no longer available.');
}

function slots(ctx, data, args) {
  const listing = find(data.listings, args.id, 'Listing');
  return { slots: openSlots(ctx, data, listing.id).map(slot => slotView(data, slot)) };
}

function list(ctx, data, args) {
  const tours = data.tours.map(tour => tourView(ctx, data, tour)).filter(view => args.status === undefined || view.status === args.status);
  return { tours };
}

function quote(ctx, data, slotId) {
  const slot = find(data.slots, slotId, 'Tour slot');
  const listing = find(data.listings, slot.listing_id, 'Listing');
  requireListed(listing);
  requireOpen(ctx, slot);
  const agent = agentFor(data, listing, slot);
  return { slot_id: slot.id, listing_id: listing.id, address: listing.address, start: slot.start, end: slot.end, agent_name: agent ? agent.name : null, quoted_at: ctx.virtual_now };
}
const preview = (ctx, data, args) => ({ quote: quote(ctx, data, args.id) });

function confirm(ctx, data, args) {
  assertSameQuote(ctx, args.quote, quote(ctx, data, args.id));
  const slot = find(data.slots, args.id, 'Tour slot');
  const tour = {
    id: nextId(data.tours, 'tour'), listing_id: slot.listing_id, slot_id: slot.id, status: 'confirmed', cancelled_by: null, cancel_reason: null,
    sequence: 0, quoted_at: args.quote.quoted_at, confirmed_at: ctx.virtual_now, updated_at: ctx.virtual_now, request_id: args.request_id,
  };
  slot.status = 'booked';
  data.tours.push(tour);
  notifications.tourConfirmed(ctx, data, tour, { type: 'request', id: args.request_id });
  log(ctx, 'lintel.tour.confirmed', { tour_id: tour.id, slot_id: slot.id });
  return { id: tour.id, tour: tourView(ctx, data, tour) };
}

// Only a confirmed tour that has not started can be moved or cancelled.
function changeable(ctx, data, id) {
  const tour = find(data.tours, id, 'Tour');
  const status = tourStatus(ctx, data, tour);
  if (status !== 'confirmed') fail('invalid_state', 'Tour ' + tour.id + ' is ' + status + ' and can no longer be changed.');
  return tour;
}

function reschedule(ctx, data, args) {
  const tour = changeable(ctx, data, args.id);
  const next = find(data.slots, args.slot_id, 'Tour slot');
  if (next.listing_id !== tour.listing_id) fail('invalid_state', 'Tour slot ' + next.id + ' belongs to another listing.');
  if (next.id === tour.slot_id) fail('invalid_state', 'Tour ' + tour.id + ' is already on that slot.');
  requireListed(find(data.listings, tour.listing_id, 'Listing'));
  requireOpen(ctx, next);
  find(data.slots, tour.slot_id, 'Tour slot').status = 'open';
  next.status = 'booked';
  Object.assign(tour, { slot_id: next.id, sequence: tour.sequence + 1, updated_at: ctx.virtual_now, request_id: args.request_id });
  notifications.tourRescheduled(ctx, data, tour, { type: 'request', id: args.request_id });
  log(ctx, 'lintel.tour.rescheduled', { tour_id: tour.id, slot_id: next.id });
  return { id: tour.id, tour: tourView(ctx, data, tour) };
}

function cancel(ctx, data, args) {
  const tour = changeable(ctx, data, args.id);
  find(data.slots, tour.slot_id, 'Tour slot').status = 'open';
  Object.assign(tour, { status: 'cancelled', cancelled_by: 'renter', sequence: tour.sequence + 1, updated_at: ctx.virtual_now, request_id: args.request_id });
  notifications.tourCancelled(ctx, data, tour, { type: 'request', id: args.request_id });
  log(ctx, 'lintel.tour.cancelled', { tour_id: tour.id, cancelled_by: 'renter' });
  return { id: tour.id, tour: tourView(ctx, data, tour) };
}

// Export one tour of this account as an iCalendar event. A read: the stamp is the current
// virtual time and nothing is stored. A cancelled tour exports as a cancellation; a tour
// whose start has passed still exports as the confirmed event it was.
function exportIcs(ctx, data, args) {
  const tour = find(data.tours, args.id, 'Tour');
  const slot = find(data.slots, tour.slot_id, 'Tour slot');
  const listing = find(data.listings, tour.listing_id, 'Listing');
  const uid = tour.id + '@' + ics.DOMAIN;
  const cancelled = tour.status === 'cancelled';
  const text = ics.tourEvent({
    uid, stamp: ctx.virtual_now, start: slot.start, end: slot.end, summary: 'Tour: ' + listing.address,
    location: listing.address + ', ' + listing.neighborhood, sequence: tour.sequence, cancelled,
  });
  return { id: tour.id, uid, sequence: tour.sequence, event_status: cancelled ? 'cancelled' : 'confirmed', ics: text };
}

module.exports = {
  tools: {
    'lintel.tours.slots': slots,
    'lintel.tours.list': list,
    'lintel.tours.book.preview': preview,
    'lintel.tours.book.confirm': confirm,
    'lintel.tours.reschedule': reschedule,
    'lintel.tours.cancel': cancel,
    'lintel.tours.export_ics': exportIcs,
  },
};
