'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./harness.cjs');
const {instant}=require('../src/domain.cjs'),{nextAction}=require('../scripts/demo-driver.cjs');
const seed=require('../fixtures/minimal.json'),start=require('../fixtures/clock.json').initial_time;
const route={origin_id:seed.locations[0].id,destination_id:seed.locations[1].id};
function q(f,extra={}){return f.call('uber.quotes.create',{...route,...extra}).quote;}
function drive(f,scenario){for(let i=0;i<10;i++){const a=nextAction({...f.snapshot(),epoch:1},scenario);if(!a)return;if(a.name==='env.apply_event')f.event(a.args.event);else f.advance(a.args.virtual_now);}throw Error('No terminal state');}
test('capacity, budget and preference select only feasible products; rejection is atomic',()=>{
 const f=fixture();assert.equal(q(f,{constraints:{passenger_count:6}}).ride_type,'xl');assert.equal(q(f,{constraints:{preference:'premium'}}).ride_type,'black');
 for(const extra of [{constraints:{passenger_count:6},ride_type:'standard'},{constraints:{max_fare_cents:100}},{constraints:{passenger_count:6,preference:'premium'}},{constraints:{passenger_count:0}}]){const before=f.snapshot();assert.throws(()=>q(f,extra));assert.deepEqual(f.snapshot(),before);}
 const exact=q(f);assert.equal(q(f,{constraints:{max_fare_cents:exact.fare_cents}}).fare_cents,exact.fare_cents);
});
test('arrival deadline is inclusive and is rechecked when confirming a quote',()=>{
 const f=fixture(),base=q(f),deadline=instant(start,base.pickup_eta_s+60+base.duration_s);
 const quote=q(f,{constraints:{arrive_by:deadline}});f.advance(instant(start,1));const before=f.snapshot();assert.throws(()=>f.call('uber.rides.request',{quote_id:quote.id}),{code:'constraints_unsatisfied'});assert.deepEqual(f.snapshot(),before);
 assert.throws(()=>q(f,{constraints:{arrive_by:instant(start,-1)}}),{code:'constraints_unsatisfied'});
});
test('constraints remain on reserved guest trip and receipt, and tampering is rejected',()=>{
 const f=fixture(),quote=q(f,{scheduled_pickup_at:instant(start,7200),rider:{name:'Example',phone:'+12025550123'},constraints:{passenger_count:6,max_fare_cents:3000,preference:'large_vehicle',arrive_by:instant(start,9000)}});
 f.call('uber.rides.request',{quote_id:quote.id});drive(f,'completed');assert.deepEqual(f.data.receipts[0].constraints,quote.constraints);
 const bad=f.data;bad.quotes[0].constraints.max_fare_cents=1;assert.throws(()=>f.validate(bad));
});
test('driver cancellation is Infra-only, uncharged, terminal, and a retry can complete',()=>{
 const f=fixture(),quote=q(f);f.call('uber.rides.request',{quote_id:quote.id});drive(f,'driver-cancellation');
 const t=f.data.trips[0];assert.equal(t.status,'driver_cancelled');assert.equal(f.data.receipts[0].amount_cents,0);assert.equal(t.history.at(-1).actor,'infra');
 assert.throws(()=>f.call('uber.rides.cancel',{id:t.id,reason:'Again',accepted_fee_cents:0}),{code:'invalid_transition'});
 const bad=f.data;bad.receipts[0].amount_cents=500;assert.throws(()=>f.validate(bad));
 const retry=q(f);f.call('uber.rides.request',{quote_id:retry.id});drive(f,'driver-cancellation');assert.equal(f.data.trips[1].status,'completed');assert.equal(f.data.receipts.length,2);
});
test('driver cancellation is forbidden before assignment and after trip start',()=>{
 const f=fixture(),quote=q(f),trip=f.call('uber.rides.request',{quote_id:quote.id}).trip;
 const ev=at=>({event_id:'driver-cancel',at,operation:'uber.ride.transition',payload:{trip_id:trip.id,status:'driver_cancelled'}});
 assert.throws(()=>f.event(ev(start)),{code:'invalid_transition'});
 for(let i=0;i<4;i++){const action=nextAction({...f.snapshot(),epoch:1},'completed');f.event(action.args.event);}
 assert.equal(f.data.trips[0].status,'in_progress');assert.throws(()=>f.event(ev(f.ctx.virtual_now)),{code:'invalid_transition'});drive(f,'completed');assert.throws(()=>f.event(ev(f.ctx.virtual_now)),{code:'invalid_transition'});
});
