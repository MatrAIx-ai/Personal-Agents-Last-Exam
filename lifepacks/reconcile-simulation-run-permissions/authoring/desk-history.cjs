'use strict';
// Only signed desk copies change. Current slips, release times and requests stay fixed.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const encode = x => Buffer.from(JSON.stringify(x, null, 2) + '\n');

function vary(catalog, load, save, variant) {
  assert(['primary','north-flip','south-flip','both-flip'].includes(variant));
  const descriptor = id => {
    const rows = catalog.assets.filter(a => a.asset_id === id + '-text');
    assert.equal(rows.length,1);
    return rows[0];
  };
  for (const [shift,code,raw,masked,end] of [
    ['north-flip','N-17',2,3,0], ['south-flip','S-42',3,4,1]
  ]) {
    if (variant !== shift && variant !== 'both-flip') continue;
    const dispatch = JSON.parse(load(descriptor('dispatch_copies-v' + raw)));
    const asset = descriptor('desk_copies-v' + masked);
    const desk = JSON.parse(load(asset));
    const view = i => dispatch[code].map(label => label.split('/')[i]);
    assert.deepEqual(desk[code], view(end));
    desk[code] = view(1-end);
    const bytes = encode(desk);
    asset.integrity.bytes = bytes.length;
    asset.integrity.sha256 = createHash('sha256').update(bytes).digest('hex');
    save(asset,bytes);
  }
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
