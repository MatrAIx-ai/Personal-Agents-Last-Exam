'use strict';
// Builds the env.load_seed arguments for the delivery evaluation dataset.
//   const {loadSeedArgs}=require('apps/cutroom/scripts/history-bundle.cjs');
//   infra.call('env.load_seed',{...loadSeedArgs(),expected_version,policies,request_id});
//   infra.call('env.load_seed',{...loadSeedArgs({virtual_now:'2025-06-01T00:00:00Z'}),...});
// Without virtual_now the full dataset loads at its default clock. With one, the
// dataset is cut to what was known at that clock (scripts/history-at.cjs), so it
// loads at any time from 2025-01-01 to 2026-12-31.
// Blobs are read from each catalog entry's storage.path, relative to the App directory:
// the 24 package images under assets/ and the history thumbnails under datasets/history/assets/.
const fs=require('node:fs'),path=require('node:path');
const {seedAt}=require('./history-at.cjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'datasets/history');
const json=file=>JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
const blobsOf=catalog=>Object.fromEntries(catalog.assets.map(a=>[a.asset_id,fs.readFileSync(path.join(root,a.storage.path)).toString('base64')]));
function historyBundle(){
  const catalog=json('assets.catalog.json');
  return {dataset:json('dataset.json'),catalog,blobs:blobsOf(catalog)};
}
function loadSeedArgs({virtual_now}={}){
  if(virtual_now===undefined){
    const dataset=json('dataset.json');
    return {data:json('seed.json'),bundle:historyBundle(),binding:json('binding.json'),
      virtual_now:dataset.sources[0].generation.parameters.load_clock.default_virtual_now};
  }
  const at=seedAt(virtual_now);
  return {data:at.data,bundle:{dataset:at.dataset,catalog:at.catalog,blobs:blobsOf(at.catalog)},binding:at.binding,virtual_now};
}
module.exports={historyBundle,loadSeedArgs};
