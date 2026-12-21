'use strict';
// Standalone event example on the App-only harness: node apps/civicdesk/examples/run.cjs [dana|marcus|priya]
// For the delivered fixture it applies examples/scenario.json (the verifier's single event) and then examples/schedule.json;
// for another profile it applies that profile's schedule under examples/scenarios/.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {fixture} = require('../tests/harness.cjs');
const name = process.argv[2] || 'dana', profile = require('../scripts/profiles/' + name + '.cjs');
const read = rel => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8'));
const f = name === 'dana' ? fixture() : fixture({seed:profile.file, binding:profile.binding_file, clock:profile.clock_file, catalog:profile.catalog_file});
const before = f.data, events = [...(profile.scenario_file ? [read(profile.scenario_file)] : []), ...read(profile.schedule_file)];
for (const event of events) f.event(event);
const after = f.data;
assert.notDeepEqual(after, before);
const changed = events.filter(e => e.operation === 'docket.period_extended').map(e => e.payload.docket_id);
for (const id of changed) assert.ok(Date.parse(after.dockets.find(d => d.docket_id === id).closes_at) > Date.parse(before.dockets.find(d => d.docket_id === id).closes_at), id + ' closes later');
console.log(JSON.stringify({app:'civicdesk', profile:name, applied:events.map(e => e.event_id),
  dockets_extended:changed.map(id => ({id, before:before.dockets.find(d => d.docket_id === id).closes_at, after:after.dockets.find(d => d.docket_id === id).closes_at})),
  comments:{before:before.comments.map(c => [c.comment_id, c.status]), after:after.comments.map(c => [c.comment_id, c.status])}}, null, 2));
