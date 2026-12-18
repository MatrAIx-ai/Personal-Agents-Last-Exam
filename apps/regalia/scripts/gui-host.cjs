'use strict';
// Starts the public Web Host (runtime/web/server.cjs) with only Regalia loaded, through the package-local registry
// regalia.registry.json, so the root apps.registry.json is not read.
//
//   node scripts/gui-host.cjs [--run RUN] [--profile sandbox|scenario] [--seed SEED] [--state-dir DIR] [--port PORT]
//
// SEED is post-defense (default: the smoke seed of the design's three page cases), minimal (the package fixture) or committee (the other
// smoke seeds), or the slug of an evaluation seed in datasets/evaluation/ (amara, lukas, ...). The seed is loaded
// through the Infra connection (env.load_seed) before the business listener starts, and only into a run that is still
// at its first revision: an existing run is never reset or reloaded. State defaults to
// <checkout>/.artifacts/regalia-web/state. The Host prints its access link; stop it with Ctrl-C or SIGTERM.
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
// minimal is the package's default fixture (fixtures/minimal.json), which Core loads when it creates the run.
const SMOKE = {'post-defense': 'fixtures/smoke/post-defense', minimal: null, committee: 'fixtures/smoke/committee'};
const REGISTRY = path.join(appDir, 'regalia.registry.json');
const datasetSlugs = () => {
  const file = path.join(appDir, 'datasets/evaluation/manifest.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).seeds.map(s => s.slug) : [];
};
const seedNames = () => [...Object.keys(SMOKE), ...datasetSlugs()];
const isSmoke = name => Object.prototype.hasOwnProperty.call(SMOKE, name);

function seedPayload(name) {
  const policies = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/policies.json'), 'utf8'));
  if (isSmoke(name)) {
    const dir = path.join(appDir, SMOKE[name]), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const catalog = read('catalog.json'), blobs = {};
    for (const asset of catalog.assets) blobs[asset.asset_id] = fs.readFileSync(path.join(dir, asset.storage.path)).toString('base64');
    return {data: read('seed.json'), binding: read('binding.json'), bundle: {dataset: read('dataset.json'), catalog, blobs}, policies,
      virtual_now: read('clock.json').initial_time};
  }
  const seed = require('./dataset-lib.cjs').loadSeed(name);
  return {data: seed.data, binding: seed.binding, bundle: seed.bundle, policies, virtual_now: seed.clock.initial_time};
}

// Loads SEED into RUN through Infra when the run is new (revision 0 of its first epoch). Returns what it did.
async function loadSeed({root, run, stateDir, profile, seed}) {
  if (seed === 'minimal') return 'fixture';
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const infra = new Client('regalia', 'infra', run, stateDir, 'regalia-gui-launcher', {registry: REGISTRY, initialProfile: profile});
  try {
    await infra.initialize();
    const snap = await infra.call('env.snapshot');
    if (snap.version.revision !== 0 || snap.version.epoch !== 1) return 'existing';
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'gui-load-' + seed, ...seedPayload(seed)});
    if (loaded.status !== 'ready') throw Error('env.load_seed ' + seed + ': ' + loaded.status + ' ' + (loaded.message || ''));
    return 'loaded';
  } finally { await infra.close(); }
}

async function start(options = {}) {
  const root = findRoot();
  const run = options.run || 'regalia-web', profile = options.profile || 'sandbox', seed = options.seed || 'post-defense';
  if (!seedNames().includes(seed)) throw Error('Unknown seed ' + seed + '; choose one of ' + seedNames().join(', '));
  const stateDir = path.resolve(options.stateDir || path.join(root, '.artifacts/regalia-web/state'));
  fs.mkdirSync(stateDir, {recursive: true});
  const seeded = await loadSeed({root, run, stateDir, profile, seed});
  const host = await require(path.join(root, 'runtime/web/server.cjs')).start({app: 'regalia', registry: REGISTRY, run, stateDir, profile, port: options.port || 0});
  return Object.assign(host, {seed, seeded});
}

if (require.main === module) {
  const args = {}, keys = {'--run': 'run', '--profile': 'profile', '--seed': 'seed', '--state-dir': 'stateDir', '--port': 'port'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!keys[k] || !v) { console.error('Usage: node scripts/gui-host.cjs [--run RUN] [--profile sandbox|scenario] [--seed ' + seedNames().join('|') + '] [--state-dir DIR] [--port PORT]'); process.exit(2); }
    args[keys[k]] = k === '--port' ? Number(v) : v;
  }
  start(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Regalia student deposit page; run ' + host.run + ', seed ' + host.seed + (host.seeded === 'existing' ? ' (existing run reused, not reloaded)' : '') + '. Management remains separate MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message || e); process.exitCode = 1; });
}
module.exports = {start, REGISTRY, seedNames};
