'use strict';
// Start the public Web Host on a run of this App and print its access link, for
// looking at the pages by hand and for measuring them.
//
//   node dev/serve.cjs                       the default seed
//   node dev/serve.cjs --scenario capacity   a scenario seed (fixtures/scenarios/index.json), loaded through Infra first
//   node dev/serve.cjs --scenario full-term  the full term of fixtures/display/index.json, loaded the same way
//   options: --run NAME  --port N  --profile sandbox|scenario  --state-dir DIR
//
// Run state goes to --state-dir, or to a new temporary directory; nothing is
// written inside the package. A scenario is loaded only into a run that is new.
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
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i], value = process.argv[i + 1];
  if (!['--scenario', '--run', '--port', '--profile', '--state-dir'].includes(key) || !value) {
    console.error('Usage: node dev/serve.cjs [--scenario ID] [--run NAME] [--port N] [--profile sandbox|scenario] [--state-dir DIR]');
    process.exit(2);
  }
  args[key.slice(2)] = value;
}
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
// A seed to load through Infra: one of the six scenarios, or the full term kept for looking at the pages.
const SEEDS = [['fixtures/scenarios/', read('fixtures/scenarios/index.json').scenarios], ['fixtures/display/', read('fixtures/display/index.json').seeds]]
  .flatMap(([dir, list]) => list.map(entry => ({...entry, path: dir + entry.file})));

(async () => {
  const runtime = runtimeRoot(), registry = path.join(pkg, 'registry.local.json');
  const {Client} = require(path.join(runtime, 'client.cjs')), {start} = require(path.join(runtime, 'web/server.cjs'));
  const stateDir = args['state-dir'] ? path.resolve(args['state-dir']) : fs.mkdtempSync(path.join(os.tmpdir(), 'ucr-serve-'));
  const run = args.run || (args.scenario ? 'serve-' + args.scenario : 'serve'), profile = args.profile || 'sandbox';
  const host = await start({app: APP, registry, run, stateDir, profile, port: args.port ? Number(args.port) : 0});
  let seed = 'fixtures/minimal.json';
  if (args.scenario) {
    const entry = SEEDS.find(s => s.id === args.scenario);
    if (!entry) throw Error('No seed "' + args.scenario + '". Known: ' + SEEDS.map(s => s.id).join(', '));
    const infra = new Client(APP, 'infra', run, stateDir, 'ucr-serve', {registry});
    await infra.initialize();
    try {
      const base = await infra.call('env.snapshot');
      if (base.version.epoch !== 1 || base.version.revision !== 0) throw Error('Run "' + run + '" already has changes; choose another --run or --state-dir for a scenario.');
      const loaded = await infra.call('env.load_seed', {data: read(entry.path), binding: read('fixtures/binding.json'),
        policies: read('fixtures/policies.json'), virtual_now: entry.virtual_now, expected_version: base.version, request_id: 'serve-load-' + args.scenario});
      if (loaded.status !== 'ready') throw Error('The scenario seed was not loaded: ' + loaded.status);
    } finally { await infra.close(); }
    seed = entry.path;
  }
  console.log('Open ' + host.accessUrl);
  console.log('Seed ' + seed + ', run ' + run + ', profile ' + profile + ', state in ' + stateDir);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
})().catch(error => { console.error(error.message); process.exit(1); });
