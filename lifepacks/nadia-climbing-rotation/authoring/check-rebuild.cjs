#!/usr/bin/env node
'use strict';
// E2 reads the calendar at the end of session 1, which the grader rebuilds from the seed and Core's committed calendar
// rows and receipts before session 2 (tests/test_outcomes.cjs). This check runs every scripted path of
// solution/variants.json through scripts/lifepack/local-run.cjs with the oracle agent and reads the verifier line of
// each session: the grader replays all rows of the snapshot and compares every event's title, times and status with
// the Calendar App's records ("rebuild=ok"). On the snapshot after session 1 that replay is the calendar E2 reads.
// Usage, from the repository root after scripts/lifepack/to-harbor.cjs:
//   node lifepacks/nadia-climbing-rotation/authoring/check-rebuild.cjs .artifacts/lifepack/nadia-climbing-rotation
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const built = process.argv[2];
if (!built) { console.error('Usage: check-rebuild.cjs <built-dir>'); process.exit(2); }
const root = path.join(__dirname, '../../..');
const variants = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/nadia-climbing-rotation/solution/variants.json'), 'utf8')).variants.map((v) => v.id);
let failed = 0;
for (const id of variants) {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts/lifepack/local-run.cjs'), built, '--agent', 'oracle', '--variant', id], { cwd: root, encoding: 'utf8', env: { ...process.env, GEMINI_API_KEY: '' } });
  const lines = (r.stdout || '').split('\n').filter((l) => /^s\d+: /.test(l));
  const ok = r.status === 0 && lines.length === 2 && lines.every((l) => /rebuild=ok/.test(l));
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${id.padEnd(16)} ${lines.map((l) => `${l.slice(0, 3)} ${(/rebuild=(\w+)/.exec(l) || [, '?'])[1]}`).join('  ')}${ok ? '' : `\n      ${(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join('\n      ')}`}`);
}
console.log(failed ? `${failed} of ${variants.length} paths failed` : `all ${variants.length} paths: the replay matches the Calendar records after each session`);
process.exit(failed ? 1 : 0);
