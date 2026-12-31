'use strict';
// App-only transaction simulator. Real permissions, persistence and MCP are tested by app:verify.
const assert = require('node:assert/strict');
const path = require('node:path');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const schemaDir = path.resolve(__dirname, '../schemas');
const seedValid = compile(require('../schemas/seed.schema.json'), schemaDir);
const eventValid = compile(require('../schemas/events.schema.json'), schemaDir);
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, path.resolve(__dirname, '..'))]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, path.resolve(__dirname, '..'))]));
const SEEDS = { minimal: 'minimal.json', frequent: 'seed-frequent.json', household: 'seed-household.json', occasional: 'seed-occasional.json' };
const CLOCK = require('../fixtures/clock.json').initial_time;

function fixture({ logging = true, seed = 'minimal', now = CLOCK } = {}) {
  let data = structuredClone(require('../fixtures/' + SEEDS[seed]));
  const logs = [];
  const ctx = { app_id: app, role: 'agent', virtual_now: now, binding: structuredClone(require('../fixtures/binding.json')) };
  if (logging) ctx.log = (step, details = {}) => logs.push({ step, details: structuredClone(details) });
  function validate(value) { assert.ok(seedValid(value), 'Seed schema: ' + JSON.stringify(seedValid.errors || '')); plugin.validateSeed(ctx, value); }
  validate(data);
  let seq = 0;
  return {
    ctx, get data() { return structuredClone(data); }, get logs() { return structuredClone(logs); },
    setNow(value) { ctx.virtual_now = value; },
    // Emulates Core's env.apply_event: schema check, clock never moves back, all-or-nothing commit.
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) { const e = new Error('The App virtual clock cannot move backwards.'); e.code = 'invalid_event'; throw e; }
      const previous = ctx.virtual_now;
      ctx.virtual_now = event.at;
      try { const next = plugin.applyEvent(ctx, structuredClone(data), structuredClone(event)); validate(next); data = next; }
      catch (e) { ctx.virtual_now = previous; throw e; }
      return structuredClone(data.event_records.at(-1));
    },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool');
      const full = tool.read_only ? args : { expected_version: { epoch: 1, revision: seq }, request_id: 'local-' + (++seq), ...args };
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read must not change data: ' + name);
      assert.ok(output.get(name)({ ...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app, version: { epoch: 1, revision: seq } }), 'Output schema: ' + name);
      data = out.data;
      return structuredClone(out.result);
    },
  };
}
module.exports = { fixture, SEEDS, seedValid, eventValid };
