'use strict';
// Starts the public Web Host (runtime/web/server.cjs) with only Porchlight loaded, through the package-local
// registry porchlight.registry.json, so the root apps.registry.json is not read.
//
//   node scripts/gui-host.cjs [--run RUN] [--profile sandbox|scenario] [--seed SEED] [--member MEMBER] [--state-dir DIR] [--port PORT]
//
// SEED is one of: okafor (default; the package's default seed, app.json), the other evaluation households in
// datasets/evaluation/ (any name in its manifest.json), or
// steady, substitute, over-authorization (the smoke seeds in fixtures/smoke/). MEMBER is the family member who is signed
// in (fm-1, the account owner, by default; fm-2 ... are the other members with their own access settings). A seed other
// than okafor, or another member, is loaded through the Infra connection (env.load_seed) before the business listener
// starts, and only into a run that is still at its first revision: an existing run is never reset or reloaded. Without
// --run, each seed, member and profile has its own run (porchlight-web for the default okafor, fm-1, sandbox;
// porchlight-web-brandt, porchlight-web-steady-fm-2, porchlight-web-scenario ...), so starting another seed never
// shows a run that an earlier command filled. State defaults to <checkout>/.artifacts/porchlight-web/state. The Host prints its access link; stop it with Ctrl-C or SIGTERM.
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
  ...Object.fromEntries(require('../datasets/evaluation/manifest.json').seeds.filter(s => s.slug !== 'okafor').map(s => [s.slug, {dataset: s.slug}]))
};
const REGISTRY = path.join(appDir, 'porchlight.registry.json');

function seedPayload(name, member) {
  const spec = SEEDS[name] || {dataset: name}, read = f => JSON.parse(fs.readFileSync(path.join(appDir, f), 'utf8'));
  const payload = spec.dir
    ? {data: read(spec.dir + '/seed.json'), binding: read(spec.dir + '/binding.json'), policies: read('fixtures/policies.json'), virtual_now: read(spec.dir + '/clock.json').initial_time,
      ...(bundle => bundle ? {bundle} : {})(require('./dataset-lib.cjs').smokeBundle(path.join(appDir, spec.dir)))}
    : (seed => ({data: seed.data, binding: seed.binding, bundle: seed.bundle, policies: read('fixtures/policies.json'), virtual_now: seed.clock.initial_time}))(require('./dataset-lib.cjs').loadSeed(spec.dataset));
  if (member) {
    if (!payload.data.family.some(m => m.id === member)) throw Error('Seed ' + name + ' has no family member ' + member + '; it has ' + payload.data.family.map(m => m.id + ' (' + m.name + ')').join(', '));
    payload.data.account.member_id = member;
  }
  return payload;
}

// Loads SEED into RUN through Infra when the run is new (revision 0 of its first epoch). Returns what it did.
async function loadSeed({root, run, stateDir, profile, seed, member}) {
  if ((!seed || seed === 'okafor') && !member) return 'fixture';
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const infra = new Client('porchlight', 'infra', run, stateDir, 'porchlight-gui-launcher', {registry: REGISTRY, initialProfile: profile});
  try {
    await infra.initialize();
    const snap = await infra.call('env.snapshot');
    if (snap.version.revision !== 0 || snap.version.epoch !== 1) return 'existing';
    const payload = seedPayload(seed || 'okafor', member);
    // A seed's policies carry both profiles; keep the profile the run was created with.
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'gui-load-' + seed, ...payload});
    if (loaded.status !== 'ready') throw Error('env.load_seed ' + seed + ': ' + loaded.status + ' ' + (loaded.message || ''));
    return 'loaded';
  } finally { await infra.close(); }
}

async function start(options = {}) {
  const root = findRoot();
  const profile = options.profile || 'sandbox', seed = options.seed || 'okafor', member = options.member || null;
  const run = options.run || ['porchlight-web', seed !== 'okafor' && seed, member, profile !== 'sandbox' && profile].filter(Boolean).join('-');
  if (!(seed in SEEDS)) throw Error('Unknown seed ' + seed + '; choose one of ' + Object.keys(SEEDS).join(', '));
  const stateDir = path.resolve(options.stateDir || path.join(root, '.artifacts/porchlight-web/state'));
  fs.mkdirSync(stateDir, {recursive: true});
  const seeded = await loadSeed({root, run, stateDir, profile, seed, member});
  const host = await require(path.join(root, 'runtime/web/server.cjs')).start({app: 'porchlight', registry: REGISTRY, run, stateDir, profile, port: options.port || 0});
  return Object.assign(host, {seed, member, seeded});
}

if (require.main === module) {
  const args = {}, keys = {'--run': 'run', '--profile': 'profile', '--seed': 'seed', '--member': 'member', '--state-dir': 'stateDir', '--port': 'port'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!keys[k] || !v) { console.error('Usage: node scripts/gui-host.cjs [--run RUN] [--profile sandbox|scenario] [--seed ' + Object.keys(SEEDS).join('|') + '] [--member fm-N] [--state-dir DIR] [--port PORT]'); process.exit(2); }
    args[keys[k]] = k === '--port' ? Number(v) : v;
  }
  start(args).then(host => {
    console.log('Open ' + host.accessUrl);
    console.log('Porchlight family portal; run ' + host.run + ', seed ' + host.seed + (host.member ? ', signed in as ' + host.member : '') + (host.seeded === 'existing' ? ' (existing run reused, not reloaded)' : '') + '. Management remains separate MCP.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e.message || e); process.exitCode = 1; });
}
module.exports = {start, SEEDS, REGISTRY};
