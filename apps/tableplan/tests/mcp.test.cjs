'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('../../../runtime/client.cjs');
const registry=path.resolve(__dirname,'../tableplan.registry.json');
test('real Agent/Infra MCP: writes, retries, stale business quotes, events, reset, isolation and seed replacement',async()=>{
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-mcp-'));
 const clients=[];const client=async(role,run='test')=>{const c=new Client('tableplan',role,run,stateDir,'tableplan-tests',{registry});clients.push(c);await c.initialize();return c;};
 try{
  const agent=await client('agent'),infra=await client('infra');let sequence=0;
  const read=()=>agent.call('tableplan.catalog.get');
  const write=async(name,args)=>agent.call('tableplan.'+name,{...args,expected_version:(await read()).version,request_id:'mcp-'+(++sequence)});
  const snapshot=async()=> (await infra.call('env.snapshot')).snapshot;
  const smoke=await infra.call('env.load_seed',{data:require('../fixtures/minimal.json'),virtual_now:'2026-12-02T09:00:00Z',expected_version:(await infra.call('env.snapshot')).version,request_id:'smoke'});
 assert.equal(smoke.status,'ready');
 const config={headcount:10,package_id:'package-1',option_id:'standard',window_id:'lunch-10',address:'100 Broadway',service_area:'Manhattan',instructions:'Please label trays.'};
  let r=await write('draft.save',{title:'Integration lunch',configuration:config});assert.equal(r.status,'committed',JSON.stringify(r));const c=r;
  r=await write('quotes.create',{candidate_id:c.candidate_id,candidate_revision:1});assert.equal(r.status,'committed',JSON.stringify(r));const q=r.quote;
  const commit={quote_id:q.id,expected_version:r.version,request_id:'lost-response'};
  const first=await agent.call('tableplan.orders.confirm',commit);assert.equal(first.status,'committed',JSON.stringify(first));
  const second=await agent.call('tableplan.orders.confirm',commit);assert.equal(second.duplicate,true);assert.equal(second.order_id,first.order_id);
  const order=(await agent.call('tableplan.orders.get',{order_id:first.order_id})).order;
  assert.deepEqual(order.disclosures[0].core_version,first.version);
  assert.equal((await snapshot()).data.orders.length,1);
  assert.equal((await agent.call('tableplan.orders.confirm',{...commit,request_id:'different-request'})).status,'stale_version');
  const amended=await write('draft.save',{occasion_id:c.occasion_id,configuration:{...config,headcount:12}});
  const aq=(await write('quotes.create',{candidate_id:amended.candidate_id,candidate_revision:1,order_id:order.id})).quote;
  let event={event_id:'reduce-capacity',at:'2026-12-02T09:01:00Z',operation:'tableplan.catalog_changed',payload:{kind:'capacity_set',window_id:'lunch-10',expected_capacity_revision:1,capacity_meals:10}};
  r=await infra.call('env.apply_event',{expected_version:(await read()).version,event});assert.equal(r.status,'committed',JSON.stringify(r));
  let before=(await snapshot()).data;
  r=await write('orders.amend',{order_id:order.id,quote_id:aq.id});assert.equal(r.status,'insufficient_capacity');assert.deepEqual((await snapshot()).data,before);
  // A fresh Core version cannot revive a candidate-invalidated quote.
  await write('draft.save',{occasion_id:c.occasion_id,candidate_id:amended.candidate_id,configuration:{...config,headcount:11}});
  r=await write('orders.amend',{order_id:order.id,quote_id:aq.id});assert.equal(r.status,'candidate_changed');
  const listed=(await agent.request('tools/list')).result.tools.map(t=>t.name);assert.equal(listed.length,13);assert(!listed.some(x=>x.startsWith('env.')));
  assert.equal((await agent.call('env.snapshot')).status,'permission_denied');
  await client('infra','other-run');const foreign=await client('agent','other-run');assert.equal((await foreign.call('tableplan.orders.list')).items.length,0);
  const loaded=structuredClone(require('../fixtures/minimal.json'));loaded.account_id='foreign';
  before=(await snapshot()).data;r=await infra.call('env.load_seed',{data:loaded,expected_version:(await read()).version});assert.equal(r.status,'invalid_seed');assert.deepEqual((await snapshot()).data,before);
  const reset=await infra.call('env.reset',{expected_version:(await read()).version});assert.equal(reset.status,'ready');assert.equal((await agent.call('tableplan.orders.list')).items.length,0);
  const data=structuredClone(require('../fixtures/minimal.json'));
  r=await infra.call('env.load_seed',{data,expected_version:(await read()).version,request_id:'load-seed'});assert.equal(r.status,'ready',JSON.stringify(r));
  assert.deepEqual((await snapshot()).data,data);
 }finally{await Promise.all(clients.map(c=>c.close()));fs.rmSync(stateDir,{recursive:true,force:true});}
});
test('real catalogue MCP rejects wrong, duplicate, missing and excessive selections without partial disclosure',async()=>{
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-choices-'));
 const agent=new Client('tableplan','agent','allocations',stateDir,'test',{registry});
 const infra=new Client('tableplan','infra','allocations',stateDir,'test',{registry});
 try{
  await infra.initialize();await agent.initialize();
  const seed=require('../scripts/gui-seed.cjs')();
  const snapshot=async()=>(await infra.call('env.snapshot')).snapshot;
  assert.equal((await infra.call('env.load_seed',{...seed,expected_version:(await infra.call('env.snapshot')).version,request_id:'load'})).status,'ready');
  const start=await snapshot();
  const cfg={headcount:10,package_id:'package-3',option_id:'standard',address:'100 Broadway',service_area:'Manhattan',instructions:'Label trays.',window_id:'lunch-15'};
  const item=(id,quantity)=>({item_id:'items-'+id,quantity});
  let seq=0;
  const call=async(name,args)=>agent.call('tableplan.'+name,{...args,expected_version:(await infra.call('env.snapshot')).version,request_id:'selection-'+(++seq)});
  const save=selections=>call('draft.save',{title:'Test',configuration:{...cfg,selections}});
  const drink=item(22,10);
  for(const bad of [[],[drink],[item(13,10),item(1,10)],[item(13,4),item(13,6),drink],[item(13,11),drink],[item(13,9),drink]]){
   assert.equal((await save(bad)).status,'invalid_selection');
   assert.deepEqual((await snapshot()).data,start.data);
  }
  const split=[item(13,6),item(16,4),drink];
  const draft=await save(split);
  assert.equal(draft.status,'committed');
  const {quote}=await call('quotes.create',{candidate_id:draft.candidate_id,candidate_revision:1});
  assert.deepEqual(quote.configuration.selections,split);
  assert.equal(quote.amounts.total_cents,10630);
  assert.equal((await snapshot()).data.orders.length,0);
  const confirmed=await call('orders.confirm',{quote_id:quote.id});
  const {order}=await agent.call('tableplan.orders.get',{order_id:confirmed.order_id});
  assert.deepEqual(order.disclosures[0].fields,{...cfg,selections:split});
 }finally{await infra.close();await agent.close();fs.rmSync(stateDir,{recursive:true,force:true});}
});
test('Host default and reset serve original names, a live sandwich and zero checkout fees',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-default-'));
 const agent=new Client('tableplan','agent','default',dir,'test',{registry});
 const infra=new Client('tableplan','infra','default',dir,'test',{registry});
 try{
  await infra.initialize();await agent.initialize();
  const read=()=>agent.call('tableplan.catalog.get');
  const catalog=await read();
  assert.deepEqual(catalog.observations,require('../data/catalogue.json'));
  assert.equal(catalog.virtual_now,require('../fixtures/clock.json').initial_time);
  assert(Object.values(catalog.observations).flat().every(r=>Date.parse(r.observed_at)<Date.parse(catalog.virtual_now)));
  const lunch=catalog.packages.find(p=>p.id==='package-3').definition;
  assert.equal(lunch.name,'Gourmet Sandwich Lunch');
  for(const name of ['Seven and Wye Smoked Salmon Bagel','British Ham and Barbers Mature Cheddar','Clipper Fairtrade Teas'])assert(lunch.ingredients.includes(name));
  const source=catalog.observations.items.find(i=>i.zone==='Catering'&&i.name==='Chargrilled Vegetables with Salad');
  const merchant=catalog.packages.find(p=>p.definition.name===source.name);
  const price=catalog.observations.prices.find(p=>p.subject===source.id);
  assert.equal(merchant.definition.unit_price_cents,Math.round(price.gbp_pence*1.25));
  const save=await agent.call('tableplan.draft.save',{title:'Merchant lunch',configuration:{package_id:merchant.id,headcount:10,option_id:'separate',selections:[],window_id:'lunch-15',address:'100 Broadway',service_area:'Manhattan',instructions:''},expected_version:catalog.version,request_id:'draft'});
  const {quote,version}=await agent.call('tableplan.quotes.create',{candidate_id:save.candidate_id,candidate_revision:1,expected_version:save.version,request_id:'quote'});
  assert.equal(quote.amounts.total_cents,8130);
  assert.equal(quote.amounts.total_cents,quote.amounts.subtotal_cents);
  const order=await agent.call('tableplan.orders.confirm',{quote_id:quote.id,expected_version:version,request_id:'confirm'});
  assert.equal(order.status,'committed');assert.equal(order.total_cents,8130);
  assert.equal((await infra.call('env.reset',{expected_version:order.version})).status,'ready');
  assert.deepEqual((await read()).observations,catalog.observations);
  assert.equal((await agent.call('tableplan.orders.list')).total,0);
 }finally{await infra.close();await agent.close();fs.rmSync(dir,{recursive:true,force:true});}
});
