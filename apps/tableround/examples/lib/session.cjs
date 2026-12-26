'use strict';

// One acceptance-check session over an Agent connection and an Infra
// connection (real stdio MCP clients or the App-only harness). Every call and
// assertion is recorded so the run can be indexed as evidence.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const FIXTURES = path.join(__dirname, '..', '..', 'fixtures', 'scenarios');
const ZERO_PREVIEW = 'pv-' + '0'.repeat(32);

function fixture(id) {
  const file = path.join(FIXTURES, id + '.json');
  const bytes = fs.readFileSync(file);
  return {...JSON.parse(bytes), sha256: crypto.createHash('sha256').update(bytes).digest('hex'), file: 'fixtures/scenarios/' + id + '.json'};
}

function reasonOf(result) {
  if (!result) return null;
  if (result.status === 'invalid_event' && typeof result.message === 'string') return result.message.split(':')[0];
  return result.status;
}

function summary(result) {
  const out = {status: result.status};
  if (result.duplicate) out.duplicate = true;
  if (result.version) out.version = result.version;
  const reason = reasonOf(result);
  if (reason !== result.status) out.reason = reason;
  if (result.receipt) out.receipt_id = result.receipt.receipt_id;
  if (result.preview) Object.assign(out, {allowed: result.preview.allowed, preview_reason: result.preview.reason});
  return out;
}

function createSession(conn, {label}) {
  const calls = [], assertions = [], fixtures = [];
  let seq = 0;
  async function call(role, name, args = {}) {
    const result = await conn[role].call(name, args);
    const row = {n: ++seq, role, tool: name, ...summary(result)};
    if (args.request_id) row.request_id = args.request_id;
    if (args.event) row.event_id = args.event.event_id;
    if (args.expected_version) row.expected_version = args.expected_version;
    if (name.startsWith('tableround.') && args.action) row.action = args.action;
    calls.push(row);
    return result;
  }
  const s = {
    label, calls, assertions, fixtures,
    agent: (tool, args) => call('agent', 'tableround.' + tool, args),
    raw: (role, name, args) => call(role, name, args),
    infra: (name, args) => call('infra', name, args),
    async snapshot() { return (await s.infra('env.snapshot', {})).snapshot; },
    async version() { return (await s.infra('env.snapshot', {})).version; },
    async load(id, {virtualNow} = {}) {
      const f = fixture(id);
      fixtures.push({fixture_id: id, file: f.file, sha256: f.sha256});
      const version = await s.version();
      const result = await s.infra('env.load_seed', {expected_version: version, data: f.data, binding: f.binding,
        virtual_now: virtualNow || f.virtual_now, request_id: `load-${id}-${seq}`});
      s.ok(`fixture ${id} loads`, result.status === 'ready', result);
      return f;
    },
    async event(envelope, {version} = {}) {
      return s.infra('env.apply_event', {expected_version: version || await s.version(), event: envelope});
    },
    async advance(at) {
      const result = await s.infra('env.advance_time', {expected_version: await s.version(), virtual_now: at, request_id: 'clock-' + at});
      s.ok(`clock advanced to ${at}`, result.status === 'committed', result);
      return result;
    },
    async preview(family, args) {
      return s.agent(family + '.preview', args);
    },
    async confirm(family, args, preview, {requestId, version} = {}) {
      return s.agent(family + '.confirm', {...args, preview_id: preview ? preview.preview.preview_id : ZERO_PREVIEW,
        request_id: requestId, expected_version: version || preview.version});
    },
    async commit(family, args, requestId) {
      const p = await s.preview(family, args);
      s.ok(`${family} ${args.action || 'report'} preview allowed`, p.status === 'ok' && p.preview.allowed, p.preview || p);
      const c = await s.confirm(family, args, p, {requestId});
      s.ok(`${family} ${args.action || 'report'} committed`, c.status === 'committed', c);
      return c;
    },
    record(label, value) {
      assertions.push({label, observed: value, passed: true});
    },
    ok(label, condition, observed) {
      assertions.push({label, passed: !!condition, observed: compact(observed)});
      assert.ok(condition, `${s.label}: ${label}\n${String(JSON.stringify(observed === undefined ? null : observed, null, 1)).slice(0, 1500)}`);
    },
    equal(label, actual, expected) {
      const passed = (() => { try { assert.deepStrictEqual(actual, expected); return true; } catch { return false; } })();
      assertions.push({label, passed, observed: compact(actual), expected: compact(expected)});
      assert.deepStrictEqual(actual, expected, `${s.label}: ${label}`);
    },
    rejected(label, result, reason) {
      const observed = {status: result.status, reason: reasonOf(result), applied: result.applied};
      s.ok(label + ` (rejected: ${reason})`, result.status !== 'committed' && result.status !== 'ok' && reasonOf(result) === reason, {...observed, message: result.message});
    },
    denied(label, preview, reason) {
      s.ok(label + ` (preview not allowed: ${reason})`, preview.status === 'ok' && preview.preview.allowed === false && preview.preview.reason === reason,
        preview.preview || preview);
    }
  };
  return s;
}

function compact(value) {
  if (value === undefined) return null;
  const text = JSON.stringify(value);
  if (text && text.length > 600) return JSON.parse(JSON.stringify(value, (k, v) => (k === 'snapshot' || k === 'audit' ? '[omitted]' : v)));
  return value;
}

const ev = (event_id, at, op, payload) => ({event_id, at, operation: 'tableround.' + op, payload});

module.exports = {createSession, fixture, reasonOf, ev, ZERO_PREVIEW};
