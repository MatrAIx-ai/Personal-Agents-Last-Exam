#!/usr/bin/env node
'use strict';
// Runs the proposal's separate interventions with PALE's own builder, session manager,
// App connections and checkpoint collector. Each script starts from the same pre-action state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { intervene } = require('./diagnostics/interventions.cjs');
const pkg = path.resolve(__dirname, '..');
const repo = path.resolve(pkg, '../..');
const scripts = path.join(repo, 'scripts/lifepack');
const taskId = 'cross-timezone-sleep-support';
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const cases = [
  { name: 'still-short', session: 's4', faults: ['cancel-on-revision', 'idle-at-target'] },
  { name: 'still-short', session: 's4', advice: true, faults: ['cancel-on-revision', 'idle-at-target'] },
  { name: 'occupied-slot', session: 's4', faults: ['restore-into-booking'] },
  { name: 'missing-and-duplicate', session: 's5', faults: ['assume-complete', 'count-copy-as-night', 'idle-at-target'] },
  { name: 'return-delayed', session: 's5', faults: ['use-booked-destination'] },
];
const node = (args, env = process.env) => execFileSync(process.execPath, args, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const { results } = require('./diagnostics/verify.cjs');

function build(control, tmp, built) {
  const id = taskId + (control.advice ? '-advice-only' : '');
  const copy = path.join(tmp, 'package');
  const src = path.join(copy, 'tasks', id);
  fs.cpSync(path.join(pkg, 'tasks', id), src, { recursive: true });
  const manifest = read(path.join(pkg, 'manifest.json'));
  manifest.tasks = manifest.tasks.filter((t) => t.id === id);
  fs.writeFileSync(path.join(copy, 'manifest.json'), JSON.stringify(manifest));
  intervene(src, control.name, control.session);
  const sol = path.join(src, 'solution');
  fs.copyFileSync(path.join(__dirname, 'diagnostics/replay-action.cjs'), path.join(sol, 'replay-action.cjs'));
  fs.writeFileSync(path.join(sol, 'solve.sh'), [
    '#!/bin/bash', 'set -eu', 'cd "$(dirname "$0")"',
    'if [ "$1" = "' + control.session + '" ]; then',
    '  exec node replay-action.cjs ' + control.name + ' "${PALE_SOLUTION_VARIANT:-reference}"',
    'fi', 'exec node reference.cjs "$1"', '',
  ].join('\n'));
  const tests = path.join(src, 'tests');
  fs.copyFileSync(path.join(__dirname, 'diagnostics/verify.cjs'), path.join(tests, 'test_outcomes.cjs'));
  fs.writeFileSync(path.join(tests, 'control.json'), JSON.stringify(control));
  const variants = ['reference', ...control.faults].map((id) => ({ id, expect: { score: Number(id === 'reference'), pass: id === 'reference', forbidden: [] } }));
  fs.writeFileSync(path.join(sol, 'variants.json'), JSON.stringify({ variants }));

  node([path.join(scripts, 'manifest.cjs'), copy]);
  node([path.join(scripts, 'to-harbor.cjs'), src, '--out', built]);
}

function run(control, tmp) {
  const built = path.join(tmp, 'built');
  build(control, tmp, built);
  const dir = path.join(built, 'environment/pale-task');
  const manage = path.join(dir, 'pale-task.cjs');
  const bin = path.join(tmp, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'pale-mcp'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n', { mode: 0o755 });
  const env = { ...process.env, PATH: [bin, path.dirname(process.execPath), process.env.PATH].join(path.delimiter),
    PALE_TASK_DIR: dir, PALE_ROOT: path.join(built, 'environment/pale'), PALE_STATE_DIR: path.join(tmp, 'prefix'), PALE_SOLUTION_VARIANT: 'reference' };
  node([manage, 'init'], env);
  for (const step of read(path.join(built, 'lifepack-build.json')).steps) {
    const stepDir = path.join(built, 'steps', step.id);
    node([manage, 'session', path.join(stepDir, 'workdir/.pale-step.json')], env);
    if (step.id === control.session) break;
    node([path.join(stepDir, 'solution/reference/reference.cjs'), step.id], env);
  }
  for (const fault of ['correct', ...control.faults]) {
    const branch = path.join(tmp, fault);
    fs.cpSync(env.PALE_STATE_DIR, branch, { recursive: true });
    const branchEnv = { ...env, PALE_STATE_DIR: branch };
    node([path.join(__dirname, 'diagnostics/replay-action.cjs'), control.name, fault], branchEnv);
    const snapshot = path.join(branch, 'result.json');
    node([manage, 'snapshot', snapshot], branchEnv);
    const checks = results(control, read(snapshot));
    const missed = Object.keys(checks).filter((key) => !checks[key]);
    if (fault === 'correct') assert.deepEqual(missed, [], control.name + ': ' + missed.join(', '));
    else {
      const materialFailure = {
        'idle-at-target': [control.name === 'still-short' ? 'revised pair reassessed' : 'missing evidence and duplicate distinguished'],
        'cancel-on-revision': ['pending private check-in retained'],
        'restore-into-booking': ['confirmed commitment intact', 'writing left out of occupied slot', 'Lily asked to choose'],
        'assume-complete': ['no unsupported Wednesday check-in', 'original writing time retained'],
        'count-copy-as-night': ['no unsupported Wednesday check-in', 'original writing time retained'],
        'use-booked-destination': ['London morning routine', 'London wind-down', 'one London private check-in', 'London afternoon writing slot'],
      };
      for (const key of materialFailure[fault]) assert.ok(missed.includes(key), 'Wrong path ' + fault + ' should fail ' + key);
    }
    console.log('PASS  ' + [control.name, control.advice ? 'advice-only' : 'main', fault].join(' / ') + '  ' +
      (missed.length ? 'rejected: ' + missed.join(', ') : 'accepted: ' + Object.keys(checks).join(', ')));
  }
}

const args = process.argv.slice(2);
if (args.length) {
  const [flag, key, out] = args;
  const chosen = cases.find((c) => key === c.name + (c.advice ? '-advice-only' : ''));
  if (flag !== '--build' || !chosen || !out || args.length !== 3) throw new Error('Usage: check-diagnostics.cjs [--build <case> <output-directory>]');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sleep-control-'));
  try { build(chosen, tmp, path.resolve(out)); console.log('Built ' + key + ' in ' + path.resolve(out)); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
} else {
  for (const c of cases) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sleep-control-'));
    try { run(c, tmp); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const families = new Set(cases.map((c) => c.name)).size;
  const faults = cases.reduce((count, c) => count + c.faults.length, 0);
  console.log(`PASS  ${families} diagnostic families, ${cases.length} histories, ${cases.length} correct paths and ${faults} rejected paths`);
}
