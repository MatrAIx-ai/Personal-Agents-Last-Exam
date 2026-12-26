'use strict';
// The fixed catalogue: stores, products and reviews ship with the App and never change during a run. What does change
// (prices, stock, sales, terms, issued codes) is kept in the run's own state and read through pricing.cjs.
const freeze = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); } return value; };
const stores = freeze(require('../data/catalog/stores.json')), products = freeze(require('../data/catalog/products.json')), reviews = freeze(require('../data/catalog/reviews.json'));
const storeById = new Map(stores.map(s => [s.store_id, s])), productById = new Map(products.map(p => [p.product_id, p])), variantById = new Map();
for (const p of products) for (const v of p.variants) variantById.set(v.variant_id, {product: p, variant: v});
const reviewsByProduct = new Map(products.map(p => [p.product_id, []]));
for (const r of reviews) reviewsByProduct.get(r.product_id).push(r);
const ratings = new Map([...reviewsByProduct].map(([id, rows]) => [id, {count: rows.length, average: rows.length ? Math.round(rows.reduce((n, r) => n + r.rating, 0) / rows.length * 10) / 10 : null}]));
const CATEGORIES = freeze([
  ['Furniture', [['sofas', 'Sofas'], ['chairs', 'Chairs'], ['ottomans', 'Ottomans'], ['stools', 'Stools'], ['tables', 'Tables'], ['desks', 'Desks'], ['storage', 'Storage'], ['beds', 'Beds'], ['headboards', 'Headboards']]],
  ['Lighting', [['table-lamps', 'Table lamps'], ['floor-lamps', 'Floor lamps'], ['wall-lights', 'Wall lights'], ['ceiling-lights', 'Ceiling lights']]],
  ['Decor', [['rugs', 'Rugs'], ['wall-art', 'Wall art'], ['mirrors', 'Mirrors'], ['clocks', 'Clocks'], ['vases', 'Vases'], ['planters', 'Planters']]],
  ['Bed & bath', [['pillows', 'Pillows'], ['throws', 'Throws'], ['sheets', 'Sheets'], ['bedding', 'Bedding'], ['towels', 'Towels']]],
  ['Outdoor', [['outdoor-furniture', 'Outdoor furniture'], ['outdoor-cushions', 'Outdoor cushions']]],
  ['Shoes & bags', [['womens-shoes', "Women's shoes"], ['mens-shoes', "Men's shoes"], ['bags', 'Bags']]],
  ['Jewelry', [['rings', 'Rings'], ['earrings', 'Earrings'], ['necklaces', 'Necklaces'], ['bracelets', 'Bracelets']]]
].map(([name, rows]) => ({name, categories: rows.map(([category, label]) => ({category, label}))})));
const categoryLabel = new Map(CATEGORIES.flatMap(d => d.categories.map(c => [c.category, c.label]))), departmentOf = new Map(CATEGORIES.flatMap(d => d.categories.map(c => [c.category, d.name])));
module.exports = {stores, products, reviews, storeById, productById, variantById, reviewsByProduct, ratings, CATEGORIES, categoryLabel, departmentOf};
