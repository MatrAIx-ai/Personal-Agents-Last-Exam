'use strict';
const {isDeepStrictEqual:equal}=require('node:util');
const d=require('./domain.cjs');
function applyEvent(ctx,data,event) {
  const p=event.payload;
  switch(event.operation) {
    case 'tableplan.catalog_changed':
      if(p.kind==='package_replace') {
        const pkg=d.find(data,'packages',p.package_id);
        d.check(d.last(pkg.versions).revision===p.expected_package_revision,'package_changed','Package revision changed.');
        pkg.versions.push({revision:p.expected_package_revision+1,at:ctx.virtual_now,definition:d.copy(p.package)});
        d.notice(ctx,data,'catalog',pkg.id,'Menu package updated. Outstanding quotes for it require renewal.');
      } else {
        const w=d.find(data,'windows',p.window_id);
        d.check(w.capacity_revision===p.expected_capacity_revision,'capacity_changed','Capacity revision changed.');
        d.check(p.capacity_meals>=d.meals(data,w.id),'insufficient_capacity','Capacity cannot be below committed meals.');
        w.capacity_meals=p.capacity_meals; w.capacity_revision++;
      } break;
    case 'tableplan.terms_changed': {
      const w=d.find(data,'windows',p.window_id),old=d.last(w.terms);
      d.check(old.revision===p.expected_terms_revision,'terms_changed','Terms revision changed.');
      d.check(Date.parse(ctx.virtual_now)<Date.parse(p.booking_cutoff)&&Date.parse(p.booking_cutoff)<=Date.parse(p.change_cutoff)&&Date.parse(p.change_cutoff)<Date.parse(w.start),'invalid_cutoff','Cutoffs must be future, ordered and before delivery.');
      w.terms.push({revision:old.revision+1,at:ctx.virtual_now,definition:{...d.copy(old.definition),booking_cutoff:p.booking_cutoff,change_cutoff:p.change_cutoff}});
      d.notice(ctx,data,'terms',w.id,p.reason); break;
    }
    case 'tableplan.fulfillment_changed': {
      const order=d.find(data,'orders',p.order_id),r=d.last(order.revisions),w=d.find(data,'windows',r.configuration.window_id);
      d.check(r.revision===p.expected_order_revision&&order.fulfillment_revision===p.expected_fulfillment_revision,'order_changed','Order or fulfillment revision changed.');
      if(p.kind==='eta') {
        d.check(['preparing','dispatched'].includes(order.status)&&p.estimated_delivery_at&&p.reason&&!p.status&&!p.delivery_id,'invalid_event','ETA requires a preparing or dispatched order, a time and reason.');
        d.check(Date.parse(p.estimated_delivery_at)>=Date.parse(ctx.virtual_now),'invalid_event','ETA cannot precede the update.');
      } else {
        d.check(!p.estimated_delivery_at&&{confirmed:'preparing',preparing:'dispatched',dispatched:'delivered'}[order.status]===p.status,'invalid_transition','Invalid fulfillment transition.');
        if(p.status==='preparing')d.check(Date.parse(ctx.virtual_now)>=Date.parse(d.last(w.terms).definition.change_cutoff),'cutoff_open','Preparation cannot start before the change cutoff.');
        if(p.status==='delivered') { d.check(p.delivery_id&&!data.orders.some(o=>o.delivery?.id===p.delivery_id),'invalid_delivery','A unique delivery ID is required.');order.delivery={id:p.delivery_id,at:ctx.virtual_now}; }
        else d.check(!p.delivery_id,'invalid_event','Only delivery may have a delivery ID.');
        order.status=p.status;
      }
      order.fulfillment_revision++;
      order.fulfillment.push({revision:order.fulfillment_revision,at:ctx.virtual_now,...d.copy(p)});
      d.notice(ctx,data,'fulfillment',order.id,p.reason||'Order '+p.status+'.');break;
    }
    case 'tableplan.invoice_issued': {
      const order=d.find(data,'orders',p.order_id),r=d.last(order.revisions);
      d.check(order.status==='delivered'&&p.order_revision===r.revision&&p.delivery_id===order.delivery.id,'invalid_invoice','Invoice must reference the delivered final commitment.');
      d.check(equal(p,{invoice_id:p.invoice_id,order_id:order.id,order_revision:r.revision,delivery_id:order.delivery.id,...r.amounts}),'invoice_mismatch','Invoice itemization differs from the commitment.');
      const prior=data.invoices.find(i=>i.order_id===order.id);
      if(prior) {d.check(equal(p,prior.contents),'invoice_conflict','A different invoice already exists.');break;}
      d.check(!d.records(data).some(i=>i.id===p.invoice_id),'invoice_conflict','Invoice ID already used.');
      data.invoices.push({id:p.invoice_id,account_id:data.account_id,created_at:ctx.virtual_now,issued_at:ctx.virtual_now,order_id:order.id,contents:d.copy(p)});
      d.notice(ctx,data,'invoice',order.id,'Final invoice issued.');break;
    }
    default:d.fail('invalid_event','Unknown TablePlan event.');
  }
  return data;
}
module.exports={applyEvent};
