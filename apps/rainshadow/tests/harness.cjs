'use strict';
// App-only, in-memory test context. It needs nothing outside this package. It calls the real
// business functions the way the host does: a working copy per write, the seed rules after
// every change, arguments, results and state checked against tools.json and the schemas, an
// event handled at its own time, and a clock that Infra can move without running App code.
// It is not a second Core: permissions, versions, idempotency, persistence, reset and the
// real env.advance_time are checked against the public runtime in tests/mcp.integration.cjs.
const path = require('node:path');
const { compile } = require('./schema-validator.cjs'); // vendored copy of the public validator
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');

const APP = require('../app.json').app_id;
const root = path.resolve(__dirname, '..'), schemaDir = path.join(root, 'schemas');
const readOnly = new Map(tools.map(t => [t.name, t.read_only]));
const schemas = {
  event: compile(require('../schemas/events.schema.json'), schemaDir),
  input: new Map(tools.map(t => [t.name, compile(t.inputSchema, root)])),
  output: new Map(tools.map(t => [t.name, compile(t.outputSchema, root)])),
};
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
// The state between two calls is frozen. A read gets it as it is, and a read that wrote to it would throw.
function frozen(value) {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); for (const k in value) frozen(value[k]); }
  return value;
}
// The seed schema, read as its lists without their records, and the records: one that passed before is not read again, its
// text being the key. So a call pays for what it changed, not for the whole state.
const SEED = require('../schemas/seed.schema.json'), LISTS = Object.entries(SEED.properties).filter(([, s]) => s.items);
const frame = compile({ ...SEED, properties: { ...SEED.properties, ...Object.fromEntries(LISTS.map(([k, s]) => [k, { ...s, items: {} }])) } }, schemaDir), records = LISTS.map(([k, s]) => [k, compile(s.items, schemaDir)]), passed = new Set();
let kept = 0;
function fits(state) {
  if (!frame(state)) return false;
  for (const [k, valid] of records) for (const x of state[k] ?? []) {
    const text = k + JSON.stringify(x); if (passed.has(text)) continue;
    if (!valid(x)) return false;
    if ((kept += text.length) > 2e7) { passed.clear(); kept = text.length; }
    passed.add(text);
  }
  return true;
}
// The rules of a state: its schema, unless `rulesOnly`, and the App's own check.
function check(context, state, rulesOnly = false) {
  if (!rulesOnly && !fits(state)) fail('schema_mismatch', 'State does not match schemas/seed.schema.json');
  plugin.validateSeed(context, state);
}
const contextOf = (now, binding) => ({ app_id: APP, run_id: 'unit', role: 'agent', virtual_now: now, binding: structuredClone(binding) });
// A seed at its clock, checked as it is when it is loaded.
const checkSeed = ({ seed, now, binding }) => check(contextOf(now, binding), seed);
const SMOKE = { seed: frozen(structuredClone(require('../fixtures/minimal.json'))), now: require('../fixtures/minimal.clock.json').initial_time, binding: require('../fixtures/binding.json') };
checkSeed(SMOKE);

// `deferStateSchema` is for long authoring-time replays (dev/build-fixture.cjs): the seed
// rules still run after every step, the state schema once the replay calls verify().
function fixture({ seed, now, binding, logging = false, deferStateSchema = false } = {}) {
  const logs = [], initial = seed === undefined ? SMOKE.seed : frozen(structuredClone(seed)), ctx = contextOf(now ?? SMOKE.now, binding ?? SMOKE.binding), loadedAt = ctx.virtual_now;
  let data = initial, text = null, requests = 0;
  const keep = state => { data = frozen(state); text = null; };
  if (logging) ctx.log = (step, details = {}) => logs.push({ step, details: structuredClone(details) });
  if (seed !== undefined || binding !== undefined) check(ctx, data);
  return {
    ctx,
    get now() { return ctx.virtual_now; },
    get data() { return structuredClone(data); },
    // The business data as one string: a cheap way to assert that nothing changed.
    get text() { return (text ??= JSON.stringify(data)); },
    // Full check of the current state, schema included.
    verify() { check(ctx, data); return true; },
    get logs() { return structuredClone(logs); },
    // Call a tool by its short name, for example call('places.save', { id }).
    call(name, args = {}) {
      const full = APP + '.' + name, write = readOnly.get(full) === false;
      if (!readOnly.has(full)) fail('unknown_tool', full);
      const input = write ? { request_id: 'unit-' + (++requests), ...args } : { ...args };
      if (!schemas.input.get(full)(write ? { expected_version: { epoch: 1, revision: 0 }, ...input } : input)) fail('invalid_arguments', 'Arguments do not match inputSchema of ' + full);
      const out = plugin.handleTool(ctx, write ? structuredClone(data) : data, full, structuredClone(input));
      // A read must return the state as it was: that state was checked when it was loaded or written.
      if (!write && out.data !== data && JSON.stringify(out.data) !== this.text) fail('invalid_plugin_result', 'Read tool ' + full + ' changed business data');
      if (write) check(ctx, out.data, deferStateSchema);
      if (!schemas.output.get(full)({ ...out.result, status: write ? 'committed' : 'ok', app_id: APP, version: { epoch: 1, revision: 0 } })) fail('schema_mismatch', 'Result of ' + full + ' does not match its outputSchema');
      if (write) keep(out.data);
      return structuredClone(out.result);
    },
    // Apply an event the way Infra does with env.apply_event: the handler and the checks
    // after it see the event's own time; a rejected event changes neither data nor clock.
    event(event) {
      if (!schemas.event(event)) fail('invalid_arguments', 'Event does not match schemas/events.schema.json');
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) fail('invalid_event', 'An event cannot move the App clock backwards');
      const during = { ...ctx, role: 'infra', virtual_now: event.at };
      const out = plugin.applyEvent(during, structuredClone(data), structuredClone(event));
      check(during, out, deferStateSchema);
      keep(out);
      ctx.virtual_now = event.at;
      return data;
    },
    // Move the clock the way Infra does with Core's env.advance_time: no App code runs and
    // business data stays as it is. An earlier time is refused, as Core refuses it.
    advance(at) {
      if (!(Date.parse(at) >= Date.parse(ctx.virtual_now))) fail('invalid_time', 'The App virtual clock cannot move backwards');
      if (Date.parse(at) > Date.parse(ctx.virtual_now)) ctx.virtual_now = at;
      return ctx.virtual_now;
    },
    // The parts of an Infra snapshot that infra/sender.cjs reads.
    snapshot() {
      return { app_id: APP, epoch: 1, virtual_now: ctx.virtual_now, initial_virtual_now: loadedAt, data: structuredClone(data), initial_data: structuredClone(initial) };
    },
  };
}

module.exports = { fixture, checkSeed, plugin };
