'use strict';
// What an order, a parcel and a return look like now. Nothing here writes; every state that depends on time is worked out when it is read.
const {ms, copy, localDate, addDays, daysBetween, sayDateYear, slice, dollars} = require('./util.cjs');
const c = require('./catalog.cjs'), {store} = require('./pricing.cjs');
const FINAL = new Set(['delivered', 'returned_to_sender', 'lost']), PROBLEM = new Set(['lost', 'returned_to_sender', 'damaged']);
const LATE_CLAIM_DAYS = 3, RETURN_SHIP_DAYS = 14;

const lastScan = p => p.scans[p.scans.length - 1];
const deliveredAt = p => lastScan(p).status === 'delivered' ? lastScan(p).at : null;
const item = (order, id) => order.items.find(i => i.item_id === id);
const parcels = data => data.orders.flatMap(o => o.parcels.map(p => ({order: o, parcel: p})));
function parcelView(order, p, now) {
  const scan = lastScan(p), today = localDate(now), done = FINAL.has(scan.status);
  return {parcel_id: p.parcel_id, order_id: order.order_id, order_number: order.number, store_id: order.store_id, store_name: store(order.store_id).name, recipient: order.address.name, city: order.address.city, state: order.address.state, carrier: p.carrier, tracking_number: p.tracking_number,
    items: p.items.map(x => { const i = item(order, x.item_id); return {item_id: x.item_id, title: i.title, color: i.color, size: i.size, picture: i.picture, quantity: x.quantity}; }), shipped_at: p.shipped_at, eta_date: p.eta_date, status: scan.status, late: !done && today > p.eta_date, days_late: !done && today > p.eta_date ? daysBetween(p.eta_date, today) : 0,
    delivered_at: deliveredAt(p), problem: PROBLEM.has(scan.status), replacement_for: p.replacement_for, scans: copy(p.scans)};
}
// How many units of a line are where. A lost parcel that was replaced counts as delivered once the replacement arrives, and as gone when it was refunded.
function units(data, order, line) {
  const of = (rows, keep) => rows.filter(keep).reduce((n, r) => n + r.items.reduce((m, x) => m + (x.item_id === line.item_id ? x.quantity : 0), 0), 0), mine = r => r.order_id === order.order_id;
  const own = p => p.replacement_for === null, arrived = k => k.status === 'replaced' && deliveredAt(order.parcels.find(p => p.parcel_id === k.replacement_parcel_id)) !== null, unreached = k => mine(k) && k.kind === 'not_received' && deliveredAt(order.parcels.find(p => p.parcel_id === k.parcel_id)) === null;
  return {ordered: line.quantity, cancelled: line.cancelled_quantity, shipped: of(order.parcels, own), delivered: of(order.parcels, p => own(p) && deliveredAt(p) !== null) + of(data.claims, k => unreached(k) && arrived(k)), gone: of(data.claims, k => unreached(k) && k.status === 'refunded'),
    returning: of(data.returns, r => mine(r) && r.status !== 'cancelled'), claimed: of(data.claims, k => mine(k) && k.status !== 'denied' && !arrived(k) && !(unreached(k) && k.status === 'refunded')), refunded: of(data.refunds, mine)};
}
function orderStatus(data, order) {
  if (order.cancelled) return 'cancelled';
  const u = order.items.map(i => units(data, order, i)), total = f => u.reduce((n, x) => n + f(x), 0), live = total(x => x.ordered - x.cancelled), gone = total(x => x.gone), left = live - gone, shipped = total(x => x.shipped) - gone, delivered = total(x => x.delivered);
  if (!live) return 'cancelled'; if (!left) return 'refunded';
  if (delivered >= left) return 'delivered'; if (delivered > 0) return 'partly_delivered'; if (shipped >= left) return 'shipped'; if (shipped > 0) return 'partly_shipped'; return 'preparing';
}
const cancelUntil = order => new Date(ms(order.placed_at) + order.terms.cancellation.window_hours * 3600000).toISOString().replace('.000Z', 'Z');
const cancellable = (order, now) => !order.cancelled && order.parcels.length === 0 && ms(now) <= ms(cancelUntil(order)) && order.items.some(i => i.quantity > i.cancelled_quantity);

// ---- returns ----
// The last day of a return is counted in calendar days from the delivery of the parcel the units came in; a holiday rule can only extend it.
function returnBy(order, line) {
  const days = order.parcels.filter(p => deliveredAt(p) !== null && p.items.some(x => x.item_id === line.item_id)).map(p => localDate(deliveredAt(p))).sort();
  if (!days.length) return null;
  let by = addDays(days[days.length - 1], order.terms.returns.window_days); const h = order.terms.returns.holiday, placed = localDate(order.placed_at);
  if (h && placed >= h.placed_from && placed <= h.placed_to && h.return_until > by) by = h.return_until;
  return by;
}
const WHY = {store: 'The store does not take returns.', category: 'The store does not take this kind of item back.', sale: 'It was bought on sale, and the store does not take sale items back.'};
function returnable(data, order, line, now) {
  const u = units(data, order, line), by = returnBy(order, line), left = Math.max(0, u.delivered - u.returning - u.claimed), none = (code, message) => ({item_id: line.item_id, returnable_quantity: 0, return_by: line.final_sale ? null : by, code, message});
  if (order.cancelled || u.ordered === u.cancelled) return none('cancelled', 'It was cancelled.');
  if (line.final_sale) return none('final_sale', WHY[line.final_sale]);
  if (!u.delivered) return none('not_delivered', 'It has not been delivered.');
  if (localDate(now) > by) return none('window_closed', 'The last day to return it was ' + sayDateYear(by) + '.');
  if (!left) return none('nothing_left', 'Every unit is already in a return or a problem report.');
  return {item_id: line.item_id, returnable_quantity: left, return_by: by, code: 'ok', message: 'Return it by ' + sayDateYear(by) + '.'};
}
// Money for `quantity` units of a line, after the units that were refunded before.
function worth(data, order, line, quantity, done = units(data, order, line).refunded) { const paid = line.unit_price_cents * line.quantity - line.discount_cents; return {net: slice(paid, line.quantity, done, quantity), tax: slice(line.tax_cents, line.quantity, done, quantity)}; }
function returnQuote(data, order, rows) {
  // Units in other open returns are priced first, so that several returns of one line never add up to more than was paid.
  const parts = rows.map(r => { const line = item(order, r.item_id), open = data.returns.filter(x => x.order_id === order.order_id && ['requested', 'received'].includes(x.status)).reduce((n, x) => n + x.items.filter(y => y.item_id === r.item_id).reduce((m, y) => m + y.quantity, 0), 0); return worth(data, order, line, r.quantity, units(data, order, line).refunded + open); });
  const net = parts.reduce((n, p) => n + p.net, 0), tax = parts.reduce((n, p) => n + p.tax, 0), r = order.terms.returns, restocking = Math.round(net * r.restocking_percent / 100), label = r.label === 'flat_fee' ? r.label_fee_cents : 0;
  return {items_cents: net, tax_cents: tax, restocking_cents: restocking, label_fee_cents: Math.min(label, net + tax - restocking), refund_cents: Math.max(0, net + tax - restocking - label), refund_to: r.refund_to, label: r.label};
}
function returnView(data, r, now) {
  const order = data.orders.find(o => o.order_id === r.order_id), expired = r.status === 'requested' && localDate(now) > r.send_by;
  return {...copy(r), status: expired ? 'expired' : r.status, store_id: order.store_id, store_name: store(order.store_id).name, order_number: order.number, items: r.items.map(x => { const i = item(order, x.item_id); return {...copy(x), title: i.title, color: i.color, size: i.size, picture: i.picture}; })};
}
// ---- views ----
function summary(data, order, now) {
  const views = order.parcels.map(p => parcelView(order, p, now)), waiting = views.filter(v => !FINAL.has(v.status));
  return {order_id: order.order_id, number: order.number, store_id: order.store_id, store_name: store(order.store_id).name, placed_at: order.placed_at, status: orderStatus(data, order), recipient: order.address.name, total_cents: order.money.total_cents, refunded_cents: data.refunds.filter(r => r.order_id === order.order_id).reduce((n, r) => n + r.total_cents, 0),
    items: order.items.map(i => ({item_id: i.item_id, product_id: i.product_id, title: i.title, color: i.color, size: i.size, quantity: i.quantity, picture: i.picture})), arrives_by: waiting.length ? waiting.map(v => v.eta_date).sort().pop() : order.parcels.length || order.cancelled ? null : order.shipping.arrive_by, late: waiting.some(v => v.late) || !order.parcels.length && !order.cancelled && localDate(now) > order.shipping.dispatch_by, has_problem: views.some(v => v.problem && !data.claims.some(x => x.parcel_id === v.parcel_id && x.status !== 'denied')), note: order.note};
}
function full(data, order, now) {
  const can = cancellable(order, now);
  return {...summary(data, order, now), items: order.items.map(i => { const u = units(data, order, i), r = returnable(data, order, i, now); return {...copy(i), delivered_quantity: u.delivered, shipped_quantity: u.shipped, refunded_quantity: u.refunded, returnable_quantity: r.returnable_quantity, return_by: r.return_by, return_note: r.message}; }), address: copy(order.address), payment: copy(order.payment), shipping: copy(order.shipping), code: order.code, money: copy(order.money), terms: copy(order.terms), gift_message: order.gift_message,
    cancelled: copy(order.cancelled), can_cancel: can, cancel_until: order.cancelled || order.parcels.length ? null : cancelUntil(order), parcels: order.parcels.map(p => parcelView(order, p, now)), returns: data.returns.filter(r => r.order_id === order.order_id).map(r => returnView(data, r, now)), claims: data.claims.filter(x => x.order_id === order.order_id).map(copy), refunds: data.refunds.filter(r => r.order_id === order.order_id).map(copy)};
}
module.exports = {FINAL, PROBLEM, LATE_CLAIM_DAYS, RETURN_SHIP_DAYS, lastScan, deliveredAt, item, parcels, parcelView, units, orderStatus, cancelUntil, cancellable, returnBy, returnable, worth, returnQuote, returnView, summary, full, dollars, c};
