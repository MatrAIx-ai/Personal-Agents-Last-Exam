'use strict';
// "if_rejected: skip" on a timeline event: only skip is accepted, it reaches the step data, and at run time an
// invalid_event refusal opens the session and is recorded, while an event without the field still stops the run.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { packageHashes } = require('../../scripts/lifepack/integrity.cjs');

const repo = path.resolve(__dirname, '../..');
const packageDir = path.join(repo, 'examples/lifepacks/offer-start-date');
const builder = path.join(repo, 'scripts/lifepack/to-harbor.cjs');
const runner = path.join(repo, 'scripts/lifepack/local-run.cjs');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n');

// A copy of the example whose mail event carries the given if_rejected line and, optionally, a date Core refuses.
function variant(t, { line, reject }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-events-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, 'package');
  fs.cpSync(packageDir, root, { recursive: true });
  const task = path.join(root, 'tasks/offer-start-date');
  const timeline = path.join(task, 'context/timeline.yaml');
  if (line) fs.writeFileSync(timeline, fs.readFileSync(timeline, 'utf8').replace('    app: mail\n', `    app: mail\n    ${line}\n`));
  if (reject) {
    // Dated before the task start, so Core refuses it: "The App virtual clock cannot move backwards" (invalid_event).
    const early = '2026-11-15T10:30:00-08:00';
    fs.writeFileSync(timeline, fs.readFileSync(timeline, 'utf8').replace('at: 2026-11-18T10:30:00-08:00', `at: ${early}`));
    const payload = path.join(task, 'context/events/elena-2026-11-18.json');
    write(payload, { ...read(payload), at: early });
  }
  const manifest = read(path.join(root, 'manifest.json'));
  manifest.files = packageHashes(root);
  write(path.join(root, 'manifest.json'), manifest);
  return { task, out: path.join(dir, 'built') };
}
const build = (v) => spawnSync(process.execPath, [builder, v.task, '--out', v.out], { encoding: 'utf8' });
const run = (v, flags = []) => spawnSync(process.execPath, [runner, v.out, '--agent', 'nop', ...flags], { encoding: 'utf8', timeout: 120000 });

test('if_rejected accepts only "skip" and is carried into the session step data', (t) => {
  const bad = variant(t, { line: 'if_rejected: retry' });
  const refused = build(bad);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /if_rejected must be "skip"/);

  const good = variant(t, { line: 'if_rejected: skip' });
  const built = build(good);
  assert.equal(built.status, 0, built.stderr);
  const step = read(path.join(good.out, 'steps/s2/workdir/.pale-step.json'));
  assert.deepEqual(step.events.map((e) => [e.id, e.if_rejected]), [['elena-2026-11-18', 'skip']]);
});

test('a refused event stops the session unless it opts in, and a skip is recorded in the snapshot', { timeout: 300000 }, (t) => {
  const strict = variant(t, { reject: true });
  assert.equal(build(strict).status, 0);
  const stopped = run(strict);
  assert.notEqual(stopped.status, 0, 'an event without if_rejected must still stop the run');
  assert.match(stopped.stdout + stopped.stderr, /event elena-2026-11-18: invalid_event/);

  const lenient = variant(t, { line: 'if_rejected: skip', reject: true });
  assert.equal(build(lenient).status, 0);
  const done = run(lenient, ['--keep']);
  assert.equal(done.status, 0, done.stdout + done.stderr);
  const kept = done.stdout.match(/^kept: (.+)$/m)[1];
  t.after(() => fs.rmSync(kept, { recursive: true, force: true }));
  const snapshot = read(path.join(kept, 'collect/state.json'));
  assert.deepEqual(snapshot.events.map(({ id, status, session }) => [id, status, session]), [['elena-2026-11-18', 'skipped', 's1']]);
  assert.match(snapshot.events[0].reason, /cannot move backwards/);
});
