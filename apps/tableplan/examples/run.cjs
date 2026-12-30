'use strict';
// Portable domain walkthrough; real MCP verification is a separate test.
const plugin=require('../plugin.cjs'),assert=require('node:assert/strict');
let data=structuredClone(require('../fixtures/minimal.json')),revision=0;
const ctx={virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
function call(name,args){const out=plugin.handleTool(ctx,structuredClone(data),'tableplan.'+name,{...args,expected_version:{epoch:1,revision},request_id:'example-'+revision});plugin.validateSeed(ctx,out.data);data=out.data;revision++;return out.result;}
const delivery={street:'10 Example Lane',city:'London',postcode:'EC2M 1JJ',country:'United Kingdom'};
const checkout={delivery,billing:delivery,contact:'Maya Chen',telephone:data.profile.telephone,mobile:'',
 building:'',room:'',delivery_instructions:'',po_number:''};
const configuration={headcount:10,package_id:'market',option_id:'standard',window_id:data.windows[0].id,
 address:delivery.street,postcode:delivery.postcode,service_area:'London',instructions:'Label trays.',checkout,
 basket:[{item_id:'i33850',quantity:10}]};
const c=call('draft.save',{title:'Team gathering',configuration});
const q=call('quotes.create',{candidate_id:c.candidate_id,candidate_revision:1});
const order=call('orders.confirm',{quote_id:q.quote.id,accepted_terms:true});
assert.equal(order.currency,'USD');assert.equal(order.total_cents,8040);
assert.equal(data.orders.length,1);assert.equal(data.orders[0].disclosures.length,1);
console.log(JSON.stringify({kind:'app-only-example',order},null,2));
