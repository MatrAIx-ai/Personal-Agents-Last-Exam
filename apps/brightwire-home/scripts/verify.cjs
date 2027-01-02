#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '../../..');
const reportDir = path.resolve(root, process.env.PALE_REPORT_DIR || '.artifacts');
fs.mkdirSync(reportDir, {recursive: true});
const stages = [
  ['brightwire-home', ['runtime/cli.cjs', 'verify', '--app', 'apps/brightwire-home', '--output', path.join(reportDir, 'brightwire-home.json')]],
  ['brightwire-home-runtime', ['--test', 'apps/brightwire-home/tests/runtime.test.cjs', 'apps/brightwire-home/tests/mail-integration.test.cjs', 'apps/brightwire-home/tests/images.test.cjs', 'apps/brightwire-home/tests/clock.test.cjs']]
];
for (const [name, args] of stages) {
  const r = spawnSync(process.execPath, args, {cwd: root, stdio: 'inherit'});
  if (r.error) console.error(r.error.message);
  if (r.status !== 0) {
    console.error('FAILED: ' + name);
    process.exitCode = 1;
  } else {
    console.log('PASSED: ' + name);
  }
}
