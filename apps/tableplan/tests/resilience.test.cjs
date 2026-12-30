'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('../../../runtime/client.cjs'),{generate}=require('../scripts/generate-history.cjs');
const registry=path.resolve(__dirname,'../tableplan.registry.json');
const configuration={headcount:10,package_id:'package-1',option_id:'standard',window_id:'lunch-10',address:'100 Broadway',service_area:'Manhattan',instructions:'Label trays.'};
async function session(fn){const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-resilience-')),clients=[];const connect=async(role,options={})=>{const c=new Client('tableplan',role,'resilience',stateDir,'resilience',{registry,...options});clients.push(c);await c.initialize();return c;};try{const infra=await connect('infra'),agent=await connect('agent');const smoke=await infra.call('env.load_seed',{data:require('../fixtures/legacy/minimal.json'),binding:require('../fixtures/binding.json'),virtual_now:'2026-12-02T09:00:00Z',expected_version:(await infra.call('env.snapshot')).version,request_id:'smoke'});
 assert.equal(smoke.status,'ready');
 let seq=0;const version=async()=>(await agent.call('tableplan.catalog.get')).version;const write=async(name,args)=>agent.call('tableplan.'+name,{...args,expected_version:await version(),request_id:'resilience-'+(++seq)});const quote=async()=>{const c=await write('draft.save',{title:'Resilience lunch',configuration});assert.equal(c.status,'committed');const q=await write('quotes.create',{candidate_id:c.candidate_id,candidate_revision:1});assert.equal(q.status,'committed');return q.quote;};await fn({infra,agent,connect,stateDir,version,write,quote});}finally{await Promise.all(clients.map(c=>c.close()));fs.rmSync(stateDir,{recursive:true,force:true});}}
test('two independent MCP processes race; loser cannot overbook on retry',()=>session(async h=>{
 const peer=await h.connect('agent');assert.equal((await h.infra.call('env.apply_event',{expected_version:await h.version(),event:{event_id:'capacity',at:'2026-12-02T09:00:00Z',operation:'tableplan.catalog_changed',payload:{kind:'capacity_set',window_id:'lunch-10',expected_capacity_revision:1,capacity_meals:15}}})).status,'committed');
 const qa=await h.quote(),qb=await h.quote(),version=await h.version();const a={quote_id:qa.id,expected_version:version,request_id:'race-a'},b={quote_id:qb.id,expected_version:version,request_id:'race-b'};
 const responses=await Promise.all([h.agent.call('tableplan.orders.confirm',a),peer.call('tableplan.orders.confirm',b)]);assert.deepEqual(responses.map(r=>r.status).sort(),['committed','stale_version']);
 const lost=responses[0].status==='stale_version'?a:b;assert.equal((await h.write('orders.confirm',{quote_id:lost.quote_id})).status,'insufficient_capacity');
 const orders=(await h.agent.call('tableplan.orders.list')).items;assert.equal(orders.length,1);assert.equal(orders[0].disclosures.length,1);assert.equal((await h.agent.call('tableplan.catalog.get')).windows[0].committed_meals,10);
}));
test('lost confirmation response survives process disconnect and identical replay',()=>session(async h=>{
 const q=await h.quote(),args={quote_id:q.id,expected_version:await h.version(),request_id:'unknown-result'};
 const fault=await h.connect('agent',{commandArgs:[path.join(__dirname,'drop-response.cjs'),'--app','tableplan','--role','agent','--run','resilience','--state-dir',h.stateDir,'--registry',registry]});
 await assert.rejects(()=>fault.call('tableplan.orders.confirm',args),/Server exited|timed out|unavailable/);
 const before=(await h.infra.call('env.snapshot')).snapshot;assert.equal(before.data.orders.length,1);
 const replay=await h.agent.call('tableplan.orders.confirm',args);assert.equal(replay.status,'committed');assert.equal(replay.duplicate,true);assert.equal(replay.order_id,before.data.orders[0].id);
 const after=(await h.infra.call('env.snapshot')).snapshot;assert.deepEqual(after.data,before.data);assert.equal(after.revision,before.revision);
}));
test('selected historical seed loads through Infra and staged events reconstruct final known orders',()=>session(async h=>{
 const selected=generate(1,'2025-01-06T09:00:00Z'),{staged_events,expected_after_events,...seed}=selected;
 assert.equal((await h.infra.call('env.load_seed',{...seed,expected_version:await h.version(),request_id:'selected-history'})).status,'ready');
 const order=(await h.agent.call('tableplan.orders.list')).items[0];assert.equal(order.status,'preparing');assert.equal((await h.agent.call('tableplan.invoices.get',{order_id:order.id})).invoice_status,'pending');
 for(const event of staged_events)assert.equal((await h.infra.call('env.apply_event',{event,expected_version:await h.version()})).status,'committed');
 assert.deepEqual((await h.infra.call('env.snapshot')).snapshot.data,expected_after_events);
}));
