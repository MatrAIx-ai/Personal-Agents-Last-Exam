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

function fixture({ seed = bare(require('../fixtures/households/hh-01.json')), now = require('../fixtures/clock.json').initial_time, binding = require('../fixtures/binding.json') } = {}) {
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
// A household with only its hand-authored products and no generated history (dataset/households.generated.json),
// for tests that move the clock to any time in the dataset window or count exact objects. The full accounts are
// covered by tests/households.cases.cjs.
const HAND = require('../dataset/households.seed.json');
function bare(seed) {
  const s = structuredClone(seed), n = HAND.households.find(h => h.id === s.household_id).ownedProducts.length;
  s.products = s.products.filter(p => Number(p.product_id.slice(-2)) <= n);
  const ids = new Set(s.products.map(p => p.product_id));
  for (const k of ['watchlist', 'saved', 'reports', 'claims', 'subscriptions', 'outbox']) s[k] = [];
  // The set-up time alerts for the hand-authored products stay (with acknowledged_at cleared), as before.
  s.alerts = s.alerts.filter(a => a.kind === 'recall_match' && ids.has(a.product_id)).map(a => ({ ...a, acknowledged_at: null }));
  s.match_log = s.match_log.filter(m => ids.has(m.product_id));
  s.counters = {};
  return s;
}
module.exports = { fixture, bare };
