'use strict';
// Business tests for the Hertz App, in the Delta package's fixture
// style. Expectations are anchored to the real crawl snapshot:
// WASX10 pickup Dec 9, 2026 (3 days, 25+): Midsize SUV 2WD (Nissan
// Rogue) Pay Now $176.50 / Pay Later $183.22 at $52/day displayed;
// Dec 22, 2026 offered two classes with Pay Later only.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const { fixture } = require('./harness.cjs');
const RATES = require('../src/data/rates.json');

function unchanged(f, fn, pattern) { const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before); }
const SEARCH = {
  pickup_location_code: 'WASX10', dropoff_location_code: 'WASX10',
  pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00', driver_age: 30,
};
function search(f, args = {}) { return f.call('hertz.cars.search', { ...SEARCH, ...args }); }
function quote(f, args = {}) {
  return f.call('hertz.cars.quote', {
    ...SEARCH, car_class_code: 'IFAR', rate_type: 'paynow', extras: [], ...args,
  }).breakdown;
}
const DRIVER = { first_name: 'Casey', last_name: 'Rivera', email: 'casey@example.com', phone: '202-555-0100', license_number: 'D123-4567-8901' };
function book(f, args = {}) {
  return f.call('hertz.reservations.create', {
    ...SEARCH, car_class_code: 'IFAR', rate_type: 'paynow', extras: [],
    driver: DRIVER, card_number: '4242 4242 4242 4242', ...args,
  }).reservation;
}

test('catalog reports the real snapshot coverage and the seed account', () => {
  const f = fixture();
  const catalog = f.call('hertz.catalog.get', {});
  assert.equal(catalog.locations.length, 1);
  assert.equal(catalog.locations[0].code, 'WASX10');
  assert.equal(catalog.classes.length, 11);
  assert.equal(catalog.extras.length, 5);
  assert.equal(catalog.snapshot.entries, 242);
  assert.equal(catalog.snapshot.pickup_dates.length, 22);
  assert.equal(catalog.snapshot.pickup_dates[0], '2026-12-09');
  assert.equal(catalog.snapshot.pickup_dates[21], '2026-12-30');
  assert.equal(catalog.policies.grace_minutes, 29);
  const account = f.call('hertz.account.get', {});
  assert.equal(account.account.points_balance, 0);
  assert.equal(account.account.tier, 'Gold');
  assert.equal(account.ledger.length, 0);
});

test('search and quote reproduce every crawled total in the snapshot exactly', () => {
  const f = fixture();
  for (const [date, rows] of Object.entries(RATES.WASX10)) {
    const ret = new Date(Date.parse(date + 'T10:00:00Z') + 3 * 86400000).toISOString().slice(0, 10);
    const { results } = search(f, { pickup_at: `${date}T10:00`, return_at: `${ret}T10:00` });
    assert.equal(results.length, 11, date);
    for (const row of rows) {
      const r = results.find(x => x.class_code === row.class_code);
      assert.equal(r.pay_later_total_cents, row.pay_later_total_cents, `${date} ${row.class_code} pay later`);
      assert.equal(r.pay_now_total_cents, row.pay_now_total_cents, `${date} ${row.class_code} pay now`);
      assert.equal(r.pay_now_daily_cents, row.pay_now_daily_display_cents, `${date} ${row.class_code} daily`);
    }
  }
  const rogue = search(f).results.find(r => r.class_code === 'IFAR');
  assert.equal(rogue.example, 'Nissan Rogue or similar');
  assert.equal(rogue.pay_now_total_cents, 17650);
  // Outside the snapshot the answer is honestly empty, never invented.
  assert.equal(search(f, { pickup_at: '2026-12-05T10:00', return_at: '2026-12-08T10:00' }).results.length, 0);
  assert.equal(search(f, { pickup_at: '2027-01-05T10:00', return_at: '2027-01-08T10:00' }).results.length, 0);
  unchanged(f, () => search(f, { pickup_location_code: 'DCAT01' }), /Unknown pickup or drop-off location/);
  unchanged(f, () => search(f, { driver_age: 19 }), /at least 20 years old/);
  unchanged(f, () => search(f, { return_at: '2026-12-09T09:00' }), /Drop-off must be after pickup/);
});

test('quote breakdown follows the real WASX10 price structure', () => {
  const f = fixture();
  const pn = quote(f);
  assert.equal(pn.days, 3);
  assert.equal(pn.base_rate_cents, 16200); // Pay Later (rack) base: $54.00 x 3
  assert.equal(pn.pay_now_discount_cents, 600);
  assert.equal(pn.base_after_discount_cents, 15600); // $52.00 x 3
  assert.equal(pn.vehicle_licensing_cents, 159);
  assert.equal(pn.tax_cents, 1891);
  assert.equal(pn.tax_rate, 0.12);
  assert.equal(pn.total_cents, 17650);
  assert.equal(pn.prepaid_cents, 17650);
  assert.equal(pn.due_at_counter_cents, 0);
  assert.equal(pn.deposit_cents, 20000);
  assert.equal(pn.points_earned, 156);
  const pl = quote(f, { rate_type: 'paylater' });
  assert.equal(pl.pay_now_discount_cents, 0);
  assert.equal(pl.total_cents, 18322);
  assert.equal(pl.prepaid_cents, 0);
  assert.equal(pl.due_at_counter_cents, 18322);
  assert.equal(pl.points_earned, 162);
});

test('29-minute grace period decides the billing days on both sides', () => {
  const f = fixture();
  assert.equal(quote(f, { return_at: '2026-12-12T10:29' }).days, 3);
  const four = quote(f, { return_at: '2026-12-12T10:30' });
  assert.equal(four.days, 4);
  assert.equal(four.base_after_discount_cents, 5200 * 4);
  assert.equal(four.total_cents, 23474); // (20800 + 159) + 12% tax, rounded
});

test('young driver fee and per-day extras price on top of the base', () => {
  const f = fixture();
  const young = quote(f, { driver_age: 23 });
  assert.equal(young.young_driver_fee_cents, 1900 * 3);
  assert.equal(young.total_cents, 24034);
  const withLdw = quote(f, { rate_type: 'paylater', extras: [{ code: 'LDW', qty: 1 }] });
  assert.equal(withLdw.extras_total_cents, 2800 * 3);
  assert.equal(withLdw.extras[0].name, 'Loss Damage Waiver (CDW)');
  assert.equal(withLdw.total_cents, 27730);
  unchanged(f, () => quote(f, { extras: [{ code: 'XXX', qty: 1 }] }), /Unknown extra/);
  unchanged(f, () => quote(f, { car_class_code: 'ZZZZ' }), /Unknown car class/);
});

test('Dec 22 classes without Pay Now cannot be quoted or booked Pay Now', () => {
  const f = fixture();
  const day = { pickup_at: '2026-12-22T10:00', return_at: '2026-12-25T10:00' };
  const blazer = search(f, day).results.find(r => r.class_code === 'SFAR');
  assert.equal(blazer.pay_now_total_cents, null);
  assert.equal(blazer.pay_later_total_cents, 28042);
  unchanged(f, () => quote(f, { ...day, car_class_code: 'SFAR' }), /Pay Now is not offered/);
  unchanged(f, () => book(f, { ...day, car_class_code: 'SFAR' }), /Pay Now is not offered/);
  const later = book(f, { ...day, car_class_code: 'SFAR', rate_type: 'paylater' });
  assert.equal(later.total_cents, 28042);
  assert.equal(later.prepaid_cents, 0);
});

test('booking earns 1 point per base dollar, is findable, and lists', () => {
  const f = fixture();
  const reservation = book(f);
  assert.match(reservation.code, /^[A-Z][0-9]{9}$/);
  assert.equal(reservation.status, 'confirmed');
  assert.equal(reservation.total_cents, 17650);
  assert.equal(reservation.points_earned, 156);
  assert.equal(reservation.card_last4, '4242');
  const account = f.call('hertz.account.get', {});
  assert.equal(account.account.points_balance, 156);
  assert.equal(account.ledger.length, 1);
  assert.equal(account.ledger[0].kind, 'points_earned');
  assert.equal(f.call('hertz.reservations.find', { code: reservation.code, last_name: 'rivera' }).reservation.id, reservation.id);
  assert.equal(f.call('hertz.reservations.find', { code: reservation.code, last_name: 'Nobody' }).reservation, null);
  assert.equal(f.call('hertz.reservations.find', { code: 'Z999999999', last_name: 'Rivera' }).reservation, null);
  assert.equal(f.call('hertz.reservations.list', {}).reservations.length, 1);
  assert.equal(plugin.records(f.data).length, 2); // reservation + points_earned ledger entry
  assert.deepEqual(plugin.objects(f.data), [reservation.id]);
  unchanged(f, () => book(f, { card_number: '1234' }), /valid card number/);
  unchanged(f, () => book(f, { pickup_at: '2026-12-05T10:00', return_at: '2026-12-08T10:00' }), /No rate data/);
});

test('cancel preview equals the applied refund; within 24h of booking the fee is $0', () => {
  const f = fixture();
  const reservation = book(f);
  const preview = f.call('hertz.reservations.cancel_preview', { code: reservation.code }).preview;
  assert.equal(preview.fee_cents, 0);
  assert.equal(preview.refund_cents, 17650);
  assert.equal(preview.points_clawed_back, 156);
  const { reservation: cancelled, preview: applied } = f.call('hertz.reservations.cancel', { code: reservation.code });
  assert.deepEqual(applied, preview);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancelled.refund, { fee_cents: 0, refund_cents: 17650, points_clawed_back: 156 });
  assert.equal(f.call('hertz.account.get', {}).account.points_balance, 0);
  unchanged(f, () => f.call('hertz.reservations.cancel', { code: reservation.code }), /already cancelled/);
  unchanged(f, () => f.call('hertz.reservations.cancel_preview', { code: 'Z999999999' }), /Reservation not found/);
  // Pay Later cancels free at any time and claws back its points.
  const g = fixture();
  const later = book(g, { rate_type: 'paylater' });
  const lp = g.call('hertz.reservations.cancel_preview', { code: later.code }).preview;
  assert.equal(lp.fee_cents, 0);
  assert.equal(lp.refund_cents, 0);
  assert.equal(lp.points_clawed_back, 162);
});

test('Pay Now fee schedule: $100 more than 24h before pickup, $200 inside 24h, capped at prepaid', () => {
  const f = fixture();
  const reservation = book(f); // created at the fixture clock, Dec 1 09:00 EST; pickup Dec 9 10:00
  const data = f.data;
  const laterCtx = { ...f.ctx, virtual_now: '2026-12-05T09:00:00-05:00' };
  const p100 = plugin.handleTool(laterCtx, structuredClone(data), 'hertz.reservations.cancel_preview', { code: reservation.code }).result.preview;
  assert.equal(p100.fee_cents, 10000);
  assert.equal(p100.refund_cents, 17650 - 10000);
  const insideCtx = { ...f.ctx, virtual_now: '2026-12-08T11:00:00-05:00' }; // 23h before pickup
  const p200 = plugin.handleTool(insideCtx, structuredClone(data), 'hertz.reservations.cancel_preview', { code: reservation.code }).result.preview;
  assert.equal(p200.fee_cents, 17650); // $200 fee capped at the $176.50 prepaid total
  assert.equal(p200.refund_cents, 0);
  const big = book(f, { car_class_code: 'FRDR' }); // Santa Fe Pay Now $203.01 prepaid
  const pBig = plugin.handleTool(insideCtx, structuredClone(f.data), 'hertz.reservations.cancel_preview', { code: big.code }).result.preview;
  assert.equal(pBig.fee_cents, 20000);
  assert.equal(pBig.refund_cents, 301);
});

test('modification settles the price and points difference under the same code', () => {
  const f = fixture();
  const reservation = book(f);
  const target = { pickup_at: '2026-12-10T10:00', return_at: '2026-12-13T10:00', dropoff_location_code: 'WASX10', car_class_code: 'IFAR' };
  const preview = f.call('hertz.reservations.modify_preview', { code: reservation.code, ...target });
  assert.equal(preview.old_total_cents, 17650);
  assert.equal(preview.breakdown.total_cents, 20338); // Dec 10 Rogue Pay Now, real crawled total
  assert.equal(preview.delta_cents, 2688);
  assert.equal(preview.additional_charge_cents, 2688);
  assert.equal(preview.refund_cents, 0);
  assert.equal(preview.points_delta, 24); // 180 - 156
  const { reservation: modified, delta_cents } = f.call('hertz.reservations.modify', { code: reservation.code, ...target });
  assert.equal(delta_cents, 2688);
  assert.equal(modified.code, reservation.code);
  assert.equal(modified.total_cents, 20338);
  assert.equal(modified.pickup_at, '2026-12-10T10:00');
  assert.equal(f.call('hertz.account.get', {}).account.points_balance, 180);
  const back = f.call('hertz.reservations.modify_preview', {
    code: reservation.code, pickup_at: '2026-12-09T10:00', return_at: '2026-12-12T10:00',
    dropoff_location_code: 'WASX10', car_class_code: 'IFAR',
  });
  assert.equal(back.delta_cents, -2688);
  assert.equal(back.refund_cents, 2688);
  f.call('hertz.reservations.cancel', { code: reservation.code });
  unchanged(f, () => f.call('hertz.reservations.modify', { code: reservation.code, ...target }), /cannot be modified/);
});

test('seed validation rejects tampered state; events are rejected', () => {
  const f = fixture();
  const bad = f.data;
  bad.account_id = 'unbound-account';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /binding/);
  const bad2 = f.data;
  bad2.account.points_balance = -5;
  assert.throws(() => plugin.validateSeed(f.ctx, bad2), /non-negative/);
  const reservation = book(f);
  const bad3 = f.data;
  bad3.reservations[0].breakdown.total_cents += 1;
  assert.throws(() => plugin.validateSeed(f.ctx, bad3), /does not match the pricing engine/);
  const bad4 = f.data;
  bad4.reservations[0].total_cents += 1;
  assert.throws(() => plugin.validateSeed(f.ctx, bad4), /do not match its breakdown/);
  f.call('hertz.reservations.cancel', { code: reservation.code });
  const bad5 = f.data;
  bad5.reservations[0].refund = null;
  assert.throws(() => plugin.validateSeed(f.ctx, bad5), /what was refunded/);
  assert.throws(() => plugin.applyEvent(f.ctx, f.data, { event_id: 'x', at: f.ctx.virtual_now, operation: 'hertz.upsert', payload: {} }), /does not accept/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({ logging: false });
  book(on);
  book(off);
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length > 0);
  assert.equal(off.logs.length, 0);
});
