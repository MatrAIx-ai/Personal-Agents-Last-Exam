'use strict';
// Quotes and order totals. Tax is a fixed rate per store on goods only; fees are untaxed.
const u=require('./util.cjs'),c=require('./catalog.cjs');
const net=l=>l.unit_price_cents*l.qty-l.discount_cents;
const active=o=>o.lines.filter(l=>l.status!=='cancelled');
function tax(d,lines){
  const by=new Map();for(const l of lines)by.set(l.store_id,(by.get(l.store_id)||0)+net(l));
  return [...by].reduce((s,[id,sum])=>s+Math.round(sum*c.store(d,id).tax_rate_bp/10000),0);
}
function fees(d,lines,kept={}){
  const ship=lines.filter(l=>l.fulfillment==='ship'),del=[...new Set(lines.filter(l=>l.fulfillment==='delivery').map(l=>l.store_id))];
  return {shipping_cents:!ship.length?0:kept.shipping_cents??(ship.reduce((s,l)=>s+net(l),0)>=d.settings.free_shipping_min_cents?0:d.settings.shipping_fee_cents),
    delivery_cents:del.reduce((s,id)=>s+c.store(d,id).delivery_fee_cents,0)};
}
function totals(d,lines,kept){
  const f=fees(d,lines,kept),subtotal_cents=lines.reduce((s,l)=>s+l.unit_price_cents*l.qty,0),discount_cents=lines.reduce((s,l)=>s+l.discount_cents,0),tax_cents=tax(d,lines);
  return {subtotal_cents,discount_cents,...f,tax_cents,total_cents:subtotal_cents-discount_cents+f.shipping_cents+f.delivery_cents+tax_cents};
}
function discount(d,p,unitPrice,qty,now){return Math.round(unitPrice*qty*(c.promotion(d,p,now)?.percent_off||0)/100);}
// Recompute an order after its lines changed, and book the difference as a refund or a charge.
// Shipping agreed at checkout is kept: cancelling one line never adds a fee to the others.
function rebook(d,o,at,reason,{firstShipLine=false}={}){
  const before=o.totals.total_cents;
  o.totals=totals(d,active(o),firstShipLine?{}:{shipping_cents:o.totals.shipping_cents});
  const diff=o.totals.total_cents-before;
  if(diff)o.adjustments.push({at,type:diff<0?'refund':'charge',amount_cents:Math.abs(diff),method:'original_payment',reason});
  return diff;
}
module.exports={net,active,tax,fees,totals,discount,rebook};
