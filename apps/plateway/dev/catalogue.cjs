'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { totals, taxOn } = require('../src/pricing.cjs');
const { dishRecord, restaurantRecord, zoneOf, groupsOf, deliveryFee } = require('../src/catalog.cjs');
const { appendNotice } = require('../src/notices.cjs');
const observed = require('../dataset/observed.cjs');
const { seedText } = require('../dataset/lib.cjs');

const root = path.join(__dirname, '..');
const MENUS = 'dataset/menus.json';
const PLACES = 'dataset/restaurants.json';
const CHOICES = 'dataset/options.json';
const FIXTURE = 'fixtures/minimal.json';
const HISTORY = /-h\d+$/;

const none = { contains: [], may_contain: [] };
const has = (contains, may_contain = []) => ({ contains, may_contain });
const REGULARS = {
  'mi-1': ['r-1', 'Wok Noodles', 'Pad Thai', has(['egg', 'peanuts', 'soybeans', 'fish'])],
  'mi-2': ['r-1', 'Curries', 'Malaysian Curry', has(['fish'])],
  'mi-3': ['r-1', 'Soups', 'Tom Yum Soup', has(['fish'])],
  'mi-4': ['r-1', 'Small Eats', 'Pan-fried Vegetable Dumplings', has(['wheat', 'soybeans', 'sesame'])],
  'mi-5': ['r-1', 'Chia Puddings', 'Ube Coconut Chia Pudding', has([], ['wheat'])],
  'mi-6': ['r-1', 'Drinks', 'Vietnamese Iced Coffee', has(['milk'])],
  'mi-37': ['r-1', 'Wok Noodles', 'Pad See Ew', has(['egg', 'soybeans', 'wheat'])],
  'mi-38': ['r-1', 'Small Eats', 'Spiced Pepper Wings', none],
  'mi-7': ['r-2', 'Dim Sum', 'Szechuan Wonton W.shrimp&Pork', has(['wheat', 'crustacean shellfish', 'soybeans'], ['sesame'])],
  'mi-8': ['r-2', 'Noodles Soup', 'Beef Stew Noodle Soup', has(['wheat', 'soybeans'], ['egg'])],
  'mi-9': ['r-2', 'Dim Sum', 'Pork & Chive Dumpling', has(['wheat', 'soybeans'], ['sesame'])],
  'mi-10': ['r-2', 'Dim Sum', 'Scallion Pancake', has(['wheat'], ['sesame'])],
  'mi-11': ['r-2', 'Poultry', 'Kung Po Chicken', has(['peanuts', 'soybeans', 'wheat'])],
  'mi-12': ['r-2', 'Vegetarian', 'Sauteed Chinese Seasonal Vegetable With Fresh Garlic', has(['soybeans'])],
  'mi-39': ['r-2', 'Noodles Soup', 'Wonton Noodle Soup', has(['wheat', 'egg', 'crustacean shellfish'])],
  'mi-40': ['r-2', 'Vegetarian', 'Ma Po Tofu', has(['soybeans', 'wheat'])],
  'mi-41': ['r-2', 'Dim Sum', 'Cucumber W.szechuan Spicy Sauce', has(['sesame', 'soybeans'])],
  'mi-42': ['r-2', 'Soup', 'Vegetarian Hot And Sour Soup', has(['soybeans', 'wheat'], ['egg'])],
  'mi-13': ['r-3', 'Entrees.', 'TGP Platter', has(['milk', 'wheat'], ['sesame'])],
  'mi-14': ['r-3', 'Pitas/Bowls', 'Pita', has(['wheat'], ['sesame'])],
  'mi-15': ['r-3', 'Entrees.', "I'll Have the Salmon.", has(['fish', 'milk', 'wheat'])],
  'mi-16': ['r-3', 'Small Plates.', 'Hummus Dip', has(['sesame'])],
  'mi-17': ['r-3', 'Pitas/Bowls', 'Classic Greek Salad', has(['milk'])],
  'mi-18': ['r-3', 'Bakery.', 'Baklava', has(['tree nuts', 'wheat', 'milk'], ['peanuts'])],
  'mi-43': ['r-3', 'Small Plates.', 'Baba Ghanoush Dip', has(['sesame'])],
  'mi-19': ['r-4', 'Tacos', 'Specialty Chicken Taco', none],
  'mi-20': ['r-4', 'Burritos', 'Regular Burrito', has(['wheat'])],
  'mi-21': ['r-4', 'Quesadillas', 'Cheese Quesadilla', has(['milk', 'wheat'])],
  'mi-22': ['r-4', 'Appetizers', 'Chips & Guacamole', has([], ['wheat', 'milk'])],
  'mi-23': ['r-4', 'Appetizers', 'Elote', has(['milk', 'egg'])],
  'mi-24': ['r-4', 'Drinks', 'Homemade Aguas Frescas', has([], ['tree nuts'])],
  'mi-44': ['r-4', 'Specialty Platters', 'Enchilada Platter', has(['milk'])],
  'mi-45': ['r-4', 'Sides', 'Rice', none],
  'mi-46': ['r-4', 'Winter Specials Are Back!', 'Café de Olla -It’s Back!', none],
  'mi-25': ['r-5', 'Pastries and Doughnuts', 'Butter Croissant', has(['wheat', 'milk', 'egg'])],
  'mi-26': ['r-5', 'Sandwiches', 'Classic Egg Salad Sandwich', has(['egg', 'wheat'], ['milk'])],
  'mi-27': ['r-5', 'Sandwiches', 'Fresh Mozzarella Sandwich', has(['milk', 'egg', 'wheat'])],
  'mi-28': ['r-5', 'Pastries and Doughnuts', 'Pistachio Croissant', has(['wheat', 'milk', 'egg', 'tree nuts'])],
  'mi-29': ['r-5', 'Desserts and Puddings', 'Berry Chia Pudding', has([], ['tree nuts', 'milk'])],
  'mi-30': ['r-5', 'Drinks', 'Lemonade (in-house-made)', none],
  'mi-31': ['r-6', 'Chicken', 'Malai Marke Butter Chicken', has(['milk'], ['tree nuts'])],
  'mi-32': ['r-6', 'Vegan', 'Chole Punjabi', none],
  'mi-33': ['r-6', 'Indian Breads', 'Garlic Naan', has(['wheat', 'milk'])],
  'mi-34': ['r-6', 'Veg Starters', 'Samosa', has(['wheat'], ['peanuts'])],
  'mi-35': ['r-6', 'Rice and Biryani', 'Lamb Biryani', has(['milk'], ['tree nuts'])],
  'mi-36': ['r-6', 'Lassi', 'Mango Lassi', has(['milk'])],
  'mi-47': ['r-6', 'Vegetarian', 'Saag Paneer', has(['milk'])],
  'mi-48': ['r-6', 'Veg Starters', 'Onion Pakora', has([], ['wheat'])],
};
const SOLD_OUT = new Set(['mi-12']);
const RETIRED = new Set(['mi-1004']);
const ADDED = [['r-6', 'Non Alcoholic Beverage - Soda (Assorted)', 'Coca-Cola']];
const NON_FOOD = new Set(['NYBD Gifts', 'Birthday Extras']);
const RULES = [
  ['milk', /\b(nutella|ferrero rocher|milk|milky|cheese|cheesy|cheesecake|paneer|chena|cream|creamy|creme|crème|butter|buttery|buttercream|yogurt|ghee|feta|mozzarella|halloumi|kefalotiri|tzatziki|lassi|raita|kheer|rabri|malai|kulfi|custard|ice cream|froyo|soft serve|mascarpone|ricotta|cotija|queso|oaxaca|condensed|whipped|dahi|chocolate|ganache|caramel|tres leches|flan|pudding|mousse|cannoli|eclair|bomboloni|danish|croissant|cake|cupcakes?|brownies?|blondie|cookies?|macarons?|donut|doughnut|muffin|tiramisu|gulab jamun|rasmalai|ras malai|barfi|peda|kala kand|halwa|naan|kulcha|makhni|korma|tikka masala|shake|cold coffee|chai)\b/i],
  ['egg', /\b(eggs?|mayo|mayonnaise|custard|meringue|aioli|cheesecake|cake|cupcakes?|cookies?|brownies?|blondie|muffin|donut|doughnut|croissant|eclair|cream puff|macarons?|tiramisu|flan|bomboloni|madeleines|biscotti|cannoli|swiss roll|napoleon|pound cake|danish)\b/i],
  ['wheat', /\b(ferrero rocher|biscotello|wheat|flour|bread|breaded|breadcrumbs?|panko|batter|tempura|cheesecake|naan|roti|roomali|kulcha|paratha|poori|puri|bhatura|pav|pita|noodles?|lo mein|udon|ramen|e-fu|dumplings?|wontons?|buns?|pancakes?|spring rolls?|samosas?|pastry|pastries|croissant|cake|cupcakes?|cookies?|brownies?|blondie|pie|tart|donut|doughnut|muffin|biscotti|biscuits|danish|semolina|suji|cinnamon rolls?|ladyfingers?|egg rolls?|cannoli|eclair|napoleon|phyllo|baklava|spanakopita|burrito|quesadilla|flautas|sandwich|croutons|soy sauce|orzo|battered|churros?|kataifi|kadaifi|madeleines|swiss roll|malpua|chaat|papri|sev|bhel|hakka|manchurian|wafers?|tostada|nachos|crispy fried|fried bun|fritters|gyro|souvlaki|tenders|croquettes)\b/i],
  ['soybeans', /\b(soy|soya|tofu|bean curd|edamame|miso|black bean sauce|bean sauce|bean paste|hoisin|oyster sauce|teriyaki)\b/i],
  ['peanuts', /\b(peanuts?|satay)\b/i],
  ['tree nuts', /\b(nutella|ferrero rocher|almonds?|cashews?|kaju|walnuts?|pistachios?|pecans?|hazelnuts?|macadamia|praline|badam|nuts?|navaratan|macarons?)\b/i],
  ['fish', /\b(fish|salmon|tuna|anchov(?:y|ies)|catfish|seabass|sea bass|flounder|bass|roe|eels?|ell|fish maw)\b/i],
  ['crustacean shellfish', /\b(shrimps?|prawns?|crab|crabmeat|lobster|jhinga|scampi|seafood|shellfish)\b/i],
  ['sesame', /\b(sesame|tahini|hummus|baba ghanoush)\b/i],
];
const GLUED_WITH = /([A-Za-z])w\.(?=[A-Za-z\s]|$)/g;
const VEGAN = /\bvegan\b/i;
const FROM_ANIMALS = ['milk', 'egg', 'fish', 'crustacean shellfish'];
const GLUTEN_FREE = /\bgluten[- ]free\b(?!\s*\(?\s*(?:if|when|with|without|upon|on request|request|ask|available|option))/i;
const COATING = /\b(breaded|breadcrumbs?|panko|batter|battered|tempura)\b/gi;
const NOT_ALLERGEN = /\b(nut-free|lobster tail|rice noodles?|rice noodle sheets|vermicelli|mei fun|chow fun|corn tortillas?|peanut-free)\b/gi;
const PLANT_DAIRY = /\b(coconut|almond|cashew|oat|soya?|rice|hemp|macadamia|pistachio)([- ])(milk|cream|creamer|yogurt|yoghurt)\b/gi;
const OTHER_FLOUR = /\b(gram|chickpea|besan|rice|corn|almond|coconut|tapioca|potato|lentil)([- ])flour\b/gi;
const namesOtherFlour = text => text.search(OTHER_FLOUR) >= 0;

function ruled(dish) {
  if (NON_FOOD.has(dish.section)) return { contains: [], may_contain: [] };
  const words = dish.name + ' ' + (dish.description || ''), vegan = VEGAN.test(dish.section || '') || VEGAN.test(words);
  const text = (namesOtherFlour(words) ? words.replace(COATING, ' ') : words).replace(NOT_ALLERGEN, ' ').replace(PLANT_DAIRY, '$1').replace(OTHER_FLOUR, '$1');
  const texts = [text, text.replace(GLUED_WITH, '$1 w. ')];
  const drawn = (name, re) => texts.some(one => re.test(one));
  const contains = RULES.filter(([name, re]) => drawn(name, re) && !(name === 'wheat' && GLUTEN_FREE.test(text)) && !(vegan && FROM_ANIMALS.includes(name))).map(([name]) => name);
  return { contains, may_contain: [] };
}

const restaurantsOf = places => places.restaurants.map(restaurantRecord);
const zonesOf = (places, own) => [...places.zones, ...own.filter(z => !places.zones.some(p => p.id === z.id))];

function regularIndex(menus) {
  const at = new Map();
  for (const [id, [rid, section, name]] of Object.entries(REGULARS)) {
    const index = menus.dishes.findIndex(d => d.restaurant_id === rid && d.section === section && d.name === name);
    if (index < 0) throw Error('The regular dish ' + id + ' (' + name + ') is not on the observed menu.');
    if (at.has(index)) throw Error('Two regular dishes point at ' + name + '.');
    at.set(index, id);
  }
  return at;
}

function windowTexts(menus) {
  const extra = observed.withdrawn(menus), count = menus.dishes.length;
  const text = row => ({ name: row.name, description: row.description, section: row.section, price: observed.priceClass(row) });
  const lists = menus.dishes.map(d => [text(d)]);
  for (let i = 0; i < extra.list.length; i++) lists.push([]);
  for (const snapshot of menus.earlier || []) {
    const keys = observed.rowKeys(snapshot);
    snapshot.rows.forEach((row, i) => {
      const slot = row.december.length ? row.december[0] : count + extra.at.get(keys[i]);
      lists[slot].push(text(row));
    });
  }
  return lists;
}

function ruledOver(list) {
  const contains = [];
  for (const one of list) for (const a of ruled(one).contains) if (!contains.includes(a)) contains.push(a);
  return { contains, may_contain: [] };
}

function priced(list, label) {
  const unsold = list.filter(row => row.price === 'not_shown').length;
  if (unsold && unsold !== list.length) throw Error(label + ': one observation gives this dish a price and another does not, so the App needs a dated change of its availability.');
  return unsold === 0;
}

function choicesOf(choices) {
  const groups = new Map();
  for (const { dish_id, name, option_groups } of choices.groups) {
    groups.set(dish_id, { name, option_groups: option_groups.map(g => ({ ...g, options: g.options.map(o => ({ ...o, allergens: ruled({ name: o.name }) })) })) });
  }
  return groups;
}

function withdrawnIds(list, last) {
  const added = seen => ADDED.some(([restaurant, section, name]) => seen.restaurant_id === restaurant && seen.section === section && seen.name === name);
  const ids = new Map();
  let number = last;
  for (const seen of [...list.filter(one => !added(one)), ...list.filter(added)]) {
    do number += 1; while (RETIRED.has('mi-' + number));
    ids.set(seen, 'mi-' + number);
  }
  if (list.filter(added).length !== ADDED.length) throw Error('A dish that dev/catalogue.cjs numbers last is not in the earlier copies.');
  return ids;
}

function dishesOf(menus, choices) {
  const regular = regularIndex(menus), groups = choicesOf(choices);
  const texts = windowTexts(menus);
  let next = Object.keys(REGULARS).length;
  const current = menus.dishes.map((seen, index) => {
    const id = regular.get(index) || 'mi-' + (++next);
    const r = REGULARS[id], offered = groups.get(id);
    if (offered && offered.name !== seen.name) throw Error(CHOICES + ' gives ' + id + ' the choices of ' + offered.name + ', the menu calls it ' + seen.name + '.');
    groups.delete(id);
    return dishRecord({
      id, restaurant_id: seen.restaurant_id, name: seen.name, section: seen.section, description: seen.description, price_cents: seen.price_cents, price_with_plus: observed.shownWithPlus(seen),
      available: !SOLD_OUT.has(id) && priced(texts[index], id), allergens: r ? r[3] : ruledOver(texts[index]), option_groups: offered ? offered.option_groups : [],
    });
  });
  if (groups.size) throw Error(CHOICES + ' has choices for dishes that are not on the menus: ' + [...groups.keys()].join(', '));
  const earlier = observed.withdrawn(menus).list, ids = withdrawnIds(earlier, next);
  const gone = earlier.map((seen, index) => dishRecord({
    id: ids.get(seen), restaurant_id: seen.restaurant_id, name: seen.name, section: seen.section, description: seen.description, price_cents: seen.price_cents, price_with_plus: observed.shownWithPlus(seen),
    listed: false, available: priced(texts[menus.dishes.length + index], seen.name), allergens: ruledOver(texts[menus.dishes.length + index]),
  }));
  return [...current, ...gone];
}

const AUTHORED_LINES = { 'ol-14': 'mi-25', 'ol-16': 'mi-21', 'ol-23': 'mi-23', 'ol-24': 'mi-19' };
const AUTHORED_OPTIONS = { 'ol-16': ['op-322'], 'ol-17': ['op-358'], 'ol-21': ['op-283'] };
const AUTHORED_RATINGS = {
  'o-1': 'The pad thai had plenty of crushed peanuts, and the iced coffees were a treat with dinner.',
  'o-3': 'The dumplings were excellent; the wontons were a little oily.',
};

function priceAt(dish, iso) {
  const { PRICE_CHANGES } = require('../dataset/generate.cjs');
  const changes = PRICE_CHANGES.filter(c => c[1] === dish.id);
  let price = changes.length ? changes[0][2] : dish.price_cents;
  for (const [date, , , after] of changes) if (date + 'T06:00:00' <= iso.slice(0, 19)) price = after;
  return price;
}

function reprice(seed) {
  const dishes = new Map(seed.dishes.map(d => [d.id, d]));
  for (const order of seed.orders.filter(o => !HISTORY.test(o.id))) {
    const zone = zoneOf(seed, seed.addresses.find(a => a.id === order.address_id));
    for (const line of order.lines) {
      if (AUTHORED_LINES[line.id]) line.item_id = AUTHORED_LINES[line.id];
      const dish = dishes.get(line.item_id);
      const options = groupsOf(dish).flatMap(g => g.options);
      line.name = dish.name;
      line.options = (AUTHORED_OPTIONS[line.id] || []).map(id => { const o = options.find(x => x.id === id); if (!o) throw Error(order.id + ' ' + line.id + ': option ' + id + ' is not on ' + dish.id + '.'); return { id, name: o.name, price_delta_cents: o.price_delta_cents }; });
      line.unit_price_cents = priceAt(dish, order.placed_at) + line.options.reduce((s, o) => s + o.price_delta_cents, 0);
      line.subtotal_cents = line.unit_price_cents * line.quantity;
      line.tax_cents = taxOn(line.subtotal_cents, zone.tax_percent);
    }
    const t = totals(order.lines, deliveryFee(seed.restaurants.find(r => r.id === order.restaurant_id)), order.tip_cents, order.placed_at, zone);
    Object.assign(order, { subtotal_cents: t.subtotal_cents, tax_cents: t.tax_cents, total_cents: t.total_cents });
    order.fees = { delivery_cents: t.delivery_cents, service_cents: t.service_cents };
    order.charge.amount_cents = t.total_cents;
    let refunded = 0;
    for (const refund of order.refunds) {
      const line = order.lines.find(l => l.id === refund.line_id);
      refund.amount_cents = line ? Math.min(line.subtotal_cents + line.tax_cents, order.charge.amount_cents - refunded) : order.charge.amount_cents - refunded;
      refunded += refund.amount_cents;
    }
    if (order.cancellation) {
      const own = order.refunds.find(r => r.reason === 'cancelled');
      Object.assign(order.cancellation, { refunded_cents: own ? own.amount_cents : 0, kept_cents: order.charge.amount_cents - refunded });
    }
    if (AUTHORED_RATINGS[order.id]) order.rating.text = AUTHORED_RATINGS[order.id];
  }
  for (const notice of seed.notices.filter(n => !HISTORY.test(n.id))) {
    const scratch = { ...structuredClone(seed), notices: [] };
    notice.body = appendNotice(scratch, notice.kind, scratch.orders.find(o => o.id === notice.order_id), notice.at).body;
  }
  return seed;
}

function build(current, { menus, places, choices }) {
  const seed = structuredClone(current);
  seed.zones = zonesOf(places, current.zones);
  seed.restaurants = restaurantsOf(places);
  seed.dishes = dishesOf(menus, choices);
  return reprice(seed);
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = n => WORDS[n] || String(n);
const dishesWord = n => word(n) + (n === 1 ? ' dish' : ' dishes');

function priceGroups(menus) {
  const texts = windowTexts(menus), count = menus.dishes.length;
  const has = (index, kind) => texts[index].some(row => row.price === kind);
  const all = texts.map((_, index) => index), free = all.filter(i => has(i, 'free')), unsold = all.filter(i => has(i, 'not_shown')), derived = all.filter(i => has(i, 'derived')), pickup = all.filter(i => has(i, 'pickup'));
  const onPage = derived.filter(i => i < count && texts[i][0].price === 'derived');
  return { free: free.length, not_shown: unsold.length, derived: derived.length, derived_on_page: onPage.length, derived_in_copies: derived.length - onPage.length, pickup: pickup.length };
}

function priceNote(menus) {
  const g = priceGroups(menus), unpriced = g.free + g.not_shown;
  return 'Six restaurants have their whole menu, at the prices of their own store pages, with three exceptions: ' + dishesWord(unpriced) + ' had no printed price, '
    + dishesWord(g.derived) + ' were priced at some point only in a two-for offer, and ' + dishesWord(g.pickup) + ' only with Pickup chosen. Prices before a store’s first page are carried back from it. Every other restaurant has up to four dishes from its DoorDash card or from the top of its DoorDash page, at the prices printed there.';
}

const APP_JS = 'gui/src/app.js';
const NOTE_LINE = /^const PRICE_NOTE='[^'\n]*';$/gm;
function withNote(appJs, menus) {
  const found = appJs.match(NOTE_LINE) || [];
  if (found.length !== 1) throw Error(APP_JS + ' has ' + found.length + ' PRICE_NOTE lines, not one.');
  return appJs.replace(NOTE_LINE, () => "const PRICE_NOTE='" + priceNote(menus) + "';");
}

const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const inputs = () => ({ menus: read(MENUS), places: read(PLACES), choices: read(CHOICES) });
const pick = seed => JSON.stringify([seed.zones, seed.restaurants, seed.dishes, seed.orders.filter(o => !HISTORY.test(o.id)), seed.notices.filter(n => !HISTORY.test(n.id))]);

function main() {
  const current = read(FIXTURE), from = inputs(), { menus } = from;
  const built = build(current, from);
  const appJs = fs.readFileSync(path.join(root, APP_JS), 'utf8'), noted = withNote(appJs, menus);
  if (process.argv.includes('--check')) {
    const same = pick(built) === pick(current);
    console.log(same ? 'catalogue is up to date: ' + built.restaurants.length + ' restaurants, ' + built.dishes.length + ' dishes' : 'the fixture catalogue differs from dev/catalogue.cjs over ' + [MENUS, PLACES, CHOICES].join(', '));
    if (noted !== appJs) console.log('the price note in ' + APP_JS + ' differs from the one dataset/menus.json gives');
    process.exitCode = same && noted === appJs ? 0 : 1;
    return;
  }
  fs.writeFileSync(path.join(root, FIXTURE), seedText(built));
  if (noted !== appJs) fs.writeFileSync(path.join(root, APP_JS), noted);
  console.log(JSON.stringify({ restaurants: built.restaurants.length, dishes: built.dishes.length }));
}

module.exports = { priceGroups, priceNote, withNote, build, inputs, restaurantsOf, choicesOf, dishesOf, ruled, ruledOver, windowTexts, REGULARS, SOLD_OUT, NON_FOOD, MENUS, PLACES, CHOICES };
if (require.main === module) main();
