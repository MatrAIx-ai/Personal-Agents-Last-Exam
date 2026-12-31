'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./harness.cjs');
const HINGE='LD-HW-04417',HALF='LD-HW-04418',BULB='LD-EL-30551',FILTER='LD-AP-50601',PAINT='LD-PT-20300',ACC='ld-acct-okafor',T0='2026-11-18T12:00:00-05:00';
const store=(d,sku,s)=>d.products.find(x=>x.sku===sku).stock[s];
function app(change){
  const f=fixture({change});let n=0;
  const call=(name,args)=>f.call('lifedepot.'+name,args),fails=(code,name,args)=>{const before=JSON.stringify(f.data);assert.throws(()=>call(name,args),e=>{assert.equal(e.code,code,e.message);return true;});assert.equal(JSON.stringify(f.data),before,'a rejected call changes nothing');};
  const event=(op,payload,at=f.ctx.virtual_now)=>{const from=f.data.events.length,d=f.event({event_id:'t-'+(++n),at,operation:'lifedepot.'+op,payload});return d.events.slice(from).find(e=>e.event_id);};
  const order=(id)=>f.data.orders.find(x=>x.order_id===id);
  const buy=(sku,qty=1,fulfillment='pickup',store_id='S-03',more={})=>{call('cart.add',{sku,qty,fulfillment,store_id});const {preview}=call('checkout.preview',{});return call('checkout.place',{preview_id:preview.preview_id,...more}).order;};
  return {f,call,fails,event,order,buy,sel:sku=>({account_id:ACC,sku,latest_open:true})};
}
// Catalogue and stores
test('search matches specs, filters and stock, and an unknown term is an empty list',()=>{
  const {call,fails}=app();
  assert.equal(call('search',{query:'concealed hinge 35 mm, full overlay'}).items[0].sku,HINGE);
  assert.deepEqual(call('search',{query:'zeppelin'}).items,[]);
  const e12=call('search',{department:'lighting',specs:[{name:'Bulb base',value:'E12'}]});assert.ok(e12.total>=1);assert.ok(e12.items.every(x=>x.specs['Bulb base']==='E12'));
  const cheap=call('search',{max_price_cents:2000,sort:'price_low'}).items.map(x=>x.price_cents);assert.deepEqual(cheap,[...cheap].sort((a,b)=>a-b));assert.ok(cheap.at(-1)<=2000);
  assert.ok(call('search',{in_stock_at_store:true,store_id:'S-07'}).items.every(x=>x.availability.available>0));
  assert.ok(call('search',{on_sale:true}).items.every(x=>x.was_cents>x.price_cents||x.promotion));
  assert.ok(call('search',{max_dimensions_in:{width:31}}).items.every(x=>parseFloat(x.specs.Width)<=31));
  assert.equal(call('search',{limit:2,offset:1}).items.length,2);
  fails('store_not_found','search',{store_id:'S-55'});
});
test('product, availability and store reads',()=>{
  const {call,fails}=app(),p=call('products.get',{sku:HINGE}).product;
  assert.equal(p.price_cents,1248);assert.equal(p.return_days,90);assert.ok(p.fits_with.some(x=>x.sku==='LD-HW-04420'));assert.equal(p.price_history_cents.length,23);
  const a=call('availability',{sku:HALF,store_id:'S-03'}).items[0];assert.deepEqual([a.status,a.available,a.aisle],['limited',3,'14']);
  assert.equal(call('availability',{sku:HINGE}).items.length,4);
  fails('product_not_found','products.get',{sku:'LD-XX-00000'});fails('store_not_found','availability',{sku:HINGE,store_id:'S-99'});fails('store_not_found','stores.get',{store_id:'S-99'});
  assert.equal(call('stores.list',{}).items.length,4);const s=call('stores.get',{store_id:'S-03'}).store;assert.equal(s.address.line1,'1200 Harbor Rd');assert.equal(s.open_now,true);
});
test('availability states: online only, out of stock and backordered',()=>{
  const {call}=app(d=>{const x=k=>d.products.find(p=>p.sku===k).stock;delete x(HINGE)['S-07'];x(HINGE)['S-09']={...x(HINGE)['S-01'],on_hand:0,backordered_until:null};Object.assign(x(HINGE)['S-01'],{on_hand:0,backordered_until:'2026-12-04'});});
  const by=Object.fromEntries(call('availability',{sku:HINGE}).items.map(x=>[x.store_id,x.status]));
  assert.deepEqual(by,{'S-01':'backordered','S-03':'in_stock','S-07':'online_only','S-09':'out_of_stock'});
});
// Cart and checkout
test('cart lines can be added, merged, changed and removed',()=>{
  const {call,fails}=app();
  const a=call('cart.add',{sku:HINGE,qty:2,fulfillment:'pickup'});assert.equal(call('cart.add',{sku:HINGE,fulfillment:'pickup'}).line_id,a.line_id);
  assert.equal(call('cart.get',{}).cart.lines[0].qty,3);
  const b=call('cart.add',{sku:HINGE,qty:1,fulfillment:'ship'});
  fails('duplicate_line','cart.update',{line_id:b.line_id,fulfillment:'pickup'});
  assert.equal(call('cart.update',{line_id:a.line_id,qty:1,store_id:'S-01'}).cart.lines[0].store_id,'S-01');
  fails('invalid_arguments','cart.update',{line_id:a.line_id});fails('line_not_found','cart.remove',{line_id:'CL-9999'});
  fails('insufficient_stock','cart.add',{sku:HALF,qty:4,fulfillment:'pickup',store_id:'S-03'});
  fails('fulfillment_unavailable','cart.add',{sku:PAINT,fulfillment:'ship'});fails('product_not_found','cart.add',{sku:'LD-XX-00000',fulfillment:'pickup'});
  fails('invalid_arguments','cart.add',{sku:HINGE,fulfillment:'pickup',tint:'Harbor Fog HF-212'});
  fails('conflict','cart.add',{sku:HINGE,fulfillment:'pickup',cart_version:1});
  assert.equal(call('cart.remove',{line_id:b.line_id}).cart.lines.length,1);
});
test('checkout totals add up and placing reserves stock',()=>{
  const {f,call,fails,order}=app(),before=store(f.data,HINGE,'S-03').reserved;
  fails('empty_cart','checkout.preview',{});
  call('cart.add',{sku:HINGE,qty:2,fulfillment:'pickup'});call('cart.add',{sku:BULB,fulfillment:'ship'});
  const v=call('checkout.preview',{}).preview;
  assert.deepEqual(v.totals,{subtotal_cents:4193,discount_cents:0,shipping_cents:599,delivery_cents:0,tax_cents:262,total_cents:5054});
  fails('payment_not_found','checkout.preview',{payment_id:'pay-nobody'});
  fails('preview_not_found','checkout.place',{preview_id:'PV-9999'});
  const {order_id}=call('checkout.place',{preview_id:v.preview_id,pickup_person:{name:'Sam Ortiz'}});
  assert.equal(order_id,'LD-O-1042');assert.equal(store(f.data,HINGE,'S-03').reserved,before+2);assert.equal(order(order_id).pickup_person.name,'Sam Ortiz');
  assert.equal(call('cart.get',{}).cart.lines.length,0);fails('preview_used','checkout.place',{preview_id:v.preview_id});
});
test('free shipping starts at $35 and delivery has a fee and a window',()=>{
  const {call,fails}=app();call('cart.add',{sku:BULB,qty:3,fulfillment:'ship'});assert.equal(call('checkout.preview',{}).preview.totals.shipping_cents,0);
  call('cart.add',{sku:PAINT,qty:1,fulfillment:'delivery',tint:'Oyster Shell OS-044'});
  const first=call('checkout.preview',{}),pick=first.delivery_windows[5];assert.equal(first.preview.totals.delivery_cents,7900);
  assert.equal(call('checkout.preview',{delivery_window_start:pick.start}).preview.lines[1].window_start,pick.start);
  fails('window_unavailable','checkout.preview',{delivery_window_start:'2026-11-18T03:00:00-05:00'});
});
test('a changed price, stock or cart, or an old preview, orders nothing',()=>{
  for(const change of [x=>x.event('price.changed',{sku:HINGE,price_cents:1300}),x=>x.event('stock.changed',{store_id:'S-03',sku:HINGE,on_hand:1}),x=>x.call('cart.add',{sku:HINGE,fulfillment:'pickup'})]){
    const x=app();x.call('cart.add',{sku:HINGE,qty:2,fulfillment:'pickup'});const v=x.call('checkout.preview',{}).preview;change(x);x.fails('quote_changed','checkout.place',{preview_id:v.preview_id});assert.equal(x.f.data.orders.some(o=>o.order_id==='LD-O-1042'),false);
  }
  const x=app();x.call('cart.add',{sku:HINGE,fulfillment:'pickup'});const v=x.call('checkout.preview',{}).preview;x.f.now='2026-11-18T12:30:00-05:00';x.fails('preview_expired','checkout.place',{preview_id:v.preview_id});
});
test('one order for the last units leaves none for the next',()=>{const x=app();x.buy(HALF,3);x.fails('insufficient_stock','cart.add',{sku:HALF,fulfillment:'pickup',store_id:'S-03'});});
test('a running promotion is visible before checkout and discounts the line',()=>{
  const x=app();x.f.now='2026-11-26T10:00:00-05:00';const p=x.call('products.get',{sku:'LD-TL-11960'}).product;assert.equal(p.promotion.percent_off,15);
  x.call('cart.add',{sku:'LD-TL-11960',qty:1,fulfillment:'pickup'});const v=x.call('checkout.preview',{}).preview;assert.equal(v.totals.discount_cents,Math.round(p.price_cents*.15));
  x.f.now='2026-11-30T00:00:00-05:00';assert.equal(x.call('products.get',{sku:'LD-TL-11960'}).product.promotion,null);
});
// Orders
test('an unready line can move store, quantity and method; stock and money follow',()=>{
  const x=app(),o=x.buy(HINGE,2),id=o.order_id,line_id=o.lines[0].line_id,s1=store(x.f.data,HINGE,'S-01').reserved,s3=store(x.f.data,HINGE,'S-03').reserved;
  const moved=x.call('orders.modify',{order_id:id,line_id,store_id:'S-01'}).order;assert.equal(moved.lines[0].store_id,'S-01');
  assert.deepEqual([store(x.f.data,HINGE,'S-01').reserved,store(x.f.data,HINGE,'S-03').reserved],[s1+2,s3-2]);
  const less=x.call('orders.modify',{order_id:id,line_id,qty:1}).order;assert.equal(less.adjustments.at(-1).type,'refund');assert.equal(less.adjustments.at(-1).amount_cents,1326);
  const ship=x.call('orders.modify',{order_id:id,line_id,fulfillment:'ship'}).order;assert.equal(ship.totals.shipping_cents,599);assert.equal(ship.lines[0].ready_estimate,null);
  x.fails('conflict','orders.modify',{order_id:id,line_id,qty:2,order_version:1});x.fails('insufficient_stock','orders.modify',{order_id:id,line_id,fulfillment:'pickup',store_id:'S-03',qty:99});
  x.fails('order_not_found','orders.get',{order_id:'LD-O-9999'});x.fails('line_not_found','orders.modify',{order_id:id,line_id:'CL-9999',qty:1});x.fails('invalid_arguments','orders.modify',{order_id:id,line_id});
});
test('a ready line can no longer change, and a collected one cannot be cancelled',()=>{
  const x=app(),o=x.buy(HINGE,2),a={order_id:o.order_id},line_id=o.lines[0].line_id;
  x.call('orders.set_pickup_person',{...a,pickup_person:{name:'Jordan Lee'}});assert.equal(x.call('orders.get',a).order.pickup_person.name,'Jordan Lee');
  x.event('order.ready',{selector:x.sel(HINGE)});
  x.fails('not_modifiable','orders.modify',{...a,line_id,store_id:'S-01'});x.fails('not_cancellable','orders.cancel',a);x.fails('not_modifiable','orders.set_pickup_person',{...a,pickup_person:null});
  x.event('order.picked_up',{selector:x.sel(HINGE)});x.fails('not_cancellable','orders.cancel',a);
});
test('cancelling part of an order refunds it and never adds a shipping fee',()=>{
  const x=app();x.call('cart.add',{sku:BULB,qty:2,fulfillment:'ship'});x.call('cart.add',{sku:HINGE,qty:1,fulfillment:'ship'});
  const v=x.call('checkout.preview',{}).preview,o=x.call('checkout.place',{preview_id:v.preview_id}).order;assert.equal(o.totals.shipping_cents,0);
  const c=x.call('orders.cancel',{order_id:o.order_id,line_ids:[o.lines[0].line_id]});assert.equal(c.refund_cents,3606);assert.equal(c.order.totals.shipping_cents,0);
  x.fails('not_cancellable','orders.cancel',{order_id:o.order_id,line_ids:[o.lines[0].line_id]});
  assert.equal(x.call('orders.cancel',{order_id:o.order_id}).order.status,'cancelled');assert.equal(x.order(o.order_id).totals.total_cents,0);
});
test('order and purchase lists filter by buyer, kind, date and text',()=>{
  const {call}=app();
  assert.ok(call('orders.list',{}).items.every(x=>x.kind==='online'));
  assert.deepEqual(call('purchases.list',{sku:HINGE}).items.map(x=>x.order_id),['R-S01-5521']);
  assert.ok(call('purchases.list',{buyer:'jordan'}).items.every(x=>x.placed_by.name==='Jordan Lee'));
  assert.equal(call('purchases.list',{query:'harbor fog'}).items[0].order_id,'LD-O-0734');
  assert.ok(call('purchases.list',{kind:'in_store',from:'2026-10-01',to:'2026-10-31'}).items.every(x=>x.order_id.startsWith('R-')));
  assert.ok(call('orders.list',{open_only:true}).items.every(x=>x.open));
});
// Events on orders
test('latest_open picks the newest order that can make the step',()=>{
  const x=app(),first=x.buy(HINGE,1).order_id;x.event('order.ready',{selector:x.sel(HINGE)});
  const second=x.buy(HINGE,1).order_id;
  assert.equal(x.event('order.picked_up',{selector:x.sel(HINGE)}).object_id,first,'the older order is the one that is ready');
  assert.equal(x.event('order.ready',{selector:x.sel(HINGE)}).object_id,second);
});
test('order.ready accepts a backordered pickup line',()=>{
  const x=app(),id=x.buy(HINGE,1).order_id,d=x.f.data;Object.assign(d.orders.find(o=>o.order_id===id).lines[0],{status:'backordered',backordered_until:'2026-12-01'});
  const y=app(seed=>{Object.keys(seed).forEach(k=>delete seed[k]);Object.assign(seed,d);});
  assert.equal(y.event('order.ready',{selector:y.sel(HINGE)}).outcome,'applied');assert.deepEqual([y.order(id).lines[0].status,y.order(id).lines[0].backordered_until],['ready',null]);
});
test('shipment.shipped accepts a backordered line, which could still be cancelled before',()=>{
  const x=app(),id=x.buy(BULB,3,'ship').order_id;assert.equal(x.event('item.backordered',{selector:x.sel(BULB),expected_date:'2026-12-02'}).outcome,'applied');
  assert.equal(x.order(id).lines[0].status,'backordered');
  x.event('shipment.shipped',{selector:x.sel(BULB),eta:'2026-12-05'});assert.deepEqual([x.order(id).lines[0].status,x.order(id).lines[0].eta,x.order(id).lines[0].backordered_until],['shipped','2026-12-05',null]);
  x.event('shipment.delayed',{selector:x.sel(BULB),new_eta:'2026-12-08'});assert.equal(x.order(id).lines[0].eta,'2026-12-08');
  x.event('order.delivered',{selector:x.sel(BULB)},'2026-12-08T15:00:00-05:00');assert.deepEqual([x.order(id).lines[0].status,x.order(id).lines[0].return_by],['delivered','2027-03-08']);
  const y=app(),o=y.buy(BULB,1,'ship');y.event('item.backordered',{store_id:'S-03',sku:BULB,expected_date:'2026-12-02'});const c=y.call('orders.cancel',{order_id:o.order_id});assert.equal(c.refund_cents,o.totals.total_cents);
});
test('a backorder that only touches pickup lines is a recorded no-op',()=>{const x=app();x.buy(HINGE,1);const e=x.event('item.backordered',{selector:x.sel(HINGE),expected_date:'2026-12-02'});assert.deepEqual([e.outcome,e.reason],['no_op','no_unshipped_line']);});
test('delivery windows move, also for a backordered delivery',()=>{
  const x=app(),id=x.buy(PAINT,1,'delivery').order_id;x.event('item.backordered',{selector:x.sel(PAINT),expected_date:'2026-12-02'});
  const e=x.event('order.delivered',{selector:x.sel(PAINT)});assert.equal(e.reason,'line_not_shipped');
  x.event('delivery_window.changed',{selector:x.sel(PAINT),window_start:'2026-12-03T08:00:00-05:00',window_end:'2026-12-03T10:00:00-05:00'});assert.equal(x.order(id).lines[0].status,'scheduled');
  assert.throws(()=>x.event('delivery_window.changed',{selector:x.sel(PAINT),window_start:'2026-12-03T10:00:00-05:00',window_end:'2026-12-03T08:00:00-05:00'}),{code:'invalid_event'});
});
test('events out of order, or with no match, change no order and record why',()=>{
  const x=app(),id=x.buy(HINGE,1).order_id,before=JSON.stringify(x.order(id));
  for(const [op,payload,reason] of [['order.picked_up',{selector:x.sel(HINGE)},'line_not_ready'],['shipment.shipped',{selector:x.sel(HINGE),eta:'2026-12-01'},'line_not_placed'],['shipment.delayed',{selector:x.sel(HINGE),new_eta:'2026-12-01'},'line_not_shipped'],['order.ready',{selector:x.sel('LD-TL-21410')},'no_matching_order'],['order.ready',{selector:{account_id:'ld-acct-raman',sku:HINGE,latest_open:true}},'no_matching_order'],['return.received',{selector:x.sel(HINGE),store_id:'S-03'},'no_matching_return'],['rental.picked_up',{selector:{account_id:ACC,unit_type:'SND',latest_open:true}},'no_matching_rental']]){const e=x.event(op,payload);assert.deepEqual([e.outcome,e.reason],['no_op',reason],op);}
  assert.equal(JSON.stringify(x.order(id)),before);
  assert.throws(()=>x.event('order.ready',{selector:x.sel('LD-XX-00000')}),{code:'invalid_event'});
});
test('only the household or the named person can collect',()=>{
  const x=app();x.buy(HINGE,1,'pickup','S-03',{pickup_person:{name:'Sam Ortiz'}});x.event('order.ready',{selector:x.sel(HINGE)});
  assert.equal(x.event('order.picked_up',{selector:x.sel(HINGE),picked_up_by:'A Stranger'}).reason,'person_not_allowed');
  assert.equal(x.event('order.picked_up',{selector:x.sel(HINGE),picked_up_by:'Sam Ortiz'}).outcome,'applied');
});
test('an uncollected pickup expires at closing time on day five, with a refund',()=>{
  const x=app(),o=x.buy(HINGE,2),free=()=>x.call('availability',{sku:HINGE,store_id:'S-03'}).items[0].available,n=free();x.event('order.ready',{selector:x.sel(HINGE)});
  assert.equal(x.order(o.order_id).lines[0].hold_until,'2026-11-23T22:00:00-05:00');
  x.f.now='2026-11-23T21:59:00-05:00';assert.equal(x.call('orders.get',{order_id:o.order_id}).order.lines[0].status,'ready');
  x.f.now='2026-11-23T22:00:00-05:00';assert.equal(x.call('orders.get',{order_id:o.order_id}).order.lines[0].status_reason,'hold_expired');assert.equal(free(),n+2);
  assert.equal(x.order(o.order_id).lines[0].status,'ready','a read alone stores nothing');
  assert.equal(x.event('order.picked_up',{selector:x.sel(HINGE)}).outcome,'no_op');const l=x.order(o.order_id);assert.equal(l.lines[0].status,'cancelled');assert.equal(l.adjustments[0].amount_cents,o.totals.total_cents);assert.equal(x.f.data.notifications.filter(m=>m.kind==='hold_expired').length,1);
});
test('stock and price events',()=>{
  const x=app();x.event('stock.changed',{store_id:'DC',sku:BULB,on_hand:0});x.fails('insufficient_stock','cart.add',{sku:BULB,fulfillment:'ship'});
  x.event('price.changed',{sku:HINGE,price_cents:999,ends_at:'2026-11-20T00:00:00-05:00'});let p=x.call('products.get',{sku:HINGE}).product;assert.deepEqual([p.price_cents,p.was_cents],[999,1248]);
  x.f.now='2026-11-20T00:00:00-05:00';p=x.call('products.get',{sku:HINGE}).product;assert.deepEqual([p.price_cents,p.was_cents],[1248,null]);
  assert.throws(()=>x.event('stock.changed',{store_id:'S-55',sku:HINGE,on_hand:1}),{code:'invalid_event'});
});
// Returns
const returnable=x=>{const o=x.buy(HINGE,2);x.event('order.ready',{selector:x.sel(HINGE)});x.event('order.picked_up',{selector:x.sel(HINGE)});return {order_id:o.order_id,line_id:o.lines[0].line_id,reason:'not_needed',refund_method:'original_payment',dropoff_store:'S-03'};};
test('eligibility explains each purchase',()=>{
  const {call,fails}=app(),e=call('returns.eligibility',{order_id:'LD-O-0921'}).items[0];assert.deepEqual([e.eligible,e.return_by],[true,'2027-01-18']);
  assert.equal(call('returns.eligibility',{sku:HINGE}).items[0].reason,'return_window_closed');fails('purchase_not_found','returns.eligibility',{sku:'LD-OD-70010'});fails('invalid_arguments','returns.eligibility',{});
  fails('purchase_not_found','returns.start',{order_id:'LD-O-9999',line_id:'CL-1',reason:'other',refund_method:'store_credit',dropoff_store:'S-03'});
});
test('return, receipt, inspection and refund to the original payment',()=>{
  const x=app(),a=returnable(x);x.fails('invalid_arguments','returns.start',{...a,qty:3});x.fails('store_not_found','returns.start',{...a,dropoff_store:'S-99'});
  const r=x.call('returns.start',{...a,qty:1});x.fails('return_not_found','returns.get',{return_id:'RET-9999'});
  assert.equal(x.event('return.inspected',{selector:x.sel(HINGE),outcome:'approved'}).reason,'return_not_received');
  x.event('return.received',{selector:x.sel(HINGE),store_id:'S-01'});x.event('return.inspected',{selector:x.sel(HINGE),outcome:'approved'});
  const done=x.call('returns.get',{return_id:r.return_id}).items[0];assert.deepEqual([done.status,done.refund_cents,done.received_store],['refunded',1326,'S-01']);assert.equal(x.order(a.order_id).adjustments.at(-1).method,'original_payment');
  x.call('returns.start',a);x.fails('already_returned','returns.start',a);
});
test('store credit goes to the account, and a rejected return can be tried again',()=>{
  const x=app(),a={...returnable(x),refund_method:'store_credit'};x.call('returns.start',a);x.event('return.received',{selector:x.sel(HINGE),store_id:'S-03'});
  x.event('return.inspected',{selector:x.sel(HINGE),outcome:'rejected',reason:'Installed and scratched'});assert.equal(x.f.data.account.store_credit_cents,0);assert.equal(x.f.data.returns.at(-1).outcome_reason,'Installed and scratched');
  x.call('returns.start',a);x.event('return.received',{selector:x.sel(HINGE),store_id:'S-03'});x.event('return.inspected',{selector:x.sel(HINGE),outcome:'approved'});assert.equal(x.f.data.account.store_credit_cents,2652);
});
test('a return lapses when the item does not reach the store in its window',()=>{
  const x=app(),e=x.call('returns.eligibility',{order_id:'LD-O-0921'}).items[0],a={order_id:'LD-O-0921',line_id:e.line_id,reason:'not_needed',refund_method:'original_payment',dropoff_store:'S-03'};
  const {return_id}=x.call('returns.start',a);x.f.now='2027-01-18T23:59:00-05:00';assert.equal(x.call('returns.get',{return_id}).items[0].status,'started');
  x.f.now='2027-01-19T00:00:00-05:00';assert.equal(x.call('returns.get',{return_id}).items[0].status,'lapsed');x.fails('return_window_closed','returns.start',a);
  assert.equal(x.event('return.received',{selector:{return_id},store_id:'S-03'}).outcome,'no_op');
});
// Rentals
const SAT={unit_id:'RT-SND-03',start:'2026-11-28T09:00:00-05:00',end:'2026-11-29T09:00:00-05:00'},unblock=d=>{for(const m of d.rental_units)m.blocks=[];};
test('rental search quotes a period and flags booked units',()=>{
  const {call,fails}=app(unblock);const s=call('rentals.search',{query:'drum sander',store_id:'S-03',start:SAT.start,end:SAT.end}).items;assert.ok(s.length>=1);assert.equal(s[0].quote.rental_cents,7200);
  call('rentals.reserve',SAT);const again=call('rentals.search',{unit_type:'SND',start:SAT.start,end:SAT.end}).items;assert.equal(again.find(x=>x.unit_id===SAT.unit_id).available,false);
  assert.ok(call('rentals.search',{unit_type:'SND',start:SAT.start,end:SAT.end,available_only:true}).items.every(x=>x.unit_id!==SAT.unit_id));fails('invalid_arguments','rentals.search',{start:SAT.start});
});
test('rental price: weeks, days, then four hours or one more day',()=>{
  const q=(end)=>app(unblock).call('rentals.search',{unit_type:'SND',store_id:'S-03',start:SAT.start,end}).items[0].quote.rental_cents;
  assert.equal(q('2026-11-28T13:00:00-05:00'),4500);assert.equal(q('2026-11-28T14:00:00-05:00'),7200);assert.equal(q('2026-11-29T13:00:00-05:00'),11700);assert.equal(q('2026-12-05T09:00:00-05:00'),28800);assert.equal(q('2026-12-04T09:00:00-05:00'),28800);
});
test('reservation errors, extension and cancellation',()=>{
  const x=app(unblock),{rental_id}=x.call('rentals.reserve',SAT);x.fails('unit_unavailable','rentals.reserve',SAT);x.fails('unit_not_found','rentals.reserve',{...SAT,unit_id:'RT-SND-99'});
  x.fails('invalid_time','rentals.reserve',{...SAT,end:'2026-11-28T10:00:00-05:00'});x.fails('invalid_time','rentals.reserve',{...SAT,start:'2026-11-01T09:00:00-05:00',end:'2026-11-02T09:00:00-05:00'});x.fails('store_closed','rentals.reserve',{unit_id:'RT-SND-03',start:'2026-12-02T04:00:00-05:00',end:'2026-12-02T12:00:00-05:00'});
  x.call('rentals.reserve',{unit_id:SAT.unit_id,start:'2026-11-30T09:00:00-05:00',end:'2026-12-01T09:00:00-05:00'});
  assert.equal(x.call('rentals.extend',{rental_id,end:'2026-11-30T09:00:00-05:00'}).rental.charges.rental_cents,14400);x.fails('unit_unavailable','rentals.extend',{rental_id,end:'2026-11-30T12:00:00-05:00'});
  x.fails('conflict','rentals.cancel',{rental_id,rental_version:1});const c=x.call('rentals.cancel',{rental_id}).rental;assert.deepEqual([c.status,c.deposit_status,c.charges.total_cents],['cancelled','released',0]);
  x.fails('not_cancellable','rentals.cancel',{rental_id});x.fails('rental_not_found','rentals.get',{rental_id:'RT-9999'});
});
test('handover is an event in both directions and stops the late fee',()=>{
  const x=app(unblock),{rental_id}=x.call('rentals.reserve',SAT),sel={account_id:ACC,unit_type:'SND',latest_open:true};
  x.fails('not_picked_up','rentals.return',{rental_id});assert.equal(x.event('rental.returned',{selector:sel}).reason,'rental_not_out');
  x.event('rental.picked_up',{selector:sel},SAT.start);x.fails('not_cancellable','rentals.cancel',{rental_id});
  x.f.now='2026-11-29T09:30:00-05:00';assert.equal(x.call('rentals.get',{rental_id}).items[0].charges.late_fee_cents,0,'30 minutes of grace');
  x.f.now='2026-11-29T11:10:00-05:00';assert.equal(x.call('rentals.get',{rental_id}).items[0].charges.late_fee_cents,5400);x.fails('rental_overdue','rentals.extend',{rental_id,end:'2026-11-30T09:00:00-05:00'});
  const asked=x.call('rentals.return',{rental_id}).rental;assert.equal(asked.status,'out');assert.ok(asked.return_requested_at);
  x.event('rental.returned',{selector:{rental_id}},'2026-11-29T12:10:00-05:00');const r=x.call('rentals.get',{rental_id}).items[0];assert.deepEqual([r.status,r.deposit_status,r.charges.late_fee_cents,r.charges.total_cents],['returned','released',7200,15300]);
});
test('an uncollected reservation is a no-show, and a broken unit cancels bookings',()=>{
  const x=app(unblock),{rental_id}=x.call('rentals.reserve',SAT);x.f.now=SAT.end;const r=x.call('rentals.get',{rental_id}).items[0];assert.deepEqual([r.status,r.charges.total_cents,r.deposit_status],['no_show',0,'released']);
  const y=app(unblock),b=y.call('rentals.reserve',SAT).rental_id;y.event('rental_unit.unavailable',{unit_id:SAT.unit_id,from:'2026-11-27T00:00:00-05:00',to:'2026-12-01T00:00:00-05:00'});
  assert.deepEqual([y.call('rentals.get',{rental_id:b}).items[0].status,y.f.data.notifications.at(-1).kind],['cancelled','rental_cancelled']);y.fails('unit_unavailable','rentals.reserve',SAT);
});
// Lists and account
test('project lists',()=>{
  const {call,fails}=app(),a=call('lists.add_item',{sku:HINGE,qty:2,list_name:'Pantry'}),list_id=a.list_id;assert.equal(call('lists.add_item',{sku:HINGE,list_id}).list.items[0].qty,3);
  fails('duplicate_list','lists.add_item',{sku:HINGE,list_name:'pantry'});fails('invalid_arguments','lists.add_item',{sku:HINGE});fails('list_not_found','lists.get',{list_id:'LIST-9999'});fails('item_not_found','lists.remove_item',{list_id,sku:BULB});
  assert.equal(call('lists.remove_item',{list_id,sku:HINGE}).list.items.length,0);
});
test('account shows members, stored cards and open work',()=>{const a=app().call('account.get',{}).account;assert.deepEqual([a.home_store,a.members.length,a.payment_methods.length],['S-03',2,2]);assert.equal(a.store_credit_cents,0);});
test('every step leaves one notification with a stable ID',()=>{const x=app();returnable(x);const ids=x.f.data.notifications.map(n=>n.notification_id);assert.deepEqual(ids,['LD-O-1042.order_confirmation.1','LD-O-1042.order_ready.1','LD-O-1042.order_picked_up.1']);assert.match(x.f.data.notifications[1].text,/1200 Harbor Rd/);});
test('diagnostics are optional and hold no customer text',()=>{const x=app();x.buy(HINGE,1,'pickup','S-03',{pickup_person:{name:'Sam Ortiz'}});assert.ok(x.f.logs.length);assert.ok(!JSON.stringify(x.f.logs).includes('Ortiz'));assert.deepEqual(fixture({logging:false}).logs,[]);});
test('the clock of the fixture',()=>assert.equal(Date.parse(app().f.ctx.virtual_now),Date.parse(T0)));
