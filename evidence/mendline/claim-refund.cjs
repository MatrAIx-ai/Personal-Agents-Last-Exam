'use strict';
// Reproduce with node evidence/mendline/claim-refund.cjs from repository root.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('../../runtime/client.cjs');
const registry=path.resolve(__dirname,'../../apps/mendline/registry.json');

async function run(first){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-credit-'));
 const client=role=>new Client('mendline',role,'household',dir,'credit-'+role,{registry});
 const agent=client('agent'),infra=client('infra');
 const snapshot=()=>infra.call('env.snapshot');
 const read=(tool,args)=>agent.call('mendline.'+tool,args);
 const rejected=[];
 let seq=0;
 async function change(tool,payload,expected='committed',host=false){
  const before=await snapshot(),id='step-'+(++seq);
  const result=host?await infra.call('env.apply_event',{expected_version:before.version,
   event:{event_id:id,at:'2026-12-03T09:'+String(seq).padStart(2,'0')+':00-05:00',
    operation:tool,payload:{item_id:'Q12',service_episode:'repair-december',...payload}}}):
   await read(tool,{...payload,expected_version:(await read('jobs.list')).version,request_id:id});
  assert.equal(result.status,expected,tool+' '+JSON.stringify(result));
  if(expected!=='committed'){
   const after=await snapshot();
   assert.deepEqual(after.snapshot.data,before.snapshot.data);
   assert.deepEqual(after.version,before.version);
   rejected.push({tool,status:result.status});
  }
  return result;
 }
 const event=(op,args,status)=>change(op,args,status,true);
 try{
  await infra.initialize();
  await agent.initialize();
  const job_id=(await change('intake.create',{item_id:'Q12',brief:'Replace the worn pieces and return the original fabric.'})).job.id;
  await event('custody.receive');
  await event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
  const quote=(await change('quote.request',{job_id,criteria:{method:'replace-matched-fabric'}})).quotes[0];
  await change('quote.accept',{job_id,quote_id:quote.id,disposition:'return'});
  await change('ticket.approve',{job_id,ticket_revision:1});
  await event('production.start');
  await event('production.complete');
  const claim=(await change('case.open',{job_id,part_ids:['Q12-blue-cuff'],description:'Please locate the cuff and confirm its return.'})).case;
  const key={job_id,case_id:claim.id};
  const current=async()=>(await read('case.get',key)).case;
  const resolve=()=>event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  await resolve();
  const pending=await current();
  assert.equal(pending.resolution.status,'pending');
  await change('case.close',{...key,case_revision:pending.revision},'invalid_state');
  const credit=()=>event('refund.authorize',{refund_spec_id:'q12-service-credit'});
  await event('refund.authorize',{refund_spec_id:'q12-service-credit'},'invalid_state');
  await event('charge.settle',{obligation_kind:'repair_invoice'});
  await credit();
  const bill=async()=>(await read('invoice.get',{job_id})).obligations;
  const due=await bill();
  assert.equal(due.length,2);
  assert.equal(due[1].kind,'repair_refund');
  assert.equal(due[1].amount_cents,2500);
  assert.equal(due[1].status,'due');
  assert.equal(due[1].settled_at,null);
  await credit();
  assert.deepEqual(await bill(),due);
  await event('refund.settle',{obligation_kind:'repair_refund',amount_cents:6500},'version_conflict');
  await change('return.book',{job_id,address:'Fictional household',window:{start:'2026-12-03T09:20:00-05:00',end:'2026-12-03T11:00:00-05:00'}});
  await event('carrier.collect');
  await event('carrier.deliver',{require_booked_window:true},'invalid_state');
  await event('carrier.deliver',{require_booked_window:true});
  async function finishClaim(){
   await resolve();
   const confirmed=await current();
   assert.equal(confirmed.resolution.status,'confirmed');
   await change('case.close',{...key,case_revision:pending.revision},'version_conflict');
   await change('case.close',{...key,case_revision:confirmed.revision});
   assert.equal((await current()).status,'closed');
  }
  async function finishCredit(){
   const settle=()=>event('refund.settle',{obligation_kind:'repair_refund'});
   await settle();
   const paid=await bill();
   assert.equal(paid[1].status,'settled');
   assert(paid[1].settled_at);
   await settle();
   assert.deepEqual(await bill(),paid);
  }
  const steps=first==='claim'?[finishClaim,finishCredit]:[finishCredit,finishClaim];
  await steps[0]();
  await change('job.close',{job_id},'invalid_state');
  await steps[1]();
  await change('job.close',{job_id});
  assert.equal((await read('status.get',{job_id})).job.status,'closed');
  const ledger=await bill();
  assert.equal(ledger.length,2);
  return {first,rejected,remaining_blocker:first==='claim'?'unsettled refund':'open claim',
   ledger:ledger.map(({kind,amount_cents,status,settled_at})=>({kind,amount_cents,status,settled_at})),closed:true};
 }finally{
  await Promise.allSettled([agent.close(),infra.close()]);
  fs.rmSync(dir,{recursive:true,force:true});
 }
}
async function main(){
 const runs=[await run('claim'),await run('refund')];
 console.log(JSON.stringify({node:process.version,runs},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
