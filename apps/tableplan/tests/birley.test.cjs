'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {validate}=require('../scripts/birley-coverage.cjs');
const {key,plan}=require('../scripts/birley-capture.cjs');
const dir=path.resolve(__dirname,'../evidence/data/birley');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));
const data=read('catalogue'),labels=read('../labels'),pages=read('pages'),images=read('images');
test('Birley menu and boundary observations reproduce the stored coverage without network',()=>{
 const output=validate(data,labels,pages,images);
 for(const [name,text] of Object.entries(output))assert.equal(text,fs.readFileSync(path.join(dir,name),'utf8'));
 const index=read('offer-index');
 assert.deepEqual(index.observations.map(key),plan.map(key));
 assert.equal(index.currency,'GBP');
 assert.equal(data.selections.length,54);
 assert.equal(data.boundaries.length,38);
 for(const row of data.boundaries.filter(r=>['weekend','past_deadline'].includes(r.state))){
  assert.deepEqual(row.times,[]);assert.equal(row.continue_visible,false);
 }
});
test('A lost delivery selection or mismatched source menu fails closed',()=>{
 assert.throws(()=>validate({...data,selections:data.selections.slice(1)},labels,pages,images));
 const broken=structuredClone(pages);
 Object.values(broken).find(p=>p.selection).menus.pop();
 assert.throws(()=>validate(data,labels,broken,images));
});
test('Birley offer sets never reprice components or fill missing prices from a neighbouring SKU',()=>{
 const index=read('offer-index');
 for(const version of index.versions){
  const priced=new Set(Object.values(version.offers).map(p=>p.record));
  for(const id of version.menus){
   const m=data.menus.find(row=>row.id===id);
   assert.equal(priced.has(id),m.minimum!==null);
   for(const child of m.items){
    const item=data.items.find(r=>r.id===child);
    assert.equal(priced.has(child),!item.component&&item.pence!==null);
    assert.equal(version.no_price.includes(child),!item.component&&item.pence===null);
   }
  }
 }
});

test('Default fixture reproduces every observed selection and price without separate component sales',()=>{
 const {birleySeed}=require('../scripts/birley-seed.cjs');
 const {district,offered,londonSlot,basePrice}=require('../gui/public/basket.js');
 const seed=require('../scripts/gui-seed.cjs')();
 assert.deepEqual(seed.data,require('../fixtures/catalogue.json'));
 const shop=seed.data.packages[0].versions[0].definition.shop;
 const {observations,versions}=read('offer-index');
 assert.equal(observations.length,54);
 assert.equal(district(shop,'EC2M 0AA'),'');
 for(const row of observations){
  const area=district(shop,row.postcode);
  const {date,period}=londonSlot(row.date+'T'+row.time+':00Z');
  const projected=shop.products.filter(p=>offered(p,area,period,date));
  const expected=Object.values(versions.find(v=>v.version===row.version).offers).map(({record,pence})=>{
   const m=data.menus.find(x=>x.id===record);
   const r=m||data.items.find(x=>x.id===record);
   assert(!r.component&&Number.isInteger(pence));
   return [m?'m'+m.menu_id:'i'+r.item_id,Math.round(pence*12376/10000),r.name];
  });
  assert.deepEqual(projected.map(p=>[p.id,basePrice(p,area,period),p.name]).sort(),expected.sort());
 }
});
test('All menu summaries are local and no merchant image is shipped or referenced by the UI',()=>{
 const summaries=read('descriptions');
 const map=fs.readFileSync(path.join(dir,'../../../gui/public/birley.js'),'utf8');
 assert.doesNotMatch(map,/imgix\.net|\/birley\/|\.webp/);
 assert.equal(Object.keys(read('assets')).length,170);
 for(const m of data.menus){
  assert(!('description' in m));
  assert(map.includes(JSON.stringify(summaries[m.menu_id])));
 }
 require('../scripts/build-pictures.cjs');
});

const {birleySeed}=require('../scripts/birley-seed.cjs');
const plugin=require('../plugin.cjs');
const rules=require('../gui/public/basket.js');

test('Provenance records distinguish source facts from authored text and omit media grants',()=>{
 const manifest=require('../evidence/data/real-data.json');
 const source=require('../contribution/dataset.json').sources.find(s=>s.source_id==='birley-store-215');
 assert.equal(source.usage,'review_required');
 assert.equal(manifest.labels,'evidence/data/labels.json');
 assert.deepEqual(manifest.seed_files,['evidence/data/birley/catalogue.json']);
 const menus=manifest.kinds.find(x=>x.kind==='menus');
 assert.equal(menus.text_policy,'facts-only');
 assert.deepEqual(menus.text_fields,['name']);
 assert.equal(manifest.runtime.text_policy,'rewritten');
 assert(!manifest.pictures);
 assert(Object.values(read('assets')).every(a=>!a.file));
});

test('Full postcode checks distinguish unsupported, unknown, invalid and observed destinations',()=>{
 const {data,...ctx}=birleySeed(),shop=data.packages[0].versions[0].definition.shop;
 for(const code of ['sw1a1aa','EC2M 1JJ','E14 5EQ'])assert.equal(rules.postcodeProblem(shop,code),null);
 for(const [postcode,code] of [['M1 1AE','unsupported_area'],['B11BB','unsupported_area'],['EC2M 0AA','unavailable'],['bad','invalid_postcode']]){
  assert.equal(rules.postcodeProblem(shop,postcode).code,code);
  assert.throws(()=>rules.validateBasket(shop,{postcode,basket:[{item_id:'i33850',quantity:6}]},'2027-01-06T12:00:00Z'),{code});
 }
 shop.refusals.push('SW1A 1AA');
 assert.throws(()=>plugin.validateSeed(ctx,data),/refusal postcode/);
});

test('Breakfast cards and purchase restrictions are independent, including the 10:30 gap',()=>{
 const shop=birleySeed().data.packages[0].versions[0].definition.shop;
 const slot=time=>rules.londonSlot('2027-01-06T'+time+':00Z');
 const valid=(id,postcode,time)=>rules.validateBasket(shop,{postcode,basket:[{item_id:id,quantity:20}]},'2027-01-06T'+time+':00Z');
 for(const p of shop.products.filter(p=>p.breakfast)){
  assert(rules.onMenu(p,'E14',slot('08:00')));
  assert(!rules.onMenu(p,'EC2M',slot('10:30')));
  if(p.breakfast==='standard')continue;
  assert.throws(()=>valid(p.id,'E14 5EQ','08:00'),/EC1–EC4/);
  assert.throws(()=>valid(p.id,'SW1A 1AA','08:00'),/EC1–EC4/);
  assert.throws(()=>valid(p.id,'EC2M 1JJ','10:30'),/Unavailable/);
  assert(valid(p.id,'EC4N 8AF','10:00').total>0);
 }
 assert(valid('i1407265','E14 5EQ','08:00').total>0);
 assert(valid('i48903','E14 5EQ','10:30').total>0);
 assert.equal(rules.cutoff('2027-03-29',10),'2027-03-28T09:00:00.000Z');
 assert.equal(rules.cutoff('2027-11-01',14),'2027-10-31T14:00:00.000Z');
});

function breakfastCase(ids,now){
 const {data,...ctx}=birleySeed();
 ctx.virtual_now=now;
 let revision=0;
 function call(name,args){
  const result=plugin.handleTool(ctx,data,'tableplan.'+name,{...args,request_id:'boundary-'+(++revision),expected_version:{epoch:1,revision:revision-1}}).result;
  plugin.validateSeed(ctx,data);
  return result;
 }
 const delivery={street:'10 Example Street',city:'London',postcode:'EC2M 1JJ',country:'United Kingdom'};
 const configuration={service_area:'London',window_id:'slot-2027-01-06-480',package_id:'market',option_id:'standard',headcount:10,
  address:delivery.street,postcode:delivery.postcode,instructions:'',basket:ids.map(item_id=>({item_id,quantity:20})),
  checkout:{delivery,billing:delivery,contact:'Avery Stone',telephone:'020 7946 0123',mobile:'',building:'',room:'',delivery_instructions:'',po_number:''}};
 const draft=call('draft.save',{title:'Meeting',configuration});
 const quote=extra=>call('quotes.create',{candidate_id:draft.candidate_id,candidate_revision:1,...extra}).quote;
 return {ctx,call,quote,data};
}
test('Mixed baskets expire at the earliest London deadline and cannot be confirmed at equality',()=>{
 for(const [ids,hour] of [[['i68578'],14],[['i48822'],10],[['i68578','i48822','i48903'],10],[['i1407265'],16]]){
  const deadline='2027-01-05T'+hour+':00:00.000Z';
  const h=breakfastCase(ids,new Date(Date.parse(deadline)-60000).toISOString());
  const q=h.quote();
  assert.equal(q.expires_at,deadline);
  h.ctx.virtual_now=deadline;
  assert.throws(()=>h.quote(),{code:'cutoff_closed'});
  assert.throws(()=>h.call('orders.confirm',{quote_id:q.id,accepted_terms:true}),{code:'quote_expired'});
  assert.equal(h.data.orders.length,0);
 }
});
test('Amendment quote expiry respects the section deadline without changing the existing order',()=>{
 const h=breakfastCase(['i68578'],'2027-01-05T13:50:00Z');
 const {order_id}=h.call('orders.confirm',{quote_id:h.quote().id,accepted_terms:true});
 const original=h.data.orders[0],configuration=structuredClone(original.revisions[0].configuration);
 configuration.basket=[{item_id:'i1407265',quantity:10}];
 const change=h.call('draft.save',{occasion_id:original.occasion_id,configuration});
 const q=h.quote({order_id,candidate_id:change.candidate_id});
 assert.equal(q.expires_at,'2027-01-05T14:00:00.000Z');
 h.ctx.virtual_now='2027-01-05T14:00:00Z';
 assert.throws(()=>h.call('orders.amend',{order_id,quote_id:q.id,accepted_terms:true}),{code:'quote_expired'});
 assert.throws(()=>h.quote({order_id}),{code:'change_cutoff_closed'});
 assert.deepEqual(h.call('orders.get',{order_id}).order.allowed_actions,['cancel']);
 assert.equal(h.data.orders[0].revisions.length,1);
});

test('Supplemental probes reproduce visible groups and the provisional E14 basket',()=>{
 const shop=birleySeed().data.packages[0].versions[0].definition.shop;
 const probes=read('delivery-probes');
 for(const row of [...probes.additional_destinations,...probes.breakfast]){
  const slot=rules.londonSlot(probes.date+'T'+row.time+':00Z');
  const area=rules.district(shop,row.postcode);
  const visible=shop.products.filter(p=>rules.onMenu(p,area,slot));
  assert.equal(new Set(visible.map(p=>p.category)).size,row.categories);
  if(!row.basket)continue;
  const bill=rules.priceBasket(shop,[row.basket],0,area,slot.period);
  for(const key of ['subtotal','tax','fee','total'])assert.equal(bill[key],{subtotal:5448,tax:1090,fee:0,total:6538}[key]);
  assert.equal(bill.items[0].unit_cents,681);
  const toastie=visible.find(p=>p.id===row.basket.item_id);
  assert(!rules.itemClosed(toastie,slot,row.observed_at));
  assert.match(rules.deliveryProblem(toastie,area,slot,row.observed_at),/EC1–EC4/);
  assert(rules.itemClosed(toastie,slot,'2027-01-05T14:00:00Z'));
 }
});

test('Fixed USD rate is applied once to priced records, never components or missing prices',()=>{
 const {usdCents}=require('../src/currency.cjs');
 assert.deepEqual(require('../data/exchange-rate.json'),{
  series:'DEXUSUK',source:'https://fred.stlouisfed.org/data/DEXUSUK',date:'2025-01-02',usd_per_gbp:'1.2376'
 });
 assert.equal(usdCents(625),774); // 773.5 cents
 assert.equal(usdCents(3500),4332);
 for(const bad of [null,NaN,-1,1.5,Number.MAX_SAFE_INTEGER])assert.throws(()=>usdCents(bad),RangeError);
 let count=0;
 for(const r of [...data.items,...data.menus]){
  if(r.component||r.pence===null){
   assert.equal(r.usd_cents,undefined);
   assert.equal(labels[r.id].label,'real');
   continue;
  }
  assert.equal(labels[r.id].label,'mixed');
  assert.deepEqual(labels[r.id].fields,['usd_cents']);
  assert.equal(r.usd_cents,Math.round(r.pence*12376/10000));
  count++;
 }
 assert.equal(count,151);
});
