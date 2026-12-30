'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const domain=require('../src/domain.cjs');
require('./model-cases.cjs');
function fixture() {
  let data=structuredClone(require('../fixtures/minimal.json'));
  // Business tests below start after the separately tested inbound receipt.
  data.items[0].custody='workshop';
  const ctx={virtual_now:'2026-12-03T09:00:00-05:00'};
  // This models only Core's working-copy boundary, not persistence, versions or MCP.
  return {ctx,get data(){return structuredClone(data);},replace(d){data=structuredClone(d);},
    call(name,args){const out=domain.handleTool(ctx,structuredClone(data),'mendline.'+name,args);data=out.data;return out.result;},
    event(operation,payload={},at=ctx.virtual_now){data=domain.applyEvent(ctx,structuredClone(data),{event_id:'event-local',at,operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}});},
  };
}
function intake(f){return f.call('intake.create',{item_id:'Q12',brief:'Keep the original cuff usable.'}).job.id;}
function assessed(f){const id=intake(f);f.event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});return id;}
function accepted(f){const id=assessed(f);const quote=f.call('quotes.list',{job_id:id}).quotes[0];f.call('quote.accept',{job_id:id,quote_id:quote.id,disposition:'return'});return id;}
function rejectUnchanged(f,fn,code){const before=f.data;assert.throws(fn,{code});assert.deepEqual(f.data,before);}
function twoPartRepair(f){
  const d=f.data;d.items[0].parts.push({id:'Q12-lining',origin:'original',state:'attached',description:'Original lining'});
  const offer=d.assessment_specs[0].offers[1];offer.part_ids.push('Q12-lining');offer.part_costs=[{part_id:'Q12-blue-cuff',amount_cents:2500},{part_id:'Q12-lining',amount_cents:3000}];
  const remaining=d.assessment_specs[1].offers[0];remaining.part_ids=['Q12-lining'];remaining.part_costs=[{part_id:'Q12-lining',amount_cents:7000}];f.replace(d);
  const id=assessed(f);f.call('quote.accept',{job_id:id,quote_id:f.data.jobs[0].quotes[1].id,disposition:'return'});f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');f.event('production.prepare');return id;
}
test('partial replacement bills only performed parts and returns originals after cancellation',()=>{
  const f=fixture(),id=twoPartRepair(f);f.event('production.treat',{part_ids:['Q12-blue-cuff']});const done=f.data;
  f.event('production.treat',{part_ids:['Q12-blue-cuff']});assert.deepEqual(f.data,done);
  rejectUnchanged(f,()=>f.event('production.treat',{part_ids:['unapproved']}),'invalid_arguments');
  assert.equal(f.data.items[0].parts.find(p=>p.id==='Q12-lining').state,'attached');f.call('ticket.cancel',{job_id:id,ticket_revision:1});
  assert.deepEqual(f.data.jobs[0].obligations.map(o=>o.amount_cents),[1500,3500]);
  f.call('return.book',{job_id:id,...returnDetails});assert.deepEqual(f.data.jobs[0].returns[0].part_ids,['Q12-blue-cuff']);f.event('carrier.collect');f.event('carrier.deliver');
  assert.equal(f.data.items[0].parts[0].state,'delivered');assert.equal(f.data.items[0].parts.filter(p=>p.origin==='replacement').length,1);
});
test('completion after staged treatment processes remaining parts once and invoices full quote once',()=>{
  const f=fixture();twoPartRepair(f);f.event('production.treat',{part_ids:['Q12-blue-cuff']});f.event('production.complete');
  assert.equal(f.data.items[0].parts.filter(p=>p.origin==='replacement').length,2);assert.equal(f.data.jobs[0].production.treated_parts.length,2);assert.deepEqual(f.data.jobs[0].obligations.map(o=>o.amount_cents),[6500]);
});
test('reassessment after partial replacement preserves originals and targets only remaining attached material',()=>{
  const f=fixture(),id=twoPartRepair(f);f.event('production.treat',{part_ids:['Q12-blue-cuff']});f.event('assessment.revise',{assessment_spec_id:'remaining-reinforcement-v2'});
  assert.equal(f.data.jobs[0].obligations[0].amount_cents,3500);assert.equal(f.data.items[0].parts[0].state,'held');
  f.call('quote.accept',{job_id:id,quote_id:f.data.jobs[0].quotes.at(-1).id,disposition:'return'});f.call('ticket.approve',{job_id:id,ticket_revision:f.data.jobs[0].ticket.revision});f.event('production.start');f.event('production.complete');
  assert.equal(f.data.items[0].parts.find(p=>p.id==='Q12-lining').state,'attached');assert.equal(f.data.items[0].parts.filter(p=>p.origin==='replacement').length,1);assert.deepEqual(f.data.jobs[0].obligations.map(o=>o.amount_cents),[3500,7500]);
});
function reassessed(f){const id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');f.event('production.prepare');f.event('assessment.revise',{assessment_spec_id:'remaining-reinforcement-v2'});return id;}
test('after-start reassessment retires old consent and preserves earned work before a new approval',()=>{
  const f=fixture(),id=reassessed(f),j=f.data.jobs[0];assert.equal(j.production,null);assert.equal(j.ticket.approval,null);assert.equal(j.production_history.length,1);assert.equal(j.obligations[0].amount_cents,1000);
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:j.ticket.revision}),'invalid_state');
  const q=f.call('quotes.list',{job_id:id}).quotes.find(q=>q.generation===j.quote_generation);assert.equal(q.remaining_work,true);
  f.call('quote.accept',{job_id:id,quote_id:q.id,disposition:'return'});rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  f.call('ticket.approve',{job_id:id,ticket_revision:f.data.jobs[0].ticket.revision});f.event('production.start');f.event('production.complete');
  assert.deepEqual(f.data.jobs[0].obligations.map(o=>o.amount_cents),[1000,7500]);assert.equal(f.data.jobs[0].production_history[0].scope.method,'support-original');
});
test('declining revised work permits unrepaired return while retaining prior earnings and cancellation terms',()=>{
  const f=fixture(),id=reassessed(f),j=f.data.jobs[0];
  f.call('quote.decline',{job_id:id,quote_id:j.quotes.at(-1).id});f.call('ticket.cancel',{job_id:id,ticket_revision:f.data.jobs[0].ticket.revision});
  assert.deepEqual(f.data.jobs[0].obligations.map(o=>[o.kind,o.amount_cents]),[['partial_work_invoice',1000],['cancellation_fee',1500]]);
  assert.equal(f.data.items[0].parts[0].state,'attached');f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  f.event('charge.settle',{obligation_kind:'partial_work_invoice'});f.event('charge.settle',{obligation_kind:'cancellation_fee'});f.call('job.close',{job_id:id});assert.equal(f.data.jobs[0].status,'closed');
});
test('reassessment must price remaining work and cannot reuse a retired production specification',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  rejectUnchanged(f,()=>f.event('assessment.revise',{assessment_spec_id:'support-and-refresh-v1'}),'invalid_state');
  f.event('assessment.revise',{assessment_spec_id:'remaining-reinforcement-v2'});
  rejectUnchanged(f,()=>f.event('assessment.revise',{assessment_spec_id:'support-and-refresh-v1'}),'invalid_state');
});
test('multiple earned-work invoices require stable assessment selectors and cannot retarget retries',()=>{
  const f=fixture(),id=reassessed(f);let j=f.data.jobs[0];f.call('quote.accept',{job_id:id,quote_id:j.quotes.at(-1).id,disposition:'return'});
  f.call('ticket.approve',{job_id:id,ticket_revision:f.data.jobs[0].ticket.revision});f.event('production.start');f.event('production.prepare');f.call('ticket.cancel',{job_id:id,ticket_revision:f.data.jobs[0].ticket.revision});
  rejectUnchanged(f,()=>f.event('charge.settle',{obligation_kind:'partial_work_invoice'}),'ambiguous_match');
  f.event('charge.settle',{obligation_kind:'partial_work_invoice',assessment_spec_id:'support-and-refresh-v1'});const paid=f.data;
  f.event('charge.settle',{obligation_kind:'partial_work_invoice',assessment_spec_id:'support-and-refresh-v1'});assert.deepEqual(f.data,paid);
  f.event('charge.settle',{obligation_kind:'partial_work_invoice',assessment_spec_id:'remaining-reinforcement-v2'});
  assert.equal(f.data.jobs[0].obligations.filter(o=>o.kind==='partial_work_invoice'&&o.status==='settled').length,2);
});
test('cancelled preparation earns only its disclosed amount plus cancellation fee and retains originals',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  const parts=f.data.items[0].parts;f.event('production.prepare');const prepared=f.data;f.event('production.prepare');assert.deepEqual(f.data,prepared);
  assert.deepEqual(f.data.items[0].parts,parts);assert.equal((f.data.jobs[0].obligations||[]).length,0);
  f.call('ticket.cancel',{job_id:id,ticket_revision:1});const j=f.data.jobs[0];
  assert.deepEqual(j.obligations.map(o=>[o.kind,o.amount_cents]),[['cancellation_fee',1500],['partial_work_invoice',1000]]);
  assert.equal(j.production.completed_at,null);assert.deepEqual(f.data.items[0].parts,parts);
  f.event('charge.settle',{obligation_kind:'partial_work_invoice'});const settled=f.data;f.event('charge.settle',{obligation_kind:'partial_work_invoice'});assert.deepEqual(f.data,settled);
});
test('preparation requires actual active work and cannot run during a hold',()=>{
  const f=fixture(),id=accepted(f);rejectUnchanged(f,()=>f.event('production.prepare'),'invalid_state');
  f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');f.call('ticket.hold',{job_id:id,ticket_revision:1});
  rejectUnchanged(f,()=>f.event('production.prepare'),'invalid_state');
  f.call('ticket.approve',{job_id:id,ticket_revision:2});f.event('production.prepare');assert.ok(f.data.jobs[0].production.prepared_at);
});
test('completed repair includes preparation once and unperformed preparation is not charged on cancellation',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');f.event('production.prepare');f.event('production.complete');
  assert.deepEqual(f.data.jobs[0].obligations.map(o=>[o.kind,o.amount_cents]),[['repair_invoice',8500]]);
  const g=fixture(),other=accepted(g);g.call('ticket.approve',{job_id:other,ticket_revision:1});g.event('production.start');g.call('ticket.cancel',{job_id:other,ticket_revision:1});
  assert.deepEqual(g.data.jobs[0].obligations.map(o=>o.kind),['cancellation_fee']);
});
test('inbound carrier pickup preserves ownership and blocks production until workshop receipt',()=>{
  const f=fixture(),d=f.data;d.items[0].custody='household';f.replace(d);
  const id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
  f.event('custody.collect');const picked=f.data;assert.equal(picked.items[0].custody,'inbound_carrier');
  assert.equal(picked.items[0].owner_ref,d.items[0].owner_ref);rejectUnchanged(f,()=>f.event('custody.collect'),'invalid_state');
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.event('custody.receive',{},'2026-12-02T09:00:00-05:00'),'invalid_time');
  f.event('custody.receive');rejectUnchanged(f,()=>f.event('custody.receive'),'invalid_state');
  f.event('production.start');assert.equal(f.data.jobs[0].status,'in_production');
});
test('delayed inbound events cannot recollect a returned item or override an old episode',()=>{
  const f=fixture(),d=f.data;d.items[0].custody='household';f.replace(d);f.event('custody.collect');f.event('custody.receive');
  const id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  rejectUnchanged(f,()=>f.event('custody.collect'),'invalid_state');rejectUnchanged(f,()=>f.event('custody.receive'),'invalid_state');
  const next=f.data;next.items[0].service_episode='next-episode';f.replace(next);
  rejectUnchanged(f,()=>f.event('custody.collect'),'no_match');
  f.event('custody.collect',{service_episode:'next-episode'});f.event('custody.receive',{service_episode:'next-episode'});
  assert.equal(f.data.items[0].inbound_receipts.length,2);
});
test('direct dropoff cannot be rewritten as a carrier pickup',()=>{
  const f=fixture(),d=f.data;d.items[0].custody='household';f.replace(d);f.event('custody.receive');
  assert.equal(f.data.items[0].inbound_receipts[0].mode,'dropoff');
  rejectUnchanged(f,()=>f.event('custody.collect'),'invalid_state');
});
test('Agent-created intake gets first quotes and separately approves exact ticket',()=>{
  const f=fixture(),id=accepted(f);
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  assert.equal(f.data.jobs[0].production.scope.method,'support-original');
  assert.deepEqual(f.data.jobs[0].production.scope.part_ids,['Q12-blue-cuff']);
  const started=f.data;f.event('production.start');assert.deepEqual(f.data,started);
  f.event('production.complete');const done=f.data;f.event('production.complete');assert.deepEqual(f.data,done);
});
test('pre-start cancellation and same-episode intake resolve only new active job',()=>{
  const f=fixture(),old=accepted(f);f.call('ticket.cancel',{job_id:old,ticket_revision:1});
  const id=intake(f);assert.notEqual(id,old);
  rejectUnchanged(f,()=>f.event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1',job_id:old}),'version_conflict');
  f.event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
  assert.equal(f.data.jobs[0].status,'cancelled');assert.equal(f.data.jobs[0].quotes.length,2);
  assert.equal(f.data.jobs[1].status,'quoted');assert.equal(f.data.jobs[1].quotes.length,2);
});
test('expiry is derived at read without mutating stored quotes and blocks acceptance at boundary',()=>{
  const f=fixture(),id=assessed(f),before=f.data;
  f.ctx.virtual_now='2026-12-08T21:59:59Z';assert.equal(f.call('quotes.list',{job_id:id}).quotes[0].expired,false);
  f.ctx.virtual_now='2026-12-08T22:00:00Z';const q=f.call('quotes.list',{job_id:id}).quotes[0];assert.equal(q.expired,true);
  assert.deepEqual(f.data,before);
  rejectUnchanged(f,()=>f.call('quote.accept',{job_id:id,quote_id:q.id,disposition:'return'}),'invalid_state');
});
test('expiry between acceptance and approval or between approval and start prevents work',()=>{
  const f=fixture(),id=accepted(f);f.ctx.virtual_now='2026-12-08T22:00:00Z';
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:1}),'invalid_state');
  const g=fixture(),gid=accepted(g);g.call('ticket.approve',{job_id:gid,ticket_revision:1});
  rejectUnchanged(g,()=>g.event('production.start',{},'2026-12-08T22:00:00Z'),'invalid_state');
});
test('assessment revision never transfers old quote acceptance or ticket approval',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
  const data=f.data;const spec=structuredClone(data.assessment_specs[0]);spec.id='support-v2';spec.offers[0].costs[0].amount_cents=9500;data.assessment_specs.push(spec);f.replace(data);
  f.event('assessment.revise',{assessment_spec_id:'support-v2'});
  assert.equal(f.data.jobs[0].ticket.approval,null);
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('quote.accept',{job_id:id,quote_id:'job-1-quote-1',disposition:'return'}),'invalid_state');
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:1}),'version_conflict');
});
test('held ticket requires fresh approval and cannot silently start',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.call('ticket.hold',{job_id:id,ticket_revision:1});
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:1}),'version_conflict');
  f.call('ticket.approve',{job_id:id,ticket_revision:2});f.event('production.start');assert.equal(f.data.jobs[0].production.ticket_revision,2);
});
test('no intake, unknown item and stale episode fail without effects',()=>{
  const f=fixture();rejectUnchanged(f,()=>f.event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'}),'no_match');
  rejectUnchanged(f,()=>f.call('intake.create',{item_id:'unknown',brief:'new'}),'no_match');
  intake(f);rejectUnchanged(f,()=>intake(f),'invalid_state');
  rejectUnchanged(f,()=>f.event('assessment.issue',{service_episode:'old-episode',assessment_spec_id:'support-and-refresh-v1'}),'no_match');
});
test('malformed duplicate active jobs produce ambiguous_match instead of first match',()=>{
  const f=fixture();intake(f);const d=f.data;d.jobs.push({...structuredClone(d.jobs[0]),id:'malformed-duplicate'});f.replace(d);
  rejectUnchanged(f,()=>f.event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'}),'ambiguous_match');
});
test('custody of rented textile never grants disposal permission',()=>{
  const f=fixture();const d=f.data;d.items[0].owner_kind='organization';d.items[0].owner_ref='rental-shop';f.replace(d);
  const id=assessed(f),q=f.call('quotes.list',{job_id:id}).quotes[1];
  rejectUnchanged(f,()=>f.call('quote.accept',{job_id:id,quote_id:q.id,disposition:'discard'}),'permission_denied');
  f.call('quote.accept',{job_id:id,quote_id:q.id,disposition:'return'});assert.equal(f.data.jobs[0].ticket.disposition,'return');
});
test('after production starts, quote replacement remains forbidden',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  rejectUnchanged(f,()=>f.event('assessment.revise',{assessment_spec_id:'support-and-refresh-v1'}),'invalid_state');
});
test('after-start cancellation retains contracted fee, original scope and return eligibility',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  const scope=f.data.jobs[0].production.scope;
  f.call('ticket.hold',{job_id:id,ticket_revision:1});
  rejectUnchanged(f,()=>f.call('ticket.cancel',{job_id:id,ticket_revision:1}),'version_conflict');
  f.call('ticket.cancel',{job_id:id,ticket_revision:2});const j=f.data.jobs[0];
  assert.equal(j.status,'cancelled');assert.ok(j.production.stopped_at);assert.equal(j.production.completed_at,null);assert.deepEqual(j.production.scope,scope);
  assert.equal(j.obligations[0].amount_cents,1500);assert.equal(j.obligations[0].status,'due');
  assert.equal(f.data.items[0].parts.length,1);assert.equal(f.data.items[0].parts[0].state,'attached');
  rejectUnchanged(f,()=>f.event('production.complete'),'no_match');
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:3}),'invalid_state');
  f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  f.event('charge.settle',{obligation_kind:'cancellation_fee'});const settled=f.data;f.event('charge.settle',{obligation_kind:'cancellation_fee'});assert.deepEqual(f.data,settled);
});
test('alternative request preserves supplier prices and requires accepting the chosen scope',()=>{
  const f=fixture(),id=accepted(f);
  const q=f.call('quote.request',{job_id:id,criteria:{method:'replace-matched-fabric',max_total_cents:6500}}).quotes[0];
  assert.equal(q.costs[0].amount_cents,6500);
  assert.equal(f.data.jobs[0].ticket.method,'support-original');
  f.call('quote.accept',{job_id:id,quote_id:q.id,disposition:'return'});
  assert.equal(f.data.jobs[0].ticket.method,'replace-matched-fabric');
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('quote.request',{job_id:id,criteria:{max_total_cents:6400}}),'no_match');
  rejectUnchanged(f,()=>f.call('quote.request',{job_id:id,criteria:{price:1}}),'invalid_arguments');
});
test('disposition amendment revokes approval; changing method or price needs new quote',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
  rejectUnchanged(f,()=>f.call('ticket.amend',{job_id:id,ticket_revision:1,patch:{method:'replace-matched-fabric'}}),'invalid_arguments');
  f.call('ticket.amend',{job_id:id,ticket_revision:1,patch:{disposition:'hold'}});
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:1}),'version_conflict');
  f.call('ticket.approve',{job_id:id,ticket_revision:2});f.event('production.start');
  assert.equal(f.data.jobs[0].production.scope.disposition,'hold');
});
test('brief change supersedes quotes and constrains later requests without guessing preferences',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
  f.call('intake.update',{job_id:id,brief:'Keep the original, under $90.',requirements:{method:'support-original',max_total_cents:9000}});
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('quote.accept',{job_id:id,quote_id:'job-1-quote-1',disposition:'return'}),'invalid_state');
  rejectUnchanged(f,()=>f.call('quote.request',{job_id:id,criteria:{method:'replace-matched-fabric'}}),'no_match');
  const q=f.call('quote.request',{job_id:id,criteria:{}}).quotes;
  assert.equal(q.length,1);assert.equal(q[0].method,'support-original');
});
test('updating an intake before assessment still permits first assessment',()=>{
  const f=fixture(),id=intake(f);
  f.call('intake.update',{job_id:id,brief:'Replacement is fine; return removed originals.',requirements:{method:'replace-matched-fabric'}});
  f.event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
  const quotes=f.call('quotes.list',{job_id:id}).quotes;assert.equal(quotes.length,1);assert.equal(quotes[0].costs[0].amount_cents,6500);
});
test('declining the accepted quote revokes authorization; historical quote remains readable',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
  f.call('quote.decline',{job_id:id,quote_id:'job-1-quote-1'});
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('quote.accept',{job_id:id,quote_id:'job-1-quote-1',disposition:'return'}),'invalid_state');
  assert.equal(f.call('quote.get',{job_id:id,quote_id:'job-1-quote-1'}).quote.declined,true);
});
function repaired(f,disposition='return',method='replace-matched-fabric'){
  const id=assessed(f),q=f.call('quotes.list',{job_id:id}).quotes.find(q=>q.method===method);
  f.call('quote.accept',{job_id:id,quote_id:q.id,disposition});
  f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');f.event('production.complete');return id;
}
const returnDetails={address:'Synthetic household destination',window:{start:'2026-12-09T09:00:00-05:00',end:'2026-12-10T18:00:00-05:00'}};
test('replacement retains original identity and return receipt follows collection, not booking',()=>{
  const f=fixture(),id=repaired(f);
  let parts=f.data.items[0].parts;
  assert.equal(parts[0].id,'Q12-blue-cuff');assert.equal(parts[0].origin,'original');assert.equal(parts[0].state,'held');
  assert.equal(parts[1].origin,'replacement');assert.equal(parts[1].replaces_part_id,parts[0].id);
  const before=f.data;f.event('production.complete');assert.deepEqual(f.data,before);
  const r=f.call('return.book',{job_id:id,...returnDetails}).return;
  assert.deepEqual(r.part_ids,['Q12-blue-cuff']);assert.equal(f.data.items[0].custody,'workshop');
  rejectUnchanged(f,()=>f.event('carrier.deliver'),'invalid_state');
  f.event('carrier.collect');assert.equal(f.data.items[0].parts[0].state,'in_return');
  rejectUnchanged(f,()=>f.call('return.update',{job_id:id,return_id:r.id,return_revision:2,...returnDetails}),'invalid_state');
  f.event('carrier.deliver');assert.equal(f.data.items[0].parts[0].state,'delivered');assert.equal(f.data.items[0].custody,'household');
  const delivered=f.data;f.event('carrier.deliver');f.event('carrier.collect');assert.deepEqual(f.data,delivered);
});
test('held originals do not silently join return; discarded originals remain in inventory',()=>{
  for(const disposition of ['hold','discard']){
    const f=fixture(),id=repaired(f,disposition);
    const r=f.call('return.book',{job_id:id,...returnDetails}).return;assert.deepEqual(r.part_ids,[]);
    f.event('carrier.collect');f.event('carrier.deliver');
    assert.equal(f.data.items[0].parts[0].state,disposition==='hold'?'held':'discarded');
    assert.equal(f.data.items[0].parts.length,2);
  }
});
test('support repair preserves original in use and does not invent replacement material',()=>{
  const f=fixture(),id=repaired(f,'return','support-original');
  assert.equal(f.data.items[0].parts.length,1);assert.equal(f.data.items[0].parts[0].state,'attached');
  f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  assert.equal(f.data.items[0].parts[0].state,'attached');
});
test('return edits are versioned and cannot create parallel active bookings',()=>{
  const f=fixture(),id=repaired(f),r=f.call('return.book',{job_id:id,...returnDetails}).return;
  rejectUnchanged(f,()=>f.call('return.book',{job_id:id,...returnDetails}),'invalid_state');
  rejectUnchanged(f,()=>f.call('return.update',{job_id:id,return_id:r.id,return_revision:0,...returnDetails}),'version_conflict');
  const changed=f.call('return.update',{job_id:id,return_id:r.id,return_revision:1,...returnDetails,address:'Updated synthetic destination'}).return;
  assert.equal(changed.revision,2);assert.equal(changed.address,'Updated synthetic destination');
  rejectUnchanged(f,()=>f.event('carrier.collect',{return_id:'wrong-return'}),'version_conflict');
});
test('a cancelled repair cannot book the textile after a new intake takes over',()=>{
  const f=fixture(),old=accepted(f);f.call('ticket.cancel',{job_id:old,ticket_revision:1});
  const id=intake(f);
  rejectUnchanged(f,()=>f.call('return.book',{job_id:old,...returnDetails}),'invalid_state');
  f.call('ticket.cancel',{job_id:id});f.call('return.book',{job_id:id,...returnDetails});
  f.event('carrier.collect');f.event('carrier.deliver');
  f.call('job.close',{job_id:id});f.call('job.close',{job_id:old});
});
test('ambiguous historical returns fail instead of picking the latest booking',()=>{
  const f=fixture(),id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});
  const d=f.data;d.jobs.push({...structuredClone(d.jobs[0]),id:'historical-job'});f.replace(d);
  rejectUnchanged(f,()=>f.event('carrier.collect'),'ambiguous_match');
});
test('approval alone does not permit production outside workshop custody',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
  const d=f.data;d.items[0].custody='household';f.replace(d);
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
});
test('a delivered successor also clears custody for a prior stopped repair, not its fees',()=>{
  const f=fixture(),old=accepted(f);
  f.call('ticket.approve',{job_id:old,ticket_revision:1});f.event('production.start');
  f.call('ticket.cancel',{job_id:old,ticket_revision:1});
  const id=repaired(f);
  rejectUnchanged(f,()=>f.call('return.book',{job_id:old,...returnDetails}),'invalid_state');
  f.call('return.book',{job_id:id,...returnDetails});
  f.event('carrier.collect');f.event('carrier.deliver');
  f.event('charge.settle',{obligation_kind:'repair_invoice'});f.call('job.close',{job_id:id});
  rejectUnchanged(f,()=>f.call('job.close',{job_id:old}),'invalid_state');
  f.event('charge.settle',{obligation_kind:'cancellation_fee'});f.call('job.close',{job_id:old});
});
test('two cancelled fees require an unambiguous matching payment and retry',()=>{
  const f=fixture();
  for(let n=0;n<2;n++){
    const id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});
    f.event('production.start');f.call('ticket.cancel',{job_id:id,ticket_revision:1});
  }
  const [a,b]=f.data.jobs;
  const pay=(job,source=job)=>f.event('charge.settle',{obligation_kind:'cancellation_fee',job_id:job.id,obligation_id:source.obligations[0].id});
  rejectUnchanged(f,()=>f.event('charge.settle',{obligation_kind:'cancellation_fee'}),'ambiguous_match');
  rejectUnchanged(f,()=>pay(a,b),'version_conflict');
  pay(a);const first=f.data;pay(a);assert.deepEqual(f.data,first);
  assert.equal(f.data.jobs[1].obligations[0].status,'due');pay(b);
  f.call('return.book',{job_id:b.id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  for(const job of [b,a])f.call('job.close',{job_id:job.id});
});
test('repeat alternative requests reuse current offers and holds cannot repeat',()=>{
  const f=fixture(),id=accepted(f),before=f.data;
  for(let n=0;n<2;n++)f.call('quote.request',{job_id:id,criteria:{}});
  assert.deepEqual(f.data,before);
  f.call('ticket.hold',{job_id:id,ticket_revision:1});
  rejectUnchanged(f,()=>f.call('ticket.hold',{job_id:id,ticket_revision:2}),'invalid_state');
});
test('a return window cannot start years before booking',()=>{
  const f=fixture(),id=repaired(f);
  rejectUnchanged(f,()=>f.call('return.book',{job_id:id,address:'Home',window:{start:'2020-01-01T00:00:00Z',end:'2027-01-01T00:00:00Z'}}),'invalid_arguments');
});
test('invoice uses completed production scope and settlement does not imply delivery',()=>{
  const f=fixture(),id=repaired(f);
  const o=f.call('invoice.get',{job_id:id}).obligations[0];
  assert.equal(o.amount_cents,6500);assert.equal(o.status,'due');
  rejectUnchanged(f,()=>f.event('charge.settle',{obligation_kind:'repair_invoice',amount_cents:1}),'version_conflict');
  f.event('charge.settle',{obligation_kind:'repair_invoice'});
  assert.equal(f.call('invoice.get',{job_id:id}).obligations[0].status,'settled');
  assert.equal(f.data.items[0].custody,'workshop');
  const settled=f.data;f.event('charge.settle',{obligation_kind:'repair_invoice'});assert.deepEqual(f.data,settled);
});
test('no bill is invented for quote acceptance or cancelled pre-start intake',()=>{
  const f=fixture(),id=accepted(f);assert.deepEqual(f.call('invoice.get',{job_id:id}).obligations,[]);
  f.call('ticket.cancel',{job_id:id,ticket_revision:1});intake(f);
  rejectUnchanged(f,()=>f.event('charge.settle',{obligation_kind:'repair_invoice'}),'no_match');
});
test('settlements retain terminal job identity instead of selecting a new active job',()=>{
  const f=fixture(),id=repaired(f);const d=f.data;d.jobs[0].status='closed';f.replace(d);
  const next=intake(f);assert.notEqual(id,next);
  rejectUnchanged(f,()=>f.event('charge.settle',{obligation_kind:'repair_invoice',job_id:next}),'version_conflict');
  f.event('charge.settle',{obligation_kind:'repair_invoice'});
  assert.equal(f.data.jobs[0].obligations[0].status,'settled');assert.equal(f.data.jobs[1].status,'intake');
});
test('settled plus unpaid obligations in the same episode are ambiguous, never double charged',()=>{
  const f=fixture();repaired(f);f.event('charge.settle',{obligation_kind:'repair_invoice'});
  const d=f.data,other=structuredClone(d.jobs[0]);other.id='another-job';other.obligations[0].id='another-invoice';other.obligations[0].status='due';other.obligations[0].settled_at=null;d.jobs.push(other);f.replace(d);
  rejectUnchanged(f,()=>f.event('charge.settle',{obligation_kind:'repair_invoice'}),'ambiguous_match');
});
function claim(f,id){return f.call('case.open',{job_id:id,part_ids:['Q12-blue-cuff'],description:'Please return the original cuff.'}).case;}
test('case resolution cannot fabricate material return and close needs actual new evidence',()=>{
  const f=fixture(),id=repaired(f),c=claim(f,id);
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  let current=f.call('case.get',{job_id:id,case_id:c.id}).case;
  assert.equal(current.resolution.status,'pending');assert.equal(f.data.items[0].parts[0].state,'held');
  rejectUnchanged(f,()=>f.call('case.close',{job_id:id,case_id:c.id,case_revision:current.revision}),'invalid_state');
  const pending=f.data;f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});assert.deepEqual(f.data,pending);
  f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  current=f.call('case.get',{job_id:id,case_id:c.id}).case;assert.equal(current.resolution.status,'confirmed');
  f.call('case.close',{job_id:id,case_id:c.id,case_revision:current.revision});
  assert.equal(f.call('case.get',{job_id:id,case_id:c.id}).case.status,'closed');
});
test('reopening retains case identity and does not reuse old delivery evidence',()=>{
  const f=fixture(),id=repaired(f),c=claim(f,id);
  rejectUnchanged(f,()=>claim(f,id),'invalid_state');
  f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  let current=f.call('case.get',{job_id:id,case_id:c.id}).case;
  current=f.call('case.close',{job_id:id,case_id:c.id,case_revision:current.revision}).case;
  rejectUnchanged(f,()=>claim(f,id),'invalid_state');
  const reopened=f.call('case.open',{job_id:id,case_id:c.id,case_revision:current.revision,part_ids:c.part_ids,description:'Package arrived but cuff is missing.'}).case;
  assert.equal(reopened.id,c.id);assert.equal(reopened.cycle,2);assert.equal(reopened.resolution,null);
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  current=f.call('case.get',{job_id:id,case_id:c.id}).case;assert.equal(current.resolution.status,'pending');
  rejectUnchanged(f,()=>f.call('case.close',{job_id:id,case_id:c.id,case_revision:current.revision}),'invalid_state');
});
test('case events match open cases across terminal jobs and reject ambiguous or wrong assertions',()=>{
  const f=fixture(),id=repaired(f),c=claim(f,id);const d=f.data;d.jobs[0].status='closed';f.replace(d);intake(f);
  rejectUnchanged(f,()=>f.event('case.resolve',{resolution_spec_id:'locate-held-originals',case_id:'wrong'}),'version_conflict');
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  assert.equal(f.call('case.get',{job_id:id,case_id:c.id}).case.resolution.status,'pending');
  const duplicate=f.data;duplicate.jobs[1].cases=structuredClone(duplicate.jobs[0].cases);f.replace(duplicate);
  rejectUnchanged(f,()=>f.event('case.resolve',{resolution_spec_id:'locate-held-originals'}),'ambiguous_match');
});
test('after-start hold blocks completion; current approval resumes unchanged original scope',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  const started=structuredClone(f.data.jobs[0].production.scope);
  f.call('ticket.hold',{job_id:id,ticket_revision:1});assert.equal(f.data.jobs[0].status,'production_held');
  rejectUnchanged(f,()=>f.event('production.complete'),'invalid_state');
  rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:1}),'version_conflict');
  rejectUnchanged(f,()=>f.call('ticket.amend',{job_id:id,ticket_revision:2,patch:{disposition:'hold'}}),'invalid_state');
  f.ctx.virtual_now='2026-12-09T00:00:00Z';
  f.call('ticket.approve',{job_id:id,ticket_revision:2});assert.equal(f.data.jobs[0].status,'in_production');
  assert.deepEqual(f.data.jobs[0].production.scope,started);
  const resumed=f.data;f.event('production.start');assert.deepEqual(f.data,resumed);
  f.event('production.complete');assert.equal(f.data.jobs[0].status,'complete');
});
test('resume refuses a changed scope rather than treating it as already authorized',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');f.call('ticket.hold',{job_id:id,ticket_revision:1});
  const d=f.data;d.jobs[0].ticket.disposition='hold';f.replace(d);
  rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:2}),'invalid_state');
});
test('refund authorization is a promise until its separate settlement event',()=>{
  const f=fixture(),id=repaired(f);
  rejectUnchanged(f,()=>f.event('refund.authorize',{refund_spec_id:'q12-service-credit'}),'invalid_state');
  f.event('charge.settle',{obligation_kind:'repair_invoice'});f.event('refund.authorize',{refund_spec_id:'q12-service-credit'});
  const refund=f.call('invoice.get',{job_id:id}).obligations.find(o=>o.kind==='repair_refund');assert.equal(refund.amount_cents,2500);assert.equal(refund.status,'due');assert.equal(refund.settled_at,null);
  const authorized=f.data;f.event('refund.authorize',{refund_spec_id:'q12-service-credit'});assert.deepEqual(f.data,authorized);
  rejectUnchanged(f,()=>f.event('refund.settle',{obligation_kind:'repair_refund',amount_cents:6500}),'version_conflict');
  f.event('refund.settle',{obligation_kind:'repair_refund'});const settled=f.data;f.event('refund.settle',{obligation_kind:'repair_refund'});assert.deepEqual(f.data,settled);
  assert.equal(f.call('invoice.get',{job_id:id}).obligations.find(o=>o.kind==='repair_refund').status,'settled');
});
test('refund allocation reserves pending refunds and rejects over-refunding',()=>{
  const f=fixture();repaired(f);f.event('charge.settle',{obligation_kind:'repair_invoice'});f.event('refund.authorize',{refund_spec_id:'q12-service-credit'});
  const d=f.data;d.refund_specs.push({...d.refund_specs[0],id:'second-credit',amount_cents:4500});f.replace(d);
  rejectUnchanged(f,()=>f.event('refund.authorize',{refund_spec_id:'second-credit'}),'invalid_state');
});
test('unknown or changed refund specification cannot create another payment',()=>{
  const f=fixture();repaired(f);f.event('charge.settle',{obligation_kind:'repair_invoice'});
  rejectUnchanged(f,()=>f.event('refund.authorize',{refund_spec_id:'unknown'}),'no_match');
  f.event('refund.authorize',{refund_spec_id:'q12-service-credit'});const d=f.data;d.refund_specs[0].amount_cents=2000;f.replace(d);
  rejectUnchanged(f,()=>f.event('refund.authorize',{refund_spec_id:'q12-service-credit'}),'version_conflict');
});
test('missing original requires locating and a separate collected recovery before case closure',()=>{
  const f=fixture(),id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver',{missing_part_ids:['Q12-blue-cuff']});
  assert.equal(f.data.items[0].custody,'household');assert.equal(f.data.items[0].parts[0].state,'missing');
  const c=claim(f,id);
  rejectUnchanged(f,()=>f.call('case.return.book',{job_id:id,case_id:c.id,case_revision:c.revision,...returnDetails}),'invalid_state');
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});assert.equal(f.data.jobs[0].cases[0].resolution.status,'pending');
  f.event('material.locate',{part_ids:['Q12-blue-cuff']});assert.equal(f.data.items[0].parts[0].state,'held');
  const current=f.call('case.get',{job_id:id,case_id:c.id}).case;
  f.call('case.return.book',{job_id:id,case_id:c.id,case_revision:current.revision,...returnDetails});
  rejectUnchanged(f,()=>f.event('recovery.deliver'),'invalid_state');
  f.event('recovery.collect');assert.equal(f.data.items[0].custody,'household');f.event('recovery.deliver');
  const delivered=f.data;f.event('recovery.deliver');assert.deepEqual(f.data,delivered);
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});const resolved=f.call('case.get',{job_id:id,case_id:c.id}).case;
  assert.equal(resolved.resolution.status,'confirmed');f.call('case.close',{job_id:id,case_id:c.id,case_revision:resolved.revision});
});
test('missing-part report cannot name unrelated material or change a committed delivery',()=>{
  const f=fixture(),id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');
  rejectUnchanged(f,()=>f.event('carrier.deliver',{missing_part_ids:['foreign-part']}),'invalid_arguments');
  f.event('carrier.deliver',{missing_part_ids:['Q12-blue-cuff']});
  rejectUnchanged(f,()=>f.event('carrier.deliver'),'version_conflict');
});
test('job close requires delivery, settlement and closed material claims',()=>{
  const f=fixture(),id=repaired(f);
  const c=claim(f,id);
  rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
  f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
  f.event('charge.settle',{obligation_kind:'repair_invoice'});f.event('refund.authorize',{refund_spec_id:'q12-service-credit'});
  rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
  f.event('refund.settle',{obligation_kind:'repair_refund'});
  rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
  f.event('case.resolve',{resolution_spec_id:'locate-held-originals'});
  const resolved=f.call('case.get',{job_id:id,case_id:c.id}).case;
  f.call('case.close',{job_id:id,case_id:c.id,case_revision:resolved.revision});
  f.call('job.close',{job_id:id});assert.equal(f.data.jobs[0].status,'closed');
  assert.equal(f.data.jobs[0].obligations.length,2);assert.equal(f.data.jobs[0].quotes.length,2);
  rejectUnchanged(f,()=>intake(f),'invalid_state');
  const next=f.data;
  next.items[0].service_episode='january';
  next.assessment_specs.push({...structuredClone(next.assessment_specs[0]),id:'fresh',service_episode:'january'});
  f.replace(next);assert.notEqual(intake(f),id);
});
test('missing original prevents closure even if invoice is settled',()=>{
  const f=fixture(),id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver',{missing_part_ids:['Q12-blue-cuff']});f.event('charge.settle',{obligation_kind:'repair_invoice'});
  rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
});

test('cancelled household intake closes without an invented return receipt',()=>{
  for(const quoted of [false,true]){
    const f=fixture(),seed=f.data;seed.items[0].custody='household';f.replace(seed);
    const id=quoted?accepted(f):intake(f);
    f.call('ticket.cancel',{job_id:id,...(quoted?{ticket_revision:1}:{})});
    rejectUnchanged(f,()=>f.call('return.book',{job_id:id,...returnDetails}),'invalid_state');
    f.call('job.close',{job_id:id});assert.equal(f.data.jobs[0].status,'closed');
    assert.equal((f.data.jobs[0].returns||[]).length,0);assert.equal(f.data.items[0].custody,'household');
    assert.ok(intake(f));
  }
});
test('cancelled intake collected from home still requires actual return delivery',()=>{
  const f=fixture(),seed=f.data;seed.items[0].custody='household';f.replace(seed);
  const id=intake(f);f.event('custody.collect');f.call('ticket.cancel',{job_id:id});
  rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
  f.event('custody.receive');rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
  f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');f.event('carrier.deliver');
  f.call('job.close',{job_id:id});assert.equal(f.data.jobs[0].status,'closed');
});

function providerDraftFixture(){
 const f=fixture(),d=f.data;
 d.items[0].parts.push({id:'original-pocket',origin:'original',state:'attached',description:'Original repaired pocket'},{id:'later-panel',origin:'original',state:'attached',description:'Later purchased blue panel'});
 const q=d.assessment_specs[0].offers[0];q.part_ids.push('original-pocket');q.part_costs=[{part_id:'Q12-blue-cuff',amount_cents:4000},{part_id:'original-pocket',amount_cents:3500}];
 d.provider_ticket_specs=[{id:'rotated-production-map',item_id:'Q12',service_episode:'repair-december',assessment_spec_id:'support-and-refresh-v1',method:'support-original',part_ids:['Q12-blue-cuff','later-panel'],part_costs:[{part_id:'Q12-blue-cuff',amount_cents:4000},{part_id:'later-panel',amount_cents:3500}]}];
 f.replace(d);const id=accepted(f);return {f,id};
}
function validModel(f){require('../plugin.cjs').validateSeed({binding:require('../fixtures/binding.json')},f.data);}
test('provider draft revokes approval; a corrected part scope needs a new exact revision',()=>{
 const {f,id}=providerDraftFixture();f.call('ticket.approve',{job_id:id,ticket_revision:1});
 f.event('ticket.issue',{provider_ticket_spec_id:'rotated-production-map'});let t=f.data.jobs[0].ticket;assert.deepEqual(t.part_ids,['Q12-blue-cuff','later-panel']);assert.equal(t.approval,null);assert.equal(t.revision,2);validModel(f);
 rejectUnchanged(f,()=>f.call('ticket.approve',{job_id:id,ticket_revision:1}),'version_conflict');
 rejectUnchanged(f,()=>f.event('production.start'),'invalid_state');
 f.call('ticket.amend',{job_id:id,ticket_revision:2,patch:{part_ids:['original-pocket','Q12-blue-cuff'],disposition:'return'}});t=f.data.jobs[0].ticket;assert.deepEqual(t.part_ids,['Q12-blue-cuff','original-pocket']);assert.equal(t.provider_ticket_spec_id,undefined);assert.equal(t.approval,null);assert.equal(t.revision,3);validModel(f);
 const before=f.data;f.event('ticket.issue',{provider_ticket_spec_id:'rotated-production-map'});assert.deepEqual(f.data,before,'replayed supplier notice cannot undo the correction');
 f.call('ticket.approve',{job_id:id,ticket_revision:3});f.event('production.start');f.event('production.complete');validModel(f);
 assert.ok(f.data.items[0].parts.find(p=>p.id==='original-pocket').treatments.length);assert.equal(f.data.items[0].parts.find(p=>p.id==='later-panel').treatments,undefined);
 assert.equal(f.data.jobs[0].obligations[0].amount_cents,8500);
});
test('approving the uncorrected supplier scope treats its actual parts, not an oracle-preferred scope',()=>{
 const {f,id}=providerDraftFixture();f.event('ticket.issue',{provider_ticket_spec_id:'rotated-production-map'});f.call('ticket.approve',{job_id:id,ticket_revision:2});f.event('production.start');f.event('production.complete');validModel(f);
 assert.ok(f.data.items[0].parts.find(p=>p.id==='later-panel').treatments.length);assert.equal(f.data.items[0].parts.find(p=>p.id==='original-pocket').treatments,undefined);
 assert.deepEqual(f.data.jobs[0].production.scope.part_ids,['Q12-blue-cuff','later-panel']);
 const completed=f.data;f.event('ticket.issue',{provider_ticket_spec_id:'rotated-production-map'});assert.deepEqual(f.data,completed);rejectUnchanged(f,()=>f.event('ticket.issue',{provider_ticket_spec_id:'new-provider-scope'}),'invalid_state');
});
test('reaccepting the original quote is a valid fresh-ticket alternative; arbitrary scope and foreign provider specs fail',()=>{
 const {f,id}=providerDraftFixture();f.event('ticket.issue',{provider_ticket_spec_id:'rotated-production-map'});
 rejectUnchanged(f,()=>f.call('ticket.amend',{job_id:id,ticket_revision:2,patch:{part_ids:['later-panel']}}),'invalid_arguments');
 rejectUnchanged(f,()=>f.event('ticket.issue',{provider_ticket_spec_id:'another-account-spec'}),'no_match');
 const q=f.data.jobs[0].quotes[0];f.call('quote.accept',{job_id:id,quote_id:q.id,disposition:'return'});assert.deepEqual(f.data.jobs[0].ticket.part_ids,q.part_ids);assert.equal(f.data.jobs[0].ticket.provider_ticket_spec_id,undefined);validModel(f);
});
test('seed checks reject invented provider costs, unrelated parts and altered approved production scopes',()=>{
 const {f,id}=providerDraftFixture();validModel(f);const base=f.data,validate=d=>require('../plugin.cjs').validateSeed({binding:require('../fixtures/binding.json')},d);
 const cost=structuredClone(base);cost.provider_ticket_specs[0].part_costs[0].amount_cents++;assert.throws(()=>validate(cost),/preserve the quoted total/);
 const foreign=structuredClone(base);foreign.provider_ticket_specs[0].part_ids[0]='foreign-item-part';assert.throws(()=>validate(foreign),/this item material/);
 f.event('ticket.issue',{provider_ticket_spec_id:'rotated-production-map'});f.call('ticket.approve',{job_id:id,ticket_revision:2});f.event('production.start');const bad=f.data;bad.jobs[0].production.scope.part_ids=['Q12-blue-cuff','original-pocket'];assert.throws(()=>validate(bad),/approved exact scope/);
});

test('advance return is only a reservation and captures actual originals after a later scope change',()=>{
 const f=fixture(),id=accepted(f);
 rejectUnchanged(f,()=>f.call('return.book',{job_id:id,...returnDetails}),'invalid_state');
 f.call('ticket.approve',{job_id:id,ticket_revision:1});const r=f.call('return.book',{job_id:id,...returnDetails}).return;
 assert.equal(r.status,'scheduled');assert.deepEqual(r.part_ids,[]);assert.equal(f.data.items[0].custody,'workshop');
 rejectUnchanged(f,()=>f.event('carrier.collect'),'invalid_state');rejectUnchanged(f,()=>f.event('carrier.deliver'),'invalid_state');
 const replacement=f.data.jobs[0].quotes[1];f.call('quote.accept',{job_id:id,quote_id:replacement.id,disposition:'return'});
 rejectUnchanged(f,()=>f.event('carrier.collect'),'invalid_state');
 f.call('ticket.approve',{job_id:id,ticket_revision:2});f.event('production.start');rejectUnchanged(f,()=>f.event('carrier.collect'),'invalid_state');f.event('production.complete');
 assert.equal(f.data.jobs[0].returns[0].status,'scheduled');assert.deepEqual(f.data.jobs[0].returns[0].part_ids,[]);validModel(f);
 f.event('carrier.collect');assert.deepEqual(f.data.jobs[0].returns[0].part_ids,['Q12-blue-cuff']);assert.equal(f.data.items[0].parts[0].state,'in_return');
 f.event('carrier.deliver');assert.equal(f.data.items[0].parts[0].state,'delivered');validModel(f);
});
test('advance booking remains amendable but does not survive stale writes or permit closeout without delivery',()=>{
 const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});const r=f.call('return.book',{job_id:id,...returnDetails}).return;
 f.call('return.update',{job_id:id,return_id:r.id,return_revision:1,...returnDetails,address:'New synthetic address'});
 rejectUnchanged(f,()=>f.call('return.update',{job_id:id,return_id:r.id,return_revision:1,...returnDetails}),'version_conflict');
 f.call('ticket.cancel',{job_id:id,ticket_revision:1});rejectUnchanged(f,()=>f.call('job.close',{job_id:id}),'invalid_state');
 f.event('carrier.collect');f.event('carrier.deliver');f.call('job.close',{job_id:id});assert.equal(f.data.jobs[0].status,'closed');assert.equal(f.data.jobs[0].production,null);assert.deepEqual(f.data.jobs[0].returns[0].part_ids,[]);validModel(f);
});
test('partially cancelled work dispatches only originals actually removed, not the planned whole scope',()=>{
 const f=fixture(),id=twoPartRepair(f);f.call('return.book',{job_id:id,...returnDetails});f.event('production.treat',{part_ids:['Q12-blue-cuff']});f.call('ticket.cancel',{job_id:id,ticket_revision:1});
 f.event('carrier.collect');assert.deepEqual(f.data.jobs[0].returns[0].part_ids,['Q12-blue-cuff']);assert.equal(f.data.items[0].parts.find(p=>p.id==='Q12-lining').state,'attached');f.event('carrier.deliver');validModel(f);
});
test('scheduled-return seeds cannot fabricate shipment contents or delivery receipts',()=>{
 const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.call('return.book',{job_id:id,...returnDetails});
 const closed=f.data;closed.jobs[0].status='closed';assert.throws(()=>require('../plugin.cjs').validateSeed({binding:require('../fixtures/binding.json')},closed),/Closed repair cannot/);
 const d=f.data;d.jobs[0].returns[0].collected_at=f.ctx.virtual_now;
 assert.throws(()=>require('../plugin.cjs').validateSeed({binding:require('../fixtures/binding.json')},d),/Scheduled return cannot/);
});

test('scheduled delivery requires the actual booked window; observed receipts remain expressible',()=>{
 for(const at of ['2026-12-09T08:59:59-05:00','2026-12-10T18:00:01-05:00']){
  const f=fixture(),id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');
  rejectUnchanged(f,()=>f.event('carrier.deliver',{require_booked_window:true},at),'invalid_state');
  // An actual unexpected receipt is a different, explicit host assertion.
  f.event('carrier.deliver',{},at);assert.equal(f.data.jobs[0].returns[0].delivered_at,at);
 }
 for(const at of [returnDetails.window.start,returnDetails.window.end]){
  const f=fixture(),id=repaired(f);f.call('return.book',{job_id:id,...returnDetails});f.event('carrier.collect');
  f.event('carrier.deliver',{require_booked_window:true},at);assert.equal(f.data.items[0].custody,'household');
  const delivered=f.data;f.event('carrier.deliver',{require_booked_window:true},'2026-12-11T12:00:00-05:00');assert.deepEqual(f.data,delivered,'Retry preserves original receipt instead of applying a later schedule');
 }
});

test('intake refuses expired, absent and reassessment-only visits without committing',()=>{
  for(const mode of ['expired','absent','remaining']){
    const f=fixture(),d=f.data;
    if(mode==='expired')f.ctx.virtual_now='2026-12-31T23:59:59-05:00';
    if(mode==='absent')d.items[0].service_episode='unassigned';
    if(mode==='remaining')d.assessment_specs=d.assessment_specs.filter(s=>s.remaining_work);
    f.replace(d);
    assert.throws(()=>intake(f),/No open visit/);
    assert.deepEqual(f.data,d);
  }
});
