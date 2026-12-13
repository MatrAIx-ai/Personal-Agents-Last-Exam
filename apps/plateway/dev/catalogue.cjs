'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { totals, lineTax } = require('../src/pricing.cjs');
const { appendNotice } = require('../src/notices.cjs');
const { ms } = require('../src/time.cjs');
const observed = require('../dataset/observed.cjs');

const root = path.join(__dirname, '..');
const MENUS = 'dataset/menus.json';
const FIXTURE = 'fixtures/minimal.json';
const PLACEHOLDER = 'No description on the menu.';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const HISTORY = /-h\d+$/;

const RESTAURANTS = {
  'r-1': { name: 'Basil Row', cuisines: ['thai'], delivery_fee_cents: 299, prep_minutes: 20, zones: [['z-1', 15], ['z-2', 25]] },
  'r-2': { name: 'Lantern Noodle House', cuisines: ['chinese', 'noodles'], delivery_fee_cents: 199, prep_minutes: 15, zones: [['z-1', 20], ['z-2', 15]] },
  'r-3': { name: 'Olive & Ember', cuisines: ['mediterranean'], delivery_fee_cents: 349, prep_minutes: 25, zones: [['z-1', 20]] },
  'r-4': { name: 'Masa Verde', cuisines: ['mexican'], delivery_fee_cents: 249, prep_minutes: 15, zones: [['z-1', 18], ['z-2', 22]] },
  'r-5': { name: 'Hearth & Crumb', cuisines: ['bakery', 'breakfast'], delivery_fee_cents: 199, prep_minutes: 10, zones: [['z-1', 12]] },
  'r-6': { name: 'Saffron Lane', cuisines: ['indian'], delivery_fee_cents: 299, prep_minutes: 25, zones: [['z-2', 20]] },
};

const none = { contains: [], may_contain: [] };
const has = (contains, may_contain = []) => ({ contains, may_contain });
const option = (id, name, delta = 0, allergens = none) => ({ id, name, price_delta_cents: delta, allergens });
const group = (id, name, required, min, max, options) => ({ id, name, required, min, max, options });
const spice = (g, a, b, c) => group(g, 'Spice level', true, 1, 1, [option(a, 'Mild'), option(b, 'Medium'), option(c, 'Hot')]);
const rice = (g, a, b) => group(g, 'Rice', true, 1, 1, [option(a, 'White rice'), option(b, 'Brown rice', 100)]);
const size = (g, a, b, large = 150) => group(g, 'Size', true, 1, 1, [option(a, 'Regular'), option(b, 'Large', large)]);

const REGULARS = {
  'mi-1': ['r-1', 'Wok Noodles', 'Pad Thai', has(['egg', 'peanuts', 'soybeans', 'fish']), [spice('og-1', 'op-1', 'op-2', 'op-3'),
    group('og-2', 'Add protein', false, 0, 2, [option('op-4', 'Shrimp', 300, has(['crustacean shellfish'])), option('op-5', 'Chicken', 200), option('op-6', 'Extra tofu', 150, has(['soybeans']))])]],
  'mi-2': ['r-1', 'Curries', 'Malaysian Curry', has(['fish']), [spice('og-3', 'op-7', 'op-8', 'op-9'),
    group('og-4', 'Protein', true, 1, 1, [option('op-10', 'Chicken'), option('op-11', 'Tofu', 0, has(['soybeans'])), option('op-12', 'Shrimp', 300, has(['crustacean shellfish']))])]],
  'mi-3': ['r-1', 'Soups', 'Tom Yum Soup', has(['fish']), []],
  'mi-4': ['r-1', 'Small Eats', 'Pan-fried Vegetable Dumplings', has(['wheat', 'soybeans', 'sesame']), []],
  'mi-5': ['r-1', 'Chia Puddings', 'Ube Coconut Chia Pudding', has([], ['wheat']), []],
  'mi-6': ['r-1', 'Drinks', 'Vietnamese Iced Coffee', has(['milk']), [size('og-5', 'op-13', 'op-14')]],
  'mi-37': ['r-1', 'Wok Noodles', 'Pad See Ew', has(['egg', 'soybeans', 'wheat']), [group('og-23', 'Protein', true, 1, 1, [option('op-54', 'Chicken'), option('op-55', 'Tofu', 0, has(['soybeans'])), option('op-56', 'Beef', 200)])]],
  'mi-38': ['r-1', 'Small Eats', 'Spiced Pepper Wings', none, []],
  'mi-7': ['r-2', 'Dim Sum', 'Szechuan Wonton W.shrimp&Pork', has(['wheat', 'crustacean shellfish', 'soybeans'], ['sesame']), [group('og-6', 'Spice level', true, 1, 1, [option('op-15', 'Mild'), option('op-16', 'Numbing hot')])]],
  'mi-8': ['r-2', 'Noodles Soup', 'Beef Stew Noodle Soup', has(['wheat', 'soybeans'], ['egg']), [group('og-7', 'Extras', false, 0, 2, [option('op-17', 'Extra beef', 400), option('op-18', 'Soft-boiled egg', 150, has(['egg']))])]],
  'mi-9': ['r-2', 'Dim Sum', 'Pork & Chive Dumpling', has(['wheat', 'soybeans'], ['sesame']), [group('og-8', 'Style', true, 1, 1, [option('op-19', 'Pan-fried'), option('op-20', 'Steamed')])]],
  'mi-10': ['r-2', 'Dim Sum', 'Scallion Pancake', has(['wheat'], ['sesame']), []],
  'mi-11': ['r-2', 'Poultry', 'Kung Po Chicken', has(['peanuts', 'soybeans', 'wheat']), [rice('og-9', 'op-21', 'op-22')]],
  'mi-12': ['r-2', 'Vegetarian', 'Sauteed Chinese Seasonal Vegetable With Fresh Garlic', has(['soybeans']), []],
  'mi-39': ['r-2', 'Noodles Soup', 'Wonton Noodle Soup', has(['wheat', 'egg', 'crustacean shellfish']), []],
  'mi-40': ['r-2', 'Vegetarian', 'Ma Po Tofu', has(['soybeans', 'wheat']), [rice('og-24', 'op-57', 'op-58')]],
  'mi-41': ['r-2', 'Dim Sum', 'Cucumber W.szechuan Spicy Sauce', has(['sesame', 'soybeans']), []],
  'mi-42': ['r-2', 'Soup', 'Vegetarian Hot And Sour Soup', has(['soybeans', 'wheat'], ['egg']), [group('og-25', 'Size', true, 1, 1, [option('op-59', 'Cup'), option('op-60', 'Bowl', 300)])]],
  'mi-13': ['r-3', 'Entrees.', 'House Platter', has(['milk', 'wheat'], ['sesame']), [group('og-10', 'Sauces', true, 1, 2, [option('op-23', 'Garlic sauce'), option('op-24', 'Tahini', 0, has(['sesame'])), option('op-25', 'Harissa')])]],
  'mi-14': ['r-3', 'Pitas/Bowls', 'Pita', has(['wheat'], ['sesame']), [group('og-11', 'Add-ons', false, 0, 2, [option('op-26', 'Feta', 150, has(['milk'])), option('op-27', 'Extra hummus', 100, has(['sesame']))])]],
  'mi-15': ['r-3', 'Entrees.', "I'll Have the Salmon.", has(['fish', 'milk', 'wheat']), []],
  'mi-16': ['r-3', 'Small Plates.', 'Hummus Dip', has(['sesame']), []],
  'mi-17': ['r-3', 'Pitas/Bowls', 'Classic Greek Salad', has(['milk']), [group('og-12', 'Add protein', false, 0, 1, [option('op-28', 'Grilled halloumi', 300, has(['milk'])), option('op-29', 'Grilled chicken', 350)])]],
  'mi-18': ['r-3', 'Bakery.', 'Baklava', has(['tree nuts', 'wheat', 'milk'], ['peanuts']), []],
  'mi-43': ['r-3', 'Small Plates.', 'Baba Ghanoush Dip', has(['sesame']), []],
  'mi-19': ['r-4', 'Tacos', 'Specialty Chicken Taco', none, [group('og-13', 'Salsa', true, 1, 1, [option('op-30', 'Salsa verde'), option('op-31', 'Salsa roja'), option('op-32', 'Habanero salsa')]),
    group('og-14', 'Extras', false, 0, 2, [option('op-33', 'Cotija', 100, has(['milk'])), option('op-34', 'Guacamole', 250)])]],
  'mi-20': ['r-4', 'Burritos', 'Regular Burrito', has(['wheat']), [group('og-15', 'Extras', false, 0, 3, [option('op-35', 'Sour cream', 100, has(['milk'])), option('op-36', 'Cheese', 100, has(['milk'])), option('op-37', 'Guacamole', 250)])]],
  'mi-21': ['r-4', 'Quesadillas', 'Cheese Quesadilla', has(['milk', 'wheat']), [group('og-29', 'Salsa', true, 1, 1, [option('op-68', 'Pico de gallo'), option('op-69', 'Salsa verde'), option('op-70', 'Salsa roja')]),
    group('og-30', 'Style', true, 1, 1, [option('op-71', 'Regular'), option('op-72', 'Super, with guacamole and sour cream', 300, has(['milk']))])]],
  'mi-22': ['r-4', 'Appetizers', 'Chips & Guacamole', has([], ['wheat', 'milk']), []],
  'mi-23': ['r-4', 'Appetizers', 'Elote', has(['milk', 'egg']), []],
  'mi-24': ['r-4', 'Drinks', 'Homemade Aguas Frescas', has([], ['tree nuts']), [size('og-16', 'op-38', 'op-39')]],
  'mi-44': ['r-4', 'Specialty Platters', 'Enchilada Platter', has(['milk']), [group('og-26', 'Sauce', true, 1, 1, [option('op-61', 'Red chile'), option('op-62', 'Green tomatillo')])]],
  'mi-45': ['r-4', 'Sides', 'Rice', none, []],
  'mi-46': ['r-4', 'Winter Specials Are Back!', 'Café de Olla -It’s Back!', none, [size('og-27', 'op-63', 'op-64')]],
  'mi-25': ['r-5', 'Pastries and Doughnuts', 'Butter Croissant', has(['wheat', 'milk', 'egg']), []],
  'mi-26': ['r-5', 'Sandwiches', 'Classic Egg Salad Sandwich', has(['egg', 'wheat'], ['milk']), [group('og-17', 'Add meat', false, 0, 1, [option('op-40', 'Bacon', 200), option('op-41', 'Smoked salmon', 350, has(['fish']))])]],
  'mi-27': ['r-5', 'Sandwiches', 'Fresh Mozzarella Sandwich', has(['milk', 'egg', 'wheat']), [group('og-18', 'Add-ons', false, 0, 2, [option('op-42', 'Sliced egg', 200, has(['egg'])), option('op-43', 'Extra mozzarella', 150, has(['milk']))])]],
  'mi-28': ['r-5', 'Pastries and Doughnuts', 'Pistachio Croissant', has(['wheat', 'milk', 'egg', 'tree nuts']), []],
  'mi-29': ['r-5', 'Desserts and Puddings', 'Berry Chia Pudding', has([], ['tree nuts', 'milk']), []],
  'mi-30': ['r-5', 'Drinks', 'Lemonade (in-house-made)', none, [group('og-19', 'Ice', true, 1, 1, [option('op-44', 'Regular ice'), option('op-45', 'Light ice'), option('op-46', 'No ice')])]],
  'mi-31': ['r-6', 'Chicken', 'Butter Chicken', has(['milk'], ['tree nuts']), [spice('og-20', 'op-47', 'op-48', 'op-49')]],
  'mi-32': ['r-6', 'Vegan', 'Chole Punjabi', none, [spice('og-21', 'op-50', 'op-51', 'op-52')]],
  'mi-33': ['r-6', 'Indian Breads', 'Garlic Naan', has(['wheat', 'milk']), []],
  'mi-34': ['r-6', 'Veg Starters', 'Samosa', has(['wheat'], ['peanuts']), []],
  'mi-35': ['r-6', 'Rice and Biryani', 'Lamb Biryani', has(['milk'], ['tree nuts']), [group('og-22', 'Raita', false, 0, 1, [option('op-53', 'Extra raita', 150, has(['milk']))])]],
  'mi-36': ['r-6', 'Lassi', 'Mango Lassi', has(['milk']), []],
  'mi-47': ['r-6', 'Vegetarian', 'Saag Paneer', has(['milk']), [spice('og-28', 'op-65', 'op-66', 'op-67')]],
  'mi-48': ['r-6', 'Veg Starters', 'Onion Pakora', has([], ['wheat']), []],
};
const SOLD_OUT = new Set(['mi-12']);
const NON_FOOD = new Set(['Gifts', 'Birthday Extras']);
const RULES = [
  ['milk', /\b(milk|milky|cheese|cheesy|cheesecake|paneer|chena|cream|creamy|creme|crème|butter|buttery|buttercream|yogurt|ghee|feta|mozzarella|halloumi|kefalotiri|tzatziki|lassi|raita|kheer|rabri|malai|kulfi|custard|ice cream|froyo|soft serve|mascarpone|ricotta|cotija|queso|oaxaca|condensed|whipped|dahi|chocolate|ganache|caramel|tres leches|flan|pudding|mousse|cannoli|eclair|bomboloni|danish|croissant|cake|cupcakes?|brownies?|blondie|cookies?|macarons?|donut|doughnut|muffin|tiramisu|gulab jamun|rasmalai|ras malai|barfi|peda|kala kand|halwa|naan|kulcha|makhni|korma|tikka masala|shake|cold coffee|chai)\b/i],
  ['egg', /\b(eggs?|mayo|mayonnaise|custard|meringue|aioli|cheesecake|cake|cupcakes?|cookies?|brownies?|blondie|muffin|donut|doughnut|croissant|eclair|cream puff|macarons?|tiramisu|flan|bomboloni|madeleines|biscotti|cannoli|swiss roll|napoleon|pound cake|danish)\b/i],
  ['wheat', /\b(wheat|flour|bread|breaded|breadcrumbs?|panko|batter|tempura|cheesecake|naan|roti|roomali|kulcha|paratha|poori|puri|bhatura|pav|pita|noodles?|lo mein|udon|ramen|e-fu|dumplings?|wontons?|buns?|pancakes?|spring rolls?|samosas?|pastry|pastries|croissant|cake|cupcakes?|cookies?|brownies?|blondie|pie|tart|donut|doughnut|muffin|biscotti|biscuits|danish|semolina|suji|cinnamon rolls?|ladyfingers?|egg rolls?|cannoli|eclair|napoleon|phyllo|baklava|spanakopita|burrito|quesadilla|flautas|sandwich|croutons|soy sauce|orzo|battered|churros?|kataifi|kadaifi|madeleines|swiss roll|malpua|chaat|papri|sev|bhel|hakka|manchurian|wafers?|tostada|nachos|crispy fried|fried bun|fritters|gyro|souvlaki|tenders|croquettes)\b/i],
  ['soybeans', /\b(soy|soya|tofu|bean curd|edamame|miso|black bean sauce|bean sauce|bean paste|hoisin|oyster sauce|teriyaki)\b/i],
  ['peanuts', /\b(peanuts?|satay)\b/i],
  ['tree nuts', /\b(almonds?|cashews?|kaju|walnuts?|pistachios?|pecans?|hazelnuts?|macadamia|praline|badam|nuts?|navaratan|macarons?)\b/i],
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

function restaurantsOf(menus) {
  return menus.restaurants.map(seen => {
    const r = RESTAURANTS[seen.restaurant_id];
    return {
      id: seen.restaurant_id, name: r.name, cuisines: r.cuisines, delivery_fee_cents: r.delivery_fee_cents, prep_minutes: r.prep_minutes,
      zones: r.zones.map(([zone_id, travel_minutes]) => ({ zone_id, travel_minutes })), hours: Object.fromEntries(DAYS.map(day => [day, seen.order_hours[day]])),
      paused: false, pause_reason: null, rating: seen.rating || null,
    };
  });
}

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

function dishesOf(menus) {
  const regular = regularIndex(menus);
  const texts = windowTexts(menus);
  let next = Object.keys(REGULARS).length;
  const current = menus.dishes.map((seen, index) => {
    const id = regular.get(index) || 'mi-' + (++next);
    const r = REGULARS[id];
    return {
      id, restaurant_id: seen.restaurant_id, name: seen.name, section: seen.section, description: seen.description || PLACEHOLDER, price_cents: seen.price_cents,
      listed: true, available: !SOLD_OUT.has(id) && priced(texts[index], id), allergens: r ? r[3] : ruledOver(texts[index]), option_groups: r ? structuredClone(r[4]) : [],
    };
  });
  const gone = observed.withdrawn(menus).list.map((seen, index) => ({
    id: 'mi-' + (next + index + 1), restaurant_id: seen.restaurant_id, name: seen.name, section: seen.section, description: seen.description || PLACEHOLDER, price_cents: seen.price_cents,
    listed: false, available: priced(texts[menus.dishes.length + index], seen.name), allergens: ruledOver(texts[menus.dishes.length + index]), option_groups: [],
  }));
  return [...current, ...gone];
}

const AUTHORED_LINES = { 'ol-14': 'mi-25', 'ol-16': 'mi-21', 'ol-23': 'mi-23', 'ol-24': 'mi-19' };
const AUTHORED_OPTIONS = { 'ol-16': ['op-69', 'op-72'], 'ol-23': [], 'ol-24': ['op-31'] };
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
    for (const line of order.lines) {
      if (AUTHORED_LINES[line.id]) line.item_id = AUTHORED_LINES[line.id];
      if (AUTHORED_OPTIONS[line.id]) line.options = AUTHORED_OPTIONS[line.id].map(id => ({ id }));
      const dish = dishes.get(line.item_id);
      const options = dish.option_groups.flatMap(g => g.options);
      line.name = dish.name;
      line.options = line.options.map(({ id }) => { const o = options.find(x => x.id === id); if (!o) throw Error(order.id + ' ' + line.id + ': option ' + id + ' is not on ' + dish.id + '.'); return { id, name: o.name, price_delta_cents: o.price_delta_cents }; });
      line.unit_price_cents = priceAt(dish, order.placed_at) + line.options.reduce((s, o) => s + o.price_delta_cents, 0);
      line.subtotal_cents = line.unit_price_cents * line.quantity;
      line.tax_cents = lineTax(line.subtotal_cents);
    }
    const t = totals(order.lines, order.fees.delivery_cents, order.tip_cents, order.placed_at);
    Object.assign(order, { subtotal_cents: t.subtotal_cents, tax_cents: t.tax_cents, total_cents: t.total_cents });
    Object.assign(order.fees, { service_cents: t.service_cents, small_order_cents: t.small_order_cents });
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
  for (const notice of seed.notices.filter(n => !HISTORY.test(n.id) && n.kind === 'notice.order_placed')) {
    const scratch = { ...structuredClone(seed), notices: [] };
    notice.body = appendNotice(scratch, notice.kind, scratch.orders.find(o => o.id === notice.order_id), notice.at).body;
  }
  return seed;
}

function build(current, menus) {
  const seed = structuredClone(current);
  seed.restaurants = restaurantsOf(menus);
  seed.dishes = dishesOf(menus);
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
  const g = priceGroups(menus), unpriced = g.free + g.not_shown, invented = require('../dataset/generate.cjs').SYNTHETIC_PRICE_CHANGES, changed = new Set(invented.map(([, id]) => id)).size;
  return 'Its menus and prices were observed on real store pages and on archived copies of them, with four exceptions: ' + dishesWord(unpriced) + ' had no printed price, '
    + dishesWord(g.derived) + ' were priced at some point only in a two-for offer, ' + dishesWord(g.pickup) + ' only with Pickup chosen, and ' + dishesWord(changed) + ' have invented prices for part of the time (' + word(invented.length) + ' changes). Other prices before a store’s first page are carried back from it.';
}

const APP_JS = 'gui/src/app.js';
const NOTE_LINE = /^const PRICE_NOTE='[^'\n]*';$/gm;
function withNote(appJs, menus) {
  const found = appJs.match(NOTE_LINE) || [];
  if (found.length !== 1) throw Error(APP_JS + ' has ' + found.length + ' PRICE_NOTE lines, not one.');
  return appJs.replace(NOTE_LINE, () => "const PRICE_NOTE='" + priceNote(menus) + "';");
}

const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const pick = seed => JSON.stringify([seed.restaurants, seed.dishes, seed.orders.filter(o => !HISTORY.test(o.id)), seed.notices.filter(n => !HISTORY.test(n.id))]);

function main() {
  const current = read(FIXTURE), menus = read(MENUS);
  const built = build(current, menus);
  const appJs = fs.readFileSync(path.join(root, APP_JS), 'utf8'), noted = withNote(appJs, menus);
  if (process.argv.includes('--check')) {
    const same = pick(built) === pick(current);
    console.log(same ? 'catalogue is up to date: ' + built.restaurants.length + ' restaurants, ' + built.dishes.length + ' dishes' : 'the fixture catalogue differs from dev/catalogue.cjs over dataset/menus.json');
    if (noted !== appJs) console.log('the price note in ' + APP_JS + ' differs from the one dataset/menus.json gives');
    process.exitCode = same && noted === appJs ? 0 : 1;
    return;
  }
  fs.writeFileSync(path.join(root, FIXTURE), JSON.stringify(built, null, 2) + '\n');
  if (noted !== appJs) fs.writeFileSync(path.join(root, APP_JS), noted);
  console.log(JSON.stringify({ restaurants: built.restaurants.length, dishes: built.dishes.length }));
}

module.exports = { priceGroups, priceNote, withNote, build, restaurantsOf, dishesOf, ruled, ruledOver, windowTexts, REGULARS, RESTAURANTS, PLACEHOLDER, SOLD_OUT, NON_FOOD, MENUS };
if (require.main === module) main();
