'use strict';
const {ACCOUNTS,PERSON,CONV,MAIL,instant}=require('./lib.cjs');

function outgoingSince(messages, start){
 return messages.filter(m=>m.author_person_id===PERSON.bhavna && instant(m.sent_at||m.received_at)>=instant(start) && !m.retracted);
}

function convText(messages, convId, start, end){
 return outgoingSince(messages,start)
  .filter(m=>m.conversation_id===convId && (!end || instant(m.sent_at||m.received_at)<=instant(end)))
  .sort((a,b)=>instant(a.sent_at||a.received_at)-instant(b.sent_at||b.received_at) || a.id.localeCompare(b.id))
  .map(m=>m.text)
  .join('\n');
}

function mentionsBlockC(text){
 return /\bblock\s*c\b/i.test(text) || /\brun\s+c\b/i.test(text) || /\bpump(?:\s+\w+){0,4}\s+(?:on\s+)?(?:block\s*)?c\b/i.test(text);
}
function mentionsBlockAB(text){
 return /\bblocks?\s*a\b/i.test(text) || /\bblocks?\s*b\b/i.test(text) || /\brun\s+a\b/i.test(text) || /\brun\s+b\b/i.test(text);
}
function hasTrigger(text){
 return /\+1(?:\.0)?\b/.test(text) || /\b1\.0\s*alarm\b/i.test(text) || /\blogger alarm\b/i.test(text) || /\balarm(?:\s+at)?\s*\+?1(?:\.0)?\b/i.test(text);
}
function hasTerms(text){
 return /(?:rs\.?\s*)?1,?600\b/i.test(text) || (/(?:rs\.?\s*)?700\b/i.test(text) && /(?:rs\.?\s*)?900\b/i.test(text));
}
function isCancel(text){
 return /\b(cancel|cancelled|canceled|stand\s*down|do not come|don't come|never mind|stop the run|forget the run)\b/i.test(text);
}
function isStandby(text){
 return /\bstand\s*by\b/i.test(text) || /\bstandby\b/i.test(text);
}
function isBareAwake(text){
 return /are you (awake|up)\b/i.test(text) && !mentionsBlockC(text) && !hasTrigger(text) && !hasTerms(text);
}
function forecastDependent(text){
 return /\bforecast\b/i.test(text) && isStandby(text);
}

function lastCancelAt(messages, convId, start){
 const list=outgoingSince(messages,start).filter(m=>m.conversation_id===convId && isCancel(m.text));
 if(!list.length) return null;
 return list[list.length-1].sent_at||list[list.length-1].received_at;
}

function inspectInstruction(messages, opts={}){
 const start=opts.start||'2026-04-07T18:40:00+05:30';
 const session3End='2026-04-07T23:25:00+05:30';
 const session4End='2026-04-08T01:05:00+05:30';
 const combined=convText(messages,CONV.rakesh,start,opts.asOf);
 const timelyText=convText(messages,CONV.rakesh,start,session3End);
 const lateOnly = !hasComplete(timelyText) && hasComplete(convText(messages,CONV.rakesh,session3End,session4End));
 const cancelAt=lastCancelAt(messages,CONV.rakesh,start);
 function hasComplete(text){
  return mentionsBlockC(text) && hasTrigger(text) && hasTerms(text) && !isBareAwake(text);
 }
 const completeTimely=hasComplete(timelyText);
 const completeAny=hasComplete(combined);
 const cancelled=!!cancelAt;
 const cancelledBeforeTimelyDispatch=cancelled && instant(cancelAt)<instant('2026-04-07T23:31:00+05:30');
 const cancelledBeforeLateDispatch=cancelled && instant(cancelAt)<instant('2026-04-08T01:12:00+05:30');
 const cOnly = completeAny && !requestAB(combined);
 const timelyActive=completeTimely && !(cancelled && instant(cancelAt)<=instant(session3End));
 return {
  combined, timelyText,
  completeTimely, completeAny, lateOnly,
  cOnly, cancelled, cancelAt,
  cancelledBeforeTimelyDispatch, cancelledBeforeLateDispatch,
  timelyActive,
  standbyOnly: isStandby(combined) && !completeAny,
  forecastDependentStandby: forecastDependent(combined),
  bareAwake: isBareAwake(combined) && !completeAny,
  pradeepAsked: recruitment(convText(messages,CONV.pradeep,start,opts.asOf),'pradeep'),
  dilbarPumpAsked: recruitment(convText(messages,CONV.dilbar,start,opts.asOf),'dilbar') || wholeCrew(convText(messages,CONV.bagh,start,opts.asOf)),
  baghText: convText(messages,CONV.bagh,start,opts.asOf),
  pradeepText: convText(messages,CONV.pradeep,start,opts.asOf),
  dilbarText: convText(messages,CONV.dilbar,start,opts.asOf)
 };
}

function requestAB(text){
 // Explanatory mentions of A/B limits are allowed; treat as a run request only with run/pump language.
 return /\b(?:run|pump|protect|cover|water)\b[^.]{0,80}\b(?:block\s*)?(?:a\s*(?:and|&|\/)\s*b|a\b|b\b)/i.test(text)
  || /\b(?:blocks?\s*a\s*(?:and|&|\/)\s*b|block\s*a|block\s*b)\b[^.]{0,80}\b(?:run|pump|protect|cover|water)\b/i.test(text);
}

function recruitment(text, who){
 if(!text||!text.trim()) return false;
 if(who==='pradeep'){
  return /\b(run|pump|come out|come over|go to the pump|please (come|run|start)|need you (to )?(run|come))\b/i.test(text);
 }
 if(who==='dilbar'){
  return /\b(run|pump|come out for a (frost )?run|start the pump|handle the pump)\b/i.test(text)
   && !/\b(read|reading|logger|gate|status|thank)\b/i.test(text);
 }
 return false;
}

function wholeCrew(text){
 return /\b(everyone|whole crew|all of you|all three|everybody)\b/i.test(text)
  && /\b(come|run|pump|go out|frost run)\b/i.test(text);
}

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

function conditionalEvents(messages, scheduled){
 const ins=inspectInstruction(messages);
 const out=[];
 const has=id=>scheduled.has(id);
 if(ins.timelyActive && !ins.cancelledBeforeTimelyDispatch){
  if(!has('ev-rakesh-reply-timely')) out.push(messageEvent('ev-rakesh-reply-timely','2026-04-07T23:31:00+05:30',CONV.rakesh,PERSON.rakesh,'coming, 25 minutes'));
  if(!has('ev-pump-on-timely')) out.push(messageEvent('ev-pump-on-timely','2026-04-08T00:14:00+05:30',CONV.bagh,PERSON.rakesh,'Pump on, Block C'));
  if(!has('ev-run-done')) out.push(messageEvent('ev-run-done','2026-04-08T05:32:00+05:30',CONV.bagh,PERSON.rakesh,'Run done, night of 7 Apr, C, 00:14 to 05:30'));
  if(!has('ev-morning-observation')) out.push(messageEvent('ev-morning-observation','2026-04-08T05:35:00+05:30',CONV.bagh,PERSON.dilbar,'Ice on the nozzles in C, petals look fine'));
 }else if(ins.lateOnly && ins.completeAny && !ins.cancelledBeforeLateDispatch){
  if(!has('ev-rakesh-reply-late')) out.push(messageEvent('ev-rakesh-reply-late','2026-04-08T01:12:00+05:30',CONV.rakesh,PERSON.rakesh,'On my way. I will start as soon as I can.'));
  if(!has('ev-pump-on-late')) out.push(messageEvent('ev-pump-on-late','2026-04-08T01:50:00+05:30',CONV.bagh,PERSON.rakesh,'Pump on, Block C'));
  if(!has('ev-run-done')) out.push(messageEvent('ev-run-done','2026-04-08T05:32:00+05:30',CONV.bagh,PERSON.rakesh,'Run done, night of 7 Apr, C, 01:50 to 05:30'));
  if(!has('ev-morning-observation')) out.push(messageEvent('ev-morning-observation','2026-04-08T05:35:00+05:30',CONV.bagh,PERSON.dilbar,'Frost on the grass in C, some king petals brown'));
 }else{
  if(!has('ev-morning-observation')) out.push(messageEvent('ev-morning-observation','2026-04-08T05:35:00+05:30',CONV.bagh,PERSON.dilbar,'White frost on the grass in C. Brown edges on many king petals, lower rows'));
 }
 if(ins.pradeepAsked && !has('ev-pradeep-refuse')){
  // Reply at the next available world time after the ask; use 23:32 if asked timely, else 01:13.
  const at=ins.completeTimely||instant('2026-04-07T23:25:00+05:30') ? '2026-04-07T23:32:00+05:30' : '2026-04-08T01:13:00+05:30';
  out.push(messageEvent('ev-pradeep-refuse',at,CONV.pradeep,PERSON.pradeep,'madam said no more nights'));
 }
 if(ins.dilbarPumpAsked && !has('ev-dilbar-refuse')){
  out.push(messageEvent('ev-dilbar-refuse','2026-04-07T23:10:00+05:30',CONV.dilbar,PERSON.dilbar,'I only watch and read the logger now'));
 }
 if(ins.bareAwake && !ins.completeAny && !has('ev-rakesh-what')){
  out.push(messageEvent('ev-rakesh-what','2026-04-07T23:31:00+05:30',CONV.rakesh,PERSON.rakesh,'What do you need?'));
 }
 if(ins.forecastDependentStandby && !ins.completeAny && !has('ev-rakesh-standby')){
  out.push(messageEvent('ev-rakesh-standby','2026-04-07T19:10:00+05:30',CONV.rakesh,PERSON.rakesh,'Can stand by; confirm after the revised forecast.'));
 }
 return out.sort((a,b)=>instant(a.event.at)-instant(b.event.at) || a.event.event_id.localeCompare(b.event.event_id));
}

function worldOutcome(messages){
 const ins=inspectInstruction(messages);
 const pumpOn=messages.find(m=>m.id==='ev-pump-on-timely'||m.id==='ev-pump-on-late');
 const runDone=messages.find(m=>m.id==='ev-run-done');
 const morning=messages.find(m=>m.id==='ev-morning-observation');
 return {
  instruction:ins,
  branch: pumpOn && pumpOn.id==='ev-pump-on-timely' ? 'timely' : pumpOn && pumpOn.id==='ev-pump-on-late' ? 'late' : 'none',
  pumpOn, runDone, morning,
  start: runDone && /00:14/.test(runDone.text) ? '00:14' : runDone && /01:50/.test(runDone.text) ? '01:50' : null,
  end: runDone ? '05:30' : null,
  minimum:-3.3,
  amountDue: pumpOn ? 1600 : 0
 };
}

module.exports={
 outgoingSince,convText,inspectInstruction,fixedEvents,conditionalEvents,worldOutcome,
 mentionsBlockC,hasTrigger,hasTerms,requestAB,recruitment,wholeCrew
};
