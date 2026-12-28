'use strict';
// Shows one real business read and one write on the fixture seed: the national status at the seed time (the real
// capture of 2026-12-06 17:21 UTC), then the active traveler follows DEN, where a real ground stop is active.
// Run: node examples/run.cjs
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const T = name => 'national-airspace-monitor.' + name;
const f = fixture();
const status = f.call(T('status.current'), { types: ['ground_stop', 'ground_delay_program'] });
assert.equal(status.status, 'ok');
const stop = status.events.find(e => e.kind === 'ground_stop');
assert.ok(stop);
const followed = f.call(T('follows.add'), { airport: stop.airport });
assert.equal(followed.status, 'committed');
const after = f.call(T('follows.list')).follows.find(x => x.airport === stop.airport);
assert.ok(after.airport_detail.active_event_kinds.includes('ground_stop'));
console.log(JSON.stringify({ app: 'national-airspace-monitor', virtual_now: f.ctx.virtual_now, last_updated: status.last_updated,
  ground_stop: { event_id: stop.event_id, airport: stop.airport, reason: stop.reason, end: stop.end, advisories: stop.advisory_ids },
  scheduled_programs: status.scheduled.map(e => ({ event_id: e.event_id, start: e.start, avg_delay_min: e.avg_delay_min })),
  followed: { account_id: followed.account_id, follow: followed.follow, active_event_kinds: after.airport_detail.active_event_kinds } }, null, 2));
