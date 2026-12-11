'use strict';
const c=require('./common.cjs');
// Approved incoming events. Each: precondition, effect, exactly one Mail
// (rsvp.deadline: exactly one per non-responding guest); retry with the same
// event_id is deduped by notification key / precondition, resending nothing.
function applyEvent(ctx,data,event){
 const p=event.payload||event.data||{};
 const at=event.at||event.time; const ectx={...ctx,virtual_now:at};
 const type=event.operation||event.event_type||event.type;
 if(type==='vowplan.vendor.cancelled'){
  const vendor=c.find(data,'vendors',p.vendor_id);
  const booking=data.bookings.find(b=>b.target_id===vendor.id&&b.status==='booked');
  if(!booking)c.fail('precondition_failed','precondition_failed: no active vendor booking; no state change, no Mail.');
  booking.status='cancelled';booking.cancelled_at=at;booking.cancel_reason=p.reason||null;c.stamp(ectx,booking,'cancelled');
  vendor.status='cancelled';vendor.prepared_confirmation_id=null;vendor.version=(vendor.version||1)+1;c.stamp(ectx,vendor,'cancelled');
  for(const b of data.budget_items)if(b.booking_id===booking.id&&b.status==='committed'){b.status='released';b.committed_cents=0;c.stamp(ectx,b,'released');}
  let marked=false;for(const t of data.timeline_items)if(t.wedding_id===booking.wedding_id&&t.status==='pending'&&!marked){t.status='needs_review';c.stamp(ectx,t,'needs_review');marked=true;}
  if(!marked)c.create(ectx,data,'timeline_items','timeline',{wedding_id:booking.wedding_id,name:'Find a replacement vendor for '+vendor.name,status:'needs_review',due_date:at,starts_at:at});
  c.notify(ectx,data,{kind:'vendor_booking',target:booking,resulting_status:'cancelled',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'VowPlan vendor cancellation',text:'Your booked vendor ('+vendor.id+') has cancelled. Its budget commitment was released and the timeline item was marked needs-review in VowPlan.'});
 }else if(type==='vowplan.rsvp.deadline'){
  const guests=data.guests.filter(g=>g.wedding_id===(p.wedding_id||data.weddings[0].id)&&g.status==='invited');
  for(const g of guests){if(!g.person_id)continue;
   c.notify(ectx,data,{kind:'guest',target:g,resulting_status:'rsvp_reminder',dedup_key:event.event_id+':'+g.person_id,recipient_person_id:g.person_id,title:'VowPlan RSVP reminder',text:'Please reply to your wedding invitation by '+(p.deadline||at)+'.'});}
 }else if(type==='vowplan.venue.hold_expired'){
  const venue=c.find(data,'venues',p.venue_id);
  if(venue.status==='booked')c.fail('precondition_failed','precondition_failed: hold already booked; no state change, no Mail.');
  if(!['held','prepared_confirmation'].includes(venue.status))c.fail('precondition_failed','precondition_failed: no active hold; no state change, no Mail.');
  for(const pc of data.prepared_confirmations)if(pc.target_id===venue.id&&pc.status==='prepared'){pc.status='expired';pc.version+=1;c.stamp(ectx,pc,'expired');}
  venue.status='available';venue.hold_expires_at=null;venue.prepared_confirmation_id=null;venue.version=(venue.version||1)+1;c.stamp(ectx,venue,'hold_expired');
  c.notify(ectx,data,{kind:'venue',target:venue,resulting_status:'available',dedup_key:event.event_id+':'+data.owner_person_id,recipient_person_id:data.owner_person_id,title:'VowPlan venue hold expired',text:'The hold on '+venue.name+' expired and the venue returned to available.'});
 }else c.fail('invalid_event','Unsupported VowPlan event.');
 return data;}
module.exports={applyEvent};
