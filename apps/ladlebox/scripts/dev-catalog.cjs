#!/usr/bin/env node
'use strict';
// Development catalog: the smoke fixture's twelve recipes spread over every week
// from 2025w01 to 2027w05, for exercising the generator before the collected
// catalog is built. Not an evaluation dataset.
const fs = require('node:fs'), path = require('node:path');
const T = require('../src/time.cjs');
const m = require('../fixtures/minimal.json');
const ingredients = [...m.catalog.ingredients, {ingredient_id: 'ing-cilantro', name: 'Cilantro', contains: [], may_contain: [], category: 'produce', fdc_id: null, nutrition_per_100g: null}];
const ids = m.catalog.recipes.map(r => r.recipe_id);
const menus = [];
for (let w = '2025w01', k = 0; T.weeksBetween(w, '2027w05') >= 0; w = T.addWeeks(w, 1), k++) {
  const published = T.iso(T.zonedInstant(T.mondayOf(T.addWeeks(w, -5)), '00:00', 'America/Los_Angeles'), 'America/Los_Angeles');
  menus.push({week_id: w, published_at: published, recipe_ids: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(j => ids[(k * 5 + j) % ids.length]).filter((x, i, a) => a.indexOf(x) === i), provenance: 'synthetic'});
}
const catalog = {catalog_id: 'dev-catalog', policy: m.policy, ingredients, recipes: m.catalog.recipes, menus,
  price_tables: m.catalog.price_tables, price_table_drafts: m.catalog.price_table_drafts, offers: m.catalog.offers,
  substitutions: [{from: 'ing-sunflower-seed-butter', to: 'ing-peanut-butter', reason: 'supplier shortage'}, {from: 'ing-cashews', to: 'ing-peanut-butter', reason: 'supplier shortage'},
    {from: 'ing-egg-noodles', to: 'ing-jasmine-rice', reason: 'supplier shortage'}, {from: 'ing-cheddar', to: 'ing-sour-cream', reason: 'quality check'}]};
const out = process.argv[2] || path.join(require('node:os').tmpdir(), 'ladlebox-dev-catalog.json');
fs.writeFileSync(out, JSON.stringify(catalog, null, 2));
console.log('Wrote ' + out + ' with ' + menus.length + ' menus');
