'use strict';
// The rule base on the evaluation dataset: the cases of the implementation review of
// 2026-12-29 (PR #535) and the reading of pamphlet seasons, zones, divisions and reaches.
// Run: node --test tests/rules.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const seed = () => fixture({data: require('../data/evaluation/seed.json'), now: '2026-12-31T23:59:00-08:00', logging: false});
const at = (f, water_id, species, time) => f.call('creelpass.rules.in_effect', {water_id, species, at: time}).rule;

test('an opening keeps its daily limit (Marine Area 11 coho, 2026-08-16)', () => {
  const r = at(seed(), 'ma-11', 'coho', '2026-08-16T10:00:00-07:00');
  assert.deepEqual([r.status, r.retain, r.daily_limit], ['open', true, 2]);
});

test('Register orders hold for every area, day and item they name', () => {
  const f = seed();
  // "Marine Areas 5 through 10: Halibut open" (WSR 26-10-033); 11-13 closed.
  for (const a of ['ma-5', 'ma-6', 'ma-7', 'ma-8-1', 'ma-8-2', 'ma-9', 'ma-10']) assert.equal(at(f, a, 'pacific_halibut', '2026-05-15T10:00:00-07:00').status, 'open', a);
  assert.equal(at(f, 'ma-7', 'pacific_halibut', '2026-05-15T10:00:00-07:00').daily_limit, 1);
  assert.equal(at(f, 'ma-12', 'pacific_halibut', '2026-05-15T10:00:00-07:00').status, 'closed');
  // "Closed, except open for one day April 11, 2026" (WSR 26-09-047).
  assert.equal(at(f, 'ma-10', 'coho', '2026-04-11T10:00:00-07:00').status, 'open');
  const apr12 = at(f, 'ma-10', 'coho', '2026-04-12T10:00:00-07:00');
  assert.equal(apr12.status, 'closed');
  assert.deepEqual(apr12.exceptions.map(e => [e.part, e.status]), [['Year-round piers', 'open']], 'the year-round piers are excepted');
  // Items numbered "1) ... 4) Marine Area 10: Sundays and Mondays" (WSR 26-17-062).
  assert.equal(at(f, 'ma-10', 'dungeness_crab', '2026-08-16T10:00:00-07:00').status, 'open', 'Sunday');
  assert.equal(at(f, 'ma-10', 'dungeness_crab', '2026-08-18T10:00:00-07:00').status, 'closed', 'Tuesday');
  // Tulalip Terminal Area: Friday 00:01 to Monday 11:59 only, and only there (WSR 25-11-069).
  const wed = at(f, 'ma-8-2', 'coho', '2025-08-06T10:00:00-07:00'), fri = at(f, 'ma-8-2', 'coho', '2025-08-08T10:00:00-07:00');
  assert.equal(wed.status, 'open', 'the rest of Area 8-2 follows the pamphlet');
  assert.equal(wed.exceptions.find(e => e.part === 'Tulalip Terminal Area').status, 'closed');
  assert.equal(fri.exceptions.find(e => e.part === 'Tulalip Terminal Area')?.status ?? 'open', 'open');
  // Odd days of the month only (WSR 26-12-018, Area 5).
  assert.equal(at(f, 'ma-5', 'coho', '2026-07-02T10:00:00-07:00').status, 'closed');
  assert.equal(at(f, 'ma-5', 'coho', '2026-07-03T10:00:00-07:00').status, 'open');
});

test('marine salmon seasons come from the pamphlet for every area in scope', () => {
  const f = seed();
  // Area 5 Chinook was open on 2025-08-10; WSR 25-17-024 makes it release from 2025-08-13.
  const aug10 = at(f, 'ma-5', 'chinook', '2025-08-10T10:00:00-07:00'), aug13 = at(f, 'ma-5', 'chinook', '2025-08-13T10:00:00-07:00');
  assert.deepEqual([aug10.status, aug10.retain, aug10.daily_limit, aug10.marked_only], ['open', true, 1, true]);
  assert.deepEqual([aug13.status, aug13.retain], ['open', false]);
  for (const [a, sp, d] of [['ma-6', 'coho', '2025-09-01'], ['ma-7', 'pink', '2025-08-20'], ['ma-8-1', 'pink', '2025-08-20'], ['ma-12', 'coho', '2025-08-20'], ['ma-13', 'coho', '2026-01-15']]) {
    assert.equal(at(f, a, sp, d + 'T10:00:00-08:00').status, 'open', a + ' ' + sp + ' ' + d);
  }
  assert.equal(at(f, 'ma-8-1', 'pink', '2025-08-20T10:00:00-07:00').daily_limit, 4, '2 plus 2 additional pink');
  // Marine Area 12 is divided at Ayock Point; when the halves differ the answer varies.
  const chin = at(f, 'ma-12', 'chinook', '2025-08-20T10:00:00-07:00');
  assert.equal(chin.status, 'varies');
  assert.equal(chin.daily_limit, null, 'no limit is stated for a varying answer');
  assert.ok(chin.parts.some(p => p.part === 'Waters north of Ayock Point') && chin.parts.some(p => p.part === 'Waters south of Ayock Point'));
});

test('what the App does not know reads unknown, never closed, and states no limit', () => {
  const f = seed();
  const crab = at(f, 'ma-9', 'dungeness_crab', '2026-05-01T10:00:00-07:00');
  assert.deepEqual([crab.status, crab.daily_limit, crab.min_size_in], ['unknown', null, null], 'crab seasons are announced; none was in force');
  assert.equal(at(f, 'ma-13', 'dungeness_crab', '2026-08-01T10:00:00-07:00').status, 'closed', 'the pamphlet closes Area 13 to crab in 2026');
  // Rivers by reach: listed reaches have their seasons; unlisted reaches are closed to salmon (p. 23).
  const sky = at(f, 'w-skykomish-river', 'coho', '2025-11-05T10:00:00-08:00');
  assert.equal(sky.status, 'varies');
  assert.ok(sky.parts.some(p => /^From mouth to 2,500/.test(p.part) && p.status === 'open'));
});

test('a rule published later than its event marks trips and notifies only from publication', () => {
  const f = fixture({now: '2026-04-20T09:00:00-07:00'});
  const trip = f.call('creelpass.trips.create', {water_id: 'w-lake-geneva', date: '2026-04-30', start_time: '06:30', end_time: '11:00', species: ['rainbow_trout'], member_ids: ['m-greta']}).trip;
  f.call('creelpass.alerts.subscribe', {waters: ['w-lake-geneva'], species: ['trout']});
  const notices = () => f.call('creelpass.notifications.list').notifications.filter(n => n.kind !== 'card_deadline').length;
  const before = notices();
  f.event({event_id: 'evt-later', at: '2026-04-20T10:00:00-07:00', operation: 'creelpass.rule.published', payload: {rule_id: 'er-later', order_no: 'Order 26-900', source: 'task',
    published_at: '2026-04-21T15:00:00-07:00', effective_from: '2026-04-29T00:01:00-07:00', waters: ['w-lake-geneva'], species: ['trout'], action: 'close', params: {}, summary: 'Lake Geneva closed'}});
  f.advance('2026-04-20T12:00:00-07:00');
  assert.equal(f.call('creelpass.trips.get', {trip_id: trip.trip_id}).trip.status, 'planned');
  assert.equal(notices(), before, 'no notice before the rule is published');
  f.advance('2026-04-21T15:30:00-07:00');
  const t = f.call('creelpass.trips.get', {trip_id: trip.trip_id}).trip;
  assert.equal(t.status, 'affected');
  assert.ok(notices() > before);
});

test('one notice for an order with several changes', () => {
  const f = fixture({now: '2026-04-20T09:00:00-07:00'});
  f.call('creelpass.alerts.subscribe', {waters: ['ma-9', 'ma-10'], species: ['dungeness_crab']});
  const base = n => ({rule_id: 'er-o-' + n, order_no: 'Order 26-901', source: 'task', published_at: '2026-04-20T10:00:00-07:00', effective_from: '2026-05-01T00:01:00-07:00',
    waters: [n === 1 ? 'ma-9' : 'ma-10'], species: ['dungeness_crab'], action: 'open', params: {}, summary: 'Crab opening ' + n});
  f.event({event_id: 'evt-o-1', at: '2026-04-20T10:00:00-07:00', operation: 'creelpass.rule.published', payload: base(1)});
  f.event({event_id: 'evt-o-2', at: '2026-04-20T10:00:00-07:00', operation: 'creelpass.rule.published', payload: base(2)});
  const n = f.call('creelpass.notifications.list').notifications.filter(x => x.kind === 'rule_change');
  assert.equal(n.length, 1);
  assert.deepEqual(n[0].refs.rule_ids, ['er-o-1', 'er-o-2']);
});
