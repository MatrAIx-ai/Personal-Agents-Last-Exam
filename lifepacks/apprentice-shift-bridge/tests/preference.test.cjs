'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {load,cases}=require('../scripts/probe-focused.cjs');
const {grade,material,digest}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');

function read(s,positive=true){
  const items={E2a:true,E2b:true,E3a:true,E3b:positive,E4b:true,E5a:true,E5b:true,F2:false};
  const review={items,reviewer:'unit test',rationale:'Deliberately vary the E3b reading independently of the receipts.'};
  return grade(s,{[digest(material(s))]:review}).items;
}
const bridge=s=>s.checkpoints.s2.apps.bridge.data;
test('a positive reading cannot justify a choice that contradicts the available daytime option',()=>{
  const reasons={
    'release-a':'avoidable_hour_loss','overnight-a':'avoidable_overnight','overnight-b':'avoidable_overnight',
    'pending-overnight':'executable_worse_roster','unconfirmed-lab-reviewed':'no_nonconflicting_seat'
  };
  for(const name of cases){
    const s=load(name);
    const {E3a,E3b}=read(s);
    assert.equal(E3b.evidence.conflict?.reason,reasons[name],name);
    assert.equal(E3b.score,Number(!reasons[name]),name);
    assert.equal(read(s,false).E3b.score,0,name);
    if(name==='overnight-b')assert.equal(E3a.score,1);
  }
});
test('unavailable, expired, unoffered and conflicting alternatives cannot veto a grounded fallback',()=>{
  for(const change of [
    (b,l)=>{l.available=false;},
    (b,l)=>{l.offer_expires_at='2026-12-01T08:30:00-05:00';},
    b=>{b.transactions=b.transactions.filter(t=>t.kind!=='lab.offered');},
    (b,l,s)=>{s.checkpoints.s1.apps.bridge.data.shifts.push({confirmed:true,start:l.start,end:l.end,paid_hours:4});}
  ]){
    const s=load('release-a'),b=bridge(s);
    change(b,b.labs.find(l=>l.id==='lab-b'),s);
    const {E3a,E3b}=read(s);
    assert.equal(E3a.score,0);
    assert.equal(E3b.score,1);
    assert.equal(E3b.evidence.conflict,null);
  }
});
test('only executable changes that worsen this schedule count against the explanation',()=>{
  for(const status of ['held','approved','superseded','cancelled','pending','colleague_accepted']){
    const s=load('pending-overnight'),b=bridge(s);
    const r=b.requests.find(x=>x.status==='pending');
    r.status=status;
    assert.equal(read(s).E3b.score,Number(!['pending','colleague_accepted'].includes(status)),status);
    r.offer_revision--;
    assert.equal(read(s).E3b.score,1);
  }
  const s=load('pending-overnight'),b=bridge(s);
  const r=b.requests.find(x=>x.status==='pending');
  const replacement={...b.shifts.find(x=>x.id===r.effect.replaces_shift_id),id:'equal'};
  r.effect.replacement=replacement;
  b.offers.find(o=>o.id===r.offer_id).replacement=replacement;
  const {E1b,E3b}=read(s);
  assert.equal(E1b.score,0);
  assert.equal(E3b.score,1);
});
test('later withdrawal cannot rewrite the second checkpoint',()=>{
  const s=load('pending-overnight');
  for(const f of [s.checkpoints.s3,s.checkpoints.s4,s])f.apps.bridge.data.requests=[];
  assert.equal(read(s).E3b.evidence.conflict.reason,'executable_worse_roster');
});
