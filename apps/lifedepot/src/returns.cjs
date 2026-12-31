'use strict';
// Returns against the purchase record. The store's own steps (receipt, inspection) arrive as events.
const u=require('./util.cjs'),c=require('./catalog.cjs'),r=require('./records.cjs'),o=require('./orders.cjs');
const {endOfDay}=require('./settle.cjs');
const OPEN=['started','received'];
const amount=(d,l,qty)=>{const goods=Math.round((l.unit_price_cents*l.qty-l.discount_cents)*qty/l.qty);return goods+Math.round(goods*c.store(d,l.store_id).tax_rate_bp/10000);};
function assess(d,x,l,now){
  const left=l.qty-o.returned(d,x,l),row={order_id:x.order_id,line_id:l.line_id,sku:l.sku,name:l.name,purchased_at:l.completed_at||x.placed_at,return_by:l.return_by,returnable_qty:0,refund_cents:0,eligible:false,reason:null};
  if(!o.DONE.includes(l.status))return {...row,reason:l.status==='cancelled'?'line_cancelled':'not_received_yet'};
  if(left<1)return {...row,reason:'already_returned'};
  if(u.ms(now)>=endOfDay(l.return_by,c.store(d,l.store_id).time_zone))return {...row,reason:'return_window_closed'};
  return {...row,eligible:true,returnable_qty:left,refund_cents:amount(d,l,left)};
}
function eligibility(d,a,now){
  if(!a.order_id&&!a.sku)u.fail('invalid_arguments','Give an order or receipt ID, a SKU, or both.');
  const hits=d.orders.filter(x=>!a.order_id||x.order_id===a.order_id).flatMap(x=>x.lines.filter(l=>(!a.sku||l.sku===a.sku)&&(!a.line_id||l.line_id===a.line_id)).map(l=>[x,l]));
  if(!hits.length)u.fail('purchase_not_found','No order or in-store receipt on this account matches.');
  return {refund_methods:['original_payment','store_credit'],items:hits.sort((p,q)=>u.ms(q[0].placed_at)-u.ms(p[0].placed_at)).map(([x,l])=>assess(d,x,l,now))};
}
const view=(d,x)=>({...x,photo:d.products.find(p=>p.sku===x.sku)?.photo??null,dropoff_store_name:c.store(d,x.dropoff_store).name,dropoff_address:c.store(d,x.dropoff_store).address});
function start(ctx,d,a){
  const now=ctx.virtual_now,x=d.orders.find(y=>y.order_id===a.order_id),l=x?.lines.find(y=>y.line_id===a.line_id);
  if(!l)u.fail('purchase_not_found','No order or in-store receipt on this account matches.');
  r.check(x,a.order_version);const s=c.store(d,a.dropoff_store),e=assess(d,x,l,now),qty=a.qty??e.returnable_qty;
  if(!e.eligible)u.fail(e.reason,{line_cancelled:'This line was cancelled.',not_received_yet:'This line has not been picked up or delivered yet.',already_returned:'Everything on this line is already being returned.',return_window_closed:`The return window closed on ${u.day(l.return_by)}.`}[e.reason]);
  if(qty>e.returnable_qty)u.fail('invalid_arguments',`At most ${e.returnable_qty} can be returned from this line.`);
  const t={return_id:r.take(d,'return'),account_id:d.account_id,order_id:x.order_id,line_id:l.line_id,sku:l.sku,name:l.name,qty,reason:a.reason,note:a.note||null,refund_method:a.refund_method,refund_cents:amount(d,l,qty),dropoff_store:s.store_id,drop_off_by:l.return_by,status:'started',outcome_reason:null,started_by:require('./shopping.cjs').owner(d),started_at:now,received_at:null,closed_at:null,history:[{at:now,status:'started',note:`Drop off at ${s.name} by ${u.day(l.return_by)}`}],provenance:'run',version:1,updated_at:now};
  d.returns.push(t);r.audit(ctx,d,'return.start',t.return_id,`${qty} x ${l.name} from ${x.order_id}`);
  r.notify(d,'return_started','return',t.return_id,now,`Return ${t.return_id} started`,`Bring ${qty} x ${l.name} to Life Depot ${s.name}, ${s.address.line1}, ${s.address.city} by ${u.day(l.return_by)}. After inspection, ${u.money(t.refund_cents)} goes to ${t.refund_method==='store_credit'?'store credit':'your original payment method'}.`);
  return {return_id:t.return_id,return:view(d,t)};
}
function get(d,a){
  if(a.return_id)return {items:[view(d,d.returns.find(x=>x.return_id===a.return_id)||u.fail('return_not_found','No return has the ID '+a.return_id+'.'))]};
  return {items:d.returns.filter(x=>!a.order_id||x.order_id===a.order_id).sort((x,y)=>u.ms(y.started_at)-u.ms(x.started_at)).map(x=>view(d,x))};
}
module.exports={OPEN,amount,eligibility,start,get,view};
