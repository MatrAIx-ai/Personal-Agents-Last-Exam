'use strict';
// W4 guest passes and household add-ons: acceptance items 9 and 10.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

const quoteId = (f, args) => f.call('lungelot.plan.quote', args).quote_id;
const event = (event_id, at, operation, payload) => ({event_id, at, operation:'lungelot.' + operation, payload});
const passOf = f => f.data.passes.find(p => p.pass_id === 'gp-nadia-20261212');

test('item 9: a guest pass: issued (3 left), evt-4109 used, waiver kept -> one_guest_per_visit, guest_underage, club_closed, unknown host check-in', () => {
  const f = fixture(), priya = {name:'Priya Shah', birth_date:'1999-06-02'}, on = (guest, club_id) => ({guest, visit_date:'2026-12-12', club_id});
  const r = f.call('lungelot.guests.issue', on(priya, 'club-riverside'));
  assert.deepEqual([r.pass_id, r.guest_id, r.left], ['gp-nadia-20261212', 'gst-priya-shah', 3]);
  assert.deepEqual(f.call('lungelot.guests.list', {}).allowance[1], {cycle_start:'2026-12-05', allowed:4, used:1, left:3});
  refused(f, 'one_guest_per_visit', () => f.call('lungelot.guests.issue', on({name:'Lee Park', birth_date:'1990-01-01'}, 'club-riverside')));
  refused(f, 'guest_underage', () => f.call('lungelot.guests.issue', on({name:'Ana Ruiz', birth_date:'2010-03-01'}, 'club-riverside')));
  refused(f, 'club_closed', () => f.call('lungelot.guests.issue', on(priya, 'club-eastgate')));
  f.event(event('evt-scan-20261212', '2026-12-12T09:58:00-07:00', 'checkin.recorded', {checkin_id:'chk-nadia-20261212', member_id:'mbr-nadia', club_id:'club-riverside'}));
  f.event(event('evt-visit-nohost', '2026-12-12T10:00:00-07:00', 'guest.visit_recorded', {pass_id:'gp-nadia-20261212', host_checkin_id:'chk-nadia-unknown',
    waiver_signed_at_desk:true}));
  assert.deepEqual([passOf(f).state, passOf(f).attempts.map(a => a.reason)], ['issued', ['host_not_checked_in']]);
  f.event(event('evt-4109', '2026-12-12T10:05:00-07:00', 'guest.visit_recorded', {pass_id:'gp-nadia-20261212', host_checkin_id:'chk-nadia-20261212',
    waiver_signed_at_desk:true}));
  const guest = f.data.guests.find(g => g.guest_id === 'gst-priya-shah');
  assert.deepEqual([passOf(f).state, passOf(f).used_at, guest.waiver, guest.waiver_signed_at],
    ['used', '2026-12-12T10:05:00-07:00', 'on_file', '2026-12-12T10:05:00-07:00']);
});

test('item 10: household: add with proration, household_limit at the fourth; removal at the next billing date -> plan_not_eligible on Home Club', () => {
  const f = fixture(), maya = {name:'Maya Brennan', birth_date:'1990-04-02', access:'all_clubs'};
  const r = f.call('lungelot.household.add', {member:maya, quote_id:quoteId(f, {kind:'add_member', member:maya})});
  const charge = f.data.charges.find(x => x.charge_id === r.charge_id);
  assert.deepEqual([r.member_id, r.charge_id, charge.amount_cents, charge.state], ['mbr-maya', 'chg-20261118-addon', 849, 'paid']);
  refused(f, 'household_limit', () => f.call('lungelot.household.add', {member:{name:'Noah Brennan', birth_date:'1992-01-01', access:'all_clubs'}}));
  const rm = f.call('lungelot.household.remove', {id:'mbr-isla', quote_id:quoteId(f, {kind:'remove_member', id:'mbr-isla'})});
  assert.equal(rm.removal_effective, '2026-12-05');
  assert.equal(f.data.plan_changes.find(p => p.plan_change_id === rm.plan_change_id).state, 'scheduled');
  const list = f.call('lungelot.household.list', {});
  assert.deepEqual([list.addons.find(a => a.member_id === 'mbr-isla').state, list.slots_left], ['removal_scheduled', 0]);

  const home = fixture({patch:d => {
    const at = '2026-11-18T08:00:00-07:00';
    d.membership.periods.find(p => p.until === null).until = at;
    d.membership.periods.push({plan_id:'home_club', since:at, until:null});
    d.membership.plan_id = 'home_club';
  }});
  refused(home, 'plan_not_eligible', () => home.call('lungelot.household.add', {member:maya}));
});
