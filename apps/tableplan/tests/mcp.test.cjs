'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('../../../runtime/client.cjs');
const registry=path.resolve(__dirname,'../../../tableplan.registry.json');
test('real Agent/Infra MCP: writes, retries, stale business quotes, events, reset, isolation and seed replacement',async()=>{
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-mcp-'));
 const clients=[];const client=async(role,run='test')=>{const c=new Client('tableplan',role,run,stateDir,'tableplan-tests',{registry});clients.push(c);await c.initialize();return c;};
 try{
  const agent=await client('agent'),infra=await client('infra');let sequence=0;
  const read=()=>agent.call('tableplan.catalog.get');
  const write=async(name,args)=>agent.call('tableplan.'+name,{...args,expected_version:(await read()).version,request_id:'mcp-'+(++sequence)});
  const snapshot=async()=> (await infra.call('env.snapshot')).snapshot;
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
