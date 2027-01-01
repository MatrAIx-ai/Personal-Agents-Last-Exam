'use strict';
// One real read, one write and one Infra event on the fixture seed. The national status at the seed time is the real
// capture of 2026-12-06 17:21 UTC. The active traveler (Lena) saves a trip leaving EWR, then a ground stop at EWR is
// issued with an ID written in advance; the trip is matched, an alert is raised and a Mail copy is queued.
// Run: node examples/run.cjs
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const T = name => 'national-airspace-monitor.' + name;
const f = fixture();
const status = f.call(T('status.current'), { types: ['ground_stop', 'ground_delay_program'] });
assert.equal(status.status, 'ok');
const stop = status.events.find(e => e.kind === 'ground_stop');
const trip = f.call(T('trips.create'), { name: 'Boston', legs: [{ from: 'EWR', to: 'BOS', depart: '2026-12-06T13:30:00-05:00', arrive: '2026-12-06T14:45:00-05:00', carrier: 'UAL', flight_number: '1452' }] });
assert.equal(trip.status, 'committed');
const event = require('./scenario.json');
assert.equal(f.event(event).status, 'committed');
const leg = f.call(T('trips.get'), { trip_id: trip.trip.trip_id }).trip.legs[0];
assert.ok(leg.matching_events.some(m => m.event_id === event.payload.program_id));
const alert = f.call(T('alerts.list')).alerts[0];
assert.equal(alert.trip_id, trip.trip.trip_id);
const copy = f.data.outbox.find(n => n.alert_id === alert.alert_id);
assert.equal(copy.status, 'pending_delivery');
console.log(JSON.stringify({ app: 'national-airspace-monitor', seed_time: '2026-12-06T12:25:00-05:00', last_updated: status.last_updated,
  real_ground_stop: { event_id: stop.event_id, airport: stop.airport, reason: stop.reason, end: stop.end, advisories: stop.advisory_ids },
  saved_trip: trip.trip.trip_id, event: { event_id: event.event_id, operation: event.operation, program_id: event.payload.program_id },
  leg_matches: leg.matching_events.map(m => ({ event_id: m.event_id, side: m.side, status: m.status })),
  alert: { alert_id: alert.alert_id, kind: alert.kind, title: alert.title }, mail_copy: { notification_id: copy.notification_id, status: copy.status, route_id: copy.route_id } }, null, 2));
