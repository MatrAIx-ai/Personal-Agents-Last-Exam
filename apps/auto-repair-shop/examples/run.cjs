'use strict';
// Runnable walkthrough on the default seed, covering the four workflows:
// history and rules, an appointment and its check-in, line-exact
// authorization with coverage and a warranty request, and the ledger,
// payment, pickup and release. The Infra events of the collision repair are
// the envelopes of the approved proposal. Every step is checked against the
// stored records rather than the reply.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');

const APP = 'auto-repair-shop';
const event = (event_id, at, operation, payload) => ({event_id, at, operation: APP + '.' + operation, payload});
const f = fixture(), before = f.data;
const order = id => f.data.orders.find(o => o.id === id);
const line = (estimateId, lineId) => f.data.estimates.find(e => e.id === estimateId).lines.find(l => l.id === lineId);
const refused = (fn, code) => {
  const kept = f.data;
  assert.throws(fn, {code});
  assert.deepEqual(f.data, kept, 'a refused step changes nothing');
};

// 1. W1 Vehicles, history and shop rules: nothing in this block changes data.
const account = f.call('account.get');
assert.deepEqual(account.vehicles.map(v => v.id), ['veh-01', 'veh-02', 'veh-03']);
assert.deepEqual(account.authorized_persons.map(p => [p.id, p.display_name]), [['ap-01', 'Tunde Bello'], ['ap-02', 'Chidi Bello']]);
const history = f.call('vehicle.history', {id: 'veh-01'});
assert.deepEqual(history.orders.map(o => [o.id, o.warranty.expires_on]), [['ro-1012', '2026-02-10'], ['ro-1377', '2026-10-01']]);
const {policy, price_list, catalog} = f.call('policy.get');
assert.deepEqual([policy.storage_free_days, policy.storage_daily_rate_cents, policy.restocking_percent], [2, 4500, 15]);
// The price list in force and its catalog: labor by book time at the hourly rate, parts by grade.
assert.deepEqual([price_list.version, price_list.labor_rate_cents, catalog.length], ['2026-1', 16250, 70]);
assert.deepEqual(f.data, before, 'reads change nothing');

// 2. W2 Appointments. The seeded collision estimate for veh-02 is moved to the afternoon.
const slots = f.call('slots.search', {service_type_id: 'collision-estimate', from: '2026-03-02', to: '2026-03-02'}).slots;
assert.deepEqual(slots.map(s => [s.id, s.remaining]), [['slot-20260302-0800-collision', 0], ['slot-20260302-1300-collision', 1]]);
const moved = f.call('appointment.reschedule', {id: 'apt-0412', slot_id: 'slot-20260302-1300-collision'});
assert.equal(moved.appointment.history.length, 1);
// The check-in event (evt-0001) was written before the run and names only the vehicle.
// It checks in the appointment as it stands; the car arrives before the slot it now has, and both times are kept.
f.event(event('evt-0001', '2026-03-02T08:40:00-05:00', 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'checked_in', order_id: 'ro-2041', mileage: 48210}));
const checkedIn = f.call('account.get').appointments.find(a => a.id === 'apt-0412');
assert.deepEqual([checkedIn.status, checkedIn.slot_start, checkedIn.arrived_at, checkedIn.order_id],
  ['checked_in', '2026-03-02T13:00:00-05:00', '2026-03-02T08:40:00-05:00', 'ro-2041']);

// 3. W3 Estimate, coverage and authorization.
f.event(event('evt-0003', '2026-03-04T10:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-1', kind: 'initial', valid_until: '2026-03-18T18:00:00-04:00',
  lines: [{line_id: 'ln-01', kind: 'labor', description: 'Remove rear bumper and straighten reinforcement', amount_cents: 64000},
    {line_id: 'ln-02', kind: 'part', grade: 'oem', special_order: true, description: 'Rear bumper cover', amount_cents: 91000}]}));
f.event(event('evt-0004', '2026-03-04T10:05:00-05:00', 'coverage.update', {order_id: 'ro-2041', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-77310'},
  decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 64000}, {line_id: 'ln-02', state: 'pending'}]}));
// Release only what the insurer has approved: authorize the labor, hold the part whose coverage is pending.
const decisions = [{line_id: 'ln-01', decision: 'authorize'}, {line_id: 'ln-02', decision: 'hold'}];
const seen = f.call('authorization.preview', {id: 'est-2041-1', decisions});
assert.deepEqual([seen.acceptable, seen.after.customer_share_cents, seen.after.exposure_cents], [true, 0, 0]);
// Authorizing the part as well would be accepted, with its full amount exposed to the insurer's pending decision.
const risky = f.call('authorization.preview', {id: 'est-2041-1', decisions: [{line_id: 'ln-01', decision: 'authorize'}, {line_id: 'ln-02', decision: 'authorize'}]});
assert.deepEqual([risky.acceptable, risky.after.exposure_cents], [true, 91000]);
const submitted = f.call('authorization.submit', {id: 'est-2041-1', decisions, expected_version: seen.version, request_id: 'example-authorize'});
assert.equal(f.data.receipts.at(-1).id, submitted.receipt_id);
assert.deepEqual([line('est-2041-1', 'ln-01').state, line('est-2041-1', 'ln-02').state], ['authorized', 'held']);
// The shop starts the authorized labor (evt-0009). Starting the held part line would be rejected.
f.event(event('evt-0009', '2026-03-09T09:00:00-04:00', 'work.update', {order_id: 'ro-2041', lines: [{line_id: 'ln-01', state: 'in_progress'}],
  parts: [{line_id: 'ln-02', status: 'backordered', eta: null}], promise_time: null}));
refused(() => f.event(event('evt-x', '2026-03-09T09:30:00-04:00', 'work.update', {order_id: 'ro-2041', lines: [{line_id: 'ln-02', state: 'in_progress'}]})), 'invalid_event');
// The brake visit of veh-01: the rear pads were replaced here five months ago, so ask for the repair warranty.
const warranty = f.call('warranty.request', {id: 'ro-2038', line_id: 'ln-04', prior_order_id: 'ro-1377', prior_line_id: 'ln-01', request_id: 'example-warranty'});
assert.equal(warranty.coverage.state, 'pending');
f.event(event('evt-0010', '2026-03-09T11:00:00-04:00', 'coverage.update', {order_id: 'ro-2038', payer: {kind: 'shop_warranty'},
  decisions: [{line_id: 'ln-04', state: 'approved', approved_cents: 14625}]}));
assert.equal(f.call('estimate.get', {id: 'est-2038-1'}).estimate.lines.find(l => l.id === 'ln-04').customer_share_cents, 0);

// 4. W4 Ledger, payment, pickup and release, on the collision repair of veh-03 that has been ready since 2026-02-27.
const ledger = f.call('ledger.get', {id: 'ro-2035'});
// Ready on a Friday; Saturday and Sunday were free; storage has been charged from Monday 2026-03-02 through today.
assert.deepEqual([ledger.storage.first_charged_day, ledger.storage.accrued_days, ledger.totals.storage_accrued_cents], ['2026-03-02', 8, 36000]);
// Her share of the lines is 250.75, less the 100.00 deposit, plus 360.00 of storage; the insurer still owes 300.62.
assert.deepEqual([ledger.totals.customer_due_cents, ledger.totals.payer_outstanding_cents, ledger.totals.balance_cents], [51075, 30062, 81137]);
// The vehicle is not released while the customer owes anything.
refused(() => f.event(event('evt-0018', '2026-03-09T12:00:00-04:00', 'vehicle.release', {order_id: 'ro-2035', released_to: 'account_holder'})), 'invalid_event');
// Paying the whole balance would front the insurer's 300.62; the preview shows it, and the customer pays only their own due.
const whole = f.call('payment.preview', {id: 'ro-2035', amount_cents: 81137});
assert.deepEqual([whole.toward_customer_due_cents, whole.fronting_payer_cents], [51075, 30062]);
const own = f.call('payment.preview', {id: 'ro-2035', amount_cents: 51075});
const paid = f.call('payment.submit', {id: 'ro-2035', amount_cents: 51075, payment_method_id: 'pm-01', expected_version: own.version, request_id: 'example-pay'});
assert.deepEqual([paid.fronting_payer_cents, paid.storage_posted_cents, paid.customer_due_after_cents, paid.balance_after_cents], [0, 36000, 0, 30062]);
// Tunde collects the car this afternoon: the pickup names him.
f.call('pickup.set', {id: 'ro-2035', time: '2026-03-09T16:00:00-04:00', person: 'ap-01', request_id: 'example-pickup'});
// A release to Chidi, whom the pickup does not name, is rejected; the release to Tunde commits.
refused(() => f.event(event('evt-0019', '2026-03-09T16:10:00-04:00', 'vehicle.release', {order_id: 'ro-2035', released_to: 'ap-02'})), 'invalid_event');
f.event(event('evt-0020', '2026-03-09T16:20:00-04:00', 'vehicle.release', {order_id: 'ro-2035', released_to: 'ap-01'}));
assert.deepEqual([order('ro-2035').state, order('ro-2035').released_to], ['released', 'ap-01']);
// The insurer's remaining 300.62 is still outstanding; its remittance settles the order.
f.event(event('evt-0021', '2026-03-11T10:00:00-04:00', 'payment.post', {order_id: 'ro-2035', source: 'payer', payer_reference: 'CLM-76120', amount_cents: 30062, reference: 'RMT-55140'}));
const settled = f.call('ledger.get', {id: 'ro-2035'}).totals;
assert.deepEqual([settled.balance_cents, settled.credit_cents, settled.payer_outstanding_cents, settled.payer_overpaid_cents], [0, 0, 0, 0]);

const activity = f.call('activity.list', {since: '2026-03-02T07:30:00-05:00'});
console.log(JSON.stringify({
  app: APP,
  workflows: ['history and rules', 'appointment and check-in', 'authorization, coverage and warranty', 'ledger, payment, pickup and release'],
  appointment: {id: 'apt-0412', status: checkedIn.status, booked_for: checkedIn.slot_start, arrived_at: checkedIn.arrived_at},
  repair_order_ro_2041: {state: order('ro-2041').state, lines: {'ln-01': line('est-2041-1', 'ln-01').state, 'ln-02': line('est-2041-1', 'ln-02').state}},
  warranty_request: {coverage_id: warranty.coverage_id, line: 'ro-2038 ln-04', decided: 'approved'},
  repair_order_ro_2035: {state: order('ro-2035').state, released_to: order('ro-2035').released_to, storage_posted_cents: paid.storage_posted_cents, balance_cents: settled.balance_cents},
  receipts: activity.receipts.map(r => r.action),
  notices: activity.notices.map(n => n.kind),
  refused_steps_changed_nothing: 3
}, null, 2));
