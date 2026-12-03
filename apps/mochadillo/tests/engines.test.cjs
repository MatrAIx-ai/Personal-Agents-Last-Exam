'use strict';
// Engine acceptance items (DESIGN.md section 4) on small inline records, not the fixture.
const test = require('node:test');
const assert = require('node:assert/strict');
const zone = require('../src/zone.cjs');
const catalog = require('../src/engines/catalog.cjs');
const hours = require('../src/engines/hours.cjs');
const points = require('../src/engines/points.cjs');
const timeRules = require('../src/time-rules.cjs');

const CLOCK = '2026-12-03T07:40:00-07:00';
const at = hhmm => '2026-12-03T' + hhmm + ':00-07:00';
const ing = (id, name, contains, may, kcal, declared = true) => ({ingredient_id:id, name, unit:'ml', contains, may_contain:may, declared,
  kcal_per_100:kcal, fdc_id:null, source_id:null});
const part = (ingredient_id, role, ml, removable = false) => ({ingredient_id, role, amount:{S:ml / 2, M:ml, L:ml * 2}, removable});
const opt = (option_id, name, group, ingredient_id, replaces_role = null, max_qty = 1) => ({option_id, name, group, ingredient_id,
  amount:{S:10, M:20, L:40}, replaces_role, max_qty, season_id:null, introduced_on:'2025-01-01', discontinued_on:null});
const MILK = {group:'milk', option_ids:['opt-milk-2pct', 'opt-milk-oat', 'opt-milk-almond'], max:1, default:'opt-milk-2pct'};
const FOAM = {group:'cold_foam', option_ids:['opt-foam-sweet', 'opt-foam-oat'], max:1, default:null};
const SYRUP = {group:'syrup', option_ids:['opt-syrup-gingerbread'], max:1, default:null};
const itm = (item_id, name, category, recipe, groups, extra = {}) => Object.assign({item_id, name, category, sizes:['S', 'M', 'L'],
  temperature:'hot', recipe, groups, season_id:null, introduced_on:'2025-01-01', discontinued_on:null, description:''}, extra);
const store = (store_id, name, close, modes) => ({store_id, name, address:{line1:'1 Alder Way', city:'Alder Springs', region:'CO', postal:'80001'},
  description:'', tax_bp:810, lead_min:8, hold_min:30, modes, curbside_spots:modes.includes('curbside') ? 6 : 0, on_arrival:true,
  weekly:Object.fromEntries(zone.WEEKDAYS.map(d => [d, {open:'06:00', close}])), weekly_source_id:null, sold_out:[], opened_on:'2020-01-01', history:[]});

function world() {
  return {
    account_id:'acct-maren', owner_person_id:'person-maren', sequences:{ord:419, gc:3, eg:2, of:87, adj:5, isp:70},
    profile:{person_id:'person-maren', name:'Maren Holt', email:'maren.holt@fairgrove.example', birthday:'12-09', member_since:'2022-03-14',
      home_store_id:'st-larch', time_zone:'America/Denver'},
    stored_card:{brand:'debit', last4:'4242', expires:'2028-04', declines:false},
    program:{earn_cents_per_point:50, tiers:[{tier:50, kind:'addon', cap_cents:150},
      {tier:150, kind:'classic', categories:['brewed', 'tea', 'bakery'], cap_cents:450},
      {tier:300, kind:'handcrafted', categories:['espresso', 'chai', 'cold_brew', 'refresher', 'blended', 'breakfast'], cap_cents:750},
      {tier:450, kind:'lunch_beans', categories:['lunch', 'beans'], cap_cents:1300}],
    birthday:{cap_cents:1200, days:3, member_days:7, lookback_days:365}, card_cap_cents:40000, reload_cents:[1000, 20000],
    auto_reload_threshold_cents:[1000, 5000], auto_reload_amount_cents:[1000, 10000], egift_cents:[500, 20000], report_hours:24, credit_days:30,
    cart_max_lines:12, qty:[1, 5], label_max:24, saved_max:30, asap_margin_min:15, scheduled:{min_ahead_min:15, max_ahead_hours:72, window_min:5},
    check_in_margin_min:15, cross_contact_notice:'Shared equipment: any item may contact any allergen.'},
    stores:[store('st-larch', 'Larch & 3rd', '19:00', ['in_store', 'curbside']), store('st-foothill', 'Foothill', '21:00', ['drive_thru', 'in_store'])],
    calendar:[], closures:[],
    menu:{categories:[], changes:[],
      ingredients:[ing('ing-chai', 'Chai concentrate', [], [], 50), ing('ing-milk-2pct', '2% milk', ['milk'], [], 50),
        ing('ing-oat', 'Oat milk', [], ['wheat'], 45), ing('ing-almond', 'Almond milk', ['tree_nuts'], [], 15),
        ing('ing-foam-sweet', 'Sweet cream cold foam', ['milk'], [], 200), ing('ing-foam-oat', 'Oat cold foam', [], ['wheat'], 120),
        ing('ing-espresso', 'Espresso', [], [], 1), ing('ing-mocha', 'Mocha sauce', ['soybeans'], ['milk'], 250),
        ing('ing-whip', 'Whipped cream', ['milk'], [], 300), ing('ing-gingerbread', 'Gingerbread syrup', [], [], null, false),
        ing('ing-tea', 'Black tea', [], [], 1), ing('ing-coffee', 'Brewed coffee', [], [], 1)],
      options:[opt('opt-milk-2pct', '2% milk', 'milk', 'ing-milk-2pct', 'milk'), opt('opt-milk-oat', 'Oat milk', 'milk', 'ing-oat', 'milk'),
        opt('opt-milk-almond', 'Almond milk', 'milk', 'ing-almond', 'milk'), opt('opt-foam-sweet', 'Sweet cream cold foam', 'cold_foam', 'ing-foam-sweet'),
        opt('opt-foam-oat', 'Oat cold foam', 'cold_foam', 'ing-foam-oat'), opt('opt-syrup-gingerbread', 'Gingerbread syrup', 'syrup', 'ing-gingerbread', null, 6)],
      items:[itm('itm-chai-iced', 'Iced Chai Latte', 'chai', [part('ing-chai', 'base', 120), part('ing-milk-2pct', 'milk', 200)], [MILK, FOAM], {temperature:'iced'}),
        itm('itm-latte', 'Latte', 'espresso', [part('ing-espresso', 'shot', 60), part('ing-milk-2pct', 'milk', 200)], [MILK, SYRUP]),
        itm('itm-mocha', 'Mocha', 'espresso', [part('ing-espresso', 'shot', 60), part('ing-milk-2pct', 'milk', 200), part('ing-mocha', 'sauce', 30),
          part('ing-whip', 'topping', 30, true)], [MILK, SYRUP]),
        itm('itm-gingerbread-oat-latte', 'Gingerbread Oat Latte', 'espresso', [part('ing-espresso', 'shot', 60), part('ing-oat', 'milk', 200)], [MILK],
          {season_id:'sn-holiday-2026'}),
        itm('itm-tea-hot', 'Hot Tea', 'tea', [part('ing-tea', 'base', 350)], []), itm('itm-drip', 'Drip Coffee', 'brewed', [part('ing-coffee', 'base', 350)], [])],
      seasons:[{season_id:'sn-holiday-2026', name:'Holiday 2026', from:'2026-11-05', until:'2027-01-06'}],
      price_lists:[{price_list_id:'pl-2026-10', effective_on:'2026-10-05', sources:[],
        items:{'itm-chai-iced':{S:495, M:545, L:595}, 'itm-latte':{S:495, M:545, L:595}, 'itm-mocha':{S:600, M:650, L:700},
          'itm-gingerbread-oat-latte':{S:595, M:645, L:695}, 'itm-tea-hot':{S:290, M:330, L:370}, 'itm-drip':{S:329, M:379, L:419}},
        options:{'opt-milk-2pct':0, 'opt-milk-oat':80, 'opt-milk-almond':80, 'opt-foam-sweet':95, 'opt-foam-oat':95, 'opt-syrup-gingerbread':60}}]},
    cart:{lines:[], updated_at:null, history:[]}, orders:[], credits:[], lots:[], ledger:[], deficit:0, offers:[], gift_cards:[], card_txns:[],
    egifts:[], purchases:[], saved:[], history:[]};
}
const build = (item_id, size, options = [], extra = {}) => Object.assign({item_id, size, options:options.map(option_id => ({option_id, qty:1})),
  removed:[], qty:1, label:null}, extra);
// The ledger invariants validateSeed checks (DESIGN section 3 Loyalty).
function ledgerHolds(d) {
  const remaining = d.lots.reduce((s, l) => s + l.remaining, 0);
  assert.equal(d.ledger.reduce((s, e) => s + e.points, 0), remaining - d.deficit, 'sum of ledger points = remaining - deficit');
  for (const lot of d.lots) {
    const allocated = d.ledger.reduce((s, e) => s + e.lots.reduce((a, [id, n]) => a + (id === lot.lot_id ? n : 0), 0), 0);
    assert.equal(lot.remaining, allocated, lot.lot_id + ' remaining = its allocations');
  }
  assert.ok(d.ledger.every(e => e.points !== 0), 'no zero-point entries');
}

test('calories: summed over the recipe and options (266 for a medium mocha), not available when an ingredient has no energy value', () => {
  const d = world(), mocha = build('itm-mocha', 'M');
  const syrup = build('itm-mocha', 'M', [], {options:[{option_id:'opt-milk-oat', qty:1}, {option_id:'opt-syrup-gingerbread', qty:2}], removed:['ing-whip']});
  // 60 ml espresso x 1 + 200 ml 2% x 50 + 30 ml mocha x 250 + 30 ml whip x 300, per 100 = 0.6 + 100 + 75 + 90.
  assert.deepEqual(catalog.calories(d, mocha), {kcal:266, kcal_note:null});
  assert.deepEqual(catalog.calories(d, syrup), {kcal:null, kcal_note:'not available'});
});

test('lot expiry: 23:59:59 local on the last day of the sixth month, DST-correct (a January lot expires at -06:00); stored by settle as a rule entry', () => {
  assert.equal(points.lotExpiry('2026-06-11T08:10:00-06:00'), '2026-12-31T23:59:59-07:00');
  assert.equal(points.lotExpiry('2026-07-31T23:30:00-06:00'), '2027-01-31T23:59:59-07:00');
  assert.equal(points.lotExpiry('2026-01-15T08:00:00-07:00'), '2026-07-31T23:59:59-06:00');
  const d = world(), lot = points.earn(d, {points:212, ref:'ord-0300'}, '2026-06-11T08:10:00-06:00');
  timeRules.settle({virtual_now:'2027-01-04T09:00:00-07:00'}, d, {event_id:'evt-9001'});
  assert.deepEqual(d.ledger[d.ledger.length - 1], {entry_id:'pts-0002', posted_at:'2026-12-31T23:59:59-07:00', kind:'expired', points:-212, ref:'ord-0300',
    lots:[[lot.lot_id, -212]]});
  assert.deepEqual(d.history, [{at:'2026-12-31T23:59:59-07:00', action:'points_expired', acted_by:{via:'rule', rule:'points_expiry', event_id:'evt-9001'},
    detail:{lot_id:lot.lot_id, points:212, entry_id:'pts-0002'}}]);
  ledgerHolds(d);
});

test('return and reverse: allocations rejoin their lots (an expired one is returned then expired), a reversal shortfall becomes deficit repaid only by earnings', () => {
  const d = world();
  const a = points.earn(d, {points:100, ref:'ord-0401'}, '2026-06-20T09:00:00-06:00');
  const b = points.earn(d, {points:40, ref:'ord-0410'}, '2026-11-20T09:00:00-07:00');
  const r = points.redeem(d, {lines:[{line_id:'ord-0411-1', points:120}], ref:'ord-0411'}, '2026-11-25T09:00:00-07:00');
  assert.deepEqual(r.allocations[0].lots, [[a.lot_id, 100], [b.lot_id, 20]]);
  const back = points.returnPoints(d, {lots:r.allocations[0].lots, ref:'ord-0411'}, '2027-01-02T09:00:00-07:00');
  assert.deepEqual(back.entries.map(e => [e.kind, e.points, e.lots, e.posted_at]), [['returned', 120, [[a.lot_id, 100], [b.lot_id, 20]], '2027-01-02T09:00:00-07:00'],
    ['expired', -100, [[a.lot_id, -100]], '2027-01-02T09:00:00-07:00']]);
  assert.equal(points.balance(d, '2027-01-02T09:00:00-07:00').available, 40);
  const rev = points.reverse(d, {points:70, lot_id:b.lot_id, ref:'ord-0410'}, '2027-01-02T09:05:00-07:00');
  assert.deepEqual([rev.entries[0].kind, rev.entries[0].points, rev.entries[0].lots, rev.shortfall, d.deficit], ['reversed', -70, [[b.lot_id, -40]], 30, 30]);
  points.adjust(d, {points:40, ref:'adj-0006'}, '2027-01-02T10:00:00-07:00');
  assert.deepEqual([d.deficit, points.balance(d, '2027-01-02T10:00:00-07:00').available], [30, 10]);
  const e = points.earn(d, {points:47, bonus:10, ref:'ord-0420'}, '2027-01-03T09:00:00-07:00');
  assert.deepEqual(e.entries.map(x => [x.kind, x.points]), [['deficit_repaid', 30], ['earned', 17], ['bonus', 10]]);
  assert.deepEqual([d.deficit, d.lots.find(l => l.lot_id === e.lot_id).points, points.balance(d, '2027-01-03T09:00:00-07:00').available], [0, 27, 67]);
  ledgerHolds(d);
});

test('on arrival at Foothill (closes 21:00): check_in_by 20:45; placing at 20:50 is invalid_pickup_time', () => {
  const d = world();
  const t = hours.validateTiming(d, {store:'st-foothill', mode:'drive_thru', timing:{kind:'on_arrival'}}, at('07:45'));
  assert.deepEqual([t.check_in_by, t.release_at, t.quoted_ready_at, t.timing.kind], [at('20:45'), null, null, 'on_arrival']);
  assert.throws(() => hours.validateTiming(d, {store:'st-foothill', mode:'drive_thru', timing:{kind:'on_arrival'}}, at('20:50')), {code:'invalid_pickup_time'});
});

test('effectiveState: a scheduled order is preparing from release_at, dated then, on a copy; settle stores it once with the request_id', () => {
  const d = world();
  d.orders.push({order_id:'ord-0420', placed_at:CLOCK, store_id:'st-larch', mode:'in_store', timing:{kind:'scheduled', window_start:at('09:40'), window_end:at('09:45')},
    release_at:at('09:32'), check_in_by:null, quoted_ready_at:at('09:40'), ready_at:null, hold_until:null, picked_up_at:null, status:'accepted',
    price_list_id:'pl-2026-10', tax_bp:810, lines:[], totals:{subtotal_cents:0, discount_cents:0, tax_cents:0, total_cents:0}, tender:{kind:'stored_card', last4:'4242'},
    points:{earned:0, bonus:0, lot_id:null, redeemed:[], reversed:0}, offer:null, check_in:null, pickup_code:'0000', cancellation:null, refunds:[], reports:[],
    history:[{at:CLOCK, action:'placed', acted_by:{via:'tool', request_id:'req-1'}, detail:null},
      {at:at('07:42'), action:'accepted', acted_by:{via:'event', event_id:'evt-1', actor:'store'}, detail:null}]});
  assert.equal(timeRules.effectiveState(d, at('09:31')).orders[0].status, 'accepted');
  const eff = timeRules.effectiveState(d, at('09:35')).orders[0];
  assert.deepEqual([eff.status, eff.history[2]], ['preparing', {at:at('09:32'), action:'preparing', acted_by:{via:'rule', rule:'kitchen_release', event_id:null}, detail:{from:'accepted'}}]);
  assert.deepEqual([d.orders[0].status, d.orders[0].history.length], ['accepted', 2]);
  timeRules.settle({virtual_now:at('09:35')}, d, {request_id:'req-2'});
  timeRules.settle({virtual_now:at('09:36')}, d, {request_id:'req-3'});
  assert.deepEqual([d.orders[0].status, d.orders[0].history.length, d.orders[0].history[2].acted_by], ['preparing', 3, {via:'rule', rule:'kitchen_release', request_id:'req-2'}]);
});
