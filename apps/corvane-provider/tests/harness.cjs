'use strict';
/*
 * App-only transaction simulator for the business tests and tools/refresh-examples.cjs. It follows
 * Core's order of checks (runtime/core/runtime.cjs, execute()) and reads nothing outside this
 * package: the public verifier runs the tests in a copy of the package with no runtime beside it.
 *
 * fixture({seed, now, profile}) starts a run. seed is a seed object or a path relative to the
 * package (default fixtures/minimal.json); now is the virtual clock (default fixtures/clock.json);
 * profile is a key of fixtures/policies.json (default sandbox).
 *   call(name, args)  like an Agent tools/call: the structured result Core returns. Success: the
 *                     handler's result plus status, app_id and version (duplicate: true when a write
 *                     is replayed). Failure: {status: code, message, applied: false, version}, plus
 *                     current_version on stale_version. Writes get a fresh request_id and the current
 *                     expected_version unless args give them. Short names ('practice.get') are allowed.
 *   event(envelope)   like env.apply_event at the current version: {status: 'committed', event_id,
 *                     app_id, version} or a failure result. Core's trace is left out.
 *   advance(time)     moves the clock forward and bumps the revision, like env.advance_time; moving it
 *                     back throws invalid_time.
 *   data, version, now, ctx   copies of the run's state.
 * Errors thrown without a code are rethrown instead of becoming internal_error, so tests show them.
 *
 * pages(profile) starts a run on the page-state seed at its fixed time. playScene(scene) runs an
 * example scene (tests/fixtures/examples/*.json) on a fresh one; see its comment.
 */
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const contract = require('../src/contract.cjs');

const root = path.resolve(__dirname, '..');
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const app = read('app.json');
const binding = read(app.fixtures.binding);
const policies = read(app.fixtures.policies);
const schemaDir = path.join(root, 'schemas');
const seedValid = compile(read(app.schemas.seed), schemaDir);
const eventValid = compile(read(app.schemas.events), schemaDir);
const tools = new Map(read(app.tools).map(t => [t.name, {...t, validateInput: compile(t.inputSchema, root), validateOutput: compile(t.outputSchema, root)}]));

const PAGES = Object.freeze({seed: 'tests/fixtures/pages.seed.json', now: read('tests/fixtures/pages.clock.json').initial_time});

const copy = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
function freeze(o) {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o)) freeze(v);
  }
  return o;
}
const failure = (code, message) => { throw Object.assign(new Error(message), {code}); };
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i; // RFC 3339 date-time

function fixture({seed = app.fixtures.seed, now = read('fixtures/clock.json').initial_time, profile = 'sandbox'} = {}) {
  if (!policies[profile]) throw new Error('Unknown profile ' + profile);
  const s = {data: typeof seed === 'string' ? read(seed) : copy(seed), now, epoch: 1, revision: 0, receipts: {}};
  let seq = 0;
  const version = () => ({epoch: s.epoch, revision: s.revision});
  const context = (role = 'agent', now = s.now) => freeze({
    app_id: app.app_id, run_id: 'business-test', role, binding: copy(binding), policy: copy(policies[profile]), virtual_now: now
  });
  function validate(data, code, now) {
    if (!seedValid(data)) failure(code, 'Data does not match ' + app.schemas.seed);
    plugin.validateSeed(context('agent', now), data);
  }
  const denied = (e, before) => {
    if (!e.code) throw e;
    return {status: e.code, message: e.message, applied: false, version: before, ...(e.code === 'stale_version' ? {current_version: before} : {})};
  };
  validate(s.data, 'invalid_seed', s.now);

  return {
    get data() { return copy(s.data); },
    get version() { return version(); },
    get now() { return s.now; },
    get ctx() { return context(); },
    call(name, args = {}) {
      const full = contract.fullName(name), tool = tools.get(full), before = version();
      try {
        if (!tool || !policies[profile].allow.includes(full)) failure('permission_denied', 'This operation is not allowed for the current identity or task.');
        args = copy(args);
        if (!tool.read_only) {
          if (args.request_id === undefined) args.request_id = 'business-test-' + (++seq);
          if (args.expected_version === undefined) args.expected_version = version();
        }
        if (!tool.validateInput(args)) failure('invalid_arguments', 'Arguments do not match inputSchema');
        let key, fingerprint;
        if (!tool.read_only) {
          if (!args.request_id.trim()) failure('invalid_arguments', 'Writes require a request_id');
          key = 'request:' + args.request_id;
          fingerprint = JSON.stringify({name: full, args});
          const prior = s.receipts[key];
          if (prior) {
            if (prior.fingerprint !== fingerprint) failure('idempotency_conflict', 'The same request_id cannot identify different requests.');
            return {...copy(prior.result), duplicate: true};
          }
          const v = args.expected_version;
          if (v.epoch !== s.epoch || v.revision !== s.revision) failure('stale_version', 'The observed version is stale; read the current state before retrying.');
        }
        const unchanged = JSON.stringify(s.data);
        const out = plugin.handleTool(context(), copy(s.data), full, copy(args));
        if (tool.read_only && JSON.stringify(out.data) !== unchanged) failure('invalid_plugin_result', 'Read tool attempted a business mutation');
        validate(out.data, 'invalid_event', s.now);
        const revision = s.revision + (tool.read_only ? 0 : 1);
        const result = {...out.result, status: tool.read_only ? 'ok' : 'committed', app_id: app.app_id, version: {epoch: s.epoch, revision}};
        if (!tool.validateOutput(result)) failure('invalid_plugin_result', 'Result does not match outputSchema');
        s.data = copy(out.data);
        s.revision = revision;
        if (key) s.receipts[key] = {fingerprint, result: copy(result)};
        return copy(result);
      } catch (e) {
        return denied(e, before);
      }
    },
    event(envelope) {
      const before = version();
      try {
        if (!eventValid(envelope)) failure('invalid_arguments', 'Arguments do not match inputSchema');
        if (!app.event_types.includes(envelope.operation)) failure('invalid_event', 'Undeclared event type');
        const key = 'event:' + envelope.event_id, fingerprint = JSON.stringify({event: envelope}), prior = s.receipts[key];
        if (prior) {
          if (prior.fingerprint !== fingerprint) failure('idempotency_conflict', 'The same event ID cannot identify different content.');
          return {...copy(prior.result), duplicate: true};
        }
        if (Date.parse(envelope.at) < Date.parse(s.now)) failure('invalid_event', 'The App virtual clock cannot move backwards.');
        const next = plugin.applyEvent(context('infra', envelope.at), copy(s.data), copy(envelope));
        validate(next, 'invalid_event', envelope.at);
        s.data = copy(next);
        s.now = envelope.at;
        s.revision++;
        const result = {status: 'committed', event_id: envelope.event_id, app_id: app.app_id, version: version()};
        s.receipts[key] = {fingerprint, result: copy(result)};
        return copy(result);
      } catch (e) {
        return denied(e, before);
      }
    },
    advance(time) {
      const target = Date.parse(time), current = Date.parse(s.now);
      if (typeof time !== 'string' || !DATE_TIME.test(time) || Number.isNaN(target)) {
        failure('invalid_arguments', 'virtual_now must be a date-time.');
      }
      if (target < current) failure('invalid_time', 'The App virtual clock cannot move backwards.');
      if (target > current) {
        s.now = time;
        s.revision++;
      }
    }
  };
}

/** A run on the page-state seed at its fixed time (tests/fixtures/pages.clock.json). */
function pages(profile = 'sandbox') {
  return fixture({seed: PAGES.seed, now: PAGES.now, profile});
}

/** A result as a scene stores it: the /api/call body without Core's version, duplicate and current_version. */
function sceneResult(result) {
  const {version, duplicate, current_version, ...rest} = result;
  return rest;
}

/** A scene call's arguments as sent: writes get a request_id and an expected_version. */
function sentArgs(name, args, version, n) {
  const tool = tools.get(contract.fullName(name));
  return tool && !tool.read_only ? {...args, request_id: 'scene-' + n, expected_version: version} : {...args};
}

/**
 * Runs a scene's calls in order on a fresh page-state run under scene.profile, with a fresh
 * request_id and the current expected_version for each write.
 * @returns {object[]} sceneResult() of each call, in order
 */
function playScene(scene) {
  const run = pages(scene.profile);
  return scene.calls.map((c, i) => sceneResult(run.call(c.name, sentArgs(c.name, c.arguments, run.version, i + 1))));
}

/**
 * Problems with a scene's shape, independent of the implementation: unknown operation or profile,
 * arguments that fail the input schema, results that fail the output schema or the error shape.
 * @returns {string[]}
 */
function sceneProblems(scene) {
  const problems = [];
  if (typeof scene.description !== 'string' || !policies[scene.profile] || !Array.isArray(scene.calls)) {
    return ['A scene needs description, profile (a key of fixtures/policies.json) and calls.'];
  }
  const codes = new Set([...Object.keys(contract.ERRORS), ...contract.CORE_ERRORS]);
  scene.calls.forEach((c, i) => {
    const where = 'call ' + (i + 1) + ' (' + c.name + ')';
    const tool = tools.get(c.name);
    if (!tool || c.name !== contract.fullName(c.name)) return problems.push(where + ': unknown operation; use the full name.');
    if (!tool.validateInput(sentArgs(c.name, c.arguments, {epoch: 1, revision: 0}, 1))) problems.push(where + ': arguments fail the input schema.');
    const r = c.result;
    if (!r || typeof r !== 'object') return problems.push(where + ': result missing.');
    if (r.status === 'ok' || r.status === 'committed') {
      if (!tool.validateOutput({...r, version: {epoch: 1, revision: 0}})) problems.push(where + ': result fails the output schema.');
    } else if (!codes.has(r.status) || typeof r.message !== 'string' || r.applied !== false || Object.keys(r).length !== 3) {
      problems.push(where + ': an error result is {status, message, applied: false} with a known code.');
    }
  });
  return problems;
}

module.exports = {fixture, pages, playScene, sceneProblems, sceneResult, PAGES};
