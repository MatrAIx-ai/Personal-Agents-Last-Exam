#!/usr/bin/env node
'use strict';
// Package-only reproduction: copies only apps/ladlebox/, runtime/ and the root
// package.json (plus examples/apps/mail/ with --with-mail) into a fresh folder
// and runs the public verifier, the business tests and, optionally, the Mail run there.
//   node apps/ladlebox/tests/package-only.cjs [--with-mail]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {spawnSync} = require('node:child_process');
const {runtimeRoot} = require('../scripts/serve-web.cjs');
const root = path.dirname(runtimeRoot());
const withMail = process.argv.includes('--with-mail');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ladlebox-package-only-'));
const copy = rel => fs.cpSync(path.join(root, rel), path.join(dir, rel), {recursive: true, filter: f => !/[\\/](node_modules|\.state|\.artifacts)([\\/]|$)/.test(f)});
const steps = [];
try {
  copy('apps/ladlebox'); copy('runtime'); copy('package.json');
  if (withMail) copy('examples/apps/mail');
  const run = (name, args, cwd = dir) => {
    const r = spawnSync(process.execPath, args, {cwd, encoding: 'utf8', env: {PATH: process.env.PATH, LANG: 'en_US.UTF-8'}, timeout: 600000, maxBuffer: 16 * 1024 * 1024});
    steps.push({name, status: r.status === 0 ? 'passed' : 'failed', tail: (r.stdout + r.stderr).trim().split('\n').slice(-3).join('\n')});
  };
  run('app:verify', ['runtime/cli.cjs', 'verify', '--app', 'apps/ladlebox', '--output', path.join(dir, 'verify.json')]);
  run('business tests (package folder only)', ['--test', 'tests/business.test.cjs'], path.join(dir, 'apps/ladlebox'));
  run('example run', ['examples/run.cjs'], path.join(dir, 'apps/ladlebox'));
  if (withMail) run('Mail connected run', ['apps/ladlebox/tests/mail.integration.cjs']);
  else {
    // Without Mail the integration must fail loudly, not pass.
    const r = spawnSync(process.execPath, ['apps/ladlebox/tests/mail.integration.cjs'], {cwd: dir, encoding: 'utf8', timeout: 120000});
    steps.push({name: 'Mail run without Mail fails loudly', status: r.status !== 0 && /Mail 1\.3\.0 is required/.test(r.stderr) ? 'passed' : 'failed', tail: r.stderr.trim().split('\n').slice(-1)[0]});
  }
} finally {
  fs.rmSync(dir, {recursive: true, force: true});
}
for (const s of steps) console.log(`${s.status === 'passed' ? '✔' : '✖'} ${s.name}${s.status === 'passed' ? '' : '\n' + s.tail}`);
console.log(`Package-only copy: ${fs.existsSync(dir) ? '' : 'removed after the run; '}contents were apps/ladlebox/, runtime/, package.json${withMail ? ', examples/apps/mail/' : ''}.`);
if (steps.some(s => s.status !== 'passed')) process.exitCode = 1;
