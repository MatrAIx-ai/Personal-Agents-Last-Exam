'use strict';
// Portable domain walkthrough; real MCP verification is a separate test.
const plugin=require('../plugin.cjs'),assert=require('node:assert/strict');
let data=structuredClone(require('../fixtures/minimal.json')),revision=0;
const ctx={virtual_now:'2026-12-02T09:00:00Z',binding:require('../fixtures/binding.json')};
function call(name,args){const out=plugin.handleTool(ctx,structuredClone(data),'tableplan.'+name,{...args,expected_version:{epoch:1,revision},request_id:'example-'+revision});plugin.validateSeed(ctx,out.data);data=out.data;revision++;return out.result;}
const c=call('draft.save',{title:'Team gathering',configuration:{headcount:10,package_id:'package-1',option_id:'standard',window_id:'lunch-10',address:'100 Broadway',service_area:'Manhattan',instructions:'Label trays.'}});
const q=call('quotes.create',{candidate_id:c.candidate_id,candidate_revision:1});
const order=call('orders.confirm',{quote_id:q.quote.id});
assert.equal(data.orders.length,1);assert.equal(data.orders[0].disclosures.length,1);
console.log(JSON.stringify({kind:'app-only-example',order},null,2));
