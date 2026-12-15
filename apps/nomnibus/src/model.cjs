'use strict';
// Seed validation and the data-relationship hooks Core calls. Core runs validateSeed on every later state too, so it checks
// only invariants later changes keep (DESIGN §12) and stays close to linear.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const derive = require('./derive.cjs');
const budget = require('./budget.cjs');
const {AREAS} = require('./areas.cjs');
const bad = message => c.fail('invalid_seed', message);

function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) bad('Account and owner must exist in the supplied binding.');
  if (data.employee.person_id !== data.owner_person_id) bad('The employee must be the account owner.');
}
function unique(what, list, key) {
  const m = new Map();
  for (const x of list) {
    if (m.has(x[key])) bad('Duplicate ' + what + ' ID ' + x[key] + '.');
    m.set(x[key], x);
  }
  return m;
}
const isPair = p => typeof p[0] === 'string' && typeof p[1] === 'number' && p[1] >= 0;

function catalog(data) {
  const ingredients = unique('ingredient', data.ingredients, 'ingredient_id'), restaurants = unique('restaurant', data.restaurants, 'restaurant_id');
  const components = unique('component', data.components, 'component_id'), offices = unique('office', data.offices, 'office_id');
  unique('dish', data.dishes, 'dish_id');
  for (const r of data.restaurants) for (const o of r.offices) if (!offices.has(o)) bad('Restaurant ' + r.restaurant_id + ' names unknown office ' + o + '.');
  for (const x of data.components) {
    if (!restaurants.has(x.restaurant_id)) bad('Component ' + x.component_id + ' names unknown restaurant ' + x.restaurant_id + '.');
    for (const p of x.ingredients) {
      if (!isPair(p)) bad('Component ' + x.component_id + ': ingredients are [ingredient_id, grams] pairs.');
      if (!ingredients.has(p[0])) c.fail('unknown_ingredient', 'Component ' + x.component_id + ' uses unknown ingredient ' + p[0] + '.');
    }
  }
  for (const d of data.dishes) {
    if (!restaurants.has(d.restaurant_id)) bad('Dish ' + d.dish_id + ' names unknown restaurant ' + d.restaurant_id + '.');
    let previous = '';
    const optionIds = new Set();
    for (const r of d.revisions) {
      if (!c.isDate(r.effective_date) || r.effective_date <= previous) bad('Dish ' + d.dish_id + ': revisions must be in strictly increasing date order.');
      previous = r.effective_date;
      for (const p of r.ingredients) if (!isPair(p)) bad('Dish ' + d.dish_id + ': ingredients are [ingredient_id, grams] pairs.');
      for (const o of r.options) {
        if (optionIds.has(o.option_id + '|' + r.effective_date)) bad('Dish ' + d.dish_id + ' repeats option ' + o.option_id + '.');
        optionIds.add(o.option_id + '|' + r.effective_date);
      }
      derive.checkRevision(data, d, r);
    }
  }
  return {offices, restaurants};
}

function company(data, nowMs, offices) {
  const teams = unique('team', data.teams, 'team_id');
  const policies = [...data.policies].sort((a, b) => a.effective_from < b.effective_from ? -1 : 1);
  unique('policy', data.policies, 'policy_id');
  policies.forEach((p, i) => {
    const what = 'Policy ' + p.policy_id;
    if (!c.isDate(p.effective_from) || c.weekdayIndex(p.effective_from) !== 1) bad(what + ' must start on a Monday.');
    if (i && p.effective_from === policies[i - 1].effective_from) bad(what + ' starts on the same Monday as ' + policies[i - 1].policy_id + '.');
    if (c.parse(p.announced_at) > nowMs) bad(what + ' is announced after the clock.');
    if (!offices.has(p.office_id) || !teams.has(p.team_id)) bad(what + ' names an unknown office or team.');
    for (const r of p.subsidy.rules) if ((r.office_id !== undefined && !offices.has(r.office_id)) || (r.team_id !== undefined && !teams.has(r.team_id))) bad(what + ' has a rule for an unknown office or team.');
    for (const d of p.closures) if (!c.isDate(d) || d < p.effective_from) bad(what + ' lists closure ' + d + ' before its effective_from.');
  });
  const schedules = new Set();
  for (const s of data.schedules) {
    const what = 'Schedule ' + s.schedule_id;
    if (schedules.has(s.schedule_id) || schedules.has(s.office_id + '|' + s.week_start)) bad(what + ' repeats an ID or an office week.');
    schedules.add(s.schedule_id); schedules.add(s.office_id + '|' + s.week_start);
    if (!offices.has(s.office_id) || c.weekdayIndex(s.week_start) !== 1) bad(what + ': unknown office or week_start not a Monday.');
    if (c.parse(s.published_at) > nowMs) bad(what + ' is published after the clock.');
    for (const d of s.days) {
      if (d.date < s.week_start || d.date > c.addDays(s.week_start, 4)) bad(what + ': ' + d.date + ' is outside its week.');
      for (const r of d.restaurant_ids) if (!c.index(data).restaurant.has(r)) bad(what + ' names unknown restaurant ' + r + '.');
    }
  }
  const cxl = unique('cancellation', data.cancellations, 'cancellation_id');
  for (const x of cxl.values()) {
    if (c.parse(x.at) > nowMs) bad('Cancellation ' + x.cancellation_id + ' is after the clock.');
    if (!cal.scheduleDay(data, x.office_id, x.date) || !cal.scheduleDay(data, x.office_id, x.date).restaurant_ids.includes(x.restaurant_id)) bad('Cancellation ' + x.cancellation_id + ' names a restaurant not scheduled then.');
    for (const id of x.dish_ids) {
      const dish = c.index(data).dish.get(id);
      if (!dish || dish.restaurant_id !== x.restaurant_id) bad('Cancellation ' + x.cancellation_id + ' names ' + id + ', not a dish of ' + x.restaurant_id + '.');
    }
  }
}

function account(data, nowMs) {
  const ix = c.index(data), notAfter = (what, at) => {if (at !== null && at !== undefined && c.parse(at) > nowMs) bad(what + ' (' + at + ') is after the clock.');};
  const history = (what, list) => {let prev = -Infinity; for (const e of list) {const t = c.parse(e.at); if (t < prev) bad(what + ': history is out of order.'); notAfter(what + ' history', e.at); prev = t;}};
  const cards = unique('card', data.cards, 'card_id');
  if (!cards.has(data.default_card_id)) bad('The default card ' + data.default_card_id + ' is not one of her cards.');
  const p = data.profile;
  for (const id of p.dislikes.ingredients) if (!ix.ingredient.has(id)) c.fail('unknown_ingredient', 'Profile dislikes unknown ingredient ' + id + '.');
  if (new Set(p.allergens.map(a => a.code)).size !== p.allergens.length) bad('Profile lists an allergen twice.');
  history('Profile', p.history);

  const days = unique('day', data.days, 'day_id'), orders = unique('order', data.orders, 'order_id');
  const choiceOk = (what, day, lines) => {
    const menu = cal.menuOf(data, day.office_id, day.date);
    if (!menu) bad(what + ': no published menu at ' + day.office_id + ' on ' + day.date + '.');
    const priced = lines.map(l => {
      const dish = ix.dish.get(l.dish_id);
      if (!dish || !menu.restaurant_ids.includes(dish.restaurant_id) || menu.dishCancelled.has(l.dish_id)) bad(what + ': ' + l.dish_id + ' is off the day\'s menu.');
      const cfg = derive.configure(data, dish, day.date, l.options);
      if (!cfg.revision.available) bad(what + ': ' + l.dish_id + ' is not available on ' + day.date + '.');
      return cfg;
    });
    if (priced.filter(x => x.revision.course === 'main').length !== 1 || new Set(priced.map(x => x.dish.restaurant_id)).size !== 1 || new Set(lines.map(l => l.dish_id)).size !== lines.length) {
      bad(what + ': a choice is one main plus up to two other lines from one restaurant.');
    }
  };
  for (const d of data.days) {
    const what = 'Day ' + d.day_id;
    if (d.day_id !== c.dayId(d.date)) bad(what + ' must be named day-<date>.');
    if (!ix.office.has(d.office_id)) bad(what + ' names unknown office.');
    if (d.selection && d.suggestion) bad(what + ' has both a selection and a suggestion.');
    if (d.selection) {notAfter(what + ' selection', d.selection.set_at); if (!d.outcome) choiceOk(what, d, d.selection.lines);}
    if (d.suggestion) {notAfter(what + ' suggestion', d.suggestion.set_at); if (!d.outcome) choiceOk(what, d, d.suggestion.lines);}
    if (d.outcome && c.parse(d.cutoff_at) > nowMs) bad(what + ' is settled before its cutoff.');
    if (d.outcome && d.outcome.status === 'ordered' && !orders.has(c.orderId(d.date))) bad(what + ' is ordered without its order.');
    if (d.outcome && d.outcome.status === 'not_ordered' && !d.outcome.reason) bad(what + ' is not ordered without a reason.');
    history(what, d.history);
  }
  const weekSubsidy = new Map(), lineIds = new Set(), charges = unique('charge', data.charges, 'charge_id');
  for (const o of data.orders) {
    const what = 'Order ' + o.order_id, day = days.get(c.dayId(o.date));
    if (o.order_id !== c.orderId(o.date)) bad(what + ' must be named ord-<date>.');
    if (!ix.office.has(o.office_id)) bad(what + ' names unknown office ' + o.office_id + '.');
    if (o.previous) notAfter(what + ' previous', o.previous.at);
    if (!day || !day.outcome || day.outcome.status !== 'ordered') bad(what + ' needs its day with outcome ordered.');
    const all = [...o.lines, ...(o.previous ? o.previous.lines : [])];
    for (const l of all) {
      if (!new RegExp('^ln-' + o.date + '-\\d+$').test(l.line_id) || lineIds.has(l.line_id)) bad(what + ': line ' + l.line_id + ' must be unique and named ln-<date>-N.');
      lineIds.add(l.line_id);
      const cfg = derive.configure(data, l.dish_id, l.revision, l.options);
      if (l.revision > o.date || cfg.revision.effective_date !== l.revision) bad(what + ': line ' + l.line_id + ' names no revision of ' + l.dish_id + ' in force on its date.');
      if (cfg.price_cents !== l.price_cents) bad(what + ': line ' + l.line_id + ' costs ' + l.price_cents + ', not its revision price plus option deltas (' + cfg.price_cents + ').');
    }
    if (o.lines.some(l => c.index(data).dish.get(l.dish_id).restaurant_id !== o.restaurant_id)) bad(what + ': every line comes from its restaurant.');
    if (o.total_cents !== o.lines.reduce((s, l) => s + l.price_cents, 0)) bad(what + ': total_cents differs from its lines.');
    if (o.subsidy_cents > o.total_cents || o.credit_cents > o.total_cents - o.subsidy_cents) bad(what + ': subsidy or credit above their limits.');
    const policy = cal.policyOn(data, o.date);
    if (!policy) bad(what + ' has no policy in force.');
    if (policy.subsidy.type === 'per_meal' && o.subsidy_cents > budget.mealAmount(data, o.date, o.office_id)) bad(what + ': subsidy above the per-meal amount.');
    if (o.status !== 'cancelled') weekSubsidy.set(c.mondayOf(o.date), (weekSubsidy.get(c.mondayOf(o.date)) || 0) + o.subsidy_cents);
    const ch = o.charge_id ? charges.get(o.charge_id) : null;
    if (o.charge_id && (!ch || ch.order_id !== o.order_id)) bad(what + ' names a charge that is not its own.');
    if (ch && !o.previous && ch.amount_cents > o.total_cents - o.subsidy_cents) bad(what + ': its charge is above the personal charge.');
    if (o.delivered_at && o.status !== 'delivered') bad(what + ' has delivered_at without status delivered.');
    if (o.status === 'delivered' && !o.delivered_at) bad(what + ' is delivered without delivered_at.');
    notAfter(what + ' delivered_at', o.delivered_at);
    history(what, o.history);
  }
  for (const [w, sum] of weekSubsidy) {
    const allowance = budget.weekAllowance(data, w);
    if (allowance !== null && sum > allowance) bad('The week of ' + w + ' has subsidies of ' + sum + ' above its allowance of ' + allowance + '.');
  }
  const payments = unique('payment', data.payments, 'payment_id');
  for (const ch of data.charges) {
    const what = 'Charge ' + ch.charge_id, o = orders.get(ch.order_id);
    if (!o || ch.charge_id !== c.chargeId(o.date) || !cards.has(ch.card_id)) bad(what + ' must be chg-<date> of an order, on one of her cards.');
    if (ch.refunded_cents > ch.amount_cents) bad(what + ' refunds more than it charged.');
    if ((ch.status === 'declined') !== !!ch.declined) bad(what + ': declined exactly when status is declined.');
    if (ch.settled_by && (!payments.has(ch.settled_by) || ch.status !== 'declined')) bad(what + ' is settled by an unknown payment.');
    notAfter(what, ch.at);
    if (ch.declined) notAfter(what + ' declined', ch.declined.at);
  }
  for (const p of data.payments) {
    if (!cards.has(p.card_id) || p.charge_ids.some(id => !charges.has(id))) bad('Payment ' + p.payment_id + ' names an unknown card or charge.');
    notAfter('Payment ' + p.payment_id, p.at);
  }
  const lines = new Map();
  for (const o of data.orders) for (const l of [...o.lines, ...(o.previous ? o.previous.lines : [])]) lines.set(l.line_id, {o, l});
  const reported = new Set();
  for (const r of unique('report', data.reports, 'report_id').values()) {
    const what = 'Report ' + r.report_id, o = orders.get(r.order_id);
    if (!o) bad(what + ' names unknown order.');
    let sum = 0;
    for (const id of r.line_ids) {
      const x = lines.get(id);
      if (!x || x.o !== o || reported.has(id)) bad(what + ': line ' + id + ' is not a line of its order or is reported twice.');
      reported.add(id);
      sum += x.l.price_cents;
    }
    if (r.decision && r.decision.amount_cents > sum) bad(what + ' decides more than the reported lines\' total.');
    notAfter(what, r.submitted_at);
    if (r.decision) notAfter(what + ' decision', r.decision.at);
  }
  const rated = new Set();
  for (const r of unique('rating', data.ratings, 'rating_id').values()) {
    if (!lines.has(r.line_id) || rated.has(r.line_id)) bad('Rating ' + r.rating_id + ' names an unknown or already rated line.');
    rated.add(r.line_id);
    notAfter('Rating ' + r.rating_id, r.rated_at);
    for (const p of r.previous) notAfter('Rating ' + r.rating_id + ' previous', p.rated_at);
  }
  for (const n of unique('notice', data.notices, 'notice_id').values()) notAfter('Notice ' + n.notice_id, n.created_at);
  if (budget.creditBalance(data) < 0) bad('Her report credit balance is negative.');
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const nowMs = c.now(ctx);
  const {offices} = catalog(data);
  company(data, nowMs, offices);
  account(data, nowMs);
  for (const area of AREAS) if (typeof area.validate === 'function') area.validate(ctx, data);
}

// Account-level business records (dataset counts) and object IDs (binding).
const RECORD_LISTS = ['days', 'orders', 'charges', 'payments', 'reports', 'ratings', 'notices'];
const records = data => RECORD_LISTS.flatMap(list => data[list]);
const objects = data => [...data.days.map(d => d.day_id), ...data.orders.map(o => o.order_id), ...data.orders.flatMap(o => o.lines.map(l => l.line_id)),
  ...data.charges.map(x => x.charge_id), ...data.payments.map(x => x.payment_id), ...data.reports.map(x => x.report_id), ...data.ratings.map(x => x.rating_id),
  ...data.notices.map(x => x.notice_id), ...data.cards.map(x => x.card_id)];

module.exports = {validateSeed, records, objects, references:() => [], RECORD_LISTS};
