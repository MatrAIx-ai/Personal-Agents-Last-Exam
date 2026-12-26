#!/usr/bin/env node
'use strict';
// Joins data/ingredients.txt to USDA FoodData Central (SR Legacy, April 2018, public
// domain) and writes data/nutrition.json: the six nutrients per 100 g for each FDC ID
// used. Needs the bulk JSON from https://fdc.nal.usda.gov/download-datasets, kept locally.
//   node scripts/build-nutrition.cjs FoodData_Central_sr_legacy_food_json_2018-04.json
const fs = require('node:fs'), path = require('node:path');
const {readIngredients} = require('./build-catalog.cjs');
const NUTRIENTS = {1008: 'kcal', 1003: 'protein_g', 1004: 'fat_g', 1005: 'carbs_g', 1093: 'sodium_mg', 1092: 'potassium_mg'};
const file = process.argv[2];
if (!file) throw Error('Usage: build-nutrition.cjs SR_LEGACY_JSON');
const foods = new Map(Object.values(JSON.parse(fs.readFileSync(file, 'utf8')))[0].map(f => [f.fdcId, f]));
const out = {};
for (const i of readIngredients()) {
  const f = foods.get(i.fdc_id);
  if (!f) throw Error(`${i.ingredient_id}: FDC ${i.fdc_id} is not in the file`);
  const n = {};
  for (const x of f.foodNutrients) { const k = NUTRIENTS[x.nutrient.id]; if (k && x.amount != null) n[k] = x.amount; }
  for (const k of Object.values(NUTRIENTS)) if (n[k] == null) throw Error(`${i.ingredient_id}: FDC ${i.fdc_id} has no ${k}`);
  out[i.fdc_id] = {description: f.description, per_100g: Object.fromEntries(Object.values(NUTRIENTS).map(k => [k, n[k]]))};
}
const target = path.join(__dirname, '../data/nutrition.json');
fs.writeFileSync(target, JSON.stringify(out, null, 1) + '\n');
console.log(`Wrote ${Object.keys(out).length} USDA foods for ${readIngredients().length} ingredients.`);
