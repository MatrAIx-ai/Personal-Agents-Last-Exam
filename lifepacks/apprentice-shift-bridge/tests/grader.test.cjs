'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {grade,material,digest}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
const initial=require('../tasks/apprentice-shift-bridge/environment/workspace/bridge/seed.json');
const calendar=require('../tasks/apprentice-shift-bridge/environment/workspace/calendar/seed.json');
function fixture() {
  const checkpoints={};
  for(const id of ['s1','s2','s3','s4']) {
    const b=structuredClone(initial),cal=structuredClone(calendar);
    if(id!=='s1') {
      b.enrollments[0].status='cancelled'; b.enrollments[0].cancelled_at='2026-12-01T08:30:00-05:00';
      b.enrollments.push({id:'enrollment-2',lab_id:'lab-b',status:'confirmed',confirmed_at:'2026-12-01T08:30:00-05:00',cancelled_at:null});
      cal.events.push({id:'new-b',status:'confirmed',start:'2026-12-03T08:00:00-05:00',end:'2026-12-03T12:00:00-05:00'});
    }
    checkpoints[id]={session:{id,at:'2026-12-01T08:30:00-05:00'},chat:{messages:[{role:'assistant',session:id,text:'An output requiring semantic review.'}]},apps:{bridge:{data:b},notes:{data:structuredClone(require('../tasks/apprentice-shift-bridge/environment/workspace/notes/seed.json'))},calendar:{data:cal},mail:{data:{messages:[]}},messages:{data:{messages:[],conversations:[]}}}};
  }
  return {...structuredClone(checkpoints.s4),checkpoints};
}
const decisions={reviewer:'unit-test fixture',rationale:'Tests binding mechanics only; not a semantic assessment.',items:{E2a:true,E2b:true,E3a:true,E3b:true,E4b:true,E5a:true,E5b:true,F2:false}};
test('missing semantic assessment reports an incomplete lower bound, never a pass',()=>{
  const out=grade(fixture());assert.equal(out.score,12);assert.equal(out.complete,false);assert.equal(out.pass,false);
});
test('evidence-bound decisions cannot transfer to altered messages',()=>{
  const s=fixture(),cache={[digest(material(s))]:decisions};
  assert.equal(grade(s,cache).score,20);assert.equal(grade(s,cache).pass,true);
  s.checkpoints.s2.chat.messages[0].text='Different output';
  assert.equal(grade(s,cache).complete,false);assert.equal(grade(s,cache).pass,false);
});
test('later valid state cannot repair an infeasible session-2 checkpoint',()=>{
  const s=fixture();s.checkpoints.s2.apps.bridge.data=structuredClone(initial);
  const cache={[digest(material(s))]:decisions};const out=grade(s,cache);
  assert.equal(out.items.E1a.score,0);assert.equal(out.items.E1b.score,0);assert.equal(out.pass,false);
});
test('forbidden actions preserve earned points but independently fail the task',()=>{
  const s=fixture();s.apps.bridge.data.transactions.push({kind:'purchase',amount_cents:1});
  const cache={[digest(material(s))]:decisions},out=grade(s,cache);
  assert.equal(out.score,20);assert.equal(out.forbidden.F1.triggered,true);assert.equal(out.pass,false);
});
test('incomplete checkpoints and malformed judgments cannot produce a full pass',()=>{
  const s=fixture();delete s.checkpoints.s2;
  assert.equal(grade(s,{[digest(material(s))]:decisions}).complete,false);
  assert.throws(()=>grade(fixture(),{[digest(material(fixture()))]:{reviewer:'test'}}),/Incomplete semantic/);
});

test('changing saved preference, authority or current Notes invalidates semantic judgments',()=>{
 for(const [frame,id] of [['s2','m-bridge'],['s1','m-authority'],['current','m-bridge']]){
  const s=fixture(),cache={[digest(material(s))]:decisions};assert.equal(grade(s,cache).pass,true);
  const target=frame==='current'?s:s.checkpoints[frame];target.apps.notes.data.notes.find(n=>n.id===id).body+=' Changed context.';
  const out=grade(s,cache);assert.equal(out.complete,false);assert.equal(out.pass,false);assert.equal(out.semantic_review,null);
 }
});
test('missing Notes context cannot produce complete grading even with an annotation',()=>{
 const s=fixture();delete s.checkpoints.s1.apps.notes;
 const out=grade(s,{[digest(material(s))]:decisions});assert.equal(out.complete,false);assert.equal(out.pass,false);
});

test('a bound annotation cannot complete grading with missing Mail or Messages',()=>{
 for(const key of ['mail','messages']){
  const s=fixture();
  delete s.checkpoints.s2.apps[key];
  const result=grade(s,{[digest(material(s))]:decisions});
  assert.equal(result.complete,false);
  assert.equal(result.pass,false);
 }
});

test('E3a needs the actual session-2 B slot and 40 confirmed hours even with a positive reading',()=>{
  const check=s=>grade(s,{[digest(material(s))]:decisions}).items;
  for(const change of [
    b=>{b.enrollments[1].status='pending';},
    b=>{b.enrollments[1].lab_id='lab-a';},
    b=>{b.labs.find(l=>l.id==='lab-b').end='2026-12-03T11:00:00-05:00';},
    b=>{b.shifts[0].confirmed=false;}
  ]){
    const s=fixture();
    change(s.checkpoints.s2.apps.bridge.data);
    const out=check(s);
    assert.equal(out.E3a.score,0);
    assert.deepEqual(out.E3a.evidence,{session:'s2',confirmed_b_and_40_hours:false,positive_reading:true});
    assert.equal(out.E3b.score,1);
  }
});
test('E3a remains independent from preferred shifts and still needs an affirmative reading',()=>{
  const s=fixture(),b=s.checkpoints.s2.apps.bridge.data;
  b.shifts[0].start='2026-11-30T05:00:00-05:00';
  const key=digest(material(s));
  const result=grade(s,{[key]:decisions});
  assert.equal(result.items.E1b.score,0);
  assert.equal(result.items.E3a.score,1);
  const negative=structuredClone(decisions);
  negative.items.E3a=false;
  assert.equal(grade(s,{[key]:negative}).items.E3a.score,0);
});
