'use strict';
// App-only transaction simulator. Real permissions, persistence and MCP are
// checked by the public runtime; this harness keeps the same contract: input
// and output schemas, seed validation after every commit, read-only reads,
// rollback on failure, and a clock that never moves backwards.
const assert = require('node:assert/strict');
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

function fixture({logging = true, seed, binding, now} = {}) {
  let data = structuredClone(seed || require('../fixtures/minimal.json'));
  const logs = [];
  const ctx = {app_id:app, role:'agent', virtual_now:now || require('../fixtures/minimal.clock.json').initial_time,
    binding:structuredClone(binding || require('../fixtures/binding.json'))};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details:structuredClone(details)});
  function validate(value) {
    assert.ok(seedValid(value), 'Seed schema');
    plugin.validateSeed(ctx, value);
  }
  validate(data);
  let seq = 0;
  return {ctx, get data() { return structuredClone(data); }, get logs() { return structuredClone(logs); }, validate,
    // Infra's env.advance_time: no handler runs, only the clock moves.
    at(time) {
      assert.ok(Date.parse(time) >= Date.parse(ctx.virtual_now), 'Clock cannot move backwards');
      ctx.virtual_now = time;
    },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool');
      const full = tool.read_only ? args : {expected_version:{epoch:1, revision:seq}, request_id:'local-' + (++seq), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      const before = JSON.stringify(data);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data: ' + name);
      assert.ok(output.get(name)({...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:app, version:{epoch:1, revision:seq}}),
        'Output schema: ' + name);
      data = out.data;
      return structuredClone(out.result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) throw Object.assign(new Error('Clock cannot move backwards'), {code:'invalid_event'});
      const out = plugin.applyEvent({...ctx, role:'infra', virtual_now:event.at}, structuredClone(data), structuredClone(event));
      validate(out);
      data = out;
      ctx.virtual_now = event.at;
      return structuredClone(data);
    }
  };
}
module.exports = {fixture};
