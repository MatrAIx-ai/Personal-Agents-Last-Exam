'use strict';
// Orders, in-store receipts and changes before fulfillment.
const u=require('./util.cjs'),c=require('./catalog.cjs'),p=require('./pricing.cjs'),r=require('./records.cjs'),s=require('./shopping.cjs');
const DONE=['picked_up','delivered','purchased'],CHANGEABLE=['placed','scheduled','backordered'];
const isOpen=o=>o.lines.some(l=>![...DONE,'cancelled'].includes(l.status));
function status(o){
  const live=[...new Set(p.active(o).map(l=>l.status))];
  if(!live.length)return 'cancelled';
  if(live.length===1)return live[0]==='purchased'?'completed':live[0];
  return isOpen(o)?'in_progress':'completed';
}
function returned(d,o,l){return d.returns.filter(x=>x.order_id===o.order_id&&x.line_id===l.line_id&&!['rejected','lapsed'].includes(x.status)).reduce((n,x)=>n+x.qty,0);}
function view(d,o){
  const pay=d.account.payment_methods.find(x=>x.payment_id===o.payment_id);
  return {...o,status:status(o),open:isOpen(o),payment_label:pay?s.label(pay):'Paid in store',
    refunded_cents:o.adjustments.filter(x=>x.type==='refund').reduce((n,x)=>n+x.amount_cents,0),
    lines:o.lines.map(l=>{const x=d.products.find(y=>y.sku===l.sku);return {...l,photo:x?.photo??null,store_name:c.store(d,l.store_id).name,returned_qty:returned(d,o,l),can_change:o.kind==='online'&&CHANGEABLE.includes(l.status)};})};
}
const find=(d,id)=>d.orders.find(o=>o.order_id===id)||u.fail('order_not_found','No order or receipt has the ID '+id+'.');
const line=(o,id)=>o.lines.find(l=>l.line_id===id)||u.fail('line_not_found',`Order ${o.order_id} has no line ${id}.`);
function list(d,a,only){
  const q=c.norm(a.query||'').split(' ').filter(Boolean),day=o=>u.localDate(o.placed_at,c.store(d,o.lines[0].store_id).time_zone);
  const rows=d.orders.filter(o=>(!only||o.kind===only)&&(!a.kind||o.kind===a.kind)&&(!a.open_only||isOpen(o))&&(!a.sku||o.lines.some(l=>l.sku===a.sku))&&(!a.from||day(o)>=a.from)&&(!a.to||day(o)<=a.to)&&(!a.buyer||o.placed_by.name.toLowerCase().includes(a.buyer.toLowerCase()))&&
    q.every(w=>c.norm(o.order_id+' '+o.placed_by.name+' '+o.lines.map(l=>[l.name,l.brand,l.sku,l.tint].join(' ')).join(' ')).includes(w))).sort((x,y)=>u.ms(y.placed_at)-u.ms(x.placed_at)||(x.order_id<y.order_id?1:-1));
  const offset=a.offset||0;
  return {total:rows.length,offset,items:rows.slice(offset,offset+(a.limit||20)).map(o=>view(d,o))};
}
function changeable(o,l,code='not_modifiable'){
  if(o.kind!=='online'||!CHANGEABLE.includes(l.status))u.fail(code,`This line is ${l.status.replace(/_/g,' ')} and can no longer be ${code==='not_modifiable'?'changed':'cancelled'}.`);
}
function modify(ctx,d,a){
  const now=ctx.virtual_now,o=find(d,a.order_id);r.check(o,a.order_version);const l=line(o,a.line_id);changeable(o,l);
  if(a.qty===undefined&&!a.fulfillment&&!a.store_id&&!a.delivery_window_start)u.fail('invalid_arguments','Give a new quantity, fulfillment method, store or delivery window.');
  const next={...l,qty:a.qty??l.qty,fulfillment:a.fulfillment||l.fulfillment,store_id:a.store_id||l.store_id},x=s.method(d,l.sku,next.fulfillment,next.store_id);
  const moved=next.fulfillment!==l.fulfillment||next.store_id!==l.store_id,firstShipLine=next.fulfillment==='ship'&&!p.active(o).some(y=>y.fulfillment==='ship');
  if(a.delivery_window_start&&next.fulfillment!=='delivery')u.fail('invalid_arguments','Only delivery lines have a delivery window.');
  c.reserve(d,l,-l.qty);
  // A backordered line keeps its place in the queue unless it moves to other stock.
  const waiting=l.status==='backordered'&&c.source(next)===c.source(l)&&next.qty<=l.qty;
  if(!waiting&&s.shortages(d,[next]).length)u.fail('insufficient_stock',`Only ${c.free(x,c.source(next))} available there.`);
  if(moved)Object.assign(next,s.blank());
  next.discount_cents=Math.round(l.discount_cents*next.qty/l.qty);
  if(next.fulfillment==='pickup'){next.status=waiting?'backordered':'placed';next.ready_estimate=s.pickupReady(c.store(d,next.store_id),now);}
  if(next.fulfillment==='ship'&&moved){const t=s.shipDates(d,now);Object.assign(next,{status:'placed',promised_from:t.from,promised_to:t.to,eta:t.to});}
  if(next.fulfillment==='delivery'&&(moved||a.delivery_window_start)){
    const w=s.deliveryWindows(d,next.store_id,now).find(y=>!a.delivery_window_start||u.ms(y.start)===u.ms(a.delivery_window_start));
    if(!w)u.fail('window_unavailable','That delivery window is not offered.');
    Object.assign(next,{status:waiting&&!moved?'backordered':'scheduled',window_start:w.start,window_end:w.end});
  }
  Object.assign(l,next);c.reserve(d,l,l.qty);
  const diff=p.rebook(d,o,now,'order_changed',{firstShipLine});
  if(o.pickup_person&&!p.active(o).some(y=>y.fulfillment==='pickup'))o.pickup_person=null;
  o.history.push({at:now,line_id:l.line_id,status:'changed',note:`${l.qty} x, ${l.fulfillment} ${l.fulfillment==='pickup'?'at '+c.store(d,l.store_id).name:''}`.trim()+(diff?`; ${diff<0?'refunded':'charged'} ${u.money(Math.abs(diff))}`:'')});
  r.touch(o,now);r.audit(ctx,d,'order.modify',o.order_id,`Line ${l.line_id} changed`);
  return {order_id:o.order_id,order:view(d,o)};
}
function cancel(ctx,d,a){
  const now=ctx.virtual_now,o=find(d,a.order_id);r.check(o,a.order_version);
  const lines=a.line_ids?.length?a.line_ids.map(id=>line(o,id)):p.active(o);
  if(!lines.length)u.fail('not_cancellable','The order is already cancelled.');
  for(const l of lines)changeable(o,l,'not_cancellable');
  for(const l of lines){c.reserve(d,l,-l.qty);l.status='cancelled';l.status_reason='customer_cancelled';}
  const refund=-p.rebook(d,o,now,'customer_cancelled');
  for(const l of lines)o.history.push({at:now,line_id:l.line_id,status:'cancelled',note:a.reason||'Cancelled by the customer'});
  r.touch(o,now);r.audit(ctx,d,'order.cancel',o.order_id,`${lines.length} line(s) cancelled, ${u.money(refund)} refunded`);
  r.notify(d,'order_cancelled','order',o.order_id,now,`Order ${o.order_id}: cancelled`,`Cancelled: ${lines.map(l=>`${l.qty} x ${l.name}`).join('; ')}. ${u.money(refund)} was refunded to your original payment method.`);
  return {order_id:o.order_id,refund_cents:refund,order:view(d,o)};
}
function setPickupPerson(ctx,d,a){
  const o=find(d,a.order_id);r.check(o,a.order_version);
  if(o.kind!=='online'||!o.lines.some(l=>l.fulfillment==='pickup'&&[...CHANGEABLE,'ready'].includes(l.status)))u.fail('not_modifiable','No line of this order is waiting for pickup.');
  if(o.lines.some(l=>l.status==='ready'))u.fail('not_modifiable','The order is ready; the pickup person can only change before that.');
  o.pickup_person=s.person(a.pickup_person);r.touch(o,ctx.virtual_now);
  o.history.push({at:ctx.virtual_now,line_id:null,status:'pickup_person',note:o.pickup_person?o.pickup_person.name+' may collect this order':'Alternate pickup person removed'});
  r.audit(ctx,d,'order.pickup_person',o.order_id,o.pickup_person?'Alternate pickup person set':'Alternate pickup person removed');
  return {order_id:o.order_id,order:view(d,o)};
}
module.exports={DONE,isOpen,status,returned,view,find,line,list,modify,cancel,setPickupPerson};
