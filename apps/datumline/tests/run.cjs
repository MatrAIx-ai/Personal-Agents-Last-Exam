'use strict';
// External integration harness only. The plugin and App-only tests import no runtime code.
const assert = require('node:assert/strict'),
  fs = require('fs'),
  path = require('path');
const repo = path.resolve(__dirname, '../../..'),
  app = path.resolve(__dirname, '..');
const { Client } = require('../../../runtime/client.cjs'),
  { prepare } = require('../../../runtime/prepare.cjs');
const clock = require('../fixtures/clock.json').initial_time,
  seed = require('../data/account_seed.json');
async function session(deps, callback) {
  const dir = path.join(repo, '.artifacts');
  fs.mkdirSync(dir, { recursive: true });
  process.env.TMPDIR = dir;
  const pkg = prepare(
    app,
    deps ? ['examples/apps/mail', 'examples/apps/calendar', 'apps/notes'].map((p) => path.join(repo, p)) : [],
  );
  const { root, registry } = pkg,
    stateDir = path.join(root, 'state'),
    run = 'coast',
    clients = [],
    log = [];
  async function client(id, role, runId = run, options = {}) {
    const c = new Client(id, role, runId, stateDir, 'datumline-test', {
      registry,
      initialProfile: role === 'infra' ? 'sandbox' : undefined,
      ...options,
    });
    clients.push(c);
    await c.initialize();
    return c;
  }
  const record = (step, details) => log.push({ step, ...details });
  const save = (name) =>
    fs.writeFileSync(path.join(app, 'evidence', name + '.json'), JSON.stringify(log, null, 2) + '\n');
  try {
    const infra = await client('datumline', 'infra'),
      agent = await client('datumline', 'agent');
    const snap = async () => infra.call('env.snapshot');
    const first = await snap();
    const load = {
      expected_version: first.version,
      request_id: 'history',
      data: seed,
      virtual_now: clock,
      binding: first.snapshot.binding,
      policies: first.snapshot.policies,
      bundle: first.snapshot.resources.bundle,
    };
    const bytes = Buffer.byteLength(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'env.load_seed', arguments: load },
      }),
    );
    assert(bytes < 2097152);
    const loaded = await infra.call('env.load_seed', load);
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
    record('env.load_seed', { bytes, clock, version: loaded.version });
    let sequence = 0;
    async function write(c, name, args, expected) {
      const r = await c.call(name, { ...args, expected_version: expected, request_id: 'test-' + ++sequence });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      record(name, { args, result: r });
      return r;
    }
    async function event(operation, payload, at = clock) {
      const event = {
        event_id: 'test-event-' + ++sequence,
        operation: 'datumline.' + operation,
        at,
        payload,
      };
      const args = { event, expected_version: (await snap()).version };
      const r = await infra.call('env.apply_event', args);
      assert.equal(r.status, 'committed', JSON.stringify(r));
      assert((await infra.call('env.apply_event', args)).duplicate);
      assert.deepEqual((await infra.call('env.event_status', { event_id: event.event_id })).receipt, r);
      record(operation, { event, result: r, retry: 'duplicate' });
      return r;
    }
    await callback({
      pkg,
      client,
      root,
      run,
      stateDir,
      registry,
      record,
      save,
      agent,
      infra,
      event,
      write,
      snap,
      clock,
      log,
    });
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    pkg.cleanup();
  }
}
module.exports = { session };
