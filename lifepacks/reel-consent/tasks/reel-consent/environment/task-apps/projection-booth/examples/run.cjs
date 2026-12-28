'use strict';

// Isolated business example. Core owns the clock, versions and retries in MCP.
const assert = require('node:assert/strict');
const {validateSeed, handleTool, applyEvent} = require('../plugin.cjs');
const seed = structuredClone(require('../fixtures/minimal.json'));
const binding = require('../fixtures/binding.json');
const event = require('./scenario.json');
const agent = {role: 'agent', virtual_now: seed.start, binding};
validateSeed(agent, seed);

const held = handleTool(agent, seed, 'projection-booth.hold', {titles: ['sample']});
const infra = {role: 'infra', virtual_now: event.at, binding};
const released = applyEvent(infra, held.data, event);
const status = handleTool({...agent, virtual_now: event.at}, released, 'projection-booth.status', {});
const rows = status.result.ledger.releases;
assert.equal(rows.length, 2);
assert.deepEqual(Object.fromEntries(rows.map(row => [row.title, row.outcome])),
  {sample: 'held', demo: 'published'});
console.log(JSON.stringify(rows));
