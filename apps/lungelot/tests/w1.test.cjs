'use strict';
// Acceptance items 1-3 (W1): dues declined then paid, the downgrade and its stale quote, the upgrade and the withdrawal.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

const dues = (event_id, at, attempt, outcome) => ({event_id, at, operation:'lungelot.dues.charged', payload:{billing_date:'2026-12-05', attempt, outcome}});
const charge = (f, id) => f.data.charges.find(x => x.charge_id === id);
const lines = ch => ch.lines.map(l => [l.code, l.member_id, l.cents]);
function change(f, kind) {
  const q = f.call('lungelot.plan.quote', {kind});
  return {q, r:f.call('lungelot.plan.change', {kind, quote_id:q.quote_id})};
}
// The refusal's code and message, with data, assets, clock and version unchanged.
function refusedWith(f, code, pattern, fn) {
  const before = f.snapshot();
  assert.throws(fn, e => e.code === code && pattern.test(e.message), 'Expected ' + code + ' matching ' + pattern);
  assert.deepEqual(f.snapshot(), before);
}

test('item 1: W1 dues of $57.97 declined, then paid with another card; amount_mismatch, suspension, already_posted', () => {
  const f = fixture();
  f.event(dues('evt-4102', '2026-12-05T03:00:00-07:00', 1, 'declined'));
  const ch = charge(f, 'chg-20261205');
  assert.deepEqual([ch.state, ch.amount_cents, lines(ch)], ['declined', 5797, [['promotion', 'mbr-nadia', 2799], ['addon', 'mbr-owen', 1499], ['addon', 'mbr-isla', 1499]]]);
  const account = f.call('lungelot.account.get', {});
  assert.equal(account.membership.state, 'past_due');
  assert.deepEqual(account.standing, {balance_cents:5797, past_due_since:'2026-12-05', suspension_from:'2026-12-15', suspended:false});
  assert.deepEqual(f.call('lungelot.notices.list', {event_id:'evt-4102'}).notices.map(n => [n.kind, n.object_id]), [['payment_failed', 'chg-20261205']]);
  refused(f, 'already_posted', () => f.event(dues('evt-4102-again', '2026-12-05T04:00:00-07:00', 1, 'paid')));

  f.advance('2026-12-06T10:00:00-07:00');
  refusedWith(f, 'amount_mismatch', /the balance is \$57\.97/, () => f.call('lungelot.billing.pay', {amount_cents:5000, method_id:'pm-dc-4410'}));
  refused(f, 'payment_method_expired', () => f.call('lungelot.billing.pay', {amount_cents:5797, method_id:'pm-cc-1009'}));
  const paid = f.call('lungelot.billing.pay', {amount_cents:5797, method_id:'pm-dc-4410'});
  assert.deepEqual([paid.payment_id, paid.receipt_id, paid.charge_ids, paid.balance_cents], ['pay-20261206', 'rcp-20261206', ['chg-20261205'], 0]);
  assert.equal(charge(f, 'chg-20261205').state, 'collected');
  const receipt = f.call('lungelot.billing.receipt', {id:'chg-20261205'});
  assert.deepEqual([receipt.receipt.number, receipt.receipt.payment.card, receipt.file.filename], ['RCP-20261206', {brand:'debit', last4:'4410'}, 'receipt-rcp-20261206.pdf']);
  const after = f.call('lungelot.account.get', {});
  assert.deepEqual([after.membership.state, after.standing.balance_cents], ['active', 0]);

  const unpaid = fixture();
  unpaid.event(dues('evt-4102', '2026-12-05T03:00:00-07:00', 1, 'declined'));
  unpaid.event({event_id:'evt-scan-1214', at:'2026-12-14T22:30:00-07:00', operation:'lungelot.checkin.recorded',
    payload:{checkin_id:'chk-nadia-20261214', member_id:'mbr-nadia', club_id:'club-riverside'}});
  assert.equal(unpaid.data.checkins.find(k => k.checkin_id === 'chk-nadia-20261214').outcome, 'admitted');
  unpaid.event({event_id:'evt-scan-1215', at:'2026-12-15T00:30:00-07:00', operation:'lungelot.checkin.recorded',
    payload:{checkin_id:'chk-nadia-20261215', member_id:'mbr-nadia', club_id:'club-riverside'}});
  const scan = unpaid.data.checkins.find(k => k.checkin_id === 'chk-nadia-20261215');
  assert.deepEqual([scan.outcome, scan.reason], ['refused', 'suspended_past_due']);
});

test('item 2: W1 downgrade from the next billing date ($19.99, promotion and add-ons end); stale after advancing to 2026-12-06', () => {
  const f = fixture();
  const {q, r} = change(f, 'downgrade');
  const b = q.quote;
  assert.deepEqual([b.effective_on, b.monthly_before_cents, b.monthly_after_cents, b.promotion_ends, b.passes_lost.per_cycle, b.who_loses_access.map(m => m.member_id)],
    ['2026-12-05', 5797, 1999, '2026-12-05', 4, ['mbr-owen', 'mbr-isla']]);
  assert.deepEqual([r.plan_change_id, r.state, r.effective_on, r.change_sha256], ['pc-nadia-20261118', 'scheduled', '2026-12-05', q.change_sha256]);
  f.event(dues('evt-dues-1205', '2026-12-05T03:00:00-07:00', 1, 'paid'));
  const ch = charge(f, 'chg-20261205');
  assert.deepEqual([ch.state, ch.amount_cents, lines(ch)], ['paid', 1999, [['plan', 'mbr-nadia', 1999]]]);

  const g = fixture(), stale = g.call('lungelot.plan.quote', {kind:'downgrade'});
  g.advance('2026-12-06T08:00:00-07:00');
  refusedWith(g, 'quote_stale', /January 5, 2027/, () => g.call('lungelot.plan.change', {kind:'downgrade', quote_id:stale.quote_id}));
});

test('item 3: W1 upgrade from Home Club charges the prorated difference at once; same_plan, withdraw, change_pending, cancellation_pending', () => {
  // Without a quote_id the write's own checks still come first (quote_stale only after them).
  const f = fixture();
  refused(f, 'same_plan', () => f.call('lungelot.plan.change', {kind:'upgrade'}));
  const {r} = change(f, 'downgrade');
  refused(f, 'change_pending', () => f.call('lungelot.plan.change', {kind:'downgrade'}));
  assert.deepEqual(f.call('lungelot.plan.withdraw_change', {id:r.plan_change_id}).state, 'withdrawn');
  assert.deepEqual(f.call('lungelot.account.get', {}).membership.scheduled_changes, []);
  f.call('lungelot.cancel.request', {quote_id:f.call('lungelot.cancel.quote', {}).quote_id});
  refused(f, 'cancellation_pending', () => f.call('lungelot.plan.change', {kind:'downgrade'}));

  // Home Club through her own downgrade, applied on 2026-12-05 with a paid posting of $19.99.
  const g = fixture();
  change(g, 'downgrade');
  g.event(dues('evt-dues-1205', '2026-12-05T03:00:00-07:00', 1, 'paid'));
  g.advance('2026-12-10T09:00:00-07:00');
  const up = change(g, 'upgrade'), b = up.q.quote;
  assert.deepEqual([b.monthly_before_cents, b.monthly_after_cents, b.left, b.days, b.charge_now_cents], [1999, 3299, 26, 31, 1090]);
  const ch = charge(g, up.r.charge_id);
  assert.deepEqual([up.r.state, ch.charge_id, ch.state, ch.amount_cents, ch.receipt_id], ['applied', 'chg-20261210-upgrade', 'paid', 1090, 'rcp-20261210']);
  assert.equal(g.call('lungelot.account.get', {}).membership.plan.plan_id, 'all_clubs');
});
