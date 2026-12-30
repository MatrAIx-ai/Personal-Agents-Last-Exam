'use strict';
// Starts the public Web Host on a Tripmend run and prints its access link.
//
//   node apps/tripmend/dev/serve.cjs                      the okonjo evaluation account, in run gui-okonjo
//   node apps/tripmend/dev/serve.cjs --dataset fixture    the smoke fixture; or any account in data/evaluation/index.json
//   options: --run NAME  --port N  --state-dir DIR  --profile sandbox|scenario
//
// The Host creates the run with the package's smoke fixture. Any other dataset is
// loaded through Infra, with its binding, clock and document files, and only into a
// run that is still new, so restarting the same run keeps everything done in it.
// The browser never gets an Infra connection.
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const ACCOUNTS = require('../data/evaluation/index.json').accounts.map(a => a.name);
const DATASETS = [...ACCOUNTS, 'fixture'];

// An evaluation account as env.load_seed takes it: records, binding, clock and the bundle with its files.
function datasetSeed(name) {
  const folder = path.join(app, 'data/evaluation', name), read = file => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
  const entry = require('../data/evaluation/index.json').accounts.find(a => a.name === name), catalog = read('assets.catalog.json');
  const bundle = {dataset:{...require('../contribution/dataset.evaluation.json'), dataset_id:'tripmend-evaluation-' + name,
    expected_counts:{records:entry.records, assets:catalog.assets.length}}, catalog,
    blobs:Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]))};
  return {data:read('seed.json'), binding:read('binding.json'), virtual_now:read('clock.json').initial_time, bundle};
}

async function serve({dataset = 'okonjo', run, port = 0, stateDir = path.join(root, '.state'), profile = 'sandbox'} = {}) {
  if (!DATASETS.includes(dataset)) throw Error('Unknown dataset ' + dataset + '. Choose ' + DATASETS.join(', ') + '.');
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const registry = path.join(app, 'registry.local.json');
  run = run || 'gui-' + dataset;
  stateDir = path.resolve(stateDir);
  const host = await start({app:'tripmend', registry, run, stateDir, profile, port:Number(port) || 0});
  let note = 'the smoke fixture';
  if (dataset !== 'fixture') {
    const infra = new Client('tripmend', 'infra', run, stateDir, 'tripmend-gui-loader', {registry});
    await infra.initialize();
    try {
      const {version} = await infra.call('env.snapshot');
      if (version.epoch === 1 && version.revision === 0) {
        const loaded = await infra.call('env.load_seed', {expected_version:version, request_id:'gui-load-' + dataset, ...datasetSeed(dataset)});
        if (loaded.status !== 'ready') throw Error('The ' + dataset + ' account was not loaded: ' + loaded.status + ' ' + (loaded.message || ''));
        note = 'the ' + dataset + ' evaluation account, loaded now';
      } else note = 'the existing state of run ' + run + ', left unchanged';
    } finally { await infra.close(); }
  }
  return {host, note, run, stateDir, registry};
}
module.exports = {serve, datasetSeed, DATASETS};

if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i], value = process.argv[i + 1];
    if (!['--dataset', '--run', '--port', '--state-dir', '--profile'].includes(key) || !value) {
      console.error('Usage: node apps/tripmend/dev/serve.cjs [--dataset ' + DATASETS.join('|') + '] [--run NAME] [--port N] [--state-dir DIR] [--profile sandbox|scenario]');
      process.exit(2);
    }
    args[key === '--state-dir' ? 'stateDir' : key.slice(2)] = value;
  }
  if (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { console.error('Run this from inside the public PALE checkout.'); process.exit(2); }
  serve(args).then(({host, note, run, stateDir, registry}) => {
    console.log('Open ' + host.accessUrl);
    console.log('Showing ' + note + '. Run ' + run + ', state in ' + path.relative(root, stateDir) + '.');
    console.log('An MCP client sees the same state with: node runtime/mcp-server.cjs --app tripmend --role agent --registry ' +
      path.relative(root, registry) + ' --run ' + run + ' --state-dir ' + path.relative(root, stateDir));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
  }).catch(error => { console.error(error.message); process.exit(1); });
}
