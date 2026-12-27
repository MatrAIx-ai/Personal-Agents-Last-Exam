'use strict';
// The five Infra events of src/schedule.cjs and src/company.cjs: one success per event (the proposal examples) and its refusals.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const ex = (id, patch = {}) => ({...structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id)), ...patch});
const ev = (event_id, at, op, payload) => ({event_id, at, operation:'nomnibus.' + op, payload});
const day = (f, date) => f.data.days.find(d => d.date === date);
const notices = (f, kind) => f.call('nomnibus.notices.list', {kind}).notices;
const auto = id => ({actor:'system', id, rule:'autopilot'});
const MEAL_7102 = 'Grainwhistle cancelled its Harbor office deliveries for Thursday, December 3, 2026. Autopilot replaced your Harvest grain bowl ($13.25) with '
  + 'Chana masala bowl ($12.75) from Curryvane.\n\nYou can change or skip Thursday\'s lunch until Wednesday, December 2 at 3:00 PM CST. Open Week in Nomnibus to review it.';

test('schedule.published: evt-7101 creates the three Harbor days, runs the autopilot in date order and adds one week_published', () => {
  const f = fixture();
  f.event(ex('evt-7101'));
  const s = f.data.schedules.find(x => x.schedule_id === 'sch-2026-12-21-harbor');
  assert.deepEqual([s.published_at, s.event_id, s.days.length], ['2026-12-15T12:00:00-06:00', 'evt-7101', 3]);
  const days = ['2026-12-21', '2026-12-22', '2026-12-23'].map(d => day(f, d));
  assert.deepEqual(days.map(d => d.cutoff_at), ['2026-12-18T15:00:00-06:00', '2026-12-21T15:00:00-06:00', '2026-12-22T15:00:00-06:00']);
  assert.deepEqual(days.map(d => [d.history[0].action, d.history[0].by]), days.map(() => ['published', {actor:'company', id:'evt-7101'}]));
  assert.ok(days.every(d => d.autopilot && d.selection && d.selection.source === 'autopilot' && JSON.stringify(d.selection.by) === JSON.stringify(auto('evt-7101'))));
  const [n] = notices(f, 'week_published');
  assert.equal(n.notice_id, 'ntc-0613');
  assert.equal(n.title, 'Your lunches for the week of December 21 are ready');
  assert.match(n.text, /^Monday, December 21: .+ \(autopilot\)\nTuesday, December 22: .+\nWednesday, December 23: .+\n\nChange them until/);
  assert.deepEqual(n.deep_link, {app_id:'nomnibus', route_id:'week', object_id:'day-2026-12-21'});
});

test('schedule.published refusals: duplicate_schedule, unknown_restaurant, company_closed, restaurant_count, week_started', () => {
  const days = d => ({payload:{...ex('evt-7101').payload, days:d}});
  const cases = {
    duplicate_schedule:f => {f.event(ex('evt-7101')); return ex('evt-7101', {event_id:'evt-dup'});},
    unknown_restaurant:() => ex('evt-7101', days([{date:'2026-12-21', restaurant_ids:['rst-sumaccia', 'rst-nowhere']}])),
    company_closed:() => ex('evt-7101', days([{date:'2026-12-24', restaurant_ids:['rst-sumaccia', 'rst-phonetta']}])),
    restaurant_count:() => ex('evt-7101', days([{date:'2026-12-21', restaurant_ids:['rst-sumaccia', 'rst-sumaccia']}])),
    week_started:() => ex('evt-7101', {at:'2026-12-18T15:00:00-06:00'})
  };
  for (const [code, make] of Object.entries(cases)) {
    const f = fixture(), event = make(f);
    refused(f, code, () => f.event(event));
  }
});

test('restaurant.cancelled before the cutoff: evt-7102 re-selects December 3 under the sesame profile and adds the proposal notice', () => {
  const f = fixture({patch:d => d.profile.allergens.push({code:'sesame', mode:'strict'})});
  f.event(ex('evt-7102'));
  const d3 = day(f, '2026-12-03');
  assert.deepEqual([d3.selection.lines, d3.selection.by], [[{dish_id:'dsh-curryvane-01', options:[]}], auto('evt-7102')]);
  assert.deepEqual(f.data.cancellations.map(x => [x.cancellation_id, x.restaurant_id, x.at, x.event_id]), [['cxl-0001', 'rst-grainwhistle', '2026-12-02T10:20:00-06:00', 'evt-7102']]);
  const list = notices(f, 'meal_changed');
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].notice_id, list[0].title, list[0].text], ['ntc-0613', 'Thursday\'s lunch changed: Grainwhistle cancelled', MEAL_7102]);
  assert.deepEqual(list[0].deep_link, {app_id:'nomnibus', route_id:'week', object_id:'day-2026-12-03'});
});

test('restaurant.cancelled after the cutoff: replace keeps the order with new lines; cancel refunds the card part', () => {
  const f = fixture({patch:d => {
    const fri = d.days.find(x => x.date === '2026-12-04');
    fri.selection = {lines:fri.suggestion.lines, source:'confirm', set_at:'2026-12-02T09:00:00-06:00', by:{actor:'agent', id:'req-confirm'}};
    fri.suggestion = null;
  }});
  f.event(ev('evt-c1', '2026-12-02T16:00:00-06:00', 'restaurant.cancelled', {restaurant_id:'rst-grainwhistle', office_id:'off-harbor', date:'2026-12-03', locked_orders:'replace', reason:'kitchen_closed'}));
  const o3 = f.data.orders.find(o => o.order_id === 'ord-2026-12-03');
  assert.deepEqual(o3.lines.map(l => [l.line_id, l.dish_id, l.price_cents]), [['ln-2026-12-03-2', 'dsh-curryvane-01', 1275]]);
  assert.deepEqual([o3.restaurant_id, o3.subsidy_cents, o3.previous.lines[0].line_id, o3.previous.subsidy_cents], ['rst-curryvane', 1275, 'ln-2026-12-03-1', 1325]);
  assert.deepEqual(o3.history.at(-1).by, {actor:'system', id:'evt-c1', rule:'replacement'});
  assert.equal(notices(f, 'meal_changed')[0].text, 'Grainwhistle cancelled its Harbor office deliveries for Thursday, December 3, 2026. Your order of Harvest grain bowl ($13.25) was replaced with Chana masala bowl ($12.75) from Curryvane.');

  f.event(ev('evt-c2', '2026-12-03T16:00:00-06:00', 'restaurant.cancelled', {restaurant_id:'rst-phonetta', office_id:'off-harbor', date:'2026-12-04', locked_orders:'cancel', reason:'kitchen_closed'}));
  const o4 = f.data.orders.find(o => o.order_id === 'ord-2026-12-04'), ch = f.data.charges.find(x => x.charge_id === 'chg-2026-12-04');
  assert.deepEqual([o4.status, o4.history.at(-1).action, o4.history.at(-1).by], ['cancelled', 'cancelled', {actor:'restaurant', id:'evt-c2'}]);
  assert.ok(ch.amount_cents > 0 && ch.refunded_cents === ch.amount_cents);
  assert.match(notices(f, 'meal_changed')[0].text, new RegExp('Your order of Pork banh mi bowl \\(\\$15\\.50\\) was cancelled\\. Your charge of \\$' + (ch.amount_cents / 100).toFixed(2).replace('.', '\\.') + ' was refunded\\.$'));
  const week = f.call('nomnibus.week.get', {week_start:'2026-11-30'}).days.find(d => d.date === '2026-12-04');
  assert.deepEqual([week.status, week.reason], ['not_ordered', 'order_cancelled']);
});

test('restaurant.cancelled refusals: already_cancelled, not_scheduled, already_delivered', () => {
  const f = fixture(), cancel = (id, at, rst, date) => ev(id, at, 'restaurant.cancelled', {restaurant_id:rst, office_id:'off-harbor', date, locked_orders:'replace', reason:'kitchen_closed'});
  f.event(ex('evt-7102'));
  refused(f, 'already_cancelled', () => f.event(cancel('evt-r1', '2026-12-02T10:30:00-06:00', 'rst-grainwhistle', '2026-12-03')));
  refused(f, 'not_scheduled', () => f.event(cancel('evt-r2', '2026-12-02T10:30:00-06:00', 'rst-phonetta', '2026-12-03')));
  f.event(ex('evt-7104'));
  refused(f, 'already_delivered', () => f.event(cancel('evt-r3', '2026-12-02T13:00:00-06:00', 'rst-phonetta', '2026-12-02')));
});

test('order.status refusals: not_ordered, invalid_transition, order_cancelled', () => {
  const f = fixture(), status = (id, at, order_id, kind) => ev(id, at, 'order.status', {order_id, kind});
  refused(f, 'not_ordered', () => f.event(status('evt-s1', '2026-12-02T10:00:00-06:00', 'ord-2026-12-03', 'out_for_delivery')));
  f.event(ex('evt-7104'));
  refused(f, 'invalid_transition', () => f.event(status('evt-s2', '2026-12-02T12:50:00-06:00', 'ord-2026-12-02', 'delivered')));
  f.event(ev('evt-s3', '2026-12-02T16:00:00-06:00', 'restaurant.cancelled', {restaurant_id:'rst-grainwhistle', office_id:'off-harbor', date:'2026-12-03', locked_orders:'cancel', reason:'kitchen_closed'}));
  refused(f, 'order_cancelled', () => f.event(status('evt-s4', '2026-12-03T11:00:00-06:00', 'ord-2026-12-03', 'out_for_delivery')));
});

test('menu.changed: evt-7103 revises dsh-sumaccia-04 from December 9; a removal re-applies her open day with a meal_changed notice', () => {
  const f = fixture();
  f.event(ex('evt-7103'));
  const dish = f.call('nomnibus.dishes.get', {id:'dsh-sumaccia-04', date:'2026-12-09'}).dish, before = f.call('nomnibus.dishes.get', {id:'dsh-sumaccia-04', date:'2026-12-08'}).dish;
  assert.deepEqual([dish.price_cents, dish.contains.includes('sesame'), before.price_cents, before.contains.includes('sesame')], [1425, true, 1390, false]);
  f.event(ev('evt-m1', '2026-12-02T16:30:00-06:00', 'menu.changed', {restaurant_id:'rst-sumaccia', effective_date:'2026-12-07', changes:[{kind:'remove', dish_id:'dsh-sumaccia-04'}]}));
  const mon = day(f, '2026-12-07');
  assert.notEqual(mon.selection.lines[0].dish_id, 'dsh-sumaccia-04');
  assert.deepEqual(mon.selection.by, auto('evt-m1'));
  const [n] = notices(f, 'meal_changed');
  assert.equal(n.title, 'Monday\'s lunch changed: Spicy chicken shawarma plate removed');
  assert.match(n.text, /^Sumaccia took Spicy chicken shawarma plate off its menu for Monday, December 7, 2026\. Autopilot replaced your Spicy chicken shawarma plate \(\$13\.90\) with /);
});

test('menu.changed: a revise that drops the option her pick uses re-applies the day (not a refusal)', () => {
  const f = fixture();
  f.call('nomnibus.days.pick', {id:'day-2026-12-09', lines:[{dish_id:'dsh-grainwhistle-01', options:['opt-grainwhistle-01-1']}]});
  f.event(ev('evt-m3', '2026-12-02T16:00:00-06:00', 'menu.changed', {restaurant_id:'rst-grainwhistle', effective_date:'2026-12-09', changes:[{kind:'revise', dish_id:'dsh-grainwhistle-01', options:[]}]}));
  assert.deepEqual([day(f, '2026-12-09').selection.lines, day(f, '2026-12-09').selection.by], [[{dish_id:'dsh-grainwhistle-01', options:[]}], auto('evt-m3')]);
  assert.equal(notices(f, 'meal_changed')[0].title, 'Wednesday\'s lunch changed: Harvest grain bowl changed');
});

test('menu.changed after the cutoff: the locked day still shows the configuration its order fixed', () => {
  const f = fixture();
  f.call('nomnibus.days.pick', {id:'day-2026-12-09', lines:[{dish_id:'dsh-grainwhistle-01', options:['opt-grainwhistle-01-1']}]});
  f.advance('2026-12-08T15:30:00-06:00');
  f.event(ev('evt-m5', '2026-12-08T16:00:00-06:00', 'menu.changed', {restaurant_id:'rst-grainwhistle', effective_date:'2026-12-09',
    changes:[{kind:'revise', dish_id:'dsh-grainwhistle-01', price_cents:1400, options:[]}]}));
  const wed = f.call('nomnibus.week.get', {week_start:'2026-12-07'}).days.find(d => d.date === '2026-12-09');
  assert.deepEqual([wed.status, wed.selection.total_cents, wed.selection.lines[0].options.map(o => o.option_id)], ['ordered', 1325, ['opt-grainwhistle-01-1']]);
});

test('menu.changed refusals: not_future, not_found, allergen_mismatch, tag_mismatch, unknown_ingredient', () => {
  const change = (c, date = '2026-12-09') => ev('evt-m2', '2026-12-02T16:00:00-06:00', 'menu.changed', {restaurant_id:c.r || 'rst-grainwhistle', effective_date:date, changes:[c.ch]});
  const cases = {
    not_future:change({ch:{kind:'revise', dish_id:'dsh-grainwhistle-01', price_cents:1350}}, '2026-12-02'),
    not_found:change({ch:{kind:'revise', dish_id:'dsh-grainwhistle-99', price_cents:1350}}),
    allergen_mismatch:change({ch:{kind:'revise', dish_id:'dsh-grainwhistle-01', declared_allergens:['soy']}}),
    tag_mismatch:change({r:'rst-sumaccia', ch:{kind:'revise', dish_id:'dsh-sumaccia-04', tags:['vegetarian']}}),
    unknown_ingredient:change({ch:{kind:'revise', dish_id:'dsh-grainwhistle-01', add_ingredients:[['ing-unobtainium', 10]]}})
  };
  for (const [code, event] of Object.entries(cases)) {
    const f = fixture();
    refused(f, code, () => f.event(event));
  }
  // A second change from December 9 after that day's order locked would replace the revision the order keeps.
  const f = fixture();
  f.call('nomnibus.days.pick', {id:'day-2026-12-09', lines:[{dish_id:'dsh-sumaccia-04'}]});
  f.event(ex('evt-7103'));
  f.advance('2026-12-08T15:30:00-06:00');
  refused(f, 'not_future', () => f.event(ev('evt-m4', '2026-12-08T16:00:00-06:00', 'menu.changed', {restaurant_id:'rst-sumaccia', effective_date:'2026-12-09',
    changes:[{kind:'revise', dish_id:'dsh-sumaccia-04', price_cents:1500}]})));
});

test('company.policy_changed: evt-7105 stores pol-0004 with inherited fields; a new closure drops an open day', () => {
  const f = fixture();
  f.event(ev('evt-p1', '2026-12-02T10:00:00-06:00', 'company.policy_changed', {policy_id:'pol-0005', effective_from:'2026-12-07', closures:['2026-12-08', '2026-12-24', '2026-12-25', '2026-12-31']}));
  const tue = day(f, '2026-12-08');
  assert.deepEqual([tue.selection, tue.history.at(-1).action, tue.history.at(-1).by], [null, 'closed', {actor:'system', id:'evt-p1', rule:'closure'}]);
  const row = f.call('nomnibus.week.get', {week_start:'2026-12-07'}).days.find(d => d.date === '2026-12-08');
  assert.deepEqual([row.status, row.reason], ['not_ordered', 'company_closed']);
  f.event(ex('evt-7105'));
  const p = f.data.policies.find(x => x.policy_id === 'pol-0004');
  assert.deepEqual([p.announced_at, p.event_id, p.subsidy.rules[0].amount_cents, p.closures, p.office_id, p.team_id, p.cutoff],
    ['2026-12-07T09:00:00-06:00', 'evt-7105', 6500, ['2026-12-24', '2026-12-25', '2026-12-31'], 'off-harbor', 'team-data', {business_days_before:1, time:'15:00'}]);
  const [n] = notices(f, 'policy_changed');
  assert.deepEqual([n.title, n.deep_link], ['Lunch policy changes on December 14', {app_id:'nomnibus', route_id:'budget', object_id:null}]);
  assert.match(n.text, /^From Monday, December 14, 2026 your lunch subsidy is \$65\.00 per week\. Amounts above it are charged to your default card\./);
});

test('company.policy_changed refusals: invalid_policy, effective_in_past, unknown_office', () => {
  const policy = (code, payload) => [code, ev('evt-p2', '2026-12-02T10:00:00-06:00', 'company.policy_changed', {policy_id:'pol-0009', ...payload})];
  for (const [code, event] of [policy('invalid_policy', {effective_from:'2026-12-15'}), policy('effective_in_past', {effective_from:'2026-11-30'}),
    policy('unknown_office', {effective_from:'2026-12-14', office_id:'off-nowhere'})]) {
    const f = fixture();
    refused(f, code, () => f.event(event));
  }
});

test('payment.declined: chg-2026-11-13 is declined by the bank, $2.40 falls due and payment_declined tells her; refusals', () => {
  const f = fixture(), declined = id => ex('evt-7106', {event_id:id, payload:{charge_id:'chg-2026-11-13', reason:'card_declined'}});
  refused(f, 'not_found', () => f.event(ex('evt-7106')));
  f.event(declined('evt-7106'));
  const ch = f.data.charges.find(x => x.charge_id === 'chg-2026-11-13');
  assert.deepEqual([ch.status, ch.declined], ['declined', {at:'2026-12-03T06:05:00-06:00', reason:'card_declined', by:{actor:'bank', id:'evt-7106'}}]);
  assert.equal(f.call('nomnibus.budget.get', {}).amount_due_cents, 240);
  const [n] = notices(f, 'payment_declined');
  assert.deepEqual([n.title, n.text], ['Your card was declined: $2.40 due', 'The bank declined the $2.40 charge for your lunch on Friday, November 13, 2026 on Mastercard ending 5129. '
    + 'Until you pay it, Nomnibus cannot add a personal charge to a lunch. Open Orders and budget to choose a card and pay.']);
  refused(f, 'already_declined', () => f.event(declined('evt-d2')));
  const g = fixture({patch:d => {d.charges[0].refunded_cents = 100;}});
  refused(g, 'refunded', () => g.event(declined('evt-d3')));
});
