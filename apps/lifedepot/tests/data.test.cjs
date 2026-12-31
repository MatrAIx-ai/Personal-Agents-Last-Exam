'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{simulate}=require('../scripts/simulate.cjs'),home=require('../scripts/households/okafor.cjs');
// The purchase below is made at 14:37 on 2026-05-09 (New York time).
const has=until=>simulate(home,until).data.orders.some(o=>o.order_id==='LD-O-0734');
test('history before a cut-off excludes a record at exactly that time',()=>{
  assert.equal(has('2026-05-09T14:36:59-04:00'),false);assert.equal(has('2026-05-09T14:37:00-04:00'),false);assert.equal(has('2026-05-09T14:37:01-04:00'),true);
  assert.equal(has('2026-05-09T13:37:01-05:00'),true,'time zones are compared as instants');
});
test('an order placed before the cut-off is shown in its state at the cut-off',()=>{
  const o=simulate(home,'2026-05-09T15:00:00-04:00').data.orders.find(x=>x.order_id==='LD-O-0734');assert.deepEqual([o.lines[0].status,o.lines[0].completed_at],['placed',null]);
});
test('the same inputs give the same data',()=>assert.deepEqual(simulate(home,'2025-07-01T00:00:00-04:00'),simulate(home,'2025-07-01T00:00:00-04:00')));
