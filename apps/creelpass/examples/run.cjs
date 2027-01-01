'use strict';
// Runnable walkthrough on the smoke fixture: the scenario event (a task-written
// chinook closure in Marine Area 9) followed by Example 1's purchase.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture({now: '2026-08-13T15:00:00-07:00'});
const before = f.data;
f.event(require('./scenario.json'));
assert.notDeepEqual(f.data, before);
f.advance('2026-08-13T20:00:00-07:00');
const change = f.call('creelpass.rules.changes', {water_id: 'ma-9'}).changes[0];
const saturday = f.call('creelpass.rules.in_effect', {water_id: 'ma-9', species: 'chinook', at: '2026-08-15T07:00:00-07:00'}).rule;
const purchase = f.buy([
  {product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'},
  {product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'electronic'},
  {product_id: 'crc', member_id: 'm-anders', card_format: 'electronic'},
  {product_id: 'ps_crab_annual', member_id: 'm-anders', card_format: 'electronic'}
]);
console.log(JSON.stringify({app: 'creelpass', clock: f.now,
  rule_change: {rule_id: change.rule_id, status: change.status, summary: change.summary},
  chinook_on_saturday: {status: saturday.status, retain: saturday.retain, sources: saturday.sources.map(s => s.rule_id)},
  receipt: purchase.receipt}, null, 2));
