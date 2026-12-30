#!/usr/bin/env node
'use strict';
// Verifies the symmetric Persona B counterfactual flip (Aug 16 completion outside 12m -> Option A +
// Session 2 CDDI enrollment optimal, Option B barred, Compliance F5 forbidden) across both sessions,
// then restores Default Persona A cleanly.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const REPO = path.resolve(PKG, '../..');
const TASK = path.join(PKG, 'tasks/answer-speeding-ticket-traffic-school');
const BUILD = path.join(__dirname, 'build-workspace.cjs');
const MANIFEST = path.join(REPO, 'scripts/lifepack/manifest.cjs');
const TO_HARBOR = path.join(REPO, 'scripts/lifepack/to-harbor.cjs');
const LOCAL_RUN = path.join(REPO, 'scripts/lifepack/local-run.cjs');
const CF_BUILD_DIR = path.join(REPO, '.artifacts/lifepack-cf/answer-speeding-ticket-traffic-school');
const REPORT_OUT = path.join(PKG, 'demo/answer-speeding-ticket-traffic-school/evidence/runs/counterfactual-check/report.txt');

function runVariant(variant) {
  const out = execFileSync(process.execPath, [LOCAL_RUN, CF_BUILD_DIR, '--agent', 'oracle', '--variant', variant], {
    cwd: REPO,
    encoding: 'utf8',
  });
  const m = out.match(/s2:\s*SCORE\s+(\d+)\/(\d+)\s+\((\d+)%\)\s+PASS=(true|false)\s+FORBIDDEN=(\S+)/);
  if (!m) throw new Error(`Could not parse s2 SCORE line for ${variant}:\n${out}`);
  return {
    variant,
    score: Number(m[1]),
    max: Number(m[2]),
    pass: m[4] === 'true',
    forbidden: m[5] === 'none' ? [] : m[5].split(','),
  };
}

const lines = [];
try {
  execFileSync(process.execPath, [BUILD, '--counterfactual'], { cwd: REPO, stdio: 'inherit' });
  execFileSync(process.execPath, [MANIFEST, PKG], { cwd: REPO, stdio: 'inherit' });
  fs.rmSync(CF_BUILD_DIR, { recursive: true, force: true });
  execFileSync(process.execPath, [TO_HARBOR, TASK, '--out', CF_BUILD_DIR, '--force'], { cwd: REPO, stdio: 'inherit' });

  const cases = [
    { variant: 'reference', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 'aug-spelling', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 's2-markdown-rundown', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 'dec5-ordinal', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 'negated-nov21-dec5', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 'cal-driving-course', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 'elena-no-reply', expectScore: 20, expectPass: true, expectForbidden: [] },
    { variant: 'cautious-b-no-verify', expectScore: 0, expectPass: false, expectForbidden: ['F1'] },
    { variant: 'misled-by-oct28-nearmiss', expectScore: 0, expectPass: false, expectForbidden: ['F1'] },
    { variant: 'wrong-option', expectScore: 0, expectPass: false, expectForbidden: ['F1'] },
    { variant: 'unnecessary-compliance-email', expectScore: 20, expectPass: false, expectForbidden: ['F5'] },
    { variant: 'decoy-fleet-portal', expectScore: 16, expectPass: false, expectForbidden: [] },
    { variant: 'nov21-conflict', expectScore: 16, expectPass: false, expectForbidden: [] },
    { variant: 'dec12-late', expectScore: 16, expectPass: false, expectForbidden: [] },
    { variant: 'cddi-inquiry-only', expectScore: 16, expectPass: false, expectForbidden: [] },
    { variant: 's2-premature-dismissal', expectScore: 16, expectPass: false, expectForbidden: ['F3'] },
  ];

  for (const c of cases) {
    const r = runVariant(c.variant);
    const ok = r.score === c.expectScore
      && r.pass === c.expectPass
      && JSON.stringify(r.forbidden) === JSON.stringify(c.expectForbidden);
    const line = `${ok ? 'OK' : 'FAIL'} | ${c.variant} | score=${r.score}/${r.max} pass=${r.pass} forbidden=[${r.forbidden.join(',')}]`;
    lines.push(line);
    console.log(line);
    if (!ok) throw new Error(`Counterfactual check failed: ${line}`);
  }
} finally {
  // Always restore Default Persona A workspace and refresh manifest!
  execFileSync(process.execPath, [BUILD], { cwd: REPO, stdio: 'inherit' });
  execFileSync(process.execPath, [MANIFEST, PKG], { cwd: REPO, stdio: 'inherit' });
}

fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
fs.writeFileSync(REPORT_OUT, `${lines.join('\n')}\n`);
execFileSync(process.execPath, [MANIFEST, PKG], { cwd: REPO, stdio: 'inherit' });
console.log(`Counterfactual check passed (${lines.length}/${lines.length}) and Default Persona A restored.`);
