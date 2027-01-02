'use strict';
// Table tests of the exported rules at their boundaries (weekly hours, agreement, notice limit, quarter hours),
// the status function, and the time cases: at the notice limit, across a week boundary, a visit that passes
// midnight, and across both daylight-saving changes of America/Chicago in 2027.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const {ZONE, at, ev, steady, empty, publish, rejects} = require('./helpers.cjs');

const policy = {time_zone: ZONE, notice_hours: 24, minimum_visit_minutes: 120, hourly_rate_cents: 3400, dispute_days: 7, check_in_early_minutes: 120};
const visit = (start, end, history) => ({id: 'v-x', start, end, caregiver_id: 'cg-1', status: 'scheduled', created_at: history[0].at, history});
const entry = (when, action, start, end) => ({at: when, action, start, end, caregiver_id: 'cg-1'});

test('quarter-hour billing, rounded up, no minimum and not clipped', () => {
  const table = [[1, 15], [14, 15], [15, 15], [16, 30], [180, 180], [181, 195], [185, 195], [195, 195], [196, 210], [600, 600]];
  for (const [minutes, billed] of table) assert.equal(rules.roundUpToQuarter(minutes), billed, minutes + ' minutes');
  assert.equal(rules.billedMinutes('2027-06-09T09:05:00-05:00', '2027-06-09T12:10:00-05:00'), 195);
  assert.equal(rules.billedMinutes('2027-06-09T09:00:00-05:00', '2027-06-09T09:01:00-05:00'), 15);
  assert.equal(rules.amountCents(195, 3400), 11050);
  assert.equal(rules.amountCents(15, 3400), 850);
  for (const [rate, ok] of [[3400, true], [3404, true], [3402, false], [0, false], [-4, false], [3400.5, false], [36, true]]) assert.equal(rules.validRate(rate), ok, 'rate ' + rate);
  assert.ok(time.onQuarterHour('2027-06-09T09:45:00-05:00') && !time.onQuarterHour('2027-06-09T09:50:00-05:00') && !time.onQuarterHour('2027-06-09T09:45:30-05:00'));
  assert.ok(time.onQuarterHour('2027-06-09T09:45:00+05:45'), 'zones with quarter-hour offsets');
});

test('notice limit: free at the limit, late one minute after; the fee uses the length at the limit', () => {
  const created = entry('2027-06-01T10:00:00-05:00', 'created', '2027-06-09T09:00:00-05:00', '2027-06-09T13:00:00-05:00');
  const v = visit(created.start, created.end, [created]);
  const table = [
    ['2027-06-08T08:59:00-05:00', false, 0], ['2027-06-08T09:00:00-05:00', false, 0], ['2027-06-08T09:00:01-05:00', true, 13600], ['2027-06-09T08:59:00-05:00', true, 13600]
  ];
  for (const [now, late, cents] of table) {
    const cost = rules.cancellationCost(v, 'scheduled', now, policy);
    assert.deepEqual([cost.late, cost.fee_cents], [late, cents], now);
  }
  // The proposal's example: a 4-hour visit at $34.00 cancelled 10 hours before its start costs $136.00.
  assert.equal(rules.cancellationCost(v, 'scheduled', '2027-06-08T23:00:00-05:00', policy).fee_cents, 13600);
  // Shortened before the limit: billed on the shortened length; after the limit: the length at the limit.
  const before = visit(v.start, '2027-06-09T11:00:00-05:00', [created, entry('2027-06-08T08:00:00-05:00', 'shortened', v.start, '2027-06-09T11:00:00-05:00')]);
  assert.equal(rules.cancellationCost(before, 'scheduled', '2027-06-08T20:00:00-05:00', policy).fee_minutes, 120);
  const after = visit(v.start, '2027-06-09T11:00:00-05:00', [created, entry('2027-06-08T10:00:00-05:00', 'shortened', v.start, '2027-06-09T11:00:00-05:00')]);
  assert.equal(rules.cancellationCost(after, 'scheduled', '2027-06-08T20:00:00-05:00', policy).fee_minutes, 240);
  // Extended by an approval after the limit: the fee is on the length at the limit.
  const extended = visit(v.start, '2027-06-09T14:00:00-05:00', [created, entry('2027-06-08T12:00:00-05:00', 'extended', v.start, '2027-06-09T14:00:00-05:00')]);
  assert.equal(rules.cancellationCost(extended, 'scheduled', '2027-06-08T20:00:00-05:00', policy).fee_minutes, 240);
  // Created, moved or retimed after its notice limit: no fee.
  for (const action of ['created', 'moved', 'retimed']) {
    const late = visit(v.start, v.end, action === 'created' ? [entry('2027-06-08T12:00:00-05:00', 'created', v.start, v.end)] : [created, entry('2027-06-08T12:00:00-05:00', action, v.start, v.end)]);
    assert.equal(rules.cancellationCost(late, 'scheduled', '2027-06-08T20:00:00-05:00', policy).late, false, action);
  }
  // Waiting for a substitute or unfilled: never late.
  for (const status of ['awaiting_substitute', 'unfilled']) assert.equal(rules.cancellationCost(v, status, '2027-06-08T20:00:00-05:00', policy).late, false, status);
});

test('change-request limit: the earlier of the old and new start', () => {
  const table = [
    ['2027-06-10T09:00:00-05:00', '2027-06-09T09:00:00-05:00', '2027-06-08T09:00:00-05:00'],
    ['2027-06-09T09:00:00-05:00', '2027-06-12T09:00:00-05:00', '2027-06-08T09:00:00-05:00'],
    [null, '2027-06-12T09:00:00-05:00', '2027-06-11T09:00:00-05:00']
  ];
  for (const [previous, next, by] of table) assert.equal(rules.changeLimits(previous, next, policy).request_by, Date.parse(by));
  // Through the tool: at the limit allowed, one second later too_late (v-13 Thursday 14:00, moved to Wednesday 14:00).
  const args = {kind: 'move', visit_id: 'v-13', start: '2027-06-09T14:00:00-05:00', end: '2027-06-09T17:00:00-05:00'};
  assert.equal(steady({now: '2027-06-08T14:00:00-05:00'}).call('porchlight.change.create', args).change.status, 'pending');
  const late = steady({now: '2027-06-08T14:00:01-05:00'});
  rejects(late, () => late.call('porchlight.change.create', args), 'too_late');
});

test('weekly hours: what counts, weeks outside the authorization, and authorization periods', () => {
  const auth = {periods: [
    {id: 'au-1', weekly_minutes: 1200, from: '2027-01-04', until: null, created_at: '2026-12-01T00:00:00Z'},
    {id: 'au-2', weekly_minutes: 960, from: '2027-06-14', until: '2027-06-27', created_at: '2027-06-10T00:00:00Z'}
  ]};
  const table = [['2026-12-28', 0], ['2027-01-04', 1200], ['2027-06-07', 1200], ['2027-06-14', 960], ['2027-06-21', 960], ['2027-06-28', 0]];
  for (const [monday, minutes] of table) assert.equal(rules.authorizedMinutes(auth, monday), minutes, monday);
  // Counted minutes by status (steady smoke seed, week of Jun 7 holds v-11..v-15 = 3+3+3+4+5 hours).
  const f = steady();
  const week = () => f.call('porchlight.week.get', {date: '2027-06-07'}).week.counted_minutes;
  assert.equal(week(), 1080);
  f.event(ev('2027-06-07T08:10:00-05:00', 'agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-15', caregiver_id: 'cg-4', respond_by: '2027-06-10T12:00:00-05:00'}));
  assert.equal(week(), 1080, 'waiting for a substitute counts at its scheduled length');
  f.call('porchlight.offer.respond', {id: 'of-1', answer: 'decline'});
  assert.equal(week(), 780, 'unfilled counts nothing');
  f.event(ev('2027-06-07T12:15:00-05:00', 'visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:05:00-05:00', check_out: '2027-06-07T12:10:00-05:00'}));
  assert.equal(week(), 795, 'completed counts at billed minutes (195 instead of 180)');
  f.event(ev('2027-06-09T12:15:00-05:00', 'visit.recorded', {visit_id: 'v-12', result: 'caregiver_no_show'}));
  assert.equal(week(), 615, 'a no-show counts nothing');
  f.call('porchlight.visit.cancel', {id: 'v-13'});
  assert.equal(week(), 435, 'cancelled counts nothing');
  // The authorization update: the current week and later weeks change, earlier weeks keep their minutes.
  f.event(ev('2027-06-09T13:00:00-05:00', 'authorization.updated', {weekly_hours: 10.5, from: '2027-06-07'}));
  const totals = monday => f.call('porchlight.week.get', {date: monday}).week.authorized_minutes;
  assert.deepEqual(['2027-05-31', '2027-06-07', '2027-06-14'].map(totals), [1200, 630, 630]);
  f.event(ev('2027-06-09T14:00:00-05:00', 'authorization.updated', {weekly_hours: 0, from: '2027-06-14', until: '2027-06-20'}));
  assert.deepEqual(['2027-06-07', '2027-06-14', '2027-06-21'].map(totals), [630, 0, 0]);
});

test('agreement: the flag is needed exactly when the week goes above the authorization by more than agreed', () => {
  const totals = (authorized, projected, agreed) => ({authorized_minutes: authorized, projected_minutes: projected, agreed_minutes: agreed});
  const table = [
    // authorized, projected now, agreed, increase, included, shortfall
    [1200, 1080, 0, 180, false, 60],    // 20 h authorized, 18 h counted, a 3-hour visit: 1 hour
    [1200, 1080, 0, 120, false, 0],     // ends exactly at the authorization
    [1200, 1080, 60, 180, false, 0],    // already agreed covers it
    [1200, 1080, 30, 180, false, 30],   // partly agreed
    [1200, 1260, 0, 120, false, 180],   // already above by 1 hour, not agreed: the action carries the whole 3-hour shortfall
    [1200, 1230, 0, 30, false, 60],     // the reviewer's case: 20.5 h scheduled, extend by 30 min: 60
    [1200, 1260, 60, 30, false, 30],    // 60 already agreed: only the rest
    [1200, 1080, 0, 0, false, 0],       // does not raise the week
    [1200, 1080, 0, -60, false, 0],     // lowers the week
    [960, 1080, 0, 180, true, 120],     // acceptance of a visit already counted, week above by 2 hours
    [960, 900, 0, 180, true, 0]         // acceptance inside the authorization
  ];
  for (const [authorized, projected, agreed, increase, included, shortfall] of table) {
    assert.equal(rules.privatePayShortfall(totals(authorized, projected, agreed), increase, included), shortfall, JSON.stringify([authorized, projected, agreed, increase, included]));
  }
  // Pending requests count: a pending 2-hour add fills the week to 20 hours, so a second one puts 2 hours above.
  const f = steady();
  f.call('porchlight.change.create', {kind: 'add', start: '2027-06-13T08:00:00-05:00', end: '2027-06-13T10:00:00-05:00'});
  rejects(f, () => f.call('porchlight.change.create', {kind: 'add', start: '2027-06-08T13:00:00-05:00', end: '2027-06-08T15:00:00-05:00'}), 'over_authorization');
  assert.equal(f.call('porchlight.change.create', {kind: 'add', start: '2027-06-08T13:00:00-05:00', end: '2027-06-08T15:00:00-05:00', accept_private_pay: true}).change.agreed_minutes, 120);
  // Agreed minutes stop counting when their request is withdrawn or their visit cancelled.
  assert.equal(f.call('porchlight.week.get', {date: '2027-06-08'}).week.agreed_minutes, 120);
  f.call('porchlight.change.withdraw', {id: 'cr-5'});
  assert.equal(f.call('porchlight.week.get', {date: '2027-06-08'}).week.agreed_minutes, 0);
  // A move to another week brings its whole length to the new week.
  const g = steady();
  rejects(g, () => g.call('porchlight.change.create', {kind: 'move', visit_id: 'v-17', start: '2027-06-13T08:00:00-05:00', end: '2027-06-13T11:00:00-05:00'}), 'over_authorization');
  assert.equal(g.call('porchlight.change.create', {kind: 'move', visit_id: 'v-17', start: '2027-06-13T08:00:00-05:00', end: '2027-06-13T10:00:00-05:00'}).change.agreed_minutes, 0,
    'the new length is 2 hours, which fits; the old week loses 3 hours');
});

test('agreement: the request stores the whole shortfall, as the design says (reviewer\'s example)', () => {
  // Authorization 20 h; the agency publishes 20.5 h (six 3-hour visits and one of 2.5 h), so 30 minutes are above
  // it and not agreed. The family extends a visit by 30 minutes: the week would be 60 minutes above, none agreed.
  const f = empty({now: '2027-06-01T08:00:00-05:00', weeklyHours: 20});
  ['2027-06-07', '2027-06-08', '2027-06-09', '2027-06-10', '2027-06-11', '2027-06-12'].forEach((d, i) => publish(f, 'v-' + (i + 1), at(d, '09:00'), at(d, '12:00')));
  publish(f, 'v-7', at('2027-06-13', '09:00'), at('2027-06-13', '11:30'));
  let week = f.call('porchlight.week.get', {date: '2027-06-07'}).week;
  assert.deepEqual([week.counted_minutes, week.private_pay_minutes, week.private_pay_agreed_minutes, week.private_pay_not_agreed_minutes], [1230, 30, 0, 30]);
  assert.throws(() => f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-1', end: at('2027-06-07', '12:30')}), error => {
    assert.equal(error.code, 'over_authorization');
    assert.match(error.message, /60 minutes above its authorized 1200 minutes/);
    assert.match(error.message, /the other 60 minutes \(\$34\.00\)/);
    return true;
  });
  const change = f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-1', end: at('2027-06-07', '12:30'), accept_private_pay: true}).change;
  assert.equal(change.agreed_minutes, 60);
  week = f.call('porchlight.week.get', {date: '2027-06-07'}).week;
  assert.deepEqual([week.projected_minutes, week.agreed_minutes], [1260, 60]);
  f.event(ev('2027-06-02T09:00:00-05:00', 'agency.change_decided', {change_id: change.id, decision: 'approved'}));
  week = f.call('porchlight.week.get', {date: '2027-06-07'}).week;
  assert.deepEqual([week.counted_minutes, week.private_pay_minutes, week.private_pay_agreed_minutes, week.private_pay_not_agreed_minutes], [1260, 60, 60, 0]);
  // A second extension now needs only its own 30 minutes beyond the 60 agreed.
  assert.equal(f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-2', end: at('2027-06-08', '12:30'), accept_private_pay: true}).change.agreed_minutes, 30);
});

test('status function: lapsed, expired, unfilled and final at their boundaries', () => {
  const f = steady();
  f.event(ev('2027-06-07T08:10:00-05:00', 'agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-15', caregiver_id: 'cg-4', respond_by: '2027-06-10T12:00:00-05:00'}));
  const data = f.data, offer = data.offers[0], target = data.visits.find(v => v.id === 'v-15'), change = data.changes.find(c => c.id === 'cr-3');
  const record = data.records.find(r => r.id === 'tr-9'), disputed = data.records.find(r => r.id === 'tr-6');
  const table = [
    ['offer', offer, '2027-06-10T12:00:00-05:00', 'pending'], ['offer', offer, '2027-06-10T12:00:00.001-05:00', 'expired'],
    ['visit', target, '2027-06-10T12:00:00-05:00', 'awaiting_substitute'], ['visit', target, '2027-06-10T12:01:00-05:00', 'unfilled'],
    ['change', change, '2027-06-11T13:00:00-05:00', 'pending'], ['change', change, '2027-06-11T13:00:01-05:00', 'lapsed'],
    ['record', record, '2027-06-13T00:00:00-05:00', 'recorded'], ['record', record, '2027-06-13T00:00:01-05:00', 'final'],
    ['record', disputed, '2027-07-01T00:00:00-05:00', 'recorded'], ['dispute', data.disputes[0], '2027-07-01T00:00:00-05:00', 'open']
  ];
  for (const [kind, object, now, status] of table) assert.equal(rules.statusOf(data, kind, object, now), status, kind + ' ' + object.id + ' at ' + now);
  assert.equal(rules.visitFinal(data, target, '2027-06-12T10:00:00-05:00'), false, 'unfilled at its start');
  assert.equal(rules.visitFinal(data, target, '2027-06-12T10:00:01-05:00'), true, 'unfilled after its start is final');
  // Statuses are never stored: advancing the clock changes nothing stored, and reads change nothing.
  const before = JSON.stringify(f.data);
  f.advance('2027-06-12T11:00:00-05:00');
  assert.equal(f.call('porchlight.visit.get', {id: 'v-15'}).visit.status, 'unfilled');
  assert.equal(f.call('porchlight.visit.get', {id: 'v-15'}).visit.final, true);
  assert.equal(JSON.stringify(f.data), before);
  for (const key of ['visits', 'changes', 'offers', 'records']) for (const item of f.data[key]) assert.ok(!['lapsed', 'expired', 'unfilled', 'final'].includes(item.status));
  // An unfilled final visit is not billed and cannot be cancelled or offered again.
  rejects(f, () => f.call('porchlight.visit.cancel', {id: 'v-15'}), 'visit_closed');
  rejects(f, () => f.event(ev('2027-06-12T11:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-2', visit_id: 'v-15', caregiver_id: 'cg-4', respond_by: '2027-06-12T12:00:00-05:00'})), 'invalid_transition');
  rejects(f, () => f.event(ev('2027-06-12T11:00:00-05:00', 'agency.visit_changed', {action: 'reassign', visit_id: 'v-15', caregiver_id: 'cg-4'})), 'invalid_transition');
});

test('time: a week boundary and a visit that passes midnight', () => {
  const f = empty({now: '2027-06-01T08:00:00-05:00'});
  // Sunday 22:00 to Monday 02:00 belongs to Sunday's date and week, and counts its full 4 hours there.
  publish(f, 'v-1', at('2027-06-13', '22:00'), at('2027-06-14', '02:00'));
  publish(f, 'v-2', at('2027-06-14', '02:00'), at('2027-06-14', '04:00'));
  const v1 = f.call('porchlight.visit.get', {id: 'v-1'}).visit;
  assert.deepEqual([v1.local_date, v1.week_start, v1.length_minutes, v1.local_end], ['2027-06-13', '2027-06-07', 240, '02:00']);
  assert.equal(f.call('porchlight.week.get', {date: '2027-06-13'}).week.counted_minutes, 240);
  assert.equal(f.call('porchlight.week.get', {date: '2027-06-14'}).week.counted_minutes, 120, 'a visit starting at Monday 02:00 is in the next week');
  assert.equal(time.weekOf(ZONE, '2027-06-13T23:59:00-05:00'), '2027-06-07');
  assert.equal(time.weekOf(ZONE, '2027-06-14T00:00:00-05:00'), '2027-06-14');
  assert.equal(time.weekOf(ZONE, '2027-06-14T04:59:00Z'), '2027-06-07', 'an instant written in UTC belongs to its local week');
  // Overlap across midnight.
  rejects(f, () => publish(f, 'v-3', at('2027-06-14', '01:00'), at('2027-06-14', '03:00')), 'overlap');
  // Recorded across midnight: billed on the elapsed time.
  f.event(ev('2027-06-14T02:10:00-05:00', 'visit.recorded', {visit_id: 'v-1', result: 'completed', check_in: at('2027-06-13', '22:05'), check_out: at('2027-06-14', '02:05')}));
  assert.equal(f.call('porchlight.week.get', {date: '2027-06-07'}).week.counted_minutes, 240);
  // visits.list windows use the local start date.
  assert.deepEqual(f.call('porchlight.visits.list', {from: '2027-06-13', to: '2027-06-13'}).items.map(v => v.id), ['v-1']);
});

test('time: daylight-saving changes; hours are elapsed time, dates and weeks are local', () => {
  // Spring forward: Sunday Mar 14 2027, 02:00 CST -> 03:00 CDT.
  const f = empty({now: '2027-03-01T08:00:00-06:00'});
  publish(f, 'v-1', at('2027-03-14', '10:00'), at('2027-03-14', '13:00'));
  // The notice limit is 24 elapsed hours before Sunday 10:00 CDT: Saturday 09:00 CST, not 10:00.
  const v1 = f.call('porchlight.visit.get', {id: 'v-1'}).visit;
  assert.equal(v1.notice_limit, '2027-03-13T09:00:00-06:00');
  f.advance('2027-03-13T09:30:00-06:00');
  assert.equal(f.call('porchlight.visit.get', {id: 'v-1'}).visit.cancel_now.late, true);
  // A night visit across the change lasts one hour less than its wall-clock span.
  publish(f, 'v-2', at('2027-03-14', '00:00'), at('2027-03-14', '04:00'));
  assert.equal(f.call('porchlight.visit.get', {id: 'v-2'}).visit.length_minutes, 180);
  // Fall back: Sunday Nov 7 2027, 02:00 CDT -> 01:00 CST. 00:30 to 03:30 local is 4 elapsed hours.
  const g = empty({now: '2027-10-25T08:00:00-05:00'});
  publish(g, 'v-1', at('2027-11-07', '00:30'), at('2027-11-07', '03:30'));
  const night = g.call('porchlight.visit.get', {id: 'v-1'}).visit;
  assert.deepEqual([night.start, night.end, night.length_minutes, night.local_date], ['2027-11-07T00:30:00-05:00', '2027-11-07T03:30:00-06:00', 240, '2027-11-07']);
  // The dispute window ends at local midnight after the 7th day, in the offset that applies then.
  g.event(ev('2027-11-07T03:45:00-06:00', 'visit.recorded', {visit_id: 'v-1', result: 'completed', check_in: '2027-11-07T00:30:00-05:00', check_out: '2027-11-07T03:30:00-06:00'}));
  const record = g.call('porchlight.records.list').items[0];
  assert.deepEqual([record.recorded_minutes, record.billed_minutes, record.dispute_until], [240, 240, '2027-11-15T00:00:00-06:00']);
  assert.equal(rules.disputeUntil('2027-10-31T12:00:00-05:00', policy), '2027-11-08T00:00:00-06:00', 'created in CDT, window ends in CST');
  // The notice limit across fall back: 24 elapsed hours before Monday Nov 8 09:00 CST is Sunday 09:00 CST.
  publish(g, 'v-2', at('2027-11-08', '09:00'), at('2027-11-08', '12:00'));
  assert.equal(g.call('porchlight.visit.get', {id: 'v-2'}).visit.notice_limit, '2027-11-07T09:00:00-06:00');
  // A week that contains the change still runs Monday to Sunday in local dates.
  assert.equal(g.call('porchlight.week.get', {date: '2027-11-07'}).week.week_start, '2027-11-01');
  assert.equal(time.startOfDay(ZONE, '2027-03-14'), Date.parse('2027-03-14T00:00:00-06:00'));
  assert.equal(time.format(ZONE, time.atLocal(ZONE, '2027-03-14', '02:30')), '2027-03-14T03:30:00-05:00', 'a time in the gap is taken after it');
});
