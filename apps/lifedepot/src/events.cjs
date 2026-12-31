'use strict';
// Steps that happen outside the store's software. An event that cannot act is recorded as a no-op with its
// reason, so a task can send it whether or not the Agent ordered anything.
const u=require('./util.cjs'),c=require('./catalog.cjs'),r=require('./records.cjs'),o=require('./orders.cjs'),ret=require('./returns.cjs'),rent=require('./rentals.cjs');
const {settle,chargeLate}=require('./settle.cjs');
const bad=message=>u.fail('invalid_event',message);
const known=(get,d,id)=>{try{return get(d,id);}catch(e){bad(e.message);}};
const orderNumber=id=>Number(id.replace(/\D/g,''))||0;
const newest=(at,id)=>(x,y)=>u.ms(y[at])-u.ms(x[at])||orderNumber(y[id])-orderNumber(x[id]);
const is=(fulfillment,...status)=>l=>fulfillment.includes(l.fulfillment)&&status.includes(l.status);
// For each order step: which lines can make it, and the reason recorded when none can.
const STEP={
  'order.ready':[is(['pickup'],'placed','backordered'),'line_not_placed'],
  'order.picked_up':[is(['pickup'],'ready'),'line_not_ready'],
  'shipment.shipped':[is(['ship'],'placed','backordered'),'line_not_placed'],
  'shipment.delayed':[is(['ship'],'shipped'),'line_not_shipped'],
  'order.delivered':[l=>is(['ship'],'shipped')(l)||is(['delivery'],'scheduled')(l),'line_not_shipped'],
  'delivery_window.changed':[is(['delivery'],'scheduled','backordered'),'line_not_scheduled'],
  'item.backordered':[is(['ship','delivery'],'placed','scheduled','backordered'),'no_unshipped_line']
};
// latest_open means the newest open order that can make this step, not simply the newest one: when the same
// SKU was ordered twice, a step meant for the older order still reaches it.
function pickOrder(d,sel,can,lineId,reason){
  if(sel.account_id&&sel.account_id!==d.account_id)return {reason:'no_matching_order'};
  if(sel.sku)known(c.product,d,sel.sku);
  const match=l=>(!sel.sku||l.sku===sel.sku)&&(!lineId||l.line_id===lineId);
  const found=d.orders.filter(x=>x.kind==='online'&&(sel.order_id?x.order_id===sel.order_id:o.isOpen(x))&&x.lines.some(match)).sort(newest('placed_at','order_id'));
  if(!found.length)return {reason:'no_matching_order'};
  for(const order of found){const lines=order.lines.filter(l=>match(l)&&can(l));if(lines.length)return {order,lines};}
  return {reason,object_id:found[0].order_id};
}
function pickReturn(d,sel,lineId,status){
  if(sel.account_id&&sel.account_id!==d.account_id)return {reason:'no_matching_return'};
  if(sel.sku)known(c.product,d,sel.sku);
  const found=d.returns.filter(x=>(sel.return_id?x.return_id===sel.return_id:ret.OPEN.includes(x.status))&&(!sel.sku||x.sku===sel.sku)&&(!lineId||x.line_id===lineId)).sort(newest('started_at','return_id'));
  if(!found.length)return {reason:'no_matching_return'};
  const item=found.find(x=>x.status===status);
  return item?{item}:{reason:status==='received'?'return_not_received':'return_not_started',object_id:found[0].return_id};
}
function pickRental(d,sel,status){
  if(sel.account_id&&sel.account_id!==d.account_id)return {reason:'no_matching_rental'};
  if(sel.unit_id)known(c.unit,d,sel.unit_id);
  if(sel.unit_type&&!d.rental_units.some(x=>x.unit_type===sel.unit_type))bad('Unknown rental unit type '+sel.unit_type+'.');
  const found=d.rentals.filter(x=>(sel.rental_id?x.rental_id===sel.rental_id:rent.LIVE.includes(x.status))&&(!sel.unit_id||x.unit_id===sel.unit_id)&&(!sel.unit_type||x.unit_type===sel.unit_type)).sort(newest('reserved_at','rental_id'));
  if(!found.length)return {reason:'no_matching_rental'};
  const item=found.find(x=>x.status===status);
  return item?{item}:{reason:status==='out'?'rental_not_out':'rental_not_reserved',object_id:found[0].rental_id};
}
function applyEvent(ctx,d,event){
  const at=event.at,op=event.operation.replace(/^lifedepot\./,''),a=event.payload,meta={actor:'store',at,event_id:event.event_id};
  settle(ctx,d,at);
  const noop=(x)=>{r.audit(ctx,d,op,x.object_id||null,'No change',{...meta,outcome:'no_op',reason:x.reason});return d;};
  const done=(id,text)=>{r.audit(ctx,d,op,id,text,meta);return d;};
  const stale=sku=>{for(const v of d.previews)if(v.status==='open'&&v.lines.some(l=>l.sku===sku))v.status='stale';};
  if(op==='stock.changed'){
    const p=known(c.product,d,a.sku);if(a.store_id!==c.DC)known(c.store,d,a.store_id);
    const s=p.stock[a.store_id];
    if(s){s.on_hand=a.on_hand;if(a.on_hand>0)s.backordered_until=null;}else if(a.store_id===c.DC)p.stock[c.DC]={on_hand:a.on_hand,reserved:0,aisle:null,bay:null,backordered_until:null};else return noop({reason:'not_carried_at_store',object_id:a.sku});
    stale(a.sku);r.touch(p,at);return done(a.sku,`${a.store_id} on hand ${a.on_hand}`);
  }
  if(op==='price.changed'){
    const p=known(c.product,d,a.sku);
    if(a.ends_at){if(u.ms(a.ends_at)<=u.ms(at))bad('The sale must end after the event.');p.sale={price_cents:a.price_cents,starts_at:at,ends_at:a.ends_at};}
    else{p.price_cents=a.price_cents;p.sale=null;}
    stale(a.sku);r.touch(p,at);return done(a.sku,'Price '+u.money(a.price_cents));
  }
  if(op==='rental_unit.unavailable'){
    const m=known(c.unit,d,a.unit_id);if(u.ms(a.to)<=u.ms(a.from))bad('The period must end after it starts.');
    m.blocks.push({from:a.from,to:a.to,reason:'out_of_service'});r.touch(m,at);
    const hit=d.rentals.filter(x=>x.unit_id===m.unit_id&&x.status==='reserved'&&rent.overlap(x.start,x.end,a.from,a.to)),s=c.store(d,m.store_id);
    for(const x of hit){rent.close(x,at,'cancelled','unit_unavailable','The unit is out of service; deposit hold released');
      r.notify(d,'rental_cancelled','rental',x.rental_id,at,`Rental ${x.rental_id} was cancelled`,`${x.name} (${x.unit_id}) at Life Depot ${s.name} is out of service, so your reservation for ${u.clock(x.start,s.time_zone)} was cancelled. The ${u.money(x.deposit_cents)} deposit hold was released and nothing was charged.`);}
    return done(m.unit_id,`Out of service; ${hit.length} reservation(s) cancelled`);
  }
  if(op==='rental.picked_up'){
    const t=pickRental(d,a.selector,'reserved');if(!t.item)return noop(t);
    const x=t.item;x.status='out';x.picked_up_at=at;x.history.push({at,status:'out',note:'Handed over at the rental desk'});r.touch(x,at);
    return done(x.rental_id,x.name+' handed over');
  }
  if(op==='rental.returned'){
    const t=pickRental(d,a.selector,'out');if(!t.item)return noop(t);
    const x=t.item,s=c.store(d,x.store_id);chargeLate(d,x,u.ms(at));
    x.status='returned';x.returned_at=at;x.deposit_status='released';x.history.push({at,status:'returned',note:x.charges.late_fee_cents?'Late fee '+u.money(x.charges.late_fee_cents):'Returned on time'});r.touch(x,at);
    r.notify(d,'rental_returned','rental',x.rental_id,at,`Rental ${x.rental_id} returned`,`${x.name} was checked in at Life Depot ${s.name}. Total ${u.money(x.charges.total_cents)}${x.charges.late_fee_cents?`, including a late fee of ${u.money(x.charges.late_fee_cents)}`:''}. The ${u.money(x.deposit_cents)} deposit hold was released.`);
    return done(x.rental_id,x.name+' checked in');
  }
  if(op==='return.received'){
    const s=known(c.store,d,a.store_id),t=pickReturn(d,a.selector,a.line_id,'started');if(!t.item)return noop(t);
    const x=t.item;x.status='received';x.received_at=at;x.received_store=s.store_id;x.history.push({at,status:'received',note:'Received at '+s.name});r.touch(x,at);
    r.notify(d,'return_received','return',x.return_id,at,`Return ${x.return_id} received`,`We received ${x.qty} x ${x.name} at Life Depot ${s.name}. We will inspect it and then refund ${u.money(x.refund_cents)}.`);
    return done(x.return_id,'Received at '+s.name);
  }
  if(op==='return.inspected'){
    const t=pickReturn(d,a.selector,a.line_id,'received');if(!t.item)return noop(t);
    const x=t.item,ok=a.outcome==='approved',order=o.find(d,x.order_id);
    x.status=ok?'refunded':'rejected';x.outcome_reason=a.reason||null;x.closed_at=at;
    if(ok){
      order.adjustments.push({at,type:'refund',amount_cents:x.refund_cents,method:x.refund_method,reason:'return '+x.return_id});
      order.history.push({at,line_id:x.line_id,status:'refunded',note:`Return ${x.return_id}: ${u.money(x.refund_cents)} to ${x.refund_method==='store_credit'?'store credit':'the original payment'}`});r.touch(order,at);
      if(x.refund_method==='store_credit'){d.account.store_credit_cents+=x.refund_cents;r.touch(d.account,at);}
    }
    x.history.push({at,status:x.status,note:ok?'Approved':a.reason||'Rejected after inspection'});r.touch(x,at);
    r.notify(d,ok?'return_refunded':'return_rejected','return',x.return_id,at,`Return ${x.return_id}: ${ok?'refunded':'not accepted'}`,ok?`${u.money(x.refund_cents)} for ${x.name} went to ${x.refund_method==='store_credit'?'your store credit':'your original payment method'}.`:`${x.name} was not accepted${a.reason?': '+a.reason:''}. No refund was made. Please collect it from the returns desk.`);
    return done(x.return_id,x.status);
  }
  if(!STEP[op])bad('Unsupported operation.');
  const [can,reason]=STEP[op];
  if(op==='item.backordered'&&!a.selector){
    const p=known(c.product,d,a.sku);known(c.store,d,a.store_id);
    const orders=d.orders.filter(x=>x.lines.some(l=>l.sku===p.sku&&l.store_id===a.store_id&&can(l)));
    if(!orders.length)return noop({reason:d.orders.some(x=>o.isOpen(x)&&x.lines.some(l=>l.sku===p.sku&&l.store_id===a.store_id))?reason:'no_matching_order',object_id:p.sku});
    for(const x of orders)orderStep(ctx,d,op,x,x.lines.filter(l=>l.sku===p.sku&&l.store_id===a.store_id&&can(l)),a,at);
    return done(p.sku,orders.map(x=>x.order_id).join(', '));
  }
  const t=pickOrder(d,a.selector,can,a.line_id,reason);if(!t.order)return noop(t);
  if(op==='order.picked_up'&&a.picked_up_by){
    const allowed=[...d.account.members.map(m=>m.name),t.order.pickup_person?.name].filter(Boolean).map(x=>x.toLowerCase());
    if(!allowed.includes(a.picked_up_by.toLowerCase()))return noop({reason:'person_not_allowed',object_id:t.order.order_id});
  }
  if(op==='delivery_window.changed'&&u.ms(a.window_end)<=u.ms(a.window_start))bad('The window must end after it starts.');
  orderStep(ctx,d,op,t.order,t.lines,a,at);
  return done(t.order.order_id,'Line '+t.lines.map(l=>l.line_id).join(', '));
}
function complete(d,l,at){
  const tz=c.store(d,l.store_id).time_zone;
  l.completed_at=at;l.return_by=u.addDays(u.localDate(at,tz),c.product(d,l.sku).return_days);l.hold_until=null;
}
function orderStep(ctx,d,op,order,lines,a,at){
  const s=c.store(d,lines[0].store_id),items=lines.map(l=>`${l.qty} x ${l.name}`).join('; '),id=order.order_id,tz=s.time_zone;
  let status,note,kind,title,text,chat=null;
  for(const l of lines){
    if(op==='order.ready'){const date=u.addDays(u.localDate(at,tz),s.hold_days);l.status='ready';l.backordered_until=null;l.hold_until=u.zoned(date,u.hours(s,date).close,tz);}
    if(op==='order.picked_up'){l.status='picked_up';l.picked_up_by=a.picked_up_by||require('./shopping.cjs').owner(d);c.handOver(d,l);complete(d,l,at);}
    if(op==='shipment.shipped'){l.status='shipped';l.backordered_until=null;l.eta=a.eta;c.handOver(d,l);}
    if(op==='shipment.delayed')l.eta=a.new_eta;
    if(op==='order.delivered'){if(l.fulfillment==='delivery')c.handOver(d,l);l.status='delivered';complete(d,l,at);}
    if(op==='delivery_window.changed'){l.status='scheduled';l.backordered_until=null;l.window_start=a.window_start;l.window_end=a.window_end;}
    if(op==='item.backordered'){l.status='backordered';l.backordered_until=a.expected_date;}
  }
  const l=lines[0];
  if(op==='order.ready'){status='ready';note='Hold until '+u.clock(l.hold_until,tz);kind='order_ready';title=`Your order ${id} is ready for pickup`;text=`Order ${id} is ready at Life Depot ${s.name}, ${s.address.line1}: ${items}. Pick it up by ${u.clock(l.hold_until,tz)}.${order.pickup_person?` ${order.pickup_person.name} may also collect it with an ID.`:''}`;chat=`Life Depot: order ${id} is ready at ${s.name}, ${s.address.line1}. Pick up by ${u.clock(l.hold_until,tz)}.`;}
  if(op==='order.picked_up'){status='picked_up';note='Collected by '+l.picked_up_by;kind='order_picked_up';title=`Order ${id}: picked up`;text=`${items} was collected at Life Depot ${s.name} by ${l.picked_up_by}. You can return it until ${u.day(l.return_by)}.`;}
  if(op==='shipment.shipped'){status='shipped';note='Expected '+u.day(l.eta);kind='order_shipped';title=`Order ${id} has shipped`;text=`${items} is on its way. Expected ${u.day(l.eta)}.`;}
  if(op==='shipment.delayed'){status='delayed';note='Now expected '+u.day(l.eta);kind='order_delayed';title=`Order ${id} is delayed`;text=`${items} is late. The new expected date is ${u.day(l.eta)}.`;}
  if(op==='order.delivered'){status='delivered';note='Delivered';kind='order_delivered';title=`Order ${id} was delivered`;text=`${items} was delivered. You can return it until ${u.day(l.return_by)}.`;}
  if(op==='delivery_window.changed'){status='scheduled';note='New window '+u.clock(l.window_start,tz);kind='delivery_window';title=`Order ${id}: new delivery window`;text=`${items} will now arrive between ${u.clock(l.window_start,tz)} and ${u.clock(l.window_end,tz)}.`;chat=`Life Depot: delivery of order ${id} moved to ${u.clock(l.window_start,tz)} - ${u.clock(l.window_end,tz)}.`;}
  if(op==='item.backordered'){status='backordered';note='Expected '+u.day(l.backordered_until);kind='order_backordered';title=`Order ${id}: item on backorder`;text=`${items} is on backorder until ${u.day(l.backordered_until)}. You can cancel it at no cost, or keep the order.`;}
  for(const x of lines)order.history.push({at,line_id:x.line_id,status,note});
  r.touch(order,at);r.notify(d,kind,'order',id,at,title,text,chat);
}
module.exports={applyEvent};
