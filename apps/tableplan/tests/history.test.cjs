'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {generate}=require('../scripts/generate-history.cjs'),plugin=require('../plugin.cjs');
test('history selection excludes boundary/future records and stages only Infra continuation',()=>{
 for(const cutoff of ['2025-01-01T14:00:00Z','2025-01-01T14:00:01Z','2025-01-05T16:00:00Z','2025-01-06T09:00:00Z','2025-01-06T10:20:00Z','2025-01-06T10:50:00Z']){
  const result=generate(1,cutoff),{data,binding,staged_events,expected_after_events}=result;
  for(const record of plugin.records(data))assert(Date.parse(record.created_at)<Date.parse(cutoff));
  for(const order of data.orders){for(const f of order.fulfillment)assert(Date.parse(f.at)<Date.parse(cutoff));for(const r of order.revisions)assert(Date.parse(r.at)<Date.parse(cutoff));}
  assert(staged_events.every(e=>Date.parse(e.at)>=Date.parse(cutoff)));assert(data.occasions.length<=1);
  let replay=structuredClone(data);for(const event of staged_events){const ctx={binding,virtual_now:event.at};replay=plugin.applyEvent(ctx,replay,event);plugin.validateSeed(ctx,replay);}
  assert.deepEqual(replay,expected_after_events);
 }
});
test('the USD export excludes the archival catalogue and isolates private data',()=>{
 for(const account of [1,12]){
  const {data}=generate(account);
  assert.equal(data.observations,undefined);assert.deepEqual(data.source_facts,[]);
  assert.equal(data.profile.email,'customer'+account+'@example.test');
  assert(data.orders.every(o=>o.account_id==='tableplan-customer-'+account));
  assert.equal(data.orders.length,require('../scripts/history-schedule.cjs').plans[account-1][0]);
 }
});
test('migration preserves event identity, participants, revisions and settlement across all accounts',()=>{
 for(let i=1;i<=12;i++){
  const source=require('../fixtures/legacy/history/customer-'+i+'.json').data;
  const target=require('../fixtures/history/customer-'+i+'.json').data;
  const original=source.occasions.map(x=>target.occasions.find(y=>y.id===x.id));
  assert.deepEqual(original,source.occasions);
  const ids=new Set(source.orders.map(o=>o.id));
  assert.deepEqual(target.invoices.filter(x=>ids.has(x.order_id)).map(x=>[x.id,x.order_id]),source.invoices.map(x=>['invoice-'+(Number(x.id.slice(8))+1),x.order_id]));
  const trace=data=>data.orders.map(o=>[o.id,o.occasion_id,o.status,o.cancelled_at,
   o.fulfillment.map(f=>f.status||f.kind),o.revisions.map(r=>[r.quote_id,r.at,r.configuration.headcount,r.configuration.instructions])]);
  assert.deepEqual(trace({...target,orders:target.orders.filter(o=>ids.has(o.id))}),trace(source));
  assert(target.orders.every(o=>o.revisions.every(r=>r.amounts.currency==='USD'&&r.configuration.service_area==='London')));
 }
});
test('service offers follow the local task date through both DST changes',()=>{
 const zone=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 for(const cutoff of ['2025-01-01T05:00:00.001Z','2025-01-01T14:00:01Z','2026-03-28T23:00:00Z','2026-10-24T23:00:00Z']){
  const {data,expected_after_events}=generate(1,cutoff);
  const offers=data.windows.filter(w=>w.id.startsWith('service-'));
  assert(offers.length>=35);
  for(const w of offers){
   const t=w.terms[0];
   assert(Date.parse(t.at)<Date.parse(cutoff)&&Date.parse(t.definition.booking_cutoff)>Date.parse(cutoff));
   const [h,m]=zone.format(new Date(w.start)).split(':').map(Number);
   assert.equal(h*60+m,Number(w.id.split('-').at(-1)));
   assert(!data.windows.some(x=>x!==w&&x.start<w.end&&x.end>w.start));
   assert.deepEqual(expected_after_events.windows.find(x=>x.id===w.id),w);
  }
 }
});
test('reproducible customer histories vary initial choices independently of amendments',()=>{
 for(let customer=1;customer<=12;customer++){
  const {data}=generate(customer);
  assert.deepEqual(data,generate(customer).data);
  const visits=data.orders.map(o=>o.revisions[0].configuration);
  const distinct=k=>new Set(visits.map(v=>v[k])).size;
  assert(new Set(visits.map(v=>v.basket[0].item_id)).size>=4&&distinct('headcount')>=4);
  assert(data.orders.some(o=>o.revisions.length>1)&&data.orders.some(o=>o.revisions.length===1));
  assert(new Set(data.orders.map(o=>o.revisions[0].at.slice(8,10))).size>=3);
 }
});
test('private visits retain their individual context in exports and amendments',()=>{
 const titles=new Set(),notes=new Set();
 for(let account=1;account<=12;account++){
  const {data}=require('../fixtures/history/customer-'+account+'.json');
  const exported=generate(account).data;
  assert.deepEqual(data.occasions,exported.occasions);
  assert.deepEqual(data.orders,exported.orders);
  for(const occasion of data.occasions){
   assert.doesNotMatch(occasion.title,/\d+\/20\d\d$/);
   titles.add(occasion.title);
  }
  for(const order of data.orders){
   const note=order.revisions[0].configuration.instructions;
   assert(note.trim());
   assert(order.revisions.every(r=>r.configuration.instructions===note));
   notes.add(note);
  }
 }
 assert(titles.size>96);
 assert(notes.size>96);
});

const histories=Array.from({length:12},(_,i)=>require('../fixtures/history/customer-'+(i+1)+'.json'));
test('venue details follow the visit through quoting, amendment and merchant disclosure',()=>{
 const {coverage}=require('../scripts/history-delivery.cjs');
 const orders=histories.flatMap(seed=>seed.data.orders);
 const stats=coverage(orders);
 for(const field of ['building','room','delivery_instructions','po_number']){
  assert(stats[field].filled>0&&stats[field].blank>0,field+' should be optional in practice');
 }
 // The same venue can repeat directions. Retain the authored handoffs.
 assert(stats.delivery_instructions.distinct>=76);
 assert.equal(stats.po_number.distinct,stats.po_number.filled);
 for(const {data} of histories){
  const visits=data.orders.map(order=>order.revisions[0].configuration.checkout);
  assert.equal(new Set(visits.map(c=>c.building)).size,data.addresses.length);
  for(const {address} of data.addresses){
   const deliveries=visits.filter(c=>c.delivery.street===address.street);
   assert(deliveries.length>=2);
   assert.equal(new Set(deliveries.map(c=>c.building)).size,1);
   for(const detail of deliveries){
    assert.deepEqual(detail.delivery,address);
    assert.deepEqual(detail.billing,data.addresses[0].address);
   }
  }
  assert(new Set(visits.map(c=>c.delivery_instructions).filter(Boolean)).size>=3);
  for(const order of data.orders){
   const checkout=order.revisions[0].configuration.checkout;
   assert(!checkout.room||checkout.building);
   assert.notEqual(checkout.delivery_instructions,'Pack trays separately.');
   assert.doesNotMatch(checkout.po_number,/^EVENT-\d+$/);
   assert.equal(order.disclosures.length,order.revisions.length);
   for(const disclosure of order.disclosures)assert.deepEqual(disclosure.fields.checkout,checkout);
   for(const revision of order.revisions){
    const quote=data.quotes.find(q=>q.id===revision.quote_id);
    const candidate=data.candidates.find(c=>c.id===quote.candidate_id);
    assert.deepEqual(revision.configuration.checkout,checkout);
    assert.deepEqual(quote.configuration.checkout,checkout);
    assert.deepEqual(candidate.revisions[quote.candidate_revision-1].configuration.checkout,checkout);
   }
  }
 }
 const garden=histories[3].data.orders;
 assert(garden.every(o=>!o.revisions[0].configuration.checkout.building));
 assert.equal(histories[0].data.orders.find(o=>o.id==='order-3').revisions[0].configuration.checkout.room,'Rehearsal room B');
});

test('Historical variety survives ignoring quantities, line order and option IDs',()=>{
 const {mix}=require('../scripts/history-mix.cjs');
 const result=mix(histories);
 assert.equal(result.categories,9);
 assert(result.distinctProductSets>result.orders/2);
 assert(result.mostFrequentSKUOrders<result.orders/2);
 assert(result.ordersWithBundles>0&&result.ordersWithOptions>0);
 assert(result.lineCounts[1]&&Object.keys(result.lineCounts).some(n=>Number(n)>5));
 for(const seed of histories){
  const account=mix([seed]);
  assert(account.distinctProductSets>=6);
  assert(Object.keys(account.lineCounts).length>=3);
 }
});

test('Every revision covers the group, keeps bundle choices and reconciles with its quote and invoice',()=>{
 const {optionsFor}=require('../gui/public/basket.js');
 for(const {data} of histories)for(const order of data.orders){
  const products=data.packages[0].versions[0].definition.shop.products;
  const original=order.revisions[0];
  for(const r of order.revisions){
   const {basket,headcount}=r.configuration;
   assert.equal(r.amounts.lines.length,basket.length);
   const quote=data.quotes.find(q=>q.id===r.quote_id);
   assert.deepEqual(quote.configuration,r.configuration);
   assert.deepEqual(quote.amounts,r.amounts);
   let servings=0,subtotal=0,tax=0;
   for(const [i,line] of basket.entries()){
    const product=products.find(p=>p.id===line.item_id);
    const choices=optionsFor(product,line.choices);
    assert.equal(new Set(choices.map(c=>c.name)).size,choices.length);
    const before=original.configuration.basket.find(l=>l.item_id===line.item_id);
    if(before)assert.deepEqual(line.choices,before.choices);
    const unit=product.cents+choices.reduce((n,c)=>n+c.extra,0);
    const value=unit*line.quantity,vat=Math.round(value*product.vat_bps/10000);
    assert.deepEqual(r.amounts.lines[i],{item_id:line.item_id,quantity:line.quantity,unit_cents:unit,subtotal_cents:value,vat_bps:product.vat_bps,vat_cents:vat});
    subtotal+=value;tax+=vat;
    if(product.groups)servings+=10*line.quantity;
    else if(product.section==='Sandwich Platters')servings+=6*line.quantity;
    else if(product.breakfast||['Individual Sandwiches','Individual Salad Boxes'].includes(product.section))servings+=line.quantity;
   }
   assert(servings>=headcount);
   assert(subtotal>=4332);
   assert.equal(r.amounts.total_cents,subtotal+tax);
   if(r!==original)assert.notDeepEqual(basket,original.configuration.basket);
  }
  const invoice=data.invoices.find(i=>i.order_id===order.id);
  if(order.status==='cancelled')assert(!invoice);
  else{
   const final=order.revisions.at(-1);
   assert.equal(invoice.contents.order_revision,final.revision);
   assert.equal(invoice.contents.currency,"USD");
   assert.equal(invoice.contents.tax_cents,final.amounts.tax_cents);
   assert.equal(invoice.contents.subtotal_cents,final.amounts.subtotal_cents);
   assert.deepEqual(invoice.contents.lines,final.amounts.lines);
   assert.equal(invoice.contents.total_cents,final.amounts.total_cents);
  }
 }
});

test('History spans occasional and weekly customers with distinct destinations and bounded requests',()=>{
 const manifest=require('../fixtures/history/manifest.json');
 assert.equal(histories.length,12);
 const active=require('../fixtures/catalogue.json');
 assert.equal(active.account_id,'tableplan-customer-2');
 assert.equal(require('../contribution/dataset.json').expected_counts.records,plugin.objects(active).length);
 assert.deepEqual(active.orders,histories[1].data.orders);
 assert.deepEqual(active.invoices,histories[1].data.invoices);
 assert.deepEqual(active.addresses,histories[1].data.addresses);
 require('node:child_process').execFileSync(process.execPath,[require.resolve('../scripts/history-coverage.cjs'),'--check']);
 assert.equal(new Set(histories.map(s=>s.data.orders.length)).size,12);
 assert.deepEqual([...new Set(histories.map(s=>s.data.addresses.length))].sort(),[1,2,3]);
 for(const [i,{data}] of histories.entries()){
  assert(data.orders.length>=25&&data.orders.length<=60);
  assert(manifest.seeds[i].request_bytes<2*1024*1024);
  const dates=data.windows.filter(w=>w.id.startsWith('window-')).map(w=>Date.parse(w.start.slice(0,10)));
  assert.equal(new Set(dates).size,data.orders.length);
  const weeks=dates.filter(d=>dates.includes(d+7*86400000)).length;
  if(data.orders.length>=48)assert(weeks>=15);
  if(data.orders.length<=28)assert(weeks<8);
  const early=generate(i+1,'2026-06-01T09:00:00Z');
  for(const order of early.expected_after_events.orders)
   assert.deepEqual(order,data.orders.find(o=>o.id===order.id));
  assert.deepEqual(early.data.orders.map(o=>o.id),data.orders.filter(o=>o.created_at<early.virtual_now).map(o=>o.id));
 }
});
