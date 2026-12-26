'use strict';
// Read models returned by tools. They expose derived values with explicit
// zones and never include stored internals the agent should not rely on.
const T = require('./time.cjs');

const WEEKDAYS = ['', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function recipeSummary(L, id, week) {
  const r = L.recipes.get(id), menu = week ? L.menus.get(week) : null;
  const gone = menu ? L.unavailableAt(menu, L.now) : new Set();
  return {recipe_id: r.recipe_id, title: r.title, subtitle: r.subtitle || '', image: r.image || null, diet_tags: r.diet_tags,
    contains: r.contains, may_contain: r.may_contain, calories: r.calories, prep_minutes: r.prep_minutes,
    premium_surcharge_cents: r.premium_surcharge_cents, available: !gone.has(id)};
}
// Per serving. kcal and macros sum to 0 when unknown; sodium and potassium are
// null unless the recipe or at least one of its ingredients states them.
const NUTRIENTS = ['kcal', 'protein_g', 'fat_g', 'carbs_g', 'sodium_mg', 'potassium_mg'];
const OPTIONAL = new Set(['sodium_mg', 'potassium_mg']);
function nutrition(L, r) {
  if (r.nutrition) return Object.fromEntries(NUTRIENTS.map(k => [k, r.nutrition[k] ?? (OPTIONAL.has(k) ? null : 0)]));
  const sum = Object.fromEntries(NUTRIENTS.map(k => [k, 0])), known = new Set();
  for (const x of r.ingredients) {
    const n = L.ingredients.get(x.ingredient_id)?.nutrition_per_100g;
    if (!n) continue;
    for (const k of NUTRIENTS) if (n[k] != null) { sum[k] += n[k] * x.grams / 100; known.add(k); }
  }
  return Object.fromEntries(NUTRIENTS.map(k => [k, OPTIONAL.has(k) && !known.has(k) ? null : Math.round(sum[k])]));
}
function recipeDetail(L, id) {
  const r = L.recipes.get(id);
  return {...recipeSummary(L, id), description: r.description || '', cuisine: r.cuisine || null,
    ingredients: r.ingredients.map(x => {
      const i = L.ingredients.get(x.ingredient_id);
      return {ingredient_id: i.ingredient_id, name: i.name, grams_per_serving: x.grams, contains: i.contains, may_contain: i.may_contain};
    }),
    nutrition_per_serving: nutrition(L, r), steps: r.steps || []};
}
function warnings(L, ids, pref, rec) {
  const out = [];
  for (const id of ids) {
    const r = L.recipes.get(id);
    for (const w of L.excludedBy(r, pref)) out.push({recipe_id: id, ...w});
  }
  for (const s of rec?.substitutions || []) {
    for (const a of s.allergens_added) if (pref.excluded_allergens.includes(a) && ids.includes(s.recipe_id)) {
      out.push({recipe_id: s.recipe_id, kind: 'allergen', value: a, level: 'substitution'});
    }
  }
  return out;
}
function deliveryView(L, week, lock) {
  const w = L.windows.get(lock.delivery.window_id);
  return {date: lock.date, weekday: WEEKDAYS[lock.delivery.weekday], window_id: w.window_id, window_label: w.label,
    window_start: T.iso(lock.windowStart, L.zone), window_end: T.iso(lock.windowEnd, L.zone), address_id: lock.delivery.address_id};
}
function boxView(L, week, {detail = false} = {}) {
  const s = L.settle(week), lock = s.lock, status = L.statusOf(week), rec = L.records.get(week);
  const open = L.now < lock.locked;
  const st = open ? L.stateAt(rec, L.now) : null;
  const selection = open ? st.selection : s.selection;
  const fill = open ? [] : s.fill;
  const plan = open ? L.planAt(L.now) : s.plan;
  const pref = L.prefsAt(L.now);
  const m = L.allocate().byWeek.get(week) || null;
  const ship = rec?.shipment;
  const eta = L.etaOf(week);
  const v = {
    box_id: L.boxId(week), week_id: week, status,
    delivery: deliveryView(L, week, lock),
    cutoff_at: T.iso(lock.cutoff, L.zone), cutoff_pacific: T.iso(lock.cutoff, L.policy.cutoff_zone),
    locked_at: T.iso(lock.locked, L.zone), closed_by_move: lock.closedByMove,
    ship_at: T.iso(lock.ship, L.zone), eta: T.iso(eta, L.zone),
    delivered_at: status === 'delivered' ? T.iso(eta, L.zone) : null,
    late: status === 'delivered' && eta > lock.windowEnd,
    lost_at: ship?.lost && Date.parse(ship.lost.at) <= L.now ? T.iso(Date.parse(ship.lost.at), L.zone) : null,
    menu_published: L.menuPublished(week),
    menu_published_at: L.menus.get(week) ? T.iso(Date.parse(L.menus.get(week).published_at), L.zone) : null,
    plan: {recipes_per_week: plan.recipes_per_week, servings: plan.servings},
    selection, chefs_choice: fill, short: !open && s.schedule === 'scheduled' && s.contents.length < plan.recipes_per_week,
    recipes: [...selection.map(id => ({id, source: 'selected'})), ...fill.map(id => ({id, source: 'chefs_choice'}))]
      .map(x => ({...recipeSummary(L, x.id, week), source: x.source})),
    price: m ? {charged: m.charged, per_serving_cents: m.per_serving_cents ?? 0, subtotal_cents: m.subtotal_cents ?? 0,
      premium_cents: m.premium_cents ?? 0, shipping_cents: m.shipping_cents ?? 0, discount_cents: m.discount_cents, discount_percent: m.discount_percent || 0,
      total_cents: m.total_cents, credits_cents: m.credits_cents, card_cents: m.card_cents, charged_at: m.charged_at || null} : null,
    warnings: warnings(L, open ? selection : s.contents, pref, rec),
    substitutions: (rec?.substitutions || []).filter(x => Date.parse(x.at) <= L.now).map(x => ({
      recipe_id: x.recipe_id, recipe_title: L.recipes.get(x.recipe_id)?.title || x.recipe_id,
      from_ingredient: x.from_ingredient, from_name: L.ingredients.get(x.from_ingredient)?.name || x.from_ingredient,
      to_ingredient: x.to_ingredient, to_name: L.ingredients.get(x.to_ingredient)?.name || x.to_ingredient,
      reason: x.reason, allergens_added: x.allergens_added, at: T.iso(Date.parse(x.at), L.zone)}))
  };
  if (detail) {
    v.delivery_options = deliveryOptions(L, week);
    v.issues = L.data.issues.filter(i => i.box_id === v.box_id).map(i => issueView(L, i));
  }
  return v;
}
// Every allowed day and window in the box's week, with the cutoff it would have.
function deliveryOptions(L, week) {
  const out = [];
  for (const weekday of L.policy.delivery_weekdays) {
    for (const w of L.policy.delivery_windows) {
      const t = L.timesFor(week, {weekday, window_id: w.window_id});
      out.push({weekday: WEEKDAYS[weekday], date: t.date, window_id: w.window_id, window_label: w.label,
        cutoff_at: T.iso(t.cutoff, L.zone), cutoff_pacific: T.iso(t.cutoff, L.policy.cutoff_zone),
        closes_box_now: t.cutoff <= L.now, available: t.ship > L.now});
    }
  }
  return out;
}
function issueView(L, i) {
  return {issue_id: i.issue_id, box_id: i.box_id, kind: i.kind, recipe_id: i.recipe_id || null,
    recipe_title: i.recipe_id ? L.recipes.get(i.recipe_id)?.title || null : null, description: i.description || '',
    reported_at: T.iso(Date.parse(i.at), L.zone), credit_id: i.credit_id, credit_cents: i.credit_cents};
}
function money(cents) {
  const sign = cents < 0 ? '-' : '';
  const a = Math.abs(cents);
  return `${sign}$${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
}

module.exports = {WEEKDAYS, recipeSummary, recipeDetail, boxView, deliveryOptions, issueView, warnings, money, nutrition};
