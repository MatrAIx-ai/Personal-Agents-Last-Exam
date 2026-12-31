'use strict';
// App-only transaction simulator. Real permissions, persistence and MCP are checked by the public verifier.
// Mirrors the Core rules that matter for business tests: schema checks on input, output and data,
// version-stamped writes, request_id idempotency, rollback of a failed call, and read-only reads.
const assert = require('node:assert/strict');
const path = require('node:path');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));

function fixture({ seed = require('../fixtures/users/lf-user-review.json'), now, binding = require('../fixtures/binding.json') } = {}) {
  now = now || seed.seed_clock;
  let data = structuredClone(seed);
  const ctx = { app_id: app, role: 'agent', virtual_now: now, binding: structuredClone(binding) };
  const validate = value => { assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(ctx, value); };
  validate(data);
  let revision = 0;
  const receipts = new Map();
  return {
    ctx,
    get data() { return structuredClone(data); },
    get revision() { return revision; },
    at(time) { ctx.virtual_now = time; },
    // Returns the result object; a business refusal is returned as {status: code, message} with data unchanged.
    call(name, args = {}, { version } = {}) {
      args = JSON.parse(JSON.stringify(args)); // as on the MCP wire: undefined fields are dropped
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool: ' + name);
      const full = tool.read_only ? args : { expected_version: { epoch: 1, revision: version ?? revision }, request_id: 'local-' + (revision + 1), ...args };
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      if (!tool.read_only) {
        const prior = receipts.get(full.request_id);
        if (prior) { if (prior.fp !== JSON.stringify({ name, args: full })) return { status: 'idempotency_conflict' }; return { ...structuredClone(prior.result), duplicate: true }; }
        if (full.expected_version.revision !== revision) return { status: 'stale_version' };
      }
      const before = JSON.stringify(data);
      let out;
      try { out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full)); }
      catch (e) { if (!e.code) throw e; assert.equal(JSON.stringify(data), before); return { status: e.code, message: e.message }; }
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data: ' + name);
      else revision++;
      const result = { ...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app, version: { epoch: 1, revision } };
      assert.ok(output.get(name)(result), 'Output schema: ' + name);
      data = out.data;
      if (!tool.read_only) receipts.set(full.request_id, { fp: JSON.stringify({ name, args: full }), result });
      return structuredClone(result);
    },
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) return { status: 'invalid_event', message: 'The App virtual clock cannot move backwards.' };
      const previous = ctx.virtual_now;
      ctx.virtual_now = event.at;
      try {
        const out = plugin.applyEvent({ ...ctx, role: 'infra' }, structuredClone(data), structuredClone(event));
        validate(out);
        data = out; revision++;
        return { status: 'committed' };
      } catch (e) { ctx.virtual_now = previous; if (!e.code) throw e; return { status: e.code, message: e.message }; }
    }
  };
}
module.exports = { fixture };
