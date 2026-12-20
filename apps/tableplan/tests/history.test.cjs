'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {generate}=require('../scripts/generate-history.cjs'),plugin=require('../plugin.cjs');
test('history selection excludes boundary/future records and stages only Infra continuation',()=>{
 for(const cutoff of ['2025-01-01T14:00:00Z','2025-01-01T14:00:01Z','2025-01-03T14:00:00Z','2025-01-04T17:00:00Z','2025-01-04T18:20:00Z','2025-01-04T18:50:00Z']){
  const result=generate(1,cutoff),{data,binding,staged_events,expected_after_events}=result;
  for(const record of plugin.records(data))assert(Date.parse(record.created_at)<Date.parse(cutoff));
  for(const order of data.orders){for(const f of order.fulfillment)assert(Date.parse(f.at)<Date.parse(cutoff));for(const r of order.revisions)assert(Date.parse(r.at)<Date.parse(cutoff));}
  assert(staged_events.every(e=>Date.parse(e.at)>=Date.parse(cutoff)));assert(data.occasions.length<=1);
  let replay=structuredClone(data);for(const event of staged_events){const ctx={binding,virtual_now:event.at};replay=plugin.applyEvent(ctx,replay,event);plugin.validateSeed(ctx,replay);}
  assert.deepEqual(replay,expected_after_events);
 }
});
test('public observations respect collection boundaries and local references',()=>{
 const stamp=require('../data/catalogue.json').menus[0].observed_at;
 assert.equal(generate(1,stamp).data.observations.menus.length,0);
 const {data,binding,virtual_now}=generate(1,new Date(Date.parse(stamp)+1).toISOString());
 assert.equal(data.observations.menus.length,2);
 const item=data.observations.items[0];
 item.menu='missing';
 assert.throws(()=>plugin.validateSeed({binding,virtual_now},data),/Unknown menu/);
});
test('task export has all observed site/category rows while customer orders remain isolated',()=>{
 const catalogue=require('../data/catalogue.json');
 for(const account of [1,12]){
  const {data}=generate(account);
  assert.deepEqual(data.observations,catalogue);
  assert(data.orders.every(o=>o.account_id==='tableplan-customer-'+account));
  assert.equal(data.orders.length,8);
 }
});
test('service offers follow the local task date through both DST changes',()=>{
 const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});
 for(const cutoff of ['2025-01-01T05:00:00.001Z','2025-01-01T14:00:01Z','2026-03-07T23:00:00Z','2026-10-31T23:00:00Z']){
  const {data,expected_after_events}=generate(1,cutoff);
  const offers=data.windows.filter(w=>w.id.startsWith('service-'));
  assert(offers.length>=8);
  for(const w of offers){
   const t=w.terms[0];
   assert(Date.parse(t.at)<Date.parse(cutoff)&&Date.parse(t.definition.booking_cutoff)>Date.parse(cutoff));
   assert.equal(zone.format(new Date(w.start)),w.id.slice(-2));
   assert(!data.windows.some(x=>x!==w&&x.start<w.end&&x.end>w.start));
   assert.deepEqual(expected_after_events.windows.find(x=>x.id===w.id),w);
  }
 }
});
test('reproducible customer histories vary initial choices independently of amendments',()=>{
 for(let customer=1;customer<=12;customer++){
  const {data}=generate(customer);
  assert.deepEqual(data,generate(customer).data);
  const visits=data.orders.map(o=>o.revisions[0].configuration);
  const distinct=k=>new Set(visits.map(v=>v[k])).size;
  assert(distinct('package_id')>=4&&distinct('option_id')===2&&distinct('headcount')>=4);
  assert(data.orders.some(o=>o.revisions.length>1)&&data.orders.some(o=>o.revisions.length===1));
  assert(new Set(data.orders.map(o=>o.revisions[0].at.slice(8,10))).size>=3);
 }
});
