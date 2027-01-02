'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { start } = require('../../../runtime/web/server.cjs');
const { Client } = require('../../../runtime/client.cjs');
const seeds = {
  'gui-demo': 'examples/gui-demo',
  'rejected-pr': 'examples/task-data/rejected-pr',
  embargo: 'examples/task-data/embargo',
  'later-2026': 'examples/dataset/later-2026',
  minimal: 'fixtures',
};

async function startDemo({
  seed = 'gui-demo',
  port = 0,
  directory = os.tmpdir(),
  profile = 'sandbox',
} = {}) {
  if (!Object.hasOwn(seeds, seed)) throw Error('Unknown seed. Choose ' + Object.keys(seeds).join(', '));
  const read = (name) =>
    JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', seeds[seed], name + '.json'), 'utf8'));
  const data = read(seed === 'minimal' ? 'minimal' : 'seed'),
    binding = read('binding'),
    policies = read('policies');
  fs.mkdirSync(directory, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(directory, 'postyard-'));
  const host = await start({ app: 'postyard', registry: path.resolve(__dirname, '..', 'registry.json'), run: 'postyard-demo', stateDir, port, profile });
  const client = new Client(host.app, 'infra', host.run, stateDir, 'demo-loader', {
    registry: host.registry,
  });
  try {
    await client.initialize();
    const dataset = require('../contribution/dataset.json');
    const datasetId = seed === 'gui-demo' ? 'postyard-community' : dataset.dataset_id;
    const catalog = require('../contribution/assets.catalog.json');
    const blobs = Object.fromEntries((data.media || []).map(image => [image.asset_id, image.bytes_base64]));
    const assets = catalog.assets.filter(asset => Object.hasOwn(blobs, asset.asset_id));
    // Images already attached to a note at the seed clock need a descriptor owned by that note.
    const attached = require('./seed-bundle.cjs').seedBundle(data, 'demo');
    for (const descriptor of attached.catalog.assets) {
      if (assets.some(asset => asset.asset_id === descriptor.asset_id)) continue;
      assets.push({...descriptor, provenance: {dataset_id: datasetId, source_ids: ['authored']}});
    }
    for (const descriptor of assets) descriptor.provenance = {...descriptor.provenance, dataset_id: datasetId};
    const bundle = seed === 'minimal' ? undefined : {
      dataset: {
        ...dataset,
        dataset_id: datasetId,
        description: 'Licensed articles and fictional publishing history in the ' + seed + ' partition.',
        expected_counts: {records: data.posts.length + data.notes.length, assets: assets.length},
      },
      catalog: {...catalog, assets},
      blobs,
    };
    const loaded = await client.call('env.load_seed', {
      data,
      binding,
      policies,
      bundle,
      request_id: 'demo-load',
      expected_version: (await client.call('env.snapshot')).version,
      virtual_now: read('clock').initial_time,
    });
    if (loaded.status !== 'ready') throw Error(JSON.stringify(loaded));
    if (bundle) {
      const checked = await client.call('env.validate_bundle', { data, binding, policies, bundle });
      if (checked.status !== 'ok') throw Error(JSON.stringify(checked));
    }
    return {
      ...host,
      async close() {
        await host.close();
        fs.rmSync(stateDir, { recursive: true, force: true });
      },
    };
  } catch (error) {
    await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    throw error;
  } finally {
    await client.close();
  }
}
if (require.main === module) {
  const { values } = parseArgs({ options: { seed: { type: 'string' }, port: { type: 'string' } } });
  startDemo({ seed: values.seed, port: Number(values.port || 0) })
    .then((host) => {
      console.log('Open ' + host.accessUrl);
      for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => host.close());
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
module.exports = { startDemo };
