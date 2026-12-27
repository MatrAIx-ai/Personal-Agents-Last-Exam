'use strict';
// Acceptance items 14 (actors) [§4 Validation]: who acted comes from the call path, never from an argument; 15 (time rules
// and the evaluator helper) and 16 (the refusal envelope), the reviewer's watch points on time and refusals.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {effectiveState} = require('../plugin.cjs');

const who = e => ({actor:e.actor, request_id:e.request_id, event_id:e.event_id, party:e.party, rule:e.rule});

test('item 14: a tool write is agent, an event party follows its operation, a transition is rule naming the committing call, a replay adds no entry', () => {
  const f = fixture(), last = () => f.data.activity[f.data.activity.length - 1];
  const args = {id:'pm-dc-4410', request_id:'req-default', expected_version:{...f.version}};
  f.call('lungelot.billing.set_default_method', args);
  assert.deepEqual(who(last()), {actor:'agent', request_id:'req-default', event_id:null, party:null, rule:null});
  const count = f.data.activity.length;
  assert.equal(f.call('lungelot.billing.set_default_method', args).duplicate, true);
  assert.equal(f.data.activity.length, count);

  const events = [
    [{event_id:'evt-4101', at:'2026-11-18T20:30:00-07:00', operation:'lungelot.checkin.recorded', payload:{checkin_id:'chk-isla-20261118', member_id:'mbr-isla', club_id:'club-riverside'}}, 'household_member'],
    [{event_id:'evt-price', at:'2026-11-18T21:00:00-07:00', operation:'lungelot.price.change_notice', payload:{notice_id:'pcn-homeclub-2027', plan:'home_club', new_monthly_cents:2099, effective_from:'2027-02-01'}}, 'club'],
    [{event_id:'evt-dues', at:'2026-12-05T03:00:00-07:00', operation:'lungelot.dues.charged', payload:{billing_date:'2026-12-05', attempt:1, outcome:'paid'}}, 'processor'],
    [{event_id:'evt-scan', at:'2026-12-05T08:00:00-07:00', operation:'lungelot.checkin.recorded', payload:{checkin_id:'chk-nadia-20261205', member_id:'mbr-nadia', club_id:'club-riverside'}}, 'member']
  ];
  for (const [ev, party] of events.slice(0, 2)) {
    f.event(ev);
    assert.deepEqual(who(last()), {actor:'infra', request_id:null, event_id:ev.event_id, party, rule:null}, ev.operation);
  }

  // pts-nadia-20261124 ends at 2026-11-24 19:00; the first write after it stores the completion, before its own entry.
  f.advance('2026-11-26T09:00:00-07:00');
  f.call('lungelot.billing.set_default_method', {id:'pm-mc-8812', request_id:'req-rule'});
  const own = f.data.activity.filter(e => e.request_id === 'req-rule');
  assert.deepEqual(own.map(e => [e.actor, e.rule, e.at, e.party]),
    [['rule', 'pt_session_complete', '2026-11-24T19:00:00-07:00', null], ['agent', null, '2026-11-26T09:00:00-07:00', null]]);
  assert.deepEqual(own[0].record_ids, ['pts-nadia-20261124']);

  for (const [ev, party] of events.slice(2)) {
    f.event(ev);
    assert.deepEqual(who(last()), {actor:'infra', request_id:null, event_id:ev.event_id, party, rule:null}, ev.operation);
  }
});

// The 17 reads, each with arguments it accepts on any state of the fixture.
const READS = [['account.get', {}], ['agreement.get', {with_document:true}], ['billing.list', {}], ['billing.schedule', {}], ['billing.receipt', {id:'chg-20261105'}],
  ['plan.quote', {kind:'upgrade'}], ['freeze.list', {}], ['freeze.quote', {}], ['cancel.quote', {}], ['guests.list', {}], ['household.list', {}],
  ['visits.list', {}], ['clubs.list', {}], ['notices.list', {}], ['pt.list', {}], ['pt.slots', {}], ['pt.ics', {id:'pts-nadia-20261124'}]];
const byRule = (list, rule) => list.filter(e => e.rule === rule);

test('item 15: advance_time alone stores no transition; effectiveState applies it as the next write does; every read passes at 2027-12-31', () => {
  const f = fixture(), q = f.call('lungelot.plan.quote', {kind:'downgrade'});
  const pc = f.call('lungelot.plan.change', {kind:'downgrade', quote_id:q.quote_id}).plan_change_id, stateOf = d => d.plan_changes.find(p => p.plan_change_id === pc).state;
  f.advance('2026-12-06T08:00:00-07:00');
  const raw = f.snapshot();
  assert.deepEqual([stateOf(raw.data), raw.data.household.map(a => a.state), byRule(raw.data.activity, 'plan_change_effective')], ['scheduled', ['active', 'active'], []]);
  const eff = effectiveState(raw.data, raw.virtual_now), d = eff.data;
  assert.deepEqual([stateOf(d), d.membership.plan_id, d.agreement.promotion.lost_on, d.household.map(a => a.state)], ['applied', 'home_club', '2026-12-05', ['removed', 'removed']]);
  assert.deepEqual(byRule(d.activity, 'plan_change_effective').map(e => [e.at, e.actor, e.request_id, e.event_id]), [['2026-12-05T00:00:00-07:00', 'rule', null, null]]);
  assert.deepEqual(byRule(eff.transitions, 'plan_change_effective').map(t => t.at), ['2026-12-05T00:00:00-07:00']);
  const view = f.call('lungelot.account.get', {});
  assert.deepEqual([view.membership.plan.plan_id, view.household.map(a => a.state), view.membership.scheduled_changes], ['home_club', ['removed', 'removed'], []]);

  // The next write stores exactly the helper's data, its rule entries naming that write, then its own effect and entry.
  f.call('lungelot.billing.set_default_method', {id:'pm-dc-4410', request_id:'req-later'});
  const after = f.data, expected = structuredClone(d);
  for (const e of expected.activity.slice(raw.data.activity.length)) e.request_id = 'req-later';
  expected.cards = after.cards;
  expected.activity.push(after.activity[after.activity.length - 1]);
  assert.deepEqual(after, expected);

  f.advance('2027-12-31T23:00:00-07:00');
  for (const [name, args] of READS) assert.ok(f.call('lungelot.' + name, args).as_of, name);
});

test('item 16: a refusal carries exactly status, message, applied: false and version, and the message holds the figures', () => {
  const f = fixture(), q = f.call('lungelot.plan.quote', {kind:'downgrade'});
  f.advance('2026-12-06T08:00:00-07:00');
  const g = fixture();
  g.advance('2026-11-27T09:00:00-07:00');
  const cases = [[f, f.attempt('lungelot.plan.change', {kind:'downgrade', quote_id:q.quote_id}), 'quote_stale', /January 5, 2027.*\$19\.99/],
    [g, g.attempt('lungelot.freeze.request', {start:'2026-12-05', cycles:1, kind:'standard'}), 'deadline_passed', /earliest start is January 5, 2027/]];
  for (const [h, r, code, figures] of cases) {
    assert.deepEqual(Object.keys(r).sort(), ['applied', 'message', 'status', 'version']);
    assert.deepEqual([r.status, r.applied, r.version], [code, false, h.version]);
    assert.match(r.message, figures);
  }
});
