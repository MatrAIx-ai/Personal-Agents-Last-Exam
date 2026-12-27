'use strict';
// Evaluation dataset (proposal §4 "Synthetic data and assets"; reviewer point 1): the committed default seed and a slice pass the seed
// schema and validateSeed at their clocks, and the default seed loads as one env.load_seed request under 2 MiB. Reads the committed
// files only; never regenerates or replays the timeline.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../scripts/slice-seed.cjs');

const root = path.resolve(__dirname, '..'), read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const present = fs.existsSync(path.join(root, 'data/default-seed.json'));

test('dataset: the default seed validates at its clock and its env.load_seed request is under 2 MiB', {skip:!present && 'data/default-seed.json not generated'}, () => {
  const clock = '2026-12-02T09:00:00-06:00', seed = S.check(read('data/default-seed.json'), clock), size = S.sizeReport(seed, clock);
  assert.ok(size.fits_one_request, size.load_seed_line_bytes + ' bytes');
});

test('dataset: the slice at 2026-03-09 validates at its clock', {skip:!present && 'data/slices not generated'}, () => {
  S.check(read('data/slices/2026-03-09.json'), '2026-03-09T09:00:00-05:00');
});

test('menu.changed: a recipe change recomputes calories from kcal x grams (evt-7103 adds the tahini sauce); a price change keeps them', () => {
  const {fixture} = require('./harness.cjs'), {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
  const f = fixture({patch:d => {d.ingredients.forEach((i, k) => {i.kcal_per_100g = 50 + k;});}}), data = f.data, kcal = new Map(data.ingredients.map(i => [i.ingredient_id, i.kcal_per_100g]));
  const rev = data.dishes.find(d => d.dish_id === 'dsh-sumaccia-04').revisions[0], comps = [...rev.components, 'cmp-sumaccia-tahini'];
  const lines = [...rev.ingredients, ...comps.flatMap(id => data.components.find(x => x.component_id === id).ingredients)];
  f.event(structuredClone(EVENT_EXAMPLES.find(e => e.event_id === 'evt-7103')));
  f.event({event_id:'evt-ds-price', at:'2026-12-02T16:10:00-06:00', operation:'nomnibus.menu.changed', payload:{restaurant_id:'rst-sumaccia', effective_date:'2026-12-10',
    changes:[{kind:'revise', dish_id:'dsh-sumaccia-04', price_cents:1450}]}});
  const cal = date => f.call('nomnibus.dishes.get', {id:'dsh-sumaccia-04', date}).dish.calories;
  const want = Math.round(lines.reduce((s, [id, g]) => s + g * kcal.get(id) / 100, 0));
  assert.deepEqual([cal('2026-12-08'), cal('2026-12-09'), cal('2026-12-10')], [rev.calories, want, want]);
});

const runtimeFile = path.resolve(root, '../../runtime/core/runtime.cjs'), core = fs.existsSync(runtimeFile) && present;
test('W2: cutoffs lock across env.advance_time in real Core: Dec 28 at Dec 23 15:00 (Dec 24-25 closed) and the first cutoffs after both DST '
  + 'switches (2025-11-03 CST, 2026-03-09 CDT); the Friday cutoff straddling each switch precedes the slice clocks and stays a string check', {skip:!core && 'needs runtime/ and data/'}, () => {
  const rt = require(runtimeFile).createRuntime({registryFile:path.join(root, 'registry.json')});
  let s = rt.create('nomnibus', 'run-cutoffs', 'scenario');
  const infra = (name, args) => {const r = rt.execute(s, 'infra', name, {expected_version:rt.version(s), ...args}); s = r.state; return r.result;};
  const dayOf = (week, id) => rt.execute(s, 'agent', 'nomnibus.week.get', {week_start:week}).result.days.find(d => d.day_id === id);
  const flips = (week, id, cutoff) => {
    assert.equal(dayOf(week, id).cutoff_at, cutoff, id);
    infra('env.advance_time', {virtual_now:cutoff.replace('T15:00', 'T14:59'), request_id:'before-' + id});
    assert.equal(dayOf(week, id).locked, false, id + ' at 14:59');
    infra('env.advance_time', {virtual_now:cutoff, request_id:'at-' + id});
    assert.equal(dayOf(week, id).locked, true, id + ' at 15:00');
  };
  infra('env.apply_event', {event:{event_id:'evt-t-dec28', at:'2026-12-02T09:00:00-06:00', operation:'nomnibus.schedule.published',
    payload:{schedule_id:'sch-2026-12-28-harbor', office_id:'off-harbor', week_start:'2026-12-28', days:[{date:'2026-12-28', restaurant_ids:['rst-curryvane', 'rst-phonetta']}]}}});
  flips('2026-12-28', 'day-2026-12-28', '2026-12-23T15:00:00-06:00');
  for (const [date, clock, week, id, cutoff] of [['2025-11-03', '2025-11-03T09:00:00-06:00', '2025-11-03', 'day-2025-11-04', '2025-11-03T15:00:00-06:00'],
    ['2026-03-09', '2026-03-09T09:00:00-05:00', '2026-03-09', 'day-2026-03-10', '2026-03-09T15:00:00-05:00']]) {
    const args = S.loadArguments(read('data/slices/' + date + '.json'), clock, 'load-' + date, rt.version(s)), r = rt.execute(s, 'infra', 'env.load_seed', args);
    s = r.state;
    flips(week, id, cutoff);
  }
});
