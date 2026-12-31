#!/usr/bin/env node
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {config, cityConfig, sha, generateHistory, coverage, bundleFor} = require('../src/history.cjs');
const app = path.resolve(__dirname, '..');
const args = process.argv.slice(2), cityIndex = args.indexOf('--city');
const city = cityIndex < 0 ? 'chicago' : args[cityIndex + 1];
if (cityIndex >= 0) args.splice(cityIndex, 2);
const settings = cityConfig(city), out = path.join(app, city === 'chicago' ? 'data/history' : 'data/cities/' + city + '/history');
fs.mkdirSync(out, {recursive:true});
const check = args.includes('--check');
if (args.some(x => x !== '--check')) throw new Error('Usage: node apps/lyft/scripts/generate-history.cjs [--city CITY] [--check]');
const data = generateHistory(config.random_seed, city), bundle = bundleFor(data, settings.default_as_of);
const outputs = {'seed.json': data, 'dataset.json': bundle.dataset, 'coverage.json': coverage(data)};
const inputs = ['data/history/reference-anchors.json', 'data/history/config.json', city === 'chicago' ? 'fixtures/chicago-pilot.json' : 'data/cities/' + city + '/seed.json', 'fixtures/binding.json', 'fixtures/provenance.json', 'contribution/dataset.json', 'contribution/assets.catalog.json', 'src/history.cjs', 'src/cities.cjs', 'data/cities/registry.json', 'src/domain.cjs', 'src/model.cjs', 'src/operations.cjs', 'src/events.cjs', 'src/tracking.cjs', 'src/reroute.cjs', 'gui/trace.js', 'gui/history-query.js', 'gui/ride-products.js', 'scripts/generate-history.cjs', 'schemas/seed.schema.json'];
if (city !== 'chicago') inputs.push('data/cities/' + city + '/collection.json');
const bytes = x => JSON.stringify(x, null, 2) + '\n';
const manifest = {schema: 'lyft.history-manifest.v1', dataset_id: settings.dataset_id, generator_version: config.generator_version,
  default_as_of: settings.default_as_of, timezone: settings.timezone, record_kind: 'synthetic',
  observation_claim: 'No generated trip is an observed event, including dates after the authoring date.',
  inputs: Object.fromEntries(inputs.map(p => [p, sha(fs.readFileSync(path.join(app,p)))])),
  files: Object.fromEntries(Object.entries(outputs).map(([p, x]) => [p, sha(bytes(x))]))};
outputs['manifest.json'] = manifest;
for (const [name, value] of Object.entries(outputs)) {
  const file = path.join(out,name), content = bytes(value);
  if (check) assert.equal(fs.readFileSync(file,'utf8'),content,'Stale generated history: '+name);
  else fs.writeFileSync(file,content);
}
console.log(JSON.stringify({mode: check ? 'verified' : 'generated', ...coverage(data).totals, months: 24, directory: out}));
