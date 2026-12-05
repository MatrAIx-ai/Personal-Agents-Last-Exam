'use strict';
// App-only transaction simulator adapted from the shared personal-App harness. Like Core, it validates every input
// and every result against tools.json, re-validates the data after each call, hands handlers a frozen context and
// rejects a read that changes data. Real permissions, persistence, versions and MCP are exercised by the public
// runtime verifier (npm run app:verify from the checkout root).
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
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
  // Core's App revision: one step per committed write or event.
  let revision = 0, requests = 0;
  const events = new Map();
  return {
    ctx, get data() {return structuredClone(data);}, get logs() {return structuredClone(logs);}, get revision() {return revision;},
    get version() {return {epoch: 1, revision};},
    // A write uses the current version unless args name an expected_version, which Core checks like this one.
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool');
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision}, request_id: 'local-' + (++requests), ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      if (!tool.read_only && (full.expected_version.epoch !== 1 || full.expected_version.revision !== revision)) {
        throw Object.assign(new Error('The observed version is stale; read the current state before retrying.'), {code: 'stale_version'});
      }
      const before = JSON.stringify(data);
      const out = plugin.handleTool(frozen('agent'), structuredClone(data), name, structuredClone(full));
      validate(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read tools must not change data');
      else revision++;
      assert.ok(output.get(name)({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app,
        version: {epoch: 1, revision}}), 'Output schema: ' + name);
      data = out.data;
      return structuredClone(out.result);
    },
    // Like Core's env.advance_time: the clock moves forward and no App code runs, so no record is written.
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
