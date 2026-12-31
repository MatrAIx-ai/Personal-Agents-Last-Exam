'use strict';
// One purchase from search to refund, with the store's own steps arriving as events.
const assert=require('node:assert/strict'),{fixture}=require('../tests/harness.cjs');
const f=fixture(),before=f.data,call=(n,a)=>f.call('lifedepot.'+n,a);
const hinge=call('search',{query:'35 mm hinge full overlay'}).items[0];
call('cart.add',{sku:hinge.sku,qty:2,fulfillment:'pickup',store_id:'S-03'});
const {preview}=call('checkout.preview',{}),{order_id}=call('checkout.place',{preview_id:preview.preview_id});
const selector={account_id:'ld-acct-okafor',sku:hinge.sku,latest_open:true},event=(n,at,payload)=>f.event({event_id:'demo-'+n,at,operation:'lifedepot.'+n,payload});
event('order.ready','2026-11-18T11:05:00-08:00',{selector});
event('order.picked_up','2026-11-19T14:00:00-08:00',{selector});
const {return_id}=call('returns.start',{order_id,line_id:preview.lines[0].line_id,reason:'not_needed',refund_method:'original_payment',dropoff_store:'S-03'});
event('return.received','2026-11-21T09:00:00-08:00',{selector,store_id:'S-03'});
event('return.inspected','2026-11-21T09:30:00-08:00',{selector,outcome:'approved'});
f.event({...require('./scenario.json'),at:'2026-11-22T09:00:00-08:00'});
const after=f.data,done=after.returns.find(x=>x.return_id===return_id);
assert.notDeepEqual(after,before);assert.equal(done.status,'refunded');assert.equal(done.refund_cents,2652);
console.log(JSON.stringify({app:'lifedepot',order_id,return_id,refund_cents:done.refund_cents,notifications:after.notifications.map(n=>n.title)},null,2));
