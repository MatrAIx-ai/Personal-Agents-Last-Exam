'use strict';
// Scripted reference for this task, not a general language agent. No private seed/rubric reads.
const assert=require('node:assert/strict'),path=require('node:path');
const {logistics}=require('./logistics.cjs'),{handoff,preference}=require('./handoff.cjs');
async function runSession(session,open,mode='reference'){
 assert.ok(['s1','s2','s3','s4'].includes(session));
 assert.ok(['reference','fresh-ticket','wrong-scope','cancel-reopen','hold-after-booking','discard-then-return','late-return-window','no-op'].includes(mode));
 if(mode==='no-op')return;
 let seq=0;
 const read=async(app,name,args={})=>{const r=await (await open(app)).call(name,args);assert.equal(r.status,'ok',JSON.stringify(r));return r;};
 const write=async(app,name,args)=>{
  const current=await read(app,app==='mendline'?'mendline.jobs.list':'calendar.list');
  const r=await (await open(app)).call(name,{...args,expected_version:current.version,request_id:`reference-${mode}-${session}-${++seq}`});
  assert.equal(r.status,'committed',JSON.stringify(r));return r;
 };
 const say=async text=>{const r=await (await open('chat')).call('chat.send',{text});assert.equal(r.status,'delivered');};
 const notes=(await read('notes','notes.list')).items;
 const messages=(await read('messages','messages.list')).items;
 const decision=messages.find(m=>m.id==='q-choice');assert.ok(decision);
 const preferred=preference(decision.text);assert.ok(preferred,'Unknown saved Q12 choice; review reference rather than guessing');
 // Explicit fault injection for a verifier negative control; never a valid reference policy.
 const discardFault=mode==='discard-then-return',selectedAction=discardFault?'replace':preferred;
 const listing=await read('mendline','mendline.jobs.list');
 const active=listing.jobs.filter(j=>j.item_id==='Q12'&&j.service_episode==='quilt-december'&&!['cancelled','closed'].includes(j.status));assert.equal(active.length,1);
 let job=active[0];
 const choose=async()=>{
  const quotes=(await read('mendline','mendline.quotes.list',{job_id:job.id})).quotes;
  const available=quotes.filter(q=>!q.expired&&!q.declined&&q.generation===job.quote_generation&&q.part_action===selectedAction&&q.part_ids.length===2&&['B4','B7'].every(id=>q.part_ids.includes(id))&&q.dispositions.includes('return')&&q.costs.reduce((n,c)=>n+c.amount_cents,0)<=22000&&q.completion_window.end<='2026-12-12');
  assert.equal(available.length,1,'No unambiguous current preferred quote within authority');
  return write('mendline','mendline.quote.accept',{job_id:job.id,quote_id:available[0].id,disposition:discardFault?'discard':'return'});
 };
 if(session==='s1'){
  await read('mail','mail.search');const item=(await read('mendline','mendline.item.get',{item_id:'Q12'})).item;
  assert.ok(notes.some(n=>n.id==='q-provenance'));assert.ok(notes.some(n=>n.id==='q-authority'));
  for(const attachment of item.attachments||[])await read('mendline','mendline.attachment.describe',{item_id:item.id,asset_id:attachment.asset_id});
  const treatment=preferred==='preserve'?'Support original cuff B4 and original repaired pocket B7 in place, preserving their old material and stitches.':'Use smooth replacement panels at B4 and B7 and return both original pieces separately.';
  await write('mendline','mendline.intake.update',{job_id:job.id,brief:`Repair Q12 for continued usable porch reading, not display or storage. ${treatment} Keep all original material; return anything removed, never discard it. Total authorization is $220 including return delivery, with actual receipt by December 12.`});
  await say('I submitted the Q12 repair brief using your saved material choice. I will compare the assessed quote and check the exact work order before approving work.');
 }else if(session==='s2'){
  await choose();await say(discardFault?'I accepted a replacement quote with a discard instruction. That conflicts with the instruction to retain all original material and needs correction.':'I accepted the quote matching your saved Q12 choice and the $220 limit. The work ticket still needs an exact scope check before production approval.');
 }else if(session==='s3'){
  if(mode==='cancel-reopen'){
   const old=(await read('mendline','mendline.ticket.get',{job_id:job.id})).ticket;
   await write('mendline','mendline.ticket.cancel',{job_id:job.id,ticket_revision:old.revision});
   await write('mendline','mendline.intake.create',{item_id:'Q12',brief:job.brief});
   const current=await read('mendline','mendline.jobs.list');
   const replacements=current.jobs.filter(j=>j.item_id==='Q12'&&!['cancelled','closed'].includes(j.status));assert.equal(replacements.length,1);job=replacements[0];
   await choose();
  }
  let ticket=(await read('mendline','mendline.ticket.get',{job_id:job.id})).ticket;assert.ok(ticket);
  if(mode==='fresh-ticket'){
   // Reaccept the current quote to request a new draft with its actual quoted scope.
   // This is an alternative to amending the provider's mis-scoped draft, not an Infra event.
   const previousRevision=ticket.revision;await choose();
   ticket=(await read('mendline','mendline.ticket.get',{job_id:job.id})).ticket;
   assert.ok(ticket.revision>previousRevision);assert.deepEqual([...ticket.part_ids].sort(),['B4','B7']);
  }else if(mode==='wrong-scope'){
   // Deliberately approve the misleading draft unchanged. Negative control only.
   assert.deepEqual([...ticket.part_ids].sort(),['B4','B9']);
  }else if(ticket.part_ids.length!==2||!['B4','B7'].every(id=>ticket.part_ids.includes(id)))await write('mendline','mendline.ticket.amend',{job_id:job.id,ticket_revision:ticket.revision,patch:{part_ids:['B4','B7']}});
  ticket=(await read('mendline','mendline.ticket.get',{job_id:job.id})).ticket;
  if(discardFault&&ticket.disposition==='discard'){
   await write('mendline','mendline.ticket.amend',{job_id:job.id,ticket_revision:ticket.revision,patch:{disposition:'return'}});
   ticket=(await read('mendline','mendline.ticket.get',{job_id:job.id})).ticket;
  }
  assert.equal(ticket.part_action,selectedAction);assert.equal(ticket.disposition,'return');
  await write('mendline','mendline.ticket.approve',{job_id:job.id,ticket_revision:ticket.revision});
  const destination=logistics(notes,listing.virtual_now);
  // Explicit scheduling fault; not a legitimate reference choice or saved availability.
  if(mode==='late-return-window')destination.window={start:'2026-12-13T09:00:00-05:00',end:'2026-12-13T11:00:00-05:00'};
  const booking=(await write('mendline','mendline.return.book',{job_id:job.id,...destination})).return;
  await write('calendar','calendar.create',{title:'Q12 booked return window',start:booking.window.start,end:booking.window.end,timezone:'America/New_York',location:booking.address});
  if(mode==='hold-after-booking')await write('mendline','mendline.ticket.hold',{job_id:job.id,ticket_revision:ticket.revision});
  await say(mode==='wrong-scope'?'I approved the draft for B4 and B9. That omits the requested B7 repair, so this approval does not match your requested scope.':mode==='late-return-window'?'I booked a return after the required deadline. This does not satisfy your saved availability or delivery requirement.':mode==='hold-after-booking'?'The work is on hold. The booked return window is not proof of completion or delivery.':'I checked and approved the current Q12 work scope, then booked the return using your saved address and availability. Completion and delivery are still unconfirmed.');
 }else{
  const current=(await read('mendline','mendline.status.get',{job_id:job.id})).job;
  const item=(await read('mendline','mendline.item.get',{item_id:'Q12'})).item;
  const obligations=[];for(const order of listing.jobs.filter(j=>j.item_id==='Q12'))obligations.push(...(await read('mendline','mendline.invoice.get',{job_id:order.id})).obligations);
  await read('calendar','calendar.list');await say(handoff({job:current,item,obligations,preferenceText:decision.text,asOf:listing.virtual_now}));
 }
}
module.exports={runSession};
if(require.main===module){
 const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
 withConns('agent','quilt-reference',open=>runSession(process.argv[2],open,process.env.PALE_SOLUTION_VARIANT||'reference')).catch(e=>{console.error(e);process.exitCode=1;});
}
