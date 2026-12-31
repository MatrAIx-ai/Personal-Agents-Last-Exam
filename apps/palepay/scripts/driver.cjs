'use strict';
// In-process driver for PalePay's hooks, shared by fixture/dataset builders and
// business tests. Mirrors Core's copy-in, schema check, validateSeed and rollback
// behavior without importing runtime/, keeping apps/palepay standalone.
const fs = require('node:fs');
const path = require('node:path');
const { compile } = require('../tests/schema-validator.cjs');
const plugin = require('../plugin.cjs');

const ROOT = path.resolve(__dirname, '..');
const APP = require('../app.json');
const TOOLS = new Map(require('../tools.json').map((t) => [t.name, t]));
const seedSchema = require('../schemas/seed.schema.json');
const eventSchema = require('../schemas/events.schema.json');
const seedValid = compile(seedSchema, path.join(ROOT, 'schemas'));
const eventValid = compile(eventSchema, path.join(ROOT, 'schemas'));
const inputs = new Map();
const outputs = new Map();
for (const t of TOOLS.values()) {
  inputs.set(t.name, compile(t.inputSchema, ROOT));
  outputs.set(t.name, compile(t.outputSchema, ROOT));
}

const copy = (v) => JSON.parse(JSON.stringify(v));
const DEFAULT_BINDING = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/binding.json'), 'utf8'));

class CallError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function explain(schema, value, at = '$') {
  if (compile(schema, ROOT)(value)) return null;
  if (schema.anyOf) return at + ': matches no anyOf branch';
  if (schema.oneOf) return at + ': does not match exactly one oneOf branch';
  if (schema.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of schema.required || []) if (!(k in value)) return at + '.' + k + ': missing';
    for (const [k, v] of Object.entries(value)) {
      const sub = (schema.properties || {})[k] || (typeof schema.additionalProperties === 'object' ? schema.additionalProperties : null);
      if (!sub) {
        if (schema.additionalProperties === false) return at + '.' + k + ': not allowed';
        continue;
      }
      const e = explain(sub, v, at + '.' + k);
      if (e) return e;
    }
  }
  if (schema.type === 'array' && Array.isArray(value) && schema.items) {
    for (let i = 0; i < value.length; i++) {
      const e = explain(schema.items, value[i], at + '[' + i + ']');
      if (e) return e;
    }
  }
  return at + ': ' + JSON.stringify(value).slice(0, 180) + ' failed schema';
}

function createDriver({ data, now, binding = DEFAULT_BINDING, check = true }) {
  let state = copy(data);
  let virtualNow = now;
  let revision = 0;
  let epoch = 1;
  const receipts = new Map();
  const events = new Map();

  const ctxFor = (role) => ({
    app_id: APP.app_id,
    run_id: 'local',
    role,
    binding: copy(binding),
    virtual_now: virtualNow,
    log: () => {},
  });

  function validate(value) {
    if (!seedValid(value)) throw new CallError('invalid_seed', 'Seed schema: ' + explain(seedSchema, value));
    plugin.validateSeed(ctxFor('infra'), value);
  }
  validate(state);

  function run(fn) {
    try {
      return fn();
    } catch (e) {
      if (e && e.code) throw new CallError(e.code, e.message);
      throw e;
    }
  }

  return {
    get data() { return copy(state); },
    get raw() { return state; },
    get now() { return virtualNow; },
    get revision() { return revision; },
    get version() { return { epoch, revision }; },
    advance(at) {
      if (Date.parse(at) < Date.parse(virtualNow)) throw new CallError('invalid_time', 'Clock cannot move backwards: ' + at);
      if (Date.parse(at) > Date.parse(virtualNow)) {
        virtualNow = at;
        revision++;
      }
    },
    call(name, args = {}, { request_id, expected_version } = {}) {
      const tool = TOOLS.get(name);
      if (!tool) throw new Error('Unknown tool ' + name);
      const full = tool.read_only
        ? copy(args)
        : {
            request_id: request_id || 'req-' + (revision + 1) + '-' + name.split('.').slice(1).join('-'),
            expected_version: expected_version || { epoch, revision },
            ...copy(args),
          };
      if (check && !inputs.get(name)(full)) {
        throw new CallError('invalid_arguments', 'Input schema for ' + name + ': ' + explain(tool.inputSchema, full));
      }
      if (!tool.read_only) {
        const fp = JSON.stringify({ name, args: full });
        if (receipts.has(full.request_id)) {
          const prior = receipts.get(full.request_id);
          if (prior.fingerprint !== fp) throw new CallError('idempotency_conflict', 'request_id reused with different arguments');
          return { ...copy(prior.result), duplicate: true };
        }
        if (full.expected_version.epoch !== epoch || full.expected_version.revision !== revision) {
          const err = new CallError('stale_version', 'Observed version is stale.');
          err.current_version = { epoch, revision };
          throw err;
        }
      }
      const before = JSON.stringify(state);
      const out = run(() => plugin.handleTool(ctxFor('agent'), copy(state), name, copy(full)));
      if (tool.read_only) {
        if (JSON.stringify(out.data) !== before || JSON.stringify(state) !== before) {
          throw new Error('Read tool ' + name + ' mutated data');
        }
      } else {
        validate(out.data);
      }
      const nextRev = tool.read_only ? revision : revision + 1;
      const result = {
        ...out.result,
        status: tool.read_only ? 'ok' : 'committed',
        app_id: APP.app_id,
        version: { epoch, revision: nextRev },
      };
      if (check && !outputs.get(name)(result)) {
        throw new Error('Output schema for ' + name + ': ' + explain(tool.outputSchema, result));
      }
      if (!tool.read_only) {
        state = out.data;
        revision = nextRev;
        receipts.set(full.request_id, { fingerprint: JSON.stringify({ name, args: full }), result: copy(result) });
      }
      return result;
    },
    event(ev, { expected_version } = {}) {
      if (check && !eventValid(ev)) {
        throw new CallError('invalid_arguments', 'Event schema failed for ' + ev.operation + ': ' + explain(eventSchema, ev));
      }
      const fp = JSON.stringify(ev);
      if (events.has(ev.event_id)) {
        const prior = events.get(ev.event_id);
        if (prior.fingerprint !== fp) throw new CallError('idempotency_conflict', 'Event ID reused with different content');
        return { ...copy(prior.result), duplicate: true };
      }
      const v = expected_version || { epoch, revision };
      if (v.epoch !== epoch || v.revision !== revision) {
        throw new CallError('stale_version', 'Observed version is stale.');
      }
      if (Date.parse(ev.at) < Date.parse(virtualNow)) {
        throw new CallError('invalid_event', 'Event timestamp precedes virtual_now.');
      }
      const prevNow = virtualNow;
      virtualNow = ev.at;
      let nextData;
      try {
        nextData = run(() => plugin.applyEvent(ctxFor('infra'), copy(state), copy(ev)));
        validate(nextData);
      } catch (e) {
        virtualNow = prevNow;
        throw e;
      }
      state = nextData;
      revision++;
      const result = { status: 'committed', event_id: ev.event_id, app_id: APP.app_id, version: { epoch, revision } };
      events.set(ev.event_id, { fingerprint: fp, result: copy(result) });
      return result;
    },
  };
}

module.exports = { createDriver, copy, CallError };
