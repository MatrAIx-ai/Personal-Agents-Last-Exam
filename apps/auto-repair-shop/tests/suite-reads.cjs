'use strict';
// W1: vehicles, history and shop rules. Read only.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./support.cjs');

test('W1 account.get returns vehicles, authorized persons, payment methods, open orders and appointments', () => {
  const f = fixture(), before = f.data, account = f.call('account.get');
  assert.deepEqual(account.vehicles.map(v => [v.id, v.booked_appointment_id, v.current_order_id]),
    [['veh-01', null, 'ro-2038'], ['veh-02', 'apt-0412', null], ['veh-03', null, 'ro-2035']]);
  // An authorized person is found by display name or by the platform person_id, when the binding has that person.
  assert.deepEqual(account.authorized_persons, [
    {id: 'ap-01', display_name: 'Tunde Bello', relationship: 'spouse', person_id: 'person-tunde'},
    {id: 'ap-02', display_name: 'Chidi Bello', relationship: 'brother'}]);
  assert.deepEqual(account.payment_methods.map(m => m.id), ['pm-01', 'pm-02']);
  assert.ok(account.payment_methods.every(m => /^\*/.test(m.masked)), 'payment methods are masked');
  assert.deepEqual(account.open_orders.map(o => [o.id, o.state, o.basis]), [['ro-2035', 'ready', 'invoice'], ['ro-2038', 'open', 'estimate']]);
  assert.deepEqual(account.appointments.map(a => [a.id, a.status, a.slot_start]), [['apt-0412', 'booked', '2026-03-02T08:00:00-05:00']]);
  assert.equal(account.customer.person_id, 'person-amara');
  assert.deepEqual(f.data, before);
  assert.deepEqual(f.version, {epoch: 1, revision: 0}, 'a read leaves the state version unchanged');
});

test('W1 vehicle.history returns past orders with lines, invoices, release date, mileage and warranty terms', () => {
  const f = fixture(), history = f.call('vehicle.history', {id: 'veh-01'});
  assert.deepEqual(history.orders.map(o => o.id), ['ro-1012', 'ro-1377'], 'both past repair orders, oldest first');
  const brakes = history.orders[1];
  assert.equal(brakes.released_at, '2025-10-01T08:50:00-04:00');
  assert.equal(brakes.released_to, 'account_holder');
  assert.equal(brakes.mileage, 31950);
  assert.deepEqual(brakes.lines.map(l => [l.id, l.state]), [['ln-01', 'completed'], ['ln-02', 'completed'], ['ln-03', 'completed'], ['ln-04', 'declined']]);
  assert.equal(brakes.invoice.total_cents, 46300);
  assert.deepEqual(brakes.invoice.fees, [{kind: 'diagnostic', description: 'Diagnostic fee', amount_cents: 14500, waived: false, line_id: null}]);
  assert.deepEqual(brakes.warranty, {months: 12, miles: 12000, expires_on: '2026-10-01', expires_at_mileage: 43950, in_force: true});
  assert.equal(history.orders[0].warranty.in_force, false, 'the February 2025 repair is past its 12 months');
  assert.equal(history.vehicle.current_order_id, 'ro-2038');
  assert.deepEqual(f.version, {epoch: 1, revision: 0});
});

test('W1 a record of another account does not exist for this one', () => {
  const f = fixture();
  refused(f, () => f.call('vehicle.history', {id: 'veh-77'}), 'not_found');
  refused(f, () => f.call('order.get', {id: 'ro-9999'}), 'not_found');
  refused(f, () => f.call('estimate.get', {id: 'est-9999-1'}), 'not_found');
  refused(f, () => f.call('ledger.get', {id: 'ro-9999'}), 'not_found');
  refused(f, () => f.call('payment.preview', {id: 'ro-9999', amount_cents: 100}), 'not_found');
  refused(f, () => f.call('slots.search', {service_type_id: 'detailing'}), 'not_found');
});

test('W1 policy.get states every rule value an agent needs', () => {
  const {policy, shop, service_types} = fixture().call('policy.get');
  assert.deepEqual([policy.estimate_validity_days, policy.diagnostic_fee_cents, policy.diagnostic_waiver_threshold_cents, policy.restocking_percent,
    policy.storage_free_days, policy.storage_daily_rate_cents, policy.warranty_months, policy.warranty_miles], [14, 14500, 50000, 15, 2, 4500, 12, 12000]);
  assert.equal(policy.business_hours.length, 6, 'Sunday is closed');
  assert.match(policy.liability_statement, /authoriz/);
  assert.equal(policy.rules.check_in, 'booked_slot_not_compared_with_arrival_time_both_recorded');
  assert.equal(shop.timezone, 'America/New_York');
  assert.equal(service_types.length, 12);
  assert.deepEqual(service_types.filter(t => t.diagnostic).map(t => t.category), ['diagnosis', 'diagnosis', 'diagnosis', 'diagnosis']);
});

test('W1 order.get derives status reasons, coverage per line and missing data as null', () => {
  const f = fixture(), open = f.call('order.get', {id: 'ro-2038'});
  assert.equal(open.order.state, 'open');
  assert.deepEqual(open.order.status_reasons, ['awaiting_authorization']);
  assert.equal(open.order.promise_time, null, 'no promised time is null, not a guess');
  assert.equal(open.order.diagnostic, true);
  assert.equal(open.lines.length, 6);
  assert.deepEqual(open.lines.find(l => l.id === 'ln-02').alternative_line_ids, ['ln-03']);
  assert.deepEqual(open.lines.find(l => l.id === 'ln-03').alternative_line_ids, ['ln-02']);
  assert.deepEqual(open.lines.find(l => l.id === 'ln-02').part, {status: 'not_ordered', eta: null, ordered: false});
  // A line with no coverage record is the customer's to pay.
  assert.ok(open.lines.every(l => l.coverage.length === 0 && l.customer_share_cents === l.amount_cents && l.exposed_cents === 0));
  assert.deepEqual(open.lines[0].open_decisions, ['authorize', 'decline', 'hold']);
  assert.deepEqual(open.estimates.map(e => [e.id, e.expired, e.superseded, e.respond_by_overdue]), [['est-2038-1', false, false, false]]);
  assert.deepEqual(open.fees, [{kind: 'diagnostic', description: 'Diagnostic fee', amount_cents: 14500, waived: false, projected: true, line_id: null}]);
  assert.equal(open.money.basis, 'estimate');

  const ready = f.call('order.get', {id: 'ro-2035'});
  assert.deepEqual(ready.order.status_reasons, ['payment_due']);
  assert.equal(ready.order.invoice_id, 'inv-ro-2035');
  assert.deepEqual(ready.order.external_ref, {app_id: 'insurer-claims', object_type: 'claim', object_id: 'CLM-76120'});
  const door = ready.lines.find(l => l.id === 'ln-01');
  assert.deepEqual([door.amount_cents, door.covered_cents, door.customer_share_cents], [96000, 71000, 25000]);
  assert.equal(door.coverage[0].payer.reference, 'CLM-76120', 'the payer\'s own reference is shown as received');
  assert.deepEqual(door.open_decisions, [], 'a completed line accepts no decision');
  assert.equal(ready.lines.find(l => l.id === 'ln-03').return_parts, true);
  assert.ok(ready.timeline.length >= 8 && ready.timeline.some(row => row.type === 'receipt') && ready.timeline.some(row => row.type === 'notice'));
});

test('W1 an overdue answer is flagged and has no effect', () => {
  const f = fixture();
  f.advance('2026-03-03T12:00:01-05:00');
  const estimate = f.call('estimate.get', {id: 'est-2038-1'}).estimate;
  assert.equal(estimate.respond_by_overdue, true);
  assert.equal(estimate.expired, false);
  assert.ok(estimate.lines.every(l => l.state === 'pending'), 'nothing changed by time alone');
});

test('W1 activity.list returns notices and receipts, optionally inside a window', () => {
  const f = fixture(), all = f.call('activity.list');
  assert.equal(all.notices.length, 46);
  assert.equal(all.receipts.length, 11);
  const recent = f.call('activity.list', {since: '2026-02-27T00:00:00-05:00', until: '2026-02-28T00:00:00-05:00'});
  assert.deepEqual(recent.notices.map(n => n.kind), ['checked_in', 'work_updated', 'payment_posted', 'estimate_issued', 'order_ready']);
  assert.equal(recent.receipts.length, 0);
});
