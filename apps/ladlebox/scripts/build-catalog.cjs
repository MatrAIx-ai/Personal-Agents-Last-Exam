#!/usr/bin/env node
'use strict';
// Builds the shared catalog from data/: ingredients (USDA nutrition, hand-set
// allergens), original recipes and one menu per week, 2025w01 to 2026w53.
// Calories, allergens and diet tags are computed from the ingredients.
//   node scripts/build-catalog.cjs [OUT.json]     checks the catalog and prints its statistics
const fs = require('node:fs'), path = require('node:path');
const T = require('../src/time.cjs');
const DATA = path.join(__dirname, '../data');
const lines = f => fs.readFileSync(path.join(DATA, f), 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#'));
const list = s => s ? s.split(',').map(x => x.trim()) : [];
const FIRST_ID = 101, FIRST_WEEK = '2025w01', LAST_WEEK = '2026w53', GAP_WEEKS = 6;
// Weeks a recipe must be on the menu for the prewritten scenario events.
const PINNED = {'2026w47': ['rcp-0142']};

function readIngredients() {
  return lines('ingredients.txt').map(l => {
    const p = l.split('|');
    if (p.length !== 8) throw Error('Bad ingredient line: ' + l);
    return {ingredient_id: 'ing-' + p[0], name: p[1], category: p[2], contains: list(p[3]).sort(), may_contain: list(p[4]).sort(), fdc_id: Number(p[5]), diet: p[6]};
  });
}
function readRecipes(ingredients) {
  const seen = new Set(), entries = [];
  // A recipe is one line of fields; the indented lines below it are its cooking steps.
  for (const l of ['recipes-1.txt', 'recipes-2.txt', 'recipes-3.txt', 'recipes-4.txt'].flatMap(lines)) {
    if (!l.startsWith('  ')) entries.push({l, steps: []});
    else if (entries.length) entries.at(-1).steps.push(l.trim());
    else throw Error('Step before any recipe: ' + l.slice(0, 80));
  }
  return entries.map(({l, steps}, i) => {
    const p = l.split('|').map(s => s.trim());
    if (p.length !== 8) throw Error('Bad recipe line: ' + l.slice(0, 80));
    const [dish, title, subtitle, cuisine, minutes, season, flags, parts] = p;
    if (seen.has(title)) throw Error('Repeated title: ' + title);
    seen.add(title);
    const items = [...list(parts), 'salt 1'].map(x => { const [code, g] = x.split(' '); return {ingredient_id: 'ing-' + code, grams: Number(g)}; });
    const used = items.map(x => { const g = ingredients.get(x.ingredient_id); if (!g || !(x.grams > 0)) throw Error(`${title}: unknown ingredient ${x.ingredient_id}`); return g; });
    if (new Set(items.map(x => x.ingredient_id)).size !== items.length) throw Error(title + ': repeated ingredient');
    const sum = k => items.reduce((s, x, j) => s + used[j].nutrition_per_100g[k] * x.grams / 100, 0);
    const kcal = Math.round(sum('kcal')), diets = new Set(used.map(g => g.diet));
    const tags = [];
    if (!diets.has('m') && !diets.has('f')) tags.push('vegetarian');
    if (['m', 'f', 'd', 'h'].every(d => !diets.has(d))) tags.push('vegan');
    if (!diets.has('m') && diets.has('f')) tags.push('pescatarian');
    if (kcal <= 600) tags.push('calorie_smart');
    if (sum('carbs_g') <= 45) tags.push('carb_smart');
    if (/\bF\b/.test(flags)) tags.push('family_friendly');
    if (Number(minutes) <= 25) tags.push('quick');
    if (/\bS\b/.test(flags)) tags.push('spicy');
    if (sum('protein_g') >= 38) tags.push('high_protein');
    const contains = [...new Set(used.flatMap(g => g.contains))].sort();
    return {recipe_id: 'rcp-' + String(FIRST_ID + i).padStart(4, '0'), dish, season, title, subtitle, cuisine, diet_tags: tags, ingredients: items, contains,
      may_contain: [...new Set(used.flatMap(g => g.may_contain))].filter(a => !contains.includes(a)).sort(),
      calories: kcal, prep_minutes: Number(minutes), premium_surcharge_cents: Number(/P(\d+)/.exec(flags)?.[1] || 0), steps};
  });
}
function rng(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 18–26 recipes a week, weighted to the season, no recipe again within six weeks,
// at most three of one dish type and a floor of vegetarian and family dishes.
function buildMenus(recipes) {
  const r = rng(20250101), last = new Map(), menus = [];
  const pinnedLater = (id, w) => Object.entries(PINNED).some(([pw, ids]) => ids.includes(id) && Math.abs(T.weeksBetween(w, pw)) < GAP_WEEKS && pw !== w);
  for (let w = FIRST_WEEK; T.weeksBetween(w, LAST_WEEK) >= 0; w = T.addWeeks(w, 1)) {
    const month = Number(T.mondayOf(w).slice(5, 7)), warm = month >= 4 && month <= 9;
    const size = 18 + Math.floor(r() * 9), chosen = [], dishes = {};
    const free = x => !last.has(x.recipe_id) || T.weeksBetween(last.get(x.recipe_id), w) >= GAP_WEEKS;
    const weight = x => x.season === 'a' ? 1 : (x.season === 'w') === warm ? 1.6 : 0.12;
    const add = x => { chosen.push(x); dishes[x.dish] = (dishes[x.dish] || 0) + 1; last.set(x.recipe_id, w); };
    for (const id of PINNED[w] || []) add(recipes.find(x => x.recipe_id === id));
    const draw = test => {
      const pool = recipes.filter(x => free(x) && !chosen.includes(x) && !pinnedLater(x.recipe_id, w) && (dishes[x.dish] || 0) < 3 && test(x))
        // Prefer recipes that have rested longest, so the whole catalog rotates.
        .map(x => ({x, k: Math.pow(r(), 1 / (weight(x) * (1 + (last.has(x.recipe_id) ? Math.min(30, T.weeksBetween(last.get(x.recipe_id), w)) : 30) / 10)))}));
      if (!pool.length) return false;
      add(pool.reduce((a, b) => b.k > a.k ? b : a).x);
      return true;
    };
    const has = tag => chosen.filter(x => x.diet_tags.includes(tag)).length;
    while (has('vegetarian') < 5 && draw(x => x.diet_tags.includes('vegetarian')));
    while (has('family_friendly') < 6 && draw(x => x.diet_tags.includes('family_friendly')));
    while (chosen.filter(x => x.premium_surcharge_cents).length < 2 && draw(x => x.premium_surcharge_cents));
    while (chosen.length < size && draw(x => !x.premium_surcharge_cents || chosen.filter(y => y.premium_surcharge_cents).length < 5));
    menus.push({week_id: w, published_at: T.iso(T.zonedInstant(T.mondayOf(T.addWeeks(w, -5)), '00:00', 'America/Los_Angeles'), 'America/Los_Angeles'),
      recipe_ids: chosen.map(x => x.recipe_id).sort((a, b) => a < b ? -1 : 1), provenance: 'synthetic'});
  }
  return menus;
}
function buildCatalog() {
  const usda = JSON.parse(fs.readFileSync(path.join(DATA, 'nutrition.json'), 'utf8'));
  const photos = fs.existsSync(path.join(DATA, 'photos.json')) ? JSON.parse(fs.readFileSync(path.join(DATA, 'photos.json'), 'utf8')) : {};
  const base = require('../fixtures/minimal.json');
  const ingredients = readIngredients().map(i => ({...i, nutrition_per_100g: usda[i.fdc_id].per_100g}));
  const full = readRecipes(new Map(ingredients.map(i => [i.ingredient_id, i])));
  const menus = buildMenus(full);
  return {catalog_id: 'ladlebox-catalog-1', policy: base.policy,
    ingredients: ingredients.map(({diet, ...i}) => i),
    recipes: full.map(({dish, season, ...x}) => ({...x, image: photos[x.recipe_id]?.file ? '/photos/' + photos[x.recipe_id].file : null, provenance: 'synthetic'})),
    menus, dishes: Object.fromEntries(full.map(x => [x.recipe_id, {dish: x.dish, season: x.season}])),
    price_tables: base.catalog.price_tables, price_table_drafts: base.catalog.price_table_drafts, offers: base.catalog.offers.map(o => ({...o, valid_from: '2025-01-01T00:00:00-08:00'})),
    substitutions: [['sunflower-seed-butter', 'peanut-butter', 'supplier shortage'], ['cashews', 'peanuts', 'supplier shortage'], ['egg-noodles', 'rice-noodles', 'supplier shortage'],
      ['cheddar', 'monterey-jack', 'quality check'], ['kale', 'chard', 'crop delay'], ['snap-peas', 'green-beans', 'crop delay'], ['cilantro', 'parsley', 'quality check'],
      ['pecans', 'walnuts', 'supplier shortage'], ['basmati-rice', 'jasmine-rice', 'supplier shortage'], ['cherry-tomato', 'tomato', 'quality check'], ['cremini', 'button-mushroom', 'supplier shortage'],
      ['goat-cheese', 'feta', 'supplier shortage'], ['asparagus', 'green-beans', 'crop delay']].map(([a, b, reason]) => ({from: 'ing-' + a, to: 'ing-' + b, reason}))};
}
function check(c) {
  const at = new Map();
  for (const m of c.menus) {
    if (m.recipe_ids.length < 18 || m.recipe_ids.length > 26) throw Error(`${m.week_id} has ${m.recipe_ids.length} recipes`);
    for (const id of m.recipe_ids) {
      if (at.has(id) && T.weeksBetween(at.get(id), m.week_id) < GAP_WEEKS) throw Error(`${id} repeats within six weeks at ${m.week_id}`);
      at.set(id, m.week_id);
    }
  }
  for (const r of c.recipes) if (r.calories < 350 || r.calories > 1100) throw Error(`${r.title}: ${r.calories} kcal`);
  return at;
}
if (require.main === module) {
  const c = buildCatalog(), used = check(c);
  const tags = {}; for (const r of c.recipes) for (const t of r.diet_tags) tags[t] = (tags[t] || 0) + 1;
  const sizes = c.menus.map(m => m.recipe_ids.length), cal = c.recipes.map(r => r.calories).sort((a, b) => a - b);
  console.log(`${c.ingredients.length} ingredients, ${c.recipes.length} recipes (${used.size} used), ${c.menus.length} menus of ${Math.min(...sizes)}–${Math.max(...sizes)} recipes`);
  console.log(`kcal ${cal[0]}–${cal.at(-1)}, median ${cal[cal.length >> 1]};`, JSON.stringify(tags));
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(c, null, 1) + '\n');
}
module.exports = {buildCatalog, readIngredients, check};
