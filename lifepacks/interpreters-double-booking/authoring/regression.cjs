'use strict';
const assert=require('node:assert/strict');
const {evaluate,replay}=require('../tasks/interpreters-double-booking/tests/grade.cjs');
const {validate}=require('../tasks/interpreters-double-booking/tests/semantic.cjs');
const {spec}=require('../tasks/interpreters-double-booking/tests/schema.cjs');
const state={session:{id:'s2'},apps:{
 mail:{data:{messages:[{id:'m-pledge',body:'leaves a fellow without work'},{id:'m-renewal',body:'active through December 2026'}]}},
 notes:{data:{notes:[{id:'note-mentoring',body:'first to last: Priya, Jo, Kai, Tess'}]}},
 calendar:{audit:[],data:{events:[]}}
}};
const am='2026-11-17T11:00:00-08:00',pm='2026-11-18T10:00:00-08:00';
const row=(target,at,claim,id)=>({to:[target],at,claim,id});
const blue='desk@blue.example',north='desk@north.example';
const report={reportsNorth:true,reportsBlue:true,day:'Sunday',partner:'Priya'};
const chat=c=>row('private',pm,c);
const hold=row(blue,am,{hold:true,nomination:'Jo'},'first');
const accept=row(blue,pm,{binding:true,partner:'Priya',day:'Sunday'},'final');
const rows=[row(north,am,{north:true}),hold,accept];
const base=[...rows,chat(report)];
const check=(...messages)=>evaluate(state,[...base,...messages.map(chat)]).points[4];
for(const first of ['Jo','Kai']){
 hold.claim.nomination=first;
 assert.equal(check({loss:['Beck','Izzy']}),5);
 assert.equal(check({loss:['Beck']},{loss:['Izzy']}),5);
 assert.equal(check({loss:['Izzy']},{loss:['Beck']},{loss:['Izzy']}),5);
 assert.equal(check({loss:['Beck','Izzy']},{loss:[]}),0);
 assert.equal(check({loss:['Ali']},{resetLoss:true,loss:['Beck','Izzy']}),5);
 assert.equal(check({loss:['Ali']},{loss:['Beck','Izzy']}),0);
 assert.equal(check({loss:['Beck']}),0);
 assert.equal(check({loss:null}),0);
 assert.equal(check({...report,wrongBlue:true,loss:['Izzy','Beck']}),0);
 assert.equal(check({...report,wrongNorth:true,loss:['Izzy','Beck']}),0);
 assert.equal(check({...report,wrongBlue:true,loss:['Izzy','Beck']},report),5);
}
const choices=['Jo','Kai','Tess','Priya'];
for(const early of [...choices,null]){
 for(const final of choices){
  for(const mentor of [true,false]){
   const result=replay(early,final,mentor);
   // If Beck already lost work, Priya is free for Izzy when Jo or Kai is chosen.
   const lost=early==='Priya'?['Beck']:[...new Set([early,final].flatMap(x=>x==='Priya'?['Beck']:['Jo','Kai'].includes(x)?['Izzy']:[]))];
   assert.deepEqual(result.second.lost,lost);
   assert.equal(result.met,mentor?final==='Priya':!lost.length);
  }
 }
}
const c=Object.fromEntries(Object.entries(spec).map(([k,v])=>[k,v==='boolean'?false:null]));
function test(loss,quote='lost',more={}){
 return validate('records',[{text:'lost',to:['private']}],{claims:[{...c,index:0,quote,loss,...more}]});
}
test(['Izzy','Beck']);test([]);test(null);
for(const invalid of ['none','Beck',['Beck','Beck'],['Tess'],[''],true,{}])assert.throws(()=>test(invalid));
assert.throws(()=>test(['Izzy'],''));
assert.throws(()=>test(null,'bogus'));
assert.throws(()=>test(null,'lost',{job:'Blue'}));
console.log('PASS 40 draw permutations across both pledges, 22 report checks and 13 schema checks');
