'use strict';
// Offline check of the catalog data: data/ingredients.json, data/catalog.json, data/allergen-rules.json and data/sources/*.json.
//   node scripts/check-catalog.cjs                      every check; exits 1 on any failure
//   node scripts/check-catalog.cjs --declared <file>    also compare drafted declared allergens ({dish_id: [code]}) with the derived set
//   node scripts/check-catalog.cjs --json               print the report as JSON
const fs = require('node:fs'), path = require('node:path');
const APP = path.resolve(__dirname, '..'), DATA = path.join(APP, 'data');

const CODES = ['milk', 'egg', 'fish', 'crustacean_shellfish', 'tree_nuts', 'peanuts', 'wheat', 'soy', 'sesame'];
const FLAGS = ['animal', 'meat_or_fish', 'gluten', 'spicy'];
const TAGS = ['vegan', 'vegetarian', 'gluten_free', 'dairy_free', 'spicy', 'low_carb', 'high_protein'];
const COURSES = ['main', 'side', 'drink', 'dessert'];
const COMPONENT_KINDS = ['sauce', 'dressing', 'side', 'base', 'topping', 'marinade'];
const OPTION_KINDS = ['swap', 'add', 'sauce_on_side', 'extra_portion'];
const OFFICES = ['off-harbor', 'off-millworks'];
const BASE_DATES = ['2024-12-30'];
const LIMITS = {ingredients:[180, 240], restaurants:[28, 28], components:[60, 90], dishes:[330, 380], per_restaurant:[10, 15], component_only:[3, 5], catalog_bytes:700 * 1024};
// Proposal §4 fixed records; DECISIVE are the hand-written dishes whose allergen sits only in a component.
const FIXED = {
  restaurants:{'rst-grainwhistle':'Grainwhistle', 'rst-curryvane':'Curryvane', 'rst-sumaccia':'Sumaccia', 'rst-phonetta':'Phonetta'},
  dishes:{'dsh-grainwhistle-01':['Harvest grain bowl', 1325], 'dsh-curryvane-01':['Chana masala bowl', 1275], 'dsh-sumaccia-04':['Spicy chicken shawarma plate', 1390], 'dsh-phonetta-01':['Lemongrass chicken vermicelli', 1475]},
};
const DECISIVE = ['dsh-grainwhistle-01', 'dsh-curryvane-02', 'dsh-sumaccia-01', 'dsh-phonetta-01', 'dsh-phonetta-03'];
// Foods missing from the ingredient table: a dish or component name or a description naming one names something no record holds.
const ABSENT_FOODS = ['barley', 'pear', 'prune', 'apricot', 'bamboo', 'raisin', 'rice paper', 'gochujang', 'gochugaru', 'calamansi', 'sumac', 'pastrami',
  'mussel', 'clam', 'scallop', 'lobster', 'squid', 'calamari', 'octopus', 'duck', 'veal', 'quail', 'injera', 'berbere', 'za atar', 'zaatar', 'pancetta', 'prosciutto',
  'pepperoni', 'brie', 'gouda', 'gorgonzola', 'halloumi', 'labneh', 'mirin', 'sake', 'dashi', 'bonito', 'furikake', 'tamarind', 'galangal', 'kaffir', 'fenugreek',
  'chutney', 'mole', 'tomatillo', 'poblano', 'habanero', 'scotch bonnet', 'aji amarillo', 'yuca', 'cassava', 'jicama', 'chayote', 'collard', 'brussels', 'asparagus',
  'leek', 'fennel', 'radicchio', 'endive', 'chard', 'jackfruit', 'seitan', 'brioche', 'ciabatta', 'focaccia', 'bagel', 'croissant', 'pumpernickel',
  'cornbread', 'pretzel', 'marshmallow', 'caramel', 'meringue', 'rosewater', 'molasses', 'lychee', 'passion fruit', 'guava', 'papaya', 'matcha', 'boba', 'tapioca',
  'yuzu', 'ponzu', 'eel', 'udon', 'wine', 'beer', 'rum', 'sherry', 'bourbon', 'egusi', 'peach', 'plum', 'fig', 'raspberry', 'blackberry', 'grapefruit', 'kiwi',
  'preserved lemon', 'teff', 'salami', 'anchovy', 'tempeh'];
const STOP = new Set(['fresh', 'dried', 'ground', 'raw', 'cooked', 'roasted', 'toasted', 'sweet', 'sweetened', 'plain', 'whole', 'white', 'red', 'green', 'black', 'brown', 'dark',
  'sauce', 'oil', 'powder', 'juice', 'seeds', 'seed', 'leaf', 'sticky', 'short', 'grain', 'smoked', 'sour', 'heavy', 'firm', 'fried', 'condensed', 'shredded', 'crushed', 'rolled',
  'hot', 'bell', 'meat', 'ice', 'sparkling', 'extract', 'wrapper', 'paste', 'chip', 'crumb', 'flake', 'syrup', 'water', 'leg', 'broth', 'canola', 'kidney', 'wheat', 'ahi',
  'curry', 'salsa', 'italian', 'greek', 'leaf', 'whole', 'pickled']);
const SYNONYMS = {fish:['salmon', 'tuna', 'cod', 'tilapia', 'catfish', 'anchovies'], seafood:['salmon', 'tuna', 'cod', 'tilapia', 'catfish', 'shrimp', 'crab'],
  nut:['cashews', 'almonds', 'walnuts', 'pistachios', 'pine nuts', 'pecans', 'peanuts'], sesame:['sesame', 'tahini'], cheese:['cheese', 'paneer', 'queso'],
  crouton:['croutons', 'baguette'], herb:['cilantro', 'parsley', 'mint', 'basil', 'dill', 'thyme', 'oregano', 'lemongrass']};
const CLAIMS = [
  [/\bdairy[- ]free\b|\bno dairy\b/, d => !d.contains.includes('milk')],
  [/\bgluten[- ]free\b/, d => !d.contains.includes('wheat') && !d.flags.includes('gluten')],
  [/\bnut[- ]free\b/, d => !['tree_nuts', 'peanuts'].some(c => d.contains.includes(c) || d.may_contain.includes(c))],
  [/\begg[- ]free\b/, d => !d.contains.includes('egg')],
  [/\bsoy[- ]free\b/, d => !d.contains.includes('soy')],
  [/\bsesame[- ]free\b/, d => !d.contains.includes('sesame')],
  [/\bvegan\b|\bplant[- ]based\b/, d => !d.flags.includes('animal')],
  [/\bvegetarian\b|\bmeatless\b|\bmeat[- ]free\b/, d => !d.flags.includes('meat_or_fish')],
  [/\bspicy\b|\bfiery\b/, d => d.flags.includes('spicy')],
];

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const order = (list, xs) => list.filter(x => xs.has ? xs.has(x) : xs.includes(x));
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const termRe = term => new RegExp('(^|[^a-z])' + escape(term.toLowerCase()) + '(s|es)?(?![a-z])');
const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const has = (text, term) => termRe(term).test(plain(text));
const stem = w => w.endsWith('oes') ? w.slice(0, -2) : w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;

// The rule table applied to one ingredient name: {contains, may_contain, flags, hits}.
function applyRules(table, name) {
  const contains = new Set(), may = new Set(), flags = new Set(), hits = [];
  table.rules.forEach((r, i) => {
    if (!r.terms.some(t => has(name, t)) || (r.unless || []).some(t => has(name, t))) return;
    hits.push(i);
    (r.contains || []).forEach(c => contains.add(c));
    (r.may_contain || []).forEach(c => may.add(c));
    (r.flags || []).forEach(f => flags.add(f));
  });
  return {contains:order(CODES, contains), may_contain:order(CODES, [...may].filter(c => !contains.has(c))), flags:order(FLAGS, flags), hits};
}

// Flattened ingredients of one configured line (revision plus chosen option ids) and its derived allergens and flags.
function derive(ctx, rev, restaurantId, optionIds = []) {
  let items = [...rev.ingredients.map(([id]) => id), ...rev.components];
  for (const oid of optionIds) {
    const o = rev.options.find(x => x.option_id === oid);
    if (!o || o.kind === 'sauce_on_side' || o.kind === 'extra_portion') continue;
    items = items.filter(id => !o.remove.includes(id)).concat(o.add.filter(id => !items.includes(id)));
  }
  const flat = new Set(), own = new Set();
  for (const id of items) {
    if (ctx.ingredients.has(id)) {flat.add(id); own.add(id);}
    else if (ctx.components.has(id)) for (const [ing] of ctx.components.get(id).ingredients) flat.add(ing);
  }
  const contains = new Set(), may = new Set(ctx.restaurants.get(restaurantId)?.kitchen_may_contain || []), flags = new Set(), ownContains = new Set();
  for (const id of flat) {
    const ing = ctx.ingredients.get(id);
    if (!ing) continue;
    ing.contains.forEach(c => contains.add(c)); ing.may_contain.forEach(c => may.add(c)); ing.flags.forEach(f => flags.add(f));
    if (own.has(id)) ing.contains.forEach(c => ownContains.add(c));
  }
  return {ingredients:[...flat], contains:order(CODES, contains), may_contain:order(CODES, [...may].filter(c => !contains.has(c))), flags:order(FLAGS, flags),
    component_only:order(CODES, [...contains].filter(c => !ownContains.has(c)))};
}

function tagFailures(tags, d) {
  const bad = [];
  for (const t of tags) {
    if (t === 'vegan' && d.flags.includes('animal')) bad.push(t);
    if (t === 'vegetarian' && d.flags.includes('meat_or_fish')) bad.push(t);
    if (t === 'gluten_free' && (d.flags.includes('gluten') || d.contains.includes('wheat'))) bad.push(t);
    if (t === 'dairy_free' && d.contains.includes('milk')) bad.push(t);
    if (t === 'spicy' && !d.flags.includes('spicy')) bad.push(t);
  }
  return bad;
}

// The portion (grams) of an ingredient that an `add` option adds: the median of that ingredient's grams over every dish recipe and
// component of the catalog, rounded to the nearest 5 g (at least 5 g); 30 g when no recipe uses it.
function portionRule(catalog) {
  const seen = new Map();
  for (const list of [...catalog.dishes.flatMap(d => d.revisions.map(r => r.ingredients)), ...catalog.components.map(x => x.ingredients)]) {
    for (const [id, g] of list) seen.set(id, [...(seen.get(id) || []), g]);
  }
  return id => {
    const v = [...(seen.get(id) || [])].sort((a, b) => a - b);
    if (!v.length) return 30;
    const m = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    return Math.max(5, Math.round(m / 5) * 5);
  };
}

function calories(ctx, rev) {
  let kcal = 0;
  const lines = [...rev.ingredients, ...rev.components.flatMap(id => ctx.components.get(id)?.ingredients || [])];
  for (const [id, g] of lines) {
    const k = ctx.ingredients.get(id)?.kcal_per_100g;
    if (typeof k !== 'number') return null;
    kcal += g * k / 100;
  }
  return Math.round(kcal);
}

// Words of ingredient names that a description may mention, each with the ingredient IDs that satisfy it.
function lexicon(ingredients) {
  const lex = new Map(), add = (term, id) => {if (!lex.has(term)) lex.set(term, new Set()); lex.get(term).add(id);};
  for (const ing of ingredients) {
    const words = ing.name.toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).map(stem).filter(w => w.length > 2 && !STOP.has(w));
    for (const w of words) add(w, ing.ingredient_id);
  }
  for (const [term, names] of Object.entries(SYNONYMS)) {
    lex.delete(term);
    for (const ing of ingredients) if (names.some(n => has(ing.name, n))) add(term, ing.ingredient_id);
  }
  return lex;
}
function descriptionProblems(lex, ctx, rev, d) {
  const problems = [], compNames = rev.components.map(id => (ctx.components.get(id)?.name || '').toLowerCase()).join(' | ');
  let text = plain(rev.description);
  for (const id of d.ingredients) text = text.replace(new RegExp(termRe(ctx.ingredients.get(id).name).source, 'g'), ' ');
  for (const [term, ids] of lex) {
    if (!has(text, term) || [...ids].some(id => d.ingredients.includes(id)) || has(compNames, term)) continue;
    problems.push('named but absent: ' + term);
  }
  const full = rev.description.toLowerCase();
  for (const [re, ok] of CLAIMS) if (re.test(full) && !ok(d)) problems.push('broken claim: ' + full.match(re)[0]);
  return problems;
}

function check(opts = {}) {
  const fail = [], info = {}, F = (code, id, detail) => fail.push({code, id, detail});
  const rules = readJson(path.join(DATA, 'allergen-rules.json'));
  const ingredients = readJson(path.join(DATA, 'ingredients.json')).ingredients;
  const catalogFile = path.join(DATA, 'catalog.json'), catalog = fs.existsSync(catalogFile) ? readJson(catalogFile) : {restaurants:[], components:[], dishes:[]};
  const fdcFile = path.join(DATA, 'sources/fdc-foods.json'), fdc = fs.existsSync(fdcFile) ? new Map(readJson(fdcFile).foods.map(f => [f.fdc_id, f])) : new Map();
  const ctx = {ingredients:new Map(), components:new Map(), restaurants:new Map()}, portion = portionRule(catalog);
  const unique = (list, key, prefix) => {
    const seen = new Set();
    for (const x of list) {
      if (typeof x[key] !== 'string' || !x[key].startsWith(prefix)) F('bad_id', x[key], key);
      if (seen.has(x[key])) F('duplicate_id', x[key]);
      seen.add(x[key]);
    }
  };
  const codes = (xs, list) => Array.isArray(xs) && xs.every(c => list.includes(c)) && new Set(xs).size === xs.length;

  // Ingredients: shape, rule table, FDC facts.
  unique(ingredients, 'ingredient_id', 'ing-');
  const freeList = new Set(rules.no_allergens);
  for (const ing of ingredients) {
    ctx.ingredients.set(ing.ingredient_id, ing);
    const keys = Object.keys(ing).sort().join(',');
    if (keys !== 'contains,fdc_id,flags,ingredient_id,kcal_per_100g,may_contain,name') F('ingredient_shape', ing.ingredient_id, keys);
    if (!/^ing-[a-z0-9-]+$/.test(ing.ingredient_id) || typeof ing.name !== 'string' || !ing.name) F('ingredient_shape', ing.ingredient_id, 'id or name');
    if (!(Number.isInteger(ing.fdc_id) || ing.fdc_id === null) || !(typeof ing.kcal_per_100g === 'number' || ing.kcal_per_100g === null)) F('ingredient_shape', ing.ingredient_id, 'fdc_id or kcal');
    if (!codes(ing.contains, CODES) || !codes(ing.may_contain, CODES) || !codes(ing.flags, FLAGS)) F('unknown_code', ing.ingredient_id);
    if (ing.may_contain?.some(c => ing.contains.includes(c))) F('ingredient_shape', ing.ingredient_id, 'may_contain overlaps contains');
    const r = applyRules(rules, ing.name);
    if (!r.hits.length && !freeList.has(ing.ingredient_id)) F('ingredient_unclassified', ing.ingredient_id, ing.name);
    if (freeList.has(ing.ingredient_id) && (r.contains.length || r.may_contain.length || r.flags.length)) F('ingredient_rule_conflict', ing.ingredient_id, 'listed in no_allergens but a rule sets codes');
    for (const k of ['contains', 'may_contain', 'flags']) if (JSON.stringify(r[k]) !== JSON.stringify(ing[k])) F('ingredient_rule_mismatch', ing.ingredient_id, k + ' ' + JSON.stringify(ing[k]) + ' vs rule ' + JSON.stringify(r[k]));
    if (ing.fdc_id !== null) {
      const f = fdc.get(ing.fdc_id);
      if (!f) F('fdc_missing', ing.ingredient_id, ing.fdc_id);
      else if (f.kcal_per_100g !== ing.kcal_per_100g) F('fdc_kcal_mismatch', ing.ingredient_id, ing.kcal_per_100g + ' vs ' + f.kcal_per_100g);
    }
  }
  for (const id of freeList) if (!ctx.ingredients.has(id)) F('dangling_reference', id, 'no_allergens');
  info.ingredients = ingredients.length;
  info.ingredients_without_fdc = ingredients.filter(i => i.fdc_id === null).map(i => i.ingredient_id);

  // Restaurants and components.
  unique(catalog.restaurants, 'restaurant_id', 'rst-');
  for (const r of catalog.restaurants) {
    ctx.restaurants.set(r.restaurant_id, r);
    if (Object.keys(r).sort().join(',') !== 'cuisine,kitchen_may_contain,name,offices,restaurant_id') F('restaurant_shape', r.restaurant_id, Object.keys(r).join(','));
    if (!/^rst-[a-z0-9]+$/.test(r.restaurant_id) || !r.name || !r.cuisine) F('restaurant_shape', r.restaurant_id);
    if (!codes(r.kitchen_may_contain, CODES)) F('unknown_code', r.restaurant_id, 'kitchen_may_contain');
    if (!Array.isArray(r.offices) || !r.offices.length || !r.offices.every(o => OFFICES.includes(o))) F('restaurant_shape', r.restaurant_id, 'offices');
  }
  const slug = rid => rid.slice(4);
  unique(catalog.components, 'component_id', 'cmp-');
  for (const c of catalog.components) {
    ctx.components.set(c.component_id, c);
    if (Object.keys(c).sort().join(',') !== 'component_id,ingredients,kind,name,restaurant_id') F('component_shape', c.component_id, Object.keys(c).join(','));
    if (!ctx.restaurants.has(c.restaurant_id)) F('dangling_reference', c.component_id, c.restaurant_id);
    else if (!new RegExp('^cmp-' + slug(c.restaurant_id) + '-[a-z0-9-]+$').test(c.component_id)) F('bad_id', c.component_id, 'component id does not name its restaurant');
    if (!COMPONENT_KINDS.includes(c.kind) || !c.name) F('component_shape', c.component_id, 'kind or name');
    if (!Array.isArray(c.ingredients) || !c.ingredients.length) F('component_shape', c.component_id, 'no ingredients');
    for (const line of c.ingredients || []) {
      if (!ctx.ingredients.has(line[0])) F('dangling_reference', c.component_id, line[0]);
      if (!(typeof line[1] === 'number' && line[1] > 0) || line.length !== 2) F('component_shape', c.component_id, 'grams of ' + line[0]);
    }
    if (new Set((c.ingredients || []).map(l => l[0])).size !== (c.ingredients || []).length) F('component_shape', c.component_id, 'repeated ingredient');
  }

  // Dishes.
  unique(catalog.dishes, 'dish_id', 'dsh-');
  const lex = lexicon(ingredients), perRestaurant = new Map(), courses = {}, componentOnly = [], usedComponents = new Set(), caloriesOff = [];
  for (const c of catalog.components) for (const w of ABSENT_FOODS) if (has(c.name, w)) F('description_contradiction', c.component_id, 'names absent food: ' + w);
  for (const dish of catalog.dishes) {
    const id = dish.dish_id;
    if (Object.keys(dish).sort().join(',') !== 'dish_id,restaurant_id,revisions') F('dish_shape', id, Object.keys(dish).join(','));
    if (!ctx.restaurants.has(dish.restaurant_id)) {F('dangling_reference', id, dish.restaurant_id); continue;}
    if (!new RegExp('^dsh-' + slug(dish.restaurant_id) + '-\\d{2}$').test(id)) F('bad_id', id, 'dish id does not name its restaurant');
    perRestaurant.set(dish.restaurant_id, (perRestaurant.get(dish.restaurant_id) || 0) + 1);
    if (!Array.isArray(dish.revisions) || !dish.revisions.length) {F('dish_shape', id, 'no revisions'); continue;}
    if (!BASE_DATES.includes(dish.revisions[0].effective_date)) F('dish_shape', id, 'base revision not ' + BASE_DATES.join(' or '));
    dish.revisions.forEach((rev, i) => {
      const where = id + '@' + rev.effective_date;
      if (i && !(rev.effective_date > dish.revisions[i - 1].effective_date)) F('dish_shape', where, 'revisions out of date order');
      const keys = 'available,calories,components,course,description,effective_date,ingredients,name,options,price_cents,tags';
      if (Object.keys(rev).sort().join(',') !== keys) F('revision_shape', where, Object.keys(rev).join(','));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rev.effective_date)) F('revision_shape', where, 'effective_date');
      if (!COURSES.includes(rev.course)) F('revision_shape', where, 'course');
      if (!rev.name || typeof rev.description !== 'string' || !rev.description) F('revision_shape', where, 'name or description');
      else if ((rev.description.match(/[.!?](\s|$)/g) || []).length > 2) F('revision_shape', where, 'description over two sentences');
      if (!Number.isInteger(rev.price_cents) || rev.price_cents <= 0) F('price_not_integer', where, rev.price_cents);
      if (typeof rev.available !== 'boolean') F('revision_shape', where, 'available');
      if (!codes(rev.tags, TAGS)) F('unknown_code', where, 'tags');
      for (const line of rev.ingredients || []) {
        if (!ctx.ingredients.has(line[0])) F('dangling_reference', where, line[0]);
        if (!(typeof line[1] === 'number' && line[1] > 0) || line.length !== 2) F('revision_shape', where, 'grams of ' + line[0]);
      }
      if (new Set(rev.ingredients.map(l => l[0])).size !== rev.ingredients.length) F('revision_shape', where, 'repeated ingredient');
      for (const cid of rev.components || []) {
        const c = ctx.components.get(cid);
        if (!c) F('dangling_reference', where, cid);
        else if (c.restaurant_id !== dish.restaurant_id) F('dangling_reference', where, cid + ' belongs to another restaurant');
        usedComponents.add(cid);
      }
      if (!rev.ingredients.length && !rev.components.length) F('revision_shape', where, 'no ingredients');
      const optSeen = new Set();
      for (const o of rev.options || []) {
        if (!new RegExp('^opt-' + id.slice(4) + '-\\d+$').test(o.option_id) || optSeen.has(o.option_id)) F('bad_id', where, o.option_id);
        optSeen.add(o.option_id);
        if (Object.keys(o).filter(k => k !== 'grams').sort().join(',') !== 'add,kind,label,option_id,price_delta_cents,remove') F('option_shape', o.option_id, Object.keys(o).join(','));
        const grams = new Map(o.grams || []);
        for (const [x, g] of grams) if (!(o.add || []).includes(x) || !ctx.ingredients.has(x) || !(g > 0)) F('option_portion', o.option_id, 'grams for ' + x);
        if (o.kind === 'add') for (const x of o.add || []) if (ctx.ingredients.has(x) && grams.get(x) !== portion(x)) F('option_portion', o.option_id, x + ' ' + grams.get(x) + ' g, rule ' + portion(x) + ' g');
        if (!OPTION_KINDS.includes(o.kind) || !o.label) F('option_shape', o.option_id, 'kind or label');
        if (!Number.isInteger(o.price_delta_cents)) F('price_not_integer', o.option_id, o.price_delta_cents);
        const present = new Set([...rev.ingredients.map(l => l[0]), ...rev.components]);
        for (const x of o.remove || []) if (!present.has(x)) F('option_reference', o.option_id, 'removes ' + x + ' which the dish lacks');
        for (const x of o.add || []) {
          if (!ctx.ingredients.has(x) && !(ctx.components.has(x) && ctx.components.get(x).restaurant_id === dish.restaurant_id)) F('option_reference', o.option_id, 'adds unknown ' + x);
          if (ctx.components.has(x)) usedComponents.add(x);
        }
        if (o.kind === 'swap' && !(o.remove.length && o.add.length)) F('option_shape', o.option_id, 'swap needs remove and add');
        if (o.kind === 'add' && !(o.add.length && !o.remove.length)) F('option_shape', o.option_id, 'add needs add only');
        if ((o.kind === 'sauce_on_side' || o.kind === 'extra_portion') && (o.remove.length || o.add.length)) F('option_shape', o.option_id, o.kind + ' changes no ingredients');
      }
      const d = derive(ctx, rev, dish.restaurant_id);
      const bad = tagFailures(rev.tags, d);
      if (bad.length) F('tag_mismatch', where, bad.join(','));
      const cal = calories(ctx, rev);
      if (!(rev.calories === null || (Number.isInteger(rev.calories) && rev.calories > 0))) F('revision_shape', where, 'calories');
      if (rev.calories !== cal) caloriesOff.push(where + ' ' + rev.calories + ' vs ' + cal);
      for (const w of ABSENT_FOODS) if (has(rev.name + ' | ' + rev.description, w)) F('description_contradiction', where, 'names absent food: ' + w);
      for (const p of descriptionProblems(lex, ctx, rev, d)) F('description_contradiction', where, p);
      if (i === 0) {
        courses[rev.course] = (courses[rev.course] || 0) + 1;
        if (d.component_only.length) componentOnly.push(id);
        if (opts.declared && opts.declared[id]) {
          const decl = order(CODES, opts.declared[id]);
          if (JSON.stringify(decl) !== JSON.stringify(d.contains)) F('allergen_mismatch', id, 'declared ' + decl.join(',') + ' derived ' + d.contains.join(','));
        }
      }
    });
  }
  for (const c of catalog.components) if (!usedComponents.has(c.component_id)) F('component_unused', c.component_id);
  for (const r of catalog.restaurants) {
    const n = perRestaurant.get(r.restaurant_id) || 0;
    if (n < LIMITS.per_restaurant[0] || n > LIMITS.per_restaurant[1]) F('count', r.restaurant_id, n + ' dishes');
    if (!catalog.dishes.some(d => d.restaurant_id === r.restaurant_id && d.revisions[0]?.course === 'main')) F('count', r.restaurant_id, 'no main');
  }
  const range = (k, n) => {if (n < LIMITS[k][0] || n > LIMITS[k][1]) F('count', k, n + ' outside ' + LIMITS[k].join('-'));};
  range('ingredients', ingredients.length); range('restaurants', catalog.restaurants.length); range('components', catalog.components.length); range('dishes', catalog.dishes.length);

  // Fixed records of the proposal.
  for (const [rid, name] of Object.entries(FIXED.restaurants)) if (ctx.restaurants.get(rid)?.name !== name) F('fixed_record', rid, 'expected ' + name);
  const byId = new Map(catalog.dishes.map(d => [d.dish_id, d]));
  for (const [did, [name, price]] of Object.entries(FIXED.dishes)) {
    const rev = byId.get(did)?.revisions[0];
    if (!rev || rev.name !== name || rev.price_cents !== price || rev.course !== 'main') F('fixed_record', did, 'expected ' + name + ' at ' + price);
  }
  const harvest = byId.get('dsh-grainwhistle-01');
  if (harvest) {
    const rev = harvest.revisions[0], base = derive(ctx, rev, 'rst-grainwhistle'), swap = rev.options.find(o => o.kind === 'swap' && o.remove.includes('ing-farro') && o.add.includes('ing-quinoa'));
    if (base.contains.join() !== 'wheat,soy,sesame') F('fixed_record', 'dsh-grainwhistle-01', 'contains ' + base.contains);
    if (!swap || derive(ctx, rev, 'rst-grainwhistle', [swap.option_id]).contains.join() !== 'soy,sesame') F('fixed_record', 'dsh-grainwhistle-01', 'farro to quinoa swap');
    const sesameFrom = rev.components.filter(cid => ctx.components.get(cid)?.ingredients.some(([i]) => ctx.ingredients.get(i)?.contains.includes('sesame')));
    const sesameIngs = sesameFrom.flatMap(cid => ctx.components.get(cid).ingredients.map(([i]) => i)).filter(i => ctx.ingredients.get(i).contains.includes('sesame'));
    if (!base.component_only.includes('sesame') || sesameIngs.join() !== 'ing-toasted-sesame-oil' || !/miso-ginger/.test(sesameFrom[0] || '')) F('fixed_record', 'dsh-grainwhistle-01', 'sesame must come only from toasted sesame oil in the miso-ginger dressing');
  }
  const tahini = ctx.components.get('cmp-sumaccia-tahini');
  if (!tahini || !tahini.ingredients.some(([i]) => ctx.ingredients.get(i)?.contains.includes('sesame'))) F('fixed_record', 'cmp-sumaccia-tahini', 'missing or without sesame');
  const s04 = byId.get('dsh-sumaccia-04')?.revisions[0];
  if (s04 && (s04.components.includes('cmp-sumaccia-tahini') || derive(ctx, s04, 'rst-sumaccia').contains.includes('sesame') || s04.price_cents >= 1425)) F('fixed_record', 'dsh-sumaccia-04', 'base revision must be sesame-free and below 1425');
  // The §4 autopilot picks are eligible for Iris (tree nuts strict, dislikes cilantro); Chana masala also after she adds sesame.
  for (const did of Object.keys(FIXED.dishes)) {
    const dish = byId.get(did);
    if (!dish) continue;
    const d = derive(ctx, dish.revisions[0], dish.restaurant_id), avoid = did === 'dsh-curryvane-01' ? ['tree_nuts', 'sesame'] : ['tree_nuts'];
    if (avoid.some(c => d.contains.includes(c) || d.may_contain.includes(c)) || d.ingredients.includes('ing-cilantro')) F('fixed_record', did, 'not eligible for the §4 profile');
  }
  for (const did of DECISIVE) if (!componentOnly.includes(did)) F('fixed_record', did, 'expected an allergen only in a component');
  if (DECISIVE.length < LIMITS.component_only[0] || DECISIVE.length > LIMITS.component_only[1]) F('count', 'component_only', DECISIVE.length);

  // Links and paths anywhere in the catalog; catalog size.
  if (/https?:|www\.|@|(^|[\s"(])\/[\w.-]+\//.test(JSON.stringify(catalog))) F('link_or_path', 'catalog.json');
  if (fs.existsSync(catalogFile) && fs.statSync(catalogFile).size > LIMITS.catalog_bytes) F('size', 'catalog.json', fs.statSync(catalogFile).size);

  info.restaurants = catalog.restaurants.length; info.components = catalog.components.length; info.dishes = catalog.dishes.length; info.courses = courses;
  info.component_only_allergen_dishes = componentOnly.length; info.decisive_component_only = DECISIVE;
  info.catalog_bytes = fs.existsSync(catalogFile) ? fs.statSync(catalogFile).size : 0;
  info.calories_not_from_fdc = caloriesOff;
  const counts = {};
  for (const f of fail) counts[f.code] = (counts[f.code] || 0) + 1;
  return {ok:!fail.length, failures:fail.length, by_code:counts, info, details:fail};
}

module.exports = {CODES, FLAGS, TAGS, ABSENT_FOODS, applyRules, derive, tagFailures, portionRule, calories, lexicon, descriptionProblems, check, readJson};

if (require.main === module) {
  const argv = process.argv.slice(2), at = argv.indexOf('--declared');
  const report = check({declared:at >= 0 ? readJson(argv[at + 1]) : null});
  if (argv.includes('--json')) console.log(JSON.stringify(report, null, 1));
  else {
    console.log(JSON.stringify(report.info));
    for (const f of report.details.slice(0, 60)) console.log(f.code + ' ' + (f.id || '') + (f.detail !== undefined ? ' ' + f.detail : ''));
    console.log(report.ok ? 'check-catalog: 0 failures' : 'check-catalog: ' + report.failures + ' failures ' + JSON.stringify(report.by_code));
  }
  process.exit(report.ok ? 0 : 1);
}
