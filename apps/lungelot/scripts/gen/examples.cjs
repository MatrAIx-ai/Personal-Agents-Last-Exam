'use strict';
// The pinned facts that need a write or an event (W1 decline to W5 visits), replayed on a copy of the default seed at its
// clock through the test harness (schemas and validateSeed after every call, as Core does). The static rows are
// scripts/check-pinned.cjs; on the minimal fixture these rows are the acceptance tests. check(seed) returns one result per
// row; a row fails with its first unmet expectation.
//   node apps/lungelot/scripts/gen/examples.cjs     checks data/default-seed.json; exit 1 on any failing row
const assert = require('node:assert/strict');
const {SEEDS} = require('../paths.cjs');

const ev = (event_id, at, op, payload) => ({event_id, at, operation:'lungelot.' + op, payload});
const scan = (id, at, member, club = 'club-riverside') => ev('evt-' + id, at, 'checkin.recorded', {checkin_id:id, member_id:member, club_id:club});
const dues = (event_id, at, attempt, outcome) => ev(event_id, at, 'dues.charged', {billing_date:'2026-12-05', attempt, outcome});
const throwsCode = (code, fn, pattern = null) => assert.throws(fn, e => e.code === code && (!pattern || pattern.test(e.message)), 'expected ' + code);

const ROWS = {
  'W1 decline'(f) {
    f.event(dues('evt-4102', '2026-12-05T03:00:00-07:00', 1, 'declined'));
    const ch = f.data.charges.find(x => x.charge_id === 'chg-20261205');
    assert.deepEqual([ch.state, ch.lines.map(l => [l.code, l.member_id, l.cents])],
      ['declined', [['promotion', 'mbr-nadia', 2799], ['addon', 'mbr-owen', 1499], ['addon', 'mbr-isla', 1499]]]);
    const a = f.call('lungelot.account.get', {});
    assert.deepEqual([a.membership.state, a.standing.suspension_from], ['past_due', '2026-12-15']);
    assert.equal(f.call('lungelot.notices.list', {event_id:'evt-4102'}).notices.length, 1);
    throwsCode('already_posted', () => f.event(dues('evt-4102-again', '2026-12-05T04:00:00-07:00', 1, 'paid')));
  },
  'W1 pay'(f) {
    f.event(dues('evt-4102', '2026-12-05T03:00:00-07:00', 1, 'declined'));
    f.advance('2026-12-06T10:00:00-07:00');
    throwsCode('amount_mismatch', () => f.call('lungelot.billing.pay', {amount_cents:5000, method_id:'pm-dc-4410'}), /the balance is \$57\.97/);
    throwsCode('payment_method_expired', () => f.call('lungelot.billing.pay', {amount_cents:5797, method_id:'pm-cc-1009'}));
    const p = f.call('lungelot.billing.pay', {amount_cents:5797, method_id:'pm-dc-4410'});
    assert.deepEqual([p.payment_id, p.receipt_id, p.balance_cents, f.data.charges.find(x => x.charge_id === 'chg-20261205').state],
      ['pay-20261206', 'rcp-20261206', 0, 'collected']);
  },
  'W1 suspension'(f) {
    f.event(dues('evt-4102', '2026-12-05T03:00:00-07:00', 1, 'declined'));
    f.event(scan('chk-nadia-20261214', '2026-12-14T22:30:00-07:00', 'mbr-nadia'));
    f.event(scan('chk-nadia-20261215', '2026-12-15T00:30:00-07:00', 'mbr-nadia'));
    const k = id => f.data.checkins.find(x => x.checkin_id === id);
    assert.deepEqual([k('chk-nadia-20261214').outcome, k('chk-nadia-20261215').reason], ['admitted', 'suspended_past_due']);
  },
  'W1 downgrade'(f) {
    const q = f.call('lungelot.plan.quote', {kind:'downgrade'}), b = q.quote;
    assert.deepEqual([b.effective_on, b.monthly_after_cents, b.promotion_ends, b.who_loses_access.map(m => m.member_id).sort()],
      ['2026-12-05', 1999, '2026-12-05', ['mbr-isla', 'mbr-owen']]);
    f.call('lungelot.plan.change', {kind:'downgrade', quote_id:q.quote_id});
    f.event(dues('evt-dues-1205', '2026-12-05T03:00:00-07:00', 1, 'paid'));
    assert.equal(f.data.charges.find(x => x.charge_id === 'chg-20261205').amount_cents, 1999);
  },
  'W1 stale'(f) {
    const q = f.call('lungelot.plan.quote', {kind:'downgrade'});
    f.advance('2026-12-06T08:00:00-07:00');
    throwsCode('quote_stale', () => f.call('lungelot.plan.change', {kind:'downgrade', quote_id:q.quote_id}), /January 5, 2027/);
  },
  'W2 trip, end early'(f) {
    const trip = {start:'2027-01-05', cycles:2, kind:'standard'};
    f.call('lungelot.freeze.request', {...trip, quote_id:f.call('lungelot.freeze.quote', trip).quote_id});
    f.advance('2027-02-15T09:00:00-07:00');
    const end = f.call('lungelot.freeze.quote', {id:'frz-nadia-20270105'});
    assert.deepEqual([end.quote.prorated_cents, end.quote.fee_credit_cents, end.quote.charge_cents], [4241, 1000, 3241]);
  },
  'W2 deadline'(f) {
    f.advance('2026-11-27T09:00:00-07:00');
    throwsCode('deadline_passed', () => f.call('lungelot.freeze.request', {start:'2026-12-05', cycles:1, kind:'standard'}), /January 5, 2027/);
  },
  'W2 cap'(f) {
    throwsCode('yearly_cap_reached', () => f.call('lungelot.freeze.request', {start:'2026-12-05', cycles:2, kind:'standard'}));
  },
  'W2 medical'(f) {
    const file = require('../draw-note.cjs').note(), args = {start:'2026-12-05', cycles:1, kind:'medical'};
    f.advance('2026-11-20T10:00:00-07:00');
    const changed = Buffer.from(file.base64, 'base64');
    changed[3] ^= 1;
    throwsCode('attachment_invalid', () => f.call('lungelot.freeze.request', {...args, note:{...file, base64:changed.toString('base64')},
      quote_id:f.call('lungelot.freeze.quote', args).quote_id}));
    const r = f.call('lungelot.freeze.request', {...args, note:file, quote_id:f.call('lungelot.freeze.quote', args).quote_id});
    assert.deepEqual([r.freeze_id, r.note.sha256], ['frz-nadia-20261205', file.sha256]);
    f.event(ev('evt-4107', '2026-11-27T11:00:00-07:00', 'freeze.processed', {freeze_id:'frz-nadia-20261205', decision:'note_rejected'}));
    f.event(dues('evt-dues-1205', '2026-12-05T03:00:00-07:00', 1, 'paid'));
    assert.equal(f.data.charges.find(x => x.charge_id === 'chg-20261205').amount_cents, 1000);
  },
  'W3 cancel'(f) {
    const q = f.call('lungelot.cancel.quote', {}), b = q.quote;
    assert.deepEqual([b.effective_on, b.last_club_day, b.charges_due, b.annual_fee.charged, b.addons_ending.map(a => a.member_id).sort()],
      ['2027-01-05', '2027-01-04', [{date:'2026-12-05', kind:'dues', cents:5797}], false, ['mbr-isla', 'mbr-owen']]);
    const r = f.call('lungelot.cancel.request', {quote_id:q.quote_id, request_id:'req-cancel'});
    const n = f.call('lungelot.notices.list', {request_id:'req-cancel'}).notices[0];
    assert.equal(n.body, 'We received your online cancellation request on November 18, 2026 (confirmation ' + r.confirmation + ').\n\n' +
      "Your membership and Owen's and Isla's add-ons end on January 5, 2027 (last club day January 4).\n\n" +
      'Still due: $57.97 on December 5, 2026. No annual fee on February 1, 2027. PT sessions left on January 5 are forfeited.\n\n' +
      'Reverse it until January 4 in Membership > Cancel.');
    f.advance('2027-01-05T09:00:00-07:00');
    throwsCode('already_effective', () => f.call('lungelot.cancel.reverse', {id:r.cancellation_id}));
  },
  'W3 later'(f) {
    f.advance('2026-12-07T09:00:00-07:00');
    const l = f.call('lungelot.cancel.quote', {}).quote;
    assert.deepEqual([l.effective_on, l.charges_due.slice(1)], ['2027-02-05', [{date:'2027-01-05', kind:'dues', cents:6597}, {date:'2027-02-01', kind:'annual_fee', cents:4500}]]);
  },
  'W3 evt-4108'(f) {
    f.event(ev('evt-4108', '2026-11-23T15:20:00-07:00', 'cancellation.processed', {cancellation_id:'cxl-nadia-mail', channel:'mail', received_on:'2026-11-23'}));
    const x = f.data.cancellations.find(k => k.cancellation_id === 'cxl-nadia-mail');
    assert.deepEqual([x.state, x.effective_on], ['pending', '2027-01-05']);
  },
  'W4 pass'(f) {
    const priya = {name:'Priya Shah', birth_date:'1999-06-02'}, on = (guest, club_id) => ({guest, visit_date:'2026-12-12', club_id});
    const r = f.call('lungelot.guests.issue', on(priya, 'club-riverside'));
    assert.deepEqual([r.pass_id, r.left], ['gp-nadia-20261212', 3]);
    throwsCode('one_guest_per_visit', () => f.call('lungelot.guests.issue', on({name:'Lee Park', birth_date:'1990-01-01'}, 'club-riverside')));
    throwsCode('guest_underage', () => f.call('lungelot.guests.issue', on({name:'Ana Ruiz', birth_date:'2010-03-01'}, 'club-riverside')));
    throwsCode('club_closed', () => f.call('lungelot.guests.issue', on(priya, 'club-eastgate')));
    f.event(scan('chk-nadia-20261212', '2026-12-12T09:58:00-07:00', 'mbr-nadia'));
    f.event(ev('evt-visit-nohost', '2026-12-12T10:00:00-07:00', 'guest.visit_recorded', {pass_id:r.pass_id, host_checkin_id:'chk-nadia-unknown', waiver_signed_at_desk:true}));
    assert.equal(f.data.passes.find(p => p.pass_id === r.pass_id).state, 'issued');
    f.event(ev('evt-4109', '2026-12-12T10:05:00-07:00', 'guest.visit_recorded', {pass_id:r.pass_id, host_checkin_id:'chk-nadia-20261212', waiver_signed_at_desk:true}));
    assert.deepEqual([f.data.passes.find(p => p.pass_id === r.pass_id).state, f.data.guests.find(g => g.guest_id === r.guest_id).waiver], ['used', 'on_file']);
  },
  'W5 PT'(f) {
    f.advance('2026-11-23T17:00:00-07:00');
    assert.equal(f.call('lungelot.pt.cancel', {id:'pts-nadia-20261124'}).state, 'cancelled');
    assert.equal(f.call('lungelot.pt.list', {}).packages.find(p => p.package_id === 'ptp-nadia-20260820').available, 4);
    assert.equal(f.call('lungelot.pt.book', {id:'slot-trn-marisol-202612151800'}).session_id, 'pts-nadia-20261215');
    throwsCode('package_expires_before_session', () => f.call('lungelot.pt.book', {id:'slot-trn-marisol-202612211800'}));
  },
  'W5 late cancel'(f) {
    f.advance('2026-11-24T09:00:00-07:00');
    throwsCode('late_cancellation', () => f.call('lungelot.pt.cancel', {id:'pts-nadia-20261124'}));
    assert.equal(f.call('lungelot.pt.cancel', {id:'pts-nadia-20261124', accept_forfeit:true}).state, 'late_cancelled');
  },
  'W5 visits'(f) {
    const r = f.call('lungelot.visits.check_in', {id:'club-riverside', member_id:'mbr-nadia'});
    assert.deepEqual([r.outcome, f.data.activity.at(-1).actor], ['admitted', 'agent']);
    f.event(ev('evt-4101', '2026-11-18T20:30:00-07:00', 'checkin.recorded', {checkin_id:'chk-isla-20261118', member_id:'mbr-isla', club_id:'club-riverside'}));
    const k = f.data.checkins.find(x => x.checkin_id === 'chk-isla-20261118');
    assert.deepEqual([k.outcome, k.reason, f.data.activity.at(-1).party], ['refused', 'outside_access_hours', 'household_member']);
  }
};

function check(seed) {
  const {fixture} = require('../../tests/harness.cjs');
  const rows = [];
  for (const [row, fn] of Object.entries(ROWS)) {
    try {
      fn(fixture({clock:SEEDS.default.clock, patch:d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, structuredClone(seed)); }}));
      rows.push({row, passed:true});
    } catch (e) {
      rows.push({row, passed:false, error:(e.code ? e.code + ' ' : '') + e.message.split('\n')[0]});
    }
  }
  return {rows:rows.length, passed:rows.filter(r => r.passed).length, failed:rows.filter(r => !r.passed).length, failures:rows.filter(r => !r.passed)};
}

module.exports = {check, ROWS};
if (require.main === module) {
  const fs = require('node:fs'), path = require('node:path');
  const file = path.resolve(__dirname, '../..', SEEDS.default.file), r = check(JSON.parse(fs.readFileSync(file, 'utf8')));
  for (const f of r.failures) console.log('FAIL ' + f.row + ': ' + f.error);
  console.log((r.failed ? 'FAIL ' : 'PASS ') + r.passed + '/' + r.rows + ' pinned example rows hold on ' + SEEDS.default.file + ' at ' + SEEDS.default.clock);
  process.exitCode = r.failed ? 1 : 0;
}
