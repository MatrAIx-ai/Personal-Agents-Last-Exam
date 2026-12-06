'use strict';
// Runnable walkthrough on the minimal fixture: search the real Dec 23, 2026
// snapshot, book the first train's Coach fare by simulated card, preview the
// cancellation, then cancel and show the applied refund and balances.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();

const before = f.call('amtrak.account.get', {});
const trains = f.call('amtrak.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-23' }).trains;
assert.equal(trains.length, 47);
const train = trains[0];
const fare = train.fares.find(x => x.id === 'coach');
const leg = {
  direction: 'outbound', train_key: train.train_key, train_number: train.train_number, train_name: train.train_name,
  from_code: train.from_code, to_code: train.to_code, date: train.date, depart_time: train.depart_time,
  arrive_time: train.arrive_time, duration_min: train.duration_min, fare_id: fare.id, fare_label: fare.label,
  class_name: fare.class_name, policy: fare.policy, price_cents: fare.price_cents, points: fare.points,
};
const booking = f.call('amtrak.bookings.create', {
  trip_type: 'oneway', legs: [leg], adults: 1, children: 0, passenger_names: ['Casey Rivera'],
  contact_email: 'casey@example.com', payment_method: 'card', card_number: '424242424242',
}).booking;
const preview = f.call('amtrak.bookings.cancel_preview', { booking_id: booking.id }).refund;
const { booking: cancelled, refund } = f.call('amtrak.bookings.cancel', { booking_id: booking.id });
assert.deepEqual(refund, preview);
const after = f.call('amtrak.account.get', {});
console.log(JSON.stringify({
  app: 'amtrak',
  search: { route: 'NYP->WAS', date: '2026-12-23', trains: trains.length },
  booked: { code: booking.code, train: booking.legs[0].train_number, total_cents: booking.total_cents, points_earned: booking.points_earned },
  refund,
  account_before: { points_balance: before.points_balance, evoucher_cents: before.evoucher_cents },
  account_after: { points_balance: after.points_balance, evoucher_cents: after.evoucher_cents },
  final_booking_status: cancelled.status,
}, null, 2));
