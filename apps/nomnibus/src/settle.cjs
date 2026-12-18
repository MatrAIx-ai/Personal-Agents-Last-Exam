'use strict';
// Cutoff settle (DESIGN §4). Every write and event first stores the transitions due by its time, in date order; reads compute
// the same outcome on a copy (effective) and graders apply effectiveState to env.snapshot().data.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const budget = require('./budget.cjs');

const due = (data, nowMs) => data.days.filter(d => !d.outcome && c.parse(d.cutoff_at) <= nowMs).sort((a, b) => a.date < b.date ? -1 : 1);
const notOrdered = (day, reason, by) => {
  day.outcome = {status:'not_ordered', reason};
  c.record(day, day.cutoff_at, 'not_ordered', by, reason);
};
// Stores one day's outcome at its cutoff_at, acted by system/cutoff with the day ID.
function finalize(data, day) {
  const by = c.systemBy('cutoff', day.day_id), at = day.cutoff_at;
  if (cal.isClosed(data, day.date)) return notOrdered(day, 'company_closed', by);
  if (day.skipped) return notOrdered(day, 'skipped', by);
  if (!day.selection) return notOrdered(day, day.suggestion ? 'not_confirmed' : 'no_eligible_dish', by);
  const priced = budget.priceLines(data, day.date, day.selection.lines);
  if (!priced) return notOrdered(day, 'no_eligible_dish', by);
  const money = budget.allocate(data, day, priced);
  if (money.over_budget) return notOrdered(day, 'over_budget', by);
  const order = {order_id:c.orderId(day.date), date:day.date, office_id:day.office_id, restaurant_id:priced[0].restaurant_id,
    lines:priced.map((l, i) => ({line_id:c.lineId(day.date, i + 1), dish_id:l.dish_id, revision:l.revision, options:l.options, price_cents:l.price_cents})),
    total_cents:money.total_cents, subsidy_cents:money.subsidy_cents, credit_cents:money.credit_cents, charge_id:null, status:'ordered', eta:null,
    delivered_at:null, previous:null, history:[]};
  if (money.card_cents > 0) {
    const card = c.find(data.cards, 'card_id', data.default_card_id);
    const expired = budget.cardExpired(card, c.localDate(c.parse(at)));
    data.charges.push({charge_id:c.chargeId(day.date), order_id:order.order_id, card_id:card.card_id, amount_cents:money.card_cents, at, status:expired ? 'declined' : 'charged',
      refunded_cents:0, declined:expired ? {at, reason:'card_expired', by:c.copy(by)} : null, settled_by:null});
    order.charge_id = c.chargeId(day.date);
  }
  c.record(order, at, 'ordered', by);
  data.orders.push(order);
  day.outcome = {status:'ordered'};
  c.record(day, at, 'ordered', by, order.order_id);
}
function settleAt(data, nowMs) {
  const list = due(data, nowMs);
  for (const day of list) finalize(data, day);
  if (list.length) {
    data.orders.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    data.charges.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  }
  return list.length;
}
const settle = (ctx, data) => settleAt(data, c.now(ctx));
// Reads: data itself when nothing is due, else a settled copy (orders only in the copy are marked stored:false in views).
function effective(ctx, data) {
  const nowMs = c.now(ctx);
  if (!due(data, nowMs).length) return data;
  const copy = c.copy(data);
  settleAt(copy, nowMs);
  return copy;
}
const effectiveState = (data, virtualNow) => {const copy = c.copy(data); settleAt(copy, c.parse(virtualNow)); return copy;};

module.exports = {settle, settleAt, effective, effectiveState, finalize, due};
