'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), records=require('../gui/photos/credits.json'), data=require('../data/evaluation-v1.json');
assert.equal(records.length,data.items.length);
assert.equal(new Set(records.map(r=>r.sha256)).size,records.length);
assert.equal(new Set(records.map(r=>r.source_url)).size,records.length);
for(const [n,r] of records.entries()){
 const item=data.items[n];
 assert.equal(r.item_id,item.id);assert.equal(r.catalog_title,item.name);assert.equal(r.description,item.description);
 assert.match(r.source_url,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
 assert.match(r.license,/^(Public domain|CC0|CC BY(-SA)? [1-4])/);
 assert.ok(r.creator&&r.license_url&&r.changes);
 const b=fs.readFileSync(path.join(root,'gui',r.file));
 assert.equal(b.readUInt16BE(0),0xFFD8);
 assert.equal(crypto.createHash('sha256').update(b).digest('hex'),r.sha256, r.item_id+' packaged photo does not match its attribution');
}
const names=fs.readdirSync(path.join(root,'gui/photos')).filter(n=>n.endsWith('.jpg')).sort();
assert.deepEqual(names,records.map(r=>path.basename(r.file)).sort());
console.log('PASS: '+records.length+' unique local catalog photos with distinct source records, exact SHA-256, and file-specific licensing.');
