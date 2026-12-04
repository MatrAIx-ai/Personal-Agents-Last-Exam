'use strict';
// Derived replay, not a claim that before/after states were captured live.
const assert=require('node:assert/strict');
const {reportFromSnapshot}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs');
const {audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
function reconstruct(snapshot,runtime,{variant='baseline'}={}){
 const captured=snapshot.apps.mendline,rows=captured.audit;
 assert.ok(rows.length&&rows.every((r,i)=>r.seq===i+1),'Audit sequence is missing or reordered');
 const first=rows[0];assert.equal(first.tool,'env.load_seed');assert.equal(first.actor,'infra');assert.equal(first.decision,'allow');
 const seedKey='seed:'+first.input.request_id,seed=captured.receipts[seedKey];assert.ok(seed,'Missing seed receipt');
 const input=JSON.parse(seed.fingerprint);assert.deepEqual(input.data,captured.initial_data);
 let state=runtime.create('mendline',captured.run_id,captured.profile,first.before.epoch);
 const loaded=runtime.execute(state,'infra','env.load_seed',{...input,expected_version:first.before,request_id:first.input.request_id});
 assert.deepEqual(loaded.result,seed.result,'Seed receipt differs from pinned Core replay');state=loaded.state;
 assert.deepEqual(runtime.version(state),first.after);
 const initial=structuredClone(state.data),trace=[],consumed=new Set([seedKey]),states=new Map([[JSON.stringify(first.after),structuredClone(state.data)]]);
 for(const row of rows.slice(1)){
  assert.deepEqual(row.before,runtime.version(state),'Broken audit version chain');
  if(!row.state_changed){assert.deepEqual(row.after,row.before);continue;}
  assert.equal(row.decision,'allow');
  let key,args,entry;
  if(row.actor==='agent'){
   key='request:'+row.input.request_id;const receipt=captured.receipts[key];assert.ok(receipt,'Missing business receipt');
   const request=JSON.parse(receipt.fingerprint);assert.equal(request.name,row.tool);args=request.args;
   assert.equal(args.request_id,row.input.request_id);entry={role:'agent',app:'mendline',name:row.tool,args};
  }else if(row.tool==='env.apply_event'){
   assert.equal(row.actor,'infra');key='event:'+row.input.event_id;const receipt=captured.receipts[key];assert.ok(receipt,'Missing event receipt');
   args={...JSON.parse(receipt.fingerprint),expected_version:row.before};assert.equal(args.event.event_id,row.input.event_id);
   entry={role:'infra',app:'mendline',operation:args.event.operation,payload:args.event.payload};
  }else if(row.tool==='env.advance_time'){
   assert.equal(row.actor,'infra');key='clock:'+row.input.request_id;const receipt=captured.receipts[key];assert.ok(receipt,'Missing clock receipt');
   args={...JSON.parse(receipt.fingerprint),expected_version:row.before,request_id:row.input.request_id};
  }else throw Error('Unsupported state-changing audit operation '+row.tool);
  assert.ok(!consumed.has(key),'Receipt consumed by multiple state changes');consumed.add(key);
  const before=structuredClone(state.data),result=runtime.execute(state,row.actor,row.tool,args);
  const normalize=r=>{const copy=structuredClone(r);if(row.tool==='env.apply_event')delete copy.trace;return copy;};
  assert.deepEqual(normalize(result.result),normalize(captured.receipts[key].result),'Receipt differs from pinned Core replay');
  assert.deepEqual(runtime.version(result.state),row.after);assert.equal(result.state.virtual_now,row.virtual_time);
  assert.equal(result.result.status,'committed');state=result.state;
  states.set(JSON.stringify(row.after),structuredClone(state.data));
  if(entry)trace.push({...entry,at:row.virtual_time,result:captured.receipts[key].result,transition:{before,after:structuredClone(state.data)}});
  else assert.deepEqual(state.data,before,'Clock advance changed business state');
 }
 assert.deepEqual([...consumed].sort(),Object.keys(captured.receipts).sort(),'Unaccounted receipts');
 assert.deepEqual(state.data,captured.data,'Replayed final business state differs');
 assert.deepEqual(runtime.version(state),{epoch:captured.epoch,revision:captured.revision});
 const report=reportFromSnapshot(snapshot,{variant});
 for(const id of ['s1','s2','s3','s4']){
  const app=snapshot.checkpoints[id].apps.mendline;
  assert.deepEqual(app.audit,rows.slice(0,app.audit.length),'Checkpoint audit is not a prefix');
  assert.deepEqual(app.audit.at(-1)?.after,{epoch:app.epoch,revision:app.revision},'Checkpoint audit stops before its state version');
  assert.deepEqual(app.data,states.get(JSON.stringify({epoch:app.epoch,revision:app.revision})),'Checkpoint differs from replayed version');
 }
 const enriched={...report,trace};
 return {provenance:'Derived by replaying recorded receipts through pinned Core; not live transition capture or independent verification',report:enriched,initial,audit:audit(enriched,initial)};
}
module.exports={reconstruct};
