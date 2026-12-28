'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {fixture, unchanged} = require('./harness.cjs');
const {quoteEvent} = require('./fixtures.cjs');
const {quote, id} = require('../src/observations.cjs');
const source = require('../data/market.json');
const coverage = require('../evidence/data/coverage.json');
const assets = require('../contribution/assets.catalog.json').assets;
const gui = require('../gui/catalog.json');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',file))).digest('hex');
function readAll(f, args) {
  const items = [];
  let offset = 0;
  do {
    const page = f.call('pricewatch.offers.list', {...args, offset, limit:37});
    items.push(...page.items);
    assert.ok(page.next_offset === null || page.next_offset > offset);
    offset = page.next_offset;
  } while (offset !== null);
  return items;
}

test('all public tags are paginated once and retain their dates, prices, stores and origin', () => {
  const f = fixture(), before = f.data;
  const items = readAll(f,{include_inactive:true});
  const index = new Map(items.map(o => [o.offer_episode_id,o]));
  assert.equal(items.length,228);
  assert.equal(index.size,items.length);
  assert.deepEqual(before.observations,source.quotes);
  for (const row of source.quotes) {
    const o = index.get(id(row));
    assert.equal(o.total_minor,row.price_minor);
    assert.equal(o.valid_from.slice(0,10),row.date);
    assert.equal(o.product_family_id,row.gtin);
    assert.equal(o.seller_id,row.seller_id);
    assert.equal(o.product_url,'https://prices.openfoodfacts.org/api/v1/prices/'+row.id);
    if (row.discounted && row.discount_type !== 'SALE') assert.equal(o.eligibility,'ineligible');
  }
  assert.deepEqual(f.data,before);
});

test('expired tag projections never become live and family filtering also applies to the archive', () => {
  const f = fixture(), d = f.data;
  const active = readAll(f,{});
  assert.ok(active.length > 0);
  for (const o of active) assert.ok(d.offers.some(a => a.offer_episode_id === o.offer_episode_id));
  const family = '3017620422003';
  const items = readAll(f,{include_inactive:true,product_family_id:family});
  assert.equal(items.length,source.quotes.filter(q=>q.gtin===family).length);
  assert.ok(items.every(o=>o.product_family_id===family));
  const prior = items.filter(o=>!d.offers.some(a=>a.offer_episode_id===o.offer_episode_id));
  assert.ok(prior.length > 0 && prior.every(o=>o.effective_status==='expired'));
  f.advanceTime('2027-02-01T12:00:00.000Z');
  assert.deepEqual(readAll(f,{}),[]);
  assert.equal(readAll(f,{include_inactive:true}).length,228);
  assert.deepEqual(f.data,d);
});

test('history-only tags stay distinguishable from published offers even after expiry', () => {
  const f=fixture(),seed=f.data;
  const published=new Set(seed.offers.map(o=>o.offer_episode_id));
  const tags=readAll(f,{include_inactive:true});
  assert.equal(tags.filter(o=>o.history_only).length,196);
  for(const o of tags)assert.equal(o.history_only,!published.has(o.offer_episode_id));
  assert.ok(tags.some(o=>!o.history_only&&o.effective_status==='expired'));
  assert.ok(readAll(f,{}).every(o=>o.history_only===false));
  f.advanceTime('2027-02-01T12:00:00.000Z');
  assert.deepEqual(readAll(f,{include_inactive:true}).map(o=>o.history_only),tags.map(o=>o.history_only));
  assert.deepEqual(f.data,seed);
});

test('all 19 archived prices below active targets are history only and never become candidates', () => {
  const f=fixture();
  const tags=readAll(f,{include_inactive:true});
  const expected={
    'pw-watch-1':[69393,80216,99847,110742,120733,232178,256639,269899,271762,300765,307616,312150,324061],
    'pw-watch-6':[121656,217910,219224,223632,241215,345635]
  };
  for(const [watch_id,ids] of Object.entries(expected)){
    const {transitions,candidates}=f.call('pricewatch.watch.get',{watch_id,limit:100});
    const found=tags.filter(o=>{
      if(!o.history_only || o.eligibility!=='eligible') return false;
      const rules=transitions.filter(t=>!t.candidate_id && t.at<=o.valid_from);
      const c=rules.filter(t=>t.criteria).at(-1)?.criteria;
      return rules.at(-1)?.state==='active' && c?.product_family_id===o.product_family_id &&
        c.allowed_seller_ids.includes(o.seller_id) && o.total_minor<=c.ceiling_minor;
    });
    assert.deepEqual(found.map(o=>o.source_id).sort(),ids.map(i=>'op-'+i).sort());
    assert.ok(candidates.length>0);
    for(const k of candidates)assert.equal(tags.find(o=>o.offer_episode_id===k.offer_episode_id).history_only,false);
  }
});

test('a publication cannot overwrite a source-only episode', () => {
  const f = fixture(), d = f.data;
  const row = d.observations.find(r=>!d.offers.some(o=>o.offer_episode_id===id(r)));
  const changed = {...quote(d,row),valid_from:f.ctx.virtual_now,valid_until:'2026-12-13T12:00:00.000Z'};
  unchanged(f,()=>f.event(quoteEvent('retry-archive',changed,f.ctx.virtual_now)),/archived/i);
});

test('seed validation rejects duplicates, bad provenance, future days and mismatched published prices', () => {
  const f = fixture();
  for (const change of [
    d=>d.observations.push(d.observations[0]),
    d=>d.observations[0].source_url=d.observations[1].source_url,
    d=>d.observations[0].date='2026-12-13',
    d=>d.observations[0].date='2025-02-30',
    d=>d.observations.find(r=>id(r)===d.offers[0].offer_episode_id).price_minor++
  ]) {
    const copy = f.data;
    change(copy);
    assert.throws(()=>f.validate(copy),/price tag|observation|schema/i);
  }
});

test('coverage counts actual records once, with real tags and account events in all 24 months', () => {
  const f = fixture(), d = f.data;
  assert.equal(f.plugin.records(d).length,coverage.total);
  assert.ok(d.observations.length > coverage.total/2);
  assert.equal(Object.keys(coverage.months).length,24);
  for (const [file,digest] of Object.entries(coverage.files)) assert.equal(sha(file),digest,file);
  for (let i=0;i<24;i++) {
    const month = new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7);
    const m = coverage.months[month];
    assert.ok(m.observations>0 && m.event_receipts>0,month);
    for (const [k,{field,records}] of Object.entries(coverage.by_kind)) {
      assert.equal(d[k].length,records);
      if (field) assert.equal(d[k].filter(r=>r[field].startsWith(month)).length,m[k]||0,k+' '+month);
    }
  }
});

test('catalogue and photos are bound to exact packages and distinct local image bytes', () => {
  const f = fixture(), d = f.data, seen = new Set();
  assert.equal(d.products.length,5);
  for (const p of d.products) {
    const item = gui.products.find(row=>row.gtin===p.product_family_id);
    assert.equal(item.brand,p.brand);
    assert.equal(item.grams,p.pack_amount);
    assert.equal(item.pack_count,p.pack_count);
    const a = assets.find(asset=>asset.asset_id===p.photo);
    assert.equal(sha(a.storage.path),a.integrity.sha256);
    seen.add(a.integrity.sha256);
    assert.ok(f.plugin.assetReferences(d).some(r=>r.object_id===a.subjects[0].object_id && r.asset_id===p.photo));
  }
  assert.equal(seen.size,d.products.length);
});

test('every observed shop has a distinct local PNG tied to its source credit', () => {
  const credits = fs.readFileSync(path.join(__dirname,'../PHOTO-CREDITS.md'),'utf8');
  const sellers = new Set(source.quotes.map(q=>q.seller_id));
  assert.deepEqual(sellers,new Set(gui.sellers.map(s=>s.id)));
  const hashes = new Set();
  for (const {id,name} of gui.sellers) {
    const file = 'gui/shops/'+id+'.png';
    const bytes = fs.readFileSync(path.join(__dirname,'..',file));
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const digest = sha(file);
    const row = credits.split('\n').find(line=>line.includes('['+name+']('+file+')'));
    assert.ok(row && row.includes(digest) && row.includes('https://commons.wikimedia.org/') &&
      row.includes('https://upload.wikimedia.org/') && row.includes('Public domain'),name);
    hashes.add(digest);
  }
  assert.equal(hashes.size,sellers.size);
});

test('public display labels keep shop names, branches and credit without exposing listing links or location IDs', () => {
  assert.doesNotMatch(JSON.stringify(gui),/https?:|location_id|terms_url|product_url|source_url/i);
  for (const {id,name,terms_summary} of source.sellers)
    assert.deepEqual(gui.sellers.find(s=>s.id===id),{id,name,terms_summary});
  for (const q of source.quotes) {
    assert.deepEqual(gui.locations['op-'+q.id],[q.city,q.branch,q.discount_type,q.discounted]);
    assert.equal(q.source_url,'https://prices.openfoodfacts.org/api/v1/prices/'+q.id);
  }
  for (const p of gui.products) assert.match(p.credit,/© Open Food Facts contributors .*CC BY-SA 3\.0/);
});

test('all seven historical expiries use the immutable quote end on both watches',()=>{
  const f=fixture(),data=f.data;
  const expired=data.candidates.filter(k=>k.status==='expired');
  assert.equal(expired.length,7);
  for(const watch of data.watches){
    const view=f.call('pricewatch.watch.get',{watch_id:watch.id,limit:100});
    assert.equal(view.next_history_offset,null);
    const dates=view.transitions.map(t=>Date.parse(t.at));
    assert.deepEqual(dates,[...dates].sort((a,b)=>a-b));
    const endings=view.transitions.filter(t=>t.kind==='candidate_expired');
    const matches=expired.filter(k=>k.watch_id===watch.id);
    assert.equal(endings.length,matches.length);
    for(const k of matches){
      const quote=data.offers.find(q=>q.offer_episode_id===k.offer_episode_id);
      assert.equal(k.status_at,quote.valid_until,k.id);
      assert.deepEqual(endings.filter(t=>t.candidate_id===k.id).map(t=>t.at),[quote.valid_until]);
    }
  }
  assert.deepEqual(f.data,data);
});
