'use strict';
// The nine events: acceptance item 13, one test each (its effect and one rejection from its list).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');
const pricing = require('../src/engines/pricing.cjs');
const {note} = require('../scripts/draw-note.cjs');

const event = (event_id, at, operation, payload) => ({event_id, at, operation:'lungelot.' + operation, payload});
const find = (f, list, key, id) => f.data[list].find(r => r[key] === id);
const lastNotice = f => f.data.notices.at(-1);

test('checkin.recorded: a desk scan admitted for the holder, party member -> duplicate_id', () => {
  const f = fixture();
  f.event(event('evt-scan-1', '2026-11-18T10:00:00-07:00', 'checkin.recorded', {checkin_id:'chk-nadia-desk-1', member_id:'mbr-nadia', club_id:'club-riverside'}));
  const k = find(f, 'checkins', 'checkin_id', 'chk-nadia-desk-1');
  assert.deepEqual([k.outcome, k.method, k.event_id, f.data.activity.at(-1).party], ['admitted', 'desk', 'evt-scan-1', 'member']);
  refused(f, 'duplicate_id', () => f.event(event('evt-scan-2', '2026-11-18T10:05:00-07:00', 'checkin.recorded',
    {checkin_id:'chk-nadia-20261118', member_id:'mbr-nadia', club_id:'club-riverside'})));
});

test('dues.charged: a paid posting of $57.97 -> not_a_billing_date', () => {
  const f = fixture();
  f.event(event('evt-dues-1', '2026-12-05T03:00:00-07:00', 'dues.charged', {billing_date:'2026-12-05', attempt:1, outcome:'paid'}));
  const ch = find(f, 'charges', 'charge_id', 'chg-20261205');
  assert.deepEqual([ch.kind, ch.amount_cents, ch.state, ch.receipt_id !== null], ['dues', 5797, 'paid', true]);
  refused(f, 'not_a_billing_date', () => f.event(event('evt-dues-2', '2026-12-06T03:00:00-07:00', 'dues.charged', {billing_date:'2026-12-06', attempt:1, outcome:'paid'})));
});

test('annual_fee.charged: evt-4103 posts $45.00 paid -> not_fee_date', () => {
  const f = fixture();
  f.event(event('evt-4103', '2027-02-01T03:00:00-07:00', 'annual_fee.charged', {fee_date:'2027-02-01', attempt:1, outcome:'paid'}));
  const ch = find(f, 'charges', 'charge_id', 'chg-20270201-annual');
  assert.deepEqual([ch.kind, ch.amount_cents, ch.state], ['annual_fee', 4500, 'paid']);
  refused(f, 'not_fee_date', () => f.event(event('evt-fee-2', '2027-02-01T04:00:00-07:00', 'annual_fee.charged', {fee_date:'2027-02-02', attempt:1, outcome:'paid'})));
});

test('price.change_notice: evt-4104 adds $35.99 from January 1, 2027 and a price_change notice -> notice_too_short', () => {
  const f = fixture({until:'2026-11-09T00:00:00-07:00'});
  f.event(event('evt-4104', '2026-11-10T08:00:00-07:00', 'price.change_notice', {notice_id:'pcn-allclubs-2027', plan:'all_clubs', new_monthly_cents:3599,
    effective_from:'2027-01-01'}));
  assert.deepEqual([find(f, 'price_notices', 'notice_id', 'pcn-allclubs-2027').state, find(f, 'price_book', 'notice_id', 'pcn-allclubs-2027').monthly_cents,
    lastNotice(f).kind, lastNotice(f).event_id], ['noticed', 3599, 'price_change', 'evt-4104']);
  refused(f, 'notice_too_short', () => f.event(event('evt-price-2', '2026-11-10T09:00:00-07:00', 'price.change_notice', {notice_id:'pcn-addon-2026', plan:'addon',
    new_monthly_cents:1599, effective_from:'2026-12-01'})));
});

test('club.hours_changed: evt-4105 closes Eastgate, voids a pass there and returns a PT session with a notice -> invalid_event', () => {
  const f = fixture({until:'2026-11-11T00:00:00-07:00'});
  const pass = f.call('lungelot.guests.issue', {guest:{name:'Priya Shah', birth_date:'1999-06-02'}, visit_date:'2026-12-08', club_id:'club-eastgate'}).pass_id;
  const session = f.call('lungelot.pt.book', {id:'slot-trn-theo-202612090700'}).session_id;
  f.event(event('evt-4105', '2026-11-12T10:00:00-07:00', 'club.hours_changed', {club_id:'club-eastgate', kind:'closure', from:'2026-12-07', to:'2026-12-20'}));
  const s = find(f, 'pt_sessions', 'session_id', session);
  assert.deepEqual([find(f, 'hours_changes', 'change_id', 'hrs-eastgate-20261207').kind, find(f, 'passes', 'pass_id', pass).void_reason, s.state, s.ics_sequence],
    ['closure', 'closure', 'cancelled_by_club', 1]);
  assert.deepEqual([lastNotice(f).kind, lastNotice(f).subkind, lastNotice(f).object_id], ['pt_session_update', 'club', session]);
  const eastgate = f.call('lungelot.clubs.list', {date:'2026-12-08'}).clubs.find(k => k.club_id === 'club-eastgate');
  assert.deepEqual([eastgate.hours_on_date.closed, eastgate.changes.map(x => [x.change_id, x.chain_wide])],
    [true, [['hrs-eastgate-20261207', false], ['hrs-all-20261225', true]]]);
  refused(f, 'invalid_event', () => f.event(event('evt-hours-2', '2026-11-12T11:00:00-07:00', 'club.hours_changed', {club_id:'club-mesa', kind:'closure',
    from:'2026-12-20', to:'2026-12-07'})));
});

test('pt.trainer_cancelled: evt-4106 returns the session inside 24 hours with a notice -> not_booked', () => {
  const f = fixture();
  f.event(event('evt-4106', '2026-11-23T19:40:00-07:00', 'pt.trainer_cancelled', {session_id:'pts-nadia-20261124'}));
  const s = find(f, 'pt_sessions', 'session_id', 'pts-nadia-20261124');
  assert.deepEqual([s.state, s.cancel_reason, s.ics_sequence, lastNotice(f).subkind], ['cancelled_by_trainer', 'trainer', 1, 'trainer']);
  refused(f, 'not_booked', () => f.event(event('evt-trainer-2', '2026-11-23T19:45:00-07:00', 'pt.trainer_cancelled', {session_id:'pts-nadia-20261124'})));
});

test('freeze.processed: an approved note keeps the fee waived and sends no notice -> no_note', () => {
  const f = fixture(), args = {start:'2026-12-05', cycles:1, kind:'medical'};
  f.advance('2026-11-20T10:00:00-07:00');
  f.call('lungelot.freeze.request', {...args, note:note(), quote_id:f.call('lungelot.freeze.quote', args).quote_id});
  const notices = f.data.notices.length;
  f.event(event('evt-freeze-ok', '2026-11-27T11:00:00-07:00', 'freeze.processed', {freeze_id:'frz-nadia-20261205', decision:'approved'}));
  const n = find(f, 'freezes', 'freeze_id', 'frz-nadia-20261205').note;
  assert.deepEqual([n.state, n.decided_at, n.decision_event_id, f.data.notices.length], ['approved', '2026-11-27T11:00:00-07:00', 'evt-freeze-ok', notices]);
  assert.deepEqual(pricing.duesLines(f.data, '2026-12-05', '2026-12-05T03:00:00-07:00').map(l => [l.code, l.cents]), [['freeze_fee_waived', 0]]);
  refused(f, 'no_note', () => f.event(event('evt-freeze-2', '2026-11-27T11:05:00-07:00', 'freeze.processed', {freeze_id:'frz-nadia-20260605', decision:'approved'})));
});

test('cancellation.processed: evt-4108 makes a pending cancellation effective January 5, 2027 -> already_pending', () => {
  const f = fixture();
  f.event(event('evt-4108', '2026-11-23T15:20:00-07:00', 'cancellation.processed', {cancellation_id:'cxl-nadia-mail', channel:'mail', received_on:'2026-11-23'}));
  const x = find(f, 'cancellations', 'cancellation_id', 'cxl-nadia-mail');
  assert.deepEqual([x.state, x.channel, x.effective_on, /^LGC-[0-9A-HJKMNP-TV-Z]{6}$/.test(x.confirmation), lastNotice(f).subkind],
    ['pending', 'mail', '2027-01-05', true, 'club_processed']);
  refused(f, 'already_pending', () => f.event(event('evt-cxl-2', '2026-11-24T09:00:00-07:00', 'cancellation.processed', {cancellation_id:'cxl-nadia-desk', channel:'in_club',
    received_on:'2026-11-24'})));
});

test('guest.visit_recorded: no waiver on file and none signed at the desk is refused waiver_missing on the pass -> not_found', () => {
  const f = fixture();
  f.call('lungelot.guests.issue', {guest:{name:'Priya Shah', birth_date:'1999-06-02'}, visit_date:'2026-12-12', club_id:'club-riverside'});
  f.event(event('evt-scan-20261212', '2026-12-12T09:58:00-07:00', 'checkin.recorded', {checkin_id:'chk-nadia-20261212', member_id:'mbr-nadia', club_id:'club-riverside'}));
  f.event(event('evt-visit-1', '2026-12-12T10:05:00-07:00', 'guest.visit_recorded', {pass_id:'gp-nadia-20261212', host_checkin_id:'chk-nadia-20261212'}));
  const p = find(f, 'passes', 'pass_id', 'gp-nadia-20261212');
  assert.deepEqual([p.state, p.attempts, f.data.activity.at(-1).change],
    ['issued', [{at:'2026-12-12T10:05:00-07:00', event_id:'evt-visit-1', outcome:'refused', reason:'waiver_missing'}], 'pass.refused']);
  refused(f, 'not_found', () => f.event(event('evt-visit-2', '2026-12-12T10:10:00-07:00', 'guest.visit_recorded', {pass_id:'gp-nobody-20261212',
    host_checkin_id:'chk-nadia-20261212'})));
});
