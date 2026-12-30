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
  const smoke=await infra.call('env.load_seed',{data:require('../fixtures/legacy/minimal.json'),binding:require('../fixtures/binding.json'),virtual_now:'2026-12-02T09:00:00Z',expected_version:(await infra.call('env.snapshot')).version,request_id:'smoke'});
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
  const listed=(await agent.request('tools/list')).result.tools.map(t=>t.name);assert.deepEqual(listed.sort(),require('../tools.json').map(t=>t.name).sort());assert(!listed.some(x=>x.startsWith('env.')));
  assert.equal((await agent.call('env.snapshot')).status,'permission_denied');
  await client('infra','other-run');const foreign=await client('agent','other-run');const isolated=await foreign.call('tableplan.orders.list',{limit:100});
  assert.equal(isolated.total,37);
  assert(isolated.items.every(o=>o.account_id==='tableplan-customer-2'));
  const loaded=structuredClone(require('../fixtures/legacy/minimal.json'));loaded.account_id='foreign';
  before=(await snapshot()).data;r=await infra.call('env.load_seed',{data:loaded,expected_version:(await read()).version});assert.equal(r.status,'invalid_seed');assert.deepEqual((await snapshot()).data,before);
  const reset=await infra.call('env.reset',{expected_version:(await read()).version});assert.equal(reset.status,'ready');assert.equal((await agent.call('tableplan.orders.list')).total,0);
  const data=structuredClone(require('../fixtures/legacy/minimal.json'));
  r=await infra.call('env.load_seed',{data,binding:require('../fixtures/binding.json'),virtual_now:'2026-12-02T09:00:00Z',expected_version:(await read()).version,request_id:'load-seed'});assert.equal(r.status,'ready',JSON.stringify(r));
  assert.deepEqual((await snapshot()).data,data);
 }finally{await Promise.all(clients.map(c=>c.close()));fs.rmSync(stateDir,{recursive:true,force:true});}
});
test('real catalogue MCP rejects wrong, duplicate, missing and excessive selections without partial disclosure',async()=>{
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-choices-'));
 const agent=new Client('tableplan','agent','allocations',stateDir,'test',{registry});
 const infra=new Client('tableplan','infra','allocations',stateDir,'test',{registry});
 try{
  await infra.initialize();await agent.initialize();
  const seed=require('../scripts/legacy-seed.cjs')();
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
test('Host default and reset serve the same synthetic London storefront and USD prices',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-default-'));
 const agent=new Client('tableplan','agent','default',dir,'test',{registry});
 const infra=new Client('tableplan','infra','default',dir,'test',{registry});
 try{
  await infra.initialize();await agent.initialize();
  const read=()=>agent.call('tableplan.catalog.get');
  const catalog=await read();
  const seed=require('../scripts/gui-seed.cjs')();
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,seed.data);
  assert.equal(catalog.virtual_now,seed.virtual_now);
  assert.equal(catalog.observations,null);
  assert.equal(catalog.packages[0].definition.shop.products.length,151);
  const shop=catalog.packages[0].definition.shop;
  assert.equal(shop.currency,'USD');assert.equal(shop.minimum_cents,4332);
  assert.equal(shop.products.find(p=>p.id==='i33850').cents,804);
  assert.doesNotMatch(JSON.stringify(catalog),/GBP|pence|£/);
  assert.equal(catalog.windows.filter(w=>w.booking_open).length,72);
  const delivery={street:'100 Example Road',city:'London',country:'United Kingdom',postcode:'E14 5RB'};
  const checkout={delivery,billing:delivery,contact:'Maya Chen',telephone:'020 7946 0123',mobile:'',building:'',room:'',delivery_instructions:'',po_number:''};
  const configuration={package_id:'market',headcount:5,option_id:'standard',window_id:'slot-2027-01-06-720',
   address:delivery.street,postcode:delivery.postcode,service_area:'London',instructions:'',checkout,basket:[{item_id:'i33850',quantity:6}]};
  const save=await agent.call('tableplan.draft.save',{title:'Market lunch',configuration,expected_version:catalog.version,request_id:'save'});
  const {quote,version}=await agent.call('tableplan.quotes.create',{candidate_id:save.candidate_id,candidate_revision:1,expected_version:save.version,request_id:'quote'});
  assert.equal(quote.amounts.total_cents,4824);
  assert.equal(quote.amounts.currency,'USD');
  assert.equal(quote.amounts.lines[0].unit_cents,804);
  assert.doesNotMatch(JSON.stringify(quote),/GBP|pence|£/);
  const order=await agent.call('tableplan.orders.confirm',{quote_id:quote.id,accepted_terms:true,expected_version:version,request_id:'confirm'});
  assert.equal(order.status,'committed');assert.equal(order.currency,'USD');
  assert.equal((await infra.call('env.reset',{expected_version:order.version})).status,'ready');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,seed.data);
  const history=await agent.call('tableplan.orders.list',{limit:100});
  assert.equal(history.total,37);
  assert.equal(history.total,seed.data.orders.length);
  assert.deepEqual((await agent.call('tableplan.addresses.list')).addresses,seed.data.addresses);
  const old=history.items.find(o=>o.status==='delivered');
  assert.equal((await agent.call('tableplan.invoices.get',{order_id:old.id})).invoice_status,'issued');
 }finally{await infra.close();await agent.close();fs.rmSync(dir,{recursive:true,force:true});}
});
