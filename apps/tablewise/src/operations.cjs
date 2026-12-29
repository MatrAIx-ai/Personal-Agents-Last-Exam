'use strict';
const m=require('./model.cjs'),{need,find,id,stamp}=m;
const room=require('./private-dining.cjs');
const {isDeepStrictEqual}=require('node:util');
// Review fields are captured with the accepted terms. A later profile change
// cannot rewrite an earlier reservation, receipt or kitchen instruction.
function configure(ctx,d,snap,args,original){
  room.configure(ctx,d,snap,args,original);
  for(const key of ['occasion','special_request','dietary_note']){
    const value=args[key]??original?.snapshot[key]??original?.[key];
    if(value!==undefined)snap[key]=key==='dietary_note'?value:value.trim();
  }
}
function inquiryDetails(a){
  const details={};
  if(a.date!==undefined||a.time!==undefined){
    const time=Date.parse(a.date+'T'+a.time+':00Z');
    need(Number.isFinite(time)&&new Date(time).toISOString().slice(0,16)===a.date+'T'+a.time,
      'invalid_inquiry','Specify a valid date and local time.');
    details.date=a.date;details.time=a.time;
  }
  if(a.flexible!==undefined)details.flexible=a.flexible;
  const contact=['first_name','last_name','contact_email','phone'];
  for(const key of [...contact,'company','room_name','occasion']){
    if(a[key]===undefined)continue;
    const value=a[key].trim();
    need(value&&!/[\r\n]/.test(value),'invalid_inquiry','Please check '+key.replace('_',' ')+'.');
    details[key]=value;
  }
  if(contact.some(k=>details[k])||details.company){
    need(contact.every(k=>details[k]),'invalid_inquiry','Provide a first and last name, email and phone.');
    const phone=details.phone.replace(/[\s().-]/g,'');
    need(/^\+?\d{7,15}$/.test(phone)&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(details.contact_email),
      'invalid_inquiry','Check your email and phone number.');
  }
  return details;
}
const normalize=value=>value.trim().replace(/\s+/g,' ').toLowerCase();
function checkInquiryCapacity(venue,party,name){
  const rooms=venue.listing?.private_rooms||[];
  if(!rooms.length){
    need(venue.max_party_size>2&&party<=venue.max_party_size,
      'invalid_party','This venue cannot accommodate that group.');
    return;
  }
  const options=name?rooms.filter(room=>normalize(room.name)===normalize(name)):rooms;
  need(options.length,'invalid_inquiry','Select a listed private dining room.');
  need(options.some(room=>party>=(room.min_party||1)&&party<=room.capacity),
    'invalid_party','The requested headcount is outside the private dining capacity.');
}
function matches(venue,args){
  const listing=venue.listing||{};
  const words=[venue.name,venue.cuisine,venue.neighborhood,venue.description,listing.address,
    ...(listing.dishes||[]).map(dish=>typeof dish==='string'?dish:dish.name)].join(' ');
  return (!args.query||normalize(words).includes(normalize(args.query)))&&
    (!args.cuisine||normalize(venue.cuisine)===normalize(args.cuisine))&&
    (args.max_menu_cents===undefined||venue.terms.menu_cents>0&&venue.terms.menu_cents<=args.max_menu_cents);
}
const kind=op=>op.includes('cancel_')?'cancel':op.includes('change_')?'change':'book';

function review(ctx,d,kind,a){
  const r=kind==='book'?null:find(d,'reservations',a.id);
  if(r)need(r.status==='confirmed','reservation_closed','Only confirmed reservations can change or cancel.');
  room.editable(ctx,r);
  let hold=null,snap;
  const amounts={fee_cents:0,refund_due_cents:0,charge_cents:0};
  if(kind==='cancel'){
    snap=structuredClone(r.snapshot);
    Object.assign(amounts,m.cancellation(ctx,r));
  }else{
    if(kind==='book'){
      hold=find(d,'holds',a.hold_id);
      need(m.alive(ctx,hold),'hold_expired','This hold is no longer valid.');
    }else{
      need(stamp(ctx.virtual_now)<stamp(r.snapshot.free_cancel_until),'change_locked',
        'The free-change window has ended. Retain the original or preview cancellation.');
    }
    snap=m.snapshot(ctx,d,hold?.slot_id??a.slot_id,hold?.party_size??a.party_size);
    configure(ctx,d,snap,a,r);
    if(r){
      need(snap.venue_id===r.snapshot.venue_id,'venue_mismatch','A reservation can only move within the same restaurant.');
      need(snap.cost.total_cents>=r.deposit_paid_cents,'deposit_credit','The replacement does not allow excess credit.');
    }
    amounts.charge_cents=Math.max(0,snap.cost.deposit_cents-(r?.deposit_paid_cents||0));
    need(m.seats(ctx,d,find(d,'slots',snap.slot_id),hold?.id,r?.id)>=snap.party_size,
      'unavailable','The requested seats are no longer available.');
  }
  m.authority(ctx,d,a.grant_id,snap,amounts.charge_cents,r?.id,kind!=='cancel');
  const expiry=Math.min(stamp(ctx.virtual_now)+5*60000,hold?stamp(hold.expires_at):Infinity);
  const fields={kind,reservation_id:r?.id||null,reservation_revision:r?.revision||0,
    hold_id:hold?.id||null,grant_id:a.grant_id,snapshot:snap,...amounts,
    deposit_credit_cents:kind==='cancel'?0:(r?.deposit_paid_cents||0)+amounts.charge_cents,
    expires_at:new Date(expiry).toISOString(),used:false};
  const existing=d.previews.find(({id,...rest})=>isDeepStrictEqual(rest,fields));
  if(existing)return existing;
  const preview={id:id(d,'preview'),...fields};
  d.previews.push(preview);
  return preview;
}

function confirm(ctx,d,kind,previewId){
  const p=find(d,'previews',previewId);
  need(p.kind===kind&&!p.used,'invalid_preview','Wrong preview or already committed.');
  need(stamp(ctx.virtual_now)<stamp(p.expires_at),'preview_expired','Preview expired. Review current terms.');
  let r=p.reservation_id?find(d,'reservations',p.reservation_id):null;
  room.editable(ctx,r);
  if(r)need(r.status==='confirmed'&&r.revision===p.reservation_revision,
    'stale_preview','The original reservation changed.');
  if(kind==='cancel'){
    const values=m.cancellation(ctx,r);
    need(Object.keys(values).every(k=>p[k]===values[k]),
      'stale_preview','The cancellation window changed. Preview the current fee.');
    m.authority(ctx,d,p.grant_id,p.snapshot,p.charge_cents,r.id,false);
    Object.assign(r,{status:'cancelled',cancelled_at:ctx.virtual_now,revision:r.revision+1,
      fee_cents:p.fee_cents,refund_due_cents:p.refund_due_cents});
  }else{
    if(kind==='change')need(stamp(ctx.virtual_now)<stamp(r.snapshot.free_cancel_until),
      'change_locked','The amendment window ended.');
    const fresh=m.snapshot(ctx,d,p.snapshot.slot_id,p.snapshot.party_size);
    configure(ctx,d,fresh,p.snapshot,r);
    need(isDeepStrictEqual(fresh,p.snapshot),'stale_preview','Published prices or terms changed. Obtain a fresh preview.');
    const hold=p.hold_id?find(d,'holds',p.hold_id):null;
    if(hold)need(m.alive(ctx,hold),'hold_expired','Hold expired.');
    m.authority(ctx,d,p.grant_id,fresh,p.charge_cents,r?.id,true);
    need(m.seats(ctx,d,find(d,'slots',fresh.slot_id),p.hold_id,r?.id)>=fresh.party_size,
      'unavailable','Seats changed. The original reservation is preserved.');
    if(r){
      r.history.push(structuredClone(r.snapshot));
      Object.assign(r,{snapshot:fresh,guaranteed_headcount:fresh.party_size,revision:r.revision+1,
        deposit_paid_cents:r.deposit_paid_cents+p.charge_cents,refund_due_cents:p.refund_due_cents});
    }else{
      r={id:id(d,'reservation'),revision:1,status:'confirmed',snapshot:fresh,guaranteed_headcount:fresh.party_size,
        confirmed_at:ctx.virtual_now,cancelled_at:null,deposit_paid_cents:p.charge_cents,
        fee_cents:0,refund_due_cents:0,refund_paid_cents:0,history:[]};
      room.book(r,p);
      d.reservations.push(r);
    }
    if(fresh.dietary_note!==undefined)r.dietary_note=fresh.dietary_note;
    if(fresh.experience?.prepaid){
      r.card_label=fresh.card_label;
      if(p.charge_cents){
        r.payments??=[];
        r.payments.push({kind:'prepayment',amount_cents:p.charge_cents,
          method:fresh.card_label,at:ctx.virtual_now,source_ref:p.id});
      }
    }
    if(d.card_label&&!r.card_label)r.card_label=d.card_label;
    if(hold)hold.status='consumed';
  }
  const prior=r.history.at(-1);
  if(r.alternatives&&(kind==='cancel'||prior?.slot_id!==r.snapshot.slot_id||
    prior?.party_size!==r.snapshot.party_size))delete r.alternatives;
  p.used=true;
  const action={book:'confirmed',change:'changed',cancel:'cancelled'}[kind];
  return {reservation:m.reservationView(r,ctx),receipt:m.receipt(ctx,d,r,action,p.charge_cents)};
}

function handleTool(ctx,data,name,a){const d=structuredClone(data),op=name.replace(/^tablewise\./,'');let result;
 if(op==='workspace.get')result={workspace:m.visibleWorkspace(ctx,d),now:ctx.virtual_now,release_rules:m.releaseRules(ctx,d)};
 else if(op.startsWith('diner.'))result=require('./diner.cjs').handle(ctx,d,op,a);
 else if(['contact.request','contact.confirm'].includes(op))result=room.contact(ctx,d,op,a);
 else if(op==='venues.search')result={venues:d.venues.filter(v=>matches(v,a))};
 else if(op==='venues.get')result={venue:find(d,'venues',a.id)};
 else if(op==='venues.document'){const v=find(d,'venues',a.id);result={file:v.terms.asset_id?ctx.assets.read(v.terms.asset_id):m.file('policy.txt',[v.name,v.description,v.dietary_info,v.terms.policy_text].filter(Boolean).join('\n'))};}
 else if(op==='availability.get'){const seen=new Set();result={slots:d.slots.filter(s=>(!a.venue_id||s.venue_id===a.venue_id)&&(!a.date||m.localDate(s.starts_at,d.time_zone)===a.date)).map(s=>m.availability(ctx,d,s,a.party_size)).filter(row=>{if(row.slot)return true;const key=JSON.stringify(row);if(seen.has(key))return false;seen.add(key);return true;})};}
 else if(op==='holds.create'){const snap=m.snapshot(ctx,d,a.slot_id,a.party_size),g=m.authority(ctx,d,a.grant_id,snap,0,null,false),existing=d.holds.find(h=>h.slot_id===a.slot_id&&h.party_size===a.party_size&&m.alive(ctx,h));const roomOffer=find(d,'slots',a.slot_id).room;
  need(!roomOffer||stamp(ctx.virtual_now)<stamp(roomOffer.book_until),'offer_expired','This private offer has expired.');
  if(existing)result={hold:existing};else{need(d.holds.filter(h=>m.alive(ctx,h)).length<g.max_active_holds,'hold_limit','The active hold limit is reached.');need(m.seats(ctx,d,find(d,'slots',a.slot_id))>=a.party_size,'unavailable','No released seats remain.');const hold={id:id(d,'hold'),slot_id:a.slot_id,party_size:a.party_size,expires_at:new Date(stamp(ctx.virtual_now)+5*60000).toISOString(),status:'held'};d.holds.push(hold);result={hold};}}
 else if(op==='holds.release'){const h=find(d,'holds',a.id);need(h.status!=='consumed','hold_consumed','This hold already became a booking.');h.status='released';result={hold:h};}
 else if(op==='reservations.get')result={reservation:m.reservationView(find(d,'reservations',a.id),ctx)};
 else if(['reservations.preview','reservations.change_preview','reservations.cancel_preview'].includes(op)){
   result={preview:review(ctx,d,kind(op),a)};
 }
 else if(['reservations.confirm','reservations.change_confirm','reservations.cancel_confirm'].includes(op)){
   result=confirm(ctx,d,kind(op),a.preview_id);
 }
 else if(op==='inquiries.create'){
  const v=find(d,'venues',a.venue_id),request=a.menu_request.trim();
  need(request.length>0,'invalid_inquiry','Enter a request for the restaurant.');
  const fields={venue_id:v.id,party_size:a.party_size,menu_request:request,...inquiryDetails(a)};
  checkInquiryCapacity(v,a.party_size,fields.room_name);
  let inquiry=d.inquiries.find(({id,status,created_at,...rest})=>status==='pending'&&isDeepStrictEqual(rest,fields));
  if(!inquiry){
   inquiry={id:id(d,'inquiry'),...fields,status:'pending',created_at:ctx.virtual_now};
   d.inquiries.push(inquiry);
  }
  result={inquiry};
 }
 else if(op==='inquiries.get'){const inquiry=find(d,'inquiries',a.id);result={inquiry,quotes:d.quotes.filter(q=>q.inquiry_id===inquiry.id)};}
 else if(op==='receipts.get'){const r=find(d,'receipts',a.id);result={receipt:r,file:m.file(r.id+'.txt',r.text)};}
 else if(op==='notices.list')result={notices:d.notices.map(n=>m.noticeMessages(d,m.publicNotice(n)))};
 else need(false,'unknown_tool','Unknown dining operation.');
 return {data:d,result};
}
module.exports={handleTool};
