'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {handleTool,applyEvent,validateSeed}=require('../plugin.cjs');
const ctx={virtual_now:'2026-12-03T09:00:00-05:00',binding:require('../fixtures/binding.json')};
function completed(revise=false){
  let d=structuredClone(require('../fixtures/minimal.json'));
  const event=(operation,payload={})=>{d=applyEvent(ctx,d,{event_id:operation,at:ctx.virtual_now,operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}});};
  const call=(name,args)=>{d=handleTool(ctx,d,'mendline.'+name,args).data;};
  event('custody.receive');call('intake.create',{item_id:'Q12',brief:'Return removed cuff.'});
  event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
  call('quote.accept',{job_id:'job-1',quote_id:'job-1-quote-2',disposition:'return'});
  call('ticket.approve',{job_id:'job-1',ticket_revision:1});event('production.start');
  if(revise){event('production.prepare');event('assessment.revise',{assessment_spec_id:'remaining-reinforcement-v2'});call('quote.accept',{job_id:'job-1',quote_id:d.jobs[0].quotes.at(-1).id,disposition:'return'});call('ticket.approve',{job_id:'job-1',ticket_revision:d.jobs[0].ticket.revision});event('production.start');}
  event('production.complete');
  call('return.book',{job_id:'job-1',address:'Synthetic destination',window:{start:'2026-12-09T09:00:00Z',end:'2026-12-10T09:00:00Z'}});
  event('carrier.collect');event('carrier.deliver');validateSeed(ctx,d);return d;
}
const corruptions={
  'completed replacement loses installed material identity':d=>{d.items[0].parts=d.items[0].parts.filter(p=>p.origin!=='replacement');},
  'part allocation does not sum to approved total':d=>{d.assessment_specs[0].offers[0].part_costs[0].amount_cents=1;},
  'duplicate treated-part receipt':d=>{d.jobs[0].production.treated_parts.push(structuredClone(d.jobs[0].production.treated_parts[0]));},
  'quote preparation fee differs from disclosed specification':d=>{d.jobs[0].quotes[1].preparation_fee_cents=999;},
  'preparation receipt is later than completed production':d=>{d.jobs[0].production.prepared_at='2027-01-01T00:00:00Z';},
  'inbound carrier custody without pickup':d=>{d.items[0].custody='inbound_carrier';},
  'duplicate inbound receipt for one episode':d=>{d.items[0].inbound_receipts.push(structuredClone(d.items[0].inbound_receipts[0]));},
  'quote price differs from supplier catalog':d=>{d.jobs[0].quotes[1].costs[0].amount_cents=1;},
  'ticket changes target after accepting quote':d=>{d.jobs[0].ticket.part_ids=['other-part'];},
  'production scope changes supplier method':d=>{d.jobs[0].production.scope.method='different-treatment';},
  'invoice amount and lines both altered':d=>{d.jobs[0].obligations[0].lines[0].amount_cents=1;d.jobs[0].obligations[0].amount_cents=1;},
  'settled status without payment receipt':d=>{d.jobs[0].obligations[0].status='settled';},
  'delivery without collection receipt':d=>{d.jobs[0].returns[0].collected_at=null;},
  'return manifest adds an unrelated part':d=>{d.jobs[0].returns[0].part_ids.push('unrelated');},
  'replacement points to itself':d=>{d.items[0].parts[1].replaces_part_id=d.items[0].parts[1].id;},
  'account is outside trusted binding':d=>{d.account_id='another-account';},
};
for(const [label,mutate] of Object.entries(corruptions))test('seed rejects '+label,()=>{
  const d=completed();mutate(d);assert.throws(()=>validateSeed(ctx,d),{code:'invalid_seed'});
});
test('seed rejects retired work with altered approved scope',()=>{const d=completed(true);d.jobs[0].production_history[0].scope.method='unapproved';assert.throws(()=>validateSeed(ctx,d),{code:'invalid_seed'});});
test('seed rejects retired work without its stop receipt',()=>{const d=completed(true);d.jobs[0].production_history[0].stopped_at=null;assert.throws(()=>validateSeed(ctx,d),{code:'invalid_seed'});});
