'use strict';
const assert = require('node:assert/strict'),
  path = require('node:path');
const plugin = require('../plugin.cjs'),
  { compile } = require('./schema-validator.cjs');
const dir = path.join(__dirname, '..'),
  schemas = path.join(dir, 'schemas');
const tools = require('../tools.json').map((t) => ({
  ...t,
  input: compile(t.inputSchema, dir),
  output: compile(t.outputSchema, dir),
}));
const seed = compile(require('../schemas/seed.schema.json'), schemas),
  eventValid = compile(require('../schemas/events.schema.json'), schemas);
const copy = structuredClone;
function fixture(edit = () => {}) {
  const ctx = {
    app_id: 'patentdesk',
    binding: copy(require('../fixtures/binding.json')),
    virtual_now: require('../fixtures/clock.json').initial_time,
  };
  const baseline = copy(require('../fixtures/minimal.json'));
  edit(baseline);
  let data = copy(baseline),
    epoch = 1,
    revision = 0,
    serial = 0;
  const version = () => ({ epoch, revision }),
    receipts = new Map();
  function validate(value) {
    assert.ok(seed(value), 'Invalid seed schema');
    plugin.validateSeed(ctx, value);
  }
  validate(data);
  function mutate(id, input, expected, fn) {
    const prior = receipts.get(id);
    if (prior) {
      if (!require('node:util').isDeepStrictEqual(input, prior.input)) throw Error('idempotency_conflict');
      return copy(prior.result);
    }
    if (expected.epoch !== epoch || expected.revision !== revision) throw Error('VERSION_CONFLICT');
    const out = fn();
    validate(out.data);
    data = out.data;
    revision++;
    receipts.set(id, copy({ input, result: out.result }));
    return copy(out.result);
  }
  function call(short, args = {}) {
    const name = 'patentdesk.' + short,
      t = tools.find((x) => x.name === name);
    assert.ok(t, name);
    const a = t.read_only ? args : { expected_version: version(), request_id: 'test-' + ++serial, ...args };
    assert.ok(t.input(a), 'Input schema ' + name);
    function handle() {
      const out = plugin.handleTool(ctx, copy(data), name, copy(a));
      assert.ok(
        t.output({
          ...out.result,
          app_id: ctx.app_id,
          status: t.read_only ? 'ok' : 'committed',
          version: version(),
        }),
        'Output schema ' + name,
      );
      return out;
    }
    if (t.read_only) {
      const out = handle();
      assert.deepEqual(out.data, data);
      return copy(out.result);
    }
    return mutate('write:' + a.request_id, a, a.expected_version, handle);
  }
  function event(e) {
    assert.ok(eventValid(e), 'Event schema');
    return mutate('event:' + e.event_id, e, version(), () => {
      assert.ok(Date.parse(e.at) >= Date.parse(ctx.virtual_now), 'invalid_time');
      const next = plugin.applyEvent({ ...ctx, virtual_now: e.at, role: 'infra' }, copy(data), copy(e));
      validate(next);
      ctx.virtual_now = e.at;
      return { data: next, result: e.event_id };
    });
  }
  return {
    call,
    event,
    ctx,
    get data() {
      return copy(data);
    },
    get version() {
      return version();
    },
    reset() {
      validate(baseline);
      data = copy(baseline);
      epoch++;
      revision = 0;
      receipts.clear();
      ctx.virtual_now = require('../fixtures/clock.json').initial_time;
    },
  };
}
module.exports = { fixture };
