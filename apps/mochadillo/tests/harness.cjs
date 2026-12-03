'use strict';
// App-only transaction simulator with Core's semantics: input and output schemas, expected_version, request_id replay
// (stored receipt, handler not run), reads that cannot change data, events that move the clock only when they commit,
// event_id replay, the seed schema and validateSeed on every resulting state, and a deep-frozen ctx. It requires nothing
// outside the package (app:verify runs the tests from a copy without runtime/); real MCP, permissions and persistence are
// checked by app:verify.
const assert = require('node:assert/strict');
const path = require('node:path');
const c = require('../src/common.cjs');
const root = path.resolve(__dirname, '..');
const T = (day, time) => c.iso(c.atLocal(day, time));
const refusal = (code, message) => Object.assign(new Error(message), {code});
const freeze = o => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {Object.freeze(o); for (const v of Object.values(o)) freeze(v);}
  return o;
};

let contracts = null;
function load() {
  if (!contracts) {
    const tools = require('../tools.json'), schemas = path.join(root, 'schemas');
    contracts = {plugin:require('../plugin.cjs'), app:require('../app.json').app_id, tools:new Map(tools.map(t => [t.name, t])),
      seed:c.compile(require('../schemas/seed.schema.json'), schemas), event:c.compile(require('../schemas/events.schema.json'), schemas),
      input:new Map(tools.map(t => [t.name, c.compile(t.inputSchema, root)])), output:new Map(tools.map(t => [t.name, c.compile(t.outputSchema, root)]))};
  }
  return contracts;
}

// fixture({patch, clock}): patch(data) edits a copy of fixtures/minimal.json (inline records for one test) before it is
// validated; clock defaults to fixtures/clock.json.
function fixture({patch = null, clock = require('../fixtures/clock.json').initial_time, logging = false} = {}) {
  const L = load(), binding = require('../fixtures/binding.json'), logs = [];
  let data = structuredClone(require('../fixtures/minimal.json')), now = clock;
  const ctx = (role = 'agent', at = now) => {
    const value = {app_id:L.app, run_id:'test', role, binding:structuredClone(binding), policy:{allow:[...L.tools.keys()], constraints:{}}, virtual_now:at};
    if (logging) value.log = (step, details = {}) => logs.push({step, details:structuredClone(details)});
    return freeze(value);
  };
  const validate = (value, at = now) => {
    if (!L.seed(value)) throw refusal('invalid_seed', 'Data does not match schemas/seed.schema.json');
    L.plugin.validateSeed(ctx('agent', at), value);
  };
  if (patch) patch(data);
  validate(data);
  const version = {epoch:1, revision:0}, receipts = new Map(), events = new Map();
  // Core reports a schema or validateSeed failure after a handler as invalid_event and commits nothing.
  const committed = value => {
    try {validate(value);} catch (e) {throw refusal('invalid_event', e.message);}
  };
  return {
    ctx, version,
    get data() {return structuredClone(data);},
    get now() {return now;},
    get logs() {return structuredClone(logs);},
    snapshot() {return {data:structuredClone(data), virtual_now:now, version:{...version}};},
    // Writes get expected_version and a fresh request_id unless the test passes them.
    call(name, args = {}) {
      const tool = L.tools.get(name);
      assert.ok(tool, 'Known tool ' + name);
      const full = tool.read_only ? args : {expected_version:{...version}, request_id:'req-' + (receipts.size + 1) + '-' + version.revision, ...args};
      if (!L.input.get(name)(full)) throw refusal('invalid_arguments', 'Arguments do not match the inputSchema of ' + name);
      if (!tool.read_only) {
        const fp = JSON.stringify({name, args:full}), prior = receipts.get(full.request_id);
        if (prior) {
          if (prior.fp !== fp) throw refusal('idempotency_conflict', 'The same request_id cannot identify different requests.');
          return {...structuredClone(prior.result), duplicate:true};
        }
        if (full.expected_version.epoch !== version.epoch || full.expected_version.revision !== version.revision) throw refusal('stale_version', 'The observed version is stale.');
      }
      const before = JSON.stringify(data), out = L.plugin.handleTool(ctx(), structuredClone(data), name, structuredClone(full));
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read changed data: ' + name);
      committed(out.data);
      if (!tool.read_only) version.revision++;
      const result = {...out.result, status:tool.read_only ? 'ok' : 'committed', app_id:L.app, version:{...version}};
      assert.ok(L.output.get(name)(result), 'Output schema: ' + name);
      data = out.data;
      if (!tool.read_only) receipts.set(full.request_id, {fp:JSON.stringify({name, args:full}), result:structuredClone(result)});
      return structuredClone(result);
    },
    // env.apply_event: schema, event_id replay, clock not backwards; the clock moves only when the event commits.
    event(ev) {
      if (!L.event(ev)) throw refusal('invalid_arguments', 'The event does not match schemas/events.schema.json');
      const fp = JSON.stringify(ev);
      if (events.has(ev.event_id)) {
        if (events.get(ev.event_id) !== fp) throw refusal('idempotency_conflict', 'The same event ID cannot identify different content.');
        return {duplicate:true};
      }
      if (Date.parse(ev.at) < Date.parse(now)) throw refusal('invalid_event', 'The App virtual clock cannot move backwards.');
      const previous = now;
      now = ev.at;
      try {
        const out = L.plugin.applyEvent(ctx('infra'), structuredClone(data), structuredClone(ev));
        committed(out);
        data = out;
        version.revision++;
        events.set(ev.event_id, fp);
        return structuredClone(data);
      } catch (e) {
        now = previous;
        throw e;
      }
    },
    // env.advance_time: the clock only (nothing fires), then validateSeed at the new clock as Core's next request runs it.
    advance(at) {
      assert.ok(Date.parse(at) >= Date.parse(now), 'The clock cannot move backwards');
      validate(data, at);
      now = at;
    }
  };
}
// fn must refuse with this code and leave data, clock and version unchanged.
function refused(f, code, fn) {
  const before = f.snapshot();
  assert.throws(fn, e => e.code === code, 'Expected ' + code);
  assert.deepEqual(f.snapshot(), before);
}

module.exports = {fixture, refused, T, load};
