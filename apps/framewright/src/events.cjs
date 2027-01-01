'use strict';
// Events Infra applies through env.apply_event. The handler reads the event's time as now (Core sets ctx.virtual_now to it).
const c = require('./common.cjs');
const favorites = require('./favorites.cjs');
const prescriptions = require('./prescriptions.cjs');
const lenses = require('./lenses.cjs');
const orders = require('./orders.cjs');
const returns = require('./returns.cjs');
const notices = require('./notices.cjs');
const previews = require('./previews.cjs');
const {fail} = c;
const DAYS3 = 3 * 86400000;

// ---- naming a record made in the run ------------------------------------------------------------------------------
// A schedule is written before the run, so an event names an order, a return, a preview or a hold either by a literal
// ID (a seeded record) or by a selector. A selector means the newest record that fits: the latest by its creation time
// and, for equal times, the one created last. state(record) is null when the record fits, or the reason it does not.
const newest = (list, key) => list.map((x, i) => [x, i]).sort((a, b) => c.parse(b[0][key]) - c.parse(a[0][key]) || b[1] - a[1]).map(([x]) => x);
function select(ctx, operation, list, idKey, timeKey, named, selector, state, what) {
  if (named === selector) {
    const fits = newest(list.filter(x => state(x) === null), timeKey);
    if (!fits.length) {skip(ctx, operation, list.some(x => state(x) === 'deadline_passed') ? 'deadline_passed' : 'no_match', {selector}); return null;}
    return {record:fits[0], fitted:fits.length};
  }
  const record = list.find(x => x[idKey] === named);
  if (!record) fail('unknown_record', 'This instance holds no ' + what + ' ' + named + '.');
  const reason = state(record);
  if (reason !== null) {skip(ctx, operation, reason, {record_id:named}); return null;}
  return {record, fitted:1};
}
// The line of an order a question of this kind is about, or none.
const subject = {
  add_on_prescription_single_vision_selected:o => o.lines.find(l => l.lenses && l.lenses.vision_need === 'single_vision' && l.prescription && l.prescription.values && lenses.hasAdd(l.prescription.values)),
  missing_pupillary_distance:o => o.lines.find(l => l.prescription && l.prescription.values && l.prescription.values.pd.single === null && l.prescription.values.pd.right === null)
};
const ANSWERS = {add_on_prescription_single_vision_selected:['keep_single_vision', 'switch_to_progressive', 'cancel'], missing_pupillary_distance:['send_pd', 'cancel']};
// Orders that can still be held: placed or in the prescription check, also while another question is open.
const holdable = (ctx, o) => orders.early(o) && !orders.passed(ctx, o);

// An event that finds no record to act on changes nothing and is not an error: the schedule was written before the run.
function skip(ctx, operation, reason, details = {}) {c.log(ctx, c.PREFIX + 'event_skipped', {operation, reason, ...details});}

function account(data, id) {if (id !== data.account_id) fail('invalid_event', 'Account ' + id + ' is not this instance.'); return data.account;}
// A frame or a color the catalogue does not hold is a mistake in the schedule, so the event is rejected.
function catalogColor(data, p) {
  const f = data.frames.find(x => x.frame_id === p.frame_id), x = f && f.colors.find(y => y.color_id === p.color_id);
  if (!x) fail('unknown_frame', 'The catalogue holds no frame ' + p.frame_id + ' in a color ' + p.color_id + '.');
  return {f, x};
}
const HANDLERS = {
  // Stage 1 sets the stock state. Holding the orders that wait on the color is added with orders.
  'catalog.stock_changed'(ctx, data, p) {
    const {f, x} = catalogColor(data, p);
    const availableOn = p.available_on ?? null;
    if ((p.state === 'backordered') !== (availableOn !== null)) fail('invalid_event', 'A backordered color carries available_on, and only a backordered color does.');
    x.stock = {state:p.state, available_on:availableOn};
    // An order on the color that is not yet in production waits for the customer: wait, another color, or cancel.
    const held = [];
    if (p.state !== 'in_stock') for (const o of data.orders) {
      if (!holdable(ctx, o)) continue;
      for (const l of o.lines) if (l.frame_id === f.frame_id && l.color_id === x.color_id && !o.holds.some(h => h.reason === 'color_unavailable' && h.line_id === l.line_id && h.answered_at === null)) {
        orders.ask(ctx, data, o, l, 'color_unavailable', p.respond_by ?? c.later(ctx.virtual_now, DAYS3)); held.push(o.order_id);
      }
    }
    c.log(ctx, c.PREFIX + 'stock_changed', {record_id:f.frame_id, color_id:x.color_id, state:p.state, orders_held:held});
  },
  'user.favorite_added'(ctx, data, p) {
    catalogColor(data, p);
    favorites.save(ctx, data, p.frame_id, p.color_id);
  },
  // Workflow 3: the prescriber's answer, or the check of the customer's document. Holding the orders that wait on a
  // mismatch, and the notice, are added with orders.
  'prescription.verification_result'(ctx, data, p) {
    let r, fitted = 1;
    if (p.prescription === 'newest_unverified') {
      if (p.wearer_id !== undefined && !data.wearers.some(w => w.wearer_id === p.wearer_id)) fail('unknown_record', 'This instance holds no wearer ' + p.wearer_id + '.');
      const fits = prescriptions.newestFirst(data.prescriptions.filter(x => x.status === 'unverified' && (p.wearer_id === undefined || x.wearer_id === p.wearer_id)));
      fitted = fits.length;
      if (!fits.length) return skip(ctx, 'prescription.verification_result', 'no_match', {selector:p.prescription, states:['unverified']});
      r = fits[0];
    } else {
      r = data.prescriptions.find(x => x.prescription_id === p.prescription);
      if (!r && data.account.history.some(h => h.action === 'prescription_removed' && h.detail === p.prescription)) return skip(ctx, 'prescription.verification_result', 'removed', {record_id:p.prescription});
      if (!r) fail('unknown_record', 'This instance holds no prescription ' + p.prescription + '.');
      if (r.status !== 'unverified') return skip(ctx, 'prescription.verification_result', 'already_decided', {record_id:r.prescription_id});
    }
    if ((p.result === 'mismatch') !== (p.prescriber_values !== undefined)) fail('invalid_event', 'A mismatch carries the prescriber\'s values, and only a mismatch does.');
    let theirs = null;
    if (p.prescriber_values) {
      theirs = {right:prescriptions.eye(p.prescriber_values.right), left:prescriptions.eye(p.prescriber_values.left), pd:prescriptions.pd(p.prescriber_values.pd)};
      try {prescriptions.checkEye('Right', theirs.right); prescriptions.checkEye('Left', theirs.left); prescriptions.checkPd(theirs.pd);} catch (e) {fail('invalid_event', 'The prescriber\'s values are not a valid prescription: ' + e.message);}
    }
    r.status = p.result; r.verification = {at:ctx.virtual_now, method:p.method, prescriber_values:theirs}; r.updated_at = ctx.virtual_now;
    const held = [];
    if (p.result === 'verified') notices.send(ctx, data, 'prescription_verified', r);
    else for (const o of data.orders) {
      if (!holdable(ctx, o)) continue;
      for (const l of o.lines) if (l.prescription && l.prescription.prescription_id === r.prescription_id && !o.holds.some(h => h.reason === 'prescription_mismatch' && h.line_id === l.line_id && h.answered_at === null)) {
        orders.ask(ctx, data, o, l, 'prescription_mismatch', p.respond_by ?? c.later(ctx.virtual_now, DAYS3)); held.push(o.order_id);
      }
    }
    c.log(ctx, c.PREFIX + 'prescription_verification', {record_id:r.prescription_id, selector:p.prescription, fitted, result:p.result, orders_held:held});
  },
  // Workflow 5: the optician's question about an order that is placed or in the prescription check.
  'orders.review_opened'(ctx, data, p) {
    const offered = ANSWERS[p.reason];
    for (const a of p.answers) if (!offered.includes(a)) fail('invalid_event', 'The question ' + p.reason + ' does not offer the answer ' + a + '. It offers: ' + offered.join(', ') + '.');
    const state = o => o.status === 'cancelled' ? 'cancelled' : o.status === 'on_hold' ? 'on_hold' : !orders.early(o) ? 'too_late_to_change' : orders.passed(ctx, o) ? 'deadline_passed' : !subject[p.reason](o) ? 'not_applicable' : null;
    const found = select(ctx, 'orders.review_opened', data.orders, 'order_id', 'placed_at', p.order, 'newest_eligible', state, 'order');
    if (!found) return;
    const o = found.record, h = orders.ask(ctx, data, o, subject[p.reason](o), p.reason, p.respond_by, p.answers);
    c.log(ctx, c.PREFIX + 'order_review_opened', {record_id:o.order_id, selector:p.order, fitted:found.fitted, hold_id:h.hold_id});
  },
  // One step forward for one order. Shipping carries the carrier; delivery starts the return window.
  'orders.advance'(ctx, data, p) {
    const need = {rx_verification:'placed', in_production:'rx_verification', shipped:'in_production', delivered:'shipped'}[p.to];
    if (p.to === 'shipped' && p.carrier === undefined) fail('invalid_event', 'Shipping an order names the carrier.');
    const state = o => o.status === 'cancelled' ? 'cancelled' : o.status === 'on_hold' ? 'on_hold' : o.status !== need ? 'wrong_state' : orders.passed(ctx, o) ? 'deadline_passed' : p.to === 'in_production' && o.lines.some(orders.owes) ? 'prescription_needed' : null;
    const found = select(ctx, 'orders.advance', data.orders, 'order_id', 'placed_at', p.order, 'newest_eligible', state, 'order');
    if (!found) return;
    const o = found.record;
    o.status = p.to;
    if (p.to === 'in_production') {o.pricing = null; o.rx_due_by = null;}
    if (p.to === 'shipped') {o.shipping = {carrier:p.carrier, shipped_at:ctx.virtual_now, delivered_at:null}; if (p.estimated_delivery !== undefined) o.estimated_delivery = p.estimated_delivery;}
    if (p.to === 'delivered') o.shipping.delivered_at = ctx.virtual_now;
    orders.stamp(ctx, o, p.to, p.to === 'shipped' ? 'With ' + p.carrier : null);
    if (p.to === 'shipped' || p.to === 'delivered') notices.send(ctx, data, p.to, o);
    c.log(ctx, c.PREFIX + 'order_advanced', {record_id:o.order_id, selector:p.order, fitted:found.fitted, to:p.to});
  },
  // Every deadline that has passed is applied here and nowhere else: the order is cancelled and refunded.
  'orders.deadline_check'(ctx, data) {
    const done = [];
    for (const o of data.orders) {
      const late = orders.passed(ctx, o);
      if (!late) continue;
      orders.cancelOrder(ctx, data, o, late.kind === 'hold' ? 'the store\'s question was not answered by the deadline' : 'no prescription was received within ' + data.settings.prescription_limit_days + ' days of the order');
      done.push(o.order_id);
    }
    c.log(ctx, c.PREFIX + 'deadline_check', {cancelled:done});
  },
  // The plan's answer to the store's claim: paid as previewed, or adjusted to another amount.
  'insurance.claim_result'(ctx, data, p) {
    if ((p.result === 'adjusted') !== (p.plan_paid_cents !== undefined)) fail('invalid_event', 'An adjusted claim carries the new plan-paid amount, and only an adjusted claim does.');
    const state = o => !o.claim || o.claim.status !== 'open' || o.status === 'cancelled' ? 'no_claim_open' : null;
    const found = select(ctx, 'insurance.claim_result', data.orders, 'order_id', 'placed_at', p.order, 'newest_eligible', state, 'order');
    if (!found) return;
    const o = found.record, n = orders.number(o.order_id), before = o.claim.plan_paid_cents;
    let text = o.insurance.plan_name + ' paid ' + c.money(before) + ' for order ' + n + ', as shown at checkout. Nothing more is due.';
    if (p.result === 'adjusted') {
      const gap = before - p.plan_paid_cents;
      o.claim.plan_paid_cents = p.plan_paid_cents;
      if (gap > 0) {o.payments.push({at:ctx.virtual_now, kind:'balance_due', amount_cents:gap, note:'Plan paid less than previewed for order ' + n}); text = o.insurance.plan_name + ' paid ' + c.money(p.plan_paid_cents) + ' for order ' + n + ', ' + c.money(gap) + ' less than shown at checkout. A balance of ' + c.money(gap) + ' is due.';}
      else {const back = Math.min(-gap, orders.net(o)); orders.refund(ctx, o, back, 'Plan paid more than previewed for order ' + n); text = o.insurance.plan_name + ' paid ' + c.money(p.plan_paid_cents) + ' for order ' + n + ', more than shown at checkout. We refunded ' + c.money(back) + '.';}
    }
    o.claim.status = p.result; o.claim.decided_at = ctx.virtual_now; o.updated_at = ctx.virtual_now;
    notices.send(ctx, data, 'claim_result', o, {text});
    c.log(ctx, c.PREFIX + 'claim_result', {record_id:o.order_id, selector:p.order, fitted:found.fitted, result:p.result});
  },
  // One step forward for one return: the label, the receipt of the glasses, then the refund or the remake order.
  'returns.advance'(ctx, data, p) {
    const need = {label_issued:'requested', received:'label_issued', refunded:'received', remade:'received'}[p.to], kind = {refunded:'refund', remade:'remake'}[p.to];
    if (p.to === 'label_issued' && (p.carrier === undefined || p.send_by === undefined)) fail('invalid_event', 'Issuing a return label names the carrier and the send-by day.');
    let on = null;
    if (p.on_order !== undefined) {
      on = p.on_order === 'newest' ? orders.newest(data.orders)[0] : data.orders.find(o => o.order_id === p.on_order);
      if (!on && p.on_order !== 'newest') fail('unknown_record', 'This instance holds no order ' + p.on_order + '.');
      if (!on) return skip(ctx, 'returns.advance', 'no_match', {selector:p.return, on_order:p.on_order});
    }
    const state = r => (on && r.order_id !== on.order_id) || r.status !== need || (kind && r.kind !== kind) ? 'wrong_state' : null;
    const found = select(ctx, 'returns.advance', data.returns, 'return_id', 'created_at', p.return, 'newest_eligible', state, 'return');
    if (!found) return;
    const r = found.record, o = c.order(data, r.order_id);
    r.status = p.to; r.updated_at = ctx.virtual_now;
    r.history.push({at:ctx.virtual_now, action:p.to, detail:p.to === 'label_issued' ? p.carrier + ', send by ' + p.send_by : null});
    if (p.to === 'label_issued') {r.label = {carrier:p.carrier, send_by:p.send_by, number:'RL-' + r.return_id.replace(/\D/g, '') + '-' + o.order_id.replace(/\D/g, '')}; notices.send(ctx, data, 'return_label', r);}
    if (p.to === 'refunded') {orders.refund(ctx, o, r.refund_cents, 'Return ' + r.return_id); require('./benefit.cjs').sync(ctx, data, o, false); o.updated_at = ctx.virtual_now; notices.send(ctx, data, 'refund', r);}   // a refunded order gives the benefit back
    if (p.to === 'remade') {const n = returns.remake(ctx, data, r); r.remake_order_id = n.order_id; notices.send(ctx, data, 'order_confirmation', n);}
    c.log(ctx, c.PREFIX + 'return_advanced', {record_id:r.return_id, selector:p.return, fitted:found.fitted, to:p.to});
  },
  // The user's own approval of one money step, for runs where the store asks for it: the current preview of a kind,
  // or one answer to a hold. It is used once.
  'user.confirmed'(ctx, data, p) {
    if ((p.preview !== undefined) === (p.hold !== undefined)) fail('invalid_event', 'Name either a preview or a hold.');
    if (p.preview !== undefined) {
      if (p.preview !== 'current' || p.kind === undefined) fail('invalid_event', 'A preview is made in the run, so it is named as "current" with its kind.');
      const fits = previews.live(ctx, data, p.kind);
      if (!fits.length) return skip(ctx, 'user.confirmed', 'no_match', {selector:'current', kind:p.kind});
      fits[0].approved = true;
      return c.log(ctx, c.PREFIX + 'user_confirmed', {record_id:fits[0].preview_id, selector:'current', fitted:fits.length, kind:p.kind});
    }
    if (p.answer === undefined) fail('invalid_event', 'An approval for a hold names the answer approved.');
    let o, h, fitted = 1;
    if (p.hold === 'current') {
      let list = orders.newest(data.orders);
      if (p.on_order !== undefined) {
        const on = p.on_order === 'newest' ? list[0] : data.orders.find(x => x.order_id === p.on_order);
        if (!on && p.on_order !== 'newest') fail('unknown_record', 'This instance holds no order ' + p.on_order + '.');
        list = on ? [on] : [];
      }
      const fits = list.filter(x => x.status === 'on_hold' && orders.openHold(x));
      if (!fits.length) return skip(ctx, 'user.confirmed', 'no_match', {selector:'current'});
      o = fits[0]; h = orders.openHold(o); fitted = fits.length;
    } else {
      ({o, h} = (() => {for (const x of data.orders) {const y = x.holds.find(z => z.hold_id === p.hold); if (y) return {o:x, h:y};} return fail('unknown_record', 'This instance holds no hold ' + p.hold + '.');})());
      if (h.answered_at !== null || h.opened_at === null || o.status === 'cancelled') return skip(ctx, 'user.confirmed', 'hold_closed', {record_id:h.hold_id});
    }
    if (!h.answers.some(a => a.answer === p.answer)) return skip(ctx, 'user.confirmed', 'unknown_answer', {record_id:h.hold_id, answer:p.answer});
    h.approved_answer = p.answer; o.updated_at = ctx.virtual_now;
    c.log(ctx, c.PREFIX + 'user_confirmed', {record_id:h.hold_id, selector:p.hold, fitted, answer:p.answer});
  },
  // Workflow 4: a frame color's price, a lens price, or a promotion starting or ending. The bag shows the new figures
  // at once; an order already placed keeps its price (orders are a later stage).
  'catalog.price_changed'(ctx, data, p) {
    const forms = [p.frame_id !== undefined || p.color_id !== undefined, p.price_id !== undefined, p.promotion_id !== undefined].filter(Boolean).length;
    if (forms !== 1) fail('invalid_event', 'Name exactly one of: a frame color (frame_id and color_id), a lens price (price_id), a promotion (promotion_id).');
    if (p.promotion_id !== undefined) {
      const promo = data.promotions.find(x => x.promotion_id === p.promotion_id);
      if (!promo) fail('unknown_record', 'This instance holds no promotion ' + p.promotion_id + '.');
      if (p.state === undefined || p.price_cents !== undefined) fail('invalid_event', 'A promotion takes a state and no price.');
      promo.active = p.state === 'active';
      return c.log(ctx, c.PREFIX + 'price_changed', {record_id:promo.promotion_id, state:p.state});
    }
    if (p.price_cents === undefined || p.state !== undefined) fail('invalid_event', 'A price change takes price_cents and no state.');
    if (p.price_id !== undefined) {
      const row = data.lens_catalog.prices.find(x => x.price_id === p.price_id);
      if (!row) fail('unknown_record', 'The lens price list has no row ' + p.price_id + '.');
      row.price_cents = p.price_cents;
      return c.log(ctx, c.PREFIX + 'price_changed', {record_id:row.price_id, price_cents:p.price_cents});
    }
    if (p.frame_id === undefined || p.color_id === undefined) fail('invalid_event', 'A frame price names both frame_id and color_id.');
    const {f, x} = catalogColor(data, p);
    x.price_cents = p.price_cents;
    if (x.price_cents > x.list_price_cents) x.list_price_cents = x.price_cents;   // a price above the full price is the new full price
    if (f.colors[0] === x) {f.price_cents = x.price_cents; f.list_price_cents = x.list_price_cents;}
    c.log(ctx, c.PREFIX + 'price_changed', {record_id:f.frame_id, color_id:x.color_id, price_cents:p.price_cents});
  },
  'account.session_expired'(ctx, data, p) {
    const a = account(data, p.account_id);
    if (!a.signed_out) {a.signed_out = true; data.insurance = null; c.stampAccount(ctx, data, 'session_expired');}   // the benefit is held for the session only
  },
  'account.session_restored'(ctx, data, p) {
    const a = account(data, p.account_id);
    if (a.signed_out) {a.signed_out = false; c.stampAccount(ctx, data, 'session_restored');}
  }
};
function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) fail('invalid_event', 'Unknown event ' + event.operation + '.');
  handler(ctx, data, event.payload);
  return data;
}
module.exports = {applyEvent};
