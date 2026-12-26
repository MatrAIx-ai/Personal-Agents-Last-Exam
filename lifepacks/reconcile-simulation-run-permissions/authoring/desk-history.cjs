'use strict';
// Only signed desk copies change. Current slips, release times and requests stay fixed.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const encode = x => Buffer.from(JSON.stringify(x, null, 2) + '\n');

function vary(catalog, load, save, variant) {
  assert.equal(variant,'line-k');
  const found = catalog.assets.filter(a => a.asset_id === 'minutes-text');
  assert.equal(found.length,1);
  const asset = found[0], minutes = JSON.parse(load(asset));
  const signed = minutes.entries.filter(row => row[2]==='CP16');
  assert.deepEqual(signed,[['2026-07-18','paired relief','CP16','workbook',2,'J']]);
  signed[0][5]='K';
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
