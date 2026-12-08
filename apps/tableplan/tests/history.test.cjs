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
