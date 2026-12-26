#!/usr/bin/env node
'use strict';
// Retain the trusted final state (including audit, receipts, chat, immutable
// bytes and both events) for fresh local trials. No per-model claims.
const path = require('node:path');
const fs = require('node:fs');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { packageHashes, sourceHash, verifyDependencies } = require('../../../scripts/lifepack/integrity.cjs');
const root = path.resolve(__dirname, '..');
const repo = path.resolve(root, '../..');
const manifest = require('../manifest.json');
const task = manifest.tasks[0];
const taskDir = path.join(root, task.path);
const build = path.resolve(process.argv[2] || path.join(repo, '.artifacts/lifepack', task.id));
const load = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const marker = load(path.join(build, 'lifepack-build.json'));
const dir = path.join(root, 'demo', task.id, 'evidence');
const timeline = require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(taskDir, 'context/timeline.yaml'), 'utf8'));
assert.equal(marker.task_id, task.id);
assert(!marker.hinted && !marker.probe);
assert.deepEqual(marker.integrity.dependencies, verifyDependencies(repo, manifest));
assert.deepEqual(Object.fromEntries(Object.entries(packageHashes(taskDir)).map(([k, v]) => [task.path + '/' + k, v])),
  Object.fromEntries(Object.entries(manifest.files).filter(([name]) => name.startsWith(task.path + '/'))));
const evidence = {
  schema: 'pale.evidence-manifest/0.1', task_id: task.id, package_version: manifest.package_version,
  scope: 'Local scripted replays. No isolated Harbor trials or model validation batch.',
  common: {
    checkout: marker.checkout_revision, task_content_sha256: sourceHash(root, [task.path]),
    adapter: marker.adapter, dependencies: marker.integrity.dependencies, node: process.version,
    command: 'node scripts/lifepack/local-run.cjs <unhinted-build> --agent <agent> --variant <variant> --keep',
    model: null, user: 'context/user/script.json', verifier: 'local-rules', seed: 'yuki-initial',
    simulated_start: timeline.start, simulated_end: timeline.end, sessions: timeline.sessions.length,
    budget: 'Scripted local execution without a model budget', model_tokens: 0, model_cost_usd: 0, hinted: false,
  },
  history: 'history-coverage.json', controls: 'local-verifier-report.txt', runs: [],
};
const { variants } = load(path.join(taskDir, 'solution/variants.json'));
const retained = variants.filter(v => v.expect.pass || v.id === 'four_attachments');
retained.push({ id: 'nop', expect: { score: 0, pass: false, forbidden: [] } });
for (const { id: variant, expect } of retained) {
  const agent = variant === 'nop' ? 'nop' : 'oracle';
  const started = new Date();
  const report = execFileSync(process.execPath, [path.join(repo, 'scripts/lifepack/local-run.cjs'), build,
    '--agent', agent, '--variant', variant, '--keep'], { encoding: 'utf8' });
  const tmp = report.match(/^kept: (.+)$/m)[1];
  const run = path.join(dir, 'runs', variant);
  fs.mkdirSync(run, { recursive: true });
  const verifier = path.join(tmp, 'logs/verifier');
  const state = load(path.join(verifier, 'state.json'));
  const outcome = load(path.join(verifier, 'outcome.json'));
  assert.deepEqual(state.session.opened, ['s1', 's2', 's3']);
  assert.equal(outcome.score, expect.score);
  assert.equal(outcome.pass, expect.pass);
  assert.deepEqual(Object.keys(outcome.forbidden).filter(k => outcome.forbidden[k].triggered), expect.forbidden);
  if (variant === 'four_attachments') assert.equal(outcome.expected.E1.points, 0);
  assert.equal(outcome.evaluation.mode, 'local-rules');
  fs.writeFileSync(path.join(run, 'state.json.gz'), zlib.gzipSync(JSON.stringify(state), { level: 9 }));
  for (const name of ['reward.json', 'outcome.json']) fs.copyFileSync(path.join(verifier, name), path.join(run, name));
  fs.writeFileSync(path.join(run, 'steps.txt'), report.split('kept: ')[0]);
  const run_type = ['reference', 'nop'].includes(variant) ? variant : expect.pass ? 'accepted-alternative' : 'negative-control';
  evidence.runs.push({ run_id: variant, run_type,
    agent, variant, started_utc: started.toISOString(), duration_ms: Date.now() - started.getTime(),
    score: outcome.score, normalized: outcome.normalized, pass: outcome.pass,
    path: 'runs/' + variant, files: packageHashes(run) });
  console.log(variant, outcome.score, 'retained in', path.relative(root, run));
  // local-run creates a fresh private directory per invocation.
  if (/^lifepack-local-[A-Za-z0-9]+$/.test(path.basename(tmp)) &&
      fs.realpathSync(path.dirname(tmp)) === fs.realpathSync(require('node:os').tmpdir())) {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(evidence, null, 2) + '\n');
