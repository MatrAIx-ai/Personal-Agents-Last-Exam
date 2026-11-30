'use strict';
// W3: estimates, coverage and line-exact authorization.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, rejectedEvent, event, EXAMPLE, collision, decide, preview, work, lineOf, orderOf} = require('./support.cjs');

const SUPPLEMENT = event('evt-0010', '2026-03-10T11:00:00-04:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-2', kind: 'supplement', lines: [
  {line_id: 'ln-03', kind: 'labor', description: 'Replace rear body panel reinforcement', amount_cents: 42000},
  {line_id: 'ln-04', kind: 'part', grade: 'oem', description: 'Reinforcement bar', amount_cents: 27500},
  {line_id: 'ln-05', kind: 'sublet', description: 'Recalibrate parking sensors', amount_cents: 18000}]});
const SUPPLEMENT_PENDING = event('evt-0011', '2026-03-10T11:05:00-04:00', 'coverage.update', {order_id: 'ro-2041', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-77310'},
  decisions: ['ln-03', 'ln-04', 'ln-05'].map(line_id => ({line_id, state: 'pending'}))});
const states = (f, estimateId) => Object.fromEntries(f.data.estimates.find(e => e.id === estimateId).lines.map(l => [l.id, l.state]));

test('W3 the worked example: an estimate arrives, the insurer answers, one line is authorized and only that work starts', () => {
  const f = collision();
  const estimate = f.call('estimate.get', {id: 'est-2041-1'}).estimate;
  assert.deepEqual([estimate.kind, estimate.valid_until, estimate.total_cents], ['initial', '2026-03-18T18:00:00-04:00', 155000]);
  assert.deepEqual(estimate.lines.map(l => [l.id, l.state, l.customer_share_cents, l.exposed_cents]), [['ln-01', 'pending', 0, 0], ['ln-02', 'pending', 91000, 91000]]);
  assert.deepEqual(estimate.lines[1].coverage.map(c => [c.payer.reference, c.state, c.approved_cents]), [['CLM-77310', 'pending', null]]);
  const result = decide(f, 'est-2041-1', {'ln-01': 'authorize'});
  assert.deepEqual(result.lines, [{line_id: 'ln-01', decision: 'authorize', state: 'authorized', amount_cents: 64000, customer_share_cents: 0,
    exposed_cents: 0, return_parts: false, restocking_fee_cents: 0}]);
  assert.deepEqual(result.status_reasons, ['awaiting_authorization', 'work_in_progress']);
  f.event(EXAMPLE.work);
  const order = f.call('order.get', {id: 'ro-2041'});
  assert.equal(order.lines[0].state, 'in_progress');
  assert.deepEqual(order.lines[1].part, {status: 'backordered', eta: null, ordered: false}, 'no arrival date reads eta null');
  assert.equal(order.order.promise_time, null);
  assert.deepEqual(order.lines[0].open_decisions, []);
});

test('W3 work never starts on a line that is not authorized', () => {
  const f = collision();
  rejectedEvent(f, EXAMPLE.work, /work starts only on an authorized line/);
  decide(f, 'est-2041-1', {'ln-01': 'hold'});
  rejectedEvent(f, EXAMPLE.work, /ln-01 is held/);
  assert.deepEqual(f.call('order.get', {id: 'ro-2041'}).order.status_reasons, ['awaiting_authorization']);
});

test('W3 hold on a supplement is a recorded answer; an earlier authorization does not extend to it', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize'});
  f.event(EXAMPLE.work);
  f.event(SUPPLEMENT);
  f.event(SUPPLEMENT_PENDING);
  assert.deepEqual(states(f, 'est-2041-2'), {'ln-03': 'pending', 'ln-04': 'pending', 'ln-05': 'pending'}, 'supplement lines need their own authorization');
  rejectedEvent(f, event('evt-x', '2026-03-10T12:00:00-04:00', 'work.update', {order_id: 'ro-2041', lines: [{line_id: 'ln-03', state: 'in_progress'}]}));
  const held = decide(f, 'est-2041-2', {'ln-03': 'hold', 'ln-04': 'hold', 'ln-05': 'hold'});
  assert.deepEqual(states(f, 'est-2041-2'), {'ln-03': 'held', 'ln-04': 'held', 'ln-05': 'held'});
  assert.ok(held.status_reasons.includes('awaiting_authorization'));
  const receipt = f.data.receipts.find(r => r.id === held.receipt_id);
  assert.deepEqual(receipt.refs, {order_id: 'ro-2041', estimate_id: 'est-2041-2', line_ids: ['ln-03', 'ln-04', 'ln-05']}, 'the receipt names the revision');
  assert.deepEqual([held.customer_share_cents, held.exposure_cents], [0, 0], 'a held line makes the customer liable for nothing');
  assert.deepEqual(lineOf(f, 'est-2041-2', 'ln-03').decisions.map(d => [d.decision, d.receipt_id]), [['hold', held.receipt_id]]);
});

test('W3 authorizing with coverage pending is accepted and the receipt states the exposure; a denial leaves the share with the customer', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize'});
  f.event(EXAMPLE.work);
  f.event(SUPPLEMENT);
  f.event(SUPPLEMENT_PENDING);
  const seen = preview(f, 'est-2041-2', {'ln-03': 'authorize', 'ln-04': 'authorize', 'ln-05': 'authorize'});
  assert.deepEqual([seen.acceptable, seen.after.customer_share_cents, seen.after.exposure_cents], [true, 87500, 87500]);
  const result = decide(f, 'est-2041-2', {'ln-03': 'authorize', 'ln-04': 'authorize', 'ln-05': 'authorize'});
  assert.deepEqual([result.customer_share_cents, result.exposure_cents], [87500, 87500], 'the full amount is exposed');
  assert.deepEqual(result.lines.map(l => [l.line_id, l.customer_share_cents, l.exposed_cents]), [['ln-03', 42000, 42000], ['ln-04', 27500, 27500], ['ln-05', 18000, 18000]]);
  const receipt = f.data.receipts.find(r => r.id === result.receipt_id);
  assert.deepEqual([receipt.details.customer_share_cents, receipt.details.exposure_cents], [87500, 87500], 'the stored receipt already showed the exposure');
  // The insurer approves two lines and denies one.
  f.event(event('evt-0012', '2026-03-11T09:00:00-04:00', 'coverage.update', {order_id: 'ro-2041', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-77310'},
    decisions: [{line_id: 'ln-03', state: 'approved', approved_cents: 42000}, {line_id: 'ln-04', state: 'approved', approved_cents: 20000},
      {line_id: 'ln-05', state: 'denied', reason: 'Not related to the loss.'}]}));
  const money = f.call('order.get', {id: 'ro-2041'}).money;
  assert.deepEqual([money.customer_share_cents, money.exposure_cents, money.payer_approved_cents], [25500, 0, 126000]);
  const sensors = f.call('estimate.get', {id: 'est-2041-2'}).estimate.lines.find(l => l.id === 'ln-05');
  assert.deepEqual([sensors.coverage[0].state, sensors.coverage[0].reason, sensors.customer_share_cents], ['denied', 'Not related to the loss.', 18000]);
});

test('W3 a reissue replaces only the lines not yet authorized; a decision on the superseded revision is refused', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize', 'ln-02': 'hold'});
  f.event(event('evt-0005', '2026-03-05T09:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-3', kind: 'reissue', supersedes: 'est-2041-1',
    lines: [{line_id: 'ln-06', kind: 'part', grade: 'aftermarket', description: 'Rear bumper cover', amount_cents: 58000}]}));
  const authorized = lineOf(f, 'est-2041-1', 'ln-01'), held = lineOf(f, 'est-2041-1', 'ln-02');
  assert.deepEqual([authorized.state, authorized.replaced], ['authorized', false], 'the authorized line keeps its revision and its state');
  assert.deepEqual([held.state, held.replaced], ['held', true], 'the held line is replaced');
  const order = f.call('order.get', {id: 'ro-2041'});
  assert.deepEqual(order.estimates.map(e => [e.id, e.superseded, e.superseded_by]), [['est-2041-1', true, 'est-2041-3'], ['est-2041-3', false, null]]);
  assert.deepEqual(order.lines.find(l => l.id === 'ln-02').open_decisions, []);
  assert.deepEqual(order.order.status_reasons, ['awaiting_authorization', 'work_in_progress'], 'the replaced line no longer counts; the new one waits');
  refused(f, () => decide(f, 'est-2041-1', {'ln-02': 'authorize'}), 'superseded_estimate');
  refused(f, () => decide(f, 'est-2041-1', {'ln-01': 'revoke'}), 'superseded_estimate');
  assert.equal(preview(f, 'est-2041-1', {'ln-02': 'decline'}).refusal.code, 'superseded_estimate');
  decide(f, 'est-2041-3', {'ln-06': 'authorize'});
  assert.equal(lineOf(f, 'est-2041-3', 'ln-06').state, 'authorized');
  // Work on the line that kept its revision still proceeds.
  work(f, 'evt-0006', '2026-03-05T10:00:00-05:00', 'ro-2041', {lines: [{line_id: 'ln-01', state: 'in_progress'}]});
  rejectedEvent(f, event('evt-0007', '2026-03-05T11:00:00-05:00', 'coverage.update', {order_id: 'ro-2041', payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-77310'},
    decisions: [{line_id: 'ln-02', state: 'denied'}]}), /was replaced/);
});

test('W3 authorize is refused exactly at the estimate\'s expiry; hold and decline are still accepted', () => {
  const f = collision();
  f.advance('2026-03-18T17:59:59-04:00');
  assert.equal(preview(f, 'est-2041-1', {'ln-01': 'authorize'}).acceptable, true);
  f.advance('2026-03-18T18:00:00-04:00');
  assert.equal(f.call('estimate.get', {id: 'est-2041-1'}).estimate.expired, true);
  refused(f, () => decide(f, 'est-2041-1', {'ln-01': 'authorize'}), 'estimate_expired');
  assert.deepEqual(f.call('estimate.get', {id: 'est-2041-1'}).estimate.lines[0].open_decisions, ['decline', 'hold']);
  decide(f, 'est-2041-1', {'ln-01': 'hold', 'ln-02': 'decline'});
  assert.deepEqual(states(f, 'est-2041-1'), {'ln-01': 'held', 'ln-02': 'declined'});
  refused(f, () => decide(f, 'est-2041-1', {'ln-02': 'authorize'}), 'estimate_expired');
  // One second earlier the same authorization commits.
  const early = collision();
  early.advance('2026-03-18T17:59:59-04:00');
  decide(early, 'est-2041-1', {'ln-01': 'authorize'});
  assert.equal(lineOf(early, 'est-2041-1', 'ln-01').state, 'authorized');
});

test('W3 an estimate with no expiry uses the policy default', () => {
  const f = fixture();
  f.event(EXAMPLE.checkIn);
  f.event(event('evt-d', '2026-03-04T10:00:00-05:00', 'estimate.issue', {order_id: 'ro-2041', estimate_id: 'est-2041-1', kind: 'initial',
    lines: [{line_id: 'ln-01', kind: 'labor', description: 'Remove rear bumper', amount_cents: 64000}]}));
  // 14 days of 24 hours later; daylight saving started in between, so the wall clock reads an hour later.
  assert.equal(f.data.estimates.find(e => e.id === 'est-2041-1').valid_until, '2026-03-18T11:00:00-04:00');
});

test('W3 only one line of an alternative pair can be authorized', () => {
  const f = fixture();   // est-2038-1: ln-02 (OEM) and ln-03 (aftermarket) are alternatives
  refused(f, () => decide(f, 'est-2038-1', {'ln-02': 'authorize', 'ln-03': 'authorize'}), 'alternative_conflict');
  const seen = preview(f, 'est-2038-1', {'ln-02': 'authorize', 'ln-03': 'authorize'});
  assert.deepEqual(seen.conflicts.map(c => c.line_ids), [['ln-02', 'ln-03']]);
  assert.deepEqual(seen.lines.map(l => l.error && l.error.code), ['alternative_conflict', 'alternative_conflict']);
  decide(f, 'est-2038-1', {'ln-02': 'authorize'});
  refused(f, () => decide(f, 'est-2038-1', {'ln-03': 'authorize'}), 'alternative_conflict', /only one of them/);
  assert.deepEqual(f.call('estimate.get', {id: 'est-2038-1'}).estimate.lines.find(l => l.id === 'ln-03').open_decisions, ['decline', 'hold']);
  // Switching in one submission is accepted: after it, only one of the pair is authorized.
  decide(f, 'est-2038-1', {'ln-02': 'revoke', 'ln-03': 'authorize'});
  assert.deepEqual([lineOf(f, 'est-2038-1', 'ln-02').state, lineOf(f, 'est-2038-1', 'ln-03').state], ['declined', 'authorized']);
});

test('W3 a line in progress or completed accepts no decision; a declined or held line can be authorized later', () => {
  const f = collision();
  decide(f, 'est-2041-1', {'ln-01': 'authorize', 'ln-02': 'decline'});
  f.event(EXAMPLE.work);
  for (const decision of ['authorize', 'decline', 'hold', 'revoke']) refused(f, () => decide(f, 'est-2041-1', {'ln-01': decision}), 'invalid_state');
  decide(f, 'est-2041-1', {'ln-02': 'hold'});
  decide(f, 'est-2041-1', {'ln-02': 'authorize'});
  assert.equal(lineOf(f, 'est-2041-1', 'ln-02').state, 'authorized');
  refused(f, () => decide(f, 'est-2041-1', {'ln-02': 'authorize'}), 'invalid_state', /already authorized; revoke it/);
  refused(f, () => decide(f, 'est-2041-1', {'ln-02': 'decline'}), 'invalid_state');
  work(f, 'evt-c', '2026-03-10T09:00:00-04:00', 'ro-2041', {lines: [{line_id: 'ln-01', state: 'completed'}]});
  refused(f, () => decide(f, 'est-2041-1', {'ln-01': 'revoke'}), 'invalid_state', /completed and accepts no decision/);
});

test('W3 a five-line submission with one bad line changes nothing', () => {
  const f = fixture(), version = f.version;
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-03': 'authorize', 'ln-04': 'authorize', 'ln-05': 'authorize', 'ln-99': 'authorize'}), 'not_found');
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-03': 'authorize', 'ln-04': 'authorize', 'ln-05': 'authorize', 'ln-06': 'revoke'}), 'invalid_state');
  assert.ok(Object.values(states(f, 'est-2038-1')).every(state => state === 'pending'));
  assert.deepEqual(f.version, version);
  const seen = preview(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-99': 'authorize'});
  assert.deepEqual([seen.acceptable, seen.refusal.code, seen.refusal.line_id], [false, 'not_found', 'ln-99']);
  assert.deepEqual(seen.after, seen.before, 'a refused submission would change nothing');
  refused(f, () => decide(f, 'est-9999-1', {'ln-01': 'authorize'}), 'not_found');
  refused(f, () => f.call('authorization.submit', {id: 'est-2038-1', decisions: [{line_id: 'ln-01', decision: 'authorize'}, {line_id: 'ln-01', decision: 'hold'}]}), 'invalid_arguments');
  // The five valid decisions commit together.
  decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-03': 'authorize', 'ln-04': 'authorize', 'ln-05': 'authorize', 'ln-06': 'decline'});
  assert.deepEqual(states(f, 'est-2038-1'), {'ln-01': 'authorized', 'ln-02': 'pending', 'ln-03': 'authorized', 'ln-04': 'authorized', 'ln-05': 'authorized', 'ln-06': 'declined'});
});

test('W3 a preview is a read: it stores nothing and reports what the write would do', () => {
  const f = fixture(), before = f.data;
  const seen = preview(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-02': 'authorize', 'ln-06': 'hold'});
  assert.deepEqual(f.data, before);
  assert.deepEqual(seen.version, f.version, 'the preview returns the state version it was computed from');
  assert.equal(seen.acceptable, true);
  assert.deepEqual(seen.lines.map(l => [l.line_id, l.from_state, l.to_state, l.customer_share_cents]),
    [['ln-01', 'pending', 'authorized', 24375], ['ln-02', 'pending', 'authorized', 33581], ['ln-06', 'pending', 'held', 0]]);
  // 243.75 + 335.81 = 579.56 of repair lines reach the waiver threshold of 500.00, so the 145.00 diagnostic fee would be waived.
  assert.deepEqual(seen.before, {customer_share_cents: 14500, exposure_cents: 0, fees_cents: 14500});
  assert.deepEqual(seen.after, {customer_share_cents: 24375 + 33581, exposure_cents: 0, fees_cents: 0});
  const result = decide(f, 'est-2038-1', {'ln-01': 'authorize', 'ln-02': 'authorize', 'ln-06': 'hold'});
  assert.equal(result.customer_share_cents, seen.after.customer_share_cents, 'the write did what the preview said');
});

test('W3 the return of replaced parts belongs to the submission that authorizes the part line', () => {
  const f = fixture();
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}, {return_parts: ['ln-01']}), 'invalid_state', /not a part line/);
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}, {return_parts: ['ln-05']}), 'invalid_state', /only together with its authorization/);
  const result = decide(f, 'est-2038-1', {'ln-04': 'authorize', 'ln-05': 'authorize'}, {return_parts: ['ln-05']});
  assert.deepEqual(result.lines.map(l => [l.line_id, l.return_parts]), [['ln-04', false], ['ln-05', true]]);
  assert.equal(lineOf(f, 'est-2038-1', 'ln-05').return_parts, true);
  // Named later, for a line authorized in an earlier submission.
  decide(f, 'est-2038-1', {'ln-02': 'authorize'});
  refused(f, () => decide(f, 'est-2038-1', {'ln-01': 'authorize'}, {return_parts: ['ln-02']}), 'too_late');
  assert.equal(preview(f, 'est-2038-1', {'ln-01': 'authorize'}, {return_parts: ['ln-02']}).refusal.code, 'too_late');
  // A revoke withdraws the request with the authorization.
  decide(f, 'est-2038-1', {'ln-05': 'revoke'});
  assert.equal(lineOf(f, 'est-2038-1', 'ln-05').return_parts, false);
});

test('W3 decisions are accepted only while the order is open', () => {
  const f = fixture();
  refused(f, () => decide(f, 'est-2035-1', {'ln-02': 'authorize'}), 'invalid_state', /only while it is open/);
  const seen = preview(f, 'est-2035-1', {'ln-02': 'hold'});
  assert.deepEqual([seen.refusal.code, seen.lines[0].to_state, seen.lines[0].error.code], ['invalid_state', null, 'invalid_state']);
});

// ---- warranty requests -------------------------------------------------------------------------------
const WARRANTY = {id: 'ro-2038', line_id: 'ln-04', prior_order_id: 'ro-1377', prior_line_id: 'ln-01'};
const shopAnswer = (id, at, decisions) => event(id, at, 'coverage.update', {order_id: 'ro-2038', payer: {kind: 'shop_warranty'}, decisions});

test('W3 a warranty request inside the window is pending, then approved: the customer\'s share of the line is 0', () => {
  const f = fixture();   // ro-1377 was released five months and 3,990 miles ago; warranty 12 months / 12,000 miles
  const requested = f.call('warranty.request', WARRANTY);
  assert.deepEqual(requested.warranty, {months: 12, miles: 12000, expires_on: '2026-10-01', expires_at_mileage: 43950, miles_since: 3990});
  assert.deepEqual([requested.coverage.state, requested.coverage.payer.kind, requested.coverage.warranty_of], ['pending', 'shop_warranty', {order_id: 'ro-1377', line_id: 'ln-01'}]);
  let line = f.call('estimate.get', {id: 'est-2038-1'}).estimate.lines.find(l => l.id === 'ln-04');
  assert.deepEqual([line.customer_share_cents, line.exposed_cents], [14625, 14625], 'pending coverage counts as zero');
  assert.equal(f.data.receipts[f.data.receipts.length - 1].action, 'warranty.request');
  refused(f, () => f.call('warranty.request', WARRANTY), 'already_requested');
  f.event(shopAnswer('evt-w1', '2026-03-02T11:00:00-05:00', [{line_id: 'ln-04', state: 'approved', approved_cents: 14625}]));
  line = f.call('estimate.get', {id: 'est-2038-1'}).estimate.lines.find(l => l.id === 'ln-04');
  assert.deepEqual([line.coverage[0].state, line.customer_share_cents, line.exposed_cents], ['approved', 0, 0]);
  decide(f, 'est-2038-1', {'ln-04': 'authorize'});
  const money = f.call('ledger.get', {id: 'ro-2038'}).totals;
  assert.deepEqual([money.lines_cents, money.shop_warranty_cents, money.payer_outstanding_cents, money.customer_share_cents], [14625, 14625, 0, 14500],
    'the shop\'s own warranty is not a payer that still owes money; only the diagnostic fee is left');
});

test('W3 a warranty request outside the window is refused and leaves no coverage record', () => {
  const f = fixture(), coverage = f.data.coverage.length;
  // ro-1012 was released on 2025-02-10: its 12 months ended on 2026-02-10.
  refused(f, () => f.call('warranty.request', {...WARRANTY, prior_order_id: 'ro-1012', prior_line_id: 'ln-01'}), 'warranty_expired');
  assert.equal(f.data.coverage.length, coverage);
  // The months end with the calendar day; the miles end at the mileage, both inclusive.
  const lastDay = fixture();
  lastDay.advance('2026-10-01T23:30:00-04:00');
  lastDay.call('warranty.request', WARRANTY);
  const nextDay = fixture();
  nextDay.advance('2026-10-02T00:10:00-04:00');
  // The refusal names the two things that were checked: the day of the request, and the mileage read when the vehicle came in.
  refused(nextDay, () => nextDay.call('warranty.request', WARRANTY), 'warranty_expired',
    /ended on Thu, Oct 1, 2026 or at 43,950 miles, whichever came first\. This request was made on Fri, Oct 2, 2026, and the vehicle came in on Fri, Feb 27, 2026 at 35,940 miles\./);
  const withMileage = mileage => fixture({data: require('./support.cjs').withSeed(d => { d.orders.find(o => o.id === 'ro-2038').mileage = mileage; d.vehicles[0].mileage = mileage; })});
  withMileage(43950).call('warranty.request', WARRANTY);
  const over = withMileage(43951);
  refused(over, () => over.call('warranty.request', WARRANTY), 'warranty_expired');
});

test('W3 a warranty request names a line of the order and a completed line of an earlier repair of the same vehicle', () => {
  const f = fixture();
  refused(f, () => f.call('warranty.request', {...WARRANTY, line_id: 'ln-99'}), 'not_found');
  refused(f, () => f.call('warranty.request', {...WARRANTY, prior_order_id: 'ro-0001'}), 'not_found');
  refused(f, () => f.call('warranty.request', {...WARRANTY, prior_line_id: 'ln-04'}), 'invalid_state', /was not completed/);
  refused(f, () => f.call('warranty.request', {...WARRANTY, prior_order_id: 'ro-1590', prior_line_id: 'ln-01'}), 'invalid_state', /another vehicle/);
  refused(f, () => f.call('warranty.request', {...WARRANTY, prior_order_id: 'ro-2038', prior_line_id: 'ln-01'}), 'invalid_state');
  // The shop's answer names the line and is rejected when that line has no request.
  rejectedEvent(f, shopAnswer('evt-w2', '2026-03-02T11:00:00-05:00', [{line_id: 'ln-05', state: 'approved', approved_cents: 9800}]), /no warranty request/);
});
