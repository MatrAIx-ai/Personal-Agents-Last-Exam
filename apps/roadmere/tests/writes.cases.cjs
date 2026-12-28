'use strict';
// Reservation writes: modification and cancellation rules (required by business.test.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');

const LOC = 'WAS-UNION';
const WINDOW = { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00' };
const DRIVER = { first_name: 'Casey', last_name: 'Rivera', email: 'casey@example.com', phone: '202-555-0100', license_number: 'DC-1234567' };
const CARD = { card_number: '4242 4242 4242 4242', card_expiry: '12/28', card_cvv: '123', card_name: 'Casey Rivera' };
const book = (f, args = {}) => f.call('roadmere.reservations.create', { ...WINDOW, driver_age: 30, car_class_code: 'IFAR', rate_type: 'paynow', extras: [], driver: DRIVER, additional_drivers: [], ...CARD, ...args }).reservation;
const mod = (r, args = {}) => ({ code: r.code, pickup_at: r.pickup_at, return_at: r.return_at, dropoff_location_code: r.dropoff_location_code, car_class_code: r.car_class_code, ...args });
function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }

test('Pay Now modification: preview equals the outcome, the difference is charged or refunded to the card, points follow, the code stays', () => {
  const f = fixture();
  const r = book(f);
  const up = f.call('roadmere.reservations.modify_preview', mod(r, { pickup_at: '2026-12-10T10:00', return_at: '2026-12-13T10:00' })).preview;
  assert.deepEqual([up.old_total_cents, up.new_total_cents, up.delta_cents, up.additional_charge_cents, up.refund_cents, up.waived_cents], [17650, 20338, 2688, 2688, 0, 0]);
  const out = f.call('roadmere.reservations.modify', mod(r, { pickup_at: '2026-12-10T10:00', return_at: '2026-12-13T10:00' }));
  assert.deepEqual(out.preview, up);
  assert.equal(out.reservation.code, r.code);
  assert.deepEqual([out.reservation.total_cents, out.reservation.prepaid_cents, out.reservation.due_at_counter_cents], [20338, 20338, 0]);
  assert.deepEqual(out.reservation.changes.map(c => [c.kind, c.delta_cents, c.settled_by]), [['modified', 2688, 'card_charge']]);
  const acct = f.call('roadmere.account.get', {});
  assert.equal(acct.account.points_balance, out.reservation.points_earned);
  assert.equal(acct.ledger[0].kind, 'points_adjustment');
  assert.equal(acct.ledger[0].points_delta, up.points_delta);
  const down = f.call('roadmere.reservations.modify', mod(out.reservation, { car_class_code: 'ICAR' }));
  assert.equal(down.preview.refund_cents, -down.preview.delta_cents);
  assert.equal(down.reservation.changes.at(-1).settled_by, 'card_refund');
});

test('Pay Later modification changes the amount due at the counter only', () => {
  const f = fixture();
  const r = book(f, { rate_type: 'paylater' });
  const out = f.call('roadmere.reservations.modify', mod(r, { return_at: '2026-12-13T10:00' }));
  assert.equal(out.preview.additional_charge_cents, 0);
  assert.equal(out.reservation.prepaid_cents, 0);
  assert.equal(out.reservation.due_at_counter_cents, out.reservation.total_cents);
  assert.equal(out.reservation.changes[0].settled_by, 'at_counter');
  assert.equal(out.reservation.breakdown.days, 4);
});

test('modification refusals change nothing: no change, Pay Now not offered, no rate, past pickup, cancelled or started rental, unknown code', () => {
  const f = fixture();
  const r = book(f, { pickup_at: '2026-12-21T10:00', return_at: '2026-12-24T10:00' });
  unchanged(f, () => f.call('roadmere.reservations.modify', mod(r)), /Nothing to change/);
  unchanged(f, () => f.call('roadmere.reservations.modify', mod(r, { pickup_at: '2026-12-22T10:00', car_class_code: 'SFAR' })), /Pay Now is not offered/);
  unchanged(f, () => f.call('roadmere.reservations.modify', mod(r, { pickup_at: '2026-12-31T10:00', return_at: '2027-01-02T10:00' })), /No Midsize SUV 2WD rate/);
  unchanged(f, () => f.call('roadmere.reservations.modify', mod(r, { pickup_at: '2026-11-28T10:00' })), /in the past/);
  unchanged(f, () => f.call('roadmere.reservations.modify_preview', mod(r, { code: 'Z000000000' })), /Reservation not found/);
  f.setNow('2026-12-21T11:00:00-05:00');
  unchanged(f, () => f.call('roadmere.reservations.modify', mod(r, { return_at: '2026-12-25T10:00' })), /already started/);
  unchanged(f, () => f.call('roadmere.reservations.cancel', { code: r.code }), /already started/);
  const g = fixture({ seed: 'occasional' });
  const cancelled = g.call('roadmere.reservations.list', { status: 'cancelled' }).reservations[0];
  unchanged(g, () => g.call('roadmere.reservations.modify', mod(cancelled, { car_class_code: 'ICAR' })), /already cancelled/);
  const done = g.call('roadmere.reservations.list', { status: 'completed' }).reservations[0];
  unchanged(g, () => g.call('roadmere.reservations.cancel_preview', { code: done.code }), /already started/);
});

test('the Pay Now cancellation fee is capped at the prepaid amount and the preview always equals the outcome', () => {
  const f = fixture();
  const cheap = book(f, { pickup_at: '2026-12-09T10:00', return_at: '2026-12-09T15:00', car_class_code: 'EXAR' });
  assert.ok(cheap.prepaid_cents < 20000);
  f.setNow('2026-12-08T12:00:00-05:00');
  const p = f.call('roadmere.reservations.cancel_preview', { code: cheap.code }).preview;
  assert.deepEqual([p.fee_cents, p.refund_cents, p.fee_waived_cents], [cheap.prepaid_cents, 0, 0]);
  assert.deepEqual(f.call('roadmere.reservations.cancel', { code: cheap.code }).preview, p);
});

test('stale version and failed writes leave state unchanged (harness emulates the all-or-nothing commit)', () => {
  const f = fixture();
  unchanged(f, () => book(f, { card_cvv: '1' }), /Security code/);
  unchanged(f, () => book(f, { driver: { ...DRIVER, email: 'not-an-email' } }), /valid email/);
  unchanged(f, () => book(f, { additional_drivers: [{ first_name: 'Theo', last_name: 'Okafor', age: 18 }] }), /at least 20/);
  assert.equal(f.data.reservations.length, 0);
});
