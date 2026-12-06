'use strict';
// Start the public Web Host on this package's page, for trying it by hand and for measuring its layout.
//
//   node dev/serve.cjs [--port 4391] [--profile sandbox|scenario] [--run NAME] [--state-dir DIR]
//                      [--scenario ID | --evaluation ACCOUNT]
//
// It prints the access link and keeps running until it is stopped. A new run starts from the packaged
// seed and its clock; the state goes to a new temporary directory unless --state-dir names one.
// --scenario loads one seed of data/scenarios/ at its seed time instead (for example
// backorder-alternative), and --evaluation one account of data/evaluation/ at the end of the window
// (ars-amara, ars-marisol or ars-henrik), both through the Infra connection, as a Task would.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const option = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback; };
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const runtime = runtimeRoot(), {start} = require(path.join(runtime, 'web/server.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
const stateDir = option('state-dir', null) ? path.resolve(option('state-dir')) : fs.mkdtempSync(path.join(os.tmpdir(), 'ars-serve-'));
fs.mkdirSync(stateDir, {recursive: true});
const registry = path.join(pkg, 'registry.local.json'), run = option('run', 'serve');

// The seed to load, if not the packaged one.
function chosenSeed() {
  const scenario = option('scenario', null), account = option('evaluation', null);
  if (scenario) {
    const entry = read('data/scenarios/index.json').scenarios.find(s => s.id === scenario);
    if (!entry) throw Error('No scenario ' + scenario + ' in data/scenarios/index.json');
    return {label: 'scenario ' + scenario, data: read(entry.seed.file), at: entry.seed_at};
  }
  if (account) {
    const entry = read('data/evaluation/index.json').files.find(f => f.account_id === account);
    if (!entry) throw Error('No account ' + account + ' in data/evaluation/index.json');
    return {label: 'evaluation history of ' + account, data: read('data/evaluation/' + entry.file), at: entry.virtual_now};
  }
  return null;
}

start({app: APP, registry, run, stateDir, profile: option('profile', 'sandbox'), port: Number(option('port', 4391))})
  .then(async host => {
    const seed = chosenSeed();
    if (seed) {
      const infra = new Client(APP, 'infra', run, stateDir, 'ars-serve', {registry});
      await infra.initialize();
      const loaded = await infra.call('env.load_seed', {data: seed.data, binding: read('data/evaluation/binding.json'), policies: read('fixtures/policies.json'),
        virtual_now: seed.at, expected_version: (await infra.call('env.snapshot')).version, request_id: 'serve-load'});
      await infra.close();
      if (loaded.status !== 'ready') throw Error('The seed did not load: ' + (loaded.message || loaded.status));
      console.log('loaded: ' + seed.label + ', clock ' + seed.at);
    }
    console.log('access link: ' + host.accessUrl);
    console.log('state directory: ' + stateDir);
    const stop = () => host.close().finally(() => process.exit(0));
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  })
  .catch(error => { console.error(error.message); process.exit(1); });
