'use strict';
// App-only transaction simulator. Real permissions, persistence and MCP are tested
// by `npm run app:verify` from the repository root.
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));

function fixture(seed = require('../fixtures/minimal.json'), now = require('../fixtures/clock.json').initial_time) {
  let data = structuredClone(seed), seq = 0;
  const ctx = {app_id: 'kingsrow', role: 'agent', virtual_now: now, binding: structuredClone(require('../fixtures/binding.json')), log() {}};
  const validate = value => { assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(ctx, value); };
  validate(data);
  return {
    ctx,
    get data() { return structuredClone(data); },
    get now() { return ctx.virtual_now; },
    // Infra's env.advance_time: moves only the clock.
    advance(to) { assert.ok(Date.parse(to) >= Date.parse(ctx.virtual_now), 'Clock cannot move backwards'); ctx.virtual_now = to; },
    call(name, args = {}, requestId) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool ' + name);
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: requestId || 'local-' + (++seq), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read tools never change data');
      assert.ok(output.get(name)({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'kingsrow', version: {epoch: 1, revision: seq}}), 'Output schema: ' + name);
      data = out.data;
      return structuredClone(out.result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema: ' + event.operation);
      assert.ok(Date.parse(event.at) >= Date.parse(ctx.virtual_now), 'Events cannot move the clock backwards');
      const previous = ctx.virtual_now;
      ctx.virtual_now = event.at;
      try {
        const out = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(data), structuredClone(event));
        validate(out); data = out;
      } catch (e) { ctx.virtual_now = previous; throw e; }
      return structuredClone(data);
    }
  };
}

// Asserts that a call fails with `code` and leaves data unchanged.
function refused(f, fn, code) {
  const before = f.data;
  assert.throws(fn, e => e.code === code || (assert.fail('Expected ' + code + ', got ' + e.code + ': ' + e.message)));
  assert.deepEqual(f.data, before);
}

module.exports = {fixture, refused};
