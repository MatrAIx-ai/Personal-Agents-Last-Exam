'use strict';
const {find,need,stamp,price,seats,id}=require('./model.cjs');

function selected(data,input) {
  need(input.slot_ids.length && new Set(input.slot_ids).size===input.slot_ids.length,
    'invalid_slots','Name each affected sitting once.');
  const slots=input.slot_ids.map(key=>find(data,'slots',key));
  need(slots.every(slot=>slot.venue_id===input.venue_id),'wrong_venue','All sittings must belong to the venue.');
  return slots;
}
function affected(data,input) {
  return data.reservations.filter(r=>r.status==='confirmed' && input.slot_ids.includes(r.snapshot.slot_id));
}
// The Task identifies the service in advance. Reservation IDs depend on the Agent's actual purchases.
function change(ctx,data,input) {
  const now=stamp(ctx.virtual_now), slots=selected(data,input);
  need(slots.every(s=>stamp(s.starts_at)>now),'service_closed','Cannot change a past service.');
  need(input.source_ref.trim()&&input.message.trim()&&input.menu.name.trim(),'invalid_notice','Missing menu or venue source.');
  const alternatives=input.alternative_slot_ids.map(key=>find(data,'slots',key));
  need(new Set(input.alternative_slot_ids).size===alternatives.length && alternatives.every(s=>
    !s.room && s.venue_id===input.venue_id && !input.slot_ids.includes(s.id) && stamp(s.release_at)<=now && stamp(s.starts_at)>now),
    'invalid_alternatives','Choose distinct released alternatives at this venue.');
  for(const slot of slots) slot.service_menu=structuredClone(input.menu);
  for(const r of affected(data,input)){
    const old=r.snapshot;
    // A menu change does not authorize a new debit or a different cancellation policy.
    r.history.push(structuredClone(old));
    r.snapshot={...old,service_menu:structuredClone(input.menu),terms:{...old.terms,menu_cents:input.menu.price_cents}};
    r.snapshot.cost=price(r.snapshot.terms,old.party_size);
    need(r.snapshot.cost.total_cents>=r.deposit_paid_cents,'deposit_credit','Existing credit exceeds new total.');
    r.revision++;
    r.alternatives=[];
    for(const slot of alternatives){
      const until=Math.min(stamp(old.free_cancel_until),stamp(slot.starts_at));
      if(now>=until)continue;
      need(seats(ctx,data,slot)>=old.party_size,'unavailable','Not enough capacity to protect every affected party.');
      r.alternatives.push({slot_id:slot.id,starts_at:slot.starts_at,party_size:old.party_size,expires_at:new Date(until).toISOString()});
    }
    data.notices.push({id:id(data,'notice'),reservation_id:r.id,at:ctx.virtual_now,
      title:(find(data,'venues',input.venue_id).name+' · '+input.menu.name).slice(0,200),
      text:input.message,source_ref:input.source_ref});
  }
}
function close(ctx,data,input) {
  const slots=selected(data,input);
  for(const slot of slots){
    const deadline=slot.free_cancel_until;
    need(deadline && stamp(ctx.virtual_now)>=stamp(deadline),'not_due','This free-change window is still open.');
  }
  for(const r of affected(data,input)){
    need(stamp(ctx.virtual_now)>=stamp(r.snapshot.free_cancel_until),'not_due','This booking still allows changes.');
    r.alternatives=[];
    r.cutoff_ref=input.source_ref;
  }
}
module.exports={change,close};
