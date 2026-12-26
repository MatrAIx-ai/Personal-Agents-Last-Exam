#!/usr/bin/env node
'use strict';
// Starts Tallyhorn's business page on the public Web Host (runtime/web/server.cjs) with the evaluation
// dataset loaded, and prints the access link. The Host only serves the page and forwards Tallyhorn's Agent
// tools; the dataset is loaded once, through Infra's env.load_seed, when the run is new. One App instance
// holds one account: --account noa starts a run bound to Noa Petrakis's account (data/evaluation/noa/, no
// fantasy team) instead of Ines Albarran's (data/evaluation/). --fixture serves the smoke fixture instead
// (fixtures/minimal.json, Ines's account at the fixture's own clock): the run starts from the package fixture and no
// dataset is loaded.
// Usage, from the repository root:
//   node apps/tallyhorn/examples/web.cjs [--account ines|noa | --fixture] [--run web-demo] [--state-dir DIR]
//                                        [--profile sandbox|scenario] [--clock ISO-8601] [--port PORT]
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
const ACCOUNTS = {ines: 'data/evaluation', noa: 'data/evaluation/noa'};
const reader = account => {
  if (!ACCOUNTS[account]) throw Error('Choose --account ines or --account noa');
  return file => JSON.parse(fs.readFileSync(path.join(pkg, ACCOUNTS[account], file), 'utf8'));
};

// Loads the account's evaluation seed into a new run at the given clock. Returns false when the run already
// holds it (a restarted Host never resets state).
async function loadDataset({registry, stateDir, run, clock, account}) {
  const read = reader(account), infra = new Client('tallyhorn', 'infra', run, stateDir, 'tallyhorn-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot'), seed = read('seed.json');
    if (snap.snapshot.data.account_id === seed.account_id && snap.snapshot.data.games.length === seed.games.length) return false;
    const catalog = JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8'));
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-dataset', data: seed,
      binding: read('binding.json'), policies: read('policies.json'), bundle: {dataset: read('dataset.json'), catalog, blobs: {}},
      virtual_now: clock || read('clock.json').initial_time});
    if (loaded.status !== 'ready') throw Error('Dataset load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

// Starts the Host for one run with the dataset loaded. Used by this script and by tests/browser.cjs.
async function startTallyhorn({run = 'web-demo', stateDir, profile = 'sandbox', clock, port = 0, account = 'ines', fixture = false} = {}) {
  reader(account);
  const prepared = prepare(pkg);
  stateDir = path.resolve(stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'tallyhorn-web-')));
  let host;
  try {
    host = await start({app: 'tallyhorn', registry: prepared.registry, run, stateDir, profile, port});
    const loaded = fixture ? false : await loadDataset({registry: prepared.registry, stateDir, run, clock, account});
    return {...host, account, loaded, close: async () => { await host.close(); prepared.cleanup(); }};
  } catch (e) { if (host) await host.close(); prepared.cleanup(); throw e; }
}

if (require.main === module) {
  const args = {}, names = {'--account': 'account', '--run': 'run', '--state-dir': 'stateDir', '--profile': 'profile', '--clock': 'clock', '--port': 'port'};
  for (let i = 2; i < process.argv.length; i += 2) {
    if (process.argv[i] === '--fixture') { args.fixture = true; i--; continue; }
    const k = names[process.argv[i]], v = process.argv[i + 1];
    if (!k || !v) throw Error('Usage: node apps/tallyhorn/examples/web.cjs [--account ines|noa | --fixture] [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--clock ISO] [--port PORT]');
    args[k] = k === 'port' ? Number(v) : v;
  }
  startTallyhorn(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Run ' + host.run + ' (' + host.account + ') in ' + host.stateDir + (args.fixture ? ' (smoke fixture)' : host.loaded ? ' (evaluation dataset loaded)' : ' (existing state kept)') + '. Business interface only; management stays on Infra MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {startTallyhorn};
