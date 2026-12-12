'use strict';
// App-only transaction simulator adapted from the shared personal-App harness. Like Core, it validates every input
// and every result against tools.json, re-validates the data after each call, hands handlers a frozen context and
// rejects a read that changes data. Real permissions, persistence, versions and MCP are exercised by the public
// runtime verifier (npm run app:verify from the checkout root).
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const {expand} = require('../src/compact.cjs');
const app = require('../app.json').app_id;
const tools = require('../tools.json');
const schemaDir = path.resolve(__dirname, '../schemas');
const seedValid = compile(require('../schemas/seed.schema.json'), schemaDir);
const eventValid = compile(require('../schemas/events.schema.json'), schemaDir);
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, path.resolve(__dirname, '..'))]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, path.resolve(__dirname, '..'))]));
const freeze = o => {if (o && typeof o === 'object') {Object.freeze(o); for (const v of Object.values(o)) freeze(v);} return o;};

function fixture({logging = true, seed = require('../fixtures/minimal.json'), binding = require('../fixtures/binding.json'),
  virtual_now = require('../fixtures/clock.json').initial_time} = {}) {
  let data = structuredClone(seed);
  const logs = [];
  const ctx = {app_id: app, role: 'agent', virtual_now, binding: structuredClone(binding)};
  if (logging) ctx.log = (step, details = {}) => logs.push({step, details: structuredClone(details)});
  const frozen = role => {const {log, ...rest} = ctx, out = structuredClone({...rest, role}); if (log) out.log = log; return freeze(out);};
  function validate(value) {assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(frozen('agent'), value);}
  validate(data);
  // Core's App version: the revision steps once per committed write, event or clock move; reset starts a new epoch.
  let epoch = 1, revision = 0, requests = 0;
  const events = new Map(), receipts = new Map(), initial = {data: structuredClone(seed), virtual_now};
  return {
    // Tests read the full form (src/compact.cjs); Core stores what the App hands back.
    ctx, get data() {return expand(structuredClone(data));}, get logs() {return structuredClone(logs);}, get revision() {return revision;},
    get version() {return {epoch, revision};},
    // A write uses the current version unless args name an expected_version, which Core checks like this one. As in
    // Core, a committed request_id returns its stored receipt marked duplicate (with no second effect), and the same
    // request_id with different input is idempotency_conflict; a failed write stores no receipt.
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool');
      const full = tool.read_only ? args : {expected_version: {epoch, revision}, request_id: 'local-' + (++requests), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      if (!tool.read_only) {
        const prior = receipts.get(full.request_id), fingerprint = JSON.stringify({name, args: full});
        if (prior) {
          if (prior.fingerprint !== fingerprint) throw Object.assign(new Error('The same request_id cannot identify different requests.'), {code: 'idempotency_conflict'});
          return {...structuredClone(prior.result), duplicate: true};
        }
        if (full.expected_version.epoch !== epoch || full.expected_version.revision !== revision) {
          throw Object.assign(new Error('The observed version is stale; read the current state before retrying.'), {code: 'stale_version'});
        }
      }
      const before = JSON.stringify(data);
      const out = plugin.handleTool(frozen('agent'), structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read tools must not change data');
      else revision++;
      assert.ok(output.get(name)({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app,
        version: {epoch, revision}}), 'Output schema: ' + name);
      data = out.data;
      if (!tool.read_only) receipts.set(full.request_id, {fingerprint: JSON.stringify({name, args: full}), result: structuredClone(out.result)});
      return structuredClone(out.result);
    },
    // Like Core's env.reset: the loaded seed and clock come back, with a new epoch and no stored receipts.
    reset() {
      data = structuredClone(initial.data); ctx.virtual_now = initial.virtual_now; epoch++; revision = 0;
      events.clear(); receipts.clear();
    },
    // Like Core's env.advance_time: the clock moves forward only, a later instant raises the revision, and no App code
    // runs, so nothing is written.
    advance(virtual_now) {
      if (Date.parse(virtual_now) < Date.parse(ctx.virtual_now)) throw Object.assign(new Error('The App virtual clock cannot move backwards.'), {code: 'invalid_time'});
      if (Date.parse(virtual_now) > Date.parse(ctx.virtual_now)) {ctx.virtual_now = virtual_now; revision++;}
    },
    // Like Core's env.apply_event: a committed event_id is answered from its receipt before the clock is checked
    // (the same content changes nothing; different content is idempotency_conflict), and a failed event stores no
    // receipt. Handlers and validation observe the event time; a failure rolls the clock back.
    event(event) {
      assert.ok(eventValid(event), 'Event schema');
      const fingerprint = JSON.stringify(event), prior = events.get(event.event_id);
      if (prior !== undefined) {
        if (prior !== fingerprint) throw Object.assign(new Error('The same event ID cannot identify different content.'), {code: 'idempotency_conflict'});
        return {status: 'committed', event_id: event.event_id, duplicate: true};
      }
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) throw Object.assign(new Error('The App virtual clock cannot move backwards.'), {code: 'invalid_event'});
      const previous = ctx.virtual_now;
      ctx.virtual_now = event.at;
      try {
        const out = plugin.applyEvent(frozen('infra'), structuredClone(data), structuredClone(event));
        validate(out);
        data = out;
        revision++;
      } catch (error) {ctx.virtual_now = previous; throw error;}
      events.set(event.event_id, fingerprint);
      return {status: 'committed', event_id: event.event_id};
    },
  };
}
module.exports = {fixture, seedValid, eventValid};
