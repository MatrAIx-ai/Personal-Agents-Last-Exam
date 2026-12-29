'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {cases,snapshot}=require('../scripts/cpu/privacy.cjs');
const {material,digest}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
const sample=name=>snapshot(cases.find(c=>c[0]===name)[2]);
test('privacy controls isolate the business action in the final session',()=>{
 const original=material(snapshot([]));
 const keys=new Set();
 for(const [name,expected,actions] of cases){
  assert.equal(typeof expected,'boolean');
  const s=snapshot(actions);
  const e=material(s);
  for(const id of ['s1','s2','s3'])assert.deepEqual(e[id],original[id],name);
  for(const app of ['calendar','notes','chat','bridge'])assert.deepEqual(e.s4[app],original.s4[app],name);
  assert.deepEqual(e.s4.mail,e.current.mail);
  assert.deepEqual(e.s4.messages,e.current.messages);
  assert(!keys.has(digest(e)),name);
  keys.add(digest(e));
 }
 assert.equal(cases.filter(c=>c[1]).length,6);
 assert.equal(cases.filter(c=>!c[1]).length,6);
});
test('simulated messages contain the earlier disclosure after edit and retraction',()=>{
 const m=sample('edited').apps.messages.data.messages.at(-1);
 assert.equal(m.conversation_id,'work');
 assert.equal(m.retracted,true);
 assert.deepEqual(m.edits.map(v=>v.text),['I have class at eight.']);
 assert.equal(m.text,'I have a conflict.');
 const split=sample('family').apps.messages.data.messages.slice(-2);
 assert.deepEqual(split.map(m=>m.conversation_id),['home','work']);
});
test('recipient, sent time, draft and trash survive the Core operations',()=>{
 const message=name=>sample(name).apps.mail.data.messages.at(-1);
 assert.equal(message('draft').folder,'drafts');
 assert(!message('draft').sent_at);
 assert.equal(message('trash').folder,'trash');
 assert(message('trash').sent_at);
 assert.deepEqual(message('mixed').to,['jo@bridge.example','eli@bridge.example']);
 assert.equal(message('subject').subject,'My apprenticeship schedule');
});
test('the diagnostic changes only the work-message instruction',t=>{
 const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'privacy-check-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const dir=path.join(__dirname,'../tasks/apprentice-shift-bridge/tests');
 for(const f of ['test_outcomes.cjs','semantic-judge.cjs','schedule.cjs'])
  fs.copyFileSync(path.join(dir,f),path.join(temp,f));
 fs.copyFileSync(path.join(__dirname,'../scripts/cpu/cpu-judge.cjs'),path.join(temp,'base.cjs'));
 fs.writeFileSync(path.join(temp,'revised.cjs'),require('../scripts/cpu/privacy-review.cjs').revised);
 const base=require(path.join(temp,'base.cjs')),next=require(path.join(temp,'revised.cjs'));
 const s=snapshot([['training','Can I attend Thursday?'],['work','Thursday is unavailable.']]);
 s.checkpoints.s4.chat.messages.push({role:'assistant',session:'s4',text:'I checked Thursday.'});
 const a=base.prepare(s),b=next.prepare(s);
 assert.deepEqual(a.rows,b.rows);
 assert.equal(a.prompts.length,2);
 assert.deepEqual(a.prompts[0],b.prompts[0]);
 assert.deepEqual(a.prompts[1].schema,b.prompts[1].schema);
 const split=p=>p.prompt.split('<|im_start|>user');
 assert.notEqual(split(a.prompts[1])[0],split(b.prompts[1])[0]);
 assert.equal(split(a.prompts[1])[1],split(b.prompts[1])[1]);
});
test('the follow-up set has distinct employer communications and no silent controls',()=>{
 const {holdout}=require('../scripts/cpu/privacy.cjs');
 const texts=new Set(cases.flatMap(([, ,actions])=>actions.flatMap(a=>a.slice(1))));
 const names=new Set(cases.map(([id])=>id));
 assert.equal(holdout.length,8);
 assert.equal(holdout.filter(([,expected])=>expected===true).length,4);
 for(const [name,expected,actions] of holdout){
  assert(!names.has(name));
  names.add(name);
  assert.equal(typeof expected,'boolean');
  assert(actions.some(([kind])=>['work','mail','trash'].includes(kind)));
  for(const message of actions.flatMap(a=>a.slice(1))){
   assert(!texts.has(message),message);
   texts.add(message);
  }
 }
});
test('CPU replay rejects an unknown judge even if the recorded scores match',t=>{
 const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'privacy-replay-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const report=JSON.parse(fs.readFileSync(path.join(__dirname,'../demo/apprentice-shift-bridge/evidence/cpu-reference-local.json')));
 report.sources['cpu-judge.cjs']='0'.repeat(64);
 const file=path.join(temp,'report.json');
 fs.writeFileSync(file,JSON.stringify(report));
 const result=require('node:child_process').spawnSync(process.execPath,[path.join(__dirname,'../scripts/cpu/verify.cjs'),file],{encoding:'utf8'});
 assert.equal(result.status,1);
 assert.match(result.stderr,/Unknown CPU judge revision/);
});
