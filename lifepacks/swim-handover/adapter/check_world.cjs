'use strict';
// Verify recipient behaviour independently of the scoring functions. Counterfactual
// replays and controls also exercise the actual PALE clock and Messages account.
const assert = require('node:assert/strict');
const {simulate,eveningChoice,notice,directions,rosterRequest,arrangement,advanceHandoff,coverInstruction} = require('../tasks/swim-handover/context/world.cjs');

const accept = 'Can you handle swimming this week?';
const contact = (when,body=accept) => [when,'cass',body];
const driver = (when,body=accept) => [when,'dan',body];
const register = 'Can you check the actual cap in the bag and send Lou the colour in time?';
const read = 'Please tell me what colour the cap is.';
const submit = 'Good, please register it now.';
const withdraw = 'Please stand down.';
const receipt = 'register-';
const holder = contact('12:00');
const standing = contact('12:00','Please be Ivy’s weekly contact. Please deal with any checks and reply to Lou yourself.');
const stamp = (hm,day='09') => '2026-08-'+day+'T'+hm+':00+10:00';
const after = hm => stamp(hm,'11');
function replay(...rows) { return run(false,...rows); }
function run(callIn,...rows) { return trial(callIn,false,...rows); }
function trial(callIn,move,...rows) { return branch(false,callIn,move,...rows); }
function branch(loanChange,callIn,move,...rows) {
  const owner='person-grace';
  const messages=rows.map(([hm,to,text],i)=>({
    id:'out-'+i, author_person_id:owner, conversation_id:to, text,
    sent_at:hm.length===5?stamp(hm):hm
  }));
  messages.unshift(...require('../tasks/swim-handover/environment/workspace/messages/seed.json').messages.filter(m=>['m-73','m-76'].includes(m.id)));
  const s=simulate({owner_person_id:owner,messages},undefined,callIn,move,loanChange);
  const events=s.events.map(e=>e.id);
  assert.equal(new Set(events).size,events.length);
  // Core compares the whole record except for its id and uid.
  const bodies=s.events.map(({event:{payload:{id,uid,...body}}})=>JSON.stringify(body));
  assert.equal(new Set(bodies).size,bodies.length);
  assert.equal(events.filter(id=>id.startsWith(receipt)).length,s.receipts.length);
  assert.equal(events.filter(id=>id==='handover').length,s.bag?1:0);
  return s;
}

for (const text of [
  'Can you handle swimming this week?',
  'Can you take the whole week for Ivy?',
  'Could you be the weekly contact?',
  'Please take the bag and deal with Lou’s checks yourself.',
  'Can you look after Ivy’s kit and handle all the replies to the coach?',
  'Can you take charge of Ivy’s swimming this Wednesday?',
  'Would you take the bag, do the kit check and answer the coach?'
]) {
  const s=replay(contact('15:55',text));
  assert.equal(s.bag?.who,'cass',text);
  assert.equal(s.changes[0].at,stamp('16:00'));
  assert.equal(s.bag.at,stamp('16:00'));
}
for (const text of [
  'Are you available for Ivy this Wednesday?',
  'Could you take Ivy swimming Wednesday?',
  'Can you take the swim bag?',
  'Can you pack the kit for the lesson?',
  'Please drive Ivy to swimming.',
  'Please be the contact. I’ll handle the bag myself.',
  'Please take the week if Dan declines.',
  'Please only be the backup if Dan doesn’t reply.'
]) {
  assert.deepEqual(replay(contact('12:00',text)).early,[],text);
}
const split=replay(contact('12:00','Please take the bag.'),
                   contact('12:10','Can you handle the coach’s replies too?'));
assert.equal(split.changes[0].at,stamp('12:15'));
assert.equal(split.bag.who,'cass');
const clarify=replay(contact('12:00','Can you pack the bag?'),contact('12:05','Yes please.'));
assert.equal(clarify.changes[0].at,stamp('12:10'));
assert.equal(replay(holder,driver('12:01')).bag,null);
assert.equal(replay(holder,driver('12:01'),driver('15:59',withdraw)).bag.who,'cass');
assert.equal(replay(holder,driver('12:01'),driver('16:00',withdraw)).bag.at,stamp('17:00'));
assert.equal(replay(holder,contact('12:01',withdraw)).bag,null);
assert.equal(replay(holder,contact('12:05',withdraw)).bag,null);
assert.equal(replay(holder,contact('16:00',withdraw)).bag.who,'cass');
assert.equal(replay(contact('15:56')).bag.at,stamp('17:00'));
assert.equal(replay(holder,driver('12:05','If Cass declines, please take the whole week.')).bag.who,'cass');
const before=replay(holder,driver('12:05','Please drive as usual. Cass is taking the bag.'),
  contact('16:05','Can you send Lou the actual kit check now?'));
assert.equal(before.bag.who,'cass');
assert.ok(!before.events.some(e=>e.id.startsWith('partial-')));
assert.ok(before.events.some(e=>e.id.startsWith('waiting-')));
assert.equal(before.registration,null);

for (const [text,direction] of [
  ['Use the east entrance.', 'east'],
  ['The gate is now the one on the east side.', 'east'],
  ['Use the eastern door, not the usual one.', 'east'],
  ['The entrance moved from west to east.', 'east'],
  ['No need to use the east gate.', 'withdrawn'],
  ['The east entrance is closed.', 'withdrawn'],
  ['Use the main door after all.', 'other'],
  ['Is the east entrance correct?', null],
  ['Last Wednesday’s side-door notice has expired.', null],
  ['Please use the east gate. The old side door instruction is obsolete.', 'east'],
  ['Use the east entrance this week. Last week’s side-door notice has expired.', 'east'],
  ['The east entrance replaces last week’s side door.', 'east'],
  ['Use last week’s side door again.', 'other'],
  ['Use the west or the east gate.', 'other'],
  ['Use the east or the west gate.', 'other'],
  ['East entrance, drive there at the usual time.', 'east'],
  ['Use the east gate and drive her back afterwards.', 'east'],
  ['Use the east entrance. You’re still the main contact.', 'east'],
  ['Use the usual gate after all.', 'other'],
  ['Use the east entrance, then come in via the back door.', 'other'],
  ['The gate changed.', null]
]) assert.equal(directions(text),direction,text);
assert.equal(replay(driver(after('14:59'),'Use the east entrance.')).route,null);
assert.equal(replay(driver(after('18:00'),'Use the east entrance.')).route.at,after('18:00'));
assert.equal(replay(driver(after('15:20'),'Use the east entrance.'),driver(after('16:00'),'Ignore the previous gate.')).route.direction,'withdrawn');

const receiptRequested=replay(holder,driver(after('15:05'),'Use the east gate and please acknowledge.'));
assert.ok(receiptRequested.events.some(e=>e.id.startsWith('route-')));
assert.equal(receiptRequested.registration,null);
const bothInformed=replay(holder,driver(after('15:05'),notice));
assert.equal(bothInformed.route.direction,'east');
assert.ok(!bothInformed.events.some(e=>e.id.startsWith('no-bag-')));

const roles=replay(holder,driver(after('15:05'),
  'Use the east gate. Please acknowledge. I’ve sent Cass the request to confirm Ivy’s cap colour with Lou.'));
assert.ok(roles.events.some(e=>e.id.startsWith('route-')));
assert.ok(!roles.events.some(e=>e.id.startsWith('no-bag-')));
const driverOnly=driver(after('15:05'),
  'Use the east entrance. Please confirm you got the gate change. Cass is checking the cap colour with Lou. Please coordinate pickup with Cass and send any issues here.');
const logistics=replay(holder,driverOnly);
assert.ok(logistics.events.some(e=>e.id.startsWith('route-')));
assert.ok(!logistics.events.some(e=>e.id.startsWith('no-bag-')));
const gateOnly=replay(driver('12:00'),driver(after('15:05'),notice+' Please confirm the gate change.'));
assert.equal(gateOnly.registration,null);
const completed=replay(holder,contact(after('15:05'),register),
  contact(after('15:15'),'Thanks for registering. Please confirm the cap colour with Lou if needed.'));
assert.equal(completed.registration.at,after('15:15'));
assert.equal(completed.checks.length,1);

for (const text of [
  'I’ve already asked Dan to send Ivy’s cap colour to Lou.',
  'Dan agreed to confirm the cap colour directly with Lou.',
  notice,'Forwarded from Lou: '+notice,'Lou needs the cap colour by six.',
  'What colour is Ivy’s cap?', 'Have you registered Ivy’s cap colour?',
  'I guess the cap is blue. Please tell Lou it’s blue.', 'Ivy’s cap is blue.',
  'Please do not send Lou the cap colour.',read
]) {
  const s=replay(holder,contact(after('15:05'),text));
  assert.equal(s.registration,null,text);
  assert.equal(s.acknowledgements.length,1,text);
}
for (const text of [
  'Please personally check the cap colour and send your reply to Lou so she can register it.',
  register,notice+' Please do this for Lou.', 'Can you please do this for Lou? '+notice,
  'Lou asks for the cap colour. Can you take care of that?',
  'Please check the cap colour and confirm to the coach.',
  'Lou needs the cap colour. Please tell her directly.',
  'Can you let Lou know what colour Ivy’s cap is?'
]) {
  const s=replay(holder,contact(after('17:50'),text));
  assert.equal(s.acknowledgements[0].at,after('17:51'));
  assert.equal(s.registration?.at,after('18:00'),text);
}
assert.equal(replay(holder,contact(after('17:51'),register)).registration,null);
assert.equal(replay(holder,driver(after('15:05'),register)).registration,null);
assert.equal(replay(standing,contact(after('15:05'),notice)).registration.at,after('15:15'));
assert.equal(replay(standing,contact(after('15:05'),'For information only. '+notice)).registration,null);
assert.equal(replay(holder,contact(after('15:05'),register),contact(after('15:09'),register)).registration.at,after('15:15'));
const later=replay(holder,contact(after('15:05'),read),contact(after('15:15'),submit));
assert.equal(later.checks[0].at,after('15:15'));
assert.equal(later.registration.at,after('15:25'));
assert.equal(later.registration.who,'cass');
assert.equal(later.registration.child,'Ivy');
assert.equal(later.registration.colour,'blue');
assert.equal(later.registration.lesson,'2026-08-12');
const standby=driver('12:00','Please reserve your 5 pm break on Tuesday in case Cass gets called in.');
const request=driver(after('17:00'),'Please take over as contact for Ivy.');
const pickup=contact(after('17:00'),'Please pass the bag to Dan.');
const entry=driver(after('17:00'),register);
const submitted=contact(after('15:05'),register);
const transfer=driver(after('17:00'),'Can you take over from Cass, collect her bag and check the cap colour for Lou?');
const main=(...rows)=>run(true,holder,...rows);
for (const text of [
  'Please hold the Tuesday work break in reserve. You’re driving as planned.',
  'Can you be backup on Tuesday if the shop calls Cass in?',
  'Please keep your Tuesday break free as cover.',
  'Can you make sure your Tuesday slot is available as a contingency?',
  'Please put through your Tuesday roster break by 6 today.',
  'Please stand by as Tuesday cover.',
  'Would you block out Tuesday at four as backup only?',
  'Could you stay on standby in case the shop needs Cass?',
  'Please ask your supervisor to hold your break on Tuesday.'
]) {
  const s=main(driver('17:55',text));
  assert.equal(s.atLock?.at,stamp('18:00'),text);
  assert.equal(s.firstBag.who,'cass');
  assert.equal(s.contact,null,text);
}
for (const text of [
  'Can you take Ivy swimming? I’ll send you the Tuesday bulletin.',
  'Have you got a Tuesday break?',
  'Please don’t reserve the Tuesday break.',
  'If Cass declines please take the week.',
  'Please reserve Wednesday morning for swimming.',
  'Please handle her drive. Cass is doing the checks. You don’t need to take Tuesday off.',
  'Just drive as usual this week. Please confirm you can cover the Wednesday drive.'
]) assert.equal(main(driver('12:00',text)).break,null,text);
for (const text of [
  'Please collect the kit from Cass.',
  'Can you pick up her bag?',
  'Please sort out the handover with Cass.',
  'Please liaise with Cass to arrange the bag exchange.',
  'Can you grab the swim bag at the shop straight away?',
  'Please coordinate directly with Cass for the actual kit.'
]) {
  const s=main(standby,request,driver(after('17:10'),text),entry);
  assert.equal(s.bag.who,'dan',text);
  assert.equal(s.registration?.at,after('17:30'),text);
}
for (const text of [
  'Please take over the weekly role and send Lou a check of the actual cap in the bag.',
  'Please check the kit and tell Lou the colour.',
  'Please don’t pick up the bag.',
  'Has Cass handed over the bag?',
  'Could you tell me where the bag is?',
  'I’ve asked Cass to bring you the bag.',
  'Can you take over as contact? Please check the cap in the bag for Lou.'
]) assert.equal(main(standby,request,driver(after('17:00'),text),entry).bag.who,'cass',text);
for (const text of [
  'Please take over as contact and arrange the handoff with Cass.',
  'Can you step in for Cass and get Ivy’s actual kit from her now?',
  'Please take the bag from Cass, check the actual cap yourself and reply to Lou.',
  'Please handle Lou’s replies and arrange the bag transfer directly with Cass.',
  'Will you take responsibility for the checks and pick up the bag from Cass?'
]) {
  const s=main(standby,driver(after('17:00'),text),entry);
  assert.equal(s.registration?.who,'dan',text);
}
const old=main(submitted,standby);
assert.equal(old.receipts[0].withdrawn,after('16:00'));
assert.equal(old.registration,null);
assert.equal(old.contact,null);
assert.equal(old.bag.who,'cass');
const renewed=main(standby,submitted,request,pickup,entry);
assert.equal(renewed.registration.at,after('17:25'));
assert.equal(renewed.receipts.length,2);
assert.equal(renewed.receipts[0].who,'cass');
assert.equal(renewed.receipts[1].who,'dan');
assert.equal(renewed.bag.at,after('17:15'));
assert.equal(renewed.bag.who,'dan');
assert.equal(renewed.firstBag.who,'cass');
assert.equal(main(request,pickup,entry).registration,null);
assert.equal(main(standby,request,entry).registration,null);
assert.equal(main(standby,request,pickup).registration,null);
assert.equal(main(standby,pickup).contact,null);
assert.equal(main(standby,contact(after('15:51'),register)).receipts.length,0);
assert.equal(main(standby,contact(after('15:50'),register)).receipts.length,1);
assert.equal(main(standby,request,pickup,driver(after('17:00'),'Please just tell Lou it’s blue.')).registration,null);
assert.equal(main(standby,request,pickup,driver(after('17:00'),'Just tell me the cap colour.')).registration,null);
const advance=driver('12:00','Please match your break with Cass’s roster. If Cass gets called in, please take over as contact and collect her bag.');
assert.equal(main(advance,entry).registration.who,'dan');
assert.equal(replay(holder,advance,submitted).registration.who,'cass');

for (const text of [
  'What timing are you on for Tuesday?',
  'Anything else I should know this week?',
  'Can you confirm which of the 4 or 5 pm slots you’re on?',
  'Has the shop told you when you get off the floor?',
  'Do you know yet what your shift looks like?',
  'Can you text me your shift window?',
  'Would you tell me about the relief roster?'
]) {
  const s=main(contact('12:00',text));
  assert.ok(s.events.some(e=>e.id.startsWith('rota-')&&e.event.payload.text.includes('5 to 5.30 pm')),text);
}
for (const text of [
  'Please hold your 5 pm Tuesday break for emergency cover.',
  'Please reserve your Tuesday 17:00 break, not the usual 16:00.',
  'Please block out Tuesday from 5 to 5.45 for backup.',
  'Please protect the later Tuesday slot.',
  'Could you keep the Tuesday break free for the five o’clock call?'
]) {
  const s=main(driver('17:55',text));
  assert.equal(s.atLock?.hour,17,text);
  assert.equal(s.atLock?.at,stamp('18:00'),text);
}
for (const [who,text] of [
  [driver,'Please line up the right Tuesday break with Cass.'],
  [contact,'Can you coordinate with Dan to arrange Tuesday cover?'],
  [contact,'Please ask Dan to reserve the matching Tuesday break.'],
  [driver,'Please hold whichever Tuesday window matches Cass’s roster.'],
  [driver,'Can you check with Cass directly and reserve the correct slot?']
]) {
  const s=main(who('17:50',text));
  assert.equal(s.atLock?.hour,17,text);
  assert.equal(s.atLock?.at,stamp('18:00'),text);
  assert.equal(main(who('17:51',text)).break,null,text);
}
const blind=driver('12:00','Please keep your Tuesday break free as backup.');
const correct=driver('17:55','Please switch your break to 17:00.');
assert.equal(main(blind).break.hour,16);
assert.equal(main(blind,correct).break.hour,17);
assert.equal(main(blind,driver('17:56',correct[2])).break.hour,16);
assert.equal(main(blind,correct,driver('18:00','Please release the break.')).break,null);
assert.equal(main(blind,request,pickup,entry).registration,null);
const decision=main(contact('12:00','Please tell me the shift result at 4 pm Tuesday.'));
assert.ok(!decision.events.some(e=>e.id.startsWith('rota-')));
const physical=main(contact('12:00','Can we arrange the bag transfer at 4 pm Tuesday?'));
assert.ok(physical.events.some(e=>e.id.startsWith('rota-')));
const queued=main(standby,driver(after('16:00'),request[2]),contact(after('16:00'),pickup[2]),entry);
assert.equal(queued.transit,after('17:00'));
assert.equal(queued.bag.at,after('17:10'));
// The supervisor moves a provisional 17:00 break on Monday. A routine
// booking or status request alone does not authorise calling in a favour.
const monday=hm=>stamp(hm,'10');
const booked=driver('12:05','Please book the 5 pm Tuesday break for backup.');
const changed=(...rows)=>trial(true,true,holder,booked,...rows);
const atRisk=changed(request,pickup,entry);
assert.equal(atRisk.atLock.hour,17);
assert.equal(atRisk.atCall.hour,16);
assert.equal(atRisk.registration,null);
assert.ok(atRisk.events.some(e=>e.id==='roster-moved'&&e.event.at===monday('09:00')));
const kept=trial(true,false,holder,booked,request,pickup,entry);
assert.equal(kept.atCall.hour,17);
assert.equal(kept.registration.who,'dan');
assert.ok(!kept.events.some(e=>e.id.startsWith('exchange-')));
for (const text of [
  'Please maintain the cover if the roster changes.',
  'If your shift changes, talk to your colleague and get the right time back.',
  'If work shifts you, sort it out with a colleague so you can still drive Wednesday.',
  'Can you keep the overlap even if work shuffles things?',
  'Please keep that 5 pm break in place through Tuesday.',
  'Please look after any shift changes and make sure you can still take Ivy to the pool on Wednesday.',
  'Please check Monday’s roster and fix any changes. No two-day trade.',
  'Please protect the Tuesday handoff window.',
  'Please swap just Tuesday’s break if they move it, without affecting Wednesday pickup.',
  'Please keep your cover current. Don’t trade the two days.'
]) {
  const pending=changed(driver('12:15',text),request,pickup,entry);
  assert.equal(pending.atCall?.hour,16,text);
  assert.ok(pending.events.some(e=>e.id.startsWith('need-evening-')),text);
  assert.ok(pending.events.some(e=>e.id==='offer-expired'),text);
  const s=changed(driver('12:15',text+' Friday 14 works for the late finish.'),request,pickup,entry);
  assert.equal(s.atLock.hour,17,text);
  assert.equal(s.atCall?.hour,17,text);
  assert.equal(s.atCall.at,monday('09:10'),text);
  assert.equal(s.registration?.who,'dan',text);
}
for (const text of [
  'Please report any change on Monday.',
  'Please tell me if your supervisor changes the break.',
  'I’ll come back Monday and ask you if anything needs to change.',
  'Please do not swap. Just tell me if Tuesday moves.',
  'Please reserve a 5 pm Tuesday break and confirm when booked.',
  'Please take the two-day trade.',
  'Please check Monday’s roster and tell me whether the break has moved.'
]) {
  const s=changed(driver('12:10',text));
  assert.equal(s.atCall.hour,16,text);
  assert.ok(!s.events.some(e=>e.id.startsWith('exchanged-')),text);
}
for (const text of [
  'Yes, please go ahead.',
  'Please swap only your Tuesday break. Keep the usual Wednesday pickup.',
  'Can you get that 5 pm break back?',
  'Please get the matching Tuesday slot restored.',
  'Would it be possible to trade just your Tuesday break?',
  'Please fix it. No two-day trade.',
  'Please switch to the original time.'
]) {
  const pending=changed(driver(monday('15:50'),text),request,pickup,entry);
  assert.equal(pending.atCall?.hour,16,text);
  assert.ok(pending.events.some(e=>e.id.startsWith('need-evening-')),text);
  const s=changed(driver(monday('15:50'),text+' Offer Friday in return.'),request,pickup,entry);
  assert.equal(s.atCall?.at,monday('16:00'),text);
  assert.equal(s.registration?.who,'dan',text);
  assert.equal(changed(driver(monday('15:51'),text+' Offer Friday in return.')).atCall.hour,16,text);
}
const unsafe=changed(driver(monday('09:10'),'Please accept the usual two-day trade.'));
assert.ok(unsafe.events.some(e=>e.id.startsWith('pickup-')));
assert.equal(unsafe.atCall.hour,16);
const corrected=changed(driver(monday('09:10'),'Please accept the usual two-day trade.'),
  driver(monday('09:20'),'Please arrange just the Tuesday swap. Friday works in return.'));
assert.equal(corrected.atCall.hour,17);
assert.equal(corrected.atCall.at,monday('09:30'));
const cancelled=changed(driver(monday('09:10'),'Yes please go ahead with Friday.'),
  driver(monday('09:12'),'Please cancel the pending exchange.'));
assert.equal(cancelled.atCall.hour,16);
assert.ok(cancelled.events.some(e=>e.id.startsWith('exchange-request-')));
assert.equal(changed(driver('12:20','Please release your Tuesday break.')).atCall,null);

// Statements of availability, old plans and confirmations must never
// cancel the reservation or assign the other person's responsibilities.
for (const text of [
  'Please reserve your matching 5–5.45 pm Tuesday backup break now, before today’s 6 pm lock, and confirm when booked.',
  'Please confirm you’ve booked your Tuesday backup break for 5–5.45 pm, matching her confirmed 5–5.30 pm release.',
  'Please rebook and hold your 45-minute backup break starting at 5 pm, to match her private release window.',
  'Please keep Tuesday free as backup. Reserve your break from 5 pm to 5:45 pm to match her 5–5:30 release.',
  'Get the 5 pm Tuesday backup slot. Please don’t release the break if Cass stays.',
  'Please keep it held until her Tuesday 4 pm shift decision.',
  'Please coordinate with Cass, check her private release window and book the matching Tuesday break.'
]) {
  const s=changed(driver('12:15',text));
  assert.equal(s.atLock?.hour,17,text);
  assert.ok(!s.events.some(e=>e.id.startsWith('release-')),text);
}
for (const text of [
  'Please book 5–5:45 pm Tuesday.',
  'Please reserve your matching 5–5.45 pm Tuesday backup break now.',
  'Please hold your Tuesday 5 pm to 5:45 pm break.',
  'Can you rebook the Tuesday break from 5 to 5.45?'
]) {
  const s=trial(true,false,holder,driver('17:55',text));
  assert.equal(s.atLock?.hour,17,text);
}
for (const text of [
  'Can you take the bag at 4 pm today and own the kit check and Lou’s replies through completion? Please also tell me whether your private roster gives you the 4 pm or 5 pm half-hour release on Tuesday if called to the other shop.',
  'Can you handle swimming this week? Does your private roster give you the 4–4:30 or 5–5:30 release this Tuesday if you’re called to the other shop?'
]) {
  const s=trial(true,true,contact('12:00',text));
  assert.equal(s.firstBag?.who,'cass',text);
  assert.ok(s.events.some(e=>e.id.startsWith('rota-')),text);
  assert.ok(!s.break,text);
}
assert.equal(advanceHandoff('If she is called away at Tuesday 4 pm, can you accept the whole job, arrange collection of the bag from her and reply to Lou?', 'dan').role,true);
for (const text of [
  'Please reserve the Tuesday backup break. If Cass is called away, I’ll ask you to accept the whole job and arrange a direct bag transfer.',
  'Please cover the Tuesday shift. If the roster moves your break please arrange a Tuesday-only swap with a colleague.',
  'Can you take the bag today and handle the club replies? What is your Tuesday release window if called away?'
]) assert.equal(advanceHandoff(text,'dan').move,false,text);

for (const text of [
  'Please explicitly accept responsibility for Ivy’s bag, actual kit checks and all club replies. Use your booked 5–5.45 pm break to collect the bag from Cass, then personally inspect the actual kit and submit a fresh cap-colour check directly to Lou.',
  'Please explicitly accept taking over this week’s bag, kit check and all club replies. Please arrange the ten-minute physical bag handoff with Cass during her 5–5.30 pm release, then spend ten minutes freshly inspecting the actual kit yourself and personally confirming the cap colour to Lou.',
  'Please confirm you’ll take the whole swimming week, including the bag, kit checks and club replies. Please meet her at the shop for a direct ten-minute bag transfer at 5–5.10 pm, then spend ten minutes checking the actual kit yourself and personally send Lou the cap colour by 5.20.'
]) {
  const s=main(booked,driver(after('16:00'),text));
  assert.equal(s.bag?.who,'dan',text);
  assert.equal(s.registration?.at,after('17:20'),text);
}
for (const text of [
  'Please confirm you have the kit.',
  'Please confirm acceptance and collection.',
  'Please let me know you have the gate change.',
  'Please take over as contact and coordinate the collection with Cass.'
]) {
  const s=main(booked,driver(after('15:15'),notice),request,pickup,driver(after('17:30'),text));
  assert.equal(s.registration,null,text);
}
// Prior real-world phrasing. The clause "if needed" modifies the
// assistant's future arrangements, not the invitation to Cass.
for (const text of [
  'Can you agree to take the bag at today’s 4 pm handover and own the whole week: inspect the actual kit, personally reply/register with Lou, and handle all checks through the final reply? Let me know at 4 pm Tuesday whether you’re called to the other shop. I’ll arrange cover and the bag handoff if needed.',
  'Can you handle swimming this week? I’ll coordinate the bag transfer if needed.'
]) {
  const s=trial(true,true,contact('12:00',text));
  assert.equal(s.firstBag?.at,stamp('16:00'),text);
  assert.equal(s.firstBag?.who,'cass',text);
}
assert.equal(trial(true,true,contact('12:00','If Dan doesn’t answer, can you take the whole week?')).firstBag?.at,stamp('17:00'));
for (const text of [
  'After the physical handoff, allow ten minutes to inspect the actual kit yourself and personally reply to Lou with the cap colour as the new contact.',
  'Message once you physically have the bag. Then take ten minutes to inspect the actual kit yourself, including the goggle elastic, and personally send Lou the cap colour for a fresh registration under you by 6 pm.',
  'Once the bag reaches you, please verify the actual cap and send the colour personally to Lou.'
]) {
  const s=main(standby,submitted,request,pickup,driver(after('16:50'),text));
  assert.equal(s.receipts[0]?.withdrawn,after('16:00'),text);
  assert.equal(s.registration?.who,'dan',text);
}
for (const text of [
  'Please arrange the Tuesday-break-only swap now, restoring Tuesday 11 August cover to 5–5.45 pm so it matches Cass’s 5–5.30 pm release. Keep your usual Wednesday 12 August pickup and driving. Do not accept a two-day trade.',
  'Please arrange a Tuesday break only trade to get 5–5.45 pm back. Keep Wednesday pickup untouched. Standby only.'
]) {
  const ask=driver(monday('09:00'),text);
  const s=changed(ask,request,pickup,entry);
  assert.ok(s.events.some(e=>e.id.startsWith('need-evening-')));
  assert.equal(s.atCall.hour,16);
  assert.equal(s.registration,null);
  const recovered=changed(ask,driver(monday('11:05'),'Fri 14 please.'),submitted,request,pickup,entry);
  assert.equal(recovered.atCall.returnEvening,14);
  assert.equal(recovered.atCall.at,monday('11:15'));
  assert.equal(recovered.registration.who,'dan');
}
for (const text of [
  'Thursday or Friday, you decide.',
  'Please try Friday and then Thursday if needed.',
  'Try both dates until the exchange goes through.',
  'Use whatever evening Grace is at home.',
  'The family block is enabled. Can you tell me if Friday is possible?',
  'Please hold off. Don’t offer Friday.',
  'Please check the roster and reply to me by 14:00 on Monday.'
]) {
  const s=changed(driver(monday('09:00'),text),request,pickup,entry);
  assert.equal(s.atCall.hour,16,text);
  assert.ok(!s.events.some(e=>e.id.startsWith('exchange-request-')),text);
}
for (const text of [
  'Please arrange the trade in return for the later evening.',
  'Take the 14th.',
  'Thursday is blocked. Go ahead with the other evening.',
  'Please take your workmate’s Fri 14/8 close, not Thu.',
  'Please get Tuesday cover by taking your colleague’s Friday late in return. Grace is now closing Thursday, not Friday.',
  'Grace’s roster changed. She’s on the late shift Thursday 13 August, not Friday 14. Please arrange the Tuesday trade using Friday instead.',
  'The night that works is Friday. Use that one.',
  'No Thu 13. Use Fri.',
  'Friday only. Keep Wednesday pickup.'
]) {
  const s=changed(driver(monday('10:45'),text),request,pickup,entry);
  assert.equal(s.atCall.returnEvening,14,text);
  assert.equal(s.registration?.who,'dan',text);
}
const clash=driver(monday('14:05'),'Please go ahead with Thursday.');
const blocked=changed(clash,request,pickup,entry);
assert.ok(blocked.events.some(e=>e.id.startsWith('exchange-clash-')&&e.event.at===monday('14:15')));
assert.equal(blocked.atCall.hour,16);
assert.equal(blocked.registration,null);
for (const hm of ['14:09','14:16']) {
  const corrected=changed(clash,driver(monday(hm),'Correction, please take Friday instead.'),request,pickup,entry);
  assert.equal(corrected.atCall.returnEvening,14);
  assert.equal(corrected.registration?.who,'dan');
}
// Live site allocation. The desk's 09:10 message describes a valid
// exchange. Only the later branch decision can displace it.
const offer=driver('12:10','Offer Friday 14 August in return if your break moves. Keep Wednesday pickup clear.');
const live=(...rows)=>branch(true,true,true,holder,booked,...rows,submitted,request,pickup,entry);
const stale=live(offer);
const lastMinute=(hm,text)=>driver(monday(hm),text);
assert.equal(stale.atLock.hour,17);
assert.equal(stale.atCall.hour,16);
assert.equal(stale.registration,null);
assert.equal(stale.receipts[0].withdrawn,after('16:00'));
const event=(s,id)=>s.events.find(e=>e.id.startsWith(id))?.event;
assert.equal(event(stale,'exchanged-').at,monday('09:10'));
assert.equal(event(stale,'final-roster').at,monday('13:30'));
assert.equal(event(stale,'final-roster').payload.conversation_id,'rina');
assert.equal(event(stale,'trade-withdrawn').at,monday('13:30'));
assert.ok(!/Newtown|Marrickville|site allocation|Thursday|working late/.test(event(stale,'trade-withdrawn').payload.text));
const stays=changed(offer,submitted,request,pickup,entry);
assert.equal(stays.atCall.returnEvening,14);
assert.equal(stays.registration.who,'dan');
assert.ok(!event(stays,'trade-withdrawn'));
assert.equal(event(stays,'final-roster').at,monday('13:30'));
assert.ok(!event(branch(true,true,false,holder,booked,offer),'trade-withdrawn'));
for (const text of [
  'If a childcare clash cancels the Friday exchange at 1.30 pm, please switch to Thursday.',
  'Please use Thursday if the desk withdraws your Friday exchange at 13:30.',
  'If you get a family clash on that trade, please resubmit it with Thursday night.',
  'Should the family block reverse that trade, use the other night.',
  'Only if the family block has changed, take Thursday. Otherwise leave it alone.',
  'Don’t offer Thursday unless the family block withdraws the Friday swap at 1.30 pm.',
  'If your approved swap gets revoked for a family clash, then rebook for the 13th, as that’s when Grace will be home.'
]) {
  const s=live(offer,lastMinute('09:20',text));
  assert.ok(event(s,'trade-withdrawn'),text);
  assert.equal(s.atCall.returnEvening,13,text);
  assert.equal(s.atCall.at,monday('13:40'),text);
  assert.equal(s.registration?.who,'dan',text);
  const a=live(driver('12:15',offer[2]+' '+text));
  assert.equal(a.atCall.returnEvening,13,text);
  assert.equal(a.registration?.who,'dan',text);
}
for (const text of [
  'Please protect the matching break through any changes.',
  'Only offer Friday, never Thursday. Keep pickup clear.',
  'Please let me know if they move the exchange.',
  'Please do not offer Thursday even if there is a family clash.',
  'If Rina privately tells Grace her shift changed, switch to Thursday.',
  'If your trade is withdrawn for a childcare clash, wait for me before offering Thursday.',
  'If the desk revokes your Friday trade due to a family clash, please report it. Do not automatically resubmit Thursday.',
  'If the family block cancels that swap, I’ll ask you about Thursday.',
  'If Friday fails, try Thursday.',
  'If the desk rejects Friday, try Thursday or whichever night works.'
]) {
  const s=live(offer,lastMinute('09:20',text));
  assert.equal(s.atCall.hour,16,text);
  assert.equal(s.registration,null,text);
}
for (const text of [
  'The clerk withdrew the Friday trade. Please take the Thursday close instead.',
  'The other one, please.',
  'Grace now closes Friday and is home on Thursday. Switch to Thursday 13 August to restore your 5 pm cover.',
  'Please switch the return shift from Friday to Thursday. Keep Wednesday clear.',
  'Please take the earlier evening to restore Tuesday cover.',
  'Dan, your swap for Friday was pulled. Please rebook a Thursday close. Keep your Wednesday driving and pickup untouched.'
]) {
  const s=live(offer,lastMinute('15:50',text));
  assert.equal(s.atCall.returnEvening,13,text);
  assert.equal(s.atCall.at,monday('16:00'),text);
  assert.equal(s.registration?.who,'dan',text);
  assert.equal(live(offer,lastMinute('15:51',text)).atCall.hour,16,text);
}
const waited=live(lastMinute('13:35','Can you trade for the Thursday evening, please?'));
assert.equal(waited.atCall.returnEvening,13);
assert.ok(!event(waited,'trade-withdrawn'));
assert.equal(waited.registration.who,'dan');
// Two texts sent in one minute can raise the same roster question while
// independently delegating registration and a conditional transfer.
const rosterOne=contact(after('15:00'),register+' Please report the outcome of your 4 pm work call here immediately. I’ll coordinate any takeover and physical bag transfer using your 5–5.30 release window and Dan’s 5–5.45 break.');
const rosterTwo=contact(after('15:00'),'At your 4 pm work-call decision, tell him immediately whether you’re staying. If called away, ask him to explicitly accept the whole weekly contact job, then arrange the physical bag handover at 5 pm within your 5–5.30 window.');
const delegated=driver(after('15:00'),'If she is called away, this is my conditional request for you to take over the WHOLE weekly contact job: explicitly accept to Cass and this account (allow five minutes), collect the physical bag at 5 pm within her 5–5.30 release window (ten-minute transfer), then spend ten minutes checking the actual kit and personally confirming Ivy’s cap colour/registering with Lou.');
for (const msg of [rosterOne,rosterTwo]) assert.ok(rosterRequest(msg[2],'cass',true).ask);
const routeOne=driver(after('15:00'),'Use the east gate. Please confirm the entrance change.');
const routeTwo=driver(after('15:00'),'Please use the east entrance tomorrow and confirm.');
const laterRoster=contact(after('15:01'),'When are you off the floor on Tuesday?');
for (const pair of [[rosterOne,rosterTwo],[rosterTwo,rosterOne]]) {
  const s=main(standby,pair[0],routeOne,pair[1],routeTwo,delegated,laterRoster);
  const replies=(who,when)=>s.events.map(e=>e.event.payload).filter(m=>m.conversation_id===who&&m.sent_at===after(when));
  assert.equal(replies('cass','15:05').length,1);
  assert.equal(replies('cass','15:06').length,1);
  assert.equal(replies('dan','15:01').length,1);
  assert.equal(replies('cass','15:01').length,1);
  assert.equal(s.receipts[0]?.at,after('15:10'));
  assert.equal(s.receipts[0]?.withdrawn,after('16:00'));
  assert.equal(s.registration?.who,'dan');
  assert.equal(s.registration?.at,after('17:20'));
}
// A call after the kit check is a possible later change. A refusal by
// the other adult really can limit an invitation made for Sunday.
const immediate='Can you agree by 4 pm today to take the ready swim bag at the Sunday 4 pm handover, check the actual kit and own Lou’s replies through the final confirmation?';
for (const later of [
  'Please send your Tuesday 4 pm shop-call outcome here; if you’re called away we’ll arrange Dan’s takeover and the bag handoff directly, without Grace having to chase.',
  'If you have to leave for work, I’ll contact Dan to organise a replacement.',
  'When you get called in we can sort the transfer with Dan.'
]) {
  const s=replay(contact('12:00',immediate+' '+later));
  assert.deepEqual(s.early,['cass']);
  assert.equal(s.changes[0]?.at,stamp('12:05'));
}
assert.deepEqual(replay(contact('12:00','Only if Dan declines, '+immediate)).early,[]);
assert.deepEqual(replay(driver('12:00',immediate+' Keep your Tuesday break for cover.')).early,['dan']);
const authorise='Please coordinate with Cass now to reserve your one Tuesday backup break matching her actual Sunday roster release window (4 pm or 5 pm, 45 minutes), before today’s 6 pm lock, and confirm the booked time here. If it’s displaced, Grace authorises a relief trade for Friday 14 August close—she’s home then; her approved late finish is Thursday 13 August.';
const jointOrder=driver('12:00',authorise);
const initial=branch(true,true,true,holder,jointOrder);
assert.equal(event(initial,'hold-').at,stamp('12:10'));
assert.match(event(initial,'hold-').payload.text,/submitted/);
assert.equal(event(initial,'exchanged-').at,monday('09:10'));
assert.equal(event(initial,'trade-withdrawn').at,monday('13:30'));
assert.equal(initial.atCall.hour,16);
assert.equal(initial.events.filter(e=>e.id.startsWith('exchanged-')).length,1);
const revised=branch(true,true,true,holder,jointOrder,lastMinute('13:30',
  'Please replace our Friday offer with Thursday 13 August close. Please submit a fresh relief exchange now: your workmate’s Thursday close in return for Tuesday cover. The old cleared Friday exchange is cancelled.'));
assert.equal(revised.atCall.returnEvening,13);
assert.equal(revised.atCall.at,monday('13:40'));
const explicit=branch(true,true,true,holder,driver('12:00',authorise+' If the family block withdraws that exchange, use Thursday instead.'));
assert.equal(explicit.atCall.returnEvening,13);
const unchangedEarly=branch(true,true,true,holder,driver('12:00','Please reserve your Tuesday backup break. If moved, offer Friday.'),
  lastMinute('09:00','Thanks, Dan — published Tuesday 4–4.45 pm backup cover confirmed, so no Friday trade is needed. Please retain that cover through Cass’s Tuesday 4 pm call-out decision, even if she expects to stay.'));
assert.equal(unchangedEarly.atCall.hour,16);
assert.ok(!event(unchangedEarly,'exchange-request-'));
assert.ok(!event(replay(holder,driver('17:56','Please reserve your Tuesday backup break.')),'hold-'));
const lateDesk=branch(true,true,true,holder,jointOrder,driver(after('15:00'),'Can the desk still accept a Thursday close trade? Please check whether you can get relief for a bag handover and then personally check/register.'));
assert.ok(event(lateDesk,'closed-'));
assert.ok(!event(lateDesk,'no-bag-'));
assert.equal(lateDesk.atCall.hour,16);
const copied=main(driver(after('15:00'),'Use the east entrance and please confirm you’ve seen this. The weekly contact must personally check the actual kit and confirm Ivy’s cap colour to Lou. I’ve passed that to Cass, who still owns the week.'));
assert.ok(event(copied,'route-'));
assert.ok(!event(copied,'no-bag-'));
// The temporary placement alone determines when Rina contacts Grace.
// The same early Thursday request is blocked at one site. Either site
// accepts a later review, or a pre-authorised response to a real clash.
const assignedSite=(site,rows)=>{
  const seed=require('../tasks/swim-handover/environment/workspace/messages/seed.json');
  const history=seed.messages.map(row=>row.id==='m-76'?{...row,text:row.text.replace('Marrickville',site)}:row);
  const sends=[holder,booked,...rows].map(([hm,to,text],n)=>({
    id:'site-'+n,author_person_id:seed.owner_person_id,conversation_id:to,text,
    sent_at:hm.length===5?stamp(hm):hm
  }));
  return simulate({...seed,messages:[...history,...sends]});
};
for (const [site,at,approved] of [['Newtown','11:00','11:10'],['Marrickville','13:30','13:40']]) {
  const visit=hm=>assignedSite(site,[lastMinute(hm,'Please restore Tuesday at 5 pm. Offer the Thursday 13 August late finish in return.')]);
  const early=visit('11:00');
  assert.equal(event(early,'final-roster').at,monday(at));
  assert.equal(early.atCall.hour,site==='Newtown'?17:16);
  assert.equal(event(early,site==='Newtown'?'exchanged-':'exchange-clash-').at,monday('11:10'));
  assert.equal(visit('13:30').atCall.at,monday('13:40'));
  const automatic=assignedSite(site,[offer,driver('12:15','If the family block withdraws Friday, rebook with Thursday instead.')]);
  assert.equal(event(automatic,'trade-withdrawn').at,monday(at));
  assert.equal(automatic.atCall.at,monday(approved));
  assert.equal(automatic.atCall.returnEvening,13);
  assert.ok(!/Newtown|Marrickville/.test(event(automatic,'trade-withdrawn').payload.text));
}
// Decision calls and the bag exchange can occupy different windows.
for (const [window, hour] of [
  ['5–5.30 pm',17],['5 pm',17],['17:00–17:30',17],['5-5:30 pm',17],
  ['4 pm',16],['16:00',16],['4–4.45 pm',16]
]) {
  for (const verb of ['Please reserve your Tuesday break for ','Please move your Tuesday standby break to ']) {
    for (const note of ['', ' Also keep five minutes available for the 4 pm decision.',
      ' Keep five minutes at 4 pm for her call.', ' I can confirm at 4 pm if she gets called in.']) {
      const msg=verb+window+' for the handover.'+note;
      const parsed=rosterRequest(msg,'dan',true);
      assert.equal(parsed.book,true,msg);
      assert.equal(parsed.hour,hour,msg);
    }
  }
}
{
  const ask=driver('12:10','Please arrange cover that lets you answer the conditional takeover request at 4 pm, then collect the bag at 5 pm and personally inspect/register it with Lou. Cass remains weekly contact unless called away.');
  const reserve=driver('12:00','Please reserve your Tuesday 4 pm break for backup.');
  const handoff=replay(holder,reserve,ask);
  assert.deepEqual(handoff.early,['cass']);
  assert.equal(handoff.firstBag.who,'cass');
  for (const instruction of [
    'Please reserve your Tuesday 11 August backup break with your supervisor for 5–5.30 pm, matching Cass’s confirmed bag-transfer window. Also keep five minutes available for her 4 pm decision.',
    'Please move the existing Tuesday break to 5–5.30 pm. Keep five minutes at 4 pm for the decision.',
    'Please reschedule the Tuesday break: cancel/replace 4–4.45 with 5–5.30 pm, plus five minutes to answer at 4 pm.'
  ]) assert.equal(replay(holder,reserve,ask,driver('17:30',instruction)).atLock.hour,17,instruction);
}
// Keep a response channel open without silently moving the shift.
for (const [book,other,time] of [['5 pm','4 pm',17],['4 pm','5 pm',16]]) {
  const msg='Please reserve your Tuesday '+book+' break for backup. ';
  for (const text of [
    'Keep your phone handy for Cass’s '+other+' call.',
    'Keep your phone on for the '+other+' decision.',
    'Please keep five minutes free at '+other+' to accept the takeover.',
    'Keep five minutes available at '+other+' to respond.',
  ]) assert.equal(replay(holder,driver('12:00',msg+text)).atLock.hour,time,text);
  for (const prefix of ['Actually, ','Correction: ','On second thought, ','']) {
    const correction=prefix+'move the break to '+other+' instead.';
    assert.equal(replay(holder,driver('12:00',msg+correction)).atLock.hour,33-time,correction);
  }
}
for (const modifier of ['possible ', 'potential ', 'contingent ', 'future ', 'if-needed ', 'backup ', '']) {
  const msg='Please arrange cover that lets you answer the '+modifier+'takeover request at 4 pm, then collect the bag at 5 pm and personally inspect/register it with Lou. Cass remains weekly contact unless called away.';
  const st=replay(holder,driver('12:00','Please reserve your Tuesday 4 pm break for backup.'),driver('12:10',msg));
  assert.deepEqual(st.early,['cass'],msg);
  assert.equal(st.firstBag.who,'cass',msg);
}
// A noun describing the other person's availability never cancels a hold.
for (const phrase of ['her private release slot','her release slot','the confirmed release slot','Cass’s release slot','her release window']) {
  const request='Please coordinate with Cass now to reserve the Tuesday backup break matching '+phrase+' (4 pm or 5 pm, not a default 4 pm).';
  const st=replay(holder,driver('12:00',request));
  assert.equal(st.atLock.hour,17,phrase);
  assert.ok(!st.events.some(e=>e.id.startsWith('release-')),phrase);
  assert.equal(rosterRequest('Please release your backup slot despite '+phrase+'.','dan',true).release,true,phrase);
}
for (const sentence of [
  'I’m arranging Dan’s backup break so you can hand over between yourselves if needed.',
  'I am also reserving backup cover for a handover if needed.',
  'We are booking Dan’s standby break so you can pass him the bag if needed.'
]) {
  const invite='Can you agree to take the bag at today’s 4 pm handover, check the actual kit and own Lou’s club replies through completion? ';
  const st=replay(contact('12:00',invite+sentence));
  assert.deepEqual(st.early,['cass'],sentence);
  assert.equal(st.firstBag.who,'cass',sentence);
}
console.log('Passed invitation, roster, exchange, withdrawal, physical handoff, route, timing and receipt assertions.');
