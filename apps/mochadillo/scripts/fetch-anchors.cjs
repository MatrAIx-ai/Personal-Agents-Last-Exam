'use strict';
// Source facts with provenance (DESIGN.md section 11 "Anchors"; proposal section 4 "Data sources"). Every fact in
// data/sources/*.json carries url, terms, retrieved (YYYY-MM-DD) and sha256 of the artifact it was read from; a fact missing
// one of the four fails the check. A page that answers HTTP 403 to scripts is recorded with that status, and the hashed
// artifact is then a stored search summary (a search tool's answer about the page, kept verbatim and labelled as such; it is
// not the page's own text, and the fact stays pending until a person confirms it against the page).
//   node scripts/fetch-anchors.cjs                              offline check of data/sources/*.json (exit 1 on any failure)
//   node scripts/fetch-anchors.cjs --download NAME --raw DIR    one request: DIR/NAME.body and DIR/NAME.meta.json
//   node scripts/fetch-anchors.cjs --build --raw DIR            rebuilds data/sources/*.json from DIR (no network), then checks
// DIR lies outside the repository: raw responses (OpenStreetMap tags, FoodData Central archives, pages) are never committed.
// Excerpts are DIR/NAME.excerpt.json ({tool, query, at, result_urls, text}), saved by hand from the tool that produced them.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const zone = require('../src/zone.cjs');
const {ALLERGENS} = require('../src/engines/catalog.cjs');

const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'data/sources');
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const round1 = x => Math.round(x * 10) / 10;

const OVERPASS_QUERY = [
  '[out:json][timeout:120];',
  '(',
  '  nwr["amenity"~"^(cafe|fast_food)$"]["opening_hours"](39.614,-105.110,39.914,-104.600);',
  '  nwr["amenity"~"^(cafe|fast_food)$"]["opening_hours"](39.956,-105.301,40.095,-105.178);',
  ');',
  'convert hours ::id=id(), osm_type=type(), amenity=t["amenity"], cuisine=t["cuisine"], drive_through=t["drive_through"], opening_hours=t["opening_hours"];',
  'out;', ''].join('\n');
const FDC = 'https://fdc.nal.usda.gov/fdc-datasets/';
const DOWNLOADS = {
  'overpass': {url:'https://maps.mail.ru/osm/tools/overpass/api/interpreter', form:{data:OVERPASS_QUERY}},
  'osm-copyright': {url:'https://www.openstreetmap.org/copyright'},
  'fdc-foundation': {url:FDC + 'FoodData_Central_foundation_food_csv_2026-10-29.zip'},
  'fdc-sr-legacy': {url:FDC + 'FoodData_Central_sr_legacy_food_csv_2018-04.zip'},
  'fdc-fndds': {url:FDC + 'FoodData_Central_survey_food_csv_2024-10-31.zip'},
  'fdc-licence': {url:'https://fdc.nal.usda.gov/api-guide/'},
  'fda-allergens': {url:'https://www.fda.gov/food/food-allergies/faster-act-sesame-ninth-major-food-allergen'},
  'opm-holidays': {url:'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/'},
  'toast-coffee': {url:'https://pos.toasttab.com/blog/data/coffee-prices'},
  'toast-cold-brew': {url:'https://pos.toasttab.com/blog/data/cold-brew-prices'},
  'toast-report': {url:'https://dailycoffeenews.com/2026/03/11/toast-report-shows-lattes-rising-as-drip-coffee-and-cold-brew-slip/'},
  'oct-2025-report': {url:'https://www.ktvu.com/news/dining-out-food-more-expensive-october-data'}
};

async function download(name, dir) {
  const d = DOWNLOADS[name];
  if (!d) throw new Error('unknown download ' + name + ' (one of ' + Object.keys(DOWNLOADS).join(', ') + ')');
  const init = {method:d.form ? 'POST' : 'GET', headers:{'user-agent':'anchor-fetch/1.0'}, redirect:'follow'};
  if (d.form) {init.body = new URLSearchParams(d.form).toString(); init.headers['content-type'] = 'application/x-www-form-urlencoded';}
  const res = await fetch(d.url, init), body = Buffer.from(await res.arrayBuffer());
  const meta = {name, url:d.url, method:init.method, request_body:init.body || null, status:res.status, final_url:res.url,
    fetched_at:new Date().toISOString().replace(/\.\d+Z$/, 'Z'), bytes:body.length, sha256:sha256(body),
    content_type:res.headers.get('content-type'), last_modified:res.headers.get('last-modified')};
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, name + '.body'), body);
  fs.writeFileSync(path.join(dir, name + '.meta.json'), JSON.stringify(meta, null, 1) + '\n');
  console.log(name + ': HTTP ' + res.status + ', ' + body.length + ' bytes, sha256 ' + meta.sha256);
}

// ---- reading saved artifacts -----------------------------------------------------------------------------------------
function artifacts(dir) {
  const meta = name => {
    const m = readJson(path.join(dir, name + '.meta.json')), body = fs.readFileSync(path.join(dir, name + '.body'));
    if (sha256(body) !== m.sha256 || body.length !== m.bytes) throw new Error(name + '.body does not match its meta (sha256 or size).');
    return {meta:m, body};
  };
  const excerpt = name => {
    const e = readJson(path.join(dir, name + '.excerpt.json'));
    for (const k of ['tool', 'query', 'at', 'text']) if (typeof e[k] !== 'string' || !e[k]) throw new Error(name + '.excerpt.json lacks ' + k + '.');
    return e;
  };
  return {meta, excerpt};
}
const day = iso => iso.slice(0, 10);
const pageText = buf => buf.toString('utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#x2013;|&ndash;/g, '-').replace(/&#x2019;|&rsquo;/g, '\'').replace(/\s+/g, ' ');
function artifactRecord(id, a, extra = {}) {
  return {artifact_id:id, kind:'response', url:a.meta.url, method:a.meta.method, http_status:a.meta.status, fetched_at:a.meta.fetched_at,
    retrieved:day(a.meta.fetched_at), bytes:a.meta.bytes, sha256:a.meta.sha256, ...extra};
}
// The page refused scripts (HTTP 403), so the stored text is a search tool's answer about it, never the page's own text.
const SUMMARY_LICENSE = 'third-party text (a search tool\'s answer), kept verbatim only so that its SHA-256 can be re-checked; not covered by the package\'s MIT or CC0 grants';
function excerptRecord(id, e, page) {
  return {artifact_id:id, kind:'search_summary', url:page.meta.url, page_http_status:page.meta.status, page_checked_at:page.meta.fetched_at,
    tool:e.tool, query:e.query, retrieved:e.at, result_urls:e.result_urls || [], license:SUMMARY_LICENSE, text:e.text, sha256:sha256(Buffer.from(e.text, 'utf8'))};
}

// ---- zip and CSV (Node built-ins only) ---------------------------------------------------------------------------------
function unzip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('not a zip archive');
  const out = new Map();
  for (let i = 0, p = buf.readUInt32LE(eocd + 16); i < buf.readUInt16LE(eocd + 10); i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen), start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    if (!name.endsWith('/')) out.set(name.split('/').pop(), () => method === 0 ? raw : zlib.inflateRawSync(raw));
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
function csv(text, keep = null) {
  const rows = [];
  let row = [], field = '', quoted = false, head = null;
  const end = () => {
    row.push(field); field = '';
    if (!head) head = row;
    else if (row.length > 1) {const r = Object.fromEntries(head.map((h, i) => [h, row[i]])); if (!keep || keep(r)) rows.push(r);}
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {if (ch === '"') {if (text[i + 1] === '"') {field += '"'; i++;} else quoted = false;} else field += ch; continue;}
    if (ch === '"') quoted = true;
    else if (ch === ',') {row.push(field); field = '';}
    else if (ch === '\n') end();
    else if (ch !== '\r') field += ch;
  }
  if (field || row.length) end();
  return rows;
}

// ---- OpenStreetMap opening hours ------------------------------------------------------------------------------------
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const OSM_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
const UNSUPPORTED = /sunrise|sunset|dawn|dusk|easter|week|\[|"|\|\||\+|\bSH\b/i;
const DATE_EXCEPTION = new RegExp('^' + MONTH + ' ?\\d{1,2}\\b');
const SELECTOR = /^((?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)(?: (.*))?$/;
const SPANS = /^\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:,\d{1,2}:\d{2}-\d{1,2}:\d{2})*$/;
const PARSING = 'opening_hours subset: "24/7"; rules separated by ";" (or "," before a weekday) applied in order, a later rule replacing the hours of the weekdays it names; ' +
  'weekday selectors Mo..Su with ranges (wrapping, as Fr-Mo) and lists; time spans HH:MM-HH:MM, several per day, an end at or before the start closing after midnight; "off"/"closed"; ' +
  'weekdays no rule names are closed. Public-holiday rules ("PH ...") and single-date exceptions ("Dec 25 off") are ignored, as they do not change weekly hours. ' +
  'Values using months or seasons, school holidays, sun times, week numbers, open ends ("+"), comments or fallback rules ("||") are not parsed and are counted as unparsed. ' +
  'A place\'s day runs from its first opening to its last closing; a place open 00:00-24:00 (or 24/7) counts as open all day and is left out of the time distributions.';
const toMin = t => {const [h, m] = t.split(':').map(Number); return h * 60 + m;};
function weekdaysOf(selector) {
  const out = new Set();
  for (const part of selector.split(',')) {
    if (part === 'PH') continue;
    const [a, b] = part.split('-').map(d => OSM_DAYS.indexOf(d));
    if (b === undefined) {out.add(a); continue;}
    for (let i = a; ; i = (i + 1) % 7) {out.add(i); if (i === b) break;}
  }
  return [...out];
}
function parseHours(text) {
  const s = String(text).trim().replace(/\s+/g, ' ').replace(/ ?- ?/g, '-').replace(/ ?, ?/g, ',').replace(/;$/, '');
  if (s === '24/7') return WEEK.map(() => [[0, 1440]]);
  if (UNSUPPORTED.test(s)) return null;
  const week = WEEK.map(() => []);
  let rules = 0;
  for (const rule of s.split(/ ?; ?|(?<=\d|off|closed),(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/)) {
    if (!rule || /^PH( |$)/.test(rule) || DATE_EXCEPTION.test(rule)) continue;
    if (new RegExp('\\b' + MONTH + '\\b').test(rule)) return null;
    const m = SELECTOR.exec(rule), days = m ? weekdaysOf(m[1]) : [0, 1, 2, 3, 4, 5, 6], rest = m ? (m[2] || '') : rule;
    if (m && !days.length) continue;
    let spans;
    if (rest === 'off' || rest === 'closed') spans = [];
    else if (SPANS.test(rest)) {
      spans = rest.split(',').map(x => {const [a, b] = x.split('-').map(toMin); return a >= 1440 || b > 2880 ? null : [a, b <= a ? b + 1440 : b];});
      if (spans.includes(null)) return null;
    } else return null;
    for (const d of days) week[d] = spans;
    rules++;
  }
  return rules ? week : null;
}
const BAND = ['p05', 'p95'], CLOSED_SHARE_MIN = 0.05, LATEST_CLOSE = 1439;
function distribution(values) {
  const v = [...values].sort((a, b) => a - b), at = p => v.length ? v[Math.max(0, Math.ceil(p / 100 * v.length) - 1)] : null;
  return {n:v.length, min:v.length ? v[0] : null, p05:at(5), p10:at(10), p25:at(25), p50:at(50), p75:at(75), p90:at(90), p95:at(95), max:v.length ? v[v.length - 1] : null};
}
function weekTable(places) {
  return Object.fromEntries(WEEK.map((key, i) => {
    const days = places.map(w => w[i].length ? {open:Math.min(...w[i].map(x => x[0])), close:Math.max(...w[i].map(x => x[1]))} : null);
    const open = days.filter(Boolean), allDay = open.filter(d => d.open === 0 && d.close >= 1440), timed = open.filter(d => !(d.open === 0 && d.close >= 1440));
    return [key, {places:places.length, closed:places.length - open.length, closed_share:Math.round((places.length - open.length) / places.length * 1000) / 1000,
      open_all_day:allDay.length, closes_after_midnight:timed.filter(d => d.close > 1440).length,
      share_open_by_0600:open.length ? Math.round(open.filter(d => d.open <= 360).length / open.length * 1000) / 1000 : null,
      opening_min:distribution(timed.map(d => d.open)), closing_min:distribution(timed.map(d => d.close))}];
  }));
}
function storeRanges(table) {
  return Object.fromEntries(WEEK.map(d => {
    const t = table[d];
    return [d, {open:[t.opening_min[BAND[0]], t.opening_min[BAND[1]]], close:[t.closing_min[BAND[0]], Math.min(t.closing_min[BAND[1]], LATEST_CLOSE)], closed_allowed:t.closed_share >= CLOSED_SHARE_MIN}];
  }));
}
// True when a store's weekly hours lie inside the stored ranges (DESIGN section 3: every store closes before midnight).
function weeklyWithin(weekly, ranges) {
  const problems = [];
  for (const d of WEEK) {
    const h = weekly[d], r = ranges[d];
    if (h === null) {if (!r.closed_allowed) problems.push(d + ' closed, but fewer than ' + CLOSED_SHARE_MIN * 100 + '% of places close on that weekday'); continue;}
    const o = toMin(h.open), c = toMin(h.close);
    if (o < r.open[0] || o > r.open[1]) problems.push(d + ' opens ' + h.open + ', outside ' + hhmm(r.open[0]) + '-' + hhmm(r.open[1]));
    if (c < r.close[0] || c > r.close[1]) problems.push(d + ' closes ' + h.close + ', outside ' + hhmm(r.close[0]) + '-' + hhmm(r.close[1]));
  }
  return problems;
}
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

function buildOsm(a) {
  const resp = a.meta('overpass'), terms = a.meta('osm-copyright'), json = JSON.parse(resp.body.toString('utf8'));
  const termsText = pageText(terms.body);
  if (!/Open Data Commons Open Database License \(ODbL\)/.test(termsText) || !/credit OpenStreetMap and its contributors/.test(termsText)) throw new Error('osm-copyright page no longer states the ODbL and the credit.');
  const all = [], byKind = {cafe:[], fast_food:[]};
  let unparsed = 0;
  for (const e of json.elements) {
    const w = parseHours(e.tags.opening_hours);
    if (!w) {unparsed++; continue;}
    all.push(w); byKind[e.tags.amenity].push(w);
  }
  const tables = {all:weekTable(all), cafe:weekTable(byKind.cafe), fast_food:weekTable(byKind.fast_food)};
  const TERMS = 'Open Database License (ODbL) 1.0, attribution "© OpenStreetMap contributors" (https://www.openstreetmap.org/copyright). This file is a derived database of OpenStreetMap data ' +
    'and stays under the ODbL as its own file; Mochadillo store weekly hours that cite it (stores[].weekly_source_id) are derived from it and keep the ODbL and the attribution.';
  const fact = {fact_id:'osm-hours-denver-boulder', source_id:'osm-opening-hours', url:resp.meta.url, terms:TERMS, retrieved:day(resp.meta.fetched_at), sha256:resp.meta.sha256,
    http_status:resp.meta.status, osm_base:json.osm3s.timestamp_osm_base, generator:json.generator,
    places:{matched:json.elements.length, cafe:json.elements.filter(e => e.tags.amenity === 'cafe').length, fast_food:json.elements.filter(e => e.tags.amenity === 'fast_food').length, parsed:all.length, unparsed},
    units:'minutes after local midnight; a closing time above 1440 falls after midnight', parsing:PARSING,
    store_rule:'Weekly hours derive from this aggregate when, on every weekday, either the store is closed and at least ' + CLOSED_SHARE_MIN * 100 + '% of all places are closed that weekday, ' +
      'or it opens within [' + BAND.join(', ') + '] of the opening times and closes within [' + BAND.join(', ') + '] of the closing times of all places (cafés and fast-food places) for that weekday, ' +
      'and before midnight (the App\'s own rule). store_ranges holds those bounds; share_open_by_0600 is reported, not required.',
    store_ranges:storeRanges(tables.all), weekdays:tables};
  return {file:'osm-hours.json', source_id:'osm-opening-hours', title:'Opening and closing times by weekday of cafés and fast-food places with opening_hours around Denver and Boulder, Colorado (aggregate)',
    attribution:'© OpenStreetMap contributors', license:'ODbL-1.0',
    cite:'Set stores[].weekly_source_id to "osm-opening-hours" only for a store whose weekly hours satisfy store_rule; check-dataset.cjs tests every such store against store_ranges.',
    artifacts:[artifactRecord('overpass-response', resp, {request:'POST form field data = query (below)', query:OVERPASS_QUERY, osm_base:json.osm3s.timestamp_osm_base,
      note:'Live Overpass query on a public Overpass API instance; the main overpass-api.de endpoint refused the connection from the fetching host, so no regional extract was needed. ' +
        'The query keeps only amenity, cuisine, drive_through and opening_hours (no names or coordinates); the raw response is not redistributed and no element ID, name, location or raw opening_hours value is stored here.'}),
      artifactRecord('osm-copyright-page', terms, {note:'Licence and attribution terms page.'})],
    facts:[fact]};
}

// ---- USDA FoodData Central ------------------------------------------------------------------------------------------
const FDC_SETS = {
  foundation:{download:'fdc-foundation', energy:['1008', '2048', '2047'], release:'Foundation Foods, October 2026 release (file dated 2026-10-29)'},
  sr_legacy:{download:'fdc-sr-legacy', energy:['1008'], release:'SR Legacy, April 2018 (final; the SR Legacy file listed on the FoodData Central download page on 2026-12-02)'},
  fndds:{download:'fdc-fndds', energy:['208'], release:'FNDDS 2021-2023, October 2024 release (file dated 2024-10-31; the FNDDS file listed on the download page on 2026-12-02)'}
};
const ENERGY_NAMES = {1008:'Energy (kcal)', 2048:'Energy, Atwater Specific Factors (kcal)', 2047:'Energy, Atwater General Factors (kcal)', 208:'Energy (kcal), FNDDS nutrient number 208'};
// [set, fdc_id, liquid, use_for]. Generic foods only; compound ingredients (sauces built in store, flavoured syrups, sandwiches) stay unsourced.
const FOODS = [
  ['foundation', 746782, true, 'whole milk'], ['foundation', 746778, true, '2% milk'], ['foundation', 746776, true, 'nonfat milk'],
  ['fndds', 2705412, true, 'oat milk'], ['fndds', 2705409, true, 'almond milk, unsweetened'], ['fndds', 2705407, true, 'almond milk, sweetened'],
  ['fndds', 2705404, true, 'soy milk, sweetened'], ['fndds', 2705405, true, 'soy milk, unsweetened'],
  ['sr_legacy', 170859, true, 'heavy cream'], ['sr_legacy', 171255, true, 'half and half'], ['sr_legacy', 170860, false, 'whipped cream topping'],
  ['sr_legacy', 171890, true, 'brewed coffee'], ['sr_legacy', 171891, true, 'espresso'], ['fndds', 2710428, true, 'iced or cold-brewed coffee'],
  ['sr_legacy', 171889, true, 'decaf brewed coffee'], ['fndds', 2710379, true, 'decaf espresso'], ['sr_legacy', 174116, true, 'coconut milk beverage, sweetened'],
  ['sr_legacy', 173227, true, 'black tea, brewed'], ['sr_legacy', 171917, true, 'green tea, brewed'], ['sr_legacy', 171946, true, 'hibiscus tea, brewed'],
  ['sr_legacy', 173647, true, 'water and ice'],
  ['foundation', 746784, false, 'granulated sugar'], ['sr_legacy', 169661, true, 'maple syrup'], ['sr_legacy', 169578, true, 'table syrup'],
  ['sr_legacy', 167957, true, 'fruit-flavoured syrup'], ['sr_legacy', 167743, true, 'cane syrup'], ['sr_legacy', 169640, true, 'honey'],
  ['sr_legacy', 174117, true, 'chocolate syrup'], ['sr_legacy', 168841, true, 'caramel or butterscotch topping'], ['sr_legacy', 169593, false, 'cocoa powder'],
  ['sr_legacy', 173471, true, 'vanilla extract'], ['sr_legacy', 171320, false, 'ground cinnamon'], ['sr_legacy', 170926, false, 'ground ginger'],
  ['sr_legacy', 168450, false, 'pumpkin purée'], ['sr_legacy', 171326, false, 'ground nutmeg'], ['sr_legacy', 173468, false, 'table salt'], ['sr_legacy', 169641, false, 'jam'],
  ['sr_legacy', 174987, false, 'butter croissant'], ['sr_legacy', 172765, false, 'blueberry muffin'], ['sr_legacy', 174899, false, 'plain bagel'],
  ['sr_legacy', 175063, false, 'English muffin'], ['foundation', 325871, false, 'white bread'], ['foundation', 335240, false, 'whole-wheat bread'],
  ['sr_legacy', 172716, false, 'chocolate chip cookie'], ['sr_legacy', 172725, false, 'oatmeal cookie'], ['sr_legacy', 173410, false, 'salted butter'],
  ['sr_legacy', 167940, false, 'cinnamon roll, frosted'], ['sr_legacy', 167542, false, 'granola bar'],
  ['foundation', 748967, false, 'whole egg'], ['foundation', 747997, false, 'egg white'], ['sr_legacy', 172187, false, 'scrambled egg'], ['foundation', 328637, false, 'cheddar'], ['foundation', 746767, false, 'Swiss cheese'],
  ['foundation', 329370, false, 'mozzarella'], ['foundation', 2647440, false, 'provolone'], ['sr_legacy', 173418, false, 'cream cheese'],
  ['foundation', 746952, false, 'sliced ham'], ['foundation', 749420, false, 'cooked bacon'], ['sr_legacy', 173871, false, 'turkey sausage, cooked'],
  ['sr_legacy', 172941, false, 'sliced turkey breast'], ['sr_legacy', 171477, false, 'roasted chicken breast'], ['sr_legacy', 171579, false, 'pesto'],
  ['foundation', 1999632, false, 'baby spinach'], ['foundation', 321360, false, 'grape tomatoes'], ['foundation', 746769, false, 'romaine lettuce'],
  ['sr_legacy', 171705, false, 'avocado'], ['foundation', 2346396, false, 'rolled oats'], ['sr_legacy', 173905, false, 'cooked oatmeal'], ['foundation', 1105314, false, 'banana'],
  ['foundation', 2346411, false, 'blueberries'], ['foundation', 2346409, false, 'strawberries'], ['foundation', 2346410, false, 'raspberries'],
  ['sr_legacy', 169910, false, 'mango'], ['sr_legacy', 173217, true, 'lemonade'], ['sr_legacy', 167771, true, 'apple juice'],
  ['foundation', 2259794, false, 'Greek yogurt, whole milk'], ['foundation', 2346393, false, 'almonds'], ['foundation', 2346395, false, 'pecans'],
  ['foundation', 2515375, false, 'hazelnuts'], ['sr_legacy', 172470, false, 'peanut butter'], ['sr_legacy', 169677, false, 'potato chips']
];
const ML = {cup:236.5882365, 'fl oz':29.5735295625, tbsp:14.78676478125, tsp:4.92892159375};
const UNIT_ALIASES = {cup:'cup', cups:'cup', 'fl oz':'fl oz', tbsp:'tbsp', tablespoon:'tbsp', tsp:'tsp', teaspoon:'tsp'};
// A liquid's grams per millilitre come from one of its own FDC portion weights: the first plain cup portion, else fl oz, tbsp, tsp.
function volumePortion(portions, units) {
  const found = [];
  for (const p of portions) {
    const unit = units.get(p.measure_unit_id) || 'undetermined';
    const phrase = [p.amount, unit === 'undetermined' ? '' : unit, p.portion_description, /^\d+$/.test(p.modifier || '') ? '' : p.modifier].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    const m = /^(\d+(?:\.\d+)?) (cups?|fl oz|tbsp|tablespoon|tsp|teaspoon)(?: \(8 fl oz\)|, fluid\b.*)?$/i.exec(phrase);
    if (m && Number(p.gram_weight) > 0) found.push({amount:Number(m[1]), unit:UNIT_ALIASES[m[2].toLowerCase()], phrase, gram_weight:Number(p.gram_weight)});
  }
  for (const unit of ['cup', 'fl oz', 'tbsp', 'tsp']) {const p = found.find(x => x.unit === unit); if (p) return p;}
  return null;
}
const perMl = p => p.gram_weight / (p.amount * ML[p.unit]);
function buildUsda(a) {
  const licence = a.meta('fdc-licence'), licenceText = pageText(licence.body);
  if (!/published under CC0 1\.0 Universal/.test(licenceText)) throw new Error('fdc-licence page no longer states CC0 1.0 Universal.');
  const TERMS = 'CC0 1.0 Universal: "USDA FoodData Central data are in the public domain and they are not copyrighted. They are published under CC0 1.0 Universal (CC0 1.0)"; ' +
    'FoodData Central asks to be listed as the source (U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, fdc.nal.usda.gov).';
  const facts = [], files = [];
  for (const [set, cfg] of Object.entries(FDC_SETS)) {
    const art = a.meta(cfg.download), z = unzip(art.body), want = FOODS.filter(f => f[0] === set), ids = new Set(want.map(f => String(f[1])));
    files.push(artifactRecord(cfg.download, art, {release:cfg.release}));
    const foods = csv(z.get('food.csv')().toString('utf8'), r => ['foundation_food', 'sr_legacy_food', 'survey_fndds_food'].includes(r.data_type));
    const byId = new Map(foods.map(f => [f.fdc_id, f]));
    const energy = new Map(), units = new Map(csv(z.get('measure_unit.csv')().toString('utf8')).map(u => [u.id, u.name]));
    for (const n of csv(z.get('food_nutrient.csv')().toString('utf8'), r => ids.has(r.fdc_id) && cfg.energy.includes(r.nutrient_id))) {
      if (!energy.has(n.fdc_id)) energy.set(n.fdc_id, {});
      energy.get(n.fdc_id)[n.nutrient_id] = n.amount;
    }
    const portions = csv(z.get('food_portion.csv')().toString('utf8'), r => ids.has(r.fdc_id));
    for (const [, id, liquid, use] of want) {
      const f = byId.get(String(id));
      if (!f) throw new Error('FDC ' + id + ' is not a main food in ' + cfg.download + '.');
      const later = foods.find(x => x.description.toLowerCase() === f.description.toLowerCase() && x.fdc_id !== f.fdc_id && x.publication_date > f.publication_date);
      if (later) throw new Error('FDC ' + id + ' "' + f.description + '" has a later publication: ' + later.fdc_id + ' (' + later.publication_date + ').');
      const e = energy.get(String(id)) || {}, nutrient = cfg.energy.find(k => e[k] !== undefined && e[k] !== '');
      if (!nutrient) throw new Error('FDC ' + id + ' has no energy value.');
      const kcal = round1(Number(e[nutrient])), portion = liquid ? volumePortion(portions.filter(p => p.fdc_id === String(id)).sort((x, y) => Number(x.seq_num || x.id) - Number(y.seq_num || y.id)), units) : null;
      facts.push({fact_id:'fdc-' + id, source_id:'usda-fdc', fdc_id:id, description:f.description, data_type:f.data_type, release:cfg.release, publication_date:f.publication_date,
        url:art.meta.url, terms:TERMS, retrieved:day(art.meta.fetched_at), sha256:art.meta.sha256, page:'https://fdc.nal.usda.gov/food-details/' + id + '/nutrients',
        use_for:use, energy_nutrient:nutrient + ' ' + ENERGY_NAMES[nutrient], kcal_per_100g:kcal,
        volume_portion:portion ? {phrase:portion.phrase, amount:portion.amount, unit:portion.unit, gram_weight:portion.gram_weight} : null,
        g_per_ml:portion ? Math.round(perMl(portion) * 10000) / 10000 : null, kcal_per_100ml:portion ? round1(kcal * perMl(portion)) : null});
    }
  }
  facts.sort((x, y) => FOODS.findIndex(f => f[1] === x.fdc_id) - FOODS.findIndex(f => f[1] === y.fdc_id));
  return {file:'usda-kcal.json', source_id:'usda-fdc', title:'Energy per 100 g (and per 100 ml for liquids) of base ingredients of a coffee menu, USDA FoodData Central',
    license:'CC0-1.0',
    cite:'For an ingredient made of one of these foods set fdc_id and source_id "usda-fdc", and kcal_per_100 = kcal_per_100g when its unit is g or kcal_per_100ml when its unit is ml ' +
      '(a fact without kcal_per_100ml cannot source an ml ingredient). check-dataset.cjs compares those three fields with the fact of that fdc_id. Compound ingredients stay unsourced.',
    ml_rule:'kcal_per_100ml = kcal_per_100g × grams per ml, rounded to 0.1, where grams per ml come from the food\'s own FDC portion weight (the first plain "cup" portion, else "fl oz", "tbsp", "tsp"; ' +
      '1 cup = 236.5882365 ml, 1 fl oz = 29.5735295625 ml, 1 tbsp = 14.78676478125 ml, 1 tsp = 4.92892159375 ml). Foods without such a portion have no kcal_per_100ml.',
    energy_rule:'Energy in kcal per 100 g as FDC lists it, rounded to 0.1: nutrient 1008 (Energy) where present, else 2048 (Atwater Specific Factors), else 2047 (Atwater General Factors) for Foundation Foods; 1008 for SR Legacy; 208 for FNDDS.',
    release_note:'Foundation Foods facts come from the October 2026 release. Liquids whose Foundation record has no volume portion, and foods Foundation Foods does not cover, come from SR Legacy (April 2018) or FNDDS 2021-2023 (October 2024 release), the current files of those data types on 2026-12-02; FDC IDs are stable across releases.',
    artifacts:[...files, artifactRecord('fdc-licence-page', licence, {note:'Licensing statement (CC0 1.0 Universal) on the FoodData Central API guide.'})],
    facts};
}

// ---- FDA major food allergens -----------------------------------------------------------------------------------------
const FDA_LIST = [['milk', 'Milk'], ['egg', 'Eggs'], ['fish', 'Fish'], ['crustacean_shellfish', 'Crustacean shellfish'], ['tree_nuts', 'Tree nuts'], ['peanuts', 'Peanuts'],
  ['wheat', 'Wheat'], ['soybeans', 'Soybeans'], ['sesame', 'Sesame']];
function buildFda(a) {
  const page = a.meta('fda-allergens'), text = pageText(page.body);
  const list = /The nine major food allergens are: (.{20,300}?) Sesame Allergy Labeling/.exec(text);
  if (!list) throw new Error('fda-allergens page no longer lists the nine major food allergens.');
  for (const [, label] of FDA_LIST) if (!list[1].includes(label)) throw new Error('fda-allergens list lacks ' + label + '.');
  if (!/As of January 1, 2023, sesame must be labeled as an allergen/.test(text)) throw new Error('fda-allergens page lacks the sesame date.');
  const TERMS = 'U.S. Government work (FDA), not subject to copyright in the United States; used as reference facts (the nine allergen names and the sesame labelling date).';
  return {file:'fda-allergens.json', source_id:'fda-major-allergens', title:'The nine major food allergens (FDA, FASTER Act)', license:'US-government-work (public domain)',
    cite:'Reference data: ingredients[].contains and may_contain use only these codes (the seed schema enforces it); the App code is code, the page wording is label.',
    artifacts:[artifactRecord('fda-page', page, {list_text:list[1].trim()})],
    facts:FDA_LIST.map(([code, label]) => ({fact_id:'fda-' + code, source_id:'fda-major-allergens', code, label, labelling_required_from:code === 'sesame' ? '2023-01-01' : null,
      url:page.meta.url, terms:TERMS, retrieved:day(page.meta.fetched_at), sha256:page.meta.sha256}))};
}

// ---- OPM federal holidays ---------------------------------------------------------------------------------------------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nth = (y, m, weekday, n) => {const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), d = 1 + (weekday - first + 7) % 7 + (n - 1) * 7; return iso(y, m, d);};
const lastMonday = (y, m) => {const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate(), wd = new Date(Date.UTC(y, m - 1, lastDay)).getUTCDay(); return iso(y, m, lastDay - (wd + 6) % 7);};
const iso = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
// 5 U.S.C. 6103(a) dates, then the in-lieu rule OPM states (Saturday -> preceding Friday, Sunday -> following Monday).
function statutory(y) {
  const raw = [['New Year’s Day', iso(y, 1, 1)], ['Birthday of Martin Luther King, Jr.', nth(y, 1, 1, 3)], ['Washington’s Birthday', nth(y, 2, 1, 3)],
    ['Memorial Day', lastMonday(y, 5)], ['Juneteenth National Independence Day', iso(y, 6, 19)], ['Independence Day', iso(y, 7, 4)], ['Labor Day', nth(y, 9, 1, 1)],
    ['Columbus Day', nth(y, 10, 1, 2)], ['Veterans Day', iso(y, 11, 11)], ['Thanksgiving Day', nth(y, 11, 4, 4)], ['Christmas Day', iso(y, 12, 25)]];
  return raw.map(([name, date]) => {
    const wd = zone.weekday(date), observed = wd === 'sat' ? zone.addDays(date, -1) : wd === 'sun' ? zone.addDays(date, 1) : date;
    return {name, legal_date:date, date:observed};
  });
}
const normName = s => s.replace(/[’']/g, '\'');
// Rows of the "<year> Holiday Schedule" table of the OPM page: printed date, footnote marks, holiday name.
function opmRows(html, year) {
  const at = html.indexOf('<caption>' + year + ' Holiday Schedule</caption>'), end = html.indexOf('</tbody>', at);
  if (at < 0 || end < 0) throw new Error('OPM page lacks the ' + year + ' holiday table.');
  const rows = [...html.slice(at, end).matchAll(/<tr>\s*<td>([^<]*?)\s*(?:<span class="Footnote">(\*+)<\/span>)?\s*<\/td>\s*<td>([^<]*)<\/td>\s*<\/tr>/g)];
  const notes = [...html.slice(end, html.indexOf('</section>', end)).matchAll(/<p class="Footnote"><span>(\*+)<\/span>([\s\S]*?)<\/p>/g)]
    .map(m => ({mark:m[1], text:m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()}));
  return rows.map(m => {
    const p = /^(\w+), (\w+) (\d{2})$/.exec(m[1].trim());
    if (!p) throw new Error('Unreadable OPM row ' + m[1]);
    const date = iso(year, MONTHS.indexOf(p[2]) + 1, Number(p[3]));
    if (zone.longDate(zone.atLocal(date, '12:00')).split(',')[0] !== p[1]) throw new Error('OPM row ' + m[1] + ': ' + date + ' is not a ' + p[1] + '.');
    const mark = m[2] || '', note = notes.find(n => n.mark === mark);
    return {date, name:m[3].trim(), printed:m[1].trim(), note:mark && note ? note.text : null};
  });
}
function buildOpm(a) {
  const page = a.meta('opm-holidays'), html = page.body.toString('utf8');
  const TERMS = 'U.S. Government work (U.S. Office of Personnel Management), not subject to copyright in the United States; used as facts (holiday dates and names).';
  const facts = [];
  for (const year of [2025, 2026]) {
    const rows = opmRows(html, year), law = statutory(year);
    for (const r of rows) {
      if (r.name === 'Inauguration Day') {
        facts.push({fact_id:'opm-' + r.date + '-inauguration', source_id:'opm-federal-holidays', date:r.date, name:r.name, scope:'washington_dc_area', legal_date:r.date, observed:false, page_note:r.note});
        continue;
      }
      const l = law.find(x => normName(x.name) === normName(r.name));
      if (!l || l.date !== r.date) throw new Error('OPM row ' + r.date + ' ' + r.name + ' disagrees with 5 U.S.C. 6103 and the in-lieu rule (' + (l ? l.date : 'no such holiday') + ').');
      facts.push({fact_id:'opm-' + r.date, source_id:'opm-federal-holidays', date:r.date, name:normName(r.name), scope:'federal', legal_date:l.legal_date, observed:l.legal_date !== r.date,
        page_note:l.legal_date !== r.date ? r.note : null});
    }
    if (rows.filter(r => r.name !== 'Inauguration Day').length !== 11) throw new Error('OPM ' + year + ' lists ' + rows.length + ' rows, not 11 holidays.');
  }
  return {file:'opm-holidays.json', source_id:'opm-federal-holidays', title:'U.S. federal holidays 2025 and 2026 (OPM)', license:'US-government-work (public domain)',
    cite:'A calendar entry for a federal holiday sets source_id "opm-federal-holidays" and date = the fact\'s date (the day OPM lists; for 2026-07-04, a Saturday, that is Friday 2026-07-03). ' +
      'check-dataset.cjs requires the entry\'s date to be a federal-scope fact date. Inauguration Day applies to the Washington, DC, area only and does not fit a Colorado store calendar.',
    artifacts:[artifactRecord('opm-page', page, {tables:'2025 Holiday Schedule, 2026 Holiday Schedule',
      note:'On 2026-12-02 the page answered HTTP 403 to curl\'s default client from the fetching host and HTTP 200 to this script\'s request, so the page itself is hashed.'})],
    facts:facts.map(f => ({...f, url:page.meta.url, terms:TERMS, retrieved:day(page.meta.fetched_at), sha256:page.meta.sha256, http_status:page.meta.status}))};
}

// ---- Toast menu prices -----------------------------------------------------------------------------------------------
const toCents = s => Math.round(Number(s.replace('$', '')) * 100);
const derive = (cents, pct) => Math.round(cents / (1 + pct / 100));
function buildToast(a) {
  const coffee = a.meta('toast-coffee'), coldBrew = a.meta('toast-cold-brew'), report = a.meta('toast-report'), oct = a.meta('oct-2025-report');
  const ec = excerptRecord('toast-coffee-search-summary', a.excerpt('toast-coffee'), coffee), eb = excerptRecord('toast-cold-brew-search-summary', a.excerpt('toast-cold-brew'), coldBrew);
  const read = (re, text, what) => {const m = re.exec(text); if (!m) throw new Error('Toast source lacks ' + what + '.'); return m;};
  const drip10 = read(/regular hot coffee at Toast restaurants was (\$\d\.\d\d) in October 2026/, ec.text, 'the October 2026 hot coffee median');
  const dripPct = read(/Hot coffee prices were (\d+\.\d)% higher than in October 2025/, ec.text, 'the hot coffee yearly change');
  const cold10 = read(/cold brew at Toast restaurants in October 2026 was (\$\d\.\d\d)/, eb.text, 'the October 2026 cold brew median');
  const coldPct = read(/shows a (\d+\.\d)% rise from October 2025/, eb.text, 'the cold brew yearly change');
  const rt = pageText(report.body), ot = pageText(oct.body);
  // The two news pages are matched on their figures and a few key words only, so no sentence of theirs is quoted here.
  const feb = read(/drip coffee[^$]{0,60}(\$\d\.\d\d), up (\d+\.\d)% from February 2025[^$]{0,80}cold brew[^$]{0,20}(\$\d\.\d\d), up (\d+\.\d)% from February 2025/, rt, 'the report figures');
  const o25 = read(/cold brew[^$]{0,60}October 2025 to (\$\d\.\d\d)[^$]{0,120}?hot coffee[^$]{0,20}(\$\d\.\d\d)/, ot, 'the October 2025 figures');
  const MONITOR_TERMS = 'Toast, Inc. data pages; copyrighted, used as facts only (published median prices); no text, table or page is redistributed.';
  const REPORT_TERMS = 'News report of Toast data (Daily Coffee News, 2026-03-11); copyrighted, used as facts only (two published medians and their yearly changes).';
  const monitor = (excerpt, page) => ({source_id:'toast-menu-price-monitor', url:page.meta.url, terms:MONITOR_TERMS, retrieved:excerpt.retrieved, sha256:excerpt.sha256,
    http_status:page.meta.status, confirmation:'pending: rests on a search tool\'s summary (not the page text); to be confirmed against the page at the reference capture'});
  const fromReport = {source_id:'toast-restaurant-trends-report', url:report.meta.url, terms:REPORT_TERMS, retrieved:day(report.meta.fetched_at), sha256:report.meta.sha256, http_status:report.meta.status};
  const corroboration = (cents) => ({url:oct.meta.url, http_status:oct.meta.status, retrieved:day(oct.meta.fetched_at), sha256:oct.meta.sha256, cents,
    note:'News report (published 2025-11-13) of Toast\'s October 2025 medians; matches the derived value.'});
  const d10 = toCents(drip10[1]), c10 = toCents(cold10[1]), d02 = toCents(feb[1]), c02 = toCents(feb[3]);
  const facts = [
    {fact_id:'toast-drip-m-2026-10', price_list_id:'pl-2026-10', item_id:'itm-drip', size:'M', cents:d10, basis:'US median price of a regular hot coffee on Toast restaurant menus, October 2026', yoy_pct:Number(dripPct[1]), derived:null, ...monitor(ec, coffee)},
    {fact_id:'toast-cold-brew-m-2026-10', price_list_id:'pl-2026-10', item_id:'itm-cold-brew', size:'M', cents:c10, basis:'US median price of a cold brew on Toast restaurant menus, October 2026', yoy_pct:Number(coldPct[1]), derived:null, ...monitor(eb, coldBrew)},
    {fact_id:'toast-drip-m-2025-10', price_list_id:'pl-2025-10', item_id:'itm-drip', size:'M', cents:derive(d10, Number(dripPct[1])), basis:'October 2025 median, from the October 2026 median and its yearly change',
      yoy_pct:null, derived:{from:'toast-drip-m-2026-10', rule:'round(cents / (1 + yoy_pct / 100))'}, corroborated_by:corroboration(toCents(o25[2])), ...monitor(ec, coffee)},
    {fact_id:'toast-cold-brew-m-2025-10', price_list_id:'pl-2025-10', item_id:'itm-cold-brew', size:'M', cents:derive(c10, Number(coldPct[1])), basis:'October 2025 median, from the October 2026 median and its yearly change',
      yoy_pct:null, derived:{from:'toast-cold-brew-m-2026-10', rule:'round(cents / (1 + yoy_pct / 100))'}, corroborated_by:corroboration(toCents(o25[1])), ...monitor(eb, coldBrew)},
    {fact_id:'toast-drip-m-2026-02', price_list_id:'pl-2026-02', item_id:'itm-drip', size:'M', cents:d02, basis:'median price of a regular drip coffee, Toast report of 2026-03-11 (up on February 2025)', yoy_pct:Number(feb[2]), derived:null, ...fromReport},
    {fact_id:'toast-cold-brew-m-2026-02', price_list_id:'pl-2026-02', item_id:'itm-cold-brew', size:'M', cents:c02, basis:'median price of a cold brew coffee, Toast report of 2026-03-11 (up on February 2025)', yoy_pct:Number(feb[4]), derived:null, ...fromReport},
    {fact_id:'toast-drip-m-2025-02', price_list_id:'pl-2025-01', item_id:'itm-drip', size:'M', cents:derive(d02, Number(feb[2])), basis:'February 2025 median, from the report\'s median and its change on February 2025',
      yoy_pct:null, derived:{from:'toast-drip-m-2026-02', rule:'round(cents / (1 + yoy_pct / 100))'}, ...fromReport},
    {fact_id:'toast-cold-brew-m-2025-02', price_list_id:'pl-2025-01', item_id:'itm-cold-brew', size:'M', cents:derive(c02, Number(feb[4])), basis:'February 2025 median, from the report\'s median and its change on February 2025',
      yoy_pct:null, derived:{from:'toast-cold-brew-m-2026-02', rule:'round(cents / (1 + yoy_pct / 100))'}, ...fromReport}
  ];
  return {file:'toast-prices.json', source_id:null, title:'US median menu prices of a regular hot coffee and a cold brew (Toast data) behind the medium drip and cold brew prices',
    license:'facts only (source pages copyrighted); the two search summaries are third-party text kept verbatim only to re-check their SHA-256, outside the MIT and CC0 grants',
    cite:'Each price list carries sources [{item_id, size, source_id}] for itm-drip M and itm-cold-brew M; the price in the list equals the fact with that price_list_id, item_id and size (check-dataset.cjs).',
    artifacts:[ec, eb, artifactRecord('toast-report-page', report), artifactRecord('oct-2025-report-page', oct)], facts};
}

// ---- check ------------------------------------------------------------------------------------------------------------
const FILES = ['toast-prices.json', 'usda-kcal.json', 'fda-allergens.json', 'opm-holidays.json', 'osm-hours.json'];
function check(dir = OUT) {
  const problems = [], counts = {};
  const need = (ok, msg) => {if (!ok) problems.push(msg);};
  for (const file of FILES) {
    const p = path.join(dir, file);
    if (!fs.existsSync(p)) {problems.push(file + ' is missing.'); continue;}
    const j = readJson(p), excerpts = new Map((j.artifacts || []).filter(x => x.kind === 'search_summary').map(x => [x.sha256, x]));
    for (const x of excerpts.values()) need(sha256(Buffer.from(x.text, 'utf8')) === x.sha256, file + ': search summary ' + x.artifact_id + ' text does not hash to its sha256.');
    counts[file] = (j.facts || []).length;
    need(counts[file] > 0, file + ' holds no facts.');
    for (const f of j.facts || []) {
      const id = file + ' ' + (f.fact_id || '?');
      need(typeof f.url === 'string' && /^https?:\/\/\S+$/.test(f.url), id + ': url missing or malformed.');
      need(typeof f.terms === 'string' && f.terms.length >= 10, id + ': terms missing.');
      need(typeof f.retrieved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.retrieved), id + ': retrieval date missing or malformed.');
      need(typeof f.sha256 === 'string' && /^[0-9a-f]{64}$/.test(f.sha256), id + ': sha256 missing or malformed.');
      need((j.artifacts || []).some(x => x.sha256 === f.sha256), id + ': its sha256 names no recorded artifact.');
      if (f.http_status === 403) need(excerpts.has(f.sha256), id + ': the page answered 403, so its sha256 must be that of a stored search summary.');
    }
  }
  const load = f => fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : {facts:[]};
  const toast = load('toast-prices.json');
  for (const f of toast.facts) if (f.derived) {
    const base = toast.facts.find(x => x.fact_id === f.derived.from);
    need(base && f.cents === derive(base.cents, base.yoy_pct), 'toast ' + f.fact_id + ': derived value ' + f.cents + ' does not follow from ' + f.derived.from + '.');
    if (f.corroborated_by) need(f.corroborated_by.cents === f.cents, 'toast ' + f.fact_id + ': corroborating report gives ' + f.corroborated_by.cents + '.');
  }
  for (const f of toast.facts) if (f.http_status === 403) {
    const text = (toast.artifacts.find(x => x.sha256 === f.sha256) || {}).text || '';
    if (!f.derived) need(text.includes('$' + (f.cents / 100).toFixed(2)) && text.includes(f.yoy_pct.toFixed(1) + '%'), 'toast ' + f.fact_id + ': the excerpt does not state ' + f.cents + ' and ' + f.yoy_pct + '%.');
  }
  for (const f of load('usda-kcal.json').facts) {
    need(Number.isInteger(f.fdc_id) && typeof f.kcal_per_100g === 'number', 'usda ' + f.fact_id + ': fdc_id or kcal_per_100g missing.');
    if (f.volume_portion) need(f.kcal_per_100ml === round1(f.kcal_per_100g * perMl(f.volume_portion)), 'usda ' + f.fact_id + ': kcal_per_100ml does not follow from its portion.');
    else need(f.kcal_per_100ml === null, 'usda ' + f.fact_id + ': kcal_per_100ml without a volume portion.');
  }
  const fda = load('fda-allergens.json').facts.map(f => f.code);
  need(JSON.stringify(fda) === JSON.stringify(ALLERGENS), 'fda: codes ' + fda.join(',') + ' are not the App\'s nine allergen codes in order.');
  const opm = load('opm-holidays.json');
  for (const year of [2025, 2026]) {
    const law = statutory(year), got = opm.facts.filter(f => f.scope === 'federal' && f.date.startsWith(year + '-'));
    need(got.length === 11 && law.every(l => got.some(f => f.date === l.date && normName(f.name) === normName(l.name) && f.legal_date === l.legal_date)), 'opm ' + year + ': facts disagree with 5 U.S.C. 6103 and the in-lieu rule.');
  }
  const osm = load('osm-hours.json').facts[0];
  if (osm) {
    need(osm.places.parsed + osm.places.unparsed === osm.places.matched && osm.places.cafe + osm.places.fast_food === osm.places.matched, 'osm: place counts do not add up.');
    for (const d of WEEK) {
      const t = osm.weekdays.all[d], r = osm.store_ranges[d], q = t.opening_min;
      need(t.closed + (t.places - t.closed) === osm.places.parsed && q.min <= q.p05 && q.p05 <= q.p50 && q.p50 <= q.p95 && q.p95 <= q.max, 'osm ' + d + ': table is inconsistent.');
      need(r.open[0] === q.p05 && r.open[1] === q.p95 && r.close[0] === t.closing_min.p05 && r.close[1] === Math.min(t.closing_min.p95, LATEST_CLOSE) && r.closed_allowed === (t.closed_share >= CLOSED_SHARE_MIN), 'osm ' + d + ': store_ranges do not follow from the table.');
    }
  }
  return {problems, counts};
}

function main(argv) {
  const arg = k => {const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null;};
  if (argv.includes('--download')) return download(arg('--download'), path.resolve(arg('--raw') || '.')).then(() => 0);
  if (argv.includes('--build')) {
    const a = artifacts(path.resolve(arg('--raw')));
    fs.mkdirSync(OUT, {recursive:true});
    for (const doc of [buildToast(a), buildUsda(a), buildFda(a), buildOpm(a), buildOsm(a)]) {
      const tmp = path.join(OUT, '.' + doc.file + '.tmp');
      fs.writeFileSync(tmp, JSON.stringify(doc, null, 1) + '\n');
      fs.renameSync(tmp, path.join(OUT, doc.file));
    }
  }
  const {problems, counts} = check(argv.includes('--dir') ? path.resolve(arg('--dir')) : OUT);
  for (const p of problems) console.error('FAIL ' + p);
  console.log((problems.length ? 'FAIL' : 'PASS') + ' source facts: ' + Object.entries(counts).map(([f, n]) => f + ' ' + n).join(', ') + '; ' +
    (problems.length ? problems.length + ' problems' : 'every fact has url, terms, retrieval date and sha256'));
  return problems.length ? 1 : 0;
}
module.exports = {parseHours, weekTable, storeRanges, weeklyWithin, statutory, check, derive, perMl, WEEK, toMin};
if (require.main === module) Promise.resolve(main(process.argv.slice(2))).then(code => {process.exitCode = code;}, e => {console.error(e.message); process.exitCode = 1;});
