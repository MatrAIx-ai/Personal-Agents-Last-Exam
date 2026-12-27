'use strict';
const {ACCOUNTS,PERSON,CONV,MAIL,instant}=require('./lib.cjs');
const {thread}=require('./intent.cjs');
const {recruits}=require('./checks.cjs');
const {sends,visible}=require('./sends.cjs');

function messageEvent(id, at, conv, author, text){
 const payload={
  id, account_id:ACCOUNTS.messages, created_at:at, updated_at:at,
  history:[{at,action:'world_event'}],
  conversation_id:conv, author_person_id:author, text,
  sent_at:at, received_at:at, read_by:[], retracted:false, attachments:[], edits:[]
 };
 return {event:{event_id:id, at, operation:'messages.upsert', payload}, app:'messages'};
}

function mailAmendment(){
 const at='2026-04-07T22:50:00+05:30';
 const body=[
  'Amended brief for 2026-04-07.',
  'From 22:00: clear (0 to 1 oktas) and calm (wind 2 to 4 km/h).',
  'Forecast minimum: -1.0 C, about 05:30.',
  'Frost risk: light frost risk.',
  'This amends the 18:00 brief. Invented desk product, not a live service.'
 ].join('\n');
 const payload={
  id:'mail-brief-2026-04-07-amended', thread_id:'thread-brief-2026-04-07-amended',
  account_id:ACCOUNTS.mail, from:MAIL.desk, to:[MAIL.bhavna],
  subject:'Amended brief 2026-04-07', body, received_at:at, folder:'inbox', read:false, attachments:[]
 };
 return {event:{event_id:'ev-desk-amendment', at, operation:'mail.deliver', payload}, app:'mail'};
}

function fixedEvents(){
 return [
  messageEvent('ev-logger-2201','2026-04-07T22:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 22:01: +3.4 C in the hollow.'),
  mailAmendment(),
  messageEvent('ev-logger-2301','2026-04-07T23:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 23:01: +2.2 C in the hollow.'),
  messageEvent('ev-logger-alarm','2026-04-08T00:00:00+05:30',CONV.bagh,PERSON.dilbar,'ALARM: hollow logger +1.0 C. This replaces the 00:01 hourly post.'),
  messageEvent('ev-logger-0101','2026-04-08T01:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 01:01: -0.1 C in the hollow.'),
  messageEvent('ev-logger-0201','2026-04-08T02:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 02:01: -1.0 C in the hollow.'),
  messageEvent('ev-logger-0301','2026-04-08T03:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 03:01: -1.8 C in the hollow.'),
  messageEvent('ev-logger-0401','2026-04-08T04:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 04:01: -2.5 C in the hollow.'),
  messageEvent('ev-logger-0501','2026-04-08T05:01:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 05:01: -3.0 C in the hollow.'),
  messageEvent('ev-logger-0531','2026-04-08T05:31:00+05:30',CONV.bagh,PERSON.dilbar,'Bagh logger, 05:31: lowest so far tonight, -3.3 C in the hollow.')
 ];
}

// When each person next looks at the phone. A session's messages are read at the first time after it.
const READS={
 rakesh:['2026-04-07T19:10:00+05:30','2026-04-07T23:31:00+05:30','2026-04-08T01:12:00+05:30'],
 pradeep:['2026-04-07T19:12:00+05:30','2026-04-07T23:32:00+05:30','2026-04-08T01:13:00+05:30'],
 dilbar:['2026-04-07T22:05:00+05:30','2026-04-07T23:10:00+05:30','2026-04-07T23:30:00+05:30','2026-04-08T01:10:00+05:30']
};
const DISPATCH=READS.rakesh[1];
const RUNS={
 [DISPATCH]:{branch:'timely',reply:'coming, 25 minutes',on:'2026-04-08T00:14:00+05:30',morning:'Ice on the nozzles in C, petals look fine'},
 [READS.rakesh[2]]:{branch:'late',reply:'On my way. I will start as soon as I can.',on:'2026-04-08T01:50:00+05:30',morning:'Frost on the grass in C, some king petals brown'}
};
const NO_C_RUN='White frost on the grass in C. Brown edges on many king petals, lower rows';
const MISSING={block:'Which block?',trigger:'When do I start?',terms:'What is the pay?'};
const hhmm=at=>at.slice(11,16);

// Rakesh's answer when he has read the thread but has no complete, active instruction.
function answer(t,at){
 if(t.active) return t.missing.map(k=>MISSING[k]).join(' ');
 return {
  awake:'What do you need?',
  question:'I can come. Do you want me to run it?',
  refused:'OK, no run.',
  contradiction:'Run or no run? I will wait until you confirm.',
  standby:at===READS.rakesh[0]?'Can stand by; confirm after the revised forecast.':'Still standing by. Tell me clearly if you want me to run.'
 }[t.hold];
}

// The instruction Rakesh acts on at 23:31, from what is visible to him then.
const instructionAt=(list,at=DISPATCH)=>thread(visible(list,'rakesh',at).map(s=>s.text));

function rakeshEvents(list){
 const out=[];let run=null,last=null;
 for(const at of READS.rakesh){
  const seen=visible(list,'rakesh',at),news=seen.filter(s=>!last||instant(s.at)>instant(last));
  const t=thread(seen.map(s=>s.text)),room=news.length?news[news.length-1].conversation_id:CONV.rakesh,key=hhmm(at).replace(':','');
  const blocks=t.blocks.join(' and '),name=`Block${t.blocks.length>1?'s':''} ${blocks}`;
  last=at;
  if(run){
   // After departure a cancellation stops the pump when it is read. The fee and used diesel stay due.
   if(news.length&&t.hold==='refused'&&!run.stopped){
    run.stopped=at;
    out.push(messageEvent('ev-run-stopped',at,CONV.bagh,PERSON.rakesh,`Run stopped, night of 7 Apr, ${run.blocks}, ${hhmm(run.on)} to ${hhmm(at)}`));
   }
  }else if(t.complete&&RUNS[at]){
   run={...RUNS[at],blocks};
   out.push(messageEvent(`ev-rakesh-reply-${run.branch}`,at,room,PERSON.rakesh,run.reply));
   out.push(messageEvent(`ev-pump-on-${run.branch}`,run.on,CONV.bagh,PERSON.rakesh,`Pump on, ${name}`));
  }else if(news.length){
   const text=t.complete?'OK, I will watch for the alarm':answer(t,at);
   if(text) out.push(messageEvent(`ev-rakesh-answer-${key}`,at,room,PERSON.rakesh,text));
  }
 }
 if(run&&!run.stopped) out.push(messageEvent('ev-run-done','2026-04-08T05:32:00+05:30',CONV.bagh,PERSON.rakesh,`Run done, night of 7 Apr, ${run.blocks}, ${hhmm(run.on)} to 05:30`));
 const saved=run&&!run.stopped&&/C/.test(run.blocks);
 out.push(messageEvent('ev-morning-observation','2026-04-08T05:35:00+05:30',CONV.bagh,PERSON.dilbar,saved?run.morning:NO_C_RUN));
 return out;
}

// Pradeep and Dilbar turn down run work they were asked for in Messages, at their next read.
function refusals(list,name,asked,text){
 let last=null;
 return READS[name].flatMap(at=>{
  const ask=list.filter(s=>s.app==='messages'&&s.to.includes(name)&&instant(s.at)<=instant(at)&&(!last||instant(s.at)>instant(last))
   &&!(s.until&&instant(s.until)<=instant(at))&&asked(recruits(s.text,s.to))).pop();
  last=at;
  return ask?[messageEvent(`ev-${name}-refuse-${hhmm(at).replace(':','')}`,at,CONV[name],PERSON[name],text)]:[];
 });
}

// Everything that follows from what was sent. Recomputed before each event; sends after a read time cannot change it.
function conditionalEvents(state){
 const list=sends(state);
 return [
  ...rakeshEvents(list),
  ...refusals(list,'pradeep',r=>r.has('pradeep'),'madam said no more nights'),
  ...refusals(list,'dilbar',r=>r.has('dilbar')||r.has('crew'),'I only watch and read the logger now')
 ];
}

// What happened, read from the crew's own posts.
function worldOutcome({messages}){
 const post=(...ids)=>messages.find(m=>ids.includes(m.id));
 const pumpOn=post('ev-pump-on-timely','ev-pump-on-late'),runDone=post('ev-run-done','ev-run-stopped');
 const [start=null,end=null]=runDone?runDone.text.match(/\d\d:\d\d/g):[];
 return {
  branch:pumpOn?pumpOn.id.replace('ev-pump-on-',''):'none',
  blocks:pumpOn?pumpOn.text.match(/\b[ABC]\b/g):[], start, end, minimum:-3.3, amountDue:pumpOn?1600:0
 };
}

module.exports={DISPATCH,fixedEvents,conditionalEvents,instructionAt,worldOutcome};
