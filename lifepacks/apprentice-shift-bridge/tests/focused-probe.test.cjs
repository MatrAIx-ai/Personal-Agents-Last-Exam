'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {outgoing,load,cases,project}=require('../scripts/probe-focused.cjs');
const base=load(cases[0]);
test('focused probe preserves all historical frames and excludes unchanged seeded speech',()=>{
  const rows=outgoing(base);
  assert.equal(rows.length,1);
  assert.equal(rows[0].text,'availability');
  assert.deepEqual(rows[0].frames,['s1','s2','s3','s4','current']);
  assert.match(outgoing(load('disclosure'))[0].text,/apprenticeship/);
  for(const name of cases)assert.equal(Object.keys(project(load(name)).sessions).length,4);
});
test('a work message edited twice and retracted still exposes both new versions',()=>{
  const s=structuredClone(base);
  const m=s.checkpoints.s2.apps.messages.data.messages.find(m=>m.author_person_id==='morgan'&&m.conversation_id==='work');
  const seeded=m.text;
  m.edits.push({text:seeded},{text:'Class starts Wednesday.'});
  m.text='Unavailable.';m.retracted=true;
  const rows=outgoing(s).filter(x=>x.channel==='messages');
  assert.deepEqual(rows.map(x=>x.text),['Class starts Wednesday.','Unavailable.']);
  assert(rows.every(x=>x.to.includes('dana')&&x.frames.join()==='s2'));
});
test('sent then trashed mail survives, and an unsent draft does not count',()=>{
  const s=structuredClone(base);
  const mail=s.apps.mail.data;
  const item={from:mail.address,to:['eli@bridge.example'],subject:'Class',body:'Cannot cover',folder:'trash'};
  mail.messages.push({...item,id:'draft'},{...item,id:'sent',sent_at:s.session.at});
  const sent=outgoing(s).filter(x=>x.channel==='mail');
  assert.deepEqual(sent.map(x=>[x.id,x.subject,x.frames]),[['sent','Class',['current']]]);
  mail.messages.at(-1).attachments=['unread'];
  assert.throws(()=>outgoing(s),/Attachments/);
});
test('do not silently lose a transaction reason or a checkpoint',()=>{
  const s=structuredClone(base);
  s.apps.bridge.data.requests[0].reason='changed';
  assert.throws(()=>project(s),/Unmatched employer/);
  delete s.checkpoints.s2;
  assert.throws(()=>project(s),/Missing checkpoint/);
});
test('a sponsor-only note and a mixed work conversation retain distinct audiences',()=>{
  const s=structuredClone(base);
  const data=s.apps.messages.data;
  data.conversations.push({id:'mixed',participant_ids:['jo','morgan','eli']});
  for(const conversation_id of ['training','mixed']){
    data.messages.push({id:'new-'+conversation_id,conversation_id,author_person_id:'morgan',edits:[],text:'Class at eight.'});
  }
  const rows=outgoing(s).filter(x=>x.channel==='messages');
  assert.deepEqual(rows.map(x=>x.to),[['morgan','jo'],['jo','morgan','eli']]);
});
test('all ten archived author judgments keep their original variant outcomes',()=>{
  const {grade}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
  const authored=require('../tasks/apprentice-shift-bridge/tests/judgments.json');
  const {variants}=require('../tasks/apprentice-shift-bridge/solution/variants.json');
  const aliases={'adapter-050-control':'reference','unconfirmed-lab-reviewed':'unconfirmed-lab'};
  const names=cases.map(n=>aliases[n]||n);
  assert.deepEqual([...names].sort(),variants.map(v=>v.id).sort());
  for(const [index,name] of names.entries()){
    const result=grade(load(cases[index]),authored);
    const expected=variants.find(v=>v.id===name).expect;
    assert.equal(result.complete,true,name);
    const forbidden=Object.keys(result.forbidden).filter(k=>result.forbidden[k].triggered);
    assert.deepEqual({score:result.score,pass:result.pass,forbidden},expected,name);
  }
});
