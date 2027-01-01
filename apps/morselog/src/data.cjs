'use strict';
// Package data (read-only at run time): data/catalog.json, nutrients.json, dri.json and plausibility.json.
// Each file is read once, relative to this package, and indexed. Nothing outside the package is read.
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'data');
const FILES = {catalog: 'catalog.json', nutrients: 'nutrients.json', dri: 'dri.json', plausibility: 'plausibility.json'};
let cache = null;

const readFile = key => JSON.parse(fs.readFileSync(path.join(DIR, FILES[key]), 'utf8'));

// catalog.json holds each food's nutrients as comma-separated text in the order of `nutrient_ids` (empty = not reported)
// and its portions as [label, grams]; a food's nutrient object is made the first time it is read. `name` is the short display
// name; `s` is the source's own full description, left out when it is the same.
function unpack(catalog) {
  const ids = catalog.nutrient_ids.split(' ');
  return catalog.foods.map(f => new CatalogFood(f, catalog.releases[f.r].id, ids));
}
class CatalogFood {
  #packed; #ids; #values = null; #portions = null;
  constructor(f, release, ids) {
    this.id = f.id; this.version = 1; this.release = release; this.name = f.name; this.category = f.c; this.per = f.per || 'g';
    this.#packed = f; this.#ids = ids;
  }
  get fdc_id() { return this.id.startsWith('fdc-') ? Number(this.id.slice(4)) : null; }   // a restaurant's own item (rst-) has none
  get source_name() { return this.#packed.s || this.name; }
  get nutrients() {
    if (!this.#values) {
      this.#values = {};
      this.#packed.n.split(',').forEach((x, i) => { if (x !== '') this.#values[this.#ids[i]] = Number(x); });
    }
    return this.#values;
  }
  get packed() { return this.#packed.n; }   // nutrient values as text, in nutrient_ids order: one column can be read without unpacking
  get portions() { return this.#portions ||= this.#packed.p.map(([label, grams]) => ({label, grams})); }
}

function build() {
  const catalog = readFile('catalog'), nutrients = readFile('nutrients'), dri = readFile('dri'), plausibility = readFile('plausibility');
  const registry = [...nutrients.nutrients].sort((a, b) => a.order - b.order);
  const foodList = unpack(catalog), foods = new Map(foodList.map(f => [f.id, f]));
  return {
    registry,                                                   // nutrients in display order
    nutrient: new Map(registry.map(n => [n.id, n])),
    releases: new Map((catalog.releases || []).map(r => [r.id, r])),
    categories: new Map((catalog.categories || []).map(c => [c.id, c])),
    foods,                                                      // catalog foods by id (each at version 1)
    foodList,
    nutrient_ids: catalog.nutrient_ids.split(' '),              // the order of a food's packed values
    dri,
    bounds: plausibility.bounds
  };
}
function get() {
  if (!cache) cache = build();
  return cache;
}

module.exports = {get, unpack, DIR};
