'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SOURCE_ROOTS, sourceHash, packageHashes, verifyDependencies } = require('../../scripts/lifepack/integrity.cjs');

const repo = path.resolve(__dirname, '../..');
const packageDir = path.join(repo, 'examples/lifepacks/offer-start-date');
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
  assert.deepEqual(fs.readFileSync(path.join(out, 'environment/pale-task/private/mcp-apps.txt'), 'utf8').trim().split('\n').sort(),
    ['calendar', 'contacts', 'files', 'mail', 'messages', 'notes', 'tasks']);
  assert.equal(fs.readFileSync(path.join(out, 'environment/pale-task/private/web-apps.txt'), 'utf8'), '');
  assert.doesNotMatch(config, /name = "browser"/);
});

test('a Web-facing App is loaded without exposing its direct MCP connection', (t) => {
  const { root, task, out } = fixture(t);
  const metaFile = path.join(task, 'environment/workspace/meta.json');
  const meta = read(metaFile);
  const files = meta.apps.find((app) => app.app_id === 'files');
  files.agent_interface = 'web';
  write(metaFile, meta);
  refresh(root);

  const result = build(task, out);
  assert.equal(result.status, 0, result.stderr);
  const config = fs.readFileSync(path.join(out, 'task.toml'), 'utf8');
  assert.doesNotMatch(config, /args = \["files"\]/);
  assert.match(config, /name = "browser"[\s\S]*command = "pale-browser"/);
  assert.deepEqual(fs.readFileSync(path.join(out, 'environment/pale-task/private/mcp-apps.txt'), 'utf8').trim().split('\n').sort(),
    ['calendar', 'contacts', 'mail', 'messages', 'notes', 'tasks']);
  assert.equal(fs.readFileSync(path.join(out, 'environment/pale-task/private/web-apps.txt'), 'utf8'), 'files\n');
  assert.match(fs.readFileSync(path.join(out, 'steps/s1/workdir/setup.sh'), 'utf8'),
    /if ! out="\$\(pale-web files 2>&1 > portal-link\.txt\)"; then\n  echo "\$out" \| tee \/logs\/agent\/setup-error\.txt >&2\n  exit 1\nfi/);
  const taskConfig = read(path.join(out, 'environment/pale-task/private/task.json'));
  assert.equal(taskConfig.apps.length, 7);
  assert.deepEqual(taskConfig.interfaces.files, 'web');
  const door = path.join(out, 'environment/pale-task/door');
  const doorEnv = { ...process.env, PALE_ROOT: path.join(out, 'environment/pale'), PALE_TASK_DIR: path.join(out, 'environment/pale-task'), PALE_STATE_DIR: path.join(out, 'state') };
  const directWebApp = spawnSync(door, ['mcp', 'files'], { env: doorEnv, encoding: 'utf8' });
  assert.equal(directWebApp.status, 2);
  assert.match(directWebApp.stderr, /not an MCP-facing App/);
  const wrongWebApp = spawnSync(door, ['web', 'messages'], { env: doorEnv, encoding: 'utf8' });
  assert.equal(wrongWebApp.status, 2);
  assert.match(wrongWebApp.stderr, /not the Web-facing App/);
  // A newline would make grep read the name as two allowlist patterns; reserved names never reach the allowlist.
  for (const [kind, name] of [['web', 'files\nmessages'], ['mcp', 'messages\nfiles'], ['mcp', 'browser'], ['web', 'access-trace'], ['mcp', '']]) {
    const rejected = spawnSync(door, [kind, name], { env: doorEnv, encoding: 'utf8' });
    assert.equal(rejected.status, 2, `${kind} ${JSON.stringify(name)}`);
  }
  const probeOut = `${out}-probe`;
  const probeBuild = build(task, probeOut, ['--probe']);
  assert.equal(probeBuild.status, 0, probeBuild.stderr);
  const probe = fs.readFileSync(path.join(probeOut, 'steps/s1/solution/solve.sh'), 'utf8');
  assert.match(probe, /probe\.sh" s1 "[^"]*" "mail,calendar,notes,messages,tasks,contacts" "files"/);
  const probeWorkspace = path.join(probeOut, 'steps/s1/solution/probe-workspace.sh');
  assert.equal(fs.statSync(probeWorkspace).mode & 0o777, 0o755);
  const webWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-built-probe-'));
  t.after(() => fs.rmSync(webWorkspace, { recursive: true, force: true }));
  fs.writeFileSync(path.join(webWorkspace, 'portal-link.txt'), `http://127.0.0.1:4321/#access=${'a'.repeat(64)}\n`);
  const probeWorkspaceResult = spawnSync('bash', [probeWorkspace, 'files'], { cwd: webWorkspace, encoding: 'utf8' });
  assert.equal(probeWorkspaceResult.status, 0, probeWorkspaceResult.stderr);
  assert.match(probeWorkspaceResult.stdout, /only the Web task's portal-link\.txt/);
});

test('App interface declarations reject unknown values and more than one Web App', (t) => {
  for (const kind of ['unknown', 'multiple']) {
    const { root, task, out } = fixture(t);
    const metaFile = path.join(task, 'environment/workspace/meta.json');
    const meta = read(metaFile);
    meta.apps.find((app) => app.app_id === 'files').agent_interface = kind === 'unknown' ? 'screen' : 'web';
    if (kind === 'multiple') meta.apps.find((app) => app.app_id === 'messages').agent_interface = 'web';
    write(metaFile, meta);
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, kind === 'unknown' ? /agent_interface.*mcp.*web/ : /one Web App/);
    assert.equal(fs.existsSync(out), false);
  }
});

test('the access trace and browser MCP names cannot be App IDs', (t) => {
  for (const reserved of ['access-trace', 'browser']) {
    const { root, task, out } = fixture(t);
    const metaFile = path.join(task, 'environment/workspace/meta.json');
    const meta = read(metaFile);
    const files = meta.apps.find((app) => app.app_id === 'files');
    Object.assign(files, { dir: files.dir || 'files', app_id: reserved });
    write(metaFile, meta);
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, new RegExp(`cannot be named "${reserved}"; that name is reserved`));
    assert.equal(fs.existsSync(out), false);
  }
});

test('the task registry includes an App package that is not in the repository root registry', (t) => {
  const { root, task, out } = fixture(t);
  const appId = 'lyra';
  const workspace = path.join(task, 'environment/workspace', appId);
  fs.mkdirSync(workspace);
  for (const [from, to] of [['fixtures/minimal.json', 'seed.json'], ['fixtures/binding.json', 'binding.json'], ['fixtures/policies.json', 'policies.json']]) {
    fs.copyFileSync(path.join(repo, 'examples/apps', appId, from), path.join(workspace, to));
  }
  const metaFile = path.join(task, 'environment/workspace/meta.json');
  const meta = read(metaFile);
  meta.apps.push({ app_id: appId, version: '1.0.0', account_id: 'lyra-demo', dir: appId });
  write(metaFile, meta);
  refresh(root);

  const result = build(task, out);
  assert.equal(result.status, 0, result.stderr);
  const registry = read(path.join(out, 'environment/pale/apps.registry.json'));
  assert.deepEqual(registry.apps.find((app) => app.app_id === appId), {
    app_id: appId,
    version: '1.0.0',
    path: `examples/apps/${appId}`,
  });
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
