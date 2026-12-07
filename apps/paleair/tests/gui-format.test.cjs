'use strict';
// The web pages' pure helpers (gui/format.mjs): local times, dates across
// month, year and leap-day boundaries, money signs and sizes, bag fees against
// PaleAir's own pricing, and the rules for hand-typed confirmation numbers and
// travelers counts.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pricing = require('../src/pricing.cjs');
const SEED = require('../fixtures/minimal.json');

let f;
test.before(async () => { f = await import(pathToFileURL(path.join(__dirname, '../gui/format.mjs')).href); });

test('times stay in the airport local time of the ISO string', () => {
  assert.equal(f.fmtTime('2027-02-22T00:05:00-07:00'), '12:05 AM');
  assert.equal(f.fmtTime('2027-02-22T11:59:00+00:00'), '11:59 AM');
  assert.equal(f.fmtTime('2027-02-22T12:00:00-08:00'), '12:00 PM');
  assert.equal(f.fmtTime('2027-02-22T23:59:00+05:45'), '11:59 PM');
  // The offset never shifts the shown time or day (no browser time-zone conversion).
  assert.equal(f.fmtWhen('2027-02-22T23:30:00+14:00'), 'Mon, Feb 22 at 11:30 PM');
  assert.equal(f.fmtWhen('2027-02-22T00:30:00-12:00'), 'Mon, Feb 22 at 12:30 AM');
});

test('dates across month, year and leap-day boundaries', () => {
  assert.equal(f.fmtDateShort('2027-02-28'), 'Sun, Feb 28');
  assert.equal(f.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(f.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(f.fmtDateLong('2028-02-29'), 'Tuesday, February 29, 2028');
  assert.equal(f.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(f.addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(f.dayDiff('2026-12-31', '2027-01-02'), 2);
  assert.equal(f.dayDiff('2027-03-01', '2027-02-28'), -1);
  assert.equal(f.fmtDateYear('2027-02-15T08:00:00-07:00'), 'Mon, Feb 15, 2027');
  assert.throws(() => f.parts('not a date'), RangeError);
  assert.throws(() => f.parts(undefined), RangeError);
});

test('durations', () => {
  assert.equal(f.fmtDuration(0), '0h 00m');
  assert.equal(f.fmtDuration(59), '0h 59m');
  assert.equal(f.fmtDuration(60), '1h 00m');
  assert.equal(f.fmtDuration(1441), '24h 01m');
});

test('money: zero, cents, large amounts and credits', () => {
  assert.equal(f.money(0), '$0.00');
  assert.equal(f.money(1), '$0.01');
  assert.equal(f.money(9999), '$99.99');
  assert.equal(f.money(123456789), '$1,234,567.89');
  assert.equal(f.money(-1200), '−$12.00');
});

test('trip dates: one day, a range, and a trip across New Year', () => {
  const trip = (...days) => ({ slices: days.map((d) => ({ segments: [{ departs_at: d + 'T10:00:00-07:00' }] })) });
  assert.equal(f.tripDates(trip('2027-02-22')), 'Mon, Feb 22, 2027');
  assert.equal(f.tripDates(trip('2027-02-22', '2027-02-22')), 'Mon, Feb 22, 2027');
  assert.equal(f.tripDates(trip('2027-02-22', '2027-02-26')), 'Mon, Feb 22 – Fri, Feb 26, 2027');
  assert.equal(f.tripDates(trip('2026-12-30', '2027-01-02')), 'Wed, Dec 30, 2026 – Sat, Jan 2, 2027');
  assert.equal(f.tripDates({ slices: [] }), '');
  assert.equal(f.tripDates({ slices: [{ segments: [] }] }), '');
});

test('bag fees match PaleAir pricing for every fare brand and bag count', () => {
  for (const b of SEED.fare_brands) {
    const settings = { checked_included: b.bags.checked_included, checked_fee_cents: b.bags.checked_fee_cents };
    for (let n = 0; n <= 5; n++) assert.equal(f.bagFee(settings, n), pricing.bagFee(b, n), b.brand_id + ' with ' + n + ' bags');
  }
  // The last fee step repeats when there are more bags than steps.
  assert.equal(f.bagFee({ checked_included: 1, checked_fee_cents: [4500] }, 4), 13500);
  assert.equal(f.bagFee({ checked_included: 2, checked_fee_cents: [3500] }, 1), 0);
});

test('hand-typed confirmation numbers', () => {
  assert.equal(f.tripLookup('t8vv42'), 'T8VV42');
  assert.equal(f.tripLookup('  T8vV42 '), 'T8VV42');
  assert.equal(f.tripLookup('trip-T8VV42'), 'trip-T8VV42');
  assert.equal(f.tripLookup('T8VV4'), 'T8VV4');
  assert.equal(f.tripLookup('T8VV42X'), 'T8VV42X');
  assert.equal(f.tripLookup('<b>x</b>'), '<b>x</b>');
  assert.equal(f.tripLookup(''), '');
  assert.equal(f.tripLookup(null), '');
});

test('travelers count in a page address', () => {
  assert.equal(f.travelersParam(null), 1);
  assert.equal(f.travelersParam(''), 1);
  for (let n = 1; n <= 6; n++) assert.equal(f.travelersParam(String(n)), n);
  for (const bad of ['0', '7', '-1', '2.5', '1e1', 'abc', ' 2', '02x', '999999999999999999999']) assert.equal(f.travelersParam(bad), null, bad);
});

test('route segments that are not valid escapes are kept as typed', () => {
  assert.equal(f.safeDecode('trip-T8VV42'), 'trip-T8VV42');
  assert.equal(f.safeDecode('%3Cb%3E'), '<b>');
  assert.equal(f.safeDecode('%E0%A4%A'), '%E0%A4%A');
});
