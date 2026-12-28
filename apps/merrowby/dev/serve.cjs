'use strict';
// Starts the public Web Host on a Merrowby run and prints its access link.
//
//   node dev/serve.cjs                          the smoke fixture in run gui-fixture
//   node dev/serve.cjs --dataset NAME           data/evaluation/NAME/ in run gui-NAME
//   options: --run NAME  --port N  --state-dir DIR  --profile sandbox|scenario
//
// A dataset is loaded through an Infra client, and only into a run that is still
// new, so restarting the same run keeps everything done in it. The browser never
// gets an Infra connection. State goes to the repository's .state directory by
// default, where the documented MCP commands find the same run.
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i], value = process.argv[i + 1];
  if (!['--dataset', '--run', '--port', '--state-dir', '--profile'].includes(key) || !value) {
    console.error('Usage: node dev/serve.cjs [--dataset NAME] [--run NAME] [--port N] [--state-dir DIR] [--profile sandbox|scenario]');
    process.exit(2);
  }
  args[key.slice(2)] = value;
}
const dataset = args.dataset || null;
if (dataset !== null && !/^[a-z0-9][a-z0-9_-]{0,60}$/.test(dataset)) { console.error('A dataset name has lower-case letters, digits, hyphens and underscores only.'); process.exit(2); }
if (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { console.error('Run this from inside the public PALE checkout.'); process.exit(2); }
const folder = dataset && path.join(app, 'data/evaluation', dataset);
if (dataset) {
  const missing = ['seed.json', 'binding.json', 'clock.json'].filter(file => !fs.existsSync(path.join(folder, file)));
  if (missing.length) {
    const present = fs.existsSync(path.join(app, 'data/evaluation')) ? fs.readdirSync(path.join(app, 'data/evaluation'), {withFileTypes:true}).filter(e => e.isDirectory()).map(e => e.name) : [];
    console.error('The dataset ' + dataset + ' is not available: ' + path.relative(root, folder) + ' lacks ' + missing.join(', ') + '.\n' +
      (present.length ? 'Datasets present: ' + present.join(', ') + '.' : 'No evaluation dataset has been generated yet; run without --dataset to use the smoke fixture.'));
    process.exit(2);
  }
}
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

// The bundle carries the seed's provenance and file bytes into Core, built as
// tests/evaluation.integration.cjs builds it, so Core checks each file the same way.
function bundleFor(folderPath, binding) {
  const catalogFile = path.join(folderPath, 'assets.catalog.json'), descriptorFile = path.join(app, 'contribution/dataset.evaluation.json');
  if (!fs.existsSync(catalogFile) || !fs.existsSync(descriptorFile)) return null;
  const catalog = read(catalogFile), blobs = {};
  for (const asset of catalog.assets) {
    if (asset.availability.status !== 'ready') continue;
    if (asset.storage.adapter === 'storage.inline') { blobs[asset.asset_id] = asset.storage.inline_base64; continue; }
    // Catalog paths are relative to the package.
    const file = path.resolve(app, asset.storage.path);
    if (!file.startsWith(app + path.sep) || !fs.existsSync(file)) throw Error('The asset file ' + asset.storage.path + ' named in ' + path.relative(root, catalogFile) + ' is missing.');
    blobs[asset.asset_id] = fs.readFileSync(file).toString('base64');
  }
  return {dataset:{...read(descriptorFile), dataset_id:'merrowby-evaluation-' + dataset, expected_counts:{records:binding.objects.merrowby.length, assets:catalog.assets.length}},
    catalog, blobs};
}

(async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), {start} = require(path.join(root, 'runtime/web/server.cjs'));
  const registry = path.join(app, 'registry.local.json'), run = args.run || 'gui-' + (dataset || 'fixture');
  const stateDir = path.resolve(args['state-dir'] || path.join(root, '.state'));
  const host = await start({app:'merrowby', registry, run, stateDir, profile:args.profile || 'sandbox', port:args.port ? Number(args.port) : 0});
  let note = 'the smoke fixture';
  try {
    if (dataset) {
      const infra = new Client('merrowby', 'infra', run, stateDir, 'merrowby-gui-loader', {registry});
      await infra.initialize();
      try {
        const {version} = await infra.call('env.snapshot');
        if (version.epoch === 1 && version.revision === 0) {
          const binding = read(path.join(folder, 'binding.json')), bundle = bundleFor(folder, binding);
          const loaded = await infra.call('env.load_seed', {expected_version:version, request_id:'gui-load-' + dataset, data:read(path.join(folder, 'seed.json')),
            binding, virtual_now:read(path.join(folder, 'clock.json')).initial_time, ...(bundle ? {bundle} : {})});
          if (loaded.status !== 'ready') throw Error('The ' + dataset + ' dataset was not loaded: ' + loaded.status + ' ' + (loaded.message || ''));
          note = 'the ' + dataset + ' dataset, loaded now';
        } else note = 'the existing state of run ' + run + ', left unchanged';
      } finally { await infra.close(); }
    }
  } catch (error) { await host.close(); throw error; }
  console.log('Open ' + host.accessUrl);
  console.log('Showing ' + note + '. Run ' + run + ', state in ' + stateDir + '.');
  console.log('An MCP client sees the same state with: node runtime/mcp-server.cjs --app merrowby --role agent --registry ' +
    path.relative(root, registry) + ' --run ' + run + ' --state-dir ' + stateDir);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => host.close().then(() => process.exit(0)));
})().catch(error => { console.error(error.message); process.exit(1); });
