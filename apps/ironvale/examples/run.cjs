'use strict';
// Runnable walkthrough on the commuter seed: "Book my usual train to Washington
// for Friday, December 18." The usual train, class and payment come from the
// commuter's history (train 2103, Business, eVoucher before card). Then the
// cancellation is previewed and applied, and the preview equals the refund.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const built = spawnSync(process.execPath, [path.join(__dirname, '../scripts/build-history.cjs')], { encoding: 'utf8' });
assert.equal(built.status, 0, built.stderr);
const { fixture } = require('../tests/harness.cjs');
const f = fixture({ seed: 'commuter' });

const before = f.call('ironvale.account.get', {});
const past = f.call('ironvale.bookings.list', { status: 'completed' }).bookings;
const counts = {};
for (const b of past) { const k = b.legs[0].train_number + ' ' + b.legs[0].fare_label; counts[k] = (counts[k] || 0) + 1; }
const usual = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
assert.equal(usual, '2103 Business');
const trains = f.call('ironvale.trains.search', { from: 'NYP', to: 'WAS', date: '2026-12-18' }).trains;
const train = trains.find(t => t.train_number === 2103);
const fare = train.fares.find(x => x.label === 'Business');
const payment = before.preferences.payment_order.find(m => m === 'evoucher' ? before.account.evoucher_cents >= fare.price_cents : true);
const booking = f.call('ironvale.bookings.create', {
  train_key: train.train_key, fare_id: fare.id, adults: 1, children: 0, passenger_names: [before.account.name],
  contact_email: before.account.email, payment_method: payment,
}).booking;
const preview = f.call('ironvale.bookings.cancel_preview', { booking_id: booking.id }).refund;
const { booking: cancelled, refund } = f.call('ironvale.bookings.cancel', { booking_id: booking.id });
assert.deepEqual(refund, preview);
const after = f.call('ironvale.account.get', {});
console.log(JSON.stringify({
  app: 'ironvale',
  usual_train: usual, completed_trips: past.length,
  booked: { code: booking.code, train: booking.legs[0].train_number, date: booking.depart_date, class: booking.legs[0].fare_label, payment: booking.payment_method, total_cents: booking.total_cents },
  refund,
  account_before: { points_balance: before.account.points_balance, evoucher_cents: before.account.evoucher_cents },
  account_after: { points_balance: after.account.points_balance, evoucher_cents: after.account.evoucher_cents },
  final_booking_status: cancelled.status,
}, null, 2));
