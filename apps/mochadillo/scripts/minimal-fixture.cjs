'use strict';
// Writes fixtures/minimal.json (the smoke fixture the package loads), fixtures/binding.json and fixtures/clock.json, and sets
// contribution/dataset.json expected_counts to records(minimal). Hand-written from DESIGN.md sections 8 and 9: Maren Holt's
// account at 2026-12-03T07:40:00-07:00 with the storyline records the worked examples need. Amounts, lots, ledger entries and
// card transactions are computed by the helpers below, then every pinned fact is asserted before anything is written.
//   node apps/mochadillo/scripts/minimal-fixture.cjs
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const c = require('../src/common.cjs');
const model = require('../src/model.cjs');
const contracts = require('./contracts.cjs');
const {zone, money} = c;
const root = path.resolve(__dirname, '..');
const CLOCK = '2026-12-03T07:40:00-07:00';
const ACCOUNT = 'acct-maren', OWNER = 'person-maren';
const MAX_BYTES = 100 * 1024;

const T = (date, time) => zone.iso(zone.atLocal(date, time));
const plus = (at, minutes) => zone.iso(zone.parse(at) + minutes * zone.MINUTE);
const counters = {ord:0, gc:0, so:0, cl:1350, cr:3, rpt:8, lot:180, pts:640, txn:110, rfd:14, clo:2, cal:0, eg:0, of:0, adj:0, isp:0};
const nextId = prefix => prefix + '-' + String(++counters[prefix]).padStart(4, '0');
let requests = 0, events = 0;
const tool = () => c.toolActor('seed-' + (++requests));
const evt = actor => c.eventActor('seed-evt-' + (++events), actor);
const entry = (at, action, actedBy, detail = null) => ({at, action, acted_by:actedBy, detail});
const PEOPLE = {Maren:'person-maren', Ruth:'person-ruth', Sam:'person-sam', Dana:'person-dana', Luis:'person-luis', Elise:'person-elise', Priya:'person-priya',
  Owen:'person-owen', Mei:'person-mei', Jonah:'person-jonah'};

// ---- program, profile, stored card ---------------------------------------------------------------------------------------
const program = {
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
const profile = {person_id:OWNER, name:'Maren Holt', email:'maren.holt@fairgrove.example', birthday:'12-09', member_since:'2022-03-14', home_store_id:'st-larch',
  time_zone:'America/Denver'};
const storedCard = {brand:'debit', last4:'4417', expires:'2028-05', declines:false};

// ---- stores, calendar, closures ------------------------------------------------------------------------------------------
const days = (weekdays, sat, sun) => ({mon:weekdays, tue:weekdays, wed:weekdays, thu:weekdays, fri:weekdays, sat, sun});
const hours = (open, close) => ({open, close});
const store = (o) => ({store_id:o.id, name:o.name, address:{line1:o.line1, city:o.city || 'Alder Springs', region:'CO', postal:o.postal}, description:o.description,
  tax_bp:o.tax_bp, lead_min:o.lead, hold_min:o.hold, modes:o.modes, curbside_spots:o.spots || 0, on_arrival:o.on_arrival, weekly:o.weekly, weekly_source_id:null,
  sold_out:[], opened_on:o.opened_on, history:[]});
const stores = [
  store({id:'st-larch', name:'Larch & 3rd', line1:'312 Larch Street', postal:'80951', tax_bp:810, lead:8, hold:30, modes:['in_store', 'curbside'], spots:6, on_arrival:true,
    weekly:days(hours('06:00', '19:00'), hours('07:00', '17:00'), hours('07:00', '15:00')), opened_on:'2019-04-02',
    description:'Corner cafe at Larch Street and 3rd Avenue, one block from the Fairgrove office, with six numbered curbside spots along Larch Street.'}),
  store({id:'st-foothill', name:'Foothill', line1:'2150 Foothill Road', postal:'80954', tax_bp:790, lead:7, hold:25, modes:['drive_thru', 'in_store'], on_arrival:true,
    weekly:days(hours('06:00', '21:00'), hours('07:00', '21:00'), hours('07:00', '21:00')), opened_on:'2021-09-15',
    description:'Drive-thru and counter on Foothill Road at the edge of the west-side business park, open late.'}),
  store({id:'st-riverside', name:'Riverside', line1:'48 River Road', postal:'80952', tax_bp:810, lead:6, hold:20, modes:['in_store', 'drive_thru'], on_arrival:false,
    weekly:days(hours('06:30', '18:00'), hours('07:00', '16:00'), null), opened_on:'2017-06-01',
    description:'Small riverfront shop with a single drive-thru lane; closed on Sundays.'}),
  store({id:'st-union', name:'Union Station', line1:'1 Depot Square', postal:'80950', tax_bp:810, lead:6, hold:20, modes:['in_store'], on_arrival:false,
    weekly:days(hours('05:30', '20:00'), hours('05:30', '20:00'), hours('05:30', '20:00')), opened_on:'2020-02-10',
    description:'Counter inside the Union Station concourse for commuters; walk-up pickup only.'}),
  store({id:'st-cottonwood', name:'Cottonwood Plaza', line1:'905 Cottonwood Avenue', city:'Cedar Bluff', postal:'80962', tax_bp:745, lead:9, hold:45,
    modes:['in_store', 'drive_thru', 'curbside'], spots:4, on_arrival:true, weekly:days(hours('06:00', '20:00'), hours('06:00', '20:00'), hours('07:00', '18:00')),
    opened_on:'2023-05-20', description:'Plaza store in Cedar Bluff with a drive-thru, four curbside spots and the longest hold shelf in the chain.'})
];
const storeOf = id => stores.find(s => s.store_id === id);
const calendar = [
  ['2025-12-25', null, 'Christmas Day', 'All stores closed.'],
  ['2026-11-26', null, 'Thanksgiving Day', 'All stores closed.'],
  ['2026-12-24', hours('06:00', '15:00'), 'Christmas Eve', 'All stores close at 3:00 PM.'],
  ['2026-12-25', null, 'Christmas Day', 'All stores closed.'],
  ['2026-12-31', hours('06:00', '17:00'), 'New Year\'s Eve', 'All stores close at 5:00 PM.']
].map(([date, h, name, note]) => ({entry_id:nextId('cal'), store_id:null, date, hours:h, name, note, source_id:null}));
const riverside = storeOf('st-riverside');
const closureEvt = evt('store');
const closures = [{closure_id:nextId('clo'), store_id:'st-riverside', from:T('2026-08-12', '06:30'), until:T('2026-08-12', '10:00'),
  reason:'Water main repair on River Road', ended_at:null, event_id:closureEvt.event_id}];
riverside.history.push(entry(closures[0].from, 'closure_added', closureEvt, {closure_id:closures[0].closure_id, until:closures[0].until}));
const soldEvt = evt('store'), backEvt = evt('store');
riverside.sold_out.push({ref:'opt-milk-oat', since:T('2026-11-20', '07:10'), event_id:soldEvt.event_id, until:T('2026-11-20', '13:30'), until_event_id:backEvt.event_id});
riverside.history.push(entry(T('2026-11-20', '07:10'), 'sold_out', soldEvt, {ref:'opt-milk-oat'}), entry(T('2026-11-20', '13:30'), 'back_in_stock', backEvt, {ref:'opt-milk-oat'}));

// ---- menu ----------------------------------------------------------------------------------------------------------------
const ing = (id, name, unit, contains, may, kcal, declared = true) => ({ingredient_id:id, name, unit, contains, may_contain:may, declared, kcal_per_100:kcal, fdc_id:null,
  source_id:null});
const ingredients = [
  ing('ing-coffee-brewed', 'Brewed coffee', 'ml', [], [], 1), ing('ing-cold-brew', 'Cold brew coffee', 'ml', [], [], 2), ing('ing-espresso', 'Espresso', 'ml', [], [], 9),
  ing('ing-water', 'Water', 'ml', [], [], 0), ing('ing-ice', 'Ice', 'g', [], [], 0), ing('ing-milk-2pct', '2% milk', 'ml', ['milk'], [], 50),
  ing('ing-milk-whole', 'Whole milk', 'ml', ['milk'], [], 61), ing('ing-milk-nonfat', 'Nonfat milk', 'ml', ['milk'], [], 34), ing('ing-oat-milk', 'Oat milk', 'ml', [], ['wheat'], 48),
  ing('ing-almond-milk', 'Almond milk', 'ml', ['tree_nuts'], [], 15), ing('ing-chai-concentrate', 'Chai concentrate', 'ml', [], [], 45),
  ing('ing-tea-black', 'Black tea leaves', 'g', [], [], 1), ing('ing-mocha-sauce', 'Mocha sauce', 'ml', [], ['milk'], 260), ing('ing-whipped-cream', 'Whipped cream', 'g', ['milk'], [], 257),
  ing('ing-vanilla-syrup', 'Vanilla syrup', 'ml', [], [], 260), ing('ing-caramel-syrup', 'Caramel syrup', 'ml', [], [], 270), ing('ing-hazelnut-syrup', 'Hazelnut syrup', 'ml', [], [], 260),
  ing('ing-toffee-syrup', 'Toffee syrup', 'ml', ['milk'], [], 280), ing('ing-maple-pecan-syrup', 'Maple pecan syrup', 'ml', ['tree_nuts'], [], 270),
  ing('ing-gingerbread-syrup', 'Gingerbread syrup', 'ml', [], [], 265), ing('ing-sweet-cream-foam', 'Sweet cream cold foam', 'ml', ['milk'], [], 180),
  ing('ing-oat-foam', 'Oat cold foam', 'ml', [], ['wheat'], 90), ing('ing-berry-base', 'Berry hibiscus base', 'ml', [], [], 40),
  ing('ing-blended-base', 'Blended creme base', 'ml', ['milk'], [], 110), ing('ing-croissant', 'Butter croissant', 'g', ['milk', 'egg', 'wheat'], [], 406),
  ing('ing-muffin', 'Blueberry muffin', 'g', ['milk', 'egg', 'wheat', 'soybeans'], [], 377), ing('ing-egg-sandwich', 'Egg and cheddar on an English muffin', 'g', ['milk', 'egg', 'wheat'], [], 250),
  ing('ing-turkey-pesto', 'Turkey pesto panini', 'g', ['milk', 'tree_nuts', 'wheat'], [], 240), ing('ing-coffee-beans', 'Whole coffee beans', 'g', [], [], null),
  ing('ing-cookie-dough', 'Oat chocolate cookie (bakery partner)', 'g', [], [], null, false)
];
const SML = (s, m, l) => ({S:s, M:m, L:l});
const r = (ingredient_id, role, amount, removable = false) => ({ingredient_id, role, amount, removable});
const g = (group, option_ids, max = 1) => ({group, option_ids, max, default:null});
const MILKS = ['opt-milk-whole', 'opt-milk-nonfat', 'opt-milk-oat', 'opt-milk-almond'], SYRUPS = ['opt-syrup-vanilla', 'opt-syrup-caramel', 'opt-syrup-hazelnut'];
const it = (item_id, name, category, sizes, temperature, recipe, groups, description, extra = {}) => ({item_id, name, category, sizes, temperature, recipe, groups,
  season_id:extra.season_id || null, introduced_on:extra.introduced_on || '2024-01-08', discontinued_on:null, description});
const ESPRESSO = SML(30, 60, 60), MILK = SML(240, 300, 390), ICE = SML(120, 150, 180);
const items = [
  it('itm-drip', 'Drip Coffee', 'brewed', ['S', 'M', 'L'], 'hot', [r('ing-coffee-brewed', 'coffee', SML(240, 355, 473))], [g('syrup', SYRUPS, 2)],
    'House drip brewed through the day.'),
  it('itm-cold-brew', 'Cold Brew', 'cold_brew', ['S', 'M', 'L'], 'iced', [r('ing-cold-brew', 'coffee', SML(300, 400, 500)), r('ing-ice', 'ice', ICE, true)],
    [g('syrup', SYRUPS, 2), g('cold_foam', ['opt-foam-sweet', 'opt-foam-oat']), g('ice', ['opt-ice-light'])], 'Steeped for twenty hours and served over ice.'),
  it('itm-americano', 'Americano', 'espresso', ['S', 'M', 'L'], 'hot', [r('ing-espresso', 'espresso', SML(60, 90, 120)), r('ing-water', 'water', SML(180, 265, 350))],
    [g('shot', ['opt-shot-extra']), g('syrup', SYRUPS, 2)], 'Espresso topped up with hot water.'),
  it('itm-latte', 'Latte', 'espresso', ['S', 'M', 'L'], 'hot', [r('ing-espresso', 'espresso', ESPRESSO), r('ing-milk-2pct', 'milk', MILK)],
    [g('milk', MILKS), g('shot', ['opt-shot-extra']), g('syrup', [...SYRUPS, 'opt-syrup-toffee'], 2), g('temperature', ['opt-temp-extra-hot']), g('topping', ['opt-topping-whip'])],
    'Espresso with steamed 2% milk.'),
  it('itm-latte-iced', 'Iced Latte', 'espresso', ['S', 'M', 'L'], 'iced', [r('ing-espresso', 'espresso', ESPRESSO), r('ing-milk-2pct', 'milk', SML(200, 260, 330)), r('ing-ice', 'ice', ICE, true)],
    [g('milk', MILKS), g('shot', ['opt-shot-extra']), g('syrup', SYRUPS, 2), g('cold_foam', ['opt-foam-sweet', 'opt-foam-oat']), g('ice', ['opt-ice-light'])], 'Espresso and cold 2% milk over ice.'),
  it('itm-mocha', 'Mocha', 'espresso', ['S', 'M', 'L'], 'hot', [r('ing-espresso', 'espresso', ESPRESSO), r('ing-milk-2pct', 'milk', MILK), r('ing-mocha-sauce', 'sauce', SML(30, 45, 60)),
    r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)], [g('milk', MILKS), g('shot', ['opt-shot-extra']), g('temperature', ['opt-temp-extra-hot'])],
    'Espresso, mocha sauce and steamed milk under whipped cream.'),
  it('itm-chai-hot', 'Chai Latte', 'chai', ['S', 'M', 'L'], 'hot', [r('ing-chai-concentrate', 'chai', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(120, 180, 240))],
    [g('milk', MILKS), g('syrup', SYRUPS, 2), g('temperature', ['opt-temp-extra-hot'])], 'Spiced black tea concentrate with steamed milk.'),
  it('itm-chai-iced', 'Iced Chai Latte', 'chai', ['S', 'M', 'L'], 'iced', [r('ing-chai-concentrate', 'chai', SML(120, 180, 240)), r('ing-milk-2pct', 'milk', SML(100, 150, 200)),
    r('ing-ice', 'ice', ICE, true)], [g('milk', MILKS), g('cold_foam', ['opt-foam-sweet', 'opt-foam-oat']), g('syrup', SYRUPS, 2), g('ice', ['opt-ice-light'])],
    'Chai concentrate and cold milk over ice.'),
  it('itm-tea-hot', 'Hot Tea', 'tea', ['S', 'M', 'L'], 'hot', [r('ing-tea-black', 'tea', SML(2, 2, 3)), r('ing-water', 'water', SML(240, 355, 473))], [], 'Black tea steeped to order.'),
  it('itm-refresher-berry', 'Berry Hibiscus Shaker', 'refresher', ['S', 'M', 'L'], 'iced', [r('ing-berry-base', 'base', SML(240, 330, 420)), r('ing-ice', 'ice', ICE, true)],
    [g('ice', ['opt-ice-light'])], 'Berry and hibiscus juice shaken with ice.'),
  it('itm-blended-mocha', 'Mocha Blended', 'blended', ['S', 'M', 'L'], 'iced', [r('ing-blended-base', 'base', SML(240, 330, 420)), r('ing-espresso', 'espresso', SML(30, 30, 60)),
    r('ing-mocha-sauce', 'sauce', SML(30, 45, 60)), r('ing-ice', 'ice', ICE), r('ing-whipped-cream', 'topping', SML(20, 25, 30), true)], [], 'Mocha blended with ice and topped with whipped cream.'),
  it('itm-maple-pecan-latte', 'Maple Pecan Latte', 'espresso', ['S', 'M', 'L'], 'hot', [r('ing-espresso', 'espresso', ESPRESSO), r('ing-milk-2pct', 'milk', MILK),
    r('ing-maple-pecan-syrup', 'syrup', SML(20, 30, 40))], [g('milk', MILKS), g('shot', ['opt-shot-extra']), g('temperature', ['opt-temp-extra-hot'])],
    'Fall latte with maple pecan syrup.', {season_id:'season-fall-2026', introduced_on:'2026-09-03'}),
  it('itm-gingerbread-oat-latte', 'Gingerbread Oat Latte', 'espresso', ['S', 'M', 'L'], 'hot', [r('ing-espresso', 'espresso', ESPRESSO), r('ing-oat-milk', 'milk', MILK),
    r('ing-gingerbread-syrup', 'syrup', SML(20, 30, 40))], [g('milk', ['opt-milk-whole', 'opt-milk-nonfat', 'opt-milk-almond']), g('shot', ['opt-shot-extra']), g('temperature', ['opt-temp-extra-hot'])],
    'Holiday latte made with oat milk and gingerbread syrup.', {season_id:'season-holiday-2026', introduced_on:'2026-11-05'}),
  it('itm-croissant', 'Butter Croissant', 'bakery', ['one'], 'none', [r('ing-croissant', 'pastry', {one:70})], [g('food', ['opt-warmed'])], 'Laminated butter croissant.'),
  it('itm-muffin', 'Blueberry Muffin', 'bakery', ['one'], 'none', [r('ing-muffin', 'pastry', {one:113})], [g('food', ['opt-warmed'])], 'Blueberry muffin with a crumb top.'),
  it('itm-cookie', 'Oat Chocolate Cookie', 'snack', ['one'], 'none', [r('ing-cookie-dough', 'cookie', {one:80})], [], 'Oat and chocolate cookie from a local bakery partner.'),
  it('itm-egg-sandwich', 'Egg & Cheddar Sandwich', 'breakfast', ['one'], 'none', [r('ing-egg-sandwich', 'sandwich', {one:150})], [g('food', ['opt-warmed'])],
    'Egg and aged cheddar on a toasted English muffin.'),
  it('itm-turkey-pesto', 'Turkey Pesto Panini', 'lunch', ['one'], 'none', [r('ing-turkey-pesto', 'sandwich', {one:230})], [g('food', ['opt-warmed'])], 'Pressed turkey, basil pesto and provolone.'),
  it('itm-beans-house', 'House Blend Beans, 12 oz', 'beans', ['one'], 'none', [r('ing-coffee-beans', 'beans', {one:340})], [], 'Whole-bean house blend, medium roast.')
];
const opt = (option_id, name, group, ingredient_id, amount, replaces_role, max_qty, extra = {}) => ({option_id, name, group, ingredient_id, amount, replaces_role, max_qty,
  season_id:null, introduced_on:extra.introduced_on || '2024-01-08', discontinued_on:extra.discontinued_on || null});
const PUMP = SML(10, 10, 10), FOAM = SML(40, 60, 70);
const options = [
  opt('opt-milk-whole', 'Whole milk', 'milk', 'ing-milk-whole', MILK, 'milk', 1), opt('opt-milk-nonfat', 'Nonfat milk', 'milk', 'ing-milk-nonfat', MILK, 'milk', 1),
  opt('opt-milk-oat', 'Oat milk', 'milk', 'ing-oat-milk', MILK, 'milk', 1), opt('opt-milk-almond', 'Almond milk', 'milk', 'ing-almond-milk', MILK, 'milk', 1),
  opt('opt-shot-extra', 'Extra espresso shot', 'shot', 'ing-espresso', SML(30, 30, 30), null, 3),
  opt('opt-syrup-vanilla', 'Vanilla syrup', 'syrup', 'ing-vanilla-syrup', PUMP, null, 6), opt('opt-syrup-caramel', 'Caramel syrup', 'syrup', 'ing-caramel-syrup', PUMP, null, 6),
  opt('opt-syrup-hazelnut', 'Hazelnut syrup', 'syrup', 'ing-hazelnut-syrup', PUMP, null, 6),
  opt('opt-syrup-toffee', 'Toffee syrup', 'syrup', 'ing-toffee-syrup', PUMP, null, 6, {introduced_on:'2024-11-01', discontinued_on:'2026-01-31'}),
  opt('opt-foam-sweet', 'Sweet cream cold foam', 'cold_foam', 'ing-sweet-cream-foam', FOAM, null, 1), opt('opt-foam-oat', 'Oat cold foam', 'cold_foam', 'ing-oat-foam', FOAM, null, 1),
  opt('opt-ice-light', 'Light ice', 'ice', null, null, null, 1), opt('opt-temp-extra-hot', 'Extra hot', 'temperature', null, null, null, 1),
  opt('opt-topping-whip', 'Whipped cream', 'topping', 'ing-whipped-cream', SML(20, 25, 30), null, 1), opt('opt-warmed', 'Warmed', 'food', null, null, null, 1)
];
const seasons = [{season_id:'season-fall-2026', name:'Fall 2026', from:'2026-09-03', until:'2026-11-30'},
  {season_id:'season-holiday-2026', name:'Holiday 2026', from:'2026-11-05', until:'2027-01-06'}];
const BASE = {'itm-drip':SML(339, 379, 419), 'itm-cold-brew':SML(525, 575, 625), 'itm-americano':SML(365, 415, 465), 'itm-latte':SML(495, 545, 595),
  'itm-latte-iced':SML(515, 565, 615), 'itm-mocha':SML(600, 650, 700), 'itm-chai-hot':SML(495, 545, 595), 'itm-chai-iced':SML(495, 545, 595), 'itm-tea-hot':SML(290, 330, 370),
  'itm-refresher-berry':SML(445, 495, 545), 'itm-blended-mocha':SML(595, 645, 695), 'itm-maple-pecan-latte':SML(575, 625, 675), 'itm-gingerbread-oat-latte':SML(595, 645, 695),
  'itm-croissant':{one:375}, 'itm-muffin':{one:365}, 'itm-cookie':{one:325}, 'itm-egg-sandwich':{one:545}, 'itm-turkey-pesto':{one:945}, 'itm-beans-house':{one:1695}};
const OPTION_BASE = {'opt-milk-whole':0, 'opt-milk-nonfat':0, 'opt-milk-oat':80, 'opt-milk-almond':80, 'opt-shot-extra':100, 'opt-syrup-vanilla':70, 'opt-syrup-caramel':70,
  'opt-syrup-hazelnut':70, 'opt-foam-sweet':95, 'opt-foam-oat':95, 'opt-ice-light':0, 'opt-temp-extra-hot':0, 'opt-topping-whip':50, 'opt-warmed':0};
// Earlier lists are lower by a fixed step; drip and cold brew M follow the Toast anchors (379/365/357 and 575/558/553).
const STEP = {'pl-2026-02':{items:15, options:5, drip:14, cold:17}, 'pl-2025-10':{items:25, options:10, drip:22, cold:22}};
function priceList(id, effective_on, without) {
  const s = STEP[id] || {items:0, options:0, drip:0, cold:0}, out = {};
  for (const [itemId, sizes] of Object.entries(BASE)) {
    if (without.includes(itemId)) continue;
    const step = itemId === 'itm-drip' ? s.drip : itemId === 'itm-cold-brew' ? s.cold : s.items;
    out[itemId] = Object.fromEntries(Object.entries(sizes).map(([size, cents]) => [size, cents - step]));
  }
  const opts = Object.fromEntries(Object.entries(OPTION_BASE).map(([o, cents]) => [o, cents === 0 ? 0 : cents - s.options]));
  if (id === 'pl-2025-10') opts['opt-syrup-toffee'] = 60;
  return {price_list_id:id, effective_on, items:out, options:opts, sources:[]};
}
const priceLists = [priceList('pl-2025-10', '2025-10-06', ['itm-maple-pecan-latte', 'itm-gingerbread-oat-latte']),
  priceList('pl-2026-02', '2026-02-02', ['itm-gingerbread-oat-latte']), priceList('pl-2026-10', '2026-10-05', [])];
const changes = [
  {change_id:'chg-0001', effective_on:'2026-01-31', kind:'discontinue', ref:'opt-syrup-toffee', note:'Toffee syrup leaves the menu.'},
  {change_id:'chg-0002', effective_on:'2026-09-03', kind:'introduce', ref:'itm-maple-pecan-latte', note:'Fall 2026 seasonal latte.'},
  {change_id:'chg-0003', effective_on:'2026-11-05', kind:'introduce', ref:'itm-gingerbread-oat-latte', note:'Holiday 2026 seasonal latte.'}
];
const CATEGORY_NAMES = {brewed:'Brewed coffee', cold_brew:'Cold brew', espresso:'Espresso drinks', chai:'Chai', tea:'Tea', refresher:'Coolers and lemonade', blended:'Blended',
  bakery:'Bakery', breakfast:'Breakfast', lunch:'Lunch', beans:'Coffee beans', snack:'Snacks'};

const data = {
  account_id:ACCOUNT, owner_person_id:OWNER, sequences:{}, profile, stored_card:storedCard, program, stores, calendar, closures,
  menu:{categories:Object.entries(CATEGORY_NAMES).map(([category, name]) => ({category, name})), items, options, ingredients, seasons, price_lists:priceLists, changes},
  cart:{lines:[], updated_at:null, history:[]}, orders:[], credits:[], lots:[], ledger:[], deficit:0, offers:[], gift_cards:[], card_txns:[], egifts:[], purchases:[], saved:[],
  history:[]
};

// ---- ledger and card helpers ---------------------------------------------------------------------------------------------
function lotExpiry(at) {
  const p = zone.parts(at);
  let y = p.y, m = p.m + 6;
  if (m > 12) {m -= 12; y += 1;}
  return zone.iso(zone.endOfDay(y + '-' + String(m).padStart(2, '0') + '-' + String(zone.lastDayOfMonth(y, m)).padStart(2, '0')));
}
function earn(at, points, ref, kind = 'earned') {
  const lot = {lot_id:nextId('lot'), posted_at:at, expires_at:lotExpiry(at), points, remaining:points, ref};
  data.lots.push(lot);
  data.ledger.push({entry_id:nextId('pts'), posted_at:at, kind, points, ref, lots:[[lot.lot_id, points]]});
  return lot;
}
const card = id => data.gift_cards.find(x => x.gift_card_id === id);
function txn(cardId, at, kind, cents, ref) {
  const cd = card(cardId);
  cd.balance_cents += cents;
  const t = {txn_id:nextId('txn'), gift_card_id:cardId, at, kind, cents, balance_after:cd.balance_cents, status:'posted', ref};
  data.card_txns.push(t);
  return t;
}
function newCard(id, at, fields) {
  const cd = {gift_card_id:id, last4:c.last4(ACCOUNT, id), nickname:'', label:null, status:'active', balance_cents:0, auto_reload:null,
    origin:{kind:'registered', ref:null}, created_at:at, lost_at:null, replaced_by:null, history:[], ...fields};
  data.gift_cards.push(cd);
  return cd;
}
// The rule transitions a write stores before its own change (as src/time-rules.cjs settle does): lot and offer expiry.
function settleBefore(at, trigger) {
  const t = zone.parse(at);
  for (const lot of data.lots.filter(l => l.remaining > 0 && zone.parse(l.expires_at) <= t)) {
    const n = lot.remaining, e = {entry_id:nextId('pts'), posted_at:lot.expires_at, kind:'expired', points:-n, ref:lot.ref, lots:[[lot.lot_id, -n]]};
    lot.remaining = 0;
    data.ledger.push(e);
    c.record(data, lot.expires_at, 'points_expired', c.ruleActor('points_expiry', trigger), {lot_id:lot.lot_id, points:n, entry_id:e.entry_id});
  }
  for (const x of data.offers) {
    if (zone.parse(x.expires_at) <= t && x.uses.length < x.max_uses && !x.history.some(h => h.action === 'expired')) {
      c.record(x, x.expires_at, 'expired', c.ruleActor('offer_expiry', trigger), null);
    }
  }
}

// ---- orders --------------------------------------------------------------------------------------------------------------
// line: [item_id, size, {option_id: qty}, who, qty, discount]; who is a colleague's first name (label, for_name, person_ref)
// or a plain label such as 'Office'.
function placeOrder(o) {
  const placedAt = T(o.date, o.time), st = storeOf(o.store), pl = model.priceListOn(data.menu.price_lists, o.date), actor = tool();
  settleBefore(placedAt, {request_id:actor.request_id});
  const id = o.id, scheduled = Boolean(o.window), ws = scheduled ? T(o.date, o.window) : null;
  const lines = o.lines.map(([itemId, size, opts = {}, who = null, qty = 1, discount = null], k) => {
    const options = Object.entries(opts).map(([option_id, n]) => ({option_id, qty:n}));
    const unit = pl.items[itemId][size] + options.reduce((s, x) => s + pl.options[x.option_id] * x.qty, 0);
    const price = unit * qty, d = discount ? {...discount, cents:discount.cents === 'unit' ? Math.min(unit, program.birthday.cap_cents) : discount.cents, lots:[]} : null;
    const paid = price - (d ? d.cents : 0);
    return {line_id:id + '-' + (k + 1), item_id:itemId, size, options, removed:[], qty, label:who, for_name:PEOPLE[who] ? who : null, person_ref:PEOPLE[who] || null,
      unit_cents:unit, price_cents:price, discount:d, paid_cents:paid, tax_cents:money.taxHalfUp(paid, st.tax_bp), cancelled_qty:0, refunded_cents:0, cancellation:null};
  });
  const sum = k => lines.reduce((s, l) => s + (k === 'discount' ? (l.discount ? l.discount.cents : 0) : l[k]), 0);
  const totals = {subtotal_cents:sum('price_cents'), discount_cents:sum('discount'), tax_cents:sum('tax_cents'), total_cents:sum('paid_cents') + sum('tax_cents')};
  const earned = money.pointsFor(sum('paid_cents')), readyAt = T(o.date, o.ready), pickedAt = T(o.date, o.picked), readyEvt = evt('store');
  const order = {order_id:id, placed_at:placedAt, store_id:st.store_id, mode:o.mode || 'in_store',
    timing:{kind:scheduled ? 'scheduled' : 'asap', window_start:ws, window_end:scheduled ? plus(ws, 5) : null},
    release_at:scheduled ? plus(ws, -st.lead_min) : null, check_in_by:null, quoted_ready_at:scheduled ? ws : plus(placedAt, st.lead_min), ready_at:readyAt,
    hold_until:plus(readyAt, st.hold_min), picked_up_at:pickedAt, status:'picked_up', price_list_id:pl.price_list_id, tax_bp:st.tax_bp, lines, totals,
    tender:o.card ? {kind:'gift_card', gift_card_id:o.card} : {kind:'stored_card', last4:storedCard.last4},
    points:{earned, bonus:0, lot_id:null, redeemed:[], reversed:0}, offer:null, check_in:null, pickup_code:c.pickupCode(ACCOUNT, id), cancellation:null, refunds:[], reports:[],
    history:[entry(placedAt, 'placed', actor, {total_cents:totals.total_cents})]};
  if (scheduled) order.history.push(entry(order.release_at, 'preparing', c.ruleActor('kitchen_release', {event_id:readyEvt.event_id}), {from:'placed'}));
  order.history.push(entry(readyAt, 'ready', readyEvt, null), entry(pickedAt, 'picked_up', evt('store'), null));
  if (earned > 0) order.points.lot_id = earn(placedAt, earned, id).lot_id;
  if (o.card) {
    txn(o.card, placedAt, 'order', -totals.total_cents, id);
    c.record(card(o.card), placedAt, 'charged', actor, {order_id:id, cents:totals.total_cents});
  }
  const offerLine = lines.find(l => l.discount && l.discount.kind === 'offer');
  if (offerLine) {
    const used = data.offers.find(x => x.offer_id === offerLine.discount.ref);
    order.offer = {offer_id:used.offer_id, line_id:offerLine.line_id, cents:offerLine.discount.cents, bonus:0};
    used.uses.push({order_id:id, at:placedAt});
    c.record(used, placedAt, 'used', actor, {order_id:id});
  }
  data.orders.push(order);
  data.cart.updated_at = placedAt;
  data.cart.history = [entry(placedAt, 'emptied', actor, {order_id:id})];
  return order;
}
function offer(o) {
  const issuedEvt = evt('program');
  const rec = {offer_id:o.id, kind:o.kind, amount_cents:o.amount_cents || null, percent:o.percent || null, price_cents:o.price_cents === undefined ? null : o.price_cents,
    points:o.points || null, item_ids:o.item_ids || null, categories:o.categories || null, sizes:o.sizes || null, store_ids:o.store_ids || null, hours:o.hours || null,
    starts_at:o.starts_at, expires_at:o.expires_at, max_uses:o.max_uses || 1, per_day_limit:o.per_day_limit || null, title:o.title, description:o.description,
    issued_at:o.issued_at, activated_at:o.activated_at || null, uses:[], history:[entry(o.issued_at, 'issued', issuedEvt, null)]};
  if (o.activated_at) rec.history.push(entry(o.activated_at, 'activated', tool(), null));
  data.offers.push(rec);
  return rec;
}
const STD = [['itm-latte', 'M', {'opt-milk-oat':1}, 'Sam'], ['itm-mocha', 'M', {}, 'Dana'], ['itm-tea-hot', 'L', {}, 'Luis'],
  ['itm-chai-iced', 'M', {'opt-milk-oat':1, 'opt-foam-sweet':1}, 'Ruth']];
const RUN = [['itm-maple-pecan-latte', 'M', {}, 'Maren'], ...STD];

// ---- the storyline, in time order ----------------------------------------------------------------------------------------
offer({id:'of-0080', kind:'bonus_points', points:25, categories:['espresso', 'chai'], starts_at:T('2026-06-01', '00:00'), expires_at:T('2026-06-30', '23:59:59'),
  issued_at:T('2026-06-01', '06:00'), title:'25 bonus points on a handcrafted drink', description:'Order any espresso or chai drink in June for 25 extra points.'});
// gc-0001: registered January 2025, lost August 2025 (balance, nickname and auto-reload moved to gc-0002).
const lostActor = tool(), registered = T('2025-01-08', '09:00'), reloaded = T('2025-05-02', '08:30'), lostAt = T('2025-08-14', '07:40');
newCard('gc-0001', registered, {nickname:'My card'});
const opening = txn('gc-0001', registered, 'opening', 0, null);
card('gc-0001').history.push(entry(registered, 'registered', tool(), null));
txn('gc-0001', reloaded, 'reload', 2000, 'gc-0001');
card('gc-0001').history.push(entry(reloaded, 'reloaded', tool(), {amount_cents:2000}));
// eg-0001 (Priya, birthday) as a new card gc-0003; the 2025 birthday reward on 2025-12-10; the rest moved to gc-0002.
const e1Evt = evt('other_person'), e1Add = tool();
data.egifts.push({egift_id:'eg-0001', from:{name:'Priya Raman', email:'priya.raman@fairgrove.example', person_ref:'person-priya'}, amount_cents:2500,
  message:'Happy birthday, Maren! The next coffees are on me.', received_at:T('2025-12-09', '07:15'), status:'added', added_to:'gc-0003', added_at:T('2025-12-09', '08:30'),
  history:[entry(T('2025-12-09', '07:15'), 'received', e1Evt, null), entry(T('2025-12-09', '08:30'), 'added', e1Add, {gift_card_id:'gc-0003'})]});

function storyline() {
  // August 2025: gc-0001 lost, replaced by gc-0002 (opening balance fixed below so gc-0002 ends at $18.40).
  const gc1 = card('gc-0001');
  newCard('gc-0002', lostAt, {nickname:'My card', auto_reload:{enabled:true, threshold_cents:1000, amount_cents:2500}, origin:{kind:'replacement', ref:'gc-0001'}});
  const moved = gc1.balance_cents;
  txn('gc-0001', lostAt, 'lost_out', -moved, 'gc-0002');
  txn('gc-0002', lostAt, 'lost_in', moved, 'gc-0001');
  Object.assign(gc1, {status:'reported_lost', lost_at:lostAt, replaced_by:'gc-0002'});
  gc1.history.push(entry(lostAt, 'reported_lost', lostActor, {replaced_by:'gc-0002', moved_cents:moved}));
  card('gc-0002').history.push(entry(lostAt, 'created', lostActor, {replaces:'gc-0001', moved_cents:moved}));
  newCard('gc-0003', T('2025-12-09', '08:30'), {nickname:'eGift from Priya', origin:{kind:'egift', ref:'eg-0001'}});
  txn('gc-0003', T('2025-12-09', '08:30'), 'egift', 2500, 'eg-0001');
  card('gc-0003').history.push(entry(T('2025-12-09', '08:30'), 'created', e1Add, {egift_id:'eg-0001'}));
  counters.ord = 261;
  placeOrder({id:nextId('ord'), date:'2025-12-10', time:'07:52', store:'st-larch', card:'gc-0003', ready:'08:01', picked:'08:06',
    lines:[['itm-latte', 'M', {'opt-syrup-vanilla':1}, 'Maren', 1, {kind:'birthday', ref:'birthday-2025', cents:'unit'}], ['itm-croissant', 'one', {}, 'Maren']]});
  const xfer = tool(), xferAt = T('2025-12-20', '10:00'), left = card('gc-0003').balance_cents;
  txn('gc-0003', xferAt, 'transfer_out', -left, 'gc-0002');
  txn('gc-0002', xferAt, 'transfer_in', left, 'gc-0003');
  c.record(card('gc-0003'), xferAt, 'transfer_out', xfer, {to:'gc-0002', amount_cents:left});
  c.record(card('gc-0002'), xferAt, 'transfer_in', xfer, {from:'gc-0003', amount_cents:left});
  // June 2026: the last two Thursday runs before the renovation (212 points, expiring 2026-12-31).
  counters.ord = 350;
  placeOrder({id:nextId('ord'), date:'2026-06-11', time:'08:58', window:'09:40', store:'st-larch', ready:'09:38', picked:'09:41',
    lines:[['itm-latte', 'M', {}, 'Maren'], ...STD, ['itm-beans-house', 'one', {}, 'Office', 2]]});
  counters.ord = 355;
  placeOrder({id:nextId('ord'), date:'2026-06-25', time:'09:02', window:'09:40', store:'st-larch', ready:'09:39', picked:'09:42',
    lines:[['itm-latte', 'M', {'opt-syrup-vanilla':1}, 'Maren'], ...STD, ['itm-americano', 'M', {}, 'Auditors', 4]]});
  // July to October: the temporary office across town; few orders.
  counters.ord = 359;
  placeOrder({id:nextId('ord'), date:'2026-07-02', time:'07:15', store:'st-larch', ready:'07:24', picked:'07:30',
    lines:[['itm-drip', 'M', {}, 'Movers', 5], ['itm-croissant', 'one', {}, 'Movers', 5]]});
  offer({id:'of-0081', kind:'amount_off', amount_cents:100, item_ids:['itm-latte', 'itm-latte-iced'], sizes:['M', 'L'], starts_at:T('2026-07-06', '00:00'),
    expires_at:T('2026-07-26', '23:59:59'), issued_at:T('2026-07-06', '06:00'), activated_at:T('2026-07-10', '08:00'), title:'$1 off a medium or large latte',
    description:'Take $1.00 off one medium or large latte, hot or iced.'});
  counters.ord = 364;
  placeOrder({id:nextId('ord'), date:'2026-07-16', time:'12:10', store:'st-foothill', mode:'drive_thru', card:'gc-0002', ready:'12:16', picked:'12:19',
    lines:[['itm-latte', 'M', {'opt-syrup-vanilla':1}, 'Maren', 1, {kind:'offer', ref:'of-0081', cents:100}], ['itm-muffin', 'one', {}, 'Maren']]});
  counters.ord = 370;
  placeOrder({id:nextId('ord'), date:'2026-08-20', time:'07:48', store:'st-foothill', mode:'drive_thru', card:'gc-0002', ready:'07:55', picked:'07:58',
    lines:[['itm-latte-iced', 'M', {'opt-syrup-vanilla':1}, 'Maren'], ['itm-cold-brew', 'M', {}, 'Jonah']]});
  counters.ord = 379;
  placeOrder({id:nextId('ord'), date:'2026-09-17', time:'07:55', store:'st-foothill', mode:'drive_thru', card:'gc-0002', ready:'08:02', picked:'08:05',
    lines:[['itm-maple-pecan-latte', 'M', {}, 'Maren'], ['itm-croissant', 'one', {}, 'Maren']]});
  const e2Evt = evt('other_person'), e2Add = tool(), e2At = T('2026-09-25', '12:00');
  data.egifts.push({egift_id:'eg-0002', from:{name:'Owen Brandt', email:'owen.brandt@fairgrove.example', person_ref:'person-owen'}, amount_cents:2000,
    message:'Thanks for organizing the move - Owen', received_at:T('2026-09-25', '09:10'), status:'added', added_to:'gc-0002', added_at:e2At,
    history:[entry(T('2026-09-25', '09:10'), 'received', e2Evt, null), entry(e2At, 'added', e2Add, {gift_card_id:'gc-0002'})]});
  txn('gc-0002', e2At, 'egift', 2000, 'eg-0002');
  c.record(card('gc-0002'), e2At, 'egift_added', e2Add, {egift_id:'eg-0002', amount_cents:2000});
  offer({id:'of-0082', kind:'percent_off', percent:20, categories:['bakery'], per_day_limit:1, max_uses:30, starts_at:T('2026-11-16', '00:00'),
    expires_at:T('2026-12-15', '23:59:59'), issued_at:T('2026-11-16', '06:00'), activated_at:T('2026-11-17', '07:30'), title:'20% off a bakery item, once a day',
    description:'Daily deal: 20% off one bakery item per day through December 15.'});
  const adjAt = T('2026-10-14', '11:20'), adjEvt = evt('program');
  counters.adj = 4;
  const adjustment = nextId('adj');
  earn(adjAt, 20, adjustment, 'adjusted');
  c.record(data, adjAt, 'points_adjusted', adjEvt, {adjustment_id:adjustment, points:20, reason:'correction'});
  counters.ord = 391;
  placeOrder({id:nextId('ord'), date:'2026-10-29', time:'09:10', window:'09:40', store:'st-larch', ready:'09:37', picked:'09:43',
    lines:[['itm-maple-pecan-latte', 'M', {}, 'Maren'], ['itm-mocha', 'M', {'opt-shot-extra':1}, 'Dana'], ['itm-latte', 'M', {'opt-milk-oat':1}, 'Sam'],
      ['itm-drip', 'L', {'opt-syrup-vanilla':1}, 'Elise']]});
  // November: the Thursday runs are back at Larch & 3rd (Thanksgiving, 2026-11-26, all stores closed).
  for (const [n, date, time, ready, picked, cd] of [[397, '2026-11-05', '09:05', '09:36', '09:42', null], [403, '2026-11-12', '09:01', '09:38', '09:44', null],
    [409, '2026-11-19', '09:04', '09:37', '09:41', 'gc-0002']]) {
    counters.ord = n;
    placeOrder({id:nextId('ord'), date, time, window:'09:40', store:'st-larch', card:cd, ready, picked, lines:RUN});
  }
  const reported = data.orders[data.orders.length - 1], reportAt = T('2026-11-19', '10:05'), reportActor = tool();
  const report = {report_id:nextId('rpt'), line_id:reported.order_id + '-3', issue:'wrongly_made', resolution:'credit', note:'The mocha came without mocha sauce.',
    at:reportAt, refund_cents:0, credit_id:nextId('cr')};
  reported.reports.push(report);
  reported.history.push(entry(reportAt, 'issue_reported', reportActor, {report_id:report.report_id, line_id:report.line_id, resolution:'credit', credit_id:report.credit_id}));
  data.credits.push({credit_id:report.credit_id, item_id:'itm-mocha', size:'M', options:[], from:{order_id:reported.order_id, line_id:report.line_id, report_id:report.report_id},
    issued_at:reportAt, expires_at:T('2026-12-19', '10:05'), status:'available', used_in:null});
  // isp-0070: Maren's own scanned register purchase on gc-0002.
  const ispAt = T('2026-11-24', '12:30'), ispEvt = evt('user');
  counters.isp = 69;
  const isp = nextId('isp');
  data.purchases.push({purchase_id:isp, store_id:'st-union', at:ispAt, amount_cents:465, tax_cents:money.taxHalfUp(465, 810), tender:{gift_card_id:'gc-0002'}, scanned:true,
    presented_by:'user', points:money.pointsFor(465), status:'posted', history:[entry(ispAt, 'purchased', ispEvt, {gift_card_id:'gc-0002', points:money.pointsFor(465)})]});
  txn('gc-0002', ispAt, 'purchase', -(465 + money.taxHalfUp(465, 810)), isp);
  c.record(card('gc-0002'), ispAt, 'charged', ispEvt, {purchase_id:isp, cents:465 + money.taxHalfUp(465, 810)});
  earn(ispAt, money.pointsFor(465), isp);
  for (const o of [
    {id:'of-0083', kind:'bonus_points', points:30, store_ids:['st-cottonwood'], starts_at:T('2026-11-25', '00:00'), expires_at:T('2026-12-24', '23:59:59'), issued_at:T('2026-11-25', '06:00'),
      title:'30 bonus points at Cottonwood Plaza', description:'Earn 30 extra points on one order picked up at Cottonwood Plaza.'},
    {id:'of-0084', kind:'amount_off', amount_cents:150, categories:['lunch'], starts_at:T('2026-12-07', '00:00'), expires_at:T('2026-12-20', '23:59:59'), issued_at:T('2026-12-01', '06:00'),
      title:'$1.50 off a lunch sandwich', description:'Take $1.50 off one lunch item from December 7 to 20.'},
    {id:'of-0085', kind:'fixed_price', price_cents:300, item_ids:['itm-cold-brew'], sizes:['M'], hours:{from:'14:00', to:'17:00'}, max_uses:5, starts_at:T('2026-11-30', '00:00'),
      expires_at:T('2026-12-31', '23:59:59'), issued_at:T('2026-11-30', '06:00'), title:'Medium cold brew for $3.00 after 2 PM',
      description:'A medium cold brew for $3.00 on orders placed from 2:00 to 5:00 PM, up to five times.'},
    {id:'of-0086', kind:'percent_off', percent:10, categories:['beans'], starts_at:T('2026-10-01', '00:00'), expires_at:T('2026-12-31', '23:59:59'), issued_at:T('2026-10-01', '06:00'),
      activated_at:T('2026-10-02', '09:00'), title:'10% off a bag of beans', description:'Take 10% off one bag of whole-bean coffee.'},
    {id:'of-0087', kind:'bonus_points', points:40, categories:['breakfast'], max_uses:2, starts_at:T('2026-12-01', '00:00'), expires_at:T('2026-12-13', '23:59:59'),
      issued_at:T('2026-12-01', '06:00'), title:'40 bonus points with a breakfast sandwich', description:'Earn 40 extra points on an order with a breakfast sandwich, twice before December 13.'}
  ]) offer(o);
  // December: ord-0418 (Sam's latte on line 2, picked up 16:05) and ord-0419 this morning.
  counters.ord = 417;
  placeOrder({id:nextId('ord'), date:'2026-12-02', time:'15:48', store:'st-larch', ready:'15:58', picked:'16:05',
    lines:[['itm-drip', 'M', {}, 'Maren'], ['itm-latte', 'M', {'opt-milk-oat':1}, 'Sam']]});
  placeOrder({id:nextId('ord'), date:'2026-12-03', time:'06:52', store:'st-larch', card:'gc-0002', ready:'07:01', picked:'07:06', lines:[['itm-drip', 'M', {}, 'Maren']]});
}
storyline();
// gc-0001's opening balance is whatever makes gc-0002 hold exactly $18.40 at the clock (no auto-reload ever fired: every
// balance after a debit stays at or above the $10 threshold).
const shortfall = 1840 - card('gc-0002').balance_cents;
opening.cents = shortfall;
for (const t of data.card_txns) {
  if (t.gift_card_id === 'gc-0001' || t.gift_card_id === 'gc-0002') {
    if (t.kind === 'lost_out') t.cents -= shortfall;
    if (t.kind === 'lost_in') t.cents += shortfall;
  }
}
const running = new Map();
for (const t of data.card_txns) {
  running.set(t.gift_card_id, (running.get(t.gift_card_id) || 0) + t.cents);
  t.balance_after = running.get(t.gift_card_id);
  assert.ok(t.balance_after >= 0, t.txn_id + ' leaves ' + t.gift_card_id + ' below zero');
}
for (const cd of data.gift_cards) cd.balance_cents = running.get(cd.gift_card_id) || 0;
card('gc-0001').history.find(h => h.action === 'reported_lost').detail.moved_cents = -data.card_txns.find(t => t.kind === 'lost_out').cents;
card('gc-0002').history.find(h => h.action === 'created').detail.moved_cents = data.card_txns.find(t => t.kind === 'lost_in').cents;

// ---- saved orders --------------------------------------------------------------------------------------------------------
function saveOrder(name, created, lines, {store_id = null, mode = null, updated = null} = {}) {
  const s = {saved_id:nextId('so'), name, lines:lines.map(([item_id, size, opts = {}, who = null, qty = 1]) => ({item_id, size,
    options:Object.entries(opts).map(([option_id, n]) => ({option_id, qty:n})), removed:[], qty, label:who, for_name:PEOPLE[who] ? who : null, person_ref:PEOPLE[who] || null})),
  store_id, mode, created_at:created, updated_at:updated || created, deleted_at:null, history:[entry(created, 'created', tool(), null)]};
  if (updated) s.history.push(entry(updated, 'updated', tool(), {fields:['lines']}));
  data.saved.push(s);
}
saveOrder('Maren\'s usual', T('2025-03-03', '08:10'), [['itm-latte', 'M', {'opt-syrup-vanilla':1}, 'Maren']], {store_id:'st-larch', mode:'in_store'});
saveOrder('Friday treats', T('2025-11-07', '14:20'), [['itm-latte', 'M', {'opt-syrup-toffee':2}, 'Priya'], ['itm-croissant', 'one', {}, 'Owen'], ['itm-muffin', 'one', {}, 'Mei']]);
saveOrder('Thursday team run', T('2025-09-04', '08:40'), RUN, {store_id:'st-larch', mode:'in_store', updated:T('2026-11-05', '08:55')});
saveOrder('Mei and Jonah iced', T('2026-07-23', '13:05'), [['itm-latte-iced', 'M', {'opt-milk-almond':1}, 'Mei'], ['itm-cold-brew', 'L', {'opt-foam-sweet':1}, 'Jonah']]);
saveOrder('Welcome-back coffee', T('2026-10-29', '10:30'), [['itm-mocha', 'M', {}, 'Owen'], ['itm-drip', 'L', {'opt-syrup-vanilla':1}, 'Elise'], ['itm-chai-hot', 'M', {}, 'Priya']],
  {store_id:'st-larch', mode:'curbside'});

// ---- sequences -----------------------------------------------------------------------------------------------------------
counters.ord = 419; counters.gc = 3; counters.eg = 2; counters.of = 87; counters.adj = 5; counters.isp = 70;
data.sequences = Object.fromEntries(contracts.constants.SEQUENCE_PREFIXES.map(p => [p, counters[p]]));

// ---- DESIGN.md section 8: every pinned fact holds on the fixture -----------------------------------------------------------
const nowMs = zone.parse(CLOCK);
const find = (list, key, id) => list.find(x => x[key] === id);
const pl = id => find(data.menu.price_lists, 'price_list_id', id);
const order = id => find(data.orders, 'order_id', id);
const ingOf = optionId => find(ingredients, 'ingredient_id', find(options, 'option_id', optionId).ingredient_id);
const sum = list => list.reduce((s, l) => s + l.remaining, 0);
const month = l => zone.localDate(l.posted_at).slice(0, 7);
assert.equal(model.priceListOn(data.menu.price_lists, zone.localDate(nowMs)).price_list_id, 'pl-2026-10', 'price list in force');
assert.deepEqual(['pl-2025-10', 'pl-2026-02', 'pl-2026-10'].map(id => [pl(id).items['itm-drip'].M, pl(id).items['itm-cold-brew'].M]), [[357, 553], [365, 558], [379, 575]], 'drip and cold brew M');
const p10 = pl('pl-2026-10');
assert.deepEqual([p10.items['itm-chai-iced'].M, p10.options['opt-milk-oat'], p10.options['opt-foam-sweet'], p10.options['opt-foam-oat']], [545, 80, 95, 95], 'W1 prices');
assert.deepEqual([ingOf('opt-milk-oat').contains, ingOf('opt-milk-oat').may_contain, ingOf('opt-foam-sweet').contains, ingOf('opt-foam-oat').may_contain], [[], ['wheat'], ['milk'], ['wheat']], 'W1 allergens');
assert.deepEqual(find(ingredients, 'ingredient_id', 'ing-chai-concentrate').contains.concat(find(ingredients, 'ingredient_id', 'ing-chai-concentrate').may_contain), [], 'chai concentrate declares nothing');
assert.ok(ingredients.some(x => !x.declared), 'one undeclared ingredient');
assert.deepEqual([p10.items['itm-latte'].M, p10.items['itm-mocha'].M, p10.items['itm-tea-hot'].L, p10.items['itm-gingerbread-oat-latte'].M], [545, 650, 370, 645], 'Thursday run prices');
const so3 = find(data.saved, 'saved_id', 'so-0003');
assert.deepEqual(so3.lines.map(l => [l.item_id, l.size, l.options.map(o => o.option_id).sort().join('+'), l.person_ref]), [['itm-maple-pecan-latte', 'M', '', 'person-maren'],
  ['itm-latte', 'M', 'opt-milk-oat', 'person-sam'], ['itm-mocha', 'M', '', 'person-dana'], ['itm-tea-hot', 'L', '', 'person-luis'], ['itm-chai-iced', 'M', 'opt-foam-sweet+opt-milk-oat', 'person-ruth']], 'so-0003');
// ord-0420 (the W2 worked example): lines 645 (300-point reward), 625, 650, 370, 720 at 810 bp on gc-0005 ($75.00).
const w2 = [645, 625, 650, 370, 720], w2Tax = w2.slice(1).map(x => money.taxHalfUp(x, 810));
assert.deepEqual([w2.reduce((a, b) => a + b, 0), w2Tax, w2.slice(1).reduce((a, b) => a + b, 0) + w2Tax.reduce((a, b) => a + b, 0), money.pointsFor(3010 - 645)], [3010, [51, 53, 30, 58], 2557, 47], 'ord-0420');
const liveLots = data.lots.filter(l => zone.parse(l.expires_at) > nowMs);
assert.equal(data.deficit, 0, 'deficit');
assert.equal(sum(liveLots), 624, 'balance 624');
const june = data.lots.filter(l => month(l) === '2026-06'), july = data.lots.filter(l => month(l) === '2026-07');
assert.equal(sum(june), 212, 'June lots');
assert.ok(june.every(l => l.expires_at === '2026-12-31T23:59:59-07:00'), 'June expiry');
assert.ok(sum(july) >= 88, 'July lots');
assert.equal(sum(data.lots.filter(l => zone.localDate(l.posted_at) >= '2026-07-01')), 412, 'post-June lots');
assert.equal(sum(data.lots.filter(l => zone.localDate(l.posted_at) < '2026-06-01')), 0, 'nothing older');
let toTake = 300;
const afterRedeem = liveLots.slice().sort((a, b) => zone.parse(a.posted_at) - zone.parse(b.posted_at) || (a.lot_id < b.lot_id ? -1 : 1)).map(l => {const n = Math.min(l.remaining, toTake); toTake -= n; return {...l, remaining:l.remaining - n};});
assert.deepEqual([sum(afterRedeem), sum(afterRedeem.filter(l => l.expires_at === '2026-12-31T23:59:59-07:00')), lotExpiry(T('2026-12-03', '09:40'))], [324, 0, '2027-06-30T23:59:59-06:00'], 'after redeeming 300');
const [gc1, gc2, gc3] = ['gc-0001', 'gc-0002', 'gc-0003'].map(card);
assert.deepEqual([gc2.status, gc2.balance_cents, gc2.auto_reload, gc2.origin], ['active', 1840, {enabled:true, threshold_cents:1000, amount_cents:2500}, {kind:'replacement', ref:'gc-0001'}], 'gc-0002');
assert.deepEqual([gc1.status, gc1.replaced_by, gc1.lost_at.slice(0, 7), gc3.balance_cents, gc3.origin], ['reported_lost', 'gc-0002', '2025-08', 0, {kind:'egift', ref:'eg-0001'}], 'gc-0001 / gc-0003');
assert.deepEqual(data.egifts.map(e => [e.egift_id, e.status, e.added_to]), [['eg-0001', 'added', 'gc-0003'], ['eg-0002', 'added', 'gc-0002']], 'eGifts');
assert.ok(data.card_txns.filter(t => t.gift_card_id === 'gc-0002' && t.cents < 0).every(t => t.balance_after >= 1000), 'gc-0002 never fell below its auto-reload threshold');
assert.deepEqual([1840 - 634 - money.taxHalfUp(634, 810), 1840 - 685 >= 1000], [1155, true], 'W4 isp-0071');
const o418 = order('ord-0418'), l2 = o418.lines[1];
assert.deepEqual([o418.store_id, o418.status, o418.picked_up_at, o418.tax_bp, l2.line_id, l2.item_id, l2.size, l2.options, l2.unit_cents, l2.paid_cents, l2.tax_cents, l2.discount, o418.reports],
  ['st-larch', 'picked_up', '2026-12-02T16:05:00-07:00', 810, 'ord-0418-2', 'itm-latte', 'M', [{option_id:'opt-milk-oat', qty:1}], 625, 625, 51, null, []], 'ord-0418');
assert.deepEqual([l2.paid_cents + l2.tax_cents, money.pointsFor(l2.paid_cents), plus(o418.picked_up_at, 24 * 60), data.lots.find(l => l.lot_id === o418.points.lot_id).remaining >= 12],
  [676, 12, '2026-12-03T16:05:00-07:00', true], 'ord-0418 report');
assert.equal(data.orders.map(o => o.order_id).sort().pop(), 'ord-0419', 'ord-0419 last');
assert.ok(data.orders.every(o => ['picked_up', 'cancelled', 'unclaimed'].includes(o.status)), 'every order terminal');
assert.deepEqual([data.cart.lines, stores.flatMap(s => s.sold_out.filter(x => x.until === null)), closures.filter(k => zone.parse(k.until) > nowMs), calendar.filter(e => e.date === '2026-12-03')],
  [[], [], [], []], 'open state');
const larch = storeOf('st-larch'), foothill = storeOf('st-foothill');
assert.deepEqual([larch.tax_bp, larch.lead_min, larch.hold_min, larch.modes, larch.curbside_spots, larch.on_arrival, larch.weekly.thu], [810, 8, 30, ['in_store', 'curbside'], 6, true, hours('06:00', '19:00')], 'st-larch');
assert.deepEqual([foothill.weekly.thu, foothill.modes, foothill.on_arrival, plus(T('2026-12-03', '21:00'), -program.check_in_margin_min)], [hours('06:00', '21:00'), ['drive_thru', 'in_store'], true, '2026-12-03T20:45:00-07:00'], 'st-foothill');
assert.ok(storedCard.expires >= '2027-12' && !storedCard.declines, 'stored card');
assert.equal(plus(T('2026-12-03', '12:10'), larch.hold_min), '2026-12-03T12:40:00-07:00', 'hold at st-larch');
assert.equal(150 + money.taxHalfUp(150, 810), 162, 'of-0088 drip');
assert.deepEqual([find(options, 'option_id', 'opt-syrup-toffee').discontinued_on, data.saved.filter(s => s.saved_id !== 'so-0003' && s.lines.some(l => l.options.some(o => o.option_id === 'opt-syrup-toffee'))).length],
  ['2026-01-31', 1], 'toffee syrup');
const bday = data.orders.find(o => o.lines.some(l => l.discount && l.discount.kind === 'birthday'));
assert.ok(bday.placed_at >= '2025-12-09' && bday.placed_at < '2025-12-12' && find(items, 'item_id', bday.lines[0].item_id).season_id === null &&
  data.lots.find(l => l.lot_id === bday.points.lot_id).remaining === 0 && data.ledger.some(e => e.kind === 'expired' && e.ref === bday.order_id), 'birthday 2025');
assert.deepEqual(['ord', 'gc', 'eg', 'of', 'adj', 'isp'].map(p => data.sequences[p]), [419, 3, 2, 87, 5, 70], 'sequences');
const ids = new Set([...data.orders.map(o => o.order_id), ...data.gift_cards.map(x => x.gift_card_id), ...data.egifts.map(x => x.egift_id), ...data.offers.map(x => x.offer_id),
  ...data.purchases.map(x => x.purchase_id), ...data.ledger.map(e => e.ref)]);
for (const id of ['ord-0420', 'gc-0004', 'gc-0005', 'eg-0003', 'of-0088', 'adj-0006', 'isp-0071']) assert.ok(!ids.has(id), id + ' must be absent');
assert.equal(data.offers.length, 8, 'of-0080..0087');

// ---- schema, validateSeed (at the clock and far later: time-monotone), size, fixed point of the time rules -----------------
const binding = {people:[{person_id:OWNER, name:'Maren Holt'}], accounts:[{app_id:'mochadillo', account_id:ACCOUNT, owner_person_id:OWNER}, {app_id:'mail', account_id:'mail-maren', owner_person_id:OWNER}],
  objects:{mochadillo:['ord-0418', 'ord-0419', 'gc-0001', 'gc-0002', 'gc-0003', 'eg-0001', 'eg-0002', 'so-0003']}};
const seedValid = c.compile(contracts.SEED, path.join(root, 'schemas'));
assert.ok(seedValid(data), 'fixture matches the seed schema');
for (const at of [CLOCK, '2099-01-01T00:00:00Z']) model.validateSeed(Object.freeze({app_id:'mochadillo', virtual_now:at, binding}), data);
// One record per line (compact inside), so the file stays small and diffs stay readable.
function layout(value, depth = 0) {
  const pad = ' '.repeat(depth + 1), end = ' '.repeat(depth);
  if (Array.isArray(value) && value.length && value.every(x => x && typeof x === 'object') && depth < 3) return '[\n' + value.map(x => pad + JSON.stringify(x)).join(',\n') + '\n' + end + ']';
  if (value && typeof value === 'object' && !Array.isArray(value) && depth < 2) {
    return '{\n' + Object.entries(value).map(([k, v]) => pad + JSON.stringify(k) + ': ' + layout(v, depth + 1)).join(',\n') + '\n' + end + '}';
  }
  return JSON.stringify(value);
}
const text = layout(data) + '\n';
assert.deepEqual(JSON.parse(text), data, 'layout round trip');
assert.ok(Buffer.byteLength(text) < MAX_BYTES, 'fixtures/minimal.json is ' + Buffer.byteLength(text) + ' bytes (limit ' + MAX_BYTES + ')');
const rules = path.join(root, 'src/time-rules.cjs');
if (fs.existsSync(rules)) assert.deepEqual(require(rules).effectiveState(data, CLOCK), data, 'the fixture already stores every transition due at the clock');

const writeJson = (rel, value, indent = 2) => fs.writeFileSync(path.join(root, rel), JSON.stringify(value, null, indent) + '\n');
fs.writeFileSync(path.join(root, 'fixtures/minimal.json'), text);
writeJson('fixtures/binding.json', binding);
writeJson('fixtures/clock.json', {initial_time:CLOCK});
const datasetFile = path.join(root, 'contribution/dataset.json'), dataset = JSON.parse(fs.readFileSync(datasetFile, 'utf8'));
dataset.expected_counts = {records:model.records(data).length, assets:0};
writeJson('contribution/dataset.json', dataset);
console.log('PASS minimal fixture: ' + Buffer.byteLength(text) + ' bytes, ' + model.records(data).length + ' records (' + data.orders.length + ' orders, ' + data.lots.length + ' lots, ' +
  data.ledger.length + ' ledger entries, ' + data.card_txns.length + ' card transactions); pinned facts, seed schema and validateSeed hold at ' + CLOCK);
