'use strict';
// Foods: one resolver for catalog foods (fdc-*), custom foods (cf-*) and recipes (rcp-*), custom-food
// writes (each edit is a new immutable version), and search. Recipe writes are in src/recipes.cjs.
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
    id: record.id, version: v, latest_version: record.versions.length, kind: 'custom', per: 'g', name: ver.name, category: ver.category,
    status: record.status, nutrients: ver.nutrients, portions: ver.portions,
    serving: {label: ver.serving.label, grams: ver.serving.grams, amount: 1, unit: ver.serving.label},
    created_at: ver.created_at, note: null, source: null, corrections: [],
    versions: record.versions.map(x => ({version: x.version, name: x.name, created_at: x.created_at, note: null}))
  };
}

// Recipe nutrition = the sum over its pinned ingredient versions. A nutrient is reported for the recipe only
// when every ingredient reports it (never a partial sum presented as complete); `missing` counts the gaps. A recipe needs
// its total weight, so a food without one cannot be in it.
const NO_RECIPE_WEIGHT = 'This food has no published weight, so a recipe cannot use it.';
function recipeVersion(record, v, resolve) {
  const ver = record.versions.find(x => x.version === v);
  if (!ver) fail('not_found', 'This recipe has no such version.');
  const parts = ver.ingredients.map(i => {
    const food = resolve(i.food.id, i.food.version);
    if (!units.hasWeight(food)) fail('no_conversion', NO_RECIPE_WEIGHT);
    return {ingredient: i, food, ...units.measure(food, i.amount, i.unit)};
  });
  const total = parts.reduce((s, p) => s + p.grams, 0), per100 = {}, missing = {}, perServing = {};
  for (const n of nutrients.registry()) {
    const lacking = parts.filter(p => p.food.nutrients[n.id] === undefined).length;
    missing[n.id] = lacking;
    if (lacking) { perServing[n.id] = null; continue; }
    const sum = parts.reduce((s, p) => s + p.factor * p.food.nutrients[n.id], 0);
    per100[n.id] = store(sum / total * 100);
    perServing[n.id] = round(sum / ver.servings);
  }
  const servingGrams = total / ver.servings, label = ver.serving_name || 'serving';
  return {
    id: record.id, version: v, latest_version: record.versions.length, kind: 'recipe', per: 'g', name: ver.name, category: null,
    status: record.status, nutrients: per100, portions: [{label, grams: store(servingGrams)}, ...(ver.sizes || [])],
    serving: {label, grams: round(servingGrams), amount: 1, unit: label}, created_at: ver.created_at,
    note: null, source: null, corrections: [], servings: ver.servings, total_grams: total, parts, per_serving: perServing,
    missing, recipe_note: ver.note || '',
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
  return {...summary(food), source_name: food.source_name ?? null, per: food.per, nutrients: values, missing, portions: food.portions.map(p => ({label: p.label, grams: round(p.grams)})),
    serving: servingView(food.serving), units: units.unitsFor(food), versions: food.versions.map(v => ({...v})),
    source: food.source ? {...food.source} : null, corrections: food.corrections.map(c => ({...c}))};
}
// One serving's part of a stored value; a food without a weight is stored per serving already (its serving has no grams).
const servingOf = (value, grams) => (value === undefined || grams === null ? value : value * grams / 100);
const perServing = (food, id) => servingOf(food.nutrients[id], food.serving.grams);
// The nutrient in a measured amount ({grams, factor}, see units.measure) of a resolved food version, or null when that
// version does not report it. A recipe reports a per-100 g value only when every ingredient does; otherwise this sums
// the ingredients that do report it (scaled to the amount) and is null only when none does, the way day totals treat
// missing values.
function nutrientIn(food, amount, id) {
  if (food.nutrients[id] !== undefined) return amount.factor * food.nutrients[id];
  if (food.kind !== 'recipe' || !(food.total_grams > 0)) return null;
  let sum = null;
  for (const p of food.parts) {
    const part = nutrientIn(p.food, p, id);
    if (part !== null) sum = (sum ?? 0) + part;
  }
  return sum === null ? null : sum * amount.grams / food.total_grams;
}
// Protein, carbs and fat in grams for an entry or ingredient amount, rounded like the totals.
const macrosIn = (food, amount) => Object.fromEntries(['protein', 'carbs', 'fat'].map(id => [id, round(nutrientIn(food, amount, id))]));

// ---- reads ------------------------------------------------------------------------------------
function get(state, args) {
  const r = resolver(state);
  return {food: foodView(r.resolve(args.food_id, args.version))};
}

// ---- search -----------------------------------------------------------------------------------
const fold = s => s.toLocaleLowerCase('en-US').trim();
const {searchText} = catalog;
// One form for the singular and the plural of a word, so both sides of a comparison agree ("berries", "berry").
const IRREGULAR = {leaves: 'leaf', loaves: 'loaf', halves: 'half'};
const singular = w => (Object.hasOwn(IRREGULAR, w) ? IRREGULAR[w] : w.length < 4 || /(ss|us)$/.test(w) ? w : /ies?$/.test(w) ? w.replace(/ies?$/, 'y')
  : /(ch|sh|ss|x|z|o)es$/.test(w) ? w.slice(0, -2) : w.endsWith('s') ? w.slice(0, -1) : w);
// The spellings a query word may have in a name.
const formsOf = w => [w, ...(w.length > 3 && w.endsWith('s') ? [w.slice(0, -1)] : []), ...(w.length > 4 && w.endsWith('es') ? [w.slice(0, -2)] : []),
  ...(w.length > 4 && w.endsWith('ies') ? [w.slice(0, -3) + 'y'] : []), ...(/[^aeiou]y$/.test(w) ? [w.slice(0, -1) + 'ies'] : [])];
const wordsOf = s => s.split(/[\s,()/&;:"]+/).filter(w => /[\p{L}\p{N}]/u.test(w));
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A query `q` is compared without case, accents, apostrophes and hyphens, and each of its words also in the singular
// ("eggs" finds "Egg, whole"). Names are ranked by tiers:
//   0  the name's first comma-separated segment is q or its simple plural or singular: "Apples, raw, with skin"
//   1  the name starts with q as a whole word: "Apple juice, canned"; or its first two segments are the query's words
//      in another order: "Yogurt, Greek, plain" for "greek yogurt". Of a branded food ("Brand, Product") the product
//      counts as well: "General Mills, Cheerios"
//   2  q is a whole word (or phrase) anywhere: "Pie, apple, prepared from recipe"; or its first two segments start with
//      one query word and hold them all: "Milk, reduced fat (2%)" for "2% milk"
//   3  anything else that matches: q is a substring, or every query word is a substring ("chicken breast" in
//      "Chicken, broilers or fryers, breast, ..."). A name without every word does not match (-1).
// "Whole word" means bounded by the ends of the name or by characters that are not letters or digits.
function matcher(query) {
  const q = searchText(query), words = wordsOf(q);
  if (!words.length) return () => 0;
  const tokens = words.map(formsOf), stems = words.map(singular);
  const last = q.lastIndexOf(' ') + 1, forms = new Set([q, q + 's', q + 'es', ...formsOf(q.slice(last)).map(f => q.slice(0, last) + f)]);
  const word = new RegExp('(?:^|[^\\p{L}\\p{N}])(?:' + [...forms].map(escape).join('|') + ')(?:$|[^\\p{L}\\p{N}])', 'u');
  const leads = text => { for (const f of forms) if (text.startsWith(f) && !/[\p{L}\p{N}]/u.test(text.charAt(f.length))) return true; return false; };
  return (n, branded) => {
    if (!tokens.every(any => any.some(t => n.includes(t)))) return -1;
    const phrase = word.test(n);
    if (!phrase && words.length === 1) return 3;
    const parts = n.split(',').map(x => x.trim());
    if (forms.has(parts[0])) return 0;
    if (leads(n) || (branded && parts.length > 1 && leads(parts.slice(1).join(', ')))) return 1;
    if (words.length > 1) {
      const lead = wordsOf(parts.slice(0, 2).join(' ')).map(singular);
      if (stems.includes(lead[0]) && stems.every(w => lead.includes(w))) return lead.length === stems.length ? 1 : 2;
    }
    return phrase ? 2 : 3;
  };
}
const compare = {lt: (a, b) => a < b, lte: (a, b) => a <= b, gt: (a, b) => a > b, gte: (a, b) => a >= b};
const KIND_ORDER = {custom: 0, recipe: 1, catalog: 2};
const collator = new Intl.Collator('en');
const byName = (a, b) => collator.compare(a.name, b.name);
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
// Most recently updated first; catalog foods (updated_at null) after every custom food and recipe.
const byRecent = (a, b) => (a.updated_at === b.updated_at ? 0 : a.updated_at === null ? 1 : b.updated_at === null ? -1 :
  Date.parse(b.updated_at) - Date.parse(a.updated_at));
const segments = name => name.split(',').length;
// Orders for `sort`. Everything found is one list: catalog foods, custom foods and recipes are ranked together by the
// same keys. Within a tier branded products come after the generic foods, and the kind (custom, then recipe, then
// catalog) only breaks a tie between equal names. With an empty query `relevance` lists by name (as `name` does).
const ORDERS = {
  relevance: (a, b) => a.tier - b.tier || (a.group === 'branded') - (b.group === 'branded') || a.segments - b.segments ||
    a.name.length - b.name.length || byName(a, b) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || byId(a, b),
  name: (a, b) => byName(a, b) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || byId(a, b),
  recent: (a, b) => byRecent(a, b) || byName(a, b) || byId(a, b)
};
// First and latest version times of a custom food or recipe record (catalog foods have neither).
const recency = record => record ? {created_at: record.versions[0].created_at,
  updated_at: record.versions[record.versions.length - 1].created_at} : {created_at: null, updated_at: null};

// Every active food a request covers: {id, kind, name, text, source_text, category, group, record, i}, where `i` is the
// position in the catalog index (undefined for custom foods and recipes). `text` is the name and `source_text` the source's
// own description, both as search compares them; the description says what a short name leaves out ("raw", "dry").
// `source` narrows `scope`: common (Foundation, SR Legacy and Survey foods that are not restaurant items), survey (the
// Survey set alone), branded, restaurant, custom, recipes or favorites. beverages and supplements cut across these: the
// drinks, and the powders, shakes and mixes people take as supplements, whoever added them.
function* pool(state, {scope = 'all', source, category}) {
  const only = source || {catalog: 'catalog', custom: 'custom', recipes: 'recipes'}[scope] || 'all';
  const wants = (...names) => names.includes(only), starred = only === 'favorites' ? new Set(state.favorites.map(f => f.food_id)) : null;
  if (!wants('custom', 'recipes')) {
    const ix = catalog.index();
    const fits = i => starred ? starred.has(ix.list[i].id) : wants('all', 'catalog') || (only === 'survey' ? ix.survey[i] : only === 'supplements' ? ix.supplements[i] : only === 'beverages' ? ix.list[i].category === 'beverages' : ix.group[i] === only);
    for (let i = 0; i < ix.list.length; i++) {
      if (!fits(i) || (category && ix.list[i].category !== category)) continue;
      yield {id: ix.list[i].id, kind: 'catalog', name: ix.list[i].name, text: ix.text[i], source_text: ix.source_text[i], category: ix.list[i].category, group: ix.group[i], record: null, i};
    }
  }
  const mine = function* (list, kind) {
    for (const f of list) {
      const v = f.versions[f.versions.length - 1], cat = v.category || null;
      if (f.status !== 'active' || (starred && !starred.has(f.id)) || (category && cat !== category) ||
        (only === 'beverages' && cat !== 'beverages') || (only === 'supplements' && !catalog.isSupplement(v.name))) continue;
      const text = searchText(v.name);
      yield {id: f.id, kind, name: v.name, text, source_text: text, category: cat, group: kind, record: f};
    }
  };
  if (wants('all', 'custom', 'favorites', 'beverages', 'supplements')) yield* mine(state.custom_foods, 'custom');
  if (wants('all', 'recipes', 'favorites', 'beverages', 'supplements')) yield* mine(state.recipes, 'recipe');
}
// value(candidate, nutrient) -> amount per 100 g or undefined; catalog foods are read from the catalog's table, everything else is resolved.
function valueReader(r, state) {
  const corrected = new Set(state.catalog_corrections.map(c => c.food_id));
  return (c, nutrient) => {
    if (c.i === undefined || corrected.has(c.id)) return r.resolve(c.id).nutrients[nutrient];
    return catalog.valueAt(c.i, nutrient);
  };
}
// The weight of a candidate's serving in grams, or null when none is published.
function servingGrams(r, c) {
  if (c.i === undefined) return r.resolve(c.id).serving.grams;
  const grams = catalog.index().serving[c.i];
  return Number.isNaN(grams) ? null : grams;
}
function passes(filters, r, value) {
  return c => filters.every(f => {
    const v = value(c, f.nutrient), grams = servingGrams(r, c);
    if (v === undefined || (f.per === '100g' && grams === null)) return false;      // nothing is known per 100 g without a weight
    return compare[f.op](round(f.per === '100g' ? v : servingOf(v, grams)), f.value);
  });
}
// One row of a search result, a ranking or a suggestion.
function itemView(r, c, starred) {
  const food = r.resolve(c.id);
  return {id: food.id, version: food.version, kind: food.kind, name: food.name, source_name: food.source_name ?? null, category: food.category, source_group: c.group,
    per: food.per, favorite: starred.has(food.id), serving: servingView(food.serving),
    energy_per_serving: round(perServing(food, 'energy')), energy_per_100g: units.hasWeight(food) ? round(food.nutrients.energy) : null, ...recency(c.record),
    source: food.source ? {...food.source} : null};
}
const starredIds = state => new Set(state.favorites.map(f => f.food_id));

function search(state, args) {
  if (args.source && args.scope && args.scope !== 'all') fail('invalid_arguments', 'Give scope or source, not both.');
  if (args.category) checkCategory(args.category);
  const r = resolver(state), query = args.query || '', rank = matcher(query), empty = !wordsOf(searchText(query)).length;
  const own = ['custom', 'recipes'].includes(args.source || args.scope);
  const sort = args.sort || (empty && own ? 'recent' : 'relevance'), ok = passes(args.filters || [], r, valueReader(r, state)), matches = [];
  for (const c of pool(state, args)) {
    const tier = rank(c.text, c.group === 'branded');
    if (tier >= 0 && ok(c)) matches.push({...c, tier, segments: segments(c.name), ...recency(c.record)});
  }
  // Favourites with no query keep the order they were added in, the latest first.
  if (args.source === 'favorites' && empty && !args.sort) {
    const added = new Map(state.favorites.map((f, i) => [f.food_id, i]));
    matches.sort((a, b) => added.get(b.id) - added.get(a.id));
  } else matches.sort(sort === 'relevance' && empty ? ORDERS.name : ORDERS[sort]);
  const starred = starredIds(state);
  return {items: matches.slice(0, args.limit || 20).map(c => itemView(r, c, starred)), total: matches.length};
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
// What a serving holds cannot weigh more than the serving itself. A label rounds each value, so 5% and 1 g more are allowed.
const WEIGHED = ['fat', 'carbs', 'protein', 'alcohol', 'water'];
function checkWeights(values, grams) {
  const given = WEIGHED.filter(id => values[id] > 0), sum = given.reduce((a, id) => a + values[id], 0), write = x => Number(x.toFixed(1)).toLocaleString('en-US');
  if (!(sum > grams * 1.05 + 1)) return;
  const names = given.map((id, i) => (i ? id : id[0].toUpperCase() + id.slice(1))), last = names.pop();
  fail('implausible_value', (names.length ? names.join(', ') + ' and ' + last + ' add up to ' : last + ' is ') + write(sum) + ' g, more than the ' + write(grams) + ' g a serving weighs. Check these values and the serving weight.');
}
// Per-serving input -> per-100 g storage.
function per100(values, grams) {
  const out = {};
  for (const n of nutrients.registry()) if (values[n.id] !== undefined) out[n.id] = store(values[n.id] * 100 / grams);
  return out;
}

function createCustom(ctx, state, args) {
  const name = args.name.trim();
  checkName(state, name); checkCategory(args.category); checkServing(args.serving); checkWeights(args.nutrients, args.serving.grams);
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
  if (args.nutrients) checkWeights(args.nutrients, serving.grams);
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

module.exports = {resolver, foodView, summary, servingView, macrosIn, nutrientIn, get, search, pool, valueReader, servingGrams, servingOf, passes, matcher, NO_RECIPE_WEIGHT,
  itemView, starredIds, recency, byRecency: ORDERS.recent, latestOf, checkCategory, createCustom, updateCustom, archiveCustom, fold,
  singular, wordsOf};
