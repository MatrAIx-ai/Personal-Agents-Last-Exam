'use strict';
// Standalone event example: applies examples/scenario.json to the fixture with the App-only harness, then the schedule.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
// With a profile name (diabetes, fracture) the same runner applies that fixture's own schedule from examples/scenarios/
// to the fixture under fixtures/profiles/: node apps/northlake-portal/examples/run.cjs diabetes
const profile = process.argv[2] || null;
const f = profile ? fixture({seed:'fixtures/profiles/' + profile + '.json', binding:'fixtures/profiles/' + profile + '.binding.json', clock:'fixtures/profiles/' + profile + '.clock.json'}) : fixture();
const before = f.data;
let schedule;
if (profile) {schedule = require('./scenarios/' + profile + '.json'); for (const event of schedule) f.event(event); assert.notDeepEqual(f.data, before);}
else {
  f.event(require('./scenario.json'));
  assert.notDeepEqual(f.data, before);
  const thread = f.data.threads.find(t => t.thread_id === 'thr-billing-0928');
  assert.equal(thread.messages[thread.messages.length - 1].read, false);
  schedule = require('./schedule.json');
  for (const event of schedule) f.event(event);
}
console.log(JSON.stringify({app:'northlake-portal', applied:(profile ? 0 : 1) + schedule.length, profile:profile || 'rosa', before:{threads:before.threads.length, unread:before.threads.flatMap(t => t.messages).filter(m => !m.read).length},
  after:{threads:f.data.threads.length, unread:f.data.threads.flatMap(t => t.messages).filter(m => !m.read).length, statements:f.data.statements.map(s => s.statement_id), claims:f.data.claims.map(c => [c.claim_id, c.status])}}, null, 2));
