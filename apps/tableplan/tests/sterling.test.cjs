'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sterlingSeed,cutoff}=require('../scripts/sterling-seed.cjs');
const {priceBasket,londonSlot,postcode}=require('../gui/public/basket.js');
const plugin=require('../plugin.cjs');
const line=(item_id,quantity=1)=>({item_id,quantity});
function setup(){
 const {data,...ctx}=sterlingSeed();
 let revision=0;
 const call=(tool,args={})=>{
  const payload={...args,expected_version:{epoch:1,revision},request_id:'basket-'+(++revision)};
  const result=plugin.handleTool(ctx,data,'tableplan.'+tool,payload).result;
  plugin.validateSeed(ctx,data);
  return result;
 };
 const event=(name,payload,at=ctx.virtual_now)=>{
  ctx.virtual_now=at;
  plugin.applyEvent(ctx,data,{event_id:'event-'+(++revision),at,operation:'tableplan.'+name,payload});
  plugin.validateSeed(ctx,data);
 };
 const delivery={street:'12 Example Lane',city:'London',postcode:'E14 0AA',country:'United Kingdom'};
 const checkout={delivery,billing:{...delivery,street:'8 Sample Court'},contact:'Avery Stone',telephone:'020 7946 0123',mobile:'',
  building:'',room:'',delivery_instructions:'Use the side entrance.',po_number:'GARDEN-26'};
 const config={checkout,address:'12 Example Lane',instructions:'',postcode:'E14 0AA',headcount:4,service_area:'London',
  package_id:'market',option_id:'standard',window_id:'slot-2026-06-09-720',basket:[line('wrap',5)]};
 const draft=(overrides={},extra={})=>call('draft.save',{title:'Orchard meeting',configuration:{...config,...overrides},...extra});
 const quote=({candidate_id,candidate_revision})=>call('quotes.create',{candidate_id,candidate_revision}).quote;
 const commit=q=>call('orders.confirm',{quote_id:q.id,accepted_terms:true});
 return {data,ctx,config,call,event,draft,quote,commit,shop:data.packages[0].versions[0].definition.shop};
}
test('VAT is rounded once per product, independent of line splitting and guest count',()=>{
 const h=setup();
 const split=priceBasket(h.shop,[line('tea'),line('tea')],120);
 assert.equal(split.tax,107);
 assert.equal(split.tax,priceBasket(h.shop,[line('tea',2)]).tax);
 assert.equal(split.total,761);
 assert.deepEqual(split.items.map(r=>r.vat_cents),[53,54]);
 assert.equal(h.quote(h.draft({headcount:18})).amounts.total_cents,3500);
 assert.throws(()=>priceBasket(h.shop,Array.from({length:51},()=>line('tea'))),{code:'invalid_basket'});
});
test('below-minimum private basket saves but cannot be quoted even if VAT crosses $35',()=>{
 const h=setup();
 const saved=h.draft({basket:[line('wrap',4),line('lime',3)]});
 assert.throws(()=>h.quote(saved),{code:'below_minimum'});
 assert.equal(h.data.quotes.length,0);
 const q=h.quote(h.draft());
 assert.equal(q.amounts.currency,'USD');
 assert.equal(q.amounts.subtotal_cents,3500);
 assert.equal(q.amounts.tax_cents,0);
 assert.equal(h.commit(q).total_cents,3500);
});
test('server enforces London area, time band, quantity and item constraints',()=>{
 const h=setup();
 assert.equal(postcode(' ec2m0aa '),'EC2M 0AA');
 for(const [patch,code] of [
  [{postcode:'E140 0AA'},'unsupported_area'],[{postcode:'EC2M'},'unsupported_area'],
  [{basket:[line('tray',2)],postcode:'EC2M 0AA'},'unavailable'],
  [{basket:[line('oats',10)]},'unavailable'],[{window_id:'slot-2026-06-09-480'},'unavailable'],
  [{basket:[]},'invalid_basket'],[{basket:[line('unknown')]},'invalid_item'],
  [{basket:[line('lime',0)]},'invalid_quantity'],[{basket:[line('tea',99),line('tea',2)]},'invalid_quantity']
 ])assert.throws(()=>h.draft(patch),{code});
 assert.equal(h.data.occasions.length,0);
 const q=h.quote(h.draft({window_id:'slot-2026-06-09-480',basket:[line('oats',9)]}));
 assert.equal(q.amounts.total_cents,3825);
});
test('local calendar excludes weekends and closes exactly at 16:00 London on the previous date',()=>{
 const h=setup();
 assert.equal(h.data.windows.length,72);
 assert(h.data.windows.every(w=>londonSlot(w.start).available));
 assert.equal(londonSlot('2026-06-13T08:00:00Z').available,false);
 assert.equal(londonSlot('2026-06-09T12:30:00Z').available,true);
 assert.equal(londonSlot('2026-06-09T13:00:00Z').available,false);
 assert.equal(cutoff('2026-03-30'),'2026-03-29T15:00:00.000Z');
 assert.equal(cutoff('2026-10-26'),'2026-10-25T16:00:00.000Z');
 h.ctx.virtual_now='2026-06-08T14:59:59Z';
 const candidate=h.draft(),q=h.quote(candidate);
 assert.equal(q.expires_at,'2026-06-08T15:00:00.000Z');
 h.ctx.virtual_now=q.expires_at;
 assert.throws(()=>h.commit(q),{code:'quote_expired'});
 assert.throws(()=>h.quote(candidate),{code:'cutoff_closed'});
 assert.equal(h.call('catalog.get',{window_id:h.config.window_id}).windows[0].booking_open,false);
});
test('basket revisions invalidate stale quotes, capacity uses guests and amendments cannot move postcode',()=>{
 const h=setup(),c=h.draft({headcount:37}),stale=h.quote(c);
 const next=h.draft({headcount:37,basket:[line('wrap',6)]},{occasion_id:c.occasion_id,candidate_id:c.candidate_id});
 assert.throws(()=>h.commit(stale),{code:'candidate_changed'});
 h.commit(h.quote(next));
 assert.throws(()=>h.draft({postcode:'EC2M 0AA',checkout:undefined},{occasion_id:c.occasion_id}),{code:'location_locked'});
 const second=h.quote(h.draft());
 assert.throws(()=>h.commit(second),{code:'insufficient_capacity'});
 assert.equal(h.call('catalog.get',{window_id:h.config.window_id}).windows[0].remaining_meals,3);
});
test('mixed VAT, saved item amounts and currency reconcile through delivery and invoice retries',()=>{
 const h=setup(),q=h.quote(h.draft({checkout:{...h.config.checkout,voucher:'ORCHARD5'},basket:[line('wrap',5),line('lime',2)]}));
 const {order_id}=h.commit(q);
 const bad=structuredClone(h.data);
 bad.quotes[0].amounts.lines[1].vat_cents=0;
 assert.throws(()=>plugin.validateSeed(h.ctx,bad),/pricing mismatch/);
 for(const [i,status] of ['preparing','dispatched','delivered'].entries()){
  h.event('fulfillment_changed',{kind:'status',status,order_id,expected_order_revision:1,expected_fulfillment_revision:i,
   ...(i===2?{delivery_id:'delivery-test'}:{})},'2026-06-09T'+['09','10','11'][i]+':00:00Z');
 }
 const payload={invoice_id:'invoice-test',order_id,delivery_id:'delivery-test',order_revision:1,...q.amounts};
 assert.throws(()=>h.event('invoice_issued',{...payload,credit_cents:0}),{code:'invoice_mismatch'});
 assert.throws(()=>h.event('invoice_issued',{...payload,lines:[]}),{code:'invoice_mismatch'});
 h.event('invoice_issued',payload);h.event('invoice_issued',structuredClone(payload));
 assert.equal(h.data.invoices.length,1);
 assert.deepEqual(h.call('invoices.get',{order_id}).invoice.contents,payload);
});
test('catalogue updates invalidate quotes and retired products cannot be booked from a saved basket',()=>{
 const h=setup(),saved=h.draft(),q=h.quote(saved);
 const changed=structuredClone(q.package_snapshot);
 changed.shop.products=changed.shop.products.filter(p=>p.id!=='wrap');
 h.event('catalog_changed',{kind:'package_replace',package_id:'market',expected_package_revision:1,package:changed});
 assert.throws(()=>h.commit(q),{code:'package_changed'});
 assert.throws(()=>h.quote(saved),{code:'invalid_item'});
 assert.equal(h.call('quotes.get',{quote_id:q.id}).quote.amounts.subtotal_cents,3500);
});
test('saved addresses are private copies and edits cannot rewrite quoted or disclosed details',()=>{
 const h=setup(),detail=h.config.checkout;
 const {addresses:[entry]}=h.call('addresses.update',{operation:'add',address:detail.delivery});
 const q=h.quote(h.draft());
 entry.address.street='24 Test Avenue';
 assert.deepEqual(h.call('addresses.list').addresses[0].address,detail.delivery);
 h.call('addresses.update',{operation:'edit',address_id:entry.id,address:entry.address});
 assert.deepEqual(h.call('addresses.list').addresses,[entry]);
 h.commit(q);
 h.call('addresses.update',{operation:'remove',address_id:entry.id});
 assert.deepEqual(h.call('addresses.list').addresses,[]);
 const order=h.data.orders[0];
 assert.equal(order.ordered_by,'Maya Chen');
 assert.deepEqual(order.disclosures[0].fields.checkout,detail);
 assert.deepEqual(order.revisions[0].configuration.checkout,detail);
 assert.throws(()=>h.call('addresses.update',{operation:'edit',address_id:entry.id,address:detail.delivery}),{code:'not_found'});
});
test('checkout rejects mismatched delivery, malformed contacts and multiline PO before saving',()=>{
 const h=setup(),detail=h.config.checkout;
 for(const [patch,code] of [
  [{delivery:{...detail.delivery,postcode:'EC2M 0AA'}},'invalid_address'],
  [{billing:{...detail.billing,city:' '}},'invalid_address'],
  [{contact:' '},'invalid_contact'],[{telephone:'123'},'invalid_contact'],[{mobile:'07700 90012X'},'invalid_contact'],
  [{po_number:'one\ntwo'},'invalid_po']
 ])assert.throws(()=>h.draft({checkout:{...detail,...patch}}),{code});
 assert.equal(h.data.candidates.length,0);
 assert.throws(()=>h.quote(h.draft({checkout:undefined})),{code:'checkout_required'});
 assert.equal(h.data.quotes.length,0);
});
test('amendments keep the original location while allowing contact and PO changes',()=>{
 const h=setup(),detail=h.config.checkout,c=h.draft();
 h.commit(h.quote(c));
 const change=patch=>h.draft({checkout:{...detail,...patch}},{occasion_id:c.occasion_id});
 for(const patch of [{room:'4B'},{building:'East'},...['street2','street3','street4'].map(key=>({delivery:{...detail.delivery,[key]:'Annex'}}))]){
  assert.throws(()=>change(patch),{code:'location_locked'});
 }
 const next=change({contact:'Morgan Hill',po_number:''});
 assert.equal(h.data.candidates.find(x=>x.id===next.candidate_id).revisions[0].configuration.checkout.contact,'Morgan Hill');
 assert.equal(h.data.orders[0].revisions[0].configuration.checkout.po_number,'GARDEN-26');
});
test('the synthetic catalogue covers two services, nine categories and a weekday closure',()=>{
 const h=setup(),items=h.shop.products;
 assert.equal(items.length,45);
 assert.equal(new Set(items.map(p=>p.category)).size,9);
 assert.equal(items.filter(p=>p.groups).length,6);
 assert.equal(h.data.windows.some(w=>londonSlot(w.start).date==='2026-06-15'),false);
 assert.throws(()=>h.draft({window_id:'slot-2026-06-10-720',basket:[line('bowl',5)]}),{code:'unavailable'});
 assert.equal(h.quote(h.draft({basket:[line('bowl',5)]})).amounts.total_cents,4250);
});
test('bundle choices are required in group order and independently priced per line',()=>{
 const h=setup();
 for(const choices of [[],['slaw'],['coffee','slaw'],['slaw','juice','coffee']]){
  assert.throws(()=>h.draft({basket:[{...line('garden',3),choices}]}),{code:'invalid_choices'});
 }
 assert.throws(()=>h.draft({basket:[{...line('wrap',5),choices:['coffee']}]}),{code:'invalid_choices'});
 const basket=[{...line('garden',2),choices:['slaw','coffee']},{...line('garden'),choices:['leaves','juice']}];
 const q=h.quote(h.draft({basket}));
 assert.deepEqual(q.amounts.lines.map(l=>l.unit_cents),[1500,1275]);
 assert.equal(h.commit(q).total_cents,4275);
 assert.deepEqual(h.data.orders[0].disclosures[0].fields.basket,basket);
});
test('regional prices use the selected London slot and district on the server',()=>{
 const h=setup(),basket=[line('pear',30)];
 const quote=(postcode,window_id)=>{
  const checkout=structuredClone(h.config.checkout);
  checkout.delivery.postcode=postcode;
  return h.quote(h.draft({checkout,postcode,window_id,basket})).amounts.total_cents;
 };
 assert.equal(quote('E14 0AA',h.config.window_id),4500);
 assert.equal(quote('EC2M 0AA',h.config.window_id),3750);
 assert.equal(quote('E14 0AA','slot-2026-06-09-480'),3750);
});
test('profile changes update defaults without rewriting existing orders or leaking account preferences',()=>{
 const h=setup();
 const original=h.call('profile.get').profile;
 const q=h.quote(h.draft());h.commit(q);
 const before=structuredClone(h.data.orders[0]);
 for(const patch of [{first_name:' '},{email:'wrong'},{additional_email:original.email},{telephone:'bad'},{mobile:'123'},{locale:'xx'}]){
  assert.throws(()=>h.call('profile.update',{profile:{...original,...patch}}),{code:'invalid_profile'});
  assert.deepEqual(h.call('profile.get').profile,original);
 }
 const profile={...original,first_name:'Robin',telephone:'020 7946 0124',marketing:true,locale:'en-US'};
 h.call('profile.update',{profile});
 assert.equal(h.call('addresses.list').customer,'Robin Chen');
 assert.equal(h.call('addresses.list').telephone,profile.telephone);
 assert.deepEqual(h.data.orders[0],before);
 assert.equal(h.call('catalog.get').profile,undefined);
});
test('terms must be accepted separately on each confirmation and change, with opt-in kept private',()=>{
 const h=setup(),c=h.draft(),q=h.quote(c);
 assert.throws(()=>h.call('orders.confirm',{quote_id:q.id,marketing:true}),{code:'terms_required'});
 assert.equal(h.data.orders.length,0);assert.equal(h.data.profile.marketing,false);
 const {order_id}=h.call('orders.confirm',{quote_id:q.id,accepted_terms:true,marketing:true});
 assert.equal(h.data.profile.marketing,true);
 const changed=h.draft({headcount:5},{occasion_id:c.occasion_id});
 const amendment=h.call('quotes.create',{order_id,candidate_id:changed.candidate_id,candidate_revision:1}).quote;
 assert.throws(()=>h.call('orders.amend',{order_id,quote_id:amendment.id,accepted_terms:false}),{code:'terms_required'});
 assert.equal(h.data.orders[0].revisions.length,1);
 h.call('orders.amend',{order_id,quote_id:amendment.id,accepted_terms:true,marketing:false});
 assert.equal(h.data.profile.marketing,false);
 assert(h.data.orders[0].revisions.every(r=>r.accepted_terms));
 assert(!JSON.stringify(h.data.orders[0].disclosures).includes('marketing'));
});
test('voucher is validated at the host, preserves VAT and cannot meet minimum spend',()=>{
 const h=setup(),checkout={...h.config.checkout,voucher:'ORCHARD5'};
 assert.throws(()=>h.draft({checkout:{...checkout,voucher:'OTHER'}}),{code:'invalid_voucher'});
 assert.throws(()=>h.quote(h.draft({checkout,basket:[line('wrap',4)]})),{code:'below_minimum'});
 const q=h.quote(h.draft({checkout,basket:[line('wrap',5),line('lime',2)]}));
 assert.equal(q.amounts.tax_cents,86);assert.equal(q.amounts.credit_cents,500);
 assert.equal(h.commit(q).total_cents,3516);
 assert.equal(h.call('orders.list').items[0].remaining_obligation_cents,3516);
});
