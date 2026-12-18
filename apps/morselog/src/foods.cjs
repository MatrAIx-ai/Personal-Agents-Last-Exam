'use strict';
// Foods: one resolver for catalog foods (fdc-*), custom foods (cf-*) and recipes (rcp-*), custom-food
// writes (each edit is a new immutable version), read-only recipes, and search.
const data = require('./data.cjs');
const catalog = require('./catalog.cjs');
const nutrients = require('./nutrients.cjs');
const units = require('./units.cjs');
const {fail, nextId, round, store, log} = require('./common.cjs');

// ---- resolver ---------------------------------------------------------------------------------
// Built per call. Resolved versions are memoized, so a 92-day range or a full seed check resolves each
// pinned food version once. Resolved objects are shared: callers must not mutate them.
function resolver(state) {
  const memo = new Map(), busy = new Set();
  let customs, recipes, corrections;
  const custom = id => (customs ||= new Map(state.custom_foods.map(f => [f.id, f]))).get(id);
  const recipe = id => (recipes ||= new Map(state.recipes.map(r => [r.id, r]))).get(id);
  const correctionIndex = () => (corrections ||= catalog.correctionIndex(state));

  function kind(id) {
    if (catalog.isCatalogId(id)) return 'catalog';
    if (custom(id)) return 'custom';
    if (recipe(id)) return 'recipe';
    return null;
  }
  function latest(id) {
    const k = kind(id);
    if (k === 'catalog') return 1 + (correctionIndex().get(id) || []).length;
    if (k === 'custom') return custom(id).versions.length;
    if (k === 'recipe') return recipe(id).versions.length;
    fail('not_found', 'No food, custom food or recipe has this ID.');
  }
  // resolve(id, version?) -> {id, version, latest_version, kind, name, category, status, nutrients (per 100 g),
  //   portions, serving, created_at, note, ...}
  function resolve(id, version) {
    const v = version === undefined ? latest(id) : version, key = id + '@' + v;
    if (memo.has(key)) return memo.get(key);
    const k = kind(id);
    let food;
    if (k === 'catalog') food = catalog.catalogVersion(correctionIndex(), id, v);
    else if (k === 'custom') food = customVersion(custom(id), v);
    else if (k === 'recipe') {
      if (busy.has(key)) fail('recipe_cycle', 'A recipe cannot contain itself.');
      busy.add(key);
      try { food = recipeVersion(recipe(id), v, resolve); } finally { busy.delete(key); }
    } else fail('not_found', 'No food, custom food or recipe has this ID.');
    memo.set(key, food);
    return food;
  }
  return {resolve, kind, latest, custom, recipe};
}

function customVersion(record, v) {
  const ver = record.versions.find(x => x.version === v);
  if (!ver) fail('not_found', 'This custom food has no such version.');
  return {
    id: record.id, version: v, latest_version: record.versions.length, kind: 'custom', name: ver.name, category: ver.category,
    status: record.status, nutrients: ver.nutrients, portions: ver.portions,
    serving: {label: ver.serving.label, grams: ver.serving.grams, amount: 1, unit: ver.serving.label},
    created_at: ver.created_at, note: null, source: null, corrections: [],
    versions: record.versions.map(x => ({version: x.version, name: x.name, created_at: x.created_at, note: null}))
  };
}

// Recipe nutrition = the sum over its pinned ingredient versions. A nutrient is reported for the recipe only
// when every ingredient reports it (never a partial sum presented as complete); `missing` counts the gaps.
function recipeVersion(record, v, resolve) {
  const ver = record.versions.find(x => x.version === v);
  if (!ver) fail('not_found', 'This recipe has no such version.');
  const parts = ver.ingredients.map(i => {
    const food = resolve(i.food.id, i.food.version);
    return {ingredient: i, food, grams: units.toGrams(food, i.amount, i.unit)};
  });
  const total = parts.reduce((s, p) => s + p.grams, 0), per100 = {}, missing = {}, perServing = {};
  for (const n of nutrients.registry()) {
    const lacking = parts.filter(p => p.food.nutrients[n.id] === undefined).length;
    missing[n.id] = lacking;
    if (lacking) { perServing[n.id] = null; continue; }
    const sum = parts.reduce((s, p) => s + p.grams / 100 * p.food.nutrients[n.id], 0);
    per100[n.id] = store(sum / total * 100);
    perServing[n.id] = round(sum / ver.servings);
  }
  const servingGrams = total / ver.servings;
  return {
    id: record.id, version: v, latest_version: record.versions.length, kind: 'recipe', name: ver.name, category: null,
    status: record.status, nutrients: per100, portions: [{label: 'serving', grams: store(servingGrams)}],
    serving: {label: 'serving', grams: round(servingGrams), amount: 1, unit: 'serving'}, created_at: ver.created_at,
    note: null, source: null, corrections: [], servings: ver.servings, total_grams: total, parts, per_serving: perServing,
    missing,
    versions: record.versions.map(x => ({version: x.version, name: x.name, created_at: x.created_at, note: null}))
  };
}

// ---- views ------------------------------------------------------------------------------------
const summary = food => ({id: food.id, version: food.version, latest_version: food.latest_version, kind: food.kind,
  name: food.name, category: food.category, status: food.status});
const servingView = s => ({label: s.label, grams: round(s.grams), amount: s.amount, unit: s.unit});
function foodView(food) {
  const values = {}, missing = [];
  for (const n of nutrients.registry()) {
    if (food.nutrients[n.id] === undefined) missing.push(n.id);
    else values[n.id] = round(food.nutrients[n.id]);
  }
  return {...summary(food), nutrients: values, missing, portions: food.portions.map(p => ({label: p.label, grams: round(p.grams)})),
    serving: servingView(food.serving), units: units.unitsFor(food), versions: food.versions.map(v => ({...v})),
    source: food.source ? {...food.source} : null, corrections: food.corrections.map(c => ({...c}))};
}
const perServing = (food, id) => food.nutrients[id] === undefined ? undefined : food.nutrients[id] * food.serving.grams / 100;

// ---- reads ------------------------------------------------------------------------------------
function get(state, args) {
  const r = resolver(state);
  return {food: foodView(r.resolve(args.food_id, args.version))};
}

const fold = s => s.toLocaleLowerCase('en-US').trim();
const tokensOf = s => fold(s).split(/[\s,()/]+/).filter(Boolean);
// 0 exact name, 1 name starts with the query, 2 every token starts a word, 3 every token is a substring.
function matchRank(name, query, tokens) {
  if (!tokens.length) return 0;
  const n = fold(name);
  if (!tokens.every(t => n.includes(t))) return -1;
  if (n === fold(query)) return 0;
  if (n.startsWith(fold(query))) return 1;
  const words = tokensOf(name);
  return tokens.every(t => words.some(w => w.startsWith(t))) ? 2 : 3;
}
const compare = {lt: (a, b) => a < b, lte: (a, b) => a <= b, gt: (a, b) => a > b, gte: (a, b) => a >= b};
const KIND_ORDER = {custom: 0, recipe: 1, catalog: 2};

function search(state, args) {
  const r = resolver(state), query = args.query || '', tokens = tokensOf(query), scope = args.scope || 'all';
  const filters = args.filters || [], limit = args.limit || 20, candidates = [];
  if (scope === 'all' || scope === 'catalog') for (const f of data.get().foodList) candidates.push({id: f.id, name: f.name});
  if (scope === 'all' || scope === 'custom') for (const f of state.custom_foods) {
    if (f.status === 'active') candidates.push({id: f.id, name: f.versions[f.versions.length - 1].name});
  }
  if (scope === 'all' || scope === 'recipes') for (const f of state.recipes) {
    if (f.status === 'active') candidates.push({id: f.id, name: f.versions[f.versions.length - 1].name});
  }
  const matches = [];
  for (const c of candidates) {
    const rank = matchRank(c.name, query, tokens);
    if (rank < 0) continue;
    const food = r.resolve(c.id);
    const ok = filters.every(f => {
      const value = f.per === '100g' ? food.nutrients[f.nutrient] : perServing(food, f.nutrient);
      return value !== undefined && compare[f.op](round(value), f.value);
    });
    if (ok) matches.push({rank, food});
  }
  matches.sort((a, b) => a.rank - b.rank || a.food.name.localeCompare(b.food.name, 'en') ||
    KIND_ORDER[a.food.kind] - KIND_ORDER[b.food.kind] || (a.food.id < b.food.id ? -1 : 1));
  const items = matches.slice(0, limit).map(({food}) => ({id: food.id, version: food.version, kind: food.kind, name: food.name,
    category: food.category, serving: servingView(food.serving), energy_per_serving: round(perServing(food, 'energy')),
    energy_per_100g: round(food.nutrients.energy)}));
  return {items, total: matches.length};
}

function recipeRow(food, record) {
  return {id: food.id, version: food.version, name: food.name, status: food.status, servings: food.servings,
    ingredient_count: food.parts.length, serving: servingView(food.serving), energy_per_serving: food.per_serving.energy,
    created_at: record.versions[0].created_at, updated_at: record.versions[record.versions.length - 1].created_at};
}
function recipesList(state, args) {
  const r = resolver(state);
  const rows = state.recipes.filter(x => args.include_archived || x.status === 'active').map(x => recipeRow(r.resolve(x.id), x));
  rows.sort((a, b) => a.name.localeCompare(b.name, 'en') || (a.id < b.id ? -1 : 1));
  return {recipes: rows};
}
function recipesGet(state, args) {
  const r = resolver(state);
  if (!r.recipe(args.recipe_id)) fail('not_found', 'No recipe has this ID.');
  const food = r.resolve(args.recipe_id, args.version);
  return {recipe: {id: food.id, version: food.version, latest_version: food.latest_version, status: food.status, name: food.name,
    servings: food.servings, created_at: food.created_at,
    ingredients: food.parts.map(p => ({food: summary(p.food), amount: p.ingredient.amount, unit: p.ingredient.unit,
      grams: round(p.grams), energy: p.food.nutrients.energy === undefined ? null : round(p.grams / 100 * p.food.nutrients.energy)})),
    total_grams: round(food.total_grams), serving: servingView(food.serving), per_serving: food.per_serving,
    missing: food.missing, versions: food.versions.map(v => ({version: v.version, name: v.name,
      servings: r.recipe(args.recipe_id).versions[v.version - 1].servings, created_at: v.created_at}))}};
}

// ---- custom-food writes -------------------------------------------------------------------------
const latestOf = record => record.versions[record.versions.length - 1];
function findCustom(state, id) {
  const record = state.custom_foods.find(f => f.id === id);
  if (!record) fail('not_found', 'No custom food has this ID.');
  return record;
}
function checkCategory(category) {
  if (!data.get().categories.has(category)) fail('invalid_arguments', 'Unknown food category.');
}
function checkName(state, name, exceptId) {
  const key = fold(name);
  if (!key) fail('invalid_arguments', 'The name cannot be blank.');
  if (state.custom_foods.some(f => f.id !== exceptId && f.status === 'active' && fold(latestOf(f).name) === key)) {
    fail('duplicate_name', 'An active custom food already has this name.');
  }
}
function checkServing(serving) {
  if (!(serving.grams > 0) || serving.grams > units.MAX_AMOUNT) fail('invalid_amount', 'A serving must weigh more than 0 g and at most 10000 g.');
  if (units.isMassUnit(serving.label) || !serving.label.trim()) fail('invalid_arguments', 'The serving label cannot be blank or a mass unit.');
}
// Per-serving input -> per-100 g storage.
function per100(values, grams) {
  const out = {};
  for (const n of nutrients.registry()) if (values[n.id] !== undefined) out[n.id] = store(values[n.id] * 100 / grams);
  return out;
}

function createCustom(ctx, state, args) {
  const name = args.name.trim();
  checkName(state, name); checkCategory(args.category); checkServing(args.serving);
  const serving = {label: args.serving.label, grams: args.serving.grams};
  const record = {id: nextId(state, 'custom_food'), status: 'active', versions: [{version: 1, name, category: args.category,
    nutrients: per100(args.nutrients, serving.grams), portions: [serving], serving, created_at: ctx.virtual_now}]};
  state.custom_foods.push(record);
  log(ctx, 'morselog.custom_food_created', {record_id: record.id});
  return {food: foodView(resolver(state).resolve(record.id))};
}

function updateCustom(ctx, state, args) {
  const record = findCustom(state, args.food_id);
  if (record.status === 'archived') fail('archived_food', 'An archived custom food cannot be changed.');
  const changes = ['name', 'category', 'serving', 'nutrients'].filter(k => args[k] !== undefined);
  if (!changes.length) fail('invalid_arguments', 'Give at least one of name, category, serving or nutrients.');
  const prev = latestOf(record), name = args.name === undefined ? prev.name : args.name.trim();
  if (args.name !== undefined) checkName(state, name, record.id);
  if (args.category !== undefined) checkCategory(args.category);
  let serving = prev.serving, portions = prev.portions;
  if (args.serving) {
    checkServing(args.serving);
    serving = {label: args.serving.label, grams: args.serving.grams};
    // The new serving replaces the old serving portion; other portions stay.
    portions = [...prev.portions.filter(p => p.label !== prev.serving.label && p.label !== serving.label), serving];
  }
  const values = args.nutrients ? per100(args.nutrients, serving.grams) : prev.nutrients;
  record.versions.push({version: prev.version + 1, name, category: args.category || prev.category, nutrients: values,
    portions, serving, created_at: ctx.virtual_now});
  log(ctx, 'morselog.custom_food_versioned', {record_id: record.id, version: prev.version + 1, changed_fields: changes});
  return {food: foodView(resolver(state).resolve(record.id))};
}

function archiveCustom(ctx, state, args) {
  const record = findCustom(state, args.food_id);
  if (record.status === 'archived') fail('archived_food', 'This custom food is already archived.');
  record.status = 'archived';
  log(ctx, 'morselog.custom_food_archived', {record_id: record.id});
  return {food: foodView(resolver(state).resolve(record.id))};
}

module.exports = {resolver, foodView, summary, servingView, get, search, recipesList, recipesGet, createCustom, updateCustom,
  archiveCustom, fold};
