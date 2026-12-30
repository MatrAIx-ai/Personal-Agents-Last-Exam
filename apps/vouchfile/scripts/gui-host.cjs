'use strict';
// Starts the public Web Host (runtime/web/server.cjs) with only Vouchfile loaded, through the package-local registry
// vouchfile.registry.json, so the root apps.registry.json is not read.
//
//   node scripts/gui-host.cjs [--seed SEED] [--profile sandbox|scenario] [--run RUN] [--state-dir DIR] [--port PORT]
//
// SEED is tavish (the package's default seed), another evaluation seed of datasets/evaluation/, or smoke. A seed other than
// tavish is loaded through Infra (env.load_seed) before the business listener starts, and only into a run that is still at
// its first revision: an existing run is never reloaded. Each seed and profile has its own run unless --run is given. State
// goes to <checkout>/.artifacts/vouchfile-web/state. The Host prints its access link; stop it with Ctrl-C or SIGTERM.
const fs = require('node:fs');
const path = require('node:path');
const {loadSeed, manifest, DEFAULT_SLUG} = require('./dataset-lib.cjs');

const appDir = path.resolve(__dirname, '..'), REGISTRY = path.join(appDir, 'vouchfile.registry.json');
function findRoot() {
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return dir;
  throw Error('The public runtime (runtime/web/server.cjs) was not found above this package.');
}
async function start({seed = DEFAULT_SLUG, profile = 'sandbox', run, stateDir, port = 0} = {}) {
  const root = findRoot(), known = [...manifest().seeds.map(s => s.slug || s.id), 'smoke'];
  if (!known.includes(seed)) throw Error('Unknown seed ' + seed + '; choose one of ' + known.join(', '));
  run ||= ['vouchfile-web', seed !== DEFAULT_SLUG && seed, profile !== 'sandbox' && profile].filter(Boolean).join('-');
  stateDir = path.resolve(stateDir || path.join(root, '.artifacts/vouchfile-web/state'));
  fs.mkdirSync(stateDir, {recursive: true});
  if (seed !== DEFAULT_SLUG) {
    const {Client} = require(path.join(root, 'runtime/client.cjs')), infra = new Client('vouchfile', 'infra', run, stateDir, 'vouchfile-gui-launcher', {registry: REGISTRY, initialProfile: profile});
    try {
      await infra.initialize();
      const {version} = await infra.call('env.snapshot');
      if (version.epoch === 1 && version.revision === 0) {
        const {data, binding, clock, bundle} = loadSeed(seed), policies = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/policies.json'), 'utf8'));
        const loaded = await infra.call('env.load_seed', {expected_version: version, request_id: 'gui-load-' + seed, data, binding, policies, bundle, virtual_now: clock.initial_time});
        if (loaded.status !== 'ready') throw Error('env.load_seed ' + seed + ': ' + loaded.status + ' ' + (loaded.message || ''));
      }
    } finally { await infra.close(); }
  }
  return Object.assign(await require(path.join(root, 'runtime/web/server.cjs')).start({app: 'vouchfile', registry: REGISTRY, run, stateDir, profile, port}), {seed});
}
if (require.main === module) {
  const args = {}, keys = {'--seed': 'seed', '--profile': 'profile', '--run': 'run', '--state-dir': 'stateDir', '--port': 'port'};
  for (let i = 2; i < process.argv.length; i += 2) {
    if (!keys[process.argv[i]] || !process.argv[i + 1]) { console.error('Usage: node scripts/gui-host.cjs [--seed SEED] [--profile sandbox|scenario] [--run RUN] [--state-dir DIR] [--port PORT]'); process.exit(2); }
    args[keys[process.argv[i]]] = process.argv[i] === '--port' ? Number(process.argv[i + 1]) : process.argv[i + 1];
  }
  start(args).then(host => {
    console.log('Open ' + host.accessUrl); console.log('Vouchfile web pages; run ' + host.run + ', seed ' + host.seed + '. Infra stays separate.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {start, REGISTRY, findRoot};
