#!/usr/bin/env node
'use strict';
// Usage: node apps/benchline/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--data fixture|evaluation]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) {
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
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));

async function loadEvaluation({registry, stateDir, run}) {
  const infra = new Client('benchline', 'infra', run, stateDir, 'benchline-web-loader', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot'), seed = read('data/evaluation/seed.json');
    if (snap.snapshot.data.jobs.length === seed.jobs.length) return false;
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'web-load-evaluation', data: seed, binding: read('fixtures/binding.json'),
      policies: read('fixtures/policies.json'), bundle: {dataset: read('data/evaluation/dataset.json'), catalog: read('contribution/assets.catalog.json'), blobs: {}},
      virtual_now: read('data/evaluation/clock.json').initial_time});
    if (loaded.status !== 'ready') throw Error('Dataset load failed: ' + (loaded.message || loaded.status));
    return true;
  } finally { await infra.close(); }
}

async function startBenchline({run = 'web-demo', stateDir, profile = 'sandbox', port = 0, data = 'fixture'} = {}) {
  if (!['fixture', 'evaluation'].includes(data)) throw Error('--data is fixture or evaluation');
  const prepared = prepare(pkg);
  stateDir = path.resolve(stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'benchline-web-')));
  let host;
  try {
    host = await start({app: 'benchline', registry: prepared.registry, run, stateDir, profile, port});
    const loaded = data === 'evaluation' ? await loadEvaluation({registry: prepared.registry, stateDir, run}) : false;
    return {...host, loaded, close: async () => { await host.close(); prepared.cleanup(); }};
  } catch (e) { if (host) await host.close(); prepared.cleanup(); throw e; }
}

if (require.main === module) {
  const args = {}, names = {'--run': 'run', '--state-dir': 'stateDir', '--profile': 'profile', '--port': 'port', '--data': 'data'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = names[process.argv[i]], v = process.argv[i + 1];
    if (!k || !v) throw Error('Usage: node apps/benchline/examples/web.cjs [--run RUN] [--state-dir DIR] [--profile sandbox|scenario] [--port PORT] [--data fixture|evaluation]');
    args[k] = k === 'port' ? Number(v) : v;
  }
  startBenchline(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Run ' + host.run + ' in ' + host.stateDir + (host.loaded ? ' (evaluation dataset loaded)' : '') + '. Business interface only; management stays on Infra MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {startBenchline};
