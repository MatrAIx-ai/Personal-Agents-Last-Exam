'use strict';
// App-only transaction simulator for business tests. It mirrors what Core does
// around the plugin (versions, write receipts, read-only enforcement, schema
// checks, event rollback and the clock) without importing the runtime.
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));
const copy = x => structuredClone(x);

function open({seed = require('../fixtures/minimal.json'), clock, binding = require('../fixtures/binding.json')} = {}) {
  const state = {data: copy(seed), epoch: 1, revision: 0, now: clock || seed.seed_info.virtual_now, receipts: new Map(), logs: []};
  const ctx = () => ({app_id: 'ladlebox', run_id: 'test', role: 'agent', binding: copy(binding), virtual_now: state.now,
    log: (step, details) => state.logs.push({step, details})});
  function validate(data, code) {
    if (!seedValid(data)) throw Object.assign(Error('Data does not match the seed schema'), {code});
    plugin.validateSeed(ctx(), data);
  }
  validate(state.data, 'invalid_seed');
  let auto = 0;
  const version = () => ({epoch: state.epoch, revision: state.revision});
  const api = {
    get data() { return copy(state.data); },
    get version() { return version(); },
    get now() { return state.now; },
    get logs() { return copy(state.logs); },
    // Business call. Writes get a fresh request_id and the current version unless given.
    call(name, args = {}, {requestId, expectedVersion} = {}) {
      const tool = tools.find(t => t.name === 'ladlebox.' + name);
      assert.ok(tool, 'Unknown tool ' + name);
      const full = tool.read_only ? copy(args) : {...copy(args), expected_version: expectedVersion || version(), request_id: requestId || 'req-' + (++auto)};
      if (!input.get(tool.name)(full)) return {status: 'invalid_arguments', message: 'Arguments do not match inputSchema'};
      if (!tool.read_only) {
        const prior = state.receipts.get(full.request_id), fp = JSON.stringify({name: tool.name, args: full});
        if (prior) return prior.fp === fp ? {...copy(prior.result), duplicate: true} : {status: 'idempotency_conflict'};
        if (full.expected_version.epoch !== state.epoch || full.expected_version.revision !== state.revision) return {status: 'stale_version', version: version()};
      }
      const before = JSON.stringify(state.data);
      try {
        const out = plugin.handleTool(ctx(), copy(state.data), tool.name, copy(full));
        if (tool.read_only) assert.equal(JSON.stringify(out.data), before, 'Read tool changed data: ' + name);
        validate(out.data, 'invalid_plugin_result');
        if (!tool.read_only) { state.data = out.data; state.revision++; }
        const result = {...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: 'ladlebox', version: version()};
        assert.ok(output.get(tool.name)(result), 'Output schema: ' + name + ' ' + JSON.stringify(result).slice(0, 400));
        if (!tool.read_only) state.receipts.set(full.request_id, {fp: JSON.stringify({name: tool.name, args: full}), result: copy(result)});
        return result;
      } catch (e) {
        if (e.code === 'ERR_ASSERTION' || !e.code) throw e;
        return {status: e.code, message: e.message, applied: false, version: version()};
      }
    },
    ok(name, args, opts) {
      const r = api.call(name, args, opts);
      assert.ok(['ok', 'committed'].includes(r.status), `${name} failed: ${r.status} ${r.message || ''}`);
      return r;
    },
    // Infra event, rolled back as a whole on rejection.
    event(event) {
      if (!eventValid(event)) return {status: 'invalid_arguments'};
      const key = 'event:' + event.event_id, prior = state.receipts.get(key), fp = JSON.stringify(event);
      if (prior) return prior.fp === fp ? {...copy(prior.result), duplicate: true} : {status: 'idempotency_conflict'};
      if (Date.parse(event.at) < Date.parse(state.now)) return {status: 'invalid_event', message: 'Clock cannot move backwards.'};
      const saved = {data: state.data, now: state.now};
      try {
        state.now = event.at;
        const data = plugin.applyEvent({...ctx(), role: 'infra'}, copy(state.data), copy(event));
        validate(data, 'invalid_event');
        state.data = data; state.revision++;
        const result = {status: 'committed', event_id: event.event_id, version: version()};
        state.receipts.set(key, {fp, result});
        return copy(result);
      } catch (e) {
        state.data = saved.data; state.now = saved.now;
        if (!e.code) throw e;
        return {status: e.code, message: e.message, version: version()};
      }
    },
    advance(to) {
      assert.ok(Date.parse(to) >= Date.parse(state.now), 'Clock cannot move backwards');
      if (Date.parse(to) > Date.parse(state.now)) { state.now = to; state.revision++; }
      return version();
    },
    reset() { state.data = copy(seed); state.now = clock || seed.seed_info.virtual_now; state.epoch++; state.revision = 0; state.receipts.clear(); }
  };
  return api;
}
module.exports = {open, plugin, tools};
