#!/usr/bin/env node
'use strict';
// Starts Kinodex's business page on the public Web Host (runtime/web/server.cjs) with the evaluation dataset
// loaded, and prints the access link. The Host only serves the page and forwards Kinodex's Agent tools; the
// dataset is loaded once, through Infra's env.load_seed, when the run is new. One App instance holds one
// account: --account ines starts a run bound to Ines Calloway's account (examples/task-data/, the same catalog)
// instead of Dana Marsh's evaluation dataset (data/evaluation/).
// Usage, from the repository root:
//   node apps/kinodex/examples/web.cjs [--account dana|ines] [--run web-demo] [--state-dir DIR]
//                                       [--profile sandbox|scenario] [--clock ISO-8601] [--port PORT]
// A restarted Host on an existing run keeps that run's state; use a new --run for a fresh account.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
const runtime = runtimeRoot();
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const pkg = path.resolve(__dirname, '..');
// Ines's task data has no clock of its own; it is written for the fixture clock, which is the dataset clock.
const ACCOUNTS = {dana: 'data/evaluation', ines: 'examples/task-data'};
const reader = account => {
  if (!ACCOUNTS[account]) throw Error('Choose --account dana or --account ines');
  return file => JSON.parse(fs.readFileSync(path.join(pkg, ACCOUNTS[account], file), 'utf8'));
};
const datasetClock = () => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/clock.json'), 'utf8')).initial_time;

// Loads the account's seed into a new run at the given clock. Returns false when the run already holds it (a
// restarted Host never resets state). A new run starts from the package fixture, which is also Dana's account,
// so the loaded bundle's dataset_id tells the two apart; writes and events never change it.
async function loadDataset({registry, stateDir, run, clock, account}) {
  const read = reader(account), infra = new Client('kinodex', 'infra', run, stateDir, 'kinodex-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot'), dataset = read('dataset.json');
    if (snap.snapshot.resources?.bundle?.dataset?.dataset_id === dataset.dataset_id) return false;
    const bundle = structuredClone(snap.snapshot.resources.bundle);
    bundle.dataset = dataset;
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-dataset', data: read('seed.json'),
      binding: read('binding.json'), policies: read('policies.json'), bundle, virtual_now: clock || datasetClock()});
    if (loaded.status !== 'ready') throw Error('Dataset load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

// Starts the Host for one run with the dataset loaded. Used by this script and by tests/browser.cjs.
async function startKinodex({run = 'web-demo', stateDir, profile = 'sandbox', clock, port = 0, account = 'dana'} = {}) {
  reader(account);
  const prepared = prepare(pkg);
  stateDir = path.resolve(stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'kinodex-web-')));
  let host;
  try {
    host = await start({app: 'kinodex', registry: prepared.registry, run, stateDir, profile, port});
    const loaded = await loadDataset({registry: prepared.registry, stateDir, run, clock, account});
    return {...host, account, loaded, close: async () => { await host.close(); prepared.cleanup(); }};
  } catch (e) { if (host) await host.close(); prepared.cleanup(); throw e; }
}

if (require.main === module) {
  const args = {}, names = {'--account': 'account', '--run': 'run', '--state-dir': 'stateDir', '--profile': 'profile', '--clock': 'clock', '--port': 'port'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = names[process.argv[i]], v = process.argv[i + 1];
    if (!k || !v) throw Error('Usage: node apps/kinodex/examples/web.cjs [--account dana|ines] [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--clock ISO] [--port PORT]');
    args[k] = k === 'port' ? Number(v) : v;
  }
  startKinodex(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Run ' + host.run + ' (' + host.account + ') in ' + host.stateDir + (host.loaded ? ' (dataset loaded)' : ' (existing state kept)') + '. Business interface only; management stays on Infra MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {startKinodex};
