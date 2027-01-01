'use strict';
// Business tests of the reports area. Expected values are worked out here from the stored records, not read from the App.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../../plugin.cjs');
const reports = require('../../src/reports.cjs');
const {addDays} = require('../../src/common.cjs');
const {fixture, delivered, T, refuses, schemaRefuses, catalog, close, entriesOf} = require('./util.cjs');
const scope = require('./scope.cjs');

const TODAY = '2026-11-18', DEFAULT = delivered('default.json');
const f = fixture({seed: DEFAULT});           // read-only here
const summary = args => f.call(T('reports.summary'), args);
const nutrient = (s, id) => s.nutrients.find(n => n.nutrient === id);

// A small account made from the fixture: only the entries, weights and records a test adds.
function account(change) {
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  Object.assign(seed, {entries: [], days: [], biometrics: [], target_versions: [], recipes: [], custom_foods: []});
  change(seed);
  return fixture({seed});
}
const add = (seed, kind, list, record) => { const id = {entry: 'ent-', biometric: 'bio-', exercise: 'ex-', water: 'wat-'}[kind] + String(++seed.counters[kind]).padStart(6, '0'); list.push({id, ...record}); };
const eat = (seed, date, food_id, grams, meal = 'lunch') => add(seed, 'entry', seed.entries, {date, meal, food: {id: food_id, version: 1}, amount: grams, unit: 'g', logged_at: date + 'T12:00:00-08:00'});
const weigh = (seed, date, kg) => add(seed, 'biometric', seed.biometrics, {kind: 'weight', taken_at: date + 'T07:00:00-08:00', values: {weight: kg}, unit: 'kg', context: null, source: 'manual', device_label: null, rev: 1});
const reported = ids => food => ids.every(id => food.nutrients[id] !== undefined);
const FOOD = catalog().foodList.find(x => reported(['energy', 'protein', 'carbs', 'fat', 'fiber', 'sodium', 'potassium', 'zinc', 'copper', 'calcium', 'magnesium', 'phosphorus', 'omega_3', 'omega_6'])(x) &&
  x.nutrients.sodium > 50 && x.nutrients.copper > 0 && x.nutrients.omega_3 > 0 && x.nutrients.energy > 50);

test('reports.summary: averages, days over and under, by the target in effect on each day', () => {
  const s = summary({from: '2026-10-22', to: TODAY, nutrients: ['sodium', 'energy']}), sodium = nutrient(s, 'sodium');
  assert.equal(s.counts.days, 28);
  assert.deepEqual(sodium.targets.map(t => [t.from, t.to, t.maximum, t.set_by]), [['2026-10-22', TODAY, 1500, 'professional']]);
  // The same days one by one, through the diary.
  const days = Array.from({length: 28}, (_, i) => f.call(T('diary.get'), {date: addDays('2026-10-22', i)})).filter(d => d.totals.entries);
  close(sodium.average, days.reduce((a, d) => a + d.totals.nutrients.sodium, 0) / days.length);
  assert.equal(sodium.days_over, days.filter(d => d.totals.nutrients.sodium > 1500).length);
  assert.ok(sodium.days_over > 0, 'some days are over the professional limit');
  assert.deepEqual(s.days.filter(d => d.over.includes('sodium')).map(d => d.date), days.filter(d => d.totals.nutrients.sodium > 1500).map(d => d.date), 'and they are named');
  close(nutrient(s, 'energy').average, days.reduce((a, d) => a + d.energy.consumed, 0) / days.length);
  // A range over a change of target judges each side by its own version.
  const longer = nutrient(summary({from: '2026-10-01', to: '2026-10-31', nutrients: ['sodium']}), 'sodium');
  assert.deepEqual(longer.targets.map(t => [t.from, t.to, t.maximum]), [['2026-10-01', '2026-10-14', 2000], ['2026-10-15', '2026-10-31', 1500]]);
  close(longer.maximum, (14 * 2000 + 17 * 1500) / 31, 0.05);
});

test('reports.summary: agrees with diary.range on every nutrient over or under', () => {
  const ids = catalog().registry.map(n => n.id).filter(id => id !== 'energy'), s = summary({from: '2026-10-20', to: TODAY, nutrients: ids});
  const range = f.call(T('diary.range'), {from: '2026-10-20', to: TODAY}), sorted = list => [...list].sort();
  assert.equal(range.days.length, s.days.length);
  let judged = 0;
  range.days.forEach((d, i) => {
    assert.equal(s.days[i].entries, d.entries); assert.equal(s.days[i].status, d.status);
    assert.deepEqual(sorted(s.days[i].under), sorted(d.under), d.date); assert.deepEqual(sorted(s.days[i].over), sorted(d.over), d.date);
    judged += d.under.length + d.over.length;
  });
  assert.ok(judged > 100);
});

test('reports.summary: ranges, defaults and refusals', () => {
  assert.deepEqual([summary({}).from, summary({}).to], ['2026-10-22', TODAY], 'the last 28 days by default');
  assert.deepEqual([summary({last_days: 7, to: '2026-03-07'}).from], ['2026-03-01']);
  assert.deepEqual(summary({last_days: 7}).nutrients.map(n => n.nutrient).slice(0, 6), ['energy', 'protein', 'carbs', 'net_carbs', 'fat', DEFAULT.settings.highlighted.find(id => !['energy', 'protein', 'carbs', 'fat'].includes(id))]);
  refuses(f, () => summary({from: '2026-11-02', to: '2026-11-01'}), 'invalid_date_range');
  refuses(f, () => summary({from: '2025-11-17', to: TODAY}), 'range_too_large');
  assert.equal(summary({from: '2025-11-18', to: TODAY, daily: false}).counts.days, 366);
  refuses(f, () => summary({from: '2026-11-31', to: TODAY}), 'invalid_arguments');
  refuses(f, () => summary({from: '2026-11-01', last_days: 3}), 'invalid_arguments');
  refuses(f, () => summary({from: '2026-10-01', to: '2026-11-01', foods: true}), 'range_too_large');
  schemaRefuses(f, T('reports.summary'), {nutrients: ['calories']});
  schemaRefuses(f, T('reports.summary'), {last_days: 367});
  const empty = summary({from: '2024-01-01', to: '2024-01-31'});
  assert.deepEqual([empty.counts.logged, nutrient(empty, 'energy').average, nutrient(empty, 'energy').lowest, empty.analysis.scores[0].score, empty.measures.length], [0, null, null, null, 0]);
});

test('reports.summary: completed days only, missing values and partial days', () => {
  const none = catalog().foodList.find(x => x.nutrients.selenium === undefined && x.nutrients.energy > 50), some = catalog().foodList.find(x => x.nutrients.selenium > 1);
  const a = account(seed => {
    eat(seed, '2026-11-10', some.id, 100); eat(seed, '2026-11-11', none.id, 100); eat(seed, '2026-11-12', some.id, 100); eat(seed, '2026-11-12', none.id, 50); eat(seed, '2026-11-12', none.id, 60);
    seed.days.push({id: seed.account_id + ':2026-11-10', date: '2026-11-10', status: 'completed', note: 'First day', rev: 1, updated_at: '2026-11-10T20:00:00-08:00'});
  });
  const s = a.call(T('reports.summary'), {from: '2026-11-09', to: '2026-11-13', nutrients: ['selenium', 'energy']}), selenium = s.nutrients[0];
  assert.deepEqual(s.counts, {days: 5, logged: 3, completed: 1, counted: 3});
  assert.equal(selenium.days_averaged, 2, 'a day no food reports is skipped, never counted as zero');
  close(selenium.average, some.nutrients.selenium);
  assert.equal(selenium.days_low_coverage, 1, 'one day of three foods, two of which do not report it');
  assert.deepEqual([s.days[0].values, s.days[2].values.selenium], [{}, null]);
  const completed = a.call(T('reports.summary'), {from: '2026-11-09', to: '2026-11-13', nutrients: ['energy'], days: 'completed'});
  assert.equal(completed.counts.counted, 1);
  close(completed.nutrients[0].average, some.nutrients.energy);
  const foods = a.call(T('reports.summary'), {from: '2026-11-09', to: '2026-11-13', foods: true, daily: false});
  assert.deepEqual([foods.days[1].note, foods.days[1].foods.length, foods.days[1].foods[0].name, foods.days[1].foods[0].amount], ['First day', 1, some.name, 100]);
});

test('reports.summary: body measures, exercise and water', () => {
  const walk = require('../../data/met.json').activities.find(x => x.met >= 3 && x.met <= 4);
  const a = account(seed => {
    weigh(seed, '2026-10-01', 70); weigh(seed, '2026-11-10', 68); weigh(seed, '2026-11-14', 67);
    for (const [date, minutes] of [['2026-11-10', 30], ['2026-11-10', 15], ['2026-11-14', 60]]) add(seed, 'exercise', seed.exercise, {date, code: walk.code, name: null, minutes, kcal: null, logged_at: date + 'T18:00:00-08:00', rev: 1});
    for (const [date, ml] of [['2026-11-11', 500], ['2026-11-11', 250], ['2026-11-12', 1000]]) add(seed, 'water', seed.water, {date, ml, at: date + 'T18:00:00-08:00'});
    add(seed, 'biometric', seed.biometrics, {kind: 'blood_pressure', taken_at: '2026-10-05T07:00:00-08:00', values: {systolic: 130, diastolic: 82, pulse: 64}, unit: 'mmHg', context: null, source: 'manual', device_label: null, rev: 1});
  });
  const s = a.call(T('reports.summary'), {from: '2026-11-08', to: '2026-11-14'}), weight = s.measures.find(m => m.id === 'weight');
  assert.deepEqual([weight.readings, weight.average, weight.lowest, weight.highest, weight.change, weight.unit], [2, 67.5, 67, 68, -1, 'kg']);
  assert.deepEqual(weight.points, [{date: '2026-11-10', value: 68}, {date: '2026-11-14', value: 67}]);
  const systolic = s.measures.find(m => m.id === 'blood_pressure.systolic');
  assert.deepEqual([systolic.readings, systolic.average, systolic.latest], [0, null, {date: '2026-10-05', value: 130}], 'a measure with older readings only is listed with its latest');
  close(s.exercise.kcal, walk.met * 68 * 0.75 + walk.met * 67);
  assert.deepEqual([s.exercise.days, s.exercise.entries, s.exercise.minutes], [2, 3, 105]);
  assert.deepEqual([s.water.days, s.water.ml, s.water.average_ml], [2, 1750, 875]);
});

test('reports.scores: balances and scores of a day worked out apart, and the same as scoresFor', () => {
  const a = account(seed => eat(seed, '2026-11-10', FOOD.id, 200)), n = id => FOOD.nutrients[id] * 2;
  const s = a.call(T('reports.scores'), {date: '2026-11-10'}), value = id => s.balances.find(b => b.id === id).value;
  close(value('omega_6_3'), n('omega_6') / n('omega_3')); close(value('zinc_copper'), n('zinc') / n('copper'));
  close(value('potassium_sodium'), n('potassium') / n('sodium')); close(value('calcium_magnesium'), n('calcium') / n('magnesium'));
  close(value('pral'), 0.49 * n('protein') + 0.037 * n('phosphorus') - 0.021 * n('potassium') - 0.026 * n('magnesium') - 0.013 * n('calcium'));
  close(value('omega_6_share'), 900 * n('omega_6') / n('energy'));
  assert.equal(value('calcium_oxalate'), null, 'no food of the day reports oxalate');
  assert.equal(s.balances.length, 7);
  const row = id => s.nutrients.find(x => x.nutrient === id), part = id => { const r = row(id); return Math.min(1, r.maximum !== null && r.value > r.maximum ? r.maximum / r.value : r.minimum === null ? 1 : r.value / r.minimum) * 100; };
  const electrolytes = s.scores.find(x => x.id === 'electrolytes');
  assert.equal(electrolytes.score, Math.round(electrolytes.nutrients.reduce((t, id) => t + part(id), 0) / 4));
  for (const id of electrolytes.nutrients) close(row(id).percent, part(id));
  assert.ok(s.scores.length <= 7 && s.sources.some(x => x.url.startsWith('https://doi.org/')));
  assert.deepEqual(reports.scoresFor(a.data, '2026-11-10'), {scores: s.scores, balances: s.balances});
  // A day with no food has no scores, and a day whose foods mostly lack a nutrient has no balance for it.
  assert.ok(a.call(T('reports.scores'), {date: '2026-11-11'}).scores.every(x => x.score === null));
  const lacking = catalog().foodList.find(x => x.nutrients.zinc === undefined);
  const b = account(seed => { eat(seed, '2026-11-10', FOOD.id, 200); eat(seed, '2026-11-10', lacking.id, 10); eat(seed, '2026-11-10', lacking.id, 20); });
  assert.equal(b.call(T('reports.scores'), {date: '2026-11-10'}).balances.find(x => x.id === 'zinc_copper').value, null);
});

test('dashboard.get: streaks, counts, energy history, weight trend and last week', () => {
  const a = account(seed => {
    for (const date of ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-16', '2026-11-17']) eat(seed, date, FOOD.id, 300);
    for (let i = 0; i < 4; i++) weigh(seed, addDays('2026-10-28', 7 * i), 70 - 0.5 * i);
  });
  const d = a.call(T('dashboard.get')), kcal = FOOD.nutrients.energy * 3;
  assert.deepEqual(d.streak, {current: 2, longest: 4, longest_from: '2026-11-01', longest_to: '2026-11-04', logged_today: false}, 'a streak lasts until a whole day is missed');
  assert.deepEqual([d.totals.foods, d.totals.days_logged, d.totals.first_day], [6, 6, '2026-11-01']);
  assert.equal(d.energy_history.length, 56);
  assert.equal(d.energy_history[55].date, TODAY);
  close(d.energy_history[54].consumed, kcal);
  assert.ok(d.energy_history[54].burned > 1000, 'burned from the weight in effect');
  assert.equal(a.call(T('profile.get'), {date: TODAY}).expenditure.total, d.today.burned, 'the same burn as the profile shows');
  assert.equal(d.energy_history[0].burned, null, 'no weight yet, so no burn');
  close(d.weight.trend.per_week, -0.5);
  assert.deepEqual([d.weight.latest.value, d.weight.goal, d.weight.forecast_date, d.week.days], [68.5, null, null, 2]);
  assert.ok(d.week.short.length === 3 && d.week.short[0].percent <= d.week.short[2].percent);
  // Today's food extends the streak at once.
  a.call(T('entries.add'), {date: TODAY, meal: 'lunch', food_id: FOOD.id, amount: 100, unit: 'g'});
  const after = a.call(T('dashboard.get'));
  assert.deepEqual([after.streak.current, after.streak.logged_today, after.today.entries], [3, true, 1]);
  close(after.today.remaining, after.today.target - FOOD.nutrients.energy);
});

test('dashboard.get: a weight goal with its forecast, a fast and sleep', () => {
  const a = account(seed => { for (let i = 0; i < 5; i++) weigh(seed, addDays('2026-10-21', 7 * i), 72 - 0.4 * i); });
  a.call(T('goals.set'), {goal_weight: 68, unit: 'kg', rate_per_week: 0.2});
  a.call(T('fasting.start'), {preset: '16-8', start_at: '2026-11-17T21:00:00-08:00'});
  a.call(T('biometrics.add'), {kind: 'sleep', taken_at: '2026-11-18T07:00:00-08:00', unit: 'hours', value: 7.5});
  const d = a.call(T('dashboard.get')), g = d.weight.goal;
  assert.deepEqual([g.start, g.goal, g.per_week, g.reached], [70.4, 68, 0.2, false]);
  close(d.weight.trend.per_week, -0.4);
  assert.equal(d.weight.forecast_date, addDays(TODAY, 42), '2.4 kg at 0.4 kg a week is six weeks');
  assert.deepEqual([d.fasting.current.hours, d.fasting.current.goal_hours, d.fasting.completed], [12, 16, 0]);
  assert.deepEqual(d.sleep, {latest: {date: TODAY, value: 7.5}, average: 7.5, points: [{date: TODAY, value: 7.5}]});
  a.call(T('profile.update'), {units: {mass: 'oz'}});
  const pounds = a.call(T('dashboard.get')).weight;
  assert.equal(pounds.unit, 'lb');
  close(pounds.goal.goal, 68 / 0.45359237); close(pounds.latest.value, 70.4 / 0.45359237);
});

// Reads CSV text back into rows, as a spreadsheet would.
function parse(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); i++; }
    else cell += c;
  }
  rows.pop();
  return rows;
}

test('reports.export: every kind reads back as the records', () => {
  const out = kind => { const r = f.call(T('reports.export'), {kind, from: '2026-11-01', to: TODAY}), rows = parse(r.text); assert.deepEqual(rows[0], r.columns); assert.equal(rows.length - 1, r.rows); assert.ok(rows.every(x => x.length === rows[0].length)); return {r, rows: rows.slice(1), at: name => rows[0].indexOf(name)}; };
  const diary = out('diary'), day = f.call(T('diary.get'), {date: '2026-11-16'}), mine = diary.rows.filter(x => x[0] === '2026-11-16');
  assert.equal(diary.r.filename, 'morselog-diary-2026-11-01-to-2026-11-18.csv');
  assert.deepEqual(mine.map(x => x[3]).sort(), entriesOf(day).map(e => e.food.name).sort());
  close(mine.reduce((a, x) => a + Number(x[diary.at('Energy (kcal)')]), 0), day.energy.consumed);
  const daily = out('nutrients'), row = daily.rows.find(x => x[0] === '2026-11-16');
  assert.equal(Number(row[daily.at('Sodium (mg)')]), day.totals.nutrients.sodium);
  assert.equal(row[daily.at('Added Sugars (g)')], day.totals.nutrients.added_sugars === null ? '' : String(day.totals.nutrients.added_sugars), 'not reported is an empty cell, not 0');
  const bio = out('biometrics'), readings = f.call(T('biometrics.list'), {from: '2026-11-01', to: TODAY}).readings;
  assert.equal(bio.rows.length, readings.reduce((a, r) => a + Object.keys(r.values).length, 0));
  const ex = out('exercise'), list = f.call(T('exercise.list'), {from: '2026-11-01', to: TODAY});
  assert.deepEqual(ex.rows.map(x => [x[0], x[1], Number(x[4])]), list.exercise.map(e => [e.date, e.name, e.kcal]));
  const year = f.call(T('reports.export'), {kind: 'exercise', from: '2025-11-18', to: TODAY});
  assert.equal(year.rows, DEFAULT.exercise.filter(e => e.date >= '2025-11-18' && e.date <= TODAY).length, 'a year is read in parts, with no day twice');
});

test('reports.export: formulas, quotes and line breaks in text are made safe', () => {
  const texts = ['=HYPERLINK("http://example.test","x")', '+1+cmd|calc', '-2+3', '@SUM(A1:A9)', '\t=1+1', '\r=1+1', '-12.5', 'Plain, with "quotes"', 'Two\r\nlines', ' =1+1'];
  const a = account(seed => texts.forEach((note, i) => seed.days.push({id: seed.account_id + ':' + addDays('2026-11-01', i), date: addDays('2026-11-01', i), status: 'open', note, rev: 1, updated_at: '2026-11-10T20:00:00-08:00'})));
  const r = a.call(T('reports.export'), {kind: 'nutrients', from: '2026-11-01', to: '2026-11-10', nutrients: ['energy']}), notes = parse(r.text).slice(1).map(x => x[x.length - 2]);
  assert.deepEqual(notes, texts.map((t, i) => (i < 6 ? "'" + t : t)), 'the first six would run as formulas; a plain number and other text are unchanged');
  a.call(T('foods.create_custom'), {name: '=1+1', category: 'snacks', serving: {label: '@bar', grams: 40}, nutrients: {energy: 100, protein: 1, carbs: 10, fat: 2}});
  const food = a.data.custom_foods[0].id;
  a.call(T('entries.add'), {date: TODAY, meal: 'snacks', food_id: food, amount: 1, unit: '@bar'});
  const cells = parse(a.call(T('reports.export'), {kind: 'diary', from: TODAY, to: TODAY}).text)[1];
  assert.deepEqual([cells[3], cells[5], cells[7]], ["'=1+1", "'@bar", '100']);
});

test('reports.export: refusals', () => {
  const run = args => () => f.call(T('reports.export'), {from: '2026-11-01', to: TODAY, ...args});
  refuses(f, run({kind: 'diary', from: TODAY, to: '2026-11-01'}), 'invalid_date_range');
  refuses(f, run({kind: 'diary', from: '2025-01-01'}), 'range_too_large');
  refuses(f, run({kind: 'exercise', nutrients: ['energy']}), 'invalid_arguments');
  refuses(f, run({kind: 'diary', from: '2025-11-18', nutrients: catalog().registry.map(n => n.id)}), 'range_too_large');
  schemaRefuses(f, T('reports.export'), {kind: 'notes', from: TODAY, to: TODAY});
  // The advice fits the reason: fewer days when the days are the limit, fewer nutrients only where there are nutrient columns.
  for (const kind of ['diary', 'nutrients', 'biometrics', 'exercise']) assert.throws(run({kind, from: '2025-01-01'}), {message: 'Choose at most 366 days.'});
  assert.throws(run({kind: 'diary', from: '2025-11-18', nutrients: catalog().registry.map(n => n.id)}), {message: /1\.5 MB\. Choose fewer days or fewer nutrients\.$/});
  assert.equal(run({kind: 'diary', from: '2023-01-01', to: '2023-01-18'})().rows, 0, 'a period without records has no rows');
});

// The limits of the timing tests are several times what a workstation needs (0.3 s here), so a busy or slow host passes and a
// step that grows with the square of the records does not.
test('reports: a year of the default account is summarized without a long wait', t => {
  const ctx = {...f.ctx}, args = {from: scope.all ? '2025-11-18' : '2026-08-19', to: TODAY, nutrients: catalog().registry.map(n => n.id)}, data = f.data;
  const time = (name, a) => { const start = process.hrtime.bigint(); const {result} = plugin.handleTool(ctx, data, T(name), a); return [Number(process.hrtime.bigint() - start) / 1e6, result]; };
  const [year, s] = time('reports.summary', args), [dash] = time('dashboard.get', {}), [csv] = time('reports.export', {kind: 'diary', from: args.from, to: TODAY});
  t.diagnostic(`reports.summary(${s.days.length} d, 94 nutrients)=${year.toFixed(0)}ms dashboard.get=${dash.toFixed(0)}ms reports.export(diary)=${csv.toFixed(0)}ms`);
  assert.equal(s.days.length, scope.all ? 366 : 92);
  for (const [label, ms] of [['summary', year], ['dashboard', dash], ['export', csv]]) assert.ok(ms < 6000, label + ' took ' + ms.toFixed(0) + ' ms');
});
