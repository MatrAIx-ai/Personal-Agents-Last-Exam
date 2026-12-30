'use strict';
// Read-only hotel dataset. dataset/hotels.json, dataset/rates.json and dataset/rules.json are the single
// source of truth for every city, property, rate, points price and availability fact; they are loaded once
// per process and shared by every run. Nothing here writes. Run-specific changes (events) live in the
// account data under `overlay` and are applied on top by src/pricing.cjs.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const DIR = path.join(__dirname, '../dataset');
let cache = null;
function load() {
  if (cache) return cache;
  const read = name => { const bytes = fs.readFileSync(path.join(DIR, name)); return { bytes, json: JSON.parse(bytes.toString('utf8')) }; };
  const hotels = read('hotels.json'), rates = read('rates.json'), rules = read('rules.json');
  const sha = crypto.createHash('sha256');
  for (const f of [hotels, rates, rules]) sha.update(f.bytes);
  const properties = new Map(hotels.json.properties.map(p => [p.property_id, p]));
  const cities = new Map(hotels.json.cities.map(c => [c.city_id, c]));
  const byCityDate = new Map(), byProperty = new Map(), byId = new Map();
  for (const r of rates.json.records) {
    const k = `${r.city_id}|${r.stay_date}`;
    if (!byCityDate.has(k)) byCityDate.set(k, []);
    byCityDate.get(k).push(r);
    if (!byProperty.has(r.property_id)) byProperty.set(r.property_id, []);
    byProperty.get(r.property_id).push(r);
    byId.set(r.record_id, r);
  }
  cache = {
    dataset_id: hotels.json.dataset_id, version: hotels.json.version, sha256: sha.digest('hex'),
    hotels: hotels.json, records: rates.json.records, rules: rules.json.rules,
    properties, cities, byCityDate, byProperty, byId
  };
  return cache;
}
const city = id => load().cities.get(id) || null;
const property = id => load().properties.get(id) || null;
const recordsFor = (cityId, date) => load().byCityDate.get(`${cityId}|${date}`) || [];
// The record for one property on one stay date. A property can appear in several city searches on the
// same date (fallback results), and the crawl read some of them more deeply than others. With a city, that
// city's record; without one, the record that holds the most: bookable cash rates first, then a bookable
// points price, then the nearest search.
const depth = r => (r.status === 'bookable' && r.rates.length ? 4 : 0) + (r.status === 'bookable' && r.points_state === 'bookable' && r.points != null ? 2 : 0) + (r.status === 'bookable' ? 1 : 0);
function recordForProperty(propertyId, date, cityId) {
  const all = (load().byProperty.get(propertyId) || []).filter(r => r.stay_date === date);
  if (!all.length) return null;
  return (cityId && all.find(r => r.city_id === cityId)) || all.slice().sort((a, b) => depth(b) - depth(a) || (a.distance_mi ?? 999) - (b.distance_mi ?? 999) || a.city_id.localeCompare(b.city_id))[0];
}
const datesForProperty = id => [...new Set((load().byProperty.get(id) || []).map(r => r.stay_date))].sort();
function findCity(q) {
  if (!q) return null;
  const s = String(q).trim().toLowerCase();
  const d = load();
  if (d.cities.has(s)) return d.cities.get(s);
  return d.hotels.cities.find(c => c.name.toLowerCase() === s || `${c.name}, ${c.state}`.toLowerCase() === s || `${c.name} ${c.state}`.toLowerCase() === s) || null;
}
module.exports = { load, city, property, recordsFor, recordForProperty, datesForProperty, findCity };
