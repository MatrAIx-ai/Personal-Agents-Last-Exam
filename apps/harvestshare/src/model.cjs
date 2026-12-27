'use strict';
const c=require('./common.cjs');
function validateSeed(ctx,data){
  c.references(ctx,data);
  if(data.member.person_id!==data.owner_person_id)c.fail('invalid_seed','Member must be the account owner.');
  const seen=new Set();
  for(const coll of c.COLLECTIONS)for(const item of data[coll]){
    if(seen.has(item.id))c.fail('invalid_seed','Duplicate record ID '+item.id+'.');
    seen.add(item.id);
    if(item.account_id!==undefined&&item.account_id!==data.account_id&&coll!=='notifications')c.fail('invalid_seed','Record '+item.id+' belongs to another account.');
  }
  const byId=coll=>new Map(data[coll].map(r=>[r.id,r]));
  const products=byId('products'),options=byId('share_options'),sites=byId('pickup_sites'),
    households=byId('households'),shares=byId('shares'),boxes=byId('boxes'),categories=byId('categories');
  for(const p of data.products){
    if(!categories.has(p.category_id))c.fail('invalid_seed','Product '+p.id+' references a missing category.');
    if(p.price_cents<=0||p.stock<0)c.fail('invalid_seed','Product '+p.id+' has a non-positive price or negative stock.');
    if(p.sale_price_cents!==null&&p.sale_price_cents>=p.price_cents)c.fail('invalid_seed','Product '+p.id+' sale price is not below its regular price.');
  }
  for(const s of data.pickup_sites){
    if(s.assigned_count<0||s.assigned_count>s.capacity)c.fail('invalid_seed','Pickup site '+s.id+' is over capacity in the seed.');
  }
  for(const h of data.households){
    if(!sites.has(h.pickup_site_id))c.fail('invalid_seed','Household '+h.id+' references a missing pickup site.');
    for(const id of h.dislikes)if(!products.has(id))c.fail('invalid_seed','Household '+h.id+' dislikes a missing product.');
  }
  for(const s of data.shares){
    if(!households.has(s.household_id)||!options.has(s.option_id)||!sites.has(s.pickup_site_id))
      c.fail('invalid_seed','Share '+s.id+' references a missing household, option or site.');
  }
  for(const b of data.boxes){
    const share=shares.get(b.share_id);
    if(!share||!sites.has(b.pickup_site_id))c.fail('invalid_seed','Box '+b.id+' references a missing share or site.');
    if(Date.parse(b.pickup_date)<Date.parse(share.subscribed_at.slice(0,10)))
      c.fail('invalid_seed','Box '+b.id+' is picked up before its share subscribed.');
    if(b.cutoff_at&&Date.parse(b.cutoff_at)>=Date.parse(b.pickup_date+'T23:59:59-08:00'))
      c.fail('invalid_seed','Box '+b.id+' cutoff is not before its pickup date.');
    for(const id of b.items)if(!products.has(id))c.fail('invalid_seed','Box '+b.id+' contains a missing product.');
    if(new Set(b.items).size!==b.items.length)c.fail('invalid_seed','Box '+b.id+' contains a duplicate item.');
  }
  for(const o of data.addon_orders){
    if(!households.has(o.household_id)||!products.has(o.product_id)||(o.box_id&&!boxes.has(o.box_id)))
      c.fail('invalid_seed','Add-on order '+o.id+' references a missing household, product or box.');
    if(o.credit_applied_cents<0||o.credit_applied_cents>o.price_cents*o.quantity)
      c.fail('invalid_seed','Add-on order '+o.id+' applies more credit than its price.');
  }
  for(const cr of data.credits){
    if(!households.has(cr.household_id)||(cr.box_id&&!boxes.has(cr.box_id)))
      c.fail('invalid_seed','Credit '+cr.id+' references a missing household or box.');
    const days=(Date.parse(cr.expires_at)-Date.parse(cr.issued_at))/86400000;
    if(days<89||days>91)c.fail('invalid_seed','Credit '+cr.id+' does not expire 90 days after issue.');
    if((cr.applied_cents||0)>cr.amount_cents)c.fail('invalid_seed','Credit '+cr.id+' is over-applied.');
  }
}
function assetReferences(data){
  const refs=[];
  for(const s of data.shares)if(s.agreement_asset_id)refs.push({asset_id:s.agreement_asset_id,object_id:s.id,object_type:'share'});
  for(const cr of data.credits)if(cr.statement_asset_id)refs.push({asset_id:cr.statement_asset_id,object_id:cr.id,object_type:'credit'});
  return refs;
}
module.exports={validateSeed,records:data=>c.COLLECTIONS.flatMap(k=>data[k]),objects:data=>c.COLLECTIONS.flatMap(k=>data[k].map(r=>r.id)),references:()=>[],assetReferences};
