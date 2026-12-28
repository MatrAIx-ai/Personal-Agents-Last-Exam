'use strict';
// Starts the public Web Host on a Keyhollow run and prints its access link.
//
//   node dev/serve.cjs                        the 2.0.0 smoke fixture in run gui-fixture
//   node dev/serve.cjs --dataset family       family, roommates, alone or fixture
//   options: --run NAME  --port N  --state-dir DIR  --profile sandbox|scenario
//
// The fixture is the App's own seed, which the Host loads when it creates the run.
// The three evaluation datasets are still the 1.0.0 datasets until the datasets
// stage rebuilds them, so they are refused here with that reason. A dataset is loaded
// through Infra, and only into a run that is still new, so restarting the same run
// keeps everything done in it. The browser never gets an Infra connection. State goes
// to the repository's .state directory by default, where the documented MCP commands
// find the same run. The fixture's master password is in tests/support.cjs.
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const DATASETS = ['family', 'roommates', 'alone', 'fixture'];
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i], value = process.argv[i + 1];
  if (!['--dataset', '--run', '--port', '--state-dir', '--profile'].includes(key) || !value) {
    console.error('Usage: node dev/serve.cjs [--dataset ' + DATASETS.join('|') + '] [--run NAME] [--port N] [--state-dir DIR] [--profile sandbox|scenario]');
    process.exit(2);
  }
  args[key.slice(2)] = value;
}
const dataset = args.dataset || 'fixture';
// The datasets stage removes this check once data/evaluation/ holds the 2.0.0 datasets.
const REBUILT = ['fixture'];
if (!DATASETS.includes(dataset)) { console.error('Unknown dataset ' + dataset + '. Choose ' + DATASETS.join(', ') + '.'); process.exit(2); }
if (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { console.error('Run this from inside the public PALE checkout.'); process.exit(2); }
if (!REBUILT.includes(dataset)) {
  console.error('The ' + dataset + ' dataset is still the 1.0.0 dataset; the datasets stage rebuilds it on the 2.0.0 model. Use --dataset fixture.');
  process.exit(2);
}

(async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const registry = path.join(app, 'registry.local.json'), run = args.run || 'gui-' + dataset;
  const stateDir = path.resolve(args['state-dir'] || path.join(root, '.state'));
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:args.profile || 'sandbox', port:args.port ? Number(args.port) : 0});
  let note = 'the smoke fixture';
  if (dataset !== 'fixture') {
    const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-gui-loader', {registry});
    await infra.initialize();
    try {
      const {version} = await infra.call('env.snapshot');
      if (version.epoch === 1 && version.revision === 0) {
        const folder = path.join(app, 'data/evaluation', dataset), read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
        const entry = require('../data/evaluation/index.json').datasets.find(d => d.name === dataset);
        // The bundle records the dataset's provenance in Core, as the evaluation test does.
        const bundle = {dataset:{...require('../contribution/dataset.evaluation.json'), dataset_id:'keyhollow-' + dataset,
          expected_counts:{records:entry.counts.items, assets:0}}, catalog:require('../contribution/assets.catalog.json'), blobs:{}};
        const loaded = await infra.call('env.load_seed', {expected_version:version, request_id:'gui-load-' + dataset, data:read('seed.json'),
          binding:read('binding.json'), virtual_now:read('clock.json').initial_time, bundle});
        if (loaded.status !== 'ready') throw Error('The ' + dataset + ' dataset was not loaded: ' + loaded.status + ' ' + (loaded.message || ''));
        note = 'the ' + dataset + ' dataset, loaded now';
      } else note = 'the existing state of run ' + run + ', left unchanged';
    } finally { await infra.close(); }
  }
  console.log('Open ' + host.accessUrl);
  console.log('Showing ' + note + '. Run ' + run + ', state in ' + stateDir + '.');
  console.log('An MCP client sees the same state with: node runtime/mcp-server.cjs --app keyhollow --role agent --registry ' +
    path.relative(root, registry) + ' --run ' + run + ' --state-dir ' + stateDir);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
})().catch(error => { console.error(error.message); process.exit(1); });
