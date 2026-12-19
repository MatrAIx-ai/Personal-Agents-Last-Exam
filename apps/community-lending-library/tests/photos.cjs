'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const gui=path.resolve(__dirname,'../gui'), facts=require('../data/indy-public-facts.json').rows;
const evaluation=require('../data/evaluation-v1.json').items;
const smoke=require('../fixtures/minimal.json').items;
const ids=Object.keys(facts);
a.equal(ids.length,44);
a.deepEqual(evaluation.map(x=>x.id),ids);
a.equal(new Set(Object.values(facts).map(f=>f.record_url)).size,44);
for(const {id,...item} of evaluation){
 const f=facts[id], s=smoke.find(i=>i.id===id);
 a.match(f.record_url,/^https:\/\/indypl-lot\.myturn\.com\/library\/inventory\/show\/\d+$/);
 a.equal(item.name,f.name,id);a.equal(item.description,f.description,id);
 a.equal(item.category,f.source_category,id);a.equal(item.brand,f.manufacturer||undefined,id);
 a.equal(item.specification,f.model||undefined,id);
 if(s)a.deepEqual(s,{id,...item},id);
}
a.equal(smoke.length,8);
a.ok(smoke.every(i=>ids.includes(i.id)));
const photos=require('../gui/photos/credits.json');
a.deepEqual(photos,require('../gui/credits.json'));
a.deepEqual(photos.map(p=>p.id).sort(),ids.sort());
const credits=fs.readFileSync(path.join(gui,'credits.html'),'utf8');
a.equal(credits,require('../data/render-credits.cjs'));
a.doesNotMatch(credits,/SHA-?256|[0-9a-f]{64}/i);
for(const pic of photos){
 const {id,title,source,author,license,license_url,sha256}=pic;
 for(const value of [title,source,author,license,license_url,sha256])a.ok(typeof value==='string'&&value.trim(),id);
 const bytes=fs.readFileSync(path.join(gui,'photos',id.toLowerCase()+'.jpg'));
 a.equal(bytes.readUInt16BE(0),0xffd8,id);
 a.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),sha256,id);
}
const report=require('../data/coverage-v1.json').record_sources;
a.equal(report.public_catalog_snapshot.items_with_original_photos,0);
a.equal(report.public_catalog_snapshot.items_with_licensed_representative_photos,44);
a.equal(report.by_record_kind.items.mixed_real_and_authored,44);
console.log('PASS: 44 IndyPL records, eight smoke items, 44 SHA-256 matched representative photos and item credits.');
