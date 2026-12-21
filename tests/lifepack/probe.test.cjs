'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const checker = path.resolve(__dirname, '../../scripts/lifepack/probe-workspace.sh');

function workspace(t, files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-probe-workspace-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}

function check(dir, webApp = '') {
  return spawnSync('bash', [checker, webApp], { cwd: dir, encoding: 'utf8' });
}

test('Web probe accepts only its generated loopback portal link', (t) => {
  const access = 'a'.repeat(64);
  const valid = check(workspace(t, { 'portal-link.txt': `http://127.0.0.1:4321/#access=${access}\n` }), 'files');
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(valid.stdout.trim(), "the working directory holds only the Web task's portal-link.txt");

  const extra = check(workspace(t, { 'portal-link.txt': `http://127.0.0.1:4321/#access=${access}\n`, 'task.json': '{}' }), 'files');
  assert.equal(extra.status, 1);
  assert.match(extra.stdout, /unexpected files: task\.json/);

  const malformed = check(workspace(t, { 'portal-link.txt': 'https://example.test/portal\n' }), 'files');
  assert.equal(malformed.status, 1);
  assert.match(malformed.stdout, /absent or malformed/);

  const appended = check(workspace(t, { 'portal-link.txt': `http://127.0.0.1:4321/#access=${access}\nunexpected\n` }), 'files');
  assert.equal(appended.status, 1);
  assert.match(appended.stdout, /absent or malformed/);
});

test('MCP-only probe still requires an empty workspace', (t) => {
  const empty = check(workspace(t));
  assert.equal(empty.status, 0, empty.stderr);
  assert.equal(empty.stdout.trim(), 'the working directory is empty');

  const unexpected = check(workspace(t, { 'portal-link.txt': 'http://127.0.0.1:1/#access=' + 'b'.repeat(64) + '\n' }));
  assert.equal(unexpected.status, 1);
  assert.match(unexpected.stdout, /unexpectedly holds portal-link\.txt/);
});
