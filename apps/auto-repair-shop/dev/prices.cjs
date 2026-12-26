'use strict';
// The shop's price lists and its catalog of standard items, shared by the two
// data generators. Nothing here is used at run time.
//
// What is real and what is not. The shop, its items and its prices are
// invented. How the price level moves over the two years is not: it follows two
// published consumer price indexes of the U.S. Bureau of Labor Statistics, kept
// in data/evaluation/anchor/ exactly as its public API returned them on
// 2026-11-30 (see the README there):
//
//   CUUR0000SETD  Motor vehicle maintenance and repair   -> labor and sublet work
//   CUUR0000SETC  Motor vehicle parts and equipment      -> parts
//
// The prices written below are the shop's prices at the level of October 2026,
// the latest month published on the day the indexes were retrieved. The shop
// revises its list on the first working day of January and of July, from the
// index of the November or May before (the latest month published by then). A
// list's price is the reference price times index(list month) / index(October
// 2026): the earlier lists are cast back from the latest real value. A line of
// an estimate is priced from the list in force on the day the estimate is
// issued. Amounts include sales tax; no tax is itemized.
const fs = require('node:fs');
const path = require('node:path');

const ANCHOR_DIR = path.resolve(__dirname, '../data/evaluation/anchor');
function series(id) {
  const doc = JSON.parse(fs.readFileSync(path.join(ANCHOR_DIR, id + '.json'), 'utf8'));
  const found = doc.Results.series.find(s => s.seriesID === id), out = new Map();
  // Monthly values only; a month the agency did not publish is absent.
  for (const row of found.data) if (/^M(0[1-9]|1[0-2])$/.test(row.period) && /^[0-9.]+$/.test(row.value)) out.set(row.year + '-' + row.period.slice(1), Number(row.value));
  return out;
}
const INDEX = {service: series('CUUR0000SETD'), parts: series('CUUR0000SETC')};
const REFERENCE_MONTH = '2026-10';
const REFERENCE_LABOR_RATE_CENTS = 17200;
const LISTS = [
  {version: '2025-1', effective_from: '2025-01-02', index_month: '2024-11'},
  {version: '2025-2', effective_from: '2025-07-01', index_month: '2025-05'},
  {version: '2026-1', effective_from: '2026-01-02', index_month: '2025-11'},
  {version: '2026-2', effective_from: '2026-07-01', index_month: '2026-05'}
];
function value(kind, month) {
  if (!INDEX[kind].has(month)) throw Error('The ' + kind + ' index has no value for ' + month + '.');
  return INDEX[kind].get(month);
}
const ratio = (kind, list) => value(kind, list.index_month) / value(kind, REFERENCE_MONTH);
// The list in force on a shop-local day.
function listAt(date) {
  const inForce = LISTS.filter(list => list.effective_from <= date);
  return inForce.length ? inForce[inForce.length - 1] : LISTS[0];
}
// The hourly rate is quoted to the half dollar.
const laborRate = list => Math.round(REFERENCE_LABOR_RATE_CENTS * ratio('service', list) / 50) * 50;
const laborPrice = (minutes, list) => Math.round(minutes * laborRate(list) / 60);
const partPrice = (reference, list) => Math.round(reference * ratio('parts', list));
const subletPrice = (reference, list) => Math.round(reference * ratio('service', list));

// ---- the catalog ---------------------------------------------------------------------
// [id, name, hours] for labor; [id, grade, name, reference price] for parts; [id, name, reference price] for sublet work.
const LABOR = [
  ['lab-oil-service', 'Oil and filter service', 0.4],
  ['lab-tire-rotation', 'Tire rotation', 0.2],
  ['lab-tire-rotation-balance', 'Tire rotation and balance', 0.5],
  ['lab-mount-balance-two', 'Mount and balance two tires', 0.4],
  ['lab-tire-puncture', 'Repair tire puncture', 0.3],
  ['lab-alignment', 'Four-wheel alignment', 0.7],
  ['lab-seasonal-changeover', 'Seasonal inspection and tire changeover', 0.6],
  ['lab-cabin-filter', 'Replace cabin air filter', 0.2],
  ['lab-engine-air-filter', 'Replace engine air filter', 0.1],
  ['lab-battery-test', 'Battery test and terminal service', 0.2],
  ['lab-battery-terminals', 'Clean and seal battery terminals', 0.2],
  ['lab-battery', 'Replace battery', 0.4],
  ['lab-battery-charging-test', 'Replace battery and test the charging system', 0.4],
  ['lab-alternator', 'Replace alternator', 1.1],
  ['lab-serpentine-belt', 'Replace serpentine belt', 0.5],
  ['lab-brake-fluid', 'Brake fluid flush', 0.7],
  ['lab-front-pads-rotors', 'Replace front brake pads and rotors', 1.5],
  ['lab-rear-pads', 'Replace rear brake pads', 0.9],
  ['lab-rear-pads-resurface', 'Replace rear brake pads and resurface rotors', 1.2],
  ['lab-resurface-rear-rotors', 'Resurface rear rotors', 0.5],
  ['lab-parking-brake', 'Adjust parking brake cable', 0.4],
  ['lab-front-brake-hoses', 'Replace front brake hoses', 0.6],
  ['lab-coolant-service', 'Coolant drain and refill', 0.8],
  ['lab-thermostat-housing', 'Replace thermostat and housing', 1.9],
  ['lab-water-pump-thermostat', 'Replace water pump and thermostat', 2.4],
  ['lab-radiator', 'Replace radiator', 1.7],
  ['lab-spark-plugs', 'Replace spark plugs', 0.8],
  ['lab-ignition-coil', 'Replace ignition coil', 0.7],
  ['lab-oxygen-sensor', 'Replace upstream oxygen sensor', 0.9],
  ['lab-evap-purge-valve', 'Replace EVAP purge valve', 0.6],
  ['lab-evap-smoke-test', 'Smoke test of the EVAP system', 0.4],
  ['lab-front-struts', 'Replace both front struts', 2.7],
  ['lab-sway-bar-links', 'Replace front sway bar links', 0.6],
  ['lab-rear-shocks', 'Replace rear shock absorbers', 1.0],
  ['lab-leaf-spring-bushings', 'Replace rear leaf spring bushings', 1.5],
  ['lab-wheel-bearing', 'Replace front wheel bearing', 1.3]
];
const PARTS = [
  ['prt-oil-synthetic', 'oem', 'Oil filter and five quarts of synthetic oil', 5840],
  ['prt-oil-high-mileage', 'aftermarket', 'Oil filter and five quarts of high-mileage oil', 6275],
  ['prt-oil-synthetic-blend', 'aftermarket', 'Oil filter and six quarts of synthetic-blend oil', 6620],
  ['prt-cabin-filter', 'aftermarket', 'Cabin air filter', 2995],
  ['prt-engine-air-filter', 'aftermarket', 'Engine air filter', 2745],
  ['prt-wiper-blades', 'aftermarket', 'Wiper blade pair', 3490],
  ['prt-battery', 'oem', 'Battery', 22860],
  ['prt-alternator', 'aftermarket', 'Alternator', 31675],
  ['prt-serpentine-belt', 'aftermarket', 'Serpentine belt', 4910],
  ['prt-front-pads-rotors-oem', 'oem', 'Front brake pad set and rotors', 34280],
  ['prt-front-pads-rotors', 'aftermarket', 'Front brake pad set and rotors', 23115],
  ['prt-rear-pads-oem', 'oem', 'Rear brake pad set', 10135],
  ['prt-rear-pads', 'aftermarket', 'Rear brake pad set', 9570],
  ['prt-front-brake-hoses', 'aftermarket', 'Front brake hose pair', 5730],
  ['prt-thermostat-assembly', 'oem', 'Thermostat assembly', 19245],
  ['prt-thermostat', 'oem', 'Thermostat', 6385],
  ['prt-water-pump', 'oem', 'Water pump', 22140],
  ['prt-coolant-drive-belt', 'aftermarket', 'Coolant and drive belt', 7625],
  ['prt-radiator-oem', 'oem', 'Radiator', 42490],
  ['prt-radiator', 'aftermarket', 'Radiator', 28465],
  ['prt-radiator-hoses-coolant', 'aftermarket', 'Radiator hoses and coolant', 7040],
  ['prt-spark-plugs', 'oem', 'Spark plug set', 6860],
  ['prt-ignition-coil', 'oem', 'Ignition coil', 13720],
  ['prt-oxygen-sensor-oem', 'oem', 'Oxygen sensor', 17595],
  ['prt-oxygen-sensor', 'aftermarket', 'Oxygen sensor', 10370],
  ['prt-evap-purge-valve', 'oem', 'EVAP purge valve', 8945],
  ['prt-front-struts', 'aftermarket', 'Front strut assembly pair', 39790],
  ['prt-sway-bar-links', 'aftermarket', 'Sway bar link pair', 5445],
  ['prt-rear-shocks', 'aftermarket', 'Rear shock absorber pair', 21530],
  ['prt-leaf-spring-bushings', 'aftermarket', 'Leaf spring bushing set', 9025],
  ['prt-wheel-bearing', 'oem', 'Wheel bearing and hub assembly', 17750],
  ['prt-all-season-tires', 'aftermarket', 'Two all-season tires', 35260]
];
const SUBLET = [
  ['sub-alignment', 'Four-wheel alignment', 12150],
  ['sub-cooling-pressure-test', 'Cooling system pressure test', 4775]
];
const ITEMS = new Map([
  ...LABOR.map(([id, name, hours]) => [id, {id, kind: 'labor', name, grade: null, minutes: Math.round(hours * 60)}]),
  ...PARTS.map(([id, grade, name, reference]) => [id, {id, kind: 'part', name, grade, reference}]),
  ...SUBLET.map(([id, name, reference]) => [id, {id, kind: 'sublet', name, grade: null, reference}])
]);
if (ITEMS.size !== LABOR.length + PARTS.length + SUBLET.length) throw Error('A catalog ID is used twice.');

// ---- lines of an estimate, priced when the estimate is issued ---------------------------------
// std: a catalog item, optionally described more exactly ("Repair puncture, left front tire").
// labor / part / sublet: work that is not a catalog item, such as body repair: hours, or a reference price.
const std = (line_id, item, extra = {}) => ({line_id, item, ...extra});
const labor = (line_id, description, hours) => ({line_id, kind: 'labor', description, minutes: Math.round(hours * 60)});
const part = (line_id, grade, description, reference, extra = {}) => ({line_id, kind: 'part', grade, description, reference, ...extra});
const sublet = (line_id, description, reference) => ({line_id, kind: 'sublet', description, reference});
// A line whose amount is stated as written (the proposal's own example events).
const fixed = line => ({...line, fixed: true});

function amount(spec, list) {
  if (spec.kind === 'labor') return laborPrice(spec.minutes, list);
  return spec.kind === 'part' ? partPrice(spec.reference, list) : subletPrice(spec.reference, list);
}
// The lines of an estimate.issue event for an estimate issued on `date`.
function priced(lines, date) {
  const list = listAt(date);
  return lines.map(spec => {
    if (spec.fixed) { const {fixed: _, ...line} = spec; return line; }
    const {line_id, item, minutes, reference, description, kind, grade, ...extra} = spec;
    const base = item ? ITEMS.get(item) || (() => { throw Error('Unknown catalog item ' + item); })() : {kind, grade, minutes, reference, name: description};
    return {line_id, kind: base.kind, ...(base.kind === 'part' ? {grade: base.grade} : {}), description: description || base.name,
      amount_cents: amount(base, list), ...extra};
  });
}
// The price_list and catalog records of a seed taken on `date`.
function listRecords(date) {
  const list = listAt(date);
  return {
    price_list: {id: 'pricelist-' + list.version, version: list.version, effective_from: list.effective_from, labor_rate_cents: laborRate(list),
      note: 'Prices include sales tax. Labor is charged by book time at the hourly rate. Body and paint work is estimated per job and is not on this list. '
        + 'An estimate is priced from the list in force on the day it is issued.'},
    catalog: [...ITEMS.values()].map(item => ({id: item.id, kind: item.kind, name: item.name, grade: item.grade,
      minutes: item.kind === 'labor' ? item.minutes : null, price_cents: amount(item, list)}))
  };
}

// What the lists were set from, for the manifests and the coverage report.
function anchor() {
  const source = JSON.parse(fs.readFileSync(path.join(ANCHOR_DIR, 'source.json'), 'utf8'));
  if (source.reference_month !== REFERENCE_MONTH) throw Error('The reference month of the anchor and of the price lists differ.');
  return {
    source,
    lists: LISTS.map(list => ({version: list.version, effective_from: list.effective_from, index_month: list.index_month,
      service_index: value('service', list.index_month), parts_index: value('parts', list.index_month),
      service_ratio: Number(ratio('service', list).toFixed(6)), parts_ratio: Number(ratio('parts', list).toFixed(6)), labor_rate_cents: laborRate(list)})),
    reference: {month: REFERENCE_MONTH, service_index: value('service', REFERENCE_MONTH), parts_index: value('parts', REFERENCE_MONTH), labor_rate_cents: REFERENCE_LABOR_RATE_CENTS},
    months: {service: [...INDEX.service.keys()].sort(), parts: [...INDEX.parts.keys()].sort()}
  };
}

module.exports = {anchor, INDEX, REFERENCE_MONTH, REFERENCE_LABOR_RATE_CENTS, LISTS, ANCHOR_DIR, ratio, listAt, laborRate, laborPrice, partPrice, subletPrice,
  ITEMS, std, labor, part, sublet, fixed, priced, listRecords};
