'use strict';
// recipes.import: read a pasted recipe and match its ingredient lines to foods. It only previews.
// A volume converts only through a volume portion of the matched food (its own measured weight), a count only through a
// portion that names it; there is no guessed density, so a line that cannot be converted comes back without an amount.
const foods = require('./foods.cjs');
const catalog = require('./catalog.cjs');
const units = require('./units.cjs');
const {fail, round} = require('./common.cjs');
const {resolver, summary, singular} = foods;

// ---- units ----
const TSP = 4.92892159375, ML = {tsp: TSP, tbsp: 3 * TSP, 'fl oz': 6 * TSP, cup: 48 * TSP, pint: 96 * TSP, quart: 192 * TSP, gallon: 768 * TSP, ml: 1, l: 1000};
const MASS = {g: 'g', gram: 'g', gm: 'g', kg: 'kg', kilogram: 'kg', kilo: 'kg', oz: 'oz', ounce: 'oz', lb: 'lb', pound: 'lb'};
const VOLUME = {tsp: 'tsp', teaspoon: 'tsp', t: 'tsp', tbsp: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', tablespoon: 'tbsp', T: 'tbsp', 'fl oz': 'fl oz', 'fluid ounce': 'fl oz',
  cup: 'cup', c: 'cup', pint: 'pint', pt: 'pint', quart: 'quart', qt: 'quart', gallon: 'gallon', ml: 'ml', milliliter: 'ml', millilitre: 'ml', cc: 'ml',
  l: 'l', liter: 'l', litre: 'l'};
const COUNT = new Set(['clove', 'slice', 'can', 'tin', 'jar', 'package', 'pack', 'packet', 'pkg', 'envelope', 'bag', 'box', 'container', 'carton', 'bottle', 'stick', 'stalk', 'rib',
  'head', 'bunch', 'sprig', 'leaf', 'ear', 'fillet', 'piece', 'strip', 'cube', 'dash', 'pinch', 'handful', 'scoop', 'sheet', 'loaf', 'patty', 'link', 'wedge', 'block']);
const SAME = {tin: 'can', pack: 'package', pkg: 'package', rib: 'stalk'};
const SIZES = ['small', 'medium', 'large'];
const FRACTIONS = {'½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6',
  '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8'};
const NUMBER_WORDS = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12, half: 0.5};
const NUM = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*\\.\\d+|\\d+)';
const toNumber = s => s.trim().split(/\s+/).reduce((sum, part) => { const [a, b] = part.split('/').map(Number); return sum + (b ? a / b : a); }, 0);

// Words that say how a food is cut or bought, not which food it is.
const PREP = new Set(('chopped diced minced sliced grated shredded crushed peeled seeded deveined trimmed halved quartered cubed julienned torn mashed melted softened ' +
  'divided optional packed heaping scant level rinsed drained washed cleaned thawed beaten sifted toasted thinly finely roughly coarsely freshly fresh thick thin ' +
  'cut into bite sized size inch pieces chunks rounds strips plus more extra about approximately for serving garnish needed desired taste to as with and or the of your ' +
  'favorite good quality room temperature cold warm hot boneless skinless bone in skin on ripe organic store bought homemade large medium small whole virgin kosher ' +
  'separated reserved lightly well firmly crumbled cubed floret kernel wedge trimmed uncooked shucked husked smashed pressed snipped pounded broken rubbed').split(' '));
// Words that make a food another one ("Blueberries, dried", "Oat milk"), and words that only say how it was prepared. Both
// count against a food when the line does not hold them, the first far more.
const OTHER = new Set(('powder dried dry juice sauce soup flour oil butter milk bread mix paste syrup chip cracker cake pie cookie salad sandwich candy baby babyfood ' +
  'infant imitation substitute replacement restaurant fast breaded fried pickled dehydrated flake condensed instant flavored flavor glazed stuffed creamed snack beverage drink ' +
  'dessert yogurt cereal leaf peel cured smoked chocolate candied casserole dressing spread dip gravy stew ice cream free native wild puffed sticky coffee bar dough ' +
  'topping filling honey cheese turkey light glutinous vegetarian sprouted sprout duck goose quail goat yolk omelet spinach green low reduced roll ale bouillon cube cubed souffle squash meatless canadian less evaporated bun fry hash patty nugget deli luncheon prepackaged puree ' +
  'liver kidney heart tongue tripe brain lung spleen thymus pancreas giblet gizzard neck feet tail ear jowl chitterling suet backfat').split(' '));
const PREPARED = new Set('canned frozen cooked baked boiled roasted toasted broiled grilled braised stewed scrambled sweetened unprepared overripe young skin homemade'.split(' '));
// Of an animal or a vegetable only what is cut away: no recipe means that by the food's own name.
const TRIMMINGS = /\b(?:fat|skin) only\b|\b(?:seam|external) fat\b|, skin$/i;
// What a food is cut to. Where no food is called so ("halibut fillet", "asparagus spear"), the food is the word before it.
const BITS = new Set('strip chunk piece cube half ring segment wedge kernel meat'.split(' ')), CUTS = new Set([...BITS, ...'steak fillet filet cutlet medallion spear tip bulb heart'.split(' ')]);
// The same of a count word behind the food in a line with a weight or a volume: "1/2 cup basil leaves", "30 g garlic cloves".
const PARTS = new Set([...CUTS, ...'clove rib stalk stick head ear leaf link sprig bunch'.split(' ')]);

// Household names whose foods the catalog lists under other words. A single word counts only as the last word of the line's
// food: "2 tsp cinnamon", not "cinnamon rolls". A star marks the head when it is not the last word.
const ALIAS = {'whole chicken': 'chicken* with skin raw', 'minced beef': 'ground beef', 'beef mince': 'ground beef', 'minced pork': 'ground pork', 'pork mince': 'ground pork', 'chicken cutlet': 'chicken breast* no skin raw', 'ground pepper': 'black pepper', 'stewing beef': 'beef* chuck stew raw', 'beef patty': 'ground beef* patty', 'new potato': 'potato* with skin raw', 'baby potato': 'potato* with skin raw',
  'cooking oil': 'vegetable oil', 'skimmed milk': 'milk* fat free skim', zest: 'peel', 'jasmine rice': 'white long grain rice', 'basmati rice': 'white long grain rice', 'arborio rice': 'white short grain rice', 'sushi rice': 'white short grain rice',
  'lasagna noodle': 'pasta', 'lasagne noodle': 'pasta', 'angel hair': 'pasta', 'bow tie pasta': 'pasta', orzo: 'pasta', farfalle: 'pasta', fusilli: 'pasta', vermicelli: 'pasta', tagliatelle: 'pasta', cavatappi: 'pasta', rotelle: 'pasta',
  'red pepper flake': 'cayenne red pepper', 'chili flake': 'cayenne red pepper', 'crushed red pepper': 'cayenne red pepper', 'dry mustard': 'ground mustard seed', 'ground mustard': 'ground mustard seed', 'mustard powder': 'ground mustard seed',
  'green chile': 'green canned chili pepper', 'green chili': 'green canned chili pepper', 'green chilies': 'green canned chili pepper', 'mashed potato': 'mashed potato', 'nonfat dry milk': 'milk powder* fat free', 'dry milk': 'milk powder*', 'powdered milk': 'milk powder*', 'dried milk': 'milk powder*',
  sourdough: 'french bread', 'sourdough bread': 'french bread', 'deli turkey': 'turkey breast* sliced prepackaged', 'deli ham': 'ham* luncheon meat', 'deli chicken': 'chicken* luncheon meat', anchovy: 'anchovy* canned oil', 'anchovy fillet': 'anchovy* canned oil', scallion: 'green onion', cilantro: 'coriander leaf', garbanzo: 'chickpea', breadcrumb: 'bread crumb', panko: 'bread crumb', 'panko breadcrumb': 'bread crumb', 'confectioner sugar': 'powdered sugar', 'icing sugar': 'powdered sugar',
  'white sugar': 'granulated sugar', 'unsalted butter': 'butter* without salt', stock: 'broth', 'broccoli floret': 'broccoli', 'cauliflower floret': 'cauliflower', 'corn kernel': 'corn', courgette: 'zucchini', aubergine: 'eggplant', 'yellow squash': 'crookneck squash',
  spaghetti: 'spaghetti pasta', penne: 'pasta', linguine: 'pasta', fettuccine: 'pasta', rigatoni: 'pasta', ziti: 'pasta', rotini: 'pasta', macaroni: 'pasta', 'elbow macaroni': 'pasta', 'rolled oat': 'oat* regular quick', 'old fashioned oat': 'oat* regular quick', 'quick oat': 'oat* regular quick',
  'fresh ginger': 'ginger root', 'ground flaxseed': 'flaxseed', prawn: 'shrimp', catsup: 'ketchup', 'heavy whipping cream': 'heavy cream', 'whipping cream': 'heavy cream', 'cayenne pepper': 'cayenne', 'white vinegar': 'distilled vinegar', 'bicarbonate of soda': 'baking soda',
  'hot sauce': 'hot sauce', 'whole wheat bread': 'whole wheat bread', 'whole milk': 'whole milk', '2% milk': 'milk* 2% reduced fat', '1% milk': 'milk* 1% low fat', 'skim milk': 'milk* fat free skim', 'nonfat milk': 'milk* fat free skim', 'frozen pea': 'green pea* frozen', pea: 'green pea', 'all purpose flour': 'wheat all purpose flour',
  'snow pea': 'pea* edible podded', 'sugar snap pea': 'pea* edible podded', 'snap pea': 'pea* edible podded', 'pumpkin puree': 'canned pumpkin', 'monterey jack': 'monterey cheese', 'monterey jack cheese': 'monterey cheese', 'shredded coconut': 'coconut* dried shredded',
  'coconut flake': 'coconut* dried flaked', 'graham cracker crumb': 'graham cracker', 'unflavored gelatin': 'gelatin* dry unsweetened', 'plain gelatin': 'gelatin* dry unsweetened'};
// A line that says only this, beside how it is cut or bought, means the usual kind: "1 cup flour" is wheat flour, not carob flour,
// "2 lb beef, diced" is meat for a stew, not liver.
const USUAL = {cheese: 'cheddar cheese', mint: 'spearmint* fresh', beef: 'beef* chuck stew raw', pork: 'pork* shoulder whole raw', lamb: 'lamb* cubed stew raw', veal: 'veal* cubed stew raw', chicken: 'chicken* no skin raw', turkey: 'turkey* with skin raw', duck: 'duck* domesticated no skin raw',
  potato: 'potato* with skin raw', flour: 'white wheat all purpose flour', bread: 'white bread', oat: 'oat* regular quick', noodle: 'egg noodle', lentil: 'raw lentil', 'dried lentil': 'raw lentil', egg: 'whole raw egg', sugar: 'granulated sugar', salt: 'table salt',
  'bell pepper': 'green bell pepper', pepper: 'black pepper', 'hot pepper': 'hot chili pepper* raw', rice: 'white long grain rice', 'baking powder': 'double acting baking powder', 'greek yogurt': 'plain greek yogurt', ginger: 'ginger root', oil: 'vegetable oil'};

// ---- the text ----
const TITLE = /^(?:recipe|title|name)\s*:\s*/i;
const SERVES = new RegExp('(?:^|\\b)(?:serves?|servings?|yields?|makes?|portions?)\\b\\s*:?\\s*(?:about\\s+)?(' + NUM + ')|^(' + NUM + ')\\s+(?:servings?|portions?)\\b', 'i');
const INGREDIENTS = /^(?:ingredients?|you(?:'|’)?ll need|what you need)\b[^,]*:?$/i;
const STEPS = /^(?:instructions?|directions?|method|steps?|preparation|how to make it|notes?|nutrition)\b\s*:?/i;
const SKIP = /^(?:prep(?:aration)?|cook|total|active|rest|cooling|baking)(?:ing)?\s+time\b|^https?:\/\//i;

// A cooking step among the ingredients, without a heading that says so: a line that starts with no amount and tells what to
// do. Verbs that are also foods or their description ("brown sugar", "toast") count only before an object ("Brown the beef").
const DO = new RegExp('^(?:add|adjust|allow|arrange|bake|beat|blend|boil|bring|brush|chill|chop|coat|combine|continue|cook|cover|crack|discard|dissolve|divide|drain|drizzle|enjoy|' +
  'fill|flip|fold|fry|garnish with|heat|knead|ladle|let|lower|make|marinate|mash|melt|microwave|place|poach|pour|pre-?heat|prepare|pulse|put|reduce|refrigerate|reheat|remove|' +
  'repeat|reserve|return|rinse|saut[eé]|scrape|sear|season with|serve|set|shape|shred|sift|simmer|soak|spoon|sprinkle|start|steam|stir|store|strain|taste|thaw|toss|transfer|turn|wait|whisk|wipe)\\s', 'i');
const DO_IT = new RegExp('^(?:broil|brown|butter|caramelize|cool|crumble|cut|dice|flour|freeze|garnish|grate|grease|grill|juice|layer|line|mince|mix|peel|press|process|puree|roast|roll|rub|season|shake|slice|' +
  'spray|spread|toast|top|trim|warm|wash|whip)\\s+(?:the|an?|it|them|both|all|each|until|with|together|into|over|everything)\\b', 'i');
const TELLS = /^(?:step\s*\d|(?:in|into|to|on|over|using|with)\s+(?:an?|the|another|each)\s|to\s+(?:assemble|make|prepare)\b|(?:when|once|while|after|before|if|as|then|next|meanwhile|finally|gently|carefully|slowly|immediately)\b,?\s)/i;
const LASTS = /^\d[\d\s./–-]*(?:to\s+\d+\s*)?(?:minutes?|mins?|hours?|hrs?|seconds?|degrees?)\b/i;
const isStep = (line, quantity) => LASTS.test(line) || (quantity === null && (DO.test(line) || DO_IT.test(line) || TELLS.test(line) || (/[.!]$/.test(line) && line.split(' ').length >= 8)));

function clean(line) {
  return line.replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, c => ' ' + FRACTIONS[c]).replace(/⁄/g, '/').replace(/^\s*(?:[-*•‣▢☐□·–—]+|\d+[.)]\s(?=\s*\S))\s*/, '').replace(/\s+/g, ' ').trim();
}
// {quantity, implied (no number is written), unit: {mass | volume | count}, size, each: {quantity, mass}, text (the food), word (a count word as it
// is written), whole (the food with that word), rest (what is said about it), names (what follows the amount, word for word), note}
function parseLine(raw) {
  let s = clean(raw).replace(new RegExp('^(juice|zest)\\s+(?:of|from)\\s+(' + NUM + '|an?|one|half)\\s+(.*)$', 'i'), '$2 $3 $1'), quantity = null, note = null, each = null, size = null, unit = null, said = null, implied = false;
  const lead = new RegExp('^(' + NUM + ')(?:\\s*(?:-|–|to|or)\\s*(' + NUM + '))?\\s*').exec(s);
  if (lead) {
    quantity = toNumber(lead[1]);
    if (lead[2]) note = 'The line gives a range; the first amount is used.';
    s = s.slice(lead[0].length);
  } else {
    const w = /^(\S+)\s+(?:(dozen)\s+)?/.exec(s.toLowerCase());
    if (w && Object.hasOwn(NUMBER_WORDS, w[1])) { quantity = NUMBER_WORDS[w[1]] * (w[2] ? 12 : 1); s = s.slice(w[0].length).replace(/^an?\s+/i, ''); }
  }
  // "(15 oz)" beside a container is the weight of each one.
  const weight = new RegExp('\\((?:about\\s+)?(' + NUM + ')[\\s-]*(g|grams?|kg|oz|ounces?|lbs?|pounds?)\\b\\.?(?:\\s*each)?\\)', 'i').exec(s);
  if (weight) each = {quantity: toNumber(weight[1]), mass: MASS[singular(weight[2].toLowerCase())] || MASS[weight[2].toLowerCase()] || 'lb'};
  s = s.replace(/^\([^)]*\)\s*/, '');
  const names = [s];
  const sized = /^(small|medium|large|extra[- ]large)\s+/i.exec(s);
  if (sized) { size = /extra/i.test(sized[1]) ? 'extra large' : sized[1].toLowerCase(); s = s.slice(sized[0].length); }
  const m = /^(fl\.?\s*oz|fluid\s+ounces?|[A-Za-z]+)\.?(?=\s|$|\(|,)\s*(?:of\s+)?/.exec(s);
  if (m) {
    const w = m[1] === 'T' ? 'T' : m[1].toLowerCase().replace(/^fl\.?\s*oz$/, 'fl oz').replace(/^fluid\s+ounces?$/, 'fluid ounce');
    const key = [w, singular(w), w.replace(/s$/, ''), w === 'leaves' ? 'leaf' : w === 'loaves' ? 'loaf' : null]
      .find(k => k && (Object.hasOwn(MASS, k) || Object.hasOwn(VOLUME, k) || COUNT.has(k)));
    if (key && (quantity !== null || key.length > 1)) {
      said = key;
      unit = Object.hasOwn(MASS, key) ? {mass: MASS[key]} : Object.hasOwn(VOLUME, key) ? {volume: VOLUME[key]} : {count: SAME[key] || key};
      s = s.slice(m[0].length);
      if (quantity === null) { quantity = 1; implied = true; }           // "pinch of salt"
    }
  }
  names.push(s);
  // A last bracket that only says how the food is prepared ("(minced)", "(cooked)") belongs to the line; no other does.
  const aside = /\(([^)]*)\)\s*$/.exec(s), how = aside && words(aside[1]).every(w => PREP.has(w) || COOKED.has(w)) ? ', ' + aside[1] : '';
  const text = s.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  // "2 carrots, diced": the food is before the comma or dash; what follows still helps to choose between its forms. A comma inside
  // a list of adjectives ("boneless, skinless chicken") does not end the food.
  const stop = [...text.matchAll(/,| - /g)].find(x => foodWords(text.slice(0, x.index), true).length), cut = /\s(?:cut|torn|broken|sliced|chopped|separated|divided)\s+(?:in|into)\s/i.exec(stop ? text.slice(0, stop.index) : text);
  const end = cut ? cut.index : stop ? stop.index : text.length, food = text.slice(0, end).replace(/,/g, ' ').trim().split(/\s+/);
  let rest = text.slice(end) + how, word = unit && unit.count ? said : null, whole = word && word + ' ' + food.join(' ');
  // "4 salmon fillets", "3 garlic cloves, minced", "3 garlic cloves minced": the last word of the food is the unit.
  const at = food.findLastIndex(w => { const x = singular(w.toLowerCase()); return !PREP.has(x) && !COOKED.has(x); }), tail = at > 0 && !unit ? singular(food[at].toLowerCase()) : null;
  if (COUNT.has(tail)) { unit = {count: SAME[tail] || tail}; word = tail; whole = food.slice(0, at + 1).join(' '); rest = ' ' + food.splice(at).slice(1).join(' ') + rest; }
  return {quantity, implied, names, unit, size: size || SIZES.find(z => new RegExp('\\b' + z + '\\b', 'i').test(text)) || null, each, text: food.join(' '), word, whole, rest, note};
}

// ---- matching ----
const words = s => foods.wordsOf(catalog.searchText(s)).map(singular);
// The words that name the food, the head word last. With `strict`, a text of preparation words alone gives none. What an
// alias says is kept as it is: "hot" in "hot sauce" is not a way to serve it.
function foodWords(text, strict = false, cooked = false) {
  let s = ' ' + words(text).join(' ') + ' ', keep = new Set(), head = null;
  const bare = s.trim().split(' ').filter(w => !(PREP.has(w) || BITS.has(w) || (cooked && JUST_COOKED.has(w)))).join(' ');
  const say = to => to.split(' ').map(w => { const bare = w.replace('*', ''); if (w !== bare) head = bare; keep.add(bare); return bare; }).join(' ');
  // The usual lentils are dry ones, but not in "lentils, cooked".
  const usual = key => ' ' + say(cooked ? USUAL[key].replace(/\braw\b ?/, '').trim() : USUAL[key]) + ' ', alias = Object.hasOwn(USUAL, s.trim()) ? null : ALIASES.find(([from]) => (from.includes(' ') ? s.includes(' ' + from + ' ') : s.endsWith(' ' + from + ' ')));
  if (alias) s = s.replace(' ' + alias[0] + ' ', ' ' + say(alias[1]) + ' ');
  else if (Object.hasOwn(USUAL, s.trim())) s = usual(s.trim());
  else if (Object.hasOwn(USUAL, bare)) s = usual(bare);
  const all = s.trim().split(' ').filter(w => w && (keep.has(w) || !/^\d/.test(w))), kept = all.filter(w => keep.has(w) || !PREP.has(w));
  const list = kept.length || strict ? kept : all;
  return head && list.includes(head) ? [...list.filter(w => w !== head), head] : list;
}
const ALIASES = Object.entries(ALIAS).sort((a, b) => b[0].length - a[0].length);
// Foods as they are bought, and what makes them something else: a line that asks for cooked food never gets a raw one.
const COOKED = new Set('cooked boiled steamed roasted baked grilled fried broiled braised stewed canned sauteed microwaved poached scrambled'.split(' '));
// Of these, the ones that do not make another dish of it: "cooked rice" is the usual rice, "fried rice" is not.
const JUST_COOKED = new Set([...COOKED].filter(w => !['fried', 'canned', 'scrambled'].includes(w)));
const FROM = /\bfrom (?:fresh|raw|frozen|dried|canned|dry)\b/gi;      // "Home fries, from fresh" are not fresh
const isRaw = text => /\b(raw|uncooked|unprepared|fresh|dry(?! roasted))\b/.test(text) && !text.split(/[^a-z]+/).some(w => COOKED.has(w));
// Every food with a weight by its whole name, short or as the source gives it. A line in grams, as Sharing writes them, or with
// a name that says more than the food ("Lentils, boiled") means that very food. A bare name in kitchen units does not: "1 lb cod"
// is raw cod, and "1 (15 oz) can chickpeas" canned ones, though there is also a food called "Cod" and one called "Chickpeas".
let exact = null;
const wholeName = s => catalog.searchText(clean(s));
function named(p) {
  const ix = catalog.index();
  if (!exact) {
    exact = new Map();
    // A short name goes before a source's, and a plain food before a packaged one. The source's name of a packaged food leaves out
    // the brand ("Whole Milk"), so it names no one product.
    const order = [...ix.list.keys()].filter(i => units.hasWeight(ix.list[i])).sort((a, b) => (ix.group[a] === 'common' ? 0 : 1) - (ix.group[b] === 'common' ? 0 : 1) || ix.reported[b] - ix.reported[a] || a - b);
    for (const key of ['name', 'source_name']) for (const i of order) { if (key === 'source_name' && ix.group[i] !== 'common') break; const k = wholeName(ix.list[i][key]); if (!exact.has(k)) exact.set(k, ix.list[i].id); }
  }
  for (const s of p.names) if ((p.unit && p.unit.mass === 'g') || /[,(]/.test(s)) { const id = exact.get(catalog.searchText(s)); if (id) return id; }
  return null;
}
let names = null;       // the words of every generic food's name, and of its first segment; a recipe needs foods with a weight
function nameWords() {
  const ix = catalog.index();
  return names ||= ix.list.flatMap((f, i) => {
    if (ix.group[i] !== 'common' || !units.hasWeight(f)) return [];
    const list = [...new Set(words(f.name.replace(FROM, '')))];
    return [{id: f.id, list, source: new Set(f.source_name === f.name ? [] : words(f.source_name.replace(/\(includes[^)]*\)/gi, ''))), first: words(f.name.split(',')[0]), raw: isRaw(catalog.searchText(f.source_name.replace(FROM, ''))), trimmings: TRIMMINGS.test(f.name), category: f.category, mixed: MIXED.test(f.name), plain: ix.plain[i], reported: ix.reported[i]}];
  });
}
// "Rice, white, with corn": a second food, unlike "with skin" or "with added vitamin D".
const MIXED = /\bwith (?!added|salt|skin|bone|peel|liquid|juice|water|out\b|vitamin|calcium|low|non|\d)/i;
const RAW = new Set(['vegetables', 'fruits', 'beef', 'pork', 'poultry', 'fish-seafood', 'lamb-veal-game', 'dairy-eggs']);
const DRY = new Set(['grains-pasta', 'cereals']), LOWER = ['low', 'reduced', 'less', 'light'];
const ASKED_FORMS = ['canned', 'cooked', 'frozen', 'dried', 'dry', 'boiled', 'roasted'];
// How well a food fits the words of a line. It must hold the head word (the last one), in its name or in the source's own
// description. A word both lack costs; so does another word in the name, most of all in its first segment ("Blackeyed peas"
// for "peas") or when it names a form the line does not ask for ("powder", "canned", "pie"). Between foods that fit alike the
// plainer name wins, then the one with more nutrients, by the same measures as in Search Foods. 0 is no match.
const answers = (w, asked) => asked.has(w) || (JUST_COOKED.has(w) && asked.has('cooked'));      // boiled lentils are cooked ones
function score(name, wanted, asked, head) {
  if (!name.list.includes(head) && !name.source.has(head)) return 0;
  let s = 100 * wanted.reduce((n, w) => n + (name.list.includes(w) ? 1 : name.source.has(w) ? 0.9 : 0), 0) / wanted.length;
  for (const w of name.list) {
    if (wanted.includes(w)) continue;
    if ((w === 'raw' || w === 'fresh') && RAW.has(name.category)) s += ASKED_FORMS.some(f => asked.has(f)) ? -8 : 8;
    else if (w === 'raw' && name.category === 'legumes' && (asked.has('dry') || asked.has('dried'))) s += 8;
    else if ((w === 'raw' || w === 'dry') && DRY.has(name.category)) s += ASKED_FORMS.some(f => asked.has(f)) ? -8 : 4;      // a recipe weighs its pasta, rice and beans dry
    else if (answers(w, asked)) s += COOKED.has(w) ? 12 : 6;      // "grilled" goes before a name that does not say how it was cooked
    else s -= OTHER.has(w) ? 40 : PREPARED.has(w) ? 14 : name.first.includes(w) ? 10 : 1.5;
  }
  // "Butter, no salt" is unsalted butter; the plain food does not say "no salt" or "low".
  if (name.mixed && !asked.has('with')) s -= 14;
  if (name.trimmings && !asked.has('fat') && !asked.has('skin')) s -= 40;
  if (name.first.every(w => wanted.includes(w))) s += 14;
  else if (!name.first.some(w => wanted.includes(w))) s -= 20;
  if (name.first.includes(head)) s += 8;
  return s - name.plain + name.reported / 50;
}

// Words on a line and what the source's portions call the same thing.
const PORTION_NAMES = [['dog', ['frankfurter', 'frank']], ['roma', ['plum', 'italian']]];
// The amount of `food` that the line states, as {amount, unit, grams}, or null.
const VOLUME_PORTION = /^(?:serving\s+)?(\d+\/\d+|\d*\.?\d+)?\s*(cups?|tbsp|tablespoons?|tsp|teaspoons?|fl oz|quarts?|pints?|gallon|ml)\b/i;
function convert(food, p, asked) {
  const amountOf = (amount, unit, fit = 4) => {
    const a = round(amount);
    return a > 0 && a <= units.MAX_AMOUNT ? {amount: a, unit, grams: round(units.toGrams(food, a, unit)), fit} : null;
  };
  if (p.quantity === null) return null;
  if (p.unit && p.unit.mass) return amountOf(p.quantity, p.unit.mass);
  const best = list => list.sort((a, b) => b.fit - a.fit)[0];
  if (p.unit && p.unit.volume) {
    const portion = best(food.portions.flatMap(x => {
      const m = VOLUME_PORTION.exec(x.label);
      if (!m || /yield|dry,/i.test(x.label)) return [];
      const unit = VOLUME[singular(m[2].toLowerCase())] || m[2].toLowerCase(), rest = words(x.label.slice(m[0].length));
      return [{label: x.label, ml: toNumber(m[1] || '1') * ML[unit], fit: (unit === p.unit.volume ? 4 : 0) + 3 * rest.filter(w => asked.has(w)).length - rest.length}];
    }));
    return portion ? amountOf(p.quantity * ML[p.unit.volume] / portion.ml, portion.label, portion.fit) : p.each ? amountOf(p.each.quantity, p.each.mass) : null;
  }
  if (p.each) return amountOf(p.each.quantity * p.quantity, p.each.mass);
  const want = p.unit ? p.unit.count : null, head = foodWords(p.text).pop(), called = [head, ...PORTION_NAMES.filter(([w]) => asked.has(w)).flatMap(([, list]) => list)];
  const portion = best(food.portions.flatMap(x => {
    const w = words(x.label), count = /^(\d+\/\d+|\d*\.?\d+)\s/.exec(x.label);
    if (VOLUME_PORTION.test(x.label) || /yields?\b(?! after cooking)|refuse|surface|cubic|^juice of/i.test(x.label)) return [];
    const named = want ? w.includes(want) || (CUTS.has(want) && !BITS.has(want) && called.some(k => w.includes(k))) : called.some(k => w.includes(k)) || ['whole', 'each', 'fruit', 'item'].some(k => w.includes(k)) || x.label === 'regular', sized = SIZES.some(z => w.includes(z));
    if (want ? !named : !named && !sized) return [];
    if (!want && /slice|piece|leaf|ring|stick|strip/i.test(x.label) && !named) return [];
    return [{label: x.label, per: count ? toNumber(count[1]) : 1, fit: (named ? 4 : 0) + (w.includes(p.size ? p.size.split(' ').pop() : 'medium') ? 3 : 0) -
      (!p.size && ['baby', 'new', 'small', 'miniature'].some(k => w.includes(k)) ? 4 : 0) - w.length / 4}];
  }));
  return portion ? amountOf(p.quantity / portion.per, portion.label, portion.fit) : null;
}

// "1 tsp pepper" is the spice; "1 cup peppers, chopped" and "2 peppers" are not.
const isVegetable = p => /^(?:\w+ )?peppers?$/i.test(p.text) && foodWords(p.text).join(' ') === 'black pepper' && p.quantity !== null && !(p.unit && (['tsp', 'tbsp'].includes(p.unit.volume) || ['pinch', 'dash'].includes(p.unit.count) || ['g', 'oz'].includes(p.unit.mass)));

// Whether a food is called by all these words, and by none that makes it another one: "fish sticks" and "pork ribs", not "garlic cloves".
const other = (name, wanted, asked) => name.list.some(w => (OTHER.has(w) || PREPARED.has(w)) && !wanted.includes(w) && !answers(w, asked));
const isCalled = (wanted, asked) => nameWords().some(n => wanted.every(w => n.list.includes(w)) && !other(n, wanted, asked));
// The foods a line can mean, the best first. A count word is a measure where the food has a portion of that name ("garlic cloves"). Else
// it can belong to the food ("fish sticks", "rib eye steaks"), and where the line names no other food it is the food ("whole cloves").
function match(r, state, p) {
  if (!p.word) return fit(r, state, p);
  if (!foodWords(p.text, true).length) return fit(r, state, nameWords().some(n => n.first.join(' ') === p.word) ? {...p, text: p.word, unit: null} : p);
  const found = fit(r, state, p), wanted = foodWords(p.whole), asked = new Set(words(p.whole + ' ' + p.rest)), ways = [...asked].filter(w => COOKED.has(w));
  if (ways.some(w => JUST_COOKED.has(w))) asked.add('cooked');
  // "Mozzarella sticks, fried" are no sticks of cheese: the line cooks them as the food of that name is cooked.
  const cooked = ways.length > 0 && nameWords().some(n => n.first.length === wanted.length && wanted.every(w => n.first.includes(w)) && ways.some(w => n.list.includes(w)));
  if (!cooked && ((found.length && found[0].amount) || !isCalled(wanted, asked))) return found;
  // "4 fish sticks" are counted by the stick, "2 rib eye steaks" by the steak.
  const own = unit => fit(r, state, {...p, text: p.whole, unit, called: true}), counted = own({count: p.word});
  return counted.length && counted[0].amount ? counted : own(null);
}
function fit(r, state, p) {
  const asked = new Set([...words(p.text), ...words(p.rest), ...(p.unit && p.unit.count === 'can' ? ['canned'] : [])]);
  const cooked = [...asked].some(w => COOKED.has(w)) && !asked.has('raw') && !asked.has('dry') && !asked.has('uncooked'), said = foodWords(isVegetable(p) ? 'bell ' + p.text : p.text, false, cooked);
  if (LOWER.some(w => asked.has(w))) for (const w of LOWER) asked.add(w);      // "low-sodium" is "reduced sodium" on another label
  if (!said.length) return [];
  const nameless = !p.called && said.length > 1 && PARTS.has(said[said.length - 1]) && !isCalled(said, asked), wanted = nameless ? foodWords(said.slice(0, -1).join(' '), false, cooked) : said;
  const head = wanted[wanted.length - 1], phrases = new Set([p.text, ...p.names].map(s => catalog.searchText(s))), found = [], same = named(p);
  let usual = 0;
  // A custom food or recipe with exactly this name comes first.
  for (const c of [...foods.pool(state, {source: 'custom'}), ...foods.pool(state, {source: 'recipes'})]) if (phrases.has(wholeName(c.name))) found.push({id: c.id, s: 500});
  if (same) found.push({id: same, s: 400});
  for (const name of nameWords()) { const s = cooked && name.raw ? 0 : score(name, wanted, asked, head) + (p.called && wanted.every(w => name.list.includes(w)) ? 40 : 0); if (name.id === same) usual = s; else if (s > 40) found.push({id: name.id, s, name}); }
  found.sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
  // Of names that fit nearly alike, one that the line's amount converts with comes first ("1 cup" needs a food with a cup).
  // It never outweighs a name that says more of the line, or one that is another food; between two foods that are all the line
  // says and nothing else, it does.
  const has = (name, w) => name.list.includes(w) || name.source.has(w), whole = name => !!name && wanted.every(w => has(name, w)) && !name.list.some(w => w !== 'canned' && other({list: [w]}, wanted, asked));
  // What is in a can is the canned food where there is one that says as much of the line: canned coconut milk, not the drink.
  const best = found.find(x => x.name), tinned = name => !!name && p.unit?.count === 'can' && name.list.includes('canned') && !LOWER.some(w => asked.has(w)) && wanted.every(w => has(name, w) || !has(best.name, w)) && !other(name, wanted, asked);
  return found.slice(0, 40).map(x => { const food = r.resolve(x.id), amount = convert(food, p, asked);
    // A food that is named exactly but has no portion for the amount ("1 cup") is measured with the others.
    return {food, amount, s: (x.id === same && !amount && p.quantity !== null ? usual : x.s) + (amount ? whole(x.name) ? 30 : 14 : 0) + (tinned(x.name) ? 40 : 0)}; })
    .sort((a, b) => b.s - a.s || a.food.name.length - b.food.name.length).slice(0, 6);
}

function importText(ctx, state, args) {
  const r = resolver(state), out = {name: null, servings: null, items: [], unmatched: [], left_out: []};
  let part = 'head', cooking = false;
  const leave = line => { if (out.left_out.length < 100) out.left_out.push(line.slice(0, 500)); };
  const lines = args.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean), listed = lines.some(l => INGREDIENTS.test(clean(l)));
  for (const raw of lines) {
    const line = clean(raw);
    if (!line || SKIP.test(line)) continue;
    if (INGREDIENTS.test(line)) { part = 'ingredients'; cooking = false; continue; }
    if (STEPS.test(line)) { part = 'steps'; if (/\w/.test(line.replace(STEPS, ''))) leave(line); continue; }      // "Step 1: Boil the rice."
    if (part === 'steps') { leave(line); continue; }
    const serves = SERVES.exec(line);
    if (serves && out.servings === null) {
      out.servings = round(toNumber(serves[1] || serves[2]));
      const before = line.slice(0, serves.index).replace(/[\s(,:–-]+$/, '');
      if (before && !out.name) out.name = before.slice(0, 200);
      continue;
    }
    const p = parseLine(raw);
    // "Sheet Pan Tacos" is a title, though a sheet can be an amount; "pinch of salt" is not.
    if (part === 'head' && out.name === null && !out.items.length && (p.quantity === null || TITLE.test(line) || (p.implied && !/\bof\b/i.test(line)))) { out.name = line.replace(TITLE, '').slice(0, 200) || null; continue; }
    if (part === 'head' && listed && p.quantity === null) continue;         // an introduction before the ingredient list
    if (/:$/.test(line) && p.quantity === null) { cooking = false; continue; }                    // "For the sauce:"
    // Once the steps have begun, a line without an amount belongs to them ("Season to taste").
    if (isStep(line, p.quantity) || (cooking && p.quantity === null)) { cooking = out.items.length > 0; leave(line); continue; }
    if (out.items.length >= 100) fail('invalid_arguments', 'A recipe holds at most 100 ingredients.');
    const found = match(r, state, p), top = found[0], shown = line.slice(0, 500);
    const matched = x => ({food: summary(x.food), amount: x.amount ? x.amount.amount : null, unit: x.amount ? x.amount.unit : null, grams: x.amount ? x.amount.grams : null,
      energy: x.amount ? round(foods.nutrientIn(x.food, {grams: x.amount.grams, factor: x.amount.grams / 100}, 'energy')) : null, energy_per_100g: round(x.food.nutrients.energy) ?? null,
      portions: x.food.portions.map(q => ({label: q.label, grams: round(q.grams)}))});
    if (!top) {
      out.items.push({line: shown, food: null, amount: null, unit: null, grams: null, energy: null, energy_per_100g: null, portions: [], note: null, alternatives: []});
      out.unmatched.push({line: shown, reason: 'No food matches this line. Search for the food yourself, or leave the line out.'});
      continue;
    }
    out.items.push({line: shown, ...matched(top), note: p.note, alternatives: found.slice(1).map(matched)});
    if (!top.amount) {
      out.unmatched.push({line: shown, reason: p.quantity === null ? 'The line gives no amount. Enter one, or leave the line out.'
        : 'This food has no portion that fits the amount. Enter an amount in one of its units.'});
    }
  }
  if (!out.items.length) fail('invalid_arguments', 'No ingredient lines were found. Put each ingredient on its own line, with its amount first.');
  return out;
}

module.exports = {importText, parseLine};
