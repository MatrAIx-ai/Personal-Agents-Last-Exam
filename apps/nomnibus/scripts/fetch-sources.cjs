'use strict';
// Downloads the public sources once and keeps only facts with provenance (URL, licence, retrieval time in UTC, SHA-256 of the bytes
// fetched) under data/sources/. Raw downloads stay in the folder given by --raw, outside the repository.
//   fdc-fndds-2021-2023  USDA FoodData Central, FNDDS 2021-2023 survey foods (CSV): the lunch-food templates (ingredient codes, grams)
//   fdc-sr-legacy        USDA FoodData Central, SR Legacy foods (CSV): FDC ID, description and kcal per 100 g of the base ingredients
//   fred-cusr0000sefv    BLS CPI-U food away from home, seasonally adjusted (CUSR0000SEFV), from FRED: monthly values
//   fdc-licence, fred-series-page  the pages stating the terms, checked for the licence phrases
//   fda-food-allergies   FDA, Food Allergies: the page naming the nine major food allergens, checked for that list
// It then refreshes data/ingredients.json: kcal_per_100g from the FDC facts, and contains, may_contain and flags from data/allergen-rules.json.
//   node scripts/fetch-sources.cjs --raw <dir>             download (network) and extract
//   node scripts/fetch-sources.cjs --raw <dir> --offline   extract again from the files in <dir>, which must match the recorded hashes
//   node scripts/fetch-sources.cjs --raw <dir> --fetch <id,...>   download only the named sources; the others as with --offline
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), crypto = require('node:crypto');
const {applyRules, readJson} = require('./check-catalog.cjs');
const APP = path.resolve(__dirname, '..'), DATA = path.join(APP, 'data'), OUT = path.join(DATA, 'sources');
const argv = process.argv.slice(2), arg = k => {const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null;};
const FDC_TERMS = 'USDA FoodData Central data are in the public domain and published under CC0 1.0 Universal (https://fdc.nal.usda.gov/api-guide/); cited as U.S. Department of Agriculture, Agricultural Research Service, FoodData Central. Facts only (IDs, descriptions, gram weights, energy).';
const FRED_TERMS = 'Public Domain: Citation Requested (FRED series notes). Citation: U.S. Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers: Food Away from Home in U.S. City Average [CUSR0000SEFV], retrieved from FRED, Federal Reserve Bank of St. Louis.';
const SOURCES = [
  {source_id:'fdc-fndds-2021-2023', url:'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip', file:'FoodData_Central_survey_food_csv_2024-10-31.zip', media_type:'application/zip', terms:FDC_TERMS},
  {source_id:'fdc-sr-legacy', url:'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip', file:'FoodData_Central_sr_legacy_food_csv_2018-04.zip', media_type:'application/zip', terms:FDC_TERMS},
  {source_id:'fred-cusr0000sefv', url:'https://fred.stlouisfed.org/graph/fredgraph.csv?id=CUSR0000SEFV', file:'CUSR0000SEFV.csv', media_type:'text/csv', terms:FRED_TERMS},
  {source_id:'fdc-licence', url:'https://fdc.nal.usda.gov/api-guide/', file:'fdc-api-guide.html', media_type:'text/html', terms:FDC_TERMS, must:/CC0 1\.0 Universal/},
  {source_id:'fred-series-page', url:'https://fred.stlouisfed.org/series/CUSR0000SEFV', file:'fred-CUSR0000SEFV.html', media_type:'text/html', terms:FRED_TERMS, must:/Public Domain: Citation Requested/},
  {source_id:'fda-food-allergies', url:'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies', file:'fda-food-allergies.html', media_type:'text/html',
    terms:'U.S. government work, public domain. Facts used: the nine major food allergens (milk, eggs, fish, Crustacean shellfish, tree nuts, peanuts, wheat, soybeans, sesame), the allergen codes of data/allergen-rules.json.',
    must:/milk, eggs, fish, Crustacean shellfish, tree nuts, peanuts, wheat, soybeans, and sesame/},
];
// The FNDDS 2021-2023 lunch foods used as templates when drafting dishes (food codes).
const TEMPLATE_CODES = [27146150, 27243100, 41311030, 41305050, 72125310, 58124500, 27516010, 41209000, 41901030, 27430610, 27440130, 27315270, 28310330, 58110200,
  58137230, 27150320, 27415110, 27450470, 58136160, 58150320, 41812500, 58151180, 27145000, 41601070, 58150100, 58102780, 58102540, 58102050, 58102210, 58105000,
  58104770, 58102830, 27446360, 27446315, 27540127, 27520410, 27500400, 27111406, 27450060, 27510950, 27545100, 58130320, 58146651, 14670000, 27510700, 27363100,
  27363000, 27151030, 27350020, 58150530, 58116125, 58160120, 13210350, 53206020, 11553110];
// Ingredients whose FDC ID is the nearest match rather than the same food, and ingredients with no FDC record (fdc_id null).
const NEAREST = {
  'ing-farro':'FDC has no farro; spelt is the farro grande species (Triticum spelta)',
  'ing-basmati-rice':'FDC has no basmati; long-grain white rice, cooked',
  'ing-jasmine-rice':'FDC has no jasmine rice; long-grain white rice, cooked',
  'ing-red-onion':'FDC lists onions without colour; same record as ing-onion',
  'ing-rice-vinegar':'FDC has no rice vinegar; FNDDS generic vinegar',
  'ing-pickled-turnip':'FDC has no pickled turnip; raw turnip',
  'ing-baguette':'FDC lists baguette under French or Vienna bread (same record as ing-sourdough-bread)',
  'ing-miso':'FDC lists miso without colour',
  'ing-garam-masala':'FDC has no garam masala; curry powder, the nearest ground spice blend',
  'ing-harissa':'FDC has no harissa; sriracha, the nearest chili-garlic paste (same record as ing-sriracha)',
};
const NO_FDC = {};
const BLS_FROM = '2024-01', BLS_CHECKS = {'2025-01':375.532, '2026-10':400.85};

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const nowUtc = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
function unzip(buf, want) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10), out = new Map();
  for (let i = 0, at = buf.readUInt32LE(eocd + 16); i < count; i++) {
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), n = buf.readUInt16LE(at + 28), x = buf.readUInt16LE(at + 30), k = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42), name = buf.toString('utf8', at + 46, at + 46 + n);
    at += 46 + n + x + k;
    const base = name.split('/').pop();
    if (!want.includes(base)) continue;
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28), raw = buf.subarray(start, start + size);
    out.set(base, (method === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8'));
  }
  for (const w of want) if (!out.has(w)) throw new Error('zip lacks ' + w);
  return out;
}
function csv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {if (text[i + 1] === '"') {field += '"'; i++;} else q = false;}
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') {row.push(field); field = '';}
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) {row.push(field); rows.push(row);}
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
// Compact JSON: objects indented, arrays of records one per line.
function dump(v, ind = '') {
  if (Array.isArray(v) && v.length && v.every(x => x && typeof x === 'object')) return '[\n' + v.map(x => ind + ' ' + JSON.stringify(x)).join(',\n') + '\n' + ind + ']';
  if (v && typeof v === 'object' && !Array.isArray(v)) return '{\n' + Object.entries(v).map(([k, x]) => ind + ' ' + JSON.stringify(k) + ': ' + dump(x, ind + ' ')).join(',\n') + '\n' + ind + '}';
  return JSON.stringify(v);
}
const write = (file, v) => fs.writeFileSync(file, dump(v) + '\n');

async function obtain(raw, offline, recorded, only = null) {
  const got = new Map();
  for (const s of SOURCES) {
    const file = path.join(raw, s.file);
    let buf, retrieved_at;
    if (only ? !only.includes(s.source_id) : offline) {
      buf = fs.readFileSync(file);
      const rec = recorded.get(s.source_id);
      if (!rec || rec.sha256 !== sha256(buf)) throw new Error(s.file + ' does not match the recorded SHA-256; download again without --offline.');
      retrieved_at = rec.retrieved_at;
    } else {
      const res = await fetch(s.url, {headers:{'user-agent':'nomnibus-source-fetch/1.0'}});
      if (!res.ok) throw new Error(s.url + ' answered ' + res.status);
      buf = Buffer.from(await res.arrayBuffer());
      retrieved_at = nowUtc();
      fs.writeFileSync(file, buf);
    }
    if (s.must && !s.must.test(buf.toString('utf8'))) throw new Error(s.url + ' no longer states ' + s.must);
    got.set(s.source_id, {buf, record:{source_id:s.source_id, url:s.url, terms:s.terms, retrieved_at, sha256:sha256(buf), bytes:buf.length, media_type:s.media_type}});
  }
  return got;
}

function energyOf(files) {
  const n = csv(files.get('nutrient.csv')).find(r => r.id === '1008');
  const ids = new Set(['1008', n.nutrient_nbr]), out = new Map();
  for (const r of csv(files.get('food_nutrient.csv'))) if (ids.has(r.nutrient_id)) out.set(+r.fdc_id, +r.amount);
  return out;
}

function fdcFacts(sr, survey, wantIds) {
  const srFood = new Map(csv(sr.get('food.csv')).map(r => [+r.fdc_id, r])), ndb = new Map(csv(sr.get('sr_legacy_food.csv')).map(r => [+r.fdc_id, r.NDB_number]));
  const svFood = new Map(csv(survey.get('food.csv')).map(r => [+r.fdc_id, r])), code = new Map(csv(survey.get('survey_fndds_food.csv')).map(r => [+r.fdc_id, r]));
  const srKcal = energyOf(sr), svKcal = energyOf(survey);
  const foods = [...wantIds].sort((a, b) => a - b).map(id => {
    if (srFood.has(id)) return {fdc_id:id, data_type:'sr_legacy_food', ndb_number:+ndb.get(id), description:srFood.get(id).description, kcal_per_100g:srKcal.get(id) ?? null, source_id:'fdc-sr-legacy'};
    if (svFood.has(id)) return {fdc_id:id, data_type:'survey_fndds_food', food_code:+code.get(id).food_code, description:svFood.get(id).description, kcal_per_100g:svKcal.get(id) ?? null, source_id:'fdc-fndds-2021-2023'};
    throw new Error('FDC ID ' + id + ' is in neither SR Legacy nor FNDDS 2021-2023.');
  });
  const srByNdb = new Map([...ndb].map(([id, n]) => [n, id])), byCode = new Map([...code].map(([id, r]) => [r.food_code, id]));
  const wweia = new Map(csv(survey.get('wweia_food_category.csv')).map(r => [r.wweia_food_category, r.wweia_food_category_description]));
  const inputs = new Map();
  for (const r of csv(survey.get('input_food.csv'))) {
    if (!inputs.has(+r.fdc_id)) inputs.set(+r.fdc_id, []);
    inputs.get(+r.fdc_id).push(r);
  }
  const templates = TEMPLATE_CODES.map(fc => {
    const id = byCode.get(String(fc));
    if (!id) throw new Error('FNDDS food code ' + fc + ' not found.');
    const c = code.get(id), lines = (inputs.get(id) || []).sort((a, b) => a.seq_num - b.seq_num).map(r => {
      const srId = srByNdb.get(r.sr_code), fnId = byCode.get(r.sr_code);
      return {seq:+r.seq_num, code:+r.sr_code, description:r.sr_description, grams:+r.gram_weight, fdc_id:srId ? +srId : fnId ? +fnId : null, data_type:srId ? 'sr_legacy_food' : fnId ? 'survey_fndds_food' : null};
    });
    return {food_code:fc, fdc_id:id, description:svFood.get(id).description, wweia_category:+c.wweia_category_number, wweia_description:wweia.get(c.wweia_category_number),
      kcal_per_100g:svKcal.get(id) ?? null, total_grams:Math.round(lines.reduce((s, l) => s + l.grams, 0) * 100) / 100, ingredients:lines};
  });
  return {foods, templates};
}

function blsFacts(text) {
  const rows = csv(text), col = Object.keys(rows[0]).find(k => k !== 'observation_date' && k !== 'DATE');
  const months = rows.map(r => ({month:(r.observation_date || r.DATE).slice(0, 7), value:r[col] === '' || r[col] === '.' ? null : +r[col]})).filter(r => r.month >= BLS_FROM);
  for (const [m, v] of Object.entries(BLS_CHECKS)) if (months.find(r => r.month === m)?.value !== v) throw new Error('BLS ' + m + ' is not ' + v + ' in the source.');
  const missing = months.filter(r => r.value === null).map(r => r.month), filled = [];
  for (const m of missing) {
    const i = months.findIndex(r => r.month === m), a = months[i - 1], b = months[i + 1];
    if (a?.value != null && b?.value != null) filled.push({month:m, value:Math.round((a.value + b.value) / 2 * 1000) / 1000, label:'interpolated', method:'linear between ' + a.month + ' and ' + b.month + '; not in the source'});
  }
  return {months, missing, filled};
}

async function main() {
  const raw = arg('--raw'), offline = argv.includes('--offline'), only = arg('--fetch') ? arg('--fetch').split(',') : null;
  if (only) for (const id of only) if (!SOURCES.some(s => s.source_id === id)) throw new Error('--fetch names an unknown source ' + id + '.');
  if (!raw) throw new Error('usage: node scripts/fetch-sources.cjs --raw <dir outside the repository> [--offline]');
  if (path.resolve(raw).startsWith(path.resolve(APP, '..', '..'))) throw new Error('--raw must lie outside the repository.');
  fs.mkdirSync(raw, {recursive:true}); fs.mkdirSync(OUT, {recursive:true});
  const provFile = path.join(OUT, 'provenance.json');
  const recorded = fs.existsSync(provFile) ? new Map(readJson(provFile).sources.map(s => [s.source_id, s])) : new Map();
  const got = await obtain(raw, offline, recorded, only);
  const want = ['food.csv', 'nutrient.csv', 'food_nutrient.csv'];
  const sr = unzip(got.get('fdc-sr-legacy').buf, [...want, 'sr_legacy_food.csv']);
  const survey = unzip(got.get('fdc-fndds-2021-2023').buf, [...want, 'survey_fndds_food.csv', 'wweia_food_category.csv', 'input_food.csv']);
  const ingFile = path.join(DATA, 'ingredients.json'), ingDoc = readJson(ingFile), rules = readJson(path.join(DATA, 'allergen-rules.json'));
  const {foods, templates} = fdcFacts(sr, survey, new Set(ingDoc.ingredients.map(i => i.fdc_id).filter(x => x !== null)));
  const fred = got.get('fred-series-page').buf.toString('utf8').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const updated = (fred.match(/Updated:\s*([A-Z][a-z]{2} \d{1,2}, \d{4})/) || [])[1] || null;
  const bls = blsFacts(got.get('fred-cusr0000sefv').buf.toString('utf8'));
  const prov = {about:'Public sources behind the Nomnibus catalog: what was downloaded (URL, terms, retrieval time in UTC, SHA-256 and size of the bytes fetched). Raw files are not part of the package; data/sources holds only extracted facts.',
    sources:[...got.values()].map(g => g.record)};
  write(provFile, prov);
  write(path.join(OUT, 'fdc-foods.json'), {about:'FDC facts of the base ingredients in data/ingredients.json: FDC ID, data type, SR Legacy NDB number or FNDDS food code, description and energy (kcal per 100 g; nutrient 1008, number 208).',
    source_ids:['fdc-sr-legacy', 'fdc-fndds-2021-2023'], foods,
    nearest_matches:Object.entries(NEAREST).map(([ingredient_id, reason]) => ({ingredient_id, fdc_id:ingDoc.ingredients.find(i => i.ingredient_id === ingredient_id).fdc_id, reason})),
    no_fdc_record:Object.entries(NO_FDC).map(([ingredient_id, reason]) => ({ingredient_id, reason}))});
  for (const i of ingDoc.ingredients) if ((i.fdc_id === null) !== (i.ingredient_id in NO_FDC)) throw new Error(i.ingredient_id + ': fdc_id null must match NO_FDC');
  write(path.join(OUT, 'fndds-templates.json'), {about:'FNDDS 2021-2023 lunch foods used as templates when drafting dishes: food code, FDC ID, description, WWEIA category, energy per 100 g and the recipe ingredients (SR Legacy NDB number or FNDDS food code, description, gram weight, FDC ID where the code resolves). Gram weights are per the FNDDS recipe, not per serving.',
    source_id:'fdc-fndds-2021-2023', templates});
  write(path.join(OUT, 'bls-cusr0000sefv.json'), {about:'CPI-U, food away from home, U.S. city average, seasonally adjusted (index 1982-1984=100), monthly, as published on FRED at retrieval. A month missing in the source stays null; the generator may use the labelled interpolation in filled.',
    series_id:'CUSR0000SEFV', source_id:'fred-cusr0000sefv', series_page_updated:updated, units:'Index 1982-1984=100, seasonally adjusted', months:bls.months, missing_in_source:bls.missing, filled:bls.filled});
  const kcal = new Map(foods.map(f => [f.fdc_id, f.kcal_per_100g]));
  ingDoc.ingredients = ingDoc.ingredients.map(i => {
    const r = applyRules(rules, i.name);
    return {ingredient_id:i.ingredient_id, name:i.name, fdc_id:i.fdc_id, kcal_per_100g:i.fdc_id === null ? null : kcal.get(i.fdc_id), contains:r.contains, may_contain:r.may_contain, flags:r.flags};
  });
  fs.writeFileSync(ingFile, '{"ingredients": [\n' + ingDoc.ingredients.map(i => JSON.stringify(i)).join(',\n') + '\n]}\n');
  console.log('sources: ' + prov.sources.map(s => s.source_id + ' ' + s.sha256.slice(0, 12)).join(', ') + '; foods ' + foods.length + ', templates ' + templates.length +
    ', BLS ' + bls.months[0].month + '..' + bls.months[bls.months.length - 1].month + ' missing ' + (bls.missing.join(',') || 'none') + '; ingredients ' + ingDoc.ingredients.length);
}
main().catch(e => {console.error(e.message); process.exit(1);});
