'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resolveTaskApps } = require('../../scripts/lifepack/task-apps.cjs');
const registry = { apps: [{ app_id: 'mail', version: '1.3.0', path: 'examples/apps/mail' }] };
function fixture(t) {
  const task = fs.mkdtempSync(path.join(os.tmpdir(), 'task-apps-'));
  t.after(() => fs.rmSync(task, { recursive: true, force: true }));
  const dir = path.join(task, 'environment/task-apps/bridge');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'app.json'), JSON.stringify({ app_id: 'bridge', version: '1.0.0' }));
  fs.writeFileSync(path.join(dir, 'service.cjs'), 'module.exports = {};');
  const app = { app_id: 'bridge', task_app: { path: 'environment/task-apps/bridge', version: '1.0.0' } };
  return { task, dir, app };
}
test('task App records portable content identity and preserves normal registered Apps', (t) => {
  const { task, app, dir } = fixture(t);
  const result = resolveTaskApps(task, [{ app_id: 'mail' }, app], registry);
  assert.equal(result.length, 1);
  assert.equal(result[0].path, 'task-apps/bridge');
  assert.match(result[0].sha256, /^[a-f0-9]{64}$/);
  fs.appendFileSync(path.join(dir, 'service.cjs'), '\n// changed');
  assert.notEqual(resolveTaskApps(task, [app], registry)[0].sha256, result[0].sha256);
});
test('unknown, duplicate and overriding Apps fail closed', (t) => {
  const { task, app } = fixture(t);
  assert.throws(() => resolveTaskApps(task, [{ app_id: 'unknown' }], registry), /not registered/);
  assert.throws(() => resolveTaskApps(task, [app, app], registry), /duplicate/);
  assert.throws(() => resolveTaskApps(task, [{ ...app, app_id: 'mail' }], registry), /cannot replace/);
});
test('task App version and package identity must match', (t) => {
  const { task, app } = fixture(t);
  app.task_app.version = '2.0.0';
  assert.throws(() => resolveTaskApps(task, [app], registry), /identity\/version mismatch/);
  app.task_app.version = 'latest';
  assert.throws(() => resolveTaskApps(task, [app], registry), /invalid task_app/);
});
test('task App paths cannot reach private context or escape the package', (t) => {
  const { task, app } = fixture(t);
  for (const source of ['../../external', '/tmp/external', 'context/private', 'environment/task-apps/.state/bridge']) {
    app.task_app.path = source;
    assert.throws(() => resolveTaskApps(task, [app], registry), /invalid task_app|must remain inside/);
  }
});
test('task App links are rejected in both contents and ancestors', (t) => {
  const { task, dir, app } = fixture(t);
  fs.symlinkSync('service.cjs', path.join(dir, 'alias.cjs'));
  assert.throws(() => resolveTaskApps(task, [app], registry), /symlinks/);
  fs.unlinkSync(path.join(dir, 'alias.cjs'));
  fs.symlinkSync('bridge', path.join(dir, '../linked'));
  app.task_app.path = 'environment/task-apps/linked';
  assert.throws(() => resolveTaskApps(task, [app], registry), /symlinks/);
});
