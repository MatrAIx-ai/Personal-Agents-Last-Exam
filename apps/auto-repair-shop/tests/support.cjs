'use strict';
// Shared helpers and prepared states for the App-only tests.
const assert = require('node:assert/strict');
const harness = require('./harness.cjs');

const clone = value => structuredClone(value);
const seed = () => clone(require('../fixtures/minimal.json'));
const withSeed = change => { const data = seed(); change(data); return data; };
// An Infra event envelope for this App.
const event = (event_id, at, operation, payload) => ({event_id, at, operation: harness.APP + '.' + operation, payload});

// Run fn, expect a rule failure with this status code, and require that the
// stored records are exactly what they were before.
function refused(f, fn, code, pattern) {
  const before = f.data;
  assert.throws(fn, error => {
    assert.equal(error.code, code, 'status code (' + error.message + ')');
    if (pattern) assert.match(error.message, pattern);
    return true;
  });
  assert.deepEqual(f.data, before, 'a refused operation must not change any record');
}
// Apply an event, expect it to be rejected as invalid_event, and require that
// nothing changed: no record, no notice, no version, no clock.
function rejectedEvent(f, envelope, pattern) {
  const before = f.data, version = f.version, now = f.now;
  assert.throws(() => f.event(envelope), error => {
    assert.equal(error.code, 'invalid_event', 'status code (' + error.message + ')');
    if (pattern) assert.match(error.message, pattern);
    return true;
  });
  assert.deepEqual([f.data, f.version, f.now], [before, version, now], 'a rejected event changes neither the records nor the clock');
}

// The six envelopes of the approved proposal's worked example, verbatim.
const EXAMPLE = {
  checkIn: event('evt-0001', '2026-03-02T08:40:00-05:00', 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'checked_in', order_id: 'ro-2041', mileage: 48210}),
  estimate: event('evt-0003', '2026-03-04T10:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-1', kind: 'initial', valid_until: '2026-03-18T18:00:00-04:00',
    lines: [{line_id: 'ln-01', kind: 'labor', description: 'Remove rear bumper and straighten reinforcement', amount_cents: 64000},
      {line_id: 'ln-02', kind: 'part', grade: 'oem', special_order: true, description: 'Rear bumper cover', amount_cents: 91000}]}),
  coverage: event('evt-0004', '2026-03-04T10:05:00-05:00', 'coverage.update', {order_id: 'ro-2041', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-77310'},
    decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 64000}, {line_id: 'ln-02', state: 'pending'}]}),
  work: event('evt-0009', '2026-03-09T09:00:00-04:00', 'work.update', {order_id: 'ro-2041', lines: [{line_id: 'ln-01', state: 'in_progress'}],
    parts: [{line_id: 'ln-02', status: 'backordered', eta: null}], promise_time: null}),
  remittance: event('evt-0014', '2026-03-12T14:20:00-04:00', 'payment.post', {order_id: 'ro-2041', source: 'payer', payer_reference: 'CLM-77310', amount_cents: 64000, reference: 'RMT-55102'}),
  release: event('evt-0019', '2026-03-13T16:10:00-04:00', 'vehicle.release', {order_id: 'ro-2041', released_to: 'account_holder'})
};

// The default seed with the seeded appointment removed: veh-02 then has no
// appointment and no repair order, like a vehicle at the start of a task.
const freeVehicle = () => withSeed(data => { data.appointments = []; });

// veh-02 after the example check-in, estimate and insurer decision: ro-2041
// is open, ln-01 is approved in full and ln-02 is pending with the insurer.
function collision(options = {}) {
  const f = harness.fixture(options);
  f.event(EXAMPLE.checkIn);
  f.event(EXAMPLE.estimate);
  f.event(EXAMPLE.coverage);
  return f;
}
const decide = (f, id, decisions, extra = {}) => f.call('authorization.submit', {id, decisions: Object.entries(decisions).map(([line_id, decision]) => ({line_id, decision})), ...extra});
const preview = (f, id, decisions, extra = {}) => f.call('authorization.preview', {id, decisions: Object.entries(decisions).map(([line_id, decision]) => ({line_id, decision})), ...extra});
const work = (f, id, at, order_id, payload) => f.event(event(id, at, 'work.update', {order_id, ...payload}));

// The proposal's W4 example: repair order ro-3001 on veh-02 is ready on Monday
// 2026-03-02 with an invoice of 350,000; the insurer approved 300,000 and
// remitted 150,000; the customer paid 50,000 at the counter. The customer
// owes nothing, the insurer still owes 150,000. With `unpaid`, the counter
// payment is left out and the customer owes 50,000.
function readyOrder({unpaid = false, readyAt = '2026-03-02T15:00:00-05:00'} = {}) {
  const day = readyAt.slice(0, 10), offset = readyAt.slice(19), at = clock => day + 'T' + clock + offset;
  const f = harness.fixture({data: freeVehicle(), now: at('07:30:00')});
  f.event(event('w4-01', at('08:10:00'), 'visit.resolve', {vehicle_id: 'veh-02', outcome: 'checked_in', order_id: 'ro-3001', mileage: 48210, service_type_id: 'collision-repair'}));
  f.event(event('w4-02', at('09:00:00'), 'estimate.issue', {order_id: 'ro-3001', estimate_id: 'est-3001-1', kind: 'initial', lines: [
    {line_id: 'ln-01', kind: 'labor', description: 'Replace and refinish rear quarter panel', amount_cents: 200000},
    {line_id: 'ln-02', kind: 'part', grade: 'oem', description: 'Rear quarter panel', amount_cents: 150000}]}));
  f.event(event('w4-03', at('09:30:00'), 'coverage.update', {order_id: 'ro-3001', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-80001'},
    decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 180000}, {line_id: 'ln-02', state: 'approved', approved_cents: 120000}]}));
  decide(f, 'est-3001-1', {'ln-01': 'authorize', 'ln-02': 'authorize'});
  work(f, 'w4-04', at('10:00:00'), 'ro-3001', {lines: [{line_id: 'ln-01', state: 'in_progress'}, {line_id: 'ln-02', state: 'in_progress'}]});
  work(f, 'w4-05', readyAt, 'ro-3001', {lines: [{line_id: 'ln-01', state: 'completed'}, {line_id: 'ln-02', state: 'completed'}], ready: true});
  f.event(event('w4-06', at('15:20:00'), 'payment.post', {order_id: 'ro-3001', source: 'payer', payer_reference: 'CLM-80001', amount_cents: 150000, reference: 'RMT-1'}));
  if (!unpaid) f.event(event('w4-07', at('15:40:00'), 'payment.post', {order_id: 'ro-3001', source: 'customer', channel: 'counter', amount_cents: 50000}));
  return f;
}
const release = (id, at, released_to, order_id = 'ro-3001') => event(id, at, 'vehicle.release', {order_id, released_to});
const totals = (f, id) => f.call('ledger.get', {id}).totals;
const orderOf = (f, id) => f.data.orders.find(o => o.id === id);
const lineOf = (f, estimateId, lineId) => f.data.estimates.find(e => e.id === estimateId).lines.find(l => l.id === lineId);
const appointmentOf = (f, id) => f.data.appointments.find(a => a.id === id);

module.exports = {...harness, clone, seed, withSeed, event, refused, rejectedEvent, EXAMPLE, freeVehicle, collision, decide, preview, work,
  readyOrder, release, totals, orderOf, lineOf, appointmentOf};
