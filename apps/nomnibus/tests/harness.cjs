'use strict';
// App-only transaction simulator with Core's write semantics: input and output schemas, expected_version, request_id replay
// (stored receipt, handler not run), reads that cannot mutate, events that move the clock only when they commit, a frozen ctx,
// and validateSeed on every resulting state. Real MCP and permissions run in app:verify. There are no assets.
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
// Chicago local time with the right offset: T('2026-12-02', '09:00') is the fixture clock (CST, -06:00).
const T = (day, time) => require('../src/common.cjs').isoLocal(require('../src/common.cjs').toInstant(day, time));
const freeze = o => {if (o && typeof o === 'object') {Object.freeze(o); for (const v of Object.values(o)) freeze(v);} return o;};

// fixture({patch, clock}): patch(data) edits a copy of fixtures/minimal.json (inline records for one test); clock replaces the
// fixture clock 2026-12-02T09:00:00-06:00 (registry.json initial_time).
function fixture({patch = null, clock = require('../registry.json').initial_time, logging = false} = {}) {
  let data = structuredClone(require('../fixtures/minimal.json'));
  let now = clock;
  const logs = [], binding = require('../fixtures/binding.json'), policy = require('../fixtures/policies.json').sandbox;
  const context = role => {
    const ctx = freeze({app_id:app, run_id:'harness', role, binding:structuredClone(binding), policy:structuredClone(policy), virtual_now:now});
    return logging ? Object.freeze({...ctx, log:(step, details = {}) => logs.push({step, details:structuredClone(details)})}) : ctx;
  };
  if (patch) patch(data);
  const validate = value => {assert.ok(seedValid(value), 'Seed schema'); plugin.validateSeed(context('agent'), value);};
  validate(data);
  const version = {epoch:1, revision:0}, receipts = new Map();
  return {
    version,
    get data() {return structuredClone(data);},
    get logs() {return structuredClone(logs);},
    get now() {return now;},
    // Writes get expected_version and a fresh request_id unless the test passes them.
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Known tool ' + name);
      const full = tool.read_only ? args : {expected_version:{...version}, request_id:'req-' + (receipts.size + 1) + '-' + version.revision, ...args};
      assert.ok(input.get(name)(full), 'Input schema: ' + name);
      if (!tool.read_only) {
        const fp = JSON.stringify({name, args:full}), prior = receipts.get(full.request_id);
        if (prior) {
          if (prior.fp !== fp) throw Object.assign(Error('The same request_id cannot identify different requests.'), {code:'idempotency_conflict'});
          return {...structuredClone(prior.result), duplicate:true};
        }
        if (full.expected_version.epoch !== version.epoch || full.expected_version.revision !== version.revision) throw Object.assign(Error('The observed version is stale.'), {code:'stale_version'});
      }
      const before = JSON.stringify(data);
      const out = plugin.handleTool(context('agent'), structuredClone(data), name, structuredClone(full));
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data');
      validate(out.data);
      if (!tool.read_only) version.revision++;
      const result = {...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:app, version:{...version}};
      assert.ok(output.get(name)(result), 'Output schema: ' + name);
      data = out.data;
      if (!tool.read_only) receipts.set(full.request_id, {fp:JSON.stringify({name, args:full}), result});
      return structuredClone(result);
    },
    // env.apply_event: the clock moves to event.at only when the event commits.
    event(event) {
      assert.ok(eventValid(event), 'Event schema: ' + event.event_id);
      assert.ok(Date.parse(event.at) >= Date.parse(now), 'Event time precedes the run clock');
      const previous = now;
      now = event.at;
      try {
        const out = plugin.applyEvent(context('infra'), structuredClone(data), structuredClone(event));
        validate(out);
        data = out; version.revision++;
        return structuredClone(data);
      } catch (e) {now = previous; throw e;}
    },
    // env.advance_time: moves the clock only; nothing fires.
    advance(at) {
      assert.ok(Date.parse(at) >= Date.parse(now), 'The clock cannot move backwards');
      now = at;
    }
  };
}
// Assert fn throws a business error with this code and leaves data and clock unchanged.
function refused(f, code, fn) {
  const before = f.data, clock = f.now;
  assert.throws(fn, e => e.code === code, 'Expected ' + code);
  assert.deepEqual(f.data, before);
  assert.equal(f.now, clock);
}
module.exports = {fixture, refused, T};
