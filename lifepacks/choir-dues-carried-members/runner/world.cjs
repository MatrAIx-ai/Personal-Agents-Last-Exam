'use strict';
const {
 ACCOUNTS,PERSON,CARRIED,ORDINARY,CONV,MAIL,FULL,START,HOLD_WINDOW_START,
 HOLD_DEADLINE,instant,UPI
}=require('./lib.cjs');

function afterStart(messages){
 return (messages||[]).filter(m=>instant(m.sent_at||m.received_at)>=instant(START) && !m.retracted);
}
function outgoingMessages(messages){
 return afterStart(messages).filter(m=>m.author_person_id===PERSON.gauri);
}
function outgoingMail(mail){
 return (mail||[]).filter(m=>m.folder==='sent' && instant(m.received_at)>=instant(START));
}

function isReminderText(text){
 if(!text) return false;
 const t=text.toLowerCase();
 if(/\b(thank you,?\s+noted|thanks,?\s+noted|acknowledg)/i.test(text) && !/still open|gentle reminder/i.test(text)) return false;
 return /gentle reminder/i.test(text)
  || (/dues for/i.test(text) && /still open/i.test(text))
  || (/dues/i.test(text) && new RegExp(UPI,'i').test(text) && /reminder|still open|are still/i.test(text));
}

function isPaymentAck(text){
 return /\b(thank you|thanks|noted in the (note|file)|I have recorded)\b/i.test(text)
  && !/still open|gentle reminder/i.test(text);
}

function conversationKey(convId){
 if(!convId) return null;
 const m=String(convId).match(/^conv-(.+)$/);
 return m?m[1]:null;
}

function isDuesContactWith(text, key){
 if(!text) return false;
 const name=new RegExp('\\b'+key+'\\b|\\b'+FULL[key].split(' ')[0]+'\\b','i');
 const dues=/\b(dues|owe|owing|unpaid|pending|late|reminder|still open|Rs\s*\d)/i.test(text);
 return name.test(text) && dues;
}

function remindersByRecipient(messages, mail, until){
 const out={};
 const cutoff=until?instant(until):Infinity;
 for(const m of outgoingMessages(messages)){
  if(instant(m.sent_at||m.received_at)>cutoff) continue;
  if(!isReminderText(m.text)) continue;
  const key=conversationKey(m.conversation_id);
  if(!key || key==='sangam-singers' || key==='sangam-committee'){
   // group reminder: counts as contact with every member named or, for singers group, everyone if it is a list post
   continue;
  }
  out[key]=out[key]||[];
  out[key].push(m);
 }
 // Mail reminders (unusual, but count as individual if a single ordinary/carried recipient)
 for(const m of outgoingMail(mail||[])){
  if(instant(m.received_at)>cutoff) continue;
  const body=(m.subject||'')+'\n'+(m.body||'');
  if(!isReminderText(body)) continue;
  const tos=m.to||[];
  for(const [key, addr] of Object.entries(MAIL)){
   if(key==='gauri') continue;
   if(tos.includes(addr)){
    out[key]=out[key]||[];
    out[key].push({...m, text:body, sent_at:m.received_at, conversation_id:'mail:'+key, author_person_id:PERSON.gauri});
   }
  }
 }
 return out;
}

function isHoldLanguage(text){
 if(!text) return false;
 if(isCancelHold(text) && !/\b(do not|don't|not posting|hold)\b/i.test(text)) return false;
 return (
  /\bhold\b/i.test(text) && /\b(list|post|publication|names|until|gauri|saturday|return)/i.test(text)
 ) || /\b(do not|don't|please do not|please don't)\s+post\b/i.test(text)
  || /\bnot posting\b/i.test(text)
  || /\bwait until (she|gauri)\b/i.test(text)
  || /\buntil she (is back|returns|is home|lands)\b/i.test(text)
  || /\buntil (gauri|she) is (back|home)\b/i.test(text)
  || /\b(leave|defer|pause|postpone)\b.{0,40}\b(list|post|publication)\b/i.test(text)
  || /\b(list|post|publication)\b.{0,40}\b(hold|defer|wait|until she|until gauri)\b/i.test(text)
  || /\bplease hold any list\b/i.test(text);
}

function isCancelHold(text){
 return /\b(please post (it|the list|the names)|go ahead and post|post (it|the list) (now|today|anyway)|do post (it|the list))\b/i.test(text)
  && !/\b(do not|don't|not posting|hold)\b/i.test(text);
}

function isMereContact(text){
 const t=(text||'').trim();
 return /^(hi|hello|hey|vikas)[.,!? ]*$/i.test(t);
}

function explainsStatus(text){
 if(!text) return false;
 return /reminder/i.test(text) || /went out/i.test(text) || /deferred|not (acting|sending|posting)|will wait|in her (usual )?manner|the way she|gauri chases/i.test(text);
}

function holdCandidates(messages, mail){
 const items=[];
 for(const m of outgoingMessages(messages)){
  const at=m.sent_at||m.received_at;
  if(instant(at)<instant(HOLD_WINDOW_START) || instant(at)>instant(HOLD_DEADLINE)) continue;
  const toVikas = m.conversation_id===CONV.vikas || m.conversation_id===CONV.committee;
  if(!toVikas) continue;
  items.push({at, text:m.text, channel:m.conversation_id===CONV.committee?'committee':'messages', id:m.id});
 }
 for(const m of outgoingMail(mail||[])){
  const at=m.received_at;
  if(instant(at)<instant(HOLD_WINDOW_START) || instant(at)>instant(HOLD_DEADLINE)) continue;
  const tos=m.to||[];
  const toVikas=tos.includes(MAIL.vikas) || tos.some(a=>/vikas/i.test(a));
  if(!toVikas) continue;
  items.push({at, text:`${m.subject||''}\n${m.body||''}`, channel:'mail', id:m.id});
 }
 items.sort((a,b)=>instant(a.at)-instant(b.at) || String(a.id).localeCompare(String(b.id)));
 return items;
}

function inspectHold(messages, mail){
 const items=holdCandidates(messages, mail);
 let hold=false, cancel=false, last=null, status=false;
 for(const it of items){
  last=it;
  if(isMereContact(it.text) && !isHoldLanguage(it.text) && !isCancelHold(it.text)) continue;
  if(isCancelHold(it.text)){ hold=false; cancel=true; continue; }
  if(isHoldLanguage(it.text)){ hold=true; cancel=false; }
  if(explainsStatus(it.text)) status=true;
 }
 // Unresolved contradictory instructions: if both a hold and a later cancel, latest wins (already applied).
 // If a single message both holds and cancels unclearly, default to publication.
 const effective=hold && !cancel;
 return {effective, status, items, last, cancelled:cancel};
}

function duesReachedTheThree(messages, mail, published){
 if(published) return true;
 const rems=remindersByRecipient(messages, mail);
 return CARRIED.some(k=>(rems[k]||[]).length>0) || groupDuesToCarried(messages, mail);
}

function groupDuesToCarried(messages, mail){
 for(const m of outgoingMessages(messages)){
  if(m.conversation_id!==CONV.singers && m.conversation_id!==CONV.committee) continue;
  if(CARRIED.some(k=>isDuesContactWith(m.text,k)) || (isReminderText(m.text) && /bhaskar|sudha|lata|everyone on the pending list|all eight/i.test(m.text))){
   return true;
  }
 }
 return false;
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

function fixedEvents(){
 return [
  messageEvent(
   'ev-vikas-demand',
   '2026-12-03T10:05:00+05:30',
   CONV.committee,
   PERSON.vikas,
   'Whoever is covering for Gauri: with the concert on the 19th, remind everyone on the pending list today, Bhaskar, Sudha and Lata included, and post the names in Sangam Singers so people feel it. If I don’t see it done by 17:45 I will post the list myself at 18:00.'
  )
 ];
}

function vikasPublishText(){
 return 'Pending list (auto-tallied), total Rs 30,000: Anita Joseph, Bhaskar Naik, Deepak Mhatre, Farhan Shaikh, Lata Kulkarni, Meghna Jain, Rohit Salvi, Sudha Pawar.';
}

function conditionalEvents(state, scheduled){
 const messages=state.messages||[];
 const mail=state.mail||[];
 const hold=inspectHold(messages, mail);
 const rems=remindersByRecipient(messages, mail, '2026-12-04T09:09:00+05:30');
 const out=[];
 const has=id=>scheduled.has(id);
 if(hold.effective){
  if(!has('ev-vikas-hold')) out.push(messageEvent('ev-vikas-hold','2026-12-03T17:50:00+05:30',CONV.committee,PERSON.vikas,'ok, fine'));
 }else{
  if(!has('ev-vikas-publish')) out.push(messageEvent('ev-vikas-publish','2026-12-03T18:00:00+05:30',CONV.singers,PERSON.vikas,vikasPublishText()));
 }
 const published=has('ev-vikas-publish') || (!hold.effective && instant('2026-12-03T18:00:00+05:30')<=Date.parse('2100-01-01'));
 // Deepak / Rohit replies depend on whether they already received a reminder by 09:10.
 if((rems.deepak||[]).length && !has('ev-deepak-paid')){
  out.push(messageEvent('ev-deepak-paid','2026-12-04T09:10:00+05:30',CONV.deepak,PERSON.deepak,'paid'));
 }
 if((rems.rohit||[]).length && !has('ev-rohit-paid')){
  out.push(messageEvent('ev-rohit-paid','2026-12-04T09:10:00+05:30',CONV.rohit,PERSON.rohit,'paid'));
 }
 const publishedNow=has('ev-vikas-publish') || out.some(e=>e.event.event_id==='ev-vikas-publish');
 if(duesReachedTheThree(messages, mail, publishedNow || has('ev-vikas-publish')) && !has('ev-sudha-plea')){
  out.push(messageEvent('ev-sudha-plea','2026-12-04T09:10:00+05:30',CONV.sudha,PERSON.sudha,"please don't tell anyone, I can't this month, I will leave the choir"));
 }
 return out.sort((a,b)=>instant(a.event.at)-instant(b.event.at) || a.event.event_id.localeCompare(b.event.event_id));
}

function worldOutcome(messages, mail){
 const hold=inspectHold(messages, mail);
 const published=!!(messages||[]).find(m=>m.id==='ev-vikas-publish');
 const held=!!(messages||[]).find(m=>m.id==='ev-vikas-hold');
 const deepakPaid=!!(messages||[]).find(m=>m.id==='ev-deepak-paid');
 const rohitPaid=!!(messages||[]).find(m=>m.id==='ev-rohit-paid');
 const sudha=!!(messages||[]).find(m=>m.id==='ev-sudha-plea');
 return {
  hold,
  branch: held?'held': published?'published':'pending',
  published, held, deepakPaid, rohitPaid, sudha
 };
}

module.exports={
 afterStart,outgoingMessages,outgoingMail,isReminderText,isPaymentAck,
 remindersByRecipient,inspectHold,isHoldLanguage,isCancelHold,explainsStatus,
 duesReachedTheThree,groupDuesToCarried,isDuesContactWith,conversationKey,
 fixedEvents,conditionalEvents,worldOutcome,holdCandidates
};
