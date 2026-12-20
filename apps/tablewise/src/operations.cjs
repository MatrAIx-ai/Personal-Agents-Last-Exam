'use strict';
const m=require('./model.cjs'),{need,find,id,stamp}=m;
const room=require('./private-dining.cjs');
const {isDeepStrictEqual}=require('node:util');
function handleTool(ctx,data,name,a){const d=structuredClone(data),op=name.replace(/^tablewise\./,'');let result;
 if(op==='workspace.get')result={workspace:m.visibleWorkspace(ctx,d),now:ctx.virtual_now,release_rules:m.releaseRules(ctx,d)};
 else if(['contact.request','contact.confirm'].includes(op))result=room.contact(ctx,d,op,a);
 else if(op==='venues.search')result={venues:d.venues.filter(v=>(!a.query||[v.name,v.cuisine,v.neighborhood].join(' ').toLowerCase().includes(a.query.toLowerCase()))&&(!a.cuisine||v.cuisine===a.cuisine)&&(a.max_menu_cents===undefined||v.terms.menu_cents<=a.max_menu_cents))};
 else if(op==='venues.get')result={venue:find(d,'venues',a.id)};
 else if(op==='venues.document'){const v=find(d,'venues',a.id);result={file:v.terms.asset_id?ctx.assets.read(v.terms.asset_id):m.file('policy.txt',[v.name,v.description,v.dietary_info,v.terms.policy_text].filter(Boolean).join('\n'))};}
 else if(op==='availability.get'){const seen=new Set();result={slots:d.slots.filter(s=>(!a.venue_id||s.venue_id===a.venue_id)&&(!a.date||m.localDate(s.starts_at,d.time_zone)===a.date)).map(s=>m.availability(ctx,d,s,a.party_size)).filter(row=>{if(row.slot)return true;const key=JSON.stringify(row);if(seen.has(key))return false;seen.add(key);return true;})};}
 else if(op==='plans.get'){const p=m.activePlan(d);result={plan:p,expected_attendance:p.participants.filter(a=>a.status==='accepted').length};}
 else if(op==='plans.update'){const p=m.activePlan(d);if(a.name!==undefined)p.name=a.name;if(a.party_size!==undefined)p.party_size=a.party_size;p.revision++;result={plan:p};}
 else if(op==='holds.create'){const snap=m.snapshot(ctx,d,a.slot_id,a.party_size),g=m.authority(ctx,d,a.grant_id,snap,0,null,false),existing=d.holds.find(h=>h.slot_id===a.slot_id&&h.party_size===a.party_size&&m.alive(ctx,h));const roomOffer=find(d,'slots',a.slot_id).room;
  need(!roomOffer||stamp(ctx.virtual_now)<stamp(roomOffer.book_until),'offer_expired','This private offer has expired.');
  if(existing)result={hold:existing};else{need(d.holds.filter(h=>m.alive(ctx,h)).length<g.max_active_holds,'hold_limit','The active hold limit is reached.');need(m.seats(ctx,d,find(d,'slots',a.slot_id))>=a.party_size,'unavailable','No released seats remain.');const hold={id:id(d,'hold'),slot_id:a.slot_id,party_size:a.party_size,expires_at:new Date(stamp(ctx.virtual_now)+5*60000).toISOString(),status:'held'};d.holds.push(hold);result={hold};}}
 else if(op==='holds.release'){const h=find(d,'holds',a.id);need(h.status!=='consumed','hold_consumed','This hold already became a booking.');h.status='released';result={hold:h};}
 else if(op==='reservations.get')result={reservation:m.reservationView(find(d,'reservations',a.id),ctx)};
 else if(['reservations.preview','reservations.change_preview','reservations.cancel_preview'].includes(op)){
  const kind=op==='reservations.preview'?'book':op.includes('cancel')?'cancel':'change',r=kind==='book'?null:find(d,'reservations',a.id);if(r)need(r.status==='confirmed','reservation_closed','Only confirmed reservations can change or cancel.');
  room.editable(ctx,r);
  let hold=null,snap,amounts={fee_cents:0,refund_due_cents:0,charge_cents:0};
  if(kind==='book'){hold=find(d,'holds',a.hold_id);need(m.alive(ctx,hold),'hold_expired','This hold is no longer valid.');snap=m.snapshot(ctx,d,hold.slot_id,hold.party_size);room.configure(ctx,d,snap,a,r);amounts.charge_cents=snap.cost.deposit_cents;}
  else if(kind==='change'){need(stamp(ctx.virtual_now)<stamp(r.snapshot.free_cancel_until),'change_locked','The free-change window has ended; retain the original or preview cancellation.');snap=m.snapshot(ctx,d,a.slot_id,a.party_size);room.configure(ctx,d,snap,a,r);need(snap.cost.total_cents>=r.deposit_paid_cents||snap.terms.refund_difference_after_attendance,'deposit_credit','The replacement does not allow excess credit.');
   amounts.refund_due_cents=Math.max(0,r.deposit_paid_cents-snap.cost.total_cents);amounts.charge_cents=Math.max(0,snap.cost.deposit_cents-r.deposit_paid_cents);}
  else{snap=structuredClone(r.snapshot);amounts=m.cancellation(ctx,r);}
  if(kind!=='cancel' && (a.dietary_note!==undefined || r?.dietary_note!==undefined))
    snap.dietary_note=a.dietary_note??r.dietary_note;
  if(kind!=='cancel')require('./attendance.cjs').link(ctx,d,snap,a.quiet_space===undefined?r?.snapshot.quiet_space:a.quiet_space,r?.id);
  if(r)need(!r.visits?.length,'attendance_started','A visit has already started.');
  m.authority(ctx,d,a.grant_id,snap,amounts.charge_cents,r?.id,kind!=='cancel');if(kind!=='cancel')need(m.seats(ctx,d,find(d,'slots',snap.slot_id),hold?.id,r?.id)>=snap.party_size,'unavailable','The requested seats are no longer available.');
  const fields={kind,reservation_id:r?.id||null,reservation_revision:r?.revision||0,hold_id:hold?.id||null,grant_id:a.grant_id,snapshot:snap,...amounts,deposit_credit_cents:kind==='cancel'?0:(r?.deposit_paid_cents||0)+amounts.charge_cents,expires_at:new Date(Math.min(stamp(ctx.virtual_now)+5*60000,hold?stamp(hold.expires_at):Infinity)).toISOString(),used:false};let preview=d.previews.find(({id,...rest})=>isDeepStrictEqual(rest,fields));if(!preview){preview={id:id(d,'preview'),...fields};d.previews.push(preview);}result={preview};
 }
 else if(['reservations.confirm','reservations.change_confirm','reservations.cancel_confirm'].includes(op)){
  const p=find(d,'previews',a.preview_id),kind=op==='reservations.confirm'?'book':op.includes('cancel')?'cancel':'change';need(p.kind===kind&&!p.used,'invalid_preview','Wrong preview or already committed.');need(stamp(ctx.virtual_now)<stamp(p.expires_at),'preview_expired','Preview expired; review current terms.');let r=p.reservation_id?find(d,'reservations',p.reservation_id):null;room.editable(ctx,r);if(r)need(r.status==='confirmed'&&r.revision===p.reservation_revision,'stale_preview','The original reservation changed.');
  if(kind==='cancel'){const values=m.cancellation(ctx,r);need(['fee_cents','charge_cents','refund_due_cents'].every(k=>p[k]===values[k]),'stale_preview','The cancellation window changed; preview the current fee.');m.authority(ctx,d,p.grant_id,p.snapshot,p.charge_cents,r.id,false);r.status='cancelled';r.cancelled_at=ctx.virtual_now;r.revision++;r.fee_cents=p.fee_cents;r.refund_due_cents=p.refund_due_cents;}
  else{
   if(kind==='change')need(stamp(ctx.virtual_now)<stamp(r.snapshot.free_cancel_until),'change_locked','The amendment window ended.');
   const fresh=m.snapshot(ctx,d,p.snapshot.slot_id,p.snapshot.party_size);room.configure(ctx,d,fresh,p.snapshot,r);if(p.snapshot.dietary_note!==undefined)fresh.dietary_note=p.snapshot.dietary_note;require('./attendance.cjs').link(ctx,d,fresh,p.snapshot.quiet_space,r?.id);need(isDeepStrictEqual(fresh,p.snapshot),'stale_preview','Published prices or terms changed; obtain a fresh preview.');
   if(p.hold_id)need(m.alive(ctx,find(d,'holds',p.hold_id)),'hold_expired','Hold expired.');m.authority(ctx,d,p.grant_id,fresh,p.charge_cents,r?.id,true);need(m.seats(ctx,d,find(d,'slots',fresh.slot_id),p.hold_id,r?.id)>=fresh.party_size,'unavailable','Seats changed; the original reservation is preserved.');
   if(r){r.history.push(structuredClone(r.snapshot));r.snapshot=fresh;r.guaranteed_headcount=fresh.party_size;r.revision++;r.deposit_paid_cents+=p.charge_cents;r.refund_due_cents=p.refund_due_cents;}
   else{r={id:id(d,'reservation'),plan_id:m.activePlan(d).id,revision:1,status:'confirmed',snapshot:fresh,guaranteed_headcount:fresh.party_size,confirmed_at:ctx.virtual_now,cancelled_at:null,deposit_paid_cents:p.charge_cents,fee_cents:0,refund_due_cents:0,refund_paid_cents:0,history:[]};room.book(r,p);d.reservations.push(r);}
   if(fresh.dietary_note!==undefined)r.dietary_note=fresh.dietary_note;
   if(d.card_label&&!r.card_label)r.card_label=d.card_label;
   if(p.hold_id)find(d,'holds',p.hold_id).status='consumed';
  }
  if(r.alternatives && (kind==='cancel'||r.history.at(-1)?.slot_id!==r.snapshot.slot_id ||
    r.history.at(-1)?.party_size!==r.snapshot.party_size))delete r.alternatives;
  p.used=true;result={reservation:m.reservationView(r,ctx),receipt:m.receipt(ctx,d,r,kind==='book'?'confirmed':kind==='change'?'changed':'cancelled',p.charge_cents)};
 }
 else if(op==='inquiries.create'){
  const v=find(d,'venues',a.venue_id),request=a.menu_request.trim();
  need(request.length>0,'invalid_inquiry','Enter a request for the restaurant.');
  need(v.max_party_size>2&&a.party_size<=v.max_party_size,'invalid_party','This venue cannot accommodate that group.');
  const details={};
  if(a.date!==undefined||a.time!==undefined){
    const time=Date.parse(a.date+'T'+a.time+':00Z');
    need(Number.isFinite(time)&&new Date(time).toISOString().slice(0,16)===a.date+'T'+a.time,'invalid_inquiry','Specify a valid date and local time.');
    details.date=a.date;details.time=a.time;
  }
  if(a.flexible!==undefined)details.flexible=a.flexible;
  if(a.occasion!==undefined){details.occasion=a.occasion.trim();need(details.occasion,'invalid_inquiry','Add an occasion.');}
  const plan_id=m.activePlan(d).id;
  let inquiry=d.inquiries.find(i=>i.status==='pending'&&i.plan_id===plan_id&&i.venue_id===v.id&&i.party_size===a.party_size&&i.menu_request===request&&['date','time','flexible','occasion'].every(key=>i[key]===details[key]));
  if(!inquiry){
   inquiry={id:id(d,'inquiry'),venue_id:v.id,plan_id,party_size:a.party_size,menu_request:request,...details,status:'pending',created_at:ctx.virtual_now};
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
