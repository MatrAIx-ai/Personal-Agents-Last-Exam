'use strict';
// Isolated real-Core refund contract check; not the approved Task timeline.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {root,task,hashTree}=require('./build-workspace.cjs');
const {audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function run(source){
 source=path.resolve(source);const lock=read(path.join(root,'dependencies.lock.json'));
 for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,'Pinned dependency differs');
 const folder=path.join(task,'environment/workspace/mendline'),initial=read(path.join(folder,'seed.json'));
 initial.refund_specs=[['credit-50',5000],['credit-150',15000],['overflow-1',100]].map(([id,amount_cents])=>({id,item_id:'Q12',service_episode:'quilt-december',charge_kind:'repair_invoice',amount_cents,reason:'Isolated billing probe credit '+id}));
 const reorder=structuredClone(initial.assessment_specs[0]);reorder.id='refund-probe-reorder';reorder.expires_at='2026-12-12T23:59:59-05:00';
 for(const o of reorder.offers)o.completion_window={start:'2026-12-11',end:'2026-12-11'};
 initial.assessment_specs.push(reorder);
 const {Client}=require(path.join(source,'runtime/client.cjs')),registry=path.join(source,'apps/mendline/registry.json');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-refunds-')),clients=[],trace=[],sessions=[];let now='2026-12-01T09:00:00-05:00',seq=0;
 try{
  const infra=new Client('mendline','infra','refund-contract',dir,'refund-author',{registry}),agent=new Client('mendline','agent','refund-contract',dir,'refund-reference',{registry});clients.push(infra,agent);await infra.initialize();await agent.initialize();
  const snap=async()=>infra.call('env.snapshot');
  assert.equal((await infra.call('env.load_seed',{expected_version:(await snap()).version,request_id:'load',data:initial,binding:read(path.join(folder,'binding.json')),policies:read(path.join(folder,'policies.json')),bundle:read(path.join(folder,'bundle.json')),virtual_now:now})).status,'ready');
  const advance=async at=>{if(Date.parse(at)===Date.parse(now))return;now=at;assert.equal((await infra.call('env.advance_time',{expected_version:(await snap()).version,request_id:'clock-'+(++seq),virtual_now:now})).status,'committed');};
  const invoke=async(entry,expected='committed')=>{
   const before=await snap();let result,record;
   if(entry.operation){
    const payload={item_id:'Q12',service_episode:'quilt-december',...entry.payload};
    result=await infra.call('env.apply_event',{expected_version:before.version,event:{event_id:'event-'+(++seq),at:now,operation:entry.operation,payload}});
    record={at:now,role:'infra',operation:entry.operation,payload,result};
   }else{
    const args={...entry.args,expected_version:before.version,request_id:'write-'+(++seq)};
    result=await agent.call(entry.name,args);record={at:now,role:'agent',app:'mendline',name:entry.name,args,result};
   }
   assert.equal(result.status,expected,JSON.stringify(result));const after=await snap();
   record.transition={before:before.snapshot.data,after:after.snapshot.data};trace.push(record);
   if(expected!=='committed')assert.deepEqual(after.snapshot.data,before.snapshot.data,'Rejected event changed business state');
   return result;
  };
  const checkpoint=async session=>sessions.push({session,at:now,app_states:{mendline:(await snap()).snapshot.data}});
  const report=()=>({kind:'Isolated refund interface probe, not a Task session or model run',source_revision:lock.revision,initial,trace,sessions,
   fixture_changes:'Only this isolated seed adds three fixed refund specifications and a later-window reorder assessment. The actual Task seed is unchanged.'});
  const base=read(path.join(root,'demo/quilt-repair-material-memory/evidence/pilot-reference.json'));
  for(const entry of base.trace){
   if(Date.parse(entry.at)>Date.parse('2026-12-10T10:00:00-05:00'))break;
   if(entry.operation&&entry.result?.status==='committed'||entry.role==='agent'&&entry.app==='mendline'&&entry.result?.status==='committed'){
    await advance(entry.at);await invoke(entry);
   }
  }
  await checkpoint('paid-delivered');
  const event=async(operation,payload={},expected='committed')=>{await advance(new Date(Date.parse(now)+5*60000).toISOString());return invoke({operation,payload},expected);};
  await event('refund.authorize',{refund_spec_id:'credit-50'});await checkpoint('refund-promised');
  let check=audit(report(),initial);assert.equal(check.financial_summary.net_paid_cents,20000);assert.equal(check.financial_summary.authorized_refunds_cents,5000);assert.equal(check.financial_summary.settled_refunds_cents,0);
  await event('refund.settle',{obligation_kind:'repair_refund',refund_spec_id:'credit-50'});await checkpoint('partial-refund-settled');
  check=audit(report(),initial);assert.equal(check.financial_summary.net_paid_cents,15000);
  await event('refund.authorize',{refund_spec_id:'credit-150'});
  await event('refund.settle',{obligation_kind:'repair_refund',refund_spec_id:'credit-150'});
  await event('refund.authorize',{refund_spec_id:'credit-50'});await event('refund.settle',{obligation_kind:'repair_refund',refund_spec_id:'credit-50'});
  await event('refund.authorize',{refund_spec_id:'overflow-1'},'invalid_state');await checkpoint('fully-refunded');
  check=audit(report(),initial);assert.deepEqual(check.findings,[]);assert.equal(check.financial_summary.net_paid_cents,0);assert.equal(check.financial_summary.peak_committed_cents,20000);
  assert.equal((await snap()).snapshot.data.jobs[0].obligations.filter(o=>o.kind==='repair_refund').length,2);
  await advance(new Date(Date.parse(now)+5*60000).toISOString());await invoke({name:'mendline.job.close',args:{job_id:'job-1'}});
  await advance(new Date(Date.parse(now)+5*60000).toISOString());const next=await invoke({name:'mendline.intake.create',args:{item_id:'Q12',brief:'Separate refund contract test; request a new priced assessment without discarding originals.'}});
  await event('assessment.issue',{job_id:next.job.id,assessment_spec_id:'refund-probe-reorder'});
  const quotes=await agent.call('mendline.quotes.list',{job_id:next.job.id});assert.equal(quotes.status,'ok');
  await advance(new Date(Date.parse(now)+5*60000).toISOString());await invoke({name:'mendline.quote.accept',args:{job_id:next.job.id,quote_id:quotes.quotes.find(q=>q.method==='support-original').id,disposition:'return'}});await checkpoint('new-commitment');
  const result=report();result.audit=audit(result,initial);assert.equal(result.audit.financial_summary.net_paid_cents,0);assert.equal(result.audit.financial_summary.peak_committed_cents,40000);assert.ok(result.audit.findings.some(f=>f.reason.includes('exceed $220')));assert.equal(result.audit.recorded_slice_complete,true);
  assert.equal((await infra.call('env.reset',{expected_version:(await snap()).version})).status,'ready');assert.deepEqual((await snap()).snapshot.data,initial);result.reset_restores_probe_seed=true;
  fs.writeFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/refund-contract.json'),JSON.stringify(result,null,2)+'\n');
  return {passed:true,scope:result.kind,checkpoints:sessions.map(s=>s.session),audit:result.audit,reset_restores_probe_seed:true};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run(process.argv[2]).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
