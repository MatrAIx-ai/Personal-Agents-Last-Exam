'use strict';

const test=require('node:test'),assert=require('node:assert/strict');
const {setup,committed,book}=require('./harness.cjs');
const read=f=>f.call('agent','tablewise.diner.get').diner;
const workspace=f=>f.call('agent','tablewise.workspace.get').workspace.diner;
const visitReview={rating:5,food:5,service:4,ambience:5,value:4,recommend:true,text:'Loved the seasonal menu.'};
const giftOrder={recipient:'Sam',email:'sam@example.test',message:'Happy birthday!',amount_cents:5000};
const sitting=f=>f.state.data.slots.find(s=>Date.parse(s.starts_at)>Date.parse(f.state.virtual_now)&&
  !s.experience&&!s.room&&s.capacity-s.external_booked_seats>=2&&(!s.party_sizes||s.party_sizes.includes(2)));

test('diner edits persist without rebinding the account or rewriting booked meals',t=>{
  const f=setup(t,{real:true}),initial=read(f),before=f.state.data;
  assert.equal(initial.profile.name,'Maya Chen');
  assert.equal(before.diner,undefined);
  const profile={...initial.profile,name:'Maya C.',location:'West Hollywood',dietary:'Shellfish allergy'};
  assert.notEqual(f.write('diner.profile',{...profile,owner_person_id:'someone-else'}).status,'committed');
  assert.equal(f.write('diner.profile',{...profile,phone:'call me'}).status,'invalid_phone');
  assert.equal(f.write('diner.profile',{...profile,name:'   '}).status,'profile_required');
  assert.deepEqual(read(f),initial);
  committed(f.write('diner.profile',profile));
  const preferences={...initial.preferences,availability:false,restaurant_news:true};
  committed(f.write('diner.preferences',preferences));
  const venue_id=before.venues[0].id;
  for(let i=0;i<2;i++)committed(f.write('diner.save',{venue_id,saved:true}));
  assert.equal(f.write('diner.save',{venue_id:'missing',saved:true}).status,'not_found');
  assert.deepEqual(read(f),{...initial,profile,preferences,saved:[venue_id]});
  assert.deepEqual(workspace(f),read(f));
  committed(f.write('diner.save',{venue_id,saved:false}));
  assert.deepEqual(read(f).saved,[]);
  assert.equal(f.state.data.owner_person_id,before.owner_person_id);
  assert.deepEqual(f.state.data.reservations,before.reservations);
});

test('only attended meals earn points and reviews, including newly completed reservations',t=>{
  const f=setup(t,{real:true}),initial=read(f),s=sitting(f);
  const r=book(f,s.id,2).reservation,review={...visitReview,id:r.id};
  const proof={reservation_id:r.id,source_ref:'host-checked-out'};
  assert.equal(f.write('diner.review',review).status,'visit_required');
  assert.equal(f.event('meal_completed',proof).status,'not_due');
  committed(f.clock(new Date(Date.parse(s.starts_at)+s.duration_minutes*60000).toISOString()));
  assert.equal(f.write('diner.review',review).status,'visit_required');
  assert.equal(read(f).points,initial.points);
  committed(f.event('meal_completed',proof));
  assert.equal(f.event('meal_completed',proof).status,'reservation_closed');
  assert.equal(f.write('diner.review',{...review,id:'someone-else'}).status,'visit_required');
  assert.equal(f.write('diner.review',{...review,text:'   '}).status,'review_required');
  const first=committed(f.write('diner.review',review)).review;
  const edit=committed(f.write('diner.review',{...review,text:'Loved the seasonal menu and dessert!'})).review;
  assert.equal(first.venue_id,s.venue_id);
  assert.equal(edit.created_at,first.created_at);
  assert.deepEqual(workspace(f).reviews,[edit]);
  assert.equal(read(f).points,initial.points+100);
});

test('the evaluation history excludes cancelled meals and gives one credit per visit',t=>{
  const f=setup(t,{evaluation:true}),a=read(f),reservations=f.state.data.reservations;
  assert.equal(a.points,100*reservations.filter(r=>r.status==='attended').length);
  const cancelled=reservations.find(r=>r.status==='cancelled');
  assert.equal(f.write('diner.review',{...visitReview,id:cancelled.id}).status,'visit_required');
  const visit=a.visits[0];
  const result=committed(f.write('diner.review',{...visitReview,id:visit.id})).review;
  assert.equal(result.venue_id,visit.venue_id);
  assert.equal(read(f).points,a.points);
});

test('reward redemption checks exact value, is replay-safe and cannot overdraw points',t=>{
  const f=setup(t,{real:true}),a=read(f),offer=a.offers.find(o=>o.kind==='dining');
  assert.equal(f.write('diner.redeem',{...offer,amount_cents:1}).status,'reward_changed');
  const args={...offer,request_id:'claim',expected_version:{epoch:f.state.epoch,revision:f.state.revision}};
  const claim=()=>f.call('agent','tablewise.diner.redeem',args);
  const reward=committed(claim()).reward;
  assert.equal(claim().duplicate,true);
  assert.equal(f.write('diner.redeem',offer).status,'insufficient_points');
  assert.equal(read(f).points,a.points-offer.points);
  assert.deepEqual(workspace(f).rewards,[reward]);
});

test('Notify me follows live local inventory without making a reservation',t=>{
  const f=setup(t,{real:true}),s=sitting(f),before=f.state.data.reservations;
  const inventory=external_booked_seats=>committed(f.event('inventory_changed',{
    slot_id:s.id,external_booked_seats,source_ref:'venue-update'
  }));
  const subscription={venue_id:s.venue_id,date:s.starts_at.slice(0,10),party_size:2,
    time:s.starts_at.slice(11,16),window_minutes:0};
  inventory(s.capacity);
  assert.equal(f.write('diner.notify',{...subscription,date:'2026-02-30'}).status,'invalid_date');
  assert.equal(f.write('diner.notify',{...subscription,date:'2026-01-01'}).status,'alert_expired');
  const alert=committed(f.write('diner.notify',subscription)).alert;
  assert.deepEqual(alert.matches,[]);
  assert.deepEqual(committed(f.write('diner.notify',subscription)).alert,alert);
  inventory(0);
  const open=read(f);
  assert.deepEqual(open.alerts,[{...alert,matches:[s.id]}]);
  assert.deepEqual(workspace(f).alerts,open.alerts);
  assert.equal(f.state.data.diner.alerts[0].matches,undefined);
  assert.deepEqual(f.state.data.reservations,before);
  inventory(s.capacity);
  assert.deepEqual(read(f).alerts[0].matches,[]);
  committed(f.write('diner.unsubscribe',{id:alert.id}));
  assert.equal(f.write('diner.unsubscribe',{id:alert.id}).status,'alert_closed');
  assert.deepEqual(workspace(f).alerts,[]);
});

test('a gift stays pending until a matching provider receipt arrives and the order cannot be reused',t=>{
  const f=setup(t,{real:true}),a=read(f),card=a.available_cards[0];
  const pay=(action,id=card.id)=>f.write('diner.payment',{action,id});
  assert.equal(pay('add','unknown-token').status,'invalid_card');
  committed(pay('add'));
  assert.equal(pay('add').status,'invalid_card');
  committed(pay('prefer'));
  assert.deepEqual(read(f).cards[0],card);
  const details={...giftOrder,card_id:card.id};
  const gift=committed(f.write('diner.gift_preview',details)).gift;
  assert.equal(gift.status,'preview');
  assert.deepEqual(committed(f.write('diner.gift_preview',details)).gift,gift);
  const receipt={id:gift.id,amount_cents:gift.amount_cents,card_id:card.id,source_ref:'payment-1'};
  assert.equal(f.event('gift_issued',receipt).status,'invalid_order');
  const order=()=>f.write('diner.gift_order',{id:gift.id});
  assert.equal(committed(order()).gift.status,'pending');
  assert.equal(order().status,'invalid_preview');
  assert.equal(pay('remove').status,'card_in_use');
  assert.equal(f.event('gift_issued',{...receipt,amount_cents:1}).status,'payment_mismatch');
  assert.equal(f.event('gift_issued',{...receipt,card_id:a.cards[0].id}).status,'payment_mismatch');
  assert.equal(read(f).gifts[0].status,'pending');
  committed(f.event('gift_issued',receipt));
  assert.equal(f.event('gift_issued',receipt).status,'invalid_order');
  committed(pay('remove'));
  assert.deepEqual(read(f).cards,a.cards);
  const [issued]=workspace(f).gifts;
  assert.equal(issued.status,'issued');
  assert.equal(issued.card_label,card.label);
  assert.equal(issued.source_ref,receipt.source_ref);
});

test('gift orders require the original masked card and expire at the preview deadline',t=>{
  const f=setup(t,{real:true}),card_id=read(f).cards[0].id;
  const details={...giftOrder,card_id};
  assert.notEqual(f.write('diner.gift_preview',{...details,card_number:'forbidden'}).status,'committed');
  const gift=committed(f.write('diner.gift_preview',details)).gift;
  const submit=()=>f.write('diner.gift_order',{id:gift.id}).status;
  committed(f.write('diner.payment',{action:'remove',id:card_id}));
  assert.equal(submit(),'invalid_card');
  committed(f.write('diner.payment',{action:'add',id:card_id}));
  committed(f.clock(gift.expires_at));
  assert.equal(submit(),'invalid_preview');
  const next=committed(f.write('diner.gift_preview',details)).gift;
  assert.notEqual(next.id,gift.id);
  assert.deepEqual(read(f).gifts,[next]);
});

test('alerts respect published party sizes, release, holds, expiry and the end of a time window',t=>{
  const f=setup(t),data=structuredClone(f.state.data);
  const slot=data.slots.find(s=>s.id==='slot-3-28-19');
  slot.party_sizes=[2];
  assert.equal(f.load(data).status,'ready');
  const args={venue_id:slot.venue_id,date:'2026-11-28',time:'19:30',window_minutes:30};
  const subscribe=party_size=>committed(f.write('diner.notify',{...args,party_size})).alert;
  const solo=subscribe(1),pair=subscribe(2);
  assert.deepEqual(solo.matches,[]);
  assert.deepEqual(pair.matches,[]);
  committed(f.clock(slot.release_at));
  const matches=id=>read(f).alerts.find(alert=>alert.id===id).matches;
  assert.deepEqual(matches(solo.id),[]);
  assert.deepEqual(matches(pair.id),[slot.id]);
  const hold=committed(f.write('holds.create',{slot_id:slot.id,party_size:2,grant_id:'grant-1'})).hold;
  assert.deepEqual(matches(pair.id),[]);
  committed(f.clock(hold.expires_at));
  assert.deepEqual(matches(pair.id),[slot.id]);
  committed(f.clock('2026-11-28T20:01:00-08:00'));
  assert.ok(read(f).alerts.every(alert=>alert.expired&&!alert.matches.length));
});

test('new private bookings use a saved, accepted card and amendments preserve the deposit agreement',t=>{
  const f=setup(t,{real:true}),seed=require('../examples/conservatory.cjs')();
  const load=f.call('infra','env.load_seed',{...seed,request_id:'private-cards',
    expected_version:{epoch:f.state.epoch,revision:f.state.revision}});
  assert.equal(load.status,'ready',load.message);
  const grant_id='grant-1',slot_id='conservatory',party_size=14;
  const {cards:[first,second,third],available_cards:[unaccepted]}=read(f);
  const pay=(action,card)=>committed(f.write('diner.payment',{action,id:card.id}));
  const hold=committed(f.write('holds.create',{slot_id,party_size,grant_id})).hold;
  const preview=(args={})=>f.write('reservations.preview',{grant_id,hold_id:hold.id,...args});
  const confirm=preview_id=>f.write('reservations.confirm',{preview_id});
  pay('prefer',second);
  pay('add',unaccepted);
  pay('prefer',unaccepted);
  assert.equal(preview({card_label:unaccepted.label}).status,'invalid_selection');
  const draft=committed(preview()).preview;
  assert.equal(draft.snapshot.card_label,second.label);
  pay('remove',second);
  assert.equal(confirm(draft.id).status,'invalid_selection');
  assert.equal(preview({card_label:second.label}).status,'invalid_selection');
  assert.equal(f.state.data.reservations.length,0);
  pay('remove',first);
  pay('remove',third);
  assert.equal(preview().status,'invalid_selection');
  pay('add',third);
  const reservation=committed(confirm(committed(preview()).preview.id)).reservation;
  assert.equal(reservation.payments[0].method,third.label);
  pay('remove',third);
  const change=committed(f.write('reservations.change_preview',{id:reservation.id,grant_id,slot_id,party_size:13})).preview;
  const changed=committed(f.write('reservations.change_confirm',{preview_id:change.id})).reservation;
  assert.equal(changed.snapshot.card_label,third.label);
  assert.deepEqual(changed.payments,reservation.payments);
});

test('each captured time earns the exact local award, including all 49 bonus labels',()=>{
  const {view}=require('../src/diner.cjs'),data=require('../fixtures/minimal.json');
  const observed=require('../fixtures/observed-times.json');
  const ctx={binding:require('../fixtures/binding.json'),virtual_now:'2026-12-11T00:00:00Z'};
  // Evaluate each record independently, with the sitting expressed in UTC.
  // A December evening in Los Angeles is the following calendar day in UTC.
  function award(venue,slot,party_size=observed.party_size){
    const snapshot={venue_id:venue.id,slot_id:slot.id,starts_at:slot.starts_at,party_size};
    const reservations=[{id:'completed',status:'attended',snapshot}];
    const diner=view(ctx,{...data,venues:[venue],slots:[slot],reservations,history:[]});
    assert.equal(diner.visits.length,1);
    assert.equal(diner.points,diner.visits[0].points);
    return diner.points;
  }
  let bonuses=0,example;
  for(const card of observed.cards){
    const venue=data.venues.find(v=>v.name===card.profile_name);
    for(const time of card.times){
      const instant=new Date(observed.date+'T'+time+':00-08:00');
      const match=data.slots.find(s=>s.venue_id===venue.id&&Date.parse(s.starts_at)===instant.getTime());
      assert.equal(match?.source_page_sha256,observed.page_sha256);
      const slot={...match,starts_at:instant.toISOString()};
      const bonus=card.bonus_points?.[time];
      assert.equal(award(venue,slot),bonus??100,match.id);
      if(bonus){bonuses++;example={venue,slot};}
    }
  }
  assert.equal(bonuses,49);
  const {venue,slot}=example;
  assert.equal(award(venue,{...slot,source_page_sha256:undefined}),100);
  assert.equal(award(venue,{...slot,source_page_sha256:'0'.repeat(64)}),100);
  assert.equal(award(venue,{...slot,party_sizes:[4]},4),100);
  assert.equal(award(venue,{...slot,party_sizes:[4]}),100);
  assert.equal(award(venue,{...slot,starts_at:new Date(Date.parse(slot.starts_at)+86400000).toISOString()}),100);
});

test('cancelled bonus tables earn nothing and switching to a bonus table credits it once after attendance',t=>{
  const f=setup(t,{real:true}),initial=read(f);
  const grant_id='grant-1',bonus='observed-6-1815',ordinary='observed-6-1845';
  const cancelled=book(f,bonus,2).reservation;
  const cancel=committed(f.write('reservations.cancel_preview',{grant_id,id:cancelled.id})).preview;
  committed(f.write('reservations.cancel_confirm',{preview_id:cancel.id}));
  const reservation=book(f,ordinary,2).reservation;
  const change=committed(f.write('reservations.change_preview',{
    id:reservation.id,grant_id,slot_id:bonus,party_size:2
  })).preview;
  const final=committed(f.write('reservations.change_confirm',{preview_id:change.id})).reservation;
  assert.equal(final.snapshot.slot_id,bonus);
  assert.equal(read(f).points,initial.points);
  committed(f.clock('2026-12-09T00:00:00-08:00'));
  const completion={reservation_id:final.id,source_ref:'host-checkout'};
  assert.equal(f.event('meal_completed',{...completion,reservation_id:cancelled.id}).status,'reservation_closed');
  assert.equal(read(f).points,initial.points);
  committed(f.event('meal_completed',completion,'complete-bonus'));
  assert.equal(f.event('meal_completed',completion,'complete-bonus').duplicate,true);
  const earned=workspace(f);
  assert.equal(earned.points,initial.points+2000);
  assert.deepEqual(earned.visits.filter(v=>v.id===final.id),[
    {id:final.id,venue_id:final.snapshot.venue_id,date:'2026-12-08',points:2000}
  ]);
  // Historical summaries can overlap the canonical record in a reloaded seed.
  const copy=structuredClone(f.state.data);
  for(const id of [final.id,cancelled.id])copy.history.push({
    ...copy.history[0],id:'summary-'+id,source_ref:id,date:'2026-12-08',venue_id:final.snapshot.venue_id
  });
  assert.equal(f.load(copy).status,'ready');
  assert.deepEqual(read(f).visits,earned.visits);
  const claim=earned.offers.find(o=>o.points===2000);
  committed(f.write('diner.redeem',claim));
  assert.equal(read(f).points,initial.points);
});

test('moving off a bonus time leaves only the standard award for the attended sitting',t=>{
  const f=setup(t,{real:true}),initial=read(f);
  const {id}=book(f,'observed-6-1815',2).reservation;
  const preview=committed(f.write('reservations.change_preview',{
    id,grant_id:'grant-1',slot_id:'observed-6-1845',party_size:2
  })).preview;
  committed(f.write('reservations.change_confirm',{preview_id:preview.id}));
  committed(f.clock('2026-12-09T00:00:00-08:00'));
  committed(f.event('meal_completed',{reservation_id:id,source_ref:'dinner-finished'}));
  assert.equal(read(f).points,initial.points+100);
  assert.equal(workspace(f).visits.find(v=>v.id===id).points,100);
});
