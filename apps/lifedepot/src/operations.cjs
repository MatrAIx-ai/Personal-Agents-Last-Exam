'use strict';
const u=require('./util.cjs'),c=require('./catalog.cjs'),cart=require('./shopping.cjs'),o=require('./orders.cjs'),ret=require('./returns.cjs'),rent=require('./rentals.cjs'),lists=require('./lists.cjs');
const {settle}=require('./settle.cjs');
function storeView(d,s,now){
  const date=u.localDate(now,s.time_zone),h=u.hours(s,date),t=u.ms(now);
  return {...s,local_time:u.iso(t,s.time_zone),open_now:t>=u.ms(u.zoned(date,h.open,s.time_zone))&&t<u.ms(u.zoned(date,h.close,s.time_zone)),today:h,is_home_store:s.store_id===d.account.home_store,rental_units:d.rental_units.filter(x=>x.store_id===s.store_id).length};
}
const READ={
  'search':(d,a,now)=>c.search(d,a,now),
  'products.get':(d,a,now)=>{const p=c.product(d,a.sku),{stock,sale,...pub}=p;
    return {product:{...pub,...c.price(p,now),promotion:c.promotion(d,p,now),fulfillment:c.ways(p,a.store_id||d.account.home_store),online_available:c.free(p,c.DC),availability:d.stores.map(s=>c.stockAt(d,p,s.store_id)),
      fits_with:p.fits_with.map(f=>({...f,name:c.product(d,f.sku).name,photo:c.product(d,f.sku).photo,...c.price(c.product(d,f.sku),now)})),
      variants:d.products.filter(x=>x.family===p.family&&x.sku!==p.sku).map(x=>({sku:x.sku,name:x.name,...c.price(x,now)})),
      ship_estimate:cart.shipDates(d,now),delivery_windows:p.bulky?cart.deliveryWindows(d,a.store_id||d.account.home_store,now).slice(0,8):[]}};},
  'availability':(d,a)=>{const p=c.product(d,a.sku);if(a.store_id)c.store(d,a.store_id);
    return {sku:p.sku,name:p.name,online_available:c.free(p,c.DC),items:d.stores.filter(s=>!a.store_id||s.store_id===a.store_id).map(s=>c.stockAt(d,p,s.store_id))};},
  'stores.list':(d,a,now)=>({items:d.stores.map(s=>storeView(d,s,now))}),
  'stores.get':(d,a,now)=>({store:storeView(d,c.store(d,a.store_id),now)}),
  'cart.get':(d,a,now)=>cart.cartView(d,now),
  'orders.list':(d,a)=>o.list(d,a,'online'),
  'orders.get':(d,a)=>({order:o.view(d,o.find(d,a.order_id))}),
  'purchases.list':(d,a)=>o.list(d,a),
  'returns.eligibility':(d,a,now)=>ret.eligibility(d,a,now),
  'returns.get':(d,a)=>ret.get(d,a),
  'rentals.search':(d,a,now)=>rent.search(d,a,now),
  'rentals.get':(d,a)=>rent.get(d,a),
  'account.get':d=>({account:{account_id:d.account_id,owner_person_id:d.owner_person_id,...d.account,home_store_name:c.store(d,d.account.home_store).name,open_orders:d.orders.filter(o.isOpen).length,open_returns:d.returns.filter(x=>ret.OPEN.includes(x.status)).length,open_rentals:d.rentals.filter(x=>rent.LIVE.includes(x.status)).length}}),
  'lists.get':(d,a,now)=>lists.get(d,a,now)
};
const WRITE={'cart.add':cart.add,'cart.update':cart.update,'cart.remove':cart.remove,'checkout.preview':cart.preview,'checkout.place':cart.place,'orders.modify':o.modify,'orders.cancel':o.cancel,'orders.set_pickup_person':o.setPickupPerson,'returns.start':ret.start,'rentals.reserve':rent.reserve,'rentals.extend':rent.extend,'rentals.return':rent.requestReturn,'rentals.cancel':rent.cancel,'lists.add_item':lists.addItem,'lists.remove_item':lists.removeItem};
function handleTool(ctx,data,name,args){
  const key=name.replace(/^lifedepot\./,'');
  if(READ[key]){const now=settle({...ctx,log:undefined},u.copy(data));return {data,result:u.copy(READ[key](now,args,ctx.virtual_now))};}
  if(!WRITE[key])u.fail('unknown_tool','Unknown business operation.');
  settle(ctx,data);return {data,result:u.copy(WRITE[key](ctx,data,args))};
}
module.exports={handleTool};
