'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const domain=require('../src/domain.cjs');
function fixture() {
  let data=structuredClone(require('../fixtures/minimal.json'));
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
test('after production starts, pre-start cancellation and quote replacement are forbidden',()=>{
  const f=fixture(),id=accepted(f);f.call('ticket.approve',{job_id:id,ticket_revision:1});f.event('production.start');
  rejectUnchanged(f,()=>f.call('ticket.cancel',{job_id:id,ticket_revision:1}),'invalid_state');
  rejectUnchanged(f,()=>f.event('assessment.revise',{assessment_spec_id:'support-and-refresh-v1'}),'invalid_state');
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
