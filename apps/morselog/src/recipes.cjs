'use strict';
// Recipes: list and read, and the writes. Each edit is a new immutable version that pins its ingredient versions, so a
// later change of a food or a recipe never alters another recipe or a logged day.
const foods = require('./foods.cjs');
const units = require('./units.cjs');
const {fail, nextId, round, log} = require('./common.cjs');
const {resolver, summary, servingView, latestOf, fold} = foods;

const MIN_SERVINGS = 0.1, MAX_SERVINGS = 1000;      // a serving is at most ten times the whole recipe, or it is no serving

// ---- items: a food with an amount (recipe ingredients, saved meals, foods.totals) ----
// {food_id, food_version?, amount, unit} -> the stored {food: {id, version}, amount, unit}. An archived food is refused,
// unless `held` (a set of food ids) already has it: a list may keep what it holds.
function storeItems(r, items, held = new Set()) {
  return items.map(i => {
    const food = r.resolve(i.food_id, i.food_version);
    if (food.status === 'archived' && !held.has(food.id)) fail('archived_food', 'This food is archived and cannot be added: ' + food.id + '.');
    units.toGrams(food, i.amount, i.unit);
    return {food: {id: food.id, version: food.version}, amount: i.amount, unit: i.unit};
  });
}
function itemView(r, i) {
  const food = r.resolve(i.food.id, i.food.version), held = units.measure(food, i.amount, i.unit), energy = foods.nutrientIn(food, held, 'energy');
  return {food: summary(food), amount: i.amount, unit: i.unit, grams: round(held.grams), energy: round(energy),
    portions: food.portions.map(p => ({label: p.label, grams: round(p.grams)}))};
}
// [{food, grams, factor}]: each item's food version, its weight (null when none is published) and how many times the food's
// stored values it holds.
const measured = (r, items) => items.map(i => {
  const food = r.resolve(i.food.id, i.food.version);
  return {food, ...units.measure(food, i.amount, i.unit)};
});

// ---- reads ----
function row(food, record) {
  return {id: food.id, version: food.version, name: food.name, status: food.status, servings: food.servings,
    ingredient_count: food.parts.length, serving: servingView(food.serving), energy_per_serving: food.per_serving.energy, tags: [...food.tags], ...foods.recency(record)};
}
// Most recently updated first (the latest version's created_at), then name, then id.
function list(ctx, state, args) {
  const r = resolver(state);
  const rows = state.recipes.filter(x => args.include_archived || x.status === 'active').map(x => row(r.resolve(x.id), x));
  rows.sort(foods.byRecency);
  return {recipes: rows};
}
function view(state, id, version) {
  const r = resolver(state), record = r.recipe(id);
  if (!record) fail('not_found', 'No recipe has this ID.');
  const food = r.resolve(id, version), reported = {};
  for (const n of Object.keys(food.missing)) {
    const sum = foods.nutrientIn(food, {grams: food.total_grams, factor: food.total_grams / 100}, n);
    reported[n] = sum === null ? null : round(sum / food.servings);
  }
  return {id: food.id, version: food.version, latest_version: food.latest_version, status: food.status, name: food.name, servings: food.servings,
    note: food.recipe_note, created_at: food.created_at, ingredients: food.parts.map(p => itemView(r, p.ingredient)), total_grams: round(food.total_grams), raw_grams: round(food.raw_grams), cooked_grams: food.cooked_grams === null ? null : round(food.cooked_grams), tags: [...food.tags],
    serving: servingView(food.serving), sizes: food.portions.slice(1).map(p => ({...p})), per_serving: food.per_serving, reported, missing: food.missing,
    versions: record.versions.map(v => ({version: v.version, name: v.name, servings: v.servings, created_at: v.created_at}))};
}
const get = (ctx, state, args) => ({recipe: view(state, args.recipe_id, args.version)});

// ---- writes ----
function checkName(state, name, exceptId) {
  if (!fold(name)) fail('invalid_arguments', 'The name cannot be blank.');
  if (state.recipes.some(x => x.id !== exceptId && x.status === 'active' && fold(latestOf(x).name) === fold(name))) {
    fail('duplicate_name', 'An active recipe already has this name.');
  }
}
function checkServings(n) {
  if (!(n >= MIN_SERVINGS && n <= MAX_SERVINGS)) fail('invalid_amount', 'A recipe makes at least 0.1 and at most 1,000 servings.');
}
// The ingredients of a recipe: like any list of foods, but each needs a weight.
function storeIngredients(r, items, held) {
  const list = storeItems(r, items, held);
  if (list.some(i => !units.hasWeight(r.resolve(i.food.id, i.food.version)))) fail('no_conversion', foods.NO_RECIPE_WEIGHT);
  return list;
}
// Whether recipe `id` is reached from these stored items through the recipes they pin.
function reaches(state, items, id, seen = new Set()) {
  return items.some(i => {
    if (i.food.id === id) return true;
    const record = state.recipes.find(x => x.id === i.food.id), key = i.food.id + '@' + i.food.version;
    if (!record || seen.has(key)) return false;
    seen.add(key);
    return reaches(state, record.versions[i.food.version - 1].ingredients, id, seen);
  });
}
// Other serving sizes than the recipe's own serving: a name each, and a weight.
function checkSizes(list, serving) {
  const names = new Set([fold(serving)]);
  return list.map(({label, grams}) => {
    const name = label.trim();
    if (!name || units.isMassUnit(name)) fail('invalid_arguments', 'A serving size needs a name that is not a mass unit.');
    if (names.has(fold(name))) fail('invalid_arguments', 'Two serving sizes of a recipe cannot share a name.');
    if (!(grams > 0) || grams > units.MAX_AMOUNT) fail('invalid_amount', 'A serving size must weigh more than 0 g and at most 10000 g.');
    names.add(fold(name));
    return {label: name, grams};
  });
}
// The words a person files a recipe under: trimmed, each once regardless of case.
function checkTags(list) {
  const seen = new Set(), out = [];
  for (const t of list) {
    const tag = t.trim();
    if (!tag) fail('invalid_arguments', 'A tag cannot be blank.');
    if (!seen.has(fold(tag))) { seen.add(fold(tag)); out.push(tag); }
  }
  return out;
}
const MOST_COOKED = 100000;
function checkCooked(grams) {
  if (!(grams > 0 && grams <= MOST_COOKED)) fail('invalid_amount', 'The cooked dish must weigh more than 0 g and at most 100,000 g.');
}
// serving_name, sizes, note, cooked_grams and tags are stored only when given ("serving", nothing else otherwise).
function version(ctx, number, {name, servings, serving_name, sizes, note, cooked_grams, tags, ingredients}) {
  if (cooked_grams !== undefined && cooked_grams !== null) checkCooked(cooked_grams);
  const words = checkTags(tags || []);
  const label = (serving_name || '').trim();
  if (units.isMassUnit(label)) fail('invalid_arguments', 'A serving cannot be named after a mass unit.');
  const others = checkSizes(sizes || [], label || 'serving');
  return {version: number, name: name.trim(), servings, ingredients, created_at: ctx.virtual_now,
    ...(label && label !== 'serving' ? {serving_name: label} : {}), ...(others.length ? {sizes: others} : {}), ...(note && note.trim() ? {note} : {}),
    ...(cooked_grams ? {cooked_grams} : {}), ...(words.length ? {tags: words} : {})};
}
function create(ctx, state, args) {
  checkName(state, args.name); checkServings(args.servings);
  const ingredients = storeIngredients(resolver(state), args.ingredients), v = version(ctx, 1, {...args, ingredients});
  const record = {id: nextId(state, 'recipe'), status: 'active', versions: [v]};
  state.recipes.push(record);
  log(ctx, 'morselog.recipe_created', {record_id: record.id, ingredients: ingredients.length});
  return {recipe: view(state, record.id)};
}
function find(state, id) {
  const record = state.recipes.find(x => x.id === id);
  if (!record) fail('not_found', 'No recipe has this ID.');
  return record;
}
function update(ctx, state, args) {
  const record = find(state, args.recipe_id), prev = latestOf(record);
  if (record.status === 'archived') fail('archived_food', 'An archived recipe cannot be changed.');
  const changes = ['name', 'servings', 'serving_name', 'sizes', 'note', 'cooked_grams', 'tags', 'ingredients'].filter(k => args[k] !== undefined);
  if (!changes.length) fail('invalid_arguments', 'Give at least one of name, servings, serving_name, sizes, note, cooked_grams, tags or ingredients.');
  if (args.name !== undefined) checkName(state, args.name, record.id);
  if (args.servings !== undefined) checkServings(args.servings);
  const ingredients = args.ingredients ? storeIngredients(resolver(state), args.ingredients, new Set(prev.ingredients.map(i => i.food.id))) : prev.ingredients;
  if (args.ingredients && reaches(state, ingredients, record.id)) fail('recipe_cycle', 'A recipe cannot contain itself, directly or through another recipe.');
  // Other ingredients weigh something else once cooked, so the old cooked weight goes unless a new one comes with them.
  const {cooked_grams: _old, ...kept} = prev;
  record.versions.push(version(ctx, prev.version + 1, {...(args.ingredients ? kept : prev), ...args, ingredients}));
  log(ctx, 'morselog.recipe_versioned', {record_id: record.id, version: prev.version + 1, changed_fields: changes});
  return {recipe: view(state, record.id)};
}
function archive(ctx, state, args) {
  const record = find(state, args.recipe_id);
  if (record.status === 'archived') fail('archived_food', 'This recipe is already archived.');
  record.status = 'archived';
  log(ctx, 'morselog.recipe_archived', {record_id: record.id});
  return {recipe: view(state, record.id)};
}

function validate(state, {bad}) {
  const names = new Set();
  for (const x of state.recipes) {
    if (x.versions.some(v => reaches(state, v.ingredients, x.id))) bad('Recipe ' + x.id + ' contains itself.');
    if (x.versions.some(v => v.cooked_grams !== undefined && !(v.cooked_grams > 0 && v.cooked_grams <= MOST_COOKED))) bad('Recipe ' + x.id + ' has an impossible cooked weight.');
    if (x.status !== 'active') continue;
    const key = fold(latestOf(x).name);
    if (names.has(key)) bad('Two active recipes share a name (case-insensitive).');
    names.add(key);
  }
}

module.exports = {storeItems, itemView, measured, list, get, create, update, archive, validate};
