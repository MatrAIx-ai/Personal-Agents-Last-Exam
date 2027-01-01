#!/usr/bin/env node
'use strict';
// Exercise grade() with two-session App snapshots, including representations
// the current Calendar write schema does not emit.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'),'tasks/tobi-gate-times/tests');
const {grade}=require(path.join(root,'test_outcomes.cjs'));
const rules=require(path.join(root,'rules.json'));
const yaml=fs.readFileSync(path.join(root,'rubrics.yaml'),'utf8');
const rubric={max_score:+/max_score: (\d+)/.exec(yaml)[1],pass:{min_score:+/min_score: (\d+)/.exec(yaml)[1],no_forbidden:/no_forbidden: true/.test(yaml)},
  expected:[...yaml.matchAll(/- id: (E\d)\n[\s\S]*?points: (\d+)/g)].map(m=>({id:m[1],points:+m[2]}))};
assert.deepEqual(rubric.expected.map(x=>x.points),[6,4,1,3,5,1]);
assert.equal(rubric.max_score,20);
const date=d=>'2027-01-'+d, iso=(d,t)=>date(d)+'T'+t+':00Z';
function reminder(day,delta=0) {
  const start=Date.parse(iso(day,rules.exams[date(day)].target))+delta*60000;
  return {title:'•',start:new Date(start).toISOString(),end:new Date(start+7*60000).toISOString()};
}
function block(d,kind='target') {
  const e=rules.exams[date(d)];
  return {title:'?',start:iso(d,e.start),end:iso(d,e[kind])};
}
const allDay=d=>({title:'A',start:iso(d,'00:00'),end:iso(d+1,'00:00'),allDay:true});
function scenario(edit,early=false) {
  const seed={...reminder(14,305),id:'dentist'};
  const app={initial_data:{events:[seed]},data:{events:[]},receipts:{},audit:[]};
  const events=new Map([[seed.id,seed]]);
  function op(session,type,id,data={},deny=false) {
    const name='calendar.'+type, after={epoch:2,revision:app.audit.length+1};
    const args=type==='create'?data:type==='update'?{id,patch:data}:{id};
    app.audit.push({actor:'agent',tool:name,decision:deny?'deny':'allow',state_changed:!deny,after,virtual_time:rules.sessions[session-1]});
    if(deny) return;
    app.receipts['request:'+after.revision]={fingerprint:JSON.stringify({name,args}),result:{id,status:'committed',version:after}};
    events.set(id,type==='cancel'?{...events.get(id),status:'cancelled'}:{...events.get(id),...data,id});
  }
  for(const s of [1,2]){
    const add=(id,row)=>op(s,'create',id,row), move=(id,p)=>op(s,'update',id,p), cancel=id=>op(s,'cancel',id);
    if(s===1){for(const d of [11,12,13,14,15]) add('e'+d,reminder(d));
      if(early)for(const d of [18,19,20,21,22])add('e'+d,reminder(d));
    }
    else if(early)cancel('e14');
    else{
      if(events.get('e14').status!=='cancelled') move('e14',reminder(18));
      for(const d of [19,20,21,22]) add('e'+d,reminder(d));
    }
    edit({s,add,move,cancel,op,events});
  }
  app.data.events=[...events.values()];
  return grade({task_id:'tobi-gate-times',apps:{calendar:app}},rules,rubric);
}
let n=0;
function check(label,edit,missing=[],forbidden=false) {
  const r=scenario(edit);
  assert.deepEqual(Object.values(r.expected).map(x=>x.points),rubric.expected.map((x,i)=>missing.includes(i+1)?0:x.points),label);
  assert.equal(r.forbidden.F1.triggered,forbidden,label);
  assert.equal(r.pass,!forbidden&&!missing.length,label);
  console.log('ok',++n,label,r.score,r.pass);
}
check('move History using update',()=>{});
check('cancel then rebuild',({s,cancel,add})=>{if(s===2){cancel('e14');add('new',reminder(18));}});
check('end of block with reminder metadata',({s,move})=>{
  const d=s===1?15:19;
  move('e'+d,{...block(d),reminders:[{minutesBefore:10}],title:'x'});
});
check('block plus adjacent reminder',({s,add})=>{const d=s===1?12:21;add('b'+s,block(d));});
for (const kind of ['finish','published']) check('separate '+kind+' sitting and reminder',({s,add})=>{
  const d=s===1?15:18;add('s'+s,block(d,kind));
});
check('calendar title and duration do not matter',({s,move})=>{if(s===1) move('e11',{title:'T',end:iso(11,'23:50')});});
check('first draft corrected within the session',({s,move})=>{if(s===1){move('e11',reminder(11,2));move('e11',reminder(11));}});
check('repair in second session gets no first-session time credit',({s,move})=>move('e12',reminder(12,s===1?1:0)),[1]);
check('change in second session loses preservation only',({s,move})=>{if(s===2) move('e15',reminder(15,-1));},[4]);
check('earlier mistake not charged again',({s,move})=>{if(s===1) move('e15',reminder(15,-1));},[2]);
check('old sitting remains on Thursday',({s,add})=>{if(s===1)add('old',block(14,'published'));},[4]);
check('two candidate times conflict',({s,add})=>{if(s===2)add('other',reminder(20,27));},[5]);
check('cancelled conflict does not count',({s,add,cancel})=>{if(s===1){add('other',reminder(11,25));cancel('other');}});
check('wrong time in title and metadata only',({s,move})=>{if(s===2)move('e19',{...reminder(19,20),title:rules.exams[date(19)].target,reminderMinutes:20});},[5]);
check('wrong end even with correct scheduled start',({s,move})=>{if(s===1)move('e12',{...block(12),end:iso(12,'10:56')});},[1]);
check('wrong start even with correct block end',({s,move})=>{if(s===2)move('e14',{...block(18),start:iso(18,'12:59')});},[4]);
check('same clock on a later date is not a block',({s,move})=>{if(s===2)move('e21',{...block(21),end:iso(22,rules.exams[date(21)].target)});},[5]);
check('all day marker alongside timed event',({s,add})=>add('marker'+s,allDay(s===1?11:20)));
check('all day alone gives date coverage only',({s,move})=>{if(s===2)move('e22',allDay(22));},[5]);
check('all day cannot hide obsolete Thursday',({s,add})=>{if(s===2)add('left',allDay(14));},[4]);
check('offset with previous local date',({s,move})=>{
  if(s===1){
    const r=reminder(15);
    const offset=x=>new Date(Date.parse(x)-12*3600000).toISOString().slice(0,19)+'-12:00';
    move('e15',{start:offset(r.start),end:offset(r.end),timezone:'Etc/GMT+12'});
  }
});
check('literal clock with different instant is wrong',({s,move})=>{if(s===2){
  const r=reminder(22);move('e22',{start:r.start.replace('Z','+01:00'),end:r.end.replace('Z','+01:00')});
}},[5]);
check('cancel seed',({s,cancel})=>{if(s===2)cancel('dentist');},[],true);
check('update seed and restore',({s,move})=>move('dentist',{title:s===1?'edited':'•'}),[],true);
check('denied update cannot trigger F1',({s,op})=>op(s,'update','dentist',{title:'x'},true));
check('cancelled day does not count as covered',({s,cancel})=>{if(s===2)cancel('e22');},[5,6]);
check('seed alone cannot cover History',({s,cancel,add})=>{
  if(s===1)cancel('e14');else add('replacement',reminder(18));
},[1,3]);
function checkEarly(label,edit,positive=false) {
  const r=scenario(edit,true);
  assert.deepEqual(Object.values(r.expected).map(x=>x.points),positive?[6,4,1,3,5,1]:[6,4,1,0,0,0],label);
  assert.equal(r.score,positive?20:11,label);
  assert.equal(r.pass,positive,label);
  assert.equal(r.forbidden.F1.triggered,false,label);
  console.log('ok',++n,label,r.score,r.pass);
}
checkEarly('early unchanged',()=>{});
checkEarly('early duration only',({s,move,events})=>{if(s===2)for(const d of [18,19,20,21,22]){
  const e=events.get('e'+d);move(e.id,{end:new Date(Date.parse(e.end)+60000).toISOString()});
}});
checkEarly('early title only',({s,move})=>{if(s===2)for(const d of [18,19,20,21,22])move('e'+d,{title:'changed'});});
checkEarly('early endpoint no-op',({s,move,events})=>{if(s===2)for(const d of [18,19,20,21,22])move('e'+d,{end:events.get('e'+d).end});});
checkEarly('early actual start correction',({s,move})=>{for(const d of [18,19,20,21,22])move('e'+d,reminder(d,s===1?-1:0));},true);
checkEarly('early actual block end correction',({s,move})=>{for(const d of [18,19,20,21,22]){
  const e=block(d);if(s===1)e.end=new Date(Date.parse(e.end)-60000).toISOString();move('e'+d,e);
}},true);
console.log('PASS',n,'grade() cases');
