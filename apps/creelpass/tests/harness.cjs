'use strict';
// App-only transaction simulator: real App functions, schema checks and a movable
// virtual clock. Real permissions, persistence and MCP are tested in runtime.test.cjs.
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
function fixture({data = require('../fixtures/minimal.json'), now = require('../fixtures/clock.json').initial_time, logging = true} = {}) {
  let state = structuredClone(data), seq = 0;
  const logs = [];
  const ctx = {app_id: 'creelpass', role: 'agent', virtual_now: now, binding: structuredClone(require('../fixtures/binding.json'))};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  const validate = value => { assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(ctx, value); };
  validate(state);
  return {
    ctx,
    get data() { return structuredClone(state); },
    get logs() { return structuredClone(logs); },
    get now() { return ctx.virtual_now; },
    // Infra's env.advance_time: the clock only moves forward.
    advance(to) { assert.ok(Date.parse(to) >= Date.parse(ctx.virtual_now), 'clock moves forward'); ctx.virtual_now = to; validate(state); return this; },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool ' + name);
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: 'local-' + (++seq), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(state);
      const out = plugin.handleTool(ctx, structuredClone(state), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'read does not change data');
      assert.ok(output.get(name)({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'creelpass', version: {epoch: 1, revision: seq}}), 'Output schema: ' + name);
      state = out.data;
      return structuredClone(out.result);
    },
    // Core applies an event at its own time and rolls the clock back on failure.
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      assert.ok(Date.parse(event.at) >= Date.parse(ctx.virtual_now), 'events move forward');
      const previous = ctx.virtual_now;
      ctx.virtual_now = event.at;
      try {
        const out = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(state), structuredClone(event));
        validate(out);
        state = out;
        return structuredClone(state);
      } catch (e) { ctx.virtual_now = previous; throw e; }
    },
    buy(items) {
      this.call('creelpass.cart.set', {items});
      const quote = this.call('creelpass.purchases.quote').quote;
      return this.call('creelpass.purchases.checkout', {quote_id: quote.quote_id});
    }
  };
}
// Asserts that fn fails with `code` and leaves business data unchanged.
function refuses(f, fn, code) {
  const before = f.data;
  assert.throws(fn, e => { assert.equal(e.code, code, e.message); return true; });
  assert.deepEqual(f.data, before);
}
module.exports = {fixture, refuses};
