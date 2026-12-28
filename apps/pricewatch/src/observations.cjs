'use strict';
// Public price tags are facts. Replay terms, consent and lifecycle records are separate.
const c = require('./common.cjs');
const id = row => 'op-' + row.id;
const start = row => row.date + 'T12:00:00.000Z';
function quote(data,row,days=1) {
  const product=data.products.find(p=>p.product_family_id===row.gtin);
  if(!product) c.fail('invalid_seed','Missing package for this observation.');
  const conditional=row.discounted && row.discount_type!=='SALE';
  const amount=row.regular_minor && row.regular_minor>=row.price_minor?row.regular_minor:row.price_minor;
  return {
    account_id:data.account_id,offer_episode_id:id(row),product_family_id:row.gtin,
    variant_revision:product.variant_revision,pack_amount:product.pack_amount,pack_unit:product.pack_unit,
    quantity:1,seller_id:row.seller_id,currency:'EUR',item_total_minor:amount,
    shipping_minor:0,tax_minor:0,eligible_discount_minor:amount-row.price_minor,
    eligibility:conditional?'ineligible':'eligible',
    eligibility_source_id:(conditional?'restricted-':'terms-')+row.seller_id,
    valid_from:start(row),valid_until:new Date(Date.parse(start(row))+days*86400000).toISOString(),
    source_id:id(row),product_url:row.source_url,supersedes:[]
  };
}
function validate(data,now) {
  if(!data.observations)return;
  const seen=new Set(),byId=new Map(data.offers.map(o=>[o.offer_episode_id,o]));
  for(const row of data.observations){
    const at=Date.parse(start(row));
    if(!Number.isFinite(at)||new Date(at).toISOString()!==start(row)||at>now||
       seen.has(row.id)||row.source_url!=='https://prices.openfoodfacts.org/api/v1/prices/'+row.id)
      c.fail('invalid_seed','Invalid, duplicate or unreleased public price tag.');
    seen.add(row.id);
    const attached=byId.get(id(row)), q=quote(data,row,attached?45:1);
    if(attached && !c.same(q,attached))c.fail('invalid_seed','An observation cannot be repriced or reattributed.');
    if(!attached && Date.parse(q.valid_until)>now)c.fail('invalid_seed','Unexpired observations require an operational offer.');
    c.checkOffer(data,q,'invalid_seed');
  }
}
// Expose older observations through the same paginated interface. Historical-only
// readings never enter the matching engine or duplicate a published watch event.
function archived(data,now,filter){
  if(!data.observations)return [];
  const published=new Set(data.offers.map(o=>o.offer_episode_id));
  return data.observations.filter(row=>!published.has(id(row)) && (!filter||filter===row.gtin) &&
      Date.parse(start(row))+86400000<=c.instant(now)).map(row=>{
    const q=quote(data,row);
    return {...q,history_only:true,stored_state:'active',effective_status:'expired',total_minor:c.payable(q),missing_fields:[]};
  });
}
module.exports={id,start,quote,validate,archived};
