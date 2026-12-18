'use strict';
// Courier status of an order (W6): out_for_delivery and delayed set the ETA (delayed adds order_delayed), delivered stores
// delivered_at = at; late is derived from the office window.
const c = require('./common.cjs');
const notices = require('./notices.cjs');

function orderStatus(ctx, data, p, by, event) {
  const o = c.find(data.orders, 'order_id', p.order_id);
  if (!o) c.fail('not_ordered', 'No order ' + p.order_id + ' was placed (the day was not ordered or its cutoff has not passed).');
  if (o.status === 'cancelled') c.fail('order_cancelled', 'Order ' + o.order_id + ' was cancelled.');
  if (o.status === 'delivered' || (p.kind === 'out_for_delivery' && o.status === 'out_for_delivery')) {
    c.fail('invalid_transition', 'Order ' + o.order_id + ' is ' + o.status + '; it cannot become ' + p.kind + '.');
  }
  if (p.kind === 'delayed' && !p.eta) c.fail('invalid_event', 'A delay needs the new eta.');
  if (p.kind === 'delivered') {
    o.status = 'delivered';
    o.delivered_at = event.at;
  } else {
    if (p.kind === 'out_for_delivery') o.status = 'out_for_delivery';
    if (p.eta) o.eta = c.isoLocal(c.parse(p.eta));
    if (p.kind === 'delayed') notices.add(data, 'order_delayed', event.at, event.event_id, o.order_id, {order_id:o.order_id, restaurant_id:o.restaurant_id, eta:o.eta});
  }
  c.record(o, event.at, p.kind, by, p.eta ? 'eta ' + c.isoLocal(c.parse(p.eta)) : undefined);
}
module.exports = {ops:{}, events:{'order.status':orderStatus}};
