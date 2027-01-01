'use strict';
// Starts the public Web Host on a Keyhollow run and prints its access link.
//
//   node dev/serve.cjs                        the family dataset, the App's default seed, in run gui-family
//   node dev/serve.cjs --dataset roommates    any evaluation dataset in data/evaluation/index.json, or fixture (the smoke fixture)
//   options: --run NAME  --port N  --state-dir DIR  --profile sandbox|scenario
//
// The family dataset is the App's own seed, which the Host loads when it creates the run.
// Another dataset is loaded through Infra with its bundled files, and only into a run that
// is still new, so restarting the same run keeps everything done in it. The browser never
// gets an Infra connection. State goes to the repository's .state directory by default,
// where the documented MCP commands find the same run. The datasets' test master passwords
// are in data/evaluation/README.md, and the smoke fixture's in tests/support.cjs.
const fs = require('node:fs');
const path = require('node:path');
const {datasetSeed, smokeSeed} = require('./bundles.cjs');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const DATASETS = [...require('../data/evaluation/index.json').datasets.map(d => d.name), 'fixture'];
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i], value = process.argv[i + 1];
  if (!['--dataset', '--run', '--port', '--state-dir', '--profile'].includes(key) || !value) {
    console.error('Usage: node dev/serve.cjs [--dataset ' + DATASETS.join('|') + '] [--run NAME] [--port N] [--state-dir DIR] [--profile sandbox|scenario]');
    process.exit(2);
  }
  args[key.slice(2)] = value;
}
const dataset = args.dataset || 'family';
if (!DATASETS.includes(dataset)) { console.error('Unknown dataset ' + dataset + '. Choose ' + DATASETS.join(', ') + '.'); process.exit(2); }
if (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { console.error('Run this from inside the public PALE checkout.'); process.exit(2); }

(async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const registry = path.join(app, 'registry.local.json'), run = args.run || 'gui-' + dataset;
  const stateDir = path.resolve(args['state-dir'] || path.join(root, '.state'));
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:args.profile || 'sandbox', port:args.port ? Number(args.port) : 0});
  let note = 'the family dataset, the App\'s default seed';
  if (dataset !== 'family') {
    const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-gui-loader', {registry});
    await infra.initialize();
    try {
      const {version} = await infra.call('env.snapshot');
      if (version.epoch === 1 && version.revision === 0) {
        // The seed arrives with its dataset description and bundled files, as the evaluation test loads it.
        const seed = dataset === 'fixture' ? smokeSeed() : datasetSeed(dataset);
        const loaded = await infra.call('env.load_seed', {expected_version:version, request_id:'gui-load-' + dataset, ...seed});
        if (loaded.status !== 'ready') throw Error('The ' + dataset + ' dataset was not loaded: ' + loaded.status + ' ' + (loaded.message || ''));
        note = dataset === 'fixture' ? 'the smoke fixture, loaded now' : 'the ' + dataset + ' dataset, loaded now';
      } else note = 'the existing state of run ' + run + ', left unchanged';
    } finally { await infra.close(); }
  }
  console.log('Open ' + host.accessUrl);
  console.log('Showing ' + note + '. Run ' + run + ', state in ' + stateDir + '.');
  console.log('An MCP client sees the same state with: node runtime/mcp-server.cjs --app keyhollow --role agent --registry ' +
    path.relative(root, registry) + ' --run ' + run + ' --state-dir ' + stateDir);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
})().catch(error => { console.error(error.message); process.exit(1); });
