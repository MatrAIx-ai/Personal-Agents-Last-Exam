'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const {generateHistory, selectHistory, coverage, localInstant, config, bundleFor} = require('../src/history.cjs');
const {validateSeed} = require('../src/model.cjs');
const {compile} = require('./schema-validator.cjs');
const {queryHistory} = require('../gui/history-query.js');
const {nextAction} = require('../scripts/demo-driver.cjs');
const {handleTool} = require('../src/operations.cjs');
const data = generateHistory(), binding = require('../fixtures/binding.json');
const ctx = {binding, role:'infra', virtual_now:config.default_as_of};
const valid = compile(require('../schemas/seed.schema.json'),path.resolve(__dirname,'../schemas'));
test('fixed seed reproduces linked history with 24 populated months and all outcomes', () => {
  assert.deepEqual(generateHistory(), data); assert.notDeepEqual(generateHistory(42).trips, data.trips);
  assert.ok(valid(data)); validateSeed(ctx,data);
  const report = coverage(data); assert.equal(report.months.length,24);
  for (const month of report.months) {
    assert.ok(month.trips>=11 && month.trips<=18); assert.ok(month.completed>0);
    assert.equal(month.free_cancellations,1); assert.equal(month.paid_cancellations,1); assert.equal(month.unavailable,1);
    assert.equal(month.real_trip_records,0); assert.equal(month.synthetic_trip_records,month.trips);
  }
  for (const key of ['quotes','trips','receipts']) assert.ok(data[key].every(x=>x.provenance.kind==='synthetic'));
  for (const trip of data.trips.filter(t=>t.status==='unavailable')) {
    assert.equal(trip.receipt_id,null);
    const next = data.trips[data.trips.indexOf(trip)+1]; assert.equal(next.status,'completed');
    const q = data.quotes.find(q=>q.id===trip.quote_id), retry = data.quotes.find(q=>q.id===next.quote_id);
    assert.equal(q.origin_id,retry.origin_id); assert.equal(q.destination_id,retry.destination_id);
  }
  const bundle = bundleFor(data,config.default_as_of);
  assert.equal(bundle.dataset.expected_counts.records,report.totals.records);
  assert.equal(bundle.dataset.sources[0].kind,'synthetic'); assert.equal(bundle.dataset.review.status,'pending');
});
test('Chicago dates respect summer/winter offsets and cutoff excludes partial or future chains', () => {
  assert.equal(localInstant(2025,1,15,8,0),'2025-01-15T14:00:00.000Z');
  assert.equal(localInstant(2025,7,15,8,0),'2025-07-15T13:00:00.000Z');
  for (const asOf of ['2025-01-01T06:00:00.000Z','2026-01-01T06:00:00.000Z',data.trips[0].updated_at,config.default_as_of]) {
    const selected = selectHistory(data,asOf); assert.ok(valid(selected)); validateSeed({...ctx,virtual_now:asOf},selected);
    assert.ok(selected.trips.every(t=>Date.parse(t.updated_at)<Date.parse(asOf)));
    assert.equal(selected.quotes.length,selected.trips.length);
    assert.ok(selected.receipts.every(r=>selected.trips.some(t=>t.id===r.trip_id)));
    if(asOf===data.trips[0].updated_at) assert.equal(selected.trips.length,0);
  }
  assert.equal(selectHistory(data,'2025-01-01T06:00:00Z').trips.length,0);
  assert.throws(()=>selectHistory(data,'2026-02-30T12:00:00Z'));
  assert.throws(()=>selectHistory(data,'2026-01-01'));
  assert.throws(()=>validateSeed({...ctx,virtual_now:'2026-01-01T06:00:00Z'},data),e=>e.code==='invalid_seed');
});
test('query filters, ordering, pagination, totals and Chicago month boundaries agree', () => {
  const october = queryHistory(data,{month:'2025-10',status:'completed',order:'newest',limit:3});
  const full = queryHistory(data,{month:'2025-10',status:'completed',order:'newest'});
  assert.deepEqual(october.items,full.items.slice(0,3)); assert.equal(october.total,full.total);
  assert.equal(october.charged_cents,full.items.reduce((sum,t)=>sum+data.receipts.find(r=>r.id===t.receipt_id).amount_cents,0));
  assert.deepEqual(queryHistory(data,{month:'2025-10',status:'completed',order:'newest',offset:3,limit:3}).items,full.items.slice(3,6));
  assert.ok(full.items.every((t,i)=>!i||t.created_at<=full.items[i-1].created_at));
  const trip=full.items[0]; assert.equal(queryHistory(data,{search:trip.receipt_id}).items[0].id,trip.id);
  assert.ok(queryHistory(data,{search:'Museum'}).total>0); assert.equal(queryHistory(data,{search:'not-a-real-place-987'}).total,0);
  const sample=structuredClone(data); sample.trips=[{...data.trips[0],created_at:'2026-01-01T05:30:00Z'}];
  assert.equal(queryHistory(sample,{month:'2025-12'}).total,1); assert.equal(queryHistory(sample,{month:'2026-01'}).total,0);
});
test('history import rejects broken links, duplicate settlements, altered fares and timestamps', () => {
  for(const change of [d=>{d.receipts[0].amount_cents++},d=>{d.trips[0].quote_id='missing'},d=>{d.receipts.push({...d.receipts[0],id:'duplicate-receipt'})},d=>{d.quotes[0].fare_breakdown.total_cents++},d=>{d.trips[0].history[0].at='2028-01-01T00:00:00Z'}]) {
    const broken=structuredClone(data);change(broken);assert.throws(()=>validateSeed(ctx,broken));
  }
});
test('new rides avoid historical IDs and unavailable demo targets the first live ride',()=>{
  const copy=structuredClone(data),q=handleTool(ctx,copy,'uber.quotes.create',{origin_id:copy.locations[0].id,destination_id:copy.locations[1].id}).result.quote;
  const trip=handleTool(ctx,copy,'uber.rides.request',{quote_id:q.id}).result.trip;
  assert.ok(!data.trips.some(t=>t.id===trip.id));assert.ok(!data.quotes.some(x=>x.id===q.id));
  const action=nextAction({data:copy,virtual_now:ctx.virtual_now,epoch:1},'unavailable-retry');
  assert.equal(action.args.event.operation,'uber.supply.set');assert.equal(action.args.event.payload.available,false);
});
