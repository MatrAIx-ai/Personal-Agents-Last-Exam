#!/usr/bin/env node
'use strict';
// Build-time generator (never loaded at run time). It writes tools.json and the App-owned schemas
// (seed, state, events) from one set of shared sub-schemas, so record and view shapes cannot drift.
//
//   node tools/build-tools.cjs           write the generated files
//   node tools/build-tools.cjs --check   fail if a committed file differs from what this script generates
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const APP = manifest.app_id;

// The nutrient registry ids, in display order (data/nutrients.json, written by tools/build-catalog.cjs).
const NUTRIENTS = JSON.parse(fs.readFileSync(path.join(root, 'data/nutrients.json'), 'utf8')).nutrients.map(n => n.id);
// Energy has its own target (energy.kcal); every other nutrient can carry a minimum and a maximum.
const TARGET_NUTRIENTS = NUTRIENTS.filter(n => n !== 'energy');
const REQUIRED_NUTRIENTS = ['energy', 'protein', 'fat', 'carbs'];
const MEALS = ['uncategorized', 'breakfast', 'lunch', 'dinner', 'snacks'];
const MASS_UNITS = ['g', 'kg', 'oz', 'lb'];
// Built-in measures (data/measures.json) and custom measures (cm-...); `unit` is one of the measure's units.
const MEASURE_KINDS = JSON.parse(fs.readFileSync(path.join(root, 'data/measures.json'), 'utf8')).measures.map(m => m.id);
const GLUCOSE_CONTEXTS = ['fasting', 'before_meal', 'after_meal'];

// ---- primitives -------------------------------------------------------------------------------
const ID = '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$';
const id = {type: 'string', pattern: ID};
const date = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const instant = {type: 'string', format: 'date-time'};
const num = {type: 'number'};
const nonneg = {type: 'number', minimum: 0};
const bool = {type: 'boolean'};
const clock = {type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$'};      // HH:MM, the wall clock of the person's zone
const int = (minimum = 0) => ({type: 'integer', minimum});
const str = (minLength, maxLength) => ({type: 'string', minLength, maxLength});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const oneOfValues = (...values) => ({enum: values});
const obj = (properties, required = Object.keys(properties)) =>
  ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, minItems) => ({type: 'array', items, ...(minItems ? {minItems} : {}), maxItems});
const map = (keys, value, required = []) => obj(Object.fromEntries(keys.map(k => [k, value])), required);
const openMap = (value, description) => ({type: 'object', description, additionalProperties: value});
const omit = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

const category = {type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,63}$'};
const unit = str(1, 120);
const meal = oneOfValues(...MEALS);
const nutrientId = oneOfValues(...NUTRIENTS);
// Beside the registry, what a day is compared with may be net carbs (carbs less fiber and the like), for a person who counts those.
const comparedId = oneOfValues(...NUTRIENTS, 'net_carbs'), COMPARED = NUTRIENTS.length + 1;
const foodRef = obj({id, version: int(1)});
const portion = obj({label: unit, grams: nonneg});
// A portion or serving as tools return it. grams is null for a restaurant food whose weight is not published (`per: 'serving'`).
const portionView = obj({label: unit, grams: nullable(nonneg)});
const versionStamp = obj({epoch: int(1), revision: int(0)});

// ---- stored records (seed) ---------------------------------------------------------------------
const profile = obj({
  person_id: id,
  display_name: str(1, 200),
  sex: oneOfValues('female', 'male'),
  birth_date: date,
  height_cm: {type: 'number', minimum: 50, maximum: 272},
  activity: oneOfValues('none', 'sedentary', 'light', 'moderate', 'very'),
  life_stage: arr(obj({kind: oneOfValues('general', 'pregnancy', 'lactation'), from: date, to: nullable(date)}), 20),
  time_zone: str(1, 64),
  units: obj({mass: oneOfValues('g', 'oz', 'st'), glucose: oneOfValues('mg/dL', 'mmol/L')})
});
const day = obj({id, date, status: oneOfValues('open', 'completed', 'reopened'), note: str(0, 2000), rev: int(1), updated_at: instant});
const entryEdit = obj({rev: int(2), at: instant, change: oneOfValues('edited', 'deleted'),
  previous: obj({date, meal, amount: num, unit, time: clock}, ['date', 'meal', 'amount', 'unit'])});
// Compact on purpose (2 MiB load cap): state, rev and updated_at derive from `history`, which is omitted until the first edit.
const entry = obj({id, date, meal, food: foodRef, amount: num, unit, time: clock, logged_at: instant, history: arr(entryEdit, 200)},
  ['id', 'date', 'meal', 'food', 'amount', 'unit', 'logged_at']);
const customVersion = obj({version: int(1), name: str(1, 200), category,
  nutrients: map(NUTRIENTS, nonneg, REQUIRED_NUTRIENTS), portions: arr(portion, 50, 1), serving: portion, created_at: instant, tags: arr(str(1, 30), 10, 1)},
  ['version', 'name', 'category', 'nutrients', 'portions', 'serving', 'created_at']);
const customFood = obj({id, status: oneOfValues('active', 'archived'), versions: arr(customVersion, 200, 1)});
const ingredient = obj({food: foodRef, amount: num, unit});
const recipeVersion = obj({version: int(1), name: str(1, 200), servings: nonneg, ingredients: arr(ingredient, 100, 1), created_at: instant,
  serving_name: str(1, 60), sizes: arr(portion, 10, 1), note: str(0, 2000), cooked_grams: num, tags: arr(str(1, 30), 10, 1)}, ['version', 'name', 'servings', 'ingredients', 'created_at']);
const recipe = obj({id, status: oneOfValues('active', 'archived'), versions: arr(recipeVersion, 200, 1)});
const targetLimit = obj({minimum: nullable(nonneg), maximum: nullable(nonneg), set_by: oneOfValues('self', 'professional'), override: bool},
  ['set_by', 'override']);
const macros = obj({mode: oneOfValues('grams', 'percent'), protein: nonneg, carbs: nonneg, fat: nonneg});
const targetVersion = obj({id, effective_from: date, created_at: instant, set_by: oneOfValues('self', 'professional'),
  reason: nullable(str(1, 500)), override: bool, energy: nullable(obj({kcal: nonneg})),
  macros: nullable(macros), nutrients: map(TARGET_NUTRIENTS, targetLimit)});
// The same record in tool outputs, with an open-keyed nutrient map (keys are checked on input and in seeds).
const targetVersionOut = {...targetVersion, properties: {...targetVersion.properties,
  nutrients: openMap(targetLimit, 'Nutrient id -> the limits this version sets. A number sets a side, null clears it, an absent side is unchanged.')}};
const readingValues = obj({weight: num, systolic: num, diastolic: num, pulse: num, glucose: num, value: num}, []);
const measureKind = {anyOf: [oneOfValues(...MEASURE_KINDS), {type: 'string', pattern: '^cm-[A-Za-z0-9_.:-]{1,97}$'}]};
const readingUnit = str(1, 20);
const biometric = obj({id, kind: measureKind, taken_at: instant, values: readingValues,
  unit: readingUnit, context: nullable(oneOfValues(...GLUCOSE_CONTEXTS)), source: oneOfValues('manual', 'device'),
  device_label: nullable(str(1, 120)), rev: int(1), group: meal}, ['id', 'kind', 'taken_at', 'values', 'unit', 'context', 'source', 'device_label', 'rev']);
const correction = obj({id, food_id: id, from_version: int(1), to_version: int(2), nutrient: nutrientId, value: nonneg,
  unit: str(1, 20), per: {const: '100 g'}, note: str(0, 500), at: instant});
// The records of the feature areas (exercise, water, fasts, meals, goals, sharing, settings): tools/contract/state.cjs.
const P = {APP, NUTRIENTS, TARGET_NUTRIENTS, REQUIRED_NUTRIENTS, MEALS, MASS_UNITS, MEASURE_KINDS, measureKind, readingUnit, GLUCOSE_CONTEXTS, ID, id, date, instant, num, nonneg,
  bool, int, str, nullable, oneOfValues, obj, arr, map, openMap, omit, category, unit, meal, nutrientId, comparedId, COMPARED, foodRef, portion, portionView, versionStamp, macros, ingredient};
const area = require('./contract/state.cjs')(P);
const COUNTERS = ['entry', 'custom_food', 'recipe', 'target_version', 'biometric', 'catalog_correction', ...area.counters];
const counters = {type: 'object', properties: Object.fromEntries(COUNTERS.map(k => [k, int(0)])), required: COUNTERS, additionalProperties: false};

const seed = {
  ...obj({
    account_id: id, owner_person_id: id, profile,
    days: arr(day, 5000), entries: arr(entry, 20000), custom_foods: arr(customFood, 1000), recipes: arr(recipe, 1000),
    target_versions: arr(targetVersion, 500), biometrics: arr(biometric, 10000), catalog_corrections: arr(correction, 1000),
    ...area.arrays, settings: area.settings, counters
  }),
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:morselog:seed:1'
};

// Records a seed may leave out: they exist only once the feature was used.
const periodRecord = obj({id, start: date, end: nullable(date)});
Object.assign(seed.properties, {periods: arr(periodRecord, 500), cycle: obj({tracking: bool, length_days: int(1), period_days: int(1)})});
seed.properties.counters.properties.period = int(0);

// ---- events -------------------------------------------------------------------------------------
const eventReading = obj({reading_id: id, kind: measureKind, taken_at: instant,
  unit: readingUnit, weight: num, systolic: num, diastolic: num, pulse: num, glucose: num, value: num,
  context: oneOfValues(...GLUCOSE_CONTEXTS)}, ['reading_id', 'kind', 'taken_at']);
const event = (operation, payload) => obj({event_id: id, at: instant, operation: {const: operation}, payload});
const events = {oneOf: [
  event(APP + '.biometrics.imported', obj({source: {const: 'device'}, device_label: str(1, 120), readings: arr(eventReading, 500, 1)})),
  event(APP + '.catalog.corrected', obj({food_id: id, nutrient: nutrientId,
    corrected: obj({value: nonneg, unit: str(1, 20), per: {const: '100 g'}}), note: str(0, 500)}))
]};

// ---- state (Core-owned envelope around App data) ------------------------------------------------
const state = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  properties: {
    schema: {const: 'pale.app-state.v1'}, schema_version: {const: 1}, package_version: {const: manifest.version},
    core_api_version: {const: manifest.core_api_version}, app_id: {const: APP},
    run_id: {type: 'string', pattern: '^[-a-zA-Z0-9_]{1,80}$'}, epoch: int(1), revision: int(0), profile: {type: 'string'},
    next_id: int(1), virtual_now: instant,
    binding: {}, policies: {}, initial_data: {$ref: 'seed.schema.json'}, data: {$ref: 'seed.schema.json'}, receipts: {type: 'object'},
    audit: {type: 'array', items: {type: 'object'}}, resources: {$ref: 'resources.schema.json'},
    initial_resources: {$ref: 'resources.schema.json'}, initial_virtual_now: instant
  },
  required: ['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile',
    'next_id', 'virtual_now', 'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources'],
  additionalProperties: false
};
// Binding and policies use the public shapes (as in apps/contacts/schemas/state.schema.json).
state.properties.binding = obj({
  people: {type: 'array', items: obj({person_id: {type: 'string'}, name: {type: 'string'}}, ['person_id'])},
  accounts: {type: 'array', items: obj({app_id: {type: 'string'}, account_id: {type: 'string'}, owner_person_id: {type: 'string'}})},
  objects: {type: 'object', additionalProperties: {type: 'array', items: {type: 'string'}}}
});
state.properties.policies = {type: 'object', additionalProperties: obj({
  allow: {type: 'array', items: {type: 'string'}, uniqueItems: true},
  constraints: {type: 'object', additionalProperties: obj({ids: {type: 'array', items: {type: 'string'}},
    fields: {type: 'array', items: {type: 'string'}}}, [])}
})};

// ---- views returned by tools --------------------------------------------------------------------
// Output maps keyed by nutrient id are open-keyed with typed values to keep tool definitions small; the App
// always returns registry ids (every id for totals, only reported ids for per-100 g values).
const nutrientValues = openMap(nullable(num), 'Every nutrient id -> amount in its registry unit; null = no counted food reports it.');
const missingCounts = openMap(int(0), 'Every nutrient id -> number of foods (for a recipe: ingredients) that do not report it, or report it only in part. Above 0 the amount is a lower bound.');
const lackingShares = openMap({type: 'number', minimum: 0, maximum: 1}, 'Nutrient id -> share of the energy, 0 to 1, that comes from foods or ingredients that do not report it. An id is left out where nothing lacks it. From 0.1 on the pages show the amount as a lower bound.');
const per100 = openMap(num, 'Nutrient id -> amount per 100 g, or per serving when `per` is serving. An absent id is not reported by the source (never 0).');
const serving = {...obj({label: unit, grams: nullable(nonneg), amount: nonneg, unit}), description: 'A usual amount to start from: `amount` of `unit`, as in {amount: 1, unit: "tablespoon"} for oil or {amount: 3, unit: "oz"} for shrimp.'};
const per = oneOfValues('g', 'ml', 'serving');
const foodSummary = obj({id, version: int(1), latest_version: int(1), kind: oneOfValues('catalog', 'custom', 'recipe'),
  name: str(1, 300), category: nullable(category), status: oneOfValues('active', 'archived')});
// Macros are grams for the entry's amount from its pinned version; null = that version does not report the nutrient.
const entryMacros = obj({protein: nullable(num), carbs: nullable(num), fat: nullable(num)});
// grams is null when the food has no published weight.
const entryView = obj({id, date, meal, time: nullable(clock), food: foodSummary, amount: num, unit, grams: nullable(num), energy: nullable(num), macros: entryMacros,
  state: oneOfValues('logged', 'edited', 'deleted'), rev: int(1), logged_at: instant, updated_at: instant,
  catalog_corrected: bool, history: arr(entryEdit, 200)});
const dayView = obj({date, status: oneOfValues('open', 'completed', 'reopened'), note: str(0, 2000), rev: int(0),
  updated_at: nullable(instant)});
const readingView = obj({id, kind: measureKind, name: str(1, 80), category: oneOfValues('body', 'cardio', 'labs', 'mental'), taken_at: instant, date,
  unit: readingUnit, values: readingValues, context: nullable(oneOfValues(...GLUCOSE_CONTEXTS)), group: nullable(meal),
  source: oneOfValues('manual', 'device'), device_label: nullable(str(1, 120)), rev: int(1),
  preferred: obj({unit: readingUnit, values: readingValues})});
const setBy = nullable(oneOfValues('default', 'self', 'professional'));
const targetRowProps = {nutrient: comparedId, name: str(1, 100), unit: str(1, 20), group: str(1, 40), order: int(0),
  target: {...nullable(num), description: 'The one amount the day is compared with, the grams of the macro split in effect. null: the minimum and maximum are what counts.'},
  minimum: nullable(num), maximum: nullable(num), set_by: setBy, minimum_set_by: setBy, maximum_set_by: setBy, override: bool,
  default_minimum: nullable(num), default_maximum: nullable(num)};
const targetRow = obj(targetRowProps);
const diaryRow = obj({...targetRowProps, value: nullable(num), missing: int(0),
  status: oneOfValues('under', 'within', 'over', 'not_reported', 'unset')});
const energyTarget = obj({kcal: nullable(num), set_by: setBy, version_id: nullable(id)});
const macroTarget = nullable(obj({mode: oneOfValues('grams', 'percent'), protein: num, carbs: num, fat: num,
  grams: obj({protein: nullable(num), carbs: nullable(num), fat: nullable(num)}), set_by: oneOfValues('self', 'professional'),
  version_id: id}));
const macroProgress = obj({consumed: num, target: nullable(num)});
const account = obj({display_name: str(1, 200), timezone: str(1, 64)});
const lifeStageView = nullable(obj({kind: oneOfValues('pregnancy', 'lactation'), from: date, to: nullable(date),
  trimester: nullable(int(1)), postpartum_months: nullable(int(0))}));
const profileView = obj({display_name: str(1, 200), timezone: str(1, 64), sex: oneOfValues('female', 'male'), birth_date: date,
  age: int(0), height_cm: num, activity_level: oneOfValues('none', 'sedentary', 'light', 'moderate', 'very'), weight_kg: nullable(num),
  life_stage: lifeStageView});
// source_name: the source's own full description of a catalog food; `name` is its short display name (null for custom foods and recipes).
const sourceName = nullable(str(1, 300));
const foodSource = nullable(obj({dataset: str(1, 100), release: id, fdc_id: nullable(int(1))}));
// per: what the stored values stand for, 100 g, 100 ml (1 ml counts as 1 g) or one serving (no weight is published).
const foodView = obj({...foodSummary.properties, source_name: sourceName, tags: arr(str(1, 30), 10), per, nutrients: per100, missing: {...arr(nutrientId, NUTRIENTS.length), description: 'Nutrients it does not report; of a recipe, those no ingredient reports.'},
  partial: openMap(int(1), 'Of a recipe: nutrient id -> number of ingredients that do not report it, or only in part. The amount is the sum of the others, a lower bound.'), lacking: lackingShares, ingredient_count: nullable(int(1)),
  portions: arr(portionView, 100), serving, units: arr(unit, 110),
  versions: arr(obj({version: int(1), name: str(1, 300), created_at: nullable(instant), note: nullable(str(0, 500))}), 200),
  source: foodSource,
  corrections: arr(obj(omit(correction.properties, 'id', 'food_id')), 1000)});
// created_at / updated_at: the first and the latest version's created_at of a custom food or recipe (null for catalog foods).
// source: the dataset and release of a catalog food (null for custom foods and recipes); fdc_id is null for a restaurant food
// taken from the restaurant's own table instead of FoodData Central.
// source_group: common, restaurant or branded for catalog foods. per: see foodView; energy_per_100g is null
// for 'serving'.
const searchItem = obj({id, version: int(1), kind: oneOfValues('catalog', 'custom', 'recipe'), status: oneOfValues('active', 'archived'), name: str(1, 300), source_name: sourceName,
  category: nullable(category), source_group: oneOfValues('common', 'branded', 'restaurant', 'custom', 'recipe'), per, favorite: bool,
  serving, energy_per_serving: num, energy_per_100g: nullable(num), created_at: nullable(instant),
  updated_at: nullable(instant), source: foodSource});
const ingredientView = obj({food: foodSummary, amount: num, unit, grams: nullable(num), energy: nullable(num)});
const recipeRow = obj({id, version: int(1), name: str(1, 200), status: oneOfValues('active', 'archived'), servings: num,
  ingredient_count: int(1), serving, energy_per_serving: nullable(num), tags: arr(str(1, 30), 10), created_at: instant, updated_at: instant});
// per_serving sums the ingredients that report a nutrient (null when none does); `missing` counts those that do not, or only in part.
// total_grams is what the finished dish weighs: cooked_grams when the recipe gives it, else raw_grams, its ingredients together.
const recipeView = obj({id, version: int(1), latest_version: int(1), status: oneOfValues('active', 'archived'),
  name: str(1, 200), servings: num, note: str(0, 2000), created_at: instant,
  ingredients: arr(obj({...ingredientView.properties, grams: num, portions: arr(portion, 110)}), 100), total_grams: num, raw_grams: num, cooked_grams: nullable(num),
  tags: arr(str(1, 30), 10), serving, sizes: arr(portion, 10),
  per_serving: nutrientValues, missing: missingCounts, lacking: lackingShares,
  versions: arr(obj({version: int(1), name: str(1, 200), servings: num, created_at: instant}), 200)});

// ---- tools ----------------------------------------------------------------------------------------
const writeInput = {request_id: id, expected_version: versionStamp};
function output(readOnly, props) {
  const base = {status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: versionStamp};
  const schema = obj({...base, ...props});
  if (!readOnly) schema.properties.duplicate = {const: true}; // present only on a retried request_id (Core receipt)
  return schema;
}
const tools = [];
function tool(name, readOnly, description, input, out, requiredInput) {
  const props = readOnly ? input : {...input, ...writeInput};
  const required = [...(requiredInput || []), ...(readOnly ? [] : ['request_id', 'expected_version'])];
  tools.push({name: APP + '.' + name, description, read_only: readOnly, scope: APP + '.' + name,
    resource_target: 'current account', inputSchema: obj(props, required), outputSchema: output(readOnly, out)});
}
const filter = obj({nutrient: nutrientId, op: oneOfValues('lt', 'lte', 'gt', 'gte'), value: num, per: oneOfValues('serving', '100g')});
const readingInput = {weight: num, systolic: num, diastolic: num, pulse: num, glucose: num, value: num, context: oneOfValues(...GLUCOSE_CONTEXTS)};
const limitInput = {type: 'object', properties: {minimum: nullable(num), maximum: nullable(num)}, required: [], additionalProperties: false};

tool('diary.get', true, '', {date}, {});   // completed below, once the areas have declared their views
tool('diary.range', true,
  'Summarize each date from `from` to `to` (inclusive, at most 92 days): day status, live entry count, energy, nutrients over or under the targets in effect that day, whether a note exists, whether a fast touches the day, and the phase of the menstrual cycle while the person tracks it (otherwise null).',
  {from: date, to: date}, {from: date, to: date, days: arr(obj({date, status: oneOfValues('open', 'completed', 'reopened'),
    entries: int(0), energy: num, over: arr(comparedId, COMPARED), under: arr(comparedId, COMPARED), has_note: bool, fasting: bool, cycle_phase: nullable(oneOfValues('period', 'follicular', 'luteal'))}), 92)},
  ['from', 'to']);
tool('foods.search', true,
  'Search loggable foods by name in the catalog (USDA foods, packaged products and restaurant items among them), active custom foods and active recipes. Case, accents, apostrophes and hyphens do not matter, singular and plural match each other, and every query word must appear. source narrows the search: common (USDA Foundation, SR Legacy and Survey foods), branded (packaged products by label), restaurant (restaurant and fast-food items), survey (the USDA Survey set, foods as eaten), beverages (every drink), supplements (protein powders and shakes, nutrition drinks, meal replacements and electrolyte mixes; USDA lists no vitamin pills), custom, recipes or favorites; scope (all, catalog, custom, recipes) is the older form, give one of the two. category keeps one food category. filters keep foods by a nutrient per serving or per 100 g; foods that do not report it are excluded. sort "relevance" ranks names whose first comma segment is the query, then names starting with it as a word (or whose first two segments are its words in another order, or, for a brand, whose product starts with it), then names containing it as a word, then other matches; within these, generic foods come before branded ones, then fewer comma segments, then the shorter name. "recent" lists the most recently updated custom foods and recipes first (catalog foods last), "name" is alphabetical. Default: "recent" for an empty query in custom or recipes, the latest favourite first for an empty query in favorites, otherwise "relevance" (alphabetical when the query is empty). include_archived also lists archived custom foods and recipes; `status` tells them apart, and they cannot be logged until they are restored.',
  {query: str(0, 200), scope: oneOfValues('all', 'catalog', 'custom', 'recipes'),
    source: oneOfValues('common', 'branded', 'restaurant', 'survey', 'beverages', 'supplements', 'custom', 'recipes', 'favorites'), category, filters: arr(filter, 10),
    limit: {type: 'integer', minimum: 1, maximum: 50}, sort: oneOfValues('relevance', 'recent', 'name', 'name_desc'), include_archived: bool},
  {items: arr(searchItem, 50), total: int(0)}, []);
tool('foods.get', true,
  'Read one food version (default: latest) of a catalog food (fdc-*, or rst-* for a restaurant item), custom food (cf-*) or recipe (rcp-*): nutrients per 100 g (absent = not reported), portions, every valid unit and the version list. When `per` is serving, the restaurant publishes no weight: the nutrients are per serving, grams are null and serving is the only unit.',
  {food_id: id, version: int(1)}, {food: foodView}, ['food_id']);
tool('recipes.list', true, 'List recipes, most recently updated first, with servings and energy per serving. Archived recipes are listed only when requested.',
  {include_archived: bool}, {recipes: arr(recipeRow, 1000)}, []);
tool('recipes.get', true, 'Read one recipe version (default: latest) with its ingredients (amount, weight, energy and the portions of each food), the serving, the note and the nutrition per serving.',
  {recipe_id: id, version: int(1)}, {recipe: recipeView}, ['recipe_id']);
tool('targets.get', true,
  'Read the targets in effect on a date (default: today): energy, macros and each nutrient minimum/maximum with who set it (default, self or professional) and whether it overrides a professional limit, plus the profile facts the defaults use on that date (age, latest weight, pregnancy or lactation). A macro split in effect gives protein, fat and carbs (or net_carbs, a row of its own for a person who counts net carbs) a `target` in grams: a day is within it up to 10% either way, a professional\'s limit still holds, and the general range for that macro does not apply.',
  {date}, {date, version_id: nullable(id), effective_from: nullable(date), rows: arr(targetRow, COMPARED),
    energy: energyTarget, macros: macroTarget,
    defaults_source: obj({group: nullable(id), sources: arr(obj({id, title: str(1, 300), url: str(1, 500)}), 60)}),
    profile: profileView});
tool('targets.history', true, 'List every target version in effect order (effective_from, then creation), optionally only versions that set one nutrient.',
  {nutrient: nutrientId}, {versions: arr(targetVersionOut, 500)}, []);
tool('biometrics.list', true, 'List body readings (weight, blood pressure, glucose and every other measure of measures.list, custom ones included) whose local date is from `from` to `to` (inclusive, at most 92 days), oldest first, with values in the original and the preferred unit.',
  {from: date, to: date, kind: measureKind}, {from: date, to: date, readings: arr(readingView, 10000)},
  ['from', 'to']);

tool('entries.add', false,
  'Log a food to a meal on a date. The entry pins the food version (default: latest), so later corrections never change it. Unit is g, kg, oz, lb or a portion label of that version; a restaurant food without a published weight takes only its serving. `time` (HH:MM) is when it was eaten, if the person wants it kept.',
  {date, meal, food_id: id, food_version: int(1), amount: num, unit, time: clock}, {entry: entryView}, ['date', 'meal', 'food_id', 'amount', 'unit']);
tool('entries.update', false, 'Change the amount, unit, meal, date or time eaten of a live entry (`time` null takes the time off). Each change is kept in the entry history.',
  {entry_id: id, amount: num, unit, meal, date, time: nullable(clock)}, {entry: entryView}, ['entry_id']);
tool('entries.delete', false, 'Delete an entry. It keeps its history with state `deleted` and no longer counts in totals.',
  {entry_id: id}, {entry: entryView}, ['entry_id']);
tool('entries.copy', false,
  'Copy the live entries of a whole day, or of one meal (to `to_meal`, default the same meal), to another date. The same date is allowed only for a meal copied to another meal. Copies keep the food versions of the originals.',
  {from_date: date, meal, to_date: date, to_meal: meal}, {entries: arr(entryView, 2000)}, ['from_date', 'to_date']);
tool('days.set_note', false, 'Set the note of a day (an empty string clears it).', {date, note: str(0, 2000)}, {day: dayView}, ['date', 'note']);
tool('days.complete', false, 'Mark a day complete. A completed day refuses entry and note writes until it is reopened.', {date}, {day: dayView}, ['date']);
tool('days.reopen', false, 'Reopen a completed day.', {date}, {day: dayView}, ['date']);
tool('foods.create_custom', false,
  'Create a custom food from a serving and its nutrients per serving (energy, protein, fat and carbs required). Active custom-food names are unique regardless of case. Values no food can have are refused (implausible_value): more than 9.5 kcal a gram, fat, carbs, protein, alcohol and water that weigh more than the serving, a part above its whole (fiber or sugars above carbs, saturated fat above fat), sodium or another mineral heavier than the food. tags are up to 10 words to file it under; a search finds it by them.',
  {name: str(1, 200), category, serving: obj({label: unit, grams: nonneg}), nutrients: map(NUTRIENTS, nonneg, REQUIRED_NUTRIENTS), tags: arr(str(1, 30), 10)},
  {food: foodView}, ['name', 'category', 'serving', 'nutrients']);
tool('foods.update_custom', false,
  'Create the next version of an active custom food. Given nutrients replace the old ones and are per the (new) serving; otherwise the per-100 g values are kept. tags replaces all tags. Earlier versions stay unchanged.',
  {food_id: id, name: str(1, 200), category, serving: obj({label: unit, grams: nonneg}), nutrients: map(NUTRIENTS, nonneg, REQUIRED_NUTRIENTS), tags: arr(str(1, 30), 10)},
  {food: foodView}, ['food_id']);
tool('foods.archive_custom', false, 'Archive a custom food. It can no longer be logged, copied or used as an ingredient; logged entries keep it.',
  {food_id: id}, {food: foodView}, ['food_id']);
tool('foods.restore_custom', false, 'Bring an archived custom food back, as it was, so it can be logged, changed and used again. Refused when an active custom food has its name (duplicate_name). foods.search with source custom and include_archived lists the archived ones.',
  {food_id: id}, {food: foodView}, ['food_id']);
tool('targets.set', false,
  'Create a target version (always recorded as set_by self) effective from a date. Nutrient limits: a number sets, null clears, an absent side is unchanged. `reason` is kept with the version. It is required to loosen a limit, or to replace an energy or macro target, that a professional set (override_reason_required); such a version is marked override.',
  {effective_from: date, nutrients: {type: 'object', additionalProperties: limitInput}, energy: obj({kcal: num}), macros: obj({
    mode: oneOfValues('grams', 'percent'), protein: num, carbs: num, fat: num}), reason: str(1, 500)},
  {target_version: targetVersionOut}, ['effective_from']);
tool('biometrics.add', false,
  'Record a reading: weight (weight; kg or lb), blood_pressure (systolic, diastolic, optional pulse; mmHg), glucose (glucose and context; mg/dL or mmol/L), or any other measure with `value`, custom measures (kind = its cm- id) included. measures.list gives every kind with its units and plausible range. Implausible values are refused; the original unit is kept. `taken_at` defaults to the current time. `group` puts the reading into a diary group, beside its foods; without it the diary lists it under Biometrics. A weight more than 15% away from the last one of the 30 days before it is refused with confirm_needed, which names the earlier one; `confirmed` true saves it.',
  {kind: measureKind, taken_at: instant, unit: readingUnit, group: meal, confirmed: bool, ...readingInput},
  {reading: readingView}, ['kind', 'unit']);
tool('biometrics.update', false, 'Change the time, unit, values, context or diary group of a reading (`group` null puts it back under Biometrics). A new unit needs its value too. A weight far from the one before it needs `confirmed`, as in biometrics.add.',
  {reading_id: id, taken_at: instant, unit: readingUnit, group: nullable(meal), confirmed: bool, ...readingInput}, {reading: readingView}, ['reading_id']);
tool('biometrics.delete', false, 'Delete a reading. The removed reading is returned.', {reading_id: id}, {reading: readingView}, ['reading_id']);

// ---- write or check -------------------------------------------------------------------------------
// ---- feature areas --------------------------------------------------------------------------------
// The devices that have sent readings, the same list wherever it is shown.
const deviceList = arr(obj({label: str(1, 120), readings: int(1), last_at: instant, kinds: arr(str(1, 80), 200, 1)}), 200);
const views = {deviceList, nutrientValues, missingCounts, lackingShares, per100, serving, foodSummary, entryView, dayView, readingView, foodView, recipeView, recipeRow,
  targetVersionOut, targetRow, energyTarget, macroTarget, profileView, searchItem, account, ingredientView};
for (const name of ['activity', 'body', 'meals', 'reports', 'sharing', 'cycle']) {
  const added = require('./contract/' + name + '.cjs')({P, area, views, tool, event});
  events.oneOf.push(...added.events);
  Object.assign(views, added.views);
}
// diary.get shows a part of every area, so its output is declared last.
const diaryGet = tools.find(t => t.name === APP + '.diary.get');
diaryGet.description = 'Read one diary day (default: today in the profile time zone): live entries by meal, exercise, biometric readings, fasts and water; nutrient totals with the number of entries that miss each nutrient; every target judged by the version in effect that day; energy eaten, burned and left; repeating items still due; target scores and nutrient balances; and the display settings.';
diaryGet.outputSchema = output(true, {date, today: date, now: instant, account, day: dayView,
  meals: obj(Object.fromEntries(MEALS.map(m => [m, arr(entryView, 2000)]))), biometrics: arr(readingView, 500),
  exercise: arr(views.exerciseView, 500), fasts: arr(views.fastView, 50), water: views.waterView,
  totals: obj({nutrients: nutrientValues, missing: missingCounts, lacking: lackingShares, entries: int(0)}),
  targets: obj({version_id: nullable(id), effective_from: nullable(date), plan: views.planView, rows: arr(diaryRow, COMPARED)}),
  energy: obj({consumed: num, parts: {...arr(obj({id: oneOfValues('protein', 'carbs', 'net_carbs', 'fat', 'alcohol', 'fiber', 'sugar_alcohol', 'allulose', 'fructose', 'other'), name: str(1, 60), grams: nullable(num), kcal: {type: 'integer'}}), 10, 3),
    description: 'Where the energy comes from, in whole kcal that add up to consumed: the macros, then alcohol, the fiber and the like that net carbs leave out, and `other`, what the foods\' own energy values differ by (it can be below 0).'}, target: nullable(num), remaining: nullable(num), exercise: num, balance: nullable(num)}),
  expenditure: views.expenditureView,
  macros: obj({mode: nullable(oneOfValues('grams', 'percent')), carbs_as: oneOfValues('total', 'net'), protein: macroProgress, carbs: macroProgress, fat: macroProgress}),
  repeats_due: arr(views.repeatDueView, 200), cycle: views.cycleView, analysis: views.analysisView, settings: area.settings});

// The agent operations and both policy profiles follow the tool list.
const contribution = JSON.parse(fs.readFileSync(path.join(root, 'contribution/contribution.json'), 'utf8'));
const agentInterface = contribution.interfaces.find(i => i.audience.includes('agent'));
agentInterface.operations = tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}));
const policies = {scenario: {allow: tools.filter(t => t.read_only).map(t => t.name), constraints: {}}, sandbox: {allow: tools.map(t => t.name), constraints: {}}};

const files = {
  'tools.json': tools,
  'schemas/seed.schema.json': seed,
  'schemas/events.schema.json': events,
  'schemas/state.schema.json': state,
  'contribution/contribution.json': contribution,
  'fixtures/policies.json': policies
};
function main(check) {
  const drift = [];
  for (const [file, value] of Object.entries(files)) {
    const target = path.join(root, file), text = JSON.stringify(value, null, 2) + '\n';
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push(file); }
    else fs.writeFileSync(target, text);
  }
  if (drift.length) { console.error('Generated file drift: ' + drift.join(', ') + '. Run node tools/build-tools.cjs.'); process.exitCode = 1; }
  else console.log((check ? 'Checked ' : 'Wrote ') + Object.keys(files).join(', ') + ' (' + tools.length + ' tools).');
}
module.exports = {NUTRIENTS, TARGET_NUTRIENTS, MEALS, MASS_UNITS, files};
if (require.main === module) main(process.argv.includes('--check'));
