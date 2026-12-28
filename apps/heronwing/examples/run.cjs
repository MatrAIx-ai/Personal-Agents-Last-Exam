'use strict';
// Runnable walkthrough on the credit user's seed: "Book me the same trip as
// last time, for December 16." The flight and cabin come from the latest
// completed booking (HWA 2420, Main Cabin); the travel credit is applied before
// the card, following the saved payment order. Then the cancellation is
// previewed and applied, and the preview equals the refund.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const built = spawnSync(process.execPath, [path.join(__dirname, '../scripts/build-history.cjs')], { encoding: 'utf8' });
assert.equal(built.status, 0, built.stderr);
const { fixture } = require('../tests/harness.cjs');
const f = fixture({ seed: 'credit' });

const before = f.call('heronwing.account.get', {});
const last = before.past_bookings[0].segments[0];
const offer = f.call('heronwing.flights.search', { from_code: last.from_code, to_code: last.to_code, date: '2026-12-16', adults: 1, children: 0 })
  .flights.find(x => x.flight_number === last.flight_number);
const fare = offer.fares.find(x => x.product_id === last.fare_product_id);
const method = before.preferences.payment_order.find(m => m === 'travel_credit' ? before.account.travel_credit_cents > 0 : true);
const me = before.travelers.find(t => t.account_holder);
const booking = f.call('heronwing.bookings.create', {
  trip_type: 'oneway', return_leg: null, adults: 1, children: 0,
  outbound: { from_code: offer.from_code, to_code: offer.to_code, date: offer.date, flight_number: offer.flight_number, fare_product_id: fare.product_id },
  passengers: [{ pax_type: 'adult', first_name: me.first_name, last_name: me.last_name, dob: me.dob, gender: me.gender, loyalty_number: me.loyalty_number }],
  contact_email: before.account.email, payment_method: method,
  card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123', card_name: before.account.name,
}).booking;
const after = f.call('heronwing.account.get', {});
const preview = f.call('heronwing.bookings.cancel_preview', { booking_id: booking.id }).preview;
const { booking: cancelled, preview: applied } = f.call('heronwing.bookings.cancel', { booking_id: booking.id });
assert.deepEqual(applied, preview);
const end = f.call('heronwing.account.get', {});
console.log(JSON.stringify({
  app: 'heronwing',
  last_trip: { flight: last.flight_number, date: last.date, cabin: last.fare_product_name },
  booked: { code: booking.code, flight: booking.segments[0].flight_number, date: booking.segments[0].date, cabin: booking.segments[0].fare_product_name, total_cents: booking.total_cents, travel_credit_used_cents: booking.travel_credit_used_cents, card_charged_cents: booking.card_charged_cents },
  travel_credit: { before: before.account.travel_credit_cents, after_booking: after.account.travel_credit_cents, after_cancel: end.account.travel_credit_cents },
  refund: applied.summary,
  final_booking_status: cancelled.status,
}, null, 2));
