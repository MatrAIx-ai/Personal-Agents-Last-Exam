'use strict';
// Cart, checkout preview and order placement.
const u=require('./util.cjs'),c=require('./catalog.cjs'),p=require('./pricing.cjs'),r=require('./records.cjs');
const WINDOWS=[['08:00','10:00'],['10:00','12:00'],['13:00','15:00'],['15:00','17:00']];
const METHOD={pickup:'store pickup',ship:'shipping',delivery:'scheduled delivery'};
function method(d,sku,fulfillment,storeId){
  const x=c.product(d,sku);c.store(d,storeId);
  if(!c.ways(x,storeId)[fulfillment])u.fail('fulfillment_unavailable',`${x.name} is not available for ${METHOD[fulfillment]}${fulfillment==='pickup'?' at this store':''}.`);
  return x;
}
function tint(x,value){
  if(value&&!x.tintable)u.fail('invalid_arguments',x.name+' cannot be tinted.');
  return value||null;
}
function deliveryWindows(d,storeId,now){
  const tz=c.store(d,storeId).time_zone,today=u.localDate(now,tz);
  return [2,3,4,5,6,7].map(n=>u.addDays(today,n)).flatMap(date=>WINDOWS.map(([a,b])=>({start:u.zoned(date,a,tz),end:u.zoned(date,b,tz)})));
}
function shipDates(d,now){const from=u.localDate(now,c.store(d,d.account.home_store).time_zone);return {from:u.addDays(from,4),to:u.addDays(from,7)};}
function pickupReady(store,now){ // two hours after ordering, inside opening hours; later orders wait for the morning
  const tz=store.time_zone,date=u.localDate(now,tz),open=u.ms(u.zoned(date,u.hours(store,date).open,tz)),cut=u.ms(u.zoned(date,store.pickup_cutoff,tz)),t=u.ms(now);
  if(t<=cut)return u.iso(Math.max(open,t)+2*u.HOUR,tz);
  const next=u.addDays(date,1);return u.iso(u.ms(u.zoned(next,u.hours(store,next).open,tz))+2*u.HOUR,tz);
}
function cartView(d,now){
  const lines=d.cart.lines.map(l=>{const x=c.product(d,l.sku);return {...l,name:x.name,brand:x.brand,photo:x.photo,...c.price(x,now),available:c.free(x,c.source(l)),store_name:c.store(d,l.store_id).name};});
  const quoted=quote(d,now);
  return {cart:{version:d.cart.version,updated_at:d.cart.updated_at,lines,item_count:lines.reduce((s,l)=>s+l.qty,0),estimate:quoted.totals}};
}
function quote(d,now){
  const lines=d.cart.lines.map((l,i)=>{const x=c.product(d,l.sku),price=c.price(x,now).price_cents;
    return {line_id:String(i+1),sku:l.sku,name:x.name,brand:x.brand,qty:l.qty,unit_price_cents:price,discount_cents:p.discount(d,x,price,l.qty,now),tint:l.tint,fulfillment:l.fulfillment,store_id:l.store_id};});
  return {lines,totals:p.totals(d,lines)};
}
function shortages(d,lines){
  const need=new Map();
  for(const l of lines){const k=l.sku+' '+c.source(l);need.set(k,(need.get(k)||0)+l.qty);}
  return [...need].filter(([k,n])=>{const [sku,where]=k.split(' ');return c.free(c.product(d,sku),where)<n;}).map(([k])=>k.split(' ')[0]);
}
function add(ctx,d,a){
  r.check(d.cart,a.cart_version);
  const storeId=a.store_id||d.account.home_store,x=method(d,a.sku,a.fulfillment,storeId),color=tint(x,a.tint);
  const same=d.cart.lines.find(l=>l.sku===a.sku&&l.fulfillment===a.fulfillment&&l.store_id===storeId&&l.tint===color);
  const qty=(same?.qty||0)+(a.qty||1);
  if(qty>99)u.fail('invalid_arguments','A cart line holds at most 99.');
  const line=same||{line_id:r.take(d,'line'),sku:a.sku,qty:0,fulfillment:a.fulfillment,store_id:storeId,tint:color,added_at:ctx.virtual_now};
  if(shortages(d,[{...line,qty}]).length)u.fail('insufficient_stock',`Only ${c.free(x,c.source(line))} available for ${METHOD[a.fulfillment]}.`);
  line.qty=qty;if(!same)d.cart.lines.push(line);
  r.touch(d.cart,ctx.virtual_now);r.audit(ctx,d,'cart.add',line.line_id,`${x.name}, quantity ${qty}`);
  return {line_id:line.line_id,...cartView(d,ctx.virtual_now)};
}
function cartLine(d,id){return d.cart.lines.find(l=>l.line_id===id)||u.fail('line_not_found','The cart has no line '+id+'.');}
function update(ctx,d,a){
  r.check(d.cart,a.cart_version);const l=cartLine(d,a.line_id);
  if(a.qty===undefined&&!a.fulfillment&&!a.store_id)u.fail('invalid_arguments','Give a new quantity, fulfillment method or store.');
  const next={...l,qty:a.qty??l.qty,fulfillment:a.fulfillment||l.fulfillment,store_id:a.store_id||l.store_id},x=method(d,l.sku,next.fulfillment,next.store_id);
  if(d.cart.lines.some(o=>o!==l&&o.sku===l.sku&&o.fulfillment===next.fulfillment&&o.store_id===next.store_id&&o.tint===l.tint))u.fail('duplicate_line','The cart already has a line like this. Change that line instead.');
  if(shortages(d,[next]).length)u.fail('insufficient_stock',`Only ${c.free(x,c.source(next))} available for ${METHOD[next.fulfillment]}.`);
  Object.assign(l,next);r.touch(d.cart,ctx.virtual_now);r.audit(ctx,d,'cart.update',l.line_id,`${x.name}, quantity ${l.qty}, ${METHOD[l.fulfillment]}`);
  return {line_id:l.line_id,...cartView(d,ctx.virtual_now)};
}
function remove(ctx,d,a){
  r.check(d.cart,a.cart_version);const l=cartLine(d,a.line_id);
  d.cart.lines=d.cart.lines.filter(x=>x!==l);r.touch(d.cart,ctx.virtual_now);r.audit(ctx,d,'cart.remove',l.line_id,c.product(d,l.sku).name);
  return {line_id:l.line_id,...cartView(d,ctx.virtual_now)};
}
function payment(d,id){
  const pay=id?d.account.payment_methods.find(x=>x.payment_id===id):d.account.payment_methods.find(x=>x.default)||d.account.payment_methods[0];
  if(!pay)u.fail('payment_not_found','The account has no such stored payment method.');
  return pay;
}
function preview(ctx,d,a){
  const now=ctx.virtual_now;
  if(!d.cart.lines.length)u.fail('empty_cart','The cart is empty.');
  const short=shortages(d,d.cart.lines);
  if(short.length)u.fail('insufficient_stock','Not enough stock for '+short.join(', ')+'. Change the quantity, store or fulfillment method.');
  const q=quote(d,now),pay=payment(d,a.payment_id),choices={};
  for(const l of q.lines.filter(l=>l.fulfillment==='delivery')){
    const offered=choices[l.store_id]??=deliveryWindows(d,l.store_id,now);
    const w=a.delivery_window_start?offered.find(x=>u.ms(x.start)===u.ms(a.delivery_window_start)):offered[0];
    if(!w)u.fail('window_unavailable','That delivery window is not offered. Choose one from delivery_windows.');
    l.window_start=w.start;l.window_end=w.end;
  }
  const v={preview_id:r.take(d,'preview'),created_at:now,expires_at:u.iso(u.ms(now)+d.settings.preview_minutes*u.MINUTE,c.store(d,d.account.home_store).time_zone),status:'open',cart_version:d.cart.version,payment_id:pay.payment_id,lines:q.lines,totals:q.totals};
  d.previews=[...d.previews,v].slice(-20);
  r.audit(ctx,d,'checkout.preview',v.preview_id,`${v.lines.length} line(s), ${u.money(v.totals.total_cents)}`);
  return {preview:previewView(d,v,now),delivery_windows:Object.entries(choices).flatMap(([store_id,ws])=>ws.map(w=>({store_id,...w})))};
}
function previewView(d,v,now){
  return {...v,payment_label:label(payment(d,v.payment_id)),lines:v.lines.map(l=>({...l,photo:c.product(d,l.sku).photo,store_name:c.store(d,l.store_id).name,
    ...(l.fulfillment==='pickup'?{ready_estimate:pickupReady(c.store(d,l.store_id),now)}:l.fulfillment==='ship'?{promised_from:shipDates(d,now).from,promised_to:shipDates(d,now).to}:{})}))};
}
const label=x=>`${x.brand} ending in ${x.last4}`;
function person(a){return a?{name:a.name.trim(),contact_ref:a.contact_ref||null}:null;}
function place(ctx,d,a){
  const now=ctx.virtual_now,v=d.previews.find(x=>x.preview_id===a.preview_id);
  if(!v)u.fail('preview_not_found','No checkout preview has this ID.');
  if(v.status==='used')u.fail('preview_used','This preview already became an order. Start a new checkout.');
  if(u.ms(now)>=u.ms(v.expires_at))u.fail('preview_expired','The preview was valid for 30 minutes. Preview the order again.');
  const strip=ls=>JSON.stringify(ls.map(({window_start,window_end,...l})=>l)),q=d.cart.lines.length?quote(d,now):null;
  if(v.status==='stale'||!q||strip(q.lines)!==strip(v.lines)||JSON.stringify(q.totals)!==JSON.stringify(v.totals)||shortages(d,v.lines).length)
    u.fail('quote_changed','A price, the stock or the cart changed since this preview. Nothing was ordered; preview again.');
  const ship=shipDates(d,now),o={order_id:r.take(d,'order'),kind:'online',account_id:d.account_id,placed_by:{person_id:d.owner_person_id,name:owner(d)},placed_at:now,payment_id:v.payment_id,
    lines:v.lines.map(l=>({...blank(),...l,status:l.fulfillment==='delivery'?'scheduled':'placed',
      ...(l.fulfillment==='pickup'?{ready_estimate:pickupReady(c.store(d,l.store_id),now)}:l.fulfillment==='ship'?{promised_from:ship.from,promised_to:ship.to,eta:ship.to}:{})})),
    pickup_person:person(a.pickup_person),totals:v.totals,adjustments:[],history:[{at:now,line_id:null,status:'placed',note:'Order placed'}],provenance:'run',version:1,updated_at:now};
  if(o.pickup_person&&!o.lines.some(l=>l.fulfillment==='pickup'))u.fail('invalid_arguments','An alternate pickup person needs a pickup line.');
  for(const l of o.lines)c.reserve(d,l,l.qty);
  d.orders.push(o);v.status='used';d.cart.lines=[];r.touch(d.cart,now);
  r.audit(ctx,d,'order.place',o.order_id,`${o.lines.length} line(s), ${u.money(o.totals.total_cents)}`);
  r.notify(d,'order_confirmation','order',o.order_id,now,`We got your order ${o.order_id}`,`Thanks for your order.\n${o.lines.map(l=>`${l.qty} x ${l.name}: ${plan(d,l)}`).join('\n')}\nTotal ${u.money(o.totals.total_cents)}, paid with ${label(payment(d,v.payment_id))}.`);
  return {order_id:o.order_id,order:require('./orders.cjs').view(d,o)};
}
const owner=d=>d.account.members.find(m=>m.person_id===d.owner_person_id)?.name||d.account.members[0].name;
function plan(d,l){
  const s=c.store(d,l.store_id);
  if(l.fulfillment==='pickup')return `pickup at Life Depot ${s.name}, ${s.address.line1}, about ${u.clock(l.ready_estimate,s.time_zone)}`;
  if(l.fulfillment==='ship')return `ships to you, ${u.day(l.promised_from)} to ${u.day(l.promised_to)}`;
  return `delivery ${u.clock(l.window_start,s.time_zone)}`;
}
const blank=()=>({status_reason:null,ready_estimate:null,promised_from:null,promised_to:null,eta:null,window_start:null,window_end:null,backordered_until:null,hold_until:null,completed_at:null,return_by:null,picked_up_by:null});
module.exports={method,deliveryWindows,shipDates,pickupReady,cartView,quote,shortages,add,update,remove,preview,previewView,place,person,label,payment,owner,blank};
