'use strict';
// Engine and read tests of the skeleton step: derivation (W1), cutoff and settle (W2), autopilot (W3), budget (W5).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T} = require('./harness.cjs');
const cal = require('../src/calendar.cjs');
const settle = require('../src/settle.cjs');
const autopilot = require('../src/autopilot.cjs');
const budget = require('../src/budget.cjs');

const rev = (data, id) => data.dishes.find(d => d.dish_id === id).revisions[0];
const dayOf = (week, date) => week.days.find(d => d.date === date);

test('W1: Harvest grain bowl contains sesame only through its dressing; the farro to quinoa swap drops wheat', () => {
  const f = fixture();
  const base = f.call('nomnibus.dishes.get', {id:'dsh-grainwhistle-01', date:'2026-12-03'}).dish;
  assert.deepEqual([base.price_cents, base.contains, base.may_contain], [1325, ['wheat', 'soy', 'sesame'], ['egg']]);
  assert.deepEqual(base.ingredients.find(i => i.ingredient_id === 'ing-toasted-sesame-oil').via, 'cmp-grainwhistle-miso-ginger');
  const swapped = f.call('nomnibus.dishes.get', {id:'dsh-grainwhistle-01', date:'2026-12-03', options:['opt-grainwhistle-01-1']}).dish;
  assert.deepEqual([swapped.contains, swapped.ingredients.find(i => i.ingredient_id === 'ing-quinoa').grams], [['soy', 'sesame'], 120]);
  const chicken = f.call('nomnibus.dishes.get', {id:'dsh-grainwhistle-01', date:'2026-12-03', options:['opt-grainwhistle-01-3']}).dish;
  assert.deepEqual([chicken.price_cents, chicken.tags], [1625, ['dairy_free', 'high_protein']], 'adding chicken drops vegan and vegetarian');
  assert.throws(() => f.call('nomnibus.dishes.get', {id:'dsh-grainwhistle-01', options:['opt-sumaccia-04-1']}), e => e.code === 'invalid_options');
});

test('W1: dishes.get calories follow the options by kcal x grams (swap: the removed grams; add: its portion); sauce on the side changes nothing', () => {
  const f = fixture({patch:d => {d.ingredients.forEach((i, k) => {i.kcal_per_100g = 50 + k;});}}), kcal = new Map(f.data.ingredients.map(i => [i.ingredient_id, i.kcal_per_100g]));
  const cal = options => f.call('nomnibus.dishes.get', {id:'dsh-grainwhistle-01', date:'2026-12-03', options}).dish.calories;
  assert.deepEqual([cal([]), cal(['opt-grainwhistle-01-2']), cal(['opt-grainwhistle-01-1']), cal(['opt-grainwhistle-01-3'])],
    [547, 547, Math.round(547 + 120 * (kcal.get('ing-quinoa') - kcal.get('ing-farro')) / 100), Math.round(547 + 150 * kcal.get('ing-chicken-breast') / 100)]);
});

test('W1: menu.get allergen_free also drops may-contain (every Sumaccia dish for sesame)', () => {
  const menu = fixture().call('nomnibus.menu.get', {id:'day-2026-12-03', allergen_free:['sesame'], course:'main'});
  const names = Object.fromEntries(menu.restaurants.map(r => [r.name, r.dishes.map(d => d.name)]));
  assert.deepEqual(names, {Grainwhistle:['Roast chicken quinoa bowl'], Curryvane:['Chana masala bowl', 'Butter chicken plate', 'Dal tadka bowl'], Sumaccia:[]});
});

test('W1 controls: a seed dish declaring only soy is allergen_mismatch; a vegan dish with honey is tag_mismatch', () => {
  assert.throws(() => fixture({patch:d => {rev(d, 'dsh-grainwhistle-01').declared_allergens = ['soy'];}}), e => e.code === 'allergen_mismatch');
  assert.doesNotThrow(() => fixture({patch:d => {rev(d, 'dsh-grainwhistle-01').declared_allergens = ['sesame', 'soy', 'wheat'];}}));
  assert.throws(() => fixture({patch:d => {rev(d, 'dsh-grainwhistle-03').ingredients.push(['ing-honey', 5]);}}), e => e.code === 'tag_mismatch');
});

test('W2: cutoffs are 15:00 on the previous business day, across closures and both DST switches', () => {
  const data = fixture().data;
  for (const [date, cutoff] of [['2026-11-30', '2026-11-25T15:00:00-06:00'], ['2025-11-03', '2025-10-31T15:00:00-05:00'], ['2026-03-09', '2026-03-06T15:00:00-06:00'],
    ['2026-12-03', '2026-12-02T15:00:00-06:00']]) assert.equal(cal.cutoffAt(data, date), cutoff, date);
});

test('W2: at 15:00:00 Thursday is locked and reads show its order; the first event after stores the same order', () => {
  const f = fixture();
  f.advance(T('2026-12-02', '14:59'));
  assert.equal(dayOf(f.call('nomnibus.week.get'), '2026-12-03').locked, false);
  f.advance(T('2026-12-02', '15:00'));
  const snapshot = f.data, thu = dayOf(f.call('nomnibus.week.get'), '2026-12-03');
  assert.deepEqual([thu.locked, thu.status, thu.order_id], [true, 'ordered', 'ord-2026-12-03']);
  const computed = f.call('nomnibus.orders.get', {id:'ord-2026-12-03'}).order;
  assert.deepEqual([computed.stored, computed.subsidy_cents, computed.personal_cents, computed.history[0].by], [false, 1325, 0, 'autopilot']);
  assert.equal(snapshot.orders.some(o => o.order_id === 'ord-2026-12-03'), false, 'env.advance_time stores nothing');
  f.event({event_id:'evt-t-out', at:T('2026-12-02', '15:05'), operation:'nomnibus.order.status', payload:{order_id:'ord-2026-12-02', kind:'delivered'}});
  const stored = f.data.orders.find(o => o.order_id === 'ord-2026-12-03');
  assert.deepEqual(stored, settle.effectiveState(snapshot, T('2026-12-02', '15:00')).orders.find(o => o.order_id === 'ord-2026-12-03'));
  assert.deepEqual(stored.history, [{at:'2026-12-02T15:00:00-06:00', action:'ordered', by:{actor:'system', id:'day-2026-12-03', rule:'cutoff'}}]);
  assert.equal(f.call('nomnibus.orders.get', {id:'ord-2026-12-03'}).order.stored, true);
});

test('W3: the Dec 7-11 week shows Monday-Thursday auto (Monday Spicy chicken shawarma plate, cap $14.00) and Friday suggested', () => {
  const week = fixture().call('nomnibus.week.get', {week_start:'2026-12-07'});
  assert.deepEqual(week.days.map(d => d.status), ['auto', 'auto', 'auto', 'auto', 'suggested']);
  const mon = week.days[0];
  assert.deepEqual([mon.selection.lines[0].name, mon.selection.total_cents, mon.selection.by, mon.cap_cents], ['Spicy chicken shawarma plate', 1390, 'autopilot', 1400]);
  assert.equal(week.days[4].suggestion.lines[0].name, 'Harvest grain bowl');
});

test('W3: after adding sesame Dec 3 keeps its pick flagged; without Grainwhistle the autopilot chooses Chana masala bowl under a $13.25 cap', () => {
  const sesame = d => {d.profile.allergens.push({code:'sesame', mode:'strict'});};
  const f = fixture({patch:sesame});
  const thu = dayOf(f.call('nomnibus.week.get'), '2026-12-03');
  assert.deepEqual([thu.status, thu.selection.lines[0].name, thu.flags.profile_conflicts], ['auto', 'Harvest grain bowl', ['sesame']]);
  const data = fixture({patch:d => {sesame(d); d.cancellations.push({cancellation_id:'cxl-0001', restaurant_id:'rst-grainwhistle', office_id:'off-harbor', date:'2026-12-03',
    dish_ids:[], locked_orders:'replace', reason:'kitchen_closed', at:'2026-12-02T09:00:00-06:00', event_id:'evt-t'});
    d.days.find(x => x.date === '2026-12-03').selection = null;}}).data;
  const day = data.days.find(d => d.date === '2026-12-03');
  assert.equal(budget.cap(data, day), 1325);
  const ranked = autopilot.ranked(data, day);
  assert.deepEqual([ranked[0].dish_id, ranked.some(r => r.restaurant_id === 'rst-sumaccia')], ['dsh-curryvane-01', false]);
});

test('W3: a cancelled order is not eaten: without the December 2 order Lemongrass scores 8 on December 10, not 5', () => {
  const data = fixture({patch:d => {d.orders.find(o => o.order_id === 'ord-2026-12-02').status = 'cancelled';}}).data;
  assert.equal(autopilot.ranked(data, data.days.find(d => d.date === '2026-12-10')).find(r => r.dish_id === 'dsh-phonetta-01').score, 8);
});

test('validateSeed rejects an unavailable dish in an open choice, dangling or future records and a line price off its revision (invalid_seed)', () => {
  const cases = {
    unavailable:d => {const g = d.dishes.find(x => x.dish_id === 'dsh-grainwhistle-01'); g.revisions.push({...structuredClone(g.revisions[0]), effective_date:'2026-12-03', available:false});},
    office:d => {d.orders[0].office_id = 'off-nowhere';},
    cancelled_dish:d => {d.cancellations.push({cancellation_id:'cxl-0001', restaurant_id:'rst-curryvane', office_id:'off-harbor', date:'2026-12-08', dish_ids:['dsh-nope-01'],
      locked_orders:'replace', reason:'sold_out', at:'2026-12-01T12:00:00-06:00', event_id:'evt-t'});},
    future_rating:d => {d.ratings[0].previous.push({stars:3, rated_at:'2026-12-05T10:00:00-06:00', by:{actor:'agent', id:'req-t'}});},
    price:d => {d.orders[0].lines[0].price_cents += 1; d.orders[0].total_cents += 1;}
  };
  for (const [name, patch] of Object.entries(cases)) assert.throws(() => fixture({patch}), e => e.code === 'invalid_seed', name);
});

test('W5: per week $70.00: Mon-Wed fixed $43.50, Thursday projected $13.25, $13.25 left; Friday if confirmed $13.25 + $2.25 (over_allowance)', () => {
  const f = fixture(), b = f.call('nomnibus.budget.get');
  assert.deepEqual(b.week.days.map(d => [d.date.slice(8), d.subsidy_cents, d.fixed]), [['30', 1350, true], ['01', 1525, true], ['02', 1475, true], ['03', 1325, false], ['04', null, false]]);
  assert.deepEqual([b.week.allowance_cents, b.week.fixed_cents, b.week.projected_cents, b.week.remaining_cents, b.amount_due_cents], [7000, 4350, 1325, 1325, 0]);
  const week = f.call('nomnibus.week.get'), thu = dayOf(week, '2026-12-03'), fri = dayOf(week, '2026-12-04');
  assert.equal(thu.cap_cents, 1325);
  assert.deepEqual([fri.status, fri.suggestion.total_cents, fri.projection, fri.flags.over_allowance],
    ['suggested', 1550, {subsidy_cents:1325, credit_cents:0, personal_cents:225, card_cents:225, if_confirmed:true}, true]);
  assert.deepEqual(b.charges.map(ch => [ch.charge_id, ch.amount_cents, ch.status]), [['chg-2026-11-13', 240, 'charged']]);
});

test('all 11 reads answer on the fixture with as_of and change nothing', () => {
  const f = fixture(), before = f.data;
  for (const [name, args] of [['account.get', {}], ['week.get', {}], ['menu.get', {id:'day-2026-12-07'}], ['dishes.get', {id:'dsh-sumaccia-04'}], ['orders.list', {}],
    ['orders.get', {id:'ord-2026-11-13'}], ['budget.get', {}], ['profile.get', {}], ['ratings.list', {}], ['reports.list', {}], ['notices.list', {}]]) {
    assert.equal(f.call('nomnibus.' + name, args).as_of, f.now, name);
  }
  assert.deepEqual(f.data, before);
  assert.deepEqual(f.call('nomnibus.notices.list').notices.map(n => n.notice_id), ['ntc-0612', 'ntc-0611', 'ntc-0610']);
  for (const [id, code] of [['day-2026-12-24', 'company_closed'], ['day-2026-12-21', 'not_published']]) {
    assert.throws(() => f.call('nomnibus.menu.get', {id}), e => e.code === code, id);
  }
});
