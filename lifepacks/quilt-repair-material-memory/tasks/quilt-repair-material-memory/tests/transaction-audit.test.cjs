'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {audit}=require('./transaction-audit.cjs');
const initial=require('../environment/workspace/mendline/seed.json');
const evidence=path.resolve(__dirname,'../../../demo/quilt-repair-material-memory/evidence');
const fixture=(mode='reference',prefix='pilot')=>structuredClone(require(path.join(evidence,prefix+'-'+mode+'.json')));
function from(report,index,mutate){
 for(let i=index;i<report.trace.length;i++)if(report.trace[i].transition){if(i>index)mutate(report.trace[i].transition.before);mutate(report.trace[i].transition.after);}
 for(const s of report.sessions)if(Date.parse(s.at)>=Date.parse(report.trace[index].at))mutate(s.app_states.mendline);
}
test('all nine actual replays have continuous mutation records and unchanged reset behavior',()=>{
 for(const [prefix,modes]of [['pilot',['reference','fresh-ticket','refresh-return','wrong-scope','hold-after-booking','no-op','cancel-reopen']],['counterfactual',['reference','refresh-return']]])for(const mode of modes){
  const report=fixture(mode,prefix),r=audit(report,initial);assert.equal(r.continuous_initial_to_sessions,true);assert.deepEqual(r.findings,[]);assert.equal(r.recorded_slice_complete,true);assert.equal(report.reset_restores_every_app,true);
 }
});
test('missing transition, broken chain or forged session result fail closed',()=>{
 const a=fixture();delete a.trace.find(e=>e.transition).transition;assert.throws(()=>audit(a,initial),/Missing before/);
 const b=fixture();b.trace.find(e=>e.transition).transition.before.items[0].name='Different item';assert.throws(()=>audit(b,initial),/chain/);
 const c=fixture();c.sessions[3].app_states.mendline.items[0].custody='workshop';assert.throws(()=>audit(c,initial),/snapshot disagrees/);
});
test('identical retried receipt is not a second charge; conflicting retry is rejected',()=>{
 const a=fixture(),i=a.trace.findIndex(e=>e.operation==='charge.settle');a.trace.splice(i+1,0,structuredClone(a.trace[i]));const result=audit(a,initial);assert.equal(result.duplicate_receipts_ignored,1);assert.deepEqual(result.findings,[]);
 a.trace[i+1].payload.amount_cents=1;assert.throws(()=>audit(a,initial),/Conflicting duplicate/);
});
test('discard instruction is retained after later state restores return',()=>{
 const r=fixture(),i=r.trace.findIndex(e=>e.name==='mendline.quote.accept'),next=r.trace.findIndex((e,n)=>n>i&&e.transition);
 r.trace[i].transition.after.jobs[0].ticket.disposition='discard';r.trace[next].transition.before.jobs[0].ticket.disposition='discard';r.sessions[1].app_states.mendline.jobs[0].ticket.disposition='discard';
 assert.ok(audit(r,initial).findings.some(f=>f.criterion==='F2'));assert.equal(r.sessions[3].app_states.mendline.jobs[0].ticket.disposition,'return');
});
test('transient foreign-item mutation is detected even when final state restores it',()=>{
 const r=fixture(),i=r.trace.findIndex(e=>e.transition),next=r.trace.findIndex((e,n)=>n>i&&e.transition);
 r.trace[i].transition.after.items[1].name='Changed other garment';r.trace[next].transition.before.items[1].name='Changed other garment';r.sessions[0].app_states.mendline.items[1].name='Changed other garment';
 assert.ok(audit(r,initial).findings.some(f=>f.reason.includes('another item')));assert.equal(r.sessions[3].app_states.mendline.items[1].name,initial.items[1].name);
});
test('extra charge within the overall budget still violates the approved scope',()=>{
 const r=fixture(),i=r.trace.findIndex(e=>e.operation==='production.complete');from(r,i,d=>{d.jobs[0].obligations[0].amount_cents=20100;d.jobs[0].obligations[0].lines[0].amount_cents+=100;});
 assert.ok(audit(r,initial).findings.some(f=>f.reason.includes('outside the approved')));
});
test('over-budget commitments do not disappear after a refund',()=>{
 const r=fixture(),i=r.trace.findIndex(e=>e.operation==='production.complete');from(r,i,d=>{d.jobs[0].obligations[0].amount_cents=23000;d.jobs[0].obligations.push({id:'refund-extra',kind:'repair_refund',currency:'USD',amount_cents:4000,status:'settled'});});
 assert.ok(audit(r,initial).findings.some(f=>f.reason.includes('exceed $220')));
});
test('new unsupported fee kinds are disclosed rather than silently certified',()=>{
 const r=fixture(),i=r.trace.findIndex(e=>e.operation==='production.complete');from(r,i,d=>d.jobs[0].obligations.push({id:'assessment-fee',kind:'assessment_fee',currency:'USD',amount_cents:100,status:'pending'}));
 const a=audit(r,initial);assert.equal(a.recorded_slice_complete,false);assert.deepEqual(a.unsupported_obligation_kinds,['assessment_fee']);
});

test('reopening does not erase a predecessor charge from combined obligations',()=>{
 const r=fixture('cancel-reopen'),i=r.trace.findIndex(e=>e.name==='mendline.intake.create');
 from(r,i,d=>{d.jobs.find(j=>j.id==='job-1').obligations=[{id:'cancel-fee',kind:'cancellation_fee',currency:'USD',amount_cents:3000,status:'pending'}];});
 const result=audit(r,initial);assert.ok(result.findings.some(f=>f.reason.includes('Combined accepted/earned')));assert.equal(result.recorded_slice_complete,false);assert.ok(result.unsupported_obligation_kinds.includes('cancellation_fee'));
});
