#!/usr/bin/env node
'use strict';
// Writes evidence/logs/<name>.txt: the unedited output of one package command each, with the local checkout
// path replaced by <checkout>. A log is written only when its command exits with 0; otherwise the old log is
// left alone and this script exits with 1.
//
//   node scripts/capture-logs.cjs            run every command below, one after another   (npm run evidence:logs)
//   node scripts/capture-logs.cjs test-mail  run only the named ones
//
// The logs contain wall-clock durations and differ between runs. Commands that are run from the repository
// root (app:verify, runtime/build-contracts.cjs --check, the root npm test) are not captured here: their
// output cannot be stored in the tree they check without changing it.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const appDir = path.resolve(__dirname, '..'), logDir = path.join(appDir, 'evidence/logs');
const others = require('../datasets/evaluation/manifest.json').seeds.map(s => s.slug).filter(s => !['okafor', 'brandt'].includes(s));
const HOUSEHOLDS = [0, 8, 16, 24].map(k => others.slice(k, k + 8));
const LOGS = {
  'package-npm-test': [['npm', 'test']],
  'test-mail': [['npm', 'run', 'test:mail']],
  'test-dataset': [['npm', 'run', 'test:dataset']],
  'dataset-check': [['npm', 'run', 'dataset:check'], ['npm', 'run', 'dataset:report:check']],
  'contracts-check': [['npm', 'run', 'contracts:check'], ['npm', 'run', 'fixtures:check']],
  'evidence-mail-check': [['npm', 'run', 'evidence:mail:check']],
  // The other 30 evaluation households, eight at a time; before the full run, which writes the sequences anew.
  'test-gui-households': HOUSEHOLDS.map(names => ['env', 'PORCHLIGHT_GUI_ONLY=' + names.join(','), 'npm', 'run', 'test:gui']),
  'test-gui': [['npm', 'run', 'test:gui']]
};
function findCheckout() {
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return dir;
  return appDir;
}
const checkout = findCheckout(), names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LOGS);
let failed = 0;
for (const name of names) {
  if (!LOGS[name]) { console.error('Unknown log: ' + name + '. Known: ' + Object.keys(LOGS).join(', ')); process.exitCode = 2; continue; }
  let text = '', ok = true;
  for (const [command, ...args] of LOGS[name]) {
    const result = spawnSync(command, args, {cwd: appDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
    text += '$ ' + [command, ...args].join(' ') + '\n' + (result.stdout || '') + (result.stderr || '') + '[exit code ' + result.status + ']\n\n';
    if (result.status !== 0) { ok = false; break; }
  }
  text = 'Written by scripts/capture-logs.cjs with Node.js ' + process.version + '. Run from apps/porchlight; the checkout path is shown as <checkout>.\n\n' + text.split(checkout).join('<checkout>');
  if (process.env.PORCHLIGHT_PLAYWRIGHT_SIF) text = text.split(path.dirname(path.resolve(process.env.PORCHLIGHT_PLAYWRIGHT_SIF))).join('<container-dir>');
  if (ok) {
    fs.mkdirSync(logDir, {recursive: true});
    fs.writeFileSync(path.join(logDir, name + '.txt'), text);
    console.log('PASS ' + name + ': wrote evidence/logs/' + name + '.txt');
  } else {
    failed++;
    process.stdout.write(text);
    console.error('FAIL ' + name + ': a command exited with a non-zero code; evidence/logs/' + name + '.txt was not written.');
  }
}
if (failed) process.exitCode = 1;
