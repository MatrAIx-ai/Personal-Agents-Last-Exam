'use strict';
// W4: completion, invoice, ledger, payment, pickup and release.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, rejectedEvent, event, EXAMPLE, collision, decide, work, readyOrder, release, totals, orderOf} = require('./support.cjs');

const pay = (f, amount_cents, id = 'ro-3001', payment_method_id = 'pm-01') => f.call('payment.submit', {id, amount_cents, payment_method_id});
const pickup = (f, time, person, id = 'ro-3001') => f.call('pickup.set', {id, time, person});
const TUESDAY_10 = '2026-03-03T10:00:00-05:00';
const remit = (id, at, amount_cents, extra = {}) => event(id, at, 'payment.post', {order_id: 'ro-3001', source: 'payer', payer_reference: 'CLM-80001', amount_cents, ...extra});
// What is stored about a release: the order, and the activity an event or a write leaves.
const trace = f => ({order: orderOf(f, 'ro-3001'), notices: f.data.notices.length, receipts: f.data.receipts.length, entries: f.data.ledger_entries.length});

test('W4 the worked example: the final invoice, the remittance and the release', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize'});
  f.event(EXAMPLE.work);
  let ledger = f.call('ledger.get', {id: 'ro-2041'});
  assert.deepEqual([ledger.totals.basis, ledger.totals.lines_cents, ledger.invoice], ['estimate', 64000, null], 'before the invoice the sums are an estimate basis over the authorized lines');
  work(f, 'evt-0012', '2026-03-12T11:00:00-04:00', 'ro-2041', {lines: [{line_id: 'ln-01', state: 'completed'}], ready: true});
  f.event(EXAMPLE.remittance);
  ledger = f.call('ledger.get', {id: 'ro-2041'});
  assert.deepEqual([ledger.totals.basis, ledger.invoice.total_cents, ledger.totals.payer_received_cents, ledger.totals.customer_due_cents, ledger.totals.balance_cents],
    ['invoice', 64000, 64000, 0, 0]);
  assert.deepEqual(ledger.entries.map(e => [e.type, e.kind, e.source, e.amount_cents, e.payer_reference, e.reference]),
    [['charge', 'invoice', 'shop', 64000, null, 'inv-ro-2041'], ['payment', 'remittance', 'payer', 64000, 'CLM-77310', 'RMT-55102']]);
  f.event(EXAMPLE.release);
  const order = orderOf(f, 'ro-2041');
  assert.deepEqual([order.state, order.released_to, order.released_at, order.warranty], ['released', 'account_holder', '2026-03-13T16:10:00-04:00', {months: 12, miles: 12000}]);
  assert.deepEqual(f.call('vehicle.history', {id: 'veh-02'}).orders.map(o => o.id), ['ro-1203', 'ro-1590', 'ro-2041']);
});

test('W4 ledger.get separates what the customer owes from what a payer has approved and not yet remitted', () => {
  const f = readyOrder(), ledger = f.call('ledger.get', {id: 'ro-3001'});
  assert.equal(ledger.invoice.total_cents, 350000);
  assert.deepEqual([ledger.totals.payer_approved_cents, ledger.totals.payer_received_cents, ledger.totals.payer_outstanding_cents], [300000, 150000, 150000]);
  assert.deepEqual([ledger.totals.customer_share_cents, ledger.totals.customer_paid_cents, ledger.totals.customer_due_cents], [50000, 50000, 0]);
  assert.deepEqual([ledger.totals.balance_cents, ledger.totals.credit_cents], [150000, 0]);
  assert.deepEqual(ledger.payers, [{kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-80001', approved_cents: 300000, received_cents: 150000, outstanding_cents: 150000, overpaid_cents: 0}]);
  assert.deepEqual(ledger.charges.map(c => [c.line_id, c.amount_cents, c.covered_cents, c.customer_share_cents]), [['ln-01', 200000, 180000, 20000], ['ln-02', 150000, 120000, 30000]]);
  assert.deepEqual(f.call('order.get', {id: 'ro-3001'}).order.status_reasons, ['ready_for_pickup']);
  const set = pickup(f, TUESDAY_10, 'account_holder');
  assert.deepEqual(set.pickup, {time: TUESDAY_10, person: 'account_holder', set_at: f.now});
});

test('W4 payment.preview shows a payment that fronts the insurer\'s share; the payment is still accepted and the remittance leaves a credit', () => {
  const f = readyOrder(), before = f.data;
  const seen = f.call('payment.preview', {id: 'ro-3001', amount_cents: 150000});
  assert.deepEqual(f.data, before, 'the preview stores nothing');
  assert.deepEqual(seen.version, f.version);
  assert.deepEqual([seen.acceptable, seen.toward_customer_due_cents, seen.fronting_payer_cents, seen.balance_after_cents, seen.credit_after_cents], [true, 0, 150000, 0, 0]);
  const paid = pay(f, 150000);
  assert.deepEqual([paid.toward_customer_due_cents, paid.fronting_payer_cents, paid.balance_after_cents], [0, 150000, 0]);
  const receipt = f.data.receipts.find(r => r.id === paid.receipt_id);
  assert.deepEqual([receipt.action, receipt.details.fronting_payer_cents, receipt.refs.entry_id], ['payment.submit', 150000, paid.entry_id]);
  refused(f, () => pay(f, 1), 'nothing_due');
  // The insurer's second remittance arrives: the customer now has a credit.
  f.event(remit('pay-2', '2026-03-04T11:00:00-05:00', 150000, {reference: 'RMT-2'}));
  let money = totals(f, 'ro-3001');
  assert.deepEqual([money.balance_cents, money.credit_cents, money.payer_outstanding_cents, money.customer_due_cents], [0, 150000, 0, 0]);
  // Storage accrues from Thursday, but the credit covers it: the customer owes nothing.
  f.advance('2026-03-05T09:00:00-05:00');
  money = totals(f, 'ro-3001');
  assert.deepEqual([money.storage_accrued_cents, money.customer_due_cents, money.credit_cents], [4500, 0, 145500]);
  // A refund arrives only as an event.
  f.event(event('pay-3', '2026-03-05T10:00:00-05:00', 'payment.post', {order_id: 'ro-3001', source: 'customer', kind: 'refund', amount_cents: 145500, reference: 'RF-1'}));
  money = totals(f, 'ro-3001');
  assert.deepEqual([money.credit_cents, money.balance_cents, money.customer_due_cents], [0, 0, 0]);
});

test('W4 a customer payment is accepted up to the outstanding balance and no further', () => {
  const f = readyOrder({unpaid: true});
  assert.deepEqual([totals(f, 'ro-3001').customer_due_cents, totals(f, 'ro-3001').balance_cents], [50000, 200000]);
  refused(f, () => pay(f, 200001), 'amount_exceeds_balance');
  const seen = f.call('payment.preview', {id: 'ro-3001', amount_cents: 200001});
  assert.deepEqual([seen.acceptable, seen.refusal.code, seen.toward_customer_due_cents, seen.fronting_payer_cents, seen.balance_after_cents], [false, 'amount_exceeds_balance', 0, 0, 200000]);
  refused(f, () => pay(f, 100, 'ro-3001', 'pm-99'), 'not_found');
  refused(f, () => pay(f, 100, 'ro-9999'), 'not_found');
  // A split payment: the preview divides it between the customer's own due and the insurer's unremitted approval.
  const split = f.call('payment.preview', {id: 'ro-3001', amount_cents: 80000});
  assert.deepEqual([split.toward_customer_due_cents, split.fronting_payer_cents, split.customer_due_after_cents, split.balance_after_cents], [50000, 30000, 0, 120000]);
  const paid = pay(f, 20000);
  assert.deepEqual([paid.toward_customer_due_cents, paid.fronting_payer_cents, paid.customer_due_after_cents, paid.balance_after_cents], [20000, 0, 30000, 180000]);
});

test('W4 payment.submit needs an invoice: on an open order it is refused', () => {
  const f = fixture();
  refused(f, () => pay(f, 14500, 'ro-2038'), 'invalid_state', /no invoice yet/);
  assert.equal(f.call('payment.preview', {id: 'ro-2038', amount_cents: 14500}).refusal.code, 'invalid_state');
});

test('W4 pickup.set records, changes and clears the time and the person', () => {
  const f = readyOrder();
  refused(f, () => pickup(f, TUESDAY_10, 'ap-99'), 'not_found', /not on file/);
  refused(f, () => pickup(f, TUESDAY_10, 'ap-01', 'ro-9999'), 'not_found');
  // The refusal gives the time as the shop reads it and the hours of that weekday.
  refused(f, () => pickup(f, '2026-03-03T18:30:00-05:00', 'ap-01'), 'outside_hours',
    /The pickup time Tue, Mar 3, 2026, 6:30 PM is outside the shop's business hours\. On Tuesdays the shop is open 8:00 AM to 6:00 PM\./);
  refused(f, () => pickup(f, '2026-03-08T10:00:00-04:00', 'ap-01'), 'outside_hours',
    /The pickup time Sun, Mar 8, 2026, 10:00 AM is outside the shop's business hours\. The shop is closed on Sundays\./);
  refused(f, () => pickup(f, '2026-03-02T09:00:00-05:00', 'ap-01'), 'too_late');
  assert.deepEqual(pickup(f, '2026-03-03T18:00:00-05:00', 'ap-01').pickup.person, 'ap-01', 'closing time is still inside business hours');
  // The same instant written in UTC is the same shop time, and is kept with the shop's own offset.
  assert.equal(pickup(f, '2026-03-07T14:00:00Z', 'ap-02').pickup.time, '2026-03-07T09:00:00-05:00');
  assert.equal(pickup(f, '2026-03-10T14:00:00.000Z', 'ap-02').pickup.time, '2026-03-10T10:00:00-04:00', 'after the clocks change');
  assert.deepEqual(pickup(f, null, 'ap-02').pickup, {time: null, person: 'ap-02', set_at: f.now});
  assert.equal(pickup(f, null, null).pickup, null);
  assert.equal(orderOf(f, 'ro-3001').pickup, null);
  // A time or a person that is left out is none: the call replaces the pickup.
  assert.deepEqual(f.call('pickup.set', {id: 'ro-3001', person: 'ap-01'}).pickup, {time: null, person: 'ap-01', set_at: f.now});
  assert.equal(f.call('pickup.set', {id: 'ro-3001'}).pickup, null);
  assert.deepEqual(f.data.receipts.slice(-7).map(r => r.action), Array(7).fill('pickup.set'));
  // An open order can plan its pickup; a released one cannot change it.
  f.call('pickup.set', {id: 'ro-2038', time: TUESDAY_10, person: 'account_holder'});
  refused(f, () => f.call('pickup.set', {id: 'ro-1377', time: TUESDAY_10, person: 'account_holder'}), 'invalid_state');
});

// ---- Acceptance: a release against the pickup -------------------------------------------------------
test('Acceptance: a release to the authorized person the pickup names commits and records that person', () => {
  const f = readyOrder();   // ready, nothing owed, ap-01 and ap-02 on file
  pickup(f, TUESDAY_10, 'ap-02');
  // The release event was written before the run and names ap-02. Its time is not compared with the pickup time.
  f.event(release('rel-1', '2026-03-04T16:45:00-05:00', 'ap-02'));
  const order = orderOf(f, 'ro-3001');
  assert.deepEqual([order.state, order.released_to, order.released_at], ['released', 'ap-02', '2026-03-04T16:45:00-05:00']);
  const notice = f.data.notices[f.data.notices.length - 1];
  assert.deepEqual([notice.kind, notice.refs.released_to, notice.refs.order_id], ['vehicle_released', 'ap-02', 'ro-3001']);
  assert.match(notice.text, /was released to Chidi Bello on /);
  assert.equal(f.call('vehicle.history', {id: 'veh-02'}).orders.find(o => o.id === 'ro-3001').released_to, 'ap-02');
  // The insurer's approved 150,000 was still outstanding: that does not block a release.
  assert.equal(totals(f, 'ro-3001').payer_outstanding_cents, 150000);
});

test('Acceptance control: a release to an authorized person the pickup does not name is rejected and leaves nothing', () => {
  for (const [label, prepare] of [
    ['the pickup names ap-01', f => pickup(f, TUESDAY_10, 'ap-01')],
    ['the pickup names the account holder', f => pickup(f, TUESDAY_10, 'account_holder')],
    ['the pickup has a time and no person', f => pickup(f, TUESDAY_10, null)],
    ['no pickup is set', () => {}]
  ]) {
    const f = readyOrder();
    prepare(f);
    const before = trace(f);
    rejectedEvent(f, release('rel-1', '2026-03-04T16:45:00-05:00', 'ap-02'), /an authorized person can collect the vehicle only while the pickup names that person/);
    assert.deepEqual(trace(f), before, label + ': the order stays ready and no notice, receipt or ledger entry is stored');
    assert.equal(orderOf(f, 'ro-3001').state, 'ready', label);
    // The account holder can always collect the vehicle.
    f.event(release('rel-2', '2026-03-04T16:50:00-05:00', 'account_holder'));
    assert.deepEqual([orderOf(f, 'ro-3001').state, orderOf(f, 'ro-3001').released_to], ['released', 'account_holder'], label);
  }
});

test('W4 a release is rejected for a person not on file and for an order that is not ready', () => {
  const f = readyOrder();
  pickup(f, TUESDAY_10, 'ap-02');
  rejectedEvent(f, release('rel-1', '2026-03-04T16:45:00-05:00', 'ap-77'), /not on file/);
  rejectedEvent(f, release('rel-2', '2026-03-04T16:45:00-05:00', 'account_holder', 'ro-2038'), /released from a ready order/);
  rejectedEvent(f, release('rel-3', '2026-03-04T16:45:00-05:00', 'account_holder', 'ro-0000'), /does not exist/);
  f.event(release('rel-4', '2026-03-04T16:45:00-05:00', 'ap-02'));
  rejectedEvent(f, release('rel-5', '2026-03-04T17:00:00-05:00', 'ap-02'), /released from a ready order/);
});

test('W4 a release while the customer owes money is rejected and leaves no receipt; a later release event commits', () => {
  const f = readyOrder({unpaid: true}), before = trace(f);
  assert.equal(totals(f, 'ro-3001').customer_due_cents, 50000);
  rejectedEvent(f, release('rel-1', '2026-03-02T16:30:00-05:00', 'account_holder'), /still owes \$500\.00 on repair order ro-3001/);
  assert.deepEqual(trace(f), before, 'no notice, no receipt, no ledger entry; the order stays ready');
  assert.equal(f.call('activity.list').notices.some(n => n.kind === 'vehicle_released' && n.refs.order_id === 'ro-3001'), false);
  // Paying the customer's own share is enough: the insurer's approved amount may still be outstanding.
  pay(f, 50000);
  assert.deepEqual([totals(f, 'ro-3001').customer_due_cents, totals(f, 'ro-3001').payer_outstanding_cents], [0, 150000]);
  // The rejected event is not retried; the task schedules another one.
  f.event(release('rel-2', '2026-03-02T17:00:00-05:00', 'account_holder'));
  assert.equal(orderOf(f, 'ro-3001').state, 'released');
});

test('W4 storage that a credit covers is posted with the release', () => {
  const f = readyOrder();
  pay(f, 150000);                                                       // fronts the insurer's share
  f.event(remit('pay-2', '2026-03-03T11:00:00-05:00', 150000));          // credit 150,000
  f.event(release('rel-1', '2026-03-06T09:00:00-05:00', 'account_holder'));   // Friday: two charged days
  const ledger = f.call('ledger.get', {id: 'ro-3001'});
  assert.deepEqual(ledger.entries.filter(e => e.kind === 'storage').map(e => [e.amount_cents, e.days, e.event_id]), [[9000, 2, 'rel-1']]);
  assert.deepEqual([ledger.totals.storage_posted_cents, ledger.totals.credit_cents, ledger.totals.customer_due_cents], [9000, 141000, 0]);
});

test('W4 when a payer lowers or withdraws its approval after the release, the customer\'s share rises and stays payable', () => {
  const f = readyOrder();
  f.event(release('rel-1', '2026-03-03T10:00:00-05:00', 'account_holder'));
  assert.equal(f.call('account.get').open_orders.some(o => o.id === 'ro-3001'), true, 'a released order with a balance stays listed');
  // The insurer pays 30,000 less on the part than it approved.
  f.event(event('cov-2', '2026-03-10T09:00:00-04:00', 'coverage.update', {order_id: 'ro-3001', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-80001'},
    decisions: [{line_id: 'ln-02', state: 'approved', approved_cents: 90000, reason: 'Aftermarket price applied.'}]}));
  f.event(remit('pay-2', '2026-03-10T09:05:00-04:00', 120000));
  let money = totals(f, 'ro-3001');
  assert.deepEqual([money.payer_approved_cents, money.payer_outstanding_cents, money.customer_share_cents, money.customer_due_cents, money.balance_cents], [270000, 0, 80000, 30000, 30000]);
  assert.deepEqual(f.call('order.get', {id: 'ro-3001'}).order.status_reasons, ['payment_due']);
  assert.equal(money.storage_accrued_cents, 0, 'no storage after the release');
  const paid = pay(f, 30000);
  assert.deepEqual([paid.toward_customer_due_cents, paid.balance_after_cents, paid.storage_posted_cents], [30000, 0, 0]);
  assert.equal(f.call('account.get').open_orders.some(o => o.id === 'ro-3001'), false);
  // A reversal by the payer puts its amount back as outstanding from the payer; a denial then makes it the customer's.
  f.event(remit('pay-3', '2026-03-12T09:00:00-04:00', 90000, {kind: 'reversal', reference: 'RV-1'}));
  money = totals(f, 'ro-3001');
  assert.deepEqual([money.payer_received_cents, money.payer_outstanding_cents, money.customer_due_cents, money.balance_cents], [180000, 90000, 0, 90000]);
  f.event(event('cov-3', '2026-03-12T09:05:00-04:00', 'coverage.update', {order_id: 'ro-3001', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-80001'},
    decisions: [{line_id: 'ln-02', state: 'denied', reason: 'Coverage withdrawn.'}]}));
  money = totals(f, 'ro-3001');
  assert.deepEqual([money.payer_outstanding_cents, money.customer_due_cents, money.balance_cents], [0, 90000, 90000]);
});

// The customer and each payer are settled separately. The reviewer's case of 2026-11-30: the insurer has paid everything it
// approved, then withdraws part of that approval. What it overpaid is its own money and pays nothing of the customer's.
const INSURER = {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-80001'};
const cover = (id, at, decisions) => event(id, at, 'coverage.update', {order_id: 'ro-3001', payer: INSURER, decisions});
const positions = f => { const m = totals(f, 'ro-3001'); return [m.customer_share_cents, m.customer_paid_cents, m.customer_due_cents, m.balance_cents, m.credit_cents, m.payer_outstanding_cents, m.payer_overpaid_cents]; };
// Everything charged, less the shop warranty and everything received from anyone, is what is still unpaid less what is to be given back.
const reconciles = f => { const m = totals(f, 'ro-3001');
  assert.equal(m.balance_cents - m.credit_cents - m.payer_overpaid_cents,
    m.charges_cents + m.storage_accrued_cents - m.shop_warranty_cents - m.customer_paid_cents - m.payer_received_cents); };

test('Acceptance: a payer that paid in full and then withdraws an approval has overpaid; the customer owes the difference and the release is refused', () => {
  const f = readyOrder({unpaid: true});
  assert.deepEqual(positions(f), [50000, 0, 50000, 200000, 0, 150000, 0]);
  f.event(remit('pay-2', '2026-03-02T16:00:00-05:00', 150000));          // the insurer has now paid all 300,000 it approved
  assert.deepEqual(positions(f), [50000, 0, 50000, 50000, 0, 0, 0]);
  f.event(cover('cov-2', '2026-03-02T16:10:00-05:00', [{line_id: 'ln-02', state: 'denied', reason: 'Not covered.'}]));
  // Share 170,000, nothing paid by the customer: all of it is owed. The insurer's 120,000 is shown as overpaid, not as paid for the customer.
  assert.deepEqual(positions(f), [170000, 0, 170000, 170000, 0, 0, 120000]);
  reconciles(f);
  const ledger = f.call('ledger.get', {id: 'ro-3001'});
  assert.deepEqual(ledger.payers, [{...INSURER, approved_cents: 180000, received_cents: 300000, outstanding_cents: 0, overpaid_cents: 120000}]);
  assert.deepEqual(f.call('order.get', {id: 'ro-3001'}).order.status_reasons, ['payment_due']);
  // The preview splits a payment under the same rule: all of it meets what the customer owes, none of it fronts a payer.
  const seen = f.call('payment.preview', {id: 'ro-3001', amount_cents: 50000});
  assert.deepEqual([seen.acceptable, seen.customer_due_before_cents, seen.toward_customer_due_cents, seen.fronting_payer_cents, seen.customer_due_after_cents, seen.balance_after_cents, seen.credit_after_cents],
    [true, 170000, 50000, 0, 120000, 120000, 0]);
  assert.equal(f.call('payment.preview', {id: 'ro-3001', amount_cents: 170001}).refusal.code, 'amount_exceeds_balance');
  // The 50,000 that used to bring "owes now" to 0 no longer does, and the vehicle stays.
  f.event(event('pay-3', '2026-03-02T16:20:00-05:00', 'payment.post', {order_id: 'ro-3001', source: 'customer', channel: 'counter', amount_cents: 50000}));
  assert.deepEqual(positions(f), [170000, 50000, 120000, 120000, 0, 0, 120000]);
  const before = trace(f), version = f.version, now = f.now;
  rejectedEvent(f, release('rel-1', '2026-03-02T17:00:00-05:00', 'account_holder'), /still owes \$1,200\.00/);
  assert.deepEqual([trace(f), f.version, f.now], [before, version, now], 'the refused release stores nothing');
  const paid = pay(f, 120000);
  assert.deepEqual([paid.toward_customer_due_cents, paid.fronting_payer_cents, paid.customer_due_after_cents, paid.balance_after_cents, paid.credit_after_cents], [120000, 0, 0, 0, 0]);
  f.event(release('rel-2', '2026-03-02T17:30:00-05:00', 'account_holder'));
  assert.equal(orderOf(f, 'ro-3001').state, 'released');
  // The overpayment waits for the insurer; taking it back changes nothing for the customer.
  assert.deepEqual(positions(f), [170000, 170000, 0, 0, 0, 0, 120000]);
  assert.equal(f.call('account.get').open_orders.some(o => o.id === 'ro-3001'), false, 'a payer\'s overpayment alone does not keep a released order listed');
  f.event(remit('pay-4', '2026-03-09T09:00:00-04:00', 120000, {kind: 'reversal', reference: 'RV-9'}));
  assert.deepEqual(positions(f), [170000, 170000, 0, 0, 0, 0, 0]);
  reconciles(f);
});

test('W4 an approval lowered after it was paid raises what the customer owes by the same amount', () => {
  const f = readyOrder();                                                    // the customer has paid the 50,000 share
  f.event(remit('pay-2', '2026-03-02T16:00:00-05:00', 150000));
  assert.deepEqual(positions(f), [50000, 50000, 0, 0, 0, 0, 0]);
  f.event(cover('cov-2', '2026-03-02T16:10:00-05:00', [{line_id: 'ln-02', state: 'approved', approved_cents: 90000, reason: 'Aftermarket price applied.'}]));
  assert.deepEqual(positions(f), [80000, 50000, 30000, 30000, 0, 0, 30000]);
  reconciles(f);
  rejectedEvent(f, release('rel-1', '2026-03-02T17:00:00-05:00', 'account_holder'), /still owes \$300\.00/);
});

test('W4 money the customer fronted for a payer stays the customer\'s: it first meets a share that rises, and the rest is a credit', () => {
  const f = readyOrder();
  pay(f, 150000);                                                            // fronts everything the insurer still owes
  assert.deepEqual(positions(f), [50000, 200000, 0, 0, 0, 150000, 0]);
  f.event(remit('pay-2', '2026-03-03T11:00:00-05:00', 150000));              // the insurer pays it too: the customer's credit
  assert.deepEqual(positions(f), [50000, 200000, 0, 0, 150000, 0, 0]);
  f.event(cover('cov-2', '2026-03-03T11:10:00-05:00', [{line_id: 'ln-02', state: 'denied', reason: 'Not covered.'}]));
  // The share rises by 120,000 and is met from what the customer already paid; 30,000 stays a credit. The insurer overpaid 120,000.
  assert.deepEqual(positions(f), [170000, 200000, 0, 0, 30000, 0, 120000]);
  reconciles(f);
  f.event(release('rel-1', '2026-03-03T12:00:00-05:00', 'account_holder'));
  assert.equal(orderOf(f, 'ro-3001').state, 'released');
});

test('W4 one payer\'s overpayment pays nothing for the customer or for another payer, and a payment with no approval on record is an overpayment', () => {
  const f = readyOrder({unpaid: true});
  // A second payer the shop has no approval from sends money.
  f.event(event('pay-2', '2026-03-02T16:00:00-05:00', 'payment.post', {order_id: 'ro-3001', source: 'payer', payer_reference: 'SC-4471', amount_cents: 200000, reference: 'RMT-7'}));
  assert.deepEqual(positions(f), [50000, 0, 50000, 200000, 0, 150000, 200000], 'the customer still owes 50,000 and the insurer 150,000');
  reconciles(f);
  const rows = f.call('ledger.get', {id: 'ro-3001'}).payers;
  assert.deepEqual(rows.map(p => [p.reference, p.kind, p.approved_cents, p.received_cents, p.outstanding_cents, p.overpaid_cents]),
    [['CLM-80001', 'insurer', 300000, 150000, 150000, 0], ['SC-4471', null, 0, 200000, 0, 200000]]);
  rejectedEvent(f, release('rel-1', '2026-03-02T17:00:00-05:00', 'account_holder'), /still owes \$500\.00/);
});

test('W4 payment events are checked against what was received', () => {
  const f = readyOrder();
  const post = (id, payload) => event(id, '2026-03-02T16:30:00-05:00', 'payment.post', {order_id: 'ro-3001', ...payload});
  rejectedEvent(f, post('p1', {source: 'customer', kind: 'refund', amount_cents: 50001}), /more than the \$500\.00 received/);
  rejectedEvent(f, post('p2', {source: 'payer', payer_reference: 'CLM-80001', kind: 'reversal', amount_cents: 150001}), /more than the \$1,500\.00 received/);
  rejectedEvent(f, post('p3', {source: 'payer', payer_reference: 'CLM-80001', kind: 'refund', amount_cents: 10}), /refund goes to the customer/);
  rejectedEvent(f, post('p4', {source: 'payer', amount_cents: 10}), /payer's reference/);
  rejectedEvent(f, post('p5', {source: 'customer', payer_reference: 'CLM-80001', amount_cents: 10}), /payer's reference/);
  rejectedEvent(f, event('p6', '2026-03-02T16:30:00-05:00', 'payment.post', {order_id: 'ro-0000', source: 'customer', amount_cents: 10}), /does not exist/);
  // A deposit on an open order is a customer payment before the invoice.
  f.event(event('p7', '2026-03-02T16:30:00-05:00', 'payment.post', {order_id: 'ro-2038', source: 'customer', channel: 'deposit', amount_cents: 5000}));
  const money = totals(f, 'ro-2038');
  assert.deepEqual([money.basis, money.customer_paid_cents, money.customer_due_cents], ['estimate', 5000, 9500]);
});
