'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const A='community-lending-library',r=process.env.PALE_RUNTIME_ROOT;
if(!r)throw Error('Set PALE_RUNTIME_ROOT');
const {prepare}=require(path.join(r,'prepare.cjs')),{Client}=require(path.join(r,'client.cjs'));
const p=prepare(path.resolve(__dirname,'..')),clients=[];
const c=(role,run='lending-proof')=>{const v=new Client(A,role,run,path.join(p.root,'state'),'lending-proof',{registry:p.registry,...(role==='infra'?{initialProfile:'sandbox'}:{})});clients.push(v);return v;};
const ok=(r,status='ok')=>{assert.equal(r.status,status,JSON.stringify(r));return r;};
const at0=require('../fixtures/clock.json').initial_time;
async function main(){
 const i=c('infra');await i.initialize();const snap=()=>i.call('env.snapshot');
 const s=ok(await snap());const load=ok(await i.call('env.load_seed',{data:s.snapshot.data,binding:s.snapshot.binding,policies:s.snapshot.policies,bundle:s.snapshot.resources.bundle,virtual_now:at0,request_id:'load',expected_version:s.version}),'ready');
 const baseline=ok(await snap());
 const a=c('agent'),a2=c('agent');await Promise.all([a.initialize(),a2.initialize()]);
 const act=(n,x={})=>a.call(A+'.'+n,x), read2=(n,x={})=>a2.call(A+'.'+n,x);
 assert.equal((await a.request('tools/list')).result.tools.length,14);
 ok(await a.call('env.apply_event',{}),'permission_denied');
 let counter=0;const w=(n,fields,version)=>act(n,{...fields,expected_version:version,request_id:'write-'+(++counter)});
 const apply=async(event,expect='committed')=>ok(await i.call('env.apply_event',{event,expected_version:(await snap()).version}),expect);
 const ev=(operation,attempt,outcome,id)=>({event_id:id,at:at0,operation:A+'.desk_outcome',payload:{operation,attempt,outcome,member_id:'M1',copy_id:'C4'}});
 const checkReceipt=async ({attempt})=>{
  assert.equal(attempt.item_name,'Magnifying Glass with Light & Stand');
  assert.equal(attempt.copy_label,'Copy 2');
  assert.deepEqual(ok(await read2('list_activity')).attempts.find(r=>r.id===attempt.id),attempt);
 };
 const args={hold_id:'H1',expected_version:load.version,request_id:'first-attempt'};
 const attempt=ok(await act('request_checkout',args),'committed');
 await checkReceipt(attempt);
 assert.equal(attempt.attempt.attempt,2);
 assert.deepEqual(await act('request_checkout',args),{...attempt,duplicate:true});
 assert.equal(ok(await read2('list_loans')).loans.length,0);
 const cancelled=ok(await w('cancel_request',{attempt_id:attempt.attempt.id},attempt.version),'committed');
 await checkReceipt(cancelled);
 const replacement=ok(await w('request_checkout',{hold_id:'H1'},cancelled.version),'committed');
 assert.equal(replacement.attempt.attempt,3);
 const before=await snap(); await apply(ev('checkout',2,'accepted','late-cancelled'),'invalid_event');
 assert.deepEqual((await snap()).snapshot.data,before.snapshot.data);
 const rejected=await apply(ev('checkout',3,'rejected','desk-rejection'));
 assert.equal(ok(await act('list_loans')).loans.length,0);
 const final=ok(await w('request_checkout',{hold_id:'H1'},rejected.version),'committed');
 assert.equal(final.attempt.attempt,4);
 const signed=ev('checkout',4,'accepted','real-desk');
 const accepted=await apply(signed);
 assert.equal((await apply(signed)).duplicate,true);
 const l=ok(await act('list_loans')).loans[0];assert.equal(l.copy_id,'C4');
 const preview=ok(await act('preview_renewal',{loan_id:l.id}));assert.equal(preview.eligible,true);
 const join={...require('../examples/scenario.json'),at:at0};
 await apply(join);
 ok(await w('confirm_renewal',{loan_id:l.id},accepted.version),'stale_version');
 const afterJoin=await snap();
 ok(await w('confirm_renewal',{loan_id:l.id},afterJoin.version),'member_waiting');
 assert.equal(ok(await act('list_loans')).loans[0].due_at,l.due_at);
 const returnReq=ok(await w('request_return',{loan_id:l.id},afterJoin.version),'committed');
 await checkReceipt(returnReq);
 assert.equal(ok(await read2('list_loans')).loans[0].returned_at,null);
 const retRejected=await apply(ev('return',1,'rejected','return-rejected'));
 assert.equal(ok(await read2('list_loans')).loans[0].returned_at,null);
 const ret2=ok(await w('request_return',{loan_id:l.id},retRejected.version),'committed');
 assert.equal(ret2.attempt.attempt,2);
 const retEvent=ev('return',2,'accepted','return-accepted');await apply(retEvent);assert.equal((await apply(retEvent)).duplicate,true);
 assert.ok(ok(await read2('list_loans')).loans[0].returned_at);
 assert.equal((await snap()).snapshot.data.holds.filter(h=>h.status==='open'&&h.member_id==='M3').length,1);
 const disclosed=JSON.stringify(await act('get_item',{item_id:'I2'}));assert.ok(!disclosed.includes('M3'));
 // Replace and repeat the complete baseline. Different run instances are isolated.
 for(let k=0;k<2;k++){
  const now=await snap(), reset=ok(await i.call('env.reset',{expected_version:now.version}),'ready');
  const state=await snap();assert.deepEqual(state.snapshot.data,baseline.snapshot.data);assert.equal(state.snapshot.virtual_now,baseline.snapshot.virtual_now);assert.deepEqual(state.snapshot.receipts,{});
  const test=ok(await act('request_checkout',{...args,expected_version:reset.version}),'committed');assert.equal(test.attempt.attempt,2);assert.equal(test.duplicate,undefined);
 }
 // Four commits at the same Core time; duplicate-record rejection stays active.
 const repeat=c('infra','repeat-hold-cancel');await repeat.initialize();
 const repeatAgent=c('agent','repeat-hold-cancel');await repeatAgent.initialize();
 const start=ok(await repeat.call('env.snapshot'));
 const evaluation=require('../data/evaluation-v1.json'),virtual_now=evaluation.materialized_at;
 const loaded=ok(await repeat.call('env.load_seed',{data:evaluation,binding:require('../data/evaluation-binding-v1.json'),bundle:{...start.snapshot.resources.bundle,dataset:require('../data/provenance.cjs').datasetFor(evaluation)},virtual_now,expected_version:start.version,request_id:'repeat-seed'}),'ready');
 const repeatCall=(name,args={})=>repeatAgent.call(A+'.'+name,args);
 let version=loaded.version;const ids=[];
 for(let k=1;k<=2;k++){
  const placed=ok(await repeatCall('confirm_hold',{item_id:'I28',copy_id:'C40',expected_version:version,request_id:'place-'+k}),'committed');
  const id=placed.hold.id;ids.push(id);assert.equal(placed.hold.created_at,new Date(virtual_now).toISOString());assert.equal(placed.hold.hold_sequence,undefined);
  assert.equal(ok(await repeatCall('get_item',{item_id:'I28'})).copies.find(x=>x.id==='C40').status,'held');
  const args={hold_id:id,expected_version:placed.version,request_id:'cancel-'+k};
  const cancelled=ok(await repeatCall('cancel_hold',args),'committed');
  assert.deepEqual(await repeatCall('cancel_hold',args),{...cancelled,duplicate:true});
  version=cancelled.version;
  assert.equal(ok(await repeatCall('get_item',{item_id:'I28'})).copies.find(x=>x.id==='C40').status,'available');
 }
 assert.notEqual(ids[0],ids[1]);
 const end=ok(await repeat.call('env.snapshot'));
 assert.equal(end.snapshot.virtual_now,new Date(virtual_now).toISOString());
 assert.equal(end.snapshot.data.holds.find(h=>h.id===ids[1]).hold_sequence,Number(ids[1].slice(1)));
 const closed=ok(await repeatCall('list_holds')).holds.filter(x=>ids.includes(x.id));
 assert.equal(closed.length,2);assert.ok(closed.every(x=>x.status==='cancelled'));
 console.log('PASS: full-history frozen-clock same-copy hold/cancel twice, free copy and idempotent retry.');
 const loanIds=[];
 for(let k=1;k<=2;k++){
  let res=ok(await repeatCall('confirm_hold',{item_id:'I28',copy_id:'C40',expected_version:version,request_id:'cycle-hold-'+k}),'committed');
  for(const op of ['checkout','return']){
   const args=op==='checkout'?{hold_id:res.hold.id}:{loan_id:loanIds.at(-1)};
   const req=ok(await repeatCall('request_'+op,{...args,expected_version:res.version,request_id:'cycle-'+op+'-'+k}),'committed');
   res=ok(await repeat.call('env.apply_event',{expected_version:req.version,event:{at:virtual_now,event_id:'cycle-desk-'+op+'-'+k,operation:A+'.desk_outcome',payload:{operation:op,member_id:evaluation.member_id,copy_id:'C40',attempt:req.attempt.attempt,outcome:'accepted'}}}),'committed');
   if(op==='checkout'){
    const l=ok(await repeatCall('list_loans')).loans.find(l=>l.copy_id==='C40'&&!l.returned_at);
    assert.equal(l.item_name,'Handheld Microscope');assert.equal(l.copy_label,'Copy 2');
    assert.equal(l.loan_sequence,undefined);loanIds.push(l.id);
   }
  }
  version=res.version;
 }
 const cycles=ok(await repeatCall('list_loans')).loans.filter(l=>loanIds.includes(l.id));
 assert.equal(cycles.length,2);
 assert.ok(cycles.every(l=>l.returned_at===new Date(virtual_now).toISOString()));
 assert.equal(ok(await repeatCall('get_item',{item_id:'I28'})).copies.find(x=>x.id==='C40').status,'available');
 console.log('PASS: two fixed-clock checkout and return cycles preserved both loans and freed Copy 2.');
 const fresh=c('infra','clock-and-seed');await fresh.initialize();const f0=await fresh.call('env.snapshot');
 const d=structuredClone(f0.snapshot.data);d.queue.push({item_id:'I2',member_id:'M3',sequence:12,joined_at:at0});d.next_sequence=13;
 const f1=ok(await fresh.call('env.load_seed',{data:d,bundle:{...f0.snapshot.resources.bundle,dataset:require('../data/provenance.cjs').datasetFor(d,f0.snapshot.resources.bundle.dataset)},virtual_now:at0,expected_version:f0.version,request_id:'fixture-custom'}),'ready');
 const advanced=ok(await fresh.call('env.advance_time',{expected_version:f1.version,request_id:'cross-expiry',virtual_now:'2026-12-11T15:00:00+08:00'}),'committed');
 const fA=c('agent','clock-and-seed');await fA.initialize();
 assert.equal(ok(await fA.call(A+'.list_holds')).holds[0].status,'expired');
 const beforeWrite=await fresh.call('env.snapshot');assert.deepEqual(beforeWrite.snapshot.data,d);
 ok(await fA.call(A+'.confirm_hold',{item_id:'I1',copy_id:'C1',expected_version:advanced.version,request_id:'materialize'}),'committed');
 const fin=await fresh.call('env.snapshot');const promoted=fin.snapshot.data.holds.find(x=>x.member_id==='M3');
 assert.equal(promoted.created_at,'2026-12-11T01:00:00.000Z');
 assert.equal(promoted.expires_at,'2026-12-12T01:00:00.000Z');
 console.log('PASS: exact varied attempts, terminal/no reroute, checkout/return receipts and replay, stale renewal, privacy, FIFO clock projection, custom seed and two reset/replays.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await Promise.allSettled(clients.map(x=>x.close()));p.cleanup();});
