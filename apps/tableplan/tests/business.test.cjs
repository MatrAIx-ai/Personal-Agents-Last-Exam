'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const plugin=require('../plugin.cjs');
const d=require('../src/domain.cjs');
const seed=require('../fixtures/legacy/minimal.json'),binding=require('../fixtures/binding.json');
function harness() {
 let data=structuredClone(seed),revision=0,seq=0;
 const ctx={virtual_now:'2026-12-02T09:00:00Z',binding};
 const call=(name,args={})=>{const copy=structuredClone(data);const out=plugin.handleTool(ctx,copy,'tableplan.'+name,{expected_version:{epoch:1,revision},request_id:'test-'+(++seq),...args});plugin.validateSeed(ctx,out.data);data=out.data;revision++;return out.result;};
 const event=(operation,payload,at=ctx.virtual_now)=>{const context={...ctx,virtual_now:at};const out=plugin.applyEvent(context,structuredClone(data),{event_id:'event-'+(++seq),at,operation:'tableplan.'+operation,payload});plugin.validateSeed(context,out);data=out;ctx.virtual_now=at;};
 const configuration=(patch={})=>({headcount:10,package_id:'package-1',option_id:'standard',window_id:'lunch-10',address:'100 Broadway',service_area:'Manhattan',instructions:'Please label the trays.',...patch});
 const draft=(patch={},extra={})=>call('draft.save',{title:'Team lunch',configuration:configuration(patch),...extra});
 const quote=(c,order_id)=>call('quotes.create',{candidate_id:c.candidate_id,candidate_revision:c.candidate_revision,...(order_id?{order_id}:{})}).quote;
 const book=()=>{const c=draft(),q=quote(c),o=call('orders.confirm',{quote_id:q.id});return {c,q,...o};};
 return {ctx,call,event,configuration,draft,quote,book,get data(){return data;}};
}
function rejectsUnchanged(h,fn,code){const before=structuredClone(h.data);assert.throws(fn,e=>e.code===code);assert.deepEqual(h.data,before);}
test('private candidates, independently valid quotes, exact price and disclosure',()=>{
 const h=harness(),a=h.draft(),qa=h.quote(a),b=h.draft({package_id:'package-2'},{occasion_id:a.occasion_id}),qb=h.quote(b);
 assert.equal(h.call('quotes.get',{quote_id:qa.id}).validity_reason,null);assert.equal(h.data.orders.length,0);
 assert.equal(qa.amounts.total_cents,21440);
 h.draft({headcount:12},{occasion_id:a.occasion_id,candidate_id:a.candidate_id});
 assert.equal(h.call('quotes.get',{quote_id:qa.id}).validity_reason,'candidate_changed');
 const o=h.call('orders.confirm',{quote_id:qb.id});assert.equal(h.data.orders.length,1);assert.equal(h.data.orders[0].disclosures.length,1);
 assert.deepEqual(h.data.orders[0].disclosures[0].fields,qb.configuration);
 rejectsUnchanged(h,()=>h.call('orders.confirm',{quote_id:qb.id}),'occasion_unavailable');
 assert.equal(o.order_revision,1);
});
test('same order amendment swaps capacity and preserves exact original commitment',()=>{
 const h=harness(),o=h.book(),old=structuredClone(h.data.orders[0].revisions[0]);
 const c=h.draft({headcount:12,instructions:'Only this revised instruction.'},{occasion_id:o.c.occasion_id}),q=h.quote(c,o.order_id);
 assert.equal(d.meals(h.data,'lunch-10'),10);
 h.call('orders.amend',{order_id:o.order_id,quote_id:q.id});
 assert.equal(d.meals(h.data,'lunch-10'),12);assert.deepEqual(h.data.orders[0].revisions[0],old);
 assert.equal(h.data.orders[0].disclosures.length,2);
 rejectsUnchanged(h,()=>h.call('orders.amend',{order_id:o.order_id,quote_id:q.id}),'order_changed');
});
test('capacity is rechecked after quotes, failed amendment leaves allocation intact',()=>{
 const h=harness(),o=h.book();const c=h.draft({headcount:40},{occasion_id:o.c.occasion_id}),q=h.quote(c,o.order_id);
 h.event('catalog_changed',{kind:'capacity_set',window_id:'lunch-10',expected_capacity_revision:1,capacity_meals:20});
 rejectsUnchanged(h,()=>h.call('orders.amend',{order_id:o.order_id,quote_id:q.id}),'insufficient_capacity');assert.equal(d.meals(h.data,'lunch-10'),10);
 rejectsUnchanged(h,()=>h.event('catalog_changed',{kind:'capacity_set',window_id:'lunch-10',expected_capacity_revision:2,capacity_meals:9}),'insufficient_capacity');
});
test('package and terms changes invalidate only relevant quotes, accepted prices frozen',()=>{
 const h=harness(),c=h.draft(),q=h.quote(c);
 h.event('catalog_changed',{kind:'package_replace',package_id:'package-2',expected_package_revision:1,package:structuredClone(seed.packages[1].versions[0].definition)});
 assert.equal(h.call('quotes.get',{quote_id:q.id}).validity_reason,null);
 const p=structuredClone(seed.packages[0].versions[0].definition);p.unit_price_cents=2500;
 h.event('catalog_changed',{kind:'package_replace',package_id:'package-1',expected_package_revision:1,package:p});
 rejectsUnchanged(h,()=>h.call('orders.confirm',{quote_id:q.id}),'package_changed');
 const q2=h.quote(c);h.event('terms_changed',{window_id:'lunch-10',expected_terms_revision:1,booking_cutoff:'2026-12-07T17:00:00Z',change_cutoff:'2026-12-08T17:00:00Z',reason:'Kitchen staffing changed.'});
 rejectsUnchanged(h,()=>h.call('orders.confirm',{quote_id:q2.id}),'terms_changed');
});
test('booking and amendment deadlines differ; equality is closed',()=>{
 const h=harness(),o=h.book();h.ctx.virtual_now='2026-12-08T17:00:00Z';
 const c=h.draft({headcount:11},{occasion_id:o.c.occasion_id});const q=h.quote(c,o.order_id);h.call('orders.amend',{order_id:o.order_id,quote_id:q.id});
 const late=h.draft();rejectsUnchanged(h,()=>h.quote(late),'cutoff_closed');
 h.ctx.virtual_now='2026-12-09T17:00:00Z';rejectsUnchanged(h,()=>h.call('orders.cancel',{order_id:o.order_id}),'change_cutoff_closed');
});
test('cancellation permits rebooking, preparation locks forever after terms extension',()=>{
 const h=harness(),o=h.book();h.call('orders.cancel',{order_id:o.order_id});assert.equal(d.meals(h.data,'lunch-10'),0);rejectsUnchanged(h,()=>h.call('orders.confirm',{quote_id:o.q.id}),'rebooking_requires_new_quote');
 const c=h.draft({headcount:8},{occasion_id:o.c.occasion_id}),q=h.quote(c),o2=h.call('orders.confirm',{quote_id:q.id});
 h.event('fulfillment_changed',{order_id:o2.order_id,expected_order_revision:1,expected_fulfillment_revision:0,kind:'status',status:'preparing'},'2026-12-09T17:00:00Z');
 h.event('terms_changed',{window_id:'lunch-10',expected_terms_revision:1,booking_cutoff:'2026-12-09T18:00:00Z',change_cutoff:'2026-12-09T19:00:00Z',reason:'Extended booking.'});
 rejectsUnchanged(h,()=>h.call('orders.cancel',{order_id:o2.order_id}),'order_locked');
});
test('invoice reconciles exact final revision and delivery; identical duplicates are no-op',()=>{
 const h=harness(),o=h.book();assert.equal(h.call('invoices.get',{order_id:o.order_id}).invoice_status,'pending');
 let f=0;for(const status of ['preparing','dispatched','delivered'])h.event('fulfillment_changed',{order_id:o.order_id,expected_order_revision:1,expected_fulfillment_revision:f++,kind:'status',status,...(status==='delivered'?{delivery_id:'delivery-1'}:{})},'2026-12-10T17:30:00Z');
 const invoice={invoice_id:'invoice-1',order_id:o.order_id,order_revision:1,delivery_id:'delivery-1',...o.q.amounts};
 rejectsUnchanged(h,()=>h.event('invoice_issued',{...invoice,headcount:11}),'invoice_mismatch');
 h.event('invoice_issued',invoice);const before=structuredClone(h.data);h.event('invoice_issued',invoice);assert.deepEqual(h.data,before);
 rejectsUnchanged(h,()=>h.event('invoice_issued',{...invoice,invoice_id:'invoice-2'}),'invoice_conflict');
 rejectsUnchanged(h,()=>h.draft({}, {occasion_id:o.c.occasion_id}),'occasion_complete');
});
test('unknown dietary declarations stay unknown; drafts cannot alter disclosures',()=>{
 const h=harness(),c=h.draft({package_id:'package-4',instructions:'Do not disclose my diagnosis.'}),q=h.quote(c);
 assert.equal(q.package_snapshot.declaration_status,'unknown');assert.equal(h.data.orders.length,0);
 h.call('orders.confirm',{quote_id:q.id});h.draft({instructions:'Public request only.'},{occasion_id:c.occasion_id,candidate_id:c.candidate_id});
 assert.equal(h.data.orders[0].disclosures[0].fields.instructions,'Do not disclose my diagnosis.');
 rejectsUnchanged(h,()=>h.draft({address:'Another building'},{occasion_id:c.occasion_id}),'location_locked');
});
test('integer tax rounds half up once',()=>{
 const p={revision:1,definition:{unit_price_cents:1001,options:[{id:'standard',surcharge_cents:0}]}},t={definition:{tax_rate_bps:1250,delivery_fee_cents:2000}};
 assert.equal(d.amounts({headcount:4,package_id:'p',option_id:'standard'},p,t).tax_cents,501);
});
test('seed validation rejects foreign accounts and forged financial history',()=>{
 const h=harness();h.book();const data=structuredClone(h.data);data.orders[0].account_id='another';assert.throws(()=>plugin.validateSeed(h.ctx,data));
 const forged=structuredClone(h.data);forged.orders[0].revisions[0].amounts.total_cents=0;assert.throws(()=>plugin.validateSeed(h.ctx,forged));
});
module.exports={harness};
test('expired quote, premature preparation and out-of-order delivery leave business state intact',()=>{
 const h=harness(),c=h.draft(),q=h.quote(c);h.ctx.virtual_now='2026-12-02T09:30:00Z';
 rejectsUnchanged(h,()=>h.call('orders.confirm',{quote_id:q.id}),'quote_expired');
 const fresh=h.quote(c),o=h.call('orders.confirm',{quote_id:fresh.id});
 rejectsUnchanged(h,()=>h.event('fulfillment_changed',{order_id:o.order_id,expected_order_revision:1,expected_fulfillment_revision:0,kind:'status',status:'preparing'}),'cutoff_open');
 rejectsUnchanged(h,()=>h.event('fulfillment_changed',{order_id:o.order_id,expected_order_revision:1,expected_fulfillment_revision:0,kind:'status',status:'delivered',delivery_id:'early'}),'invalid_transition');
});
test('two quoted bookings compete at commit, without overbooking',()=>{
 const h=harness();h.event('catalog_changed',{kind:'capacity_set',window_id:'lunch-10',expected_capacity_revision:1,capacity_meals:15});
 const a=h.quote(h.draft()),b=h.quote(h.draft());h.call('orders.confirm',{quote_id:a.id});
 rejectsUnchanged(h,()=>h.call('orders.confirm',{quote_id:b.id}),'insufficient_capacity');assert.equal(d.meals(h.data,'lunch-10'),10);
});
test('cancellation preserves prices, clears current liability and ends invoice eligibility',()=>{
 const h=harness(),{order_id}=h.book();
 const view=()=>h.call('orders.get',{order_id}).order;
 const original=view();
 assert.equal(original.remaining_obligation_cents,original.revisions.at(-1).amounts.total_cents);
 assert.equal(h.call('invoices.get',{order_id}).invoice_status,'pending');
 h.call('orders.cancel',{order_id});
 assert.deepEqual(view().revisions,original.revisions);
 assert.equal(view().remaining_obligation_cents,0);
 assert.deepEqual(h.call('orders.list').items,[view()]);
 assert.deepEqual(h.call('invoices.get',{order_id}),{invoice_status:'not_applicable',invoice:null});
});
