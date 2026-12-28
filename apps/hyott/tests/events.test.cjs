'use strict';
// The three proposal events on the real figures. Run clock: Thu 2027-01-07 09:00 CST.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');

const T = name => 'hyott.' + name;
const CARD = { brand: 'Visa', last4: '4417' };
const USUAL = 'hyott-house-chicago-schaumburg';
let n = 0;
const ev = (operation, payload, at = '2027-01-07T10:00:00-06:00') => ({ event_id: `evt-hyott-t${++n}`, at, operation, payload });
const memberQuote = f => f.call(T('hotels.quote'), { property_id: USUAL, check_in: '2027-01-13', payment: 'cash', rate_plan: 'Member Rate' });

test('hyott.rate.changed: new quotes use the new figures, existing reservations keep their totals', () => {
  const f = fixture();
  const booked = f.call(T('reservations.create'), { property_id: USUAL, check_in: '2027-01-13', payment: 'cash', rate_plan: 'Member Rate', card: CARD }).reservation;
  assert.equal(f.event(require('../examples/scenario.json')).status, 'committed');
  assert.equal(memberQuote(f).quote.total_cash_cents, 11900);
  const s = f.call(T('hotels.search'), { city: 'chicago', check_in: '2027-01-13' }).results.find(r => r.property_id === USUAL);
  assert.deepEqual([s.member_rate, s.standard_rate, s.events_applied[0].event_id], [119, 145, 'evt-hyott-0001']);
  assert.equal(f.call(T('reservations.list'), { status: 'upcoming' }).reservations[0].totals.total_cash_cents, booked.totals.total_cash_cents);
  const m = f.call(T('reservations.modify_preview'), { reservation_id: booked.reservation_id, rate_plan: 'Standard Rate' }).preview;
  assert.equal(m.proposed.total_cash_cents, 14500);
  // A different night of the same property is unchanged.
  assert.equal(f.call(T('hotels.quote'), { property_id: USUAL, check_in: '2027-03-31', payment: 'cash', rate_plan: 'Member Rate' }).quote.total_cash_cents, 12500);
});

test('hyott.rate.changed never invents supply and rejects bad events without a change', () => {
  const f = fixture();
  const before = JSON.stringify(f.data);
  const bad = [
    ev('hyott.rate.changed', { property_id: 'camptown', stay_date: '2027-01-09', member_rate_cents: 10000 }),
    ev('hyott.rate.changed', { property_id: 'hyott-place-albuquerque-uptown', stay_date: '2027-01-16', points: 6000 }),
    ev('hyott.rate.changed', { property_id: 'berkshires-untold', stay_date: '2027-01-09', member_rate_cents: 19000 }),
    ev('hyott.rate.changed', { property_id: USUAL, stay_date: '2027-01-20', member_rate_cents: 10000 }),
    ev('hyott.rate.changed', { property_id: USUAL, stay_date: '2027-01-13' }),
    ev('hyott.rate.changed', { property_id: 'no-such-hotel', stay_date: '2027-01-13', member_rate_cents: 10000 })
  ];
  for (const e of bad) assert.equal(f.event(e).status, 'invalid_event', JSON.stringify(e.payload));
  assert.equal(JSON.stringify(f.data), before);
  const e = ev('hyott.rate.changed', { property_id: USUAL, stay_date: '2027-01-13', points: 6000 });
  assert.equal(f.event(e).status, 'committed');
  assert.equal(f.event({ ...e, at: '2027-01-07T11:00:00-06:00' }).status, 'duplicate_event');
  assert.equal(f.call(T('hotels.quote'), { property_id: USUAL, check_in: '2027-01-13', payment: 'points' }).quote.total_points, 6000);
});

test('hyott.property.closed: shown closed without rates; flagged reservations cancel in full or move at the booked total', () => {
  const f = fixture();
  const a = f.call(T('reservations.create'), { property_id: USUAL, check_in: '2027-01-13', payment: 'cash', rate_plan: 'Member Rate', card: CARD }).reservation;
  const b = f.call(T('reservations.create'), { property_id: USUAL, check_in: '2027-01-13', payment: 'points' }).reservation;
  const balance = f.data.member.points_balance;
  assert.equal(f.event(ev('hyott.property.closed', { property_id: USUAL, closed_from: '2027-01-10', closed_until: '2027-01-20', reason: 'renovation' })).status, 'committed');
  const s = f.call(T('hotels.search'), { city: 'chicago', check_in: '2027-01-13' }).results.find(r => r.property_id === USUAL);
  assert.deepEqual([s.status, s.lowest_rate, s.points, s.bookable_cash], ['closed', null, null, false]);
  assert.equal(memberQuote(f).status, 'property_closed');
  assert.equal(f.call(T('hotels.quote'), { property_id: USUAL, check_in: '2027-03-31', payment: 'cash', rate_plan: 'Member Rate' }).quote.total_cash_cents, 12500);
  const flagged = f.call(T('reservations.list'), { status: 'upcoming' }).reservations;
  assert.ok(flagged.every(r => r.flags.length === 1 && r.flags[0].kind === 'property_closed'));
  // Points stay: full return even after the deadline.
  f.at('2027-01-12T09:00:00-06:00');
  const p = f.call(T('reservations.cancel_preview'), { reservation_id: b.reservation_id }).preview;
  assert.deepEqual([p.points_returned, p.charge_cents, p.inside_window], [4500, 0, false]);
  assert.deepEqual(f.call(T('reservations.cancel'), { reservation_id: b.reservation_id }).outcome.points_returned, 4500);
  assert.equal(f.data.member.points_balance, balance + 4500);
  // Cash stay: move to another Chicago property for the same night at the booked total.
  const mp = f.call(T('reservations.modify_preview'), { reservation_id: a.reservation_id, property_id: 'hyott-centric-the-loop-chicago' }).preview;
  assert.deepEqual([mp.proposed.property_id, mp.proposed.total_cash_cents, mp.difference.cash_cents], ['hyott-centric-the-loop-chicago', 11300, 0]);
  const moved = f.call(T('reservations.modify'), { reservation_id: a.reservation_id, property_id: 'hyott-centric-the-loop-chicago' }).reservation;
  assert.deepEqual([moved.property_name, moved.confirmation_code, moved.totals.total_cash_cents, moved.flags[0].resolved], ['Hyott Centric The Loop Chicago', a.confirmation_code, 11300, 'moved']);
  assert.equal(f.call(T('reservations.modify'), { reservation_id: a.reservation_id, property_id: 'hyott-crown-chicago' }).status, 'not_modifiable');
});

test('hyott.award.category_changed: new chart for later nights at the same award level; booked points kept', () => {
  const f = fixture({ seed: require('../fixtures/users/hyott-u02.json') });
  const booked = f.call(T('reservations.create'), { property_id: USUAL, check_in: '2027-01-13', payment: 'points' }).reservation;
  assert.equal(f.event(ev('hyott.award.category_changed', { property_id: USUAL, from_category: 2, to_category: 3, effective_from: '2027-01-10' })).status, 'invalid_event');
  assert.equal(f.event(ev('hyott.award.category_changed', { property_id: USUAL, from_category: 1, to_category: 2, effective_from: '2027-01-10' })).status, 'committed');
  const q = f.call(T('hotels.quote'), { property_id: USUAL, check_in: '2027-01-13' });
  assert.equal(q.property.category, 2);
  assert.equal(q.options.find(o => o.payment === 'points').total_points, 7500);
  const pc = q.options.find(o => o.payment === 'points_cash');
  assert.deepEqual([pc.total_points, pc.total_cash_cents], [3750, 7000]);
  assert.equal(f.call(T('reservations.list'), { status: 'upcoming' }).reservations[0].totals.total_points, booked.totals.total_points);
  assert.equal(f.call(T('hotels.quote'), { property_id: 'hyott-house-chicago-schaumburg', check_in: '2027-01-13', payment: 'cash', rate_plan: 'Member Rate' }).quote.total_cash_cents, 11300);
});
