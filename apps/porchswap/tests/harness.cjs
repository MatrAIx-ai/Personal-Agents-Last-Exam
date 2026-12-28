'use strict';
// App-only test context: the plugin's own functions with the checks Core would
// make around them (input, output, seed and event schemas, validateSeed after
// every step, no change on a read, roll back on failure). It is not a second
// Core: request IDs, versions and persistence are covered by the real-MCP tests.
const assert = require('node:assert/strict');
const path = require('node:path');
const { compile } = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');

const root = path.resolve(__dirname, '..');
const tools = require('../tools.json');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
const inputValid = new Map(tools.map(t => [t.name, compile(t.inputSchema, root)]));
const outputValid = new Map(tools.map(t => [t.name, compile(t.outputSchema, root)]));

function refuse(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

const RECORD_ID = /\b(?:lst|mem|thr|off|ord|pku|msg|spot|pay|ntf)-[A-Za-z0-9]+/;

function fixture({ seed = require('../fixtures/minimal.json'), now = require('../fixtures/clock.json').initial_time, logging = true } = {}) {
  let data = structuredClone(seed), requests = 0;
  const logs = [];
  const ctx = { app_id: require('../app.json').app_id, role: 'agent', virtual_now: now, binding: structuredClone(require('../fixtures/binding.json')) };
  if (logging) ctx.log = (step, details = {}) => logs.push({ step, details: structuredClone(details) });
  const check = value => {
    if (!seedValid(value)) throw refuse('invalid_seed', 'Data does not match schemas/seed.schema.json');
    plugin.validateSeed(ctx, value);
    // What Porchswap writes for the account holder names records as a person does, never by their IDs.
    for (const n of value.notifications || []) for (const k of ['title', 'body']) {
      if (RECORD_ID.test(n[k] || '')) throw new Error('Notification ' + n.notification_id + ' names a record by its ID in its ' + k + ': ' + n[k]);
    }
  };
  check(data);
  return {
    ctx,
    get data() { return structuredClone(data); },
    get logs() { return structuredClone(logs); },
    get now() { return ctx.virtual_now; },
    // An Agent tool call. Throws the App's error; data is unchanged when it throws.
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      assert.ok(tool, 'Unknown tool ' + name);
      const full = tool.read_only ? args : { ...args, expected_version: { epoch: 1, revision: requests }, request_id: 'test-' + (requests + 1) };
      if (!inputValid.get(name)(full)) throw refuse('invalid_arguments', 'Arguments do not match inputSchema of ' + name);
      const before = JSON.stringify(data);
      const out = plugin.handleTool(ctx, structuredClone(data), name, structuredClone(full));
      check(out.data);
      if (tool.read_only) assert.equal(JSON.stringify(out.data), before, name + ' is a read and must not change data');
      else requests++;
      const result = { ...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: ctx.app_id, version: { epoch: 1, revision: requests } };
      assert.ok(outputValid.get(name)(result), 'Result does not match outputSchema of ' + name + ': ' + JSON.stringify(out.result));
      data = out.data;
      return structuredClone(out.result);
    },
    // An Infra event. The handler sees the event's time; a failure keeps data and clock.
    event(event) {
      if (!eventValid(event)) throw refuse('invalid_arguments', 'Event does not match schemas/events.schema.json');
      if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) throw refuse('invalid_event', 'The App virtual clock cannot move backwards.');
      const previous = ctx.virtual_now;
      ctx.virtual_now = event.at;
      try {
        const out = plugin.applyEvent({ ...ctx, role: 'infra' }, structuredClone(data), structuredClone(event));
        try { check(out); } catch (error) { throw refuse('invalid_event', error.message); }
        data = out;
        return structuredClone(data);
      } catch (error) {
        ctx.virtual_now = previous;
        throw error;
      }
    },
    // What env.advance_time does: the clock moves, no handler runs.
    advance(at) {
      assert.ok(Date.parse(at) >= Date.parse(ctx.virtual_now), 'The clock cannot move backwards');
      ctx.virtual_now = at;
    },
    // Runs fn, expects the App to refuse with `code`, and checks that nothing changed.
    refused(fn, code) {
      const before = JSON.stringify(data), clock = ctx.virtual_now;
      let caught = null;
      try { fn(); } catch (error) { caught = error; }
      assert.ok(caught, 'Expected a refusal with ' + code);
      assert.equal(caught.code, code, caught.message);
      assert.equal(JSON.stringify(data), before, 'A refused call must leave data unchanged');
      assert.equal(ctx.virtual_now, clock, 'A refused call must leave the clock unchanged');
      return caught;
    }
  };
}

module.exports = { fixture, seedValid, eventValid };
