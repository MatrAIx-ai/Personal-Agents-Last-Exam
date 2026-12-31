'use strict';
// Tool and truck rental. Handover in both directions is physical, so the store records it with events;
// rentals.return only tells the store that the customer is bringing the machine back.
const u=require('./util.cjs'),c=require('./catalog.cjs'),r=require('./records.cjs');
const LIVE=['reserved','out'];
const overlap=(a,b,from,to)=>u.ms(a)<u.ms(to)&&u.ms(from)<u.ms(b);
// Whole weeks and days first. What is left costs the four-hour rate up to four hours, otherwise one more day.
function charge(x,start,end){
  const total=Math.ceil((u.ms(end)-u.ms(start))/u.HOUR),weeks=Math.floor(total/168),days=Math.floor(total%168/24),rest=total%24;
  return weeks*x.rates.week_cents+Math.min(x.rates.week_cents,days*x.rates.day_cents+(rest>4?x.rates.day_cents:rest>0?x.rates.four_hour_cents:0));
}
function busy(d,x,start,end,except){
  return x.blocks.some(b=>overlap(b.from,b.to,start,end))||d.rentals.some(y=>y!==except&&y.unit_id===x.unit_id&&LIVE.includes(y.status)&&overlap(y.start,y.end,start,end));
}
function period(d,storeId,start,end,now){
  const s=c.store(d,storeId),len=u.ms(end)-u.ms(start),date=u.localDate(start,s.time_zone),h=u.hours(s,date);
  if(!(len>0))u.fail('invalid_time','The rental must end after it starts.');
  if(len<4*u.HOUR||len>28*24*u.HOUR)u.fail('invalid_time','A rental lasts from 4 hours to 28 days.');
  if(u.ms(start)<u.ms(now))u.fail('invalid_time','The rental cannot start in the past.');
  if(u.ms(start)<u.ms(u.zoned(date,h.open,s.time_zone))||u.ms(start)>=u.ms(u.zoned(date,h.close,s.time_zone)))u.fail('store_closed',`${s.name} is open ${h.open} to ${h.close} that day.`);
  return s;
}
const taxed=(d,storeId,cents)=>Math.round(cents*c.store(d,storeId).tax_rate_bp/10000);
function charges(d,x,start,end){const rental_cents=charge(x,start,end),tax_cents=taxed(d,x.store_id,rental_cents);return {rental_cents,late_fee_cents:0,tax_cents,total_cents:rental_cents+tax_cents};}
function search(d,a,now){
  if(Boolean(a.start)!==Boolean(a.end))u.fail('invalid_arguments','Give both a start and an end, or neither.');
  if(a.store_id)c.store(d,a.store_id);
  const words=c.norm(a.query||'').split(' ').filter(Boolean);
  const rows=d.rental_units.filter(x=>(!a.store_id||x.store_id===a.store_id)&&(!a.unit_type||x.unit_type===a.unit_type)&&words.every(w=>c.norm([x.name,x.unit_type,x.unit_id,...Object.values(x.specs)].join(' ')).includes(w)));
  return {items:rows.map(x=>{const {blocks,version,updated_at,provenance,...pub}=x,s=c.store(d,x.store_id);
    if(a.start)period(d,x.store_id,a.start,a.end,now);
    return {...pub,store_name:s.name,available:a.start?!busy(d,x,a.start,a.end):null,quote:a.start?charges(d,x,a.start,a.end):null,
      booked:[...blocks.map(b=>({from:b.from,to:b.to})),...d.rentals.filter(y=>y.unit_id===x.unit_id&&LIVE.includes(y.status)).map(y=>({from:y.start,to:y.end}))].filter(b=>u.ms(b.to)>u.ms(now)).sort((p,q)=>u.ms(p.from)-u.ms(q.from))};}).filter(x=>!a.available_only||x.available)};
}
const view=(d,x)=>{const m=c.unit(d,x.unit_id);return {...x,photo:m.photo,store_name:c.store(d,x.store_id).name,rates:m.rates,late_fee_per_hour_cents:m.late_fee_cents};};
const find=(d,id)=>d.rentals.find(x=>x.rental_id===id)||u.fail('rental_not_found','No rental has the ID '+id+'.');
function get(d,a){return {items:a.rental_id?[view(d,find(d,a.rental_id))]:d.rentals.filter(x=>!a.open_only||LIVE.includes(x.status)).sort((x,y)=>u.ms(y.start)-u.ms(x.start)).map(x=>view(d,x))};}
function reserve(ctx,d,a){
  const now=ctx.virtual_now,m=c.unit(d,a.unit_id),s=period(d,m.store_id,a.start,a.end,now);
  if(busy(d,m,a.start,a.end))u.fail('unit_unavailable',`${m.name} ${m.unit_id} is booked in that period.`);
  const x={rental_id:r.take(d,'rental'),account_id:d.account_id,unit_id:m.unit_id,unit_type:m.unit_type,name:m.name,store_id:m.store_id,reserved_by:{person_id:d.owner_person_id,name:require('./shopping.cjs').owner(d)},reserved_at:now,start:a.start,end:a.end,status:'reserved',status_reason:null,picked_up_at:null,return_requested_at:null,returned_at:null,deposit_cents:m.deposit_cents,deposit_status:'held',charges:charges(d,m,a.start,a.end),history:[{at:now,status:'reserved',note:'Reserved with a deposit hold of '+u.money(m.deposit_cents)}],provenance:'run',version:1,updated_at:now};
  d.rentals.push(x);r.audit(ctx,d,'rental.reserve',x.rental_id,`${m.name} ${m.unit_id} at ${s.name}`);
  r.notify(d,'rental_reserved','rental',x.rental_id,now,`Rental ${x.rental_id} reserved`,`${m.name} at Life Depot ${s.name}, ${s.address.line1}: ${u.clock(x.start,s.time_zone)} to ${u.clock(x.end,s.time_zone)}. ${u.money(x.charges.rental_cents)} plus tax, and a ${u.money(x.deposit_cents)} deposit that is released on return.`);
  return {rental_id:x.rental_id,rental:view(d,x)};
}
function extend(ctx,d,a){
  const now=ctx.virtual_now,x=find(d,a.rental_id);r.check(x,a.rental_version);const m=c.unit(d,x.unit_id);
  if(!LIVE.includes(x.status))u.fail('not_modifiable','This rental is '+x.status.replace(/_/g,' ')+'.');
  if(u.ms(now)>u.ms(x.end)+d.settings.rental_grace_minutes*u.MINUTE)u.fail('rental_overdue','The rental is overdue. Late fees apply until it is returned.');
  if(u.ms(a.end)<=u.ms(x.end))u.fail('invalid_time','The new end must be later than the current end.');
  if(u.ms(a.end)-u.ms(x.start)>28*24*u.HOUR)u.fail('invalid_time','A rental lasts at most 28 days.');
  if(busy(d,m,x.end,a.end,x))u.fail('unit_unavailable','The unit is booked after the current end.');
  const before=x.charges.rental_cents;x.end=a.end;x.charges=charges(d,m,x.start,x.end);
  x.history.push({at:now,status:'extended',note:`New end ${u.clock(x.end,c.store(d,x.store_id).time_zone)}; ${u.money(x.charges.rental_cents-before)} more`});
  r.touch(x,now);r.audit(ctx,d,'rental.extend',x.rental_id,'New end '+x.end);
  return {rental_id:x.rental_id,rental:view(d,x)};
}
function requestReturn(ctx,d,a){
  const x=find(d,a.rental_id);r.check(x,a.rental_version);
  if(x.status!=='out')u.fail(x.status==='reserved'?'not_picked_up':'not_modifiable',x.status==='reserved'?'The machine has not been collected. Cancel the reservation instead.':'This rental is '+x.status.replace(/_/g,' ')+'.');
  if(x.return_requested_at)u.fail('already_requested','The store already expects this machine back.');
  x.return_requested_at=ctx.virtual_now;x.history.push({at:ctx.virtual_now,status:'return_requested',note:'The clock runs until the store checks the machine in'});
  r.touch(x,ctx.virtual_now);r.audit(ctx,d,'rental.return_requested',x.rental_id,x.name);
  return {rental_id:x.rental_id,rental:view(d,x)};
}
function cancel(ctx,d,a){
  const x=find(d,a.rental_id);r.check(x,a.rental_version);
  if(x.status!=='reserved')u.fail('not_cancellable','This rental is '+x.status.replace(/_/g,' ')+' and can no longer be cancelled.');
  close(x,ctx.virtual_now,'cancelled','customer_cancelled','Cancelled by the customer; deposit hold released');
  r.audit(ctx,d,'rental.cancel',x.rental_id,x.name);
  return {rental_id:x.rental_id,rental:view(d,x)};
}
function close(x,at,status,reason,note){
  x.status=status;x.status_reason=reason;x.deposit_status='released';x.charges={rental_cents:0,late_fee_cents:0,tax_cents:0,total_cents:0};
  x.history.push({at,status,note});r.touch(x,at);
}
module.exports={LIVE,overlap,charge,charges,search,view,get,reserve,extend,requestReturn,cancel,close};
