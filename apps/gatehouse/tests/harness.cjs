'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const root = path.resolve(__dirname, '..');
const tools = require('../tools.json');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const inputs = new Map(tools.map(tool => [tool.name, compile(tool.inputSchema, root)]));
const outputs = new Map(tools.map(tool => [tool.name, compile(tool.outputSchema, root)]));

function fixture() {
  let data = structuredClone(require('../fixtures/minimal.json'));
  let revision = 0;
  const ctx = {
    app_id: 'gatehouse',
    role: 'agent',
    virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')),
    logs: [],
    log(step, details = {}) { this.logs.push({step, details: structuredClone(details)}); }
  };
  const infra = {...ctx, role: 'infra'};
  const validate = value => {
    assert.ok(seedValid(value), 'Seed schema');
    plugin.validateSeed(ctx, value);
  };
  validate(data);

  return {
    ctx,
    get data() { return structuredClone(data); },
    call(name, args = {}) {
      const tool = tools.find(item => item.name === name);
      assert.ok(tool, 'Known tool');
      const nextRevision = tool.read_only ? revision : revision + 1;
      const full = tool.read_only ? args : {
        ...args,
        expected_version: args.expected_version ?? {epoch: 1, revision},
        request_id: args.request_id ?? 'local-' + nextRevision
      };
      assert.ok(inputs.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      const working = structuredClone(data);
      const out = plugin.handleTool(ctx, working, name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Reads do not mutate state');
      else {
        data = out.data;
        revision = nextRevision;
      }
      const result = {
        ...out.result,
        status: tool.read_only ? 'ok' : 'committed',
        app_id: 'gatehouse',
        version: {epoch: 1, revision}
      };
      assert.ok(outputs.get(name)(result), 'Output schema: ' + name);
      return structuredClone(result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      const before = structuredClone(data);
      const working = structuredClone(data);
      const out = plugin.applyEvent(infra, working, structuredClone(event));
      validate(out);
      data = out;
      ctx.virtual_now = event.at;
      infra.virtual_now = event.at;
      return {before, after: structuredClone(data)};
    }
  };
}

module.exports = {fixture};
