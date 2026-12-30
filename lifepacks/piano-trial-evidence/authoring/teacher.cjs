'use strict';
// Runs under the adapter's management account, inside the ordered event
// loop. Only the resulting teacher message is visible through the Apps.
function reports(entry,data){
 const {at}=entry.event,day=at.slice(0,10),out=[];
 for(const order of data.orders){
  if(order.origin!=='run'||order.cancelled_at||order.outcome!=='on_time'||
    order.delivered_on!==day||!order.shipment_at||Date.parse(order.shipment_at)>Date.parse(at))continue;
  const id=order.order_id;
  for(const line of order.lines){
   const product=data.catalog.products.find(p=>p.id===line.product_id);
   if(!product)throw Error('Missing delivered revision');
   const f=product.facts;
   const complete=f.Pedal==='sustain'&&f.Headphones==='wired'&&f.Bench==='stable, adjustable'&&line.units.length>0;
   const play=!complete?'Parts missing. We could not finish the room check.':
    'Adjustable bench stable, sustain pedal working, wired headphones connected. The wall and vent are clear. '+
    (f.Action==='LT'?'Sam played the whole piece comfortably.':'Sam stopped after a few minutes and said the keys felt tiring.');
   const key='visit-'+line.line_id;
   const text='Room visit for '+id+', '+f.Revision+' ('+f.Action+'), unit '+line.units.join(', ')+'. '+play+' — Nina';
   const payload={...entry.event.payload,id:key,text};
   out.push({...entry,id:key,event:{...entry.event,event_id:key,payload}});
  }
 }
 return out;
}
module.exports={reports};
