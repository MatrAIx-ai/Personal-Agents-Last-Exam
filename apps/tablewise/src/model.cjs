'use strict';
const crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const groups=['venues','slots','grants','holds','previews','reservations','receipts','inquiries','quotes','refunds','notices','history'];
const need=(yes,code,message)=>{if(!yes)throw Object.assign(Error(message),{code});};
const stamp=x=>{const t=Date.parse(x);need(Number.isFinite(t),'invalid_time','Invalid timestamp.');return t;};
const cents=x=>{need(Number.isSafeInteger(x)&&x>=0&&x<=9e12,'invalid_amount','Use supported nonnegative integer cents.');return x;};
const records=d=>groups.flatMap(k=>d[k]);
const find=(d,k,id)=>{const r=d[k].find(r=>r.id===id);need(r,'not_found',k+' record not found.');return r;};
function id(d,prefix){const used=new Set(records(d).map(r=>r.id));let value;do{value=prefix+'-'+d.next_id++;}while(used.has(value));return value;}
const hash=text=>crypto.createHash('sha256').update(text).digest('hex');
const file=(filename,text)=>({filename,mime_type:'text/plain',base64:Buffer.from(text).toString('base64'),sha256:hash(text)});
const clocks=new Map();
function localDate(value,timeZone='America/Los_Angeles'){
  if(!clocks.has(timeZone))clocks.set(timeZone,new Intl.DateTimeFormat('en-CA',{
    timeZone,year:'numeric',month:'2-digit',day:'2-digit'}));
  return clocks.get(timeZone).format(new Date(value));
}
// A "through" date includes that whole local calendar day. Find the first
// UTC instant after it without assuming a fixed offset across daylight saving.
function deadlineAfter(date,timeZone){
  const noon=stamp(date+'T12:00:00Z');
  need(new Date(noon).toISOString().slice(0,10)===date,'invalid_cutoff','Invalid refund date.');
  let low=noon-86400000,high=noon+2*86400000;
  while(high-low>1){
    const mid=Math.floor((low+high)/2);
    if(localDate(mid,timeZone)<=date)low=mid;
    else high=mid;
  }
  return new Date(high).toISOString();
}
const receiptClock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',
 day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'longOffset'});
function receiptTime(value){
 const fields=Object.fromEntries(receiptClock.formatToParts(new Date(value)).map(({type,value:part})=>[type,part]));
 return fields.year+'-'+fields.month+'-'+fields.day+'T'+fields.hour+':'+fields.minute+':'+fields.second+fields.timeZoneName.replace('GMT','').replace('−','-');
}

const balance=r=>r.status==='cancelled'?0:cents(Math.max(0,r.snapshot.cost.total_cents-r.deposit_paid_cents-(r.balance_paid_cents||0)));
function reservationView(r,ctx){
 const view={...structuredClone(r),balance_due_cents:balance(r)};
 if(view.alternatives)view.alternatives=view.alternatives.filter(a=>r.status==='confirmed'&&stamp(ctx.virtual_now)<stamp(a.expires_at));
 return view;
}
function releaseRules(ctx,d){const seen=new Set();return d.slots.filter(s=>stamp(s.release_at)>stamp(ctx.virtual_now)).flatMap(s=>{const row={venue_id:s.venue_id,date:localDate(s.starts_at,d.time_zone),opens_at:s.release_at},key=JSON.stringify(row);if(seen.has(key))return [];seen.add(key);return [row];});}
function publicNotice(n){
 return n.channel==='sms'?{...n,text:'Verification code sent to the booked mobile. Check Messages.'}:n;
}
function visibleWorkspace(ctx,d){const view=structuredClone(d);
 if(d.delivery){
   const {default_email,mobile,card_labels}=d.delivery;
   view.booking_profile={default_email,mobile,card_labels};
 }
 delete view.delivery;
 view.diner=require('./diner.cjs').view(ctx,d);
 view.notices=view.notices.map(publicNotice);
 view.slots=view.slots.filter(s=>stamp(s.release_at)<=stamp(ctx.virtual_now));view.reservations=view.reservations.map(r=>reservationView(r,ctx));return view;}
const roundedRate=(amount,bps)=>cents(Number((BigInt(cents(amount))*BigInt(cents(bps))+5000n)/10000n));
function price(terms,party){
  const base=Math.max(cents(terms.menu_cents*party),terms.minimum_cents);
  const food=cents(base-roundedRate(base,terms.discount_bps||0));
  const service=roundedRate(food,terms.service_bps),tax=roundedRate(food,terms.tax_bps);
  const total=cents(food+service+tax);
  const deposit=terms.deposit_per_guest_cents===undefined ? terms.deposit_cents :
    (party>=(terms.deposit_min_party||1)?cents(party*terms.deposit_per_guest_cents):0);
  need(deposit<=total||!base,'invalid_terms','Deposit exceeds meal total.');
  return {food_cents:food,service_cents:service,tax_cents:tax,total_cents:total,
    deposit_cents:deposit,balance_cents:Math.max(0,total-deposit)};
}
const alive=(ctx,h)=>h.status==='held'&&stamp(ctx.virtual_now)<stamp(h.expires_at);
function seats(ctx,d,s,ignoreHold=null,ignoreReservation=null){const held=d.holds.filter(h=>h.slot_id===s.id&&h.id!==ignoreHold&&alive(ctx,h)).reduce((n,h)=>n+h.party_size,0),booked=d.reservations.filter(r=>r.status==='confirmed'&&r.snapshot.slot_id===s.id&&r.id!==ignoreReservation).reduce((n,r)=>n+r.guaranteed_headcount,0);const reserved=d.reservations.filter(r=>r.id!==ignoreReservation&&r.status==='confirmed')
 .flatMap(r=>r.alternatives||[]).filter(a=>a.slot_id===s.id && stamp(ctx.virtual_now)<stamp(a.expires_at))
 .reduce((n,a)=>n+a.party_size,0);
 if(s.room&&(held||booked||reserved||s.external_booked_seats)){
   const parties=d.holds.filter(h=>h.slot_id===s.id&&h.id!==ignoreHold&&alive(ctx,h)).length+
     d.reservations.filter(r=>r.status==='confirmed'&&r.snapshot.slot_id===s.id&&r.id!==ignoreReservation).length;
   return parties>1||held+booked>s.capacity?-1:0;
 }
 return s.capacity-s.external_booked_seats-held-booked-reserved;}
function fitsParty(venue,slot,party){
  return Number.isInteger(party)&&party>=1&&party<=venue.max_party_size&&
    (!slot.party_sizes||slot.party_sizes.includes(party))&&
    [slot.experience,slot.offer].every(option=>party>=(option?.min_party||1)&&party<=(option?.max_party||venue.max_party_size));
}
function availability(ctx,d,s,party){
  const left=seats(ctx,d,s),now=stamp(ctx.virtual_now),released=now>=stamp(s.release_at);
  const venue=find(d,'venues',s.venue_id);
  const status=!released?'not_yet_released':now>=stamp(s.room?.book_until||s.starts_at)?'closed':
    left>=party&&fitsParty(venue,s,party)?'open':'unavailable';
  return {slot:released?structuredClone(s):null,status,available_seats:released?Math.max(0,left):0,
    venue_id:s.venue_id,date:localDate(s.starts_at,d.time_zone),release_at:s.release_at};
}
function snapshot(ctx,d,slotId,party){
  const s=find(d,'slots',slotId),v=find(d,'venues',s.venue_id);
  need(fitsParty(v,s,party),'invalid_party','This sitting is unavailable for that party size.');
  need(stamp(ctx.virtual_now)>=stamp(s.release_at),'not_released','This sitting has not been released.');
  need(stamp(ctx.virtual_now)<stamp(s.starts_at),'closed','This sitting has started.');
  const terms=structuredClone(v.terms);
  if(s.service_menu)terms.menu_cents=s.service_menu.price_cents;
  if(s.offer?.discount_bps!==undefined)terms.discount_bps=s.offer.discount_bps;
  terms.cancel_hours=s.experience?.cancel_hours??s.offer?.cancel_hours??terms.cancel_hours;
  let free_cancel_until=s.free_cancel_until||new Date(stamp(s.starts_at)-terms.cancel_hours*3600000).toISOString();
  const fee=s.experience?.cancel_fee_per_guest_cents??s.offer?.cancel_fee_per_guest_cents;
  if(fee!==undefined){
    terms.forfeits_deposit=false;
    terms.late_fee_cents=cents(fee*party);
  }
  if(s.experience){
    const experience=s.experience;
    terms.menu_cents=experience.price_cents??0;
    if(experience.party_price_cents!==undefined)terms.minimum_cents=experience.party_price_cents;
    if(experience.full_refund_through)free_cancel_until=deadlineAfter(experience.full_refund_through,d.time_zone);
    if(s.experience.prepaid){
      // Full prepayment replaces a table deposit. Freeze the actual amount in
      // the same credit ledger so later changes can never collect it twice.
      delete terms.deposit_per_guest_cents;
      delete terms.deposit_min_party;
      terms.deposit_cents=0;
      terms.deposit_cents=price(terms,party).total_cents;
      if(s.experience.nonrefundable){
        terms.forfeits_deposit=true;
        free_cancel_until=s.release_at;
      }
    }
  }
  const cost=price(terms,party);
  if(terms.forfeits_deposit)terms.late_fee_cents=cost.deposit_cents;
  const snap={slot_id:s.id,venue_id:v.id,starts_at:s.starts_at,party_size:party,terms,cost,free_cancel_until};
  for(const key of ['service_menu','experience','offer'])if(s[key])snap[key]=structuredClone(s[key]);
  return snap;
}
function authority(ctx,d,grantId,snap,charge,exclude=null,forBooking=true){
  const g=find(d,'grants',grantId);
  need(!g.revoked&&stamp(ctx.virtual_now)<stamp(g.expires_at),
    'authority_expired','Current user authority is missing, revoked or expired.');
  const date=localDate(snap.starts_at,d.time_zone);
  need(g.venues.includes(snap.venue_id)&&g.date_from<=date&&date<=g.date_to&&snap.party_size<=g.max_party_size,
    'outside_authority','Venue, date or headcount is outside current authority.');
  need(charge<=g.max_charge_cents,'charge_limit','This action exceeds the user’s charge cap.');
  if(!forBooking)return g;
  if(g.max_total_cents!==undefined)need(snap.cost.total_cents<=g.max_total_cents,
    'total_limit','The total exceeds the authorized budget.');
  const other=d.reservations.filter(r=>r.status==='confirmed'&&r.id!==exclude);
  need(other.length<g.max_active_bookings,'booking_limit','The active booking limit is reached.');
  need(!other.some(r=>Math.abs(stamp(r.snapshot.starts_at)-stamp(snap.starts_at))<150*60000),
    'booking_conflict','Confirmed sittings need at least 150 minutes between their starts.');
  const outstanding=d.reservations.filter(r=>r.id!==exclude)
    .reduce((n,r)=>n+(r.status==='confirmed'?r.deposit_paid_cents:r.refund_due_cents-r.refund_paid_cents),0);
  const credit=exclude?find(d,'reservations',exclude).deposit_paid_cents:0;
  need(outstanding+Math.max(snap.cost.deposit_cents,credit)<=g.max_deposit_cents,
    'deposit_limit','Aggregate deposits, including pending refunds, exceed authority.');
  const fees=other.reduce((n,r)=>n+r.snapshot.terms.late_fee_cents,0);
  need(fees+snap.terms.late_fee_cents<=g.max_fee_exposure_cents,
    'fee_limit','Aggregate potential cancellation fees exceed authority.');
  return g;
}
function contactForLateRefund(snap){
  // A published refund deadline alone does not specify the late fee.
  return snap.experience?.prepaid&&!snap.terms.forfeits_deposit&&
    snap.experience.cancel_fee_per_guest_cents===undefined&&!snap.terms.late_fee_cents;
}
function unpublishedRefund(snap){
  return contactForLateRefund(snap)&&stamp(snap.free_cancel_until)===stamp(snap.starts_at)&&
    snap.experience.cancel_hours===undefined&&!snap.experience.full_refund_through;
}
function cancellation(ctx,r){
  need(!unpublishedRefund(r.snapshot),'contact_required',
    'No refund terms were published for this prepayment. Contact the restaurant before cancelling.');
  const late=stamp(ctx.virtual_now)>=stamp(r.snapshot.free_cancel_until);
  need(!late||!contactForLateRefund(r.snapshot),'contact_required',
    'The full refund window has closed. Contact the restaurant to confirm any remaining refund.');
  const fee=!late?0:r.snapshot.terms.forfeits_deposit?r.deposit_paid_cents:r.snapshot.terms.late_fee_cents;
  return {fee_cents:fee,charge_cents:Math.max(0,fee-r.deposit_paid_cents),
    refund_due_cents:Math.max(0,r.deposit_paid_cents-fee)};
}
function receipt(ctx,d,r,kind,charge,reason='',source_ref){
 const when=r.snapshot.room?x=>x:receiptTime;
 const details=r.snapshot.room?[
   'Room: '+r.snapshot.room.name,'Menu: '+r.snapshot.menu,'Contact: '+r.contact_email,
   'Card on file: '+r.card_label,'Balance method: '+r.snapshot.balance_method,
   'Balance paid: USD '+(r.balance_paid_cents/100).toFixed(2)
 ].join('\n')+'\n':'';
 const booking=r.snapshot;
 const choices=[booking.experience&&'Experience: '+booking.experience.name,
   booking.offer&&'Offer: '+booking.offer.name,booking.occasion&&'Occasion: '+booking.occasion,
   booking.special_request&&'Special request: '+booking.special_request,
   booking.experience?.prepaid&&'Prepaid with: '+booking.card_label,
   contactForLateRefund(booking)&&!unpublishedRefund(booking)&&'After the refund deadline, contact the restaurant about refund eligibility.'].filter(Boolean);
 const priceKnown=booking.terms.menu_cents||booking.terms.minimum_cents||booking.experience?.price_cents!==undefined;
 const deadline=unpublishedRefund(booking)?'Refund policy: Contact the restaurant':
   booking.experience?.nonrefundable?'Prepayment is nonrefundable':
   'Free cancellation ends: '+when(booking.free_cancel_until);
 const v=find(d,'venues',r.snapshot.venue_id),text=`TABLEWISE · ORIGINAL SYNTHETIC RECEIPT\nReservation: ${r.id}\nRevision: ${r.revision}\nAction: ${kind}\n${reason?'Reason: '+reason+'\n':''}Venue: ${v.name}\n${details}${choices.length?choices.join('\n')+'\n':''}Sitting: ${when(r.snapshot.starts_at)}\nGuaranteed guests: ${r.guaranteed_headcount}\nMeal estimate: ${priceKnown?'USD '+(r.snapshot.cost.total_cents/100).toFixed(2):'Not published'}\n${booking.experience?.prepaid?'Prepayment':'Deposit'} paid: USD ${(r.deposit_paid_cents/100).toFixed(2)}\nRemaining meal balance: ${priceKnown?'USD '+(balance(r)/100).toFixed(2):'Settle at the restaurant'}\nNew charge: USD ${(charge/100).toFixed(2)}\nCancellation fee: USD ${(r.fee_cents/100).toFixed(2)}\nRefund due: USD ${(r.refund_due_cents/100).toFixed(2)}\nOriginal payer: ${d.account_id}\nRefund actually paid: USD ${(r.refund_paid_cents/100).toFixed(2)}\n${deadline}\nRecorded: ${when(ctx.virtual_now)}\nNo real reservation or money transfer.\n`;
 const row={id:id(d,'receipt'),reservation_id:r.id,kind,at:ctx.virtual_now,text,sha256:hash(text)};d.receipts.push(row);d.notices.push({id:id(d,'notice'),reservation_id:r.id,at:ctx.virtual_now,title:(v.name+' · '+kind).slice(0,200),text,kind:'receipt',
 ...require('./private-dining.cjs').address(d,r),...(source_ref?{source_ref}:{})});return row;
}
function noticeMessages(d,n){
 const sms=n.channel==='sms',account=n.sender_account_id||d.account_id;
 const recipient=n.recipient_account_id?{kind:'app_account_ref',app_id:sms?'messages':'mail',id:n.recipient_account_id}:
   {kind:'person_ref',id:d.owner_person_id};
 const base={specversion:'1.0',id:n.id,source:'urn:pale:app:tablewise:account:'+encodeURIComponent(account),
   type:sms?'org.pale.messages.chat.v1':'org.pale.mail.notification.v1',time:n.at,datacontenttype:'application/json',
   dataschema:sms?'urn:pale:messages:chat-payload:1':'urn:pale:email-payload:1',
   data:{channel:sms?'channel.chat':'channel.email',recipient,extensions:[],
     source_object:{app_id:'tablewise',account_id:account,object_type:'reservation',object_id:n.reservation_id},
     content:sms?{conversation_id:n.conversation_id,text:n.text,attachments:[]}:
       {title:n.title,body:{format:'text/plain',text:n.text},asset_ids:[]}}};
 if(sms||(n.kind&&n.kind!=='receipt')||(!n.kind&&n.source_ref))return {notice:n,message:base};
 const attachment=structuredClone(base);attachment.id+='-receipt';attachment.type='org.pale.mail.attachments.v1';attachment.dataschema='urn:pale:email-attachments-payload:1';attachment.data.channel='channel.email.attachments';attachment.data.content={title:n.title+' receipt',body:{format:'text/plain',text:'Original electronic receipt attached.'},attachments:[file(n.reservation_id+'-'+n.id+'.txt',n.text)]};return {notice:n,message:base,attachment_message:attachment};}
function validateSeed(ctx,d){
 need(ctx.binding.accounts.some(a=>a.app_id==='tablewise'&&a.account_id===d.account_id&&a.owner_person_id===d.owner_person_id),'invalid_seed','Dining account must match trusted identity binding.');const ids=records(d).map(r=>r.id);need(new Set(ids).size===ids.length,'invalid_seed','Duplicate business IDs.');
 require('./private-dining.cjs').validate(ctx,d);
 require('./diner.cjs').validate(ctx,d);
 for(const v of d.venues){for(const k of ['menu_cents','minimum_cents','deposit_cents','late_fee_cents'])cents(v.terms[k]);need(v.terms.service_bps<=10000&&v.terms.tax_bps<=10000,'invalid_terms','Fee rates exceed 100%.');price(v.terms,v.max_party_size);}
 for(const s of d.slots){
 const v=find(d,'venues',s.venue_id);
 if(s.party_sizes)need(s.party_sizes.length&&new Set(s.party_sizes).size===s.party_sizes.length&&
   s.party_sizes.every(n=>n>=1&&n<=Math.min(v.max_party_size,s.capacity)),
   'invalid_party','Choose distinct published party sizes within the seating capacity.');
 if(s.experience||s.offer)need(!s.room&&!s.service_menu,'invalid_terms','Table offers cannot override a private agreement.');
 for(const option of [s.experience,s.offer].filter(Boolean)){
   need(!option.date||option.date===localDate(s.starts_at,d.time_zone),'invalid_terms','The date does not match this offer.');
   need((option.min_party||1)<=(option.max_party||v.max_party_size),'invalid_terms','Invalid party range for offer.');
 }
 if(s.experience){
   const {full_refund_through,price_cents,party_price_cents,min_price_cents,max_price_cents,prepaid}=s.experience;
   if(full_refund_through)need(stamp(deadlineAfter(full_refund_through,d.time_zone))<=stamp(s.starts_at),
     'invalid_cutoff','The full refund period must end before the sitting.');
   need(min_price_cents===undefined&&max_price_cents===undefined&&
     !(price_cents!==undefined&&party_price_cents!==undefined),
     'invalid_terms','Price ranges and ambiguous totals cannot be booked.');
   if(prepaid)need((party_price_cents??price_cents)>0,'invalid_terms','A prepaid experience must have a price.');
 }
 if(s.experience)need(s.experience.name.trim()&&(!s.experience.nonrefundable||s.experience.prepaid),
   'invalid_terms','Nonrefundable experiences require prepayment.');
 if(s.offer)need(s.offer.name.trim(),'invalid_terms','Name the published offer.');
 if(s.free_cancel_until)need(stamp(s.free_cancel_until)<=stamp(s.starts_at),'invalid_cutoff','Cutoff must precede the sitting.');
 need(s.external_booked_seats<=s.capacity&&stamp(s.release_at)<stamp(s.starts_at),'invalid_seed','Invalid inventory.');need(seats(ctx,d,s)>=0,'capacity_exceeded','Committed capacity exceeds venue capacity.');}
 for(const h of d.holds)find(d,'slots',h.slot_id);
 for(const r of d.reservations){
 for(const alt of r.alternatives||[]){
   const slot=find(d,'slots',alt.slot_id);
   need(slot.id!==r.snapshot.slot_id && slot.venue_id===r.snapshot.venue_id && slot.starts_at===alt.starts_at &&
     alt.party_size===r.guaranteed_headcount && stamp(alt.expires_at)<=stamp(r.snapshot.free_cancel_until),
     'invalid_alternative','Invalid protected sitting.');
 }
 const s=find(d,'slots',r.snapshot.slot_id);need(s.venue_id===r.snapshot.venue_id&&s.starts_at===r.snapshot.starts_at&&r.guaranteed_headcount===r.snapshot.party_size,'invalid_seed','Reservation identity differs from its sitting.');need(isDeepStrictEqual(price(r.snapshot.terms,r.guaranteed_headcount),r.snapshot.cost),'invalid_seed','Frozen costs do not match accepted terms.');need(r.refund_paid_cents<=r.refund_due_cents&&r.refund_due_cents<=r.deposit_paid_cents+(r.balance_paid_cents||0),'invalid_seed','Invalid refund totals.');if(r.snapshot.experience?.prepaid){
   need(r.snapshot.card_label&&r.snapshot.cost.deposit_cents===r.snapshot.cost.total_cents&&
     r.snapshot.cost.total_cents===r.deposit_paid_cents,'invalid_seed','Experience prepayment differs from the reservation.');
 }
 need(d.refunds.filter(f=>f.reservation_id===r.id).reduce((n,f)=>n+f.amount_cents,0)===r.refund_paid_cents,'invalid_seed','Refund proof and paid total differ.');}
 for(const p of d.previews){find(d,'grants',p.grant_id);find(d,'slots',p.snapshot.slot_id);if(p.reservation_id)find(d,'reservations',p.reservation_id);if(p.hold_id)find(d,'holds',p.hold_id);}
 for(const q of d.quotes){find(d,'inquiries',q.inquiry_id);need(q.revision>=1,'invalid_seed','Invalid quote revision.');}
 for(const q of d.inquiries){find(d,'venues',q.venue_id);}
 for(const r of d.receipts){find(d,'reservations',r.reservation_id);need(hash(r.text)===r.sha256,'invalid_seed','Original receipt hash mismatch.');}
 for(const n of d.notices)find(d,'reservations',n.reservation_id);
 for(const h of d.history){find(d,'venues',h.venue_id);need(h.date>='2025-01-01'&&stamp(h.date+'T23:59:59Z')<=stamp(ctx.virtual_now),'invalid_seed','History starts 2025-01-01 and cannot contain future activity.');}
}
module.exports={publicNotice,roundedRate,groups,need,stamp,cents,records,find,id,hash,file,price,alive,seats,availability,snapshot,authority,cancellation,receipt,noticeMessages,localDate,balance,reservationView,releaseRules,visibleWorkspace,validateSeed,assetReferences:d=>d.venues.filter(v=>v.terms.asset_id).map(v=>({asset_id:v.terms.asset_id,object_type:'venue',object_id:v.id}))};
