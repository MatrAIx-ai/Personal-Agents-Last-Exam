'use strict';
// Workflow 2: search the catalog, custom foods (immutable version chain, archive), and how recipes add up and log.
// The recipe, meal, repeating-item and favourite writes are in meals.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, refuses, schemaRefuses, catalog, food, per100, close, entriesOf} = require('./util.cjs');
const scope = require('./scope.cjs');

const GRANOLA = 'cf-0001', SOUP = 'cf-0002', OATS = 'rcp-0001';
const bar = (extra = {}) => ({name: 'Trail mix bar', category: 'snacks', serving: {label: 'bar', grams: 30},
  nutrients: {energy: 130, protein: 3, fat: 5, carbs: 19, sodium: 140}, ...extra});

// The ranking tiers of foods.search for a one-word query, written out independently: 0 the first comma segment is q or its
// plural, 1 the first segment ends with q ("White rice"), 2 the name starts with q as a word, 3 q is a word anywhere, 4 a word
// of the source's own description, 5 a part of a word. Of a packaged or restaurant food the product counts one tier later; how
// many there are and what comes with it do not change what it is, and the brand counts only as it is typed.
function tierOf(item, q) {
  const branded = ['branded', 'restaurant'].includes(item.source_group), n = item.name.toLowerCase().replace(/['’]/g, '').replace(/[-\s]+/g, ' ').replace(/ & /g, ' and '), forms = [q, q + 's', q + 'es'], word = /[\p{L}\p{N}]/u;
  const starts = (text, any = forms) => any.some(f => text.startsWith(f) && !word.test(text.charAt(f.length)));
  const place = (text, brand, product) => {
    if (product) text = text.replace(/^\d+ (?=[a-z])/, '');
    const first = text.split(',')[0].trim(), what = product ? first.split(/ (?:with|on) /)[0] : first;
    if (brand ? first === q : forms.includes(first)) return 0;
    if (!brand && !/ (with|and|in|on) /.test(what) && forms.some(f => (' ' + what.replace(/\s*\(.*$/, '')).endsWith(' ' + f))) return 1;
    return (brand ? starts(first, [q]) : starts(text)) ? 2 : 9;
  };
  const holds = text => forms.some(f => { for (let i = text.indexOf(f); i >= 0; i = text.indexOf(f, i + 1)) if ((i === 0 || !word.test(text[i - 1])) && !word.test(text.charAt(i + f.length))) return true; return false; });
  const anywhere = holds(n) ? 3 : holds((item.source_name || '').toLowerCase().replace(/[-\s]+/g, ' ')) ? 4 : 5;
  return Math.min(anywhere, place(n, branded && n.includes(',')), branded && n.includes(',') ? place(n.slice(n.indexOf(',') + 1).trim(), false, true) + 1 : 9);
}

test('foods: search ranks by tier (what the food is, leading word, word, part of a word, source name), then the plainest name', () => {
  const f = fixture();
  const exact = f.call(T('foods.search'), {query: 'homemade MAPLE granola'});
  assert.equal(exact.items[0].id, GRANOLA);
  assert.deepEqual(Object.keys(exact.items[0]), ['id', 'version', 'kind', 'status', 'name', 'source_name', 'category', 'source_group', 'per', 'favorite', 'serving',
    'energy_per_serving', 'energy_per_100g', 'created_at', 'updated_at', 'source']);
  assert.deepEqual([exact.items[0].source, exact.items[0].source_name], [null, null], 'custom foods have no source');
  // "apple": foods that are apples come before juices, sauces, pies and branded products; the plain fresh apple is first.
  const apple = f.call(T('foods.search'), {query: '  Apple ', scope: 'catalog', limit: 50});
  const isApple = i => /\bapples?$/i.test(i.name.split(',')[0]);
  assert.equal(apple.items[0].name, 'Apple, fresh');
  assert.ok(apple.items.slice(0, 5).some(i => i.id === 'fdc-171688'), 'Apple, fresh, with skin');
  const firstOther = apple.items.findIndex(i => !isApple(i));
  assert.ok(firstOther > 5 && apple.items.slice(firstOther).every(i => i.source_group !== 'common' || !isApple(i)), 'every apple comes before every other food');
  // Each catalog item names its FDC dataset and release, so near-identical names can be told apart.
  for (const i of apple.items) {
    const food = catalog().foods.get(i.id) || [...catalog().foods.values()].find(x => x.id === i.id);
    assert.deepEqual(i.source, {dataset: catalog().releases.get(food.release).dataset, release: food.release, fdc_id: food.fdc_id});
  }
  assert.equal(apple.total, catalog().foodList.filter(x => (x.name + ' ' + x.source_name).toLowerCase().includes('apple')).length);
  // Tiers never go back down (0 and 1 are ranked together), and within a tier: common foods, then restaurants', then packaged ones.
  const shelf = {restaurant: 1, branded: 2};
  for (const q of ['apple', 'quinoa', 'soup', 'cheddar', 'pizza']) {
    const items = f.call(T('foods.search'), {query: q, scope: 'catalog', limit: 50}).items;
    if (q === 'pizza') assert.equal(items.shift().name, 'Pizza, cheese, fast food', 'the usual kind, which has no plain name, goes before the others');
    const keys = items.map(i => [Math.max(tierOf(i, q), 1), shelf[i.source_group] || 0, i.name]);
    for (let k = 1; k < keys.length; k++) assert.ok(keys[k - 1][0] < keys[k][0] || (keys[k - 1][0] === keys[k][0] && keys[k - 1][1] <= keys[k][1]), q + ': ' + keys[k - 1] + ' before ' + keys[k]);
  }
  const greek = f.call(T('foods.search'), {query: 'yogurt greek', scope: 'catalog', limit: 10}).items.map(i => i.name);
  assert.ok(greek.slice(0, 5).every(n => /^(Greek yogurt|Yogurt, Greek)/.test(n)), 'words in another order rank with the leading matches: ' + greek);
  for (const i of apple.items) assert.deepEqual([i.created_at, i.updated_at], [null, null], 'catalog foods have no recency');
  // The plural rule, and multi-word queries still match every word anywhere, in the name or in the source's description.
  const banana = f.call(T('foods.search'), {query: 'banana', scope: 'catalog'}).items.map(i => i.name);
  assert.deepEqual(banana.slice(0, 2), ['Banana, fresh', 'Banana, raw'], 'of two equally plain foods, the one with more nutrients: ' + banana);
  const words = f.call(T('foods.search'), {query: 'chicken breast', scope: 'catalog', limit: 50});
  assert.ok(words.total > 0 && words.items.every(i => ['chicken', 'breast'].every(w => (i.name + ' ' + i.source_name).toLowerCase().includes(w))));
  const all = f.call(T('foods.search'), {});
  assert.equal(all.total, catalog().foodList.length + 2 + 1, 'every catalog food, both custom foods and the recipe');
  assert.equal(all.items.length, 20, 'the default limit is 20');
  const sorted = all.items.map(i => i.name);
  assert.deepEqual(sorted, [...sorted].sort((a, b) => a.localeCompare(b, 'en')), 'an empty query lists by name');
  assert.deepEqual(f.call(T('foods.search'), {query: 'zzqx no such food'}), {items: [], total: 0});
  assert.deepEqual(f.call(T('foods.search'), {scope: 'recipes'}).items.map(i => [i.id, i.kind, i.serving.unit]), [[OATS, 'recipe', 'serving']]);
  schemaRefuses(f, T('foods.search'), {limit: 51});
  schemaRefuses(f, T('foods.search'), {scope: 'everything'});
  schemaRefuses(f, T('foods.search'), {sort: 'newest'});
});

// What a person means by a bare word. The first result must be that food, as it is usually bought or eaten.
const PLAIN = {banana: /^Banana, fresh$/, apple: /^Apple, fresh$/, strawberries: /^Strawberries, fresh$/, lemon: /^Lemon, fresh/, rice: /^Rice, cooked$/, 'white rice': /^White rice.*cooked/, 'brown rice': /^Brown rice.*cooked/, pasta: /^Pasta, cooked$/,
  bread: /^Bread$/, bagel: /^Bagel$/, oatmeal: /^Oatmeal$/, quinoa: /^Quinoa, cooked$/, coffee: /^Coffee/, tea: /^Tea, hot/, water: /^Water$/, milk: /^Milk$/, 'orange juice': /^Orange juice/, beer: /^Beer$/, egg: /^Egg, whole/, eggs: /^Egg, whole/,
  chicken: /^Chicken$/, 'chicken breast': /^Chicken breast/, turkey: /^Turkey$/, beef: /^Beef$/, 'ground beef': /^Ground beef$/, bacon: /^Bacon, cooked$/, ham: /^Ham$/, salmon: /^Salmon$/, tuna: /^Tuna$/, shrimp: /^Shrimp$/, cheese: /^Cheese$/,
  cheddar: /^Cheddar cheese$/, yogurt: /^Yogurt, plain$/, 'greek yogurt': /^Greek yogurt$/, butter: /^Butter/, 'ice cream': /^Ice cream$/, potato: /^Potato$/, 'sweet potato': /^Sweet potato$/, tomato: /^Tomatoes, raw$/, 'tomato sauce': /^Tomato sauce, canned$/,
  onion: /^Onions, raw$/, garlic: /^Garlic, raw$/, carrots: /^Carrots, raw$/, broccoli: /^Broccoli, raw$/, spinach: /^Spinach, raw$/, peas: /^Green peas/, 'green beans': /^Green beans/, 'black beans': /^Black beans$/, chickpeas: /^Chickpeas$/, lentils: /^Lentils$/,
  almonds: /^Almonds$/, walnuts: /^Walnuts$/, 'peanut butter': /^Peanut butter$/, 'olive oil': /^Olive oil$/, honey: /^Honey$/, sugar: /^Sugar/, salt: /^Salt, table$/, ketchup: /^Ketchup$/, soup: /^Soup$/, hamburger: /^Hamburger$/, burrito: /^Burrito$/,
  taco: /^Taco$/, sushi: /^Sushi$/, cookie: /^Cookie$/, donut: /^Doughnut$/, popcorn: /^Popcorn$/, pancakes: /^Pancakes$/, waffle: /^Waffle$/};
test('foods: a plain word finds the plain food first, and a source\'s own words still find it', () => {
  const f = fixture(), first = (query, extra = {}) => f.call(T('foods.search'), {query, limit: 5, ...extra}).items;
  const wrong = scope.few(Object.entries(PLAIN), 4).map(([q, re]) => [q, first(q)[0].name, re]).filter(([, name, re]) => !re.test(name));
  assert.deepEqual(wrong, []);
  assert.equal(first('bananas raw').some(i => i.id === 'fdc-173944'), true, 'USDA calls it "Bananas, raw"');
  assert.ok(first('cereals oats regular and quick unenriched cooked with water').some(i => i.id === 'fdc-173905'));
  assert.deepEqual(first('doughnut').map(i => i.id), first('donut').map(i => i.id), 'two spellings of one word');
  assert.deepEqual(first('mac & cheese').map(i => i.id), first('mac and cheese').map(i => i.id), '"&" is "and"');
});

// A chain's item is found by the chain and what it is called, the item itself first.
const CHAINS = {'taco bell taco': /^Taco Bell, (Crunchy|Soft) Taco/, 'big mac': /Big Mac/, 'starbucks latte': /^Starbucks, .*Latte/, 'double-double': /^In-N-Out, Double-Double/, 'panera soup': /^Panera Bread, .*Soup/, 'chick fil a nuggets': /^Chick-fil-A, Nuggets/,
  "wendy's chili": /^Wendy's, .*Chili/, 'olive garden breadstick': /^Olive Garden, Breadstick/, 'subway bmt': /^Subway, Italian B\.M\.T\./, 'pizza hut supreme pizza': /^Pizza Hut, Supreme Pizza/, 'panda express orange chicken': /^Panda Express, .*Orange Chicken/i};
test('foods: restaurant items: many chains, each with its year, by weight or by the serving, and none before the plain food', () => {
  const f = fixture(), first = query => f.call(T('foods.search'), {query, limit: 5}).items, own = catalog().foodList.filter(x => x.id.startsWith('rst-'));
  const chains = new Map();
  for (const x of own) { const chain = x.name.split(',')[0]; chains.set(chain, (chains.get(chain) || 0) + 1); }
  assert.ok(chains.size >= 90, chains.size + ' chains');
  assert.ok([...chains.values()].every(n => n <= 260), 'no chain floods the catalog');
  for (const x of own) {
    assert.match(catalog().releases.get(x.release).dataset, /^MenuStat \(New York City\), January 201[78]$/, x.id);
    assert.ok(x.fdc_id === null && x.source_name && x.nutrients.energy <= (x.per === 'serving' ? 4000 : 905), x.id);
  }
  assert.ok(own.some(x => x.per === 'serving') && own.some(x => x.per === 'g') && own.some(x => x.per === 'ml'));
  const wrong = Object.entries(CHAINS).map(([q, re]) => [q, first(q)[0].name, re]).filter(([, name, re]) => !re.test(name));
  assert.deepEqual(wrong, []);
  assert.ok(first('chili').every(i => !/^Chili's/.test(i.name)), 'a chain is not the food that its name resembles');
  const [latte] = first('starbucks caffe latte'), view = f.call(T('foods.get'), {food_id: latte.id}).food;
  assert.deepEqual([view.source.fdc_id, view.per, view.portions.map(p => p.label)], [null, 'ml', ['serving', 'ml', 'fl oz']]);
});

test('data: display names are short, plain and one to a food; the source\'s own name stays beside each', () => {
  const foods = catalog().foodList, seen = new Map(), lengths = foods.map(x => x.name.length).sort((a, b) => a - b);
  for (const x of foods) {
    const key = x.name.toLowerCase();
    assert.ok(!seen.has(key), x.id + ' and ' + seen.get(key) + ' share the name ' + x.name);
    seen.set(key, x.id);
    assert.ok(x.source_name && x.name.length <= 160 && x.name === x.name.trim(), x.id);
    if (!/branded/i.test(catalog().releases.get(x.release).dataset)) assert.doesNotMatch(x.name, /\bNFS\b|\bNS as to\b|separable|mature seeds|Includes foods for USDA|\bfdc\b/i, x.id);
  }
  assert.ok(lengths[lengths.length >> 1] <= 40 && lengths[Math.floor(lengths.length * 0.9)] <= 65, 'half within 40 letters, nine in ten within 65');
  const named = id => { const x = catalog().foods.get(id); return [x.name, x.source_name]; };
  assert.deepEqual(named('fdc-173944'), ['Banana, fresh', 'Bananas, raw']);
  assert.deepEqual(named('fdc-173905'), ['Oatmeal, regular or quick, cooked with water', 'Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt']);
  assert.deepEqual(named('fdc-171477')[0], 'Chicken breast, no skin, roasted');
});

test('foods: search ignores case, accents, apostrophes and hyphens, and matches singular with plural', () => {
  const f = fixture(), names = (query, extra = {}) => f.call(T('foods.search'), {query, limit: 50, ...extra}).items.map(i => i.name);
  assert.deepEqual(names('EGGS'), names('eggs'));
  assert.ok(names('eggs').slice(0, 5).every(n => /\beggs?\b/i.test(n.split(',')[0])), 'eggs finds the foods named Egg first: ' + names('eggs').slice(0, 5));
  assert.ok(names('blackberry').some(n => n.startsWith('Blackberries')));
  assert.ok(names('coca cola').some(n => /coca-cola/i.test(n)));
  assert.ok(names('mcdonalds').some(n => /McDonald's/i.test(n)));
  assert.deepEqual(names('jalapeño'), names('jalapeno'));
  assert.equal(names('milk 2%')[0], names('2% milk')[0], 'word order does not matter');
});

// A food of each label category that a word in its name had put into another group ("Fruit Juice Concentrates", "Corn Meal", "Hotdogs").
test('foods: a packaged food is in the group of the same plain food', () => {
  const rows = {
    fruits: ['2636369 blackberries', '2655549 blueberries', '2719216 dried pineapple', '2614405 applesauce', '2627630 apple slices'], beverages: ['2631113 apple juice', '2657948 lemonade', '2778701 coconut milk drink'],
    'dairy-eggs': ['2707444 soy yogurt', '2707569 coconut milk yogurt', '2707570 almond milk yogurt', '2778397 evaporated milk', '2660266 butter'], 'grains-pasta': ['2602655 flour', '2281110 corn starch', '2775309 flour', '2630432 quinoa'],
    'soups-sauces': ['2678786 pasta sauce', '2633367 soy sauce', '2603273 marinara in an aisle of seasonings', '2669085 marinade', '2597732 pizza sauce'], sweets: ['2770861 pudding', '2777569 pie filling', '2637642 pie filling', '2281000 sweetener', '2778941 frosting'],
    'spices-herbs': ['2660268 seasoning salt', '2670821 salt', '2656992 adobo', '2454971 extract'], 'nuts-seeds': ['2742745 peanut butter', '2758306 coconut', '2550168 almond flour', '2603733 chia seeds', '2672521 peanuts'],
    'meals-sides': ['2526092 pizza kit', '2474940 macaroni and cheese of the deli', '2621053 coleslaw', '2719886 dinner mix'], 'baked-goods': ['2678192 cupcakes', '2680035 doughnuts', '2642780 apple pie', '2186669 dessert shells', '2016396 baking soda'],
    vegetables: ['2596873 pickles', '2603307 olives', '2778344 pickles', '2460691 mashed potatoes', '2739448 pumpkin', '2614656 squash'], snacks: ['2628454 popcorn', '2417355 pretzels', '2779146 jerky'], 'fats-oils': ['2654010 margarine'],
    legumes: ['2367272 plant-based burger', '2746415 plant-based chicken', '2597460 lentils'], poultry: ['2612303 canned chicken with rib meat', '2774597 chicken breast', '2706154 chicken liver'], pork: ['2521340 pork loin with bacon', '2700651 pig heads', '2706163 chitterlings'],
    'sausages-deli': ['2564228 luncheon meat', '2521020 bacon', '2771962 turkey sausage'], beef: ['2778457 sirloin steaks', '2706153 beef liver', '2652929 beef and plant-based patties'], 'lamb-veal-game': ['2670691 goat']};
  const wrong = Object.entries(rows).flatMap(([group, list]) => list.map(x => [x, catalog().foods.get('fdc-' + x.split(' ')[0]), group])).filter(([, food, group]) => food.category !== group);
  assert.deepEqual(wrong.map(([x, food, group]) => x + ' is in ' + food.category + ', not ' + group), []);
  // In the aisles of meat, and wherever a name says what the food is.
  const branded = catalog().foodList.filter(x => /branded/i.test(catalog().releases.get(x.release).dataset)), odd = (group, re, but) => branded.filter(x => x.category === group && re.test(x.source_name) && !but.test(x.source_name)).map(x => x.name);
  assert.deepEqual([odd('pork', /\b(chicken|turkey)\b/i, /\b(pork|ham)\b/i), odd('beef', /plant[- ]based|\b(tofu|seitan|goat|pork)\b/i, /\bbeef\b/i), odd('beverages', /\b(yogurt|sauce|pizza)\b/i, /drink|smoothie|on the go/i), odd('nuts-seeds', /\bpopcorn\b|\bpretzels\b/i, /\b(nuts?|peanuts?|almonds?)\b/i)], [[], [], [], []]);
});

test('foods: source and category narrow a search; every source is named on its items', () => {
  const f = fixture(), search = args => f.call(T('foods.search'), {limit: 50, ...args});
  const total = source => search({source}).total, foods = catalog().foodList;
  const dataset = food => catalog().releases.get(food.release).dataset;
  assert.equal(total('branded'), foods.filter(x => /branded/i.test(dataset(x))).length);
  assert.equal(total('survey'), foods.filter(x => /survey/i.test(dataset(x))).length);
  assert.equal(total('common') + total('branded') + total('restaurant'), foods.length, 'each catalog food is in one of the three groups');
  for (const [source, group] of [['common', 'common'], ['branded', 'branded'], ['restaurant', 'restaurant'], ['custom', 'custom'], ['recipes', 'recipe']]) {
    const {items} = search({source});
    assert.ok(items.length && items.every(i => i.source_group === group), source);
  }
  assert.equal(total('beverages'), foods.filter(x => x.category === 'beverages').length + search({source: 'custom', category: 'beverages'}).total + search({source: 'recipes', category: 'beverages'}).total);
  for (const query of ['whey protein powder', 'boost', 'slimfast', 'pedialyte']) assert.ok(search({source: 'supplements', query}).total, query + ' is a supplement');
  for (const query of ['yogurt', 'chicken', 'pancake']) assert.equal(search({source: 'supplements', query}).total, 0, query + ' is not');
  const burgers = search({source: 'restaurant', query: 'burger king'}).items;
  assert.ok(burgers.length && burgers.every(i => /burger king/i.test(i.name)));
  assert.ok(!search({source: 'common', query: 'fast food'}).items.length, 'fast food is not a common food');
  const fruit = search({category: 'fruits', query: 'mango'}).items;
  assert.ok(fruit.length && fruit.every(i => i.category === 'fruits'));
  refuses(f, () => search({category: 'planets'}), 'invalid_arguments');
  refuses(f, () => search({source: 'branded', scope: 'custom'}), 'invalid_arguments');
  // A drink labelled per 100 ml says so, and can be logged in ml and fl oz as well as by its own serving.
  const drink = food(x => x.per === 'ml', 'a food labelled by volume'), item = search({query: drink.name}).items.find(i => i.id === drink.id);
  assert.equal(item.per, 'ml');
  const day = {date: '2026-11-18', meal: 'snacks', food_id: drink.id};
  const ml = f.call(T('entries.add'), {...day, amount: 200, unit: 'ml'}).entry, oz = f.call(T('entries.add'), {...day, amount: 8, unit: 'fl oz'}).entry;
  close(ml.energy, drink.nutrients.energy * 2);
  close(oz.grams, 236.588);
});

test('foods: custom foods and recipes carry created_at/updated_at; sort recent, name or relevance', () => {
  const f = fixture();
  const custom = f.call(T('foods.search'), {scope: 'custom'});
  // Default for an empty query in scope custom/recipes: most recently updated first.
  assert.deepEqual(custom.items.map(i => [i.id, i.created_at, i.updated_at]), [
    [GRANOLA, '2026-10-02T10:15:00-07:00', '2026-11-15T10:20:00-08:00'],
    [SOUP, '2026-11-03T12:40:00-08:00', '2026-11-03T12:40:00-08:00']]);
  assert.deepEqual(f.call(T('foods.search'), {scope: 'custom', sort: 'name'}).items.map(i => i.id), [SOUP, GRANOLA]);
  assert.deepEqual(f.call(T('foods.search'), {scope: 'custom', sort: 'relevance'}).items.map(i => i.id), [SOUP, GRANOLA],
    'relevance with no query is alphabetical');
  assert.deepEqual(f.call(T('foods.search'), {scope: 'recipes'}).items.map(i => [i.id, i.created_at, i.updated_at]),
    [[OATS, '2026-11-15T10:30:00-08:00', '2026-11-15T10:30:00-08:00']]);
  // With a query the default is relevance, even in scope custom.
  assert.deepEqual(f.call(T('foods.search'), {query: 'soup', scope: 'custom'}).items.map(i => i.id), [SOUP]);
  // Scope all, recent: custom foods and recipes by updated_at (newest first), then catalog foods by name; total unchanged.
  const recent = f.call(T('foods.search'), {sort: 'recent', limit: 50});
  assert.deepEqual(recent.items.slice(0, 3).map(i => i.id), [OATS, GRANOLA, SOUP]);
  assert.ok(recent.items.slice(3).every(i => i.kind === 'catalog' && i.updated_at === null));
  assert.equal(recent.total, catalog().foodList.length + 3);
  const rest = recent.items.slice(3).map(i => i.name);
  assert.deepEqual(rest, [...rest].sort((a, b) => a.localeCompare(b, 'en')));
  // A new version moves a food to the top; a new food is newest of all.
  f.advance('2026-11-18T10:00:00-08:00');
  f.call(T('foods.update_custom'), {food_id: SOUP, name: 'Cafeteria lentil soup (large)'});
  f.advance('2026-11-18T10:05:00-08:00');
  const id = f.call(T('foods.create_custom'), bar()).food.id;
  const after = f.call(T('foods.search'), {scope: 'custom'}).items;
  assert.deepEqual(after.map(i => i.id), [id, SOUP, GRANOLA]);
  assert.deepEqual([after[1].created_at, after[1].updated_at], ['2026-11-03T12:40:00-08:00', '2026-11-18T10:00:00-08:00']);
  assert.deepEqual([after[0].created_at, after[0].updated_at], ['2026-11-18T10:05:00-08:00', '2026-11-18T10:05:00-08:00']);
  assert.equal(f.call(T('foods.search'), {scope: 'custom', limit: 1}).total, 3);
});

test('foods: nutrient filters work per serving or per 100 g and exclude foods that do not report the nutrient', () => {
  const f = fixture();
  const id = f.call(T('foods.create_custom'), bar()).food.id;
  const search = filters => f.call(T('foods.search'), {scope: 'custom', filters}).items.map(i => i.id);
  assert.ok(search([{nutrient: 'sodium', op: 'lte', value: 140, per: 'serving'}]).includes(id));
  assert.ok(!search([{nutrient: 'sodium', op: 'lt', value: 140, per: 'serving'}]).includes(id));
  assert.ok(!search([{nutrient: 'sodium', op: 'lte', value: 140, per: '100g'}]).includes(id), '466.667 mg per 100 g');
  assert.ok(search([{nutrient: 'sodium', op: 'gt', value: 466, per: '100g'}, {nutrient: 'protein', op: 'gte', value: 3, per: 'serving'}]).includes(id));
  assert.ok(!search([{nutrient: 'vitamin_c', op: 'gte', value: 0, per: '100g'}]).includes(id), 'a food without vitamin C is not matched');
  const lowSodium = f.call(T('foods.search'), {scope: 'catalog', limit: 50, filters: [{nutrient: 'sodium', op: 'lte', value: 5, per: '100g'}]});
  assert.ok(lowSodium.items.every(i => per100(i.id, 'sodium') !== undefined && per100(i.id, 'sodium') <= 5.0000005));
  assert.equal(lowSodium.total, catalog().foodList.filter(x => x.per !== 'serving' && x.nutrients.sodium !== undefined && Number(x.nutrients.sodium.toPrecision(6)) <= 5).length);
});

test('foods: foods.get shows per-100 g values, the missing list, units, versions and the FDC source', () => {
  const f = fixture();
  const banana = food(x => x.id === 'fdc-173944');
  const view = f.call(T('foods.get'), {food_id: banana.id}).food;
  assert.deepEqual([view.kind, view.version, view.latest_version, view.status], ['catalog', 1, 1, 'active']);
  assert.equal(view.nutrients.energy, banana.nutrients.energy);
  assert.deepEqual(view.source, {dataset: catalog().releases.get(banana.release).dataset, release: banana.release, fdc_id: banana.fdc_id});
  assert.equal(view.source_name, 'Bananas, raw', 'the source\'s own description, unchanged');
  assert.deepEqual([GRANOLA, OATS].map(id => f.call(T('foods.get'), {food_id: id}).food.source_name), [null, null]);
  assert.deepEqual(view.missing, catalog().registry.map(n => n.id).filter(n => banana.nutrients[n] === undefined));
  const medium = banana.portions.find(p => p.label.startsWith('medium'));
  assert.deepEqual(view.serving, {label: medium.label, grams: medium.grams, amount: 1, unit: medium.label}, 'a medium banana, though the source lists a mashed cup first');
  const plain = food(x => x.portions.length === 0 && x.category === 'vegetables', 'a vegetable without portions');
  assert.deepEqual(f.call(T('foods.get'), {food_id: plain.id}).food.serving, {label: '100 g', grams: 100, amount: 100, unit: 'g'});
  refuses(f, () => f.call(T('foods.get'), {food_id: 'fdc-0'}), 'not_found');
  refuses(f, () => f.call(T('foods.get'), {food_id: banana.id, version: 2}), 'not_found');
  refuses(f, () => f.call(T('foods.get'), {food_id: 'cf-9999'}), 'not_found');
  const granola = f.call(T('foods.get'), {food_id: GRANOLA, version: 1}).food;
  assert.deepEqual([granola.version, granola.latest_version, granola.versions.length, granola.nutrients.energy], [1, 2, 2, 471]);
});

test('foods: a custom food stores per-serving input per 100 g, and one serving logs exactly the values given', () => {
  const f = fixture();
  const created = f.call(T('foods.create_custom'), bar()).food;
  assert.deepEqual([created.id, created.kind, created.version, created.status, created.category], ['cf-0003', 'custom', 1, 'active', 'snacks']);
  close(created.nutrients.sodium, 466.667, 1e-6);
  assert.deepEqual(created.serving, {label: 'bar', grams: 30, amount: 1, unit: 'bar'});
  assert.deepEqual(created.units, ['g', 'kg', 'oz', 'lb', 'bar']);
  assert.ok(created.missing.includes('vitamin_c') && !created.missing.includes('sodium'));
  const entry = f.call(T('entries.add'), {date: '2026-11-18', meal: 'snacks', food_id: created.id, amount: 1, unit: 'bar'}).entry;
  close(entry.energy, 130, 1e-9);
  const day = f.call(T('diary.get'), {date: '2026-11-18'});
  close(day.totals.nutrients.sodium, 140, 1e-9);
  assert.equal(day.totals.missing.vitamin_c, 1);
  assert.equal(f.data.counters.custom_food, 3);
});

test('foods: custom-food names are unique among active foods (case-insensitive); bad fields are refused', () => {
  const f = fixture();
  refuses(f, () => f.call(T('foods.create_custom'), bar({name: '  CAFETERIA lentil soup '})), 'duplicate_name');
  refuses(f, () => f.call(T('foods.create_custom'), bar({name: '   '})), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.create_custom'), bar({category: 'not-a-category'})), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.create_custom'), bar({serving: {label: 'g', grams: 30}})), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.create_custom'), bar({serving: {label: 'bar', grams: 0}})), 'invalid_amount');
  refuses(f, () => f.call(T('foods.create_custom'), bar({serving: {label: 'bar', grams: 20000}})), 'invalid_amount');
  schemaRefuses(f, T('foods.create_custom'), bar({nutrients: {energy: 130, protein: 3, fat: 5}}));
  schemaRefuses(f, T('foods.create_custom'), bar({nutrients: {energy: 130, protein: 3, fat: 5, carbs: 19, flavour: 1}}));
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA, name: 'cafeteria lentil soup'}), 'duplicate_name');
  // An archived food frees its name.
  f.call(T('foods.archive_custom'), {food_id: SOUP});
  assert.equal(f.call(T('foods.create_custom'), bar({name: 'Cafeteria lentil soup'})).food.id, 'cf-0003');
});

test('foods: a custom food that holds more than it weighs is implausible; label rounding, the seed and the fixture pass', () => {
  const f = fixture(), values = (fat, carbs, protein, more = {}) => ({energy: 99, fat, carbs, protein, ...more}), create = (grams, nutrients) => f.call(T('foods.create_custom'), bar({serving: {label: 'bar', grams}, nutrients}));
  refuses(f, () => create(40, values(99, 99, 99)), 'implausible_value');
  assert.throws(() => create(40, values(99, 99, 99)), /Fat, carbs and protein add up to 297 g, more than the 40 g a serving weighs/);
  refuses(f, () => create(100, values(10, 10, 5, {water: 90})), 'implausible_value');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA, nutrients: values(30, 30, 30)}), 'implausible_value');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA, serving: {label: 'spoon', grams: 5}, nutrients: values(3, 3, 3)}), 'implausible_value');
  assert.equal(create(5, values(0, 5, 0.5, {energy: 22})).food.serving.grams, 5, 'a candy of 5 g with rounded values');
  for (const seed of [require('../../seeds/default.json'), require('../../fixtures/minimal.json')]) {
    const lists = []; (function walk(x) { if (x && typeof x === 'object') { if (Array.isArray(x.custom_foods)) lists.push(x.custom_foods); else Object.values(x).forEach(walk); } })(seed);
    assert.ok(lists.length);
    for (const v of lists.flat().flatMap(c => c.versions)) assert.ok(['fat', 'carbs', 'protein', 'alcohol', 'water'].reduce((a, id) => a + (v.nutrients[id] || 0), 0) <= 105, v.name);
  }
});

test('foods: editing a custom food appends an immutable version; archived foods stay readable but cannot be logged', () => {
  const f = fixture();
  f.advance('2026-11-18T10:00:00-08:00');
  const v3 = f.call(T('foods.update_custom'), {food_id: GRANOLA, name: 'Maple granola (less sugar)'}).food;
  assert.deepEqual([v3.version, v3.latest_version, v3.name, v3.versions.map(v => v.version)], [3, 3, 'Maple granola (less sugar)', [1, 2, 3]]);
  assert.deepEqual(v3.nutrients, f.call(T('foods.get'), {food_id: GRANOLA, version: 2}).food.nutrients, 'per-100 g values carry over');
  const v4 = f.call(T('foods.update_custom'), {food_id: GRANOLA, serving: {label: 'cup', grams: 110}}).food;
  assert.deepEqual(v4.portions, [{label: 'cup', grams: 110}]);
  assert.deepEqual(v4.nutrients, v3.nutrients, 'a new serving alone does not change per-100 g values');
  const v5 = f.call(T('foods.update_custom'), {food_id: GRANOLA, nutrients: {energy: 440, protein: 11, fat: 18, carbs: 66}}).food;
  close(v5.nutrients.energy, 400, 1e-9);
  assert.ok(v5.missing.includes('sodium'), 'new nutrients replace the whole set');
  const v1 = f.call(T('foods.get'), {food_id: GRANOLA, version: 1}).food;
  assert.deepEqual([v1.name, v1.nutrients.energy, v1.serving.label], ['Homemade maple granola', 471, '1/2 cup']);
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA}), 'invalid_arguments');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: 'cf-0404', name: 'x'}), 'not_found');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: GRANOLA, category: 'nope'}), 'invalid_arguments');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: GRANOLA, amount: 1, unit: '1/2 cup'}), 'no_conversion');

  const archived = f.call(T('foods.archive_custom'), {food_id: SOUP}).food;
  assert.equal(archived.status, 'archived');
  refuses(f, () => f.call(T('foods.archive_custom'), {food_id: SOUP}), 'archived_food');
  refuses(f, () => f.call(T('foods.update_custom'), {food_id: SOUP, name: 'Soup'}), 'archived_food');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'lunch', food_id: SOUP, amount: 1, unit: 'bowl'}), 'archived_food');
  refuses(f, () => f.call(T('foods.archive_custom'), {food_id: 'cf-0404'}), 'not_found');
  assert.ok(!f.call(T('foods.search'), {query: 'lentil'}).items.some(i => i.id === SOUP));
  const logged = entriesOf(f.call(T('diary.get'), {date: '2026-11-16'})).find(e => e.food.id === SOUP);
  assert.deepEqual([logged.food.status, logged.food.version], ['archived', 1], 'past entries still resolve');
  // An entry on an archived food can still be edited or deleted.
  assert.equal(f.call(T('entries.update'), {entry_id: logged.id, amount: 0.5}).entry.grams, 175);
});

test('foods: recipes sum their pinned ingredients and log by the serving', () => {
  const f = fixture();
  const {recipes} = f.call(T('recipes.list'));
  assert.equal(recipes.length, 1);
  const row = recipes[0];
  assert.deepEqual([row.id, row.servings, row.ingredient_count, row.serving.unit], [OATS, 2, 5, 'serving']);
  const {recipe} = f.call(T('recipes.get'), {recipe_id: OATS});
  const energy = recipe.ingredients.reduce((s, i) => s + i.energy, 0);
  close(recipe.per_serving.energy, energy / 2);
  close(row.energy_per_serving, energy / 2);
  close(recipe.total_grams, recipe.ingredients.reduce((s, i) => s + i.grams, 0));
  assert.deepEqual(recipe.ingredients.map(i => [i.food.id, i.food.version]), [['fdc-173904', 1], ['fdc-746778', 1], ['fdc-171711', 1],
    ['fdc-169640', 1], [GRANOLA, 2]]);
  assert.equal(recipe.missing.caffeine, recipe.ingredients.filter(i => per100Of(i.food.id, 'caffeine') === undefined).length);
  const entry = f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: OATS, amount: 1, unit: 'serving'}).entry;
  close(entry.energy, energy / 2);
  close(entry.grams, recipe.total_grams / 2);
  // A granola edit does not change the recipe, which pins granola v2.
  f.call(T('foods.update_custom'), {food_id: GRANOLA, nutrients: {energy: 222, protein: 1, fat: 1, carbs: 1}});
  close(f.call(T('recipes.get'), {recipe_id: OATS}).recipe.per_serving.energy, energy / 2);
  refuses(f, () => f.call(T('recipes.get'), {recipe_id: 'rcp-0404'}), 'not_found');
  refuses(f, () => f.call(T('recipes.get'), {recipe_id: GRANOLA}), 'not_found');
  refuses(f, () => f.call(T('recipes.get'), {recipe_id: OATS, version: 2}), 'not_found');
  // per_serving sums the ingredients that report a nutrient, so a gap in one of them hides nothing; `missing` says how many do not.
  for (const n of catalog().registry) {
    const known = recipe.ingredients.filter(i => per100Of(i.food.id, n.id) !== undefined);
    assert.equal(recipe.missing[n.id], recipe.ingredients.length - known.length, n.id);
    if (!known.length) assert.equal(recipe.per_serving[n.id], null, n.id);
    else close(recipe.per_serving[n.id], known.reduce((s, i) => s + i.grams / 100 * per100Of(i.food.id, n.id), 0) / 2);
  }

  function per100Of(id, n) {
    if (id === GRANOLA) return f.data.custom_foods[0].versions[1].nutrients[n];
    return per100(id, n);
  }
});

test('foods: recipes.list is most recently updated first, with created_at and updated_at', () => {
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  const banana = {food: {id: 'fdc-173944', version: 1}, amount: 100, unit: 'g'};
  const version = (n, name, at) => ({version: n, name, servings: 1, ingredients: [banana], created_at: at});
  seed.recipes.push({id: 'rcp-0002', status: 'active', versions: [version(1, 'Banana cup', '2026-11-01T08:00:00-07:00'),
    version(2, 'Banana cup', '2026-11-17T08:00:00-08:00')]});
  seed.recipes.push({id: 'rcp-0003', status: 'active', versions: [version(1, 'Plain banana cup', '2026-11-05T08:00:00-08:00')]});
  seed.recipes.push({id: 'rcp-0004', status: 'active', versions: [version(1, 'Apple banana cup', '2026-11-05T08:00:00-08:00')]});
  seed.counters.recipe = 4;
  const f = fixture({seed});
  const rows = f.call(T('recipes.list')).recipes;
  assert.deepEqual(rows.map(r => r.id), ['rcp-0002', OATS, 'rcp-0004', 'rcp-0003'], 'newest update first; ties by name');
  assert.deepEqual([rows[0].created_at, rows[0].updated_at, rows[0].version], ['2026-11-01T08:00:00-07:00', '2026-11-17T08:00:00-08:00', 2]);
  assert.deepEqual(f.call(T('foods.search'), {scope: 'recipes'}).items.map(i => i.id), rows.map(r => r.id), 'the same order in search');
});

test('foods: archived recipes are listed only on request (seeded state)', () => {
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.recipes[0].status = 'archived';
  const f = fixture({seed});
  assert.deepEqual(f.call(T('recipes.list')).recipes, []);
  assert.equal(f.call(T('recipes.list'), {include_archived: true}).recipes[0].status, 'archived');
  refuses(f, () => f.call(T('entries.add'), {date: '2026-11-18', meal: 'breakfast', food_id: OATS, amount: 1, unit: 'serving'}), 'archived_food');
});
