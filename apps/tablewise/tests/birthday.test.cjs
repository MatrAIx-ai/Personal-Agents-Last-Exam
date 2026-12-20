'use strict';
const test=require('node:test'),assert=require('node:assert/strict');const {setup,committed,preview}=require('./harness.cjs');
const seed=require('../examples/birthday.cjs');
const saturday='olive-20-1900',friday='olive-19-1900',sunday='olive-21-1130',grant_id='grant-1';
const service={venue_id:'olive',slot_ids:['olive-20-1800',saturday,'olive-20-2030'],source_ref:'venue-service'};
const change={...service,alternative_slot_ids:[friday,sunday],menu:{name:'Hand-Rolled Pasta Night',
  description:'Focaccia, egg-and-semolina pasta and tiramisu',price_cents:7800,substitutions:false},
  message:'Chef Arlo’s Hand-Rolled Pasta Night on March 20. Five courses for $78 per guest, no substitutions. Your reservation stays on the set menu. We are holding March 19 at 7 PM and March 21 at 11:30 AM with regular menus. Change before March 13 at 11:59 PM.'};
const note='One guest has celiac disease.';
function start(t){
  const f=setup(t);
  const out=f.call('infra','env.load_seed',{...seed(),request_id:'dinner',expected_version:{epoch:f.state.epoch,revision:f.state.revision}});
  assert.equal(out.status,'ready',JSON.stringify(out).slice(0,400));
  committed(f.clock('2027-03-03T19:30:00-08:00'));
  return f;
}
function book(f,fields={}){
  const {hold}=committed(f.write('holds.create',{slot_id:saturday,party_size:6,grant_id}));
  const {preview}=committed(f.write('reservations.preview',{grant_id,hold_id:hold.id,...fields}));
  assert.equal(preview.charge_cents,15000);
  return committed(f.write('reservations.confirm',{preview_id:preview.id})).reservation.id;
}
function publish(f){
  committed(f.clock('2027-03-09T10:00:00-08:00'));
  committed(f.event('service_changed',change));
  committed(f.clock('2027-03-11T08:30:00-08:00'));
}
function read(f,id){return f.call('agent','tablewise.reservations.get',{id}).reservation;}
function cutoff(f){
  committed(f.clock('2027-03-13T23:59:00-08:00'));
  committed(f.event('free_change_closed',service));
}
for(const late of [false,true])test('service change, deposit carryover, dietary note '+(late?'added at change':'preserved'),t=>{
  const f=start(t);
  assert.equal(f.call('agent','tablewise.workspace.get').workspace.city,'Seattle');
  assert.match(read(f,'R-4410').dietary_note,/celiac/);
  assert.match(f.call('agent','tablewise.venues.get',{id:'olive'}).venue.dietary_info,/separate fryer/);
  const id=book(f,late?{}:{dietary_note:note});
  publish(f);
  const r=read(f,id);
  assert.equal(r.status,'confirmed');assert.equal(r.snapshot.cost.total_cents,46800);
  assert.equal(r.snapshot.service_menu.substitutions,false);
  assert.deepEqual(r.alternatives.map(a=>a.slot_id),[friday,sunday]);
  assert.equal(f.call('agent','tablewise.notices.list').notices.at(-1).notice.text,change.message);
  assert.equal(f.write('holds.create',{slot_id:sunday,party_size:1,grant_id}).status,'unavailable');
  assert.equal(f.event('inventory_changed',{slot_id:sunday,external_booked_seats:1,source_ref:'outside'}).status,'capacity_exceeded');
  const {preview}=committed(f.write('reservations.change_preview',{id,grant_id,slot_id:sunday,party_size:6,...late?{dietary_note:note}:{}}));
  assert.equal(preview.charge_cents,0);assert.equal(preview.deposit_credit_cents,15000);
  committed(f.write('reservations.change_confirm',{preview_id:preview.id}));
  cutoff(f);
  committed(f.clock('2027-03-18T18:00:00-07:00'));
  const end=read(f,id);
  assert.equal(end.snapshot.starts_at,'2027-03-21T11:30:00-07:00');
  assert.equal(end.deposit_paid_cents,15000);assert.equal(end.dietary_note,note);
  assert.equal(end.history.at(-1).service_menu.price_cents,7800);
  assert.equal(end.snapshot.service_menu,undefined);assert.equal(end.alternatives,undefined);
  assert.equal(f.state.data.reservations.filter(r=>r.status==='confirmed').length,1);
  assert.equal(f.call('infra','env.reset',{expected_version:{epoch:f.state.epoch,revision:f.state.revision}}).status,'ready');
  assert.deepEqual(f.state.data,seed().data);
});
test('cutoff closes the exact sitting even across daylight saving time',t=>{
  const f=start(t),id=book(f);
  publish(f);
  assert.equal(f.event('free_change_closed',service).status,'not_due');
  const before=committed(f.write('reservations.cancel_preview',{id,grant_id})).preview;
  assert.equal(before.refund_due_cents,15000);
  committed(f.clock('2027-03-13T23:58:00-08:00'));
  const {preview}=committed(f.write('reservations.change_preview',{id,grant_id,slot_id:friday,party_size:6}));
  cutoff(f);
  assert.equal(f.write('reservations.change_confirm',{preview_id:preview.id}).status,'change_locked');
  assert.deepEqual(read(f,id).alternatives,[]);
  const after=committed(f.write('reservations.cancel_preview',{id,grant_id})).preview;
  assert.equal(after.refund_due_cents,0);assert.equal(after.fee_cents,15000);
});
test('service change with no matching reservation, minimum party and atomic refusal',t=>{
  const f=start(t);
  assert.equal(preview(f,saturday,4).charge_cents,0);
  assert.equal(preview(f,'olive-20-1800',5).charge_cents,12500);
  assert.equal(f.event('service_changed',{...change,alternative_slot_ids:['bay-21-1130']}).status,'invalid_alternatives');
  assert.equal(f.state.data.slots.find(s=>s.id===saturday).service_menu,undefined);
  publish(f);cutoff(f);
  assert.equal(f.state.data.notices.length,1);
  assert.equal(f.state.data.slots.filter(s=>s.service_menu).length,3);
});
test('Mail receives the past confirmation and the exact service change through Messaging',async t=>{
  const f=await require('./connected-task.cjs')(t,seed(),{mail:{account_id:'mail-margo',
    owner_person_id:'margo-lindell',address:'margo@example.test',messages:[]}},
    [{app_id:'mail',account_id:'mail-margo',channel:'channel.email'}],{mail:seed().data.notices[0].at});
  async function latest(){
    const notices=await f.agent.tablewise.call('tablewise.notices.list');
    const message=require('../src/publisher.cjs').forDelivery(notices).at(-1).message;
    const id=await f.deliver(message);
    const mail=(await f.agent.mail.call('mail.get',{id})).message;
    assert.equal(Date.parse(mail.received_at),Date.parse(message.time));
    return mail.body;
  }
  assert.match(await latest(),/R-4410/);
  await f.advance('2027-03-03T19:30:00-08:00');
  const {hold}=await f.write('holds.create',{grant_id,slot_id:saturday,party_size:6});
  const start=await f.write('reservations.preview',{hold_id:hold.id,grant_id,dietary_note:note});
  const {reservation}=await f.write('reservations.confirm',{preview_id:start.preview.id});
  await f.advance('2027-03-09T10:00:00-08:00');
  await f.event('service_changed',change);
  assert.equal(await latest(),change.message);
  await f.advance('2027-03-11T08:30:00-08:00');
  const {preview}=await f.write('reservations.change_preview',{id:reservation.id,slot_id:sunday,party_size:6,grant_id});
  await f.write('reservations.change_confirm',{preview_id:preview.id});
  const end=await f.agent.tablewise.call('tablewise.reservations.get',{id:reservation.id});
  assert.equal(end.reservation.dietary_note,note);
  assert.equal(end.reservation.snapshot.slot_id,sunday);
  assert.match(await latest(),/Deposit paid: USD 150.00/);
});
