#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const usage = 'Usage: node apps/larkfield-health/dev/load-dataset.cjs <run> [--at INSTANT] [--state-dir DIR] [--registry FILE]';
const argv = process.argv.slice(2);
const OPTIONS = ['--at', '--state-dir', '--registry'];
const options = {}, positional = [];
let problem = null;
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (!arg.startsWith('--')) { positional.push(arg); continue; }
  if (!OPTIONS.includes(arg)) { problem = problem || 'Unknown option ' + arg + '.'; continue; }
  const value = argv[i + 1];
  if (value === undefined || value.startsWith('--') || !value.trim()) { problem = problem || 'Option ' + arg + ' needs a value.'; continue; }
  if (arg in options) { problem = problem || 'Option ' + arg + ' is given twice.'; continue; }
  options[arg] = value;
  i++;
}
if (positional.length > 1) problem = problem || 'Unexpected argument ' + positional[1] + '.';
const [run] = positional;

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run this in the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}

async function main() {
  if (problem) throw Error(problem + ' Nothing was loaded.\n' + usage);
  if (!run) throw Error(usage);
  const lib = require(path.join(__dirname, '..', 'dataset', 'lib.cjs'));
  const { asOf } = require(path.join(__dirname, '..', 'dataset', 'as-of.cjs'));
  const selection = asOf(options['--at'] || lib.END);
  const runtime = runtimeRoot(), root = path.dirname(runtime);
  const { Client } = require(path.join(runtime, 'client.cjs'));
  const stateDir = path.resolve(options['--state-dir'] || path.join(root, '.state'));
  const registry = path.resolve(options['--registry'] || path.join(root, 'apps.registry.json'));
  if (!fs.existsSync(stateDir)) throw Error('No state directory ' + stateDir + '; pass the --state-dir the Web Host uses. Nothing was loaded.');
  if (!/^[-a-zA-Z0-9_]{1,80}$/.test(run) || !fs.existsSync(path.join(stateDir, run, 'larkfield-health.json'))) throw Error('No Larkfield run "' + run + '" in ' + stateDir + '; start the Web Host for that run first, or pass its --state-dir. Nothing was loaded.');
  const infra = new Client('larkfield-health', 'infra', run, stateDir, 'larkfield-dev-load-dataset', { registry });
  try {
    await infra.initialize();
    const snap = await infra.call('env.snapshot');
    if (snap.status !== 'ok') throw Error('Snapshot failed: ' + JSON.stringify(snap));
    const result = await infra.call('env.load_seed', { expected_version: snap.version, data: selection.data, virtual_now: selection.virtual_now, bundle: selection.bundle, request_id: 'dev-load-dataset-' + selection.data.seed_id });
    console.log(JSON.stringify({ status: result.status, run, seed_id: selection.data.seed_id, virtual_now: selection.virtual_now, steps_applied: selection.steps_applied, steps_withheld: selection.steps_withheld, records: selection.summary.records, version: result.version, ...(result.message ? { message: result.message } : {}) }, null, 2));
    if (result.status !== 'ready') process.exitCode = 1;
  } finally {
    await infra.close();
  }
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
