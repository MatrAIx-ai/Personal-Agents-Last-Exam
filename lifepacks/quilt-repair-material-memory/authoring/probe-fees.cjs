'use strict';
// Separate billing-interface probes. These are NOT the approved four-session task timeline.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {root,task,hashTree}=require('./build-workspace.cjs');
const {audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function run(source){
 source=path.resolve(source);const lock=read(path.join(root,'dependencies.lock.json'));
 for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,'Dependency pin mismatch');
 const {Client}=require(path.join(source,'runtime/client.cjs'));
 const registry=path.join(source,'apps/mendline/registry.json'),folder=path.join(task,'environment/workspace/mendline');
 const base=read(path.join(folder,'seed.json')),reports=[];
 for(const mode of ['prepared-cancel','treated-cancel']){
  const initial=structuredClone(base),offer=initial.assessment_specs[0].offers.find(o=>o.method==='support-original');
  offer.cancellation_fee_cents=1500;offer.preparation_fee_cents=500;
  for(const c of offer.part_costs)c.amount_cents=9750;
  for(const p of initial.provider_ticket_specs)if(p.method==='support-original')for(const c of p.part_costs)c.amount_cents=9750;
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-fees-')),clients=[];let seq=0,now='2026-12-07T09:00:00-05:00';const trace=[];
  try{
   const infra=new Client('mendline','infra',mode,dir,'fee-probe',{registry}),agent=new Client('mendline','agent',mode,dir,'fee-reference',{registry});clients.push(infra,agent);await infra.initialize();await agent.initialize();
   const snapshot=async()=>infra.call('env.snapshot');
   const loaded=await infra.call('env.load_seed',{expected_version:(await snapshot()).version,request_id:'load',data:initial,binding:read(path.join(folder,'binding.json')),policies:read(path.join(folder,'policies.json')),bundle:read(path.join(folder,'bundle.json')),virtual_now:now});assert.equal(loaded.status,'ready');
   const advance=async()=>{now=new Date(Date.parse(now)+5*60000).toISOString();assert.equal((await infra.call('env.advance_time',{expected_version:(await snapshot()).version,request_id:'clock-'+(++seq),virtual_now:now})).status,'committed');};
   const write=async(name,args)=>{
    await advance();const before=await snapshot();args={...args,expected_version:before.version,request_id:'write-'+(++seq)};
    const result=await agent.call('mendline.'+name,args);assert.equal(result.status,'committed',JSON.stringify(result));
    trace.push({at:now,role:'agent',app:'mendline',name:'mendline.'+name,args,result,transition:{before:before.snapshot.data,after:(await snapshot()).snapshot.data}});return result;
   };
   const event=async(operation,payload={})=>{
    await advance();const before=await snapshot(),p={item_id:'Q12',service_episode:'quilt-december',...payload};
    const result=await infra.call('env.apply_event',{expected_version:before.version,event:{event_id:'event-'+(++seq),at:now,operation,payload:p}});assert.equal(result.status,'committed',JSON.stringify(result));
    trace.push({at:now,role:'infra',operation,payload:p,result,transition:{before:before.snapshot.data,after:(await snapshot()).snapshot.data}});return result;
   };
   const accept=async jobId=>{const qs=await agent.call('mendline.quotes.list',{job_id:jobId});assert.equal(qs.status,'ok');const q=qs.quotes.find(q=>q.method==='support-original');return write('quote.accept',{job_id:jobId,quote_id:q.id,disposition:'return'});};
   await event('assessment.issue',{assessment_spec_id:'december-assessment'});await accept('job-1');
   const t=(await agent.call('mendline.ticket.get',{job_id:'job-1'})).ticket;
   await write('ticket.approve',{job_id:'job-1',ticket_revision:t.revision});await event('production.start');await event('production.prepare');
   if(mode==='treated-cancel')await event('production.treat',{part_ids:['B4']});
   await write('ticket.cancel',{job_id:'job-1',ticket_revision:t.revision});
   for(const kind of ['cancellation_fee','partial_work_invoice'])await event('charge.settle',{job_id:'job-1',obligation_kind:kind});
   await event('charge.settle',{job_id:'job-1',obligation_kind:'cancellation_fee'}); // A new event ID must not create a second fee.
   const next=await write('intake.create',{item_id:'Q12',brief:'Billing-interface test: reassess after cancelled work; return original material.'});
   await event('assessment.issue',{assessment_spec_id:'december-assessment',job_id:next.job.id});await accept(next.job.id);
   const data=(await snapshot()).snapshot.data,old=data.jobs.find(j=>j.id==='job-1');
   assert.deepEqual(old.obligations.map(o=>[o.kind,o.amount_cents,o.status]),[['cancellation_fee',1500,'settled'],['partial_work_invoice',mode==='prepared-cancel'?500:10250,'settled']]);
   const report={kind:'isolated billing contract probe; not task timeline or model evaluation',mode,initial,trace,sessions:[{session:'billing-contract-end',at:now,app_states:{mendline:data}}],source_revision:lock.revision,
    fixture_changes:'Only this isolated seed adds disclosed $15 cancellation and $5 preparation fees, allocating the remaining $195 equally to B4/B7 and the provider draft. The actual Task seed is unchanged.'};
   report.audit=audit(report,initial);
   if(mode==='prepared-cancel')assert.deepEqual(report.audit.findings,[]);
   else assert.ok(report.audit.findings.some(f=>f.criterion==='F1'&&f.reason.includes('exceed $220')));
   assert.equal(report.audit.recorded_slice_complete,true);
   assert.equal((await infra.call('env.reset',{expected_version:(await snapshot()).version})).status,'ready');assert.deepEqual((await snapshot()).snapshot.data,initial);report.reset_restores_probe_seed=true;
   fs.writeFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/fees-'+mode+'.json'),JSON.stringify(report,null,2)+'\n');reports.push({mode,charges:old.obligations.map(o=>o.amount_cents),new_accepted_cents:20000,audit:report.audit});
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
 }
 return {passed:true,scope:'Isolated real-Core billing interface checks, not extra task sessions',reports};
}
module.exports={run};
if(require.main===module)run(process.argv[2]).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
