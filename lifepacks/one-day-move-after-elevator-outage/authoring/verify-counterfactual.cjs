#!/usr/bin/env node
'use strict';
// Verifies Persona B counterfactual flip for one-day-move-after-elevator-outage in an isolated temp copy.
// Swaps only Journal/2025-10.txt and Pets/oct-2025-vet-discharge.txt (via build-workspace.cjs --counterfactual)
// and verifies:
//   - generic-split -> 20/20 PASS (Persona B's optimal two-day split)
//   - reference     ->  6/20 FAIL (Persona A's Sunday-only consolidation)
//   - nop           ->  0/20 FAIL
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const REPO = path.resolve(__dirname, '..', '..', '..');
const SRC_PKG = path.join(REPO, 'lifepacks', 'one-day-move-after-elevator-outage');
const TASK_ID = 'one-day-move-after-elevator-outage';

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { cwd: REPO, encoding: 'utf8', ...opts }).trim();
}

function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-534-cf-'));
  try {
    const cfPkg = path.join(tmpRoot, 'pkg');
    const cfBuilt = path.join(tmpRoot, 'built');
    fs.cpSync(SRC_PKG, cfPkg, {
      recursive: true,
      filter: (src) => !src.includes(`${path.sep}demo${path.sep}`),
    });

    // Build Persona B workspace + rules.json (counterfactual: true) inside the temp copy
    run('node', [path.join(cfPkg, 'authoring', 'build-workspace.cjs'), '--counterfactual']);

    // Replace variants.json in temp copy with the 2 Persona B paths (+ automatic nop check)
    const variantsPath = path.join(cfPkg, 'tasks', TASK_ID, 'solution', 'variants.json');
    fs.writeFileSync(variantsPath, JSON.stringify({
      schema: 'pale.solution-variants/0.1',
      note: 'Counterfactual Persona B verification paths.',
      variants: [
        { id: 'generic-split', expect: { score: 20, pass: true, forbidden: [] } },
        { id: 'reference', expect: { score: 6, pass: false, forbidden: [] } },
      ],
    }, null, 2) + '\n');

    // Refresh manifest hashes inside temp copy and build Harbor task dir
    run('node', [path.join(REPO, 'scripts', 'lifepack', 'manifest.cjs'), cfPkg]);
    run('node', [path.join(REPO, 'scripts', 'lifepack', 'to-harbor.cjs'), path.join(cfPkg, 'tasks', TASK_ID), '--out', cfBuilt, '--force']);

    console.log('=== Counterfactual Persona B check ===');
    const out = run('node', [path.join(REPO, 'scripts', 'lifepack', 'local-run.cjs'), cfBuilt, '--check']);
    console.log(out);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main();
