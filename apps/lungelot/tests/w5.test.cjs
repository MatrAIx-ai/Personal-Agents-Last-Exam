'use strict';
// W5 visits and personal training: acceptance items 11 and 12.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

test('item 11: PT: cancel 25 h ahead returned, book December 15, the .ics export -> late_cancellation, late_cancelled, package_expires_before_session', () => {
  const f = fixture(), ics = () => f.call('lungelot.pt.ics', {id:'pts-nadia-20261124'}).text;
  f.advance('2026-11-23T17:00:00-07:00');
  assert.match(ics(), /\r\nUID:pts-nadia-20261124@lungelot\.example\r\n[^]*\r\nDTSTART:20261125T010000Z\r\nDTEND:20261125T020000Z\r\n[^]*\r\nSEQUENCE:0\r\nSTATUS:CONFIRMED\r\n/);
  assert.equal(f.call('lungelot.pt.cancel', {id:'pts-nadia-20261124'}).state, 'cancelled');
  assert.match(ics(), /\r\nSEQUENCE:1\r\nSTATUS:CANCELLED\r\n/);
  assert.equal(f.call('lungelot.pt.list', {}).packages[0].available, 4);
  const slots = f.call('lungelot.pt.slots', {trainer_id:'trn-marisol', from:'2026-12-15', to:'2026-12-21'}).slots, slot = id => slots.find(s => s.slot_id === id);
  assert.deepEqual([slot('slot-trn-marisol-202612151800').bookable, slot('slot-trn-marisol-202612211800').reason], [true, 'package_expires_before_session']);
  const b = f.call('lungelot.pt.book', {id:'slot-trn-marisol-202612151800'});
  assert.deepEqual([b.session_id, b.package_id, b.available], ['pts-nadia-20261215', 'ptp-nadia-20260820', 3]);
  refused(f, 'package_expires_before_session', () => f.call('lungelot.pt.book', {id:'slot-trn-marisol-202612211800'}));

  const g = fixture();
  g.advance('2026-11-24T09:00:00-07:00');
  refused(g, 'late_cancellation', () => g.call('lungelot.pt.cancel', {id:'pts-nadia-20261124'}));
  assert.equal(g.call('lungelot.pt.cancel', {id:'pts-nadia-20261124', accept_forfeit:true}).state, 'late_cancelled');
});

test('item 12: visits: the digital key admits Nadia as actor agent -> evt-4101 refuses Isla outside_access_hours, party household_member', () => {
  const f = fixture();
  assert.deepEqual(f.call('lungelot.visits.list', {month:'2026-11', member_id:'mbr-nadia'}).counts.by_member, {'mbr-nadia':{admitted:10, refused:0}});
  const r = f.call('lungelot.visits.check_in', {id:'club-riverside', member_id:'mbr-nadia'}), entry = f.data.activity.at(-1);
  assert.deepEqual([r.outcome, r.reason, entry.actor, entry.request_id !== null, entry.record_ids], ['admitted', null, 'agent', true, [r.checkin_id]]);
  assert.equal(f.data.checkins.find(k => k.checkin_id === r.checkin_id).method, 'digital_key');
  f.event({event_id:'evt-4101', at:'2026-11-18T20:30:00-07:00', operation:'lungelot.checkin.recorded',
    payload:{checkin_id:'chk-isla-20261118', member_id:'mbr-isla', club_id:'club-riverside'}});
  const isla = f.data.checkins.find(k => k.checkin_id === 'chk-isla-20261118'), scan = f.data.activity.at(-1);
  assert.deepEqual([isla.outcome, isla.reason, isla.method, scan.actor, scan.party], ['refused', 'outside_access_hours', 'desk', 'infra', 'household_member']);
});
