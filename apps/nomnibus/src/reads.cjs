'use strict';
// The 11 reads. Each computes from settle.effective (the outcome as of now, stored or not) and never changes data;
// the dispatcher adds as_of.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const budget = require('./budget.cjs');
const settle = require('./settle.cjs');
const v = require('./views.cjs');
const notices = require('./notices.cjs');

const today = ctx => c.localDate(c.now(ctx));
function weekStartArg(ctx, value) {
  if (value === undefined) {
    const t = today(ctx), w = c.weekdayIndex(t);
    return w === 0 || w === 6 ? c.mondayOf(c.addDays(t, 2)) : c.mondayOf(t);
  }
  c.dateArg(value, 'week_start');
  if (c.weekdayIndex(value) !== 1) c.fail('invalid_arguments', 'week_start ' + value + ' is not a Monday.');
  return value;
}
const storedIds = data => new Set(data.orders.map(o => o.order_id));
// A day by ID: company_closed before not_published (DESIGN §2).
function dayOf(data, id) {
  const day = c.find(data.days, 'day_id', id);
  if (day) {
    if (!day.outcome && cal.isClosed(data, day.date)) c.fail('company_closed', c.longDate(day.date) + ' is a company closure.');
    return day;
  }
  const date = c.dateOfId(id, 'day');
  if (!date) c.fail('not_found', 'Day ' + String(id).slice(0, 100) + ' is not a day ID like day-2026-12-03.');
  if (cal.isClosed(data, date)) c.fail('company_closed', c.longDate(date) + ' is a company closure; no lunch is served.');
  c.fail('not_published', 'No published schedule gives her a lunch day on ' + c.longDate(date) + '.');
}

const ops = {
  'account.get'(ctx, raw) {
    const data = settle.effective(ctx, raw), ix = c.index(data), t = today(ctx), p = cal.policyOrFail(data, t);
    const office = o => ({office_id:o.office_id, name:o.name, window_start:o.window.start, window_end:o.window.end});
    const pay = v.paymentView(data, c.now(ctx));
    return {account:{account_id:data.account_id, employee:c.copy(data.employee), company:data.company.name, home_office:office(ix.office.get(p.office_id)),
      team:c.copy(c.find(data.teams, 'team_id', p.team_id)), offices:data.offices.map(office), policy:v.policyView(data, t), cards:pay.cards,
      default_card_id:data.default_card_id, credit_cents:pay.credit_cents, amount_due_cents:pay.amount_due_cents}};
  },
  'week.get'(ctx, raw, args) {
    const data = settle.effective(ctx, raw), w = weekStartArg(ctx, args.week_start), end = c.addDays(w, 6), proj = budget.project(data), nowMs = c.now(ctx);
    const days = data.days.filter(d => d.date >= w && d.date <= end).sort((a, b) => a.date < b.date ? -1 : 1);
    return {week_start:w, policy:v.policyView(data, w), budget:v.weekBudgetView(data, w, proj), days:days.map(d => v.dayView(data, d, nowMs, proj))};
  },
  'menu.get'(ctx, raw, args) {
    const data = settle.effective(ctx, raw), day = dayOf(data, args.id), officeId = args.office_id || day.office_id, ix = c.index(data);
    if (!ix.office.has(officeId)) c.fail('not_found', 'Office ' + officeId + ' does not exist.');
    const menu = cal.menuOf(data, officeId, day.date);
    if (!menu) c.fail('not_published', 'The ' + ix.office.get(officeId).name + ' schedule for ' + c.longDate(day.date) + ' is not published.');
    const free = new Set(args.allergen_free || []);
    const restaurants = menu.restaurant_ids.map(rid => {
      const dishes = [];
      for (const dish of data.dishes) {
        if (dish.restaurant_id !== rid || menu.dishCancelled.has(dish.dish_id)) continue;
        const rev = require('./derive.cjs').revisionOn(dish, day.date);
        if (!rev) continue;
        const row = v.dishRow(data, data.profile, dish, rev, day.date);
        if (args.tag && !row.tags.includes(args.tag)) continue;
        if (args.course && row.course !== args.course) continue;
        if (args.max_price_cents !== undefined && row.price_cents > args.max_price_cents) continue;
        if ([...row.contains, ...row.may_contain].some(a => free.has(a))) continue;
        dishes.push(row);
      }
      return {...v.restaurantRef(ix.restaurant.get(rid)), dishes};
    });
    return {id:day.day_id, date:day.date, office_id:officeId, restaurants};
  },
  'dishes.get'(ctx, raw, args) {
    const data = settle.effective(ctx, raw), dish = c.index(data).dish.get(args.id);
    if (!dish) c.fail('not_found', 'Dish ' + args.id + ' does not exist.');
    const date = args.date === undefined ? today(ctx) : c.isDate(args.date) ? args.date : c.fail('not_published', 'date "' + String(args.date).slice(0, 40) + '" is not a date like 2026-12-03.');
    return {dish:v.dishView(data, dish, date, args.options || [])};
  },
  'orders.list'(ctx, raw, args) {
    const data = settle.effective(ctx, raw), t = today(ctx);
    const from = args.from === undefined ? c.addDays(t, -30) : c.dateArg(args.from, 'from'), to = args.to === undefined ? c.addDays(t, 14) : c.dateArg(args.to, 'to');
    if (to < from) c.fail('invalid_arguments', 'The range ends (' + to + ') before it starts (' + from + ').');
    const stored = storedIds(raw);
    const orders = data.orders.filter(o => o.date >= from && o.date <= to).sort((a, b) => a.date < b.date ? 1 : -1).map(o => v.orderRow(data, o, stored));
    return {from, to, orders};
  },
  'orders.get'(ctx, raw, args) {
    const data = settle.effective(ctx, raw), o = c.byId(data.orders, 'order_id', args.id, 'Order');
    return {order:v.orderView(data, o, storedIds(raw))};
  },
  'budget.get'(ctx, raw, args) {
    const data = settle.effective(ctx, raw), w = weekStartArg(ctx, args.week_start), proj = budget.project(data);
    return {policy:v.policyView(data, w), week:v.weekBudgetView(data, w, proj), ...v.paymentView(data, c.now(ctx))};
  },
  'profile.get'(ctx, raw) {
    const data = settle.effective(ctx, raw);
    return {profile:v.profileView(data, c.now(ctx)), ingredients:data.ingredients.map(i => ({ingredient_id:i.ingredient_id, name:i.name}))
      .sort((a, b) => a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : a.ingredient_id < b.ingredient_id ? -1 : 1)};
  },
  'ratings.list'(ctx, raw) {
    const data = settle.effective(ctx, raw), nowMs = c.now(ctx), rated = new Set(data.ratings.map(r => r.line_id));
    const rateable = [];
    for (const o of data.orders) {
      if (o.status !== 'delivered' || !o.delivered_at) continue;
      const closes = c.parse(o.delivered_at) + 14 * c.DAY;
      if (nowMs >= closes) continue;
      for (const l of o.lines) if (!rated.has(l.line_id)) rateable.push({line_id:l.line_id, order_id:o.order_id, date:o.date, dish_id:l.dish_id,
        name:v.lineView(data, o.date, l).name, closes_at:c.isoLocal(closes)});
    }
    return {ratings:[...data.ratings].reverse().map(r => v.ratingView(data, r)), rateable};
  },
  'reports.list'(ctx, raw) {
    const data = settle.effective(ctx, raw);
    return {reports:[...data.reports].reverse().map(r => v.reportView(data, r))};
  },
  'notices.list'(ctx, raw, args) {
    const data = settle.effective(ctx, raw);
    return {notices:data.notices.filter(n => !args.kind || n.kind === args.kind).sort((a, b) => c.parse(b.created_at) - c.parse(a.created_at) || (a.notice_id < b.notice_id ? 1 : -1))
      .map(n => notices.view(data, n))};
  }
};

module.exports = {ops, events:{}, dayOf, weekStartArg, storedIds};
