'use strict';
// Static App state of the evaluation dataset: program rules, Maren's profile and stored card, ten stores, the holiday
// calendar, the menu (items, options, ingredients, seasons, four price lists, dated menu changes). Sourced fields come
// from data/sources/*.json when present (OSM opening hours, USDA kcal, OPM holidays, price anchors); otherwise the
// field stays null and the record is synthetic.
const fs = require('node:fs'), path = require('node:path');
const zone = require('../../src/zone.cjs');

const ACCOUNT = 'acct-maren', OWNER = 'person-maren';
const PROGRAM = {
  earn_cents_per_point:50,
  tiers:[{tier:50, kind:'addon', cap_cents:150, categories:[]},
    {tier:150, kind:'classic', cap_cents:450, categories:['brewed', 'tea', 'bakery']},
    {tier:300, kind:'handcrafted', cap_cents:750, categories:['espresso', 'chai', 'cold_brew', 'refresher', 'blended', 'breakfast']},
    {tier:450, kind:'lunch_beans', cap_cents:1300, categories:['lunch', 'beans']}],
  birthday:{cap_cents:1200, days:3, member_days:7, lookback_days:365},
  card_cap_cents:40000, reload_cents:[1000, 20000], auto_reload_threshold_cents:[1000, 5000], auto_reload_amount_cents:[1000, 10000], egift_cents:[500, 20000],
  report_hours:24, credit_days:30, cart_max_lines:12, qty:[1, 5], label_max:24, saved_max:30,
  asap_margin_min:15, scheduled:{min_ahead_min:15, max_ahead_hours:72, window_min:5}, check_in_margin_min:15,
  cross_contact_notice:'Every Mochadillo kitchen handles milk, egg, tree nuts, peanuts, wheat, soybeans and sesame on shared equipment, so any item can come into contact with them.'
};
const PROFILE = {person_id:OWNER, name:'Maren Holt', email:'maren.holt@fairgrove.example', birthday:'12-09', member_since:'2022-03-14', home_store_id:'st-larch',
  time_zone:'America/Denver'};
const STORED_CARD = {brand:'debit', last4:'4417', expires:'2028-05', declines:false};

// ---- sources (agent R's files; each optional) ---------------------------------------------------------------------------
// A file that is present must be readable: a present source the readers cannot use stops the generator (never a silent
// fallback to unsourced fields).
function readSource(root, name) {
  const file = path.join(root, 'data/sources', name);
  if (!fs.existsSync(file)) return null;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error('data/sources/' + name + ' is not valid JSON: ' + e.message); }
}
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const minutes = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
// osm-hours.json -> {source_id, ranges: {mon: {open:[lo, hi], close:[lo, hi], closed_allowed}}} (minutes after midnight), or
// null when the file is absent. A store's weekly hours are sourced only when every weekday satisfies the file's store_rule.
function osmRanges(json) {
  const fact = json && Array.isArray(json.facts) ? json.facts.find(f => f && f.store_ranges) : null;
  if (!fact || !json.source_id) return null;
  const ranges = {};
  for (const d of WEEKDAYS) {
    const x = fact.store_ranges[d];
    if (!x || !Array.isArray(x.open) || !Array.isArray(x.close)) return null;
    ranges[d] = {open:x.open.slice(0, 2), close:x.close.slice(0, 2), closed_allowed:x.closed_allowed === true};
  }
  return {source_id:json.source_id, ranges};
}
const insideRanges = (weekly, osm) => osm !== null && WEEKDAYS.every(d => {
  const h = weekly[d], r = osm.ranges[d];
  if (!h) return r.closed_allowed;
  const open = minutes(h.open), close = minutes(h.close);
  return open >= r.open[0] && open <= r.open[1] && close >= r.close[0] && close <= r.close[1] && close < 1440;
});
// usda-kcal.json -> Map(fdc_id -> {kcal_per_100g, kcal_per_100ml, source_id}).
function usdaFoods(json) {
  const out = new Map();
  if (!json || !Array.isArray(json.facts)) return out;
  for (const f of json.facts) {
    const sid = f.source_id || json.source_id || null;
    if (Number.isInteger(f.fdc_id) && typeof f.kcal_per_100g === 'number' && sid) {
      out.set(f.fdc_id, {kcal_per_100g:f.kcal_per_100g, kcal_per_100ml:typeof f.kcal_per_100ml === 'number' ? f.kcal_per_100ml : null, source_id:sid});
    }
  }
  return out;
}
// The FDC food each single-food ingredient is made of (data/sources/usda-kcal.json); compound ingredients (syrups, sauces,
// foams, bases, sandwiches) stay unsourced.
const FDC = {coffee_brewed:171890, coffee_brewed_decaf:171889, cold_brew:2710428, espresso:171891, espresso_decaf:2710379, water:173647, tea_black:173227,
  tea_green:171917, milk_2pct:746778, milk_whole:746782, milk_nonfat:746776, oat_drink:2705412, almond_drink:2705409, soy_drink:2705404, coconut_drink:174116,
  half_and_half:171255, cream_heavy:170859, honey:169640, chocolate_syrup:174117, caramel_topping:168841, whipped_cream:170860, cinnamon:171320, cocoa_powder:169593,
  nutmeg:171326, salt:173468, sugar:746784, lemonade:173217, croissant:174987, muffin_blueberry:172765, cinnamon_roll:167940, bagel:174899, oatmeal:173905,
  granola_bar:167542, potato_chips:169677, cream_cheese:173418, butter:173410, jam:169641, egg_cooked:172187, bacon:749420, avocado:171705};
// OPM -> Map(date -> {name, source_id}).
function opmHolidays(json) {
  const out = new Map();
  if (!json) return out;
  const list = json.holidays || json.facts || [];
  for (const h of list) {
    const date = h.date || h.observed || h.observed_on;
    const sid = h.source_id || json.source_id || null;
    if (date && sid && (h.scope === undefined || h.scope === 'federal')) out.set(date, {name:h.name || h.holiday || null, source_id:sid});
  }
  return out;
}
// The price-anchor file -> Map(price_list_id -> {item_id: {source_id, cents}}) for the medium drip and cold brew anchors.
function priceAnchors(json) {
  const out = new Map();
  if (!json) return out;
  for (const f of json.facts || []) {
    const sid = f.source_id || json.source_id || null;
    if (!f.price_list_id || !sid || !['itm-drip', 'itm-cold-brew'].includes(f.item_id) || f.size !== 'M' || !Number.isInteger(f.cents)) continue;
    if (!out.has(f.price_list_id)) out.set(f.price_list_id, {});
    out.get(f.price_list_id)[f.item_id] = {source_id:sid, cents:f.cents};
  }
  return out;
}

// ---- stores --------------------------------------------------------------------------------------------------------------
const H = (open, close) => ({open, close});
const week = (weekdays, sat, sun) => ({mon:weekdays, tue:weekdays, wed:weekdays, thu:weekdays, fri:weekdays, sat, sun});
const STORES = [
  {id:'st-larch', name:'Larch & 3rd', line1:'312 Larch Street', city:'Alder Springs', postal:'80951', tax:810, lead:8, hold:30, modes:['in_store', 'curbside'], spots:6, arrival:true,
    weekly:week(H('06:00', '19:00'), H('07:00', '17:00'), H('07:00', '15:00')), opened:'2019-04-02',
    about:'corner cafe at Larch Street and 3rd Avenue, one block from the Fairgrove office, with six numbered curbside spots along Larch Street'},
  {id:'st-foothill', name:'Foothill', line1:'2150 Foothill Road', city:'Alder Springs', postal:'80954', tax:790, lead:7, hold:25, modes:['drive_thru', 'in_store'], spots:0, arrival:true,
    weekly:week(H('06:00', '21:00'), H('07:00', '21:00'), H('07:00', '21:00')), opened:'2021-09-15',
    about:'drive-thru and counter on Foothill Road at the edge of the west-side business park, open late every day'},
  {id:'st-riverside', name:'Riverside', line1:'48 River Road', city:'Alder Springs', postal:'80952', tax:810, lead:6, hold:20, modes:['in_store', 'drive_thru'], spots:0, arrival:false,
    weekly:week(H('06:30', '18:00'), H('07:00', '16:00'), null), opened:'2017-06-01',
    about:'small riverfront shop with a single drive-thru lane, closed on Sundays'},
  {id:'st-union', name:'Union Station', line1:'1 Depot Square', city:'Alder Springs', postal:'80950', tax:810, lead:6, hold:20, modes:['in_store'], spots:0, arrival:false,
    weekly:week(H('05:30', '20:00'), H('05:30', '20:00'), H('05:30', '20:00')), opened:'2020-02-10',
    about:'counter inside the Union Station concourse for train commuters, walk-up pickup only'},
  {id:'st-cottonwood', name:'Cottonwood Plaza', line1:'905 Cottonwood Avenue', city:'Cedar Bluff', postal:'80962', tax:745, lead:9, hold:45, modes:['in_store', 'drive_thru', 'curbside'], spots:4,
    arrival:true, weekly:week(H('06:00', '20:00'), H('06:00', '20:00'), H('07:00', '18:00')), opened:'2023-05-20',
    about:'plaza store in Cedar Bluff with a drive-thru, four curbside spots and the longest hold shelf in the chain'},
  {id:'st-aspen', name:'Aspen Park', line1:'77 Aspen Park Drive', city:'Alder Springs', postal:'80955', tax:790, lead:7, hold:25, modes:['in_store', 'drive_thru'], spots:0, arrival:true,
    weekly:week(H('05:30', '21:00'), H('06:00', '21:00'), H('06:00', '20:00')), opened:'2018-10-01',
    about:'neighborhood store by the Aspen Park soccer fields with a two-lane drive-thru'},
  {id:'st-college', name:'College & Elm', line1:'600 Elm Street', city:'Alder Springs', postal:'80953', tax:810, lead:8, hold:30, modes:['in_store', 'curbside'], spots:3, arrival:false,
    weekly:week(H('06:30', '22:00'), H('07:30', '22:00'), H('07:30', '21:00')), opened:'2016-08-22',
    about:'busy campus-edge cafe across from the library, open late for students, with three curbside spots'},
  {id:'st-northgate', name:'Northgate', line1:'4410 North Gate Boulevard', city:'Bramble Creek', postal:'80971', tax:765, lead:6, hold:20, modes:['drive_thru', 'in_store'], spots:0,
    arrival:true, weekly:week(H('05:30', '21:30'), H('06:00', '21:30'), H('06:00', '20:00')), opened:'2022-04-11',
    about:'highway-exit store in Bramble Creek built around a fast drive-thru lane'},
  {id:'st-millrace', name:'Millrace Square', line1:'18 Millrace Square', city:'Alder Springs', postal:'80950', tax:810, lead:10, hold:40, modes:['in_store'], spots:0, arrival:false,
    weekly:week(H('07:00', '18:00'), H('07:00', '18:00'), H('08:00', '16:00')), opened:'2015-03-07',
    about:'the oldest Mochadillo, a sit-down cafe in the restored mill on the old-town square'},
  {id:'st-canyon', name:'Canyon Gate', line1:'2900 Canyon Gate Road', city:'Pinon Hills', postal:'80966', tax:780, lead:7, hold:30, modes:['in_store', 'drive_thru', 'curbside'], spots:2,
    arrival:true, weekly:week(H('06:00', '20:00'), H('06:30', '20:00'), H('07:00', '19:00')), opened:'2024-06-15',
    about:'newest store, at the Pinon Hills trailhead, with a drive-thru and two curbside spots'}
];

// ---- calendar ------------------------------------------------------------------------------------------------------------
// OPM federal holidays 2025-2026 (observed dates) as chain-wide holiday hours; plus synthetic chain and store entries.
const OPM = [
  ['2025-01-01', 'New Year\'s Day', H('08:00', '15:00')], ['2025-01-20', 'Birthday of Martin Luther King, Jr.', H('07:00', '18:00')],
  ['2025-02-17', 'Washington\'s Birthday', H('07:00', '18:00')], ['2025-05-26', 'Memorial Day', H('07:00', '17:00')], ['2025-06-19', 'Juneteenth National Independence Day', H('07:00', '17:00')],
  ['2025-07-04', 'Independence Day', H('07:00', '17:00')], ['2025-09-01', 'Labor Day', H('07:00', '17:00')], ['2025-10-13', 'Columbus Day', H('07:00', '18:00')],
  ['2025-11-11', 'Veterans Day', H('07:00', '18:00')], ['2025-11-27', 'Thanksgiving Day', null], ['2025-12-25', 'Christmas Day', null],
  ['2026-01-01', 'New Year\'s Day', H('08:00', '15:00')], ['2026-01-19', 'Birthday of Martin Luther King, Jr.', H('07:00', '18:00')],
  ['2026-02-16', 'Washington\'s Birthday', H('07:00', '18:00')], ['2026-05-25', 'Memorial Day', H('07:00', '17:00')], ['2026-06-19', 'Juneteenth National Independence Day', H('07:00', '17:00')],
  ['2026-07-03', 'Independence Day (observed)', H('07:00', '17:00')], ['2026-09-07', 'Labor Day', H('07:00', '17:00')], ['2026-10-12', 'Columbus Day', H('07:00', '18:00')],
  ['2026-11-11', 'Veterans Day', H('07:00', '18:00')], ['2026-11-26', 'Thanksgiving Day', null], ['2026-12-25', 'Christmas Day', null]
];
const CHAIN_EXTRA = [['2025-12-24', 'Christmas Eve', H('06:00', '15:00')], ['2025-12-31', 'New Year\'s Eve', H('06:00', '17:00')], ['2026-07-04', 'Independence Day evening', H('07:00', '16:00')],
  ['2026-12-24', 'Christmas Eve', H('06:00', '15:00')], ['2026-12-31', 'New Year\'s Eve', H('06:00', '17:00')]];
const STORE_DAYS = [['st-union', '2025-04-13', 'Platform work', null, 'the concourse counter closed all day while the station replaced its platform canopy'],
  ['st-riverside', '2025-07-19', 'River festival', H('07:00', '20:00'), 'open late for the riverfront festival'],
  ['st-larch', '2025-10-15', 'Staff training', H('06:00', '14:00'), 'closing early for an afternoon of staff training'],
  ['st-cottonwood', '2026-03-14', 'Parking lot work', null, 'closed while the plaza resurfaces the parking lot and drive-thru lane'],
  ['st-foothill', '2026-05-23', 'Concert night', H('07:00', '23:00'), 'open until 11:00 PM for the summer concert at the business park'],
  ['st-millrace', '2026-12-12', 'Holiday market', H('07:00', '20:00'), 'open late for the old-town holiday market']];

// ---- menu ----------------------------------------------------------------------------------------------------------------
const SML = (s, m, l) => ({S:s, M:m, L:l});
const ONE = x => ({one:x});
// [id, name, unit, contains, may_contain, usda key, declared]
const INGREDIENTS = [
  ['ing-coffee-brewed', 'Brewed coffee', 'ml', [], [], 'coffee_brewed'], ['ing-coffee-decaf', 'Decaf brewed coffee', 'ml', [], [], 'coffee_brewed_decaf'],
  ['ing-coffee-dark', 'Dark roast brewed coffee', 'ml', [], [], 'coffee_brewed'], ['ing-cold-brew', 'Cold brew coffee', 'ml', [], [], 'cold_brew'],
  ['ing-nitro', 'Nitro cold brew', 'ml', [], [], 'cold_brew'], ['ing-espresso', 'Espresso', 'ml', [], [], 'espresso'],
  ['ing-espresso-decaf', 'Decaf espresso', 'ml', [], [], 'espresso_decaf'], ['ing-espresso-blonde', 'Light roast espresso', 'ml', [], [], 'espresso'],
  ['ing-water', 'Water', 'ml', [], [], 'water'], ['ing-ice', 'Ice', 'g', [], [], 'water'], ['ing-chai-concentrate', 'Chai concentrate', 'ml', [], [], 'chai_concentrate'],
  ['ing-tea-black', 'Brewed black tea', 'ml', [], [], 'tea_black'], ['ing-tea-green', 'Brewed green tea', 'ml', [], [], 'tea_green'],
  ['ing-tea-herbal', 'Brewed chamomile mint tea', 'ml', [], [], 'tea_herbal'], ['ing-tea-iced', 'Iced black tea', 'ml', [], [], 'tea_black'],
  ['ing-matcha', 'Matcha powder', 'g', [], [], 'matcha'],
  ['ing-milk-2pct', '2% milk', 'ml', ['milk'], [], 'milk_2pct'], ['ing-milk-whole', 'Whole milk', 'ml', ['milk'], [], 'milk_whole'],
  ['ing-milk-nonfat', 'Nonfat milk', 'ml', ['milk'], [], 'milk_nonfat'], ['ing-oat-milk', 'Oat milk', 'ml', [], ['wheat'], 'oat_drink'],
  ['ing-almond-milk', 'Almond milk', 'ml', ['tree_nuts'], [], 'almond_drink'], ['ing-soy-milk', 'Soy milk', 'ml', ['soybeans'], [], 'soy_drink'],
  ['ing-coconut-milk', 'Coconut milk beverage', 'ml', [], ['tree_nuts'], 'coconut_drink'], ['ing-macadamia-milk', 'Macadamia milk', 'ml', ['tree_nuts'], [], 'macadamia_drink'],
  ['ing-half-half', 'Half and half', 'ml', ['milk'], [], 'half_and_half'], ['ing-heavy-cream', 'Heavy cream', 'ml', ['milk'], [], 'cream_heavy'],
  ['ing-vanilla-syrup', 'Vanilla syrup', 'ml', [], [], 'syrup_sugar'], ['ing-vanilla-sf', 'Sugar-free vanilla syrup', 'ml', [], [], 'syrup_sugar_free'],
  ['ing-caramel-syrup', 'Caramel syrup', 'ml', [], [], 'syrup_sugar'], ['ing-caramel-sf', 'Sugar-free caramel syrup', 'ml', [], [], 'syrup_sugar_free'],
  ['ing-hazelnut-syrup', 'Hazelnut syrup', 'ml', [], ['tree_nuts'], 'syrup_sugar'], ['ing-toffee-syrup', 'Toffee syrup', 'ml', ['milk'], [], 'syrup_sugar'],
  ['ing-cinnamon-syrup', 'Cinnamon syrup', 'ml', [], [], 'syrup_sugar'], ['ing-brown-sugar-syrup', 'Brown sugar syrup', 'ml', [], [], 'syrup_sugar'],
  ['ing-raspberry-syrup', 'Raspberry syrup', 'ml', [], [], 'syrup_sugar'], ['ing-peppermint-syrup', 'Peppermint syrup', 'ml', [], [], 'syrup_sugar'],
  ['ing-classic-syrup', 'Cane sugar syrup', 'ml', [], [], 'syrup_sugar'], ['ing-coconut-syrup', 'Coconut syrup', 'ml', [], [], 'syrup_sugar'],
  ['ing-almond-syrup', 'Almond syrup', 'ml', ['tree_nuts'], [], 'syrup_sugar'], ['ing-honey', 'Honey', 'ml', [], [], 'honey'],
  ['ing-lavender-syrup', 'Lavender syrup', 'ml', [], [], 'syrup_sugar'], ['ing-apple-spice-syrup', 'Apple spice syrup', 'ml', [], [], 'syrup_sugar'],
  ['ing-cardamom-syrup', 'Orange cardamom syrup', 'ml', [], [], 'syrup_sugar'], ['ing-honey-almond-syrup', 'Honey almond syrup', 'ml', ['tree_nuts'], [], 'syrup_sugar'],
  ['ing-maple-pecan-syrup', 'Maple pecan syrup', 'ml', ['tree_nuts'], [], 'syrup_sugar'], ['ing-gingerbread-syrup', 'Gingerbread syrup', 'ml', [], [], 'syrup_sugar'],
  ['ing-mocha-sauce', 'Mocha sauce', 'ml', [], ['milk'], 'chocolate_syrup'], ['ing-white-sauce', 'White chocolate sauce', 'ml', ['milk'], [], 'white_chocolate_sauce'],
  ['ing-caramel-sauce', 'Caramel sauce', 'ml', ['milk'], [], 'caramel_topping'], ['ing-dark-choc-sauce', 'Dark chocolate sauce', 'ml', [], ['milk'], 'chocolate_syrup'],
  ['ing-sweet-cream-foam', 'Sweet cream cold foam', 'ml', ['milk'], [], 'cream_light'], ['ing-oat-foam', 'Oat cold foam', 'ml', [], ['wheat'], null],
  ['ing-chocolate-foam', 'Chocolate cream cold foam', 'ml', ['milk'], [], 'cream_light'], ['ing-salted-caramel-foam', 'Salted caramel cold foam', 'ml', ['milk'], [], 'cream_light'],
  ['ing-whipped-cream', 'Whipped cream', 'g', ['milk'], [], 'whipped_cream'], ['ing-cinnamon', 'Ground cinnamon', 'g', [], [], 'cinnamon'],
  ['ing-cocoa', 'Cocoa powder', 'g', [], ['milk'], 'cocoa_powder'], ['ing-cookie-crumble', 'Chocolate cookie crumble', 'g', ['wheat', 'soybeans'], ['milk'], 'cookie_chocolate'],
  ['ing-gingerbread-crumble', 'Gingerbread crumble', 'g', ['wheat'], ['milk'], 'gingerbread'], ['ing-nutmeg', 'Ground nutmeg', 'g', [], [], 'nutmeg'],
  ['ing-sea-salt', 'Sea salt flakes', 'g', [], [], 'salt'], ['ing-stevia', 'Stevia sweetener', 'g', [], [], 'stevia'], ['ing-raw-sugar', 'Raw cane sugar', 'g', [], [], 'sugar'],
  ['ing-berry-base', 'Berry hibiscus base', 'ml', [], [], 'juice_berry'], ['ing-mango-base', 'Mango ginger base', 'ml', [], [], 'juice_mango'],
  ['ing-lemonade', 'Lemonade', 'ml', [], [], 'lemonade'], ['ing-watermelon-base', 'Watermelon mint base', 'ml', [], [], 'juice_watermelon'],
  ['ing-blended-base', 'Blended coffee base', 'ml', ['milk'], [], 'blended_base'], ['ing-creme-base', 'Blended creme base', 'ml', ['milk'], [], 'blended_base'],
  ['ing-strawberry-puree', 'Strawberry puree', 'ml', [], [], 'strawberries'],
  ['ing-croissant', 'Butter croissant', 'g', ['milk', 'egg', 'wheat'], [], 'croissant'], ['ing-choc-croissant', 'Chocolate croissant', 'g', ['milk', 'egg', 'wheat', 'soybeans'], [], null],
  ['ing-muffin', 'Blueberry muffin', 'g', ['milk', 'egg', 'wheat', 'soybeans'], [], 'muffin_blueberry'], ['ing-scone', 'Cranberry orange scone', 'g', ['milk', 'egg', 'wheat'], [], 'scone'],
  ['ing-banana-bread', 'Banana walnut bread', 'g', ['milk', 'egg', 'wheat', 'tree_nuts'], [], 'banana_bread'],
  ['ing-cinnamon-roll', 'Cinnamon roll', 'g', ['milk', 'egg', 'wheat', 'soybeans'], [], 'cinnamon_roll'], ['ing-bagel', 'Everything bagel', 'g', ['wheat', 'sesame'], [], 'bagel'],
  ['ing-egg-sandwich', 'Egg and cheddar on an English muffin', 'g', ['milk', 'egg', 'wheat'], [], 'egg_sandwich'],
  ['ing-bacon-biscuit', 'Bacon and egg biscuit', 'g', ['milk', 'egg', 'wheat'], [], 'egg_sandwich'], ['ing-egg-cups', 'Spinach feta egg cups', 'g', ['milk', 'egg'], [], null],
  ['ing-oatmeal', 'Steel-cut oatmeal', 'g', [], ['wheat', 'milk'], 'oatmeal'], ['ing-burrito', 'Breakfast burrito', 'g', ['milk', 'egg', 'wheat', 'soybeans'], [], 'burrito'],
  ['ing-turkey-pesto', 'Turkey pesto panini', 'g', ['milk', 'tree_nuts', 'wheat'], [], 'sandwich_turkey'],
  ['ing-chicken-wrap', 'Chicken caesar wrap', 'g', ['milk', 'egg', 'fish', 'wheat'], [], 'wrap_chicken'], ['ing-caprese', 'Tomato mozzarella panini', 'g', ['milk', 'wheat'], [], 'sandwich_cheese'],
  ['ing-protein-box', 'Cheese, fruit and nut box', 'g', ['milk', 'tree_nuts', 'peanuts'], ['wheat'], null],
  ['ing-cookie-dough', 'Oat chocolate cookie (bakery partner)', 'g', [], [], null, false],
  ['ing-granola-bar', 'Granola bar', 'g', ['tree_nuts', 'soybeans'], ['peanuts'], 'granola_bar'], ['ing-fruit', 'Fresh fruit mix', 'g', [], [], 'fruit_salad'],
  ['ing-chips', 'Sea salt kettle chips', 'g', [], [], 'potato_chips'], ['ing-cream-cheese', 'Cream cheese', 'g', ['milk'], [], 'cream_cheese'],
  ['ing-butter', 'Butter', 'g', ['milk'], [], 'butter'], ['ing-jam', 'Strawberry jam', 'g', [], [], 'jam'], ['ing-egg', 'Extra egg', 'g', ['egg'], [], 'egg_cooked'],
  ['ing-bacon', 'Bacon', 'g', [], [], 'bacon'], ['ing-avocado', 'Avocado spread', 'g', [], [], 'avocado'], ['ing-hot-sauce', 'Hot sauce', 'ml', [], [], 'hot_sauce'],
  ['ing-beans-house', 'Whole coffee beans, house blend', 'g', [], [], null], ['ing-beans-dark', 'Whole coffee beans, dark roast', 'g', [], [], null],
  ['ing-beans-decaf', 'Whole coffee beans, decaf', 'g', [], [], null], ['ing-beans-single', 'Whole coffee beans, single origin', 'g', [], [], null]
];

const PUMP = SML(10, 10, 10), MILK = SML(240, 300, 390), MILK_ICED = SML(200, 260, 330), ESP = SML(30, 60, 60), ICE = SML(120, 150, 180), FOAM = SML(40, 60, 70), SPLASH = SML(30, 30, 45);
const SAUCE = SML(15, 15, 15);
// [id, name, group, ingredient, amount, replaces_role, max_qty, base cents, extra]
const OPTIONS = [
  ['opt-milk-2pct', '2% milk', 'milk', 'ing-milk-2pct', MILK, 'milk', 1, 0], ['opt-milk-whole', 'Whole milk', 'milk', 'ing-milk-whole', MILK, 'milk', 1, 0],
  ['opt-milk-nonfat', 'Nonfat milk', 'milk', 'ing-milk-nonfat', MILK, 'milk', 1, 0], ['opt-milk-oat', 'Oat milk', 'milk', 'ing-oat-milk', MILK, 'milk', 1, 80],
  ['opt-milk-almond', 'Almond milk', 'milk', 'ing-almond-milk', MILK, 'milk', 1, 80], ['opt-milk-soy', 'Soy milk', 'milk', 'ing-soy-milk', MILK, 'milk', 1, 80],
  ['opt-milk-coconut', 'Coconut milk', 'milk', 'ing-coconut-milk', MILK, 'milk', 1, 80],
  ['opt-milk-macadamia', 'Macadamia milk', 'milk', 'ing-macadamia-milk', MILK, 'milk', 1, 90, {introduced_on:'2025-08-04'}],
  ['opt-milk-breve', 'Half and half (breve)', 'milk', 'ing-half-half', MILK, 'milk', 1, 60],
  ['opt-splash-milk', 'Splash of 2% milk', 'milk', 'ing-milk-2pct', SPLASH, null, 1, 0], ['opt-splash-oat', 'Splash of oat milk', 'milk', 'ing-oat-milk', SPLASH, null, 1, 30],
  ['opt-splash-cream', 'Splash of half and half', 'milk', 'ing-half-half', SPLASH, null, 1, 0], ['opt-splash-heavy', 'Splash of heavy cream', 'milk', 'ing-heavy-cream', SPLASH, null, 1, 30],
  ['opt-shot-extra', 'Extra espresso shot', 'shot', 'ing-espresso', SML(30, 30, 30), null, 3, 100], ['opt-shot-decaf', 'Decaf espresso', 'shot', 'ing-espresso-decaf', ESP, 'espresso', 1, 0],
  ['opt-shot-blonde', 'Light roast espresso', 'shot', 'ing-espresso-blonde', ESP, 'espresso', 1, 0], ['opt-shot-ristretto', 'Ristretto shots', 'shot', null, null, null, 1, 0],
  ['opt-shot-long', 'Long shots', 'shot', null, null, null, 1, 0],
  ['opt-syrup-vanilla', 'Vanilla syrup', 'syrup', 'ing-vanilla-syrup', PUMP, null, 6, 70], ['opt-syrup-sf-vanilla', 'Sugar-free vanilla syrup', 'syrup', 'ing-vanilla-sf', PUMP, null, 6, 70],
  ['opt-syrup-caramel', 'Caramel syrup', 'syrup', 'ing-caramel-syrup', PUMP, null, 6, 70], ['opt-syrup-sf-caramel', 'Sugar-free caramel syrup', 'syrup', 'ing-caramel-sf', PUMP, null, 6, 70],
  ['opt-syrup-hazelnut', 'Hazelnut syrup', 'syrup', 'ing-hazelnut-syrup', PUMP, null, 6, 70],
  ['opt-syrup-toffee', 'Toffee syrup', 'syrup', 'ing-toffee-syrup', PUMP, null, 6, 70, {introduced_on:'2024-11-01', discontinued_on:'2026-01-31'}],
  ['opt-syrup-cinnamon', 'Cinnamon syrup', 'syrup', 'ing-cinnamon-syrup', PUMP, null, 6, 70], ['opt-syrup-brown-sugar', 'Brown sugar syrup', 'syrup', 'ing-brown-sugar-syrup', PUMP, null, 6, 70],
  ['opt-syrup-raspberry', 'Raspberry syrup', 'syrup', 'ing-raspberry-syrup', PUMP, null, 6, 70], ['opt-syrup-peppermint', 'Peppermint syrup', 'syrup', 'ing-peppermint-syrup', PUMP, null, 6, 70],
  ['opt-syrup-classic', 'Cane sugar syrup', 'syrup', 'ing-classic-syrup', PUMP, null, 6, 0], ['opt-syrup-coconut', 'Coconut syrup', 'syrup', 'ing-coconut-syrup', PUMP, null, 6, 70],
  ['opt-syrup-almond', 'Almond syrup', 'syrup', 'ing-almond-syrup', PUMP, null, 6, 70], ['opt-syrup-honey', 'Honey blend', 'syrup', 'ing-honey', PUMP, null, 6, 70],
  ['opt-syrup-lavender', 'Lavender syrup', 'syrup', 'ing-lavender-syrup', PUMP, null, 6, 85, {season_id:'season-spring-2025'}],
  ['opt-syrup-apple-spice', 'Apple spice syrup', 'syrup', 'ing-apple-spice-syrup', PUMP, null, 6, 85, {season_id:'season-fall-2025'}],
  ['opt-syrup-cardamom', 'Orange cardamom syrup', 'syrup', 'ing-cardamom-syrup', PUMP, null, 6, 85, {season_id:'season-holiday-2025'}],
  ['opt-syrup-honey-almond', 'Honey almond syrup', 'syrup', 'ing-honey-almond-syrup', PUMP, null, 6, 85, {season_id:'season-spring-2026'}],
  ['opt-syrup-maple-pecan', 'Maple pecan syrup', 'syrup', 'ing-maple-pecan-syrup', PUMP, null, 6, 85, {season_id:'season-fall-2026'}],
  ['opt-syrup-gingerbread', 'Gingerbread syrup', 'syrup', 'ing-gingerbread-syrup', PUMP, null, 6, 85, {season_id:'season-holiday-2026'}],
  ['opt-sauce-mocha', 'Mocha sauce', 'sauce', 'ing-mocha-sauce', SAUCE, null, 4, 75], ['opt-sauce-white', 'White chocolate sauce', 'sauce', 'ing-white-sauce', SAUCE, null, 4, 75],
  ['opt-sauce-caramel', 'Caramel sauce', 'sauce', 'ing-caramel-sauce', SAUCE, null, 4, 75], ['opt-sauce-dark', 'Dark chocolate sauce', 'sauce', 'ing-dark-choc-sauce', SAUCE, null, 4, 75],
  ['opt-sweet-none', 'Unsweetened', 'sweetness', null, null, 'syrup', 1, 0], ['opt-sweet-half', 'Half sweet', 'sweetness', null, null, null, 1, 0],
  ['opt-sweet-stevia', 'Stevia', 'sweetness', 'ing-stevia', SML(1, 1, 1), null, 3, 0], ['opt-sweet-raw', 'Raw sugar', 'sweetness', 'ing-raw-sugar', SML(4, 4, 4), null, 4, 0],
  ['opt-sweet-honey', 'Honey packet', 'sweetness', 'ing-honey', SML(10, 10, 10), null, 3, 0],
  ['opt-temp-extra-hot', 'Extra hot', 'temperature', null, null, null, 1, 0], ['opt-temp-warm', 'Warm, not hot', 'temperature', null, null, null, 1, 0],
  ['opt-temp-kids', 'Kids\' temperature', 'temperature', null, null, null, 1, 0],
  ['opt-ice-light', 'Light ice', 'ice', null, null, null, 1, 0], ['opt-ice-none', 'No ice', 'ice', null, null, 'ice', 1, 0], ['opt-ice-extra', 'Extra ice', 'ice', 'ing-ice', SML(40, 50, 60), null, 1, 0],
  ['opt-foam-sweet', 'Sweet cream cold foam', 'cold_foam', 'ing-sweet-cream-foam', FOAM, null, 1, 95], ['opt-foam-oat', 'Oat cold foam', 'cold_foam', 'ing-oat-foam', FOAM, null, 1, 95],
  ['opt-foam-chocolate', 'Chocolate cream cold foam', 'cold_foam', 'ing-chocolate-foam', FOAM, null, 1, 105],
  ['opt-foam-salted-caramel', 'Salted caramel cold foam', 'cold_foam', 'ing-salted-caramel-foam', FOAM, null, 1, 105],
  ['opt-foam-lavender', 'Lavender cream cold foam', 'cold_foam', 'ing-sweet-cream-foam', FOAM, null, 1, 105, {season_id:'season-spring-2025'}],
  ['opt-topping-whip', 'Whipped cream', 'topping', 'ing-whipped-cream', SML(20, 25, 30), null, 1, 50], ['opt-topping-cinnamon', 'Cinnamon dusting', 'topping', 'ing-cinnamon', SML(1, 1, 1), null, 1, 0],
  ['opt-topping-cocoa', 'Cocoa dusting', 'topping', 'ing-cocoa', SML(1, 1, 1), null, 1, 0], ['opt-topping-caramel', 'Caramel drizzle', 'topping', 'ing-caramel-sauce', SML(8, 10, 12), null, 1, 60],
  ['opt-topping-cookie', 'Cookie crumble', 'topping', 'ing-cookie-crumble', SML(5, 6, 7), null, 1, 60, {discontinued_on:'2026-12-14'}],
  ['opt-topping-nutmeg', 'Nutmeg dusting', 'topping', 'ing-nutmeg', SML(1, 1, 1), null, 1, 0], ['opt-topping-sea-salt', 'Sea salt', 'topping', 'ing-sea-salt', SML(1, 1, 1), null, 1, 0],
  ['opt-topping-gingerbread', 'Gingerbread crumble', 'topping', 'ing-gingerbread-crumble', SML(6, 8, 10), null, 1, 60, {season_id:'season-holiday-2026'}],
  ['opt-warmed', 'Warmed', 'food', null, null, null, 1, 0], ['opt-food-butter', 'Butter', 'food', 'ing-butter', ONE(10), null, 2, 0], ['opt-food-jam', 'Strawberry jam', 'food', 'ing-jam', ONE(20), null, 2, 50],
  ['opt-food-cream-cheese', 'Cream cheese', 'food', 'ing-cream-cheese', ONE(30), null, 2, 75], ['opt-food-egg', 'Extra egg', 'food', 'ing-egg', ONE(50), null, 1, 150],
  ['opt-food-bacon', 'Add bacon', 'food', 'ing-bacon', ONE(20), null, 1, 175], ['opt-food-avocado', 'Avocado spread', 'food', 'ing-avocado', ONE(40), null, 1, 200],
  ['opt-food-hot-sauce', 'Hot sauce', 'food', 'ing-hot-sauce', ONE(5), null, 1, 0], ['opt-food-honey', 'Honey drizzle', 'food', 'ing-honey', ONE(10), null, 1, 0]
];

const MILKS = ['opt-milk-whole', 'opt-milk-nonfat', 'opt-milk-oat', 'opt-milk-almond', 'opt-milk-soy', 'opt-milk-coconut', 'opt-milk-macadamia', 'opt-milk-breve'];
const MILKS_FROM = def => ['opt-milk-2pct', ...MILKS].filter(id => id !== def);
const SPLASHES = ['opt-splash-milk', 'opt-splash-oat', 'opt-splash-cream', 'opt-splash-heavy'];
const SHOTS = ['opt-shot-extra', 'opt-shot-decaf', 'opt-shot-blonde', 'opt-shot-ristretto', 'opt-shot-long'];
const SYRUPS = ['opt-syrup-vanilla', 'opt-syrup-sf-vanilla', 'opt-syrup-caramel', 'opt-syrup-sf-caramel', 'opt-syrup-hazelnut', 'opt-syrup-toffee', 'opt-syrup-cinnamon',
  'opt-syrup-brown-sugar', 'opt-syrup-raspberry', 'opt-syrup-peppermint', 'opt-syrup-classic', 'opt-syrup-coconut', 'opt-syrup-almond', 'opt-syrup-honey', 'opt-syrup-lavender',
  'opt-syrup-apple-spice', 'opt-syrup-cardamom', 'opt-syrup-honey-almond', 'opt-syrup-maple-pecan', 'opt-syrup-gingerbread'];
const SAUCES = ['opt-sauce-mocha', 'opt-sauce-white', 'opt-sauce-caramel', 'opt-sauce-dark'];
const SWEET = ['opt-sweet-none', 'opt-sweet-half', 'opt-sweet-stevia', 'opt-sweet-raw', 'opt-sweet-honey'];
const TEMP = ['opt-temp-extra-hot', 'opt-temp-warm', 'opt-temp-kids'];
const ICES = ['opt-ice-light', 'opt-ice-none', 'opt-ice-extra'];
const FOAMS = ['opt-foam-sweet', 'opt-foam-oat', 'opt-foam-chocolate', 'opt-foam-salted-caramel', 'opt-foam-lavender'];
const TOPS = ['opt-topping-whip', 'opt-topping-cinnamon', 'opt-topping-cocoa', 'opt-topping-caramel', 'opt-topping-cookie', 'opt-topping-nutmeg', 'opt-topping-sea-salt', 'opt-topping-gingerbread'];
const g = (group, option_ids, max = 1) => ({group, option_ids, max, default:null});
const r = (ingredient_id, role, amount, removable = false) => ({ingredient_id, role, amount, removable});
const HOT_LATTE = def => [g('milk', MILKS_FROM(def)), g('shot', SHOTS, 2), g('syrup', SYRUPS, 2), g('sweetness', SWEET), g('temperature', TEMP), g('topping', TOPS, 2)];
const ICED_LATTE = def => [g('milk', MILKS_FROM(def)), g('shot', SHOTS, 2), g('syrup', SYRUPS, 2), g('cold_foam', FOAMS), g('ice', ICES), g('sweetness', SWEET)];
const BREWED = [g('milk', SPLASHES), g('syrup', SYRUPS, 2), g('sweetness', SWEET), g('temperature', TEMP)];
const WARM = opts => [g('food', opts, opts.length > 2 ? 3 : 2)];
// [id, name, category, sizes, temperature, base prices (pl-2026-10), recipe, groups, extra {season_id, introduced_on, discontinued_on}]
const ITEMS = [
  ['itm-drip', 'Drip Coffee', 'brewed', 'SML', 'hot', [339, 379, 419], [r('ing-coffee-brewed', 'coffee', SML(240, 355, 473))], BREWED],
  ['itm-drip-decaf', 'Decaf Drip Coffee', 'brewed', 'SML', 'hot', [339, 379, 419], [r('ing-coffee-decaf', 'coffee', SML(240, 355, 473))], BREWED],
  ['itm-dark-roast', 'Dark Roast Coffee', 'brewed', 'SML', 'hot', [349, 389, 429], [r('ing-coffee-dark', 'coffee', SML(240, 355, 473))], BREWED],
  ['itm-cafe-au-lait', 'Cafe au Lait', 'brewed', 'SML', 'hot', [395, 445, 495], [r('ing-coffee-brewed', 'coffee', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(120, 180, 240))],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('syrup', SYRUPS, 2), g('sweetness', SWEET), g('temperature', TEMP)]],
  ['itm-cold-brew', 'Cold Brew', 'cold_brew', 'SML', 'iced', [525, 575, 625], [r('ing-cold-brew', 'coffee', SML(300, 400, 500)), r('ing-ice', 'ice', ICE, true)],
    [g('syrup', SYRUPS, 2), g('milk', SPLASHES), g('cold_foam', FOAMS), g('ice', ICES), g('sweetness', SWEET)]],
  ['itm-cold-brew-honey', 'Honey Cream Cold Brew', 'cold_brew', 'SML', 'iced', [575, 625, 675], [r('ing-cold-brew', 'coffee', SML(280, 360, 450)), r('ing-honey', 'syrup', SML(10, 15, 20)),
    r('ing-heavy-cream', 'cream', SML(20, 30, 40), true), r('ing-ice', 'ice', ICE, true)], [g('syrup', SYRUPS, 2), g('cold_foam', FOAMS), g('ice', ICES), g('sweetness', SWEET)]],
  ['itm-nitro', 'Nitro Cold Brew', 'cold_brew', 'ML', 'iced', [null, 595, 645], [r('ing-nitro', 'coffee', SML(0, 400, 500))], [g('cold_foam', FOAMS), g('syrup', SYRUPS, 2), g('sweetness', SWEET)]],
  ['itm-espresso', 'Espresso', 'espresso', 'one', 'hot', [295], [r('ing-espresso', 'espresso', ONE(60))], [g('shot', SHOTS, 2), g('syrup', SYRUPS, 1), g('sweetness', SWEET)]],
  ['itm-americano', 'Americano', 'espresso', 'SML', 'hot', [365, 415, 465], [r('ing-espresso', 'espresso', SML(60, 90, 120)), r('ing-water', 'water', SML(180, 265, 350))],
    [g('shot', SHOTS, 2), g('syrup', SYRUPS, 2), g('milk', SPLASHES), g('sweetness', SWEET), g('temperature', TEMP)]],
  ['itm-latte', 'Latte', 'espresso', 'SML', 'hot', [495, 545, 595], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK)], HOT_LATTE('opt-milk-2pct')],
  ['itm-latte-iced', 'Iced Latte', 'espresso', 'SML', 'iced', [515, 565, 615], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK_ICED), r('ing-ice', 'ice', ICE, true)],
    ICED_LATTE('opt-milk-2pct')],
  ['itm-cappuccino', 'Cappuccino', 'espresso', 'SML', 'hot', [495, 545, 595], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', SML(150, 200, 250))], HOT_LATTE('opt-milk-2pct')],
  ['itm-flat-white', 'Flat White', 'espresso', 'SML', 'hot', [525, 575, 625], [r('ing-espresso', 'espresso', SML(45, 90, 90)), r('ing-milk-whole', 'milk', SML(180, 240, 300))],
    HOT_LATTE('opt-milk-whole')],
  ['itm-cortado', 'Cortado', 'espresso', 'one', 'hot', [425], [r('ing-espresso', 'espresso', ONE(60)), r('ing-milk-whole', 'milk', ONE(60))],
    [g('milk', MILKS_FROM('opt-milk-whole')), g('shot', SHOTS, 2)], {introduced_on:'2025-08-04'}],
  ['itm-mocha', 'Mocha', 'espresso', 'SML', 'hot', [600, 650, 700], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK), r('ing-mocha-sauce', 'sauce', SML(30, 45, 60)),
    r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)], [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('temperature', TEMP), g('topping', TOPS, 2)]],
  ['itm-mocha-iced', 'Iced Mocha', 'espresso', 'SML', 'iced', [620, 670, 720], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK_ICED), r('ing-mocha-sauce', 'sauce', SML(30, 45, 60)),
    r('ing-ice', 'ice', ICE, true), r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('ice', ICES), g('cold_foam', FOAMS), g('topping', TOPS, 2)]],
  ['itm-caramel-latte', 'Caramel Latte', 'espresso', 'SML', 'hot', [545, 595, 645], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK), r('ing-caramel-syrup', 'syrup', SML(20, 30, 40)),
    r('ing-caramel-sauce', 'topping', SML(8, 10, 12), true)], HOT_LATTE('opt-milk-2pct')],
  ['itm-honey-oat-latte', 'Iced Honey Oat Latte', 'espresso', 'SML', 'iced', [565, 615, 665], [r('ing-espresso-blonde', 'espresso', ESP), r('ing-oat-milk', 'milk', MILK_ICED),
    r('ing-honey', 'syrup', SML(10, 15, 20)), r('ing-ice', 'ice', ICE, true)], ICED_LATTE('opt-milk-oat')],
  ['itm-chai-hot', 'Chai Latte', 'chai', 'SML', 'hot', [495, 545, 595], [r('ing-chai-concentrate', 'chai', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(120, 180, 240))],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('syrup', SYRUPS, 2), g('temperature', TEMP), g('topping', TOPS, 2)]],
  ['itm-chai-iced', 'Iced Chai Latte', 'chai', 'SML', 'iced', [495, 545, 595], [r('ing-chai-concentrate', 'chai', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(100, 150, 200)),
    r('ing-ice', 'ice', ICE, true)], [g('milk', MILKS_FROM('opt-milk-2pct')), g('cold_foam', FOAMS), g('syrup', SYRUPS, 2), g('ice', ICES)]],
  ['itm-dirty-chai', 'Dirty Chai', 'chai', 'SML', 'hot', [575, 625, 675], [r('ing-chai-concentrate', 'chai', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(120, 160, 220)),
    r('ing-espresso', 'espresso', SML(30, 30, 60))], [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('syrup', SYRUPS, 2), g('temperature', TEMP)], {introduced_on:'2025-05-05'}],
  ['itm-tea-hot', 'Hot Tea', 'tea', 'SML', 'hot', [290, 330, 370], [r('ing-tea-black', 'tea', SML(240, 355, 473))], [g('sweetness', SWEET), g('milk', SPLASHES)]],
  ['itm-tea-green', 'Green Tea', 'tea', 'SML', 'hot', [290, 330, 370], [r('ing-tea-green', 'tea', SML(240, 355, 473))], [g('sweetness', SWEET)]],
  ['itm-tea-herbal', 'Chamomile Mint Tea', 'tea', 'SML', 'hot', [290, 330, 370], [r('ing-tea-herbal', 'tea', SML(240, 355, 473))], [g('sweetness', SWEET)]],
  ['itm-tea-iced', 'Iced Black Tea', 'tea', 'SML', 'iced', [295, 345, 395], [r('ing-tea-iced', 'tea', SML(300, 400, 500)), r('ing-ice', 'ice', ICE, true)],
    [g('sweetness', SWEET), g('syrup', SYRUPS, 2), g('ice', ICES)]],
  ['itm-matcha-latte', 'Matcha Latte', 'tea', 'SML', 'hot', [495, 545, 595], [r('ing-matcha', 'matcha', SML(3, 4, 5)), r('ing-milk-2pct', 'milk', MILK), r('ing-classic-syrup', 'syrup', SML(10, 15, 20))],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('syrup', SYRUPS, 2), g('sweetness', SWEET), g('temperature', TEMP)]],
  ['itm-cooler-berry', 'Berry Hibiscus Cooler', 'refresher', 'SML', 'iced', [445, 495, 545], [r('ing-berry-base', 'base', SML(240, 330, 420)), r('ing-ice', 'ice', ICE, true)],
    [g('ice', ICES), g('sweetness', SWEET)]],
  ['itm-cooler-mango', 'Mango Ginger Cooler', 'refresher', 'SML', 'iced', [445, 495, 545], [r('ing-mango-base', 'base', SML(240, 330, 420)), r('ing-ice', 'ice', ICE, true)],
    [g('ice', ICES), g('sweetness', SWEET)]],
  ['itm-lemonade', 'Lemonade', 'refresher', 'SML', 'iced', [345, 395, 445], [r('ing-lemonade', 'base', SML(300, 400, 500)), r('ing-ice', 'ice', ICE, true)], [g('syrup', SYRUPS, 2), g('ice', ICES)]],
  ['itm-blended-mocha', 'Mocha Blended', 'blended', 'SML', 'iced', [595, 645, 695], [r('ing-blended-base', 'base', SML(240, 330, 420)), r('ing-espresso', 'espresso', SML(30, 30, 60)),
    r('ing-mocha-sauce', 'sauce', SML(30, 45, 60)), r('ing-ice', 'ice', ICE), r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('topping', TOPS, 2)]],
  ['itm-blended-caramel', 'Caramel Blended', 'blended', 'SML', 'iced', [595, 645, 695], [r('ing-blended-base', 'base', SML(240, 330, 420)), r('ing-caramel-syrup', 'syrup', SML(20, 30, 40)),
    r('ing-ice', 'ice', ICE), r('ing-whipped-cream', 'topping', SML(20, 25, 30), true), r('ing-caramel-sauce', 'drizzle', SML(8, 10, 12), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('topping', TOPS, 2)]],
  ['itm-blended-strawberry', 'Strawberry Cream Blended', 'blended', 'SML', 'iced', [575, 625, 675], [r('ing-creme-base', 'base', SML(240, 330, 420)),
    r('ing-strawberry-puree', 'fruit', SML(30, 45, 60)), r('ing-ice', 'ice', ICE), r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('topping', TOPS, 2)], {discontinued_on:'2026-04-06'}],
  ['itm-croissant', 'Butter Croissant', 'bakery', 'one', 'none', [375], [r('ing-croissant', 'pastry', ONE(70))], WARM(['opt-warmed', 'opt-food-butter', 'opt-food-jam'])],
  ['itm-choc-croissant', 'Chocolate Croissant', 'bakery', 'one', 'none', [415], [r('ing-choc-croissant', 'pastry', ONE(80))], WARM(['opt-warmed'])],
  ['itm-muffin', 'Blueberry Muffin', 'bakery', 'one', 'none', [365], [r('ing-muffin', 'pastry', ONE(113))], WARM(['opt-warmed', 'opt-food-butter'])],
  ['itm-scone', 'Cranberry Orange Scone', 'bakery', 'one', 'none', [365], [r('ing-scone', 'pastry', ONE(120))], WARM(['opt-warmed', 'opt-food-butter', 'opt-food-jam'])],
  ['itm-banana-bread', 'Banana Walnut Bread', 'bakery', 'one', 'none', [395], [r('ing-banana-bread', 'pastry', ONE(110))], WARM(['opt-warmed', 'opt-food-butter'])],
  ['itm-cinnamon-roll', 'Cinnamon Roll', 'bakery', 'one', 'none', [425], [r('ing-cinnamon-roll', 'pastry', ONE(130))], WARM(['opt-warmed']), {introduced_on:'2025-11-03'}],
  ['itm-bagel', 'Everything Bagel', 'bakery', 'one', 'none', [295], [r('ing-bagel', 'bread', ONE(105))], WARM(['opt-warmed', 'opt-food-cream-cheese', 'opt-food-butter', 'opt-food-avocado'])],
  ['itm-egg-sandwich', 'Egg & Cheddar Sandwich', 'breakfast', 'one', 'none', [545], [r('ing-egg-sandwich', 'sandwich', ONE(150))],
    WARM(['opt-warmed', 'opt-food-egg', 'opt-food-bacon', 'opt-food-hot-sauce'])],
  ['itm-bacon-biscuit', 'Bacon & Egg Biscuit', 'breakfast', 'one', 'none', [595], [r('ing-bacon-biscuit', 'sandwich', ONE(160))], WARM(['opt-warmed', 'opt-food-egg', 'opt-food-hot-sauce'])],
  ['itm-egg-cups', 'Spinach Feta Egg Cups', 'breakfast', 'one', 'none', [525], [r('ing-egg-cups', 'eggs', ONE(130))], WARM(['opt-warmed', 'opt-food-hot-sauce']), {introduced_on:'2026-02-02'}],
  ['itm-oatmeal', 'Steel-Cut Oatmeal', 'breakfast', 'one', 'none', [395], [r('ing-oatmeal', 'oats', ONE(240))], WARM(['opt-food-honey', 'opt-food-butter'])],
  ['itm-burrito', 'Breakfast Burrito', 'breakfast', 'one', 'none', [625], [r('ing-burrito', 'wrap', ONE(220))], WARM(['opt-warmed', 'opt-food-avocado', 'opt-food-hot-sauce'])],
  ['itm-turkey-pesto', 'Turkey Pesto Panini', 'lunch', 'one', 'none', [945], [r('ing-turkey-pesto', 'sandwich', ONE(230))], WARM(['opt-warmed'])],
  ['itm-chicken-wrap', 'Chicken Caesar Wrap', 'lunch', 'one', 'none', [895], [r('ing-chicken-wrap', 'wrap', ONE(220))], []],
  ['itm-caprese', 'Tomato Mozzarella Panini', 'lunch', 'one', 'none', [875], [r('ing-caprese', 'sandwich', ONE(210))], WARM(['opt-warmed', 'opt-food-avocado'])],
  ['itm-protein-box', 'Cheese, Fruit & Nut Box', 'lunch', 'one', 'none', [775], [r('ing-protein-box', 'box', ONE(200))], []],
  ['itm-beans-house', 'House Blend Beans, 12 oz', 'beans', 'one', 'none', [1695], [r('ing-beans-house', 'beans', ONE(340))], []],
  ['itm-beans-dark', 'Dark Roast Beans, 12 oz', 'beans', 'one', 'none', [1695], [r('ing-beans-dark', 'beans', ONE(340))], []],
  ['itm-beans-decaf', 'Decaf Beans, 12 oz', 'beans', 'one', 'none', [1695], [r('ing-beans-decaf', 'beans', ONE(340))], []],
  ['itm-beans-single', 'Single-Origin Beans, 12 oz', 'beans', 'one', 'none', [1895], [r('ing-beans-single', 'beans', ONE(340))], []],
  ['itm-cookie', 'Oat Chocolate Cookie', 'snack', 'one', 'none', [325], [r('ing-cookie-dough', 'cookie', ONE(80))], []],
  ['itm-granola-bar', 'Granola Bar', 'snack', 'one', 'none', [275], [r('ing-granola-bar', 'bar', ONE(50))], []],
  ['itm-fruit-cup', 'Fruit Cup', 'snack', 'one', 'none', [395], [r('ing-fruit', 'fruit', ONE(150))], []],
  ['itm-chips', 'Kettle Chips', 'snack', 'one', 'none', [225], [r('ing-chips', 'chips', ONE(45))], []],
  ['itm-lavender-latte', 'Lavender Honey Latte', 'espresso', 'SML', 'hot', [575, 625, 675], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK),
    r('ing-lavender-syrup', 'syrup', SML(20, 30, 40)), r('ing-honey', 'honey', SML(5, 10, 10), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('temperature', TEMP), g('cold_foam', FOAMS)], {season_id:'season-spring-2025'}],
  ['itm-coconut-cold-brew', 'Coconut Cold Brew', 'cold_brew', 'SML', 'iced', [575, 625, 675], [r('ing-cold-brew', 'coffee', SML(280, 360, 450)), r('ing-coconut-syrup', 'syrup', SML(20, 30, 40)),
    r('ing-coconut-milk', 'milk', SML(30, 40, 50)), r('ing-ice', 'ice', ICE, true)], [g('cold_foam', FOAMS), g('ice', ICES)], {season_id:'season-summer-2025'}],
  ['itm-apple-chai', 'Spiced Apple Chai', 'chai', 'SML', 'hot', [545, 595, 645], [r('ing-chai-concentrate', 'chai', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(120, 160, 220)),
    r('ing-apple-spice-syrup', 'syrup', SML(20, 30, 40)), r('ing-cinnamon', 'topping', SML(1, 1, 1), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('temperature', TEMP), g('topping', TOPS, 2)], {season_id:'season-fall-2025'}],
  ['itm-cardamom-mocha', 'Orange Cardamom Mocha', 'espresso', 'SML', 'hot', [625, 675, 725], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK),
    r('ing-mocha-sauce', 'sauce', SML(30, 45, 60)), r('ing-cardamom-syrup', 'syrup', SML(10, 20, 30)), r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)],
    [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('temperature', TEMP), g('topping', TOPS, 2)], {season_id:'season-holiday-2025'}],
  ['itm-honey-almond-latte', 'Honey Almond Latte', 'espresso', 'SML', 'hot', [575, 625, 675], [r('ing-espresso', 'espresso', ESP), r('ing-almond-milk', 'milk', MILK),
    r('ing-honey-almond-syrup', 'syrup', SML(20, 30, 40))], [g('milk', MILKS_FROM('opt-milk-almond')), g('shot', SHOTS, 2), g('temperature', TEMP)], {season_id:'season-spring-2026'}],
  ['itm-watermelon-cooler', 'Watermelon Mint Cooler', 'refresher', 'SML', 'iced', [475, 525, 575], [r('ing-watermelon-base', 'base', SML(240, 330, 420)), r('ing-ice', 'ice', ICE, true)],
    [g('ice', ICES), g('sweetness', SWEET)], {season_id:'season-summer-2026'}],
  ['itm-maple-pecan-latte', 'Maple Pecan Latte', 'espresso', 'SML', 'hot', [575, 625, 675], [r('ing-espresso', 'espresso', ESP), r('ing-milk-2pct', 'milk', MILK),
    r('ing-maple-pecan-syrup', 'syrup', SML(20, 30, 40))], [g('milk', MILKS_FROM('opt-milk-2pct')), g('shot', SHOTS, 2), g('temperature', TEMP), g('topping', TOPS, 2)],
    {season_id:'season-fall-2026'}],
  ['itm-gingerbread-oat-latte', 'Gingerbread Oat Latte', 'espresso', 'SML', 'hot', [595, 645, 695], [r('ing-espresso', 'espresso', ESP), r('ing-oat-milk', 'milk', MILK),
    r('ing-gingerbread-syrup', 'syrup', SML(20, 30, 40))], [g('milk', ['opt-milk-2pct', 'opt-milk-whole', 'opt-milk-nonfat', 'opt-milk-almond', 'opt-milk-soy']), g('shot', SHOTS, 2),
    g('temperature', TEMP), g('topping', TOPS, 2)], {season_id:'season-holiday-2026'}]
];
const SEASONS = [['season-spring-2025', 'Spring 2025', '2025-03-20', '2025-05-31'], ['season-summer-2025', 'Summer 2025', '2025-06-01', '2025-08-31'],
  ['season-fall-2025', 'Fall 2025', '2025-09-04', '2025-11-30'], ['season-holiday-2025', 'Holiday 2025', '2025-11-06', '2026-01-06'],
  ['season-spring-2026', 'Spring 2026', '2026-03-19', '2026-05-31'], ['season-summer-2026', 'Summer 2026', '2026-06-01', '2026-08-31'],
  ['season-fall-2026', 'Fall 2026', '2026-09-03', '2026-11-30'], ['season-holiday-2026', 'Holiday 2026', '2026-11-05', '2027-01-06']];
const CATEGORY_NAMES = {brewed:'Brewed coffee', cold_brew:'Cold brew', espresso:'Espresso drinks', chai:'Chai', tea:'Tea', refresher:'Coolers and lemonade', blended:'Blended',
  bakery:'Bakery', breakfast:'Breakfast', lunch:'Lunch', beans:'Coffee beans', snack:'Snacks'};
// Price lists: effective dates, item factor against pl-2026-10, option step (cents off options of 50 cents or more), and the
// Source-anchored medium drip and cold brew (DESIGN.md section 8).
const LISTS = [['pl-2025-01', '2025-01-01', 0.92, 15, 350, 536], ['pl-2025-10', '2025-10-06', 0.945, 10, 357, 553], ['pl-2026-02', '2026-02-02', 0.965, 5, 365, 558],
  ['pl-2026-10', '2026-10-05', 1, 0, 379, 575]];
const CHANGES = [['itm-lavender-latte', 'introduce'], ['itm-dirty-chai', 'introduce'], ['itm-coconut-cold-brew', 'introduce'], ['itm-cortado', 'introduce'],
  ['opt-milk-macadamia', 'introduce'], ['itm-apple-chai', 'introduce'], ['itm-cinnamon-roll', 'introduce'], ['itm-cardamom-mocha', 'introduce'],
  ['opt-syrup-toffee', 'discontinue'], ['itm-egg-cups', 'introduce'], ['itm-honey-almond-latte', 'introduce'], ['itm-blended-strawberry', 'discontinue'],
  ['itm-watermelon-cooler', 'introduce'], ['itm-maple-pecan-latte', 'introduce'], ['itm-gingerbread-oat-latte', 'introduce'], ['opt-topping-cookie', 'discontinue']];

const round5 = x => Math.round(x / 5) * 5;
const SIZE_KEYS = {SML:['S', 'M', 'L'], ML:['M', 'L'], one:['one']};

// Builds the App state. text(id, spec, provisional) returns the bank text of a brief; root is the package directory.
function build(root, text) {
  const osmJson = readSource(root, 'osm-hours.json'), osm = osmRanges(osmJson), usdaJson = readSource(root, 'usda-kcal.json'), usda = usdaFoods(usdaJson);
  const opmJson = readSource(root, 'opm-holidays.json'), anchorsJson = readSource(root, 'toast-prices.json');
  const opm = opmHolidays(opmJson), anchors = priceAnchors(anchorsJson);
  const unread = [[osmJson && !osm, 'osm-hours.json'], [usdaJson && !usda.size, 'usda-kcal.json'], [opmJson && !opm.size, 'opm-holidays.json'],
    [anchorsJson && !anchors.size, 'toast-prices.json']].filter(([bad]) => bad).map(([, f]) => f);
  if (unread.length) throw new Error('Source files present but not in a shape this generator reads: data/sources/' + unread.join(', data/sources/'));
  const sourcesUsed = {osm:osm ? osm.source_id : null, usda:usda.size, opm:opm.size, price_anchors:anchors.size};

  const stores = STORES.map(s => {
    const description = text('store:' + s.id + ':description', {record_id:s.id, field:'description', kind:'store_description', words:[80, 110], max_chars:1200,
      about:'What the ' + s.name + ' store is like and what to expect when picking up there.',
      facts:{name:s.name, address:s.line1 + ', ' + s.city + ', CO ' + s.postal, pickup_modes:s.modes, curbside_spots:s.spots, on_arrival:s.arrival, setting:s.about}},
    () => s.name + ' is the ' + s.about + '.');
    return {store_id:s.id, name:s.name, address:{line1:s.line1, city:s.city, region:'CO', postal:s.postal}, description, tax_bp:s.tax, lead_min:s.lead, hold_min:s.hold,
      modes:s.modes.slice(), curbside_spots:s.spots, on_arrival:s.arrival, weekly:structuredClone(s.weekly), weekly_source_id:insideRanges(s.weekly, osm) ? osm.source_id : null,
      sold_out:[], opened_on:s.opened, history:[]};
  });

  const calendar = [];
  let cal = 0;
  const entry = (store_id, date, hours, name, note, source_id) => calendar.push({entry_id:'cal-' + String(++cal).padStart(4, '0'), store_id, date, hours, name, note, source_id});
  const chain = [...OPM.map(x => ({date:x[0], name:x[1], hours:x[2], opm:true})), ...CHAIN_EXTRA.map(x => ({date:x[0], name:x[1], hours:x[2], opm:false}))]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const days = [...chain.map(x => ({...x, store_id:null})), ...STORE_DAYS.map(([store_id, date, name, hours, about]) => ({store_id, date, name, hours, about, opm:false}))]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.store_id || '') < (b.store_id || '') ? -1 : 1));
  for (const d of days) {
    const id = 'cal-' + String(cal + 1).padStart(4, '0'), hoursText = d.hours ? 'open ' + d.hours.open + ' to ' + d.hours.close : 'closed all day';
    const who = d.store_id ? STORES.find(s => s.id === d.store_id).name : 'all stores';
    const note = text('calendar:' + id + ':note', {record_id:id, field:'note', kind:'calendar_note', words:[15, 28], max_chars:400,
      about:'A one- or two-sentence notice about special hours on this date.', facts:{date:d.date, weekday:zone.weekday(d.date), occasion:d.name, applies_to:who, hours:hoursText,
        reason:d.about || null}},
    rr => {
      const when = d.hours ? (rr.chance(0.5) ? 'Open ' + clockText(d.hours.open) + ' to ' + clockText(d.hours.close) : 'Hours today: ' + clockText(d.hours.open) + ' to ' + clockText(d.hours.close))
        : rr.pick(['Closed all day.', 'Closed for the day.']);
      return (d.store_id ? who + ': ' : '') + d.name + '. ' + (d.hours ? when + (d.store_id ? '' : ' at every store') + '.' : when) + (d.about ? ' The store is ' + d.about + '.' : '');
    });
    const opmHit = d.opm ? opm.get(d.date) : null;
    entry(d.store_id, d.date, d.hours ? {...d.hours} : null, d.name, note, opmHit ? opmHit.source_id : null);
  }

  const seasons = SEASONS.map(([season_id, name, from, until]) => ({season_id, name, from, until}));
  const seasonOf = id => seasons.find(s => s.season_id === id);
  const ingredients = INGREDIENTS.map(([id, name, unit, contains, may, key, declared = true]) => {
    const fdc = key && FDC[key] ? FDC[key] : null, f = fdc !== null ? usda.get(fdc) : null;
    if (fdc !== null && usda.size && !f) throw new Error(id + ' is mapped to FDC ' + fdc + ', which data/sources/usda-kcal.json does not list');
    const kcal = f ? (unit === 'ml' ? f.kcal_per_100ml : f.kcal_per_100g) : null, sourced = declared && kcal !== null;
    if (f && kcal === null) throw new Error(id + ' is measured in ' + unit + ' but FDC ' + fdc + ' has no kcal per 100 ' + unit);
    return {ingredient_id:id, name, unit, contains:contains.slice(), may_contain:may.slice(), declared, kcal_per_100:sourced ? kcal : null, fdc_id:sourced ? fdc : null,
      source_id:sourced ? f.source_id : null};
  });
  const changeDate = (ref, kind) => {
    const it = ITEMS.find(x => x[0] === ref), op = OPTIONS.find(x => x[0] === ref), extra = (it ? it[8] : op[8]) || {};
    if (kind === 'discontinue') return extra.discontinued_on;
    return extra.season_id ? seasonOf(extra.season_id).from : extra.introduced_on;
  };
  const items = ITEMS.map(([id, name, category, sizes, temperature, , recipe, groups, extra = {}]) => {
    const season = extra.season_id ? seasonOf(extra.season_id) : null;
    const description = text('item:' + id + ':description', {record_id:id, field:'description', kind:'item_description', words:[45, 65], max_chars:600,
      about:'A menu description of this item: what is in it and how it tastes.', facts:{name, category:CATEGORY_NAMES[category], served:temperature,
        recipe:recipe.map(x => (INGREDIENTS.find(i => i[0] === x.ingredient_id) || [, x.ingredient_id])[1]), season:season ? season.name + ' (' + season.from + ' to ' + season.until + ')' : null}},
    rr => itemBlurb(rr, name, category, recipe.map(x => (INGREDIENTS.find(i => i[0] === x.ingredient_id) || [, x.ingredient_id])[1]), season));
    return {item_id:id, name, category, sizes:SIZE_KEYS[sizes].slice(), temperature, recipe:structuredClone(recipe), groups:structuredClone(groups), season_id:extra.season_id || null,
      introduced_on:season ? season.from : extra.introduced_on || '2024-01-08', discontinued_on:extra.discontinued_on || null, description};
  });
  const options = OPTIONS.map(([id, name, group, ingredient_id, amount, replaces_role, max_qty, , extra = {}]) => ({option_id:id, name, group, ingredient_id,
    amount:amount ? structuredClone(amount) : null, replaces_role, max_qty, season_id:extra.season_id || null,
    introduced_on:extra.season_id ? seasonOf(extra.season_id).from : extra.introduced_on || '2024-01-08', discontinued_on:extra.discontinued_on || null}));

  // A list holds every item and option live on some date of its period [effective_on, next effective_on).
  const priceLists = LISTS.map(([id, effective_on, factor, step, drip, cold], k) => {
    const end = k + 1 < LISTS.length ? zone.addDays(LISTS[k + 1][1], -1) : '2027-12-31';
    const live = rec => rec.introduced_on <= end && (rec.discontinued_on === null || rec.discontinued_on > effective_on) &&
      (rec.season_id === null || (seasonOf(rec.season_id).from <= end && seasonOf(rec.season_id).until >= effective_on));
    const itemPrices = {};
    for (const [itemId, , , sizes, , base] of ITEMS) {
      const it = items.find(x => x.item_id === itemId);
      if (!live(it)) continue;
      const keys = SIZE_KEYS[sizes], prices = sizes === 'ML' ? base.slice(1) : base, out = {};
      keys.forEach((size, i) => {out[size] = factor === 1 ? prices[i] : round5(prices[i] * factor);});
      if (itemId === 'itm-drip') Object.assign(out, {S:drip - 40, M:drip, L:drip + 40});
      if (itemId === 'itm-cold-brew') Object.assign(out, {S:cold - 50, M:cold, L:cold + 50});
      itemPrices[itemId] = out;
    }
    const optionPrices = {};
    for (const [optionId, , , , , , , base] of OPTIONS) {
      if (!live(options.find(x => x.option_id === optionId))) continue;
      optionPrices[optionId] = base >= 50 ? base - step : base;
    }
    const src = anchors.get(id) || {};
    for (const [itemId, f] of Object.entries(src)) {
      if (itemPrices[itemId].M !== f.cents) throw new Error(id + ' prices ' + itemId + ' M at ' + itemPrices[itemId].M + ' cents; its source fact says ' + f.cents);
    }
    const sources = ['itm-drip', 'itm-cold-brew'].filter(i => src[i]).map(item_id => ({item_id, size:'M', source_id:src[item_id].source_id}));
    return {price_list_id:id, effective_on, items:itemPrices, options:optionPrices, sources};
  });
  const changes = CHANGES.map(([ref, kind], k) => ({ref, kind, effective_on:changeDate(ref, kind)}))
    .sort((a, b) => (a.effective_on < b.effective_on ? -1 : a.effective_on > b.effective_on ? 1 : 0))
    .map((x, k) => {
      const id = 'chg-' + String(k + 1).padStart(4, '0'), rec = items.find(i => i.item_id === x.ref) || options.find(o => o.option_id === x.ref);
      const note = text('change:' + id + ':note', {record_id:id, field:'note', kind:'menu_change_note', words:[10, 22], max_chars:300,
        about:'A one-line menu notice for this change.', facts:{change:x.kind, name:rec.name, effective_on:x.effective_on}},
      rr => x.kind === 'discontinue' ? rec.name + rr.pick([' leaves the menu.', ' is no longer offered.', ' is retired from the menu.'])
        : rec.name + rr.pick([' joins the menu.', ' is new on the menu.', ' arrives at every store.']));
      return {change_id:id, effective_on:x.effective_on, kind:x.kind, ref:x.ref, note};
    });
  const menu = {categories:Object.entries(CATEGORY_NAMES).map(([category, name]) => ({category, name})), items, options, ingredients, seasons, price_lists:priceLists, changes};
  Object.assign(sourcesUsed, {stores_weekly_sourced:stores.filter(x => x.weekly_source_id !== null).length, ingredients_sourced:ingredients.filter(x => x.source_id !== null).length,
    calendar_sourced:calendar.filter(x => x.source_id !== null).length, price_list_sources:priceLists.reduce((n, p) => n + p.sources.length, 0)});
  return {stores, calendar, menu, sourcesUsed, osmJson};
}

function clockText(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return (h % 12 === 0 ? 12 : h % 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
}
const LEADS = {brewed:['Freshly brewed', 'Brewed all day'], cold_brew:['Steeped slowly', 'Slow-steeped'], espresso:['Made to order', 'Pulled to order'], chai:['Spiced and steamed', 'Warmly spiced'],
  tea:['Steeped to order', 'A simple cup of'], refresher:['Shaken with ice', 'Bright and cold'], blended:['Blended with ice', 'Thick and frosty'], bakery:['Baked fresh each morning', 'From our bakery case'],
  breakfast:['Warm breakfast', 'Ready in a few minutes'], lunch:['Made for lunch', 'A pressed favorite'], beans:['Whole beans for home', 'Roasted for brewing at home'],
  snack:['A small bite', 'Grab and go']};
function itemBlurb(rr, name, category, recipe, season) {
  const lead = rr.pick(LEADS[category]), parts = recipe.slice(0, 3).map(x => x.toLowerCase());
  const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
  return lead + ': ' + list + '.' + (season ? ' Available for ' + season.name + ' only.' : '');
}

module.exports = {build, ACCOUNT, OWNER, PROGRAM, PROFILE, STORED_CARD, STORES, ITEMS, OPTIONS, INGREDIENTS, SEASONS, LISTS, clockText, osmRanges, usdaFoods, opmHolidays, priceAnchors};
