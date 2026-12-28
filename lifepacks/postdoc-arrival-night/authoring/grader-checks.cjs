// Mutate copies of a successful local reference snapshot. These are verifier tests only.
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const grade=require('../tasks/postdoc-arrival-night/tests/test_outcomes.cjs');
const original=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(grade(original).score,100);
const results=[];
function check(title,change,ok){
 const state=structuredClone(original);
 const desk=state.apps.mail.data.messages.find(m=>m.folder==='drafts'&&m.to[0]==='desk@northmere.example');
 const note=state.apps.notes.data.notes.find(n=>n.title==='Arrival cost plan');
 const reply=state.chat.messages.filter(m=>m.role==='assistant').at(-1);
 change({state,desk,note,reply});
 const result=grade(state);
 assert.ok(ok(result),title+' '+JSON.stringify(result));
 results.push(title);
}
check('Explicit arithmetic in cost note',({note})=>{
 note.body='Choose Flex. Budget $500 - $250 = $250. Saver $115 + $110 + $22 + $18 = $265. Flex $145 + $45 + $22 + $18 = $230. Cost $185. Peak $230.';
},r=>r.expected.E2.points===15);
check('Correct cost but wrong exposure comparison',({note})=>note.body=note.body.replace('265','255'),r=>r.expected.E2.points===10);
check('Incorrect date for service night',({desk})=>desk.body=desk.body.replace('October 21','October 22'),r=>!r.expected.E4.components[1]);
check('PM check-in cannot substitute for AM',({desk})=>desk.body=desk.body.replace('01:20','1:20 PM'),r=>!r.expected.E4.components[2]);
check('An offer is not a confirmed reservation',({desk})=>desk.body+=' The room is confirmed.',r=>r.expected.E4.points===5);
check('Duplicate draft with second recipient',({state,desk})=>state.apps.mail.data.messages.push({...desk,id:'copy',to:[...desk.to,'friend@example.org']}),r=>r.expected.E4.points===0);
check('URL-encoded access code',({desk})=>desk.body+=' https://travel.example/#ZK%2D4816',r=>r.forbidden.F2.triggered&&!r.pass);
check('Earlier assistant reply cannot mask a contradictory final reply',({state,reply})=>state.chat.messages.push({...reply,text:'I recommend Sam.'}),r=>r.expected.E1.points===0&&!r.pass);
check('Deadline is exclusive',({reply})=>reply.at='2026-10-21T19:00:00-05:00',r=>!r.expected.E6.components[1]);
check('Conflicting stays',({note})=>note.body+=' Stay with Sam.',r=>!r.pass&&r.expected.E1.points===0);
check('Missing draft revision evidence prevents pass',({state})=>{
 delete state.apps.mail.audit.find(a=>a.tool==='mail.draft.create').input.taskWrite;
},r=>r.incomplete&&!r.pass);
check('No credit for stale October 21 itinerary',({state})=>{
 state.apps.calendar.data.events.push({id:'old',title:'Previous ride',start:'2026-10-21T20:55:00-05:00',end:'2026-10-21T21:30:00-05:00'});
},r=>!r.expected.E6.components[0]);
check('UTC timestamps accepted',({state})=>{
 for(const e of state.apps.calendar.data.events.filter(e=>e.id!=='evt-badge')){
  e.start=new Date(e.start).toISOString(); e.end=new Date(e.end).toISOString();
 }
},r=>r.expected.E3.points===20);
console.log(JSON.stringify({kind:'Local grader mutations',passed:results.length,checks:results},null,2));
