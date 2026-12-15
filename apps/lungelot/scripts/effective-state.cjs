#!/usr/bin/env node
'use strict';
// The evaluator helper on the command line: reads an env.snapshot result (or its snapshot
// member) from a file or stdin and prints effectiveState(snapshot.data, snapshot.virtual_now) as JSON.
// Usage: node apps/lungelot/scripts/effective-state.cjs <snapshot.json | -> [--at <instant>]
const fs = require('node:fs');
const {effectiveState} = require('../src/time-rules.cjs');

function usage(message) {
  process.stderr.write((message ? message + '\n' : '') + 'Usage: node apps/lungelot/scripts/effective-state.cjs <snapshot.json | -> [--at <instant>]\n');
  process.exit(2);
}
const argv = process.argv.slice(2);
let file = null, at = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--at') { at = argv[++i]; if (!at) usage('--at needs an instant'); }
  else if (file === null) file = argv[i];
  else usage('Unexpected argument ' + argv[i]);
}
if (file === null) usage();
let input;
try { input = JSON.parse(fs.readFileSync(file === '-' ? 0 : file, 'utf8')); } catch (e) { usage('Cannot read a JSON snapshot: ' + e.message); }
const snapshot = input && input.snapshot && typeof input.snapshot === 'object' ? input.snapshot : input;
if (!snapshot || !snapshot.data || typeof snapshot.data !== 'object') usage('The input has no snapshot data.');
const when = at || snapshot.virtual_now;
if (!when) usage('The snapshot has no virtual_now; pass --at.');
process.stdout.write(JSON.stringify(effectiveState(snapshot.data, when), null, 2) + '\n');
