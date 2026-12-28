'use strict';
// Infra events: IDs that can be written in advance, follow-ups by ID, airport-resolved events with defined no-match
// and multiple-match refusals, closure scope, alerts on trips saved during the run, Mail copies and the delivery
// record. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');

const T = name => 'national-airspace-monitor.' + name;
const ev = (event_id, at, operation, payload) => ({ event_id, at, operation, payload });
const alertsOf = (f, acc) => f.data.travelers.find(t => t.account_id === acc).alerts;
const newAlerts = (f, acc, before) => alertsOf(f, acc).slice(before);
// Refused events change nothing.
function refused(f, event, code) {
  const before = JSON.stringify(f.data);
  const r = f.event(event);
  assert.equal(r.status, code, JSON.stringify(r));
  assert.equal(JSON.stringify(f.data), before);
  return r;
}

test('ground stop at EWR reaches a trip saved during the run; extend, cancel and IDs written in advance', () => {
  const f = fixture();
  f.at('2026-12-18T15:00:00-05:00');
  const trip = f.call(T('trips.create'), { name: 'Boston meeting', legs: [{ from: 'EWR', to: 'BOS', depart: '2026-12-18T17:05:00-05:00', arrive: '2026-12-18T18:20:00-05:00', carrier: 'UAL', flight_number: '1452' }] }).trip;
  const n0 = alertsOf(f, 'nam-traveler-lena').length, o0 = f.data.outbox.length;
  // No program_id: the App assigns gs-ewr-20261218-1 by the documented rule.
  assert.equal(f.event(ev('ev-gs-01', '2026-12-18T16:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'WEATHER / THUNDERSTORMS', end_time: '2026-12-18T17:30:00-05:00', advisory_id: 'nam-adv-20261218-941' })).status, 'committed');
  const gs = f.call(T('events.get'), { event_id: 'gs-ewr-20261218-1' }).event;
  assert.deepEqual([gs.status, gs.end, gs.scope.code, gs.provenance.kind, gs.advisory_ids], ['active', '2026-12-18T22:30:00Z', 'full', 'run_event', ['nam-adv-20261218-941']]);
  assert.ok(f.call(T('status.current')).events.some(e => e.event_id === 'gs-ewr-20261218-1'));
  const adv = f.call(T('advisories.get'), { advisory_id: 'nam-adv-20261218-941' }).advisory;
  assert.match(adv.header, /^ATCSCC ADVZY 941 DCC 12\/18\/2026 EWR CDM GROUND STOP$/);
  assert.match(adv.text, /GROUND STOP PERIOD: 18\/2105Z - 18\/2230Z/);
  assert.equal(adv.provenance.kind, 'run_event');
  const [a] = newAlerts(f, 'nam-traveler-lena', n0);
  assert.deepEqual([a.kind, a.trigger, a.reason, a.trip_id, a.legs.map(l => [l.leg_id, l.side])], ['issued', 'issue', 'saved_trip', trip.trip_id, [[trip.trip_id + '-l1', 'departure']]]);
  assert.equal(a.title, 'Ground stop at EWR affects your trip on Dec 18');
  assert.match(a.detail, /until 5:30 PM EST\. Reason: WEATHER \/ THUNDERSTORMS\./);
  assert.match(a.detail, /Leg EWR to BOS \(UAL 1452\) departs EWR at 5:05 PM EST on Dec 18\./);
  const n = f.data.outbox.slice(o0).find(x => x.alert_id === a.alert_id);
  assert.deepEqual([n.status, n.route_id, n.object_id, n.recipient_person_id, n.account_id], ['pending_delivery', 'account-trip', trip.trip_id, 'person-lena', 'nam-traveler-lena']);
  assert.equal(newAlerts(f, 'nam-traveler-lena', n0).length, 1, 'the trip alert replaces the followed-airport alert for the same event');

  // Extend: the leg is already alerted, so no new alert; a trip saved later and newly inside the window is alerted.
  const n1 = alertsOf(f, 'nam-traveler-lena').length;
  assert.equal(f.event(ev('ev-gs-02', '2026-12-18T17:00:00-05:00', 'nam.ground_stop.extend', { airport: 'EWR', program_id: 'gs-ewr-20261218-1', end_time: '2026-12-18T18:00:00-05:00' })).status, 'committed');
  assert.equal(alertsOf(f, 'nam-traveler-lena').length, n1);
  f.at('2026-12-18T17:10:00-05:00');
  const later = f.call(T('trips.create'), { name: 'Later flight', legs: [{ from: 'EWR', to: 'BOS', depart: '2026-12-18T18:30:00-05:00', arrive: '2026-12-18T19:45:00-05:00' }] }).trip;
  assert.equal(alertsOf(f, 'nam-traveler-lena').length, n1, 'saving a trip raises no alert by itself');
  assert.equal(f.event(ev('ev-gs-03', '2026-12-18T17:20:00-05:00', 'nam.ground_stop.extend', { airport: 'EWR', program_id: 'gs-ewr-20261218-1', end_time: '2026-12-18T18:45:00-05:00', advisory_id: 'nam-adv-20261218-942' })).status, 'committed');
  const [up] = newAlerts(f, 'nam-traveler-lena', n1);
  assert.deepEqual([up.kind, up.trigger, up.trip_id], ['updated', 'extend', later.trip_id]);
  assert.equal(f.call(T('events.get'), { event_id: 'gs-ewr-20261218-1' }).event.revisions.length, 3, 'earlier values stay readable');

  // Refusals: wrong airport, unknown ID, an extension that does not extend, an event not at the current time.
  refused(f, ev('ev-x1', '2026-12-18T17:25:00-05:00', 'nam.ground_stop.extend', { airport: 'LGA', program_id: 'gs-ewr-20261218-1', end_time: '2026-12-18T19:00:00-05:00' }), 'program_mismatch');
  refused(f, ev('ev-x2', '2026-12-18T17:25:00-05:00', 'nam.ground_stop.extend', { airport: 'EWR', program_id: 'gs-ewr-20261218-7', end_time: '2026-12-18T19:00:00-05:00' }), 'program_not_found');
  refused(f, ev('ev-x3', '2026-12-18T17:25:00-05:00', 'nam.ground_stop.extend', { airport: 'EWR', program_id: 'gs-ewr-20261218-1', end_time: '2026-12-18T18:30:00-05:00' }), 'invalid_event');

  // Cancel: one cleared alert per trip alerted earlier; follow-ups on the ended program are refused.
  const n2 = alertsOf(f, 'nam-traveler-lena').length;
  assert.equal(f.event(ev('ev-gs-04', '2026-12-18T17:40:00-05:00', 'nam.ground_stop.cancel', { airport: 'EWR', program_id: 'gs-ewr-20261218-1' })).status, 'committed');
  const cleared = newAlerts(f, 'nam-traveler-lena', n2);
  assert.deepEqual(cleared.map(x => [x.kind, x.trip_id]).sort(), [['cleared', later.trip_id], ['cleared', trip.trip_id]].sort());
  assert.match(cleared[0].title, /^Ground stop at EWR was cancelled$/);
  const v = f.call(T('events.get'), { event_id: 'gs-ewr-20261218-1' }).event;
  assert.deepEqual([v.status, v.ended_reason, v.cancelled_at], ['ended', 'cancelled', '2026-12-18T22:40:00Z']);
  refused(f, ev('ev-x4', '2026-12-18T17:45:00-05:00', 'nam.ground_stop.cancel', { airport: 'EWR', program_id: 'gs-ewr-20261218-1' }), 'program_not_active');
  refused(f, ev('ev-x5', '2026-12-18T17:45:00-05:00', 'nam.ground_stop.extend', { airport: 'EWR', program_id: 'gs-ewr-20261218-1', end_time: '2026-12-18T20:00:00-05:00' }), 'program_not_active');

  // IDs written in advance: a supplied ID is used as given; the rule then continues after it.
  assert.equal(f.event(ev('ev-gs-05', '2026-12-18T18:00:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'EQUIPMENT / OUTAGE', end_time: '2026-12-18T19:00:00-05:00', program_id: 'gs-ewr-20261218-5' })).status, 'committed');
  refused(f, ev('ev-x6', '2026-12-18T18:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'x', end_time: '2026-12-18T19:00:00-05:00', program_id: 'gs-ewr-20261218-5' }), 'id_conflict');
  refused(f, ev('ev-x7', '2026-12-18T18:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'x', end_time: '2026-12-18T19:00:00-05:00', program_id: 'gs-ewr-20261219-1' }), 'invalid_id');
  refused(f, ev('ev-x8', '2026-12-18T18:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'x', end_time: '2026-12-18T19:00:00-05:00', advisory_id: 'nam-adv-20261217-950' }), 'invalid_id');
  refused(f, ev('ev-x9', '2026-12-18T18:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'x', end_time: '2026-12-18T19:00:00-05:00', advisory_id: 'nam-adv-20261218-004' }), 'advisory_mismatch');
  refused(f, ev('ev-x10', '2026-12-18T18:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'x', end_time: '2026-12-18T18:00:00-05:00' }), 'invalid_event');
  refused(f, ev('ev-x11', '2026-12-18T18:05:00-05:00', 'nam.ground_stop.issue', { airport: 'QQQ', reason: 'x', end_time: '2026-12-18T19:00:00-05:00' }), 'unknown_airport');
  assert.equal(f.event(ev('ev-gs-06', '2026-12-18T18:10:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'x', end_time: '2026-12-18T19:00:00-05:00' })).status, 'committed');
  assert.ok(f.call(T('events.get'), { event_id: 'gs-ewr-20261218-6' }).event, 'next k after the highest used');
  // A ground stop dated before an existing corpus program at the same airport and date continues its numbering.
  assert.equal(f.event(ev('ev-gdp-ord', '2026-12-18T18:20:00-05:00', 'nam.gdp.issue', { airport: 'ORD', reason: 'WEATHER / SNOW', program_start: '2026-12-18T18:30:00-05:00', program_end: '2026-12-18T23:00:00-05:00', avg_delay_min: 40, max_delay_min: 90 })).status, 'committed');
  assert.ok(f.call(T('events.get'), { event_id: 'gdp-ord-20261218-2' }).event, 'gdp-ord-20261218-1 is a corpus program');
});

test('the program got longer: a GDP revision that crosses the threshold alerts a follower; cancel clears it', () => {
  const f = fixture();
  const omar = 'nam-traveler-omar', n0 = alertsOf(f, omar).length;
  assert.equal(f.event(ev('ev-gdp-01', '2026-12-19T13:10:00-06:00', 'nam.gdp.issue', { airport: 'ORD', reason: 'WEATHER / SNOW-ICE', program_start: '2026-12-19T14:00:00-06:00', program_end: '2026-12-19T23:59:00-06:00', avg_delay_min: 30, max_delay_min: 75, program_id: 'gdp-ord-20261219-1' })).status, 'committed');
  assert.equal(alertsOf(f, omar).length, n0, 'average 30 is below his 45 minute threshold');
  assert.equal(f.event(ev('ev-gdp-02', '2026-12-19T15:00:00-06:00', 'nam.gdp.revise', { airport: 'ORD', program_id: 'gdp-ord-20261219-1', avg_delay_min: 68, max_delay_min: 142 })).status, 'committed');
  const [a] = newAlerts(f, omar, n0);
  assert.deepEqual([a.kind, a.trigger, a.reason, a.trip_id], ['issued', 'revise', 'followed_airport', null]);
  assert.match(a.detail, /average delay 68 min, maximum 142 min/);
  const n = f.data.outbox.find(x => x.alert_id === a.alert_id);
  assert.deepEqual([n.route_id, n.object_id], ['airport', 'ORD']);
  refused(f, ev('ev-x1', '2026-12-19T15:10:00-06:00', 'nam.gdp.revise', { airport: 'ORD', program_id: 'gdp-ord-20261219-1' }), 'invalid_event');
  refused(f, ev('ev-x2', '2026-12-19T15:10:00-06:00', 'nam.gdp.revise', { airport: 'ORD', program_id: 'gdp-ord-20261219-1', avg_delay_min: 90, max_delay_min: 60 }), 'invalid_event');
  refused(f, ev('ev-x3', '2026-12-19T15:10:00-06:00', 'nam.gdp.revise', { airport: 'ORD', program_id: 'gdp-ord-20261219-1', program_start: '2026-12-19T16:00:00-06:00' }), 'invalid_event');
  assert.equal(f.event(ev('ev-gdp-03', '2026-12-19T18:00:00-06:00', 'nam.gdp.cancel', { airport: 'ORD', program_id: 'gdp-ord-20261219-1' })).status, 'committed');
  assert.deepEqual(newAlerts(f, omar, n0).map(x => x.kind), ['issued', 'cleared']);
  refused(f, ev('ev-x4', '2026-12-19T18:10:00-06:00', 'nam.gdp.revise', { airport: 'ORD', program_id: 'gdp-ord-20261219-1', avg_delay_min: 20 }), 'program_not_active');
  // Walt has email off: alerts are recorded, no Mail copy.
  const w0 = alertsOf(f, 'nam-traveler-walt').length, o0 = f.data.outbox.length;
  f.event(ev('ev-gs-dfw', '2026-12-19T19:00:00-06:00', 'nam.ground_stop.issue', { airport: 'DFW', reason: 'WEATHER / THUNDERSTORMS', end_time: '2026-12-19T20:00:00-06:00' }));
  const walt = newAlerts(f, 'nam-traveler-walt', w0);
  assert.equal(walt.length, 1);
  assert.equal(walt[0].notification_id, null);
  assert.ok(!f.data.outbox.slice(o0).some(x => x.account_id === 'nam-traveler-walt'));
});

test('closures: scope decides which legs are alerted; the reason text is kept verbatim; reopen clears', () => {
  const f = fixture();
  f.at('2026-12-20T12:00:00-05:00');
  const lena = 'nam-traveler-lena';
  const airline = f.call(T('trips.create'), { name: 'airline', legs: [{ from: 'LGA', to: 'BOS', depart: '2026-12-20T23:00:00-05:00', arrive: '2026-12-21T00:15:00-05:00' }] }).trip;
  const ga = f.call(T('trips.create'), { name: 'GA', legs: [{ from: 'HPN', to: 'BOS', depart: '2026-12-20T22:30:00-05:00', arrive: '2026-12-20T23:30:00-05:00', operation: 'general_aviation' }] }).trip;
  const reason = 'AD AP CLSD TO NON SKED TRANSIENT GA ACFT EXC PPR 617-561-1919';
  const n0 = alertsOf(f, lena).length;
  assert.equal(f.event(ev('ev-cl-01', '2026-12-20T13:00:00-05:00', 'nam.airport.close', { airport: 'BOS', reason, start: '2026-12-20T22:00:00-05:00', reopen: '2026-12-21T06:00:00-05:00', scope: { code: 'general_aviation_only', qualifier: 'TO NON SKED TRANSIENT GA ACFT' } })).status, 'committed');
  const cl = f.call(T('events.get'), { event_id: 'cl-bos-20261221-1' }).event;
  assert.deepEqual([cl.status, cl.reason_text, cl.scope.code, cl.scope.applies_to_scheduled_airline], ['scheduled', reason, 'general_aviation_only', false], 'ID from the UTC date of the start (03:00Z on Dec 21)');
  const got = newAlerts(f, lena, n0);
  assert.deepEqual(got.map(a => a.trip_id), [ga.trip_id], 'only the general aviation leg');
  assert.ok(f.call(T('trips.get'), { trip_id: airline.trip_id }).trip.legs[0].excluded_by_scope.some(m => m.event_id === 'cl-bos-20261221-1'));
  // A full closure (the default scope) reaches the airline leg.
  assert.equal(f.event(ev('ev-cl-02', '2026-12-20T13:30:00-05:00', 'nam.airport.close', { airport: 'BOS', reason: 'snow removal', start: '2026-12-20T22:00:00-05:00', reopen: '2026-12-21T06:00:00-05:00', closure_id: 'cl-bos-20261221-2' })).status, 'committed');
  const full = newAlerts(f, lena, n0).slice(1);
  assert.deepEqual(full.map(a => [a.trip_id, a.legs[0].side]).sort(), [[airline.trip_id, 'arrival'], [ga.trip_id, 'arrival']].sort());
  assert.match(full[0].detail, /Closure text: snow removal/);
  refused(f, ev('ev-x1', '2026-12-20T14:00:00-05:00', 'nam.airport.reopen', { airport: 'BOS', closure_id: 'cl-bos-20261221-9' }), 'program_not_found');
  refused(f, ev('ev-x2', '2026-12-20T14:00:00-05:00', 'nam.airport.reopen', { airport: 'JFK', closure_id: 'cl-bos-20261221-2' }), 'program_mismatch');
  refused(f, ev('ev-x3', '2026-12-20T14:00:00-05:00', 'nam.airport.close', { airport: 'BOS', reason: 'x', start: '2026-12-20T22:00:00-05:00', reopen: '2026-12-20T21:00:00-05:00' }), 'invalid_event');
  assert.equal(f.event(ev('ev-cl-03', '2026-12-21T01:00:00-05:00', 'nam.airport.reopen', { airport: 'BOS', closure_id: 'cl-bos-20261221-2' })).status, 'committed');
  assert.equal(f.call(T('events.get'), { event_id: 'cl-bos-20261221-2' }).event.status, 'ended');
  assert.deepEqual(newAlerts(f, lena, n0).filter(a => a.kind === 'cleared').map(a => a.event_id + ' ' + a.trip_id).sort(), [`cl-bos-20261221-2 ${airline.trip_id}`, `cl-bos-20261221-2 ${ga.trip_id}`].sort());
});

test('airport-resolved events: no match and multiple matches are refused and change nothing', () => {
  const f = fixture();
  // At the seed time DEN has two active arrival delays (dly-den-20261206-2 and -3).
  refused(f, ev('ev-d1', f.ctx.virtual_now, 'nam.delay.update', { airport: 'DEN', direction: 'arrival', min_delay_min: 15, max_delay_min: 45 }), 'ambiguous_match');
  assert.equal(f.event(ev('ev-d2', f.ctx.virtual_now, 'nam.delay.update', { airport: 'DEN', direction: 'arrival', min_delay_min: 15, max_delay_min: 45, delay_id: 'dly-den-20261206-3', trend: 'increasing' })).status, 'committed');
  const d3 = f.call(T('events.get'), { event_id: 'dly-den-20261206-3' }).event;
  assert.deepEqual([d3.min_delay_min, d3.max_delay_min, d3.trend], [15, 45, 'increasing']);
  refused(f, ev('ev-d3', f.ctx.virtual_now, 'nam.delay.update', { airport: 'DEN', direction: 'departure', min_delay_min: 0, max_delay_min: 0 }), 'no_matching_event');
  refused(f, ev('ev-d4', f.ctx.virtual_now, 'nam.delay.update', { airport: 'DEN', direction: 'departure', min_delay_min: 15, max_delay_min: 45, delay_id: 'dly-den-20261206-3' }), 'program_mismatch');
  // Create, replace, clear.
  assert.equal(f.event(ev('ev-d5', '2026-12-08T10:00:00-08:00', 'nam.delay.update', { airport: 'SFO', direction: 'arrival', reason: 'weather / low ceilings', min_delay_min: 15, max_delay_min: 45, trend: 'increasing' })).status, 'committed');
  const sfo = f.call(T('events.search'), { airport: 'SFO', status: 'active', types: ['delay'] }).results;
  assert.equal(sfo.length, 1);
  assert.equal(sfo[0].event_id, 'dly-sfo-20261208-1');
  f.event(ev('ev-d6', '2026-12-08T11:00:00-08:00', 'nam.delay.update', { airport: 'SFO', direction: 'arrival', min_delay_min: 30, max_delay_min: 60, trend: 'steady' }));
  assert.equal(f.call(T('events.get'), { event_id: 'dly-sfo-20261208-1' }).event.max_delay_min, 60, 'replaced, not duplicated');
  f.event(ev('ev-d7', '2026-12-08T12:00:00-08:00', 'nam.delay.update', { airport: 'SFO', direction: 'arrival', min_delay_min: 0, max_delay_min: 0 }));
  assert.equal(f.call(T('events.get'), { event_id: 'dly-sfo-20261208-1' }).event.status, 'ended');
  // Deicing.
  refused(f, ev('ev-i1', '2026-12-08T13:00:00-07:00', 'nam.deicing.end', { airport: 'DEN' }), 'no_matching_event');
  assert.equal(f.event(ev('ev-i2', '2026-12-08T13:00:00-07:00', 'nam.deicing.start', { airport: 'DEN', deicing_id: 'dice-den-20261208-1' })).status, 'committed');
  refused(f, ev('ev-i3', '2026-12-08T13:30:00-07:00', 'nam.deicing.start', { airport: 'DEN' }), 'already_active');
  assert.ok(f.call(T('status.current')).events.some(e => e.event_id === 'dice-den-20261208-1'));
  assert.equal(f.event(ev('ev-i4', '2026-12-08T15:00:00-07:00', 'nam.deicing.end', { airport: 'DEN' })).status, 'committed');
  assert.equal(f.call(T('events.get'), { event_id: 'dice-den-20261208-1' }).event.status, 'ended');
  // Ines follows DEN with deicing in her alert types: issued then cleared.
  assert.deepEqual(alertsOf(f, 'nam-traveler-ines').filter(a => a.event_id === 'dice-den-20261208-1').map(a => a.kind), ['issued', 'cleared']);
});

test('advisory publish: a corpus text as a run advisory issued at the event time', () => {
  const f = fixture();
  f.at('2026-12-18T19:00:00Z');
  refused(f, ev('ev-a0', '2026-12-18T19:20:00Z', 'nam.advisory.publish', { advisory_id: 'nam-adv-20261218-960', text_ref: 'nam-adv-20261299-001' }), 'not_found');
  assert.equal(f.event(ev('ev-a1', '2026-12-18T19:20:00Z', 'nam.advisory.publish', { advisory_id: 'nam-adv-20261218-960', type: 'reroute', facility: 'DCC', issued: '2026-12-18T19:20:00Z', text_ref: 'nam-adv-20261206-059' })).status, 'committed');
  const a = f.call(T('advisories.get'), { advisory_id: 'nam-adv-20261218-960' }).advisory;
  assert.deepEqual([a.type, a.issued_at, a.provenance.kind, a.provenance.text_from], ['route', '2026-12-18T19:20:00Z', 'run_event', 'nam-adv-20261206-059']);
  assert.equal(a.text, f.call(T('advisories.get'), { advisory_id: 'nam-adv-20261206-059' }).advisory.text, 'text from the corpus record');
  assert.ok(f.call(T('advisories.list'), { date: '2026-12-18' }).results.some(x => x.advisory_id === 'nam-adv-20261218-960'));
  refused(f, ev('ev-a2', '2026-12-18T19:30:00Z', 'nam.advisory.publish', { advisory_id: 'nam-adv-20261218-960', text_ref: 'nam-adv-20261206-059' }), 'id_conflict');
  refused(f, ev('ev-a3', '2026-12-18T19:30:00Z', 'nam.advisory.publish', { advisory_id: 'nam-adv-20261218-004', text_ref: 'nam-adv-20261206-059' }), 'id_conflict');
  refused(f, ev('ev-a4', '2026-12-18T19:30:00Z', 'nam.advisory.publish', { advisory_id: 'nam-adv-20261219-961', text_ref: 'nam-adv-20261206-059' }), 'invalid_id');
});

test('delivery record: a rejected Mail copy is kept in state; the alert and the event stay committed', () => {
  const f = fixture();
  f.event(ev('ev-gs-01', '2026-12-18T16:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'WEATHER / THUNDERSTORMS', end_time: '2026-12-18T17:30:00-05:00' }));
  const n = f.data.outbox.find(x => x.account_id === 'nam-traveler-lena');
  const alertBefore = alertsOf(f, 'nam-traveler-lena').find(a => a.alert_id === n.alert_id);
  assert.equal(f.event(ev('dlv-' + n.notification_id, '2026-12-18T16:06:00-05:00', 'nam.notification.delivery_recorded', { notification_id: n.notification_id, status: 'rejected', code: 'recipient_unavailable', stop_run: false, router_event_id: null })).status, 'committed');
  const after = f.data.outbox.find(x => x.notification_id === n.notification_id);
  assert.deepEqual([after.status, after.outcome.status, after.outcome.code, after.outcome.recorded_at], ['delivery_failed', 'rejected', 'recipient_unavailable', '2026-12-18T21:06:00Z']);
  assert.deepEqual(alertsOf(f, 'nam-traveler-lena').find(a => a.alert_id === n.alert_id), alertBefore, 'the alert is unchanged');
  assert.equal(f.call(T('events.get'), { event_id: 'gs-ewr-20261218-1' }).event.status, 'active', 'the ground stop stays');
  refused(f, ev('dlv-2', '2026-12-18T16:07:00-05:00', 'nam.notification.delivery_recorded', { notification_id: n.notification_id, status: 'committed', code: null, stop_run: false, router_event_id: 'r' }), 'invalid_event');
  refused(f, ev('dlv-3', '2026-12-18T16:07:00-05:00', 'nam.notification.delivery_recorded', { notification_id: 'nt-9999', status: 'committed', code: null, stop_run: false, router_event_id: 'r' }), 'invalid_event');
});

test('Mail copies: the publisher message follows the Mail receive contract; deep links by alert reason', () => {
  const path = require('node:path');
  const { compile } = require('./schema-validator.cjs');
  const publisher = require('../src/publisher.cjs');
  const valid = compile(require('../schemas/mail-router-message.schema.json'), path.join(__dirname, '../schemas'));
  const f = fixture();
  f.at('2026-12-18T15:00:00-05:00');
  f.call(T('trips.create'), { name: 'Boston', legs: [{ from: 'EWR', to: 'BOS', depart: '2026-12-18T17:05:00-05:00', arrive: '2026-12-18T18:20:00-05:00' }] });
  f.event(ev('ev-gs-01', '2026-12-18T16:05:00-05:00', 'nam.ground_stop.issue', { airport: 'EWR', reason: 'WEATHER / THUNDERSTORMS', end_time: '2026-12-18T17:30:00-05:00' }));
  f.event(ev('ev-gdp-01', '2026-12-18T16:30:00-05:00', 'nam.gdp.issue', { airport: 'BOS', reason: 'WEATHER / LOW CEILINGS', program_start: '2026-12-18T21:00:00-05:00', program_end: '2026-12-18T23:59:00-05:00', avg_delay_min: 52, max_delay_min: 118 }));
  const msgs = publisher.pending(f.data).map(publisher.message);
  assert.ok(msgs.length >= 2);
  for (const m of msgs) {
    assert.ok(valid(m), JSON.stringify(valid.errors || m).slice(0, 400));
    assert.equal(m.source, 'urn:pale:app:national-airspace-monitor:account:' + m.data.source_object.account_id);
    assert.equal(m.data.source_object.object_type, 'alert');
  }
  const routes = msgs.filter(m => m.data.source_object.account_id === 'nam-traveler-lena').map(m => m.data.content.deep_link.route_id).sort();
  assert.deepEqual(routes, ['account-trip', 'airport']);
  // Frozen content: the same copy gives identical bytes on a retry.
  assert.equal(JSON.stringify(publisher.message(f.data.outbox[0])), JSON.stringify(publisher.message(structuredClone(f.data.outbox[0]))));
});
