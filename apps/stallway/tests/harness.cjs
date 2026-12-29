'use strict';
// Runs Stallway's handlers without the runtime, but as strictly: inputs, outputs, events and the whole state are checked against the
// published schemas on every call, and a read that changes anything fails. Permissions, storage and MCP have their own test (mcp.integration.cjs).
const assert = require('node:assert/strict'), path = require('node:path');
const {compile} = require('./schema-validator.cjs'), plugin = require('../plugin.cjs'), tools = require('../tools.json');
const root = path.resolve(__dirname, '..'), schemas = path.join(root, 'schemas'), APP = require('../app.json').app_id;
const checks = {seed: compile(require('../schemas/seed.schema.json'), schemas), event: compile(require('../schemas/events.schema.json'), schemas), in: {}, out: {}};
const byName = Object.fromEntries(tools.map(t => { checks.in[t.name] = compile(t.inputSchema, root); checks.out[t.name] = compile(t.outputSchema, root); return [t.name, t]; }));

// The state is JSON, as the runtime stores it. On Node 18 this is several times faster than structuredClone.
const clone = x => JSON.parse(JSON.stringify(x));
function shop({at, edit} = {}) {
  let data = clone(require('../fixtures/minimal.json')), now = at || require('../fixtures/clock.json').initial_time, revision = 0, events = 0;
  const binding = clone(require('../fixtures/binding.json')), logs = [], ctx = role => ({app_id: APP, role, virtual_now: now, binding, log: (step, details = {}) => logs.push({step, details})});
  const settle = next => { assert.ok(checks.seed(next), 'The state no longer fits schemas/seed.schema.json'); plugin.validateSeed(ctx('infra'), next); };
  if (edit) edit(data); settle(data);
  const s = {
    logs, get now() { return now; }, get data() { return clone(data); },
    // Time passes the way the runtime does it: no handler runs.
    wait(to) { assert.ok(Date.parse(to) >= Date.parse(now), 'Time only goes forward'); now = to; return s; },
    call(name, args = {}) {
      const tool = byName[APP + '.' + name]; assert.ok(tool, 'There is no tool ' + name);
      const sent = tool.read_only ? args : {expected_version: {epoch: 1, revision}, request_id: 'test-' + (revision + 1), ...args}, before = JSON.stringify(data);
      assert.ok(checks.in[tool.name](sent), name + ' does not accept ' + JSON.stringify(args));
      const out = plugin.handleTool(ctx('agent'), JSON.parse(before), tool.name, clone(sent));
      // An unchanged state was checked before; only a write has to be checked again.
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, name + ' is a read and changed the state'); else { settle(out.data); revision += 1; }
      assert.ok(checks.out[tool.name]({...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: APP, version: {epoch: 1, revision}}), name + ' returned something its schema does not describe');
      data = out.data; return clone(out.result);
    },
    // An event at a time (default: now). A refused one leaves the state and the clock where they were.
    event(operation, payload, when = now) { return s.apply({event_id: 'test-event-' + (++events), at: when, operation: APP + '.' + operation, payload}); },
    apply(event) {
      assert.ok(checks.event(event), 'Not a valid event: ' + JSON.stringify(event)); assert.ok(Date.parse(event.at) >= Date.parse(now), 'Events come in order');
      const was = now; now = event.at; try { const next = plugin.applyEvent(ctx('infra'), clone(data), clone(event)); settle(next); data = next; } catch (error) { now = was; throw error; } return s;
    },
    accepts: (name, args) => checks.in[APP + '.' + name](args), acceptsEvent: event => checks.event(event)
  };
  return s;
}
// The call must be refused with this code, and nothing may have moved.
function refused(s, code, run, words) {
  const before = JSON.stringify(s.data); let error; try { run(); } catch (e) { error = e; }
  assert.ok(error, 'Expected a refusal: ' + code); assert.equal(error.code, code, error.message); if (words) assert.match(error.message, words); assert.equal(JSON.stringify(s.data), before); return error;
}
module.exports = {shop, refused, tools, APP};
