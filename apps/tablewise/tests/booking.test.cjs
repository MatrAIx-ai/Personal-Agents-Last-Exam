'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {setup,committed,book}=require('./harness.cjs');
const grant_id='grant-1';
const hold=(f,slot_id,party_size=2)=>committed(f.write('holds.create',{grant_id,slot_id,party_size})).hold;
const draft=(f,hold_id,options)=>committed(f.write('reservations.preview',{hold_id,grant_id,...options})).preview;
const confirm=(f,preview_id)=>committed(f.write('reservations.confirm',{preview_id}));

test('review captures the occasion and request, preserves them on a move and allows explicit removal',t=>{
  const f=setup(t);
  const fields={occasion:'Birthday',special_request:'Window table, if available.',dietary_note:'No walnuts.'};
  const h=hold(f,'slot-1-28-19'),p=draft(f,h.id,fields);
  assert.equal(f.state.data.reservations.length,0);
  const {reservation:r,receipt}=confirm(f,p.id);
  for(const [key,value] of Object.entries(fields))assert.equal(r.snapshot[key],value);
  assert.ok(receipt.text.includes(fields.occasion));
  assert.ok(receipt.text.includes(fields.special_request));
  const args={id:r.id,grant_id,slot_id:'slot-1-29-19',party_size:2};
  const move=committed(f.write('reservations.change_preview',args)).preview;
  const changed=committed(f.write('reservations.change_confirm',{preview_id:move.id})).reservation;
  for(const [key,value] of Object.entries(fields))assert.equal(changed.snapshot[key],value);
  const remove=committed(f.write('reservations.change_preview',{...args,special_request:''})).preview;
  const cleared=committed(f.write('reservations.change_confirm',{preview_id:remove.id})).reservation;
  assert.equal(cleared.snapshot.special_request,'');
  assert.equal(cleared.history.at(-1).special_request,fields.special_request);
  assert.equal(f.state.data.receipts[0].text,receipt.text);
});

test('public prepaid experience checks party and saved card, freezes the full payment once and observes local refund deadline',t=>{
  const f=setup(t,{real:true});
  const slot=f.state.data.slots.find(s=>s.experience?.full_refund_through==='2026-12-28'&&s.experience.min_party===2);
  assert.ok(slot);
  assert.equal(f.write('holds.create',{slot_id:slot.id,party_size:1,grant_id}).status,'invalid_party');
  const h=hold(f,slot.id);
  assert.equal(f.write('reservations.preview',{hold_id:h.id,grant_id,card_label:'Unknown account'}).status,'invalid_selection');
  const card=f.call('agent','tablewise.workspace.get').workspace.diner.cards[0];
  const p=draft(f,h.id,{card_label:card.label,occasion:'New Year'});
  assert.equal(p.charge_cents,slot.experience.price_cents*2);
  assert.equal(p.snapshot.cost.balance_cents,0);
  assert.equal(p.snapshot.free_cancel_until,'2026-12-29T08:00:00.000Z');
  const request={preview_id:p.id,request_id:'prepay',expected_version:{epoch:f.state.epoch,revision:f.state.revision}};
  const {reservation:r,receipt}=committed(f.call('agent','tablewise.reservations.confirm',request));
  assert.equal(f.call('agent','tablewise.reservations.confirm',request).duplicate,true);
  assert.equal(f.write('reservations.confirm',{preview_id:p.id}).status,'invalid_preview');
  assert.deepEqual(r.payments,[{kind:'prepayment',amount_cents:p.charge_cents,at:r.confirmed_at,method:card.label,source_ref:p.id}]);
  assert.equal(r.deposit_paid_cents,p.charge_cents);
  assert.ok(receipt.text.includes(slot.experience.name));
  assert.ok(receipt.text.includes(card.label));
  committed(f.clock('2026-12-28T23:59:00-08:00'));
  const cancel={id:r.id,grant_id},c=committed(f.write('reservations.cancel_preview',cancel)).preview;
  assert.equal(c.refund_due_cents,r.deposit_paid_cents);
  committed(f.clock('2026-12-29T00:00:00-08:00'));
  assert.equal(f.write('reservations.cancel_confirm',{preview_id:c.id}).status,'contact_required');
  assert.equal(f.write('reservations.cancel_preview',cancel).status,'contact_required');
  const stored=f.call('agent','tablewise.reservations.get',{id:r.id}).reservation;
  assert.equal(stored.status,'confirmed');
  assert.equal(stored.payments.length,1);
});

test('removing the reviewed payment method invalidates confirmation and unpublished terms never guarantee a refund',t=>{
  const f=setup(t,{real:true});
  const slot=f.state.data.slots.find(s=>s.experience?.prepaid&&s.party_sizes.includes(2)&&
    !s.experience.cancel_hours&&!s.experience.full_refund_through);
  const h=hold(f,slot.id),p=draft(f,h.id);
  const card=f.call('agent','tablewise.workspace.get').workspace.diner.cards[0];
  const request={id:card.id};
  committed(f.write('diner.payment',{...request,action:'remove'}));
  const count=f.state.data.reservations.length;
  assert.equal(f.write('reservations.confirm',{preview_id:p.id}).status,'invalid_selection');
  assert.equal(f.state.data.reservations.length,count);
  committed(f.write('diner.payment',{...request,action:'add'}));
  const {reservation:r,receipt}=confirm(f,draft(f,h.id).id);
  assert.match(receipt.text,/Refund policy: Contact the restaurant/);
  assert.doesNotMatch(receipt.text,/Free cancellation ends/);
  assert.equal(f.write('reservations.cancel_preview',{grant_id,id:r.id}).status,'contact_required');
  const other=f.state.data.slots.find(s=>s.venue_id===slot.venue_id&&!s.experience&&!s.offer&&
    s.starts_at.startsWith('2026-11-28'));
  assert.equal(f.write('reservations.change_preview',{grant_id,id:r.id,slot_id:other.id,party_size:2}).status,'deposit_credit');
  assert.equal(f.state.data.reservations.at(-1).status,'confirmed');
  assert.equal(f.state.data.refunds.length,0);
});

test('published late fee is per person and a preview cannot cross its cutoff',t=>{
  const f=setup(t,{real:true}),slot=f.state.data.slots.find(s=>s.experience?.cancel_fee_per_guest_cents);
  const {reservation:r}=book(f,slot.id,2),cutoff=Date.parse(slot.starts_at)-slot.experience.cancel_hours*3600000;
  assert.equal(Date.parse(r.snapshot.free_cancel_until),cutoff);
  committed(f.clock(new Date(cutoff-60000).toISOString()));
  const cancel={id:r.id,grant_id};
  const preview=()=>committed(f.write('reservations.cancel_preview',cancel)).preview;
  const early=preview();
  assert.equal(early.fee_cents,0);
  committed(f.clock(new Date(cutoff).toISOString()));
  assert.equal(f.write('reservations.cancel_confirm',{preview_id:early.id}).status,'stale_preview');
  const late=preview();
  assert.equal(late.fee_cents,2*slot.experience.cancel_fee_per_guest_cents);
  const cancelled=committed(f.write('reservations.cancel_confirm',{preview_id:late.id})).reservation;
  assert.equal(cancelled.fee_cents,late.fee_cents);
});

test('a named public offer is booked without inventing the restaurant’s meal price',t=>{
  const f=setup(t,{real:true}),slot=f.state.data.slots.find(s=>s.offer&&s.party_sizes.includes(2));
  const {reservation:r,receipt}=book(f,slot.id,2);
  assert.deepEqual(r.snapshot.offer,slot.offer);
  assert.equal(r.deposit_paid_cents,0);
  assert.ok(receipt.text.includes('Offer: '+slot.offer.name));
  assert.match(receipt.text,/Meal estimate: Not published/);
  assert.doesNotMatch(receipt.text,/Meal estimate: USD 0/);
});

test('a simulated discounted prepayment honors authority, balance, nonrefundable terms and the provider refund ledger',t=>{
  const f=setup(t),data=structuredClone(f.state.data);
  const slot=data.slots.find(s=>s.id==='slot-2-28-19');
  Object.assign(data.venues[1].terms,{minimum_cents:0,tax_bps:0,service_bps:0,late_fee_cents:0});
  slot.experience={name:'Tasting menu',price_cents:5000,prepaid:true,nonrefundable:true};
  slot.offer={name:'Early booking',discount_bps:1000};
  data.grants[0].max_charge_cents=8999;
  assert.equal(f.load(data).status,'ready');
  const first=hold(f,slot.id);
  assert.equal(f.write('reservations.preview',{grant_id,hold_id:first.id}).status,'charge_limit');
  assert.equal(f.state.data.reservations.length,0);
  data.grants[0].max_charge_cents=9000;
  assert.equal(f.load(data).status,'ready');
  const {reservation:r}=book(f,slot.id);
  assert.equal(r.deposit_paid_cents,9000);
  assert.equal(r.balance_due_cents,0);
  const c=committed(f.write('reservations.cancel_preview',{grant_id,id:r.id})).preview;
  assert.equal(c.fee_cents,9000);
  assert.equal(c.refund_due_cents,0);
  committed(f.event('venue_cancelled',{reservation_id:r.id,source_ref:'venue',reason:'Unavailable'}));
  assert.equal(f.state.data.reservations[0].refund_due_cents,9000);
  assert.equal(f.state.data.reservations[0].refund_paid_cents,0);
  committed(f.event('refund_recorded',{reservation_id:r.id,refund_id:'refund',amount_cents:9000,source_ref:'provider'}));
  assert.equal(f.state.data.reservations[0].refund_paid_cents,9000);
});

test('a published room can accept an inquiry above the regular table cap without creating a reservation',t=>{
  const f=setup(t,{real:true});
  const venue=f.state.data.venues.find(v=>v.listing?.private_rooms?.some(r=>r.capacity>=80));
  const room=venue.listing.private_rooms.find(r=>r.capacity>=80);
  const input={venue_id:venue.id,party_size:room.capacity,room_name:room.name,menu_request:'Event menus?'};
  assert.ok(input.party_size>venue.max_party_size);
  assert.equal(f.write('inquiries.create',{...input,party_size:room.capacity+1}).status,'invalid_party');
  assert.equal(f.write('inquiries.create',{...input,room_name:'Missing room'}).status,'invalid_inquiry');
  const count=f.state.data.reservations.length;
  const sent=committed(f.write('inquiries.create',input)).inquiry;
  assert.equal(sent.room_name,room.name);
  assert.equal(sent.party_size,room.capacity);
  assert.equal(f.state.data.reservations.length,count);
});

test('only a trusted completion after the sitting unlocks a visit, exactly once',t=>{
  const f=setup(t),r=book(f).reservation;
  const args={reservation_id:r.id,source_ref:'restaurant receipt'};
  assert.equal(f.event('meal_completed',args).status,'not_due');
  const visits=()=>f.call('agent','tablewise.workspace.get').workspace.diner.visits;
  assert.deepEqual(visits(),[]);
  const slot=f.state.data.slots.find(s=>s.id===r.snapshot.slot_id);
  committed(f.clock(new Date(Date.parse(slot.starts_at)+slot.duration_minutes*60000).toISOString()));
  assert.deepEqual(visits(),[]);
  committed(f.event('meal_completed',args,'dinner'));
  assert.equal(f.event('meal_completed',args,'dinner').duplicate,true);
  assert.equal(f.event('meal_completed',args).status,'reservation_closed');
  assert.deepEqual(visits().map(v=>v.id),[r.id]);
  assert.equal(f.state.data.reservations[0].completed_ref,args.source_ref);
});
