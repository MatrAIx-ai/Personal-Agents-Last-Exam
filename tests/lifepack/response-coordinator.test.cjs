'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createRuntime}=require('../../runtime/core/runtime.cjs');
const {dispatchResponse,recoverResponse,validateResponse}=require('../../scripts/lifepack/image/response-coordinator.cjs');
function fixture(){
 const runtime=createRuntime();let state=runtime.create('mail','response-contract','sandbox'),journal=null;const records=[];
 const event=structuredClone(require('../../examples/lifepacks/offer-start-date/tasks/offer-start-date/context/events/elena-2026-11-18.json'));
 event.payload.account_id=state.data.account_id;event.payload.to=[state.data.address];
 const conn=role=>({call:async(name,args)=>{const r=runtime.execute(state,role,name,args||{});state=r.state;return r.result;}});
 const options={app:'mail',at:event.at,tool:'mail.draft.create',args:{request_id:'new-order',expected_version:runtime.version(state),to:['desk@example.com'],subject:'Repair request',body:'Please assess'},rules:[{id:'fixed-assessment',tool:'mail.draft.create',event:{operation:event.operation,payload:event.payload}}],agent:conn('agent'),infra:conn('infra'),readJournal:async()=>structuredClone(journal),writeJournal:async j=>{journal=structuredClone(j);},record:async r=>records.push(r)};
 return {options,state:()=>state,journal:()=>journal,records};
}
test('fixed response follows committed write and duplicates do not create extra business records',async()=>{
 const f=fixture(),first=await dispatchResponse(f.options);assert.equal(first.status,'committed');
 const data=structuredClone(f.state().data);
 const retry=await dispatchResponse(f.options);assert.equal(retry.duplicate,true);assert.deepEqual(f.state().data,data);
 assert.equal(f.records.length,2);assert.equal(f.records[1].result.duplicate,true);assert.equal(f.journal(),null);
});
for(const phase of ['business-result','event-receipt','event-progress'])test('recover interruption at '+phase,async()=>{
 const f=fixture(),base=f.options.writeJournal,record=f.options.record;let fired=false;
 f.options.writeJournal=async j=>{
  if(!fired&&j&&((phase==='business-result'&&j.result)||(phase==='event-progress'&&j.next===1))){fired=true;throw Error('simulated interruption');}
  return base(j);
 };
 f.options.record=async r=>{if(!fired&&phase==='event-receipt'){fired=true;throw Error('simulated interruption');}return record(r);};
 await assert.rejects(dispatchResponse(f.options),/simulated interruption/);assert.ok(f.journal());
 f.options.writeJournal=base;f.options.record=record;
 const result=await recoverResponse(f.options);assert.equal(result.status,'committed');assert.equal(f.journal(),null);
 assert.equal(f.state().data.messages.filter(m=>m.id==='m-elena-3').length,1);
 assert.equal(f.state().data.messages.filter(m=>m.folder==='drafts'&&m.subject==='Repair request').length,1);
});
test('business rejection never generates a provider event',async()=>{
 const f=fixture();f.options.args.expected_version.revision=999;
 const r=await dispatchResponse(f.options);assert.equal(r.status,'stale_version');assert.deepEqual(f.records,[]);assert.equal(f.journal(),null);
});
test('unexpected provider failure retains pending work and stops subsequent writes',async()=>{
 const f=fixture();f.options.rules[0].event.operation='unknown.operation';
 await assert.rejects(dispatchResponse(f.options),/unexpected rejection/);
 assert.ok(f.journal().result);const data=structuredClone(f.state().data);
 await assert.rejects(dispatchResponse({...f.options,args:{...f.options.args,request_id:'second'}}),/unexpected rejection/);
 assert.deepEqual(f.state().data,data);assert.equal(f.records.length,2);
});
test('wrong App cannot consume another App pending response',async()=>{
 const f=fixture();f.options.rules[0].event.operation='unknown.operation';
 await assert.rejects(dispatchResponse(f.options));const journal=structuredClone(f.journal());
 await assert.rejects(recoverResponse({...f.options,app:'notes'}),/another App/);assert.deepEqual(f.journal(),journal);
});
test('rules cannot request Infra operations or inject event identity/time',()=>{
 const f=fixture(),r=f.options.rules[0];
 for(const bad of [{...r,tool:'env.reset'},{...r,event:{...r.event,event_id:'chosen'}},{...r,event:{...r.event,at:'2026-01-01'}},{...r,allow_rejections:['permission_denied']}])assert.throws(()=>validateResponse(bad));
});
