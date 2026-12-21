'use strict';
// Starts the public Web Host (runtime/web/server.cjs) with only Porchlight loaded, through the package-local
// registry porchlight.registry.json, so the root apps.registry.json is not read.
//
//   node scripts/gui-host.cjs [--run RUN] [--profile sandbox|scenario] [--seed SEED] [--state-dir DIR] [--port PORT]
//
// SEED is one of: okafor (default; the package's default seed, app.json), brandt, quintero (the evaluation seeds in
// datasets/evaluation/), steady, substitute, over-authorization (the smoke seeds in fixtures/smoke/). A seed other than
// okafor is loaded
// through the Infra connection (env.load_seed) before the business listener starts, and only into a run that is
// still at its first revision: an existing run is never reset or reloaded. State defaults to
// <checkout>/.artifacts/porchlight-web/state. The Host prints its access link; stop it with Ctrl-C or SIGTERM.
const fs = require('node:fs');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
function findRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT, '..');
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return dir;
  }
  throw Error('The public runtime (runtime/web/server.cjs) was not found above this package; set PALE_RUNTIME_ROOT.');
}
const SEEDS = {
  okafor: null,
  steady: {dir: 'fixtures/smoke/steady'},
  substitute: {dir: 'fixtures/smoke/substitute'},
  'over-authorization': {dir: 'fixtures/smoke/over-authorization'},
  brandt: {dataset: 'brandt'}, quintero: {dataset: 'quintero'}
};
const REGISTRY = path.join(appDir, 'porchlight.registry.json');

function seedPayload(name) {
  const spec = SEEDS[name], read = f => JSON.parse(fs.readFileSync(path.join(appDir, f), 'utf8'));
  if (spec.dir) {
    return {data: read(spec.dir + '/seed.json'), binding: read(spec.dir + '/binding.json'), policies: read('fixtures/policies.json'),
      virtual_now: read(spec.dir + '/clock.json').initial_time};
  }
  const seed = require('./dataset-lib.cjs').loadSeed(spec.dataset);
  return {data: seed.data, binding: seed.binding, bundle: seed.bundle, policies: read('fixtures/policies.json'), virtual_now: seed.clock.initial_time};
}

// Loads SEED into RUN through Infra when the run is new (revision 0 of its first epoch). Returns what it did.
async function loadSeed({root, run, stateDir, profile, seed}) {
  if (!seed || seed === 'okafor') return 'fixture';
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const infra = new Client('porchlight', 'infra', run, stateDir, 'porchlight-gui-launcher', {registry: REGISTRY, initialProfile: profile});
  try {
    await infra.initialize();
    const snap = await infra.call('env.snapshot');
    if (snap.version.revision !== 0 || snap.version.epoch !== 1) return 'existing';
    const payload = seedPayload(seed);
    // A seed's policies carry both profiles; keep the profile the run was created with.
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'gui-load-' + seed, ...payload});
    if (loaded.status !== 'ready') throw Error('env.load_seed ' + seed + ': ' + loaded.status + ' ' + (loaded.message || ''));
    return 'loaded';
  } finally { await infra.close(); }
}

async function start(options = {}) {
  const root = findRoot();
  const run = options.run || 'porchlight-web', profile = options.profile || 'sandbox', seed = options.seed || 'okafor';
  if (!(seed in SEEDS)) throw Error('Unknown seed ' + seed + '; choose one of ' + Object.keys(SEEDS).join(', '));
  const stateDir = path.resolve(options.stateDir || path.join(root, '.artifacts/porchlight-web/state'));
  fs.mkdirSync(stateDir, {recursive: true});
  const seeded = await loadSeed({root, run, stateDir, profile, seed});
  const host = await require(path.join(root, 'runtime/web/server.cjs')).start({app: 'porchlight', registry: REGISTRY, run, stateDir, profile, port: options.port || 0});
  return Object.assign(host, {seed, seeded});
}

if (require.main === module) {
  const args = {}, keys = {'--run': 'run', '--profile': 'profile', '--seed': 'seed', '--state-dir': 'stateDir', '--port': 'port'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!keys[k] || !v) { console.error('Usage: node scripts/gui-host.cjs [--run RUN] [--profile sandbox|scenario] [--seed ' + Object.keys(SEEDS).join('|') + '] [--state-dir DIR] [--port PORT]'); process.exit(2); }
    args[keys[k]] = k === '--port' ? Number(v) : v;
  }
  start(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Porchlight family portal; run ' + host.run + ', seed ' + host.seed + (host.seeded === 'existing' ? ' (existing run reused, not reloaded)' : '') + '. Management remains separate MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message || e); process.exitCode = 1; });
}
module.exports = {start, SEEDS, REGISTRY};
