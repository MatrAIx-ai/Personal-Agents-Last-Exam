'use strict';
const d=require('./domain.cjs');
const {londonSlot,cutoff,postcode,offered}=require('../gui/public/basket.js');
const {validateProfile,customer,validateAddress,validateCheckout}=require('./checkout.cjs');
const equal=(a,b)=>require('node:util').isDeepStrictEqual(a,b);
function validateSeed(ctx,data) {
  const assert=(value,message)=>d.check(value,'invalid_seed',message);
  assert(ctx.binding.accounts.some(a=>a.app_id==='tableplan'&&a.account_id===data.account_id&&a.owner_person_id===data.owner_person_id),'Account must match trusted binding.');
  if(data.profile)validateProfile(data.profile);
  const addresses=data.addresses||[];
  assert(addresses.length<=40&&new Set(addresses.map(entry=>entry.id)).size===addresses.length,'Invalid address book.');
  addresses.forEach(entry=>validateAddress(entry.address));
  const ids=new Set();
  for(const r of [...data.packages,...data.windows,...d.records(data)]) {assert(!ids.has(r.id),'Duplicate ID.');ids.add(r.id);}
  const time=value=>assert(typeof value==='string'&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=Date.parse(ctx.virtual_now),'Invalid or future record timestamp.');
  if(data.observations){
    const {menus,items,prices,portions,dietary}=data.observations;
    const menuIds=new Set(menus.map(m=>m.id)),itemIds=new Set(items.map(i=>i.id));
    for(const row of Object.values(data.observations).flat()){
      time(row.observed_at);
      assert(!ids.has(row.id),'Duplicate catalogue observation.');
      ids.add(row.id);
    }
    for(const i of items)assert(menuIds.has(i.menu),'Unknown menu.');
    for(const r of prices)assert(menuIds.has(r.subject)||itemIds.has(r.subject),'Unknown price subject.');
    for(const r of portions)assert(menuIds.has(r.subject),'Unknown portion subject.');
    for(const r of dietary)assert(itemIds.has(r.subject),'Unknown dietary subject.');
  }
  for(const f of data.source_facts){time(f.observed_at);assert(!ids.has(f.id),'Duplicate public fact ID.');ids.add(f.id);}
  function versions(list) {assert(Array.isArray(list)&&list.length>0,'Missing version history.');let at=-Infinity;list.forEach((v,i)=>{assert(v.revision===i+1,'Noncontiguous revisions.');time(v.at);assert(Date.parse(v.at)>=at,'Reversed history.');at=Date.parse(v.at);});}
  for(const p of data.packages) {versions(p.versions);for(const v of p.versions){d.checkGroups(v.definition);assert(v.definition.options.length>0&&new Set(v.definition.options.map(o=>o.id)).size===v.definition.options.length,'Missing or duplicate preparation options.');}}
  const sterling=data.packages.some(p=>p.versions.some(v=>v.definition.shop));
  if(sterling){
    assert(data.packages.length===1&&data.service_area==='London','Use one London basket catalogue per account.');
    for(const {definition:p} of data.packages[0].versions){
      assert(p.shop&&p.unit_price_cents===0&&!p.choice_groups?.length&&p.options.every(o=>o.surcharge_cents===0),'Invalid USD catalogue.');
      const products=p.shop.products;
      assert(new Set(products.map(i=>i.id)).size===products.length,'Duplicate product.');
      if(p.shop.postcodes)assert(p.shop.postcodes.every(c=>c&&postcode(c)===c&&p.shop.districts.includes(c.split(' ')[0])),'Invalid shop postcode.');
      if(p.shop.postcodes)assert((p.shop.refusals||[]).every(code=>code&&postcode(code)===code&&!p.shop.postcodes.includes(code)),'Invalid refusal postcode.');
      if(p.shop.readings){
        const keys=new Set(),refused=new Set(p.shop.refusals||[]);
        assert([...refused].every(code=>code&&postcode(code)===code),'Invalid refusal postcode.');
        for(const row of p.shop.readings){
          const key=row.postcode+'@'+row.start,area=row.postcode.split(' ')[0],slot=londonSlot(row.start);
          assert(row.postcode&&row.postcode===postcode(row.postcode)&&!refused.has(row.postcode)&&!keys.has(key)&&
            data.windows.some(w=>w.start===row.start),'Invalid delivery reading.');
          keys.add(key);
          const ids=new Set();
          for(const offer of row.offers){
            const product=products.find(x=>x.id===offer.item_id);
            assert(product&&!ids.has(product.id)&&offered(product,area,slot.period,slot.date)&&
              Number.isInteger(offer.cents)&&offer.cents>0,'Invalid slot offer.');
            ids.add(product.id);
          }
        }
      }
      for(const product of products){
        if(p.shop.readings)assert(!product.prices?.length,'Exact prices cannot be combined with regional overrides.');
        for(const group of product.groups||[]){
          assert(new Set(group.options.map(o=>o.id)).size===group.options.length,'Duplicate option.');
        }
        const prices=product.prices||[];
        assert(new Set(prices.map(r=>r.area+'/'+r.period)).size===prices.length&&
          prices.every(r=>product.districts.includes(r.area)&&product.periods.includes(r.period)),'Invalid regional price.');
      }
      assert(products.every(i=>i.districts.every(area=>p.shop.districts.includes(area))),'Unknown delivery district.');
    }
  }
  for(const w of data.windows) {
    if(sterling){
      const slot=londonSlot(w.start);
      assert(slot.available&&Date.parse(w.start)%60000===0&&Date.parse(w.end)-Date.parse(w.start)===1800000,'Invalid London delivery slot.');
      assert(w.terms.every(t=>!t.definition.tax_rate_bps&&Date.parse(t.definition.booking_cutoff)<=Date.parse(cutoff(slot.date))),'Invalid London booking terms.');
    }
    assert(Date.parse(w.start)<Date.parse(w.end),'Invalid window.');versions(w.terms);
    for(const t of w.terms)assert(Date.parse(t.definition.booking_cutoff)<=Date.parse(t.definition.change_cutoff)&&Date.parse(t.definition.change_cutoff)<Date.parse(w.start),'Invalid cutoff order.');
    assert(w.capacity_meals>=d.meals(data,w.id),'Oversold window.');
  }
  for(const r of d.records(data)) {assert(r.account_id===data.account_id,'Wrong account on record.');time(r.created_at);}
  for(const o of data.occasions) {
    assert(typeof o.title==='string'&&o.title.trim(),'Missing occasion title.');
    const orders=data.orders.filter(x=>x.occasion_id===o.id);
    assert(orders.filter(x=>d.active(x)||x.status==='delivered').length<=1,'Multiple commitments for one occasion.');
  }
  function configuration(c) {
    assert(c&&Number.isInteger(c.headcount)&&c.headcount>=4&&c.headcount<=40,'Invalid headcount.');
    d.find(data,'packages',c.package_id);d.find(data,'windows',c.window_id);
    assert(c.service_area===data.service_area&&typeof c.address==='string'&&c.address.trim()&&typeof c.instructions==='string','Invalid delivery configuration.');
  }
  for(const c of data.candidates) {d.find(data,'occasions',c.occasion_id);versions(c.revisions);c.revisions.forEach(r=>{
    configuration(r.configuration);
    if(r.configuration.checkout)validateCheckout(r.configuration);
    const versions=d.find(data,'packages',r.configuration.package_id).versions;
    const published=versions.filter(v=>Date.parse(v.at)<=Date.parse(r.at));
    assert(published.length,'Candidate predates package.');
    const version=r.package_revision?published.find(v=>v.revision===r.package_revision):d.last(published);
    assert(version,'Missing candidate menu revision.');
    d.checkBasket(version.definition,r.configuration,d.find(data,'windows',r.configuration.window_id));
    d.checkSelections(version.definition,r.configuration);
  });}
  for(const q of data.quotes) {
    const c=d.find(data,'candidates',q.candidate_id),cr=c.revisions.find(r=>r.revision===q.candidate_revision);
    assert(c.occasion_id===q.occasion_id&&cr&&equal(cr.configuration,q.configuration),'Quote candidate mismatch.');
    const p=d.find(data,'packages',q.configuration.package_id).versions.find(v=>v.revision===q.package_revision);
    const t=d.find(data,'windows',q.configuration.window_id).terms.find(v=>v.revision===q.terms_revision);
    assert(p&&t&&equal(d.snapshotFor(p.definition,q.configuration),q.package_snapshot)&&equal(t.definition,q.terms_snapshot),'Quote snapshot mismatch.');
    d.checkBasket(p.definition,q.configuration,d.find(data,'windows',q.configuration.window_id));
    if(p.definition.shop)validateCheckout(q.configuration);
    d.checkSelections(p.definition,q.configuration);
    assert(equal(d.amounts(q.configuration,p,t,d.find(data,'windows',q.configuration.window_id).start),q.amounts),'Quote pricing mismatch.');
    assert(p.definition.available&&q.configuration.headcount>=p.definition.minimum_headcount,'Invalid quoted package.');
    time(q.issued_at);assert(Date.parse(q.issued_at)===Date.parse(q.created_at),'Quote creation time mismatch.');
    const previous=q.order_id?d.find(data,'orders',q.order_id).revisions.find(r=>r.revision===q.order_revision):null;
    if(q.order_id)assert(previous&&d.find(data,'orders',q.order_id).occasion_id===q.occasion_id,'Invalid amendment reference.');
    else assert(q.order_revision===null&&Number.isInteger(q.booking_generation)&&q.booking_generation>=0&&q.booking_generation<=data.orders.filter(o=>o.occasion_id===q.occasion_id).length,'Invalid booking generation.');
    const window=d.find(data,'windows',q.configuration.window_id);
    const cutoffAt=d.quoteCutoff(p.definition,q.configuration,window,t.definition,previous);
    const expectedExpiry=Math.min(Date.parse(q.issued_at)+1800000,Date.parse(cutoffAt));
    assert(Date.parse(q.expires_at)===expectedExpiry&&expectedExpiry>Date.parse(q.issued_at),'Invalid quote expiry.');
  }
  for(const o of data.orders) {
    d.find(data,'occasions',o.occasion_id);versions(o.revisions);
    assert(['confirmed','preparing','dispatched','delivered','cancelled'].includes(o.status),'Unknown order status.');
    if(o.revisions[0].configuration.basket)assert(o.ordered_by===customer(ctx,data),'Order owner mismatch.');
    assert(Array.isArray(o.disclosures)&&o.disclosures.length===o.revisions.length,'Every commitment needs one disclosure.');
    o.revisions.forEach((r,i)=>{
      const q=d.find(data,'quotes',r.quote_id),dis=o.disclosures[i];
      assert(q.occasion_id===o.occasion_id&&(!i?q.order_id===null:q.order_id===o.id&&q.order_revision===i),'Wrong commitment quote.');
      assert(['configuration','amounts','package_snapshot','terms_snapshot'].every(k=>equal(r[k],q[k])),'Commitment does not match quote.');
      assert(Date.parse(r.at)>=Date.parse(q.issued_at)&&Date.parse(r.at)<Date.parse(q.expires_at),'Commit outside quote validity.');
      if(r.configuration.basket)assert(r.accepted_terms===true,'Missing terms acceptance.');
      if(i)d.checkLocation({revisions:[o.revisions[0]]},r.configuration);
      assert(dis.order_revision===r.revision&&dis.merchant_id===data.merchant_id&&dis.at===r.at&&equal(dis.fields,r.configuration)&&typeof dis.request_id==='string'&&Number.isInteger(dis.core_version?.epoch)&&Number.isInteger(dis.core_version?.revision),'Invalid disclosure.');
    });
    assert(Array.isArray(o.fulfillment)&&o.fulfillment_revision===o.fulfillment.length,'Invalid fulfillment history.');
    let status='confirmed',previous=Date.parse(d.last(o.revisions).at);
    o.fulfillment.forEach((f,i)=>{time(f.at);assert(f.revision===i+1&&Date.parse(f.at)>=previous,'Invalid fulfillment timeline.');previous=Date.parse(f.at);if(f.kind==='status'){assert({confirmed:'preparing',preparing:'dispatched',dispatched:'delivered'}[status]===f.status,'Invalid historical transition.');status=f.status;}else assert(f.kind==='eta'&&['preparing','dispatched'].includes(status),'Invalid historical ETA.');});
    if(o.status==='cancelled'){time(o.cancelled_at);assert(status==='confirmed'&&Date.parse(o.cancelled_at)>=Date.parse(d.last(o.revisions).at),'Invalid cancellation.');}
    else assert(o.status===status,'Status does not match history.');
    if(o.status==='delivered')assert(o.delivery&&d.last(o.fulfillment).delivery_id===o.delivery.id&&d.last(o.fulfillment).at===o.delivery.at,'Delivery record mismatch.');
    else assert(o.delivery===null,'Unexpected delivery record.');
  }
  const invoiceOrders=new Set();
  for(const i of data.invoices) {
    const o=d.find(data,'orders',i.order_id),r=d.last(o.revisions),p=i.contents;
    assert(!invoiceOrders.has(o.id)&&o.status==='delivered'&&p.invoice_id===i.id&&p.order_id===o.id&&p.order_revision===r.revision&&p.delivery_id===o.delivery.id,'Invalid invoice identity.');invoiceOrders.add(o.id);
    assert(equal(p,{invoice_id:i.id,order_id:o.id,order_revision:r.revision,delivery_id:o.delivery.id,...r.amounts}),'Invoice mismatch.');time(i.issued_at);assert(Date.parse(i.issued_at)>=Date.parse(o.delivery.at),'Invoice before delivery.');
  }
  for(const n of data.notices)assert(typeof n.read==='boolean'&&typeof n.message==='string'&&ids.has(n.subject_id),'Invalid notice.');
}
module.exports={validateSeed,records:d.records,objects:data=>d.records(data).map(r=>r.id),references:()=>[]};
