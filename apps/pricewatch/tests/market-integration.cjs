'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const runtime=path.resolve(process.env.PALE_RUNTIME_ROOT||'runtime'),appRoot=path.resolve(__dirname,'..');
const {prepare}=require(path.join(runtime,'prepare.cjs')),{Client}=require(path.join(runtime,'client.cjs'));
const market=require(path.join(appRoot,'data/market.json'));
const catalog=require(path.join(appRoot,'contribution/assets.catalog.json'));
const fixture=require(path.join(appRoot,'fixtures/evaluation.json'));
const pub=require(path.join(appRoot,'plugin.cjs'));
const photos=pub.assetReferences(fixture);
async function main(){
 const prepared=prepare(appRoot),stateDir=path.join(prepared.root,'state');
 const c=new Client('pricewatch','agent','pw-batch-check',stateDir,'pw-audit',{registry:prepared.registry});
 const i=new Client('pricewatch','infra','pw-batch-check',stateDir,'pw-infra',{registry:prepared.registry,initialProfile:'sandbox'});
 try {
  await i.initialize();await c.initialize();
  const map=new Map();let offset=0;
  while(offset!==null){
    const r=await c.call('pricewatch.offers.list',{include_inactive:true,limit:100,offset});
    assert.equal(r.status,'ok');
    for(const o of r.items){assert(!map.has(o.offer_episode_id)); map.set(o.offer_episode_id,o);}
    offset=r.next_offset;
  }
  assert.equal(map.size,market.quotes.length);
  const published=new Set(fixture.offers.map(o=>o.offer_episode_id));
  const historyOnly=[...map.values()].filter(o=>o.history_only).length;
  assert.equal(historyOnly,196);
  assert.equal(published.size,32);
  const perMonth=new Map();
  for(const q of market.quotes){
   const o=map.get('op-'+q.id);
   assert(o);
   assert.equal(o.history_only,!published.has(o.offer_episode_id));
   assert(o.total_minor===q.price_minor && o.currency==='EUR' && o.seller_id===q.seller_id && o.product_family_id===q.gtin);
   assert(o.product_url===q.source_url && o.valid_from.startsWith(q.date));
   assert(o.quantity===1 && o.pack_amount===market.products.find(p=>p.gtin===q.gtin).grams);
   if(q.discounted&&q.discount_type!=='SALE')assert(o.eligibility!=='eligible');
   perMonth.set(q.date.slice(0,7),(perMonth.get(q.date.slice(0,7))||0)+1);
  }
  assert.equal(perMonth.size,24);
  for(const p of fixture.products){
   const img=catalog.assets.find(a=>a.asset_id===p.photo);
   const rel=photos.find(meta=>meta.asset_id===p.photo);
   assert.equal(rel.object_id,img.subjects[0].object_id);
   assert(pub.objects(fixture).includes(rel.object_id));
   const jpg=fs.readFileSync(path.join(appRoot,img.storage.path));
   assert.equal(crypto.createHash('sha256').update(jpg).digest('hex'),img.integrity.sha256);
   assert.equal(jpg.length,img.integrity.bytes);
  }
  const r=await c.call('pricewatch.offers.list',{product_family_id:'3017620422003'});
  assert(r.items.some(v=>v.total_minor===405&&v.eligibility==='eligible'));
  const w=await c.call('pricewatch.watch.upsert',{watch_key:'pricewatch-audit',state:'active',
    criteria:{currency:'EUR',product_family_id:'3017620422003',variant_revision:'standard',pack_amount:400,pack_unit:'g',quantity:1,ceiling_minor:500,
      allowed_seller_ids:['auchan','carrefour','leclerc']},expected_version:r.version,request_id:'pricewatch-audit'});
  assert.equal(w.status,'committed');
  const detail=await c.call('pricewatch.watch.get',{watch_id:w.watch_id,limit:100});
  assert(detail.candidates.some(x=>x.total_minor===405&&x.effective_status==='available_in_app'));
  const resources=await c.request('resources/list',{});
  const read=await i.call('env.snapshot',{});
  assert.equal(read.snapshot.data.observations.length,228);
  const result={node:process.version,qualified_live_target:w.watch_id,readback_count:map.size,history_only:historyOnly,published:published.size,distinct_months:perMonth.size,resource_access_count:resources.result?.resources?.length,photos:photos.length,reviewed_at:new Date().toISOString()};
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');console.log(result);
 } finally {await c.close();await i.close();prepared.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
