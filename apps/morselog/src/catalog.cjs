'use strict';
// The USDA FoodData Central catalog (package data, every food at version 1) plus the corrections stored
// in account state. A correction never edits a version: it creates the next one, so entries pinned to an
// older version keep their values and are reported with `catalog_corrected: true`.
const data = require('./data.cjs');
const nutrients = require('./nutrients.cjs');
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

// A catalog food's serving is its first FDC portion, or 100 g when FDC lists none.
function catalogServing(portions) {
  const p = portions[0];
  return p ? {label: p.label, grams: p.grams, amount: 1, unit: p.label} : {label: '100 g', grams: 100, amount: 100, unit: 'g'};
}

// Resolve version `v` of catalog food `id` with the corrections up to that version applied.
function catalogVersion(index, id, v) {
  const food = base(id), list = index.get(id) || [], latest = 1 + list.length;
  if (v > latest || v < 1) fail('not_found', 'This catalog food has no such version.');
  const values = {...food.nutrients}, applied = list.slice(0, v - 1), last = applied[applied.length - 1];
  for (const c of applied) values[c.nutrient] = c.value;
  const release = data.get().releases.get(food.release);
  return {
    id, version: v, latest_version: latest, kind: 'catalog', name: food.name, category: food.category, status: 'active',
    nutrients: values, portions: food.portions, serving: catalogServing(food.portions),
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
  if (!base(food_id)) fail('not_found', 'No catalog food has this ID.');
  const info = nutrients.info(nutrient);
  if (!info) fail('invalid_nutrient', 'Unknown nutrient.');
  if (corrected.unit !== info.unit) fail('invalid_event', 'The corrected value must use the nutrient unit (' + info.unit + ').');
  const from = 1 + (correctionIndex(state).get(food_id) || []).length;
  const record = {id: nextId(state, 'catalog_correction'), food_id, from_version: from, to_version: from + 1, nutrient,
    value: store(corrected.value), unit: info.unit, per: '100 g', note, at: event.at};
  state.catalog_corrections.push(record);
  log(ctx, 'morselog.catalog_corrected', {record_id: record.id, food_id, to_version: record.to_version});
  return state;
}

module.exports = {base, isCatalogId, correctionIndex, catalogVersion, catalogServing, applyCorrection};
