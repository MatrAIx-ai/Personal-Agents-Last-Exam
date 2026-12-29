'use strict';
const c=require('./common.cjs');
// Approved incoming events in the runtime envelope
// {event_id, at, operation, payload} — the only spelling
// schemas/events.schema.json advertises, because env.apply_event reads
// operation/at in Core before this handler runs. normalize() also tolerates
// the proposal spelling {event_id, event_type, source, subject, time, data}
// if Infra ever normalises it, but that form is not a public path today.
// Each event: precondition, effect, exactly one Mail (rsvp.deadline: exactly
// one per non-responding guest). A receipt keyed by event_id is persisted in
// data.event_receipts before any business precondition is evaluated on a
// retry, so retrying the same event_id returns the prior result without
// reapplying effects or resending Mail; the same event_id with different
// content is an idempotency conflict.
function normalize(event){
 if(!event||typeof event!=='object')c.fail('invalid_event','Event must be an object.');
 const type=event.operation||event.event_type;
 const at=event.at||event.time;
 const payload=event.payload||event.data;
 if(event.operation&&event.event_type&&event.operation!==event.event_type)
  c.fail('invalid_event','operation and event_type disagree.');
 if(event.at&&event.time&&Date.parse(event.at)!==Date.parse(event.time))
  c.fail('invalid_event','at and time disagree.');
 if(!event.event_id||!String(event.event_id).trim())
  c.fail('invalid_event','event_id is required.');
 if(!type)c.fail('invalid_event','operation/event_type is required.');
 if(!at||!Number.isFinite(Date.parse(at)))
  c.fail('invalid_event','at/time must be a valid date-time.');
 if(!payload||typeof payload!=='object'||Array.isArray(payload))
  c.fail('invalid_event','payload/data must be an object.');
 return {event_id:String(event.event_id),type,at,payload};
}
function applyEvent(ctx,data,event){
 const {event_id,type,at,p}=(()=>{const n=normalize(event);return {...n,p:n.payload};})();
 const ectx={...ctx,virtual_now:at};
 data.event_receipts=data.event_receipts||[];
 const fingerprint=JSON.stringify({type,at,payload:p});
 const prior=data.event_receipts.find(r=>r.event_id===event_id);
 if(prior){
  if(prior.fingerprint!==fingerprint)
   c.fail('idempotency_conflict','The same event_id cannot identify different event content.');
  return data; // prior result: no reapplied effect, no resent Mail
 }
 // An event that names a wedding this account does not have is refused, like
 // an unknown vendor or venue: it must not commit with nobody told. Without a
 // wedding_id the account's one wedding is meant.
 const wedding=p.wedding_id===undefined?data.weddings[0]:c.find(data,'weddings',p.wedding_id);
 if(type==='vowplan.vendor.cancelled'){
  c.maxText('reason',p.reason);
  const vendor=c.find(data,'vendors',p.vendor_id);
  const booking=data.bookings.find(b=>b.target_id===vendor.id&&b.status==='booked'&&(p.wedding_id===undefined||b.wedding_id===wedding.id));
  if(!booking)c.fail('precondition_failed','precondition_failed: no active vendor booking; no state change, no Mail.');
  // Same rule as the cancel tools: once the wedding date has passed a
  // booking cannot be cancelled, by event either -- no budget release,
  // timeline rewrite or Mail after the wedding.
  const w=data.weddings.find(x=>x.id===booking.wedding_id)||data.weddings[0];
  if(Date.parse(at)>=Date.parse(w.wedding_date))
   c.fail('precondition_failed','precondition_failed: the wedding date has passed; a booking cannot be cancelled after the wedding. No state change, no Mail.');
  booking.status='cancelled';booking.cancelled_at=at;booking.cancel_reason=p.reason||null;c.stamp(ectx,booking,'cancelled');
  vendor.status='cancelled';vendor.prepared_confirmation_id=null;vendor.prepared_terms=null;vendor.booked_terms=null;vendor.version=(vendor.version||1)+1;c.stamp(ectx,vendor,'cancelled');
  // Same as the cancel tools: release the linked line whatever its
  // current status, and reopen the book/hire task unless another booking
  // of the same kind still stands.
  c.releaseBookingLine(ectx,data,booking,vendor.category);
  let marked=c.reopenBookTask(ectx,data,booking.wedding_id,vendor.category);
  for(const t of data.timeline_items)if(t.wedding_id===booking.wedding_id&&t.vendor_id===vendor.id&&t.status==='pending'){t.status='needs_review';c.stamp(ectx,t,'needs_review');marked=true;}
  if(!marked)c.create(ectx,data,'timeline_items','timeline',{request_id:event_id,wedding_id:booking.wedding_id,name:'Find a replacement for '+vendor.name,status:'needs_review',due_date:at,starts_at:at,ends_at:null,location:vendor.location||null,vendor_id:vendor.id});
  c.notify(ectx,data,{kind:'vendor_booking',target:booking,resulting_status:'cancelled',dedup_key:event_id+':'+data.owner_person_id,request_id:event_id,recipient_person_id:data.owner_person_id,title:'VowPlan vendor cancellation',text:'Your booked vendor '+vendor.name+' has cancelled. Its budget commitment was released and the related timeline item was marked needs-review in VowPlan, so you can line up a replacement.'});
 }else if(type==='vowplan.rsvp.deadline'){
  const guests=data.guests.filter(g=>g.wedding_id===wedding.id&&g.status==='invited');
  // Never silently drop a guest: a non-responding guest with no person_id
  // cannot receive the reminder, so surface that before sending any Mail.
  const unresolved=guests.filter(g=>!g.person_id);
  if(unresolved.length)
   c.fail('precondition_failed','precondition_failed: RSVP reminder cannot reach '+unresolved.map(g=>g.name).join(', ')+' (no person_id on the guest record); no Mail sent. Add a person_id for each guest and retry.');
  if(p.deadline&&!Number.isFinite(Date.parse(p.deadline)))
   c.fail('invalid_event','deadline must be a valid date or date-time; no Mail sent.');
  // Without a deadline in the event, state the wedding's recorded one while
  // it is still ahead, otherwise no date; never the time of the event itself.
  const deadline=p.deadline||(Date.parse(wedding.rsvp_deadline)>Date.parse(at)?wedding.rsvp_deadline:null);
  // A date-only deadline (UTC midnight) keeps its own calendar day.
  const when=deadline?'by '+c.day(deadline,/T/i.test(deadline)?wedding.timezone:'UTC'):'as soon as you can';
  for(const g of guests)
   c.notify(ectx,data,{kind:'guest',target:g,resulting_status:'rsvp_reminder',dedup_key:event_id+':'+g.person_id,request_id:event_id,recipient_person_id:g.person_id,title:'VowPlan RSVP reminder',text:'Please reply to your wedding invitation '+when+'.'});
 }else if(type==='vowplan.venue.hold_expired'){
  const venue=c.find(data,'venues',p.venue_id);
  if(venue.status==='booked')c.fail('precondition_failed','precondition_failed: hold already booked; no state change, no Mail.');
  if(!['held','prepared_confirmation'].includes(venue.status))c.fail('precondition_failed','precondition_failed: no active hold; no state change, no Mail.');
  // Validate the recorded expiry against the event time: an early or
  // malformed expiry event must not release a still-valid hold.
  const holdExpiry=Date.parse(venue.hold_expires_at||'');
  if(!Number.isFinite(holdExpiry))
   c.fail('precondition_failed','precondition_failed: venue hold has no recorded expiry; no state change, no Mail.');
  if(p.expired_at!==undefined&&!Number.isFinite(Date.parse(p.expired_at)))
   c.fail('invalid_event','expired_at must be a valid date-time; no state change, no Mail.');
  const expiredAt=p.expired_at!==undefined?Date.parse(p.expired_at):Date.parse(at);
  if(expiredAt<holdExpiry||Date.parse(at)<holdExpiry)
   c.fail('precondition_failed','precondition_failed: hold has not expired yet (hold_expires_at '+venue.hold_expires_at+'); no state change, no Mail.');
  for(const pc of data.prepared_confirmations)if(pc.target_id===venue.id&&pc.status==='prepared'){pc.status='expired';pc.version+=1;c.stamp(ectx,pc,'expired');}
  venue.status='available';venue.hold_expires_at=null;venue.prepared_confirmation_id=null;venue.prepared_terms=null;venue.version=(venue.version||1)+1;c.stamp(ectx,venue,'hold_expired');
  c.notify(ectx,data,{kind:'venue',target:venue,resulting_status:'available',dedup_key:event_id+':'+data.owner_person_id,request_id:event_id,recipient_person_id:data.owner_person_id,title:'VowPlan venue hold expired',text:'The hold on '+venue.name+' expired and the venue returned to available.'});
 }else c.fail('invalid_event','Unsupported VowPlan event.');
 data.event_receipts.push({id:'event-receipt-'+event_id,account_id:data.account_id,created_at:at,updated_at:at,history:[{at,action:'applied'}],provenance:'synthetic',event_id,type,at,fingerprint,status:'applied'});
 return data;}
module.exports={applyEvent};
