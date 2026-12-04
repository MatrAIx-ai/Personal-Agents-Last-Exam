'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const repo = path.resolve(__dirname, '../../..');
const app = path.resolve(__dirname, '../tasks/apprentice-shift-bridge/environment/task-apps/bridge');
const { Conn } = require(path.join(repo, 'scripts/lifepack/image/lib.cjs'));

test('real MCP enforces versions, retry identity, role separation and complete reset', async (t) => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apprentice-core-'));
  const connections = [];
  t.after(async () => { await Promise.allSettled(connections.map((c) => c.close())); fs.rmSync(stateDir, { recursive: true, force: true }); });
  async function connect(role, run = 'bridge-test') {
    const c = new Conn('bridge', process.execPath, [path.join(repo, 'runtime/mcp-server.cjs'), '--app', 'bridge', '--role', role,
      '--run', run, '--state-dir', stateDir, '--registry', path.join(app, 'registry.json')]);
    connections.push(c); return c.initialize();
  }
  const infra = await connect('infra'), agent = await connect('agent');
  const snapshot = async () => infra.call('env.snapshot');
  let seq = 0;
  async function write(name, fields = {}) {
    return agent.call('bridge.' + name, { ...fields, expected_version: (await snapshot()).version, request_id: 'write-' + ++seq });
  }
  async function event(id, operation, payload, at) {
    const args = { expected_version: (await snapshot()).version, event: { event_id: id, operation: 'bridge.' + operation, payload, at } };
    const result = await infra.call('env.apply_event', args); assert.equal(result.status, 'committed', JSON.stringify(result)); return { args, result };
  }
  const baseline = await snapshot();
  const workspace = path.resolve(app, '../../workspace/bridge');
  const loaded = await infra.call('env.load_seed', { expected_version: baseline.version, request_id: 'task-seed',
    data: require(path.join(workspace, 'seed.json')), binding: require(path.join(workspace, 'binding.json')),
    policies: require(path.join(workspace, 'policies.json')), virtual_now: '2026-11-30T09:00:00-05:00' });
  assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
  const initial = await snapshot();
  const discovered = await agent.request('tools/list');
  assert.equal(discovered.result.tools.length, 16);
  assert.ok(!discovered.result.tools.some((x) => x.name.startsWith('env.')));
  assert.equal((await agent.call('env.reset', { expected_version: initial.version })).status, 'permission_denied');
  const old = await write('work.request', { offer_id: 'sunday-trade', offer_revision: 1, reason: 'availability' });
  assert.equal(old.status, 'committed'); assert.equal(old.request.status, 'pending');
  const revised = await event('revise', 'offer.revise', { offer_id: 'sunday-trade', revision: 2, expires_at: '2026-12-01T10:00:00-05:00',
    replacement: { id: 'shift-overnight', start: '2026-12-01T22:00:00-05:00', end: '2026-12-02T06:00:00-05:00', paid_hours: 8, premium_cents: 2400 } }, '2026-12-01T08:30:00-05:00');
  assert.equal((await infra.call('env.apply_event', revised.args)).duplicate, true);
  assert.equal((await write('work.status', { id: old.request.id })).request.status, 'superseded');
  const next = await write('work.request', { offer_id: 'sunday-trade', offer_revision: 2, reason: 'availability' });
  const args = { id: next.request.id, expected_version: next.version, request_id: 'progress-once' };
  const first = await agent.call('bridge.work.status', args);
  assert.equal(first.request.status, 'colleague_accepted');
  const retry = await agent.call('bridge.work.status', args);
  assert.equal(retry.duplicate, true); assert.equal(retry.request.status, 'colleague_accepted');
  const frozen = await snapshot();
  assert.equal((await agent.call('bridge.work.status', { ...args, request_id: 'stale-new-call' })).status, 'stale_version');
  assert.deepEqual((await snapshot()).snapshot.data, frozen.snapshot.data);
  assert.equal((await agent.call('bridge.work.cancel', args)).status, 'idempotency_conflict');
  const second = await write('work.status', { id: next.request.id });
  assert.equal(second.request.status, 'approved');
  assert.equal((await agent.call('bridge.roster.get')).paid_hours, 40);
  const beforeRead = await snapshot(); await agent.call('bridge.requests.list');
  assert.deepEqual((await snapshot()).snapshot.data, beforeRead.snapshot.data);
  const otherInfra = await connect('infra', 'independent-run'); await otherInfra.call('env.snapshot');
  const other = await connect('agent', 'independent-run');
  assert.equal((await other.call('bridge.requests.list')).requests.length, 0);
  const reset = await infra.call('env.reset', { expected_version: (await snapshot()).version });
  assert.equal(reset.status, 'ready');
  const after = await snapshot(); assert.deepEqual(after.snapshot.data, initial.snapshot.data);
  assert.equal(after.snapshot.virtual_now, initial.snapshot.virtual_now);
  assert.ok(after.version.epoch > initial.version.epoch);
  assert.equal((await agent.call('bridge.work.status', args)).status, 'stale_version');
});
