'use strict';
const c=require('./common.cjs');
const CONFIRM_SOURCE=require('./confirm-control.cjs');
const {randomUUID}=require('node:crypto');
// Approved reads (authoritative date fields per proposal Sec.4).
const READS={'vowplan.venues.list':['venues','booked_at'],'vowplan.vendors.list':['vendors','booked_at'],'vowplan.guests.list':['guests','rsvp_at'],'vowplan.budget.list':['budget_items','recorded_at'],'vowplan.timeline.list':['timeline_items','due_date']};
function wedding(data,id){return c.find(data,'weddings',id||data.weddings[0].id);}
// Nothing can be held, prepared, booked or cancelled (a booked booking) for
// a wedding that has already happened, and no hold or prepared terms may
// run past the wedding date:
// defaults are capped at it, an explicit later expiry is refused.
function assertBeforeWedding(ctx,w,action){
 if(Date.parse(ctx.virtual_now)>=Date.parse(w.wedding_date))
  c.fail('invalid_state','The wedding date ('+day(w.wedding_date,w.timezone)+') has passed; '+action+' is no longer possible. Nothing was changed.');}
// expected_version is the runtime {epoch, revision} state version, checked by
// the Core before this handler runs; it is not a per-record version.
function guard(item,args){ if(args.request_id&&item.last_request_id===args.request_id)return true; return false;}
const money=cents=>'$'+(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const {day}=c;
// The seven dietary choices the GUI form offers (none + six); MCP writes are
// limited to the same values so nothing free-text reaches the pages.
const DIETARY=[null,'vegetarian','vegan','gluten-free','nut allergy','halal','kosher'];
function dietary(v){if(v===undefined)return undefined;const n=v===null||v==='' ?null:String(v).trim().toLowerCase();
 if(!DIETARY.includes(n))c.fail('invalid_arguments','dietary_needs must be one of: vegetarian, vegan, gluten-free, nut allergy, halal, kosher, or null.');
 return n;}
// Per-person totals follow the current guest list, not the seeded count:
// a list emptied by removals counts 0, not the seeded guest_count. The
// seeded count is only a fallback for fixtures with no guest records at all.
function guestCount(data,w){const rows=data.guests.filter(g=>g.wedding_id===w.id);
 if(!rows.length)return w.guest_count||0;
 return rows.filter(g=>g.status!=='removed').length;}
function perPersonNote(target,total,guests){
 const pp=target.price_per_person_cents/100;
 let note='$'+pp.toLocaleString('en-US')+' per person \u00b7 $'+(total/100).toLocaleString('en-US')+' for '+guests+(guests===1?' guest':' guests');
 if((target.minimum_cents||0)>target.price_per_person_cents*guests)note+=' ($'+(target.minimum_cents/100).toLocaleString('en-US')+' minimum)';
 return note;}
function perPerson(target,guests){if(!target.price_per_person_cents||!guests)return null;
 const total=Math.max(target.minimum_cents||0,target.price_per_person_cents*guests);
 return {total,note:perPersonNote(target,total,guests)};}
function guestText(args){c.maxText('name',args.name,'Guest name');c.maxText('household',args.household);c.maxText('person_id',args.person_id);}
function touch(ctx,item,action,args){item.version=(item.version||1)+1;if(args&&args.request_id)item.last_request_id=args.request_id;c.stamp(ctx,item,action);}
function prepare(ctx,data,targetType,targetId,args){
 const coll=targetType==='venue'?'venues':'vendors';const target=c.find(data,coll,targetId);
 if(guard(target,args)){const pc=data.prepared_confirmations.find(p=>p.id===target.prepared_confirmation_id);if(pc)return pc;}
 const w=wedding(data,args.wedding_id);
 assertBeforeWedding(ctx,w,'preparing a booking');
 // Venue lifecycle is available -> held -> prepared_confirmation: an
 // available venue cannot skip the date hold. Vendors have no hold step.
 if(targetType==='venue'){
  if(!['held','prepared_confirmation'].includes(target.status))
   c.fail('invalid_state','Hold this venue date before preparing a booking confirmation (status '+target.status+').');
  if(target.hold_expires_at&&Date.parse(target.hold_expires_at)<=Date.parse(ctx.virtual_now))
   c.fail('invalid_state','The hold on this venue has expired; hold the date again before preparing a booking confirmation.');
  const other=data.bookings.find(b=>b.wedding_id===w.id&&b.target_type==='venue'&&b.status==='booked'&&b.target_id!==target.id);
  if(other)c.fail('invalid_state','Another venue is already booked for this wedding; cancel that booking before preparing a different venue.');
 }else if(!['available','prepared_confirmation'].includes(target.status))
  c.fail('invalid_state','Target is not bookable (status '+target.status+').');
 if(args.guest_count!==undefined&&(!Number.isInteger(args.guest_count)||args.guest_count<1))
  c.fail('invalid_arguments','guest_count must be a positive integer.');
 if(args.guest_count>c.MAX_GUESTS)
  c.fail('invalid_arguments','guest_count can be at most '+c.MAX_GUESTS.toLocaleString('en-US')+'.');
 if(args.terms!==undefined)c.maxText('terms',JSON.stringify(args.terms));
 // Capacity is checked against the effective guest count: the current guest
 // list, or a larger expected count the caller states, never a smaller one.
 const guests=Math.max(args.guest_count||0,guestCount(data,w));
 if(targetType==='venue'&&target.capacity&&guests>target.capacity)
  c.fail('invalid_state','Venue capacity ('+target.capacity+') is below the guest count ('+guests+').');
 // Per-person listings are prepared as a total for the guest count (subject
 // to the listing minimum), never as the per-person figure. The amount is
 // derived from the listing: a caller-supplied amount_cents that does not
 // exactly match the derived amount is rejected, so the amount the user
 // confirms, the budget commits and Mail reports cannot be forged lower.
 const pp=perPerson(target,guests);
 const listed=pp?pp.total:target.price_cents;
 if(args.amount_cents!==undefined&&args.amount_cents!==listed)
  c.fail('invalid_arguments','amount_cents must match the listing price for the guest count ('+listed+' cents); omit it to use the listing price.');
 const amount=listed;
 if(args.date!==undefined&&Date.parse(args.date)!==Date.parse(w.wedding_date))
  c.fail('invalid_arguments','date must be the wedding date; omit it to use the wedding date.');
 let expires=args.expires_at||target.hold_expires_at||new Date(Date.parse(ctx.virtual_now)+7*864e5).toISOString();
 if(!Number.isFinite(Date.parse(expires))||Date.parse(expires)<=Date.parse(ctx.virtual_now))
  c.fail('invalid_arguments','expires_at must be a future date-time.');
 if(args.expires_at&&Date.parse(expires)>Date.parse(w.wedding_date))
  c.fail('invalid_arguments','expires_at cannot run past the wedding date.');
 // A default expiry (now + 7 days, or a seeded hold running long) is capped
 // at the wedding date instead of asking for confirmation after it.
 if(Date.parse(expires)>Date.parse(w.wedding_date))expires=new Date(Date.parse(w.wedding_date)).toISOString();
 if(targetType==='venue'&&target.hold_expires_at&&Date.parse(expires)>Date.parse(target.hold_expires_at))
  c.fail('invalid_arguments','expires_at cannot outlive the venue hold.');
 if(targetType!=='venue'&&Date.parse(expires)>Date.parse(ctx.virtual_now)+7*864e5)
  c.fail('invalid_arguments','expires_at cannot be more than 7 days ahead.');
 for(const p of data.prepared_confirmations)if(p.target_id===target.id&&p.status==='prepared'){p.status='superseded';p.version+=1;c.stamp(ctx,p,'superseded');}
 // Caller terms may add notes but cannot override the derived terms.
 const terms={...(args.terms||{}),amount_cents:amount,date:w.wedding_date,location:target.location||null,capacity:target.capacity||null,category:target.category_label||null,price_note:(pp?pp.note:target.price_note)||null,guest_count:guests||null};
 const pc=c.create(ctx,data,'prepared_confirmations','prepared',{request_id:args.request_id,wedding_id:w.id,target_type:targetType,target_id:target.id,status:'prepared',version:1,amount_cents:amount,prepared_at:ctx.virtual_now,expires_at:expires,terms});
 target.status='prepared_confirmation';target.prepared_confirmation_id=pc.id;target.prepared_confirmation_version=pc.version;target.prepared_terms=pc.terms;target.prepared_expires_at=pc.expires_at;touch(ctx,target,'prepared_confirmation',args);
 return pc;}
function book(ctx,data,targetType,args){
 // Booking requires the user_confirmation attestation the GUI confirm
 // control sends after the user acknowledges the exact amount and date; a
 // call carrying only the prepared ID/version is refused, with no state
 // change. Known limitation: the runtime gives this handler no caller
 // identity, so it cannot tell the Web Host from an agent MCP client; a
 // caller that fabricates the attestation is not distinguishable here.
 // That needs a runtime/Infra caller signal (see README).
 const uc=args.user_confirmation;
 if(!uc||uc.source!==CONFIRM_SOURCE||uc.confirmed!==true)
  c.fail('permission_denied','Booking requires explicit user confirmation from the confirm control; this call did not come from it, so no booking was created.');
 if(!args.prepared_confirmation_id||args.prepared_confirmation_version===undefined)c.fail('invalid_state','Booking requires explicit user confirmation via a prepared confirmation.');
 const pc=c.find(data,'prepared_confirmations',args.prepared_confirmation_id);
 if(pc.target_type!==targetType)c.fail('invalid_state','Prepared confirmation does not match this booking type.');
 assertBeforeWedding(ctx,wedding(data,pc.wedding_id),'booking');
 if(pc.status!=='prepared')c.fail('invalid_state','Prepared confirmation is no longer current.');
 if(pc.version!==args.prepared_confirmation_version)c.fail('invalid_state','Prepared confirmation version is stale or mismatched.');
 if(uc.acknowledged_amount_cents!==pc.amount_cents||Date.parse(uc.acknowledged_date)!==Date.parse(pc.terms?.date||''))
  c.fail('invalid_state','The acknowledged terms do not match the prepared confirmation; review the current terms and confirm again.');
 const coll=targetType==='venue'?'venues':'vendors';const target=c.find(data,coll,pc.target_id);
 // A lapsed confirmation is refused with no state change, and the message
 // says only that: this handler throws, so any status written here would be
 // rolled back and claiming the record "returned to available" would be
 // false. The lists report the lapse against the current clock (see
 // deriveListing) and prepare_confirmation supersedes the stale terms.
 if(Date.parse(pc.expires_at)<=Date.parse(ctx.virtual_now))
  c.fail('invalid_state','Prepared confirmation has expired; prepare the booking again to review fresh terms. Nothing was booked.');
 if(target.status==='booked')c.fail('invalid_state','Target is already booked for the date.');
 if(targetType==='venue'){
  const other=data.bookings.find(b=>b.wedding_id===pc.wedding_id&&b.target_type==='venue'&&b.status==='booked'&&b.target_id!==target.id);
  if(other)c.fail('invalid_state','Another venue is already booked for this wedding; cancel that booking before booking a different venue.');
  const guests=Math.max(pc.terms?.guest_count||0,guestCount(data,wedding(data,pc.wedding_id)));
  if(target.capacity&&guests>target.capacity)c.fail('invalid_state','Venue capacity ('+target.capacity+') is below the guest count ('+guests+').');
 }
 pc.status='confirmed';pc.version+=1;c.stamp(ctx,pc,'confirmed');
 // Keep the confirmed terms on the booked record: the card and the list
 // must show the booked amount and guest count, not the seeded listing
 // price, even if the guest list changes after booking.
 target.status='booked';target.booked_at=ctx.virtual_now;target.booked_terms=c.copy(pc.terms);target.prepared_terms=null;touch(ctx,target,'booked',args);
 const booking=c.create(ctx,data,'bookings','booking',{request_id:args.request_id,wedding_id:pc.wedding_id,target_type:targetType,target_id:target.id,prepared_confirmation_id:pc.id,status:'booked',amount_cents:pc.amount_cents,booked_at:ctx.virtual_now,cancelled_at:null,cancel_reason:null});
 // Commit against the couple's existing category ceiling: reuse the planned
 // (or previously released) budget line for this category, preserving its
 // planned_cents, so an over-ceiling booking reports overrun instead of a
 // fresh line planned at exactly the booking amount.
 const category=targetType==='venue'?'venue':(target.category||'vendor');
 const catLines=data.budget_items.filter(b=>b.wedding_id===pc.wedding_id&&b.category===category);
 const ceilingLine=catLines.find(b=>b.status==='planned'&&!b.booking_id)||catLines.find(b=>b.status==='released');
 if(ceilingLine){ceilingLine.status='committed';ceilingLine.committed_cents=pc.amount_cents;ceilingLine.booking_id=booking.id;ceilingLine.recorded_at=ctx.virtual_now;if(args.due_at)ceilingLine.due_at=args.due_at;ceilingLine.overrun=pc.amount_cents>(ceilingLine.planned_cents??ceilingLine.estimated_cents??0);touch(ctx,ceilingLine,'committed',args);}
 else{const ceiling=catLines.length?catLines.reduce((sum,b)=>sum+(b.planned_cents??b.estimated_cents??0),0):pc.amount_cents;
  const committedTotal=catLines.filter(b=>b.status==='committed').reduce((sum,b)=>sum+(b.committed_cents||0),0)+pc.amount_cents;
  // A second booking in a category that already has lines planned nothing
  // new: its line carries planned_cents 0 so the planned total does not
  // grow by a copied ceiling, and it reads over plan once the category's
  // committed total passes that ceiling. Only a category with no line at
  // all starts planned at the booking amount.
  c.create(ctx,data,'budget_items','budget',{request_id:args.request_id,wedding_id:pc.wedding_id,category,name:target.name+' booking',status:'committed',planned_cents:catLines.length?0:ceiling,estimated_cents:pc.amount_cents,committed_cents:pc.amount_cents,actual_cents:null,recorded_at:ctx.virtual_now,due_at:args.due_at||null,booking_id:booking.id,overrun:committedTotal>ceiling});}
 // The matching planning task follows the booking, as in the seeds: a
 // venue/photographer/florist/cake booking marks its task done (and links
 // it to the booked record, so cancelling can reopen it).
 const taskName=c.BOOK_TASKS[category];
 if(taskName)for(const t of data.timeline_items)
  if(t.wedding_id===pc.wedding_id&&t.name===taskName&&t.status!=='done'){
   t.status='done';t.vendor_id=target.id;c.stamp(ctx,t,'done');}
 c.notify(ctx,data,{kind:targetType+'_booking',target:booking,resulting_status:'booked',request_id:args.request_id,recipient_person_id:data.owner_person_id,title:'VowPlan '+targetType+' booked',text:target.name+' is booked for '+day(pc.terms.date,wedding(data,pc.wedding_id).timezone)+' at '+money(pc.amount_cents)+(target.location?' ('+target.location+')':'')+'. The amount is committed in your VowPlan budget.'});
 return booking;}
function cancelBooking(ctx,data,targetType,targetId,args,by){
 const coll=targetType==='venue'?'venues':'vendors';const target=c.find(data,coll,targetId);
 if(guard(target,args))return target;
 c.maxText('reason',args.reason);
 const booking=data.bookings.find(b=>b.target_id===target.id&&b.status==='booked');
 if(target.status==='held'||target.status==='prepared_confirmation'){ // release hold / decline confirmation
   for(const p of data.prepared_confirmations)if(p.target_id===target.id&&p.status==='prepared'){p.status='declined';p.version+=1;c.stamp(ctx,p,'declined');}
   const wasPrepared=target.status==='prepared_confirmation';
   // Declining live terms keeps a still-valid venue hold. But when the
   // terms have already lapsed the list reports the venue as held and the
   // card offers Release hold, so this one action must release the hold
   // itself, not silently decline the stale terms and keep holding.
   const termsLapsed=wasPrepared&&target.prepared_expires_at&&
     Date.parse(target.prepared_expires_at)<=Date.parse(ctx.virtual_now);
   target.status=!termsLapsed&&wasPrepared&&target.hold_expires_at&&Date.parse(target.hold_expires_at)>Date.parse(ctx.virtual_now)?'held':'available';
   if(target.status==='available')target.hold_expires_at=null;
   target.prepared_confirmation_id=null;target.prepared_terms=null;target.prepared_expires_at=null;touch(ctx,target,'released',args);return target;}
 if(!booking)c.fail('invalid_state','No active booking or hold to cancel.');
 // A booked booking cannot be cancelled once the wedding date has passed:
 // that would release its budget commitment, rewrite timeline tasks and
 // send a cancellation Mail after the wedding. Releasing a hold or
 // declining terms above stays allowed. Checked before any mutation, so
 // the refusal changes no budget line, task or Mail.
 assertBeforeWedding(ctx,wedding(data,booking.wedding_id),'cancelling a booking');
 booking.status='cancelled';booking.cancelled_at=ctx.virtual_now;booking.cancel_reason=args.reason||null;c.stamp(ctx,booking,'cancelled');
 target.status='cancelled';target.prepared_confirmation_id=null;target.prepared_terms=null;target.booked_terms=null;touch(ctx,target,'cancelled',args);
 // Release the linked line whatever its current status, and reopen the
 // book/hire task the booking had marked done (unless another booking of
 // the same kind still stands).
 const cat=targetType==='venue'?'venue':target.category;
 c.releaseBookingLine(ctx,data,booking,cat);
 let marked=c.reopenBookTask(ctx,data,booking.wedding_id,cat);
 for(const t of data.timeline_items)if(t.wedding_id===booking.wedding_id&&t.vendor_id===target.id&&t.status==='pending'){t.status='needs_review';c.stamp(ctx,t,'needs_review');marked=true;}
 if(!marked&&targetType==='vendor')c.create(ctx,data,'timeline_items','timeline',{request_id:args.request_id,wedding_id:booking.wedding_id,name:'Find a replacement for '+target.name,status:'needs_review',due_date:ctx.virtual_now,starts_at:ctx.virtual_now,ends_at:null,location:target.location||null,vendor_id:target.id});
 c.notify(ctx,data,{kind:targetType+'_booking',target:booking,resulting_status:'cancelled',request_id:args.request_id,recipient_person_id:data.owner_person_id,title:'VowPlan '+targetType+' booking cancelled',text:'Your booking with '+target.name+' was cancelled; the budget commitment was released.'});
 return target;}
// Clock-derived listing status, also when only the clock moved (no event):
// the stored record is untouched, the list copy reports the state the
// couple can act on now, with an explicit flag for what lapsed.
// - A venue hold whose time has passed reads expired/hold_expired, so the
//   GUI offers Hold this date again instead of Prepare booking.
// - A prepared confirmation whose "confirm by" time has passed reads
//   confirmation_expired and falls back to the state re-preparing starts
//   from: held for a venue whose hold is still valid (prepared with an
//   expires_at earlier than its hold), available for a vendor, expired for
//   a venue whose hold has passed too. Confirm booking is never offered
//   against lapsed terms; Prepare booking is.
function deriveListing(ctx,kind){return it=>{
 const now=Date.parse(ctx.virtual_now);
 const holdLapsed=kind==='venue'&&['held','prepared_confirmation'].includes(it.status)&&
   it.hold_expires_at&&Date.parse(it.hold_expires_at)<=now;
 const confirmationLapsed=it.status==='prepared_confirmation'&&it.prepared_expires_at&&
   Date.parse(it.prepared_expires_at)<=now;
 if(confirmationLapsed)it.confirmation_expired=true;
 if(holdLapsed){it.hold_expired=true;it.status='expired';}
 else if(confirmationLapsed)it.status=kind==='venue'?'held':'available';
};}
function handleTool(ctx,data,name,args={}){
 if(READS[name]){const kind=name==='vowplan.venues.list'?'venue'
    :name==='vowplan.vendors.list'?'vendor':null;
   // deriveListing runs inside c.list, before the status filter and paging.
   const r=c.list(data,...READS[name],args,kind?deriveListing(ctx,kind):undefined);
   const w=data.weddings[0];
   r.wedding={couple_names:w.couple_names,wedding_date:w.wedding_date,rsvp_deadline:w.rsvp_deadline||null,location:w.location||null,timezone:w.timezone||null,guest_count:guestCount(data,w),
     // Clock-derived, like the listing flags: the GUI has no virtual clock
     // of its own, so it reads this to stop offering Cancel booking (the
     // server refuses it too) once the wedding date has passed.
     wedding_passed:Date.parse(ctx.virtual_now)>=Date.parse(w.wedding_date)};
   if(name==='vowplan.venues.list'||name==='vowplan.vendors.list')
     for(const it of r.items){
       // A booked listing shows what was actually booked (the active
       // booking's amount and the confirmed terms' guest count), never
       // the seeded listing price and never a total recomputed from a
       // guest list that changed after booking. Seeded bookings carry
       // no confirmed terms: above the minimum the booked count is the
       // amount over the per-person price; at the minimum the seeded
       // note already states the booked amount and count, so it stays.
       if(it.status==='booked'){
         const booking=data.bookings.find(b=>b.target_id===it.id&&b.status==='booked');
         if(booking){it.price_cents=booking.amount_cents;
           const pc=booking.prepared_confirmation_id?
             data.prepared_confirmations.find(p=>p.id===booking.prepared_confirmation_id):null;
           const terms=it.booked_terms||(pc&&pc.terms);
           if(terms&&terms.price_note)it.price_note=terms.price_note;
           else if(it.price_per_person_cents&&
               booking.amount_cents>(it.minimum_cents||0)&&
               booking.amount_cents%it.price_per_person_cents===0)
             it.price_note=perPersonNote(it,booking.amount_cents,
               booking.amount_cents/it.price_per_person_cents);}
       // Prepared terms likewise: the card price is the amount awaiting
       // confirmation, not a total for a guest list changed since.
       }else if(it.status==='prepared_confirmation'&&it.prepared_terms&&
           it.prepared_terms.amount_cents!=null){
         it.price_cents=it.prepared_terms.amount_cents;
         if(it.prepared_terms.price_note)it.price_note=it.prepared_terms.price_note;
       }else{const pp=perPerson(it,guestCount(data,w));
         if(pp){it.price_cents=pp.total;it.price_note=pp.note;}}}
   if(name==='vowplan.budget.list')for(const b of r.items){b.overrun=(b.committed_cents??0)>(b.planned_cents??b.estimated_cents??0);
     // Derived like wedding_passed: the Budget page reads this to refuse
     // a $0 save on a still-booked booking's line before sending it (the
     // server refuses it too).
     b.booking_active=!!(b.booking_id&&data.bookings.some(x=>x.id===b.booking_id&&x.status==='booked'));}
   return {data,result:r};}
 let item;
 if(name==='vowplan.venues.hold'){item=c.find(data,'venues',args.venue_id||args.id);
  if(!guard(item,args)){
   const w=wedding(data,args.wedding_id);
   assertBeforeWedding(ctx,w,'holding a venue date');
   // An expired hold (clock-only advance, no event) can be held again
   // directly; a still-valid hold, prepared confirmation or booking cannot.
   const expiredHold=['held','prepared_confirmation'].includes(item.status)&&
     item.hold_expires_at&&Date.parse(item.hold_expires_at)<=Date.parse(ctx.virtual_now);
   if(item.status!=='available'&&!expiredHold)
     c.fail('invalid_state','Only an available venue, or one whose hold has expired, can be held.');
   let expires=args.hold_expires_at||args.expires_at||
     new Date(Date.parse(ctx.virtual_now)+7*864e5).toISOString();
   if(!Number.isFinite(Date.parse(expires))||Date.parse(expires)<=Date.parse(ctx.virtual_now))
     c.fail('invalid_arguments','hold_expires_at must be a future date-time.');
   if((args.hold_expires_at||args.expires_at)&&Date.parse(expires)>Date.parse(w.wedding_date))
     c.fail('invalid_arguments','hold_expires_at cannot run past the wedding date.');
   // The default seven-day hold is capped at the wedding date.
   if(Date.parse(expires)>Date.parse(w.wedding_date))expires=new Date(Date.parse(w.wedding_date)).toISOString();
   if(expiredHold){for(const p of data.prepared_confirmations)
      if(p.target_id===item.id&&p.status==='prepared'){p.status='expired';p.version+=1;c.stamp(ctx,p,'expired');}
     item.prepared_confirmation_id=null;item.prepared_terms=null;item.prepared_expires_at=null;}
   item.status='held';item.hold_expires_at=expires;touch(ctx,item,'held',args);}}
 else if(name==='vowplan.venues.prepare_confirmation')item=prepare(ctx,data,'venue',args.venue_id||args.id,args);
 else if(name==='vowplan.vendors.prepare_confirmation')item=prepare(ctx,data,'vendor',args.vendor_id||args.id,args);
 else if(name==='vowplan.venues.book')item=book(ctx,data,'venue',args);
 else if(name==='vowplan.vendors.book')item=book(ctx,data,'vendor',args);
 else if(name==='vowplan.venues.cancel')item=cancelBooking(ctx,data,'venue',args.venue_id||args.id,args);
 else if(name==='vowplan.vendors.cancel')item=cancelBooking(ctx,data,'vendor',args.vendor_id||args.id,args);
 else if(name==='vowplan.guests.invite'){const w=wedding(data,args.wedding_id);
  if(!args.name||!String(args.name).trim())c.fail('invalid_arguments','Guest name is required.');
  guestText(args);
  const diet=dietary(args.dietary_needs!==undefined?args.dietary_needs:args.meal)??null;
  const personId=args.person_id&&String(args.person_id).trim()?String(args.person_id).trim():'person-guest-'+randomUUID();
  item=c.create(ctx,data,'guests','guest',{request_id:args.request_id,wedding_id:w.id,name:String(args.name).trim(),person_id:personId,household:args.household||null,status:'invited',rsvp_status:'pending',dietary_needs:diet,meal:diet,invited_at:ctx.virtual_now,rsvp_at:null,responded_at:null,version:1});}
 else if(name==='vowplan.guests.update'){item=c.find(data,'guests',args.guest_id||args.id);
  if(!guard(item,args)){if(item.status==='removed')c.fail('invalid_state','Guest has been removed.');
   // Same rule as guests.invite and the page, checked before any field
   // is applied so a blank name changes nothing else in the same call.
   if(args.name!==undefined&&(!args.name||!String(args.name).trim()))c.fail('invalid_arguments','Guest name is required.');
   guestText(args);
   const diet=dietary(args.dietary_needs!==undefined?args.dietary_needs:args.meal);
   if(args.person_id!==undefined&&(!args.person_id||!String(args.person_id).trim()))c.fail('invalid_arguments','person_id cannot be cleared; the guest must stay reachable by RSVP-deadline Mail.');
   for(const k of ['name','household','person_id'])if(args[k]!==undefined)item[k]=k==='household'?args[k]:String(args[k]).trim();
   if(diet!==undefined){item.dietary_needs=diet;item.meal=diet;}
   touch(ctx,item,'updated',args);}}
 else if(name==='vowplan.guests.rsvp'){item=c.find(data,'guests',args.guest_id||args.id);
  const st=args.rsvp_status||args.status;
  if(!['attending','declined','accepted'].includes(st))c.fail('invalid_arguments','rsvp_status must be attending or declined.');
  if(item.status==='removed')c.fail('not_found','Guest has been removed.');
  if(!guard(item,args)){const att=st!=='declined';item.rsvp_status=att?'attending':'declined';item.status=att?'rsvp_attending':'rsvp_declined';
   item.rsvp_at=ctx.virtual_now;item.responded_at=ctx.virtual_now;
   const diet=dietary(args.dietary_needs!==undefined?args.dietary_needs:args.meal);
   if(diet!==undefined){item.dietary_needs=diet;item.meal=diet;}
   touch(ctx,item,'rsvp_'+item.rsvp_status,args);}}
 else if(name==='vowplan.guests.remove'){item=c.find(data,'guests',args.guest_id||args.id);
  if(!guard(item,args)){item.status='removed';touch(ctx,item,'removed',args);}}
 else if(name==='vowplan.budget.update'){item=c.find(data,'budget_items',args.budget_item_id||args.id);
  if(args.record_version!==undefined&&args.record_version!==item.version)c.fail('version_conflict','Stale record version; state unchanged.');
  if(!guard(item,args)){
   for(const k of ['planned_cents','estimated_cents','committed_cents','actual_cents'])
     if(args[k]!==undefined&&args[k]!==null&&(!Number.isInteger(args[k])||args[k]<0))
       c.fail('invalid_arguments',k+' must be a non-negative integer number of cents.');
     else if(args[k]>c.MAX_CENTS)
       c.fail('invalid_arguments',k+' can be at most '+c.MAX_CENTS+' ('+money(c.MAX_CENTS)+'). Nothing was changed.');
   for(const k of ['name','category']){
     if(args[k]!==undefined&&(!args[k]||!String(args[k]).trim()))
       c.fail('invalid_arguments','Budget line '+k+' is required.');
     c.maxText(k,args[k],'Budget line '+k);}
   if(args.status&&!['planned','committed','released'].includes(args.status))c.fail('invalid_arguments','Unknown budget status.');
   // A line linked to a still-booked booking must stay committed until
   // the booking is cancelled: any other status (planned or released,
   // including the Budget page's $0 save, which sends planned with
   // committed_cents 0) and zeroing/nulling the committed amount on its
   // own would drop the commitment while the venue/vendor stays booked,
   // so budget and bookings would disagree. The booking must be
   // cancelled first (cancelling releases the line itself). Checked
   // before any mutation, before or after the wedding date, so the
   // refusal changes nothing, including other fields in the same call.
   // Editing the committed amount to a non-zero figure stays allowed.
   if(item.booking_id&&((args.status&&args.status!=='committed')||
       (args.committed_cents!==undefined&&!args.committed_cents))){
    const booking=data.bookings.find(b=>b.id===item.booking_id);
    if(booking&&booking.status==='booked'){
     const target=data[booking.target_type==='venue'?'venues':'vendors']
       .find(t=>t.id===booking.target_id);
     c.fail('invalid_state','This budget line is linked to '+(target?target.name:'a booking')+
       ', which is still booked; cancel the booking first, which releases the line. Nothing was changed.');}}
   if(args.status){item.status=args.status;if(args.status==='released')item.committed_cents=0;}
   for(const k of ['planned_cents','estimated_cents','committed_cents','actual_cents'])if(args[k]!==undefined)item[k]=args[k];
   for(const k of ['name','category'])if(args[k]!==undefined)item[k]=String(args[k]).trim();
   if(item.status==='released')item.committed_cents=0; // a released line commits nothing, even if the same call supplied an amount
   item.recorded_at=ctx.virtual_now;item.overrun=(item.committed_cents??0)>(item.planned_cents??item.estimated_cents??0);
   touch(ctx,item,'updated',args);}}
 else c.fail('unknown_tool','Unknown VowPlan operation.');
 return {data,result:{id:item.id,item:c.copy(item)}};}
module.exports={handleTool,READS};
