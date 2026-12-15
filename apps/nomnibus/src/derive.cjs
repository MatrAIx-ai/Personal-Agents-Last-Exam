'use strict';
// Allergen and tag derivation per configured line (DESIGN §3; BRIEF catalog shape).
const c = require('./common.cjs');
const ALLERGENS = ['milk', 'egg', 'fish', 'crustacean_shellfish', 'tree_nuts', 'peanuts', 'wheat', 'soy', 'sesame'];
const ORDER = new Map(ALLERGENS.map((a, i) => [a, i]));
const sortCodes = set => [...set].sort((a, b) => ORDER.get(a) - ORDER.get(b));

// The revision in force on a date (revisions are stored in date order), or null.
function revisionOn(dish, date) {
  let rev = null;
  for (const r of dish.revisions) if (r.effective_date <= date) rev = r;
  return rev;
}
function revisionOrFail(dish, date) {
  const rev = revisionOn(dish, date);
  if (!rev) c.fail('not_published', 'Dish ' + dish.dish_id + ' is not on any menu on ' + date + '.');
  return rev;
}
function ingredient(ix, id) {
  const ing = ix.ingredient.get(id);
  if (!ing) c.fail('unknown_ingredient', 'Unknown ingredient ' + String(id).slice(0, 100) + '.');
  return ing;
}
function component(ix, id) {
  const cmp = ix.component.get(id);
  if (!cmp) c.fail('unknown_ingredient', 'Unknown component ' + String(id).slice(0, 100) + '.');
  return cmp;
}
// Flattened items [{ingredient_id, grams, via}] and component IDs after options (applied in the given order). An added ingredient
// takes the option's grams, else on a swap the removed one's grams (a component's total); an add without grams has an unknown
// portion (unknown:true, shown as 0 g). base is the item list before the options.
function flatten(data, revision, options = []) {
  const ix = c.index(data);
  let items = revision.ingredients.map(([id, grams]) => (ingredient(ix, id), {ingredient_id:id, grams, via:null}));
  let comps = [], unknown = false;
  const addComponent = id => {
    const cmp = component(ix, id);
    if (comps.includes(id)) return;
    comps.push(id);
    for (const [ing, grams] of cmp.ingredients) {ingredient(ix, ing); items.push({ingredient_id:ing, grams, via:id});}
  };
  revision.components.forEach(addComponent);
  const base = [...items];
  for (const o of options) {
    if (o.kind !== 'swap' && o.kind !== 'add') continue;
    const portion = new Map(o.grams || []);
    let grams = null;
    for (const id of o.remove) {
      const gone = ix.component.has(id) ? items.filter(x => x.via === id) : items.filter(x => x.ingredient_id === id && x.via === null);
      if (gone.length && grams === null) grams = gone.reduce((s, x) => s + x.grams, 0);
      if (ix.component.has(id)) {comps = comps.filter(x => x !== id); items = items.filter(x => x.via !== id);}
      else items = items.filter(x => x.ingredient_id !== id);
    }
    for (const id of o.add) {
      if (ix.component.has(id)) {addComponent(id); continue;}
      ingredient(ix, id);
      const g = portion.has(id) ? portion.get(id) : o.kind === 'swap' ? grams : null;
      if (g === null) unknown = true;
      items.push({ingredient_id:id, grams:g === null ? 0 : g, via:null});
    }
  }
  return {items, components:comps, base, unknown};
}
// Calories of a configured line: the revision's stored calories, changed by kcal_per_100g x grams of what the options add and remove
// (the catalog rule). Null when the revision has none, an added portion is unknown or a changed ingredient has no kcal.
// sauce_on_side and extra_portion change nothing (an extra portion names no ingredient or amount).
function calories(data, revision, flat) {
  const added = flat.items.filter(x => !flat.base.includes(x)), removed = flat.base.filter(x => !flat.items.includes(x));
  if (!added.length && !removed.length) return revision.calories;
  if (revision.calories === null || flat.unknown) return null;
  const ix = c.index(data);
  let delta = 0;
  for (const [list, sign] of [[added, 1], [removed, -1]]) for (const it of list) {
    const k = ix.ingredient.get(it.ingredient_id).kcal_per_100g;
    if (typeof k !== 'number') return null;
    delta += sign * it.grams * k / 100;
  }
  return Math.max(0, Math.round(revision.calories + delta));
}
function allergens(data, restaurant, items) {
  const ix = c.index(data), contains = new Set(), may = new Set(restaurant.kitchen_may_contain);
  for (const it of items) {
    const ing = ix.ingredient.get(it.ingredient_id);
    ing.contains.forEach(a => contains.add(a));
    ing.may_contain.forEach(a => may.add(a));
  }
  for (const a of contains) may.delete(a);
  return {contains:sortCodes(contains), may_contain:sortCodes(may)};
}
// Whether a tag's check holds on the flattened items (low_carb and high_protein are unchecked).
function tagHolds(data, tag, items, contains) {
  const ix = c.index(data), flag = f => items.some(it => ix.ingredient.get(it.ingredient_id).flags.includes(f));
  switch (tag) {
    case 'vegan': return !flag('animal');
    case 'vegetarian': return !flag('meat_or_fish');
    case 'gluten_free': return !flag('gluten') && !contains.includes('wheat');
    case 'dairy_free': return !contains.includes('milk');
    case 'spicy': return flag('spicy');
    default: return true;
  }
}
// Options of a revision by ID; invalid_options for unknown or repeated IDs.
function pickOptions(revision, optionIds = []) {
  const seen = new Set();
  return optionIds.map(id => {
    const o = revision.options.find(x => x.option_id === id);
    if (!o || seen.has(id)) c.fail('invalid_options', 'Option ' + String(id).slice(0, 100) + ' is not available for ' + revision.name + (o ? ' twice' : '') + '.');
    seen.add(id);
    return o;
  });
}
// One configured line on a date: revision, flattened ingredients, allergens, tags (dropped when an option breaks them), price, calories.
function configure(data, dishOrId, date, optionIds = []) {
  const ix = c.index(data);
  const dish = typeof dishOrId === 'string' ? ix.dish.get(dishOrId) : dishOrId;
  if (!dish) c.fail('not_found', 'Dish ' + String(dishOrId).slice(0, 100) + ' does not exist.');
  const revision = revisionOrFail(dish, date);
  const options = pickOptions(revision, optionIds);
  const restaurant = ix.restaurant.get(dish.restaurant_id);
  const flat = flatten(data, revision, options), {items, components} = flat;
  const {contains, may_contain} = allergens(data, restaurant, items);
  const tags = revision.tags.filter(t => tagHolds(data, t, items, contains));
  return {dish, revision, restaurant, options, items, components, contains, may_contain, tags,
    price_cents:revision.price_cents + options.reduce((s, o) => s + o.price_delta_cents, 0), calories:calories(data, revision, flat)};
}
// Seed and menu.changed check of one revision with no options: unknown_ingredient, tag_mismatch, allergen_mismatch.
function checkRevision(data, dish, revision) {
  const ix = c.index(data), restaurant = ix.restaurant.get(dish.restaurant_id);
  for (const id of revision.components) {
    const cmp = component(ix, id);
    if (cmp.restaurant_id !== dish.restaurant_id) c.fail('unknown_ingredient', dish.dish_id + ': component ' + id + ' belongs to another restaurant.');
  }
  const {items} = flatten(data, revision, []);
  for (const o of revision.options) {
    for (const id of [...o.remove, ...o.add]) if (!ix.ingredient.has(id) && !ix.component.has(id)) c.fail('unknown_ingredient', dish.dish_id + ': option ' + o.option_id + ' names unknown ' + id + '.');
    for (const [id, g] of o.grams || []) if (!o.add.includes(id) || !ix.ingredient.has(id) || typeof g !== 'number') {
      c.fail('unknown_ingredient', dish.dish_id + ': option ' + o.option_id + ' gives grams for ' + String(id).slice(0, 100) + ', not an ingredient it adds.');
    }
  }
  const {contains} = allergens(data, restaurant, items);
  for (const t of revision.tags) if (!tagHolds(data, t, items, contains)) c.fail('tag_mismatch', dish.dish_id + ' (' + revision.effective_date + ') is tagged ' + t + ' but its ingredients break it.');
  if (revision.declared_allergens) {
    const declared = sortCodes(new Set(revision.declared_allergens));
    if (declared.join() !== contains.join()) c.fail('allergen_mismatch', dish.dish_id + ' declares ' + (declared.join(', ') || 'no allergens') + ' but its ingredients contain ' + (contains.join(', ') || 'none') + '.');
  }
}
// Her profile conflicts of a configured line (DESIGN §2 flags).
function conflicts(data, profile, line) {
  const out = new Set();
  for (const a of profile.allergens) if (line.contains.includes(a.code) || (a.mode === 'strict' && line.may_contain.includes(a.code))) out.add(a.code);
  for (const t of profile.diets) if (!line.tags.includes(t)) out.add(t);
  for (const id of profile.dislikes.ingredients) if (line.items.some(it => it.ingredient_id === id)) out.add(id);
  for (const t of profile.dislikes.tags) if (line.tags.includes(t)) out.add(t);
  return [...out].sort();
}

module.exports = {ALLERGENS, sortCodes, revisionOn, revisionOrFail, flatten, allergens, tagHolds, pickOptions, configure, checkRevision, conflicts};
