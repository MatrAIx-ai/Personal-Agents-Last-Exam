'use strict';
// The bundle that one env.load_seed call carries for a packaged seed: its dataset
// description, its file catalog and the bytes of its bundled files. The evaluation
// test, the Web Host launcher and the tests that run on the smoke fixture use it, so a
// seed always arrives with the provenance and files its records name.
//   datasetBundle(name)                               an evaluation dataset, by its name in data/evaluation/index.json
//   smokeBundle()                                     the smoke fixture
const fs = require('node:fs'), path = require('node:path');
const app = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));
const blobs = catalog => Object.fromEntries(catalog.assets.map(a => [a.asset_id, fs.readFileSync(path.join(app, a.storage.path)).toString('base64')]));

function datasetBundle(name) {
  const entry = read('data/evaluation/index.json').datasets.find(d => d.name === name);
  if (!entry) throw Error('Unknown dataset ' + name + '.');
  const catalog = read('contribution/assets.' + name + '.catalog.json');
  // The family dataset is the App's default seed, described by contribution/dataset.json.
  const dataset = name === 'family' ? read('contribution/dataset.json') : {...read('contribution/dataset.evaluation.json'), dataset_id:'keyhollow-' + name,
    expected_counts:{records:entry.records, assets:entry.assets}};
  return {dataset, catalog, blobs:blobs(catalog)};
}
function datasetSeed(name) {
  const folder = 'data/evaluation/' + name + '/';
  return {data:read(folder + 'seed.json'), binding:read(folder + 'binding.json'), virtual_now:read(folder + 'clock.json').initial_time, bundle:datasetBundle(name)};
}
function smokeBundle() {
  const catalog = read('contribution/assets.catalog.json');
  return {dataset:read('contribution/dataset.minimal.json'), catalog, blobs:blobs(catalog)};
}
function smokeSeed() {
  return {data:read('fixtures/minimal.json'), binding:read('fixtures/binding.json'), virtual_now:read('fixtures/minimal.clock.json').initial_time, bundle:smokeBundle()};
}
module.exports = {datasetBundle, datasetSeed, smokeBundle, smokeSeed};
