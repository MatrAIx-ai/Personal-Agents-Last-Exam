'use strict';
// Acceptance item 27: the engine-level DST pins. Billing days are local calendar dates in
// America/Denver; the past-due grace ends at local midnight; the PT 24-hour limit is real elapsed time.
const test = require('node:test');
const assert = require('node:assert/strict');
const zone = require('../src/zone.cjs');
const money = require('../src/money.cjs');
const calendar = require('../src/engines/calendar.cjs');
const access = require('../src/engines/access.cjs');
const pt = require('../src/engines/pt.cjs');
const {due} = require('../src/time-rules.cjs');

const open = (from, to) => ({open:from, close:to});
const session = (id, start, end) => ({session_id:id, package_id:'ptp-nadia-20260820', trainer_id:'trn-marisol', club_id:'club-riverside', start, end,
  state:'booked', booked_at:'2026-02-20T10:00:00-07:00', changed_at:null, cancelled_at:null, cancel_reason:null, ics_sequence:0, note:null});
// The account on 2026-03-01, before the spring change: All Clubs since 2025, no add-on, nothing unpaid yet.
function account() {
  const weekday = open('05:00', '23:00'), weekend = open('07:00', '21:00');
  return {
    account_id:'acct-nadia', schedule_horizon:'2026-12-31',
    profile:{person_id:'person-nadia', member_id:'mbr-nadia', name:'Nadia Brennan', home_club_id:'club-riverside', time_zone:'America/Denver'},
    agreement:{terms:{billing_day:5, annual_fee_cents:4500, annual_fee_date:'02-01', past_due_grace_days:10,
      household:{teen_hours:{from:'06:00', to:'20:00'}}, pt:{cancel_hours:24, book_min_hours:2, book_max_days:30, session_minutes:60}},
    cancellation:{method:'online', notice_days:30, club_id:'club-riverside'},
    promotion:{promotion_id:'promo-allclubs-2799', plan_id:'all_clubs', monthly_cents:2799, from:'2025-03-12', through:'2026-12-31', lost_on:null, ended_on:null}},
    membership:{plan_id:'all_clubs', periods:[{plan_id:'all_clubs', since:'2025-03-12T10:00:00-06:00', until:null}], started_on:'2024-09-05',
      ended_on:null, suspended_since:null},
    clubs:[{club_id:'club-riverside', name:'Riverside', weekly:{mon:weekday, tue:weekday, wed:weekday, thu:weekday, fri:weekday, sat:weekend, sun:weekend}}],
    hours_changes:[], household:[], plan_changes:[], price_notices:[], freezes:[], cancellations:[], passes:[], pt_packages:[],
    charges:[], payments:[], activity:[],
    pt_sessions:[session('pts-nadia-20260308', '2026-03-08T18:00:00-06:00', '2026-03-08T19:00:00-06:00'),
      session('pts-nadia-20261101', '2026-11-01T18:00:00-07:00', '2026-11-01T19:00:00-07:00')]
  };
}

test('item 27: DST pins at engine level (local-date cycle, suspension instant, real-hour PT limits)', () => {
  const data = account();

  // 1. The cycle across 2026-03-08 has 31 local dates (30 days 23 hours elapse); an add-on on 2026-03-10 costs 1257.
  const cycle = calendar.cycleOf(data, '2026-03-10');
  assert.deepEqual(cycle, {start:'2026-03-05', next:'2026-04-05', days:31});
  assert.equal(money.prorate(1499, zone.daysBetween('2026-03-10', cycle.next), cycle.days), 1257);

  // 2. Dues declined at 2026-03-05 03:00 MST: the suspension falls due at 00:00 MDT on 2026-03-15 and a check-in at
  // 00:30 is refused.
  data.charges.push({charge_id:'chg-20260305', kind:'dues', date:'2026-03-05', lines:[], amount_cents:4298, state:'declined',
    attempts:[{attempt:1, at:'2026-03-05T03:00:00-07:00', outcome:'declined', method_id:'pm-mc-8812', event_id:'seed-evt-1', request_id:null}],
    declined_since:'2026-03-05', payment_ids:[], receipt_id:null, posted_at:'2026-03-05T03:00:00-07:00'});
  const suspension = due(data, '2026-03-15T00:30:00-06:00').find(x => x.rule === 'past_due_suspension');
  assert.equal(suspension.at, '2026-03-15T00:00:00-06:00');
  assert.equal(due(data, '2026-03-14T23:59:00-06:00').some(x => x.rule === 'past_due_suspension'), false);
  assert.deepEqual(access.evaluate(data, 'mbr-nadia', 'club-riverside', '2026-03-15T00:30:00-06:00'), {outcome:'refused', reason:'suspended_past_due'});

  // 3. Fall back: 18:00 MST on 2026-11-01 cancelled at 18:30 MDT the day before is 24.5 real hours ahead, so it returns.
  assert.deepEqual(pt.checkCancel(data, {id:'pts-nadia-20261101'}, '2026-10-31T18:30:00-06:00'),
    {session_id:'pts-nadia-20261101', outcome:'cancelled', hours_ahead:24.5});

  // 4. Spring forward: 18:00 MDT on 2026-03-08 cancelled at 18:00 MST the day before is 23 real hours ahead: late.
  assert.throws(() => pt.checkCancel(data, {id:'pts-nadia-20260308'}, '2026-03-07T18:00:00-07:00'),
    e => e.code === 'late_cancellation' && /starts in 23 h;/.test(e.message));
});
