'use strict';
// The hand-written decisive records (DESIGN §11), shared by scripts/minimal-fixture.cjs and the dataset generator.
// catalog(), company(), schedules() and people() are plain records. build() replays Nov 9 - Dec 2, 2026 through the App's own
// engines (settle, autopilot, notices) and asserts every proposal §4 number it fixes, so the records cannot drift from the rules.
// All records are synthetic; ingredient fdc_id and kcal are null here (the dataset's ingredient table carries the real ones).
const c = require('../src/common.cjs');
const settle = require('../src/settle.cjs');
const autopilot = require('../src/autopilot.cjs');
const cal = require('../src/calendar.cjs');
const notices = require('../src/notices.cjs');

const CLOCK = '2026-12-02T09:00:00-06:00';
const SINCE = '2024-12-30';
const I = (slug, name, contains = [], flags = [], may = []) => ({ingredient_id:'ing-' + slug, name, fdc_id:null, kcal_per_100g:null, contains, may_contain:may, flags});
const INGREDIENTS = [
  I('farro', 'Farro', ['wheat'], ['gluten']), I('quinoa', 'Quinoa'), I('kale', 'Kale'), I('sweet-potato', 'Roasted sweet potato'), I('chickpeas', 'Chickpeas'),
  I('cucumber', 'Cucumber'), I('ginger', 'Ginger'), I('rice-vinegar', 'Rice vinegar'), I('lemon-juice', 'Lemon juice'), I('garlic', 'Garlic'), I('olive-oil', 'Olive oil'),
  I('onion', 'Onion'), I('tomato', 'Tomato'), I('spinach', 'Spinach'), I('basmati-rice', 'Basmati rice'), I('lentils', 'Lentils'), I('mango', 'Mango'),
  I('sugar', 'Sugar'), I('parsley', 'Parsley'), I('pickled-turnip', 'Pickled turnip'), I('romaine', 'Romaine lettuce'), I('rice-noodles', 'Rice noodles'),
  I('lemongrass', 'Lemongrass'), I('mint', 'Mint'), I('bean-sprouts', 'Bean sprouts'), I('lime-juice', 'Lime juice'), I('carrots', 'Carrots'),
  I('jasmine-rice', 'Jasmine rice'), I('watercress', 'Watercress'), I('coffee', 'Brewed coffee'), I('potato', 'Potato'), I('peas', 'Green peas'),
  I('cilantro', 'Cilantro'), I('garam-masala', 'Garam masala'),
  I('miso', 'Miso', ['soy']), I('toasted-sesame-oil', 'Toasted sesame oil', ['sesame']), I('tahini', 'Tahini', ['sesame']),
  I('soy-sauce', 'Soy sauce', ['wheat', 'soy'], ['gluten']), I('tofu', 'Tofu', ['soy']), I('cashews', 'Cashews', ['tree_nuts']), I('peanuts', 'Peanuts', ['peanuts']),
  I('chicken-breast', 'Chicken breast', [], ['animal', 'meat_or_fish']), I('chicken-thigh', 'Chicken thigh', [], ['animal', 'meat_or_fish']),
  I('ground-lamb', 'Ground lamb', [], ['animal', 'meat_or_fish']), I('pork-shoulder', 'Pork shoulder', [], ['animal', 'meat_or_fish']),
  I('beef-ribeye', 'Beef ribeye', [], ['animal', 'meat_or_fish']), I('shrimp', 'Shrimp', ['crustacean_shellfish'], ['animal', 'meat_or_fish']),
  I('fish-sauce', 'Fish sauce', ['fish'], ['animal', 'meat_or_fish']), I('ghee', 'Ghee', ['milk'], ['animal']), I('yogurt', 'Yogurt', ['milk'], ['animal']),
  I('heavy-cream', 'Heavy cream', ['milk'], ['animal']), I('condensed-milk', 'Sweetened condensed milk', ['milk'], ['animal']), I('honey', 'Honey', [], ['animal']),
  I('mayonnaise', 'Mayonnaise', ['egg'], ['animal']), I('pita', 'Pita bread', ['wheat'], ['gluten']), I('baguette', 'Baguette croutons', ['wheat'], ['gluten']),
  I('flour', 'Flour', ['wheat'], ['gluten']), I('red-chili', 'Red chili', [], ['spicy']), I('harissa', 'Harissa', [], ['spicy']),
  I('sriracha', 'Sriracha', [], ['spicy']), I('sparkling-water', 'Sparkling water')
];
const ing = (...pairs) => pairs.map(([slug, g]) => ['ing-' + slug, g]);
const CMP = (restaurant, slug, name, kind, pairs) => ({component_id:'cmp-' + restaurant + '-' + slug, restaurant_id:'rst-' + restaurant, name, kind, ingredients:ing(...pairs)});
const COMPONENTS = [
  CMP('grainwhistle', 'miso-ginger', 'Miso-ginger dressing', 'dressing', [['miso', 15], ['toasted-sesame-oil', 8], ['ginger', 4], ['rice-vinegar', 10]]),
  CMP('grainwhistle', 'lemon-herb', 'Lemon-herb dressing', 'dressing', [['lemon-juice', 10], ['olive-oil', 12], ['parsley', 4]]),
  CMP('curryvane', 'masala', 'Masala base', 'base', [['onion', 40], ['tomato', 60], ['garlic', 5], ['ginger', 5], ['garam-masala', 3], ['red-chili', 3]]),
  CMP('curryvane', 'makhani', 'Makhani sauce', 'sauce', [['tomato', 60], ['heavy-cream', 30], ['cashews', 15], ['ghee', 8]]),
  CMP('sumaccia', 'tahini', 'Tahini sauce', 'sauce', [['tahini', 25], ['lemon-juice', 8], ['garlic', 3]]),
  CMP('sumaccia', 'garlic', 'Garlic sauce', 'sauce', [['garlic', 10], ['olive-oil', 20], ['lemon-juice', 6]]),
  CMP('phonetta', 'nuoc-cham', 'Nuoc cham', 'sauce', [['fish-sauce', 12], ['lime-juice', 8], ['sugar', 6], ['red-chili', 2]]),
  CMP('phonetta', 'peanut', 'Peanut sauce', 'sauce', [['peanuts', 20], ['soy-sauce', 8], ['sugar', 4]])
];
const OFFICES = ['off-harbor', 'off-millworks'];
const RESTAURANTS = [
  {restaurant_id:'rst-grainwhistle', name:'Grainwhistle', cuisine:'Grain bowls', kitchen_may_contain:['egg'], offices:OFFICES},
  {restaurant_id:'rst-curryvane', name:'Curryvane', cuisine:'Indian', kitchen_may_contain:['milk'], offices:OFFICES},
  {restaurant_id:'rst-sumaccia', name:'Sumaccia', cuisine:'Middle Eastern', kitchen_may_contain:['sesame'], offices:OFFICES},
  {restaurant_id:'rst-phonetta', name:'Phonetta', cuisine:'Vietnamese', kitchen_may_contain:['peanuts', 'crustacean_shellfish'], offices:OFFICES}
];
// grams: the portion of each added ingredient (scripts/check-catalog.cjs portionRule over data/catalog.json).
const O = (dish, n, kind, label, delta = 0, remove = [], add = [], grams = null) => ({option_id:'opt-' + dish + '-' + n, kind, label, price_delta_cents:delta, remove, add,
  ...(grams ? {grams} : {})});
function D(restaurant, n, course, name, price, description, pairs, components, tags, calories, options = []) {
  const dish = restaurant + '-' + String(n).padStart(2, '0');
  return {dish_id:'dsh-' + dish, restaurant_id:'rst-' + restaurant, revisions:[{effective_date:SINCE, course, name, price_cents:price, description, ingredients:ing(...pairs),
    components:components.map(x => 'cmp-' + restaurant + '-' + x), tags, calories, options:options.map(f => f(dish)), available:true}]};
}
const DISHES = [
  D('grainwhistle', 1, 'main', 'Harvest grain bowl', 1325, 'Farro, kale, roasted sweet potato, chickpeas and cucumber with a miso-ginger dressing.',
    [['farro', 120], ['kale', 40], ['sweet-potato', 80], ['chickpeas', 120], ['cucumber', 40]], ['miso-ginger'], ['vegan', 'vegetarian', 'dairy_free', 'high_protein'], 547,
    [d => O(d, 1, 'swap', 'Farro to quinoa', 0, ['ing-farro'], ['ing-quinoa']), d => O(d, 2, 'sauce_on_side', 'Dressing on the side'),
      d => O(d, 3, 'add', 'Add roast chicken', 300, [], ['ing-chicken-breast'], [['ing-chicken-breast', 150]])]),
  D('grainwhistle', 2, 'main', 'Roast chicken quinoa bowl', 1450, 'Roast chicken over quinoa with spinach and cucumber, lemon-herb dressing.',
    [['chicken-breast', 110], ['quinoa', 120], ['spinach', 30], ['cucumber', 30]], ['lemon-herb'], ['gluten_free', 'dairy_free', 'high_protein'], 447,
    [d => O(d, 1, 'extra_portion', 'Extra chicken', 350)]),
  D('grainwhistle', 3, 'side', 'Lemon herb chickpea salad', 450, 'Chickpeas, cucumber and tomato in lemon-herb dressing.',
    [['chickpeas', 80], ['cucumber', 40], ['tomato', 40]], ['lemon-herb'], ['vegan', 'vegetarian', 'gluten_free', 'dairy_free'], 254),
  D('grainwhistle', 4, 'drink', 'Sparkling ginger lemonade', 375, 'Lemon and fresh ginger, lightly sweetened.',
    [['lemon-juice', 30], ['ginger', 5], ['sugar', 20], ['sparkling-water', 300]], [], ['vegan', 'vegetarian', 'gluten_free', 'dairy_free'], 88),
  D('curryvane', 1, 'main', 'Chana masala bowl', 1275, 'Chickpeas simmered in a spiced tomato-onion masala with spinach over basmati rice.',
    [['chickpeas', 150], ['basmati-rice', 150], ['spinach', 30]], ['masala'], ['vegan', 'vegetarian', 'gluten_free', 'dairy_free', 'spicy', 'high_protein'], 497),
  D('curryvane', 2, 'main', 'Butter chicken plate', 1450, 'Chicken thigh in a creamy tomato makhani sauce with basmati rice.',
    [['chicken-thigh', 140], ['basmati-rice', 150]], ['makhani'], ['gluten_free', 'high_protein'], 715),
  D('curryvane', 3, 'main', 'Dal tadka bowl', 1195, 'Red lentils finished with ghee and masala over basmati rice.',
    [['lentils', 120], ['basmati-rice', 150], ['ghee', 10]], ['masala'], ['vegetarian', 'gluten_free'], 471),
  D('curryvane', 4, 'drink', 'Mango lassi', 450, 'Yogurt blended with mango.', [['yogurt', 200], ['mango', 80], ['sugar', 10]], [], ['vegetarian', 'gluten_free'], 209),
  D('curryvane', 5, 'side', 'Vegetable samosas', 495, 'Two pastries filled with spiced potato and peas.',
    [['flour', 60], ['potato', 80], ['peas', 30], ['red-chili', 2]], [], ['vegan', 'vegetarian', 'dairy_free', 'spicy'], 305),
  D('sumaccia', 1, 'main', 'Falafel plate', 1250, 'Chickpea falafel with pita, lettuce and tomato, tahini sauce.',
    [['chickpeas', 140], ['parsley', 10], ['pita', 70], ['romaine', 30], ['tomato', 30]], ['tahini'], ['vegan', 'vegetarian', 'dairy_free', 'high_protein'], 591),
  D('sumaccia', 2, 'main', 'Lamb kofta plate', 1525, 'Grilled lamb kofta over basmati rice with onion and parsley, garlic sauce.',
    [['ground-lamb', 140], ['basmati-rice', 140], ['onion', 20], ['parsley', 8]], ['garlic'], ['gluten_free', 'dairy_free', 'high_protein'], 782),
  D('sumaccia', 3, 'main', 'Harissa chicken rice bowl', 1350, 'Harissa-rubbed chicken thigh over basmati rice with cucumber and tomato, garlic sauce.',
    [['chicken-thigh', 130], ['basmati-rice', 150], ['harissa', 10], ['cucumber', 30], ['tomato', 30]], ['garlic'], ['gluten_free', 'dairy_free', 'spicy', 'high_protein'], 640),
  D('sumaccia', 4, 'main', 'Spicy chicken shawarma plate', 1390, 'Shawarma-spiced chicken thigh with pita, pickled turnip, lettuce and harissa, garlic sauce.',
    [['chicken-thigh', 140], ['pita', 70], ['pickled-turnip', 30], ['harissa', 8], ['romaine', 30]], ['garlic'], ['dairy_free', 'spicy', 'high_protein'], 657),
  D('sumaccia', 5, 'side', 'Hummus cup', 450, 'Chickpea hummus with tahini and olive oil.', [['chickpeas', 90], ['olive-oil', 10]], ['tahini'],
    ['vegan', 'vegetarian', 'gluten_free', 'dairy_free'], 391),
  D('phonetta', 1, 'main', 'Lemongrass chicken vermicelli', 1475, 'Lemongrass chicken over rice noodles with cucumber, bean sprouts, lettuce and mint, nuoc cham.',
    [['rice-noodles', 150], ['chicken-thigh', 120], ['lemongrass', 8], ['cucumber', 30], ['bean-sprouts', 30], ['mint', 4], ['romaine', 20]], ['nuoc-cham'],
    ['gluten_free', 'dairy_free', 'spicy', 'high_protein'], 434),
  D('phonetta', 2, 'main', 'Pork banh mi bowl', 1550, 'Caramelized pork shoulder on jasmine rice with pickled carrots, cucumber, sriracha mayonnaise and baguette croutons.',
    [['pork-shoulder', 120], ['jasmine-rice', 150], ['carrots', 40], ['cucumber', 30], ['mayonnaise', 15], ['sriracha', 6], ['baguette', 30]], [],
    ['dairy_free', 'spicy', 'high_protein'], 755),
  D('phonetta', 3, 'main', 'Tofu rice noodle salad', 1300, 'Tofu and rice noodles with cucumber, lettuce and mint, peanut sauce.',
    [['tofu', 120], ['rice-noodles', 140], ['cucumber', 30], ['mint', 4], ['romaine', 30]], ['peanut'], ['vegan', 'vegetarian', 'dairy_free'], 393),
  D('phonetta', 4, 'drink', 'Vietnamese iced coffee', 425, 'Strong coffee over sweetened condensed milk.', [['coffee', 180], ['condensed-milk', 30]], [], ['vegetarian', 'gluten_free'], 98),
  D('phonetta', 5, 'main', 'Shaking beef rice plate', 1525, 'Seared beef ribeye with onion and watercress over jasmine rice, soy glaze.',
    [['beef-ribeye', 130], ['jasmine-rice', 150], ['watercress', 30], ['onion', 20], ['soy-sauce', 10]], [], ['dairy_free', 'high_protein'], 516),
  D('phonetta', 6, 'side', 'Shrimp summer rolls', 525, 'Two rolls with shrimp, rice noodles, lettuce, mint and cilantro, peanut sauce.',
    [['shrimp', 60], ['rice-noodles', 40], ['romaine', 20], ['mint', 3], ['cilantro', 3]], ['peanut'], ['dairy_free'], 245)
];
const catalog = () => c.copy({ingredients:INGREDIENTS, components:COMPONENTS, restaurants:RESTAURANTS, dishes:DISHES});

const CUTOFF = {business_days_before:1, time:'15:00'};
const company = () => ({
  company:{name:'Tallgrass Analytics', email_domain:'tallgrass.example'},
  offices:[{office_id:'off-harbor', name:'Harbor', window:{start:'11:45', end:'12:15'}}, {office_id:'off-millworks', name:'Millworks', window:{start:'12:00', end:'12:30'}}],
  teams:[{team_id:'team-data', name:'Data Platform'}, {team_id:'team-sales', name:'Sales'}],
  policies:[
    {policy_id:'pol-0001', effective_from:'2024-12-30', announced_at:'2024-12-02T09:00:00-06:00', event_id:null,
      subsidy:{type:'per_meal', rules:[{amount_cents:1500}, {office_id:'off-millworks', amount_cents:1650}]}, overage_allowed:false, cutoff:c.copy(CUTOFF),
      closures:['2025-01-01', '2025-01-20', '2025-05-26', '2025-07-04'], office_id:'off-harbor', team_id:'team-data'},
    {policy_id:'pol-0002', effective_from:'2025-07-07', announced_at:'2025-06-16T09:00:00-05:00', event_id:null,
      subsidy:{type:'per_meal', rules:[{amount_cents:1600}, {office_id:'off-millworks', amount_cents:1750}]}, overage_allowed:true, cutoff:c.copy(CUTOFF),
      closures:['2025-09-01', '2025-11-27', '2025-11-28', '2025-12-24', '2025-12-25', '2026-01-01'], office_id:'off-harbor', team_id:'team-data'},
    {policy_id:'pol-0003', effective_from:'2026-01-05', announced_at:'2025-12-08T09:00:00-06:00', event_id:null,
      subsidy:{type:'per_week', rules:[{team_id:'team-data', amount_cents:7000}, {team_id:'team-sales', amount_cents:8000}]}, overage_allowed:true, cutoff:c.copy(CUTOFF),
      closures:['2026-01-19', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25', '2026-12-31'], office_id:'off-harbor', team_id:'team-data'}
  ]
});
const G = 'rst-grainwhistle', CV = 'rst-curryvane', S = 'rst-sumaccia', P = 'rst-phonetta';
// Harbor weeks [week_start, [restaurants per day]] and Millworks weeks around the clock.
const HARBOR = [
  ['2026-11-09', [[S, P], [G, CV], [P, S], [S, G], [P, CV]]],
  ['2026-11-16', [[P, G], [S, CV], [S, P], [G, CV], [P, G]]],
  ['2026-11-23', [[CV, G], [S, P], [P, CV]]],
  ['2026-11-30', [[S, P], [CV, P], [P, CV], [G, CV, S], [P, G]]],
  ['2026-12-07', [[S, G], [CV, P], [G, S], [P, S], [CV, G]]]
];
const MILLWORKS = [['2026-11-30', [[G, CV], [S, G], [CV, S], [P, G], [S, CV]]], ['2026-12-07', [[P, CV], [G, S], [CV, P], [G, CV], [S, P]]]];
const pubAt = week => c.isoLocal(c.toInstant(c.addDays(week, -6), '12:00'));
const schedId = (week, office) => 'sch-' + week + '-' + office.slice(4);
const pubEvent = (week, office) => 'evt-sch-' + week + '-' + office.slice(4);
const schedule = (office, [week, days]) => ({schedule_id:schedId(week, office), office_id:office, week_start:week, published_at:pubAt(week), event_id:pubEvent(week, office),
  days:days.map((r, i) => ({date:c.addDays(week, i), restaurant_ids:r})).filter(d => !['2026-11-26', '2026-11-27'].includes(d.date))});
const schedules = () => [...HARBOR.map(w => schedule('off-harbor', w)), ...MILLWORKS.map(w => schedule('off-millworks', w))];

const people = () => ({
  account_id:'acct-iris', owner_person_id:'person-iris', autopilot_seed:'nomnibus-iris-v1',
  employee:{person_id:'person-iris', name:'Iris Kowalski', email:'iris.kowalski@tallgrass.example'},
  profile:{allergens:[{code:'tree_nuts', mode:'strict'}], diets:[], likes:{tags:['spicy', 'high_protein'], cuisines:[]}, dislikes:{ingredients:['ing-cilantro'], tags:[]},
    autopilot_off_weekdays:['fri'], overage_tolerance_cents:0,
    history:[{at:'2025-01-06T08:40:00-06:00', by:{actor:'employee', id:'evt-emp-2025-01-06-profile'},
      changes:{allergens:{from:[], to:[{code:'tree_nuts', mode:'strict'}]}, dislikes:{from:{ingredients:[], tags:[]}, to:{ingredients:['ing-cilantro'], tags:[]}},
        autopilot_off_weekdays:{from:[], to:['fri']}}}]},
  cards:[{card_id:'card-0001', brand:'Visa', last4:'4417', exp_month:9, exp_year:2026}, {card_id:'card-0002', brand:'Mastercard', last4:'5129', exp_month:4, exp_year:2028}],
  default_card_id:'card-0002'
});

// Hand selections before the Nov 30 week: [date, [[dish, options]...] | 'skip', source].
const L = (...ids) => ids.map(id => ({dish_id:'dsh-' + id, options:[]}));
const HAND = [
  ['2026-11-09', L('sumaccia-01'), 'autopilot'], ['2026-11-10', L('grainwhistle-01'), 'autopilot'], ['2026-11-11', L('phonetta-03'), 'autopilot'],
  ['2026-11-12', L('sumaccia-04'), 'autopilot'], ['2026-11-13', L('phonetta-02', 'phonetta-04'), 'pick'],
  ['2026-11-16', L('phonetta-01'), 'autopilot'], ['2026-11-17', L('sumaccia-02'), 'pick'], ['2026-11-18', L('sumaccia-04'), 'autopilot'],
  ['2026-11-19', L('grainwhistle-02'), 'autopilot'], ['2026-11-20', 'skip', null],
  ['2026-11-23', L('curryvane-03', 'curryvane-04'), 'pick'], ['2026-11-24', L('sumaccia-01', 'sumaccia-05'), 'pick'], ['2026-11-25', L('phonetta-03'), 'autopilot']
];
const RATED = [['2026-11-10', 5, '13:20'], ['2026-11-13', 5, '13:05'], ['2026-11-16', 4, '12:55']];
const at = (date, hhmm) => c.isoLocal(c.toInstant(date, hhmm));
const emp = id => ({actor:'employee', id});

// Expected decisive outcomes (DESIGN §11); build() fails when the engines disagree.
const EXPECT_NOV30 = {'2026-11-30':'sumaccia-03', '2026-12-01':'curryvane-01', '2026-12-02':'curryvane-01', '2026-12-03':'grainwhistle-01', '2026-12-04':'phonetta-02'};
const EXPECT_DEC7 = {'2026-12-07':'sumaccia-04', '2026-12-08':'curryvane-01', '2026-12-09':'grainwhistle-01', '2026-12-10':'phonetta-01', '2026-12-11':'grainwhistle-01'};

function newDay(data, date, office, by, pubTime) {
  const day = {day_id:c.dayId(date), date, office_id:office, cutoff_at:cal.cutoffAt(data, date), autopilot:!data.profile.autopilot_off_weekdays.includes(c.weekdayKey(date)),
    skipped:false, note:null, selection:null, suggestion:null, outcome:null, history:[]};
  c.record(day, pubTime, 'published', by);
  data.days.push(day);
  return day;
}
function deliver(data, date, hhmm) {
  const o = data.orders.find(x => x.date === date);
  o.status = 'delivered';
  o.delivered_at = at(date, hhmm);
  c.record(o, o.delivered_at, 'delivered', {actor:'courier', id:'evt-dlv-' + date});
}
// Publication through the engine: days in date order, autopilot (or suggestion) per day, one week_published notice.
function publish(data, week) {
  const s = data.schedules.find(x => x.schedule_id === schedId(week, 'off-harbor')), by = {actor:'company', id:s.event_id}, auto = c.systemBy('autopilot', s.event_id);
  const facts = [], days = s.days.map(sd => newDay(data, sd.date, 'off-harbor', by, s.published_at));
  for (const day of days) {
    const pick = autopilot.apply(data, day, s.published_at, auto), sd = {date:day.date};
    facts.push([sd.date, pick ? (day.autopilot ? 'auto' : 'suggested') : 'no_eligible_dish', pick ? pick.dish_id : null]);
  }
  notices.add(data, 'week_published', s.published_at, s.event_id, c.dayId(s.days[0].date), {week_start:week, office_id:'off-harbor', days:facts});
}
function expect(data, expected, what) {
  for (const [date, dish] of Object.entries(expected)) {
    const d = data.days.find(x => x.date === date), got = (d.selection || d.suggestion || {lines:[{}]}).lines[0].dish_id;
    if (got !== 'dsh-' + dish) throw new Error(what + ': the autopilot chose ' + got + ' on ' + date + ', DESIGN §11 expects dsh-' + dish + '.');
  }
}

function build() {
  const data = {...people(), ...company(), ...catalog(), schedules:schedules(), cancellations:[], days:[], orders:[], charges:[], payments:[], reports:[], ratings:[], notices:[]};
  const order = ['account_id', 'owner_person_id', 'autopilot_seed', 'company', 'offices', 'teams', 'ingredients', 'components', 'restaurants', 'dishes', 'policies',
    'schedules', 'cancellations', 'employee', 'profile', 'cards', 'default_card_id', 'days', 'orders', 'charges', 'payments', 'reports', 'ratings', 'notices'];
  // Nov 9 - Nov 25: hand selections at publication; settle, deliveries, ratings and the report at their times.
  for (const [date, lines, source] of HAND) {
    const s = data.schedules.find(x => x.office_id === 'off-harbor' && x.days.some(d => d.date === date));
    const day = newDay(data, date, 'off-harbor', {actor:'company', id:s.event_id}, s.published_at);
    if (lines === 'skip') {
      day.skipped = true; day.note = 'Working from home';
      c.record(day, at(c.addDays(date, -2), '17:10'), 'skipped', emp('evt-emp-' + date + '-skip'));
    } else if (source === 'autopilot') {
      day.selection = {lines, source, set_at:s.published_at, by:c.systemBy('autopilot', s.event_id)};
      c.record(day, s.published_at, 'auto_picked', day.selection.by, lines[0].dish_id);
    } else {
      const t = at(c.addDays(s.week_start, -4), '09:30');
      if (!day.autopilot) day.history.push({at:s.published_at, action:'suggested', by:c.systemBy('autopilot', s.event_id), detail:lines[0].dish_id});
      day.selection = {lines, source:'pick', set_at:t, by:emp('evt-emp-' + date + '-pick')};
      c.record(day, t, 'picked', day.selection.by, lines.map(l => l.dish_id).join(', '));
    }
  }
  const settleTo = iso => settle.settleAt(data, c.parse(iso));
  settleTo('2026-11-24T12:00:00-06:00');
  for (const d of ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-23', '2026-11-24']) {
    deliver(data, d, d === '2026-11-17' ? '12:22' : '12:04');
  }
  RATED.forEach(([date, stars, hhmm], i) => {
    const o = data.orders.find(x => x.date === date);
    data.ratings.push({rating_id:'rtg-' + String(185 + i).padStart(4, '0'), line_id:o.lines[0].line_id, stars, rated_at:at(date, hhmm), by:emp('evt-emp-' + date + '-rate'), previous:[]});
  });
  const nov23 = data.orders.find(x => x.date === '2026-11-23');
  data.reports.push({report_id:'rpt-0012', order_id:nov23.order_id, line_ids:[nov23.lines[1].line_id], kind:'missing', request:'refund', note:'The mango lassi was not in the bag.',
    submitted_at:at('2026-11-23', '12:31'), by:emp('evt-emp-2026-11-23-report'),
    decision:{kind:'refunded', amount_cents:nov23.lines[1].price_cents, note:'Refunded to the company subsidy; no personal charge was made.', at:at('2026-11-23', '15:10'), event_id:'evt-sup-2026-11-23'}});
  notices.add(data, 'report_decided', at('2026-11-23', '15:10'), 'evt-sup-2026-11-23', nov23.order_id,
    {report_id:'rpt-0012', order_id:nov23.order_id, decision:'refunded', amount_cents:nov23.lines[1].price_cents});
  // Nov 24 12:00: the Nov 30 week through the engine; then her own picks for Tuesday and Wednesday.
  publish(data, '2026-11-30');
  expect(data, EXPECT_NOV30, 'Nov 24 publication');
  for (const [date, dish, t] of [['2026-12-01', 'phonetta-05', at('2026-11-25', '08:10')], ['2026-12-02', 'phonetta-01', at('2026-11-30', '19:05')]]) {
    const day = data.days.find(x => x.date === date);
    day.selection = {lines:L(dish), source:'pick', set_at:t, by:emp('evt-emp-' + date + '-pick')};
    c.record(day, t, 'picked', day.selection.by, 'dsh-' + dish);
  }
  settleTo('2026-12-01T12:00:00-06:00');
  for (const d of ['2026-11-25', '2026-11-30', '2026-12-01']) deliver(data, d, d === '2026-12-01' ? '11:58' : '12:06');
  // Dec 1 12:00: the Dec 7 week (cap 1400 on Monday).
  publish(data, '2026-12-07');
  expect(data, EXPECT_DEC7, 'Dec 1 publication');
  settleTo(CLOCK);
  // Notice numbering: the last one is ntc-0612, so the proposal's next notice is ntc-0613.
  data.notices.forEach((n, i, all) => {n.notice_id = 'ntc-' + String(612 - all.length + 1 + i).padStart(4, '0');});
  return Object.fromEntries(order.map(k => [k, data[k]]));
}

module.exports = {CLOCK, catalog, company, schedules, people, build, EXPECT_NOV30, EXPECT_DEC7};
