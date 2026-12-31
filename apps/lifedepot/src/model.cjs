'use strict';
// Consistency rules that a JSON Schema cannot express. Core runs them on every seed, write and event.
const u=require('./util.cjs'),p=require('./pricing.cjs'),rent=require('./rentals.cjs');
const bad=message=>u.fail('invalid_seed',message);
function unique(rows,key,what){
  const seen=new Set();for(const x of rows){if(seen.has(x[key]))bad(`Duplicate ${what} ${x[key]}.`);seen.add(x[key]);}return seen;
}
function validateSeed(ctx,d){
  if(!ctx.binding.accounts.some(a=>a.app_id===ctx.app_id&&a.account_id===d.account_id&&a.owner_person_id===d.owner_person_id)||!ctx.binding.people.some(x=>x.person_id===d.owner_person_id))bad('The account and its owner must exist in the supplied binding.');
  const now=u.ms(ctx.virtual_now),stores=unique(d.stores,'store_id','store'),skus=unique(d.products,'sku','SKU'),units=unique(d.rental_units,'unit_id','rental unit');
  const need=(ok,message)=>{if(!ok)bad(message);},past=(at,what)=>need(u.ms(at)<=now,what+' is dated after the App clock.');
  need(stores.has(d.account.home_store),'Unknown home store.');
  unique(d.account.payment_methods,'payment_id','payment method');
  for(const x of d.products){
    for(const id of Object.keys(x.stock))need(id==='DC'||stores.has(id),`${x.sku} has stock at an unknown store.`);
    for(const f of x.fits_with)need(skus.has(f.sku),`${x.sku} refers to an unknown SKU.`);
  }
  for(const x of d.rental_units){need(stores.has(x.store_id),'Rental unit at an unknown store.');for(const b of x.blocks)need(u.ms(b.from)<u.ms(b.to),'A rental block must end after it starts.');}
  for(const l of [...d.cart.lines,...d.lists.flatMap(x=>x.items)])need(skus.has(l.sku),'A cart or list line refers to an unknown SKU.');
  for(const l of d.cart.lines)need(stores.has(l.store_id),'A cart line refers to an unknown store.');
  unique(d.cart.lines,'line_id','cart line');unique(d.previews,'preview_id','preview');unique(d.lists,'list_id','list');unique(d.notifications,'notification_id','notification');
  unique(d.orders,'order_id','order');const orders=new Map(d.orders.map(x=>[x.order_id,x]));
  for(const x of d.orders){
    need(x.account_id===d.account_id,'An order belongs to another account.');past(x.placed_at,'Order '+x.order_id);past(x.updated_at,'Order '+x.order_id);
    unique(x.lines,'line_id','order line');
    for(const l of x.lines){need(skus.has(l.sku)&&stores.has(l.store_id),`Order ${x.order_id} refers to an unknown SKU or store.`);need((x.kind==='in_store')===(l.fulfillment==='in_store'),`Order ${x.order_id} mixes store and online lines.`);if(l.completed_at)need(u.ms(l.completed_at)>=u.ms(x.placed_at)&&l.return_by,`Order ${x.order_id} has an impossible completion time.`);}
    const lines=p.active(x),goods=lines.reduce((n,l)=>n+p.net(l),0);
    need(x.totals.subtotal_cents-x.totals.discount_cents===goods&&x.totals.total_cents===goods+x.totals.tax_cents+x.totals.shipping_cents+x.totals.delivery_cents,`Order ${x.order_id} totals do not add up.`);
  }
  unique(d.returns,'return_id','return');
  for(const x of d.returns){
    const l=orders.get(x.order_id)?.lines.find(y=>y.line_id===x.line_id);
    need(x.account_id===d.account_id&&l&&l.sku===x.sku&&stores.has(x.dropoff_store),`Return ${x.return_id} does not match a purchase.`);past(x.started_at,'Return '+x.return_id);
    need(l.completed_at&&u.ms(x.started_at)>=u.ms(l.completed_at),`Return ${x.return_id} starts before the purchase was received.`);
    need(d.returns.filter(y=>y.order_id===x.order_id&&y.line_id===x.line_id&&!['rejected','lapsed'].includes(y.status)).reduce((n,y)=>n+y.qty,0)<=l.qty,`Return ${x.return_id} exceeds the purchased quantity.`);
  }
  unique(d.rentals,'rental_id','rental');
  for(const x of d.rentals){
    const m=d.rental_units.find(y=>y.unit_id===x.unit_id);
    need(x.account_id===d.account_id&&m&&m.store_id===x.store_id&&u.ms(x.start)<u.ms(x.end),`Rental ${x.rental_id} is not valid for its unit.`);past(x.reserved_at,'Rental '+x.rental_id);
    if(rent.LIVE.includes(x.status))need(!d.rentals.some(y=>y!==x&&y.unit_id===x.unit_id&&rent.LIVE.includes(y.status)&&rent.overlap(x.start,x.end,y.start,y.end)),`Rental ${x.rental_id} overlaps another rental of the same unit.`);
  }
}
const records=d=>[...d.stores.map(x=>({id:x.store_id,...x})),...d.products.map(x=>({id:x.sku,...x})),...d.rental_units.map(x=>({id:x.unit_id,...x})),...d.orders.map(x=>({id:x.order_id,...x})),...d.returns.map(x=>({id:x.return_id,...x})),...d.rentals.map(x=>({id:x.rental_id,...x})),...d.lists.map(x=>({id:x.list_id,...x}))];
module.exports={validateSeed,records,objects:d=>records(d).map(x=>x.id),references:()=>[],assetReferences:()=>[]};
