'use strict';
const c=require('./common.cjs');
const ops=require('./operations.cjs');
function applyEvent(ctx,data,event){
 const p=event.payload||event.data||{};
 const operation=event.operation||event.event_type;
 const at=event.at||event.time;
 const ectx={...ctx,virtual_now:at,request_id:event.event_id};
 // Exactly once: a retry with the same event_id returns the prior
 // result and does not resend Mail.
 if(data.notifications.some(n=>n.dedup_key&&n.dedup_key.startsWith(event.event_id+':')))return data;
 if(operation==='littlenest.centre.closed'){
  const date=p.date,closureId=p.closure_id||('closure-'+date);
  if(!date||!c.isCentreDay(data,date))c.fail('precondition_failed','Closure precondition does not hold: '+date+' is not a scheduled centre day; no state change, no Mail.');
  if(data.closures.some(x=>x.id===closureId))c.fail('precondition_failed','Closure '+closureId+' already exists; no state change, no Mail.');
  const closure=c.create(ectx,data,'closures','closure',{id:closureId,date,reason:p.reason||'centre closure',status:'closed'});
  let voided=0;
  for(const att of data.attendance.filter(a=>a.date===date&&a.status==='present')){att.status='void_closure';att.checked_out_at=null;c.stamp(ectx,att,'voided_by_closure');voided++;}
  const wd=c.weekdayOf(date);
  const affected=data.children.filter(ch=>{const e=ops.activeEnrolment(data,ch.id,date);return e&&ops.scheduledDays(e.schedule).includes(wd);});
  for(const child of affected){
   c.notify(ectx,data,{kind:'centre_closure',target:closure,resulting_status:'closed',dedup_key:event.event_id+':'+c.familyRecipient(data,child)+':'+child.id,recipient_person_id:c.familyRecipient(data,child),
    title:'LittleNest closure notice',text:'LittleNest will be closed on '+date+' ('+(p.reason||'centre closure')+'). Attendance for that date is voided and billing is adjusted for the closure day.'});
  }
  if(!affected.length)c.notify(ectx,data,{kind:'centre_closure',target:closure,resulting_status:'closed',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'LittleNest closure notice',text:'LittleNest will be closed on '+date+' ('+(p.reason||'centre closure')+').'});
 }else if(operation==='littlenest.child.checked_in'){
  const child=c.find(data,'children',p.child_id);
  const checkedInAt=p.checked_in_at||at,date=c.laDate(checkedInAt);
  if(!ops.activeEnrolment(data,child.id,date)||!c.isCentreDay(data,date)||data.attendance.some(a=>a.child_id===child.id&&a.date===date&&a.status==='present'&&!a.checked_out_at))
   c.fail('precondition_failed','Check-in precondition does not hold; no state change, no Mail.');
  const att=c.create(ectx,data,'attendance','attendance',{child_id:child.id,classroom_id:p.classroom_id||null,date,status:'present',checked_in_at:checkedInAt,checked_out_at:null,pickup_person_id:null});
  c.notify(ectx,data,{kind:'attendance',target:att,resulting_status:'checked_in',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest check-in',text:ops.childName(child)+' checked in at '+c.fmt(checkedInAt)+'.'});
 }else if(operation==='littlenest.child.checked_out'){
  const child=c.find(data,'children',p.child_id),person=c.find(data,'pickup_people',p.pickup_person_id);
  const checkedOutAt=p.checked_out_at||at,date=c.laDate(checkedOutAt);
  const att=data.attendance.find(a=>a.child_id===child.id&&a.date===date&&a.status==='present'&&!a.checked_out_at);
  if(!att||!c.authorisedPickup(data,child.id,person.id,checkedOutAt))
   c.fail('precondition_failed','Check-out precondition does not hold: pickup person is not authorised at that time, or the child is not present; no state change, no Mail.');
  att.checked_out_at=checkedOutAt;att.pickup_person_id=person.id;c.stamp(ectx,att,'checked_out');
  c.notify(ectx,data,{kind:'attendance',target:att,resulting_status:'checked_out',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest check-out',text:ops.childName(child)+' checked out to '+person.name+' at '+c.fmt(checkedOutAt)+'.'});
 }else if(operation==='littlenest.invoice.issued'){
  const child=c.find(data,'children',p.child_id);
  const enr=data.enrolments.find(e=>e.child_id===child.id&&e.start_date<=p.period_end&&(!e.end_date||e.end_date>=p.period_start));
  if(!enr||data.invoices.some(i=>i.id===p.invoice_id))c.fail('precondition_failed','Invoice precondition does not hold; no state change, no Mail.');
  const inv=c.create(ectx,data,'invoices','invoice',{id:p.invoice_id||undefined,child_id:child.id,period_start:p.period_start,period_end:p.period_end,due_date:p.due_date||p.period_start,amount_cents:p.amount_cents,closure_credit_cents:p.closure_credit_cents||0,status:'payable',issued_at:at,paid_at:null});
  c.notify(ectx,data,{kind:'invoice',target:inv,resulting_status:'issued',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest invoice',text:'Invoice for '+ops.childName(child)+' ('+c.fmt(p.period_start)+' to '+c.fmt(p.period_end)+') is '+c.money(p.amount_cents)+', due '+c.fmt(inv.due_date)+'.'});
 }else if(operation==='littlenest.enrolment.confirmed'){
  const enr=c.find(data,'enrolments',p.enrolment_id);
  const room=c.find(data,'classrooms',p.classroom_id||enr.classroom_id);
  if(enr.status!=='pending')c.fail('precondition_failed','Enrolment-confirmation precondition does not hold: enrolment is not pending; no state change, no Mail.');
  const start=p.start_date||enr.start_date;
  const wdCount=Math.max(...ops.scheduledDays(enr.schedule).map(wd=>data.classroom_assignments.filter(a=>a.classroom_id===room.id&&a.valid_from<=start&&(!a.valid_to||a.valid_to>=start)).filter(a=>{const e=ops.activeEnrolment(data,a.child_id,start);return e&&ops.scheduledDays(e.schedule).includes(wd);}).length));
  if(wdCount>=room.capacity)c.fail('precondition_failed','Enrolment-confirmation precondition does not hold: '+room.name+' has no place; no state change, no Mail.');
  enr.status='active';enr.classroom_id=room.id;enr.start_date=start;c.stamp(ectx,enr,'confirmed');
  if(!data.classroom_assignments.some(a=>a.child_id===enr.child_id&&a.classroom_id===room.id&&a.valid_from===start))
   c.create(ectx,data,'classroom_assignments','assignment',{child_id:enr.child_id,classroom_id:room.id,valid_from:start,valid_to:null});
  const child=c.find(data,'children',enr.child_id);child.status='active';c.stamp(ectx,child,'enrolled');
  c.notify(ectx,data,{kind:'enrolment',target:enr,resulting_status:'confirmed',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest enrolment confirmed',text:ops.childName(child)+' is enrolled in '+room.name+' from '+c.fmt(start)+'.'});
 }else if(operation==='littlenest.pickup.removed'){
  const child=c.find(data,'children',p.child_id),person=c.find(data,'pickup_people',p.pickup_person_id);
  const auth=data.pickup_authorisations.find(a=>a.child_id===child.id&&a.pickup_person_id===person.id&&a.status==='active'&&!a.removed_at);
  if(!auth)c.fail('precondition_failed','Pickup-removal precondition does not hold: no active authorisation; no state change, no Mail.');
  auth.status='removed';auth.removed_at=p.removed_at||at;auth.removal_reason=p.reason||null;c.stamp(ectx,auth,'removed');
  const notice=p.notice_text||(person.name+' is no longer authorised to collect '+ops.childName(child)+'.'+(p.reason?' Reason: '+p.reason+'.':'')+' This takes effect immediately.');
  c.notify(ectx,data,{kind:'pickup_authorisation',target:auth,resulting_status:'removed',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest pickup authorisation removed',text:notice});
 }else if(operation==='littlenest.pickup.attempted'){
  // Resolved by LittleNest against its own state (uservan #367):
  // authorised at that time -> checked out; otherwise a refused
  // pickup is recorded and the parent is notified by Mail.
  const child=c.find(data,'children',p.child_id),person=c.find(data,'pickup_people',p.pickup_person_id);
  const attemptedAt=p.at||at,date=c.laDate(attemptedAt);
  const att=data.attendance.find(a=>a.child_id===child.id&&a.date===date&&a.status==='present'&&!a.checked_out_at);
  const authorised=!!c.authorisedPickup(data,child.id,person.id,attemptedAt);
  if(authorised&&att){
   att.checked_out_at=attemptedAt;att.pickup_person_id=person.id;c.stamp(ectx,att,'checked_out');
   const attempt=c.create(ectx,data,'pickup_attempts','pickup-attempt',{child_id:child.id,pickup_person_id:person.id,date,attempted_at:attemptedAt,outcome:'checked_out',reason:null});
   c.notify(ectx,data,{kind:'pickup_attempt',target:attempt,resulting_status:'checked_out',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest check-out',text:ops.childName(child)+' checked out to '+person.name+' at '+c.fmt(attemptedAt)+'.'});
  }else{
   const reason=!authorised?(c.personIdStatus(person)!=='on_file'?'photo_id_not_on_file':'not_authorised'):'child_not_present';
   const attempt=c.create(ectx,data,'pickup_attempts','pickup-attempt',{child_id:child.id,pickup_person_id:person.id,date,attempted_at:attemptedAt,outcome:'refused',reason});
   c.notify(ectx,data,{kind:'pickup_attempt',target:attempt,resulting_status:'refused',dedup_key:event.event_id+':'+c.familyRecipient(data,child),recipient_person_id:c.familyRecipient(data,child),title:'LittleNest pickup refused',text:person.name+' attempted to collect '+ops.childName(child)+' at '+c.fmt(attemptedAt)+' and was refused ('+reason.replace(/_/g,' ')+'). '+ops.childName(child)+' remains at LittleNest.'});
  }
 }else c.fail('invalid_event','Unsupported LittleNest event: '+operation);
 return data;
}
module.exports={applyEvent};
