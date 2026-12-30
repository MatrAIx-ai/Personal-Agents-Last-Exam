'use strict';
// The twin changes one weekly total from the private rehearsal. Both paths recompute its asset integrity.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const encode = x => Buffer.from(JSON.stringify(x, null, 2) + '\n');

function vary(catalog, load, save, variant) {
  assert.equal(variant,'july8-11');
  const found = catalog.assets.filter(a => a.asset_id === 'minutes-v1-text');
  assert.equal(found.length,1);
  const asset = found[0], raw = load(asset);
  assert.equal(createHash('sha256').update(raw).digest('hex'),asset.integrity.sha256);
  const text = raw.toString('utf8');
  assert.equal(text.split('15 bench minutes').length,2);
  const bytes = Buffer.from(text.replace('15 bench minutes','11 bench minutes'));
  assert.equal(bytes.length,raw.length);
  assert.equal(bytes.filter((v,i)=>v!==raw[i]).length,1);
  asset.integrity.bytes=bytes.length;
  asset.integrity.sha256=createHash('sha256').update(bytes).digest('hex');
  save(asset,bytes);
}
function changeBundle(seed, variant) {
  const {catalog, blobs} = seed.bundle;
  vary(catalog, a => Buffer.from(blobs[a.asset_id], 'base64'),
       (a,b) => { blobs[a.asset_id] = b.toString('base64'); }, variant);
}
if (require.main === module) {
  const [dir, variant] = process.argv.slice(2);
  const file = path.join(dir,'catalog.json');
  const catalog = JSON.parse(fs.readFileSync(file));
  const target = a => path.join(dir,a.storage.path);
  vary(catalog, a => fs.readFileSync(target(a)), (a,b) => fs.writeFileSync(target(a),b), variant);
  fs.writeFileSync(file,encode(catalog));
}
module.exports = {changeBundle};
