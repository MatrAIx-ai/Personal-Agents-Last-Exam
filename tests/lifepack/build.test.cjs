'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SOURCE_ROOTS, sourceHash, packageHashes, verifyDependencies } = require('../../scripts/lifepack/integrity.cjs');

const repo = path.resolve(__dirname, '../..');
const packageDir = path.join(repo, 'lifepacks/offer-start-date');
const builder = path.join(repo, 'scripts/lifepack/to-harbor.cjs');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n');

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-build-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function build(task, out, flags = []) {
  return spawnSync(process.execPath, [builder, task, '--out', out, ...flags], { encoding: 'utf8' });
}
function fixture(t) {
  const root = path.join(temporary(t), 'package');
  fs.cpSync(packageDir, root, { recursive: true });
  return { root, task: path.join(root, 'tasks/offer-start-date'), out: path.join(root, '../built') };
}
function refresh(root) {
  const manifest = read(path.join(root, 'manifest.json'));
  manifest.files = packageHashes(root);
  write(path.join(root, 'manifest.json'), manifest);
}

test('build pins source inputs and keeps hint and verifier out of agent workdir', (t) => {
  const out = path.join(temporary(t), 'build');
  const result = build(path.join(packageDir, 'tasks/offer-start-date'), out);
  assert.equal(result.status, 0, result.stderr);
  const marker = read(path.join(out, 'lifepack-build.json'));
  assert.equal(marker.adapter.status, 'experimental');
  assert.equal(marker.runtime_revision, read(path.join(packageDir, 'manifest.json')).dependencies.find((d) => d.id === 'pale-runtime').revision);
  assert.deepEqual(marker.steps.map((s) => [s.id, s.events]), [['s1', []], ['s2', ['elena-2026-11-18']]]);
  assert.ok(marker.integrity.dependencies['lifepack-harbor-steps'].content_snapshot.sha256);
  const hint = fs.readFileSync(path.join(packageDir, 'tasks/offer-start-date/tests/hints.md'), 'utf8').trim();
  assert.ok(!fs.readFileSync(path.join(out, 'steps/s1/instruction.md'), 'utf8').includes(hint));
  assert.equal(fs.existsSync(path.join(out, 'tests/hints.md')), false);
  assert.deepEqual(fs.readdirSync(path.join(out, 'steps/s1/workdir')).sort(), ['.pale-step.json', 'setup.sh']);
  const config = fs.readFileSync(path.join(out, 'task.toml'), 'utf8');
  assert.match(config, /environment_mode = "separate"/);
  assert.match(config, /user = "agent"/);
});

test('hinted and probe builds keep their declared mode', (t) => {
  const temp = temporary(t);
  const task = path.join(packageDir, 'tasks/offer-start-date');
  for (const mode of ['hinted', 'probe']) {
    const out = path.join(temp, mode);
    const result = build(task, out, [`--${mode}`]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(read(path.join(out, 'lifepack-build.json'))[mode], true);
    if (mode === 'hinted') {
      const hint = fs.readFileSync(path.join(task, 'tests/hints.md'), 'utf8').trim();
      for (const session of ['s1', 's2']) assert.ok(fs.readFileSync(path.join(out, 'steps', session, 'instruction.md'), 'utf8').includes(hint));
    } else assert.match(fs.readFileSync(path.join(out, 'steps/s1/solution/solve.sh'), 'utf8'), /probe/);
  }
});

test('changed package bytes fail before replacing an existing build', (t) => {
  const { root, task, out } = fixture(t);
  fs.mkdirSync(out);
  write(path.join(out, 'lifepack-build.json'), { sentinel: true });
  fs.appendFileSync(path.join(task, 'instruction.md'), '\nUnreviewed change.\n');
  const result = build(task, out, ['--force']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /package integrity mismatch/);
  assert.deepEqual(read(path.join(out, 'lifepack-build.json')), { sentinel: true });
  assert.ok(root);
});

test('generated directories omitted from the integrity index are never copied into builds', (t) => {
  const { task, out } = fixture(t);
  for (const relative of ['environment/.state', 'tests/node_modules', 'solution/.artifacts']) {
    fs.mkdirSync(path.join(task, relative), { recursive: true });
    fs.writeFileSync(path.join(task, relative, 'untracked.txt'), 'must not be copied');
  }
  const result = build(task, out);
  assert.equal(result.status, 0, result.stderr);
  for (const relative of ['environment/.state', 'tests/node_modules', 'steps/s1/solution/reference/.artifacts']) {
    assert.equal(fs.existsSync(path.join(out, relative)), false, relative);
  }
});

test('unsupported session trigger and reversed session order fail explicitly', (t) => {
  for (const [before, after, message] of [
    ['opened_by: user', 'opened_by: wake-up', /not supported/],
    ['2026-11-19T09:00:00-08:00', '2026-11-15T09:00:00-08:00', /sessions must be in time order/],
  ]) {
    const { root, task, out } = fixture(t);
    const file = path.join(task, 'context/timeline.yaml');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(before, after));
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.equal(fs.existsSync(out), false);
  }
});

test('opening, event and App references cannot read outside their locked input roots', (t) => {
  for (const kind of ['opening', 'event', 'app', 'ignored']) {
    const { root, task, out } = fixture(t);
    const timeline = path.join(task, 'context/timeline.yaml');
    if (kind === 'app') {
      const file = path.join(task, 'environment/workspace/meta.json');
      const meta = read(file);
      meta.apps[0].dir = '../../../../../external-app';
      write(file, meta);
    } else {
      const source = fs.readFileSync(timeline, 'utf8');
      fs.writeFileSync(timeline, kind === 'opening'
        ? source.replace('opening: instruction.md', 'opening: ../../../external.txt')
        : kind === 'ignored'
          ? source.replace('opening: instruction.md', 'opening: .state/external.txt')
          : source.replace('payload: events/elena-2026-11-18.json', 'payload: ../../../../external.json'));
    }
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0, kind);
    assert.match(result.stderr, kind === 'ignored' ? /ignored build input/ : /path must remain inside/, kind);
    assert.equal(fs.existsSync(out), false);
  }
});

test('source locks detect added, changed, removed and executable files', (t) => {
  const root = temporary(t);
  const manifest = { dependencies: [] };
  for (const [id, roots] of Object.entries(SOURCE_ROOTS)) {
    for (const entry of roots) {
      if (path.extname(entry) || entry === 'LICENSE') {
        fs.mkdirSync(path.dirname(path.join(root, entry)), { recursive: true });
        fs.writeFileSync(path.join(root, entry), '{}');
      } else {
        fs.mkdirSync(path.join(root, entry), { recursive: true });
        fs.writeFileSync(path.join(root, entry, 'example.cjs'), 'original');
      }
    }
    manifest.dependencies.push({ id, revision: 'a'.repeat(40), content_snapshot: { algorithm: 'sha256', roots, sha256: sourceHash(root, roots) } });
  }
  assert.doesNotThrow(() => verifyDependencies(root, manifest));
  const file = path.join(root, 'scripts/lifepack/example.cjs');
  fs.appendFileSync(file, 'changed');
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
  fs.writeFileSync(file, 'original');
  fs.chmodSync(file, 0o755);
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
  fs.chmodSync(file, 0o644);
  fs.writeFileSync(path.join(root, 'scripts/lifepack/added.cjs'), 'new');
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
  fs.unlinkSync(path.join(root, 'scripts/lifepack/added.cjs'));
  fs.unlinkSync(file);
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
});

test('source lock rejects symlinks and placeholder revisions', (t) => {
  const root = temporary(t);
  fs.writeFileSync(path.join(root, 'source'), 'content');
  fs.symlinkSync('source', path.join(root, 'link'));
  assert.throws(() => sourceHash(root, ['link']), /symlinks are not supported/);
  assert.throws(() => verifyDependencies(root, { dependencies: [{ id: 'lifepack-harbor-steps', revision: 'the commit' }] }), /exact source commit/);
});


test('task-local App packages are isolated in the build registry and run through Core', (t) => {
  const { root, task, out } = fixture(t);
  const globalRegistryPath = path.join(repo, 'apps.registry.json');
  const originalGlobalRegistry = fs.readFileSync(globalRegistryPath, 'utf8');
  const source = path.join(repo, 'apps/notes');
  const packageDir = path.join(task, 'environment/apps/releasehub');
  const workspaceDir = path.join(task, 'environment/workspace/releasehub');
  fs.mkdirSync(path.dirname(packageDir), { recursive: true });
  fs.cpSync(source, packageDir, { recursive: true });
  const replaceText = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) replaceText(file);
      else {
        const bytes = fs.readFileSync(file);
        if (bytes.includes(0)) continue;
        fs.writeFileSync(file, bytes.toString('utf8').replaceAll('notes', 'releasehub'));
      }
    }
  };
  replaceText(packageDir);
  fs.cpSync(path.join(task, 'environment/workspace/notes'), workspaceDir, { recursive: true });
  replaceText(workspaceDir);
  const metaFile = path.join(task, 'environment/workspace/meta.json');
  const meta = read(metaFile);
  meta.apps.push({ app_id: 'releasehub', version: '1.0.0', account_id: 'releasehub-kai', dir: 'releasehub', package_dir: 'releasehub' });
  write(metaFile, meta);
  const permissionsFile = path.join(task, 'context/permissions.yaml');
  fs.writeFileSync(permissionsFile, fs.readFileSync(permissionsFile, 'utf8').replace('\nstanding_permissions:', '\n  - app: releasehub\n    policies: environment/workspace/releasehub/policies.json\n\nstanding_permissions:'));
  refresh(root);

  const result = build(task, out);
  assert.equal(result.status, 0, result.stderr);
  const registryFile = path.join(out, 'environment/pale/apps.registry.json');
  const registry = read(registryFile);
  assert.ok(registry.apps.some((app) => app.app_id === 'releasehub' && app.path === 'task-apps/releasehub'));
  assert.ok(fs.existsSync(path.join(out, 'environment/pale/task-apps/releasehub/app.json')));
  assert.equal(fs.existsSync(path.join(out, 'environment/apps')), false);
  assert.deepEqual(read(path.join(out, 'lifepack-build.json')).task_apps, [{ app_id: 'releasehub', package_dir: 'releasehub' }]);
  assert.equal(fs.readFileSync(globalRegistryPath, 'utf8'), originalGlobalRegistry, 'task-local Apps must not mutate the repository registry');

  const { createRuntime } = require('../../runtime/core/runtime.cjs');
  const runtime = createRuntime({ registryFile });
  let state = runtime.create('releasehub', 'task-local-app-test');
  const payload = read(path.join(out, 'environment/pale-task/private/seed/releasehub.json'));
  const loaded = runtime.execute(state, 'infra', 'env.load_seed', {
    expected_version: runtime.version(state),
    data: payload.data,
    binding: payload.binding,
    policies: payload.policies,
    virtual_now: meta.simulated_time,
    request_id: 'load-releasehub',
  });
  state = loaded.state;
  assert.equal(loaded.result.status, 'ready');
  assert.ok(runtime.tools(state, 'agent').includes('releasehub.list'));
  const listed = runtime.execute(state, 'agent', 'releasehub.list', {});
  assert.equal(listed.result.status, 'ok');
  assert.ok(listed.result.items.length > 0);
  assert.deepEqual(listed.result.items.map((item) => item.id), payload.data.releasehub.filter((item) => !item.trashed && !item.archived).map((item) => item.id));
  assert.equal(runtime.tools(state, 'agent').includes('env.snapshot'), false);
});

test('task-local App source paths and package identities are checked before build', (t) => {
  for (const mode of ['escape', 'identity', 'version', 'collision', 'manifest-escape']) {
    const { root, task, out } = fixture(t);
    const packageDir = path.join(task, 'environment/apps/releasehub');
    fs.mkdirSync(packageDir, { recursive: true });
    const appManifest = { app_id: mode === 'identity' ? 'other-app' : 'releasehub', version: mode === 'version' ? '2.0.0' : '1.0.0', entrypoint: mode === 'manifest-escape' ? '../outside.cjs' : 'plugin.cjs' };
    write(path.join(packageDir, 'app.json'), appManifest);
    const metaFile = path.join(task, 'environment/workspace/meta.json');
    const meta = read(metaFile);
    meta.apps.push({ app_id: mode === 'collision' ? 'notes' : 'releasehub', version: '1.0.0', dir: 'notes', package_dir: mode === 'escape' ? '../../outside' : 'releasehub' });
    write(metaFile, meta);
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0, mode);
    assert.match(result.stderr, ['escape', 'manifest-escape'].includes(mode) ? /path must remain inside/ : mode === 'version' ? /version must match/ : mode === 'collision' ? /already exists in the repository registry/ : /package identity mismatch/);
    assert.equal(fs.existsSync(out), false);
  }
});

test('CI prints the exact task-adapter source snapshot used by downstream LifePacks', () => {
  const hash = sourceHash(repo, SOURCE_ROOTS['lifepack-harbor-steps']);
  assert.match(hash, /^[a-f0-9]{64}$/);
  console.log('LIFEPACK_ADAPTER_SOURCE_HASH=' + hash);
});
