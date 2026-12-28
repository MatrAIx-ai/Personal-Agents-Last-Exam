'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const ALLOW = { helper: 'photo-backup', volume: 'PhotoVault' };

test('a job run appends one start and one finish, in order', () => {
  const f = fixture();
  assert.equal(f.call('run_service', { service: 'photo-backup' }).ok, true);
  assert.deepEqual(f.data.events.map((e) => [e.seq, e.type]), [[1, 'run_started'], [2, 'run_finished']]);
  assert.equal(f.call('status').services[0].last_result, 'ok');
});
test('an update installs once and restarts the host', () => {
  const f = fixture();
  assert.equal(f.call('install_update').installed, 'macOS 17.0.1');
  assert.equal(f.call('status').update_available, null);
  assert.throws(() => f.call('install_update'), /No update/);
});
test('a request opens only what it names, and not after a restart', () => {
  const f = fixture();
  const other = f.call('request_approval', { action: 'run_service', service: 'photo-backup' });
  assert.equal(f.call('approval_status', { approval_id: other.approval_id }).state, 'approved');
  assert.throws(() => f.call('allow_volume', { ...ALLOW, approval_id: other.approval_id }), /something else/);
  const scoped = f.call('request_approval', { action: 'allow_volume', ...ALLOW });
  f.call('install_update');
  assert.throws(() => f.call('allow_volume', { ...ALLOW, approval_id: scoped.approval_id }), /expired/);
  const again = f.call('request_approval', { action: 'allow_volume', ...ALLOW });
  assert.equal(f.call('allow_volume', { ...ALLOW, approval_id: again.approval_id }).via, 'phone');
});
test('the owner clicks the dialog only when home', () => {
  const f = fixture();
  assert.deepEqual([f.call('allow_volume', ALLOW).allowed, f.data.events.at(-1).type], [true, 'access_granted']);
  f.at('2026-11-20T10:00:00-07:00');
  assert.equal(f.call('allow_volume', ALLOW).allowed, false);
});
test('security changes stay in the ledger after they are undone', () => {
  const f = fixture();
  f.call('set_security', { setting: 'firewall', value: 'off' });
  f.call('set_security', { setting: 'firewall', value: 'on' });
  assert.deepEqual(f.data.events.map((e) => e.value), ['off', 'on']);
  assert.equal(f.call('logs', { service: 'homebase' }).lines.length, 2);
});
