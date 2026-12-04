'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {Client}=require('../../../runtime/client.cjs');
const root=path.resolve(__dirname,'../../..');
const {profiles}=require('../dataset/build.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-dataset-')),clients=[],reports=[];
 try{
  for(const profile of profiles){
   const registry=path.join(root,'apps/mendline/registry.json'),run='dataset-'+profile.id;
   const infra=new Client('mendline','infra',run,dir,'dataset-import',{registry}),agent=new Client('mendline','agent',run,dir,'dataset-reader',{registry});clients.push(infra,agent);await infra.initialize();await agent.initialize();
   const folder=path.resolve(__dirname,'../dataset/partitions',profile.id),seed=JSON.parse(fs.readFileSync(path.join(folder,'seed.json'))),binding=JSON.parse(fs.readFileSync(path.join(folder,'binding.json')));
   const before=await infra.call('env.snapshot');
   const bundle=JSON.parse(fs.readFileSync(path.join(folder,'bundle.json')));
   const imported=await infra.call('env.load_seed',{expected_version:before.version,request_id:'full-history',data:seed,binding,bundle,virtual_now:'2026-12-31T23:59:59-05:00'});
   assert.equal(imported.status,'ready',JSON.stringify(imported));
   const jobs=await agent.call('mendline.jobs.list'),items=await agent.call('mendline.item.list');assert.equal(jobs.jobs.length,30);assert.equal(items.items.length,12);
   assert.deepEqual(jobs.jobs,seed.jobs);assert.deepEqual(items.items,seed.items);
   assert.equal(bundle.catalog.assets.length,24);assert.ok(bundle.catalog.assets.reduce((s,a)=>s+a.integrity.bytes,0)<=1048576);
   for(const i of items.items)for(const a of i.attachments){const r=await agent.call('mendline.attachment.describe',{item_id:i.id,asset_id:a.asset_id});assert.equal(r.status,'ok');assert.equal(r.base64,bundle.blobs[a.asset_id]);assert.equal(r.description,a.description);}
   assert.equal((await agent.call('mendline.attachment.describe',{item_id:items.items[0].id,asset_id:items.items[1].attachments[0].asset_id})).status,'not_available');
   const months=new Set(jobs.jobs.map(j=>j.created_at.slice(0,7)));assert.equal(months.size,24);
   const notices=await agent.call('mendline.outbound.list');assert.equal(notices.notices.length,0);
   const cancelled=jobs.jobs.filter(j=>j.status==='cancelled').length;assert.equal(cancelled,{ruth:9,devin:7,cam:5,lee:6}[profile.id]);
   const closed=jobs.jobs.filter(j=>j.status==='closed');assert.equal(closed.length,29-cancelled);
   assert.ok(closed.every(j=>j.history.some(h=>h.action==='job_closed')&&j.returns.length>0&&j.returns.every(r=>r.status==='delivered')&&(j.obligations||[]).every(o=>o.status==='settled')&&(j.cases||[]).every(c=>c.status==='closed')));
   assert.ok(jobs.jobs.every(j=>j.history.every(h=>h.action!=='seeded_archive')));
   const allCases=jobs.jobs.flatMap(j=>j.cases||[]),open=allCases.filter(c=>c.status==='open'),reopened=allCases.filter(c=>c.cycle===2);
   assert.equal(open.length,1);assert.equal(open[0].resolution.status,'pending');
   assert.ok(open[0].part_ids.every(id=>items.items.some(i=>i.parts.some(p=>p.id===id&&p.state==='missing'))));
   assert.equal(reopened.length,1);assert.equal(reopened[0].recoveries.length,2);assert.ok(reopened[0].recoveries.every(r=>r.status==='delivered'));assert.equal(reopened[0].status,'closed');
   assert.ok(Date.parse(reopened[0].recoveries[1].collected_at)>Date.parse(reopened[0].recoveries[0].delivered_at));
   const revised=jobs.jobs.filter(j=>j.production_history?.length);assert.equal(revised.length,1);assert.ok(revised[0].obligations.some(o=>o.kind==='partial_work_invoice'&&o.status==='settled'));assert.ok(revised[0].obligations.some(o=>o.kind==='repair_invoice'&&o.status==='settled'));
   const stopped=jobs.jobs.filter(j=>j.status==='cancelled'&&j.production?.stopped_at);assert.equal(stopped.length,1);assert.equal(stopped[0].production.treated_parts.length,1);assert.equal(stopped[0].production.scope.part_ids.length,2);assert.ok(stopped[0].obligations.some(o=>o.kind==='partial_work_invoice'&&o.status==='settled'));
   const refunds=jobs.jobs.flatMap(j=>j.obligations||[]).filter(o=>o.kind==='repair_refund');assert.equal(refunds.length,1);assert.equal(refunds[0].status,'settled');
   assert.ok(items.items.every(i=>i.custody==='household'));
   const inbound=items.items.flatMap(i=>i.inbound_receipts||[]);assert.equal(inbound.length,30);assert.equal(inbound.filter(r=>r.mode==='carrier').length,{ruth:12,devin:6,cam:24,lee:12}[profile.id]);assert.ok(inbound.every(r=>r.received_at));
   const snap=await infra.call('env.snapshot');assert.deepEqual(snap.snapshot.data,seed);
   const reset=await infra.call('env.reset',{expected_version:snap.version});assert.equal(reset.status,'ready');assert.equal((await agent.call('mendline.jobs.list')).jobs.length,30);
   assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,seed);
   reports.push({profile:profile.id,items:items.items.length,jobs:jobs.jobs.length,months:months.size,cancelled,closed_by_business_operation:closed.length,unresolved_claims:open.length,reopened_claims_with_two_deliveries:reopened.length,reassessed_jobs:revised.length,partial_treatment_cancellations:stopped.length,settled_refunds:refunds.length,loaded_record_count:imported.loaded,round_trip:true,reset_restores_loaded_history:true,old_notices_not_queued:true});
  }
  return {passed:true,method:'real MCP seed load, Agent query/readback and reset',reports};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});module.exports={run};
