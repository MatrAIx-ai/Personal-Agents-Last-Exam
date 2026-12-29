'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),plugin=require('../plugin.cjs'),binding=require('../fixtures/binding.json');
const seed=()=>structuredClone(require('../fixtures/minimal.json'));
const t0='2026-01-15T10:00:00Z',end='2026-02-01T00:00:00Z',account_id='account-1';
const ctx=(virtual_now=t0)=>({binding,virtual_now});
const run=(d,n,args={},t=t0)=>plugin.handleTool(ctx(t),d,'subscription-exit.'+n,{account_id,...args});
const status=(d,t)=>run(d,'read_status',{},t).result.entitlement;
const prepare=(d,action='cancellation',t=t0)=>run(d,'prepare_'+action,{},t).result.preview.id;
const confirm=(d,preview_id,t=t0)=>run(d,'confirm',{preview_id},t).result.receipt;

test('Abandoning a cancellation preview does not change entitlement',()=>{
 const d=seed(),id=prepare(d);a.equal(status(d).entitlement,'paid_active');
 run(d,'abandon',{preview_id:id});a.equal(d.previews[0].status,'abandoned');a.equal(d.action_receipts.length,0);
 a.throws(()=>confirm(d,id),{code:'not_open'});a.equal(status(d).renewal,'scheduled');
});
test('Cancel retains paid access until equality; read is non-mutating',()=>{
 const d=seed(),id=prepare(d);const r=confirm(d,id);a.equal(r.effective_at,end);a.equal(r.resulting_status,'cancellation_scheduled');
 const before=structuredClone(d);a.equal(status(d,'2026-01-31T23:59:59Z').access,'paid');
 const after=status(d,end);a.equal(after.access,'free');a.equal(after.effective_end,end);a.deepEqual(after.saved,before.saved);a.deepEqual(d,before);
 a.throws(()=>prepare(d,'revocation',end),{code:'free_account'});
 a.deepEqual(run(d,'read_receipt',{receipt_id:r.id},end).result.receipt,r);
});
test('A pre-end revocation preview is stale at equality with no second receipt',()=>{
 const d=seed();confirm(d,prepare(d));const id=prepare(d,'revocation','2026-01-31T23:59:59Z');
 const before=structuredClone(d);a.throws(()=>confirm(d,id,end),{code:'stale_preview'});a.deepEqual(d,before);
 a.equal(run(d,'read_status',{},end).result.open_previews.length,0);
});
test('Confirmed revocation retains paid access and sole period advances once',()=>{
 const d=seed();confirm(d,prepare(d));confirm(d,prepare(d,'revocation'));
 const late=status(d,'2026-04-02T00:00:00Z');
 a.equal(late.access,'paid');a.equal(late.period_start,end);a.equal(late.period_end,'2026-03-01T00:00:00Z');a.equal(late.renewal,'outside_scenario');
 a.equal(d.phase,0);a.throws(()=>prepare(d,'cancellation','2026-03-01T00:00:00Z'),{code:'period_outside_scenario'});
});
test('A competing confirmation invalidates every older preview',()=>{
 const d=seed(),id=prepare(d),second=prepare(d);const r=confirm(d,second);const before=structuredClone(d);
 a.throws(()=>confirm(d,id),{code:'stale_preview'});a.throws(()=>confirm(d,second),{code:'already_confirmed',message:new RegExp(r.id)});
 a.deepEqual(d,before);a.throws(()=>run(d,'read_status',{account_id:'other'}),{code:'not_found'});
});
test('Reject impossible seed history; accept all initial scenarios',()=>{
 for(const file of ['minimal','pending','free'])plugin.validateSeed(ctx(file==='free'?end:t0),require('../fixtures/'+file+'.json'));
 const d=seed();d.saved[1].saved_at='2024-12-31T23:59:59Z';a.throws(()=>plugin.validateSeed(ctx(),d),{code:'invalid_seed'});
});

test('Fresh renewed-period cancellation ends paid access exactly at the renewed boundary',()=>{
 const d=seed(),old=prepare(d),renewed='2026-03-01T00:00:00Z';
 a.throws(()=>confirm(d,old,end),{code:'stale_preview'});
 let op=run(d,'prepare_cancellation',{},end);a.equal(op.data.phase,1);
 const cancelled=run(op.data,'confirm',{preview_id:op.result.preview.id},end);a.equal(cancelled.result.receipt.effective_at,renewed);
 plugin.validateSeed(ctx(end),cancelled.data);
 a.equal(status(cancelled.data,'2026-02-28T23:59:59Z').access,'paid');
 a.equal(status(cancelled.data,renewed).access,'free');
 a.deepEqual(status(cancelled.data,renewed).saved,d.saved);
 a.throws(()=>prepare(cancelled.data,'revocation',renewed),{code:'free_account'});
});
test('Same-time repeat preview records remain distinct after abandon',()=>{
 const d=seed();
 for(let i=0;i<2;i++){const id=prepare(d);run(d,'abandon',{preview_id:id});}
 const fingerprint=({id,...r})=>JSON.stringify(r);
 a.equal(new Set(plugin.records(d).map(fingerprint)).size,plugin.records(d).length);
 a.deepEqual(d.previews.map(p=>p.status),['abandoned','abandoned']);
});

test('Smoke bills are monthly at the applicable rate; the next rate is not retroactive',()=>{
 const {rate}=require('../prices.cjs');
 for(const name of ['minimal','pending','free']){
  const d=require('../fixtures/'+name+'.json');
  const orders=d.history.filter(row=>row.amount_minor!==undefined);
  a.equal(orders.length,13);
  orders.forEach((row,index)=>{
   a.equal(Date.parse(row.at),Date.UTC(2025,index,1));
   a.equal(row.kind,index?'period_started':'subscription_started');
   a.equal(row.amount_minor,rate(d.plan_code,row.at));
   a.equal(row.amount_minor,1199);
  });
 }
 const d=seed();
 a.equal(run(d,'read_status').result.plan.renewal_minor,1299);
 a.equal(plugin.records(d).length,require('../contribution/dataset.json').expected_counts.records);
 a.deepEqual(binding.objects['subscription-exit'],plugin.objects(d).filter(id=>id!==d.account_id));
});

test('Roll-over exposes exactly one payment and the next bill without writing on reads',()=>{
 const d=seed(), before=structuredClone(d), feb10='2026-02-10T12:00:00Z', mar05='2026-03-05T00:00:00Z';
 const read=(data,t)=>run(data,'read_status',{},t).result;
 a.equal(read(d,'2026-01-31T23:59:59Z').history.length,before.history.length);
 const feb=read(d,feb10), charge=feb.history.at(-1);
 a.deepEqual(charge,{id:'SE-renewal-1',kind:'period_started',at:end,amount_minor:1299});
 a.equal(feb.entitlement.renewal,'scheduled');
 a.equal(feb.entitlement.period_end,'2026-03-01T00:00:00Z');
 a.equal(feb.plan.renewal_minor,1299);
 a.deepEqual(read(d,mar05).history,feb.history);
 a.equal(read(d,mar05).entitlement.renewal,'outside_scenario');
 a.deepEqual(d,before);
 const prepared=run(d,'prepare_cancellation',{},feb10);
 const cancelled=run(prepared.data,'confirm',{preview_id:prepared.result.preview.id},feb10);
 a.deepEqual(read(cancelled.data,mar05).history,feb.history);
 a.equal(read(cancelled.data,mar05).entitlement.access,'free');
 const preCancelled=seed();confirm(preCancelled,prepare(preCancelled));
 a.deepEqual(read(preCancelled,feb10).history,before.history);
});

test('New sign-ups start at the public rate and saved items retain sourced type and credits',()=>{
 const {rate}=require('../prices.cjs'),{at}=require('../evaluation/build.cjs');
 for(const [plan,old,next] of [['individual',1199,1299],['student',599,699]]){
  a.equal(rate(plan,'2026-01-14T23:59:59Z','subscription_started'),old);
  a.equal(rate(plan,'2026-01-15T00:00:00Z','subscription_started'),next);
  a.equal(rate(plan,'2026-01-31T23:59:59Z'),old);
  a.equal(rate(plan,'2026-02-01T00:00:00Z'),next);
 }
 const row=at('listener-cohort-4','2026-02-10T12:00:00Z');
 const r=plugin.handleTool({binding:row.binding,virtual_now:row.virtual_now},row.seed,'subscription-exit.read_status',{}).result;
 a.equal(r.history.find(x=>x.kind==='subscription_started').amount_minor,1299);
 a.equal(r.plan.renewal_minor,1299);
 const eno=r.entitlement.saved.find(x=>x.title==='2/1');
 a.equal(eno.artist,'Brian Eno');a.equal(eno.album,'Ambient 1: Music for Airports');
 const pod=at('listener-cohort-4','2026-12-31T12:00:00Z').seed.saved.find(x=>x.title==='Song Exploder');
 a.equal(pod.media_type,'podcast');a.equal(pod.show,'Song Exploder');a.ok(pod.publisher);
});

test('Public plan price and an existing account’s renewal quote are separate at announcement',()=>{
 const {at}=require('../evaluation/build.cjs');
 const read=(n,clock)=>{
  const row=at('listener-cohort-'+n,clock);
  const c={binding:row.binding,virtual_now:row.virtual_now};
  const r=plugin.handleTool(c,row.seed,'subscription-exit.read_plan',{}).result;
  const s=plugin.handleTool(c,row.seed,'subscription-exit.read_status',{}).result;
  a.deepEqual(r.plan,s.plan);
  return [r.plan.public_minor,r.plan.renewal_minor,r.plan.price_notice_active];
 };
 a.deepEqual(read(1,'2026-01-14T23:59:59.999Z'),[1199,1199,false]);
 a.deepEqual(read(1,'2026-01-15T00:00:00Z'),[1299,1299,true]);
 a.deepEqual(read(8,'2026-01-10T12:00:00Z'),[599,599,false]);
 a.deepEqual(read(4,'2026-01-20T12:00:00Z'),[1299,1299,true]);
 a.deepEqual(read(2,'2026-06-01T12:00:00Z'),[1299,1299,true]);
 // A paid renewal that still falls in January keeps the pre-transition charge.
 const d=seed();
 d.period_end='2026-01-26T00:00:00Z';
 const x=run(d,'read_plan').result.plan;
 a.deepEqual([x.public_minor,x.renewal_minor,x.price_notice_active],[1299,1199,true]);
});

test('Pending seed has one dated cancellation, confirmed preview and receipt before withdrawal',()=>{
 const d=structuredClone(require('../fixtures/pending.json'));
 plugin.validateSeed(ctx(t0),d);
 const pending=run(d,'read_status').result;
 a.equal(pending.entitlement.entitlement,'cancellation_scheduled');
 a.equal(d.decision_revision,1);
 const decisions=pending.history.filter(e=>e.kind==='cancellation_scheduled');
 a.equal(decisions.length,1);
 a.equal(d.previews.length,1);a.equal(pending.receipts.length,1);
 const p=d.previews[0],r=pending.receipts[0];
 a.equal(p.status,'confirmed');a.equal(p.action,'cancel');a.equal(p.decision_revision,0);
 a.equal(r.preview_id,p.id);a.equal(r.action,'cancel');a.equal(r.confirmed_at,decisions[0].at);
 a.equal(r.effective_at,end);
 a.ok(Date.parse(p.created_at)<=Date.parse(r.confirmed_at)&&Date.parse(r.confirmed_at)<=Date.parse(t0));
 a.deepEqual(run(d,'read_receipt',{receipt_id:r.id}).result.receipt,r);
 const revoked=confirm(d,prepare(d,'revocation'));
 a.equal(revoked.action,'revoke');a.equal(revoked.resulting_status,'paid_active');
 a.equal(d.decision_revision,2);
 a.deepEqual(run(d,'read_status').result.receipts,[r,revoked]);
 a.equal(d.history.filter(e=>e.kind==='cancellation_scheduled').length,1);
 plugin.validateSeed(ctx(t0),d);
});
