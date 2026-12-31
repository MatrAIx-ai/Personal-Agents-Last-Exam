'use strict';
// Standalone business transaction harness; actual Core/MCP checks live in tests/rider.cjs.
const assert = require('node:assert/strict'), path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs'), tools = require('../tools.json');
const base = path.resolve(__dirname, '..');
const valid = compile(require('../schemas/seed.schema.json'), path.join(base, 'schemas'));
const validEvent = compile(require('../schemas/events.schema.json'), path.join(base, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, base)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, base)]));
function fixture(seed = require('../fixtures/minimal.json')) {
  let data = structuredClone(seed), revision = 0;
  const ctx = {app_id: 'lyft', role: 'agent', virtual_now: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json')};
  function validate(candidate, context = ctx) { assert.ok(valid(candidate), 'Seed schema'); plugin.validateSeed(context, candidate); }
  validate(data);
  return {
    ctx, get data() { return structuredClone(data); }, validate,
    snapshot() { return {data: structuredClone(data), virtual_now: ctx.virtual_now}; },
    advance(at) { assert.ok(Date.parse(at) >= Date.parse(ctx.virtual_now)); ctx.virtual_now = at; },
    call(name, args = {}, requestId = 'local') {
      const tool = tools.find(t => t.name === name); assert.ok(tool);
      const full = tool.read_only ? args : {...args, expected_version: {epoch: 1, revision}, request_id: requestId};
      assert.ok(input.get(name)(full), 'Input schema');
      const before = structuredClone(data), out = plugin.handleTool(ctx, structuredClone(data), name, full);
      validate(out.data);
      if (tool.read_only) assert.deepEqual(out.data, before, 'Reads must not mutate');
      const result = {...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'lyft', version: {epoch: 1, revision: revision + (tool.read_only ? 0 : 1)}};
      assert.ok(output.get(name)(result), 'Output schema');
      revision = result.version.revision; data = out.data; return structuredClone(result);
    },
    event(event) {
      assert.ok(validEvent(event), 'Event schema'); assert.ok(Date.parse(event.at) >= Date.parse(ctx.virtual_now));
      const eventCtx = {...ctx, role: 'infra', virtual_now: event.at};
      const next = plugin.applyEvent(eventCtx, structuredClone(data), structuredClone(event)); validate(next, eventCtx);
      ctx.virtual_now = event.at; data = next; revision++;
      return {status: 'committed'};
    }
  };
}
module.exports = {fixture};
