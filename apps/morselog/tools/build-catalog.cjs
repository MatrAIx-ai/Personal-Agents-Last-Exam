#!/usr/bin/env node
'use strict';
// Build data/catalog.json and data/nutrients.json from two USDA FoodData Central (FDC) CSV releases.
//
// Build time only: nothing here is loaded at run time. Node built-ins only, no network, deterministic
// (fixed-seed PRNG, sorted inputs). The two release archives are read straight from the raw folder after
// their SHA-256 is checked against the values recorded below, so the output depends only on those bytes.
//
//   node tools/build-catalog.cjs --raw <raw/fdc>           build; write data files, <raw>/parsed.jsonl and
//                                                          the generated block of data/PROVENANCE.md; check
//   node tools/build-catalog.cjs --check                   check the committed data files (no raw folder)
//   node tools/build-catalog.cjs --check --raw <raw/fdc>   also rebuild in memory and require identical bytes
//
// Selection (see data/PROVENANCE.md for the counts):
//   1. every Foundation food that passes the rules below;
//   2. then SR Legacy, stratified by FDC food group (largest-remainder apportionment of the remaining quota,
//      proportional to each group's eligible pool), with the must-include foods counted in their group first.
// Rules for both releases: no Fast Foods / Restaurant Foods / Baby Foods group (Branded Foods are never
// read); no brand names (an all-caps token of 3+ letters other than USDA/NFS/BBQ/NLEA, or a listed mixed-case
// brand); no "industrial" items; energy, protein, fat and carbohydrate present and not negative; names
// unique (case- and space-insensitive; Foundation wins over SR, a must-include over the sample).
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(APP_DIR, 'data');
const OUT = {
  catalog: path.join(DATA_DIR, 'catalog.json'),
  nutrients: path.join(DATA_DIR, 'nutrients.json'),
  manifest: path.join(DATA_DIR, 'catalog-manifest.json'),
  provenance: path.join(DATA_DIR, 'PROVENANCE.md')
};
const TARGET_TOTAL = 1500;
const SEED = 20261218;
const SIZE_LIMIT = 1.5 * 1024 * 1024;
const RETRIEVED = '2026-12-18';
const PARSED_KIND = 'catalog_foods';

// The two releases. `sha256` is the archive as downloaded on RETRIEVED; a different file stops the build.
const RELEASES = [
  {id: 'fdc-foundation-2026-10', dataset: 'Foundation Foods', published: '2026-10-29',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip',
    retrieved: RETRIEVED, sha256: 'c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a',
    archive: 'foundation-2026-10-29/FoodData_Central_foundation_food_csv_2026-10-29.zip',
    root: 'FoodData_Central_foundation_food_csv_2026-10-29/', members: 'foundation_food.csv', fdcTotal: 424},
  {id: 'fdc-sr-legacy-2018-04', dataset: 'SR Legacy', published: '2018-04',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip',
    retrieved: RETRIEVED, sha256: 'b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0',
    archive: 'sr-legacy-2018-04/FoodData_Central_sr_legacy_food_csv_2018-04.zip',
    root: 'FoodData_Central_sr_legacy_food_csv_2018-04/', members: 'sr_legacy_food.csv', fdcTotal: 7793}
];

// The nutrient registry: fixed ids, display order, and FDC nutrient ids (first one present wins).
// FDC unit codes are checked against nutrient.csv of each release at build time.
const NUTRIENTS = [
  ['energy', 'Energy', 'kcal', 'general', [1008, 2047, 2048]],
  ['alcohol', 'Alcohol', 'g', 'general', [1018]],
  ['caffeine', 'Caffeine', 'mg', 'general', [1057]],
  ['water', 'Water', 'g', 'general', [1051]],
  ['carbs', 'Carbs', 'g', 'carbohydrates', [1005]],
  ['fiber', 'Fiber', 'g', 'carbohydrates', [1079]],
  ['sugars', 'Sugars', 'g', 'carbohydrates', [2000, 1063]],
  ['fat', 'Fat', 'g', 'lipids', [1004]],
  ['saturated', 'Saturated', 'g', 'lipids', [1258]],
  ['monounsaturated', 'Monounsaturated', 'g', 'lipids', [1292]],
  ['polyunsaturated', 'Polyunsaturated', 'g', 'lipids', [1293]],
  ['trans', 'Trans fats', 'g', 'lipids', [1257]],
  ['cholesterol', 'Cholesterol', 'mg', 'lipids', [1253]],
  ['protein', 'Protein', 'g', 'protein', [1003]],
  ['vitamin_a', 'Vitamin A', 'µg', 'vitamins', [1106]],
  ['vitamin_c', 'Vitamin C', 'mg', 'vitamins', [1162]],
  ['vitamin_d', 'Vitamin D', 'µg', 'vitamins', [1114]],
  ['vitamin_e', 'Vitamin E', 'mg', 'vitamins', [1109]],
  ['vitamin_k', 'Vitamin K', 'µg', 'vitamins', [1185]],
  ['thiamin', 'Thiamin (B1)', 'mg', 'vitamins', [1165]],
  ['riboflavin', 'Riboflavin (B2)', 'mg', 'vitamins', [1166]],
  ['niacin', 'Niacin (B3)', 'mg', 'vitamins', [1167]],
  ['vitamin_b6', 'Vitamin B6', 'mg', 'vitamins', [1175]],
  ['folate', 'Folate', 'µg', 'vitamins', [1190, 1177]],
  ['vitamin_b12', 'Vitamin B12', 'µg', 'vitamins', [1178]],
  ['calcium', 'Calcium', 'mg', 'minerals', [1087]],
  ['copper', 'Copper', 'mg', 'minerals', [1098]],
  ['iron', 'Iron', 'mg', 'minerals', [1089]],
  ['magnesium', 'Magnesium', 'mg', 'minerals', [1090]],
  ['phosphorus', 'Phosphorus', 'mg', 'minerals', [1091]],
  ['potassium', 'Potassium', 'mg', 'minerals', [1092]],
  ['selenium', 'Selenium', 'µg', 'minerals', [1103]],
  ['sodium', 'Sodium', 'mg', 'minerals', [1093]],
  ['zinc', 'Zinc', 'mg', 'minerals', [1095]]
].map(([id, name, unit, group, fdc], i) => ({id, name, unit, group, order: i + 1, fdc}));
const UNIT_CODE = {kcal: 'KCAL', g: 'G', mg: 'MG', 'µg': 'UG'};
const MACROS = ['energy', 'protein', 'fat', 'carbs'];

// FDC food groups (food_category.description) -> Morselog categories. Each icon key names a GUI SVG.
const CATEGORIES = [
  ['baked-goods', 'Baked Goods', ['Baked Products']],
  ['beef', 'Beef', ['Beef Products']],
  ['beverages', 'Beverages', ['Beverages', 'Alcoholic Beverages']],
  ['cereals', 'Breakfast Cereals', ['Breakfast Cereals']],
  ['dairy-eggs', 'Dairy and Eggs', ['Dairy and Egg Products']],
  ['fats-oils', 'Fats and Oils', ['Fats and Oils']],
  ['fish-seafood', 'Fish and Seafood', ['Finfish and Shellfish Products']],
  ['fruits', 'Fruits', ['Fruits and Fruit Juices']],
  ['grains-pasta', 'Grains and Pasta', ['Cereal Grains and Pasta']],
  ['lamb-veal-game', 'Lamb, Veal and Game', ['Lamb, Veal, and Game Products']],
  ['legumes', 'Legumes', ['Legumes and Legume Products']],
  ['meals-sides', 'Meals and Side Dishes', ['Meals, Entrees, and Side Dishes']],
  ['native-foods', 'American Indian and Alaska Native Foods', ['American Indian/Alaska Native Foods']],
  ['nuts-seeds', 'Nuts and Seeds', ['Nut and Seed Products']],
  ['pork', 'Pork', ['Pork Products']],
  ['poultry', 'Poultry', ['Poultry Products']],
  ['sausages-deli', 'Sausages and Deli Meats', ['Sausages and Luncheon Meats']],
  ['snacks', 'Snacks', ['Snacks']],
  ['soups-sauces', 'Soups and Sauces', ['Soups, Sauces, and Gravies']],
  ['spices-herbs', 'Spices and Herbs', ['Spices and Herbs']],
  ['sweets', 'Sweets', ['Sweets']],
  ['vegetables', 'Vegetables', ['Vegetables and Vegetable Products']]
].map(([id, name, groups]) => ({id, name, icon: id, groups}));
const GROUP_TO_CATEGORY = new Map(CATEGORIES.flatMap(c => c.groups.map(g => [g, c.id])));
const EXCLUDED_GROUPS = new Set(['Fast Foods', 'Restaurant Foods', 'Baby Foods', 'Branded Food Products Database',
  'Quality Control Materials']);

// Brand rules. SR writes most brands in capitals (rule 1). Acronyms that are not brands are allowed:
// USDA (grades, the Food Distribution Program), NFS ("not further specified"), BBQ (a cooking style) and,
// in portion labels, NLEA (the labelling-law serving size).
const ACRONYM_ALLOW = new Set(['USDA', 'NFS', 'BBQ', 'NLEA']);
// Rule 2: mixed-case brand and product names found by reading every SR/Foundation description that has a
// capitalised word after its first word (hand-checked 2026-12-18). Matched case-sensitively on word edges.
const BRAND_NAMES = ["Andrea's", 'Archway', 'Azumaya', 'Bimbo', 'Brownberry', 'Continental Mills', 'Creamsicle',
  'Crunchmaster', 'Gamesa', 'George Weston', 'Glutino', 'Goldfish', 'Goya', 'Heinz', 'Hormel', 'Interstate Brands',
  'Kraft', 'Krusteaz', 'La Moderna', 'La Ricura', 'Lean Pockets', 'Little Debbie', 'Martha White', "Mary's Gone",
  'Mckee', 'Mission Foods', 'Monster', 'Muscle Milk', 'Nabisco', 'Nasoya', 'Natreon', 'Oreo', 'Oscar Mayer',
  'Pepperidge Farm', 'Pillsbury', 'Post', 'Powerade', 'Propel', 'Ready Crust', 'Reddi Wip', 'Ritz', "Rudi's",
  'Sage Valley', 'Schar', 'Shake N Bake', 'Snackwell', 'Spam', 'Stove Top', 'Thomas', "Udi's", "Van's", 'Vitasoy',
  'Weight Watcher', 'Wonder'];
const BRAND_RE = new RegExp('(^|[^A-Za-z])(' + BRAND_NAMES.map(b => b.replace(/[.*+?^${}()|[\]\\']/g, '\\$&')).join('|') +
  ")(?![A-Za-z])");

// Foods the seed and the Cronometer comparison need (closest FDC equivalents of what was logged there).
const MUST_INCLUDE = [
  // The 2026-11-16 diary day, in diary order.
  ['diary', 'steel-cut-oats-cooked', 173905, 'FDC has no cooked steel-cut oats; this is oats cooked with water (same 234 g cup)'],
  ['diary', 'banana-raw', 173944],
  ['diary', 'coffee-brewed', 171890],
  ['diary', 'milk-2pct', 746778, 'Foundation; SR 171267 has the same name and is dropped as a duplicate'],
  ['diary', 'chicken-breast-roasted', 171477],
  ['diary', 'brown-rice-cooked', 169704],
  ['diary', 'broccoli-boiled', 169967],
  ['diary', 'olive-oil', 171413, 'the Foundation olive oils lack energy and carbohydrate, so they are not eligible'],
  ['diary', 'salmon-atlantic-wild-cooked', 171998],
  ['diary', 'sweet-potato-baked', 168483],
  ['diary', 'spinach-raw', 168462],
  ['diary', 'greek-yogurt-nonfat', 170894, 'SR, 34 of 34 nutrients; Foundation 330137 (29 of 34) is also in the catalog'],
  ['diary', 'almonds-raw', 170567, 'SR "Nuts, almonds" is raw almonds; Foundation 2346393 (raw, 21 of 34) is also in'],
  ['diary', 'apple-raw-with-skin', 171688],
  // Recipe ingredients (overnight oats, chicken stir-fry, lentil soup).
  ['recipe', 'rolled-oats', 173904],
  ['recipe', 'chia-seeds', 170554],
  ['recipe', 'milk-2pct', 746778],
  ['recipe', 'milk-whole', 746782],
  ['recipe', 'honey', 169640],
  ['recipe', 'maple-syrup', 169661],
  ['recipe', 'chicken-breast-raw', 171077],
  ['recipe', 'bell-pepper-red-raw', 170108],
  ['recipe', 'soy-sauce', 174277],
  ['recipe', 'vegetable-oil', 172370],
  ['recipe', 'canola-oil', 172336],
  ['recipe', 'carrots-raw', 170393],
  ['recipe', 'celery-raw', 2346405, 'Foundation; SR 169988 has the same name and is dropped as a duplicate'],
  ['recipe', 'onion-raw', 170000],
  ['recipe', 'onion-cooked', 170001],
  ['recipe', 'lentils-boiled', 172421],
  ['recipe', 'vegetable-broth', 171583],
  // Apple foods, so a search for "apple" lists well over 15 (Foundation adds its 7 apple foods).
  ...[171689, 168202, 168204, 167793, 168203, 168201, 173928, 171691, 173930, 171694, 171695, 171696, 173933,
    167771, 175011, 175032, 169601, 168816].map(id => ['apple', 'apple-' + id, id])
].map(([role, key, fdc, note]) => ({role, key, fdc, note: note || null}));

// ---------------------------------------------------------------------------------------------------------
// Small helpers: zip reading, CSV parsing, PRNG, number rounding, JSON layout.

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// Minimal reader for a plain (non-zip64) archive: the central directory gives each member's offset.
function openZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error(file + ': not a zip archive');
  const count = buf.readUInt16LE(eocd + 10), entries = new Map();
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(file + ': bad central directory');
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), csize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    entries.set(buf.toString('utf8', p + 46, p + 46 + nlen), {method, crc, csize, size, local});
    p += 46 + nlen + xlen + clen;
  }
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    read(name) {
      const e = entries.get(name);
      if (!e) throw new Error(file + ': missing member ' + name);
      const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28);
      const raw = buf.subarray(start, start + e.csize);
      const out = e.method === 0 ? Buffer.from(raw) : e.method === 8 ? zlib.inflateRawSync(raw) : null;
      if (!out || out.length !== e.size || crc32(out) !== e.crc) throw new Error(file + ': cannot read ' + name);
      return out.toString('utf8');
    }
  };
}

// RFC 4180 CSV (FDC quotes every field). Calls onRow(object, recordNumber) for each data record;
// recordNumber counts data records from 1 (the header is record 0).
function parseCsv(text, onRow) {
  let i = 0, field = '', row = [], header = null, n = 0, quoted = false;
  const end = () => {
    row.push(field); field = '';
    if (!header) header = row.map(h => h.replace(/^﻿/, ''));
    else if (row.length > 1 || row[0] !== '') { const o = {}; header.forEach((h, k) => { o[h] = row[k] === undefined ? '' : row[k]; }); onRow(o, ++n); }
    row = [];
  };
  while (i < text.length) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') end();
    else if (ch !== '\r') field += ch;
    i++;
  }
  if (field !== '' || row.length) end();
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sig4 = x => (x === 0 ? 0 : Number(x.toPrecision(4)));
const nameKey = s => s.trim().replace(/\s+/g, ' ').toLowerCase();

// JSON with 2-space indent for the structure and one compact line per item of the listed arrays,
// so the file stays small and diffs stay one line per food.
function layout(obj, compactArrays) {
  const lines = ['{'];
  const keys = Object.keys(obj);
  keys.forEach((k, idx) => {
    const v = obj[k], comma = idx < keys.length - 1 ? ',' : '';
    if (Array.isArray(v) && compactArrays.includes(k)) {
      lines.push('  ' + JSON.stringify(k) + ': [');
      v.forEach((item, j) => lines.push('    ' + JSON.stringify(item) + (j < v.length - 1 ? ',' : '')));
      lines.push('  ]' + comma);
    } else {
      lines.push('  ' + JSON.stringify(k) + ': ' + JSON.stringify(v, null, 2).replace(/\n/g, '\n  ') + comma);
    }
  });
  lines.push('}');
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------------------
// Reading one release.

function brandReason(text) {
  const caps = (text.match(/[A-Za-z]+/g) || []).filter(t => t.length >= 3 && t === t.toUpperCase() && !ACRONYM_ALLOW.has(t));
  if (caps.length) return 'all-caps token ' + caps[0];
  const m = text.match(BRAND_RE);
  return m ? 'brand name ' + m[2] : null;
}

const MASS_LABEL = /^(\d+(\.\d+)?\s*)?(g|grams?|kg|oz|ounces?|lb|lbs|pounds?)$/i;
const UNIT_ABBR = {tablespoon: 'tbsp', teaspoon: 'tsp', milliliter: 'ml'};
const soften = s => (/^[A-Z][a-z]+$/.test(s) ? s.toLowerCase() : s);

// A readable household-measure label from one food_portion row, or null with a reason.
function portionLabel(row, unitNames) {
  const amount = Number(row.amount), grams = Number(row.gram_weight);
  if (!(grams > 0)) return {skip: 'no gram weight'};
  if (!(amount > 0)) return {skip: 'amount missing or 0'};
  const unit = unitNames.get(row.measure_unit_id) || 'undetermined';
  const base = unit === 'undetermined' ? '' : soften(UNIT_ABBR[unit] || unit);
  const parts = [base, row.portion_description.trim(), row.modifier.trim()].filter(Boolean).map((s, i) => (i ? soften(s) : s));
  if (!parts.length) return {skip: 'no description'};
  const label = (amount === 1 ? '' : String(amount) + ' ') + parts.join(', ');
  if (MASS_LABEL.test(label)) return {skip: 'mass unit (always available)'};
  if (brandReason(label)) return {skip: 'brand in label'};
  return {label, grams};
}

function loadRelease(raw, rel, log) {
  const file = path.join(raw, rel.archive);
  if (!fs.existsSync(file)) throw new Error('missing archive ' + file + ' (download it from ' + rel.url + ')');
  const zip = openZip(file);
  if (zip.sha256 !== rel.sha256) throw new Error(file + ': SHA-256 ' + zip.sha256 + ' differs from the recorded ' + rel.sha256);
  const csv = name => zip.read(rel.root + name);
  const categories = new Map();
  parseCsv(csv('food_category.csv'), r => categories.set(r.id, r.description));
  const units = new Map();
  parseCsv(csv('measure_unit.csv'), r => units.set(r.id, r.name));
  const nutrientDefs = new Map();
  parseCsv(csv('nutrient.csv'), r => nutrientDefs.set(Number(r.id), {name: r.name, unit: r.unit_name}));
  const members = new Set();
  parseCsv(csv(rel.members), r => members.add(r.fdc_id));
  const foods = new Map();
  parseCsv(csv('food.csv'), (r, n) => {
    if (members.has(r.fdc_id)) foods.set(r.fdc_id, {fdc_id: Number(r.fdc_id), description: r.description, group: categories.get(r.food_category_id) || '(none)', published: r.publication_date, row: n, nutrients: new Map(), portions: []});
  });
  parseCsv(csv('food_nutrient.csv'), r => {
    const f = foods.get(r.fdc_id);
    if (f && r.amount !== '') f.nutrients.set(Number(r.nutrient_id), {amount: Number(r.amount), id: Number(r.id)});
  });
  parseCsv(csv('food_portion.csv'), r => {
    const f = foods.get(r.fdc_id);
    if (f) f.portions.push(r);
  });
  log(`${rel.id}: ${members.size} foods listed in ${rel.members}, ${foods.size} found in food.csv`);
  return {rel, foods, units, nutrientDefs, members: members.size};
}

// ---------------------------------------------------------------------------------------------------------
// Turning FDC rows into catalog foods, and selecting.

// Total folate (1177) equals folate DFE (1190) only when no folic acid was added. For an enriched or
// fortified food that lacks 1190, folate is left absent rather than understated.
const ADDED_FOLIC = name => /\b(enriched|fortified)\b/i.test(name.replace(/\b(unenriched|not fortified|unfortified)\b/gi, ''));

function toFood(src, f) {
  const nutrients = {}, used = [], fallback = {};
  let negative = null, folateWithheld = false;
  for (const n of NUTRIENTS) {
    const fid = n.fdc.find(id => f.nutrients.has(id));
    if (fid === undefined) continue;
    if (n.id === 'folate' && fid === 1177 && ADDED_FOLIC(f.description)) { folateWithheld = true; continue; }
    const {amount, id} = f.nutrients.get(fid);
    if (amount < 0) { negative = negative || n.id; continue; }
    nutrients[n.id] = sig4(amount);
    used.push(id);
    if (fid !== n.fdc[0]) fallback[n.id] = fid;
  }
  const portions = [], seen = new Set(), dropped = {};
  const rows = [...f.portions].sort((a, b) => (Number(a.seq_num || 1e9) - Number(b.seq_num || 1e9)) || (Number(a.id) - Number(b.id)));
  const portionRows = [];
  for (const row of rows) {
    const p = portionLabel(row, src.units);
    if (p.skip) { dropped[p.skip] = (dropped[p.skip] || 0) + 1; continue; }
    const key = p.label.toLowerCase();
    if (seen.has(key)) { dropped['duplicate label'] = (dropped['duplicate label'] || 0) + 1; continue; }
    seen.add(key);
    portions.push({label: p.label, grams: p.grams});
    portionRows.push(Number(row.id));
  }
  return {
    food: {id: 'fdc-' + f.fdc_id, version: 1, fdc_id: f.fdc_id, release: src.rel.id, name: f.description.trim(),
      category: GROUP_TO_CATEGORY.get(f.group), nutrients, portions},
    meta: {group: f.group, published: f.published, row: f.row, nutrientRows: used, portionRows, negative, fallback, dropped, folateWithheld}
  };
}

function screen(src, f) {
  if (EXCLUDED_GROUPS.has(f.group)) return 'excluded food group';
  if (!GROUP_TO_CATEGORY.has(f.group)) return 'unmapped food group';
  if (brandReason(f.description)) return 'brand name';
  if (/\bindustrial\b/i.test(f.description)) return 'industrial item';
  return null;
}

// Largest-remainder apportionment of `total` over `sizes`, with per-group floors (must-includes).
function apportion(total, sizes, floors) {
  const alloc = new Map(), fixed = new Set();
  for (;;) {
    let left = total, pool = 0;
    for (const [g] of sizes) if (fixed.has(g)) left -= alloc.get(g);
    for (const [g, s] of sizes) if (!fixed.has(g)) pool += s;
    const share = [...sizes].filter(([g]) => !fixed.has(g)).map(([g, s]) => {
      const exact = pool ? left * s / pool : 0;
      return {g, s, base: Math.floor(exact), frac: exact - Math.floor(exact)};
    });
    let rest = left - share.reduce((a, x) => a + x.base, 0);
    share.sort((a, b) => (b.frac - a.frac) || (b.s - a.s) || (a.g < b.g ? -1 : 1));
    for (const x of share) { alloc.set(x.g, Math.min(x.s, x.base + (rest > 0 ? 1 : 0))); if (rest > 0) rest--; }
    const under = share.filter(x => alloc.get(x.g) < (floors.get(x.g) || 0));
    if (!under.length) return alloc;
    for (const x of under) { alloc.set(x.g, floors.get(x.g)); fixed.add(x.g); }
  }
}

function build(raw, log) {
  const sources = RELEASES.map(rel => loadRelease(raw, rel, log));
  const unitProblems = [];
  for (const src of sources) for (const n of NUTRIENTS) for (const id of n.fdc) {
    const def = src.nutrientDefs.get(id);
    if (!def) unitProblems.push(`${src.rel.id}: nutrient ${id} (${n.id}) missing from nutrient.csv`);
    else if (def.unit.toUpperCase() !== UNIT_CODE[n.unit]) unitProblems.push(`${src.rel.id}: nutrient ${id} is ${def.unit}, registry says ${n.unit}`);
  }
  if (unitProblems.length) throw new Error('nutrient ids do not match nutrient.csv:\n  ' + unitProblems.join('\n  '));

  const stats = {releases: {}, exclusions: {}, fallbacks: {}, portionsDropped: {}};
  const mustIds = new Set(MUST_INCLUDE.map(m => String(m.fdc)));
  const names = new Map(), selected = [], metaById = new Map();
  const pools = [];
  for (const src of sources) {
    const ex = stats.exclusions[src.rel.id] = {};
    const bump = k => { ex[k] = (ex[k] || 0) + 1; };
    const eligible = [];
    for (const f of [...src.foods.values()].sort((a, b) => a.fdc_id - b.fdc_id)) {
      const why = screen(src, f);
      if (why) { bump(why); continue; }
      const built = toFood(src, f);
      if (built.meta.negative && MACROS.includes(built.meta.negative)) { bump('negative ' + built.meta.negative + ' value'); continue; }
      if (!MACROS.every(m => m in built.food.nutrients)) { bump('missing energy, protein, fat or carbohydrate'); continue; }
      eligible.push(built);
    }
    pools.push({src, eligible, bump});
  }
  // Foundation first (all of it), then SR must-includes, then the SR sample, deduplicating names in that order.
  const take = (built, bump) => {
    const key = nameKey(built.food.name);
    if (names.has(key)) { bump('duplicate name'); return false; }
    names.set(key, built.food.id);
    selected.push(built.food); metaById.set(built.food.id, built.meta);
    return true;
  };
  const [foundation, sr] = pools;
  for (const b of foundation.eligible) take(b, foundation.bump);
  // SR candidates after removing names already taken (so the strata are sized on what can be taken).
  const srCand = [], srMust = [];
  for (const b of sr.eligible) {
    if (names.has(nameKey(b.food.name))) { sr.bump('duplicate name'); continue; }
    (mustIds.has(String(b.food.fdc_id)) ? srMust : srCand).push(b);
  }
  // Exact duplicates inside SR: keep the must-include, else the lowest FDC id.
  const seenSr = new Set(srMust.map(b => nameKey(b.food.name)));
  const srUnique = [];
  for (const b of srCand) { const k = nameKey(b.food.name); if (seenSr.has(k)) { sr.bump('duplicate name'); continue; } seenSr.add(k); srUnique.push(b); }
  const quota = TARGET_TOTAL - selected.length;
  const byGroup = new Map(), floors = new Map();
  for (const b of [...srMust, ...srUnique]) if (!byGroup.has(b.meta.group)) byGroup.set(b.meta.group, {must: [], rest: []});
  for (const b of srMust) byGroup.get(b.meta.group).must.push(b);
  for (const b of srUnique) byGroup.get(b.meta.group).rest.push(b);
  const groups = [...byGroup.keys()].sort();
  const sizes = new Map(groups.map(g => [g, byGroup.get(g).must.length + byGroup.get(g).rest.length]));
  for (const g of groups) floors.set(g, byGroup.get(g).must.length);
  const alloc = apportion(quota, sizes, floors);
  const rand = mulberry32(SEED);
  const srStrata = [];
  for (const g of groups) {
    const {must, rest} = byGroup.get(g);
    const order = [...rest];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const want = alloc.get(g);
    const picked = [...must, ...order.slice(0, Math.max(0, want - must.length))];
    for (const b of picked) take(b, sr.bump);
    const notDrawn = sizes.get(g) - picked.length;
    if (notDrawn) stats.exclusions[sr.src.rel.id]['not drawn in the stratified sample'] =
      (stats.exclusions[sr.src.rel.id]['not drawn in the stratified sample'] || 0) + notDrawn;
    srStrata.push({group: g, eligible: sizes.get(g), must_include: must.length, allocated: want, selected: picked.length});
  }
  const missingMust = MUST_INCLUDE.filter(m => !metaById.has('fdc-' + m.fdc));
  if (missingMust.length) throw new Error('must-include foods not selected (excluded or duplicate): ' + missingMust.map(m => m.key + ' ' + m.fdc).join(', '));

  selected.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.fdc_id - b.fdc_id));
  for (const src of sources) {
    const mine = selected.filter(f => f.release === src.rel.id);
    stats.releases[src.rel.id] = {fdc_total: src.rel.fdcTotal, listed_in_archive: src.members, eligible: pools.find(p => p.src === src).eligible.length, selected: mine.length};
  }
  for (const f of selected) {
    const m = metaById.get(f.id);
    for (const [nid, fid] of Object.entries(m.fallback)) { const k = `${nid} from ${fid}`; stats.fallbacks[k] = (stats.fallbacks[k] || 0) + 1; }
    for (const [k, v] of Object.entries(m.dropped)) stats.portionsDropped[k] = (stats.portionsDropped[k] || 0) + v;
  }
  return {sources, selected, metaById, stats, srStrata, quota};
}

// ---------------------------------------------------------------------------------------------------------
// Output.

function outputs(result) {
  const {selected, metaById, stats, srStrata, sources} = result;
  const usedCats = new Set(selected.map(f => f.category));
  const categories = CATEGORIES.filter(c => usedCats.has(c.id)).map(({id, name, icon}) => ({id, name, icon}))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  const catalog = {
    schema: 'morselog.catalog.v1',
    releases: RELEASES.map(({id, dataset, published, url, retrieved, sha256}) => ({id, dataset, published, url, retrieved, sha256})),
    categories,
    foods: selected
  };
  const nutrients = {schema: 'morselog.nutrients.v1', nutrients: NUTRIENTS};
  const catalogText = layout(catalog, ['categories', 'foods']);
  const nutrientsText = layout(nutrients, ['nutrients']);

  const byCategory = {};
  for (const c of categories) byCategory[c.id] = {};
  for (const f of selected) byCategory[f.category][f.release] = (byCategory[f.category][f.release] || 0) + 1;
  const mustRows = MUST_INCLUDE.map(m => {
    const f = selected.find(x => x.fdc_id === m.fdc);
    return {role: m.role, key: m.key, id: f.id, release: f.release, name: f.name, portions: f.portions.map(p => p.label), note: m.note};
  });
  const appleCount = selected.filter(f => /apple/i.test(f.name)).length;
  const appleToken = selected.filter(f => /\bapples?\b/i.test(f.name)).length;
  const folateWithheld = selected.filter(f => metaById.get(f.id).folateWithheld).map(f => f.id);
  const manifest = {
    schema: 'morselog.catalog-manifest.v1',
    note: 'Written by tools/build-catalog.cjs; describes data/catalog.json. Not loaded at run time.',
    target_total: TARGET_TOTAL, prng: 'mulberry32', seed: SEED,
    catalog: {foods: selected.length, bytes: Buffer.byteLength(catalogText), sha256: crypto.createHash('sha256').update(catalogText).digest('hex')},
    releases: RELEASES.map(r => ({id: r.id, dataset: r.dataset, published: r.published, url: r.url, sha256: r.sha256, ...stats.releases[r.id]})),
    exclusions: stats.exclusions,
    sr_strata: srStrata,
    categories: categories.map(c => ({id: c.id, name: c.name, fdc_groups: CATEGORIES.find(x => x.id === c.id).groups, ...byCategory[c.id],
      total: Object.values(byCategory[c.id]).reduce((a, b) => a + b, 0)})),
    nutrient_fallbacks: stats.fallbacks,
    folate_withheld_enriched_or_fortified: folateWithheld,
    portions: {foods_with_portions: selected.filter(f => f.portions.length).length, total: selected.reduce((a, f) => a + f.portions.length, 0), dropped: stats.portionsDropped},
    search_apple: {substring: appleCount, word_apple_or_apples: appleToken},
    must_include: mustRows
  };
  const manifestText = JSON.stringify(manifest, null, 2) + '\n';

  // One parsed record per selected food, for skills/env/skills/env-real-data/scripts/collect_stats.py.
  const parsed = selected.map(f => {
    const rel = RELEASES.find(r => r.id === f.release), m = metaById.get(f.id);
    const dir = path.dirname(rel.archive) + '/' + rel.root;
    return JSON.stringify({kind: PARSED_KIND, source_id: rel.id, collected_at: rel.retrieved, page: dir + 'food.csv', date: null,
      fields: {id: f.id, fdc_id: f.fdc_id, name: f.name, category: f.category, fdc_food_group: m.group, fdc_publication_date: m.published,
        nutrients: Object.keys(f.nutrients).length, portions: f.portions.length},
      source: {archive: rel.archive, archive_sha256: rel.sha256, member_root: rel.root,
        rows: {'food.csv': m.row, 'food_nutrient.csv': m.nutrientRows, 'food_portion.csv': m.portionRows},
        row_note: 'food.csv value is the data-record number (header = 0); the others are the files\' id column'}});
  }).join('\n') + '\n';
  return {catalog, nutrients, catalogText, nutrientsText, manifest, manifestText, parsed};
}

function provenanceBlock(manifest) {
  const L = [];
  const rel = id => manifest.releases.find(r => r.id === id);
  L.push('| Release | FDC\'s own count | In the archive | Eligible (before the duplicate-name rule) | In the catalog |', '| :--- | ---: | ---: | ---: | ---: |');
  for (const r of manifest.releases) L.push(`| ${r.dataset} (\`${r.id}\`) | ${r.fdc_total.toLocaleString('en-US')} | ${r.listed_in_archive.toLocaleString('en-US')} | ${r.eligible.toLocaleString('en-US')} | ${r.selected.toLocaleString('en-US')} |`);
  L.push(`| **Total** | | | | **${manifest.catalog.foods.toLocaleString('en-US')}** |`, '');
  L.push('Foods removed, by rule (a food is counted under the first rule it fails):', '', '| Rule | Foundation | SR Legacy |', '| :--- | ---: | ---: |');
  const rules = [...new Set(Object.values(manifest.exclusions).flatMap(Object.keys))].sort();
  for (const k of rules) L.push(`| ${k} | ${manifest.exclusions['fdc-foundation-2026-10'][k] || 0} | ${manifest.exclusions['fdc-sr-legacy-2018-04'][k] || 0} |`);
  L.push('', `SR Legacy strata (quota ${rel('fdc-sr-legacy-2018-04').selected.toLocaleString('en-US')} = ${manifest.target_total} − ${rel('fdc-foundation-2026-10').selected} Foundation foods; mulberry32 seed ${manifest.seed}):`, '',
    '| FDC food group | Eligible | Must-include | Selected |', '| :--- | ---: | ---: | ---: |');
  for (const s of manifest.sr_strata) L.push(`| ${s.group} | ${s.eligible} | ${s.must_include} | ${s.selected} |`);
  L.push('', 'Catalog by category:', '', '| Category | FDC food groups | Foundation | SR Legacy | Total |', '| :--- | :--- | ---: | ---: | ---: |');
  for (const c of manifest.categories) L.push(`| ${c.name} (\`${c.id}\`) | ${c.fdc_groups.join('; ')} | ${c['fdc-foundation-2026-10'] || 0} | ${c['fdc-sr-legacy-2018-04'] || 0} | ${c.total} |`);
  L.push('', `Nutrient fallbacks used (registry id from the second FDC id): ${Object.entries(manifest.nutrient_fallbacks).map(([k, v]) => `${k}: ${v}`).join('; ') || 'none'}.`,
    `Folate left absent (enriched or fortified, no DFE value, so total folate would understate it): ${manifest.folate_withheld_enriched_or_fortified.map(id => '`' + id + '`').join(', ') || 'none'}.`,
    `Portions: ${manifest.portions.total.toLocaleString('en-US')} on ${manifest.portions.foods_with_portions.toLocaleString('en-US')} foods; dropped ${Object.entries(manifest.portions.dropped).map(([k, v]) => `${v} (${k})`).join(', ')}.`,
    `\`catalog.json\`: ${manifest.catalog.bytes.toLocaleString('en-US')} bytes, SHA-256 \`${manifest.catalog.sha256}\`.`);
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------------------
// Checks on the committed (or freshly built) files.

function check(catalogText, nutrientsText, log) {
  const errors = [];
  const err = m => { if (errors.length < 50) errors.push(m); };
  const cat = JSON.parse(catalogText), reg = JSON.parse(nutrientsText);
  if (reg.schema !== 'morselog.nutrients.v1') err('nutrients.json: wrong schema');
  if (reg.nutrients.length !== 34) err('nutrients.json: expected 34 nutrients, found ' + reg.nutrients.length);
  const regIds = new Set(), orders = new Set();
  for (const n of reg.nutrients) {
    if (regIds.has(n.id)) err('duplicate nutrient id ' + n.id);
    if (orders.has(n.order)) err('duplicate nutrient order ' + n.order);
    regIds.add(n.id); orders.add(n.order);
    if (!UNIT_CODE[n.unit]) err(`nutrient ${n.id}: unit ${n.unit} is not kcal, g, mg or µg`);
    const ref = NUTRIENTS.find(x => x.id === n.id);
    if (!ref || ref.unit !== n.unit) err(`nutrient ${n.id}: unit differs from the build registry`);
  }
  if (cat.schema !== 'morselog.catalog.v1') err('catalog.json: wrong schema');
  const rels = new Set(cat.releases.map(r => r.id)), cats = new Set(cat.categories.map(c => c.id));
  const ids = new Set(), names = new Set();
  let portionsCount = 0;
  for (const f of cat.foods) {
    if (ids.has(f.id)) err('duplicate id ' + f.id);
    ids.add(f.id);
    if (f.id !== 'fdc-' + f.fdc_id || f.version !== 1) err(f.id + ': id must be fdc-<fdc_id> at version 1');
    const k = nameKey(f.name);
    if (names.has(k)) err('duplicate name ' + f.name);
    names.add(k);
    if (brandReason(f.name)) err(f.id + ': brand-style name ' + f.name);
    if (!rels.has(f.release)) err(f.id + ': unknown release ' + f.release);
    if (!cats.has(f.category)) err(f.id + ': unknown category ' + f.category);
    for (const m of MACROS) if (!(m in f.nutrients)) err(f.id + ': missing ' + m);
    for (const [nid, v] of Object.entries(f.nutrients)) {
      if (!regIds.has(nid)) err(f.id + ': nutrient ' + nid + ' is not in the registry');
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) err(f.id + ': bad value for ' + nid);
      else if (sig4(v) !== v) err(f.id + ': ' + nid + ' not rounded to 4 significant digits');
    }
    const labels = new Set();
    for (const p of f.portions) {
      portionsCount++;
      if (!(typeof p.grams === 'number' && p.grams > 0)) err(f.id + ': portion without grams > 0: ' + p.label);
      if (!p.label || labels.has(p.label.toLowerCase())) err(f.id + ': empty or duplicate portion label ' + p.label);
      if (MASS_LABEL.test(p.label)) err(f.id + ': portion label is a mass unit: ' + p.label);
      labels.add((p.label || '').toLowerCase());
    }
  }
  const bytes = Buffer.byteLength(catalogText);
  if (bytes >= SIZE_LIMIT) err(`catalog.json is ${bytes} bytes, over the 1.5 MB target`);
  const report = [];
  report.push(`catalog.json: ${cat.foods.length} foods, ${portionsCount} portions, ${cat.categories.length} categories, ${bytes.toLocaleString('en-US')} bytes (${(bytes / 1048576).toFixed(3)} MiB; limit 1.5 MiB)`);
  for (const r of cat.releases) report.push(`  ${r.id}: ${cat.foods.filter(f => f.release === r.id).length} foods`);
  report.push('Must-include foods:');
  for (const m of MUST_INCLUDE) {
    const f = cat.foods.find(x => x.fdc_id === m.fdc);
    if (!f) { err('must-include ' + m.key + ' (fdc ' + m.fdc + ') is missing'); continue; }
    if (m.role !== 'apple') report.push(`  ${m.role.padEnd(6)} ${m.key.padEnd(28)} ${f.id.padEnd(12)} ${f.name}`);
  }
  const diary = MUST_INCLUDE.filter(m => m.role === 'diary');
  report.push(`  diary foods present: ${diary.filter(m => cat.foods.some(f => f.fdc_id === m.fdc)).length} of ${diary.length}`);
  const apple = cat.foods.filter(f => /apple/i.test(f.name)).length;
  if (apple < 15) err(`only ${apple} foods match "apple"`);
  report.push(`  foods matching "apple": ${apple}`);
  for (const line of report) log(line);
  return errors;
}

// ---------------------------------------------------------------------------------------------------------

function main() {
  const args = process.argv.slice(2);
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const raw = opt('--raw') ? path.resolve(opt('--raw')) : null;
  const checkOnly = args.includes('--check');
  const log = m => process.stdout.write(m + '\n');
  if (!raw && !checkOnly) { process.stderr.write('usage: build-catalog.cjs --raw <raw/fdc> | --check [--raw <raw/fdc>]\n'); process.exit(2); }

  let failures = [];
  if (raw) {
    const result = build(raw, log);
    const out = outputs(result);
    if (checkOnly) {
      const same = fs.existsSync(OUT.catalog) && fs.readFileSync(OUT.catalog, 'utf8') === out.catalogText &&
        fs.readFileSync(OUT.nutrients, 'utf8') === out.nutrientsText && fs.readFileSync(OUT.manifest, 'utf8') === out.manifestText;
      log(same ? 'rebuild from raw: identical to the committed files' : 'rebuild from raw: DIFFERS from the committed files');
      if (!same) failures.push('committed catalog files differ from a rebuild');
    } else {
      fs.mkdirSync(DATA_DIR, {recursive: true});
      fs.writeFileSync(OUT.catalog, out.catalogText);
      fs.writeFileSync(OUT.nutrients, out.nutrientsText);
      fs.writeFileSync(OUT.manifest, out.manifestText);
      fs.writeFileSync(path.join(raw, 'parsed.jsonl'), out.parsed);
      if (fs.existsSync(OUT.provenance)) {
        const text = fs.readFileSync(OUT.provenance, 'utf8');
        const start = '<!-- catalog-stats:start (written by tools/build-catalog.cjs) -->', end = '<!-- catalog-stats:end -->';
        const a = text.indexOf(start), b = text.indexOf(end);
        if (a >= 0 && b > a) fs.writeFileSync(OUT.provenance, text.slice(0, a + start.length) + '\n' + provenanceBlock(out.manifest) + '\n' + text.slice(b));
      }
      log(`wrote ${path.relative(process.cwd(), OUT.catalog)}, nutrients.json, catalog-manifest.json and ${path.join(raw, 'parsed.jsonl')}`);
    }
    failures = failures.concat(check(out.catalogText, out.nutrientsText, log));
  } else {
    failures = check(fs.readFileSync(OUT.catalog, 'utf8'), fs.readFileSync(OUT.nutrients, 'utf8'), log);
  }
  if (failures.length) { process.stderr.write('CHECK FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
  log('check: passed');
}

if (require.main === module) main();
module.exports = {NUTRIENTS, CATEGORIES, MUST_INCLUDE, RELEASES, brandReason, portionLabel};
