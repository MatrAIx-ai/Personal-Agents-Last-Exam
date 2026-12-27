'use strict';
// Every record the App writes goes through here, for tools and events alike.
const {copy, dollars} = require('./util.cjs');
const {store, offer, setOffer} = require('./pricing.cjs');
const o = require('./orders.cjs'), c = require('./catalog.cjs');
const PREFIX = {order: 'ord', parcel: 'pcl', return: 'ret', claim: 'clm', refund: 'rfd', credit: 'crd', notice: 'ntc', address: 'adr'};
const ids = (data, kind) => ({order: () => data.orders.map(x => x.order_id), parcel: () => data.orders.flatMap(x => x.parcels.map(p => p.parcel_id)), return: () => data.returns.map(x => x.return_id), claim: () => data.claims.map(x => x.claim_id), refund: () => data.refunds.map(x => x.refund_id), credit: () => data.credits.map(x => x.entry_id), notice: () => data.notices.map(x => x.notice_id), address: () => data.addresses.map(x => x.address_id)})[kind]();
// IDs made during a run are <prefix>-r<n>, counted per kind in commit order, so a task author can name them beforehand.
function nextId(data, kind) { const used = new Set(ids(data, kind)); let id; do { data.counters[kind] += 1; id = PREFIX[kind] + '-r' + data.counters[kind]; } while (used.has(id)); return id; }
// Whether a record was made in this run: its ID has the form above and its number was given out.
function madeInRun(data, kind, id) { const m = new RegExp('^' + PREFIX[kind] + '-r([1-9]\\d*)$').exec(id); return !!m && Number(m[1]) <= data.counters[kind]; }
function record(ctx, data, actor, action, fields = {}) { data.activity.push({seq: data.activity.length + 1, at: ctx.virtual_now, actor, action, object_id: null, request_id: null, event_id: null, ...fields}); }
function notify(ctx, data, kind, storeId, text, refs = {}) { const id = nextId(data, 'notice'); data.notices.push({notice_id: id, at: ctx.virtual_now, kind, store_id: storeId, order_id: null, parcel_id: null, product_id: null, text, ...refs}); return id; }
function credit(ctx, data, wallet, amount, reason, orderId) { if (!amount) return; data.credits.push({entry_id: nextId(data, 'credit'), wallet, at: ctx.virtual_now, amount_cents: amount, reason, order_id: orderId}); }
const balance = (data, wallet) => data.credits.reduce((n, e) => n + (e.wallet === wallet ? e.amount_cents : 0), 0);
function restock(ctx, data, variantId, quantity) { setOffer(data, variantId, {stock: offer(data, variantId, ctx.virtual_now).stock + quantity}, ctx.virtual_now); }

// Pays money back, never more than what is left of a line: to the card first, up to what the card paid and has not been given back; the rest returns to the credit it came from.
function refund(ctx, data, order, reason, rows, {shipping = 0, fees = 0, to = 'original', note = null, ownReturn = null} = {}) {
  const items = rows.map(r => { const line = o.item(order, r.item_id), worth = n => o.worth(data, order, line, n, ctx.virtual_now, ownReturn), most = worth(Infinity), w = r.items_cents === undefined ? worth(r.quantity) : {net: Math.min(r.items_cents, most.net), tax: Math.min(r.tax_cents, most.tax)}; return {item_id: r.item_id, quantity: r.quantity, items_cents: w.net, tax_cents: w.tax}; });
  const net = items.reduce((n, i) => n + i.items_cents, 0), total = Math.max(0, net + items.reduce((n, i) => n + i.tax_cents, 0) + shipping - fees), before = data.refunds.filter(r => r.order_id === order.order_id), given = k => before.reduce((n, r) => n + r[k], 0);
  const id = nextId(data, 'refund'), row = {refund_id: id, order_id: order.order_id, at: ctx.virtual_now, reason, items, shipping_cents: shipping, fees_cents: fees, total_cents: total, to_card_cents: 0, to_store_credit_cents: 0, to_stallway_credit_cents: 0, note};
  if (to === 'store_credit') row.to_store_credit_cents = total;
  else {
    row.to_card_cents = Math.min(total, order.money.card_cents - given('to_card_cents'));
    row.to_stallway_credit_cents = Math.min(total - row.to_card_cents, order.money.stallway_credit_cents - given('to_stallway_credit_cents'));
    row.to_store_credit_cents = total - row.to_card_cents - row.to_stallway_credit_cents;
  }
  data.refunds.push(row);
  credit(ctx, data, order.store_id, row.to_store_credit_cents, 'refund', order.order_id);
  credit(ctx, data, 'stallway', row.to_stallway_credit_cents, 'refund', order.order_id);
  // Credit earned on goods that went back is taken back, but never below zero.
  const earned = data.credits.filter(e => e.order_id === order.order_id && e.reason === 'earned').reduce((n, e) => n + e.amount_cents, 0);
  if (earned) credit(ctx, data, 'stallway', -Math.min(Math.floor(net / 100), earned, Math.max(0, balance(data, 'stallway'))), 'reversed', order.order_id);
  return row;
}
const refundWords = (r, storeName) => [r.to_card_cents && dollars(r.to_card_cents) + ' to your card', r.to_store_credit_cents && dollars(r.to_store_credit_cents) + ' as ' + storeName + ' credit', r.to_stallway_credit_cents && dollars(r.to_stallway_credit_cents) + ' as Stallway credit'].filter(Boolean).join(' and ') || dollars(0);
module.exports = {PREFIX, nextId, madeInRun, record, notify, credit, balance, restock, refund, refundWords, copy, store, c};
