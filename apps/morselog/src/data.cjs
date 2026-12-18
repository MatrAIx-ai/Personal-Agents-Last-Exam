'use strict';
// Package data (read-only at run time): data/catalog.json, nutrients.json, dri.json and plausibility.json.
// Each file is read once, relative to this package, and indexed. Nothing outside the package is read.
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'data');
const FILES = {catalog: 'catalog.json', nutrients: 'nutrients.json', dri: 'dri.json', plausibility: 'plausibility.json'};
let cache = null;

const readFile = key => JSON.parse(fs.readFileSync(path.join(DIR, FILES[key]), 'utf8'));

function build() {
  const catalog = readFile('catalog'), nutrients = readFile('nutrients'), dri = readFile('dri'), plausibility = readFile('plausibility');
  const registry = [...nutrients.nutrients].sort((a, b) => a.order - b.order);
  const foods = new Map(catalog.foods.map(f => [f.id, f]));
  return {
    registry,                                                   // nutrients in display order
    nutrient: new Map(registry.map(n => [n.id, n])),
    releases: new Map((catalog.releases || []).map(r => [r.id, r])),
    categories: new Map((catalog.categories || []).map(c => [c.id, c])),
    foods,                                                      // catalog foods by id (each at version 1)
    foodList: catalog.foods,
    dri,
    bounds: plausibility.bounds
  };
}
function get() {
  if (!cache) cache = build();
  return cache;
}

module.exports = {get, DIR};
