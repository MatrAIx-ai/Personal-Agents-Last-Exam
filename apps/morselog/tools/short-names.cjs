#!/usr/bin/env node
'use strict';
// Short, plain display names for the catalog foods: "Bananas, raw" -> "Banana, fresh"; "Cereals, oats, regular and quick,
// unenriched, cooked with water (includes boiling and microwaving), without salt" -> "Oatmeal, regular or quick, cooked with
// water". The source's own description is kept unchanged beside it (`source_name`). Build time only; no network, no clock,
// no random numbers: the same foods always get the same names.
//
// How: a name is cut into parts. Each part is said in plain words and gets a rank: 0 = always kept (what the food is, its
// form, fat level, salt, skin), 1 to 3 = left out, and put back only where two foods would otherwise share a name, the most
// telling rank (1) first and only the parts that differ. tools/short-names.tsv holds names set one by one (id, name), which
// win over the rules.
//
// tools/build-catalog.cjs calls names() and writes the lengths before and after to data/catalog-manifest.json (`names`).
// This file run by itself prints foods of data/catalog.json to read, the source's description above the short name:
//   node tools/short-names.cjs --sample 300 [seed]
//   node tools/short-names.cjs --grep <regex>
const fs = require('node:fs');
const path = require('node:path');

const OVERRIDES = path.join(__dirname, 'short-names.tsv');
const key = s => s.trim().replace(/\s+/g, ' ').toLowerCase();
const capital = s => s.replace(/^([("'’]*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase());
const part = (text, rank = 0) => ({text, rank});

// ---- letter case ----
// USDA writes brands in capitals: McDONALD'S, HONEY NUT CHEERIOS. Short words that are abbreviations stay.
const KEEP_CAPS = new Set(('USDA BBQ KFC PAM USA IHOP NFS NS II III IV XL XXL TV UHT DHA EPA ARA BLT PB PBJ IPA TGI EAS NOS MLT PF LS WG RTD KC AMP GNC').split(' '));
const SPECIAL = new Map([["M&M'S", "M&M's"], ['DIGIORNO', 'DiGiorno'], ['OZ', 'oz'], ['US', 'US'], ['FT', 'ft'], ['M&M', 'M&M']]);
function lowerCaps(s, longest = 0) {
  return s.replace(/[\p{L}\p{N}&'’.]*\p{Lu}{2,}[\p{L}\p{N}&'’.]*|\bM&M'?S?\b/gu, w => {
    if (w.length <= longest) return w;
    if (SPECIAL.has(w)) return SPECIAL.get(w);
    if (KEEP_CAPS.has(w.replace(/['’.]/g, '')) || /^([A-Z]\.)+$/.test(w) || /\d/.test(w)) return w;
    const mc = /^(Mc|Mac|De|Di)(?=\p{Lu}{2})/u.exec(w);
    if (mc) return mc[0] + w[mc[0].length] + w.slice(mc[0].length + 1).toLowerCase();
    return w.toLowerCase().replace(/^\P{L}*\p{L}|(?<=[.&-])\p{L}/gu, c => c.toUpperCase());
  });
}
// Slips of the pen in the sources. `source_name` keeps them; the short name does not.
const SLIPS = new Map(Object.entries({mulitgrain: 'multigrain', turrnip: 'turnip', bluberries: 'blueberries', reconsitituted: 'reconstituted', chesnut: 'chestnut', pannetone: 'panettone', mulligatawany: 'mulligatawny', mouvedre: 'mourvedre', bollilo: 'bolillo', lingenberry: 'lingonberry',
  alantic: 'atlantic', amercian: 'american', argugula: 'arugula', proscuitto: 'prosciutto', chaddar: 'cheddar', chees: 'cheese', chilpotle: 'chipotle', chiptole: 'chipotle', chociolate: 'chocolate', choclate: 'chocolate', chocoloate: 'chocolate', cookied: 'cookie', dresssing: 'dressing',
  protien: 'protein', eblow: 'elbow', everythiing: 'everything', feild: 'field', guawa: 'guava', harvet: 'harvest', holiiday: 'holiday', halloweenn: 'halloween', kumbucha: 'kombucha', lorganic: 'organic', mdium: 'medium', muffine: 'muffin', nautral: 'natural', nestl: 'nestle', nigirl: 'nigiri', peant: 'peanut',
  pinapple: 'pineapple', planc: 'plant', pomgrante: 'pomegranate', preaded: 'breaded', sausge: 'sausage', seosoned: 'seasoned', sncaks: 'snacks', sstyle: 'style', stawberry: 'strawberry', toritilla: 'tortilla', buritto: 'burrito', boullion: 'bouillon', crueller: 'cruller', guiness: 'guinness',
  giardineiera: 'giardiniera', tacquitos: 'taquitos', banbini: 'bambini'}));
const spelled = s => s.replace(/\p{L}+/gu, w => { const right = SLIPS.get(w.toLowerCase()); return !right ? w : w === w.toUpperCase() ? right.toUpperCase() : /^\p{Lu}/u.test(w) ? right[0].toUpperCase() + right.slice(1) : right; }).replace(/\bMCDonald/g, 'McDonald');
// The second and later parts of a name start small, unless they are names ("Italian", "Greek", "Fuji").
const NAMES = new RegExp('^(' + ('Italian Greek French English American Mexican Chinese Swiss German Danish Belgian Spanish Irish Indian Thai Japanese Korean Vietnamese Cuban Puerto Hawaiian Asian ' +
  'African Latino Navajo Apache Hopi Shoshone Alaska Atlantic Pacific Australian New Fuji Gala Granny Honeycrisp Red Golden Anjou Bartlett Bosc Hass Florida California Texas Virginia Vidalia ' +
  'Parmesan Cheddar Romano Gouda Colby Monterey Muenster Provolone Brie Feta Roma Choice Select Prime Wagyu Angus Denver Yukon Dijon Worcestershire Caesar Canadian Polish Vienna Boston Manhattan ' +
  'Southern Szechuan Oriental Mediterranean Middle Native Reese Pepsi Coca Cola USDA Creole Cajun Bavarian Persian Turkish Valencia Medjool Deglet Napa Swedish Christmas Easter Halloween').split(' ').join('|') + ')\\b');
// Names that SR Legacy writes small: "gala", "manhattan style".
const PROPER = /\b(fuji|gala|granny smith|golden delicious|red delicious|honeycrisp|bartlett|anjou|bosc|benedict|italian|french|spanish|english|japanese|chinese|mexican|swedish|danish|german|greek|indian|irish|manhattan|new england|parmesan|cheddar|romano|gouda|colby|monterey|swiss|brie|limburger|muenster|provolone|roquefort|camembert|worcestershire|hawaiian|puerto rican|california|florida|great northern|american|asian|canadian|polish|vienna|cos|navel oranges|valencias|european|boston|virginia|cornish|valencia|tahitian|thompson|russian|oregon|new zealand|zealand|greenland|harvard|hawaii|alaska native|alaska|sitka|kiev|salvadoran|caesar)\b/g;
const proper = s => s.replace(PROPER, w => w.replace(/(^|\s)\p{Ll}/gu, c => c.toUpperCase()).replace(/^Cos$/, 'cos'));
const small = s => (/^\p{Lu}\p{Ll}/u.test(s) && !NAMES.test(s) && !/^\p{Lu}\p{Ll}+['’]s\b/u.test(s) && !/\s\p{Lu}\p{Ll}/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

// ---- cutting a name into parts ----
function split(name) {
  const out = []; let depth = 0, at = '';
  for (let i = 0; i < name.length; i++) {
    const c = name[i];
    if (c === '(') depth++; else if (c === ')') depth = Math.max(0, depth - 1);
    if ((c === ',' || c === ';') && depth === 0 && !(/\d/.test(name[i - 1] || '') && /\d/.test(name[i + 1] || ''))) { out.push(at.trim()); at = ''; } else at += c;
  }
  out.push(at.trim());
  return out.filter(Boolean);
}

// ---- what a part says in plain words ----
const METHOD = '(roasted|broiled|baked|grilled|braised|stewed|simmered|boiled|steamed|fried|pan-fried|pan-broiled|pan-browned|microwaved|poached|scrambled|hard-boiled|fast fried|slow roasted|toasted|smoked|pan-broil)';
// [pattern of a whole part, plain words or null (left out for good), rank]
const PARTS = [
  // meat
  [/^separable lean and fat$/i, 'lean and fat', 2], [/^separable lean only$|^lean only$/i, 'lean only', 0], [/^(composite of )?separable fat$/i, m => (m[1] ? 'mixed cuts, fat only' : 'fat only'), 0], [/^seam fat only$/i, 'seam fat only', 0],
  [/^trimmed to (.+?) (?:thickness )?fat$/i, m => 'trimmed to ' + m[1] + ' fat', 2], [/^all grades$/i, 'all grades', 3], [/^(choice|select|prime)$/i, m => capital(m[1].toLowerCase()), 2],
  [/^(boneless|bone-in|bone in)$/i, m => m[1].toLowerCase().replace('bone in', 'bone-in'), 2], [/^lip[- ](on|off)$/i, m => 'lip-' + m[1].toLowerCase(), 2],
  [/^imported$/i, 'imported', 3], [/^variety meats and by-products$/i, null], [/^composite of trimmed retail cuts( \(.*\))?$/i, m => 'mixed cuts' + (m[1] || ''), 0], [/^may contain additives$/i, 'may contain additives', 1], [/^cooked without skin$/i, null], [/^mixed species$/i, 'mixed species', 2],
  [/^broilers? or fryers?$|^broiler$/i, 'broiler', 3], [/^all classes$/i, 'all classes', 3], [/^retail parts$/i, 'sold as parts', 3], [/^from whole bird$/i, 'from a whole bird', 2],
  [/^meat only$/i, 'no skin', 0], [/^meat and skin$/i, 'with skin', 0], [/^skin eaten$/i, 'with skin', 0], [/^skin not eaten$/i, 'no skin', 0], [/^NS as to skin eaten$/i, 'skin not stated', 1],
  [/^skin or coating eaten$/i, 'coating eaten', 0], [/^skin or coating not eaten$/i, 'coating not eaten', 0], [/^NS as to skin or coating eaten$/i, 'coating not stated', 1],
  [/^with added solution$|^enhanced$/i, 'with added broth', 1], [/^trotter off$/i, 'trotter off', 2],
  // how it was cooked and kept
  [/^dry heat$/i, 'dry heat', 2], [/^moist heat$/i, 'moist heat', 2], [/^cooked-roasted$/i, 'roasted', 0], [/^(cooked )?pan-broil(ed)?$/i, 'pan-broiled', 0],
  [/^drained( solids)?$|^drained and rinsed$/i, 'drained', 2], [/^solids and liquids$/i, 'with liquid', 1], [/^rinsed in tap water$/i, 'rinsed', 1], [/^regular pack$/i, 'regular', 3],
  [/^raw, fresh$|^fresh, raw$/i, 'raw', 0], [/^unheated$/i, 'unheated', 1], [/^heated$/i, 'heated', 0], [/^unprepared$/i, 'unprepared', 1], [/^as purchased$/i, null], [/^refrigerated$/i, 'refrigerated', 2],
  [/^commercially[- ]prepared$|^commercial$/i, 'store-bought', 2], [/^ready[- ]to[- ](serve|eat|drink|heat|cook)$/i, m => 'ready to ' + m[1].toLowerCase(), 2], [/^prepackaged or deli$/i, null],
  [/^prepared[- ]from[- ]recipe$|^home[- ]?prepared$|^home recipe$|^homemade$/i, 'homemade', 0], [/^prepared$/i, 'prepared', 1], [/^canned entree$/i, 'canned', 0], [/^frozen entree$/i, 'frozen meal', 0],
  [/^prepared with equal volume (.+)$/i, m => 'made with ' + m[1], 0], [/^prepared with (.+)$/i, m => 'made with ' + m[1], 0], [/^from (raw|pre-cooked)$/i, m => 'cooked from ' + m[1].toLowerCase(), 1],
  // salt, fat, sugar, vitamins, enrichment
  [/^(with salt( added)?|with added salt|salt added|sodium added)$/i, 'with salt', 0], [/^(without|no) (added )?salt( added)?$/i, 'no salt', 1], [/^no added fat$/i, 'no fat added', 1], [/^fat added$/i, 'with added fat', 0],
  [/^NS as to fat( added)?$/i, 'added fat not stated', 1], [/^NS as to fat type$/i, 'fat not stated', 1], [/^enriched$/i, 'enriched', 1], [/^unenriched$/i, 'unenriched', 1], [/^fortified$/i, 'fortified', 1],
  [/^(un)?enriched flour$/i, m => m[0].toLowerCase(), 1], [/^with(out)? added (nonfat milk solids|vitamins?|calcium|ascorbic|nutrients).*$/i, m => m[0], 3], [/^fortified with .*$/i, m => m[0], 2],
  [/^low[- ]?fat$/i, 'low fat', 0], [/^nonfat$|^fat[- ]free$/i, 'fat free', 0], [/^(low sodium|low salt)$/i, 'low sodium', 0], [/^(no|without) sugar added$/i, 'no sugar added', 0],
  [/^(made )?with (partially )?hydrogenated .*$/i, m => m[0], 2],
  // plants
  [/^(im)?mature seeds?$/i, m => (m[1] ? 'fresh' : 'dried'), 3], [/^(red ripe|ripe)$/i, 'ripe', 3], [/^edible[- ]podded$/i, 'edible pods', 0], [/^(all varieties|all commercial varieties|all types|all areas|year round average|all styles)$/i, null],
  [/^flesh and skin$|^with skin$|^peel eaten$/i, 'with skin', 0], [/^flesh$|^without skin$|^flesh without skin$|^peel not eaten$/i, 'no skin', 0], [/^cooked in skin$/i, 'cooked in skin', 1], [/^includes skin$/i, 'with skin', 1],
  // milk and drinks
  [/^fluid$/i, null], [/^(\d[\d.]*%) milkfat$/i, m => m[1] + ' fat', 1], [/^cultured$/i, 'cultured', 3],  [/^bottled$/i, 'bottled', 1], [/^canned or bottled$/i, 'canned or bottled', 1],
  // the survey's own words
  [/^NFS$/i, 'type not stated', 1], [/^NS as to brewed or instant$/i, 'type not stated', 1], [/^NS as to (.+)$/i, m => m[1] + ' not stated', 1],
  [/^(from )?fast food( or restaurant)?$|^from restaurant or fast food$/i, 'fast food', 0], [/^from restaurant$/i, 'restaurant', 0],
  [/^(cooked|raw|canned|frozen|dried|dry|condensed|powder|instant)$/i, m => m[1].toLowerCase(), 0]
].map(([re, to, rank]) => ({re, to, rank}));

// Shorter ways to say things across parts, applied to the whole name first.
const PHRASES = [
  [/\s*\(Includes foods for USDA's Food Distribution Program\)/gi, ''], [/\s*\(includes? [^)]*\)/gi, ''], [/\s*\(formerly[^)]*\)/gi, ''], [/\s+\/\s+/g, ' or '], [/\band\/or\b/gi, 'or'], [/\bw\/(?=\S)/g, 'with '], [/ -- /g, ', '],
  [/\bbaked, broiled,? or roasted\b/gi, 'baked or roasted'], [/\bbaked,? broiled,? or fried\b/gi, 'baked or fried'], [/\bbaked or broiled\b/gi, 'baked'],
  [/\bwhite or NFS\b/g, 'white'], [/([^,\s]) (?=separable lean)/gi, '$1, '], [/\bcarrorts\b/g, 'carrots'], [/^collards\b/i, 'Collard greens'], [/^egg omelet or scrambled egg\b/i, 'Omelet or scrambled egg'], [/\bvegetables including carrots, broccoli,? (?:or|and) dark-green leafy\b/gi, 'vegetables (with carrots or greens)'], [/\bvegetables excluding carrots, broccoli,? (?:or|and) dark-green leafy\b/gi, 'vegetables (no carrots or greens)'],
  [/\bvegetables excluding tomato and carrots\b/gi, 'vegetables (no tomato or carrots)'], [/\bvegetables including tomato or carrots\b/gi, 'vegetables (with tomato or carrots)'],
  [/\bmargarine-like, vegetable oil spread\b/gi, 'Vegetable oil spread'], [/\bregular and quick\b/gi, 'regular or quick'], [/\braw, fresh\b|\bfresh, raw\b/gi, 'raw'], [/\bgarbanzo beans, bengal gram\b/gi, 'garbanzo'],
  [/\b(\d+)% lean(?: meat)? (?:\/|or) \d+% fat\b/gi, '$1% lean'], [/\s*\(may contain additives to retain moisture\)/gi, ', may contain additives'], [/\bdry, mix\b/gi, 'dry mix'], [/\b(cooked|boiled) (with|without) salt\b/gi, '$1, $2 salt'], [/\bmade from home recipe or purchased at a bakery\b/gi, 'homemade or bakery'], [/^sweet potatoes, french fried\b/gi, 'Sweet potato fries'], [/\bpotatoes, french fried\b/gi, 'French fries'], [/\bpotatoes, frozen, french fried\b/gi, 'French fries, frozen'], [/\bred, ripe\b/gi, 'red ripe'], [/, or(?= )/g, ' or'], [/, and(?= )/g, ' and']
];

// "with added calcium and vitamins A, D, E" is one part, though it has commas in it: they are kept aside until the name is written.
const ADDED = /\b(?:with(?:out)? added|fortified with)\b[^,(]*(?:, (?:and )?(?:(?:vitamins?|calcium|potassium|phosphorus|aspartame|sodium-citrate)\b[^,(]*|[A-K]\d{0,2}(?: and [A-K]\d{0,2})?)(?=,|$| \())+/gi;

// ---- what a food is called first ----
// Shelf words that say nothing about the food itself.
const SHELF = /^(beverages|snacks?|candies|fish|nuts|seeds|spices|crustaceans|mollusks|game meat|alcoholic beverages?|cereals ready-to-eat|cereals|frozen novelties|desserts|leavening agents|sweeteners|formulated bar)$/i;
// "Cheese, cheddar" -> "Cheddar cheese": the kind of food goes last, its sort first.
const INVERT = {cheese: 'cheese', soup: 'soup', bread: 'bread', oil: 'oil', rice: 'rice', pie: 'pie', cake: 'cake', cookies: 'cookies', cookie: 'cookie', crackers: 'crackers', cracker: 'cracker', sauce: 'sauce', puddings: 'pudding',
  pudding: 'pudding', muffins: 'muffin', muffin: 'muffin', rolls: 'roll', roll: 'roll', beans: 'beans', squash: 'squash', noodles: 'noodles', lettuce: 'lettuce', cabbage: 'cabbage', peppers: 'peppers', pepper: 'pepper', onions: 'onions',
  mushrooms: 'mushrooms', mushroom: 'mushroom', flour: 'flour', tortillas: 'tortilla', tortilla: 'tortilla', frostings: 'frosting', sausage: 'sausage', 'ice creams': 'ice cream', 'ice cream': 'ice cream', tea: 'tea', wine: 'wine',
  yogurt: 'yogurt', milk: 'milk', cream: 'cream', 'soft drink': 'soft drink', bologna: 'bologna', bagels: 'bagel', bagel: 'bagel', pancakes: 'pancakes', waffles: 'waffle', waffle: 'waffle', seaweed: 'seaweed', gravy: 'gravy', cereal: 'cereal',
  doughnuts: 'doughnut', doughnut: 'doughnut', pasta: 'pasta', peas: 'peas', 'pie fillings': 'pie filling', 'pie crust': 'pie crust', biscuits: 'biscuit', biscuit: 'biscuit', salami: 'salami', croissants: 'croissant', stew: 'stew',
  candy: 'candy', syrups: 'syrup', syrup: 'syrup', 'frozen yogurts': 'frozen yogurt', toppings: 'topping', crab: 'crab', tomatoes: 'tomatoes'};
// A second part that says a form, not a sort: the name keeps its order.
const FORM = new RegExp('^(' + METHOD.slice(1, -1) + '|raw|cooked|dry|dried|canned|frozen|fresh|plain|whole|NFS|NS as|with|without|made|prepared|from|reduced|low|lowfat|nonfat|fat|no|unsalted|salted|unsweetened|sweetened|enriched|unenriched|commercially|commercial|ready|' +
  'homemade|home|all|regular|instant|condensed|mature|immature|and|or|in|on|as|medium|thin|thick|small|large|mini|low-fat|refrigerated|dehydrated|soft|hard|average|imitation|light|diet|decaffeinated|hot|iced|brewed|unflavored|flavored|single|double|\\d.*|reheated|coated|uncoated|air-popped|' +
  'fluid|filled|substitute|natural|mixed|assorted|various|ripe|red ripe|sprouted|fat-free|low-sodium|chopped|sliced|patty|stick|formulated|fortified|pickled|gluten-free|gluten free|multiple|traditional|cut|quick|dark-green)\\b', 'i');
// Sorts that belong before the food even though their word is in FORM.
const SORTED = {'beans small white': 'Small white beans', 'potatoes mashed': 'Mashed potatoes', 'potatoes baked': 'Baked potato', 'potatoes hash brown': 'Hash brown potatoes', 'potatoes scalloped': 'Scalloped potatoes', 'potatoes au gratin': 'Au gratin potatoes', 'rice instant': 'Instant rice',
  'beans baked': 'Baked beans', 'sausage smoked': 'Smoked sausage', 'cream sour': 'Sour cream', 'coffee latte': 'Latte', 'coffee cappuccino': 'Cappuccino', 'coffee macchiato': 'Macchiato', 'coffee mocha': 'Mocha', 'coffee cafe con leche': 'Cafe con leche',
  'peppers hot chili': 'Hot chili peppers', 'sauce hot': 'Hot sauce', 'potato baked': 'Baked potato', 'potato mashed': 'Mashed potatoes', 'potato french fries': 'French fries', 'potato hash brown': 'Hash browns', 'potato scalloped': 'Scalloped potatoes'};
const SINGLE = {Bananas: 'Banana', Apples: 'Apple', Oranges: 'Orange', Pears: 'Pear', Peaches: 'Peach', Plums: 'Plum', Nectarines: 'Nectarine', Mangos: 'Mango', Lemons: 'Lemon', Limes: 'Lime', Papayas: 'Papaya', Avocados: 'Avocado', Pomegranates: 'Pomegranate',
  Tangerines: 'Tangerine', Persimmons: 'Persimmon', Guavas: 'Guava', Quinces: 'Quince', Clementines: 'Clementine', Melons: 'Melon', Doughnuts: 'Doughnut', Bagels: 'Bagel', Croissants: 'Croissant', Sugars: 'Sugar'};

const has = (text, word) => new RegExp('(^|[^\\p{L}])' + word.replace(/s$/, '') + '(e?s)?($|[^\\p{L}])', 'iu').test(text);
// The second-part words of peppers, onions, milk and others said the usual way: a new head, null (leave the order), or
// undefined (use the general rule).
function sortWords(head, sort, rest) {
  const s = sort.toLowerCase(), kind = head.toLowerCase(), take = re => { const i = rest.findIndex(x => re.test(x)); if (i >= 0) rest.splice(i, 1); };
  if (/^peppers?$/.test(kind)) {
    if (/^(sweet|bell)$/.test(s)) return capital((rest.length && /^(red|green|yellow|orange)$/i.test(rest[0]) ? rest.shift().toLowerCase() + ' ' : '') + 'bell pepper');
    if (s === 'jalapeno') return 'Jalapeno peppers';
  }
  if (/^onions?$/.test(kind) && /^spring or scallions/.test(s)) return 'Green onions (scallions)';
  if (kind === 'squash' && /^(summer|winter)$/.test(s) && rest.length && !FORM.test(rest[0])) { const sortOf = rest.shift().replace(/^crookneck and straightneck$/i, 'crookneck').toLowerCase(); return capital(sortOf) + (/zucchini/.test(sortOf) ? '' : ' squash'); }
  if (kind === 'beans') {
    if (s === 'snap') { const color = /^(green|yellow)( variety)?$/i.exec(rest[0] || ''); if (color) rest.shift(); return capital((color ? color[1].toLowerCase() : 'green') + ' beans'); }
    if (rest.length && /^(red|california red|royal red|small|yellow)$/i.test(rest[0])) return capital(rest.shift().toLowerCase() + ' ' + s + ' beans');
  }
  if (kind === 'lettuce') { if (/^cos or romaine/.test(s)) return 'Romaine lettuce'; if (/^butterhead/.test(s)) return 'Butter lettuce (Boston or bibb)'; if (/^iceberg/.test(s)) return 'Iceberg lettuce'; }
  if (kind === 'oil') return capital(s) + (/oil|shortening|spray|butter$/.test(s) ? '' : ' oil');
  if (kind === 'cheese' && /^pasteurized process/.test(s)) return null;
  if (kind === 'milk') {
    if (s === 'buttermilk') return 'Buttermilk';
    if (/^chocolate/.test(s)) return 'Chocolate milk';
    if (s === 'reduced fat') { take(/^2%/); return 'Milk, 2% reduced fat'; }
    if (/^low ?fat$/.test(s)) { take(/^1%/); return 'Milk, 1% low fat'; }
    if (s === 'nonfat') return 'Milk, fat free (skim)';
    if (s === 'dry') return 'Milk powder';
    if (/^(goat|sheep|evaporated)$/.test(s)) return capital(s) + ' milk';
    if (s === 'canned' && rest.length && /^(evaporated|condensed)$/i.test(rest[0])) { const sortOf = rest.shift().toLowerCase(); rest.unshift('canned'); return capital(sortOf) + ' milk'; }
    return null;
  }
  if (kind === 'cream') return s === 'half and half' ? 'Half and half' : null;
  if (kind === 'yogurt') return s === 'greek' ? 'Greek yogurt' : null;
  if (kind === 'tomatoes') return /^(grape|cherry|roma|green|orange|yellow)$/.test(s) ? capital(s) + ' tomatoes' : null;
  // Soups and breads whose own name says what they are.
  if (kind === 'soup' && !/ with /.test(s) && /chowder|bouillabaisse|gumbo|bisque|stew$|broth|bouillon|consomme|borscht|minestrone|gazpacho/.test(s)) return capital(sort);
  if (kind === 'bread' && /^(chapati|roti|naan|paratha|focaccia|puri|lavash|injera)\b/.test(s)) return capital(sort);
  if (kind === 'bread' && /^(stuffing|sticks|crumbs)$/.test(s)) return 'Bread ' + s;
  if (/^cookies?$/.test(kind) && /graham crackers|brownies|gingersnaps|ladyfingers|marshmallow pies/.test(s)) return capital(sort);
  if (/^rolls?$/.test(kind)) { const i = rest.findIndex(x => /^(hot dog|hamburger) bun$/i.test(x)); if (i >= 0) { const bun = capital(rest.splice(i, 1)[0].toLowerCase()); rest.unshift(sort); return bun; } }
  return undefined;
}

function said(text) {
  for (const {re, to, rank} of PARTS) { const m = re.exec(text); if (m) return to === null ? null : part(typeof to === 'function' ? to(m) : to, rank); }
  return part(text, 0);
}

// A source files a food under a shelf ("Fish, smoked"; "Candies, hard"). Most go by their own name without it, but what only
// describes ("smoked", "hard") or names something else ("tamarind", "spot") keeps the word that says what it is.
const STAND = {
  fish: [[/^(canned|pickled|raw|smoked|noodles\b.*|tofu\b.*)$/i, 'fish, $1'], [/^stick$/i, 'fish stick'], [/^cake or patty$/i, 'fish cake or patty'], [/^white$/i, 'white fish'], [/^(drum|spot|sucker)$/i, '$1 (fish)'], [/^roughy$/i, 'orange roughy']],
  candies: [[/^(hard|tamarind|carob|chocolate covered)$/i, '$1 candy'], [/^honey-combed$/i, 'honeycombed candy']],
  beverages: [[/^rich chocolate$/i, 'rich chocolate drink']],
  nuts: [[/^formulated$/i, 'formulated nuts']],
  'formulated bar': [[/^high fiber$/i, 'high fiber bar']],
  'frozen novelties': [[/^ice cream type$/i, 'frozen ice cream treat'], [/^juice type$/i, 'frozen juice treat']],
  snacks: [[/^peas$/i, 'pea snack'], [/^oriental mix$/i, 'Asian snack mix']],
  sweeteners: [[/^for baking$/i, 'baking sweetener'], [/^tabletop$/i, 'tabletop sweetener']],
  'cereals ready-to-eat': [[/^wheat$/i, 'wheat cereal'], [/^wheat and bran$/i, 'wheat and bran cereal']]
};
function standing(shelf, segs) {
  for (const [re, to] of STAND[shelf] || []) if (re.test(segs[0])) { const all = segs[0].replace(re, to); segs = [...all.split(', '), ...segs.slice(1).filter(s => !(/roughy/.test(all) && /^orange$/i.test(s)))]; break; }
  // "Sugar Free, Creamsicle Pops", "AMBER, hard cider", "ready-to-eat, MALT-O-MEAL": the second part is the food.
  if (segs.length > 1 && ((/^(no sugar added|sugar free)$/i.test(segs[0]) && shelf === 'frozen novelties') || (/^amber$/i.test(segs[0]) && shelf === 'beverages'))) segs = [segs[1], segs[0], ...segs.slice(2)];
  if (segs.length > 1 && /^ready-to-eat$/i.test(segs[0]) && shelf === 'cereals') segs = segs.slice(1);
  if (/^alcoholic/.test(shelf) && /^distilled$/i.test(segs[0]) && segs.length > 1) segs = /^all \(/i.test(segs[1]) ? ['distilled spirits ' + segs[1].slice(4), ...segs.slice(2)] : segs.slice(1);
  if (/^alcoholic/.test(shelf)) segs[0] = segs[0].replace(/^rice \(sake\)$/i, 'sake (rice wine)');
  return segs;
}

// {head, parts} of a generic food (Foundation, SR Legacy, Survey).
function readGeneric(food) {
  let text = food.source;
  for (const [re, to] of PHRASES) text = text.replace(re, to);
  text = text.replace(ADDED, m => m.replace(/, /g, '\u0003'));
  let segs = split(text);
  if (/^dried$/i.test(segs[0]) && /^fruit$/i.test(segs[1] || '')) segs.splice(0, 2, 'dried fruit');
  const tail = [], shelf = segs[0].replace(/\s*\(.*/, '');
  if (/^(fast foods?|school lunch)$/i.test(shelf) && segs.length > 1) { segs.shift(); tail.push(part(/school/i.test(shelf) ? 'school lunch' : 'fast food')); }
  else if (/^restaurant$/i.test(shelf) && segs.length > 2) { segs.shift(); tail.push(part(segs.shift().replace(/^family style$/i, 'family') + ' restaurant')); }
  else if (SHELF.test(shelf) && segs.length > 1 && !/^(NFS|NS as to)\b/.test(segs[1])) {
    segs.shift();
    if (/^cereals ready/i.test(shelf) && !/cereal|granola|muesli|flakes|puff|krispies|bran|wheat|rice|oat|corn/i.test(segs.join(' '))) tail.push(part('cereal'));
    if (/^beverages$/i.test(shelf) && /^carbonated$/i.test(segs[0]) && segs.length > 1) {
      segs.shift();
      segs[0] = segs[0].replace(/^(orange|pepper-types?|low calorie|reduced sugar)$/i, '$1 soda').replace(/^limeade$/i, 'carbonated limeade');
    }
    // The company, where the drink or the food has a name of its own: "Powerade", "Ensure".
    if (/^(the )?(coca-cola( company)?|pepsico quaker|unilever|cytosport|abbott)$/i.test(segs[0]) && segs.length > 1) segs.shift();
    segs = standing(shelf.toLowerCase(), segs);
    if (/^snacks$/i.test(shelf)) segs[0] = segs[0].replace(/^corn-based$/i, 'corn snack');
    if (/^frozen novelties$/i.test(shelf)) segs[0] = segs[0].replace(/^ice type$/i, 'frozen ice treat');
    if (/^spices$/i.test(shelf) && /^pepper$/i.test(segs[0]) && segs.length > 1) segs.splice(0, 2, segs[1] + ' pepper');
    if (/^nuts$/i.test(shelf)) segs[0] = segs[0].replace(/^cashew nuts$/i, 'cashews').replace(/^pistachio nuts$/i, 'pistachios').replace(/^hazelnuts or filberts$/i, 'hazelnuts');
    if (/^seeds$/i.test(shelf)) segs[0] = segs[0].replace(/^sunflower seed$/i, 'sunflower seeds').replace(/ seed kernels$/i, ' seeds');
    if (/^alcoholic/i.test(shelf) && /^wine$/i.test(segs[0])) segs = segs.filter((s, i) => !(i && /^table$/i.test(s)));
    if (/^(mars snackfood us|m&m mars|the coca-cola company)$/i.test(segs[0]) && segs.length > 1) segs.shift();
    if (/^cereals$/i.test(shelf) && /^oats$/i.test(segs[0])) segs[0] = segs.some(s => /^dry$/i.test(s)) ? 'Oats' : 'Oatmeal';
    if (/^cereals$/i.test(shelf) && /^corn grits$/i.test(segs[0])) segs[0] = 'Grits';
  }
  let head = segs.shift();
  if (/^(pork|beef|lamb|veal)$/i.test(head) && segs.length && /^fresh$/i.test(segs[0])) segs.shift();
  if (/^pork$/i.test(head) && segs.length > 1 && /^cured$/i.test(segs[0]) && /^ham/i.test(segs[1])) { segs.shift(); head = capital(segs.shift()); }
  if (/^eggs$/i.test(head) && segs.length > 2 && /^grade a$/i.test(segs[0])) segs.splice(0, 2);
  if (/^tomato products$/i.test(head) && segs.length > 1 && /^canned$/i.test(segs[0])) { segs.shift(); head = 'Tomato ' + segs.shift().toLowerCase(); segs.unshift('canned'); }
  if (/^tomatoes$/i.test(head)) segs = segs.filter(s => !/^(red|ripe|red ripe)$/i.test(s));
  if (segs.length) {
    const kind = head.toLowerCase(), told = SORTED[kind + ' ' + segs[0].toLowerCase()];
    if (told) { head = told; segs.shift(); }
    else if (Object.hasOwn(INVERT, kind)) {
      const rest = segs.slice(1), given = sortWords(head, segs[0], rest);
      if (given) { head = given; segs = rest; }
      else if (given === undefined && (!FORM.test(segs[0]) || /^whole[- ](wheat|grain)( white)?$/i.test(segs[0])) && segs[0].split(' ').length <= 6) {
        const sort = segs.shift(), noun = INVERT[kind];
        head = has(sort, noun.split(' ').pop()) || new RegExp('[a-z]' + noun + '$', 'i').test(sort) ? capital(sort) : capital(/\(/.test(sort) ? sort.replace(/\s*\(/, ' ' + noun + ' (') : sort + ' ' + noun);
      }
    }
  }
  if (/^(chicken|turkey)$/i.test(head)) { const i = segs.findIndex(s => /^(breast|thigh|drumstick|leg|wing|back|neck)$/i.test(s)); if (i >= 0) head += ' ' + segs.splice(i, 1)[0].toLowerCase(); }
  const parts = [], method = new RegExp('^' + METHOD + '$', 'i'), branded = /\p{Lu}{3,}/u.test(food.source.replace(/\b(USDA|BBQ|NFS)\b/g, ''));
  segs.forEach((s, i) => {
    if (/^cooked$/i.test(s) && segs[i + 1] && method.test(segs[i + 1])) return;      // "cooked, roasted": the method says it
    let p = said(s);
    if (!p) return;
    // "Flesh" is a potato without its skin but the meat of an owl; "enhanced" is pork with broth but soymilk with vitamins.
    if ((/^flesh$/i.test(s) && !/fruits|vegetables/.test(food.category)) || (/^enhanced$/i.test(s) && food.category !== 'pork')) p = part(s.toLowerCase());
    if (p.text === 'raw' && food.category === 'fruits') p.text = 'fresh';
    if (/^whole$/i.test(p.text) && food.category === 'poultry') p.rank = 3;
    if (food.order === 1 && !branded && !/^alcoholic/i.test(shelf)) p.text = small(p.text);
    if (!parts.some(x => key(x.text) === key(p.text))) parts.push(p);
  });
  if (parts.length > 1 && parts[0].text === 'fresh' && !parts[1].rank && !FORM.test(parts[1].text)) [parts[0], parts[1]] = [parts[1], parts[0]];
  // A garden salad's name says its kind; the list of what is in it only tells two of them apart.
  if (/garden salad|seven-layer salad/i.test(head) || parts.some(p => /garden salad/i.test(p.text))) for (const p of parts) if (!/dressing|garden salad|breaded|fried|fast food/i.test(p.text)) p.rank = 1;
  head = capital(head);
  // One piece of fresh fruit is a banana; what comes in a can stays "Peaches".
  if (food.category !== 'vegetables' && Object.hasOwn(SINGLE, head) && (food.category !== 'fruits' || parts.some(p => p.text === 'fresh'))) head = SINGLE[head];
  // A chain that the survey puts in brackets: "Big Mac (McDonalds)".
  head = head.replace(/\(McDonalds\)$/i, "(McDonald's)").replace(/\(Wendys\)$/i, "(Wendy's)");
  return {head, parts: [...parts, ...tail]};
}

// A branded food: "Brand, Product" without the package size, the pack count and what the label shouts.
const SIZE = '(?:\\d+(?:\\.\\d+)?|\\.\\d+)\\s?-?(?:fl\\.? ?oz|fluid ounces?|oz|ounces?|lbs?|pounds?|g|gr|gm|grams?|kg|ml|ltr|liters?|litres?|l|ct|count|pk|pack|cans?|bottles?|pc|pcs|pieces?|ea|qt|gal|gallons?|in|inch)\\b\\.?';
const PACK = new RegExp('[,\\s(-]*(?:\\b\\d+\\s?[x/]\\s?)?' + SIZE + '(?:\\s?[x/]\\s?\\d*(?:' + SIZE + ')?)*(?:\\s(?:jars?|bottles?|cans?|bags?|box(?:es)?|cartons?|pouch(?:es)?|tubs?|cups?|packs?|package|pkg|ea|each|bulk|case|value pack|single serve|count|tray|tubes?|canisters?|containers?|sleeves?|wrapper))*\\)?', 'gi');
function readBranded(food) {
  const [first, ...rest] = food.name.split(', '), brand = first.replace(/ (Inc|LLC|Co|Ltd|Corp)\.?$/i, ''), before = rest.join(', ').replace(/^(Inc|LLC|Co|Ltd|Corp|L\.?L\.?C)\b\.?(, )?/i, '');
  let text = before.replace(/\b\d+(\.\d+)?g protein( per serving)?\b/gi, m => m.replace(/(\d)g/i, '$1\u0001')).replace(PACK, ' ').replace(/\u0001/g, 'g')
    .replace(/\b(Family|Giant|Party|Value|King|Fun|Mega|Jumbo|Snack|Large|Super|Sharing|Share|Economy|Club|Big) (Size|Pack|Bag)\b/gi, ' ').replace(/\b(EA|Upc|Gtin|Shelf[- ]Stable)\b/g, ' ').replace(/\s*#\s?\d+\b|\b\d+\s?#(?=\s|$)(\s?\d+ bags)?/gi, ' ').replace(/\bW\/\s?/g, 'with ')
    .replace(/[®™]/g, '').replace(/\(\s*\)/g, ' ').replace(/\s+([,.)])/g, '$1').replace(/,(\s*,)+/g, ',').replace(/\s+/g, ' ').replace(/^[\s,.;:/-]+|[\s,.;:/(-]+$/g, '');
  text = text.replace(/[\s,]+(?:case of|in|of|with|and|&)$/i, '');      // "in 9.5 ounce" without the ounces
  if (text.replace(/[^\p{L}]/gu, '').length < 3) text = before;
  // A slogan is cut before what the product is topped, filled or served with; the rest is put back only to tell two apart.
  let slogan = '';
  if (text.length > 55) {
    const m = new RegExp('\\s(?:topped with|served (?:with|on|in)|loaded with|layered with|filled with|wrapped in|sandwiched between|swirled with|mixed with|covered (?:with|in)|made with|blended with|delightfully|elevates' + (text.length > 80 ? '|with|in an?|on an?' : '') + ')\\s', 'gi');
    let at; while ((at = m.exec(text)) && at.index < 24);
    if (at) { slogan = text.slice(at.index + 1); text = text.slice(0, at.index).replace(/[\s,]+$/, ''); }
  }
  const seen = new Set(), kept = split(text).filter((p, i) => { const words = p.toLowerCase().match(/[\p{L}\p{N}%]+/gu) || [], fresh = !i || words.some(w => !seen.has(w)); words.forEach(w => seen.add(w)); return fresh; });
  // "STRAWBERRY, BLACKBERRY & RASPBERRY THREE FRUITS LIGHT PRESERVES": a list of flavors comes before what the product is, so
  // the name runs on to the first part that says it.
  const words = s => s.split(' ').length, what = words(kept[0] || text) <= 3 ? kept.findIndex((p, i) => i && words(p) >= 4) : -1, whole = what > 0 && kept.slice(0, what + 1).join(', ').length <= 120 ? what : 0;
  return {brand, head: brand + ', ' + capital(kept[0] || text), parts: kept.slice(1).map((p, i) => part(p, i < whole || (i < 2 && kept.slice(0, i + 2).join(', ').length <= 60) ? 0 : 1)).concat(slogan ? [part('\u0002' + slogan, 1)] : [])};
}

// ---- one name each ----
const write = (r, on) => capital(spelled(proper(lowerCaps([r.head, ...r.parts.filter((p, i) => p.rank === 0 || on.has(i)).map(p => p.text)].join(', ').replace(/, \u0002/g, ' ').replace(/\u0003/g, ', ').replace(/, cereal$/, ' cereal').replace(/\s+/g, ' ').trim(), r.brand ? 4 : 0))));
function clashes(rows) {
  const by = new Map();
  for (const x of rows) { const k = key(x.name); if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
  return [...by.values()].filter(g => g.length > 1);
}
// foods: [{id, group: 'branded' | 'generic', category, order (of the release), name (branded: "Brand, Product"), source}]
function names(foods) {
  const overrides = new Map(fs.readFileSync(OVERRIDES, 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).map(([id, name]) => [id, name.trim()]));
  const rows = foods.map(food => ({food, fixed: overrides.get(food.id) || null, r: food.group === 'branded' ? readBranded(food) : readGeneric(food), on: new Set()}));
  for (const x of rows) x.name = x.fixed || write(x.r, x.on);
  // Put back what tells the foods of one name apart: rank 1, then 2, then 3, and only parts that not all of them share.
  for (const rank of [1, 2, 3]) for (let again = true; again;) {
    again = false;
    for (const group of clashes(rows)) {
      const sets = group.map(x => new Set(x.r.parts.filter(p => p.rank === rank).map(p => key(p.text))));
      for (const x of group) {
        const i = x.fixed ? -1 : x.r.parts.findIndex((p, j) => p.rank === rank && !x.on.has(j) && !sets.every(s => s.has(key(p.text))));
        if (i < 0) continue;
        x.on.add(i); x.name = write(x.r, x.on); again = true;
      }
    }
  }
  // Two foods that still share a name: SR Legacy's keeps it, because it reports the most nutrients. The other takes the
  // source's own words, or says at the very last which USDA set it is from.
  const KEEPS = [1, 0, 2, 3], SET = [' (USDA Foundation)', ' (USDA reference)', ' (USDA survey)', ''];
  for (const round of [0, 1]) for (const group of clashes(rows)) {
    const order = [...group].sort((a, b) => Boolean(b.fixed) - Boolean(a.fixed) || KEEPS[a.food.order] - KEEPS[b.food.order] || (a.food.id < b.food.id ? -1 : 1));
    for (const x of order.slice(1)) {
      const own = x.food.group === 'branded' ? spelled(x.food.name) : spelled(capital(lowerCaps(x.food.source.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, '')).replace(/, NFS$/, '')));
      x.name = round === 0 && key(own) !== key(x.name) ? own : x.name + SET[x.food.order];
      x.last = round + 1;
    }
  }
  return rows;      // each with `name`, `fixed` (set one by one) and `last` (kept the source's words to stay apart)
}

module.exports = {names, spelled, lowerCaps, split, key, capital, small};

if (require.main === module) {
  const [mode, given, start] = process.argv.slice(2), {foods} = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'catalog.json'), 'utf8'));
  const show = f => process.stdout.write(f.id.padEnd(14) + (f.s || f.name) + '\n' + ' '.repeat(14) + f.name + '\n');
  if (mode === '--grep') foods.filter(f => new RegExp(given, 'i').test(f.name + '\n' + (f.s || ''))).forEach(show);
  else if (mode === '--sample') {
    let seed = Number(start || 20261231);
    const next = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; }, left = [...foods];
    for (let i = Number(given || 300); i > 0 && left.length; i--) show(left.splice(next(left.length), 1)[0]);
  } else { process.stderr.write('usage: short-names.cjs --sample <count> [seed] | --grep <regex>\n'); process.exit(2); }
}
