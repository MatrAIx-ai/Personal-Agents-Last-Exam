'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,committed}=require('./harness.cjs');
const {slice}=require('../scripts/report-history.cjs');
const directory=require('../fixtures/public-directory.json');
const observed=require('../fixtures/observed-times.json');
const original=require('../fixtures/evaluation.json');

test('earlier clocks preserve published restaurant identities and label dated facts without showing later reviews',t=>{
  const f=setup(t,{real:true});
  const june='2026-06-15T12:00:00-07:00';
  const data=slice(structuredClone(original),june);
  const load=f.load(data,june);
  assert.equal(load.status,'ready',load.message);
  const read=f.call('agent','tablewise.workspace.get');
  assert.equal(read.now,june);
  assert.deepEqual(read.workspace.grants,[]);
  assert.equal(read.workspace.venues.length,directory.length);
  for(const v of read.workspace.venues){
    const source=directory.find(item=>item.name===v.name);
    assert.ok(source);
    assert.equal(v.listing.basis,'filled');
    for(const key of ['url','lat','lon','address','phone','stars','count','band','booked','menu','experiences'])
      assert.deepEqual(v.listing[key],source[key]);
    assert.deepEqual(v.listing.reviews,[]);
    assert.equal(v.listing.rating_snapshot,undefined);
  }
  const javier=day=>slice(structuredClone(original),day+'T18:00:00-08:00').venues.find(v=>v.name==="Javier's DTLA").listing;
  assert.equal(javier('2026-12-07').rating_snapshot,undefined);
  assert.equal(javier('2026-12-08').rating_snapshot.count,632);
  assert.equal(javier('2026-12-17').basis,'real');
});

test('each captured time is attached to the correct branch and restricted to the captured party size',t=>{
  const f=setup(t,{real:true});
  const data=f.call('agent','tablewise.workspace.get').workspace;
  const expected=observed.cards.filter(c=>c.profile_name).flatMap(c=>c.times.map(time=>c.profile_name+' '+time));
  const seen=data.slots.filter(slot=>slot.source_page_sha256).map(slot=>{
    const v=data.venues.find(v=>v.id===slot.venue_id);
    assert.equal(slot.source_page_sha256,observed.page_sha256);
    assert.equal(slot.starts_at.slice(0,10),observed.date);
    assert.deepEqual(slot.party_sizes,[2]);
    return v.name+' '+slot.starts_at.slice(11,16);
  });
  assert.deepEqual(seen.sort(),expected.sort());
  for(const party_size of [2,4,8]){
    const {slots}=f.call('agent','tablewise.availability.get',{date:observed.date,party_size});
    assert.equal(slots.filter(s=>s.status==='open').length,party_size===2?expected.length:0);
  }
});

test('downloaded menus include the last priced dish, even for the longest menu',t=>{
  const f=setup(t,{real:true});
  for(const v of f.state.data.venues.filter(v=>v.listing.menu?.length)){
    const output=f.call('agent','tablewise.venues.document',{id:v.id});
    assert.equal(output.status,'ok',output.message);
    const text=Buffer.from(output.file.base64,'base64').toString('utf8');
    for(const dish of v.listing.menu)assert.ok(text.includes(dish.name+'   USD '+(dish.price_cents/100).toFixed(2)));
  }
});

test('an experience with its own headcount limits can exceed the standard search selector',t=>{
  const f=setup(t,{real:true}),slot=f.state.data.slots.find(s=>s.experience?.min_party===12&&s.experience.max_party===40);
  assert.ok(slot);
  const hold=party_size=>f.write('holds.create',{slot_id:slot.id,party_size,grant_id:'grant-1'});
  assert.equal(hold(11).status,'invalid_party');
  assert.equal(hold(41).status,'invalid_party');
  assert.equal(committed(hold(24)).hold.party_size,24);
});
