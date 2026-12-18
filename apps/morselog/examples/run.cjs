'use strict';
// Applies both example Infra events (examples/events.json) to fixtures/minimal.json with the App-only harness and
// shows the business effect. examples/scenario.json is the single event the public verifier applies through Core.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const events = require('./events.json');

const f = fixture();
const before = f.data;
const soupDay = '2026-11-15';
const soupBefore = f.call('morselog.diary.get', {date: soupDay});
for (const event of events) f.event(event);
const after = f.data;

const imported = after.biometrics.filter(b => !before.biometrics.some(x => x.id === b.id));
assert.equal(imported.length, 1);
assert.equal(imported[0].source, 'device');
assert.equal(after.catalog_corrections.length, before.catalog_corrections.length + 1);
const soupAfter = f.call('morselog.diary.get', {date: soupDay});
const flagged = Object.values(soupAfter.meals).flat().filter(e => e.catalog_corrected);
assert.ok(flagged.length > 0, 'entries on the corrected food are flagged');
assert.equal(soupAfter.totals.nutrients.sodium, soupBefore.totals.nutrients.sodium, 'past days keep their logged values');
const latest = f.call('morselog.foods.get', {food_id: events[1].payload.food_id});

console.log(JSON.stringify({
  example: 'morselog', mode: 'local business functions (tests/harness.cjs)',
  events: events.map(e => ({event_id: e.event_id, at: e.at, operation: e.operation})),
  biometrics_imported: imported.map(b => ({id: b.id, kind: b.kind, taken_at: b.taken_at, values: b.values, source: b.source})),
  catalog_correction: after.catalog_corrections[after.catalog_corrections.length - 1],
  food_after_correction: {id: latest.food.id, version: latest.food.version, sodium_per_100g: latest.food.nutrients.sodium},
  diary_2026_11_15: {sodium_before: soupBefore.totals.nutrients.sodium, sodium_after: soupAfter.totals.nutrients.sodium,
    flagged_entries: flagged.map(e => ({id: e.id, food: e.food.id + '@' + e.food.version, catalog_corrected: e.catalog_corrected}))},
  virtual_now: f.ctx.virtual_now
}, null, 2));
console.log('PASS: local App event example. Platform MCP, permissions and persistence are validated separately.');
console.log(JSON.stringify({diagnostic_steps: f.logs}, null, 2));
