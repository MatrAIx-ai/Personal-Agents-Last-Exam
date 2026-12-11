'use strict';
const c=require('./common.cjs');
// Approved reads (authoritative date fields per proposal Sec.4).
const READS={'vowplan.venues.list':['venues','booked_at'],'vowplan.vendors.list':['vendors','booked_at'],'vowplan.guests.list':['guests','rsvp_at'],'vowplan.budget.list':['budget_items','recorded_at'],'vowplan.timeline.list':['timeline_items','due_date']};
function wedding(data,id){return c.find(data,'weddings',id||data.weddings[0].id);}
function guard(item,args){ // expected_version / request_id when supplied
 if(args.expected_version!==undefined&&item.version!==undefined&&args.expected_version!==item.version)c.fail('version_conflict','Stale expected_version; state unchanged.');
 if(args.request_id&&item.last_request_id===args.request_id)return true; return false;}
function touch(ctx,item,action,args){item.version=(item.version||1)+1;if(args&&args.request_id)item.last_request_id=args.request_id;c.stamp(ctx,item,action);}
function prepare(ctx,data,targetType,targetId,args){
 const coll=targetType==='venue'?'venues':'vendors';const target=c.find(data,coll,targetId);
 if(guard(target,args)){const pc=data.prepared_confirmations.find(p=>p.id===target.prepared_confirmation_id);if(pc)return pc;}
 if(!['available','held','prepared_confirmation'].includes(target.status))c.fail('invalid_state','Target is not bookable (status '+target.status+').');
 if(targetType==='venue'&&args.guest_count&&target.capacity&&args.guest_count>target.capacity)c.fail('invalid_state','Venue capacity is below the guest count.');
 const w=wedding(data,args.wedding_id);const amount=args.amount_cents??target.price_cents;
 if(!Number.isInteger(amount)||amount<0)c.fail('invalid_arguments','amount_cents must be a non-negative integer.');
 for(const p of data.prepared_confirmations)if(p.target_id===target.id&&p.status==='prepared'){p.status='superseded';p.version+=1;c.stamp(ctx,p,'superseded');}
 const pc=c.create(ctx,data,'prepared_confirmations','prepared',{wedding_id:w.id,target_type:targetType,target_id:target.id,status:'prepared',version:1,amount_cents:amount,prepared_at:ctx.virtual_now,expires_at:args.expires_at||target.hold_expires_at||new Date(Date.parse(ctx.virtual_now)+7*864e5).toISOString(),terms:args.terms||{amount_cents:amount,date:args.date||w.wedding_date}});
 target.status='prepared_confirmation';target.prepared_confirmation_id=pc.id;touch(ctx,target,'prepared_confirmation',args);
 return pc;}
function book(ctx,data,targetType,args){
 if(!args.prepared_confirmation_id||args.prepared_confirmation_version===undefined)c.fail('invalid_state','Booking requires explicit user confirmation via a prepared confirmation.');
 const pc=c.find(data,'prepared_confirmations',args.prepared_confirmation_id);
 if(pc.target_type!==targetType)c.fail('invalid_state','Prepared confirmation does not match this booking type.');
 if(pc.status!=='prepared')c.fail('invalid_state','Prepared confirmation is no longer current.');
 if(pc.version!==args.prepared_confirmation_version)c.fail('invalid_state','Prepared confirmation version is stale or mismatched.');
 const coll=targetType==='venue'?'venues':'vendors';const target=c.find(data,coll,pc.target_id);
 if(Date.parse(pc.expires_at)<=Date.parse(ctx.virtual_now)){pc.status='expired';target.status='available';target.prepared_confirmation_id=null;c.stamp(ctx,target,'expired');c.fail('invalid_state','Prepared confirmation has expired; venue returned to available.');}
 if(target.status==='booked')c.fail('invalid_state','Target is already booked for the date.');
 pc.status='confirmed';pc.version+=1;c.stamp(ctx,pc,'confirmed');
 target.status='booked';target.booked_at=ctx.virtual_now;touch(ctx,target,'booked',args);
 const booking=c.create(ctx,data,'bookings','booking',{wedding_id:pc.wedding_id,target_type:targetType,target_id:target.id,prepared_confirmation_id:pc.id,status:'booked',amount_cents:pc.amount_cents,booked_at:ctx.virtual_now,cancelled_at:null,cancel_reason:null});
 c.create(ctx,data,'budget_items','budget',{wedding_id:pc.wedding_id,category:targetType,name:target.name+' booking',status:'committed',planned_cents:pc.amount_cents,estimated_cents:pc.amount_cents,committed_cents:pc.amount_cents,actual_cents:null,recorded_at:ctx.virtual_now,due_at:args.due_at||null,booking_id:booking.id,overrun:false});
 c.notify(ctx,data,{kind:targetType+'_booking',target:booking,resulting_status:'booked',recipient_person_id:data.owner_person_id,title:'VowPlan '+targetType+' booked',text:target.name+' is booked (booking '+booking.id+').'});
 return booking;}
function cancelBooking(ctx,data,targetType,targetId,args,by){
 const coll=targetType==='venue'?'venues':'vendors';const target=c.find(data,coll,targetId);
 if(guard(target,args))return target;
 const booking=data.bookings.find(b=>b.target_id===target.id&&b.status==='booked');
 if(target.status==='held'||target.status==='prepared_confirmation'){ // release hold / decline confirmation
   for(const p of data.prepared_confirmations)if(p.target_id===target.id&&p.status==='prepared'){p.status='declined';p.version+=1;c.stamp(ctx,p,'declined');}
   target.status=target.hold_expires_at&&Date.parse(target.hold_expires_at)>Date.parse(ctx.virtual_now)?'held':'available';
   if(target.status==='available')target.hold_expires_at=null;
   target.prepared_confirmation_id=null;touch(ctx,target,'released',args);return target;}
 if(!booking)c.fail('invalid_state','No active booking or hold to cancel.');
 booking.status='cancelled';booking.cancelled_at=ctx.virtual_now;booking.cancel_reason=args.reason||null;c.stamp(ctx,booking,'cancelled');
 target.status='cancelled';target.prepared_confirmation_id=null;touch(ctx,target,'cancelled',args);
 for(const b of data.budget_items)if(b.booking_id===booking.id&&b.status==='committed'){b.status='released';b.committed_cents=0;c.stamp(ctx,b,'released');}
 for(const t of data.timeline_items)if(t.wedding_id===booking.wedding_id&&t.status==='pending'){t.status='needs_review';c.stamp(ctx,t,'needs_review');break;}
 c.notify(ctx,data,{kind:targetType+'_booking',target:booking,resulting_status:'cancelled',recipient_person_id:data.owner_person_id,title:'VowPlan '+targetType+' booking cancelled',text:target.name+' booking '+booking.id+' was cancelled; the budget commitment was released.'});
 return target;}
function handleTool(ctx,data,name,args={}){
 if(READS[name]){const r=c.list(data,...READS[name],args);
   if(name==='vowplan.budget.list')for(const b of r.items)b.overrun=(b.committed_cents??0)>(b.planned_cents??b.estimated_cents??0);
   return {data,result:r};}
 let item;
 if(name==='vowplan.venues.hold'){item=c.find(data,'venues',args.venue_id||args.id);
  if(!guard(item,args)){if(item.status!=='available')c.fail('invalid_state','Only an available venue can be held.');
   item.status='held';item.hold_expires_at=args.hold_expires_at||args.expires_at||new Date(Date.parse(ctx.virtual_now)+7*864e5).toISOString();touch(ctx,item,'held',args);}}
 else if(name==='vowplan.venues.prepare_confirmation')item=prepare(ctx,data,'venue',args.venue_id||args.id,args);
 else if(name==='vowplan.vendors.prepare_confirmation')item=prepare(ctx,data,'vendor',args.vendor_id||args.id,args);
 else if(name==='vowplan.venues.book')item=book(ctx,data,'venue',args);
 else if(name==='vowplan.vendors.book')item=book(ctx,data,'vendor',args);
 else if(name==='vowplan.venues.cancel')item=cancelBooking(ctx,data,'venue',args.venue_id||args.id,args);
 else if(name==='vowplan.vendors.cancel')item=cancelBooking(ctx,data,'vendor',args.vendor_id||args.id,args);
 else if(name==='vowplan.guests.invite'){const w=wedding(data,args.wedding_id);
  if(!args.name)c.fail('invalid_arguments','Guest name is required.');
  item=c.create(ctx,data,'guests','guest',{wedding_id:w.id,name:args.name,person_id:args.person_id||null,household:args.household||null,status:'invited',rsvp_status:'pending',dietary_needs:args.dietary_needs??args.meal??null,meal:args.meal??args.dietary_needs??null,invited_at:ctx.virtual_now,rsvp_at:null,responded_at:null,version:1});}
 else if(name==='vowplan.guests.update'){item=c.find(data,'guests',args.guest_id||args.id);
  if(!guard(item,args)){if(item.status==='removed')c.fail('invalid_state','Guest has been removed.');
   for(const k of ['name','household','dietary_needs','meal','person_id'])if(args[k]!==undefined)item[k]=args[k];
   touch(ctx,item,'updated',args);}}
 else if(name==='vowplan.guests.rsvp'){item=c.find(data,'guests',args.guest_id||args.id);
  const st=args.rsvp_status||args.status;
  if(!['attending','declined','accepted'].includes(st))c.fail('invalid_arguments','rsvp_status must be attending or declined.');
  if(item.status==='removed')c.fail('not_found','Guest has been removed.');
  if(!guard(item,args)){const att=st!=='declined';item.rsvp_status=att?'attending':'declined';item.status=att?'rsvp_attending':'rsvp_declined';
   item.rsvp_at=ctx.virtual_now;item.responded_at=ctx.virtual_now;
   if(args.dietary_needs!==undefined)item.dietary_needs=args.dietary_needs; if(args.meal!==undefined){item.meal=args.meal;item.dietary_needs=args.meal;}
   touch(ctx,item,'rsvp_'+item.rsvp_status,args);}}
 else if(name==='vowplan.guests.remove'){item=c.find(data,'guests',args.guest_id||args.id);
  if(!guard(item,args)){item.status='removed';touch(ctx,item,'removed',args);}}
 else if(name==='vowplan.budget.update'){item=c.find(data,'budget_items',args.budget_item_id||args.id);
  if(!guard(item,args)){
   if(args.status){if(!['planned','committed','released'].includes(args.status))c.fail('invalid_arguments','Unknown budget status.');item.status=args.status;if(args.status==='released')item.committed_cents=0;}
   for(const k of ['planned_cents','estimated_cents','committed_cents','actual_cents','name','category'])if(args[k]!==undefined)item[k]=args[k];
   item.recorded_at=ctx.virtual_now;item.overrun=(item.committed_cents??0)>(item.planned_cents??item.estimated_cents??0);
   touch(ctx,item,'updated',args);}}
 else c.fail('unknown_tool','Unknown VowPlan operation.');
 return {data,result:{id:item.id,item:c.copy(item)}};}
module.exports={handleTool,READS};
