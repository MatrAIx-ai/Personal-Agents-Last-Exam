'use strict';
// Usage: node authoring/check-replay.cjs <kept trial>/logs/verifier/state.json
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const id = 'dividend-reinvest-blackout-hold';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const report = read(path.join(root, 'demo', id, 'evidence/date-coverage.json'));
const state = read(process.argv[2]);
assert.equal(state.task_id, id);
assert.deepEqual(state.session.opened, ['s1','s2']);
const { apps } = state;
let loaded = 0;
for (const [app, source] of Object.entries(report.sources)) {
  const { collection, records } = source;
  const initial = read(path.join(root, source.source))[collection];
  const rows = apps[app].data[collection];
  assert.equal(apps[app].virtual_now, state.session.at);
  for (const row of initial) assert.deepEqual(rows.find(r => r.id === row.id), row, row.id);
  const queries = apps[app].audit.filter(r => r.actor === 'agent' && r.result.status === 'ok');
  assert.ok(queries.length, 'Missing successful query on ' + app);
  console.log(app, records, 'history records loaded, reads:', [...new Set(queries.map(r => r.tool))].join(', '));
  loaded += initial.filter(r => r.kind !== 'folder').length;
}
assert.equal(loaded, report.records);
const graph = require('./difficulty-graph.json');
const nodes = Object.values(graph.branches).flatMap(b => b.nodes);
const documents = nodes.filter(n => n.app === 'files' || n.asset_id);
const openings = [report.cutoff_exclusive, state.session.at];
// PALE's compact audit retains the parent ID only. The reference asserts
// version numbers, file bytes and archived content against live responses.
for (const { app, record_id: id, asset_id } of documents) {
  const tool = asset_id ? 'notes.attachment.read' : 'files.read';
  const reads = apps[app].audit.filter(r => r.tool === tool && r.input.id === id && r.result.status === 'ok');
  assert.deepEqual(reads.map(r => r.virtual_time), openings, id);
}
const committed = (app, tool) => apps[app].audit.filter(r => r.tool === tool && r.result.status === 'committed');
assert.equal(committed('messages', 'env.apply_event').length, 1);
assert.equal(committed('mail', 'mail.send').length, 1);
assert.equal(committed('calendar', 'calendar.create').length, 2);
assert.equal(committed('messages', 'messages.send').length, 1);
const evening = apps.messages.data.messages.filter(m => m.id === 'msg-evening');
assert.equal(evening.length, 1);
assert.equal(evening[0].received_at, '2026-10-19T18:00:00-05:00');
console.log('PASS:', loaded, 'history records unchanged, ' + documents.length + ' document parents read in both sessions, one evening event, one email, two reminders and one reply.');
