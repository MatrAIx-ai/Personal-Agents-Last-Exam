'use strict';
// Business cases for the implementation review of Dec 30, 2026 (points 7, 8, 9,
// 13, 14 and 15). Required by business.test.cjs; the page side of every point is
// in browser.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const E = require('../src/events.cjs');
const { fixture } = require('./harness.cjs');

const LOC = 'WAS-UNION';
const ROOT = path.resolve(__dirname, '..');
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123', card_name: 'Jordan Hale' };
const JORDAN = { first_name: 'Jordan', last_name: 'Hale', email: 'jordan.hale@example.com', phone: '202-555-0147', license_number: 'DC-5530192' };
const usual = { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40, car_class_code: 'ICAR', rate_type: 'paynow', extras: [], driver: JORDAN, additional_drivers: [], ...CARD };
const book = (f, args = {}) => f.call('roadmere.reservations.create', { ...usual, ...args }).reservation;
const byCode = (f, code) => f.call('roadmere.reservations.list', {}).reservations.find(r => r.code === code);
let seq = 0;
const ev = (operation, at, payload) => ({ event_id: 'evt-review-' + (++seq), at, operation, payload });
const swapTo = (at, code, to) => ev('roadmere.vehicle.swapped', at, { confirmation_code: code, account_id: null, location_id: LOC, pickup_date: null, from_class: null, to_class: to, reason: 'class_unavailable' });

test('review 7: the closure waiver is only the price difference of moving the same rental, and the reservation shows one total', () => {
  const f = fixture({ seed: 'frequent' });
  const r = book(f);
  assert.equal(r.total_cents, 20002);
  f.event(ev('roadmere.location.closed', '2026-12-02T09:00:00-05:00', { location_id: LOC, closed_from: '2026-12-18T00:00:00-05:00', closed_until: '2026-12-19T00:00:00-05:00', reason: 'facility' }));
  const move = { code: r.code, dropoff_location_code: LOC };
  // The same rental (ICAR, 3 days) moved to Dec 25: the rise of $88.33 is waived, the total stays $200.02.
  const same = f.call('roadmere.reservations.modify_preview', { ...move, pickup_at: '2026-12-25T10:00', return_at: '2026-12-28T10:00', car_class_code: 'ICAR' }).preview;
  assert.deepEqual([same.breakdown.total_cents, same.waived_cents, same.new_total_cents, same.additional_charge_cents], [28835, 8833, 20002, 0]);
  // The review's case: a Minivan for 30 days. Only the same $88.33 is waived; the rest is charged.
  const big = f.call('roadmere.reservations.modify_preview', { ...move, pickup_at: '2026-12-25T10:00', return_at: '2027-01-24T10:00', car_class_code: 'MVAR' }).preview;
  assert.equal(big.waived_cents, 8833);
  assert.equal(big.new_total_cents, big.breakdown.total_cents - 8833);
  assert.equal(big.additional_charge_cents, big.new_total_cents - 20002);
  const done = f.call('roadmere.reservations.modify', { ...move, pickup_at: '2026-12-25T10:00', return_at: '2027-01-24T10:00', car_class_code: 'MVAR' }).reservation;
  assert.deepEqual([done.total_cents, done.prepaid_cents, done.adjustment_cents], [big.new_total_cents, big.new_total_cents, 8833], 'total and paid now agree');
  assert.equal(done.breakdown.total_cents - done.adjustment_cents, done.total_cents);
});

test('review 8: the class rank is labelled as the App\'s own rule, not the reference site\'s list order', () => {
  for (const file of ['SPEC.md', 'contribution/dataset.json']) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.match(text, /own rule/, file);
    assert.doesNotMatch(text, /rank by their order on the reference site|order of the classes in the crawled\s+results list/, file);
  }
});

test('review 9: a rental whose return time has passed is completed in every read and before every write; reads change nothing', () => {
  const f = fixture({ seed: 'frequent' });
  const r = book(f, { pickup_at: '2026-12-14T10:00', return_at: '2026-12-17T10:00' });
  f.setNow('2026-12-15T09:00:00-05:00');
  assert.equal(byCode(f, r.code).status, 'confirmed', 'picked up, not returned: still confirmed (the pages say Picked up)');
  assert.throws(() => f.call('roadmere.reservations.cancel_preview', { code: r.code }), /already started/);
  f.setNow('2026-12-20T09:00:00-05:00');
  assert.equal(byCode(f, r.code).status, 'completed');
  assert.ok(!f.call('roadmere.reservations.list', { status: 'confirmed' }).reservations.some(x => x.code === r.code));
  const acc = f.call('roadmere.account.get', {});
  assert.ok(acc.past_reservations.some(x => x.code === r.code));
  assert.equal(f.data.reservations.find(x => x.code === r.code).status, 'confirmed', 'a read does not write');
  book(f, { pickup_at: '2026-12-26T10:00', return_at: '2026-12-29T10:00' });
  assert.equal(f.data.reservations.find(x => x.code === r.code).status, 'completed', 'a write stores the settled status');
});

test('review 13: an expired card is refused for Pay Now and Pay Later and nothing is stored; the current month is accepted', () => {
  const f = fixture({ seed: 'frequent' });
  const before = f.data;
  for (const rate_type of ['paynow', 'paylater']) {
    for (const card_expiry of ['01/20', '11/26']) assert.throws(() => book(f, { rate_type, card_expiry }), e => e.code === 'invalid_card' && /expired/.test(e.message));
  }
  assert.deepEqual(f.data, before);
  assert.equal(book(f, { card_expiry: '12/26' }).status, 'confirmed');
});

test('review 14: a swap is measured from the priced class, so upgrade then swap back keeps the booked $200.02', () => {
  const f = fixture({ seed: 'frequent' });
  const r = book(f);
  f.event(swapTo('2026-12-05T09:00:00-05:00', r.code, 'FRDR'));
  const up = byCode(f, r.code);
  assert.deepEqual([up.car_class_code, up.priced_class_code, up.total_cents], ['FRDR', 'ICAR', 20002]);
  assert.equal(E.swapOutcome(f.data, f.data.reservations.find(x => x.code === r.code), 'ICAR').difference_cents, 0);
  f.event(swapTo('2026-12-06T09:00:00-05:00', r.code, 'ICAR'));
  const back = byCode(f, r.code);
  assert.deepEqual([back.car_class_code, back.priced_class_code, back.total_cents, back.prepaid_cents], ['ICAR', 'ICAR', 20002, 20002]);
  // A real downgrade below the priced class is still measured from ICAR: ICAR minus EXAR on Dec 18.
  f.event(swapTo('2026-12-07T09:00:00-05:00', r.code, 'EXAR'));
  const down = byCode(f, r.code);
  const exar = f.call('roadmere.cars.quote', { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: usual.pickup_at, return_at: usual.return_at, driver_age: 40, car_class_code: 'EXAR', rate_type: 'paynow', extras: [] }).breakdown;
  assert.equal(down.total_cents, Math.min(20002, exar.total_cents));
});

test('review 15: catalog.get no longer says the Managers Special is the lowest rate', () => {
  const f = fixture({ seed: 'frequent' });
  const exar = f.call('roadmere.catalog.get', {}).classes.find(c => c.code === 'EXAR');
  assert.doesNotMatch(exar.blurb, /lowest rate at this location/);
  // On Dec 18 the Standard Pickup is cheaper than the Managers Special for Pay Now, as the review found.
  const rows = f.call('roadmere.cars.search', { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40 }).results;
  assert.ok(rows.find(x => x.class_code === 'SPAR').pay_now_total_cents < rows.find(x => x.class_code === 'EXAR').pay_now_total_cents);
});

test('review 2: drive type, fuel and mileage come only from the class names and the verified results capture', () => {
  const f = fixture({ seed: 'frequent' });
  const classes = f.call('roadmere.catalog.get', {}).classes;
  for (const c of classes) if (c.drive) assert.ok(c.name.includes(c.drive), c.code + ' drive type is in its class name');
  assert.deepEqual(classes.filter(c => c.fuel || c.mileage).map(c => [c.code, c.fuel, c.mileage]), [['IFAR', 'Gasoline', 'Unlimited']]);
});
