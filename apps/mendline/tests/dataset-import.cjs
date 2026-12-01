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
   const imported=await infra.call('env.load_seed',{expected_version:before.version,request_id:'full-history',data:seed,binding,virtual_now:'2026-12-31T23:59:59-05:00'});
   assert.equal(imported.status,'ready',JSON.stringify(imported));
   const jobs=await agent.call('mendline.jobs.list'),items=await agent.call('mendline.item.list');assert.equal(jobs.jobs.length,30);assert.equal(items.items.length,12);
   assert.deepEqual(jobs.jobs,seed.jobs);assert.deepEqual(items.items,seed.items);
   const months=new Set(jobs.jobs.map(j=>j.created_at.slice(0,7)));assert.equal(months.size,24);
   const notices=await agent.call('mendline.outbound.list');assert.equal(notices.notices.length,0);
   const cancelled=jobs.jobs.filter(j=>j.status==='cancelled').length;assert.equal(cancelled,8);
   const closed=jobs.jobs.filter(j=>j.status==='closed');assert.equal(closed.length,22);
   assert.ok(closed.every(j=>j.history.some(h=>h.action==='job_closed')&&j.returns.length>0&&j.returns.every(r=>r.status==='delivered')&&(j.obligations||[]).every(o=>o.status==='settled')&&(j.cases||[]).every(c=>c.status==='closed')));
   assert.ok(jobs.jobs.every(j=>j.history.every(h=>h.action!=='seeded_archive')));
   assert.ok(items.items.every(i=>i.custody==='household'));
   const inbound=items.items.flatMap(i=>i.inbound_receipts||[]);assert.equal(inbound.length,30);assert.equal(inbound.filter(r=>r.mode==='carrier').length,15);assert.ok(inbound.every(r=>r.received_at));
   const snap=await infra.call('env.snapshot');assert.deepEqual(snap.snapshot.data,seed);
   const reset=await infra.call('env.reset',{expected_version:snap.version});assert.equal(reset.status,'ready');assert.equal((await agent.call('mendline.jobs.list')).jobs.length,30);
   reports.push({profile:profile.id,items:items.items.length,jobs:jobs.jobs.length,months:months.size,cancelled,closed_by_business_operation:closed.length,loaded_record_count:imported.loaded,round_trip:true,reset_restores_loaded_history:true,old_notices_not_queued:true});
  }
  return {passed:true,method:'real MCP seed load, Agent query/readback and reset',reports};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});module.exports={run};
