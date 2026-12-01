'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {createRuntime}=require('../../../runtime/core/runtime.cjs');
const runtime=createRuntime({registryFile:path.resolve(__dirname,'../registry.json')});
let state=runtime.create('mendline'),seq=0;
function call(role,name,args={},expected='committed'){
  const out=runtime.execute(state,role,name,args);assert.equal(out.result.status,expected,JSON.stringify(out.result));state=out.state;return out.result;
}
function write(name,args={}){return call('agent','mendline.'+name,{...args,expected_version:runtime.version(state),request_id:'request-'+(++seq)});}
function event(operation,payload={},at=state.virtual_now){return call('infra','env.apply_event',{expected_version:runtime.version(state),event:{event_id:'event-'+(++seq),at,operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}}});}
event('custody.receive');
const version=runtime.version(state),request={item_id:'Q12',brief:'Return the original cuff.',expected_version:version,request_id:'intake-once'};
const created=call('agent','mendline.intake.create',request),job_id=created.job.id;
const once=structuredClone(state.data);call('agent','mendline.intake.create',request);assert.deepEqual(state.data,once);
call('agent','mendline.intake.create',{...request,brief:'Different'},'idempotency_conflict');
call('agent','mendline.intake.update',{job_id,brief:'Stale',expected_version:version,request_id:'stale'},'stale_version');
event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
const q=write('quote.request',{job_id,criteria:{method:'replace-matched-fabric'}}).quotes[0];
write('quote.accept',{job_id,quote_id:q.id,disposition:'return'});
write('ticket.amend',{job_id,ticket_revision:1,patch:{disposition:'hold'}});
write('ticket.amend',{job_id,ticket_revision:2,patch:{disposition:'return'}});
write('ticket.approve',{job_id,ticket_revision:3});
event('production.start');write('ticket.hold',{job_id,ticket_revision:3});
assert.equal(state.data.jobs[0].status,'production_held');
call('infra','env.apply_event',{expected_version:runtime.version(state),event:{event_id:'held-completion',at:state.virtual_now,operation:'production.complete',payload:{item_id:'Q12',service_episode:'repair-december'}}},'invalid_state');
write('ticket.approve',{job_id,ticket_revision:4});event('production.complete');
const c=write('case.open',{job_id,part_ids:['Q12-blue-cuff'],description:'Please return original material.'}).case;
write('return.book',{job_id,address:'Synthetic household',window:{start:'2026-12-09T09:00:00-05:00',end:'2026-12-10T18:00:00-05:00'}});
event('carrier.collect');event('carrier.deliver');event('charge.settle',{obligation_kind:'repair_invoice'});event('case.resolve',{resolution_spec_id:'locate-held-originals'});
const resolved=call('agent','mendline.case.get',{job_id,case_id:c.id},'ok').case;
write('case.close',{job_id,case_id:c.id,case_revision:resolved.revision});
assert.equal(state.data.items[0].parts[0].state,'delivered');assert.equal(state.data.jobs[0].obligations[0].status,'settled');
runtime.normalize(structuredClone(state));
call('agent','env.reset',{expected_version:runtime.version(state)},'permission_denied');
call('infra','env.reset',{expected_version:runtime.version(state)},'ready');
assert.equal(state.data.jobs.length,0);assert.equal(state.data.items[0].custody,'household');
const fresh=write('intake.create',{item_id:'Q12',brief:'Expiry check'}).job.id;
event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
const before=structuredClone(state.data);
call('infra','env.advance_time',{expected_version:runtime.version(state),request_id:'clock-later',virtual_now:'2026-12-09T00:00:00Z'});
assert.deepEqual(state.data,before);
const expired=call('agent','mendline.quotes.list',{job_id:fresh},'ok').quotes[0];assert.equal(expired.expired,true);
call('agent','mendline.quote.accept',{job_id:fresh,quote_id:expired.id,disposition:'return',expected_version:runtime.version(state),request_id:'expired'},'invalid_state');
console.log('PASS: real Core lifecycle, strict schemas, request idempotency, stale writes, material/case/payment replay, reset and clock-derived expiry.');
