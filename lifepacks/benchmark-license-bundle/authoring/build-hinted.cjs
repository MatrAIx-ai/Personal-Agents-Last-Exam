#!/usr/bin/env node
'use strict';

// Build the standard hinted Harbor package, then put each dated hint in the
// corresponding session instruction. The unhinted package uses the stock adapter.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const repo = path.resolve(__dirname, '../../..');
const task = path.resolve(__dirname, '../tasks/benchmark-license-bundle');
const outIndex = process.argv.indexOf('--out');
if (outIndex < 0 || !process.argv[outIndex + 1]) {
  console.error('Usage: node authoring/build-hinted.cjs --out <dir>');
  process.exit(2);
}
const out = path.resolve(process.argv[outIndex + 1]);
const startingHint = fs.readFileSync(path.join(task, 'tests/hints.md'), 'utf8').trim();
const firstHint = fs.readFileSync(path.join(task, 'tests/hints/s1.md'), 'utf8').trim();
if (startingHint !== firstHint) throw new Error('tests/hints.md must match the s1 hint');
execFileSync(process.execPath, [path.join(repo, 'scripts/lifepack/to-harbor.cjs'), task, '--out', out, '--hinted', '--force'], { cwd: repo, stdio: 'inherit' });
for (const session of ['s2', 's3']) {
  const file = path.join(out, 'steps', session, 'instruction.md');
  const text = fs.readFileSync(file, 'utf8');
  if (text.split(startingHint).length !== 2) throw new Error(`expected one starting hint in ${file}`);
  const hint = fs.readFileSync(path.join(task, 'tests/hints', `${session}.md`), 'utf8').trim();
  fs.writeFileSync(file, text.replace(startingHint, hint));
}
