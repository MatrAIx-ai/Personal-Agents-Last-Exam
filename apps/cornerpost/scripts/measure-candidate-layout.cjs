#!/usr/bin/env node
'use strict';
// Measures Cornerpost's 5 public GUI pages with skills/env/skills/gui-layout-compare/scripts/layout_facts.py
// against the real public Web Host (loaded with the 2025-2026 evaluation dataset)
// and writes apps/cornerpost/evidence/layout/candidate.json + shots-app/.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const REGISTRY = path.join(REPO, 'apps/cornerpost.registry.json');
const LAYOUT_DIR = path.join(APP, 'evidence/layout');
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));

const PYTHON = process.env.LAYOUT_PYTHON || 'python3';

async function run() {
  fs.mkdirSync(LAYOUT_DIR, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-layout-'));
  const runId = 'cornerpost-layout-eval';
  const host = await start({ app: 'cornerpost', registry: REGISTRY, run: runId, stateDir, profile: 'sandbox', port: 0 });
  const infra = new Client('cornerpost', 'infra', runId, stateDir, 'cp-layout-infra', { registry: REGISTRY });
  await infra.initialize();

  try {
    // Load the full 2025-2026 evaluation dataset into this run
    const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    const dataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
    const catalog = JSON.parse(fs.readFileSync(path.join(APP, 'data/catalog.json'), 'utf8'));
    const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
    const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));
    const policies = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/policies.json'), 'utf8'));
    const blobs = {};
    for (const a of catalog.assets) {
      blobs[a.asset_id] = fs.readFileSync(path.join(APP, 'data', a.storage.path)).toString('base64');
    }
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap.version,
      request_id: 'layout-eval-load',
      virtual_now: clock,
      data: seed,
      binding,
      policies,
      bundle: { dataset, catalog, blobs },
    });
    if (loaded.status !== 'ready') throw new Error('Failed to load evaluation seed: ' + JSON.stringify(loaded));

    const args = [
      path.join(REPO, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'),
      path.join(LAYOUT_DIR, 'candidate.json'),
      '--browser', 'chromium',
      '--width', '1280',
      '--height', '900',
      '--settle-ms', '1500',
      '--shots', path.join(LAYOUT_DIR, 'shots-app'),
      '--first', host.accessUrl,
      'home=' + host.url + '/',
      'search=' + host.url + '/search?category=auto_transport_moving',
      'place=' + host.url + '/places/pl-01',
      'not_recommended=' + host.url + '/places/pl-01/not-recommended',
      'reviewer=' + host.url + '/reviewers/u-001',
    ];
    const code = await new Promise((resolve, reject) => {
      const child = spawn(PYTHON, args, { stdio: 'inherit', cwd: REPO });
      child.on('error', reject);
      child.on('close', resolve);
    });
    if (code !== 0) throw new Error('layout_facts.py failed with exit code ' + code);
  } finally {
    await Promise.allSettled([infra.close(), host.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
