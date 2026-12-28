'use strict';
// What stores and carriers do. Every refusal is invalid_event and leaves the state as it was; Infra reads the sentence with env.event_status.
const {fail, copy, ms, dollars, localDate, lastDay, addDays, addBusinessDays, sayDate, sayDateYear, log, APP} = require('./util.cjs');
const {isDeepStrictEqual} = require('node:util'), c = require('./catalog.cjs'), p = require('./pricing.cjs'), o = require('./orders.cjs'), r = require('./records.cjs');
// The first date in a value that no calendar has, such as 2026-11-31.
function badDate(value) {
  if (value === null || typeof value !== 'object') return null;
  for (const [key, x] of Object.entries(value)) { const wrong = typeof x === 'string' ? /_(?:date|from|to|until|by)$/.test(key) && /^\d{4}-\d{2}-\d{2}$/.test(x) && !(Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x) && x : badDate(x); if (wrong) return wrong; }
  return null;
}
const reject = message => fail('invalid_event', message);
const SAY = {in_transit: 'is on its way', delayed: 'is delayed', out_for_delivery: 'is out for delivery', delivery_attempted: 'could not be delivered', available_for_pickup: 'is waiting to be picked up', delivered: 'was delivered', returned_to_sender: 'is going back to the store', lost: 'was lost by the carrier', damaged: 'was damaged on the way'};
const bare = text => text.trim().replace(/[.,!;:]+$/, ''), listed = words => words.length < 3 ? words.join(' and ') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
const storeOf = id => c.storeById.get(id) || reject('Unknown store.');
// A record made during the run can be named by its ID (ord-r1, ord-r2, ...) or as the latest one at a store. The second way never reaches a
// seeded record, so an event written for an order the Agent did not place is refused. Seeded records are named by ID.
function pick(data, rows, sel, kind, storeKey, at) {
  const key = kind + '_id'; if ((sel[key] === undefined) === (sel.store_id === undefined)) reject('Name the ' + kind + ' either by ' + key + ' or as the latest of a store_id.');
  if (sel[key] !== undefined) return rows.find(x => x[key] === sel[key]) || reject('Unknown ' + kind + '.');
  const s = storeOf(sel.store_id), own = rows.filter(x => storeKey(x) === sel.store_id && r.madeInRun(data, kind, x[key])).sort((a, b) => ms(at(a)) - ms(at(b))); return own[own.length - 1] || reject(s.name + ' has no ' + kind + ' made during this run. Name an earlier one by ' + key + '.');
}
const findOrder = (data, sel) => pick(data, data.orders, sel, 'order', x => x.store_id, x => x.placed_at);
const byOrder = (data, id) => data.orders.find(x => x.order_id === id);
const findReturn = (data, sel) => pick(data, data.returns, sel, 'return', x => byOrder(data, x.order_id).store_id, x => x.requested_at);
const findClaim = (data, sel) => pick(data, data.claims, sel, 'claim', x => byOrder(data, x.order_id).store_id, x => x.opened_at);
const findParcel = (data, sel) => pick(data, o.parcels(data).map(x => ({...x, parcel_id: x.parcel.parcel_id})), sel, 'parcel', x => x.order.store_id, x => x.parcel.shipped_at);
function lines(order, picked, left) {
  if (!picked) return order.items.map(i => ({item_id: i.item_id, quantity: left(i)})).filter(x => x.quantity > 0);
  if (new Set(picked.map(x => x.line)).size !== picked.length) reject('Each line can be named once.');
  return picked.map(x => { const i = order.items[x.line - 1] || reject('Order ' + order.number + ' has no line ' + x.line + '.'), n = x.quantity ?? left(i); if (n < 1 || n > left(i)) reject('Line ' + x.line + ' has ' + left(i) + ' units left for this.'); return {item_id: i.item_id, quantity: n}; });
}
function ship(ctx, data, order, items, x, replacementFor) {
  if (data.orders.some(y => y.parcels.some(z => z.tracking_number === x.tracking_number))) reject('Another parcel already has that tracking number.');
  const today = localDate(ctx.virtual_now), eta = x.eta_date || addBusinessDays(today, 5); if (eta < today) reject('The expected date is before the parcel leaves.');
  const id = r.nextId(data, 'parcel'); order.parcels.push({parcel_id: id, carrier: x.carrier, tracking_number: x.tracking_number, shipped_at: ctx.virtual_now, eta_date: eta, items, replacement_for: replacementFor, scans: [{at: ctx.virtual_now, status: 'in_transit', place: storeOf(order.store_id).city, note: 'The carrier has the parcel.'}]}); return id;
}
// The 1% credit of an order comes once, when the last of it that is still to come has arrived: by a scan, or because the rest was cancelled or refunded.
function earn(ctx, data, order, before) {
  if (before === 'delivered' || o.orderStatus(data, order) !== 'delivered' || data.credits.some(e => e.order_id === order.order_id && e.reason === 'earned')) return;
  const back = data.refunds.filter(y => y.order_id === order.order_id).reduce((n, y) => n + y.items.reduce((m, i) => m + i.items_cents, 0), 0); r.credit(ctx, data, 'stallway', Math.floor((order.money.items_cents - order.money.discount_cents - back) / 100), 'earned', order.order_id);
}
// Shipping goes back once, with the refund after which nothing of the order was kept.
const shippingLeft = (data, order) => order.money.shipping_cents + order.money.oversize_fee_cents - data.refunds.filter(z => z.order_id === order.order_id).reduce((n, z) => n + z.shipping_cents, 0);
const watched = (data, productId) => data.saved.some(s => s.product_id === productId) || data.bag.lines.some(l => c.variantById.get(l.variant_id).product.product_id === productId);

const HANDLE = {
  'variant.changed'(ctx, data, x) {
    if (!c.variantById.has(x.variant_id)) reject('Unknown variant.'); if (x.price_cents === undefined && x.stock === undefined) reject('Give a price, a stock, or both.');
    const now = ctx.virtual_now, was = p.offer(data, x.variant_id, now); p.setOffer(data, x.variant_id, {...(x.price_cents !== undefined && {price_cents: x.price_cents}), ...(x.stock !== undefined && {stock: x.stock})}, now); const is = p.offer(data, x.variant_id, now), refs = {product_id: is.product.product_id}, label = p.itemName({title: is.product.title, color: is.variant.color, size: is.variant.size});
    if (watched(data, is.product.product_id)) { if (is.price_cents < was.price_cents) r.notify(ctx, data, 'price_drop', is.product.store_id, label + ' went from ' + dollars(was.price_cents) + ' to ' + dollars(is.price_cents) + '.', refs); if (!was.stock && is.stock) r.notify(ctx, data, 'back_in_stock', is.product.store_id, label + ' is back in stock.', refs); }
    return x.variant_id;
  },
  'store.sale_set'(ctx, data, x) {
    const s = storeOf(x.store_id); if (x.ends_at !== null && ms(x.ends_at) <= ms(x.starts_at)) reject('The sale ends before it starts.'); if (x.product_ids && x.product_ids.some(id => c.productById.get(id)?.store_id !== s.store_id)) reject('A sale can only hold the store\'s own products.');
    const at = data.sales.findIndex(y => y.sale_id === x.sale_id); if (at >= 0 && data.sales[at].store_id !== s.store_id) reject('That sale belongs to another store.');
    const now = ms(ctx.virtual_now), over = y => y.ends_at !== null && ms(y.ends_at) <= now, was = at >= 0 && !over(data.sales[at]) ? data.sales[at] : null, same = was && JSON.stringify([was.label, was.percent, was.product_ids, ms(was.starts_at), was.ends_at && ms(was.ends_at)]) === JSON.stringify([x.label, x.percent, x.product_ids, ms(x.starts_at), x.ends_at && ms(x.ends_at)]);
    if (at >= 0) data.sales[at] = copy(x); else data.sales.push(copy(x));
    // A sale that is over is not advertised: whoever could have counted on it is told that it ended. What changes nothing is not told.
    const what = y => bare(y.label) + ', ' + y.percent + '% off' + (y.product_ids ? ' selected items' : ' everything'), text = over(x) ? was && s.name + (ms(was.starts_at) > now ? ' called off its sale: ' : ' ended its sale: ') + what(was) + '.' : !same && s.name + (was ? ' changed its sale: ' : ': ') + what(x) + (ms(x.starts_at) > now ? ', from ' + sayDate(localDate(x.starts_at), ctx.virtual_now) : '') + (x.ends_at ? ' until ' + sayDate(lastDay(x.ends_at), ctx.virtual_now) : '') + '.';
    if (text && data.follows.some(f => f.store_id === s.store_id)) r.notify(ctx, data, 'sale', s.store_id, text);
    return x.sale_id;
  },
  'store.terms_changed'(ctx, data, x) {
    const s = storeOf(x.store_id), parts = ['shipping', 'returns', 'cancellation', 'claims'].filter(k => x[k] !== undefined); if (!parts.length) reject('Name at least one part of the terms.');
    const old = p.terms(data, s.store_id), terms = copy(old), changed = parts.filter(k => !isDeepStrictEqual(x[k], old[k])); for (const k of parts) terms[k] = copy(x[k]); const wrong = termsProblem(terms); if (wrong) reject(wrong);
    data.terms = [...data.terms.filter(t => t.store_id !== s.store_id), {store_id: s.store_id, terms, changed_at: ctx.virtual_now}];
    if (changed.length && (data.follows.some(f => f.store_id === s.store_id) || data.bag.lines.some(l => c.variantById.get(l.variant_id).product.store_id === s.store_id))) r.notify(ctx, data, 'terms_changed', s.store_id, s.name + ' changed its ' + listed(changed.map(k => k === 'claims' ? 'problem-report' : k)) + ' terms. Orders already placed keep the old ones.');
    return s.store_id;
  },
  'store.code_issued'(ctx, data, x) {
    const s = storeOf(x.store_id), k = x.code; if (p.findCode(data, s.store_id, k.code)) reject('The store already has that code.'); if (k.kind === 'percent' && (k.value < 1 || k.value > 100)) reject('A percent code is between 1 and 100.'); if (k.starts_at !== null && k.ends_at !== null && ms(k.ends_at) <= ms(k.starts_at)) reject('The code ends before it starts.');
    data.codes.push({store_id: s.store_id, ...copy(k), issued_at: ctx.virtual_now});
    // A code that is already over is no gift. The notice names every condition, as the store's page does.
    if (k.ends_at === null || ms(k.ends_at) > ms(ctx.virtual_now)) r.notify(ctx, data, 'code', s.store_id, s.name + ' sent you the code ' + k.code + ': ' + bare(k.description) + (k.min_subtotal_cents && !/over/.test(k.description) ? ', on ' + dollars(k.min_subtotal_cents) + ' or more' : '') + (k.excludes_sale && !/sale/.test(k.description) ? ', not on sale items' : '') + (k.first_order_only && !/first/.test(k.description) ? ', for a first order there' : '') + (k.once ? ', one use' : '') + (k.starts_at !== null && ms(k.starts_at) > ms(ctx.virtual_now) ? ', from ' + sayDateYear(localDate(k.starts_at)) : '') + (k.ends_at ? ', until ' + sayDateYear(lastDay(k.ends_at)) : '') + '.'); return s.store_id;
  },
  'store.message'(ctx, data, x) { const s = storeOf(x.store_id), order = x.order ? findOrder(data, x.order) : null; if (order && order.store_id !== s.store_id) reject('The order is from another store.'); if (!x.text.trim()) reject('The message is blank.'); return r.notify(ctx, data, 'message', s.store_id, x.text.trim(), {order_id: order ? order.order_id : null}); },
  'order.shipped'(ctx, data, x) {
    const order = findOrder(data, x.order); if (order.cancelled) reject('The order is cancelled.'); if (ms(ctx.virtual_now) < ms(order.placed_at)) reject('The order was placed later.');
    const items = lines(order, x.lines, i => { const n = o.units(data, order, i); return n.ordered - n.cancelled - n.shipped; }); if (!items.length) reject('Everything in the order has already shipped.');
    const id = ship(ctx, data, order, items, x, null), left = order.items.reduce((n, i) => { const u = o.units(data, order, i); return n + u.ordered - u.cancelled - u.shipped; }, 0), parcel = order.parcels.find(y => y.parcel_id === id);
    r.notify(ctx, data, 'shipped', order.store_id, storeOf(order.store_id).name + ' shipped ' + (left ? 'part of ' : '') + 'order ' + order.number + ' with ' + x.carrier + '. Expected ' + sayDate(parcel.eta_date, ctx.virtual_now) + '.' + (left ? ' The rest follows separately.' : ''), {order_id: order.order_id, parcel_id: id}); return id;
  },
  'parcel.scanned'(ctx, data, x) {
    const {order, parcel} = findParcel(data, x.parcel), last = o.lastScan(parcel); if (o.FINAL.has(last.status)) reject('The parcel is already ' + last.status.replace(/_/g, ' ') + '.'); if (x.eta_date !== undefined && x.eta_date < localDate(ctx.virtual_now)) reject('The new expected date is in the past.');
    const before = o.orderStatus(data, order); parcel.scans.push({at: ctx.virtual_now, status: x.status, place: x.place, note: x.note ?? null}); if (x.eta_date) parcel.eta_date = x.eta_date;
    earn(ctx, data, order, before);
    if (x.status !== 'in_transit') r.notify(ctx, data, x.status === 'delivered' ? 'delivered' : 'parcel_update', order.store_id, 'A parcel from ' + storeOf(order.store_id).name + ' for ' + order.address.name + ' ' + SAY[x.status] + '.' + (x.note ? ' ' + x.note : '') + (x.eta_date ? ' Now expected ' + sayDate(x.eta_date, ctx.virtual_now) + '.' : ''), {order_id: order.order_id, parcel_id: parcel.parcel_id});
    return parcel.parcel_id;
  },
  'order.items_cancelled'(ctx, data, x) {
    const order = findOrder(data, x.order), s = storeOf(order.store_id); if (order.cancelled) reject('The order is already cancelled.');
    const items = lines(order, x.lines, i => { const n = o.units(data, order, i); return n.ordered - n.cancelled - n.shipped; }); if (!items.length) reject('Nothing in the order is still waiting to ship.');
    const before = o.orderStatus(data, order), after = i => i.cancelled_quantity + (items.find(y => y.item_id === i.item_id)?.quantity || 0), all = order.items.every(i => after(i) === i.quantity), nothing = order.items.every(i => after(i) + o.units(data, order, i).gone === i.quantity), money = r.refund(ctx, data, order, 'store_cancelled', items, {shipping: nothing ? shippingLeft(data, order) : 0, note: x.reason});
    for (const y of items) o.item(order, y.item_id).cancelled_quantity += y.quantity; if (all) order.cancelled = {at: ctx.virtual_now, by: 'store', reason: x.reason}; earn(ctx, data, order, before);
    r.notify(ctx, data, 'order_cancelled', s.store_id, s.name + ' cancelled ' + (all ? 'order ' : 'part of order ') + order.number + ': ' + x.reason.replace(/\.$/, '') + '. ' + r.refundWords(money, s.name) + ' is on its way back.', {order_id: order.order_id}); return order.order_id;
  },
  'return.received'(ctx, data, x) { const y = findReturn(data, x.return); if (y.status !== 'requested') reject('The return is already ' + y.status + '.'); const order = byOrder(data, y.order_id);
    // A parcel can be under way after the last day to send it. It counts as long as its units were not used for something else since.
    if (o.expired(y, ctx.virtual_now) && y.items.some(i => i.quantity > o.free(data, order, o.item(order, i.item_id), ctx.virtual_now))) reject('The return was not sent in time, and its units are in a later return or report.');
    y.status = 'received'; y.received_at = ctx.virtual_now; r.notify(ctx, data, 'return_update', order.store_id, storeOf(order.store_id).name + ' received your return for order ' + order.number + '.', {order_id: order.order_id}); return y.return_id; },
  'return.refunded'(ctx, data, x) {
    const y = findReturn(data, x.return), order = byOrder(data, y.order_id), s = storeOf(order.store_id), less = x.deduction_cents || 0; if (y.status !== 'received') reject(y.status === 'requested' ? 'The return has not been received.' : 'The return is already ' + y.status + '.');
    if (less > y.refund_cents) reject('The deduction is more than the refund.'); if (less && !x.note) reject('A deduction needs a note.');
    const money = r.refund(ctx, data, order, 'return', y.items, {fees: y.label_fee_cents + y.restocking_cents + less, to: y.refund_to, note: x.note ?? null, ownReturn: y.return_id}); y.status = 'refunded'; y.refund_id = money.refund_id; y.store_note = x.note ?? null;
    r.notify(ctx, data, 'refund', order.store_id, s.name + ' refunded order ' + order.number + ': ' + r.refundWords(money, s.name) + '.' + (x.note ? ' ' + x.note : ''), {order_id: order.order_id}); return y.return_id;
  },
  'claim.resolved'(ctx, data, x) {
    const y = findClaim(data, x.claim), order = byOrder(data, y.order_id), s = storeOf(order.store_id); if (y.status !== 'open') reject('The report is already settled.'); if ((x.outcome === 'replacement') !== (x.parcel !== undefined)) reject('A replacement needs a parcel, and nothing else does.'); if (x.outcome === 'denied' && !x.note) reject('A refusal needs a note.');
    const before = o.orderStatus(data, order); let words;
    if (x.outcome === 'refund') { const whole = order.items.every(i => o.units(data, order, i).refunded + (y.items.find(z => z.item_id === i.item_id)?.quantity || 0) >= i.quantity), money = r.refund(ctx, data, order, 'claim', y.items, {shipping: whole ? shippingLeft(data, order) : 0, note: x.note ?? null}); y.status = 'refunded'; y.refund_id = money.refund_id; words = 'refunded ' + r.refundWords(money, s.name); earn(ctx, data, order, before); }
    else if (x.outcome === 'replacement') { y.replacement_parcel_id = ship(ctx, data, order, copy(y.items), x.parcel, y.claim_id); y.status = 'replaced'; words = 'is sending a replacement'; }
    else { y.status = 'denied'; words = 'did not accept the report'; }
    y.resolved_at = ctx.virtual_now; y.store_note = x.note ?? null; r.notify(ctx, data, 'problem_update', order.store_id, 'About your report on order ' + order.number + ': ' + s.name + ' ' + words + '.' + (x.note ? ' ' + x.note : ''), {order_id: order.order_id, parcel_id: y.replacement_parcel_id}); return y.claim_id;
  },
  'credit.granted'(ctx, data, x) { if (x.wallet !== 'stallway') storeOf(x.wallet); r.credit(ctx, data, x.wallet, x.amount_cents, 'gift', null); r.notify(ctx, data, 'credit', x.wallet === 'stallway' ? null : x.wallet, (x.wallet === 'stallway' ? 'Stallway' : storeOf(x.wallet).name) + ' gave you ' + dollars(x.amount_cents) + ' of credit' + (x.note ? ': ' + x.note.replace(/\.$/, '') : '') + '.'); return x.wallet; }
};
function termsProblem(t) {
  const ids = t.shipping.methods.map(m => m.method_id); if (new Set(ids).size !== ids.length) return 'Two shipping methods share an ID.'; if (t.shipping.processing_days[0] > t.shipping.processing_days[1] || t.shipping.methods.some(m => m.days[0] > m.days[1])) return 'A range of days is reversed.';
  if (t.returns.label === 'flat_fee' !== t.returns.label_fee_cents > 0) return 'A label fee goes with a flat_fee label, and only with that.'; const h = t.returns.holiday; if (h && (h.placed_from > h.placed_to || h.return_until < h.placed_to)) return 'The holiday return dates are reversed.'; return null;
}
function applyEvent(ctx, data, event) {
  const name = event.operation.slice(APP.length + 1); if (!HANDLE[name]) reject('Unsupported operation.'); const wrong = badDate(event.payload); if (wrong) reject(wrong + ' is not a day of the calendar.');
  const id = HANDLE[name](ctx, data, event.payload); r.record(ctx, data, 'event', name, {object_id: id, event_id: event.event_id}); log(ctx, APP + '.event_prepared', {event_id: event.event_id, object_id: id}); return data;
}
module.exports = {applyEvent, EVENTS: Object.keys(HANDLE), termsProblem, badDate, addDays};
