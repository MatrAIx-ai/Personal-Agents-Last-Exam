'use strict';
// The USDA FoodData Central catalog (package data, every food at version 1) plus the corrections stored
// in account state. A correction never edits a version: it creates the next one, so entries pinned to an
// older version keep their values and are reported with `catalog_corrected: true`.
const data = require('./data.cjs');
const nutrients = require('./nutrients.cjs');
const {usual} = require('./serving.cjs');
const {fail, nextId, store, log} = require('./common.cjs');

const base = id => data.get().foods.get(id);
const isCatalogId = id => data.get().foods.has(id);

// food_id -> corrections in version order (built once per call).
function correctionIndex(state) {
  const index = new Map();
  for (const c of state.catalog_corrections) {
    if (!index.has(c.food_id)) index.set(c.food_id, []);
    index.get(c.food_id).push(c);
  }
  for (const list of index.values()) list.sort((a, b) => a.to_version - b.to_version);
  return index;
}

// Label values of a food with `per: 'ml'` (most branded drinks) are per 100 ml, and 1 ml counts as 1 g; such a food can
// also be logged in ml and fl oz.
const VOLUME = [{label: 'ml', grams: 1}, {label: 'fl oz', grams: 29.5735}];
const portionsOf = food => (food.per !== 'ml' ? food.portions
  : [...food.portions, ...VOLUME.filter(v => !food.portions.some(p => p.label === v.label))]);

// A catalog food's serving is a usual one (src/serving.cjs), worked out once. The one portion of a food without a published
// weight has no grams.
const servings = new Map();
function catalogServing(food, group) {
  let s = servings.get(food.id);
  if (!s) servings.set(food.id, s = usual(food, group ?? sourceGroup(food, searchText(food.source_name))));
  return s;
}

// Resolve version `v` of catalog food `id` with the corrections up to that version applied.
function catalogVersion(index, id, v) {
  const food = base(id), list = index.get(id) || [], latest = 1 + list.length;
  if (v > latest || v < 1) fail('not_found', 'This catalog food has no such version.');
  const applied = list.slice(0, v - 1), last = applied[applied.length - 1], values = applied.length ? {...food.nutrients} : food.nutrients;      // the catalog's own values: read only
  for (const c of applied) values[c.nutrient] = c.value;
  const release = data.get().releases.get(food.release);
  return {
    id, version: v, latest_version: latest, kind: 'catalog', per: food.per, name: food.name, source_name: food.source_name, category: food.category, status: 'active',
    nutrients: values, portions: portionsOf(food), serving: catalogServing(food),
    created_at: last ? last.at : null, note: last ? last.note : null,
    source: {dataset: release ? release.dataset : food.release, release: food.release, fdc_id: food.fdc_id},
    corrections: list.map(({id: _id, food_id: _food, ...rest}) => rest),
    versions: [{version: 1, name: food.name, created_at: null, note: null},
      ...list.map(c => ({version: c.to_version, name: food.name, created_at: c.at, note: c.note}))]
  };
}

// morselog.catalog.corrected: append the next version of a catalog food with one corrected nutrient.
function applyCorrection(ctx, state, event) {
  const {food_id, nutrient, corrected, note} = event.payload;
  if (!base(food_id)) fail('not_found', 'There is no such catalog food.');
  if (base(food_id).per === 'serving') fail('invalid_event', 'A correction is per 100 g, and this food has no published weight.');
  const info = nutrients.info(nutrient);
  if (!info) fail('invalid_nutrient', 'There is no such nutrient.');
  if (corrected.unit !== info.unit) fail('invalid_event', 'The corrected value must use the nutrient unit (' + info.unit + ').');
  const from = 1 + (correctionIndex(state).get(food_id) || []).length;
  const record = {id: nextId(state, 'catalog_correction'), food_id, from_version: from, to_version: from + 1, nutrient,
    value: store(corrected.value), unit: info.unit, per: '100 g', note, at: event.at};
  state.catalog_corrections.push(record);
  log(ctx, 'morselog.catalog_corrected', {record_id: record.id, food_id, to_version: record.to_version});
  return state;
}

// ---- index for search, ranking and suggestions ----------------------------------------------------
// Built once per process, so a filter, a ranking or a suggestion over the whole catalog builds no nutrient objects.
let foodIndex = null;
// Names and queries compare without case, accents, apostrophes and hyphens, and "&" is "and": "coca cola" finds "Coca-Cola".
const searchText = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '').replace(/[-‐–—\s]+/g, ' ').replace(/ & /g, ' and ').trim();
// Restaurant foods: those from the restaurants' own tables (rst-*), and the restaurant and fast-food items of SR Legacy and the Survey set: "from fast food / restaurant", or a chain's name.
const RESTAURANT = new RegExp('\\b(fast foods?|restaurants?)\\b|\\((mcdonalds|burger king|taco bell|wendys|kfc|subway)\\)|^(' +
  ['applebees', 'arbys', 'burger king', 'carrabbas', 'chick fil a', 'cracker barrel', 'dennys', 'dominos', 'kfc', 'little caesars', 'mcdonalds',
    'olive garden', 'on the border', 'papa johns', 'pizza hut', 'popeyes', 'subway', 't\\.g\\.i\\. fridays', 'taco bell', 'wendys'].join('|') + ')\\b');
// What people take as a supplement and USDA lists: protein powders and shakes, nutrition drinks and powders, meal
// replacements, electrolyte and hydration mixes. The catalog leaves vitamin and mineral pills out (tools/build-catalog.cjs).
const SUPPLEMENT = /\b(protein (powder|shake|supplement|isolate|drink)s?|nutrition(al)? (supplement|powder|drink|shake)s?|meal (replacement|supplement)s?|electrolytes? (drink|solution|mix|beverage|balance)|hydration|balancing electrolyte|protein [\d.]+ ?g\b.*\b(powder|shake|drink))/;
// How plain a name is: what someone means by a bare word ("banana", "rice", "egg") is the food as it is usually bought or
// eaten, and its name adds few words, and ordinary ones. An unusual word (dried, powder, imitation, low sodium) costs most.
// Search Foods and the recipe importer both use this, so they agree on the first plain match.
const ORDINARY = new Set(('cooked whole plain brewed boiled baked roasted regular white black green brown hot large medium with no not skin in on made water and or of the to for salt salted unsalted granulated table tap ' +
  'mature ripe added fat store bought homemade enriched long grain rolled stick yellow english food potato chicken beef cheddar vanilla chocolate chip').split(' '));
const UNUSUAL = new Set(('dried dry dehydrated powder powdered canned frozen instant imitation substitute replacement low reduced light diet free less nonfat skim baby infant restaurant school cafeteria overripe decaffeinated fried ' +
  'puffed sprouted creamed deviled candied pickled glazed stuffed flavored smoked cured native navajo tail ears feet rump shank wild goat sheep buffalo duck goose quail gluten condensed mix unprepared dough spread nectar concentrate ' +
  'overcooked meatless vegetarian fortified malted cuban turkish survey foundation reference muscadine freeze parboiled glutinous precooked fermented blanched toppings sandwich seedless wine vitamin supplement babyfood producer stated dessert human spinach').split(' '));
// Fruit, vegetables, eggs and milk are first thought of as they are bought; grains, beans and meat as they are eaten.
const FRESH_FIRST = new Set(['fruits', 'vegetables', 'dairy-eggs']);
// A powder or a concentrate is not yet the food; what is cut away from one (its peel, its fat) is not what its name means; "type
// not stated" is the source's word for the usual kind; and a milk or a drink is plain before it is chocolate or vanilla.
const UNMADE = new Set(['powder', 'powdered', 'concentrate']), TRIMMINGS = /\b(?:fat|skin) only\b|\b(?:seam|external) fat\b|, skin$/, FLAVORED = new Set(['chocolate', 'vanilla']), DRUNK = new Set(['beverages', 'dairy-eggs', 'legumes']);
const costOf = (w, category) => (!w ? 0 : w === 'raw' || w === 'fresh' ? (FRESH_FIRST.has(category) ? 0.1 : 0.6) : FLAVORED.has(w) && DRUNK.has(category) ? 2 : ORDINARY.has(w) ? 0.3 : UNMADE.has(w) ? 4 : UNUSUAL.has(w) ? 3 : 1);
const plainness = (text, category) => text.replace(/, type not stated$/, '').split(/[^\p{L}\p{N}%]+/u).reduce((cost, w) => cost + costOf(w, category), TRIMMINGS.test(text) ? 5 : / type not stated$/.test(text) ? 0.5 : 0);
function sourceGroup(food, text) {
  if (food.id.startsWith('rst-')) return 'restaurant';
  const dataset = data.get().releases.get(food.release).dataset;
  return /branded/i.test(dataset) ? 'branded' : RESTAURANT.test(text) ? 'restaurant' : 'common';
}
function index() {
  if (foodIndex) return foodIndex;
  const list = data.get().foodList, survey = new Set([...data.get().releases.values()].filter(r => /survey/i.test(r.dataset)).map(r => r.id));
  const text = list.map(f => searchText(f.name)), source_text = list.map((f, i) => (f.source_name === f.name ? text[i] : searchText(f.source_name)));
  // Groups go by the source's own words ("from fast food / restaurant"), which a short name says in fewer. `reported`
  // counts a food's nutrients.
  foodIndex = {list, text, source_text, group: list.map((f, i) => sourceGroup(f, source_text[i])), survey: list.map(f => survey.has(f.release)),
    supplements: text.map((t, i) => SUPPLEMENT.test(t) || SUPPLEMENT.test(source_text[i])),
    plain: Float64Array.from(list, (f, i) => plainness(text[i], f.category)), reported: Uint8Array.from(list, f => f.packed.split(',').filter(Boolean).length),
    at: new Map(list.map((f, i) => [f.id, i]))};
  return foodIndex;
}
// Every catalog value per 100 g in one array, `width` numbers a food in nutrient_ids order (NaN = not reported), without
// corrections. The packed text is read digit by digit: up to 15 digits over a power of ten is the exact Number.
const TEN = Array.from({length: 23}, (_, i) => 10 ** i);
function readPacked(text, out, at) {
  let digits = 0, count = 0, decimals = -1, from = 0;
  for (let i = 0; i <= text.length; i++) {
    const c = i < text.length ? text.charCodeAt(i) : 44;
    if (c >= 48 && c <= 57) { digits = digits * 10 + c - 48; count++; if (decimals >= 0) decimals++; }
    else if (c === 46) decimals = 0;
    else if (c === 44) {
      if (i > from) out[at] = count > 15 ? Number(text.slice(from, i)) : digits / TEN[Math.max(decimals, 0)];
      at++; digits = count = 0; decimals = -1; from = i + 1;
    } else count = 99;      // an exponent or a sign
  }
}
let table = null;
function values() {
  if (table) return table;
  const {foodList, nutrient_ids} = data.get(), width = nutrient_ids.length, out = new Float64Array(foodList.length * width).fill(NaN);
  foodList.forEach((f, i) => readPacked(f.packed, out, i * width));
  return table = {out, width, at: new Map(nutrient_ids.map((id, k) => [id, k]))};
}
function valueAt(i, nutrient) {
  const t = values(), v = t.out[i * t.width + t.at.get(nutrient)];
  return Number.isNaN(v) ? undefined : v;
}

module.exports = {plainness, base, isCatalogId, correctionIndex, catalogVersion, catalogServing, applyCorrection, index, valueAt, searchText, isSupplement: name => SUPPLEMENT.test(searchText(name))};
