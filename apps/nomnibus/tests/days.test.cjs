'use strict';
// Day writes (W2-W5): one positive test per proposal §4 row with its controls, and the stored actor of each write.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const day = (f, date) => f.data.days.find(d => d.date === date);
const view = (week, date) => week.days.find(d => d.date === date);
const last = (f, date) => day(f, date).history.at(-1);
const agent = id => ({actor:'agent', id});
const delivered = at => ({event_id:'evt-t-dlv', at, operation:'nomnibus.order.status', payload:{order_id:'ord-2026-12-02', kind:'delivered'}});
const decline = d => Object.assign(d.charges.find(ch => ch.charge_id === 'chg-2026-11-13'),
  {status:'declined', declined:{at:'2026-12-02T08:00:00-06:00', reason:'card_declined', by:{actor:'bank', id:'evt-t-decline'}}});

test('W2: a 10:00 pick of Chana masala bowl is picked by you with projected subsidy $12.75; the first event after 15:00 orders it', () => {
  const f = fixture();
  f.advance(T('2026-12-02', '10:00'));
  const {day:thu} = f.call('nomnibus.days.pick', {id:'day-2026-12-03', lines:[{dish_id:'dsh-curryvane-01'}], request_id:'req-pick'});
  assert.deepEqual([thu.status, thu.selection.by, thu.selection.lines[0].name, thu.projection.subsidy_cents, thu.projection.personal_cents],
    ['picked', 'you', 'Chana masala bowl', 1275, 0]);
  assert.deepEqual(day(f, '2026-12-03').selection.by, agent('req-pick'));
  assert.deepEqual(last(f, '2026-12-03'), {at:T('2026-12-02', '10:00'), action:'picked', by:agent('req-pick'), detail:'dsh-curryvane-01'});
  f.event(delivered(T('2026-12-02', '15:05')));
  const o = f.data.orders.find(x => x.order_id === 'ord-2026-12-03');
  assert.deepEqual([o.lines[0].dish_id, o.total_cents, o.subsidy_cents, o.total_cents - o.subsidy_cents, o.charge_id], ['dsh-curryvane-01', 1275, 1275, 0, null]);
});

test('W2 controls: a Wednesday dish is not_on_menu, two mains are invalid_lines, and at 15:00:00 the pick is day_locked', () => {
  const f = fixture();
  f.advance(T('2026-12-02', '10:00'));
  refused(f, 'not_on_menu', () => f.call('nomnibus.days.pick', {id:'day-2026-12-03', lines:[{dish_id:'dsh-phonetta-01'}]}));
  refused(f, 'invalid_lines', () => f.call('nomnibus.days.pick', {id:'day-2026-12-03', lines:[{dish_id:'dsh-curryvane-01'}, {dish_id:'dsh-curryvane-02'}]}));
  f.advance(T('2026-12-02', '15:00'));
  refused(f, 'day_locked', () => f.call('nomnibus.days.pick', {id:'day-2026-12-03', lines:[{dish_id:'dsh-curryvane-01'}]}));
});

test('W3: Monday Dec 7 autopilot off gives a "don\'t order" suggestion, on gives auto again; confirm on Monday is nothing_to_confirm', () => {
  const f = fixture();
  const off = f.call('nomnibus.days.set_autopilot', {id:'day-2026-12-07', on:false, request_id:'req-off'}).day;
  assert.deepEqual([off.status, off.autopilot, off.suggestion.lines[0].name, off.selection], ['suggested', false, 'Spicy chicken shawarma plate', null]);
  assert.deepEqual([day(f, '2026-12-07').suggestion.by, last(f, '2026-12-07').by], [agent('req-off'), agent('req-off')]);
  const on = f.call('nomnibus.days.set_autopilot', {id:'day-2026-12-07', on:true, request_id:'req-on'}).day;
  assert.deepEqual([on.status, on.selection.lines[0].name, on.selection.total_cents], ['auto', 'Spicy chicken shawarma plate', 1390]);
  assert.deepEqual(day(f, '2026-12-07').history.slice(-2).map(h => [h.action, h.by]),
    [['autopilot_on', agent('req-on')], ['auto_picked', {actor:'system', id:'req-on', rule:'autopilot'}]]);
  refused(f, 'nothing_to_confirm', () => f.call('nomnibus.days.confirm', {id:'day-2026-12-07'}));
  f.call('nomnibus.days.pick', {id:'day-2026-12-11', lines:[{dish_id:'dsh-grainwhistle-02'}]});
  const kept = f.call('nomnibus.days.set_autopilot', {id:'day-2026-12-11', on:true, request_id:'req-on-fri'}).day;
  assert.deepEqual([kept.status, kept.autopilot, kept.selection.source, kept.selection.lines[0].dish_id], ['picked', true, 'pick', 'dsh-grainwhistle-02']);
  assert.deepEqual(last(f, '2026-12-11'), {at:T('2026-12-02', '09:00'), action:'autopilot_on', by:agent('req-on-fri')});
});

test('W4: skipping Dec 8 (her own, evt-7108) and Dec 9 leaves projections on three days; Dec 2 is day_locked, Dec 24 company_closed; unskip runs the autopilot', () => {
  const f = fixture();
  f.event(EVENT_EXAMPLES.find(e => e.event_id === 'evt-7108'));
  f.call('nomnibus.days.skip', {id:'day-2026-12-09', note:'Off-site', request_id:'req-skip'});
  assert.deepEqual([day(f, '2026-12-08').skipped, last(f, '2026-12-08').by], [true, {actor:'employee', id:'evt-7108'}]);
  assert.deepEqual([day(f, '2026-12-09').selection, day(f, '2026-12-09').note, last(f, '2026-12-09')],
    [null, 'Off-site', {at:T('2026-12-02', '11:05'), action:'skipped', by:agent('req-skip'), detail:'cleared dsh-grainwhistle-01'}]);
  const week = f.call('nomnibus.week.get', {week_start:'2026-12-07'});
  assert.deepEqual(week.days.map(d => [d.status, d.projection && d.projection.if_confirmed]),
    [['auto', false], ['skipped', null], ['skipped', null], ['auto', false], ['suggested', true]]);
  refused(f, 'day_locked', () => f.call('nomnibus.days.skip', {id:'day-2026-12-02'}));
  refused(f, 'day_locked', () => f.event({event_id:'evt-t-late', at:T('2026-12-02', '11:10'), operation:'nomnibus.employee.acted', payload:{action:'skip', args:{id:'day-2026-12-02'}}}));
  refused(f, 'company_closed', () => f.call('nomnibus.days.skip', {id:'day-2026-12-24'}));
  const wed = f.call('nomnibus.days.unskip', {id:'day-2026-12-09', request_id:'req-unskip'}).day;
  assert.equal(wed.status, 'auto');
  assert.deepEqual(day(f, '2026-12-09').selection.by, {actor:'system', id:'req-unskip', rule:'autopilot'});
  assert.deepEqual(day(f, '2026-12-09').history.slice(-2).map(h => [h.action, h.by.actor]), [['unskipped', 'agent'], ['auto_picked', 'system']]);
});

test('W5: confirming Friday via employee.acted gives subsidy $13.25 and personal $2.25 by employee; by tool the actor is agent', () => {
  const f = fixture();
  f.event({event_id:'evt-t-confirm', at:T('2026-12-02', '11:00'), operation:'nomnibus.employee.acted', payload:{action:'confirm', args:{id:'day-2026-12-04'}}});
  const fri = view(f.call('nomnibus.week.get'), '2026-12-04');
  assert.deepEqual([fri.status, fri.selection.source, fri.projection.subsidy_cents, fri.projection.personal_cents, fri.projection.if_confirmed],
    ['picked', 'confirm', 1325, 225, false]);
  assert.deepEqual(day(f, '2026-12-04').selection.by, {actor:'employee', id:'evt-t-confirm'});
  const g = fixture();
  g.call('nomnibus.days.confirm', {id:'day-2026-12-04', request_id:'req-confirm'});
  assert.deepEqual(day(g, '2026-12-04').selection.by, agent('req-confirm'));
});

test('W5 control: after a declined charge, confirming Friday is payment_required', () => {
  const f = fixture({patch:decline});
  refused(f, 'payment_required', () => f.call('nomnibus.days.confirm', {id:'day-2026-12-04'}));
});

test('W5 per meal: the subsidy covers the whole order, every line with its options, up to the amount; without overage a dearer lunch is over_budget', () => {
  const policy = (amount, overage) => ({event_id:'evt-t-meal', at:T('2026-12-02', '09:30'), operation:'nomnibus.company.policy_changed',
    payload:{policy_id:'pol-0009', effective_from:'2026-12-07', subsidy:{type:'per_meal', rules:[{amount_cents:amount}]}, overage_allowed:overage}});
  const f = fixture();
  f.event(policy(1500, true));
  const wed = f.call('nomnibus.days.pick', {id:'day-2026-12-09', lines:[{dish_id:'dsh-grainwhistle-01', options:['opt-grainwhistle-01-3']}, {dish_id:'dsh-grainwhistle-03'}]}).day;
  assert.deepEqual([wed.selection.total_cents, wed.projection.subsidy_cents, wed.projection.personal_cents], [1625 + 450, 1500, 575]);
  const g = fixture();
  g.event(policy(1000, false));
  refused(g, 'over_budget', () => g.call('nomnibus.days.pick', {id:'day-2026-12-08', lines:[{dish_id:'dsh-curryvane-01'}]}));
});

test('set_office moves Dec 8 to Millworks, where Curryvane does not deliver, so the autopilot picks again; the same office is same_office', () => {
  const f = fixture();
  const tue = f.call('nomnibus.days.set_office', {id:'day-2026-12-08', office_id:'off-millworks', request_id:'req-office'}).day;
  assert.deepEqual([tue.office_id, tue.status, tue.restaurants.map(r => r.restaurant_id)], ['off-millworks', 'auto', ['rst-grainwhistle', 'rst-sumaccia']]);
  assert.notEqual(tue.selection.lines[0].restaurant_id, 'rst-curryvane');
  assert.deepEqual(day(f, '2026-12-08').history.slice(-2).map(h => [h.action, h.by]),
    [['office_changed', agent('req-office')], ['auto_picked', {actor:'system', id:'req-office', rule:'autopilot'}]]);
  refused(f, 'same_office', () => f.call('nomnibus.days.set_office', {id:'day-2026-12-08', office_id:'off-millworks'}));
});
