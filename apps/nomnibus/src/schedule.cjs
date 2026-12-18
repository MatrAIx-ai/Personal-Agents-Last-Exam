'use strict';
// Publication, restaurant cancellations and menu changes (W1, W3, W6; DESIGN §5, §7, §10). Each handler checks its rejection codes
// before changing anything; the autopilot acts as system/autopilot with the event ID.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const derive = require('./derive.cjs');
const budget = require('./budget.cjs');
const autopilot = require('./autopilot.cjs');
const notices = require('./notices.cjs');

const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
// [main dish_id, total cents] of a choice priced on a date (the meal_changed "from").
function described(data, date, lines) {
  const priced = budget.priceLines(data, date, lines);
  if (!priced) return [lines[0].dish_id, 0];
  return [(priced.find(l => l.course === 'main') || priced[0]).dish_id, budget.total(priced)];
}
// An open day whose choice is gone: her own pick is dropped (by the event's party), then the autopilot rule applies.
function reapply(data, day, at, by, eventId) {
  const hers = !!day.selection && day.selection.source !== 'autopilot';
  if (hers) c.record(day, at, 'dropped', by, day.selection.lines.map(l => l.dish_id).join(', '));
  const pick = autopilot.apply(data, day, at, c.systemBy('autopilot', eventId));
  return {outcome:!pick ? 'none' : !day.autopilot ? 'suggested' : hers ? 'dropped' : 'replaced', to:pick ? [pick.dish_id, pick.price_cents, pick.restaurant_id] : null};
}

// ---- schedule.published --------------------------------------------------------------------------
function schedulePublished(ctx, data, p, by, event) {
  const nowMs = c.now(ctx), at = c.isoLocal(nowMs), ix = c.index(data), days = [...p.days].sort(byDate);
  if (!ix.office.has(p.office_id) || c.weekdayIndex(p.week_start) !== 1) c.fail('invalid_event', 'Unknown office or week_start ' + p.week_start + ' is not a Monday.');
  if (new Set(days.map(d => d.date)).size !== days.length || days.some(d => !c.isDate(d.date) || d.date < p.week_start || d.date > c.addDays(p.week_start, 4))) {
    c.fail('invalid_event', 'Every listed date must be a distinct Monday to Friday of the week of ' + p.week_start + '.');
  }
  if (days.some(d => !cal.policyOn(data, d.date))) c.fail('invalid_event', 'No lunch policy is in force for every listed date.');
  if (data.schedules.some(s => s.schedule_id === p.schedule_id || (s.office_id === p.office_id && s.week_start === p.week_start))) {
    c.fail('duplicate_schedule', 'Schedule ' + p.schedule_id + ' or the ' + p.office_id + ' week of ' + p.week_start + ' is already published.');
  }
  for (const d of days) for (const r of d.restaurant_ids) if (!ix.restaurant.has(r)) c.fail('unknown_restaurant', 'Unknown restaurant ' + r + ' on ' + d.date + '.');
  for (const d of days) if (cal.isClosed(data, d.date)) c.fail('company_closed', 'The company is closed on ' + c.longDate(d.date) + '.');
  for (const d of days) {
    const n = new Set(d.restaurant_ids).size;
    if (n !== d.restaurant_ids.length || n < 2 || n > 4) c.fail('restaurant_count', c.longDate(d.date) + ' lists ' + d.restaurant_ids.length + ' restaurants; a day has 2 to 4 distinct ones.');
  }
  const first = cal.cutoffAt(data, days[0].date);
  if (nowMs >= c.parse(first)) c.fail('week_started', 'The cutoff of ' + c.longDate(days[0].date) + ' (' + first + ') has passed.');

  data.schedules.push({schedule_id:p.schedule_id, office_id:p.office_id, week_start:p.week_start, published_at:at, event_id:event.event_id,
    days:days.map(d => ({date:d.date, restaurant_ids:[...d.restaurant_ids]}))});
  // Her office only: all the week's days first (the caps count the whole week), then the autopilot in date order.
  const created = days.filter(d => cal.homeOffice(data, d.date) === p.office_id && !data.days.some(x => x.date === d.date)).map(d => {
    const day = {day_id:c.dayId(d.date), date:d.date, office_id:p.office_id, cutoff_at:cal.cutoffAt(data, d.date),
      autopilot:!data.profile.autopilot_off_weekdays.includes(c.weekdayKey(d.date)), skipped:false, note:null, selection:null, suggestion:null, outcome:null, history:[]};
    c.record(day, at, 'published', by);
    data.days.push(day);
    return day;
  });
  if (!created.length) return;
  data.days.sort(byDate);
  const auto = c.systemBy('autopilot', event.event_id), facts = created.map(day => {
    const pick = autopilot.apply(data, day, at, auto);
    return [day.date, pick ? (day.autopilot ? 'auto' : 'suggested') : 'no_eligible_dish', pick ? pick.dish_id : null];
  });
  notices.add(data, 'week_published', at, event.event_id, created[0].day_id, {week_start:p.week_start, office_id:p.office_id, days:facts});
}

// ---- restaurant.cancelled ------------------------------------------------------------------------------
// Before the cutoff the day's choice is re-applied; after it the order is replaced (an autopilot pick from the other restaurants,
// cap = the order's subsidy, no tolerance) or cancelled, with her card part refunded and her credit released (DESIGN §7).
function restaurantCancelled(ctx, data, p, by, event) {
  const nowMs = c.now(ctx), at = c.isoLocal(nowMs), ix = c.index(data), dishIds = p.dish_ids || [];
  const sd = cal.scheduleDay(data, p.office_id, p.date);
  if (!sd || !sd.restaurant_ids.includes(p.restaurant_id)) c.fail('not_scheduled', p.restaurant_id + ' is not scheduled at ' + p.office_id + ' on ' + p.date + '.');
  for (const id of dishIds) {
    const d = ix.dish.get(id);
    if (!d || d.restaurant_id !== p.restaurant_id) c.fail('invalid_event', 'Dish ' + id + ' is not a dish of ' + p.restaurant_id + '.');
  }
  const menu = cal.menuOf(data, p.office_id, p.date);
  if (menu.cancelled_restaurants.includes(p.restaurant_id) || dishIds.some(id => menu.dishCancelled.has(id))) {
    c.fail('already_cancelled', p.restaurant_id + (dishIds.length ? ' dishes' : '') + ' at ' + p.office_id + ' on ' + p.date + ' are already cancelled.');
  }
  const day = data.days.find(d => d.date === p.date && d.office_id === p.office_id) || null;
  const order = day && data.orders.find(o => o.order_id === c.orderId(p.date) && o.office_id === p.office_id && o.restaurant_id === p.restaurant_id && o.status !== 'cancelled');
  if (order && order.status === 'delivered') c.fail('already_delivered', 'Her order ' + order.order_id + ' from ' + p.restaurant_id + ' was already delivered.');

  const hit = lines => lines.some(l => dishIds.length ? dishIds.includes(l.dish_id) : ix.dish.get(l.dish_id).restaurant_id === p.restaurant_id);
  const cur = day && !day.outcome && (day.selection || day.suggestion);
  const from = cur && hit(cur.lines) ? described(data, p.date, cur.lines) : null;
  data.cancellations.push({cancellation_id:c.nextId('cxl', data.cancellations.map(x => x.cancellation_id)), restaurant_id:p.restaurant_id, office_id:p.office_id,
    date:p.date, dish_ids:[...dishIds], locked_orders:p.locked_orders, reason:p.reason, at, event_id:event.event_id});
  const facts = {date:p.date, office_id:p.office_id, restaurant_id:p.restaurant_id, ...(dishIds.length ? {dish_ids:[...dishIds]} : {}), outcome:null, from, to:null,
    cutoff_at:day ? day.cutoff_at : null, refund_cents:0};
  if (from) Object.assign(facts, reapply(data, day, at, by, event.event_id));
  else if (order && hit(order.lines)) Object.assign(facts, lockedOrder(data, day, order, p, at, by, event.event_id));
  else return;
  notices.add(data, 'meal_changed', at, event.event_id, day.day_id, facts);
}
function lockedOrder(data, day, order, p, at, by, eventId) {
  const ch = order.charge_id ? c.find(data.charges, 'charge_id', order.charge_id) : null, refund = ch ? ch.amount_cents - ch.refunded_cents : 0;
  const from = [(order.lines.find(l => derive.revisionOn(c.index(data).dish.get(l.dish_id), l.revision).course === 'main') || order.lines[0]).dish_id, order.total_cents];
  const pick = p.locked_orders === 'replace' ? autopilot.choose(data, day, {cap:order.subsidy_cents, exclude:[p.restaurant_id]}) : null;
  if (ch && refund > 0) ch.refunded_cents += refund;
  const released = order.credit_cents, money = 'card ' + c.dollars(refund) + ', credit ' + c.dollars(released);
  if (!pick) {
    order.status = 'cancelled';
    order.credit_cents = 0;
    c.record(order, at, 'cancelled', p.locked_orders === 'cancel' ? by : c.systemBy('replacement', eventId), p.reason + '; refunded ' + money);
    return {outcome:'order_cancelled', from, to:null, refund_cents:refund};
  }
  const priced = budget.priceLines(data, day.date, [{dish_id:pick.dish_id, options:[]}]), total = budget.total(priced);
  const n = Math.max(...[...order.lines, ...(order.previous ? order.previous.lines : [])].map(l => +l.line_id.slice(l.line_id.lastIndexOf('-') + 1)));
  order.previous = {lines:c.copy(order.lines), total_cents:order.total_cents, subsidy_cents:order.subsidy_cents, credit_cents:order.credit_cents, at, event_id:eventId};
  order.lines = priced.map((l, i) => ({line_id:c.lineId(day.date, n + 1 + i), dish_id:l.dish_id, revision:l.revision, options:l.options, price_cents:l.price_cents}));
  Object.assign(order, {restaurant_id:pick.restaurant_id, total_cents:total, subsidy_cents:total, credit_cents:0});
  c.record(order, at, 'replaced', c.systemBy('replacement', eventId), pick.dish_id + '; refunded ' + money);
  return {outcome:'order_replaced', from, to:[pick.dish_id, total, pick.restaurant_id], refund_cents:refund};
}

// ---- menu.changed --------------------------------------------------------------------------------------
// Whether a choice still passes the pick rules on a date (revisions, options, availability, one main).
function servable(data, date, lines) {
  try {
    const cfg = lines.map(l => derive.configure(data, l.dish_id, date, l.options));
    return cfg.every(x => x.revision.available) && cfg.filter(x => x.revision.course === 'main').length === 1;
  } catch (e) {
    if (e.code) return false;
    throw e;
  }
}
const PATCH = ['course', 'name', 'price_cents', 'description', 'ingredients', 'components', 'tags', 'calories', 'options'];
const RECIPE = ['ingredients', 'add_ingredients', 'remove_ingredients', 'components', 'add_components', 'remove_components', 'options'];
// Calories as the catalog computes them: kcal_per_100g x grams over the base ingredients and those of its components; null when an
// ingredient has no kcal (or is unknown, which checkRevision then refuses).
function caloriesOf(data, rev) {
  const ix = c.index(data), lines = [...rev.ingredients, ...rev.components.flatMap(id => (ix.component.get(id) || {ingredients:[]}).ingredients)];
  let kcal = 0;
  for (const [id, grams] of lines) {
    const k = (ix.ingredient.get(id) || {}).kcal_per_100g;
    if (typeof k !== 'number') return null;
    kcal += grams * k / 100;
  }
  return Math.round(kcal);
}
// The patch; a change to the recipe without calories recomputes them.
function patched(rev, ch, data) {
  for (const k of PATCH) if (ch[k] !== undefined) rev[k] = c.copy(ch[k]);
  if (ch.remove_ingredients) rev.ingredients = rev.ingredients.filter(([id]) => !ch.remove_ingredients.includes(id));
  for (const [id, grams] of ch.add_ingredients || []) {
    const e = rev.ingredients.find(x => x[0] === id);
    if (e) e[1] = grams; else rev.ingredients.push([id, grams]);
  }
  if (ch.remove_components) rev.components = rev.components.filter(id => !ch.remove_components.includes(id));
  for (const id of ch.add_components || []) if (!rev.components.includes(id)) rev.components.push(id);
  if (ch.calories === undefined && RECIPE.some(k => ch[k] !== undefined)) rev.calories = caloriesOf(data, rev);
  return rev;
}
// A new revision per dish from effective_date: revise copies the revision in force then and applies the patch, remove copies it with
// available:false, add creates the dish. Every new revision passes the seed's catalog check first. A removal acts as a dish
// cancellation on her open days from effective_date; other changes only flag. Locked orders keep their revision.
function menuChanged(ctx, data, p, by, event) {
  const nowMs = c.now(ctx), at = c.isoLocal(nowMs), ix = c.index(data), date = p.effective_date;
  if (!ix.restaurant.has(p.restaurant_id)) c.fail('not_found', 'Restaurant ' + p.restaurant_id + ' does not exist.');
  if (!c.isDate(date) || date <= c.localDate(nowMs)) c.fail('not_future', 'effective_date ' + date + ' must be after today (' + c.localDate(nowMs) + ').');
  const seen = new Set();
  const plan = p.changes.map(ch => {
    if (seen.has(ch.dish_id)) c.fail('invalid_event', 'Dish ' + ch.dish_id + ' is changed twice in one event.');
    seen.add(ch.dish_id);
    const dish = ix.dish.get(ch.dish_id);
    if (ch.kind === 'add') {
      if (dish) c.fail('invalid_event', 'Dish ' + ch.dish_id + ' already exists; revise it instead.');
      if (ch.course === undefined || ch.name === undefined || ch.price_cents === undefined) c.fail('invalid_event', 'An added dish needs course, name and price_cents.');
      const rev = patched({effective_date:date, course:ch.course, name:ch.name, price_cents:ch.price_cents, description:ch.name, ingredients:[], components:[], tags:[],
        calories:null, options:[], available:true}, ch, data);
      return {ch, dish:{dish_id:ch.dish_id, restaurant_id:p.restaurant_id, revisions:[]}, rev, add:true};
    }
    const base = dish && dish.restaurant_id === p.restaurant_id ? derive.revisionOn(dish, date) : null;
    if (!base) c.fail('not_found', 'Dish ' + ch.dish_id + ' of ' + p.restaurant_id + ' has no revision in force on ' + date + '.');
    // A revision from this very date would replace the one a locked order already keeps.
    if (base.effective_date === date && data.orders.some(o => [...o.lines, ...(o.previous ? o.previous.lines : [])].some(l => l.dish_id === ch.dish_id && l.revision === date))) {
      c.fail('not_future', 'Locked orders keep ' + ch.dish_id + '\'s revision from ' + date + '; choose a later effective_date.');
    }
    const rev = {...c.copy(base), effective_date:date};
    delete rev.declared_allergens;
    if (ch.kind === 'remove') rev.available = false; else patched(rev, ch, data);
    return {ch, dish, rev, remove:ch.kind === 'remove'};
  });
  for (const x of plan) derive.checkRevision(data, x.dish, x.ch.declared_allergens ? {...x.rev, declared_allergens:x.ch.declared_allergens} : x.rev);

  const removed = new Set(plan.filter(x => x.remove).map(x => x.dish.dish_id)), changed = new Set(plan.map(x => x.dish.dish_id));
  const choiceOf = d => d.selection || d.suggestion;
  const touched = data.days.filter(d => !d.outcome && d.date >= date && choiceOf(d) && choiceOf(d).lines.some(l => changed.has(l.dish_id)))
    .sort(byDate).map(day => ({day, from:described(data, day.date, choiceOf(day).lines)}));
  for (const x of plan) {
    if (x.add) {x.dish.revisions.push(x.rev); data.dishes.push(x.dish); continue;}
    const i = x.dish.revisions.findIndex(r => r.effective_date >= date);
    if (i === -1) x.dish.revisions.push(x.rev);
    else x.dish.revisions.splice(i, x.dish.revisions[i].effective_date === date ? 1 : 0, x.rev);
  }
  c.invalidate(data);
  // A removal, or a revision that leaves her configured choice unservable (an option gone, no single main), acts as a dish
  // cancellation; other changes only flag.
  const affected = touched.filter(({day}) => choiceOf(day).lines.some(l => removed.has(l.dish_id)) || !servable(data, day.date, choiceOf(day).lines));
  for (const {day, from} of affected) {
    const ids = choiceOf(day).lines.map(l => l.dish_id), gone = ids.filter(id => removed.has(id));
    const facts = {date:day.date, office_id:day.office_id, restaurant_id:p.restaurant_id, ...(gone.length ? {dish_ids:gone, removed:true} : {dish_ids:ids.filter(id => changed.has(id)), changed:true}),
      outcome:null, from, to:null, cutoff_at:day.cutoff_at, refund_cents:0};
    notices.add(data, 'meal_changed', at, event.event_id, day.day_id, Object.assign(facts, reapply(data, day, at, by, event.event_id)));
  }
}

module.exports = {ops:{}, events:{'schedule.published':schedulePublished, 'restaurant.cancelled':restaurantCancelled, 'menu.changed':menuChanged}};
