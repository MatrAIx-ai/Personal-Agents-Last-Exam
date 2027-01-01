'use strict';
const fs = require('node:fs'), path = require('node:path');
const {sha, config, cityConfig, selectHistory, bundleFor} = require('./history.cjs');
const app = path.resolve(__dirname, '..');
function historyPackage(asOf, city = 'chicago') {
  asOf ||= cityConfig(city).default_as_of;
  const directory = path.join(app, city === 'chicago' ? 'data/history' : 'data/cities/' + city + '/history');
  const manifest = JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
  for (const [name, expected] of Object.entries(manifest.files)) {
    if (!['seed.json','dataset.json','coverage.json'].includes(name) || sha(fs.readFileSync(path.join(directory,name))) !== expected) throw new Error('History artifact integrity failed: ' + name);
  }
  for (const [name, expected] of Object.entries(manifest.inputs)) {
    const target = path.resolve(app,name);
    if (!target.startsWith(app+path.sep) || sha(fs.readFileSync(target)) !== expected) throw new Error('History inputs changed; regenerate the dataset: ' + name);
  }
  const data = selectHistory(JSON.parse(fs.readFileSync(path.join(directory,'seed.json'),'utf8')), asOf);
  return {data, bundle: bundleFor(data, asOf), virtual_now: asOf};
}
async function importHistory(infra, {asOf, city = 'chicago', replace = false} = {}) {
  asOf ||= cityConfig(city).default_as_of;
  const payload = historyPackage(asOf, city), snapshot = await infra.call('env.snapshot');
  if (snapshot.snapshot.data.trips.length && !replace) throw new Error('This run has trips. Use a new run or explicitly pass --replace to replace its baseline.');
  const result = await infra.call('env.load_seed', {...payload, expected_version: snapshot.version,
    request_id: 'history-' + sha(JSON.stringify(payload)).slice(0,32)});
  if (result.status !== 'ready') throw new Error(JSON.stringify(result));
  return {result, trips: payload.data.trips.length, receipts: payload.data.receipts.length, as_of: asOf};
}
module.exports = {historyPackage, importHistory};
