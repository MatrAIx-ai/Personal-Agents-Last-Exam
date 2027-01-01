'use strict';
// Package data (read-only at run time), read once per process and never changed:
//   data/specialties.json, data/visit-reasons.json       the 72 specialties and the visit reasons
//   data/zcta.json                                       ZIP centroids of the ten metros (Census Gazetteer)
//   data/places.json                                     towns, boroughs and neighborhoods of the ten metros with a point each
//   data/catalog/index.json, data/catalog/<metro>.json   the clinician catalog; a metro is read on its first use
// Nothing outside the package is read. The business tests load a folder of invented clinicians with useCatalog(); no
// tool, run option or environment variable reaches it, so a run always shows the package catalog.
const fs = require('node:fs');
const path = require('node:path');
const {createStore} = require('./store.cjs');
const {fold} = require('./common.cjs');

const DIR = path.join(__dirname, '..', 'data');
const CATALOG_DIR = path.join(DIR, 'catalog');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

let base = null;
function readBase() {
  let specialtiesFile, reasonsFile;
  try { specialtiesFile = readJson(path.join(DIR, 'specialties.json')); reasonsFile = readJson(path.join(DIR, 'visit-reasons.json')); }
  catch (e) { throw Object.assign(new Error('Package data is missing or unreadable: ' + e.message), {code: 'invalid_configuration'}); }
  const specialties = [...specialtiesFile.specialties].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
  const reasons = reasonsFile.reasons;
  return {specialties, specialty: new Map(specialties.map(s => [s.id, s])), reasons, reason: new Map(reasons.map(r => [r.id, r]))};
}

const readOnce = () => (base = base || readBase());
const reasons = () => readOnce().reasons;

// A table of the package, or the one beside a test catalog when it has its own.
const table = name => { const own = path.join(current, name), file = current !== CATALOG_DIR && fs.existsSync(own) ? own : path.join(DIR, name); return fs.existsSync(file) ? readJson(file) : null; };
// "<metro>|<name>" -> the places of that name, nearest to the city's center first, by each of their spellings.
function byName(places) {
  const map = new Map();
  for (const p of places) for (const name of new Set([p.name, ...p.aka].map(fold))) { const k = p.metro_id + '|' + name; if (map.has(k)) map.get(k).push(p); else map.set(k, [p]); }
  return map;
}

const packages = new Map();   // catalog folder -> package data
let current = CATALOG_DIR;
function get() {
  let p = packages.get(current);
  if (!p) {
    readOnce();
    const places = (table('places.json') || {places: []}).places;
    p = {...base, zcta: new Map(table('zcta.json').zctas.map(z => [z.zip, z])), places, placesOf: byName(places), store: createStore(current, base)};
    packages.set(current, p);
  }
  return p;
}
function useCatalog(dir) { current = dir ? path.resolve(dir) : CATALOG_DIR; }

module.exports = {get, reasons, useCatalog, DIR, CATALOG_DIR};
