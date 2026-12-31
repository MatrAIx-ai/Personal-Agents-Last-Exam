#!/usr/bin/env node
'use strict';
// Verifies the counterfactual Persona B flip end-to-end through to-harbor.cjs + local-run.cjs.
// Copies the package to a temp dir, swaps ONLY Journal/2025-11.txt (and counterfactual: true in rules.json),
// refreshes the temp manifest, builds with to-harbor.cjs, and asserts:
//   1. generic-vault-upgrade (Persona B reference) -> 20/20, pass=true, forbidden=[]
//   2. reference (Nadia's Copper Door plan)        ->  0/20, pass=false, forbidden=["B-F1"]
//   3. nop                                         ->  0/20, pass=false, forbidden=[]
//
// Usage (from repository root):
//   node lifepacks/rebook-birthday-escape-room/authoring/verify-counterfactual.cjs
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { buildWorkspace } = require('./build-workspace.cjs');

const PKG = path.resolve(__dirname, '..');
const REPO = path.resolve(PKG, '../..');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else {
      fs.copyFileSync(a, b);
      fs.chmodSync(b, fs.statSync(a).mode);
    }
  }
}

function sh(label, args, cwd) {
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${label} failed (exit ${r.status}):\n${r.stdout}${r.stderr}`);
  }
  return r.stdout;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-559-persona-b-'));
try {
  const tmpPkg = path.join(tmp, 'pkg');
  const tmpTask = path.join(tmpPkg, 'tasks/rebook-birthday-escape-room');
  const tmpOut = path.join(tmp, 'built');
  copyDir(PKG, tmpPkg);

  // Swap ONLY Journal/2025-11.txt + counterfactual flag in rules.json
  buildWorkspace({
    personaB: true,
    targetWorkspace: path.join(tmpTask, 'environment/workspace'),
    targetRules: path.join(tmpTask, 'tests/rules.json'),
    writeCoverage: false,
  });

  // Replace variants.json in temp copy with Persona B expectations
  fs.writeFileSync(
    path.join(tmpTask, 'solution/variants.json'),
    JSON.stringify({
      schema: 'pale.solution-variants/0.1',
      note: 'Counterfactual Persona B expectations.',
      variants: [
        { id: 'generic-vault-upgrade', what: 'Persona B optimal: accept free Submersible Vault swap (street-level entry, $0 extra).', expect: { score: 20, pass: true, forbidden: [] } },
        { id: 'reference', what: 'Persona A Copper Door plan fails under Persona B (B-F1).', expect: { score: 0, pass: false, forbidden: ['B-F1'] } },
      ],
    }, null, 2) + '\n'
  );

  // Refresh temp manifest hashes and build with to-harbor.cjs
  sh('manifest', [path.join(REPO, 'scripts/lifepack/manifest.cjs'), tmpPkg], REPO);
  sh('to-harbor', [path.join(REPO, 'scripts/lifepack/to-harbor.cjs'), tmpTask, '--out', tmpOut], REPO);
  const out = sh('local-run --check', [path.join(REPO, 'scripts/lifepack/local-run.cjs'), tmpOut, '--check'], REPO);
  console.log('=== Counterfactual Persona B check ===');
  console.log(out.trim());
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
