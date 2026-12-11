#!/usr/bin/env node
'use strict';
// Starts Dayline's business page on the public Web Host (runtime/web/server.cjs) with the
// evaluation dataset loaded, and prints the access link. The Host only serves the page and forwards
// Dayline's Agent tools; the dataset is loaded once, through Infra's env.load_seed, when the run is new.
// With --data fixture the run keeps the package's minimal fixture (fixtures/minimal.json) instead: a
// smoke run with one reader and a few editions. With --data real-news it loads the real-news snapshot
// (data/real-news/: recent news from public sources, written by dev/refresh-real-news.cjs) into the run,
// at the snapshot's own clock; nothing is fetched.
// Usage, from the repository root:
//   node apps/dayline/examples/web.cjs [--run web-demo] [--state-dir DIR] [--profile sandbox|scenario]
//                                       [--clock ISO-8601] [--port PORT] [--data evaluation|fixture|real-news]
// A restarted Host on an existing run keeps that run's state; use a new --run for a fresh reader.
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
const DATA = {evaluation: 'data/evaluation', 'real-news': 'data/real-news'};

// Loads a dataset (the evaluation dataset or the real-news snapshot) into a new run at the given clock. Returns
// false when the run already holds it (a restarted Host never resets state).
async function loadDataset({registry, stateDir, run, clock, which}) {
  const read = file => JSON.parse(fs.readFileSync(path.join(pkg, DATA[which], file), 'utf8'));
  const infra = new Client('dayline', 'infra', run, stateDir, 'dayline-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot'), seed = read('seed.json');
    if (snap.snapshot.data.editions.length === seed.editions.length) return false;
    const bundle = {...structuredClone(snap.snapshot.resources.bundle), dataset: read('dataset.json')};
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-' + which, data: seed,
      binding: read('binding.json'), policies: read('policies.json'), bundle, virtual_now: clock || read('clock.json').initial_time});
    if (loaded.status !== 'ready') throw Error('Dataset load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

// Starts the Host for one run with the dataset loaded. Used by this script and by tests/browser.cjs.
async function startDayline({run = 'web-demo', stateDir, profile = 'sandbox', clock, port = 0, data: which = 'evaluation'} = {}) {
  if (!['evaluation', 'fixture', 'real-news'].includes(which)) throw Error('--data is evaluation, fixture or real-news');
  const prepared = prepare(pkg);
  stateDir = path.resolve(stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'dayline-web-')));
  let host;
  try {
    host = await start({app: 'dayline', registry: prepared.registry, run, stateDir, profile, port});
    const loaded = which === 'fixture' ? false : await loadDataset({registry: prepared.registry, stateDir, run, clock, which});
    return {...host, loaded, close: async () => { await host.close(); prepared.cleanup(); }};
  } catch (e) { if (host) await host.close(); prepared.cleanup(); throw e; }
}

if (require.main === module) {
  const args = {}, names = {'--run': 'run', '--state-dir': 'stateDir', '--profile': 'profile', '--clock': 'clock', '--port': 'port', '--data': 'data'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = names[process.argv[i]], v = process.argv[i + 1];
    if (!k || !v) throw Error('Usage: node apps/dayline/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--clock ISO] [--port PORT] [--data evaluation|fixture|real-news]');
    args[k] = k === 'port' ? Number(v) : v;
  }
  startDayline(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Run ' + host.run + ' in ' + host.stateDir + (host.loaded ? (args.data === 'real-news' ? ' (real-news snapshot loaded)' : ' (evaluation dataset loaded)') : args.data === 'fixture' ? ' (minimal fixture)' : ' (existing state kept)') + '. Business interface only; management stays on Infra MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {startDayline};
