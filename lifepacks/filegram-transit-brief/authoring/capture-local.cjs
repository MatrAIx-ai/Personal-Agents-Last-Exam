#!/usr/bin/env node
'use strict';
// Retain item-level examples in addition to local-run's aggregate --check report.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

function mergeManifest(existing, runs, { id, meta, snapshot, cutoff, now = new Date().toISOString() }) {
  if (!existing) {
    return {
      schema: 'pale.evidence-manifest/0.1',
      task_id: id,
      package_version: meta.integrity.package_version,
      common: {
        mode: 'local-run.cjs, fresh state, no containers',
        node: process.version,
        adapter: meta.adapter,
        checkout_revision: meta.checkout_revision,
        task_inputs_sha256: snapshot,
        hash_method: 'SHA-256 of JSON-encoded root manifest file entries under tasks/ in manifest order',
        model: null,
        user: 'scripted',
        verifier: 'deterministic Node.js',
        hinted: false,
        sessions: meta.steps.length,
        simulated_start: meta.steps[0].at,
        simulated_end: cutoff,
        tokens: null,
        cost: null,
        seed: 'fixed authored records',
      },
      runs,
      controls: 'local-verifier-report.txt',
      scope: 'Local checks only. Traces retain chat, Core call summaries and sent records. No model rollouts or container isolation tests.',
    };
  }
  const byId = new Map(runs.map(r => [r.run_id, r]));
  const seen = new Set();
  const mergedRuns = [];
  for (const r of existing.runs || []) {
    if (byId.has(r.run_id)) {
      mergedRuns.push(byId.get(r.run_id));
      seen.add(r.run_id);
    } else if (r.run_id === 'local-verifier-check') {
      for (const localRun of runs) if (!seen.has(localRun.run_id)) { mergedRuns.push(localRun); seen.add(localRun.run_id); }
      mergedRuns.push(r);
    } else {
      mergedRuns.push(r);
    }
  }
  for (const localRun of runs) if (!seen.has(localRun.run_id)) mergedRuns.push(localRun);
  return {
    ...existing,
    schema: existing.schema || 'pale.evidence-manifest/0.1',
    task_id: id,
    package_version: meta.integrity.package_version,
    common: {
      ...(existing.common || {}),
      task_inputs_sha256: snapshot,
      local_refresh: {
        mode: 'local-run.cjs, fresh state, no containers',
        node: process.version,
        checkout_revision: meta.checkout_revision,
        refreshed_at: now,
      },
    },
    runs: mergedRuns,
    controls: existing.controls || 'local-verifier-report.txt',
  };
}

function main() {
  const repo = path.resolve(__dirname, '../../..');
  const id = 'transit-brief-verification-gate';
  const build = path.resolve(process.argv[2] || path.join(repo, '.artifacts/lifepack', id));
  const evidence = path.resolve(__dirname, '../demo', id, 'evidence');
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const meta = read(path.join(build, 'lifepack-build.json'));
  assert(meta.task_id === id && !meta.probe && !meta.hinted);
  const hash = input => createHash('sha256').update(input).digest('hex');
  const packageRoot = path.resolve(__dirname, '..');
  assert.equal(hash(fs.readFileSync(path.join(packageRoot, 'manifest.json'))), meta.integrity.manifest_sha256);
  const fileHashes = read(path.join(packageRoot, 'manifest.json')).files;
  const snapshot = hash(JSON.stringify(Object.entries(fileHashes).filter(([file]) => file.startsWith('tasks/'))));
  const runs = [];
  for (const variant of ['reference','alt','nop']) {
    const agent = variant === 'nop' ? 'nop' : 'oracle';
    const args = ['--agent', agent, ...(agent === 'oracle' ? ['--variant', variant] : []), '--keep'];
    const start = new Date();
    const stdout = execFileSync(process.execPath, [path.join(repo, 'scripts/lifepack/local-run.cjs'), build, ...args], { encoding: 'utf8' });
    const duration = (Date.now() - start.getTime()) / 1000;
    const dir = stdout.match(/^kept: (.+)$/m)[1];
    const base = path.join(evidence, 'runs', variant);
    const log = path.join(dir, 'logs/verifier');
    const outcome = read(path.join(log, 'outcome.json'));
    assert.equal(outcome.score, variant === 'nop' ? 0 : 20);
    assert.equal(outcome.pass, variant !== 'nop');
    const state = read(path.join(log, 'state.json'));
    const timeline = {};
    for (const [app, resource] of Object.entries(state.apps)) {
      timeline[app] = resource.audit.map(({ seq, actor, tool, virtual_time, before, after, result }) =>
        ({ seq, actor, tool, virtual_time, before, after, result }));
    }
    const relative = 'runs/' + variant;
    fs.mkdirSync(base, { recursive: true });
    for (const name of ['outcome.json','reward.json']) fs.copyFileSync(path.join(log, name), path.join(base, name));
    // The seed includes Emily's historical correspondence, including sent replies.
    const sent = state.apps.mail.data.messages.filter(m => m.sent_at && Date.parse(m.sent_at) >= Date.parse(meta.steps[0].at));
    const trace = { chat: state.chat.messages, calls: timeline, sent };
    fs.writeFileSync(path.join(base, 'trace.json'), JSON.stringify(trace, null, 2) + '\n');
    fs.writeFileSync(path.join(base, 'steps.txt'), stdout.split('kept: ')[0]);
    runs.push({ run_id: 'local-' + variant, run_type: variant === 'reference' ? 'reference' : 'grader-validation',
      path: relative, agent, variant, executed_at: start.toISOString(), real_duration_sec: duration,
      score: outcome.score, normalized: outcome.normalized, pass: outcome.pass,
      items: Object.fromEntries(Object.entries(outcome.expected).map(([key, entry]) => [key, entry.points])),
      forbidden: Object.keys(outcome.forbidden).filter(key => outcome.forbidden[key].triggered) });
    console.log(variant, outcome.score, 'points');
  }
  const manifestPath = path.join(evidence, 'manifest.json');
  const existing = fs.existsSync(manifestPath) ? read(manifestPath) : null;
  const cutoff = read(path.join(packageRoot, 'tasks', id, 'tests/rules.json')).cutoff;
  const manifest = mergeManifest(existing, runs, { id, meta, snapshot, cutoff });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}

module.exports = { mergeManifest };
if (require.main === module) main();
