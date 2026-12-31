'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {instant} = require('../src/domain.cjs');
const {historyPackage} = require('../src/history-package.cjs');
const {cities, citySeed} = require('../src/cities.cjs');
const {nextAction} = require('../scripts/demo-driver.cjs');
const {initial_time} = require('../fixtures/clock.json');
const [a,b] = require('../fixtures/minimal.json').locations;
const route = {origin_id:a.id, destination_id:b.id};
const at = s => instant(initial_time,s);
const quote = (f,ride_type,extra={}) => f.call('lyft.quotes.create',{...route,ride_type,...extra}).quote;
const book = (f,q) => f.call('lyft.rides.request',{quote_id:q.id}).trip;
const supply = (f,available,ride_type) => f.event({event_id:'supply-'+available, at:f.ctx.virtual_now, operation:'lyft.supply.set',payload:{available,ride_type}});
const drive = (f,scenario='completed') => {
  for (let i=0;i<10;i++) {
    const action=nextAction({...f.snapshot(),epoch:1},scenario);
    if (!action) return;
    if (action.name==='env.apply_event') f.event(action.args.event);
    else f.advance(action.args.virtual_now);
  }
  throw Error('Unexpected dispatch loop');
};
test('Price, eligibility and arrival use the same six products across quotes and settlement',()=>{
  const f=fixture();
  const options=f.call('lyft.rides.options',route).items;
  assert.deepEqual(options.map(o=>o.pickup_eta_s),[660,300,120,360,480,420]);
  assert.deepEqual(options.map(o=>o.fare_cents),[925,1101,1299,1486,1817,2422]);
  assert.equal(f.data.quotes.length,0);
  for (const o of options) {
    const g=fixture(), q=quote(g,o.ride_type);
    assert.equal(q.fare_cents,o.fare_cents);
    assert.equal(q.fare_breakdown.lines.reduce((s,l)=>s+l.amount_cents,0),q.fare_cents);
    const t=book(g,q); drive(g);
    assert.equal(g.data.trips[0].updated_at,o.estimated_arrival);
    assert.equal(g.data.receipts[0].amount_cents,q.fare_cents);
    assert.equal(g.data.receipts[0].trip_id,t.id);
  }
});
test('Deadline and capacity constrain the actual product, including at confirmation',()=>{
  const f=fixture();
  const constraints={arrive_by:at(607),max_fare_cents:1299};
  const q=f.call('lyft.quotes.create',{...route,constraints}).quote;
  assert.equal(q.ride_type,'priority');
  f.advance(at(1));
  assert.throws(()=>book(f,q),{code:'constraints_unsatisfied'});
  assert.equal(f.call('lyft.quotes.create',{...route,constraints:{passenger_count:6}}).quote.ride_type,'xl');
  assert.throws(()=>quote(f,'standard',{constraints:{max_fare_cents:1000}}),{code:'constraints_unsatisfied'});
  assert.equal(quote(f,'wait_save',{constraints:{max_fare_cents:1000}}).fare_cents,925);
});
test('Supply can change between comparison, booking and matching',()=>{
  const f=fixture(), q=quote(f,'priority');
  supply(f,false,'priority');
  assert.throws(()=>book(f,q),{code:'unavailable'});
  assert.equal(f.call('lyft.rides.options',route).items.filter(o=>!o.eligible).length,1);
  book(f,quote(f,'standard')); supply(f,false,'standard'); drive(f);
  assert.equal(f.data.trips[0].status,'unavailable');
  assert.equal(f.data.receipts.length,0);
  supply(f,true,'priority');book(f,quote(f,'priority'));drive(f);
  assert.equal(f.data.receipts.length,1);
});
test('Wait & Save uses request time, Standard uses match time. Fee consent is mandatory',()=>{
  for (const product of ['wait_save','standard']) {
    const f=fixture(), t=book(f,quote(f,product));
    const wait=product==='wait_save';
    if(!wait) f.event(nextAction({...f.snapshot(),epoch:1},'completed').args.event);
    const preview=()=>f.call('lyft.rides.cancel_preview',{id:t.id}).preview.fee_cents;
    f.advance(at(wait?30:60)); assert.equal(preview(),0);
    f.advance(at(wait?31:61)); assert.equal(preview(),500);
    const cancel=fee=>f.call('lyft.rides.cancel',{id:t.id,reason:'Plans changed',accepted_fee_cents:fee});
    assert.throws(()=>cancel(0),{code:'fee_changed'});
    assert.equal(cancel(500).receipt.amount_cents,500);
    assert.throws(()=>cancel(500),{code:'invalid_transition'});
  }
});
test('Schedule window, on-demand exclusions, guest details, dispatch and cancellation boundary',()=>{
  const f=fixture(), future={scheduled_pickup_at:at(90*86400),rider:{name:'Taylor',phone:'+12025550123'}};
  for (const type of ['wait_save','priority']) assert.throws(()=>quote(f,type,future),{code:'constraints_unsatisfied'});
  for (const seconds of [1799,90*86400+1]) assert.throws(()=>quote(f,'standard',{scheduled_pickup_at:at(seconds)}),{code:'invalid_schedule'});
  const t=book(f,quote(f,'comfort',future));
  f.advance(at(90*86400-3600));assert.equal(f.call('lyft.rides.cancel_preview',{id:t.id}).preview.fee_cents,0);
  f.advance(at(90*86400-3599));assert.equal(f.call('lyft.rides.cancel_preview',{id:t.id}).preview.fee_cents,500);
  drive(f);
  assert.deepEqual(f.data.receipts[0].rider,future.rider);
  assert.equal(f.data.trips[0].history.find(h=>h.status==='arrived').at,future.scheduled_pickup_at);
});
test('A driver cancellation leaves a new order available to prewritten events',()=>{
  const f=fixture(), event={event_id:'prewritten',at:at(90),operation:'lyft.ride.transition',payload:{selector:'current_unfinished',status:'matched',driver_id:f.data.config.driver_id}};
  book(f,quote(f,'standard'));drive(f,'driver-cancellation');
  assert.throws(()=>f.event(event),{code:'no_unfinished_trip'});
  const replacement=book(f,quote(f,'wait_save'));f.event(event);drive(f);
  assert.deepEqual(f.data.receipts.map(r=>r.amount_cents),[0,925]);
  assert.equal(f.data.receipts[1].trip_id,replacement.id);
});
test('Ten isolated city histories, complete directed routing and labelled provisional stops',()=>{
  const counts=[0,0,0,0];
  for (const city of cities()) {
    const seed=citySeed(city.id), {data}=historyPackage(null,city.id);
    assert.equal(data.account_id,'lyft-rider');
    const {queryHistory} = require('../gui/history-query.js');
    assert.equal(queryHistory(data,{search:'TRIP-1'}).total,1);
    assert.equal(queryHistory(data,{search:'receipt-1'}).total,1);
    assert.equal(data.trips.length,336);assert.equal(data.receipts.length,312);
    assert.equal(new Set(data.quotes.map(q=>q.ride_type)).size,6);
    assert.deepEqual(seed.locations,data.locations); assert.deepEqual(seed.routes,data.routes);
    for (const location of seed.locations) assert.doesNotMatch(location.name, /\p{Script=Han}/u);
    if (city.id === 'boston') assert.ok(seed.locations.some(l => l.name === 'Clay Pot Cafe'));
    assert.ok(seed.locations.every(l=>!l.source_bookable&&l.endpoint_status==='provisional'));
    assert.equal(seed.routes.length,seed.locations.length*(seed.locations.length-1));
    [data.locations,data.routes,data.trips,data.receipts].forEach((items,i)=>counts[i]+=items.length);
  }
  assert.deepEqual(counts,[614,37244,3360,3120]);
});

test('All city regions have credited basemaps and complete route graphics',()=>{
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const anchors=require('../data/history/reference-anchors.json').sources;
  const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  for (const city of cities()) {
    const dir=path.join(__dirname,'../gui',city.map_path);
    const seed=citySeed(city.id), map=require(path.join(dir,'topo.json'));
    const source=anchors.find(row=>row.city===city.id);
    const record=require(path.join(dir,'provenance.json'));
    if (city.id === 'chicago') {
      const fixture = require('../fixtures/provenance.json');
      const file = 'locations.access.json';
      const local = path.join(__dirname, '..', fixture.source_directory, file);
      assert.equal(digest(local), fixture.files[file]);
      assert.equal(record.source_hashes[file], fixture.upstream_sha256[file]);
      assert.doesNotMatch(fs.readFileSync(local,'utf8'), /\p{Script=Han}/u);
    }
    assert.equal(map.crs,'EPSG:4326');
    assert.equal(digest(path.join(dir,'topo.jpg')),map.sha256);
    assert.equal(record.snapshot,source.snapshot_utc);
    assert.equal(record.route_count,seed.routes.length);
    const [west,south,east,north]=map.bbox;
    for (const origin of seed.locations) {
      assert.ok(origin.longitude>=west&&origin.longitude<=east&&origin.latitude>=south&&origin.latitude<=north);
      const geometry=JSON.parse(fs.readFileSync(path.join(dir,origin.id+'.json'),'utf8'));
      for (const destination of seed.locations) if(destination.id!==origin.id) {
        assert.ok(typeof geometry[destination.id]==='string'&&geometry[destination.id].length>0);
      }
    }
  }
  const credits=fs.readFileSync(path.join(__dirname,'../gui/credits.txt'),'utf8');
  for(const name of ['standard','comfort','xl','black']){
    assert.ok(credits.includes(digest(path.join(__dirname,'../gui/vehicles',name+'.jpg'))));
  }
});
test('Rescheduling preserves the accepted quote, rider and original deadline through dispatch',()=>{
  const f=fixture(), rider={name:'Nina',phone:'+12025550123'};
  const q=quote(f,'comfort',{scheduled_pickup_at:at(7200),rider,constraints:{arrive_by:at(12200)}});
  const t=book(f,q);
  const edit=seconds=>f.call('lyft.rides.reschedule',{id:t.id,scheduled_pickup_at:at(seconds)}).trip;
  assert.throws(()=>edit(7200),{code:'invalid_schedule'});
  assert.throws(()=>edit(12000),{code:'constraints_unsatisfied'});
  f.advance(at(3600));
  assert.equal(edit(9000).updated_at,at(3600));
  f.advance(at(3700));
  assert.equal(edit(10800).schedule_changes.length,2);
  assert.equal(f.data.quotes[0].scheduled_pickup_at,at(7200));
  assert.equal(f.call('lyft.rides.cancel_preview',{id:t.id}).preview.free_until,at(7200));
  const forged=f.data; forged.trips[0].scheduled_pickup_at=at(9500);
  assert.throws(()=>f.validate(forged),{code:'invalid_seed'});
  f.advance(at(7201));
  assert.throws(()=>edit(11600),{code:'edit_closed'});
  drive(f);
  const r=f.data.receipts[0];
  assert.equal(r.scheduled_pickup_at,at(10800));
  assert.deepEqual(r.rider,rider);
  assert.equal(r.amount_cents,q.fare_cents);
  assert.throws(()=>edit(20000),{code:'edit_closed'});
});
test('Post-payment tips settle once, update history and reject invalid time, amounts and cancellations',()=>{
  const f=fixture(), q=quote(f,'wait_save');
  book(f,q); drive(f);
  const tip=(g,cents)=>g.call('lyft.receipts.tip',{id:g.data.receipts[0].id,tip_cents:cents}).receipt;
  assert.throws(()=>tip(f,1851),{code:'invalid_tip'});
  f.advance(instant(f.ctx.virtual_now,30*86400));
  const r=tip(f,1850);
  assert.equal(r.amount_cents,2775);
  assert.equal(r.fare_breakdown.total_cents,2775);
  assert.equal(f.data.quotes[0].fare_cents,925);
  assert.equal(f.call('lyft.rides.list').charged_cents,2775);
  assert.throws(()=>tip(f,50),{code:'tip_closed'});
  const bad=f.data; bad.receipts[0].tip_cents=1;
  assert.throws(()=>f.validate(bad),{code:'invalid_seed'});
  const g=fixture();book(g,quote(g,'standard'));drive(g);
  g.advance(instant(g.ctx.virtual_now,30*86400+1));
  assert.throws(()=>tip(g,50),{code:'tip_closed'});
  const h=fixture();book(h,quote(h,'xl'));drive(h,'driver-cancellation');
  assert.throws(()=>tip(h,50),{code:'tip_closed'});
});
test('A calendar-month edit moves the ride to the month shown on screen',()=>{
  const f=fixture(), t=book(f,quote(f,'standard',{scheduled_pickup_at:at(7200)}));
  assert.equal(f.call('lyft.rides.list',{month:'2026-12'}).total,1);
  f.call('lyft.rides.reschedule',{id:t.id,scheduled_pickup_at:'2027-01-01T06:00:00Z'});
  assert.equal(f.call('lyft.rides.list',{month:'2026-12'}).total,0);
  assert.equal(f.call('lyft.rides.list',{month:'2027-01'}).total,1);
});

function advanceLeg(f) {
  const action=nextAction({...f.snapshot(),epoch:1},'completed');
  assert.equal(action.name,'env.apply_event');
  f.event(action.args.event);
}
test('Peak and scarcity use city time and do not reprice accepted offers',()=>{
  const f=fixture();
  const normal=quote(f,'standard');
  assert.equal(normal.market.percent,0);
  f.advance('2026-12-08T22:00:00Z');
  const peak=quote(f,'standard');
  assert.equal(peak.market.percent,20);
  assert.equal(peak.fare_cents,Math.round(normal.fare_cents*1.20));
  supply(f,false,'black');
  const busy=quote(f,'standard');
  assert.equal(busy.market.percent,25);
  assert.equal(busy.fare_cents,Math.round(normal.fare_cents*1.25));
  book(f,peak);drive(f);
  assert.equal(f.data.receipts[0].amount_cents,peak.fare_cents);
  assert.equal(quote(f,'standard',{scheduled_pickup_at:'2026-12-12T22:00:00Z'}).market.percent,5);
});
test('Directed stop, movement, destination revision, settlement and rating work in each city',()=>{
  for(const city of cities()) {
    const seed=citySeed(city.id);
    // Keep a complete directed subgraph to exercise each city's real geometry.
    seed.locations=seed.locations.slice(0,6);
    const ids=seed.locations.map(l=>l.id);
    seed.routes=seed.routes.filter(r=>ids.includes(r.origin_id)&&ids.includes(r.destination_id));
    const f=fixture(seed);
    const [origin_id,stop_id,destination_id,newId]=ids;
    const args={origin_id,stop_id,destination_id,ride_type:'comfort'};
    const q=f.call('lyft.quotes.create',args).quote;
    const first=seed.routes.find(r=>r.id===q.leg_ids[0]),second=seed.routes.find(r=>r.id===q.leg_ids[1]);
    assert.equal(first.destination_id,stop_id); assert.equal(second.origin_id,stop_id);
    assert.equal(q.distance_m,Math.round((first.distance_m+second.distance_m)*10)/10);
    assert.equal(q.duration_s,Math.ceil(first.baseline_duration_s)+90+Math.ceil(second.baseline_duration_s));
    assert.throws(()=>f.call('lyft.quotes.create',{...args,stop_id:origin_id}),{code:'route_unavailable'});
    assert.throws(()=>f.call('lyft.quotes.create',{...args,constraints:{max_fare_cents:q.fare_cents}}),{code:'constraints_unsatisfied'});
    const {id}=book(f,q);
    const next={id,destination_id:newId};
    const preview=()=>f.call('lyft.rides.destination_preview',next).preview;
    const tracking=()=>f.call('lyft.view.get').tracking;
    const rate=()=>f.call('lyft.rides.rate',{id,stars:4,feedback:'Smooth turns'});
    assert.throws(preview,{code:'invalid_transition'});
    assert.throws(rate,{code:'rating_closed'});
    advanceLeg(f); const match=tracking();
    advanceLeg(f); assert.ok(tracking().fraction>match.fraction);
    advanceLeg(f); assert.equal(tracking().phase,'waiting');
    advanceLeg(f); const start=f.ctx.virtual_now;
    assert.equal(tracking().phase,'to_stop');
    f.advance(instant(start,q.stop_after_s+5));
    assert.equal(tracking().phase,'at_stop');
    const fromStop=preview();
    assert.equal(fromStop.leg_start_s,q.stop_after_s+90);
    f.advance(instant(start,q.stop_after_s+90+Math.floor(second.baseline_duration_s/2)));
    const before=tracking(),plan=preview();
    assert.equal(before.phase,'to_destination');
    assert.equal(f.data.trips[0].changes,undefined);
    const update=fee=>f.call('lyft.rides.change_destination',{...next,accepted_total_cents:fee});
    assert.throws(()=>update(plan.total_cents+1),{code:'fee_changed'});
    update(plan.total_cents);
    const after=tracking();
    assert.ok(Math.abs(after.latitude-before.latitude)<1e-7 && Math.abs(after.longitude-before.longitude)<1e-7,city.id);
    assert.equal(f.data.quotes[0].destination_id,destination_id);
    const forged=f.data;forged.trips[0].changes[0].fare_cents++;
    assert.throws(()=>f.validate(forged),{code:'invalid_seed'});
    const early=instant(plan.estimated_arrival,-1);
    if(Date.parse(early)>=Date.parse(f.ctx.virtual_now)) assert.throws(()=>f.event({operation:'lyft.ride.transition',event_id:'early',at:early,payload:{trip_id:id,status:'completed'}}),{code:'invalid_event'});
    drive(f);
    assert.equal(tracking(),undefined);
    assert.equal(f.ctx.virtual_now,plan.estimated_arrival);
    assert.throws(preview,{code:'invalid_transition'});
    const settled=f.data.receipts[0];
    assert.equal(settled.destination_id,newId);
    assert.equal(settled.amount_cents,plan.total_cents);
    assert.equal(settled.fare_breakdown.lines.at(-1).code,'stop_wait');
    assert.equal(f.data.trips[0].rating.source,'automatic');
    assert.equal(rate().trip.rating.stars,4);
    assert.throws(rate,{code:'rating_closed'});
    assert.equal(f.call('lyft.receipts.tip',{id:settled.id,tip_cents:300}).receipt.amount_cents,plan.total_cents+300);
    assert.equal(f.call('lyft.rides.list',{search:seed.locations[3].name}).total,1);
  }
});
test('Complete supply exhaustion returns six disabled options and no writable quote',()=>{
  const f=fixture();
  for(const {id} of require('../gui/ride-products.js').products) supply(f,false,id);
  const options=f.call('lyft.rides.options',route).items;
  assert.equal(options.length,6);
  assert.ok(options.every(o=>!o.eligible && o.market.percent===25));
  assert.throws(()=>quote(f,'standard'),{code:'unavailable'});
  assert.equal(f.data.quotes.length,0);
});
test('Direct rides support repeated dropoff changes and reject edits beyond the original budget',()=>{
  const seed=citySeed('chicago');
  const [a,b,c,d]=seed.locations;
  const g=fixture(seed);
  const q=g.call('lyft.quotes.create',{origin_id:a.id,destination_id:b.id}).quote;
  const {id}=book(g,q);
  for(let i=0;i<4;i++) advanceLeg(g);
  for(const dest of [c,d]) {
    g.advance(instant(g.ctx.virtual_now,5));
    const {preview}=g.call('lyft.rides.destination_preview',{id,destination_id:dest.id});
    g.call('lyft.rides.change_destination',{id,destination_id:dest.id,accepted_total_cents:preview.total_cents});
  }
  drive(g);
  assert.equal(g.data.trips[0].changes.length,2);
  assert.equal(g.data.receipts[0].destination_id,d.id);
  assert.equal(g.data.receipts[0].amount_cents,g.data.trips[0].changes.at(-1).total_cents);
  const f=fixture(seed);
  const cheapest=seed.routes.filter(r=>r.origin_id===a.id).sort((x,y)=>x.distance_m-y.distance_m)[0];
  const cheap=f.call('lyft.quotes.create',{origin_id:a.id,destination_id:cheapest.destination_id,constraints:{max_fare_cents:750}}).quote;
  const trip=book(f,cheap);
  for(let i=0;i<4;i++) advanceLeg(f);
  assert.throws(()=>f.call('lyft.rides.destination_preview',{id:trip.id,destination_id:b.id}),{code:'constraints_unsatisfied'});
  assert.equal(f.data.trips[0].changes,undefined);
});
test('History calendars vary by city and a cutoff never reveals a partial chain',()=>{
  const calendars=new Set();
  for(const city of cities()) {
    const {data}=historyPackage(null,city.id);
    const report=require('../src/history.cjs').coverage(data);
    calendars.add(Object.keys(report.dates.by_day).join('/'));
    assert.equal(report.dates.distinct,312);
    assert.ok(new Set(report.months.map(m=>m.active_dates)).size>1);
    assert.ok(report.months.every(m=>m.active_dates>=10 && m.active_dates<=16));
    const last=data.trips[25];
    const selected=historyPackage(last.updated_at,city.id).data;
    assert.equal(selected.trips.length,25);
    assert.equal(selected.quotes.length,25);
    assert.ok(selected.receipts.every(r=>Date.parse(r.created_at)<Date.parse(last.updated_at)));
  }
  assert.equal(calendars.size,cities().length);
});
test('A history cutoff mismatch or missing history bundle cannot resume an existing run',()=>{
  const {checkBaseline}=require('../src/history-package.cjs');
  const {data,bundle,virtual_now}=historyPackage('2026-01-01T00:00:00Z');
  const snapshot={initial_virtual_now:virtual_now,initial_data:data,initial_resources:{bundle}};
  checkBaseline(snapshot,'chicago',virtual_now);
  assert.throws(()=>checkBaseline(snapshot,'chicago','2025-05-01T00:00:00Z'),/cutoff/);
  assert.throws(()=>checkBaseline({...snapshot,initial_resources:{}},'chicago',virtual_now),/baseline/);
  assert.throws(()=>checkBaseline(snapshot,'boston',virtual_now),/baseline/);
  assert.throws(()=>historyPackage('2026-02-30T00:00:00Z'),/valid UTC/);
});
