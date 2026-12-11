'use strict';
// Area: checkout (DESIGN.md sections 2, 4 and 5). checkout.preview prices the cart for one store, mode, timing, tender and
// discounts and stores nothing; orders.place recomputes the same quote, compares its token and commits the order.
const c = require('../common.cjs');
const catalog = require('../engines/catalog.cjs');
const hours = require('../engines/hours.cjs');
const points = require('../engines/points.cjs');
const rewards = require('../engines/rewards.cjs');
const offers = require('../engines/offers.cjs');
const cards = require('../engines/cards.cjs');
const orders = require('./orders.cjs');

// Issues before quote_changed in orders.place's check order; the rest (lines, discounts, tender) come after it.
const STRUCTURAL = new Set(['cart', 'store', 'mode', 'timing']);
const FLAG_TEXT = {sold_out:'sold out', out_of_season:'out of season', discontinued:'discontinued'};
const when = t => c.clock(t) + ' on ' + c.longDate(t);
const cardName = g => 'Gift card ending ' + g.last4 + ' ("' + g.nickname + '")';
function instant(value) {
  try { return c.parse(value); } catch (e) { return null; }
}

// The priced quote at `now`: issues in check order (tagged with their stage), the QUOTE view, its token and the parts the
// commit needs. quote is null when nothing can be priced (empty cart, unknown store).
function quote(data, args, now) {
  const issues = [], kind = args.timing.kind;
  const issue = (stage, code, line_id, message) => issues.push({stage, code, line_id, message});
  const attempt = (stage, lineId, fn) => {
    try { return fn(); } catch (e) {
      if (!e.code) throw e;
      issue(stage, e.code, lineId, e.message);
      return null;
    }
  };
  const cart = data.cart.lines;
  if (!cart.length) issue('cart', 'cart_empty', null, 'The cart is empty; add at least one line before checking out.');
  const st = c.find(data.stores, 'store_id', args.store_id);
  if (!st) {
    issue('store', 'not_found', null, 'There is no store ' + args.store_id + ' in this account.');
    return {issues, quote:null, token:null, parts:null};
  }
  attempt('mode', null, () => hours.checkMode(data, st, args.mode, kind));
  let timing = null;
  if (kind !== 'on_arrival' || st.on_arrival) {
    const probe = st.modes.includes(args.mode) ? args.mode : st.modes[0];
    timing = attempt('timing', null, () => hours.validateTiming(data, {store:st, mode:probe, timing:args.timing}, now));
  }
  const ws = kind === 'scheduled' ? instant(args.timing.window_start) : null;
  const t = timing || {timing:{kind, window_start:ws === null ? null : c.iso(ws), window_end:ws === null ? null : c.iso(ws + data.program.scheduled.window_min * c.MINUTE)},
    release_at:null, check_in_by:null, quoted_ready_at:null};
  const pickupAt = t.timing.window_start ? c.parse(t.timing.window_start) : now, today = c.localDate(now), pl = catalog.priceListOn(data, today);
  const lines = cart.map((l, i) => {
    const build = {item_id:l.item_id, size:l.size, options:l.options, removed:l.removed, qty:l.qty, label:l.label};
    for (const x of catalog.lineIssues(data, st, build, pickupAt)) issue('lines', x.code, l.line_id, 'Line ' + (i + 1) + ': ' + x.message);
    const unit = attempt('lines', l.line_id, () => catalog.unitCents(data, build, today)) || 0;
    return {line_id:l.line_id, item_id:l.item_id, size:l.size, options:l.options, removed:l.removed, qty:l.qty, unit_cents:unit, price_cents:unit * l.qty,
      flags:catalog.availability(data, st, build, pickupAt).flags, src:l};
  });
  const plan = rewards.planDiscounts(data, {lines, store_id:st.store_id, offers:args.offers || [], rewards:args.rewards || [], credits:args.credits || [],
    birthday:args.birthday || null}, now, {collect:true});
  for (const x of plan.issues) issue('discounts', x.code, x.line_id, x.message);
  for (const l of lines) {
    const d = plan.discounts[l.line_id];
    l.discount = d ? {kind:d.kind, ref:d.ref, cents:d.cents} : null;
    l.paid_cents = l.price_cents - (d ? d.cents : 0);
    l.tax_cents = c.taxHalfUp(l.paid_cents, st.tax_bp);
  }
  const totals = catalog.totals(lines), total = totals.total_cents;
  const redeem = plan.points_to_redeem, earn = c.pointsFor(lines.reduce((s, l) => s + l.paid_cents, 0)), bonus = plan.offer ? plan.offer.bonus : 0;
  const lots = [];
  let left = redeem;
  for (const lot of data.lots.filter(x => x.remaining > 0 && !points.isExpired(x, now)).sort(points.oldestFirst)) {
    if (left === 0) break;
    const n = Math.min(lot.remaining, left);
    lots.push({lot_id:lot.lot_id, points:n, expires_at:lot.expires_at});
    left -= n;
  }
  let tender;
  if (args.tender.kind === 'stored_card') {
    const refusal = cards.storedCardRefusal(data, total, now);
    if (refusal) issue('tender', refusal[0], null, refusal[1]);
    tender = {kind:'stored_card', gift_card_id:null, last4:data.stored_card.last4, balance_before_cents:null, balance_after_cents:null};
  } else {
    const id = args.tender.gift_card_id, g = c.find(data.gift_cards, 'gift_card_id', id);
    if (!g) issue('tender', 'not_found', null, 'There is no gift card ' + id + ' in this account.');
    else if (g.status === 'reported_lost') issue('tender', 'card_reported_lost', null, cardName(g) + ' was reported lost at ' + when(g.lost_at) + (g.replaced_by ? '; its balance moved to ' + g.replaced_by : '') + '.');
    else if (g.balance_cents < total) issue('tender', 'insufficient_balance', null, cardName(g) + ' has ' + c.usd(g.balance_cents) + '; the order total is ' + c.usd(total) + '.');
    tender = {kind:'gift_card', gift_card_id:id, last4:g ? g.last4 : null, balance_before_cents:g ? g.balance_cents : null, balance_after_cents:g ? g.balance_cents - total : null};
  }
  const offerUse = plan.offer ? [{offer_id:plan.offer.offer_id, line_id:plan.offer.line_id, cents:plan.offer.cents, bonus:plan.offer.bonus}] : [];
  const token = c.quoteToken({store_id:st.store_id, mode:args.mode, timing:t.timing, price_list_id:pl.price_list_id, tax_bp:st.tax_bp,
    lines:lines.map(l => ({cart_line_id:l.line_id, item_id:l.item_id, size:l.size, options:l.options, removed:l.removed, qty:l.qty, unit_cents:l.unit_cents,
      price_cents:l.price_cents, discount:l.discount, paid_cents:l.paid_cents, tax_cents:l.tax_cents, flags:l.flags})),
    offers:offerUse, tender:{kind:tender.kind, gift_card_id:tender.gift_card_id}, totals, points:{redeem, earn}});
  const bal = points.balance(data, now);
  const view = {store:{store_id:st.store_id, name:st.name}, mode:args.mode, timing:{...t.timing}, price_list_id:pl.price_list_id, tax_bp:st.tax_bp,
    lines:lines.map(l => ({line_id:l.line_id, item_id:l.item_id, name:c.itemName(data, l.item_id), size:l.size, options:c.optionLines(data, l.options), removed:[...l.removed],
      qty:l.qty, label:l.src.label, for_name:l.src.for_name, person_ref:l.src.person_ref, unit_cents:l.unit_cents, price_cents:l.price_cents,
      discount:l.discount && {...l.discount, points:l.discount.kind === 'reward' ? Number(l.discount.ref) : 0}, paid_cents:l.paid_cents, tax_cents:l.tax_cents, flags:[...l.flags]})),
    offers:offerUse, tender, totals,
    points:{redeem, earn, bonus, lots, balance_after:Math.max(0, bal.unexpired - redeem + earn + bonus - bal.deficit)},
    release_at:t.release_at, check_in_by:t.check_in_by, ready_estimate:t.quoted_ready_at,
    modify_until:kind === 'scheduled' ? t.release_at : kind === 'on_arrival' ? t.check_in_by : null};
  return {issues, quote:cart.length ? view : null, token:cart.length ? token : null, parts:{st, t, pl, lines, plan, totals, earn, bonus}};
}

function preview(ctx, data, args) {
  const q = quote(data, args, c.now(ctx));
  return {ok:q.issues.length === 0, issues:q.issues.map(({code, line_id, message}) => ({code, line_id, message})), quote:q.quote, quote_token:q.token};
}

// The token is a digest, so a refusal can state only the current figures.
function changedText(q) {
  const t = q.totals, notes = q.lines.flatMap((l, i) => l.flags.map(f => 'line ' + (i + 1) + ' (' + l.name + ') is ' + (f === 'sold_out' ? 'sold out at ' + q.store.name : FLAG_TEXT[f])));
  return 'The quote changed: the total is now ' + c.usd(t.total_cents) + ' (subtotal ' + c.usd(t.subtotal_cents) + ', discounts ' + c.usd(t.discount_cents) + ', tax ' +
    c.usd(t.tax_cents) + '), with ' + q.points.redeem + ' points to redeem and ' + (q.points.earn + q.points.bonus) + ' to earn' + (notes.length ? '; ' + notes.join('; ') : '') +
    '. Preview again before placing.';
}

function place(ctx, data, args, actedBy) {
  const now = c.now(ctx), q = quote(data, args, now);
  const blocking = q.issues.find(x => STRUCTURAL.has(x.stage));
  if (blocking) c.fail(blocking.code, blocking.message);
  if (args.quote_token !== q.token) c.fail('quote_changed', changedText(q.quote));
  if (q.issues.length) c.fail(q.issues[0].code, q.issues[0].message);
  return {order:orders.views.orderView(data, commit(ctx, data, args, q.parts, actedBy), now)};
}

// One commit: the order with lines <order>-k in cart order, the tender charged (auto-reload may follow), reward points
// redeemed per line oldest first, points earned, the offer use, credits used, the cart emptied.
function commit(ctx, data, args, {st, t, pl, lines, plan, totals, earn, bonus}, actedBy) {
  const now = c.now(ctx), at = c.nowIso(ctx), orderId = c.nextId(data, 'ord');
  const lineIds = new Map(lines.map((l, i) => [l.line_id, orderId + '-' + (i + 1)]));
  const order = {order_id:orderId, placed_at:at, store_id:st.store_id, mode:args.mode, timing:{...t.timing}, release_at:t.release_at, check_in_by:t.check_in_by,
    quoted_ready_at:t.quoted_ready_at, ready_at:null, hold_until:null, picked_up_at:null, status:'placed', price_list_id:pl.price_list_id, tax_bp:st.tax_bp,
    lines:lines.map(l => ({line_id:lineIds.get(l.line_id), item_id:l.item_id, size:l.size, options:l.options.map(o => ({option_id:o.option_id, qty:o.qty})),
      removed:[...l.removed], qty:l.qty, label:l.src.label, for_name:l.src.for_name, person_ref:l.src.person_ref, unit_cents:l.unit_cents, price_cents:l.price_cents,
      discount:l.discount && {...l.discount, lots:[]}, paid_cents:l.paid_cents, tax_cents:l.tax_cents, cancelled_qty:0, refunded_cents:0, cancellation:null})),
    totals:{...totals}, tender:args.tender.kind === 'gift_card' ? {kind:'gift_card', gift_card_id:args.tender.gift_card_id} : {kind:'stored_card', last4:data.stored_card.last4},
    points:{earned:earn, bonus, lot_id:null, redeemed:[], reversed:0}, offer:null, check_in:null,
    pickup_code:t.timing.kind === 'on_arrival' ? null : c.pickupCode(data.account_id, orderId), cancellation:null, refunds:[], reports:[], history:[]};
  data.orders.push(order);
  c.record(order, at, 'placed', actedBy, {total_cents:totals.total_cents});
  if (order.tender.kind === 'gift_card') {
    const card = c.giftCard(data, order.tender.gift_card_id), r = cards.debit(data, {gift_card_id:card.gift_card_id, cents:totals.total_cents, kind:'order', ref:orderId}, now);
    if (r.txns.length) c.record(card, at, 'charged', actedBy, {order_id:orderId, cents:totals.total_cents});
    if (r.auto_reload === 'posted') c.record(card, at, 'auto_reloaded', actedBy, {order_id:orderId, amount_cents:r.txns[1].cents});
    if (r.auto_reload === 'failed') c.record(card, at, 'auto_reload_failed', actedBy, {order_id:orderId, reason:r.auto_reload_reason, enabled:false});
  } else cards.chargeStoredCard(data, totals.total_cents, now);
  if (plan.redeem.length) {
    const r = points.redeem(data, {lines:plan.redeem.map(x => ({line_id:lineIds.get(x.line_id), points:x.points})), ref:orderId}, now);
    for (const a of r.allocations) order.lines.find(l => l.line_id === a.line_id).discount.lots = a.lots;
    order.points.redeemed = r.redeemed;
  }
  if (earn + bonus > 0) order.points.lot_id = points.earn(data, {points:earn, bonus, ref:orderId}, now).lot_id;
  if (plan.offer) {
    const o = plan.offer;
    offers.appendUse(data, {offer_id:o.offer_id, order_id:orderId}, now);
    order.offer = {offer_id:o.offer_id, line_id:o.line_id ? lineIds.get(o.line_id) : null, cents:o.cents, bonus:o.bonus};
    c.record(c.offer(data, o.offer_id), at, 'used', actedBy, {order_id:orderId, line_id:order.offer.line_id});
  }
  for (const x of args.credits || []) Object.assign(c.credit(data, x.credit_id), {status:'used', used_in:{order_id:orderId, line_id:lineIds.get(x.line_id)}});
  data.cart.lines = [];
  data.cart.updated_at = at;
  c.record(data.cart, at, 'emptied', actedBy, {order_id:orderId});
  return order;
}

module.exports = {tools:{'checkout.preview':preview, 'orders.place':place}, events:{}, quote};
