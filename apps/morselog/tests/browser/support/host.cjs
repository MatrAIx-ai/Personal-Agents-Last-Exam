'use strict';
// Start the PALE Web Host for Morselog on a fresh run, then load a seed through the Infra MCP (env.load_seed).
// The Host binds to 127.0.0.1 only. Used by the browser tests and, from the command line, for the layout
// comparison and for looking at the GUI by hand:
//
//   node apps/morselog/tests/browser/support/host.cjs --user houston-linh-tran
//   node apps/morselog/tests/browser/support/host.cjs --seed default [--run RUN] [--state-dir DIR] [--port PORT] [--foods FILE]
//
// --user ID opens one of the people of seeds/index.json, with their own account and the people they share with; --user list names them.
// --foods FILE adds foods without a published weight to the catalog of a throwaway copy of the App (support/no-weight-food.json).
// --seed default loads seeds/default.json (Maya Chen, 2025-01-02 .. 2026-11-18); --seed minimal keeps the
// fixture the Host initializes a run with. The access link is printed; open it once to start a session.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const APP_DIR = path.join(ROOT, 'apps', 'morselog');
const REGISTRY = path.join(ROOT, 'morselog.registry.json');
const {start} = require(path.join(ROOT, 'runtime', 'web', 'server.cjs'));
const {prepare} = require(path.join(ROOT, 'runtime', 'prepare.cjs'));
const {Client} = require(path.join(ROOT, 'runtime', 'client.cjs'));
const {userOf} = require(path.join(APP_DIR, 'tools', 'load-seed.cjs'));

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function seedData(name) {
  if (name === 'minimal') return null;
  if (name === 'default') return readJson(path.join(APP_DIR, 'seeds', 'default.json'));
  if (fs.existsSync(name)) return readJson(name);
  throw new Error('Unknown seed ' + name + ' (use default, minimal or a file path)');
}

// A separate MCP connection for checks: role 'agent' reads what the GUI wrote; role 'infra' snapshots, loads seeds
// and applies scenario events.
async function connect(role, run, stateDir, name, registry = REGISTRY) {
  const c = new Client('morselog', role, run, stateDir, name || ('morselog-browser-' + role), {registry});
  await c.initialize();
  return c;
}

async function loadSeed(infra, data, requestId = 'browser-seed-' + crypto.randomUUID(), binding = readJson(path.join(APP_DIR, 'fixtures', 'binding.json'))) {
  const snap = await infra.call('env.snapshot');
  const r = await infra.call('env.load_seed', {
    expected_version: snap.version, request_id: requestId, data, binding,
    policies: readJson(path.join(APP_DIR, 'fixtures', 'policies.json')),
    // The clock every Morselog seed is built for (also the registry's initial_time), passed as Infra does.
    virtual_now: readJson(path.join(APP_DIR, 'fixtures', 'clock.json')).initial_time
  });
  if (!['ok', 'committed', 'ready', 'loaded'].includes(r.status)) throw new Error('env.load_seed failed: ' + JSON.stringify(r).slice(0, 400));
  return r;
}

// A copy of the App in a temporary folder whose catalog also holds the foods of `file`, sold by the serving without a weight.
function copyWithFoods(file) {
  const copy = prepare(APP_DIR, [path.join(ROOT, 'examples', 'apps', 'mail')]), at = path.join(copy.root, 'apps', 'morselog', 'data', 'catalog.json');
  const catalog = readJson(at), {release, foods} = readJson(file), ids = catalog.nutrient_ids.split(' ');
  catalog.releases.push(release);
  for (const f of foods) catalog.foods.push({id: f.id, r: catalog.releases.length - 1, name: f.name, s: f.source_name, c: f.category, per: 'serving', n: ids.map(id => f.nutrients[id] ?? '').join(','), p: [['serving', null]]});
  fs.writeFileSync(at, JSON.stringify(catalog));
  return copy;
}

async function startMorselog({seed = 'default', user = null, run = 'ml-web-' + Date.now().toString(36), stateDir, port = 0, foods = null} = {}) {
  const dir = stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-web-')), copy = foods ? copyWithFoods(foods) : null, registry = copy ? copy.registry : REGISTRY;
  const host = await start({app: 'morselog', registry, run, stateDir: dir, profile: 'sandbox', port});
  const infra = await connect('infra', run, dir, 'morselog-browser-infra', registry);
  const person = user ? userOf(user) : null, data = person ? readJson(path.join(APP_DIR, 'seeds', person.file)) : seedData(seed);
  if (data) await loadSeed(infra, data, undefined, person ? person.binding : undefined);
  const agent = await connect('agent', run, dir, 'morselog-browser-readback', registry);
  return {
    ...host, run, stateDir: dir, infra, agent, seed: person ? person.id : seed,
    async close() {
      await Promise.allSettled([infra.close(), agent.close()]);
      await host.close();
      if (!stateDir) fs.rmSync(dir, {recursive: true, force: true});
      if (copy) copy.cleanup();
    }
  };
}

module.exports = {startMorselog, connect, loadSeed, ROOT, APP_DIR, REGISTRY};

if (require.main === module) {
  const args = {seed: 'default'};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!['--seed', '--user', '--run', '--state-dir', '--port', '--foods'].includes(k) || !v) {
      console.error('Usage: host.cjs [--user ID|list | --seed default|minimal|FILE] [--run RUN] [--state-dir DIR] [--port PORT] [--foods FILE]');
      process.exit(2);
    }
    args[k.slice(2).replace('-dir', 'Dir')] = k === '--port' ? Number(v) : v;
  }
  if (args.user === 'list') {
    for (const u of readJson(path.join(APP_DIR, 'seeds', 'index.json')).users) console.log([u.id, u.name, u.city, u.traits.diet, u.traits.condition].join(' | '));
    process.exit(0);
  }
  startMorselog(args).then(h => {
    console.log(JSON.stringify({url: h.url, accessUrl: h.accessUrl, run: h.run, stateDir: h.stateDir, seed: h.seed}));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => h.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e); process.exit(1); });
}
