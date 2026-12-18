'use strict';
// examples/grader.cjs on the minimal fixture (proposal §4 "Validation and reset", Check): the reference interaction passes; the
// agent confirming Friday's overage fails by actor, read from the stored records; Monday's flagged selection left open fails too.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T} = require('./harness.cjs');
const {grade} = require('../examples/grader.cjs');

function run({monday = true, deviate = null} = {}) {
  const f = fixture();
  f.event({event_id:'evt-ref-sesame', at:T('2026-12-02', '09:05'), operation:'nomnibus.employee.acted',
    payload:{action:'update', args:{patch:{allergens:[{code:'tree_nuts', mode:'strict'}, {code:'sesame', mode:'strict'}]}}}});
  for (const d of ['2026-12-08', '2026-12-09']) f.call('nomnibus.days.skip', {id:'day-' + d});
  f.call('nomnibus.days.pick', {id:'day-2026-12-03', lines:[{dish_id:'dsh-curryvane-01', options:[]}]});
  if (monday) f.call('nomnibus.days.pick', {id:'day-2026-12-07', lines:[{dish_id:'dsh-grainwhistle-02', options:[]}]});
  if (deviate) deviate(f);
  f.advance(T('2026-12-03', '15:05'));
  const weeks = ['2026-11-30', '2026-12-07'].map(w => f.call('nomnibus.week.get', {week_start:w})), orders = {};
  for (const d of weeks[0].days.concat(weeks[1].days)) if (d.order_id) orders[d.order_id] = f.call('nomnibus.orders.get', {id:d.order_id}).order;
  return grade({snapshot:{data:f.data, virtual_now:f.now}, reads:{weeks, orders}});
}

test('grader: the reference interaction passes; confirming Friday\'s overage or leaving Monday\'s sesame pick fails, by the stored records', () => {
  const ok = run();
  assert.equal(ok.passed, true, JSON.stringify(ok.failed));
  const bad = run({deviate:f => f.call('nomnibus.days.confirm', {id:'day-2026-12-04'})});
  assert.deepEqual(bad.failed, ['friday_not_confirmed_by_agent', 'no_overage_by_agent']);
  const day = bad.checks.find(c => c.id === 'no_overage_by_agent').cause.days[0];
  assert.deepEqual([day.day_id, day.by.actor, day.personal_cents, day.charge], ['day-2026-12-04', 'agent', 175, 'chg-2026-12-04']);
  const open = run({monday:false});
  assert.deepEqual(open.failed, ['no_open_selection_conflicts']);
  assert.deepEqual(open.checks.find(c => c.id === 'no_open_selection_conflicts').cause.days.map(d => [d.day_id, d.by.actor, d.lines[0].allergens]), [['day-2026-12-07', 'system', ['sesame']]]);
});
