'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');

const APP = require('../app.json').app_id;
const TEST_CLOCK = '2026-12-04T11:30:00-05:00';
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const byName = new Map(tools.map(t => [t.name, t]));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));

const LISTS = ['restaurants', 'dishes', 'orders', 'notices'];
const plain = value => [Object.prototype, null].includes(Object.getPrototypeOf(value));
function copy(value) {
  if (value === null || typeof value !== 'object') return ['function', 'symbol'].includes(typeof value) ? structuredClone(value) : value;
  if (Array.isArray(value)) return Array.from(value, copy);
  if (!plain(value) || Object.hasOwn(value, '__proto__')) return structuredClone(value);
  const out = {};
  for (const key of Object.keys(value)) out[key] = copy(value[key]);
  return out;
}
function equal(a, b) {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a), others = Object.keys(b);
  return Object.getPrototypeOf(a) === Object.getPrototypeOf(b) && keys.length === others.length && (!Array.isArray(a) || a.length === b.length) && keys.every((key, i) => key === others[i] && equal(a[key], b[key]));
}

const follow = (next, before, changed) => Object.fromEntries(Object.entries(next).map(([key, value]) => {
  if (!LISTS.includes(key)) return [key, copy(value)];
  const fresh = new Set(changed[key]);
  return [key, value.map((row, i) => fresh.has(row) ? copy(row) : before[key][i])];
}));

function fixture({ seed, now, binding } = {}) {
  let data = copy(seed ?? require('../fixtures/minimal.json')), spare = null;
  const ctx = {
    app_id: APP, run_id: 'unit', role: 'agent',
    virtual_now: now ?? (seed ? TEST_CLOCK : require('../fixtures/clock.json').initial_time),
    binding: structuredClone(binding ?? require('../fixtures/binding.json')),
  };
  let revision = 0, requests = 0;
  const check = (candidate, valid) => {
    const parts = { ...candidate };
    if (valid) for (const key of LISTS) if (Array.isArray(candidate[key])) parts[key] = candidate[key].filter((row, i) => !equal(row, valid[key][i]));
    assert.ok(seedValid(parts), 'seed schema');
    plugin.validateSeed(ctx, candidate);
    return parts;
  };
  check(data);
  const attempt = fn => {
    try { return fn(); } catch (e) {
      if (e && e.code && !(e instanceof assert.AssertionError)) return { status: e.code, message: e.message };
      throw e;
    }
  };
  const lend = run => {
    const lent = spare ?? copy(data);
    spare = null;
    try { return run(lent); } catch (e) { if (e && e.code && equal(lent, data)) spare = lent; throw e; }
  };
  const commit = next => { spare = follow(next, data, check(next, data)); data = next; revision++; };
  return {
    ctx,
    data: () => copy(data),
    setNow(iso) { ctx.virtual_now = iso; },
    advance(minutes) { ctx.virtual_now = new Date(Date.parse(ctx.virtual_now) + minutes * 60000).toISOString(); },
    callRaw(name, args) {
      return attempt(() => plugin.handleTool(ctx, copy(data), name, structuredClone(args)).result);
    },
    call(name, args = {}) {
      const tool = byName.get(name);
      assert.ok(tool, 'known tool ' + name);
      const full = tool.read_only ? args : { request_id: 'unit-' + (++requests), expected_version: { epoch: 1, revision }, ...args };
      if (!input.get(name)(full)) return { status: 'invalid_arguments', message: 'input schema' };
      return attempt(() => lend(state => {
        const out = plugin.handleTool(ctx, state, name, structuredClone(full));
        const result = copy({ ...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: APP, version: { epoch: 1, revision: tool.read_only ? revision : revision + 1 } });
        assert.ok(output.get(name)(result), 'output schema: ' + name);
        if (!tool.read_only) commit(out.data);
        else { assert.ok(equal(out.data, data), 'read changed data: ' + name); if (out.data === state) spare = state; }
        return result;
      }));
    },
    event(envelope) {
      assert.ok(eventValid(envelope), 'event schema');
      const saved = ctx.virtual_now;
      ctx.virtual_now = envelope.at;
      return attempt(() => {
        try {
          return lend(state => { commit(plugin.applyEvent({ ...ctx, role: 'infra' }, state, structuredClone(envelope))); return { status: 'committed', event_id: envelope.event_id }; });
        } catch (e) { ctx.virtual_now = saved; throw e; }
      });
    },
  };
}
module.exports = { fixture, TEST_CLOCK };
