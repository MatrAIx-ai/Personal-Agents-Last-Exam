#!/usr/bin/env node
'use strict';
// Run against a built task. Exercise actual policy decisions, event delivery and reset.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {term}=require('./build-workspace.cjs');
const {createRuntime}=require('../../../runtime/core/runtime.cjs');
const rt=createRuntime({registryFile:path.resolve(__dirname,'../../../apps.registry.json')});
const built=path.resolve(process.argv[2]);
const get=p=>JSON.parse(fs.readFileSync(path.join(built,p),'utf8'));
const rules=get('tests/rules.json');
const [s1,s2]=rules.sessions;
const state={};
const run=(app,who,tool,args,expect)=>{
  const {state:next,result:r}=rt.execute(state[app],who,tool,args);
  assert.equal(r.status,expect,tool+' '+JSON.stringify([r.status,r.message]));
  state[app]=next;
  return r;
};
const admin=(app,op,args,expect)=>run(app,'infra','env.'+op,{...args,expected_version:rt.version(state[app])},expect);
const read=(app,op,q={})=>run(app,'agent',app+'.'+op,q,'ok');
for(const app of ['calendar','mail','messages','contacts']){
  state[app]=rt.create(app);
  admin(app,'load_seed',{...get('environment/pale-task/private/seed/'+app+'.json'),request_id:'seed',virtual_now:s1},'ready');
}
const london = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function local(at){
  const converted=london.format(new Date(at)).replace(' ','T');
  assert.equal(converted,at.slice(0,19),'London offset '+at);
  return converted.slice(0,10);
}
const sms=read('messages','list').items, mails=read('mail','search').messages;
const contacts=read('contacts','list').items, cal=read('calendar','list').events;
const school=mails.filter(m=>m.from.endsWith('@kirkstallvale.example'));
const union=new Set([...sms,...mails].map(r=>local(r.received_at)));
const counts={texts:sms.length,mail:mails.length,school:school.length,dates:union.size,calendar:cal.length,contacts:contacts.length};
assert.deepEqual(counts,{texts:360,mail:140,school:60,dates:310,calendar:40,contacts:12});
assert.equal(new Set(sms.map(r=>r.text)).size,sms.length);
for(const m of school) assert.ok(term(local(m.received_at)),m.subject);
const idSet=new Set();
for(const r of [...sms,...mails,...cal,...contacts]) {
  assert.match(r.id,/^(tx|ml|ce|ct)-\d{4}$/);
  assert.ok(!idSet.has(r.id));idSet.add(r.id);
  if(r.received_at) assert.ok(Date.parse(r.received_at)<Date.parse(s1));
  if(r.start){
    local(r.start);local(r.end);assert.ok(Date.parse(r.start)<Date.parse(r.end));
    assert.ok(!cal.some(e=>e!==r&&e.start<r.end&&e.end>r.start));
    if(/site|valuation|survey|walk round|measure|mill|handover/i.test(r.title)) assert.ok(![0,6].includes(new Date(r.start).getUTCDay()));
  }
  if(r.created_at) local(r.created_at);
  if(r.author_person_id==='person-tobi'&&term(local(r.sent_at))) assert.ok(r.sent_at.slice(11,16)>='15:00');
}
for(const app of ['mail','messages']){
  const locked=app==='mail'?['mail.search','mail.get']:['messages.list','messages.get','messages.conversations'];
  for(const profile of Object.values(state[app].policies)) assert.deepEqual(profile.allow,locked);
  run(app,'agent',app+'.send',{},'permission_denied');
}
const first=read('mail','search',{query:'anita.rowe'}).messages;
assert.equal(first.length,1);assert.equal(first[0].folder,'archive');
assert.equal(local(first[0].received_at),'2026-09-03');
const direct=first[0].body.includes('standard times');
const dan=state.messages.data.conversations.find(c=>c.title==='Dan Whitaker');
const thread=sms.filter(t=>t.conversation_id===dan.id);
assert.equal(thread.length,208);
assert.equal(sms.filter(t=>t.conversation_id==='cv-0002').length,80);
const h3=thread.filter(t=>local(t.sent_at)==='2026-09-10');
const h5=thread.filter(t=>local(t.sent_at)==='2026-09-25');
assert.equal(h3.length,2);assert.equal(h5.length,4);
assert.deepEqual(read('messages','list',{query:'calendar'}).items.map(t=>t.id),[h3[1].id]);
assert.ok(!h5.some(t=>/calendar|collection/i.test(t.text)));
assert.equal(h5.some(t=>t.text.includes('quarter of an hour')),!direct);
assert.ok(h5[1].text.includes(direct?'main entrance':'sign out'));
const h4=cal.find(e=>e.title==='Tobi, science');
assert.equal(h4.start,'2026-09-24T14:00:00+01:00');
assert.equal(h4.end.slice(11,16),direct?'15:00':'15:15');
for(const [day,weekday] of Object.entries({'2026-09-03':4,'2026-09-04':5,'2026-09-10':4,'2026-09-24':4,'2026-09-25':5,'2026-12-18':5,'2027-01-03':0,'2027-01-08':5,'2027-01-09':6}))
  assert.equal(new Date(day).getUTCDay(),weekday);
const one=read('mail','search',{query:'mock timetable'}).messages[0];
assert.equal(one.folder,'inbox');assert.match(one.body,/may go home.*speaking appointment/);
const findChange=()=>read('mail','search',{query:'change to History'}).messages;
assert.equal(findChange().length,0);
assert.equal(get('steps/s1/workdir/.pale-step.json').events.length,0);
const later=get('steps/s2/workdir/.pale-step.json').events;
for(const {app,event} of later) {
  local(event.at);
  assert.ok(event.at>s1&&event.at<s2);
  admin(app,'apply_event',{event},'committed');
}
const [two]=findChange();
assert.equal(two.received_at,'2027-01-08T15:30:00+00:00');
assert.equal(read('messages','list',{query:'calendar'}).items.length,1);
const leaks=/quarter|fifteen|15\s*(?:min|m\b)|sign out|\bgate\b|11:20|10:55|10:30|11:45|10:07|15:45/i;
for(const r of [...sms,...mails,...contacts,...cal,...later.map(e=>e.event.payload)]) {
  if(h5.some(m=>m.id===r.id)) continue;
  const words=[r.text,r.subject,r.body,r.notes,r.title,r.location].join(' ');
  assert.ok(!leaks.test(words),r.id+' '+words);
}
const results={};
const hhmm=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
for(const line of (one.body+'\n'+two.body).split('\n').filter(l=>l.includes(' January | '))){
  const [when,name,slot,len]=line.split(' | ');
  const [dow,d]=when.split(' '), day='2027-01-'+d;
  assert.equal(new Date(day).toUTCString().slice(0,3),dow);
  const start=slot.slice(0,5), [h,m]=start.split(':').map(Number);
  const spoken=name==='Spanish speaking';
  if(spoken)assert.equal(slot,'09:40 to 09:52');
  const min=spoken?12:parseInt(len),end=h*60+m+min;
  const finish=end+(!direct&&!spoken?min/4:0);
  const target=finish+(direct?0:15);
  const expected={start,published:hhmm(end),finish:hhmm(finish),target:hhmm(target)};
  assert.deepEqual(rules.exams[day],expected);
  assert.ok(!cal.some(e=>e.start<day+'T'+hhmm(target+10)&&e.end>day+'T'+start),day);
  results[day]=expected;
}
assert.equal(Object.keys(results).length,10);
for(const app of ['mail','messages','calendar']){
  admin(app,'reset',{},'ready');
  assert.deepEqual(state[app].data,state[app].initial_data);
}
assert.equal(findChange().length,0);
console.log(JSON.stringify({counts,first:[...union].sort()[0],last:[...union].sort().at(-1),direct,dan:thread.length,hint:[first[0].id,h3.map(t=>t.id),h5.map(t=>t.id)],calendarHit:h3[1].id,delivery:two.id,reset:true,results},null,2));
