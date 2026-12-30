'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const photos=require('../dataset/photos/licensed.json');
const coverage=require('../dataset/media-coverage.json');

test('Each textile has two distinct, attributed photographs in the local Core bundle',()=>{
  const roots=new Set(),outputs=new Set(),sources=new Set();
  for(const persona of ['ruth','cam','lee','devin']){
    const dir=path.join(__dirname,'../dataset/partitions',persona);
    const seed=require(path.join(dir,'seed.json')),bundle=require(path.join(dir,'bundle.json'));
    const totals=coverage.bundles.find(b=>b.partition===persona);
    let bytes=0;
    assert.equal(seed.items.length,12);
    assert.equal(bundle.catalog.assets.length,24);
    for(const item of seed.items){
      const pair=photos[item.id];assert.ok(pair);
      assert.equal(item.attachments.length,2);
      for(const role of ['photo','locator']){
        const ref=pair[role],id=item.id+'-'+role;
        const entry=item.attachments.find(a=>a.asset_id===id);
        const desc=bundle.catalog.assets.find(a=>a.asset_id===id);
        const source=bundle.dataset.sources.find(s=>s.source_id===desc.provenance.source_ids[0]);
        const raw=fs.readFileSync(path.join(dir,desc.storage.path));
        assert.equal(raw.toString('base64'),bundle.blobs[id]);
        assert.equal(createHash('sha256').update(raw).digest('hex'),ref.sha256);
        assert.equal(desc.integrity.sha256,ref.sha256);
        assert.equal(desc.mime_type,'image/jpeg');
        assert.equal(desc.subjects[0].object_id,item.id);
        assert.equal(source.kind,'collected');
        assert.equal(source.uri,ref.source);
        assert.equal(source.license,ref.license);
        assert.match(ref.source,/^https:\/\/(commons\.wikimedia\.org\/wiki\/File:|www\.flickr\.com\/photos\/)/);
        assert.match(ref.source_sha256,/^[a-f0-9]{64}$/);
        assert.ok(ref.title&&ref.author&&ref.processing);
        const slug=ref.license==='CC0'?'publicdomain/zero/1.0':ref.license.replace('CC ','licenses/').toLowerCase().replaceAll(' ','/');
        assert.ok(ref.license_url.startsWith('https://creativecommons.org/'+slug),ref.license_url);
        assert.ok(source.description.includes(ref.author)&&source.description.includes(ref.license_url));
        assert.equal(entry.description,[ref.caption,ref.author,ref.license].join(' · '));
        roots.add(ref.source_sha256);outputs.add(ref.sha256);sources.add(ref.source);bytes+=raw.length;
      }
    }
    assert.equal(totals.decoded_bytes,bytes);
    assert.equal(totals.free_bytes,1048576-bytes);
    assert.ok(totals.free_bytes>=2*12288);
  }
  assert.equal(Object.keys(photos).length,48);
  for(const ids of [roots,outputs,sources])assert.equal(ids.size,96);
});
