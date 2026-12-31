'use strict';
// App-only transaction simulator (modelled on apps/contacts/tests/harness.cjs). Real permissions, persistence,
// idempotency, versions and MCP are tested through Core in tests/mcp/ and by `npm run app:verify`.
//
// By default a fixture runs on tests/fixtures/: four cities of invented clinicians and one household. No run can load that
// catalog; `packaged: true` uses the package catalog (data/catalog/) and fixtures/minimal.json, as a run does.
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');

const packageData = require('../src/data.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const clock = require('../fixtures/clock.json').initial_time;
const TEST_CATALOG = path.join(__dirname, 'fixtures', 'catalog');

function fixture({logging = true, packaged = false, catalog = packaged ? null : TEST_CATALOG, seed = null, now = clock, validateEachCall = true,
  binding = require('../fixtures/binding.json')} = {}) {
  let data = structuredClone(seed || (packaged ? require('../fixtures/minimal.json') : require('./fixtures/household.json')));
  const logs = [];
  const ctx = {app_id: app, role: 'agent', virtual_now: now, binding: structuredClone(binding)};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  function validate(value) {
    packageData.useCatalog(catalog);
    assert.ok(seedValid(value), 'Seed schema');
    plugin.validateSeed(ctx, value);
  }
  validate(data);
  let seq = 0;
  return {
    ctx,
    get data() { return structuredClone(data); },
    get logs() { return structuredClone(logs); },
    // Moves the virtual clock forward, as Infra's env.advance_time would.
    advance(instant) {
      assert.ok(Date.parse(instant) >= Date.parse(ctx.virtual_now), 'The clock cannot move backwards');
      ctx.virtual_now = instant;
    },
    minutes(n) { this.advance(new Date(Date.parse(ctx.virtual_now) + n * 60000).toISOString()); },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool ' + name);
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: 'local-' + (seq + 1), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      packageData.useCatalog(catalog);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      if (validateEachCall || !tool.read_only) validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read tools do not change data');
      assert.ok(output.get(name)({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app,
        version: {epoch: 1, revision: tool.read_only ? seq : seq + 1}}), 'Output schema: ' + name);
      if (!tool.read_only) seq++;
      data = out.data;
      return structuredClone(out.result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      assert.ok(Date.parse(event.at) >= Date.parse(ctx.virtual_now), 'The App virtual clock cannot move backwards');
      const previous = ctx.virtual_now;
      packageData.useCatalog(catalog);
      ctx.virtual_now = event.at;   // Core applies an event at its own time
      try {
        const out = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(data), structuredClone(event));
        validate(out);
        data = out;
      } catch (e) { ctx.virtual_now = previous; throw e; }
      return structuredClone(data);
    }
  };
}

module.exports = {fixture, clock, TEST_CATALOG, tools, plugin, compile, root};
