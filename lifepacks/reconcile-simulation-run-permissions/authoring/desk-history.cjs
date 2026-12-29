'use strict';
// The twin changes one historical vote. Both paths recompute its asset integrity.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const encode = x => Buffer.from(JSON.stringify(x, null, 2) + '\n');

function vary(catalog, load, save, variant) {
  assert.equal(variant,'b12-yes');
  const found = catalog.assets.filter(a => a.asset_id === 'minutes-text');
  assert.equal(found.length,1);
  const asset = found[0], minutes = JSON.parse(load(asset));
  const signed = minutes.votes.filter(row => row.book === 'B12');
  assert.deepEqual(signed, [{signed:'2026-07-13',book:'B12',fee:'0',nadia:'N',chair:'Y'}]);
  signed[0].nadia = 'Y';
  const bytes = encode(minutes);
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
