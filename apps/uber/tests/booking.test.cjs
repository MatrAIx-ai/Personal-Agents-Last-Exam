'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const d = require('../src/domain.cjs');
const {nextAction} = require('../scripts/demo-driver.cjs');
const {toUTC, localValue} = require('../gui/booking-time.js');
const {cities} = require('../src/cities.cjs');
const seed = require('../fixtures/minimal.json'), initial = require('../fixtures/clock.json').initial_time;
const route = {origin_id: seed.locations[0].id, destination_id: seed.locations[1].id};
const at = seconds => d.instant(initial, seconds), rider = {name: 'Taylor Example', phone: '+12025550123'};
function book(f, extra = {}) { const q = f.call('uber.quotes.create', {...route, ...extra}).quote; return f.call('uber.rides.request', {quote_id:q.id}).trip; }
function transition(f, trip, status, time) { return f.event({event_id:'test-'+status, at: time, operation:'uber.ride.transition', payload:{trip_id:trip.id,status,...(status==='matched'?{driver_id:seed.config.driver_id}:{})}}); }
function drive(f, scenario='completed') {
  for(let i=0;i<12;i++) { const action=nextAction({...f.snapshot(),epoch:1},scenario); if(!action)return;
    if(action.name==='env.apply_event')f.event(action.args.event);else f.advance(action.args.virtual_now); }
  throw Error('Driver did not stop');
}
test('reservation boundaries, expired consent, invalid dates and guest input are atomic', () => {
  for(const seconds of [-1,0,1799,30*86400+1]) { const f=fixture(), before=f.snapshot(); assert.throws(()=>book(f,{scheduled_pickup_at:at(seconds)}),{code:'invalid_schedule'}); assert.deepEqual(f.snapshot(),before); }
  for(const seconds of [1800,30*86400])assert.equal(book(fixture(),{scheduled_pickup_at:at(seconds)}).status,'scheduled');
  for(const guest of [{name:' ',phone:rider.phone},{name:'A\nB',phone:rider.phone},{name:'A',phone:'555'}]) { const f=fixture(), before=f.snapshot(); assert.throws(()=>book(f,{rider:guest})); assert.deepEqual(f.snapshot(),before); }
  const f=fixture(), q=f.call('uber.quotes.create',{...route,scheduled_pickup_at:at(7200)}).quote;
  f.advance(at(180));assert.throws(()=>f.call('uber.rides.request',{quote_id:q.id}),{code:'quote_expired'});
});
test('reservations prohibit early dispatch/start and preserve rider, fare and receipt exactly', () => {
  const f=fixture(), trip=book(f,{scheduled_pickup_at:at(7200),rider,ride_type:'xl'}), before=f.snapshot();
  assert.throws(()=>transition(f,trip,'requested',d.instant(d.dispatchTime(f.data,trip),-1)),{code:'invalid_event'});assert.deepEqual(f.snapshot(),before);
  assert.throws(()=>transition(f,trip,'matched',at(1)),{code:'invalid_transition'});
  drive(f);const final=f.data.trips[0],receipt=f.data.receipts[0];
  assert.equal(final.status,'completed');assert.ok(Date.parse(d.statusTime(final,'in_progress'))>=Date.parse(trip.scheduled_pickup_at));
  assert.deepEqual(receipt.rider,rider);assert.equal(receipt.account_id,seed.account_id);assert.equal(receipt.scheduled_pickup_at,trip.scheduled_pickup_at);assert.equal(receipt.amount_cents,f.data.quotes[0].fare_cents);
  assert.equal(f.call('uber.rides.list',{search:'Taylor'}).total,1);
  for(const collection of ['quotes','trips','receipts']) { const bad=f.data;bad[collection][0].rider.name='Altered';assert.throws(()=>f.validate(bad)); }
});
test('reservation cancellation is free through pickup minus 60 minutes, then requires renewed fee consent', () => {
  const f=fixture(),trip=book(f,{scheduled_pickup_at:at(7200),rider});
  f.advance(at(3600));assert.equal(f.call('uber.rides.cancel_preview',{id:trip.id}).preview.fee_cents,0);
  f.advance(at(3601));assert.throws(()=>f.call('uber.rides.cancel',{id:trip.id,accepted_fee_cents:0,reason:'Changed plans'}),{code:'fee_changed'});
  const result=f.call('uber.rides.cancel',{id:trip.id,accepted_fee_cents:500,reason:'Changed plans'});assert.equal(result.receipt.amount_cents,500);assert.deepEqual(result.receipt.rider,rider);
  assert.throws(()=>f.call('uber.rides.cancel',{id:trip.id,accepted_fee_cents:500,reason:'Again'}),{code:'invalid_transition'});
  const free=fixture(),t=book(free,{scheduled_pickup_at:at(7200)});free.advance(at(3600));assert.equal(free.call('uber.rides.cancel',{id:t.id,accepted_fee_cents:0,reason:'Changed plans'}).receipt.amount_cents,0);
});
test('guest immediate rides and reservations share the account active-trip limit', () => {
  const f=fixture();book(f,{rider});const q=f.call('uber.quotes.create',{...route,scheduled_pickup_at:at(7200)}).quote;
  assert.throws(()=>f.call('uber.rides.request',{quote_id:q.id}),{code:'active_trip'});drive(f);assert.deepEqual(f.data.receipts[0].rider,rider);
});
test('unavailable reserved guest ride is uncharged and can be retried with a new quote', () => {
  const f=fixture();book(f,{scheduled_pickup_at:at(7200),rider});drive(f,'unavailable-retry');assert.equal(f.data.trips[0].status,'unavailable');assert.equal(f.data.receipts.length,0);
  book(f,{rider});drive(f);assert.equal(f.data.trips[1].status,'completed');
});
for(const city of cities()) test(city.id+': city-local UTC conversion, DST rejection and deterministic reservation replay', () => {
  const value='2026-12-09T10:00', utc=toUTC(value,city.timezone);assert.equal(localValue(utc,city.timezone),value);
  assert.throws(()=>toUTC('2026-03-08T02:30',city.timezone),/does not exist/);
  assert.throws(()=>toUTC('2026-11-01T01:30',city.timezone),/occurs twice/);
  assert.throws(()=>toUTC('2026-02-30T10:00',city.timezone),/does not exist/);
  const run=()=>{const f=fixture();book(f,{scheduled_pickup_at:utc,rider});drive(f);return f.snapshot();};assert.deepEqual(run(),run());
});
test('even manually matched reservations cannot begin before the promised pickup', () => {
  const f=fixture(),trip=book(f,{scheduled_pickup_at:at(7200)}), dispatch=d.dispatchTime(f.data,trip);
  transition(f,trip,'requested',dispatch);transition(f,trip,'matched',dispatch);transition(f,trip,'arriving',dispatch);
  transition(f,trip,'arrived',d.instant(dispatch,seed.config.pickup_eta_s));
  const before=f.snapshot();assert.throws(()=>transition(f,trip,'in_progress',at(7199)),{code:'invalid_event'});assert.deepEqual(f.snapshot(),before);
  transition(f,trip,'in_progress',at(7200));
});
test('reserved demo cancellation scenarios pause at deterministic fee boundaries', () => {
  for(const [scenario,seconds,fee] of [['free-cancellation',3600,0],['paid-cancellation',3601,500]]) {
    const f=fixture(),trip=book(f,{scheduled_pickup_at:at(7200),rider});drive(f,scenario);
    assert.equal(f.ctx.virtual_now,at(seconds));assert.equal(f.data.trips[0].status,'scheduled');assert.equal(f.call('uber.rides.cancel_preview',{id:trip.id}).preview.fee_cents,fee);
  }
});
