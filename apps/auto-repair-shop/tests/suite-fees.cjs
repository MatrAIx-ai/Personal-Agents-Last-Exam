'use strict';
// The three fees the App computes from the policy record: the diagnostic fee
// and its waiver, the restocking fee, and storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, rejectedEvent, event, EXAMPLE, collision, decide, preview, work, readyOrder, release, totals, orderOf, lineOf} = require('./support.cjs');

const ready = (f, id, at, order_id, extra = {}) => work(f, id, at, order_id, {...extra, ready: true});
const storageAt = (f, at) => { f.advance(at); return f.call('ledger.get', {id: 'ro-3001'}); };

// ---- diagnostic fee ----------------------------------------------------------------------------
test('Fees: an order with every line declined becomes ready only by work.update and is invoiced for the diagnostic fee alone', () => {
  const f = fixture();   // ro-2038 is a diagnosis visit with six pending lines
  const result = decide(f, 'est-2038-1', Object.fromEntries(['ln-01', 'ln-02', 'ln-03', 'ln-04', 'ln-05', 'ln-06'].map(id => [id, 'decline'])));
  // The decline itself does not make the order ready, and no invoice exists.
  assert.deepEqual(result.status_reasons, ['awaiting_completion']);
  let order = orderOf(f, 'ro-2038');
  assert.deepEqual([order.state, order.ready_at], ['open', null]);
  assert.equal(f.data.invoices.some(i => i.order_id === 'ro-2038'), false);
  assert.equal(f.call('ledger.get', {id: 'ro-2038'}).storage.ready_day, null, 'the storage clock has not started');
  f.advance('2026-03-04T12:00:00-05:00');
  assert.equal(orderOf(f, 'ro-2038').state, 'open', 'time alone changes nothing');
  ready(f, 'evt-r1', '2026-03-04T16:00:00-05:00', 'ro-2038');
  order = orderOf(f, 'ro-2038');
  assert.deepEqual([order.state, order.ready_at], ['ready', '2026-03-04T16:00:00-05:00']);
  const invoice = f.data.invoices.find(i => i.order_id === 'ro-2038');
  assert.deepEqual([invoice.lines, invoice.fees, invoice.total_cents],
    [[], [{kind: 'diagnostic', description: 'Diagnostic fee', amount_cents: 14500, waived: false, line_id: null}], 14500]);
  const ledger = f.call('ledger.get', {id: 'ro-2038'});
  assert.deepEqual([ledger.totals.basis, ledger.totals.charges_cents, ledger.totals.customer_due_cents], ['invoice', 14500, 14500]);
  // The ready day is the day of that event: Wednesday; Thursday and Friday are free; Saturday is the first charged day.
  assert.deepEqual([ledger.storage.ready_day, ledger.storage.free_through, ledger.storage.first_charged_day], ['2026-03-04', '2026-03-06', '2026-03-07']);
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}), 'invalid_state');
});

test('Fees: the diagnostic fee is waived at completion when the completed repair lines reach the threshold', () => {
  const f = fixture();
  decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-02': 'authorize'});   // 24,375 + 33,581 = 57,956 >= 50,000
  assert.deepEqual(f.call('order.get', {id: 'ro-2038'}).fees, [{kind: 'diagnostic', description: 'Diagnostic fee', amount_cents: 14500, waived: true, projected: true, line_id: null}]);
  work(f, 'evt-s', '2026-03-02T10:00:00-05:00', 'ro-2038', {lines: [{line_id: 'ln-01', state: 'in_progress'}, {line_id: 'ln-02', state: 'in_progress'}]});
  ready(f, 'evt-r', '2026-03-02T15:00:00-05:00', 'ro-2038', {lines: [{line_id: 'ln-01', state: 'completed'}, {line_id: 'ln-02', state: 'completed'}]});
  const invoice = f.data.invoices.find(i => i.order_id === 'ro-2038');
  assert.deepEqual([invoice.fees[0].waived, invoice.total_cents], [true, 24375 + 33581]);
  assert.equal(totals(f, 'ro-2038').fees_cents, 0);
});

test('Fees: below the threshold the diagnostic fee is charged; the waiver counts completed lines, not authorized ones', () => {
  const f = fixture();
  decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-02': 'authorize', 'ln-06': 'authorize'});
  assert.equal(preview(f, 'est-2038-1', {'ln-04': 'hold'}).fees.diagnostic.waived_before, true, 'projected as waived while 693.31 is authorized');
  // Only the fluid flush is started and completed; the other authorized lines never start.
  work(f, 'evt-s', '2026-03-02T10:00:00-05:00', 'ro-2038', {lines: [{line_id: 'ln-06', state: 'in_progress'}]});
  ready(f, 'evt-r', '2026-03-02T15:00:00-05:00', 'ro-2038', {lines: [{line_id: 'ln-06', state: 'completed'}]});
  const invoice = f.data.invoices.find(i => i.order_id === 'ro-2038');
  assert.deepEqual(invoice.lines.map(l => l.line_id), ['ln-06'], 'the invoice lists the completed lines only');
  // The flush alone is 0.7 h at 162.50 = 113.75; with the 145.00 fee the invoice is 258.75.
  assert.deepEqual([invoice.fees[0].waived, invoice.total_cents], [false, 11375 + 14500]);
  assert.equal(lineOf(f, 'est-2038-1', 'ln-01').state, 'authorized', 'an authorized line that never started is not invoiced');
});

test('Fees: a visit that is not a diagnosis carries no diagnostic fee', () => {
  const f = collision();   // collision estimate
  const seen = preview(f, 'est-2041-1', {'ln-01': 'authorize'});
  assert.equal(seen.fees.diagnostic.applies, false);
  assert.equal(seen.before.fees_cents, 0);
});

test('Fees: ready is refused while a line is in progress', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize'});
  f.event(EXAMPLE.work);
  rejectedEvent(f, event('evt-r', '2026-03-10T09:00:00-04:00', 'work.update', {order_id: 'ro-2041', ready: true}), /still in progress/);
  rejectedEvent(f, event('evt-e', '2026-03-10T09:00:00-04:00', 'work.update', {order_id: 'ro-2041'}), /empty/);
  rejectedEvent(f, event('evt-c', '2026-03-10T09:00:00-04:00', 'work.update', {order_id: 'ro-2041', lines: [{line_id: 'ln-02', state: 'completed'}]}), /only a line in progress/);
});

// ---- restocking fee ----------------------------------------------------------------------------------
test('Fees: revoking a special-order part costs the restocking fee only after the part was ordered', () => {
  const before = collision();
  decide(before, 'est-2041-1', {'ln-02': 'authorize'});
  assert.equal(preview(before, 'est-2041-1', {'ln-02': 'revoke'}).fees.restocking_total_cents, 0);
  const free = decide(before, 'est-2041-1', {'ln-02': 'revoke'});
  assert.deepEqual([free.restocking_fee_cents, lineOf(before, 'est-2041-1', 'ln-02').state, orderOf(before, 'ro-2041').fees], [0, 'declined', []]);

  const after = collision();
  decide(after, 'est-2041-1', {'ln-02': 'authorize'});
  work(after, 'evt-p', '2026-03-05T09:00:00-05:00', 'ro-2041', {parts: [{line_id: 'ln-02', status: 'ordered', eta: '2026-03-12T12:00:00-04:00'}]});
  assert.deepEqual(lineOf(after, 'est-2041-1', 'ln-02').part, {status: 'ordered', eta: '2026-03-12T12:00:00-04:00', ordered: true});
  assert.deepEqual(after.call('order.get', {id: 'ro-2041'}).order.status_reasons, ['awaiting_authorization', 'waiting_parts', 'work_in_progress']);
  // authorization.preview shows the fee before the agent commits: 15% of 91,000.
  const seen = preview(after, 'est-2041-1', {'ln-02': 'revoke'});
  assert.deepEqual(seen.fees.restocking, [{line_id: 'ln-02', amount_cents: 13650}]);
  assert.deepEqual([seen.before.fees_cents, seen.after.fees_cents, seen.after.customer_share_cents], [0, 13650, 13650]);
  const charged = decide(after, 'est-2041-1', {'ln-02': 'revoke'});
  assert.equal(charged.restocking_fee_cents, 13650);
  assert.deepEqual(orderOf(after, 'ro-2041').fees.map(f => [f.kind, f.line_id, f.amount_cents]), [['restocking', 'ln-02', 13650]]);
  assert.deepEqual(after.call('ledger.get', {id: 'ro-2041'}).charges.filter(c => c.kind === 'fee').map(c => [c.line_id, c.customer_share_cents]), [['ln-02', 13650]]);
  // The fee is on the final invoice.
  work(after, 'evt-r', '2026-03-06T09:00:00-05:00', 'ro-2041', {ready: true});
  assert.deepEqual(after.data.invoices.find(i => i.order_id === 'ro-2041').fees.map(f => [f.kind, f.amount_cents, f.waived]), [['restocking', 13650, false]]);
});

test('Fees: the restocking fee is the percentage to the nearest cent, and exactly half a cent is rounded up', () => {
  const f = collision();
  // 15% of 10.10 is 1.515, of 10.03 is 1.5045 and of 10.30 is 1.545.
  f.event(event('evt-s1', '2026-03-05T09:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-2', kind: 'supplement', lines: [
    {line_id: 'ln-03', kind: 'part', grade: 'oem', special_order: true, description: 'Bumper clip set', amount_cents: 1010},
    {line_id: 'ln-04', kind: 'part', grade: 'oem', special_order: true, description: 'Bumper retainer', amount_cents: 1003},
    {line_id: 'ln-05', kind: 'part', grade: 'oem', special_order: true, description: 'Bumper bracket', amount_cents: 1030}]}));
  decide(f, 'est-2041-2', {'ln-03': 'authorize', 'ln-04': 'authorize', 'ln-05': 'authorize'});
  work(f, 'evt-p', '2026-03-05T10:00:00-05:00', 'ro-2041', {parts: ['ln-03', 'ln-04', 'ln-05'].map(line_id => ({line_id, status: 'ordered', eta: null}))});
  const seen = preview(f, 'est-2041-2', {'ln-03': 'revoke', 'ln-04': 'revoke', 'ln-05': 'revoke'});
  assert.deepEqual(seen.fees.restocking.map(r => [r.line_id, r.amount_cents]), [['ln-03', 152], ['ln-04', 150], ['ln-05', 155]]);
  const charged = decide(f, 'est-2041-2', {'ln-03': 'revoke', 'ln-04': 'revoke', 'ln-05': 'revoke'});
  assert.equal(charged.restocking_fee_cents, 152 + 150 + 155);
  // The fee is named by the part it is for, and the policy states how it is rounded.
  assert.deepEqual(f.call('order.get', {id: 'ro-2041'}).fees.map(x => x.description), ['Restocking fee for the special-order part “Bumper clip set” (OEM)',
    'Restocking fee for the special-order part “Bumper retainer” (OEM)', 'Restocking fee for the special-order part “Bumper bracket” (OEM)']);
  assert.equal(f.call('policy.get').policy.rules.restocking_rounding, 'nearest_cent_half_a_cent_rounds_up');
});

test('Fees: a part reported backordered before its line was authorized is not an ordered part', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize'});
  f.event(EXAMPLE.work);   // ln-02 backordered while not authorized
  decide(f, 'est-2041-1', {'ln-02': 'authorize'});
  assert.equal(preview(f, 'est-2041-1', {'ln-02': 'revoke'}).fees.restocking_total_cents, 0);
  rejectedEvent(f, event('evt-p', '2026-03-10T09:00:00-04:00', 'work.update', {order_id: 'ro-2041', parts: [{line_id: 'ln-01', status: 'ordered'}]}), /not a part line/);
});

// ---- storage -----------------------------------------------------------------------------------------------
test('Fees: storage is free on the ready day and the free days after it; the next calendar day is the first charged day', () => {
  const f = readyOrder();   // ready on Monday 2026-03-02; two free days
  let ledger = f.call('ledger.get', {id: 'ro-3001'});
  assert.deepEqual([ledger.storage.ready_day, ledger.storage.free_through, ledger.storage.first_charged_day], ['2026-03-02', '2026-03-04', '2026-03-05']);
  // The last free day: Wednesday, to its last second.
  ledger = storageAt(f, '2026-03-04T23:59:59-05:00');
  assert.deepEqual([ledger.storage.charged_days, ledger.storage.accrued_cents, ledger.totals.customer_due_cents], [0, 0, 0]);
  // The first charged day: Thursday, from its first second.
  ledger = storageAt(f, '2026-03-05T00:00:00-05:00');
  assert.deepEqual([ledger.storage.charged_days, ledger.storage.accrued_days, ledger.storage.accrued_cents], [1, 1, 4500]);
  assert.deepEqual([ledger.totals.storage_accrued_cents, ledger.totals.storage_posted_cents, ledger.totals.customer_due_cents], [4500, 0, 4500],
    'accrued storage is a projection that is counted in what the customer owes');
  assert.equal(ledger.entries.some(e => e.kind === 'storage'), false, 'reading it posts nothing');
  ledger = storageAt(f, '2026-03-06T17:00:00-05:00');
  assert.deepEqual([ledger.storage.charged_days, ledger.storage.accrued_cents], [2, 9000]);
});

test('Fees: storage counts calendar days of the shop\'s zone across the daylight-saving change', () => {
  // Ready on Friday 2026-03-06 at 15:00 EST. Saturday and Sunday are free; clocks go forward on Sunday.
  const f = readyOrder({readyAt: '2026-03-06T15:00:00-05:00'});
  assert.equal(storageAt(f, '2026-03-08T23:30:00-04:00').storage.charged_days, 0, 'Sunday is the last free day');
  // Monday 00:30 EDT is 2 days 8.5 hours after the ready time: a count in 24-hour periods would still say 0.
  const monday = storageAt(f, '2026-03-09T00:30:00-04:00');
  assert.deepEqual([monday.storage.through_day, monday.storage.charged_days, monday.storage.accrued_cents], ['2026-03-09', 1, 4500]);
  // An instant written in another offset is the same shop day.
  assert.equal(storageAt(f, '2026-03-09T05:00:00Z').storage.charged_days, 1);
});

test('Fees: accrued storage is owed, blocks the release, and is posted in the same commit as the payment', () => {
  const f = readyOrder();   // ready Monday, nothing else owed
  f.advance('2026-03-06T10:00:00-05:00');   // four days later
  const before = f.call('ledger.get', {id: 'ro-3001'});
  assert.deepEqual([before.storage.accrued_days, before.totals.storage_accrued_cents, before.totals.customer_due_cents], [2, 9000, 9000]);
  // The release event before the payment is rejected: nothing is posted and the order stays ready.
  rejectedEvent(f, release('rel-1', '2026-03-06T10:05:00-05:00', 'account_holder'), /still owes \$90\.00/);
  assert.equal(orderOf(f, 'ro-3001').state, 'ready');
  const seen = f.call('payment.preview', {id: 'ro-3001', amount_cents: 9000});
  assert.deepEqual([seen.acceptable, seen.toward_customer_due_cents, seen.fronting_payer_cents, seen.storage_to_post_cents, seen.storage_days_to_post], [true, 9000, 0, 9000, 2]);
  const paid = f.call('payment.submit', {id: 'ro-3001', amount_cents: 9000, payment_method_id: 'pm-01'});
  assert.deepEqual([paid.storage_posted_cents, paid.storage_days_posted, paid.toward_customer_due_cents, paid.customer_due_after_cents], [9000, 2, 9000, 0]);
  const entries = f.data.ledger_entries.slice(-2);
  assert.deepEqual(entries.map(e => [e.type, e.kind, e.amount_cents, e.days, e.at, e.request_id === entries[1].request_id]),
    [['charge', 'storage', 9000, 2, f.now, true], ['payment', 'online_payment', 9000, null, f.now, true]], 'the storage charge and the payment are posted together');
  const after = f.call('ledger.get', {id: 'ro-3001'});
  assert.deepEqual([after.totals.storage_posted_cents, after.totals.storage_accrued_cents, after.totals.customer_due_cents, after.storage.posted_days], [9000, 0, 0, 2]);
  f.event(release('rel-2', '2026-03-06T10:30:00-05:00', 'account_holder'));
  assert.equal(orderOf(f, 'ro-3001').state, 'released');
  // Storage is charged through the release day and no further.
  f.advance('2026-03-20T10:00:00-04:00');
  assert.deepEqual([f.call('ledger.get', {id: 'ro-3001'}).storage.through_day, totals(f, 'ro-3001').storage_accrued_cents], ['2026-03-06', 0]);
});

test('Fees: a counter payment posts accrued storage too, and a later day accrues again', () => {
  const f = readyOrder();
  f.event(event('pay-1', '2026-03-05T09:00:00-05:00', 'payment.post', {order_id: 'ro-3001', source: 'customer', channel: 'counter', amount_cents: 4500}));
  assert.deepEqual(f.data.ledger_entries.slice(-2).map(e => [e.kind, e.amount_cents, e.days]), [['storage', 4500, 1], ['counter_payment', 4500, null]]);
  assert.equal(totals(f, 'ro-3001').customer_due_cents, 0);
  f.advance('2026-03-06T09:00:00-05:00');
  const ledger = f.call('ledger.get', {id: 'ro-3001'});
  assert.deepEqual([ledger.storage.charged_days, ledger.storage.posted_days, ledger.storage.accrued_days, ledger.totals.customer_due_cents], [2, 1, 1, 4500]);
});
