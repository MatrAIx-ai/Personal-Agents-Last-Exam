#!/usr/bin/env node
'use strict';
// Restaurant items for the food catalog, from MenuStat: the nutrition tables that US restaurant chains publish, collected by
// the New York City Department of Health (NYC Open Data, "DOHMH MenuStat (Historical)", January 2017 and January 2018).
// Used by tools/build-catalog.cjs; build time only, no network, deterministic.
//
//   node tools/restaurant-foods.cjs --raw <raw> [--sample <n> [seed]] [--chain <name>]    counts, and names to read
//
// The table has 65,219 rows. Most are variants (one pizza in every crust and size, one latte with every milk and cup), parts of
// a dish and fountain drinks, so a stated rule decides which are kept:
//   1. A row needs energy, fat, carbohydrate and protein as plain numbers that can be true together (see `wrong`). An item in
//      both years is taken from January 2018; an item only in January 2017 is taken when the 2018 table has none of its name.
//   2. Left out: parts and extras ("..., for Tacos", "Add ...", build-your-own rows), combos and bundles, rows that give the
//      filling only, and soft drinks, juices, waters, beers and wines of other makers.
//   3. The rows of a chain that differ only in size, crust, bread, milk or sauce are one item in several versions. Each item
//      gets one version first (the middle size, the usual crust or milk), then the others in turn.
//      A child's size is left out when the item has another.
//   4. A chain gives at most LIMIT.dishes dishes, LIMIT.drinks drinks (LIMIT.ownDrinks when most of its menu is drinks) and
//      LIMIT.parts sauces, sides and fillings (LIMIT.ownParts when its menu is a list of parts), in turn over the table's food
//      categories. First come the items that were on the menu in both years, and of those the ones with the most versions;
//      items for children, one region or a limited time come last.
// Values are stored per 100 g or per 100 ml where the table gives a believable weight or volume of the item as served, else
// per serving (`per: 'serving'`, no weight). Nothing is estimated.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spelled} = require('./short-names.cjs');

const LIMIT = {dishes: 140, drinks: 20, ownDrinks: 100, parts: 10, ownParts: 40};
const DIR = 'menustat/nyc-qgc5-ecnb', URL = 'https://data.cityofnewyork.us/resource/qgc5-ecnb.csv';
const FILES = [
  {file: 'rows-0.csv', sha256: '7c6a8358affd63d0704c5c894d2cda8a33ca0247bd0d48dabd928415b1e23ab6'},
  {file: 'rows-1.csv', sha256: '9e9e0a8d23f04334b95aa2f03524acc5d682882bbcf6262afdd5d39f07cc75c3'}
];
const SHA256 = 'd0b448cf624f5935174055ddcbac34b6b827f487efd0574bc6961d6b0c80a363';      // of the two files one after the other
const RELEASES = [['2018', 'January 2018'], ['2017', 'January 2017']].map(([year, month]) => ({
  id: 'menustat-' + year, year, dataset: 'MenuStat (New York City), ' + month, published: year + '-01', url: URL, retrieved: '2026-12-31', sha256: SHA256}));

// How the chains write their names, where the table does it differently.
const CHAIN = {'7 Eleven': '7-Eleven', 'Baskin Robbins': 'Baskin-Robbins', "Checker's Drive-In/Rallys": "Checkers & Rally's", 'Chick-Fil-A': 'Chick-fil-A',
  "Ci Ci's Pizza": "CiCi's Pizza", "Dickey's Barbeque Pit": "Dickey's Barbecue Pit", 'Dominos': "Domino's", "Dunkin' Donuts": "Dunkin'", 'Einstein Bros': 'Einstein Bros. Bagels',
  'In-N-Out Burger': 'In-N-Out', "PF Chang's": "P.F. Chang's", "Steak 'N Shake": "Steak 'n Shake", "TGI Friday's": 'TGI Fridays', 'Bojangles': "Bojangles'", 'Bonefish Grill': 'Bonefish Grill'};

const NUTRIENTS = {energy: 'calories', fat: 'total_fat', saturated: 'saturated_fat', trans: 'trans_fat', cholesterol: 'cholesterol', sodium: 'sodium',
  potassium: 'potassium', carbs: 'carbohydrates', protein: 'protein', sugars: 'sugar', fiber: 'dietary_fiber'};
const MACROS = ['energy', 'fat', 'carbs', 'protein'];
const CATEGORY = {'Beverages': 'beverages', 'Desserts': 'sweets', 'Baked Goods': 'baked-goods', 'Soup': 'soups-sauces'};
const OUNCE = 28.3495, FLUID_OUNCE = 29.5735;
const sig4 = x => (x === 0 ? 0 : Number(x.toPrecision(4)));
const key = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// ---- reading ----
function parseCsv(text) {
  const rows = [];
  let field = '', row = [], quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch !== '"') field += ch; else if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); field = ''; row = []; }
    else if (ch !== '\r') field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
function readRows(raw) {
  const all = crypto.createHash('sha256'), rows = [];
  for (const {file, sha256} of FILES) {
    const full = path.join(raw, DIR, file), bytes = fs.readFileSync(full), got = crypto.createHash('sha256').update(bytes).digest('hex');
    if (got !== sha256) throw new Error(full + ': SHA-256 ' + got + ' differs from the recorded ' + sha256);
    all.update(bytes);
    parseCsv(bytes.toString('utf8')).forEach((r, i) => rows.push({...r, at: file + ':' + (i + 1)}));
  }
  if (all.digest('hex') !== SHA256) throw new Error('the two files together do not have the recorded SHA-256');
  return rows;
}
const number = s => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : null);

// ---- what is left out ----
const PART = /(^|, )(for|in|on) (?!the )|(^|, )(add|adds|add ons?|extras?|a little bit|choose|choice)\b|\b(create|build|make|design) your\b|\b(cyo|byo|mto)\b|\b\d\+? toppings?\b|\bcustom\b/i;
const FOR = /, for \S/i;
const BUNDLE = /\b(combo|combos|meal deal|value meal|wacky pack|bundle|family (meal|pack|feast|style)|party (pack|tray|platter)|catering|picnic|choose (two|2)|pick (two|2)|serves \d+|feeds \d+|bucket|kids meal|box lunch|gallon|2 liter|2-liter|half gallon|sack|crate|by the (pint|quart))\b/i;
// Drinks of other makers, by brand (never kept) and by kind (kept when a drink of the chain's own is made with it: "Latte w/ 2% Milk").
const BRANDS = new RegExp('\\b(' + ('coke|coca.?cola|sprite|fanta|pepsi|mountain dew|mtn dew|dr\\.? pepper|mr\\.? pibb|pibb|barq\'?s|mug root beer|sierra mist|7.?up|a&w|big red|hi.?c|fuze|dasani|aquafina|powerade|gatorade|minute maid|' +
  'tropicana|lipton|brisk|gold peak|honest|nestea|snapple|arizona|vitamin ?water|smart ?water|fiji|perrier|pellegrino|evian|deja blue|mello yellow?|squirt|crush|sunkist|canada dry|seagrams?|schweppes|red bull|monster energy|' +
  'rockstar|full throttle|amp energy|simply (orange|apple|lemonade)|naked|odwalla|izze|ibc|jarritos|fresca|cheerwine|sobe|v8|ocean spray|welch\'?s|juicy juice|capri sun|kool.?aid|sun ?drop|rc cola|tahitian treat|hawaiian punch|' +
  'yoo.?hoo|tractor|budweiser|bud ?light|bud|coors|miller|michelob|corona|dos equis|heineken|stella|blue moon|guinness|samuel adams|sam adams|yuengling|modelo|tecate|pacifico|shock top|lagunitas|sierra nevada|new belgium|fat tire|' +
  'mist twi?st|manzanita sol|angry orchard|smirnoff|white claw|higher alcohol|craft') + ')\\b', 'i');
const OTHERS = new RegExp('\\b(' + ('root beer|ginger ale|tonic|club soda|cola|soda|bottled water|sparkling water|water|stout|lager|pilsner|ipa|ale|draft|draught|beer|cider|chardonnay|cabernet|merlot|pinot|sauvignon|riesling|moscato|zinfandel|' +
  'malbec|syrah|shiraz|chianti|prosecco|champagne|sangiovese|wine|brut|vodka|whiskey|bourbon|tequila|rum|gin|scotch|cognac|brandy|liqueur|80 proof|bottle service|juice|milk') + ')\\b', 'i');
const OWN_DRINK = /latte|mocha|cappuccino|frappuccino|macchiato|americano|espresso|coffee|chai|\btea\b|steamer|hot chocolate|cocoa|smoothie|shake|malt|float|freeze|slush|limeade|lemonade|blizzard|frosty|coolatta|frapp|refresher|cold brew|margarita|mojito|martini|sangria|mule|daiquiri|colada|icee|slurpee/i;
const WHOLE = /\b(burger|cheeseburger|sandwich|sub|hoagie|burrito|panini|wrap|melt|club|cheesesteak|platter|entree|dinner|bowl|omelette|omelet|quesadilla|pizza)\b/i;
const SMALL = /slider|mini|kids|junior|jr\b|slice|bite|taco|1 piece|snack|bowl of (fruit|berries)|fruit|side|burger bowl|soup|salad|half|1\/2|egg white|petite/i;

// Values that cannot be true together. `grams` is the weight or volume of the serving, or null.
function wrong(n, drink, grams) {
  const est = 4 * n.protein + 9 * n.fat + 4 * n.carbs;
  if (n.energy > 4000) return true;
  if (est > 60 && n.energy < est * 0.6) return true;
  if (!drink && n.energy > 60 && n.energy > est * 1.5 + 30) return true;
  if ((n.saturated || 0) + (n.trans || 0) > n.fat * 1.1 + 1 || (n.sugars || 0) > n.carbs * 1.1 + 1 || (n.fiber || 0) > n.carbs * 1.1 + 1) return true;
  if ((n.sodium || 0) > 15000 || (n.cholesterol || 0) > 3500) return true;
  return grams !== null && (n.fat + n.carbs + n.protein > grams * 1.05 || n.energy > grams * 9.05);
}
// The weight or volume of the item as served, as {per: 'g' | 'ml', grams}, or null when the table gives none that can be believed.
function weight(row, n, drink) {
  const size = number(row.serving_size), unit = row.serving_size_unit;
  if (!(size > 0)) return null;
  if (drink ? !/^(fl oz|oz|ml)$/.test(unit) : !/^(g|oz)$/.test(unit)) return null;
  const amount = unit === 'g' || unit === 'ml' ? size : unit === 'oz' && !drink ? size * OUNCE : size * FLUID_OUNCE;
  // "6 oz Sirloin": the weight in the name is the uncooked cut's, not the plate's.
  if (!drink && unit === 'oz' && new RegExp('(^|[^\\d.])' + String(size).replace('.', '\\.') + '[ -]?oz', 'i').test(row.item_name) && /Entrees|Burgers|Sandwiches/.test(row.food_category)) return null;
  if (amount < 3 || amount > (drink ? 2000 : 2500) || n.fat + n.carbs + n.protein > amount * 1.05 || n.energy > amount * 9.05) return null;
  // A dish that would hold less than 20 kcal in 100 g is weighed wrongly; soups, salads and vegetables may.
  if (!drink && n.energy / amount < 0.2 && !/Soup|Salads|Toppings/.test(row.food_category) && !/vegetable|broccoli|bean|slaw|salad|soup|fruit|carrot|squash|greens|asparagus|spinach|mushroom|pickle/i.test(row.item_name)) return null;
  return {per: drink ? 'ml' : 'g', grams: Number(amount.toFixed(1))};
}

// ---- names ----
const SIZES = ['short', 'extra small', 'x small', 'xsmall', 'mini', 'small', 'kids & small', 'tall', 'junior', 'regular', 'reg', 'medium', 'grande', 'individual', 'personal', 'single', 'classic', 'original', 'full', 'full size', 'full portion', 'full order',
  'dinner', 'double', 'large', 'venti', 'venti iced', 'triple', 'extra large', 'x large', 'xlarge', 'x-large', 'giant', 'trenta', 'trenta iced', 'doppio', 'quad', 'snack size', 'regular size', 'family', 'family size', 'shorti', 'monster', 'half', '1/2', '1/2 order', '1/2 portion', 'lunch', 'lighter portion', 'kids', 'kid', 'kiddie', 'bigs', 'cup', 'bowl',
  'side', 'whole', 'slice', 'bottle', 'glass', 'rt 44', 'solo', 'footlong', 'bread bowl', 'light', 'high calorie', 'low calorie', 'low', 'high', 'pizza for one', 'large slice', 'medium slice', 'small slice', 'family slice', 'deep deep dish', 'carryout', 'dining room', 'to go', 'steamed', 'full rack', 'half rack'];
const SIZE = new RegExp('^(' + SIZES.map(s => s.replace(/[/]/g, '\\/')).join('|') + '|\\d+([./]\\d+)?\\s*("|in|inch|fl\\.? ?oz|oz|ml|slices?|scoops?|pieces?|pc|ct|count|large slice|medium slice|small slice)( scoop| slice)?|(\\d+ )?(large|medium|small) (slice|flatbread slice))$', 'i');
const REGION = /\b(only|region|regional|select (regions|locations)|license locations|local specialty|east of|west of|mississippi)\b|^(fl|california|columbus|chicago|cincinnati|louisville)$/i;
const VERSION = [/ on (?!the )[^,]*?(crust|bread|roll|wrap|bagel|bun|biscuit|croissant|muffin|mini|regular|giant|tortilla|flatbread|ciabatta|toast)\b/i,
  / w\/ (whole|2%|skim|nonfat|non fat|fat free|1%|low ?fat|soy|almond|coconut|light|cream|half & half)( coconut| almond| soy)?( milk| cream)?( & (no )?whipped (cream|topping))?/i, / w\/(out)? whipped (cream|topping)/i];
const MIDDLE = [/\b(medium|grande|regular|reg|individual|12"|12 in|6 in)\b/i, /\b(16 (fl )?oz|20 (fl )?oz|large|1 slice|slice|small|tall)\b/i];
const USUAL = /original crust|hand tossed|original pan|2% milk|white (regular|sub|bread)|on (a )?bun/i;
const LEAST = /\bkids?\b|kiddie|\bmini\b|giant|trenta|gluten free|light\b|skinny|decaf|sugar free|no sugar/i;

// What a row's name says besides the item itself: size, crust, bread, milk, region. Rows with the same `item` are its versions.
function itemOf(name) {
  let n = name;
  for (const re of VERSION) n = n.replace(re, '');
  return key(n.split(', ').filter((s, i) => i === 0 || !(SIZE.test(s.trim()) || REGION.test(s))).join(' ').replace(/\b(kids|kid's)\b/gi, ' ').replace(/^\d+ (?=[a-z])/i, ''));
}
// The table leaves out most apostrophes and hyphens; these words get them back.
const SPELLED = [[/\bBMT\b/g, 'B.M.T.'], [/\bDouble Double\b/g, 'Double-Double'], [/\bFilet O Fish\b/g, 'Filet-O-Fish'], [/\bBloomin Onion\b/g, "Bloomin' Onion"], [/\bChick Fil a\b/gi, 'Chick-fil-A'], [/\bSmores\b/g, "S'mores"], [/ N (?=[A-Z])/g, " 'n "],
  [/\b(Dave|Newman|Ken|Reese|Hershey|Chang|Smucker|Udi|Colonel|Flo|Charley|Lay|Wilbur|Guinevere|Montague|Friendly|Mama|Mom|Joe|Frisch|Krystal|Benny|Culver|Vickie|Zapp|Mott|Murphy|Victoria|Renfro|Tito|Buddha|Fisherman|Devil|Granny|Mike|Jack Daniel|Papa John|M&M|General Tso|Shepherd|Momma|Walt|Caleb|Emperor)s\b/g, "$1's"],
  [/\bBarbeque\b/g, 'Barbecue'], [/\bBJs\b/g, "BJ's"], [/\bGF\b/g, 'Gluten Free'], [/\bSweedish\b/g, 'Swedish'], [/\bZaTar\b/g, "Za'atar"], [/\bGo Gurt\b/g, 'Go-Gurt'], [/\bA1\b/g, 'A.1.']];
const ACRONYM = /^(BBQ|BLT|BLTA|KFC|IHOP|TGI|NY|NYC|PB|PBJ|PB&J|USDA|XL|XXL|II|III|IV)$/;
const word = w => (/^[A-Z]{4,}$/.test(w) && !ACRONYM.test(w) ? w[0] + w.slice(1).toLowerCase() : w);
function nameOf(chain, row, household) {
  let n = row.item_name.replace(/\s+/g, ' ').trim().replace(/\bw\/\s?out\b|\bw\/o\b/gi, 'without').replace(/\bw\/\s*/gi, 'with ').replace(/\s+,/g, ',').replace(/[\s,]+$/, '').replace(/(\d)oz\b/g, '$1 oz').split(' ').map(word).join(' ');
  for (const [re, to] of SPELLED) n = n.replace(re, to);
  // "KFC Famous Bowl" by KFC: the chain is said once.
  for (const c of [chain, row.restaurant]) {
    const k = key(c);
    if (key(n).startsWith(k + ' ')) { let i = 0, seen = ''; while (key(seen) !== k && i < n.length) seen += n[i++]; n = n.slice(i).replace(/^['\u2019]?s\b/, '').replace(/^[\s,®™-]+/, '') || n; break; }
  }
  if (household && !key(n).includes(key(household)) && !(/slice/i.test(household) && /slice/i.test(n)) && !(/^\d/.test(household) && new RegExp('^' + parseFloat(household) + '\\b').test(n))) n += ', ' + household;
  return chain + ', ' + n.charAt(0).toUpperCase() + n.slice(1);
}
// The table's household measure, when it says how much of the item the values are for ("1/6 of Pizza", "2 Pieces").
function measureOf(row) {
  const text = row.serving_size_household.replace(/\s+/g, ' ').trim().split(';').pop().trim();
  if (/^1\/\d+ (of )?pizza$/i.test(text)) return text.replace(/ (of )?pizza/i, ' of the pizza');
  if (/^(\d+|\d+\/\d+|\d+\.\d+) (slices?|pieces?|cups?|tbsp|scoops?|wings?|strips?|tenders?|ribs?|rolls?|cookies?|pancakes?|tacos?)$/i.test(text)) return text.toLowerCase().replace(/^(\d{2,}|[2-9]) (.*[^s])$/, '$1 $2s');
  return null;
}

// ---- choosing ----
const YES = v => v === '1' || /^(true|yes)$/i.test(v || '');
function pick(raw, taken = new Set()) {
  const rows = readRows(raw), left = {}, out = k => { left[k] = (left[k] || 0) + 1; };
  const years = new Map(), rowOf = new Map();
  for (const r of rows) { if (!years.has(r.menu_item_id)) years.set(r.menu_item_id, new Set()); years.get(r.menu_item_id).add(r.year); }
  for (const r of rows) {
    const n = {};
    for (const [id, column] of Object.entries(NUTRIENTS)) { const v = number(r[column]); if (v !== null) n[id] = v; }
    if (!MACROS.every(m => m in n)) continue;
    const had = rowOf.get(r.menu_item_id);
    if (!had || had.row.year < r.year) rowOf.set(r.menu_item_id, {row: r, n});
  }
  const usable = rowOf.size;
  out('no energy, fat, carbohydrate or protein as a plain number'); left['no energy, fat, carbohydrate or protein as a plain number'] = years.size - usable;
  const chains = new Map(), names = new Map();
  const candidates = [];
  for (const {row, n} of rowOf.values()) {
    const drink = row.food_category === 'Beverages', part = row.food_category === 'Toppings & Ingredients', chain = CHAIN[row.restaurant] || row.restaurant, name = row.item_name;
    if (!chains.has(chain)) chains.set(chain, {chain, items: 0, eligible: 0, dishes: 0, drinks: 0, parts: 0, weighed: 0, by_serving: 0, selected: 0});
    const c = chains.get(chain);
    c.items++;
    if (wrong(n, drink, null)) { out('values that cannot be true together'); continue; }
    if (FOR.test(name) || PART.test(name)) { out('part of a dish, an extra or a build-your-own row'); continue; }
    if (BUNDLE.test(name)) { out('combo, bundle or bulk pack'); continue; }
    if (drink && (n.energy < 5 || BRANDS.test(name) || (OTHERS.test(name) && !OWN_DRINK.test(name)))) { out('drink of another maker, or without energy'); continue; }
    if (!drink && !part && WHOLE.test(name) && !SMALL.test(name) && n.energy < 150) { out('values of a filling only'); continue; }
    if (!drink && /^((organic|low ?fat|fat free|reduced fat|non ?fat|skim|whole|1%|2%|white|chocolate|strawberry|vanilla|apple|orange|cranberry|100%) )*(milk|juice)( box| jug| carton| bottle)?(,.*)?$/i.test(name)) { out('drink of another maker, or without energy'); continue; }
    if (part && n.energy < 5) { out('part of a dish, an extra or a build-your-own row'); continue; }
    c.eligible++;
    const w = weight(row, n, drink), segments = name.split(', ');
    const rank = (years.get(row.menu_item_id).size > 1 ? 0 : 1) + (row.year === '2017' ? 4 : 0) + (YES(row.limited_time_offer) ? 2 : 0) + (YES(row.regional) || segments.some(s => REGION.test(s)) ? 2 : 0) + (/\bkids?\b/i.test(name) ? 3 : 0) + (!part && !drink && /, [12](\.\d+)? (fl )?oz$/i.test(name) ? 3 : 0);
    const version = (MIDDLE[0].test(name) ? 0 : MIDDLE[1].test(name) ? 1 : segments.some(s => SIZE.test(s)) ? 2 : 0) + (VERSION.some(re => re.test(name)) && !USUAL.test(name) ? 1 : 0) + (LEAST.test(name) ? 3 : 0);
    candidates.push({row, n, w, chain, kind: drink ? 'drinks' : part ? 'parts' : 'dishes', drink, part, item: itemOf(name), rank, version});
  }
  const byChain = new Map();
  for (const x of candidates) { if (!byChain.has(x.chain)) byChain.set(x.chain, []); byChain.get(x.chain).push(x); }
  const picked = [];
  for (const chain of [...byChain.keys()].sort()) {
    const all = byChain.get(chain), c = chains.get(chain);
    const some = kind => all.filter(x => x.kind === kind).length, own = some('parts') > some('dishes');      // a build-your-own menu
    for (const kind of ['dishes', 'drinks', 'parts']) {
      const limit = kind === 'parts' && own ? LIMIT.ownParts : kind === 'drinks' && some('drinks') > all.length / 2 ? LIMIT.ownDrinks : LIMIT[kind];
      const items = new Map();
      for (const x of all.filter(x => x.kind === kind)) { if (!items.has(x.item)) items.set(x.item, []); items.get(x.item).push(x); }
      // Items by table category, each with its versions in order; a 2017 row counts only when 2018 has no version of the item.
      const groups = new Map();
      for (const list of items.values()) {
        let newest = list.some(x => x.row.year === '2018') ? list.filter(x => x.row.year === '2018') : list;
        for (let i = newest.length; i < list.length; i++) out('January 2017 row of an item that is in the 2018 table');
        const grown = newest.filter(x => !/\bkids?\b/i.test(x.row.item_name));
        if (grown.length && grown.length < newest.length) { for (let i = grown.length; i < newest.length; i++) out("child's size of an item that is in"); newest = grown; }
        newest.sort((a, b) => a.version - b.version || a.rank - b.rank || a.row.item_name.length - b.row.item_name.length || a.row.menu_item_id - b.row.menu_item_id);
        const g = newest[0].row.food_category, rank = Math.min(...newest.map(x => x.rank));
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push({rank, list: newest, first: newest[0]});
      }
      for (const g of groups.values()) g.sort((a, b) => a.rank - b.rank || b.list.length - a.list.length || a.first.row.item_name.length - b.first.row.item_name.length || a.first.row.menu_item_id - b.first.row.menu_item_id);
      // The queue: first versions of all items, then second versions, ...; inside a round the categories in proportion to their size.
      const queue = [], most = Math.max(0, ...[...groups.values()].flat().map(x => x.list.length));
      for (let round = 0; round < most; round++) {
        const lists = [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, g]) => g.filter(x => x.list[round]).map(x => x.list[round]));
        const spots = lists.flatMap((l, g) => l.map((x, i) => ({x, at: (i + 0.5) / l.length, g})));
        queue.push(...spots.sort((a, b) => a.at - b.at || a.g - b.g).map(s => s.x));
      }
      let count = 0;
      for (const x of queue) {
        if (count >= limit) { out('over the limit for one chain'); continue; }
        const household = measureOf(x.row), name = nameOf(chain, x.row, x.w ? null : household), k = key(name);
        if (name.length > 160) { out('name over 160 characters'); continue; }
        if (names.has(k) || taken.has(k)) { out('name already in the catalog'); continue; }
        names.set(k, x);
        count++; c[kind]++; c.selected++; c[x.w ? 'weighed' : 'by_serving']++;
        picked.push(toFood(x, spelled(name), household));
      }
    }
  }
  return {picked, left, rows: rows.length, items: years.size, usable, chains: [...chains.values()].sort((a, b) => (a.chain < b.chain ? -1 : 1)),
    years: Object.fromEntries(RELEASES.map(r => [r.id, {rows: rows.filter(x => x.year === r.year).length, eligible: candidates.filter(x => x.row.year === r.year).length}]))};
}
function toFood({row, n, w, drink, part}, name, household) {
  const factor = w ? 100 / w.grams : 1, nutrients = {};
  for (const id of Object.keys(NUTRIENTS)) if (id in n) nutrients[id] = sig4(n[id] * factor);
  const label = household && !drink && !/^1\/\d|^(\d+ of|0?\.)/.test(household) ? household.replace(/^1 /, '') : 'serving';
  const portions = !w ? [{label: 'serving', grams: null}]  : [{label, grams: w.grams}];      // the App adds ml and fl oz to a food given per 100 ml
  const category = CATEGORY[row.food_category] || (part && /sauce|dressing|salsa|dip\b|gravy|syrup|mayo|mustard|ketchup|ranch|vinaigrette|marinara|queso|hummus|guacamole|spread|butter|cream cheese|jelly|jam/i.test(row.item_name) ? 'soups-sauces' : 'meals-sides');
  return {id: 'rst-' + row.menu_item_id, version: 1, fdc_id: null, release: 'menustat-' + row.year, name, source: row.restaurant_item_name.replace(/\s+/g, ' ').trim(), category,
    ...(w ? w.per === 'ml' ? {per: 'ml'} : {} : {per: 'serving'}), nutrients, portions, row: row.at, group: row.food_category};
}

if (require.main === module) {
  const args = process.argv.slice(2), at = f => { const i = args.indexOf(f); return i < 0 ? null : args[i + 1]; };
  const r = pick(path.resolve(at('--raw')));
  console.log(JSON.stringify({rows: r.rows, items: r.items, usable: r.usable, picked: r.picked.length, left: r.left, years: r.years}, null, 1));
  if (args.includes('--chains')) for (const c of r.chains) console.log(Object.values(c).join('\t'));
  let list = r.picked;
  if (at('--chain')) list = list.filter(f => f.name.startsWith(at('--chain')));
  if (at('--sample')) {
    let seed = Number(args[args.indexOf('--sample') + 2]) || 1;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    list = [...list].map(f => [rnd(), f]).sort((a, b) => a[0] - b[0]).slice(0, Number(at('--sample'))).map(x => x[1]);
  } else if (!at('--chain')) list = [];
  for (const f of list) console.log(f.id, '|', f.name, '|', f.per || 'g', f.portions.map(p => p.label + ' ' + p.grams).join(', '), '|', Math.round(f.nutrients.energy), '|', f.category, '|', f.release.slice(-4));
}
module.exports = {RELEASES, FILES, DIR, LIMIT, CHAIN, CATEGORY, pick, readRows, key};
