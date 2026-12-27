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
// A replacement can itself be reported, so reports and parcels form a chain: parcel, report, replacement, report, ... Only the newest report
// of a chain speaks for its units; the ones before it are superseded.
const landed = (order, id) => { const p = order.parcels.find(x => x.parcel_id === id); return !!p && deliveredAt(p) !== null; };
const claimOn = (data, order, parcelId) => data.claims.find(k => k.order_id === order.order_id && k.parcel_id === parcelId && k.status !== 'denied');
const arrived = (order, k) => k.status === 'replaced' && landed(order, k.replacement_parcel_id);
// Whether the units of a report had come at least once: always for damage and the like, otherwise when a parcel of the chain so far was delivered.
function reached(data, order, k, seen = new Set()) {
  if (k.kind !== 'not_received' || landed(order, k.parcel_id)) return true; seen.add(k);
  const p = order.parcels.find(x => x.parcel_id === k.parcel_id), before = p && p.replacement_for !== null && data.claims.find(x => x.claim_id === p.replacement_for); return !!before && !seen.has(before) && reached(data, order, before, seen);
}
// How many units of a line are where. A lost parcel that was replaced counts as delivered once the replacement arrives, and as gone when it was refunded.
function units(data, order, line) {
  const of = (rows, keep) => rows.filter(keep).reduce((n, r) => n + r.items.reduce((m, x) => m + (x.item_id === line.item_id ? x.quantity : 0), 0), 0), mine = r => r.order_id === order.order_id;
  const own = p => p.replacement_for === null, unreached = k => !reached(data, order, k), superseded = k => k.status === 'replaced' && !!claimOn(data, order, k.replacement_parcel_id);
  return {ordered: line.quantity, cancelled: line.cancelled_quantity, shipped: of(order.parcels, own), delivered: of(order.parcels, p => own(p) && deliveredAt(p) !== null) + of(data.claims, k => mine(k) && arrived(order, k) && unreached(k)), gone: of(data.claims, k => mine(k) && k.status === 'refunded' && unreached(k)),
    returning: of(data.returns, r => mine(r) && r.status !== 'cancelled'), claimed: of(data.claims, k => mine(k) && k.status !== 'denied' && !arrived(order, k) && !superseded(k) && !(k.status === 'refunded' && unreached(k))), refunded: of(data.refunds, mine)};
}
function orderStatus(data, order) {
  if (order.cancelled) return 'cancelled';
  const u = order.items.map(i => units(data, order, i)), total = f => u.reduce((n, x) => n + f(x), 0), live = total(x => x.ordered - x.cancelled), gone = total(x => x.gone), left = live - gone, shipped = total(x => x.shipped) - gone, delivered = total(x => x.delivered);
  if (!live) return 'cancelled'; if (!left) return 'refunded';
  if (delivered >= left) return 'delivered'; if (delivered > 0) return 'partly_delivered'; if (order.parcels.some(p => deliveredAt(p) === null && claimOn(data, order, p.parcel_id)?.status === 'open')) return 'problem_reported'; if (shipped >= left) return 'shipped'; if (shipped > 0) return 'partly_shipped'; return 'preparing';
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
// Money for `quantity` units of a line: their share of what was paid and is neither refunded nor promised to an open return, so that all units
// together are worth exactly what was paid. A return that is being paid leaves out its own promise. A return stored without amounts is worth its place in line.
function worth(data, order, line, quantity, ownReturn = null) {
  const paid = {net: line.unit_price_cents * line.quantity - line.discount_cents, tax: line.tax_cents}, left = {...paid, units: line.quantity}, take = (n, net, tax) => { left.units -= n; left.net -= net; left.tax -= tax; };
  for (const r of data.refunds) if (r.order_id === order.order_id) for (const x of r.items) if (x.item_id === line.item_id) take(x.quantity, x.items_cents, x.tax_cents);
  let place = line.quantity - left.units;
  for (const r of data.returns) if (r.order_id === order.order_id && ['requested', 'received'].includes(r.status)) for (const x of r.items) if (x.item_id === line.item_id) { if (r.return_id !== ownReturn) take(x.quantity, x.items_cents ?? slice(paid.net, line.quantity, place, x.quantity), x.tax_cents ?? slice(paid.tax, line.quantity, place, x.quantity)); place += x.quantity; }
  const share = cents => quantity >= left.units ? cents : Math.round(cents * quantity / left.units); return {net: share(left.net), tax: share(left.tax)};
}
const returnParts = (data, order, rows) => rows.map(r => worth(data, order, item(order, r.item_id), r.quantity));
function returnQuote(order, parts) {
  const net = parts.reduce((n, p) => n + p.net, 0), tax = parts.reduce((n, p) => n + p.tax, 0), r = order.terms.returns, restocking = Math.round(net * r.restocking_percent / 100), label = r.label === 'flat_fee' ? r.label_fee_cents : 0;
  return {items_cents: net, tax_cents: tax, restocking_cents: restocking, label_fee_cents: Math.min(label, net + tax - restocking), refund_cents: Math.max(0, net + tax - restocking - label), refund_to: r.refund_to, label: r.label};
}
function returnView(data, r, now) {
  const order = data.orders.find(o => o.order_id === r.order_id), expired = r.status === 'requested' && localDate(now) > r.send_by;
  return {...copy(r), status: expired ? 'expired' : r.status, store_id: order.store_id, store_name: store(order.store_id).name, order_number: order.number, items: r.items.map(x => { const i = item(order, x.item_id); return {...copy(x), title: i.title, color: i.color, size: i.size, picture: i.picture}; })};
}
// ---- views ----
function summary(data, order, now) {
  const views = order.parcels.map(p => parcelView(order, p, now)), waiting = views.filter(v => !FINAL.has(v.status) && !['refunded', 'replaced'].includes(claimOn(data, order, v.parcel_id)?.status)); // a parcel whose report is settled is no longer waited for
  return {order_id: order.order_id, number: order.number, store_id: order.store_id, store_name: store(order.store_id).name, placed_at: order.placed_at, status: orderStatus(data, order), recipient: order.address.name, total_cents: order.money.total_cents, refunded_cents: data.refunds.filter(r => r.order_id === order.order_id).reduce((n, r) => n + r.total_cents, 0),
    items: order.items.map(i => ({item_id: i.item_id, product_id: i.product_id, title: i.title, color: i.color, size: i.size, quantity: i.quantity, picture: i.picture})), arrives_by: waiting.length ? waiting.map(v => v.eta_date).sort().pop() : order.parcels.length || order.cancelled ? null : order.shipping.arrive_by, late: waiting.some(v => v.late) || !order.parcels.length && !order.cancelled && localDate(now) > order.shipping.dispatch_by, has_problem: views.some(v => v.problem && !claimOn(data, order, v.parcel_id)), note: order.note};
}
function full(data, order, now) {
  const can = cancellable(order, now);
  return {...summary(data, order, now), items: order.items.map(i => { const u = units(data, order, i), r = returnable(data, order, i, now); return {...copy(i), delivered_quantity: u.delivered, shipped_quantity: u.shipped, refunded_quantity: u.refunded, returnable_quantity: r.returnable_quantity, return_by: r.return_by, return_note: r.message}; }), address: copy(order.address), payment: copy(order.payment), shipping: copy(order.shipping), code: order.code, money: copy(order.money), terms: copy(order.terms), gift_message: order.gift_message,
    cancelled: copy(order.cancelled), can_cancel: can, cancel_until: order.cancelled || order.parcels.length ? null : cancelUntil(order), parcels: order.parcels.map(p => parcelView(order, p, now)), returns: data.returns.filter(r => r.order_id === order.order_id).map(r => returnView(data, r, now)), claims: data.claims.filter(x => x.order_id === order.order_id).map(copy), refunds: data.refunds.filter(r => r.order_id === order.order_id).map(copy)};
}
module.exports = {FINAL, PROBLEM, LATE_CLAIM_DAYS, RETURN_SHIP_DAYS, lastScan, deliveredAt, item, parcels, parcelView, units, orderStatus, cancelUntil, cancellable, returnBy, returnable, worth, returnParts, returnQuote, returnView, summary, full, dollars, c};
