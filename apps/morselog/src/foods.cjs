'use strict';
// Foods: one resolver for catalog foods (fdc-*), custom foods (cf-*) and recipes (rcp-*), custom-food
// writes (each edit is a new immutable version), and search. Recipe writes are in src/recipes.cjs.
const data = require('./data.cjs');
const catalog = require('./catalog.cjs');
const nutrients = require('./nutrients.cjs');
const units = require('./units.cjs');
const {fail, nextId, round, store, log, checkTags} = require('./common.cjs');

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
    fail('not_found', 'There is no such food, custom food or recipe.');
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
    } else fail('not_found', 'There is no such food, custom food or recipe.');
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
    created_at: ver.created_at, note: null, source: null, corrections: [], tags: ver.tags || [],
    versions: record.versions.map(x => ({version: x.version, name: x.name, created_at: x.created_at, note: null}))
  };
}

// Recipe nutrition = what its pinned ingredient versions report, added up the way a day adds up its foods: a nutrient is
// unknown only when no ingredient reports it. `missing` counts the ingredients that lack it, wholly or in part, and `gaps`
// holds their share, so whoever counts the recipe knows a lower bound when it sees one. A recipe needs its total weight, so a
// food without one cannot be in it.
//
// What becomes of measured ingredients [{food, grams, factor}], for a saved recipe as for one that is being written. The dish as
// eaten weighs `cooked_grams` when the recipe says so (water boiled away or taken up), else what went in, and only the water
// changes with it. So it cannot weigh less than its protein, carbs, fat and minerals, `solids`.
const SOLIDS = ['protein', 'carbs', 'fat', 'ash'];
function dishOf(parts, {servings, cooked_grams}) {
  const raw = parts.reduce((s, p) => s + p.grams, 0), total = cooked_grams ?? raw, sum = nutrients.sums(parts), per100 = {}, gaps = {}, per_serving = {};
  const solids = Math.min(raw, SOLIDS.reduce((a, id) => a + (sum.nutrients[id] ?? 0), 0));      // a label rounds, so the parts can weigh a little more than the food
  if (sum.nutrients.water !== null) sum.nutrients.water = Math.max(0, sum.nutrients.water + total - raw);
  for (const [id, value] of Object.entries(sum.nutrients)) {
    per_serving[id] = value === null ? null : round(value / servings);
    if (value === null) continue;
    per100[id] = store(value / total * 100);
    if (sum.missing[id]) gaps[id] = sum.gaps[id] / parts.length;
  }
  return {raw, total, solids, per100, per_serving, gaps, missing: sum.missing, lacking: sum.lacking};
}
const NO_RECIPE_WEIGHT = 'This food has no published weight, so a recipe cannot use it.';
function recipeVersion(record, v, resolve) {
  const ver = record.versions.find(x => x.version === v);
  if (!ver) fail('not_found', 'This recipe has no such version.');
  const parts = ver.ingredients.map(i => {
    const food = resolve(i.food.id, i.food.version);
    if (!units.hasWeight(food)) fail('no_conversion', NO_RECIPE_WEIGHT);
    return {ingredient: i, food, ...units.measure(food, i.amount, i.unit)};
  });
  const {raw, total, per100, per_serving: perServing, gaps, missing, lacking} = dishOf(parts, ver);
  const servingGrams = total / ver.servings, label = ver.serving_name || 'serving';
  return {
    id: record.id, version: v, latest_version: record.versions.length, kind: 'recipe', per: 'g', name: ver.name, category: null,
    status: record.status, nutrients: per100, portions: [{label, grams: store(servingGrams)}, ...(ver.sizes || [])],
    serving: {label, grams: round(servingGrams), amount: 1, unit: label}, created_at: ver.created_at,
    note: null, source: null, corrections: [], servings: ver.servings, total_grams: total, raw_grams: raw,
    cooked_grams: ver.cooked_grams ?? null, tags: ver.tags || [], parts, per_serving: perServing,
    missing, gaps, lacking, recipe_note: ver.note || '',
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
  return {...summary(food), source_name: food.source_name ?? null, tags: [...(food.tags || [])], per: food.per, nutrients: values, missing, portions: food.portions.map(p => ({label: p.label, grams: round(p.grams)})),
    partial: Object.fromEntries(Object.keys(food.gaps || {}).map(id => [id, food.missing[id]])), lacking: {...food.lacking}, ingredient_count: food.parts ? food.parts.length : null,
    serving: servingView(food.serving), units: units.unitsFor(food), versions: food.versions.map(v => ({...v})),
    source: food.source ? {...food.source} : null, corrections: food.corrections.map(c => ({...c}))};
}
// One serving's part of a stored value; a food without a weight is stored per serving already (its serving has no grams).
const servingOf = (value, grams) => (value === undefined || grams === null ? value : value * grams / 100);
const perServing = (food, id) => servingOf(food.nutrients[id], food.serving.grams);
// The nutrient in a measured amount ({grams, factor}, see units.measure) of a resolved food version, or null when that
// version does not report it.
const nutrientIn = (food, amount, id) => (food.nutrients[id] === undefined ? null : amount.factor * food.nutrients[id]);
// The foods an amount is made of, a recipe opened down to its ingredients: [{food, factor, share}]. `share` is the part of
// the foods of the recipe that each is, so the shares of one food add up to 1.
function leaves({food, factor}, share = 1) {
  if (food.kind !== 'recipe') return [{food, factor, share}];
  const scale = factor * 100 / food.total_grams;
  return food.parts.flatMap(p => leaves({food: p.food, factor: p.factor * scale}, share / food.parts.length));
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
// Two spellings or names of one word: a query with either finds both.
const SPELLINGS = new Map([['donut', 'doughnut'], ['donuts', 'doughnut'], ['doughnuts', 'donut'], ['doughnut', 'donut'], ['yoghurt', 'yogurt'], ['catsup', 'ketchup'], ['omelette', 'omelet'], ['chile', 'chili'], ['bbq', 'barbecue'], ['barbeque', 'barbecue'],
  ['mac', 'macaroni'], ['coke', 'cola'], ['cokes', 'cola'], ['young', 'yung'], ['ganoush', 'ghanouj'], ['ghanoush', 'ghanouj'], ['ganouj', 'ghanouj']]);
// Foods whose usual kind the catalog has only under a longer name.
const USUAL_KIND = new Map([['flour', 'wheat flour, white, all purpose'], ['pizza', 'pizza, cheese, fast food']]);
// What people call a food that the catalog holds only as a portion of another: USDA's raw tomatoes come by the cherry and by the plum tomato.
const KNOWN_AS = new Map(['cherry tomato', 'cherry tomatoes', 'plum tomato', 'plum tomatoes'].map(q => [q, 'tomatoes, raw']));
// A query `q` is compared without case, accents, apostrophes and hyphens, and each of its words also in the singular
// ("eggs" finds "Egg, whole"). Names are ranked by tiers:
//   0  the name's first comma-separated segment is q or its simple plural or singular: "Apple, fresh, with skin"
//   1  the first segment ends with q, so q is what the food is: "White rice" for "rice"; or the first two segments are the
//      query's words in another order: "Yogurt, Greek, plain" for "greek yogurt". Ranked together with 0, one word less plain:
//      for "peas", "Green peas, raw" comes before "Peas, sprouted"
//   2  the name starts with q as a whole word: "Apple juice, canned"; or its first two segments start with one query word and
//      hold them all: "Milk, 2% reduced fat" for "2% milk"
//   3  q is a whole word (or phrase) anywhere in the name: "Oatmeal, instant, with apple"
//   4  every query word is a word of the name or of the source's own description of the food: "chicken roasted" for "Chicken
//      breast, no skin, roasted", "bananas raw" for "Banana, fresh"
//   5  anything else that matches: a query word is a part of a word there ("raw" in "strawberry")
// Of a packaged or restaurant food ("Brand, Product") the product counts one tier later: "General Mills, Cheerios" is 1 for
// "cheerios". When the query begins with the brand ("taco bell taco", "panera soup" for Panera Bread), the words after it are
// looked for in the product, and a product without them is 5. A food without every word does not match (-1). "Whole word"
// means bounded by the ends of the name or by characters that are not letters or digits.
const TRADE = new Set(('bread subs sub grill italian southwest sandwich shop restaurant brewhouse steakhouse bagels bros pizza chicken kitchen deli company co foods farms farm brand brands signature famous inc cafe coffee creamery pit').split(' '));
function matcher(query) {
  const q = searchText(query), words = wordsOf(q), after = new Map();
  // How many of the query's first words are the brand's (its line of business may be left out), or 0.
  const brandWords = brand => {
    const b = wordsOf(brand);
    let k = 0;
    while (k < b.length && k < words.length && b[k] === words[k]) k++;
    return k && k < words.length && b.slice(k).every(w => TRADE.has(w)) ? k : 0;
  };
  if (!words.length) return () => 0;
  const tokens = words.map(w => [...formsOf(w), ...(SPELLINGS.has(w) ? [SPELLINGS.get(w)] : [])]), stems = words.map(singular), other = SPELLINGS.get(words[words.length - 1]);
  const last = q.lastIndexOf(' ') + 1, forms = new Set([q, q + 's', q + 'es', ...[...formsOf(q.slice(last)), ...(other ? [other, other + 's'] : [])].map(f => q.slice(0, last) + f)]);
  const word = new RegExp('(?:^|[^\\p{L}\\p{N}])(?:' + [...forms].map(escape).join('|') + ')(?:$|[^\\p{L}\\p{N}])', 'u');
  const each = tokens.map(any => new RegExp('(?:^|[^\\p{L}\\p{N}])(?:' + any.map(escape).join('|') + ')(?:$|[^\\p{L}\\p{N}])', 'u'));
  // For the quick first test: of the spellings of a word only those that hold no shorter one ("bananas" holds "banana").
  const parts = tokens.map(any => any.filter(t => !any.some(u => u !== t && t.includes(u)))), held = text => parts.every(any => any.some(t => text.includes(t)));
  const edge = c => !/[\p{L}\p{N}]/u.test(c);
  const leads = text => { for (const f of forms) if (text.startsWith(f) && edge(text.charAt(f.length))) return true; return false; };
  const ends = text => { for (const f of forms) if (text.endsWith(f) && edge(text.charAt(text.length - f.length - 1))) return true; return false; };
  // The tier the first segments give, or 9; a brand is not what the food is ("True Lemon"). A `product` is the part after the
  // brand: how many ("6 Nuggets") and what comes with it ("Caffe Latte with 2% Milk") do not change what it is.
  const distinct = new Set(stems).size === stems.length, uncooked = stems.includes('raw') || stems.includes('fresh');
  const place = (parts, brand, product) => {
    if (product) parts = [parts[0].replace(/^\d+ (?=[a-z])/, ''), ...parts.slice(1)];
    if (brand ? parts[0] === q : forms.has(parts[0])) return 0;      // a brand counts as typed: "chili" is not Chili's
    const what = parts[0].replace(/\s*\(.*$/, '').replace(product ? / (with|on) .*$/ : /$^/, '');
    if (!brand && !/ (with|and|in|on) /.test(what) && ends(what)) return 1;
    // "Potatoes, with skin, raw" is raw potatoes, and "Milk, fat free (skim)" skim milk: what is in parentheses is another word for it.
    const leadOf = list => wordsOf(list.slice(0, 2).join(' ')).map(singular), lead = words.length > 1 && distinct ? leadOf(uncooked ? parts.filter(x => x !== 'with skin') : parts) : [], all = lead.length && stems.every(w => lead.includes(w));
    const said = all && lead.length > stems.length && parts[1]?.includes('(') ? leadOf([parts[0], (/\(([^)]*)\)/.exec(parts[1]) || [])[1] || parts[1]]) : lead;
    if (all && stems.every(w => said.includes(w)) && new Set(said).size === new Set(stems).size) return 1;
    return (brand ? parts[0].startsWith(q) && edge(parts[0].charAt(q.length)) : leads(parts.join(', '))) || (all && stems.includes(lead[0])) ? 2 : 9;
  };
  return (n, branded, source = '', product = false) => {
    const named = held(n), other = source && source !== n ? source : '';
    if (!named && !(other && parts.every(any => any.some(t => n.includes(t) || other.includes(t))))) return -1;
    const phrase = named && word.test(n), rest = phrase ? 3 : each.every(re => re.test(n) || (other && re.test(other))) ? 4 : 5;
    if (!named || (!phrase && words.length === 1)) return rest;
    const names = n.split(',').map(x => x.trim()), k = branded && names.length > 1 ? brandWords(names[0]) : 0;
    if (k) {
      if (!after.has(k)) after.set(k, matcher(words.slice(k).join(' ')));
      const tier = after.get(k)(names.slice(1).join(', '), false, '', true);
      return tier < 0 ? 5 : tier;
    }
    return branded && names.length > 1 ? Math.min(place(names, true), place(names.slice(1), false, true) + 1, rest) : Math.min(place(names, false, product), rest);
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
// Orders for `sort`. Everything found is one list: catalog foods, custom foods and recipes are ranked together by the
// same keys. Tiers 0 and 1 count as one. Within a tier packaged products come after the other foods, a chain's items between them, and the plainest name
// is first; of two equally plain foods, the one of the lower tier, then the one that reports more nutrients. The kind (custom, then recipe, then catalog)
// only breaks a tie between equal names. With an empty query `relevance` lists by name (as `name` does).
const SHELF = {restaurant: 1, branded: 2}, NAMED = new Set(Object.keys(SHELF));      // groups whose names start with a brand
const ORDERS = {
  relevance: (a, b) => b.usual - a.usual || Math.max(a.tier, 1) - Math.max(b.tier, 1) || (SHELF[a.group] || 0) - (SHELF[b.group] || 0) || a.cost - b.cost || a.tier - b.tier || b.reported - a.reported ||
    a.name.length - b.name.length || byName(a, b) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || byId(a, b),
  name: (a, b) => byName(a, b) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || byId(a, b),
  name_desc: (a, b) => ORDERS.name(b, a),
  recent: (a, b) => byRecent(a, b) || byName(a, b) || byId(a, b)
};
// First and latest version times of a custom food or recipe record (catalog foods have neither).
const recency = record => record ? {created_at: record.versions[0].created_at,
  updated_at: record.versions[record.versions.length - 1].created_at} : {created_at: null, updated_at: null};

// Every active food a request covers: {id, kind, name, text, source_text, category, group, record, i}, where `i` is the
// position in the catalog index (undefined for custom foods and recipes). `text` is the name and `source_text` the source's
// own description, both as search compares them; the description says what a short name leaves out ("raw", "dry"). A custom
// food or recipe has its tags there, so a search for a tag finds what is filed under it.
// `source` narrows `scope`: common (Foundation, SR Legacy and Survey foods that are not restaurant items), survey (the
// Survey set alone), branded, restaurant, custom, recipes or favorites. beverages and supplements cut across these: the
// drinks, and the powders, shakes and mixes people take as supplements, whoever added them. With `rank` (text, group, source
// text -> tier, below 0 for no match) only the matches come, each with its `tier`; the others cost no object.
function* pool(state, {scope = 'all', source, category, include_archived = false}, rank = null) {
  const only = source || {catalog: 'catalog', custom: 'custom', recipes: 'recipes'}[scope] || 'all';
  const wants = (...names) => names.includes(only), starred = only === 'favorites' ? new Set(state.favorites.map(f => f.food_id)) : null;
  if (!wants('custom', 'recipes')) {
    const ix = catalog.index();
    const fits = i => starred ? starred.has(ix.list[i].id) : wants('all', 'catalog') || (only === 'survey' ? ix.survey[i] : only === 'supplements' ? ix.supplements[i] : only === 'beverages' ? ix.list[i].category === 'beverages' : ix.group[i] === only);
    for (let i = 0; i < ix.list.length; i++) {
      if (!fits(i) || (category && ix.list[i].category !== category)) continue;
      const tier = rank ? rank(ix.text[i], ix.group[i], ix.source_text[i]) : undefined;
      if (tier < 0) continue;
      yield {id: ix.list[i].id, kind: 'catalog', name: ix.list[i].name, text: ix.text[i], source_text: ix.source_text[i], category: ix.list[i].category, group: ix.group[i], record: null, i, tier};
    }
  }
  const mine = function* (list, kind) {
    for (const f of list) {
      const v = f.versions[f.versions.length - 1], cat = v.category || null;
      if ((f.status !== 'active' && !include_archived) || (starred && !starred.has(f.id)) || (category && cat !== category) ||
        (only === 'beverages' && cat !== 'beverages') || (only === 'supplements' && !catalog.isSupplement(v.name))) continue;
      const text = searchText(v.name), source_text = v.tags && v.tags.length ? searchText([v.name, ...v.tags].join(', ')) : text;
      const tier = rank ? rank(text, kind, source_text) : undefined;
      if (tier < 0) continue;
      yield {id: f.id, kind, name: v.name, text, source_text, category: cat, group: kind, record: f, tier};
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
// Whether a candidate's value is a lower bound: a recipe with ingredients that do not report the nutrient.
const isPartial = (r, c, nutrient) => c.kind === 'recipe' && !!r.resolve(c.id).gaps[nutrient];
// The weight of a candidate's serving in grams, or null when none is published.
function servingGrams(r, c) {
  if (c.i === undefined) return r.resolve(c.id).serving.grams;
  const ix = catalog.index();
  return catalog.catalogServing(ix.list[c.i], ix.group[c.i]).grams;
}
function passes(filters, r, value) {
  return c => filters.every(f => {
    const v = value(c, f.nutrient), grams = servingGrams(r, c);
    if (f.op.startsWith('lt') && isPartial(r, c, f.nutrient)) return false;      // a lower bound does not show that it is below
    if (v === undefined || (f.per === '100g' && grams === null)) return false;      // nothing is known per 100 g without a weight
    return compare[f.op](round(f.per === '100g' ? v : servingOf(v, grams)), f.value);
  });
}
// One row of a search result, a ranking or a suggestion.
function itemView(r, c, starred) {
  const food = r.resolve(c.id);
  return {id: food.id, version: food.version, kind: food.kind, status: food.status, name: food.name, source_name: food.source_name ?? null, category: food.category, source_group: c.group,
    per: food.per, favorite: starred.has(food.id), serving: servingView(food.serving),
    energy_per_serving: round(perServing(food, 'energy')), energy_per_100g: units.hasWeight(food) ? round(food.nutrients.energy) : null, ...recency(c.record),
    source: food.source ? {...food.source} : null};
}
const starredIds = state => new Set(state.favorites.map(f => f.food_id));

function search(state, args) {
  if (args.source && args.scope && args.scope !== 'all') fail('invalid_arguments', 'Choose one place to search in, not two.');
  if (args.category) checkCategory(args.category);
  const r = resolver(state), query = args.query || '', rank = matcher(query), empty = !wordsOf(searchText(query)).length;
  const own = ['custom', 'recipes'].includes(args.source || args.scope), ix = catalog.index();
  const known = KNOWN_AS.get(searchText(query)), usual = known || USUAL_KIND.get(searchText(query)), sort = args.sort || (empty && own ? 'recent' : 'relevance'), ok = passes(args.filters || [], r, valueReader(r, state)), matches = [];
  for (const c of pool(state, args, (text, group, source) => (known && text === known ? 0 : rank(text, NAMED.has(group), source)))) {
    if (!ok(c)) continue;
    const {created_at, updated_at} = recency(c.record);
    // Plainness and tier together, in whole tenths: sums of decimals would tell equal foods apart by a rounding error.
    c.cost = Math.round(10 * (c.tier + (c.i === undefined ? catalog.plainness(c.text, c.category) : ix.plain[c.i])));
    c.usual = usual && c.text === usual ? 1 : 0;
    c.reported = c.i === undefined ? 0 : ix.reported[c.i]; c.created_at = created_at; c.updated_at = updated_at;
    matches.push(c);
  }
  // Favourites with no query keep the order they were added in, the latest first.
  const added = args.source === 'favorites' && empty && !args.sort ? new Map(state.favorites.map((f, i) => [f.food_id, i])) : null;
  const order = added ? (a, b) => added.get(b.id) - added.get(a.id) : sort === 'relevance' && empty ? ORDERS.name : ORDERS[sort];
  const starred = starredIds(state);
  return {items: first(matches, args.limit || 20, order).map(c => itemView(r, c, starred)), total: matches.length};
}
// The first `count` of a list in an order, without sorting all of it: a search may match every food and shows a page.
function first(list, count, order) {
  const top = [];
  for (const x of list) {
    if (top.length === count && order(x, top[count - 1]) >= 0) continue;
    let lo = 0, hi = top.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (order(x, top[mid]) < 0) hi = mid; else lo = mid + 1; }
    top.splice(lo, 0, x);
    if (top.length > count) top.pop();
  }
  return top;
}

// ---- custom-food writes -------------------------------------------------------------------------
const latestOf = record => record.versions[record.versions.length - 1];
function findCustom(state, id) {
  const record = state.custom_foods.find(f => f.id === id);
  if (!record) fail('not_found', 'There is no such custom food.');
  return record;
}
function checkCategory(category) {
  if (!data.get().categories.has(category)) fail('invalid_arguments', 'There is no such food category.');
}
function checkName(state, name, exceptId) {
  const key = fold(name);
  if (!key) fail('invalid_arguments', 'The name cannot be blank.');
  if (state.custom_foods.some(f => f.id !== exceptId && f.status === 'active' && fold(latestOf(f).name) === key)) {
    fail('duplicate_name', 'You already have a custom food with this name.');
  }
}
function checkServing(serving) {
  if (!(serving.grams > 0) || serving.grams > units.MAX_AMOUNT) fail('invalid_amount', 'A serving must weigh more than 0 g and at most 10000 g.');
  if (units.isMassUnit(serving.label) || !serving.label.trim()) fail('invalid_arguments', 'The serving label cannot be blank or a mass unit.');
}
// Values no food can have. A serving cannot hold more than it weighs, nor more energy than pure fat, nor more of a part than of
// the whole (fiber of carbs). A label rounds each value, so 5% and 1 g more are allowed, and 5 kcal.
const WEIGHED = ['fat', 'carbs', 'protein', 'alcohol', 'water'], MOST_KCAL = 9.5;
const WHOLE = {carbs: ['fiber', 'sugars', 'starch', 'sugar_alcohol', 'allulose'], sugars: ['added_sugars', 'fructose', 'galactose', 'glucose', 'lactose', 'maltose', 'sucrose'], fiber: ['insoluble_fiber', 'soluble_fiber'],
  fat: ['saturated', 'trans', 'monounsaturated', 'polyunsaturated', 'omega_3', 'omega_6']};
const GRAMS = {g: 1, mg: 1e-3, 'µg': 1e-6};
function checkValues(values, grams) {
  const write = x => Number(x.toPrecision(x < 1 ? 2 : 15)).toLocaleString('en-US', {maximumFractionDigits: x < 1 ? 4 : 1}), name = id => nutrients.info(id).name;
  const refuse = text => fail('implausible_value', text + ' Check ' + (/,.* and /.test(text) ? 'these values' : 'this value') + ' and the serving weight.');
  if (values.energy > MOST_KCAL * grams + 5) refuse(write(values.energy) + ' kcal is more than any food of ' + write(grams) + ' g holds: pure fat has 9 kcal a gram, ' + write(9 * grams) + ' kcal.');
  const given = WEIGHED.filter(id => values[id] > 0), sum = given.reduce((a, id) => a + values[id], 0);
  if (sum > grams * 1.05 + 1) {
    const names = given.map((id, i) => (i ? id : id[0].toUpperCase() + id.slice(1))), last = names.pop();
    refuse((names.length ? names.join(', ') + ' and ' + last + ' add up to ' : last + ' is ') + write(sum) + ' g, more than the ' + write(grams) + ' g a serving weighs.');
  }
  for (const [whole, parts] of Object.entries(WHOLE)) for (const id of parts) {
    if (values[whole] !== undefined && values[id] > values[whole] * 1.05 + 1) refuse(name(id) + (id.endsWith('sugars') ? ' are ' : ' is ') + write(values[id]) + ' g, more than the ' + write(values[whole]) + ' g of ' + whole + ' it is a part of.');
  }
  for (const [id, value] of Object.entries(values)) {
    const weight = value * (GRAMS[nutrients.info(id)?.unit] || 0), most = id === 'sodium' ? 0.4 * grams + 0.01 : grams * 1.05 + (nutrients.info(id)?.unit === 'g' ? 1 : 0);      // pure salt is 39% sodium
    if (weight > most) refuse(name(id) + ' is ' + write(weight) + ' g, more than a food of ' + write(grams) + ' g can hold.');
  }
}
// Per-serving input -> per-100 g storage.
function per100(values, grams) {
  const out = {};
  for (const n of nutrients.registry()) if (values[n.id] !== undefined) out[n.id] = store(values[n.id] * 100 / grams);
  return out;
}

function createCustom(ctx, state, args) {
  const name = args.name.trim();
  checkName(state, name); checkCategory(args.category); checkServing(args.serving); checkValues(args.nutrients, args.serving.grams);
  const serving = {label: args.serving.label, grams: args.serving.grams}, tags = checkTags(args.tags || []);
  const record = {id: nextId(state, 'custom_food'), status: 'active', versions: [{version: 1, name, category: args.category,
    nutrients: per100(args.nutrients, serving.grams), portions: [serving], serving, ...(tags.length ? {tags} : {}), created_at: ctx.virtual_now}]};
  state.custom_foods.push(record);
  log(ctx, 'morselog.custom_food_created', {record_id: record.id});
  return {food: foodView(resolver(state).resolve(record.id))};
}

function updateCustom(ctx, state, args) {
  const record = findCustom(state, args.food_id);
  if (record.status === 'archived') fail('archived_food', 'An archived custom food cannot be changed.');
  const changes = ['name', 'category', 'serving', 'nutrients', 'tags'].filter(k => args[k] !== undefined);
  if (!changes.length) fail('invalid_arguments', 'Give at least one change: the name, category, serving, nutrients or tags.');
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
  if (args.nutrients) checkValues(args.nutrients, serving.grams);
  const tags = args.tags === undefined ? prev.tags || [] : checkTags(args.tags);
  const values = args.nutrients ? per100(args.nutrients, serving.grams) : prev.nutrients;
  record.versions.push({version: prev.version + 1, name, category: args.category || prev.category, nutrients: values,
    portions, serving, ...(tags.length ? {tags} : {}), created_at: ctx.virtual_now});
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

// Back as it was, under its own name unless another active food has taken that.
function restoreCustom(ctx, state, args) {
  const record = findCustom(state, args.food_id);
  if (record.status !== 'archived') fail('invalid_state', 'This custom food is not archived.');
  checkName(state, latestOf(record).name, record.id);
  record.status = 'active';
  log(ctx, 'morselog.custom_food_restored', {record_id: record.id});
  return {food: foodView(resolver(state).resolve(record.id))};
}

module.exports = {resolver, dishOf, foodView, summary, servingView, macrosIn, nutrientIn, isPartial, leaves, get, search, pool, valueReader, servingGrams, servingOf, passes, matcher, NO_RECIPE_WEIGHT,
  checkValues, itemView, starredIds, recency, byRecency: ORDERS.recent, latestOf, checkCategory, createCustom, updateCustom, archiveCustom, restoreCustom, fold,
  singular, wordsOf};
