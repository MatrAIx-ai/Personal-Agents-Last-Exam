'use strict';
// Area: orders (DESIGN.md sections 2, 4.7, 5 and 6): the order view, orders.list and orders.get, the writes that change,
// cancel, check in and report an order, the store's order events and store.hours_changed. Every cancellation and refund
// goes through settleRefund: money back to the tender or its replacement card, reward points back to their lots, credits
// and the offer use restored, then earned and bonus points reversed.
const c = require('../common.cjs');
const catalog = require('../engines/catalog.cjs');
const hours = require('../engines/hours.cjs');
const points = require('../engines/points.cjs');
const rewards = require('../engines/rewards.cjs');
const offers = require('../engines/offers.cjs');
const cards = require('../engines/cards.cjs');
const rules = require('../time-rules.cjs');

const MODIFIABLE = new Set(['placed', 'accepted']);
const NOT_READY = new Set(['placed', 'accepted', 'preparing']);
const HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const KIND_TEXT = {asap:'an ASAP', scheduled:'a scheduled', on_arrival:'an on-arrival'};
const when = t => c.clock(t) + ' on ' + c.longDate(t);
const open = l => l.qty - l.cancelled_qty;
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
const defined = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

// ---- views ------------------------------------------------------------------------------------------------------------
// A scheduled order past its kitchen release reads as preparing, with the rule entry in its timeline; nothing is written.
function projected(order, now) {
  const status = rules.orderStatus(order, now);
  if (status === order.status) return {status, history:order.history};
  const history = order.history.slice();
  rules.insertHistory(history, {at:c.stamp(order.release_at), action:'preparing', acted_by:c.ruleActor('kitchen_release', {event_id:null}), detail:{from:order.status}});
  return {status, history};
}
// DESIGN section 5: by timing kind only; order_status says whether the window is still open.
const modifyUntil = order => (order.timing.kind === 'scheduled' ? order.release_at : order.timing.kind === 'on_arrival' ? order.check_in_by : null);
const lineView = (data, l) => ({line_id:l.line_id, item_id:l.item_id, name:c.itemName(data, l.item_id), size:l.size, options:c.optionLines(data, l.options),
  removed:[...l.removed], qty:l.qty, label:l.label, for_name:l.for_name, person_ref:l.person_ref, unit_cents:l.unit_cents, price_cents:l.price_cents,
  discount:l.discount && {kind:l.discount.kind, ref:l.discount.ref, cents:l.discount.cents, points:sum(l.discount.lots, p => p[1])},
  paid_cents:l.paid_cents, tax_cents:l.tax_cents, cancelled_qty:l.cancelled_qty, refunded_cents:l.refunded_cents, cancellation:l.cancellation && {...l.cancellation}});

function orderView(data, order, now) {
  const p = projected(order, now), t = order.tender;
  return {order_id:order.order_id, placed_at:order.placed_at, store:c.storeRef(data, order.store_id), mode:order.mode, timing:{...order.timing},
    order_status:p.status, price_list_id:order.price_list_id, tax_bp:order.tax_bp, release_at:order.release_at, check_in_by:order.check_in_by,
    quoted_ready_at:order.quoted_ready_at, ready_at:order.ready_at, hold_until:order.hold_until, picked_up_at:order.picked_up_at,
    modify_until:modifyUntil(order),
    report_window_until:order.picked_up_at && c.iso(c.parse(order.picked_up_at) + data.program.report_hours * c.HOUR),
    lines:order.lines.map(l => lineView(data, l)), totals:{...order.totals},
    tender:{kind:t.kind, gift_card_id:t.kind === 'gift_card' ? t.gift_card_id : null, last4:c.tenderLast4(data, t)},
    points:{earned:order.points.earned, bonus:order.points.bonus, redeemed:sum(order.points.redeemed, x => x[1]), reversed:order.points.reversed},
    offer:order.offer && {...order.offer}, check_in:order.check_in && {...order.check_in}, pickup_code:order.pickup_code,
    cancellation:order.cancellation && {...order.cancellation},
    refunds:order.refunds.map(r => ({refund_id:r.refund_id, at:r.at, line_ids:[...r.line_ids], cents:r.cents, tax_cents:r.tax_cents,
      to:{kind:r.to.kind, last4:c.tenderLast4(data, r.to)}, reason:r.reason})),
    reports:order.reports.map(r => ({...r})), timeline:c.timeline(p.history)};
}
const orderSummary = (data, o, now) => ({order_id:o.order_id, placed_at:o.placed_at, store:c.storeRef(data, o.store_id), mode:o.mode, timing_kind:o.timing.kind,
  order_status:rules.orderStatus(o, now), line_count:o.lines.length, totals:{...o.totals}, pickup_at:o.picked_up_at || o.timing.window_start || o.quoted_ready_at || null});
const creditView = (data, cr, now) => ({credit_id:cr.credit_id, item_id:cr.item_id, name:c.itemName(data, cr.item_id), size:cr.size, options:c.optionLines(data, cr.options),
  issued_at:cr.issued_at, expires_at:cr.expires_at, credit_status:rewards.creditState(cr, now), from:{...cr.from}, used_in:cr.used_in && {...cr.used_in}});

function list(ctx, data, args) {
  const now = c.now(ctx), rows = [];
  for (const o of data.orders) {
    if (args.store_id !== undefined && o.store_id !== args.store_id) continue;
    if (args.from !== undefined || args.to !== undefined) {
      const day = c.localDate(o.placed_at);
      if ((args.from !== undefined && day < args.from) || (args.to !== undefined && day > args.to)) continue;
    }
    if (args.order_status !== undefined && rules.orderStatus(o, now) !== args.order_status) continue;
    rows.push(o);
  }
  rows.sort((a, b) => c.parse(b.placed_at) - c.parse(a.placed_at) || (a.order_id < b.order_id ? 1 : -1));
  return {orders:rows.slice(0, args.limit || 50).map(o => orderSummary(data, o, now)), matched:rows.length};
}
const get = (ctx, data, args) => ({order:orderView(data, c.order(data, args.id), c.now(ctx))});

// ---- checks -------------------------------------------------------------------------------------------------------------
function notClosed(order) {
  const id = 'Order ' + order.order_id;
  if (order.status === 'cancelled') c.fail('order_closed', id + ' was cancelled' + (order.cancellation ? ' at ' + when(order.cancellation.at) : '') + '.');
  if (order.status === 'picked_up') c.fail('order_closed', id + ' was picked up at ' + when(order.picked_up_at) + '.');
  if (order.status === 'unclaimed') c.fail('order_closed', id + ' was never picked up; it became unclaimed after its hold ended at ' + when(order.hold_until) + '.');
}
function notStarted(order, status, verb) {
  if (MODIFIABLE.has(status)) return;
  const since = status === 'preparing' && order.release_at ? ' (released to the kitchen at ' + when(order.release_at) + ')' : '';
  c.fail('preparation_started', 'Order ' + order.order_id + ' is ' + status + since + ', so it can no longer be ' + verb + '.');
}

// ---- refunds ------------------------------------------------------------------------------------------------------------
// Paid amount and tax of k open units of a line: the units without the discount go first, and an amount_off or
// percent_off offer is recomputed on the remaining price.
function amounts(data, order, line, k) {
  if (k <= 0) return {paid:0, tax:0};
  if (k >= line.qty) return {paid:line.paid_cents, tax:line.tax_cents};
  const price = line.unit_cents * k, d = line.discount, offer = d && d.kind === 'offer' ? c.find(data.offers, 'offer_id', d.ref) : null;
  const off = !d ? 0 : offer && (offer.kind === 'amount_off' || offer.kind === 'percent_off') ? offers.discountCents(offer, {price_cents:price, unit_cents:line.unit_cents}) : d.cents;
  const paid = Math.max(0, price - off);
  return {paid, tax:c.taxHalfUp(paid, order.tax_bp)};
}
// Refund of a line going from `from` to `to` open units, never more than its paid + tax less its earlier refunds.
function lineRefund(data, order, line, from, to) {
  const a = amounts(data, order, line, from), b = amounts(data, order, line, to);
  const total = Math.max(0, Math.min(line.paid_cents + line.tax_cents - line.refunded_cents, a.paid + a.tax - b.paid - b.tax));
  const paid = Math.min(Math.max(0, a.paid - b.paid), total);
  line.refunded_cents += total;
  return {line_id:line.line_id, paid, tax:total - paid};
}
// One refund to the tender or the end of its replacement chain; reward points of the lines emptied now back to their lots
// and their credits available again; the offer use removed when asked; then points reversed from the order's own lot
// first: all that remain on a whole cancellation, else floor(refunded paid / 50) capped by the earned points left.
function settleRefund(ctx, data, order, {parts, emptied = [], dropOffer = false, whole = false, reason, ref = null}, actedBy) {
  const now = c.now(ctx), at = c.nowIso(ctx), cents = sum(parts, p => p.paid), tax = sum(parts, p => p.tax);
  if (cents + tax > 0) {
    const out = cards.refund(data, {tender:order.tender, cents:cents + tax, ref:order.order_id}, now);
    const refund = {refund_id:c.nextId(data, 'rfd'), at, line_ids:parts.filter(p => p.paid + p.tax > 0).map(p => p.line_id), cents, tax_cents:tax, to:out.to, reason, ref};
    order.refunds.push(refund);
    if (out.txn) c.record(c.giftCard(data, out.to.gift_card_id), at, 'refunded', actedBy, {order_id:order.order_id, refund_id:refund.refund_id, cents:cents + tax});
  }
  const lots = [].concat(...emptied.filter(l => l.discount && l.discount.kind === 'reward').map(l => l.discount.lots));
  const returned = lots.length ? points.returnPoints(data, {lots, ref:order.order_id}, now).returned : 0;
  for (const l of emptied) {
    const cr = l.discount && l.discount.kind === 'credit' ? c.find(data.credits, 'credit_id', l.discount.ref) : null;
    if (cr && cr.used_in && cr.used_in.order_id === order.order_id) Object.assign(cr, {status:'available', used_in:null});
  }
  let bonus = 0;
  if (dropOffer && order.offer) {
    const removed = offers.removeUse(data, order);
    bonus = removed.bonus;
    c.record(c.offer(data, removed.offer_id), at, 'use_removed', actedBy, {order_id:order.order_id});
  }
  const left = order.points.earned + order.points.bonus - order.points.reversed;
  const n = Math.max(0, whole ? left : Math.min(left, Math.min(c.pointsFor(cents), order.points.earned - order.points.reversed) + bonus));
  if (n > 0) points.reverse(data, {points:n, lot_id:order.points.lot_id, ref:order.order_id}, now);
  order.points.reversed += n;
  return {refund_cents:cents + tax, points_returned:returned, points_reversed:n};
}
// Whole-order cancellation (customer, store, closure, check-in expiry): every open line cancelled and refunded.
function cancelWhole(ctx, data, order, {by, reason, event_id = null, closure_until = null, ref = null}, actedBy) {
  const at = c.nowIso(ctx), parts = [], emptied = [];
  for (const l of order.lines) {
    const k = open(l);
    if (k === 0) continue;
    parts.push(lineRefund(data, order, l, k, 0));
    l.cancelled_qty = l.qty;
    l.cancellation = {by, reason, at, event_id};
    emptied.push(l);
  }
  order.status = 'cancelled';
  order.cancellation = {by, reason, at, event_id, closure_until};
  const out = settleRefund(ctx, data, order, {parts, emptied, dropOffer:true, whole:true, reason, ref}, actedBy);
  c.record(order, at, 'cancelled', actedBy, {by, reason, closure_until, ...out});
  return out;
}

// ---- writes -------------------------------------------------------------------------------------------------------------
function change(ctx, data, args, actedBy) {
  const order = c.order(data, args.id), now = c.now(ctx), at = c.nowIso(ctx), patch = args.patch || {}, st = c.store(data, order.store_id), id = order.order_id;
  notClosed(order);
  notStarted(order, rules.orderStatus(order, now), 'changed');
  let timing = null;
  if (patch.window_start !== undefined) {
    if (order.timing.kind !== 'scheduled') c.fail('invalid_pickup_time', 'Order ' + id + ' is ' + KIND_TEXT[order.timing.kind] + ' order; only a scheduled order has a pickup window to move.');
    timing = hours.validateTiming(data, {store:st, mode:order.mode, timing:{kind:'scheduled', window_start:patch.window_start}}, now);
    order.lines.forEach((l, i) => {
      if (open(l) === 0) return;
      const x = catalog.lineIssues(data, null, l, timing.timing.window_start)[0];
      if (x) c.fail(x.code === 'out_of_season' ? 'out_of_season' : 'invalid_build', 'Line ' + (i + 1) + ' on the new pickup date: ' + x.message);
    });
  }
  if (patch.mode !== undefined && patch.mode !== order.mode) {
    if (order.timing.kind === 'on_arrival') c.fail('mode_not_offered', 'Order ' + id + ' is an on-arrival order; its pickup mode is chosen at check-in.');
    hours.checkMode(data, st, patch.mode, order.timing.kind);
  }
  const edits = [], seen = new Set();
  for (const e of patch.lines || []) {
    const line = c.orderLine(order, e.line_id), k = open(line), name = 'Line ' + line.line_id;
    if (seen.has(line.line_id)) c.fail('invalid_build', name + ' is named twice in the patch.');
    seen.add(line.line_id);
    if (k === 0) c.fail('invalid_build', name + ' was already cancelled.');
    if (e.remove !== true && e.qty !== undefined && (!Number.isInteger(e.qty) || e.qty < 1 || e.qty > k)) {
      c.fail('invalid_build', name + ' has ' + k + ' unit' + (k === 1 ? '' : 's') + ' left; a change can lower it to 1-' + k + ' (remove: true drops the line; units and options cannot be added); got ' + e.qty + '.');
    }
    if (typeof e.label === 'string' && e.label.length > data.program.label_max) c.fail('invalid_build', name + ': a label has at most ' + data.program.label_max + ' characters; got ' + e.label.length + '.');
    edits.push({line, keep:e.remove === true ? 0 : e.qty === undefined ? k : e.qty, e});
  }
  const remaining = sum(order.lines, l => { const x = edits.find(y => y.line === l); return x ? x.keep : open(l); });
  if (remaining === 0) c.fail('use_cancel', 'This change would remove every remaining unit of order ' + id + '; cancel it with orders.cancel instead.');
  if (timing) Object.assign(order, {timing:timing.timing, release_at:timing.release_at, quoted_ready_at:timing.quoted_ready_at});
  if (patch.mode !== undefined) order.mode = patch.mode;
  const parts = [], emptied = [], changed = [];
  let dropOffer = false;
  for (const {line, keep, e} of edits) {
    if (e.label !== undefined) line.label = e.label;
    if (e.for_name !== undefined) line.for_name = e.for_name;
    const k = open(line);
    if (keep < k) {
      parts.push(lineRefund(data, order, line, k, keep));
      line.cancelled_qty += k - keep;
      if (keep === 0) {
        line.cancellation = {by:'customer', reason:'customer_change', at, event_id:null};
        emptied.push(line);
      }
      dropOffer = dropOffer || offers.useRemoved(order, {kind:'remove_units', line_id:line.line_id, remaining_qty:keep});
    }
    changed.push(defined({line_id:line.line_id, qty:keep, label:e.label, for_name:e.for_name}));
  }
  const out = settleRefund(ctx, data, order, {parts, emptied, dropOffer, reason:'customer_change'}, actedBy);
  c.record(order, at, 'changed', actedBy, defined({window_start:timing ? timing.timing.window_start : undefined, mode:patch.mode, lines:changed.length ? changed : undefined, ...out}));
  return {order:orderView(data, order, now)};
}

function cancel(ctx, data, args, actedBy) {
  const order = c.order(data, args.id), now = c.now(ctx);
  notClosed(order);
  notStarted(order, rules.orderStatus(order, now), 'cancelled');
  cancelWhole(ctx, data, order, {by:'customer', reason:'customer_request'}, actedBy);
  return {order:orderView(data, order, now)};
}

// Arrival is the account owner's act: user.acted runs this with actor user; an Agent call is recorded as a tool call.
function checkIn(ctx, data, args, actedBy) {
  const order = c.order(data, args.id), now = c.now(ctx), at = c.nowIso(ctx), st = c.store(data, order.store_id), id = order.order_id;
  notClosed(order);
  const onArrival = order.timing.kind === 'on_arrival';
  if (!onArrival && order.mode !== 'curbside') c.fail('invalid_state', 'Order ' + id + ' is ' + KIND_TEXT[order.timing.kind] + ' ' + order.mode.replace('_', ' ') + ' order; check-in is for on-arrival and curbside orders.');
  if (!onArrival && args.mode !== 'curbside') c.fail('invalid_state', 'Order ' + id + ' is a curbside order; check in with mode curbside and a spot.');
  if (order.check_in) c.fail('already_checked_in', 'Order ' + id + ' was checked in at ' + when(order.check_in.at) + '.');
  if (onArrival) {
    const by = order.check_in_by ? c.parse(order.check_in_by) : now;
    if (now >= by || c.localDate(now) !== c.localDate(order.placed_at)) {
      c.fail('check_in_closed', 'Check-in for order ' + id + ' closed at ' + when(by) + ', 15 minutes before ' + st.name + ' closes; it is ' + when(now) + '.');
    }
  }
  hours.checkMode(data, st, args.mode, null);
  if (args.mode === 'curbside' && !(Number.isInteger(args.spot) && args.spot >= 1 && args.spot <= st.curbside_spots)) {
    c.fail('spot_required', 'Curbside pickup at ' + st.name + ' needs a spot from 1 to ' + st.curbside_spots + (args.spot === undefined ? '' : '; got ' + args.spot) + '.');
  }
  if (!hours.isOpen(data, st, now)) c.fail('store_closed', st.name + ' is not open at ' + when(now) + '.');
  order.check_in = {at, mode:args.mode, spot:args.mode === 'curbside' ? args.spot : null};
  if (onArrival) {
    Object.assign(order, {mode:args.mode, pickup_code:c.pickupCode(data.account_id, id), status:'preparing', release_at:at, quoted_ready_at:c.iso(now + st.lead_min * c.MINUTE)});
  }
  c.record(order, at, 'checked_in', actedBy, {mode:args.mode, spot:order.check_in.spot, status:order.status});
  return {order:orderView(data, order, now)};
}

function report(ctx, data, args, actedBy) {
  const order = c.order(data, args.id), line = c.orderLine(order, args.line_id), now = c.now(ctx), at = c.nowIso(ctx), id = order.order_id;
  if (order.status !== 'picked_up') c.fail('not_picked_up', 'Order ' + id + ' is ' + rules.orderStatus(order, now) + '; only a picked-up order can be reported.');
  const until = c.parse(order.picked_up_at) + data.program.report_hours * c.HOUR;
  if (now > until) c.fail('report_window_closed', 'Reports for order ' + id + ' closed at ' + when(until) + ', ' + data.program.report_hours + ' hours after pickup.');
  const prior = order.reports.find(r => r.line_id === line.line_id);
  if (prior) c.fail('already_reported', 'Line ' + line.line_id + ' was already reported at ' + when(prior.at) + ' (' + prior.report_id + ', ' + prior.resolution + ').');
  if (open(line) === 0) c.fail('invalid_state', 'Every unit of line ' + line.line_id + ' was cancelled before pickup; there is nothing to report.');
  if (args.resolution === 'refund' && line.discount && line.discount.kind !== 'offer') {
    c.fail('credit_only', 'Line ' + line.line_id + ' was paid by a ' + (line.discount.kind === 'reward' ? line.discount.ref + '-point reward' : line.discount.kind === 'credit' ? 'replacement credit' : 'birthday reward') +
      ', so it can be reported for a replacement credit only.');
  }
  const rep = {report_id:c.nextId(data, 'rpt'), line_id:line.line_id, issue:args.issue, resolution:args.resolution, note:args.note === undefined ? null : args.note, at,
    refund_cents:0, credit_id:null};
  let credit = null, out = {points_reversed:0};
  if (args.resolution === 'refund') {
    out = settleRefund(ctx, data, order, {parts:[lineRefund(data, order, line, open(line), 0)], dropOffer:offers.useRemoved(order, {kind:'report_refund', line_id:line.line_id}),
      reason:'report_' + args.issue, ref:rep.report_id}, actedBy);
    rep.refund_cents = out.refund_cents;
  } else {
    credit = {credit_id:c.nextId(data, 'cr'), item_id:line.item_id, size:line.size, options:line.options.map(o => ({option_id:o.option_id, qty:o.qty})),
      from:{order_id:id, line_id:line.line_id, report_id:rep.report_id}, issued_at:at, expires_at:rewards.creditExpiry(data, at), status:'available', used_in:null};
    data.credits.push(credit);
    rep.credit_id = credit.credit_id;
  }
  order.reports.push(rep);
  c.record(order, at, 'issue_reported', actedBy, {report_id:rep.report_id, line_id:line.line_id, issue:args.issue, resolution:args.resolution, credit_id:rep.credit_id,
    refund_cents:rep.refund_cents, points_reversed:out.points_reversed});
  return {order:orderView(data, order, now), report:{...rep}, credit:credit && creditView(data, credit, now)};
}

// ---- events -------------------------------------------------------------------------------------------------------------
const STEPS = {accepted:['placed'], preparing:['placed', 'accepted'], ready:['placed', 'accepted', 'preparing'], delayed:['placed', 'accepted', 'preparing'], picked_up:['ready']};
function progress(ctx, data, p, actedBy) {
  const order = c.order(data, p.order_id), now = c.now(ctx), at = c.nowIso(ctx), st = c.store(data, order.store_id), id = order.order_id;
  notClosed(order);
  if (order.timing.kind === 'on_arrival' && !order.check_in) c.fail('not_checked_in', 'On-arrival order ' + id + ' is not checked in, so the kitchen has not started it.');
  if (!STEPS[p.kind].includes(order.status)) c.fail('invalid_transition', 'Order ' + id + ' is ' + order.status + '; ' + p.kind + ' needs an order that is ' + STEPS[p.kind].join(' or ') + '.');
  let detail = null;
  if (p.kind === 'accepted') {
    const quoted = p.quoted_ready_at !== undefined ? c.parse(p.quoted_ready_at) : Math.max(now + st.lead_min * c.MINUTE, order.quoted_ready_at ? c.parse(order.quoted_ready_at) : 0);
    Object.assign(order, {status:'accepted', quoted_ready_at:c.iso(quoted)});
    detail = {quoted_ready_at:order.quoted_ready_at};
  } else if (p.kind === 'preparing') order.status = 'preparing';
  else if (p.kind === 'ready') {
    Object.assign(order, {status:'ready', ready_at:at, hold_until:c.iso(now + st.hold_min * c.MINUTE)});
    detail = {hold_until:order.hold_until};
  } else if (p.kind === 'delayed') {
    detail = {from:order.quoted_ready_at, quoted_ready_at:c.stamp(p.quoted_ready_at)};
    order.quoted_ready_at = detail.quoted_ready_at;
  } else Object.assign(order, {status:'picked_up', picked_up_at:at});
  c.record(order, at, p.kind, actedBy, detail);
}

function cancelledByStore(ctx, data, p, actedBy) {
  const order = c.order(data, p.order_id), at = c.nowIso(ctx), id = order.order_id, how = {by:'store', reason:p.reason, event_id:actedBy.event_id};
  notClosed(order);
  if (p.line_ids === undefined) return void cancelWhole(ctx, data, order, how, actedBy);
  if (!p.line_ids.length) c.fail('invalid_lines', 'line_ids is empty; leave it out to cancel the whole order ' + id + '.');
  const named = [];
  for (const lineId of p.line_ids) {
    const l = c.find(order.lines, 'line_id', lineId);
    if (!l) c.fail('invalid_lines', 'Order ' + id + ' has no line ' + lineId + '.');
    if (open(l) === 0) c.fail('invalid_lines', 'Line ' + lineId + ' was already cancelled' + (l.cancellation ? ' at ' + when(l.cancellation.at) : '') + '.');
    if (named.includes(l)) c.fail('invalid_lines', 'Line ' + lineId + ' is named twice.');
    named.push(l);
  }
  if (!order.lines.some(l => open(l) > 0 && !named.includes(l))) return void cancelWhole(ctx, data, order, how, actedBy);
  const parts = named.map(l => lineRefund(data, order, l, open(l), 0));
  for (const l of named) Object.assign(l, {cancelled_qty:l.qty, cancellation:{by:'store', reason:p.reason, at, event_id:actedBy.event_id}});
  const out = settleRefund(ctx, data, order, {parts, emptied:named, reason:p.reason}, actedBy);
  c.record(order, at, 'lines_cancelled', actedBy, {by:'store', reason:p.reason, line_ids:named.map(l => l.line_id), ...out});
}

function timeout(ctx, data, p, actedBy) {
  const order = c.order(data, p.order_id), now = c.now(ctx), at = c.nowIso(ctx), id = order.order_id;
  notClosed(order);
  if (p.kind === 'unclaimed') {
    if (order.status !== 'ready') c.fail('invalid_state', 'Order ' + id + ' is ' + order.status + '; only a ready order can become unclaimed.');
    if (now < c.parse(order.hold_until)) c.fail('too_early', 'Order ' + id + ' is held until ' + when(order.hold_until) + '; it is ' + c.clock(now) + '.');
    order.status = 'unclaimed';
    return void c.record(order, at, 'unclaimed', actedBy, {ready_at:order.ready_at, hold_until:order.hold_until});
  }
  if (order.timing.kind !== 'on_arrival' || order.check_in) c.fail('invalid_state', 'Order ' + id + (order.check_in ? ' was checked in at ' + when(order.check_in.at) : ' is not an on-arrival order') + ', so its check-in cannot expire.');
  if (now < c.parse(order.check_in_by)) c.fail('too_early', 'Check-in for order ' + id + ' is open until ' + when(order.check_in_by) + '; it is ' + c.clock(now) + '.');
  cancelWhole(ctx, data, order, {by:'check_in_expired', reason:'check_in_expired', event_id:actedBy.event_id}, actedBy);
}

function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  try { return c.addDays(date, 0) === date; } catch (e) { return false; }
}
// override: a store calendar entry for the date; closure: clo-NNNN from now to until; reopen: ends the closure in force.
// After an override or closure every not-yet-ready order at the store that now falls outside hours is cancelled.
function hoursChanged(ctx, data, p, actedBy) {
  const st = c.store(data, p.store_id), now = c.now(ctx), at = c.nowIso(ctx), today = c.localDate(now);
  const bad = message => c.fail('invalid_hours', message);
  let dates, closure = null;
  if (p.kind === 'override') {
    if (!validDate(p.date)) bad('An override needs a date as YYYY-MM-DD; got ' + JSON.stringify(p.date) + '.');
    if (p.date < today) bad('An override date must be ' + today + ' or later; got ' + p.date + '.');
    const closed = p.closed === true;
    if (closed && (p.open !== undefined || p.close !== undefined)) bad('An override is either closed: true or has open and close times, not both.');
    if (!closed && !(HHMM.test(p.open) && HHMM.test(p.close) && p.open < p.close)) bad('Override hours need open and close as HH:MM with open before close; got ' + p.open + ' to ' + p.close + '.');
    const value = closed ? null : {open:p.open, close:p.close};
    let entry = data.calendar.find(e => e.store_id === st.store_id && e.date === p.date);
    if (entry) entry.hours = value;
    else data.calendar.push(entry = {entry_id:c.nextId(data, 'cal'), store_id:st.store_id, date:p.date, hours:value, name:closed ? 'Closed' : 'Special hours', note:null, source_id:null});
    c.record(st, at, 'hours_overridden', actedBy, {date:p.date, hours:value, entry_id:entry.entry_id});
    dates = [p.date];
  } else if (p.kind === 'closure') {
    const until = c.parse(p.until);
    if (until <= now) bad('A closure must end after it starts at ' + when(now) + '; until is ' + when(until) + '.');
    const hit = hours.closureOverlapping(data, st, now, until);
    if (hit) c.fail('overlapping_closure', st.name + ' already has closure ' + hit.closure_id + ' from ' + when(hit.from) + ' to ' + when(hit.until) + '.');
    closure = {closure_id:c.nextId(data, 'clo'), store_id:st.store_id, from:at, until:c.iso(until), reason:p.reason === undefined ? null : p.reason, ended_at:null, event_id:actedBy.event_id};
    data.closures.push(closure);
    c.record(st, at, 'closure_added', actedBy, {closure_id:closure.closure_id, until:closure.until});
    dates = hours.datesBetween(at, closure.until);
  } else {
    const hit = hours.closureAt(data, st, now);
    if (!hit) c.fail('not_found', st.name + ' has no closure in force at ' + when(now) + '.');
    Object.assign(hit, {until:at, ended_at:at});
    return void c.record(st, at, 'reopened', actedBy, {closure_id:hit.closure_id});
  }
  const affected = data.orders.filter(o => o.store_id === st.store_id && NOT_READY.has(o.status)).sort((a, b) => (a.order_id < b.order_id ? -1 : 1));
  for (const order of affected) {
    const r = hours.outsideHours(data, {order, dates}, now);
    if (r.check_in_by && r.check_in_by !== order.check_in_by) {
      c.record(order, at, 'check_in_by_changed', actedBy, {from:order.check_in_by, to:r.check_in_by});
      order.check_in_by = r.check_in_by;
    }
    if (r.outside) {
      cancelWhole(ctx, data, order, {by:'store', reason:'store_hours', event_id:actedBy.event_id, closure_until:closure && closure.until, ref:closure && closure.closure_id}, actedBy);
    }
  }
}

module.exports = {
  tools:{'orders.list':list, 'orders.get':get, 'orders.change':change, 'orders.cancel':cancel, 'orders.check_in':checkIn, 'orders.report_issue':report},
  events:{'store.hours_changed':hoursChanged, 'order.progress':progress, 'order.cancelled_by_store':cancelledByStore, 'order.timeout':timeout},
  views:{orderView, orderSummary, creditView},
  cancelWhole, settleRefund
};
