'use strict';

// App-only test double for the Core host. It mirrors the Core behaviour the
// business checks rely on (observed-version checks, request/event idempotency,
// event time and rollback, read-only reads, Infra-only lifecycle tools) so the
// same acceptance checks can run without the public runtime. The real Core is
// exercised separately by examples/replay.cjs over stdio MCP.

const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const defaults = {data: require('../fixtures/minimal.json'), binding: require('../fixtures/binding.json'), virtual_now: require('../fixtures/clock.json').initial_time};

const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle', 'env.advance_time'];
const clone = x => JSON.parse(JSON.stringify(x));
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };

// Top-level argument checks (required, unknown keys, type, enum, pattern,
// integer bounds). Core validates the full JSON Schema; this keeps the
// harness from accepting arguments that Core would reject.
function checkArgs(tool, args) {
  const schema = tool.inputSchema, bad = () => fail('invalid_arguments', 'Arguments do not match inputSchema');
  for (const key of schema.required || []) if (args[key] === undefined) bad();
  for (const [key, value] of Object.entries(args)) {
    const p = schema.properties[key];
    if (!p) bad();
    if (p.enum && !p.enum.includes(value)) bad();
    if (p.type === 'string' && (typeof value !== 'string' || (p.pattern && !new RegExp(p.pattern).test(value)) ||
      (p.minLength !== undefined && value.length < p.minLength) || (p.maxLength !== undefined && value.length > p.maxLength))) bad();
    if (p.type === 'integer' && (!Number.isInteger(value) || (p.minimum !== undefined && value < p.minimum) || (p.maximum !== undefined && value > p.maximum))) bad();
    if (p.type === 'array' && (!Array.isArray(value) || (p.minItems !== undefined && value.length < p.minItems) || (p.maxItems !== undefined && value.length > p.maxItems))) bad();
    if (p.type === 'object' && (value === null || typeof value !== 'object' || Array.isArray(value))) bad();
  }
}

function createHarness(start = defaults) {
  let s = {
    epoch: 1, revision: 0, virtual_now: start.virtual_now, initial_virtual_now: start.virtual_now, binding: clone(start.binding),
    data: clone(start.data), initial_data: clone(start.data), receipts: {}, audit: []
  };
  const version = () => ({epoch: s.epoch, revision: s.revision});
  const ctx = role => ({app_id: 'tableround', run_id: 'harness', role, binding: s.binding, virtual_now: s.virtual_now});
  const checkVersion = v => {
    if (!v || v.epoch !== s.epoch || v.revision !== s.revision) fail('stale_version', 'The observed version is stale; read the current state before retrying.');
  };

  function execute(role, name, args = {}) {
    const before = version(), saved = clone(s);
    try {
      if (role === 'agent' && !tools.some(t => t.name === name)) fail('permission_denied', 'This operation is not allowed for the current identity or task.');
      if (role === 'infra' && !ADMIN.includes(name)) fail('permission_denied', 'This operation is not allowed for the current identity or task.');
      let result;
      if (name === 'env.snapshot') return {status: 'ok', snapshot: clone({...s, version: undefined}), app_id: 'tableround', version: version()};
      if (name === 'env.event_status') {
        const stored = s.receipts['event:' + args.event_id];
        return {status: 'ok', receipt: stored ? clone(stored.result) : null, app_id: 'tableround', version: version()};
      }
      if (name === 'env.advance_time') {
        const key = 'clock:' + args.request_id, fp = JSON.stringify({virtual_now: args.virtual_now});
        if (s.receipts[key]) {
          if (s.receipts[key].fingerprint !== fp) fail('idempotency_conflict', 'The same request_id cannot identify different clock targets.');
          return {...clone(s.receipts[key].result), duplicate: true};
        }
        checkVersion(args.expected_version);
        const target = Date.parse(args.virtual_now), current = Date.parse(s.virtual_now);
        if (target < current) fail('invalid_time', 'The App virtual clock cannot move backwards.');
        const previous = s.virtual_now;
        if (target > current) { s.virtual_now = args.virtual_now; s.revision++; }
        result = {status: 'committed', request_id: args.request_id, previous_virtual_now: previous, virtual_now: s.virtual_now, advanced: target > current};
        s.receipts[key] = {fingerprint: fp, result: {...result, app_id: 'tableround', version: version()}};
      } else if (name === 'env.reset') {
        checkVersion(args.expected_version);
        s = {...s, data: clone(s.initial_data), virtual_now: s.initial_virtual_now, epoch: s.epoch + 1, revision: 0, receipts: {}, audit: []};
        result = {status: 'ready', reset_scope: 'tableround'};
      } else if (name === 'env.validate_bundle') {
        plugin.validateSeed({...ctx('infra'), binding: args.binding || s.binding}, args.data);
        result = {status: 'ok'};
      } else if (name === 'env.load_seed') {
        checkVersion(args.expected_version);
        const binding = args.binding || s.binding;
        plugin.validateSeed({...ctx('infra'), binding}, args.data);
        s = {...s, binding: clone(binding), data: clone(args.data), initial_data: clone(args.data), virtual_now: args.virtual_now || s.virtual_now,
          epoch: s.epoch + 1, revision: 0, receipts: {}, audit: []};
        s.initial_virtual_now = s.virtual_now;
        result = {status: 'ready', loaded: plugin.objects(s.data).length};
      } else if (name === 'env.apply_event') {
        const e = args.event, key = 'event:' + e.event_id, fp = JSON.stringify({event: e});
        if (s.receipts[key]) {
          if (s.receipts[key].fingerprint !== fp) fail('idempotency_conflict', 'The same event ID cannot identify different content.');
          return {...clone(s.receipts[key].result), duplicate: true};
        }
        checkVersion(args.expected_version);
        if (Date.parse(e.at) < Date.parse(s.virtual_now)) fail('invalid_event', 'The App virtual clock cannot move backwards.');
        s.virtual_now = e.at;
        const data = plugin.applyEvent({...ctx('infra')}, clone(s.data), clone(e));
        plugin.validateSeed(ctx('infra'), data);
        s.data = data; s.revision++;
        result = {status: 'committed', event_id: e.event_id};
        s.receipts[key] = {fingerprint: fp, result: {...result, app_id: 'tableround', version: version()}};
      } else {
        const tool = tools.find(t => t.name === name);
        checkArgs(tool, args);
        const key = 'request:' + args.request_id, fp = JSON.stringify({name, args});
        if (!tool.read_only) {
          if (s.receipts[key]) {
            if (s.receipts[key].fingerprint !== fp) fail('idempotency_conflict', 'The same request_id cannot identify different requests.');
            return {...clone(s.receipts[key].result), duplicate: true};
          }
          checkVersion(args.expected_version);
        }
        const out = plugin.handleTool(ctx('agent'), clone(s.data), name, clone(args));
        if (tool.read_only && JSON.stringify(out.data) !== JSON.stringify(s.data)) fail('invalid_plugin_result', 'Read tool attempted a business mutation');
        plugin.validateSeed(ctx('agent'), out.data);
        s.data = out.data;
        if (!tool.read_only) s.revision++;
        result = {...out.result, status: tool.read_only ? 'ok' : 'committed'};
        if (!tool.read_only) s.receipts[key] = {fingerprint: fp, result: clone({...result, app_id: 'tableround', version: version()})};
      }
      s.audit.push({seq: s.audit.length + 1, actor: role, tool: name, decision: 'allow', before, after: version(), virtual_time: s.virtual_now,
        input: {request_id: args.request_id, event_id: args.event && args.event.event_id}});
      return clone({...result, app_id: 'tableround', version: version()});
    } catch (error) {
      if (!error.code) throw error;
      s = saved;
      s.audit.push({seq: s.audit.length + 1, actor: role, tool: name, decision: 'deny', reason: error.code, before, after: before, virtual_time: s.virtual_now,
        input: {request_id: args.request_id, event_id: args.event && args.event.event_id}});
      return {status: error.code, message: error.message, applied: false, version: before, ...(error.code === 'stale_version' ? {current_version: before} : {})};
    }
  }

  const connection = role => ({call: async (name, args) => execute(role, name, args), close: async () => {}});
  return {agent: connection('agent'), infra: connection('infra'), execute, state: () => s};
}

module.exports = {createHarness};
