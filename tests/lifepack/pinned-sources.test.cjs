'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const { SOURCE_ROOTS, sourceHash, verifyDependencies } = require('../../scripts/lifepack/integrity.cjs');

const script = path.join(__dirname, 'pinned-sources.cjs');
const PACKAGE = 'examples/lifepacks/demo';
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
  '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (root, relative, content) => {
  fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
  fs.writeFileSync(path.join(root, relative), content);
};
const commit = (repo, message) => { git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', message); return git(repo, 'rev-parse', 'HEAD'); };

// A repository with one commit holding every locked root and a later commit whose package manifest locks that commit.
function repository(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-sources-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  git(repo, 'init', '-q');
  for (const roots of Object.values(SOURCE_ROOTS)) {
    for (const root of roots) put(repo, path.extname(root) || root === 'LICENSE' ? root : `${root}/index.cjs`, `${root}\n`);
  }
  const pinned = commit(repo, 'locked sources');
  const manifest = { format: 'lifepack', dependencies: [
    { id: 'harbor', kind: 'runner', version: '0.27.0' },
    ...Object.entries(SOURCE_ROOTS).map(([id, roots]) => ({ id, revision: pinned, content_snapshot: { algorithm: 'sha256', roots, sha256: sourceHash(repo, roots) } })),
  ] };
  put(repo, `${PACKAGE}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
  const base = commit(repo, 'package');
  return { dir, repo, pinned, base, manifest };
}
function prepare(repo, out, ...flags) {
  return spawnSync(process.execPath, [script, PACKAGE, '--out', out, ...flags], { cwd: repo, encoding: 'utf8' });
}
const sourceOf = (stdout, id) => (stdout.match(new RegExp(`^  ${id}: (pinned revision|HEAD)`, 'm')) || [])[1];

test('an App change takes the Apps from the pinned revision and leaves the other locks intact', (t) => {
  const { dir, repo, base, manifest } = repository(t);
  put(repo, 'apps/new-app/app.json', '{}\n');
  commit(repo, 'add an App');
  assert.throws(() => verifyDependencies(repo, manifest), /pale-apps: source integrity mismatch/);
  const out = path.join(dir, 'sources');
  const result = prepare(repo, out, '--base', base, '--always-pinned', 'pale-apps');
  assert.equal(result.status, 0, result.stderr);
  for (const id of Object.keys(SOURCE_ROOTS)) assert.equal(sourceOf(result.stdout, id), 'pinned revision', id);
  assert.match(result.stdout, /pale-apps: .*always taken from the pinned revision/);
  assert.equal(fs.existsSync(path.join(out, 'apps/new-app')), false);
  assert.equal(fs.existsSync(path.join(out, PACKAGE, 'manifest.json')), true);
  assert.doesNotThrow(() => verifyDependencies(out, manifest));
});

test('a changed adapter or runtime root is taken from the change and still checked against its lock', (t) => {
  for (const [file, id] of [['scripts/lifepack/index.cjs', 'lifepack-harbor-steps'], ['package.json', 'pale-runtime']]) {
    const { dir, repo, base, manifest } = repository(t);
    put(repo, file, 'changed\n');
    put(repo, 'apps/new-app/app.json', '{}\n');
    commit(repo, `change ${file}`);
    const out = path.join(dir, 'sources');
    const result = prepare(repo, out, '--base', base, '--always-pinned', 'pale-apps');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(sourceOf(result.stdout, id), 'HEAD', id);
    assert.match(result.stdout, new RegExp(`${id}: .*changed: ${file}`));
    assert.equal(sourceOf(result.stdout, 'pale-apps'), 'pinned revision');
    for (const other of Object.keys(SOURCE_ROOTS).filter((x) => x !== id && x !== 'pale-apps')) assert.equal(sourceOf(result.stdout, other), 'pinned revision', other);
    assert.equal(fs.readFileSync(path.join(out, file), 'utf8'), 'changed\n');
    assert.throws(() => verifyDependencies(out, manifest), new RegExp(`${id}: source integrity mismatch`));
  }
});

test('a changed root with a refreshed lock passes', (t) => {
  const { dir, repo, base, manifest } = repository(t);
  put(repo, 'runtime/index.cjs', 'reviewed change\n');
  const roots = SOURCE_ROOTS['pale-runtime'];
  const lock = manifest.dependencies.find((d) => d.id === 'pale-runtime');
  lock.content_snapshot.sha256 = sourceHash(repo, roots);
  put(repo, `${PACKAGE}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
  commit(repo, 'runtime change with refreshed lock');
  const out = path.join(dir, 'sources');
  const result = prepare(repo, out, '--base', base, '--always-pinned', 'pale-apps');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(sourceOf(result.stdout, 'pale-runtime'), 'HEAD');
  assert.doesNotThrow(() => verifyDependencies(out, manifest));
});

test('without a base commit every root except the always-pinned ones comes from HEAD', (t) => {
  const { dir, repo } = repository(t);
  for (const base of [[], ['--base', ''], ['--base', '0'.repeat(40)]]) {
    const out = path.join(dir, `sources-${base.length}-${(base[1] || '').length}`);
    const result = prepare(repo, out, ...base, '--always-pinned', 'pale-apps');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(sourceOf(result.stdout, 'lifepack-harbor-steps'), 'HEAD');
    assert.equal(sourceOf(result.stdout, 'pale-runtime'), 'HEAD');
    assert.equal(sourceOf(result.stdout, 'pale-apps'), 'pinned revision');
  }
});

test('missing revisions, bad arguments and an existing output fail explicitly', (t) => {
  const { dir, repo, base, manifest } = repository(t);
  const out = path.join(dir, 'sources');
  let result = prepare(repo, out, '--base', 'main');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--base must be a commit SHA/);
  result = prepare(repo, out, '--base', base, '--always-pinned', 'pale-app');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no such locked dependency/);
  assert.equal(fs.existsSync(out), false, 'a failed run removes its worktree');
  result = prepare(repo, out, '--base', base);
  assert.equal(result.status, 0, result.stderr);
  result = prepare(repo, out, '--base', base);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /already exists/);

  const missing = 'f'.repeat(40);
  manifest.dependencies.find((d) => d.id === 'pale-apps').revision = missing;
  put(repo, `${PACKAGE}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
  commit(repo, 'lock an unknown revision');
  result = prepare(repo, path.join(dir, 'sources-missing'), '--base', base, '--always-pinned', 'pale-apps');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, new RegExp(`pale-apps: pinned revision ${missing} is not available; fetch the full history`));
});
