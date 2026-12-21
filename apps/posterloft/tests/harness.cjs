'use strict';
// App-only transaction simulator: schemas, the plugin and nothing else. Core's permissions,
// persistence, versions and MCP are exercised separately in tests/runtime.integration.cjs.
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');

const pkg = path.resolve(__dirname, '..');
const schemaDir = path.join(pkg, 'schemas');
const seedValid = compile(require('../schemas/seed.schema.json'), schemaDir);
const eventValid = compile(require('../schemas/events.schema.json'), schemaDir);
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, pkg)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, pkg)]));

// seed and binding: optional replacements for the fixtures; now: optional starting clock.
function fixture({seed, binding, now, logging = true} = {}) {
  let data = structuredClone(seed || require('../fixtures/minimal.json'));
  const logs = [];
  const ctx = {app_id: app, role: 'agent', virtual_now: now || require('../fixtures/clock.json').initial_time,
    binding: structuredClone(binding || require('../fixtures/binding.json'))};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  function validate(value) { assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(ctx, value); }
  validate(data);
  let seq = 0;
  return {
    ctx,
    get data() { return structuredClone(data); },
    get logs() { return structuredClone(logs); },
    // Moves the App clock forward the way env.advance_time does: no handler runs.
    advance(iso) { assert.ok(Date.parse(iso) >= Date.parse(ctx.virtual_now), 'Clock cannot move backwards'); ctx.virtual_now = iso; },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool: ' + name);
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: 'local-' + (seq + 1), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data: ' + name);
      else seq += 1;
      const envelope = {...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app, version: {epoch: 1, revision: seq}};
      assert.ok(output.get(name)(envelope), 'Output schema: ' + name);
      data = out.data;
      return structuredClone(out.result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      assert.ok(Date.parse(event.at) >= Date.parse(ctx.virtual_now), 'Event precedes the clock');
      const out = plugin.applyEvent({...ctx, role: 'infra', virtual_now: event.at}, structuredClone(data), structuredClone(event));
      validate(out);
      data = out;
      ctx.virtual_now = event.at;
      return structuredClone(data);
    },
  };
}
// Runs fn, expects an App error with this code, and checks that nothing was written.
function refused(f, fn, code) {
  const before = f.data;
  assert.throws(fn, error => { assert.equal(error.code, code, `${error.code}: ${error.message}`); return true; });
  assert.deepEqual(f.data, before);
}
module.exports = {fixture, refused};
