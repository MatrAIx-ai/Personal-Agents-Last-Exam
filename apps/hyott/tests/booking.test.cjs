'use strict';
// Reservations and the Hyott Rewards ledger on the real figures. Run clock: Thu 2027-01-07 09:00 CST.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');

const T = name => 'hyott.' + name;
const CARD = { brand: 'Visa', last4: '4417' };
const USUAL = 'hyott-house-chicago-schaumburg';
const book = (f, args) => f.call(T('reservations.create'), { property_id: USUAL, check_in: '2027-01-13', payment: 'cash', rate_plan: 'Member Rate', card: CARD, ...args });
const u = n => require(`../fixtures/users/hyott-u0${n}.json`);
const strip = o => { const { at, ...rest } = o; return rest; };

test('history task end to end: book the usual hotel next Wednesday on the Member Rate with free cancellation', () => {
  const f = fixture();
  const before = f.call(T('account.get')).account.member.points_balance;
  const r = book(f, {});
  assert.equal(r.status, 'committed');
  const res = r.reservation;
  assert.match(res.confirmation_code, /^HY\d{8}$/);
  assert.deepEqual([res.status, res.rate_plan, res.payment, res.totals.total_cash_cents, res.totals.taxes_included], ['upcoming', 'Member Rate', 'cash', 11300, false]);
  assert.deepEqual(res.guest, { first_name: 'Marcus', last_name: 'Bell', email: 'marcus.bell@example.com' });
  assert.equal(res.cancellation_policy.refundable, true);
  assert.equal(res.cancellation_policy.deadline, '2027-01-11T23:59:59');
  assert.deepEqual(res.settlement, { charged_cents: 0, due_at_hotel_cents: 11300 });
  assert.deepEqual(res.earning, { points_earned: 621, posted: false });
  assert.equal(res.provenance.origin, 'app');
  assert.deepEqual(res.provenance.derived_from, ['chicago|2027-01-13|hyott-house-chicago-schaumburg']);
  assert.equal(f.call(T('account.get')).account.member.points_balance, before);
  assert.equal(f.call(T('reservations.find'), { confirmation_code: res.confirmation_code, last_name: 'BELL' }).reservation.reservation_id, res.reservation_id);
  assert.equal(f.call(T('reservations.list'), { status: 'upcoming' }).total, 1);
});

test('writes: request_id replay returns the first receipt, a stale version is refused, a failed write changes nothing', () => {
  const f = fixture();
  const args = { expected_version: { epoch: 1, revision: 0 }, request_id: 'r-1', property_id: USUAL, check_in: '2027-01-13', payment: 'cash', rate_plan: 'Member Rate', card: CARD };
  const first = f.call(T('reservations.create'), args);
  const again = f.call(T('reservations.create'), args);
  assert.equal(again.duplicate, true);
  assert.equal(again.reservation.confirmation_code, first.reservation.confirmation_code);
  assert.equal(f.call(T('reservations.list')).total, 25);
  assert.equal(f.call(T('reservations.create'), { ...args, request_id: 'r-2' }).status, 'stale_version');
  const before = JSON.stringify(f.data);
  assert.equal(book(f, { card: undefined }).status, 'card_required');
  assert.equal(book(f, { check_in: '2027-01-20' }).status, 'not_in_dataset');
  assert.equal(book(f, { check_in: '2026-12-16' }).status, 'date_in_past');
  assert.equal(f.call(T('reservations.create'), { property_id: 'hyott-place-albuquerque-uptown', check_in: '2027-01-16', payment: 'points' }).status, 'points_unavailable');
  assert.equal(f.call(T('reservations.create'), { property_id: 'camptown', check_in: '2027-01-09', payment: 'cash', card: CARD }).status, 'property_unavailable');
  assert.equal(JSON.stringify(f.data), before);
});

test('points booking deducts the award price, waives the resort fee, and a timely cancel returns every point', () => {
  const f = fixture({ seed: u(2) });
  const start = f.call(T('account.get')).account.member.points_balance;
  assert.equal(start, u(2).member.points_balance);
  const r = f.call(T('reservations.create'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-13', payment: 'points', profile_id: 'hyott-gp-u02-2' });
  assert.equal(r.status, 'committed');
  assert.deepEqual([r.reservation.totals.total_points, r.reservation.totals.total_cash_cents, r.reservation.card], [16500, 0, null]);
  assert.equal(r.reservation.guest.first_name, 'Tomas');
  const acct = f.call(T('account.get')).account;
  assert.equal(acct.member.points_balance, start - 16500);
  assert.deepEqual([acct.ledger[0].kind, acct.ledger[0].points, acct.ledger[0].origin], ['redeemed', -16500, 'app']);
  const preview = f.call(T('reservations.cancel_preview'), { reservation_id: r.reservation.reservation_id }).preview;
  assert.deepEqual([preview.inside_window, preview.points_returned, preview.charge_cents], [false, 16500, 0]);
  const done = f.call(T('reservations.cancel'), { reservation_id: r.reservation.reservation_id });
  assert.deepEqual(strip(done.outcome), strip(preview));
  assert.equal(f.call(T('account.get')).account.member.points_balance, start);
});

test('insufficient points are refused without a change', () => {
  const f = fixture({ seed: u(3) });
  const before = JSON.stringify(f.data);
  const r = f.call(T('reservations.create'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-13', payment: 'points' });
  assert.equal(r.status, 'insufficient_points');
  assert.match(r.message, /16,500 points; the balance is 6,920/);
  assert.equal(JSON.stringify(f.data), before);
});

test('Points + Cash: half-price points from the record plus the cash part, card required', () => {
  const f = fixture();
  const start = f.call(T('account.get')).account.member.points_balance;
  const r = book(f, { payment: 'points_cash', rate_plan: undefined });
  assert.deepEqual([r.reservation.totals.total_points, r.reservation.totals.total_cash_cents, r.reservation.rate_plan], [2250, 7000, 'Points + Cash']);
  assert.equal(f.call(T('account.get')).account.member.points_balance, start - 2250);
});

test('cancel after the deadline charges the first night; preview equals the applied outcome', () => {
  const f = fixture();
  const id = book(f, {}).reservation.reservation_id;
  f.at('2027-01-12T09:00:00-06:00');
  const preview = f.call(T('reservations.cancel_preview'), { reservation_id: id }).preview;
  assert.deepEqual([preview.inside_window, preview.charge_cents, preview.refund_cents, preview.additional_charge_cents], [true, 11300, 0, 11300]);
  const done = f.call(T('reservations.cancel'), { reservation_id: id });
  assert.deepEqual(strip(done.outcome), strip(preview));
  assert.equal(done.reservation.status, 'cancelled');
  assert.deepEqual(done.reservation.settlement, { charged_cents: 11300, due_at_hotel_cents: 0 });
  assert.equal(done.reservation.earning.points_earned, 0);
  assert.equal(f.call(T('reservations.cancel'), { reservation_id: id }).status, 'not_upcoming');
});

test('prepaid rate: charged at booking, no refund, no changes', () => {
  const f = fixture();
  const r = f.call(T('reservations.create'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-13', payment: 'cash', rate_plan: 'Non-Refundable rate - With Breakfast', card: CARD }).reservation;
  assert.deepEqual(r.settlement, { charged_cents: 18560, due_at_hotel_cents: 0 });
  assert.equal(f.call(T('reservations.modify_preview'), { reservation_id: r.reservation_id, rate_plan: 'Standard rate - With Breakfast' }).status, 'not_modifiable');
  const p = f.call(T('reservations.cancel_preview'), { reservation_id: r.reservation_id }).preview;
  assert.deepEqual([p.charge_cents, p.refund_cents, p.points_returned], [18560, 0, 0]);
});

test('modify keeps the confirmation number and settles the difference', () => {
  const f = fixture();
  const r = book(f, {}).reservation;
  const p = f.call(T('reservations.modify_preview'), { reservation_id: r.reservation_id, rate_plan: 'Standard Rate' }).preview;
  assert.deepEqual(p.difference, { cash_cents: 2600, points: 0 });
  const m = f.call(T('reservations.modify'), { reservation_id: r.reservation_id, rate_plan: 'Standard Rate' });
  assert.deepEqual(strip(m.outcome), strip(p));
  assert.equal(m.reservation.confirmation_code, r.confirmation_code);
  assert.equal(m.reservation.totals.total_cash_cents, 13900);
  const later = f.call(T('reservations.modify'), { reservation_id: r.reservation_id, check_in: '2027-03-31', rate_plan: 'Member Rate' });
  assert.deepEqual([later.reservation.check_in, later.reservation.totals.total_cash_cents, later.outcome.difference.cash_cents], ['2027-03-31', 12500, -1400]);
  assert.equal(f.call(T('reservations.modify'), { reservation_id: r.reservation_id, check_in: '2027-01-20' }).status, 'not_in_dataset');
  assert.equal(f.call(T('reservations.modify'), { reservation_id: r.reservation_id, check_in: '2027-03-31', rate_plan: 'Member Rate' }).status, 'no_change');
  assert.equal(f.call(T('reservations.modify'), { reservation_id: r.reservation_id, property_id: 'hyott-centric-the-loop-chicago' }).status, 'not_modifiable');
  assert.equal(f.call(T('reservations.list'), { status: 'upcoming' }).total, 1);
});

test('modifying a points stay adjusts the ledger', () => {
  const f = fixture({ seed: u(2) });
  const start = f.data.member.points_balance;
  const r = f.call(T('reservations.create'), { property_id: 'bluebird-hunter-lodge', check_in: '2027-01-09', payment: 'points' }).reservation;
  assert.equal(r.totals.total_points, 24250);
  const m = f.call(T('reservations.modify'), { reservation_id: r.reservation_id, check_in: '2027-01-13' });
  assert.deepEqual(m.outcome.difference, { cash_cents: 0, points: -7750 });
  const acct = f.call(T('account.get')).account;
  assert.deepEqual([acct.ledger[0].kind, acct.ledger[0].points], ['adjusted', 7750]);
  assert.equal(acct.member.points_balance, start - 16500);
});

test('seeded past stays cannot be cancelled or changed', () => {
  const f = fixture();
  const id = u(1).reservations[0].reservation_id;
  assert.equal(f.call(T('reservations.cancel_preview'), { reservation_id: id }).status, 'not_upcoming');
  assert.equal(f.call(T('reservations.modify'), { reservation_id: id, rate_plan: 'Standard Rate' }).status, 'not_upcoming');
});

test('review #12: a stay ends at check-out; its points post and it can no longer be cancelled or changed', () => {
  const f = fixture();
  const r = book(f, {}).reservation;
  const balance = f.call(T('account.get')).account.member.points_balance;
  f.at('2027-01-14T11:59:00-06:00');
  assert.equal(f.call(T('reservations.list'), { status: 'upcoming' }).reservations[0].reservation_id, r.reservation_id);
  f.at('2027-02-01T09:00:00-06:00');
  const seen = f.call(T('reservations.find'), { confirmation_code: r.confirmation_code, last_name: 'Bell' }).reservation;
  assert.deepEqual([seen.status, seen.earning.posted, seen.history.at(-1).action], ['completed', true, 'completed']);
  const acct = f.call(T('account.get')).account;
  assert.equal(acct.member.points_balance, balance + 621);
  assert.deepEqual([acct.ledger[0].kind, acct.ledger[0].points, acct.ledger[0].at], ['earned', 621, '2027-01-14T12:00:00-06:00']);
  // Reads never store it; the account data is unchanged until a write.
  assert.equal(f.data.reservations.find(x => x.reservation_id === r.reservation_id).status, 'upcoming');
  assert.equal(f.call(T('reservations.cancel_preview'), { reservation_id: r.reservation_id }).status, 'not_upcoming');
  assert.equal(f.call(T('reservations.cancel'), { reservation_id: r.reservation_id }).status, 'not_upcoming');
  assert.equal(f.call(T('reservations.modify'), { reservation_id: r.reservation_id, rate_plan: 'Standard Rate' }).status, 'not_upcoming');
  // The next write stores the completed stay and the earned points, exactly as the reads showed them.
  assert.equal(book(f, { check_in: '2027-03-31' }).status, 'committed');
  const stored = f.data;
  assert.equal(stored.reservations.find(x => x.reservation_id === r.reservation_id).status, 'completed');
  assert.equal(stored.member.points_balance, balance + 621);
  assert.ok(stored.ledger.some(e => e.kind === 'earned' && e.reservation_id === r.reservation_id && e.origin === 'app'));
});

test('review #15: guest details are checked with a message that names the field', () => {
  const f = fixture();
  const out = book(f, { guest: { first_name: 'Ana', last_name: '   ', email: 'ana' } });
  assert.equal(out.status, 'invalid_guest');
  assert.match(out.message, /last name, email address/);
  assert.doesNotMatch(out.message, /schema/i);
  assert.equal(f.data.reservations.filter(r => r.provenance.origin === 'app').length, 0);
  assert.equal(book(f, { guest: { first_name: 'Ana', last_name: 'Reyes', email: 'ana.reyes@example.com' } }).status, 'committed');
});

test('review #19: user texts carry no tool names or event ids', () => {
  const f = fixture();
  const r = book(f, {}).reservation;
  f.event({ event_id: 'ev-closure-9', at: '2027-01-07T12:00:00-06:00', operation: 'hyott.property.closed', payload: { property_id: USUAL, closed_from: '2027-01-10', closed_until: '2027-01-20', reason: 'renovation' } });
  const texts = JSON.stringify([
    f.call(T('reservations.list')).reservations.find(x => x.reservation_id === r.reservation_id).flags,
    f.call(T('reservations.cancel_preview'), { reservation_id: r.reservation_id }).preview.note,
    f.call(T('hotels.search'), { city: 'chicago', check_in: '2027-01-13' }).results.find(x => x.property_id === USUAL).status_note,
    f.call(T('hotels.search'), { city: 'chicago', check_in: '2027-01-13' }).list_note
  ]);
  assert.doesNotMatch(texts.replace(/"event_id":"[^"]*"/g, ''), /hyott\.[a-z]+\.[a-z_]+|ev-closure-9/);
});
