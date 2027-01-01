'use strict';
// Start the PALE Web Host for Visitwise with a seed loaded through the Infra MCP, to look at the GUI by hand:
//
//   node apps/visitwise/gui/serve.cjs [--seed NAME|minimal|FILE] [--run RUN] [--state-dir DIR] [--port PORT]
//
// Run it from the repository root. It does three things, each with the public runtime:
// 1. Starts the Host: `node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json --run RUN
//    --state-dir DIR --profile sandbox [--port PORT]`. The Host listens on 127.0.0.1 only.
// 2. Loads the seed through the Infra MCP on the same run and state directory (runtime/mcp-server.cjs with
//    `--role infra`, the server `node runtime/cli.cjs serve --role infra` starts): env.snapshot, then env.load_seed
//    with the seed's identities (seeds/binding.json for a file in seeds/, fixtures/binding.json otherwise) and
//    fixtures/policies.json. The Infra connection then closes; the browser has no
//    Infra route.
// 3. Prints the Host's access link. Open it once; Ctrl-C stops the Host.
// --seed NAME loads seeds/NAME.json, or the account of that id in seeds/index.json (such as ines-valdovinos); --seed minimal
// loads fixtures/minimal.json. Without --seed it is seeds/default.json, or
// else the first seed in seeds/ in this App's format, or else the minimal fixture. The run must be
// new: the default is a fresh run in a new directory under the system's temporary folder. A run that already holds
// a loaded seed is left as it is: the script stops the Host it started and exits without loading anything.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const APP_DIR = path.join(ROOT, 'apps', 'visitwise');
const REGISTRY = path.join(ROOT, 'visitwise.registry.json');
const {Client} = require(path.join(ROOT, 'runtime', 'client.cjs'));
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function options(argv) {
  const o = {seed: '', run: 'vw-review-' + crypto.randomBytes(4).toString('hex'), stateDir: '', port: ''};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i], value = argv[i + 1];
    if (!['--seed', '--run', '--state-dir', '--port'].includes(key) || value === undefined) {
      throw new Error('Usage: node apps/visitwise/gui/serve.cjs [--seed NAME|minimal|FILE] [--run RUN] [--state-dir DIR] [--port PORT]');
    }
    o[{'--seed': 'seed', '--run': 'run', '--state-dir': 'stateDir', '--port': 'port'}[key]] = value;
  }
  if (o.port && !/^\d+$/.test(o.port)) throw new Error('--port must be a number');
  return o;
}

// The seeds of seeds/ this version of the App can load (an older format is refused by env.load_seed), default first.
const SEEDS = path.join(APP_DIR, 'seeds'), MINIMAL = path.join(APP_DIR, 'fixtures', 'minimal.json');
function loadable() {
  const schema = readJson(MINIMAL).schema;
  return fs.readdirSync(SEEDS).filter(f => f.endsWith('.json') && f !== 'binding.json' && !/\.(events|provenance)\.json$/.test(f) && readJson(path.join(SEEDS, f)).schema === schema)
    .sort((a, b) => (b === 'default.json') - (a === 'default.json') || a.localeCompare(b, 'en', {numeric: true})).map(f => f.slice(0, -5));
}
// The ready-made accounts of seeds/index.json.
const accounts = () => (fs.existsSync(path.join(SEEDS, 'index.json')) ? readJson(path.join(SEEDS, 'index.json')).accounts || [] : []);
function seedFile(name) {
  if (!name) name = loadable()[0] || 'minimal';
  if (name === 'minimal') return MINIMAL;
  if (/^[\w-]+$/.test(name)) {
    if (fs.existsSync(path.join(SEEDS, name + '.json'))) return path.join(SEEDS, name + '.json');
    const account = accounts().find(a => a.id === name);
    if (account) return path.join(APP_DIR, account.file);
  }
  if (fs.existsSync(name)) return path.resolve(name);
  throw new Error('Unknown seed ' + name + ' (use a name in seeds/, an account id from seeds/index.json, minimal or a file path)');
}
// Who the account holders of a seed are: seeds/binding.json names everyone in seeds/, fixtures/binding.json the fixture's.
function bindingFile(file) {
  const own = path.join(SEEDS, 'binding.json');
  if (!path.resolve(file).startsWith(SEEDS + path.sep)) return path.join(APP_DIR, 'fixtures', 'binding.json');
  if (!fs.existsSync(own)) throw new Error('seeds/binding.json is missing: it names the account holders of every file in seeds/. Build it with `npm run build:accounts` in apps/visitwise.');
  return own;
}
module.exports = {seedFile, bindingFile, loadable, accounts};

// The Host, started as its own command. Resolves {child, accessUrl} once it prints the access link.
function startHost(o) {
  const args = [path.join(ROOT, 'runtime', 'web', 'server.cjs'), '--app', 'visitwise', '--registry', REGISTRY,
    '--run', o.run, '--state-dir', o.stateDir, '--profile', 'sandbox', ...(o.port ? ['--port', o.port] : [])];
  const child = spawn(process.execPath, args, {cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit']});
  return new Promise((resolve, reject) => {
    let out = '';
    child.once('exit', code => reject(new Error('The Host stopped before it was ready (exit ' + code + ')')));
    child.stdout.on('data', chunk => {
      out += chunk;
      const m = /Open (http:\/\/127\.0\.0\.1:\d+\/#access=[0-9a-f]+)/.exec(out);
      if (m) { child.stdout.removeAllListeners('data'); child.stdout.resume(); resolve({child, accessUrl: m[1]}); }
    });
  });
}

async function loadSeed(o, data, file) {
  const infra = new Client('visitwise', 'infra', o.run, o.stateDir, 'visitwise-review-infra', {registry: REGISTRY});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot');
    // A new run opens the seed app.json names, at epoch 1; each load or reset starts a later epoch.
    if (snap.snapshot && snap.snapshot.epoch > 1) throw new Error('Run ' + o.run + ' has been loaded before (epoch ' + snap.snapshot.epoch + '); use a new --run.');
    const r = await infra.call('env.load_seed', {
      expected_version: snap.version, request_id: 'review-seed-' + crypto.randomUUID(), data,
      binding: readJson(bindingFile(file)),
      policies: readJson(path.join(APP_DIR, 'fixtures', 'policies.json'))
    });
    if (!['ok', 'committed', 'ready', 'loaded'].includes(r.status)) throw new Error('env.load_seed failed: ' + JSON.stringify(r).slice(0, 400));
    return r;
  } finally {
    await infra.close();
  }
}

async function main() {
  const o = options(process.argv.slice(2));
  const file = seedFile(o.seed);
  const data = readJson(file);
  o.stateDir = path.resolve(o.stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-review-')));
  // The Host starts first: it creates a new run with the sandbox profile, which the seed load keeps.
  const {child, accessUrl} = await startHost(o);
  const stop = () => { if (child.exitCode === null) child.kill('SIGTERM'); };
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
  try {
    await loadSeed(o, data, file);
  } catch (e) {
    stop();
    throw e;
  }
  child.removeAllListeners('exit');
  child.once('exit', code => { process.exitCode = code || 0; });
  console.log('Loaded ' + path.relative(ROOT, file) + ' into run ' + o.run + ' (state in ' + o.stateDir + ').');
  console.log('Open ' + accessUrl);
  console.log('Ctrl-C stops the Host.');
}

if (require.main === module) main().catch(e => { console.error(e.message || e); process.exitCode = 1; });
