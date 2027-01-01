'use strict';
// App-only transaction simulator (modelled on apps/contacts/tests/harness.cjs). Real permissions, persistence,
// idempotency and MCP are tested through Core in tests/mcp/ and by `npm run app:verify`.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');

const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const clock = require('../fixtures/clock.json').initial_time;

function deepFreeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of Object.values(x)) deepFreeze(v); }
  return x;
}
// A delivered seed (a path under seeds/), read once and deep-frozen. A fixture takes it without a copy and checks it the first
// time only, because nothing can have changed in it.
const files = new Map(), checked = new Map();
function delivered(file) {
  if (!files.has(file)) files.set(file, deepFreeze(JSON.parse(fs.readFileSync(path.join(root, 'seeds', file), 'utf8'))));
  return files.get(file);
}
// `frozenReads`: a read tool gets the data itself, deep-frozen, so that a change to it throws. Without it the tool gets a copy that
// is compared afterwards, which takes longer than the tool on a diary of two years.
function fixture({logging = true, seed = require('../fixtures/minimal.json'), binding = require('../fixtures/binding.json'), validateEachCall = true, frozenReads = false} = {}) {
  const known = frozenReads && [...files.values()].includes(seed);
  let data = known ? seed : structuredClone(seed);
  const logs = [];
  const ctx = {app_id: app, role: 'agent', virtual_now: clock, binding: structuredClone(binding)};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  function validate(value) {
    assert.ok(seedValid(value), 'Seed schema');
    plugin.validateSeed(ctx, value);
  }
  if (!known || checked.get(seed) !== binding) validate(data);
  if (known) checked.set(seed, binding);
  let seq = 0;
  return {
    ctx,
    get data() { return structuredClone(data); },
    // Runs fn and requires that it leaves the data as they were; frozen data cannot change, so it is enough that they are still the same.
    unchanged(fn, what) {
      const held = frozenReads ? deepFreeze(data) : data, before = frozenReads ? null : JSON.stringify(data);
      fn();
      assert.ok(frozenReads ? data === held : JSON.stringify(data) === before, what);
    },
    get logs() { return structuredClone(logs); },
    // Moves the virtual clock forward, as Infra's env.advance_time would.
    advance(instant) {
      assert.ok(Date.parse(instant) >= Date.parse(ctx.virtual_now), 'The clock cannot move backwards');
      ctx.virtual_now = instant;
    },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool');
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: 'local-' + (seq + 1), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const frozen = frozenReads && tool.read_only, before = frozen ? null : JSON.stringify(data);
      const out = plugin.handleTool(ctx, frozen ? deepFreeze(data) : structuredClone(data), name, structuredClone(full));
      if (validateEachCall || !tool.read_only) validate(out.data);
      if (tool.read_only) assert.ok(frozen ? out.data === data : JSON.stringify(out.data) === before, 'Read tools do not change data');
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

module.exports = {fixture, delivered, clock};
