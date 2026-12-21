'use strict';
// App-only transaction simulator. Real permissions, persistence and MCP are tested separately.
const assert = require('node:assert/strict');
const path = require('node:path');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const schemaDir = path.resolve(__dirname, '../schemas');
const seedValid = compile(require('../schemas/seed.schema.json'), schemaDir);
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, path.resolve(__dirname, '..'))]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, path.resolve(__dirname, '..'))]));
function fixture({ logging = true } = {}) {
  let data = structuredClone(require('../fixtures/minimal.json'));
  const logs = [];
  const ctx = {
    app_id: app, role: 'agent', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')),
  };
  if (logging) ctx.log = (step, details = {}) => logs.push({ step, details: structuredClone(details) });
  function validate(value) { assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(ctx, value); }
  validate(data);
  let seq = 0;
  return {
    ctx, get data() { return structuredClone(data); }, get logs() { return structuredClone(logs); },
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
module.exports = { fixture };
