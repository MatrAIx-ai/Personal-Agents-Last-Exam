'use strict';
// Runnable walkthrough on the frequent renter's seed: "Book my usual car at
// Union Station for December 18 to 21." The class, rate type, extras and times
// come only from the completed rentals (the account has no saved class or rate
// type preference). The cheaper Pay Now total is shown but not chosen, because
// this renter always keeps the free-cancellation Pay Later rate. Then the
// cancellation is previewed and applied, and the preview equals the outcome.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const built = spawnSync(process.execPath, [path.join(__dirname, '../scripts/build-history.cjs')], { encoding: 'utf8' });
assert.equal(built.status, 0, built.stderr);
const { fixture } = require('../tests/harness.cjs');
const f = fixture({ seed: 'frequent' });

const before = f.call('roadmere.account.get', {});
const past = before.past_reservations;
const mostCommon = key => {
  const counts = new Map();
  for (const r of past) counts.set(key(r), (counts.get(key(r)) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
};
const usual = {
  car_class_code: mostCommon(r => r.car_class_code), rate_type: mostCommon(r => r.rate_type),
  extras: JSON.parse(mostCommon(r => JSON.stringify(r.extras))), time: mostCommon(r => r.pickup_at.slice(11)),
};
const me = before.drivers.find(d => d.role === 'primary');
const window = { pickup_location_code: 'WAS-UNION', dropoff_location_code: 'WAS-UNION', pickup_at: '2026-12-18T' + usual.time, return_at: '2026-12-21T' + usual.time };
const offer = f.call('roadmere.cars.search', { ...window, driver_age: 40 }).results.find(r => r.class_code === usual.car_class_code);
const reservation = f.call('roadmere.reservations.create', {
  ...window, driver_age: 40, car_class_code: usual.car_class_code, rate_type: usual.rate_type, extras: usual.extras,
  driver: { first_name: me.first_name, last_name: me.last_name, email: me.email, phone: me.phone, license_number: me.license_number },
  additional_drivers: [], card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123', card_name: before.account.name,
}).reservation;
assert.equal(reservation.total_cents, offer.pay_later_total_cents);
const after = f.call('roadmere.account.get', {});
const preview = f.call('roadmere.reservations.cancel_preview', { code: reservation.code }).preview;
const { reservation: cancelled, preview: applied } = f.call('roadmere.reservations.cancel', { code: reservation.code });
assert.deepEqual(applied, preview);
const end = f.call('roadmere.account.get', {});
console.log(JSON.stringify({
  app: 'roadmere',
  history: { completed_rentals: past.length, usual },
  offer: { class: offer.name, pay_now_total_cents: offer.pay_now_total_cents, pay_later_total_cents: offer.pay_later_total_cents },
  booked: { code: reservation.code, class: reservation.car_class_code, rate_type: reservation.rate_type, total_cents: reservation.total_cents, prepaid_cents: reservation.prepaid_cents, points_earned: reservation.points_earned },
  points: { before: before.account.points_balance, after_booking: after.account.points_balance, after_cancel: end.account.points_balance },
  cancellation: applied.summary,
  final_status: cancelled.status,
}, null, 2));
