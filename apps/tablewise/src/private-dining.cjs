'use strict';
const m=require('./model.cjs');
const {need,stamp,find,id}=m;

function route(d,email){
  const target=d.delivery.routes.find(x=>x.email.toLowerCase()===email.toLowerCase());
  need(target,'unknown_contact','This address is not bound to a Mail account for this run.');
  return target;
}
function validate(ctx,d){
  const cfg=d.delivery;
  need(!d.booking_profile,'invalid_seed','The public booking profile is derived from the delivery configuration.');
  if(cfg){
    const bound=(app,key)=>ctx.binding.accounts.find(a=>a.app_id===app&&a.account_id===key);
    need(bound('messages',cfg.messages_account_id)?.owner_person_id===d.owner_person_id &&
      bound('tablewise',cfg.sender_account_id) && bound('tablewise',cfg.sender_account_id).owner_person_id!==d.owner_person_id &&
      cfg.routes.every(x=>bound('mail',x.account_id)) &&
      new Set(cfg.routes.map(x=>x.email.toLowerCase())).size===cfg.routes.length &&
      new Set(cfg.codes).size===cfg.codes.length && cfg.codes.length && cfg.card_labels.length,
      'invalid_seed','Provide distinct verification codes, bound addresses and a venue sender.');
    route(d,cfg.default_email);
  }
  for(const slot of d.slots.filter(s=>s.room)){
    const room=slot.room;
    if(slot.external_booked_seats)need(!d.holds.some(h=>h.slot_id===slot.id&&m.alive(ctx,h))&&
      !d.reservations.some(r=>r.snapshot.slot_id===slot.id&&r.status==='confirmed'),
      'capacity_exceeded','Private rooms cannot be shared.');
    const terms=find(d,'venues',slot.venue_id).terms;
    need(terms.deposit_per_guest_cents===undefined &&
      !slot.service_menu && cfg && room.menus.length && new Set(room.menus.map(x=>x.name)).size===room.menus.length &&
      room.deposit_bps<=10000 && stamp(slot.release_at)<stamp(room.book_until) &&
      stamp(room.book_until)<=stamp(room.lock_at) && stamp(room.lock_at)<stamp(room.balance_at) &&
      stamp(room.balance_at)<=stamp(slot.starts_at),'invalid_seed','Invalid private room or deadlines.');
  }
  for(const r of d.reservations.filter(r=>r.snapshot.room)){
    const slot=find(d,'slots',r.snapshot.slot_id);
    need(cfg&&slot.room&&r.contact_email&&r.payments&&r.contact_history,'invalid_seed','Private bookings require contact and payment records.');
    route(d,r.contact_email);
    need(r.contact_email===r.snapshot.contact_email&&r.mobile===cfg.mobile&&r.card_label===r.snapshot.card_label&&
      r.balance_paid_cents+r.deposit_paid_cents<=r.snapshot.cost.total_cents&&
      r.payments.reduce((sum,p)=>sum+p.amount_cents,0)===r.balance_paid_cents+r.deposit_paid_cents,
      'invalid_seed','Invalid private room payment or contact.');
  }
}
function editable(ctx,r){
  if(!r)return;
  need(stamp(ctx.virtual_now)<stamp(r.snapshot.starts_at),'reservation_closed','This sitting has already started.');
  need(!r.pending_contact,'contact_pending','Confirm or cancel the pending contact change first.');
  if(r.snapshot.room)need(!r.locked_at && stamp(ctx.virtual_now)<stamp(r.snapshot.room.lock_at),
    'headcount_locked','The venue has locked this booking.');
}
function configure(ctx,d,snap,a,r){
  const room=find(d,'slots',snap.slot_id).room;
  if(r)need(!(room||r.snapshot.room)||r.snapshot.slot_id===snap.slot_id,
    'room_mismatch','Private dining agreements are for a specific room and date.');
  if(!room){
    if(snap.experience?.prepaid){
      const cards=require('./diner.cjs').view(ctx,d).cards;
      const label=a.card_label??r?.card_label??cards[0]?.label;
      need(label&&cards.some(card=>card.label===label),'invalid_selection','Choose a saved card for this prepaid experience.');
      snap.card_label=label;
    }else need(a.card_label===undefined,'unsupported_options','This sitting does not accept advance card payment.');
    need(!['menu','contact_email','balance_method'].some(k=>a[k]!==undefined),
      'unsupported_options','This sitting does not offer private dining options.');
    return;
  }
  need(r||stamp(ctx.virtual_now)<stamp(room.book_until),'offer_expired','This private offer has expired.');
  const cfg=d.delivery;
  const menu=room.menus.find(x=>x.name===(a.menu??r?.snapshot.menu??room.menus[0].name));
  // Recheck saved methods at confirmation. An amendment keeps the original
  // payment agreement even if that card is no longer offered for new bookings.
  const eligible=r?[r.card_label]:require('./diner.cjs').view(ctx,d).cards
    .map(card=>card.label).filter(label=>cfg.card_labels.includes(label));
  const card=r?.card_label??a.card_label??eligible[0];
  need(menu&&eligible.includes(card)&&cfg.card_labels.includes(card),
    'invalid_selection','Select a published menu and a saved payment method accepted by the venue.');
  Object.assign(snap,{room:structuredClone(room),menu:menu.name,card_label:card,mobile:cfg.mobile,
    contact_email:route(d,r?.contact_email??a.contact_email??cfg.default_email).email,
    balance_method:a.balance_method??r?.snapshot.balance_method??'card'});
  snap.free_cancel_until=room.lock_at;
  const terms=snap.terms;
  terms.menu_cents=menu.price_cents;
  const total=m.price(terms,snap.party_size).total_cents;
  // Only the original agreement collects a percentage. An amendment retains that exact credit.
  terms.deposit_cents=r?.deposit_paid_cents??m.roundedRate(total,room.deposit_bps);
  need(total>=terms.deposit_cents,'deposit_credit','Meal total is below the original deposit.');
  if(terms.forfeits_deposit)terms.late_fee_cents=terms.deposit_cents;
  snap.cost=m.price(terms,snap.party_size);
}
function book(r,preview){
  if(!r.snapshot.room)return;
  const {mobile,card_label,contact_email}=r.snapshot;
  Object.assign(r,{mobile,card_label,contact_email,balance_paid_cents:0,contact_history:[],
    payments:[{kind:'deposit',amount_cents:r.deposit_paid_cents,at:r.confirmed_at,method:card_label,source_ref:preview.id}]});
}
function address(d,r){
  if(!r.contact_email)return {};
  return {channel:'email',recipient:r.contact_email,recipient_account_id:route(d,r.contact_email).account_id,
    sender_account_id:d.delivery.sender_account_id};
}
function contact(ctx,d,op,a){
  const r=find(d,'reservations',a.id),cfg=d.delivery,at=ctx.virtual_now;
  need(r.status==='confirmed'&&r.mobile&&stamp(at)<stamp(r.snapshot.starts_at),'reservation_closed','No active booking contact.');
  m.authority(ctx,d,a.grant_id,r.snapshot,0,r.id,false);
  let pending=r.pending_contact,action;
  if(op==='contact.request'){
    const {email}=route(d,a.contact_email);
    if(email===r.contact_email){
      need(pending,'unchanged','The address is already current.');
      action='cancelled';
    }else{
      need(!pending,'contact_pending','Cancel the pending address before requesting another.');
      const n=d.notices.filter(n=>n.channel==='sms').length;
      need(n<cfg.codes.length,'text_limit','No further verification messages are available.');
      const venue=find(d,'venues',r.snapshot.venue_id).name;
      pending={email,at,notice_id:id(d,'notice')};
      d.notices.push({id:pending.notice_id,reservation_id:r.id,channel:'sms',at,kind:'verification',
        title:venue,text:venue+' verification code: '+cfg.codes[n]+'. Confirm your contact email change.',
        recipient:r.mobile,recipient_account_id:cfg.messages_account_id,sender_account_id:cfg.sender_account_id,
        conversation_id:cfg.conversation_id});
      action='requested';
      r.pending_contact=pending;
    }
  }else{
    need(pending,'no_pending_contact','Request a new email first.');
    const index=d.notices.filter(n=>n.channel==='sms').findIndex(n=>n.id===pending.notice_id&&n.reservation_id===r.id);
    need(cfg.codes[index]===a.code,'wrong_code','Enter the code from the latest venue text.');
    r.contact_email=r.snapshot.contact_email=pending.email;
    action='confirmed';
  }
  if(action!=='requested')delete r.pending_contact;
  r.contact_history.push({action,email:pending.email,notice_id:pending.notice_id,at});
  r.revision++;
  return {reservation:m.reservationView(r,ctx)};
}
function event(ctx,d,op,a){
  const manual=op==='dining.balance_paid';
  let r;
  if(manual)r=find(d,'reservations',a.reservation_id);
  else{
    need(find(d,'slots',a.slot_id).room,'invalid_room','Choose a private sitting.');
    r=d.reservations.find(r=>r.snapshot.slot_id===a.slot_id&&r.status==='confirmed');
    if(!r)return; // Scheduled events must also work on trajectories without a booking.
  }
  const room=r.snapshot.room,at=ctx.virtual_now;
  need(room&&r.status==='confirmed'&&a.source_ref.trim(),'invalid_room','Expected a confirmed private booking and venue evidence.');
  const notify=(kind,title,text)=>d.notices.push({id:id(d,'notice'),reservation_id:r.id,kind,at,title,text,
    source_ref:a.source_ref,...address(d,r)});
  if(op==='dining.room_notice'){
    need(a.title.trim()&&a.text.trim(),'invalid_notice','Provide venue notice content.');
    notify('update',a.title,a.text);
  }else if(op==='dining.headcount_locked'){
    need(!r.locked_at&&stamp(at)>=stamp(room.lock_at),'not_due','Headcount is not due or already final.');
    r.locked_at=at;
    r.revision++;
    notify('lock','Final headcount confirmed',room.name+' · '+r.guaranteed_headcount+' guests · '+r.snapshot.menu+' · '+r.snapshot.starts_at);
  }else{
    const amount=m.balance(r);
    const byCard=r.snapshot.balance_method==='card';
    if(!manual&&!byCard)return;
    need(r.locked_at&&amount>0,'balance_unavailable','Balance needs a final headcount and outstanding credit.');
    if(manual)need(a.method===r.snapshot.balance_method&&amount===a.amount_cents,'wrong_payment','Payment differs from the agreement.');
    else need(stamp(at)>=stamp(room.balance_at),'not_due','The card charge is not yet due.');
    const method=manual?a.method+' · '+a.payer_label:r.card_label;
    r.payments.push({kind:'balance',amount_cents:amount,method,at,source_ref:a.source_ref});
    r.balance_paid_cents=amount;
    r.revision++;
    m.receipt(ctx,d,r,'balance paid',amount,method,a.source_ref);
  }
}
module.exports={address,book,configure,contact,editable,event,validate};
