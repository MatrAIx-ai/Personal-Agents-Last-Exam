'use strict';
// Runnable walkthrough on the minimal fixture: read the catalog, search
// the real Dec 9, 2026 WASX10 snapshot, quote and book the Midsize SUV
// Pay Now, find the reservation, preview a modification, then preview
// and apply a cancellation and show the applied refund equals the
// preview and the points were clawed back.
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const money = c => '$' + (c / 100).toFixed(2);

const catalog = f.call('hertz.catalog.get', {});
console.log(`Catalog: ${catalog.locations.length} location (${catalog.locations[0].name}), ${catalog.classes.length} car classes, snapshot ${catalog.snapshot.entries} class-day rows over ${catalog.snapshot.pickup_dates.length} pickup dates`);

const search = f.call('hertz.cars.search', {
  pickup_location_code: 'WASX10', dropoff_location_code: 'WASX10',
  pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00', driver_age: 30,
});
assert.equal(search.results.length, 11);
const rogue = search.results.find(r => r.class_code === 'IFAR');
console.log(`Search WASX10 2026-12-09 (3 days): ${search.results.length} classes; Midsize SUV 2WD (Nissan Rogue) ${money(rogue.pay_now_daily_cents)}/day, Pay Now ${money(rogue.pay_now_total_cents)}, Pay Later ${money(rogue.pay_later_total_cents)}`);

const quote = f.call('hertz.cars.quote', {
  pickup_location_code: 'WASX10', dropoff_location_code: 'WASX10',
  pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00', driver_age: 30,
  car_class_code: 'IFAR', rate_type: 'paynow', extras: [],
}).breakdown;
assert.equal(quote.total_cents, rogue.pay_now_total_cents);
console.log(`Quote: base ${money(quote.base_after_discount_cents)} + license ${money(quote.vehicle_licensing_cents)} + tax ${money(quote.tax_cents)} = ${money(quote.total_cents)}; deposit authorization ${money(quote.deposit_cents)}; earns ${quote.points_earned} points`);

const reservation = f.call('hertz.reservations.create', {
  pickup_location_code: 'WASX10', dropoff_location_code: 'WASX10',
  pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00', driver_age: 30,
  car_class_code: 'IFAR', rate_type: 'paynow', extras: [],
  driver: { first_name: 'Casey', last_name: 'Rivera', email: 'casey@example.com', phone: '202-555-0100', license_number: 'D123-4567-8901' },
  card_number: '4242 4242 4242 4242',
}).reservation;
assert.match(reservation.code, /^[A-Z][0-9]{9}$/);
console.log(`Booked ${reservation.code}: ${money(reservation.total_cents)} prepaid on card ••${reservation.card_last4}, earned ${reservation.points_earned} points`);

const found = f.call('hertz.reservations.find', { code: reservation.code, last_name: 'Rivera' }).reservation;
assert.equal(found.id, reservation.id);
console.log(`Manage lookup by code + last name found ${found.code} (${found.status})`);

const modPreview = f.call('hertz.reservations.modify_preview', {
  code: reservation.code, pickup_at: '2026-12-10T10:00', return_at: '2026-12-13T10:00',
  dropoff_location_code: 'WASX10', car_class_code: 'IFAR',
});
console.log(`Modify preview to Dec 10 pickup: new total ${money(modPreview.breakdown.total_cents)}, additional charge ${money(modPreview.additional_charge_cents)}, points delta ${modPreview.points_delta}`);

const preview = f.call('hertz.reservations.cancel_preview', { code: reservation.code }).preview;
const { reservation: cancelled, preview: applied } = f.call('hertz.reservations.cancel', { code: reservation.code });
assert.deepEqual(applied, preview);
console.log(`Cancel preview for ${preview.code}: fee ${money(preview.fee_cents)}, refund ${money(preview.refund_cents)}, points clawed back ${preview.points_clawed_back}`);
console.log('Cancelled: applied refund equals the preview (true)');

const account = f.call('hertz.account.get', {});
console.log(`Gold Plus account: ${account.account.points_balance} points, ledger entries ${account.ledger.length}`);
