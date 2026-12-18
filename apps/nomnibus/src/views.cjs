'use strict';
// Tool views shared by reads and writes (exact shapes in tools.json). Views take the effective data (settle.effective).
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const derive = require('./derive.cjs');
const budget = require('./budget.cjs');
const autopilot = require('./autopilot.cjs');

// A stored order line resolves its own revision; a selection line the one in force on the day.
function lineView(data, date, line) {
  const cfg = derive.configure(data, line.dish_id, line.revision || date, line.options || []);
  return {line_id:line.line_id || null, dish_id:line.dish_id, name:cfg.revision.name, description:cfg.revision.description, course:cfg.revision.course, restaurant_id:cfg.dish.restaurant_id,
    options:cfg.options.map(o => ({option_id:o.option_id, label:o.label, price_delta_cents:o.price_delta_cents})), price_cents:cfg.price_cents,
    contains:cfg.contains, may_contain:cfg.may_contain, tags:cfg.tags};
}
function choiceView(data, date, choice, source) {
  const lines = choice.lines.map(l => lineView(data, date, l));
  return {lines, total_cents:lines.reduce((s, l) => s + l.price_cents, 0), source, set_at:choice.set_at, by:c.label(choice.by)};
}
// A settled day's retained choice shows the revision its cutoff fixed: its order line's, else the latest revision in force on the date
// that still offers its options (a later menu change must not break or rewrite it).
function settledChoice(data, day, choice) {
  if (!day.outcome) return choice;
  const o = data.orders.find(x => x.order_id === c.orderId(day.date)), kept = o ? [...(o.previous ? o.previous.lines : []), ...o.lines] : [];
  return {...choice, lines:choice.lines.map(l => {
    const k = kept.find(x => x.dish_id === l.dish_id), dish = c.index(data).dish.get(l.dish_id);
    if (k) return {...l, revision:k.revision};
    const r = dish && [...dish.revisions].reverse().find(x => x.effective_date <= day.date && l.options.every(id => x.options.some(op => op.option_id === id)));
    return r ? {...l, revision:r.effective_date} : {...l, options:[]};
  })};
}
function profileConflicts(data, date, choice) {
  const out = new Set();
  for (const l of choice.lines) {
    const cfg = derive.configure(data, l.dish_id, date, l.options || []);
    derive.conflicts(data, data.profile, cfg).forEach(x => out.add(x));
  }
  return [...out].sort();
}
const restaurantRef = r => ({restaurant_id:r.restaurant_id, name:r.name, cuisine:r.cuisine});
function dayStatus(data, day) {
  if (day.outcome) {
    if (day.outcome.status === 'ordered') {
      const o = data.orders.find(x => x.order_id === c.orderId(day.date));
      return o && o.status === 'cancelled' ? ['not_ordered', 'order_cancelled'] : ['ordered', null];
    }
    return ['not_ordered', day.outcome.reason];
  }
  if (cal.isClosed(data, day.date)) return ['not_ordered', 'company_closed'];
  if (day.skipped) return ['skipped', null];
  if (day.selection) return [day.selection.source === 'autopilot' ? 'auto' : 'picked', null];
  if (day.suggestion) return ['suggested', null];
  return ['no_eligible_dish', null];
}
function dayView(data, day, nowMs, projection = budget.project(data)) {
  const ix = c.index(data), menu = cal.menuOf(data, day.office_id, day.date);
  const [status, reason] = dayStatus(data, day);
  const open = !day.outcome && !cal.locked(day, nowMs) && status !== 'not_ordered';
  const choice = day.selection || day.suggestion;
  const p = projection.get(day.day_id) || null;
  const order = data.orders.find(x => x.order_id === c.orderId(day.date));
  return {day_id:day.day_id, date:day.date, weekday:c.weekdayName(day.date), office_id:day.office_id, office_name:ix.office.get(day.office_id).name,
    restaurants:menu ? menu.restaurant_ids.map(id => restaurantRef(ix.restaurant.get(id))) : [], cutoff_at:day.cutoff_at, locked:cal.locked(day, nowMs),
    autopilot:day.autopilot, status, reason, note:day.note,
    selection:day.selection ? choiceView(data, day.date, settledChoice(data, day, day.selection), day.selection.source) : null,
    suggestion:day.suggestion ? choiceView(data, day.date, settledChoice(data, day, day.suggestion), null) : null,
    projection:p && !day.outcome ? {subsidy_cents:p.subsidy_cents, credit_cents:p.credit_cents, personal_cents:p.personal_cents, card_cents:p.card_cents, if_confirmed:p.if_confirmed} : null,
    cap_cents:open && !day.skipped ? budget.cap(data, day, projection) : null,
    flags:{profile_conflicts:choice && !day.outcome ? profileConflicts(data, day.date, choice) : [], over_allowance:!!(p && !day.outcome && p.personal_cents > 0)},
    order_id:order ? order.order_id : null};
}
const policyView = (data, date) => {
  const p = cal.policyOrFail(data, date);
  const amount = budget.amountFor(p, p.office_id, p.team_id);
  return {policy_id:p.policy_id, effective_from:p.effective_from, subsidy_type:p.subsidy.type, amount_cents:amount, overage_allowed:p.overage_allowed,
    cutoff_time:p.cutoff.time, home_office_id:p.office_id, team_id:p.team_id};
};
const cardView = (data, card, today) => ({card_id:card.card_id, brand:card.brand, last4:card.last4, exp_month:card.exp_month, exp_year:card.exp_year,
  expired:budget.cardExpired(card, today), is_default:card.card_id === data.default_card_id});
function chargeStatus(ch) {
  if (ch.refunded_cents >= ch.amount_cents) return 'refunded';
  if (ch.status === 'declined') return ch.settled_by ? 'settled' : 'declined';
  return 'charged';
}
const chargeView = ch => ({charge_id:ch.charge_id, order_id:ch.order_id, date:c.dateOfId(ch.order_id, 'ord'), card_id:ch.card_id, amount_cents:ch.amount_cents, at:ch.at,
  status:chargeStatus(ch), refunded_cents:ch.refunded_cents, settled_by:ch.settled_by});
function paymentView(data, nowMs) {
  const today = c.localDate(nowMs);
  return {cards:data.cards.map(k => cardView(data, k, today)), default_card_id:data.default_card_id, credit_cents:Math.max(0, budget.creditBalance(data)),
    amount_due_cents:budget.amountDue(data), charges:[...data.charges].reverse().map(chargeView),
    payments:[...data.payments].reverse().map(p => ({payment_id:p.payment_id, at:p.at, card_id:p.card_id, amount_cents:p.amount_cents, credit_cents:p.credit_cents,
      charge_ids:p.charge_ids, by:c.label(p.by)}))};
}
function money(data, o) {
  const ch = o.charge_id ? c.find(data.charges, 'charge_id', o.charge_id) : null;
  const personal = o.total_cents - o.subsidy_cents;
  return {total_cents:o.total_cents, subsidy_cents:o.subsidy_cents, credit_cents:o.credit_cents, personal_cents:personal,
    card_cents:ch ? Math.max(0, ch.amount_cents - ch.refunded_cents) : 0};
}
const late = (data, o) => !!o.delivered_at && c.parse(o.delivered_at) > cal.windowOf(data, o.office_id, o.date).end;
function orderRow(data, o, storedIds) {
  const ix = c.index(data), ch = o.charge_id ? c.find(data.charges, 'charge_id', o.charge_id) : null;
  return {order_id:o.order_id, date:o.date, office_id:o.office_id, restaurant_id:o.restaurant_id, restaurant_name:ix.restaurant.get(o.restaurant_id).name, status:o.status,
    late:late(data, o), eta:o.eta, delivered_at:o.delivered_at, dishes:o.lines.map(l => lineView(data, o.date, l).name), ...money(data, o), charge_status:ch ? chargeStatus(ch) : null, replaced:!!o.previous,
    stored:storedIds.has(o.order_id)};
}
function orderView(data, o, storedIds) {
  const ix = c.index(data), w = cal.windowOf(data, o.office_id, o.date), next = cal.nextBusinessDay(data, o.date);
  const ratings = new Map(data.ratings.map(r => [r.line_id, r.stars])), reports = data.reports.filter(r => r.order_id === o.order_id);
  const reportOf = id => {const r = reports.find(x => x.line_ids.includes(id)); return r ? r.report_id : null;};
  const ch = o.charge_id ? c.find(data.charges, 'charge_id', o.charge_id) : null;
  return {order_id:o.order_id, date:o.date, office_id:o.office_id, restaurant:restaurantRef(ix.restaurant.get(o.restaurant_id)), status:o.status, late:late(data, o),
    eta:o.eta, delivered_at:o.delivered_at, window:{start:c.isoLocal(w.start), end:c.isoLocal(w.end)},
    lines:o.lines.map(l => ({...lineView(data, o.date, l), rating:ratings.get(l.line_id) || null, report_id:reportOf(l.line_id)})), ...money(data, o),
    charge:ch ? chargeView(ch) : null,
    previous:o.previous ? {dishes:o.previous.lines.map(l => lineView(data, o.date, l).name), total_cents:o.previous.total_cents, at:o.previous.at} : null,
    remake_until:c.isoLocal(c.toInstant(o.date, '12:45')), report_closes_at:c.isoLocal(c.toInstant(next, '17:00')),
    rating_closes_at:o.delivered_at ? c.isoLocal(c.parse(o.delivered_at) + 14 * c.DAY) : null, reports:reports.map(r => r.report_id),
    history:o.history.map(h => ({at:h.at, action:h.action, by:c.label(h.by), detail:h.detail === undefined ? null : h.detail})), stored:storedIds.has(o.order_id)};
}
function profileView(data, nowMs) {
  const p = data.profile, ix = c.index(data);
  return {allergens:c.copy(p.allergens), diets:[...p.diets], likes:c.copy(p.likes),
    dislikes:{ingredients:p.dislikes.ingredients.map(id => ({ingredient_id:id, name:(ix.ingredient.get(id) || {name:id}).name})), tags:[...p.dislikes.tags]},
    autopilot_off_weekdays:[...p.autopilot_off_weekdays], overage_tolerance_cents:p.overage_tolerance_cents, effective_tolerance_cents:budget.tolerance(data, c.localDate(nowMs)),
    history:p.history.map(h => ({at:h.at, by:c.label(h.by), fields:Object.keys(h.changes)}))};
}
function lineOf(data, lineId) {
  for (const o of data.orders) for (const l of [...o.lines, ...(o.previous ? o.previous.lines : [])]) if (l.line_id === lineId) return {order:o, line:l};
  return null;
}
function ratingView(data, r) {
  const {order, line} = lineOf(data, r.line_id);
  return {rating_id:r.rating_id, line_id:r.line_id, order_id:order.order_id, date:order.date, dish_id:line.dish_id, name:lineView(data, order.date, line).name,
    stars:r.stars, rated_at:r.rated_at, by:c.label(r.by), previous_count:r.previous.length,
    closes_at:order.delivered_at ? c.isoLocal(c.parse(order.delivered_at) + 14 * c.DAY) : null};
}
function reportView(data, r) {
  const order = c.find(data.orders, 'order_id', r.order_id), d = r.decision;
  return {report_id:r.report_id, order_id:r.order_id, date:order.date, line_ids:[...r.line_ids],
    dishes:r.line_ids.map(id => {const x = lineOf(data, id); return x ? lineView(data, order.date, x.line).name : id;}), kind:r.kind, request:r.request, note:r.note,
    submitted_at:r.submitted_at, by:c.label(r.by), status:d ? d.kind : 'submitted', amount_cents:d ? d.amount_cents : null, decided_at:d ? d.at : null,
    decision_note:d ? d.note : null};
}
function dishRow(data, profile, dish, revision, date) {
  const cfg = derive.configure(data, dish, date, []);
  return {dish_id:dish.dish_id, name:revision.name, course:revision.course, price_cents:revision.price_cents, description:revision.description, tags:cfg.tags,
    contains:cfg.contains, may_contain:cfg.may_contain, calories:revision.calories, available:revision.available, conflicts:derive.conflicts(data, profile, cfg)};
}
function dishView(data, dish, date, optionIds) {
  const cfg = derive.configure(data, dish, date, optionIds), ix = c.index(data), selected = new Set(optionIds);
  const lines = autopilot.lineDishes(data), mine = data.ratings.filter(r => lines.get(r.line_id) === dish.dish_id).map(r => r.stars);
  const grams = new Map();
  for (const it of cfg.items) {
    const k = it.ingredient_id + '|' + (it.via || '');
    grams.set(k, (grams.get(k) || 0) + it.grams);
  }
  return {dish_id:dish.dish_id, restaurant:restaurantRef(cfg.restaurant), date, revision_date:cfg.revision.effective_date, name:cfg.revision.name, course:cfg.revision.course,
    description:cfg.revision.description, price_cents:cfg.price_cents, base_price_cents:cfg.revision.price_cents, calories:cfg.calories, available:cfg.revision.available,
    options:cfg.revision.options.map(o => ({option_id:o.option_id, kind:o.kind, label:o.label, price_delta_cents:o.price_delta_cents, selected:selected.has(o.option_id)})),
    ingredients:[...grams].map(([k, g]) => {const [id, via] = k.split('|'); return {ingredient_id:id, name:ix.ingredient.get(id).name, grams:g, via:via || null};}),
    components:cfg.components.map(id => {const x = ix.component.get(id); return {component_id:id, name:x.name, kind:x.kind};}),
    contains:cfg.contains, may_contain:cfg.may_contain, tags:cfg.tags, conflicts:derive.conflicts(data, data.profile, cfg),
    my_rating:{best:mine.length ? Math.max(...mine) : null, count:mine.length}};
}
function budgetDays(data, weekStart, projection) {
  const end = c.addDays(weekStart, 6);
  return data.days.filter(d => d.date >= weekStart && d.date <= end).sort((a, b) => a.date < b.date ? -1 : 1).map(d => {
    const [status] = dayStatus(data, d), o = data.orders.find(x => x.order_id === c.orderId(d.date) && x.status !== 'cancelled'), p = projection.get(d.day_id);
    if (o) return {date:d.date, status, subsidy_cents:o.subsidy_cents, personal_cents:o.total_cents - o.subsidy_cents, fixed:true};
    if (p && !p.if_confirmed && !d.outcome) return {date:d.date, status, subsidy_cents:p.subsidy_cents, personal_cents:p.personal_cents, fixed:false};
    return {date:d.date, status, subsidy_cents:null, personal_cents:null, fixed:false};
  });
}
const weekBudgetView = (data, weekStart, projection) => ({week_start:weekStart, ...budget.weekBudget(data, weekStart, projection), days:budgetDays(data, weekStart, projection)});

module.exports = {lineView, choiceView, dayStatus, dayView, policyView, cardView, chargeView, chargeStatus, paymentView, money, late, orderRow, orderView, profileView,
  lineOf, ratingView, reportView, dishRow, dishView, weekBudgetView, restaurantRef};
