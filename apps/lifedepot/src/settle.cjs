'use strict';
// Effects that become due as virtual time passes. Reads run this on a throw-away copy; the next write or
// event runs it on the stored data, so a bare clock advance never changes stored records.
const u=require('./util.cjs'),c=require('./catalog.cjs'),p=require('./pricing.cjs'),r=require('./records.cjs');
const endOfDay=(date,tz)=>u.ms(u.zoned(u.addDays(date,1),'00:00',tz));
function lateHours(rental,at,graceMinutes){
  const late=at-u.ms(rental.end);
  return late>graceMinutes*u.MINUTE?Math.ceil(late/u.HOUR):0;
}
function chargeLate(d,rental,at){
  const cents=lateHours(rental,at,d.settings.rental_grace_minutes)*c.unit(d,rental.unit_id).late_fee_cents;
  const changed=cents!==rental.charges.late_fee_cents;
  rental.charges.late_fee_cents=cents;
  rental.charges.tax_cents=Math.round((rental.charges.rental_cents+cents)*c.store(d,rental.store_id).tax_rate_bp/10000);
  rental.charges.total_cents=rental.charges.rental_cents+cents+rental.charges.tax_cents;
  return changed;
}
function settle(ctx,d,now=ctx.virtual_now){
  const t=u.ms(now);
  for(const o of d.orders){
    const due=o.lines.filter(l=>l.status==='ready'&&l.hold_until&&u.ms(l.hold_until)<=t).sort((a,b)=>u.ms(a.hold_until)-u.ms(b.hold_until));
    for(const l of due){
      const at=l.hold_until,s=c.store(d,l.store_id);
      c.reserve(d,l,-l.qty);l.status='cancelled';l.status_reason='hold_expired';
      const refund=-p.rebook(d,o,at,'hold_expired');
      o.history.push({at,line_id:l.line_id,status:'cancelled',note:'Not picked up within the hold period; refunded '+u.money(refund)});r.touch(o,at);
      r.audit(ctx,d,'order.hold_expired',o.order_id,l.name+' was not picked up in time',{actor:'system',at});
      r.notify(d,'hold_expired','order',o.order_id,at,`Order ${o.order_id}: pickup expired`,`${l.name} was not picked up at Life Depot ${s.name} by ${u.clock(at,s.time_zone)}. The line was cancelled and ${u.money(refund)} was refunded.`);
    }
  }
  for(const x of d.returns){
    if(x.status!=='started')continue;
    const s=c.store(d,x.dropoff_store),end=endOfDay(x.drop_off_by,s.time_zone);
    if(end>t)continue;
    const at=u.iso(end,s.time_zone);
    x.status='lapsed';x.history.push({at,status:'lapsed',note:'The item did not reach the store by '+u.day(x.drop_off_by)});r.touch(x,at);
    r.audit(ctx,d,'return.lapsed',x.return_id,'The item did not reach the store in its return window',{actor:'system',at});
    r.notify(d,'return_lapsed','return',x.return_id,at,`Return ${x.return_id} has lapsed`,`${x.name} did not reach Life Depot ${s.name} by ${u.day(x.drop_off_by)}, the last day of its return window. No refund was made.`);
  }
  for(const x of d.rentals){
    if(x.status==='reserved'&&u.ms(x.end)<=t){
      const at=x.end;x.status='no_show';x.deposit_status='released';
      x.charges={...x.charges,rental_cents:0,late_fee_cents:0,tax_cents:0,total_cents:0};
      x.history.push({at,status:'no_show',note:'Not collected; the deposit hold was released'});r.touch(x,at);
      r.audit(ctx,d,'rental.no_show',x.rental_id,x.name+' was not collected',{actor:'system',at});
    }else if(x.status==='out'&&chargeLate(d,x,t)){
      const s=c.store(d,x.store_id);
      if(!x.history.some(h=>h.status==='overdue')){
        const at=u.iso(u.ms(x.end)+d.settings.rental_grace_minutes*u.MINUTE,s.time_zone);
        x.history.push({at,status:'overdue',note:'Late fees apply per started hour'});r.touch(x,at);
        r.audit(ctx,d,'rental.overdue',x.rental_id,x.name+' is overdue',{actor:'system',at});
        r.notify(d,'rental_overdue','rental',x.rental_id,at,`Rental ${x.rental_id} is overdue`,`${x.name} was due back at Life Depot ${s.name} by ${u.clock(x.end,s.time_zone)}. A late fee of ${u.money(c.unit(d,x.unit_id).late_fee_cents)} applies per started hour.`);
      }
    }
  }
  return d;
}
module.exports={settle,chargeLate,endOfDay};
