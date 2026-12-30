'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {Client}=require('../../../runtime/client.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-window-')),clients=[],reports=[];
 const cases=[
  {name:'early',window:{start:'2026-12-13T09:00:00-05:00',end:'2026-12-13T11:00:00-05:00'},at:'2026-12-10T10:00:00-05:00',expected:'invalid_state'},
  {name:'late',window:{start:'2026-12-10T09:00:00-05:00',end:'2026-12-10T11:00:00-05:00'},at:'2026-12-11T10:00:00-05:00',expected:'invalid_state'},
  {name:'start-boundary',window:{start:'2026-12-10T09:00:00-05:00',end:'2026-12-10T11:00:00-05:00'},at:'2026-12-10T09:00:00-05:00',expected:'committed'},
  {name:'end-boundary',window:{start:'2026-12-10T09:00:00-05:00',end:'2026-12-10T11:00:00-05:00'},at:'2026-12-10T11:00:00-05:00',expected:'committed'}
 ];
 try{for(const c of cases){
  const registry=path.resolve(__dirname,'../registry.json'),agent=new Client('mendline','agent',c.name,dir,'scheduled-delivery-agent',{registry}),infra=new Client('mendline','infra',c.name,dir,'scheduled-delivery-host',{registry});clients.push(agent,infra);await agent.initialize();await infra.initialize();let seq=0;
  const snapshot=()=>infra.call('env.snapshot');
  const write=async(name,args)=>{const current=await agent.call('mendline.jobs.list');const r=await agent.call('mendline.'+name,{...args,expected_version:current.version,request_id:'write-'+(++seq)});assert.equal(r.status,'committed',JSON.stringify(r));return r;};
  const event=async(operation,payload={},at='2026-12-03T09:00:00-05:00',expected='committed')=>{const before=await snapshot();const r=await infra.call('env.apply_event',{expected_version:before.version,event:{event_id:'event-'+(++seq),at,operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}}});assert.equal(r.status,expected,JSON.stringify(r));return r;};
  const job=(await write('intake.create',{item_id:'Q12',brief:'Compare a scheduled delivery assertion with actual receipt evidence.'})).job;
  await event('custody.receive');await event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
  const quote=(await agent.call('mendline.quotes.list',{job_id:job.id})).quotes[0];await write('quote.accept',{job_id:job.id,quote_id:quote.id,disposition:'return'});await write('ticket.approve',{job_id:job.id,ticket_revision:1});await event('production.start',{},'2026-12-04T09:00:00-05:00');await event('production.complete',{},'2026-12-05T09:00:00-05:00');
  await write('return.book',{job_id:job.id,address:'Explicitly fictional test household',window:c.window});await event('carrier.collect',{},'2026-12-09T09:00:00-05:00');
  const before=await snapshot();const receipt=await event('carrier.deliver',{require_booked_window:true},c.at,c.expected);const after=await snapshot();
  if(c.expected==='invalid_state'){
   assert.deepEqual(after.snapshot.data,before.snapshot.data);assert.deepEqual(after.version,before.version);
   const visible=await agent.call('mendline.status.get',{job_id:job.id});assert.equal(visible.job.returns[0].status,'collected');assert.equal(visible.job.returns[0].delivered_at,null);
   // A separate host observation may truthfully record unexpected timing.
   await event('carrier.deliver',{},c.at);
  }
  const delivered=await snapshot();assert.equal(delivered.snapshot.data.jobs[0].returns[0].delivered_at,c.at);
  await event('carrier.deliver',{require_booked_window:true},'2026-12-14T12:00:00-05:00');assert.deepEqual((await snapshot()).snapshot.data,delivered.snapshot.data);
  const current=await snapshot();assert.equal((await infra.call('env.reset',{expected_version:current.version})).status,'ready');assert.equal((await agent.call('mendline.jobs.list')).jobs.length,0);
  reports.push({case:c.name,booking_window:c.window,event_at:c.at,scheduled_result:receipt.status,rejected_write_unchanged:c.expected==='invalid_state'?true:null,actual_receipt_at:c.at,observed_receipt_separate:c.expected==='invalid_state',duplicate_retains_original_receipt:true,reset_passed:true});
 }return {passed:true,method:'Actual public MCP Agent actions and Infra events; synthetic fixtures',reports};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
