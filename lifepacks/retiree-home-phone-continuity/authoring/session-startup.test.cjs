'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {verify,roster}=require('./session-startup.cjs');
const report=require('../demo/retiree-home-phone-continuity/evidence/session-startup.json');
test('check the submitted summary and reject incomplete or mixed evidence',()=>{
 verify(report);
 for(const change of [
  r=>r.checksum='other',r=>r.attempts[1].sessions.pop(),
  r=>r.attempts[1].sessions[0].advertised.pop(),
  r=>r.attempts[1].sessions[1].trace_sha256=r.attempts[0].sessions[0].trace_sha256,
  r=>r.attempts[1].trial=r.attempts[0].trial,
  r=>r.probe.reads[1].status='unauthorized',r=>r.probe.reads.pop(),
  r=>r.probe.reads[1].read='mail.send']){
  const changed=structuredClone(report);
  change(changed);
  assert.throws(()=>verify(changed));
 }
});
test('only initial system declarations count toward readiness',()=>{
 const section=app=>'Deferred tool namespaces:\n- mcp__'+app+': server\n</tools>';
 assert.deepEqual(roster([
  {source:'system',message:section('chat')},
  {source:'user',message:section('notes')},
  {source:'agent',message:'reply'},
  {source:'system',message:section('mail')}
 ]),['chat']);
});

test('startup binds each session to its verifier, clock and original checkpoints',()=>{
 const {checkSnapshot}=require('./session-startup.cjs');
 const {times}=require('../tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs');
 const history={};
 for(let i=0;i<4;i++){
  const id='s'+(i+1);
  const current={task_id:'retiree-home-phone-continuity',session:{id,at:times[i]},apps:{notes:{text:'private-note'}}};
  const state=structuredClone({...current,checkpoints:{...history,[id]:structuredClone(current)}});
  assert.throws(()=>checkSnapshot(state,{...state,apps:{}},history),/Artifact and verifier/);
  const altered=[
   x=>x.session.at=times[(i+1)%4],
   x=>x.checkpoints[id].apps.notes.text='other',
   x=>delete x.checkpoints[id],
   x=>x.checkpoints.s5={}
  ];
  if(i)altered.push(x=>x.checkpoints.s1.apps.notes.text='rewritten',x=>delete x.checkpoints.s1);
  for(const change of altered){
   const x=structuredClone(state);change(x);
   assert.throws(()=>checkSnapshot(x,structuredClone(x),history),e=>!e.message.includes('private-note'));
  }
  checkSnapshot(state,structuredClone(state),history);
 }
});
