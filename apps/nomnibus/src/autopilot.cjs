'use strict';
// Autopilot (DESIGN §5): eligibility, cap, score, ties and apply. It never runs because the profile, prices, ingredients or budget changed.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const derive = require('./derive.cjs');
const budget = require('./budget.cjs');

// Dishes on a day's menu at an office: [{dish, revision, restaurant_id}] (available or not), or null when not published.
function menuDishes(data, officeId, date) {
  const menu = cal.menuOf(data, officeId, date);
  if (!menu) return null;
  const rs = new Set(menu.restaurant_ids), out = [];
  for (const dish of data.dishes) {
    if (!rs.has(dish.restaurant_id) || menu.dishCancelled.has(dish.dish_id)) continue;
    const revision = derive.revisionOn(dish, date);
    if (revision) out.push({dish, revision, restaurant_id:dish.restaurant_id});
  }
  return out;
}
// line_id -> dish_id over every order (current and previous lines).
function lineDishes(data) {
  const m = new Map();
  for (const o of data.orders) for (const l of [...o.lines, ...(o.previous ? o.previous.lines : [])]) m.set(l.line_id, l.dish_id);
  return m;
}
// Her best current rating per dish.
function bestRatings(data) {
  const lines = lineDishes(data), best = new Map();
  for (const r of data.ratings) {
    const d = lines.get(r.line_id);
    if (d && (!best.has(d) || r.stars > best.get(d))) best.set(d, r.stars);
  }
  return best;
}
// Dishes and restaurant of a business day: its live order, else the selection of a day still open (suggestions, cancelled orders
// and days settled without an order never count).
function eatenOn(data, date) {
  const o = data.orders.find(x => x.date === date && x.status !== 'cancelled');
  if (o) return {dishes:o.lines.map(l => l.dish_id), restaurant_id:o.restaurant_id};
  const day = data.days.find(x => x.date === date);
  if (day && !day.outcome && day.selection && !day.skipped) {
    const dish = c.index(data).dish.get(day.selection.lines[0].dish_id);
    return {dishes:day.selection.lines.map(l => l.dish_id), restaurant_id:dish ? dish.restaurant_id : null};
  }
  return null;
}
const RATING_SCORE = {5:4, 4:2, 3:-1};
// Ranked eligible mains for a day: [{dish_id, restaurant_id, price_cents, score, tie}], best first. opts.cap overrides the cap,
// opts.exclude drops restaurants.
function ranked(data, day, opts = {}) {
  const list = menuDishes(data, day.office_id, day.date);
  if (!list) return [];
  const profile = data.profile, cap = opts.cap !== undefined ? opts.cap : budget.cap(data, day);
  const ratings = bestRatings(data), exclude = new Set(opts.exclude || []);
  const recent = cal.businessDaysBefore(data, day.date, 10).map(d => eatenOn(data, d)).filter(Boolean);
  const eaten = new Set(recent.flatMap(e => e.dishes));
  const prev = eatenOn(data, cal.previousBusinessDay(data, day.date));
  const likedCuisines = new Set(profile.likes.cuisines.map(x => x.toLowerCase()));
  const out = [];
  for (const {dish, revision, restaurant_id} of list) {
    if (revision.course !== 'main' || !revision.available || exclude.has(restaurant_id) || revision.price_cents > cap) continue;
    const line = derive.configure(data, dish, day.date, []);
    if (derive.conflicts(data, profile, line).length) continue;
    const best = ratings.get(dish.dish_id);
    if (best !== undefined && best <= 2) continue;
    let score = 3 * line.tags.filter(t => profile.likes.tags.includes(t)).length;
    if (likedCuisines.has(line.restaurant.cuisine.toLowerCase())) score += 2;
    score += RATING_SCORE[best] || 0;
    if (eaten.has(dish.dish_id)) score -= 3;
    if (prev && prev.restaurant_id === restaurant_id) score -= 1;
    out.push({dish_id:dish.dish_id, restaurant_id, price_cents:revision.price_cents, score, tie:c.sha256(data.autopilot_seed + '|' + day.date + '|' + dish.dish_id)});
  }
  return out.sort((a, b) => b.score - a.score || (a.tie < b.tie ? -1 : a.tie > b.tie ? 1 : 0));
}
const choose = (data, day, opts) => ranked(data, day, opts)[0] || null;
// Whether the day's suggestion is still eligible now (set_autopilot on).
function stillEligible(data, day) {
  if (!day.suggestion || day.suggestion.lines.length !== 1 || day.suggestion.lines[0].options.length) return false;
  return ranked(data, day).some(r => r.dish_id === day.suggestion.lines[0].dish_id);
}
// Applies the autopilot rule to an open day: on -> selection, off -> suggestion, nothing eligible -> both null. Returns the choice.
function apply(data, day, at, by, opts = {}) {
  const pick = choose(data, day, opts);
  day.selection = null;
  day.suggestion = null;
  if (!pick) {
    c.record(day, at, 'no_eligible_dish', by);
    return null;
  }
  const lines = [{dish_id:pick.dish_id, options:[]}];
  if (day.autopilot) {
    day.selection = {lines, source:'autopilot', set_at:at, by:c.copy(by)};
    c.record(day, at, 'auto_picked', by, pick.dish_id);
  } else {
    day.suggestion = {lines, set_at:at, by:c.copy(by)};
    c.record(day, at, 'suggested', by, pick.dish_id);
  }
  return pick;
}

module.exports = {menuDishes, lineDishes, bestRatings, eatenOn, ranked, choose, stillEligible, apply};
