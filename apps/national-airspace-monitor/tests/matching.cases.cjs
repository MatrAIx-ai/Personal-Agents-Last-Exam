'use strict';
// Saved trips, matching with scope rules, acknowledgements and the seeded alert history. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const M = require('../src/matching.cjs');
const A = require('../src/alerts.cjs');
const C = require('../src/corpus.cjs');
const SEED = require('../fixtures/seed.json');

const T = name => 'national-airspace-monitor.' + name;
// Fixture clock: 2026-12-06 17:25 UTC. Leg times below are written in the airports' local time.
const leg = (from, to, depart, arrive, operation) => ({ from, to, depart, arrive, ...(operation ? { operation } : {}) });
const legsOf = (f, trip_id) => f.call(T('trips.get'), { trip_id }).trip.legs;

test('closure scope: GA-only closures at LAX, SAN and LAS never match airline legs, only general aviation legs', () => {
  const f = fixture();
  for (const [code, other] of [['LAX', 'SFO'], ['SAN', 'SFO'], ['LAS', 'PHX']]) {
    const airline = f.call(T('trips.create'), { name: `${code} airline`, legs: [leg(code, other, '2026-12-06T10:00:00-08:00', '2026-12-06T11:30:00-08:00')] });
    assert.equal(airline.status, 'committed', JSON.stringify(airline));
    const [l] = legsOf(f, airline.trip.trip_id);
    assert.ok(!l.matching_events.some(m => m.kind === 'closure'), `${code}: no closure match for an airline leg`);
    const ex = l.excluded_by_scope.find(m => m.kind === 'closure');
    assert.equal(ex.scope, 'general_aviation_only');
    assert.equal(ex.reason, C.corpus().events.find(e => e.event_id === ex.event_id).reason_text, 'reason text verbatim');
    const ga = f.call(T('trips.create'), { name: `${code} GA`, legs: [leg(code, other, '2026-12-06T10:00:00-08:00', '2026-12-06T11:30:00-08:00', 'general_aviation')] });
    assert.ok(legsOf(f, ga.trip.trip_id)[0].matching_events.some(m => m.kind === 'closure' && m.scope === 'general_aviation_only'), `${code}: GA leg matches`);
  }
  // The HNL closures apply to one aircraft type: no saved leg records the type, so neither leg kind matches.
  for (const op of [undefined, 'general_aviation']) {
    const t = f.call(T('trips.create'), { name: 'HNL', legs: [leg('HNL', 'LAX', '2026-12-06T06:00:00-10:00', '2026-12-06T14:00:00-08:00', op)] }).trip;
    const [l] = legsOf(f, t.trip_id);
    assert.ok(!l.matching_events.some(m => m.kind === 'closure' && m.airport === 'HNL'));
    assert.deepEqual([...new Set(l.excluded_by_scope.filter(m => m.airport === 'HNL').map(m => m.scope))], ['aircraft_type']);
  }
  // Unit rules.
  assert.equal(M.scopeApplies({ code: 'full' }, 'scheduled_airline'), true);
  assert.equal(M.scopeApplies({ code: 'general_aviation_only' }, 'scheduled_airline'), false);
  assert.equal(M.scopeApplies({ code: 'general_aviation_only' }, 'general_aviation'), true);
  for (const code of ['aircraft_type', 'carrier_subset', 'aircraft_category', 'other_partial']) for (const op of ['scheduled_airline', 'general_aviation']) assert.equal(M.scopeApplies({ code }, op), false);
});

test('time and side: an event covers a leg at its own airport and scheduled time; delays follow their direction', () => {
  const f = fixture();
  // DEN ground stop 15:29Z to 17:45Z.
  const inWin = f.call(T('trips.create'), { name: 'into DEN', legs: [leg('ORD', 'DEN', '2026-12-06T07:30:00-06:00', '2026-12-06T09:00:00-07:00'), leg('DEN', 'PHX', '2026-12-06T10:15:00-07:00', '2026-12-06T12:00:00-07:00')] }).trip;
  const [a, b] = legsOf(f, inWin.trip_id);
  assert.ok(a.matching_events.some(m => m.event_id === 'gs-den-20261206-1' && m.side === 'arrival'), 'arrives 16:00Z inside the stop');
  assert.ok(b.matching_events.some(m => m.event_id === 'gs-den-20261206-1' && m.side === 'departure'), 'departs 17:15Z inside the stop');
  const after = f.call(T('trips.create'), { name: 'after', legs: [leg('DEN', 'PHX', '2026-12-06T11:00:00-07:00', '2026-12-06T12:45:00-07:00')] }).trip;
  assert.ok(!legsOf(f, after.trip_id)[0].matching_events.some(m => m.kind === 'ground_stop'), 'departs 18:00Z after the stop');
  // DFW departure delay (status feed, end not known yet): departing legs only, up to 3 hours after now.
  const dep = f.call(T('trips.create'), { name: 'DFW', legs: [leg('DFW', 'AUS', '2026-12-06T12:30:00-06:00', '2026-12-06T13:30:00-06:00'), leg('AUS', 'DFW', '2026-12-06T15:00:00-06:00', '2026-12-06T16:00:00-06:00')] }).trip;
  const [d1, d2] = legsOf(f, dep.trip_id);
  assert.ok(d1.matching_events.some(m => m.event_id === 'dly-dfw-20261206-1' && m.side === 'departure'));
  assert.ok(!d2.matching_events.some(m => m.event_id === 'dly-dfw-20261206-1'), 'an arrival into DFW is not affected by its departure delay');
  const late = f.call(T('trips.create'), { name: 'DFW late', legs: [leg('DFW', 'AUS', '2026-12-06T15:00:00-06:00', '2026-12-06T16:00:00-06:00')] }).trip;
  assert.ok(!legsOf(f, late.trip_id)[0].matching_events.some(m => m.event_id === 'dly-dfw-20261206-1'), '21:00Z is beyond the 3 hour horizon of an open entry');
  // A leg outside the dataset window says so instead of reading as undisturbed.
  const old = SEED.travelers[0].trips[0];
  assert.equal(legsOf(f, old.trip_id)[0].coverage[0].status, 'outside_window');
});

test('seeded trips on real programs show their matching events', () => {
  const f = fixture();
  const hits = SEED.travelers[0].trips.flatMap(t => legsOf(f, t.trip_id).filter(l => l.matching_events.length).map(l => [t.trip_id, l.matching_events.map(m => m.event_id)]));
  assert.ok(hits.length >= 2, JSON.stringify(hits));
});

test('trip writes: create, update and delete, with refusals that change nothing', () => {
  const f = fixture();
  const good = [leg('EWR', 'BOS', '2026-12-18T17:05:00-05:00', '2026-12-18T18:20:00-05:00'), leg('BOS', 'EWR', '2026-12-20T09:00:00-05:00', '2026-12-20T10:20:00-05:00')];
  const c = f.call(T('trips.create'), { name: 'Boston', legs: good, note: 'colleague meets me' });
  assert.equal(c.trip.trip_id, 'trip-lena-16');
  assert.deepEqual(c.trip.legs.map(l => [l.leg_id, l.operation]), [['trip-lena-16-l1', 'scheduled_airline'], ['trip-lena-16-l2', 'scheduled_airline']]);
  assert.equal(c.trip.origin, 'traveler');
  const refuse = (args, code, name = 'trips.create') => { const before = f.data; assert.equal(f.call(T(name), args).status, code, JSON.stringify(args)); assert.deepEqual(f.data, before); };
  refuse({ name: 'x', legs: [leg('EWR', 'QQQ', good[0].depart, good[0].arrive)] }, 'unknown_airport');
  refuse({ name: 'x', legs: [leg('EWR', 'EWR', good[0].depart, good[0].arrive)] }, 'invalid_leg');
  refuse({ name: 'x', legs: [leg('EWR', 'BOS', good[0].arrive, good[0].depart)] }, 'arrival_before_departure');
  refuse({ name: 'x', legs: [good[0], leg('BOS', 'EWR', '2026-12-18T18:00:00-05:00', '2026-12-18T19:20:00-05:00')] }, 'invalid_leg');
  refuse({ name: '   ', legs: good }, 'invalid_arguments');
  refuse({ trip_id: 'trip-lena-99', name: 'y' }, 'not_found', 'trips.update');
  refuse({ trip_id: c.trip.trip_id }, 'invalid_arguments', 'trips.update');
  refuse({ trip_id: c.trip.trip_id, legs: [leg('EWR', 'QQQ', good[0].depart, good[0].arrive)] }, 'unknown_airport', 'trips.update');
  refuse({ trip_id: 'trip-lena-99' }, 'not_found', 'trips.delete');
  refuse({ account_id: 'nam-traveler-nobody', name: 'x', legs: good }, 'not_found');
  const u = f.call(T('trips.update'), { trip_id: c.trip.trip_id, name: 'Boston (moved)', legs: [leg('EWR', 'BOS', '2026-12-19T08:00:00-05:00', '2026-12-19T09:15:00-05:00')], note: null });
  assert.equal(u.status, 'committed');
  assert.deepEqual([u.trip.name, u.trip.note, u.trip.legs.map(l => l.leg_id)], ['Boston (moved)', null, ['trip-lena-16-l3']], 'new legs continue the leg numbering');
  assert.equal(f.call(T('trips.delete'), { trip_id: c.trip.trip_id }).removed, 'trip-lena-16');
  assert.equal(f.call(T('trips.get'), { trip_id: c.trip.trip_id }).status, 'not_found');
  assert.equal(f.call(T('trips.create'), { name: 'again', legs: good }).trip.trip_id, 'trip-lena-17', 'a deleted trip ID is not reused');
  // Another traveler's trips are separate.
  assert.equal(f.call(T('trips.create'), { account_id: 'nam-traveler-omar', name: 'o', legs: [leg('ORD', 'DCA', '2026-12-19T08:00:00-06:00', '2026-12-19T11:00:00-05:00')] }).trip.trip_id, 'trip-omar-16');
  assert.equal(f.call(T('trips.list')).trips.length, 16);
});

test('alerts: acknowledge once; a second acknowledgement and unknown alerts are refused', () => {
  const f = fixture();
  const open = f.call(T('alerts.list'), { unacknowledged_only: true }).alerts;
  assert.ok(open.length > 0);
  const id = open[0].alert_id;
  const ok = f.call(T('alerts.acknowledge'), { alert_id: id });
  assert.equal(ok.alert.acknowledged_at, f.ctx.virtual_now);
  const before = f.data;
  assert.equal(f.call(T('alerts.acknowledge'), { alert_id: id }).status, 'already_acknowledged');
  assert.equal(f.call(T('alerts.acknowledge'), { alert_id: 'al-lena-9999' }).status, 'not_found');
  assert.deepEqual(f.data, before);
});

test('seeded alert history: the App rules over the corpus reproduce every seeded alert, none before its event', () => {
  const fresh = structuredClone(SEED.travelers).map(t => ({ ...t, alerts: [], counters: { trip: t.counters.trip } }));
  A.history(fresh, require('../fixtures/clock.json').initial_time);
  const strip = list => list.map(a => ({ ...a, acknowledged_at: null }));
  for (const [i, t] of SEED.travelers.entries()) {
    assert.deepEqual(strip(t.alerts), strip(fresh[i].alerts), t.account_id);
    for (const a of t.alerts) {
      const e = C.corpus().eventById.get(a.event_id);
      assert.ok(Date.parse(a.at) >= Date.parse(e.visible_from), a.alert_id);
      if (a.kind === 'cleared') continue;
      const v = C.eventView(e, a.at);
      assert.ok(M.preferenceCheck(v, t.preferences).ok, a.alert_id + ' meets the preferences');
      if (a.reason === 'followed_airport') assert.ok(t.follows.some(x => x.airport === a.airport && Date.parse(x.added_at) <= Date.parse(a.at)));
      else {
        const trip = t.trips.find(x => x.trip_id === a.trip_id);
        const hits = M.tripHits(v, trip, a.at).affected.map(h => h.leg_id);
        for (const l of a.legs) assert.ok(hits.includes(l.leg_id), `${a.alert_id} leg ${l.leg_id}`);
      }
    }
  }
  const counts = SEED.travelers.map(t => t.alerts.length);
  assert.ok(counts.every(n => n > 0), JSON.stringify(counts));
});
