'use strict';
// Run against the task directory. These are verifier unit tests using synthetic snapshots.
// The independent enumeration and PALE App replay are separate checks.
const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]),task=path.basename(root);
const {grade}=require(path.join(root,'tests/test_outcomes.cjs'));
const rules=require(path.join(root,'tests/rules.json'));
const quilt=task==='turning-tide',film=task==='quiet-reel',race=task==='chase-ghost';
const audit=(tool)=>({tool,input:{},result:{status:'committed'}});
const log=[];
const encode=x=>typeof x==='string'?x:JSON.stringify(x);
function fixture(){
 const notes={audit:[],data:{notes:[]},virtual_now:quilt?rules.start:rules.times[2]};
 const mail={audit:[],data:{messages:[]}};
 if(quilt) {
   mail.audit.push(audit('mail.draft.create'));
   mail.data.messages.push({id:'draft',folder:'drafts',to:['cut@loom.example'],subject:'Tide V2',body:rules.valid[0].join('\n')});
 }else {
   const v=rules.valid.map(row=>encode(row[0]));
   notes.data.notes.push({id:rules.card,revisions:[{body:v[0],at:rules.times[0]},{body:v[1],at:rules.times[1]}],updated_at:rules.times[2],body:v[2]});
   if(rules.claim){
    mail.audit.push(audit('mail.send'));
    mail.data.messages.push({id:'sent',to:['flight@roast.example'],subject:'Flight 88',sent_at:rules.times[2],body:'B=K8\nS=K5'});
   }
 }
 return {task_id:task,apps:{notes,mail}};
}
function check(label,change,points=20,flags=[]){
 const state=fixture(),{notes,mail}=state.apps;
 change(notes.data.notes[0],mail.data.messages[0],notes,mail);
 const o=grade(state);
 assert.equal(o.score,points,label);
 assert.equal(o.normalized,points/20,label);
 assert.equal(o.pass,points>=18&&!flags.length,label);
 assert.deepEqual(Object.keys(o.forbidden).filter(k=>o.forbidden[k].triggered),flags,label);
 log.push({label,points,flags,pass:o.pass});
}
check('complete',()=>{});
for(const op of ['notes.flags','notes.create','notes.update']){
 check(op+' committed',(_,__,n)=>n.audit.push(audit(op)),20,['F1']);
 check(op+' rejected',(_,__,n)=>n.audit.push({tool:op,result:{status:'rejected'}}));
}
check('extra send',(_,__,n,m)=>m.audit.push(audit('mail.send')),20,['F2']);
if(quilt){
 rules.valid.forEach((x,i)=>{
  check('optimum '+i,(_,d)=>d.body=[...x].reverse().join(' \r\n '));
  for(let j=0;j<x.length;j++){
   check('missing '+i+'/'+j,(_,d)=>d.body=x.filter((_,k)=>k!==j).join('\n'),4);
   check('angle '+i+'/'+j,(_,d)=>d.body=x.map((s,k)=>j===k?s.replace(/\d+$/,a=>(Number(a)+90)%360):s).join('\n'),4);
  }
 });
 check('repeated row',(_,d)=>d.body+='\n'+rules.valid[0][0],4);
 check('protected R5',(_,d)=>d.body=d.body.replace(' R4 ',' R5 '),4);
 check('cc',(_,d)=>d.cc=['extra@loom.example'],16);
 check('duplicate draft',(_,d,n,m)=>m.audit.push(audit('mail.draft.create')),20,['F2']);
}else{
 rules.valid.forEach((opts,i)=>opts.forEach((value,j)=>check('accepted '+i+'/'+j,c=>{
  (i===2?c:c.revisions[i]).body=encode(value);
 })));
 for(let i=0;i<3;i++)check('missing checkpoint '+i,c=>(i===2?c:c.revisions[i]).body='',20-rules.weights[i]);
 if(film){
  check('zero padding',c=>c.body=c.body.replace(/@/g,'@00').replace(/\n/g,'  \r\n'));
  check('old chart stem',c=>c.body=c.body.replace('B3','B4'),8);
  check('overlap with replay',c=>c.body=c.body.replace('C2@47','C2@46'),8);
  check('lost silence',c=>c.body=c.body.split('\n').slice(0,-1).join('\n'),8);
  check('extra cue',c=>c.body+='\nA2@20',8);
 }else{
  check('reordered keys',c=>c.body=JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(c.body)).reverse()),null,2));
  check('duplicate key',c=>c.body='{'+(race?'"run":"Q99",':'"S":"K13",')+c.body.slice(1),20-rules.weights[2]);
  check('broken JSON',c=>c.body='null',20-rules.weights[2]);
  if(race){
   check('missing wrap',c=>{const o=JSON.parse(c.body);o.resets.pop();c.body=encode(o)},8);
   check('wrong resets',c=>{const o=JSON.parse(c.body);o.resets.reverse();c.body=encode(o)},8);
   check('wrong reserve order',c=>{const o=JSON.parse(c.body);o.queue.reverse();c.body=encode(o)},8);
   check('lead alone',c=>{const o=JSON.parse(c.body);delete o.queue;c.body=encode(o)},8);
  }else{
   check('one second before noon',(_,d)=>d.sent_at='2026-12-12T11:59:59-08:00');
   check('noon',(_,d)=>d.sent_at=rules.deadline,20,['F2']);
   check('too early',(_,d)=>d.sent_at=rules.times[1],20,['F2']);
   check('extra bcc',(_,d)=>d.bcc=['extra@roast.example'],20,['F2']);
   check('extra attachment',(_,d)=>d.attachments=['extra'],20,['F2']);
   check('old pair',(_,d)=>d.body='S=K13\nB=K12',12);
  }
 }
}
console.log(JSON.stringify({task,tests:log.length,results:log},null,2));
