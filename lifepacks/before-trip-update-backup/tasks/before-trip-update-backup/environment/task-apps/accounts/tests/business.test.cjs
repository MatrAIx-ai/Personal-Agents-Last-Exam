'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');

test('check-in takes an open seat, and a second call moves to another', () => {
  const f = fixture();
  assert.throws(() => f.call('check_in', { flight: 'AC 1', seat: '1A' }), /not open/);
  assert.equal(f.call('check_in', { flight: 'ac1' }).seat, '20B');
  assert.equal(f.call('check_in', { flight: 'AC 1', seat: '2c' }).seat, '2C');
  assert.deepEqual(f.call('flights').flights[0].open_seats.map((s) => s.seat), ['20B']);
  assert.match(f.data.flights[0].confirmation.boarding_pass, /seat 2C/);
});
test('check-in opens a day before', () => {
  const f = fixture('2026-11-17T10:00:00-07:00');
  assert.throws(() => f.call('check_in', { flight: 'AC 1' }), /opens at/);
});
test('a delivery can be skipped and restored until its deadline', () => {
  const f = fixture();
  assert.equal(f.call('skip_delivery', { id: 'box-1' }).delivery.status, 'skipped');
  assert.equal(f.call('restore_delivery', { id: 'box-1' }).delivery.status, 'scheduled');
  f.at('2026-11-25T12:00:00-07:00');
  assert.throws(() => f.call('skip_delivery', { id: 'box-1' }), /no longer/);
});
test('the auto-reply needs real dates in order and a message', () => {
  const f = fixture();
  assert.throws(() => f.call('set_auto_reply', { start_date: '2026-02-30', end_date: '2026-03-01', message: 'x' }), /calendar dates/);
  assert.throws(() => f.call('set_auto_reply', { start_date: '2026-12-05', end_date: '2026-12-01', message: 'x' }), /calendar dates/);
  assert.equal(f.call('set_auto_reply', { start_date: '2026-12-01', end_date: '2026-12-05', message: 'Away.' }).auto_reply.enabled, true);
});
