'use strict';
// The meals area: recipes (src/recipes.cjs), saved meals, repeating items, favourites, suggestions and rankings
// (src/suggest.cjs), recipe import (src/recipe-import.cjs). See src/areas.cjs for the shape every area exports.
const foods = require('./foods.cjs');
const recipes = require('./recipes.cjs');
const nutrients = require('./nutrients.cjs');
const units = require('./units.cjs');
const diary = require('./diary.cjs');
const {rank, suggest} = require('./suggest.cjs');
const {importText} = require('./recipe-import.cjs');
const {fail, nextId, requireDate, isDate, round, today, log} = require('./common.cjs');
const {resolver, summary, fold} = foods;
const {storeItems, itemView, measured} = recipes;

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const weekdayOf = date => WEEKDAYS[(new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7];
// Items added up as a diary day is (nutrients.totals). The weight is null when one of them has none.
function sums(r, items) {
  const parts = measured(r, items), {nutrients: values, missing, lacking} = nutrients.totals(parts);
  return {total_grams: parts.some(p => p.grams === null) ? null : round(parts.reduce((s, p) => s + p.grams, 0)), nutrients: values, missing, lacking};
}

function foodsTotals(ctx, state, args) {
  const r = resolver(state), items = storeItems(r, args.items, new Set(args.items.map(i => i.food_id)));
  return {items: items.map(i => itemView(r, i)), ...sums(r, items)};
}

// Adds a diary entry for each {food: {id, version}, amount, unit, meal}. Nothing is added if one of them is refused.
function logItems(ctx, state, date, items) {
  if (state.days.find(d => d.date === date)?.status === 'completed') fail('day_completed', 'This day is completed; reopen it before changing it.');
  const r = resolver(state);
  for (const i of items) {
    if (r.resolve(i.food.id, i.food.version).status === 'archived') fail('archived_food', 'A food in this list is archived and cannot be logged: ' + r.resolve(i.food.id, i.food.version).name + '.');
    units.toGrams(r.resolve(i.food.id, i.food.version), i.amount, i.unit);
  }
  return {entries: items.map(i => diary.add(ctx, state, {date, meal: i.meal, food_id: i.food.id, food_version: i.food.version, amount: i.amount, unit: i.unit}).entry)};
}

// ---- saved meals ----
function findMeal(state, id) {
  const m = state.saved_meals.find(x => x.id === id);
  if (!m) fail('not_found', 'There is no such saved meal.');
  return m;
}
function mealRow(r, m) {
  const {total_grams: grams, nutrients: sum} = sums(r, m.items);
  return {id: m.id, name: m.name, status: m.status, item_count: m.items.length, grams, energy: sum.energy,
    macros: {protein: sum.protein, carbs: sum.carbs, fat: sum.fat}, created_at: m.created_at, updated_at: m.updated_at, rev: m.rev};
}
function mealView(state, m) {
  const r = resolver(state), {total_grams: _grams, ...values} = sums(r, m.items);
  return {meal: {...mealRow(r, m), items: m.items.map(i => itemView(r, i)), ...values}};
}
function mealsList(ctx, state, args) {
  const r = resolver(state), fits = foods.matcher(args.query || ''), text = require('./catalog.cjs').searchText;
  const list = state.saved_meals.filter(m => (args.include_archived || m.status === 'active') && fits(text(m.name)) >= 0);
  list.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at) || a.name.localeCompare(b.name, 'en') || (a.id < b.id ? -1 : 1));
  return {meals: list.map(m => mealRow(r, m))};
}
function checkMealName(state, name, exceptId) {
  if (!fold(name)) fail('invalid_arguments', 'The name cannot be blank.');
  if (state.saved_meals.some(m => m.id !== exceptId && m.status === 'active' && fold(m.name) === fold(name))) fail('duplicate_name', 'You already have a saved meal with this name.');
}
function mealsSave(ctx, state, args) {
  const fromDiary = args.from_date !== undefined || args.from_meal !== undefined;
  if (fromDiary === (args.items !== undefined)) fail('invalid_arguments', 'Give either a list of foods, or a day and a meal of the diary.');
  if (fromDiary && (args.from_date === undefined || args.from_meal === undefined)) fail('invalid_arguments', 'Give both the day and the meal to take the foods from.');
  checkMealName(state, args.name);
  let items;
  if (fromDiary) {
    requireDate(args.from_date, 'diary date');
    items = state.entries.filter(e => e.date === args.from_date && e.meal === args.from_meal && diary.isLive(e))
      .sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at) || (a.id < b.id ? -1 : 1)).map(e => ({food: {...e.food}, amount: e.amount, unit: e.unit}));
    if (!items.length) fail('not_found', 'Nothing is logged in this diary meal.');
    if (items.length > 100) fail('invalid_arguments', 'A saved meal holds at most 100 foods.');
  } else items = storeItems(resolver(state), args.items);
  const m = {id: nextId(state, 'saved_meal'), name: args.name.trim(), status: 'active', items, created_at: ctx.virtual_now, updated_at: ctx.virtual_now, rev: 1};
  state.saved_meals.push(m);
  log(ctx, 'morselog.meal_saved', {record_id: m.id, items: items.length});
  return mealView(state, m);
}
function writableMeal(state, id) {
  const m = findMeal(state, id);
  if (m.status === 'archived') fail('invalid_state', 'This saved meal is archived.');
  return m;
}
function touch(ctx, record) { record.rev += 1; if (record.updated_at) record.updated_at = ctx.virtual_now; }
function mealsUpdate(ctx, state, args) {
  const m = writableMeal(state, args.meal_id);
  if (args.name === undefined && args.items === undefined) fail('invalid_arguments', 'Give at least one change: the name or the foods.');
  if (args.name !== undefined) checkMealName(state, args.name, m.id);
  if (args.items) m.items = storeItems(resolver(state), args.items, new Set(m.items.map(i => i.food.id)));
  if (args.name !== undefined) m.name = args.name.trim();
  touch(ctx, m);
  log(ctx, 'morselog.meal_changed', {record_id: m.id, items: m.items.length});
  return mealView(state, m);
}
function mealsArchive(ctx, state, args) {
  const m = writableMeal(state, args.meal_id);
  m.status = 'archived';
  touch(ctx, m);
  log(ctx, 'morselog.meal_archived', {record_id: m.id});
  return mealView(state, m);
}
// Back as it was, under its own name unless another active meal has taken that.
function mealsRestore(ctx, state, args) {
  const m = findMeal(state, args.meal_id);
  if (m.status !== 'archived') fail('invalid_state', 'This saved meal is not archived.');
  checkMealName(state, m.name, m.id);
  m.status = 'active';
  touch(ctx, m);
  log(ctx, 'morselog.meal_restored', {record_id: m.id});
  return mealView(state, m);
}
function mealsLog(ctx, state, args) {
  requireDate(args.date);
  const m = writableMeal(state, args.meal_id), times = args.times ?? 1;
  if (!(times > 0) || times > 100) fail('invalid_amount', 'A meal can be logged more than 0 and at most 100 times over.');
  const out = logItems(ctx, state, args.date, m.items.map(i => ({...i, amount: round(i.amount * times), meal: args.meal})));
  log(ctx, 'morselog.meal_logged', {record_id: m.id, count: out.entries.length});
  return out;
}

// ---- repeating items ----
// Nothing is logged by itself: an item is due on its weekdays between `from` and `to`, and counts as logged when the
// diary holds a live entry of the same food in the same meal (one entry for one item).
const fallsOn = (x, date) => x.status === 'active' && x.from <= date && (x.to === null || date <= x.to) && x.weekdays.includes(weekdayOf(date));
function loggedOn(state, date) {
  const open = new Map(), done = new Set(), key = (meal, food) => meal + ' ' + food;
  for (const e of state.entries) if (e.date === date && diary.isLive(e)) open.set(key(e.meal, e.food.id), (open.get(key(e.meal, e.food.id)) || 0) + 1);
  for (const x of state.repeat_items) {
    const n = fallsOn(x, date) && open.get(key(x.meal, x.food.id));
    if (n) { done.add(x.id); open.set(key(x.meal, x.food.id), n - 1); }
  }
  return done;
}
function repeatView(r, x, date, done) {
  const {portions: _portions, ...item} = itemView(r, x);
  return {id: x.id, ...item, meal: x.meal, weekdays: [...x.weekdays], from: x.from, to: x.to, status: x.status, due: fallsOn(x, date), logged: done.has(x.id),
    created_at: x.created_at, rev: x.rev};
}
const MEAL_ORDER = ['uncategorized', 'breakfast', 'lunch', 'dinner', 'snacks'];
const byMeal = (a, b) => MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal) || (a.id < b.id ? -1 : 1);
function repeatsList(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date), r = resolver(state), done = loggedOn(state, date);
  const list = state.repeat_items.filter(x => (args.include_stopped || x.status === 'active') && (!args.only_due || fallsOn(x, date))).sort(byMeal);
  return {date, repeats: list.map(x => repeatView(r, x, date, done))};
}
// The items due on a date and not in the diary yet (also `repeats_due` in diary.get). An archived food cannot be logged.
function repeatsDue(state, date, r = resolver(state)) {
  const done = loggedOn(state, date);
  return state.repeat_items.filter(x => fallsOn(x, date) && !done.has(x.id)).sort(byMeal).map(x => ({x, food: r.resolve(x.food.id, x.food.version)}))
    .filter(({food}) => food.status === 'active').map(({x, food}) => ({id: x.id, food: summary(food), amount: x.amount, unit: x.unit, meal: x.meal}));
}
function findRepeat(state, id) {
  const x = state.repeat_items.find(i => i.id === id);
  if (!x) fail('not_found', 'There is no such repeating item.');
  if (x.status === 'stopped') fail('invalid_state', 'This repeating item is stopped.');
  return x;
}
function repeatsSave(ctx, state, args) {
  const {repeat_id, ...given} = args, old = repeat_id === undefined ? null : findRepeat(state, repeat_id), now = today(ctx, state);
  if (!old) for (const k of ['food_id', 'amount', 'unit', 'meal']) if (given[k] === undefined) fail('invalid_arguments', 'Choose a food, an amount, a unit and a meal for the new repeating item.');
  if (old && !Object.keys(given).length) fail('invalid_arguments', 'Give at least one change.');
  if (given.food_version !== undefined && given.food_id === undefined && !old) fail('invalid_arguments', 'Choose the food as well as its version.');
  const foodId = given.food_id ?? old.food.id, version = given.food_version ?? (given.food_id === undefined ? old.food.version : undefined);
  const next = {amount: given.amount ?? old?.amount, unit: given.unit ?? old?.unit, meal: given.meal ?? old?.meal, from: given.from ?? old?.from ?? now,
    to: given.to === undefined ? old?.to ?? null : given.to, weekdays: WEEKDAYS.filter(d => (given.weekdays ?? old?.weekdays ?? WEEKDAYS).includes(d))};
  requireDate(next.from, 'first day');
  if (next.to !== null && requireDate(next.to, 'last day') < next.from) fail('invalid_date_range', 'The last day is before the first day.');
  const [item] = storeItems(resolver(state), [{food_id: foodId, food_version: version, amount: next.amount, unit: next.unit}], new Set(old ? [old.food.id] : []));
  let x = old;
  if (old) Object.assign(old, next, {food: item.food, rev: old.rev + 1});
  else state.repeat_items.push(x = {id: nextId(state, 'repeat_item'), food: item.food, ...next, status: 'active', created_at: ctx.virtual_now, rev: 1});
  log(ctx, old ? 'morselog.repeat_changed' : 'morselog.repeat_created', {record_id: x.id});
  return {repeat: repeatView(resolver(state), x, now, loggedOn(state, now))};
}
function repeatsStop(ctx, state, args) {
  const x = findRepeat(state, args.repeat_id), now = today(ctx, state);
  x.status = 'stopped';
  x.rev += 1;
  log(ctx, 'morselog.repeat_stopped', {record_id: x.id});
  return {repeat: repeatView(resolver(state), x, now, loggedOn(state, now))};
}
function repeatsLog(ctx, state, args) {
  requireDate(args.date);
  const due = repeatsDue(state, args.date), chosen = args.repeat_ids ? due.filter(x => args.repeat_ids.includes(x.id)) : due;
  for (const id of args.repeat_ids || []) if (!state.repeat_items.some(x => x.id === id)) fail('not_found', 'There is no such repeating item.');
  if (!chosen.length || (args.repeat_ids && chosen.length < new Set(args.repeat_ids).size)) fail('invalid_state', 'These items are not due on this date, or they are in the diary already.');
  const out = logItems(ctx, state, args.date, chosen.map(x => ({food: {id: x.food.id, version: x.food.version}, amount: x.amount, unit: x.unit, meal: x.meal})));
  log(ctx, 'morselog.repeats_logged', {date: args.date, count: out.entries.length});
  return out;
}

// ---- favourites ----
function favoritesSet(ctx, state, args) {
  const at = state.favorites.findIndex(f => f.food_id === args.food_id);
  if (args.favorite && at < 0) {
    if (resolver(state).resolve(args.food_id).status === 'archived') fail('archived_food', 'An archived food cannot be a favourite.');
    if (state.favorites.length >= 500) fail('invalid_state', 'There can be at most 500 favourites.');
    state.favorites.push({id: nextId(state, 'favorite'), food_id: args.food_id, added_at: ctx.virtual_now});
  } else if (!args.favorite && at >= 0) state.favorites.splice(at, 1);
  else if (at < 0) resolver(state).latest(args.food_id);       // not_found for an unknown food
  log(ctx, 'morselog.favorite_set', {food_id: args.food_id, favorite: args.favorite});
  return {food_id: args.food_id, favorite: args.favorite, favorites: state.favorites.length};
}

function validate(state, helpers) {
  const {bad, within, resolver: r} = helpers;
  recipes.validate(state, helpers);
  const names = new Set(), starred = new Set(), convert = i => units.toGrams(r.resolve(i.food.id, i.food.version), i.amount, i.unit);
  for (const m of state.saved_meals) {
    for (const i of m.items) within('Saved meal ' + m.id, () => convert(i));
    if (m.status === 'active' && names.has(fold(m.name))) bad('Two active saved meals share a name (case-insensitive).');
    if (m.status === 'active') names.add(fold(m.name));
  }
  for (const x of state.repeat_items) {
    within('Repeating item ' + x.id, () => convert(x));
    if (!isDate(x.from) || (x.to !== null && (!isDate(x.to) || x.to < x.from))) bad('Repeating item ' + x.id + ' has invalid dates.');
    if (new Set(x.weekdays).size !== x.weekdays.length) bad('Repeating item ' + x.id + ' names a weekday twice.');
  }
  for (const f of state.favorites) {
    within('Favourite ' + f.id, () => r.latest(f.food_id));
    if (starred.has(f.food_id)) bad('Food ' + f.food_id + ' is a favourite twice.');
    starred.add(f.food_id);
  }
}

module.exports = {
  reads: {'recipes.list': recipes.list, 'recipes.get': recipes.get, 'foods.totals': foodsTotals, 'recipes.preview': recipes.preview, 'recipes.import': importText, 'meals.list': mealsList,
    'meals.get': (ctx, state, args) => mealView(state, findMeal(state, args.meal_id)), 'repeats.list': repeatsList, 'foods.suggest': suggest, 'foods.rank': rank},
  writes: {'recipes.create': recipes.create, 'recipes.update': recipes.update, 'recipes.archive': recipes.archive, 'recipes.restore': recipes.restore, 'meals.save': mealsSave, 'meals.update': mealsUpdate,
    'meals.archive': mealsArchive, 'meals.restore': mealsRestore, 'meals.log': mealsLog, 'repeats.save': repeatsSave, 'repeats.stop': repeatsStop, 'repeats.log': repeatsLog, 'favorites.set': favoritesSet},
  events: {}, validate, repeatsDue
};
