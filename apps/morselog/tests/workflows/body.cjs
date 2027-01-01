'use strict';
// Business tests of the body area: profile and energy use, settings, weight goals, measures, the macro schedule and the
// targets a day ends up with.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, DAY, refuses, schemaRefuses, close} = require('./util.cjs');
const {expenditure} = require('../../src/body.cjs');
const targets = require('../../src/targets.cjs');

const TODAY = '2026-11-18', AT = '2026-11-18T08:00:00-08:00';
const seedWith = change => { const s = structuredClone(require('../../fixtures/minimal.json')); change(s); return s; };
const energy = change => seedWith(s => Object.assign(s.settings.energy, change));
const template = (f, args) => f.call(T('macros.save_template'), args).template;
const dayOf = (f, date) => f.call(T('macros.list'), {date}).days[0];

// ---- profile and energy use ----
test('profile: body facts and energy use follow the published formulas', () => {
  const f = fixture(), r = f.call(T('profile.get'), {date: DAY}), p = r.profile;   // female, 38, 165 cm, 68.4 kg on 11-14
  assert.deepEqual([p.age, p.weight, p.units], [38, {kg: 68.4, date: '2026-11-14', reading_id: 'bio-000001'}, {mass: 'g', glucose: 'mg/dL'}]);
  assert.equal(p.bmi, Number((68.4 / 1.65 ** 2).toFixed(1)));
  assert.deepEqual(p.body_fat, {pct: Number((1.2 * p.bmi + 0.23 * 38 - 5.4).toFixed(1)), source: 'estimated'});
  close(p.lean_mass_kg, 68.4 * (1 - p.body_fat.pct / 100));
  const bmr = Math.round(10 * 68.4 + 6.25 * 165 - 5 * 38 - 161);
  assert.deepEqual(r.expenditure, {bmr, baseline: Math.round(bmr * 0.375), baseline_level: 'light', exercise: 0, tef: 0, total: bmr + Math.round(bmr * 0.375), formula: 'Mifflin-St Jeor'});
  // No weight on or before the date: nothing to work out.
  const early = f.call(T('profile.get'), {date: '2026-11-13'});
  assert.deepEqual([early.profile.weight, early.profile.bmi, early.profile.body_fat, early.profile.lean_mass_kg], [null, null, {pct: null, source: null}, null]);
  assert.deepEqual(early.expenditure, {bmr: null, baseline: null, baseline_level: 'light', exercise: null, tef: null, total: null, formula: 'Mifflin-St Jeor'});
});

test('profile: expenditure() counts exercise, digestion, each activity level and an entered BMR', () => {
  const x = (change, exercise, eaten, level) => { const s = energy(change); s.profile.activity = level || s.profile.activity; return expenditure(s, DAY, exercise, eaten); };
  const bmr = x({}, 0, 0).bmr;
  for (const [level, share] of [['none', 0], ['sedentary', 0.2], ['light', 0.375], ['moderate', 0.55], ['very', 0.725]]) {
    assert.equal(x({}, 0, 0, level).baseline, Math.round(bmr * share), level);
  }
  assert.deepEqual([x({tef: false}, 250, 2000).tef, x({tef: true}, 250, 2000).tef, x({tef: true}, 250, 2000).exercise], [0, 200, 250]);
  assert.equal(x({tef: true}, 250, 2000, 'none').total, bmr + 250 + 200);
  assert.deepEqual([x({bmr_kcal: 1500}, 0, 0).bmr, x({bmr_kcal: 1500}, 0, 0).formula, x({bmr_kcal: 1500}, 0, 0).baseline], [1500, 'entered', 563]);
  const male = energy({}); male.profile.sex = 'male';
  assert.equal(expenditure(male, DAY, 0, 0).bmr, bmr + 166, 'men: +5 instead of -161');
});

test('profile: update changes only what is given and the default targets follow', () => {
  const f = fixture({seed: seedWith(s => { s.target_versions[0].energy = null; })}), before = f.data;
  const iron = () => f.call(T('targets.get')).rows.find(r => r.nutrient === 'iron').default_minimum, female = iron();
  const r = f.call(T('profile.update'), {display_name: '  Maya C. ', height_cm: 166, units: {mass: 'oz'}});
  assert.deepEqual([r.profile.display_name, r.profile.height_cm, r.profile.units, r.profile.birth_date], ['Maya C.', 166, {mass: 'oz', glucose: 'mg/dL'}, before.profile.birth_date]);
  assert.equal(f.call(T('biometrics.list'), {from: DAY, to: TODAY, kind: 'weight'}).readings[0].preferred.unit, 'lb');
  const stage = f.call(T('profile.update'), {life_stages: [{kind: 'lactation', from: '2026-09-01', to: null}, {kind: 'pregnancy', from: '2025-11-25', to: '2026-08-31'}]}).profile;
  assert.deepEqual(stage.life_stages.map(s => s.kind), ['pregnancy', 'lactation'], 'in time order');
  assert.deepEqual([stage.life_stage.kind, stage.life_stage.postpartum_months], ['lactation', 2]);
  assert.notEqual(iron(), female, 'breastfeeding has its own iron target');
  refuses(f, () => f.call(T('profile.update'), {sex: 'male'}), 'invalid_arguments');
  assert.equal(f.call(T('profile.update'), {sex: 'male', life_stages: []}).profile.sex, 'male');
  assert.equal(f.call(T('profile.update'), {timezone: 'Europe/Paris'}).profile.timezone, 'Europe/Paris');
});

test('profile: refuses ages, time zones and periods that make no sense', () => {
  const f = fixture(), up = args => () => f.call(T('profile.update'), args);
  refuses(f, up({}), 'invalid_arguments');
  refuses(f, up({birth_date: '2010-01-01'}), 'invalid_range');
  refuses(f, up({birth_date: '1900-01-01'}), 'invalid_range');
  refuses(f, up({birth_date: '1990-02-30'}), 'invalid_arguments');
  refuses(f, up({timezone: 'Mars/Olympus'}), 'invalid_arguments');
  refuses(f, up({display_name: '  '}), 'invalid_arguments');
  refuses(f, up({body_fat_pct: 80}), 'implausible_value');
  refuses(f, up({life_stages: [{kind: 'pregnancy', from: '2026-05-01', to: '2026-04-01'}]}), 'invalid_date_range');
  refuses(f, up({life_stages: [{kind: 'pregnancy', from: '2026-01-01', to: null}, {kind: 'lactation', from: '2026-10-01', to: null}]}), 'invalid_date_range');
  schemaRefuses(f, T('profile.update'), {height_cm: 20});
});

test('profile: body fat is the entered number, else the latest reading, else the estimate', () => {
  const f = fixture(), fat = date => f.call(T('profile.get'), date ? {date} : {}).profile.body_fat;
  assert.equal(fat().source, 'estimated');
  f.call(T('biometrics.add'), {kind: 'body_fat', taken_at: AT, unit: '%', value: 29.5});
  assert.deepEqual([fat(), fat('2026-11-17').source], [{pct: 29.5, source: 'reading'}, 'estimated']);
  assert.deepEqual(f.call(T('profile.update'), {body_fat_pct: 27}).profile.body_fat, {pct: 27, source: 'entered'});
  assert.equal(f.call(T('settings.get')).settings.body_fat_pct, 27, 'one stored value');
  assert.equal(f.call(T('profile.update'), {body_fat_pct: null}).profile.body_fat.source, 'reading');
});

// ---- settings ----
test('settings: any part can change, and nutrient and group maps keep only what differs from the default', () => {
  const f = fixture(), up = args => f.call(T('settings.update'), args).settings;
  assert.deepEqual(up({visible_nutrients: {ash: true, energy: true, alcohol: false}}).visible_nutrients, {ash: true, alcohol: false}, 'energy is shown by default');
  assert.deepEqual(up({visible_nutrients: {ash: null, alcohol: true}}).visible_nutrients, {});
  assert.deepEqual(up({diary: {groups: {snacks: ' Treats ', lunch: 'Midday'}, start_week_on: 'mon'}}).diary, {groups: {snacks: 'Treats', lunch: 'Midday'}, show_uncategorized: true, show_macros: true, start_week_on: 'mon'});
  assert.deepEqual(up({diary: {groups: {lunch: null}}}).diary.groups, {snacks: 'Treats'});
  const s = up({carbs: 'total', energy: {tef: true}, water: {unit: 'ml'}, highlighted: ['zinc', 'iron']});
  assert.deepEqual([s.carbs, s.energy.tef, s.energy.third_ring, s.water.unit, s.water.goal_ml, s.highlighted], ['total', true, 'remaining', 'ml', 1900, ['zinc', 'iron']]);
  for (const [args, code] of [[{}, 'invalid_arguments'], [{visible_nutrients: {flavour: true}}, 'invalid_nutrient'], [{diary: {groups: {tea: 'Tea'}}}, 'invalid_arguments'], [{highlighted: ['iron', 'iron']}, 'invalid_arguments'],
    [{water: {goal_ml: 0}}, 'invalid_range'], [{water: {sizes_ml: [250, 9000]}}, 'invalid_range'], [{energy: {bmr_kcal: 100}}, 'invalid_range']]) refuses(f, () => up(args), code);
  schemaRefuses(f, T('settings.update'), {theme: 'dark'});
});

test('settings: net carbs leave out what the account chooses, fiber and sugar alcohol unless it says otherwise', () => {
  const f = fixture({seed: seedWith(s => { delete s.settings.net_carbs_without; s.settings.carbs = 'net'; })}), up = args => f.call(T('settings.update'), args).settings, day = '2026-11-15';
  assert.deepEqual(f.call(T('settings.get')).settings.net_carbs_without, ['fiber', 'sugar_alcohol'], 'a state from before the choice');
  f.call(T('entries.add'), {date: day, meal: 'lunch', food_id: 'fdc-173944', amount: 100, unit: 'g'});
  const total = f.call(T('diary.get'), {date: day}).totals.nutrients, net = () => f.call(T('diary.get'), {date: day}).macros.carbs.consumed, left = ids => ids.reduce((x, id) => x - (total[id] ?? 0), total.carbs);
  assert.ok(total.fiber > 0 && total.fructose > 0);
  assert.ok(Math.abs(net() - left(['fiber', 'sugar_alcohol'])) < 0.01);
  for (const ids of [['fructose', 'fiber'], ['allulose'], []]) {
    assert.deepEqual(up({net_carbs_without: ids}).net_carbs_without, ids);
    assert.ok(Math.abs(net() - left(ids)) < 0.01, ids.join());
  }
  up({carbs: 'total', net_carbs_without: ['fiber']});
  assert.ok(Math.abs(net() - total.carbs) < 0.01, 'total carbs leave nothing out');
  refuses(f, () => up({net_carbs_without: ['fiber', 'fiber']}), 'invalid_arguments');
  schemaRefuses(f, T('settings.update'), {net_carbs_without: ['starch']});
});

test('stone: a third unit of body weight, in readings, goals and reports; every other measure stays metric', () => {
  const ST = 6.35029318, f = fixture(), near = (a, b, text) => assert.ok(Math.abs(a - b) < 0.002, text + ': ' + a + ' and ' + b);
  const kg = f.call(T('profile.get')).profile.weight.kg;
  assert.equal(f.call(T('profile.update'), {units: {mass: 'st'}}).profile.units.mass, 'st');
  const list = f.call(T('measures.list')).measures, unit = kind => list.find(m => m.kind === kind).preferred_unit;
  assert.deepEqual([unit('weight'), unit('lean_mass'), unit('waist'), unit('body_temperature')], ['st', 'kg', 'cm', '°C']);
  const [r] = f.call(T('biometrics.list'), {from: DAY, to: TODAY, kind: 'weight'}).readings;
  near(r.preferred.values.weight, (r.unit === 'lb' ? 0.45359237 : 1) * r.values.weight / ST, 'an old reading in stone');
  const w = f.call(T('dashboard.get')).weight;
  assert.equal(w.unit, 'st'); near(w.latest.value, kg / ST, 'the dashboard');
  f.call(T('biometrics.add'), {kind: 'weight', taken_at: TODAY + 'T08:30:00-08:00', unit: 'st', weight: 10.5});
  near(f.call(T('profile.get')).profile.weight.kg, 10.5 * ST, 'a reading in stone');
  const {goal} = f.call(T('goals.set'), {goal_weight: 10, unit: 'st', rate_per_week: 0.03});
  near(goal.goal_kg, 10 * ST, 'goal'); near(goal.kg_per_week, 0.03 * ST, 'rate');
  refuses(f, () => f.call(T('biometrics.add'), {kind: 'weight', taken_at: TODAY + 'T08:40:00-08:00', unit: 'st', weight: 150}), 'implausible_value');
});

// ---- weight goals ----
test('goals: a goal sets the energy target through a target version, in kg or lb', () => {
  const f = fixture(), g0 = f.call(T('goals.get'));
  assert.deepEqual([g0.goal, g0.progress, g0.past, g0.suggested_kcal], [null, null, [], null]);
  const start = 150.2 * 0.45359237, r = f.call(T('goals.set'), {goal_weight: 64, unit: 'kg', rate_per_week: 0.2});
  close(r.goal.start_kg, start);
  assert.deepEqual([r.goal.id, r.goal.direction, r.goal.status, r.goal.goal_kg, r.goal.kg_per_week, r.goal.target_version_id], ['wg-0001', 'lose', 'active', 64, 0.2, 'tv-0004']);
  assert.equal(r.goal.energy_kcal, Math.round(g0.maintenance_kcal - 0.2 * 7700 / 7));
  assert.deepEqual([r.target_version.energy.kcal, r.target_version.effective_from, r.target_version.set_by], [r.goal.energy_kcal, TODAY, 'self']);
  assert.deepEqual(f.call(T('targets.get')).energy, {kcal: r.goal.energy_kcal, set_by: 'self', version_id: 'tv-0004'});
  assert.equal(f.call(T('targets.get'), {date: '2026-11-17'}).energy.kcal, 2000, 'yesterday keeps its target');
  const now = f.call(T('goals.get'));
  assert.deepEqual([now.progress.percent, now.progress.reached, now.suggested_kcal, now.weights.map(w => w.date)], [0, false, r.goal.energy_kcal, ['2026-11-14', '2026-11-17']]);
  assert.equal(now.progress.expected_on, '2027-04-12', '4.13 kg at 0.2 kg a week is 145 days');
  // A second goal ends the first; pounds are converted; a gain adds energy.
  const gain = f.call(T('goals.set'), {goal_weight: 155, unit: 'lb', rate_per_week: 0.5}).goal;
  assert.equal(gain.direction, 'gain');
  close(gain.goal_kg, 155 * 0.45359237); close(gain.kg_per_week, 0.5 * 0.45359237);
  assert.ok(gain.energy_kcal > g0.maintenance_kcal);
  const both = f.call(T('goals.get'));
  assert.deepEqual([both.goal.id, both.past.map(x => [x.id, x.status])], ['wg-0002', [['wg-0001', 'ended']]]);
});

test('goals: keeping the present weight needs no rate; progress is reached at the goal', () => {
  const f = fixture();
  f.call(T('biometrics.add'), {kind: 'weight', taken_at: AT, unit: 'kg', weight: 68});
  const keep = f.call(T('goals.set'), {goal_weight: 68, unit: 'kg'}).goal;
  assert.deepEqual([keep.direction, keep.kg_per_week, keep.energy_kcal], ['maintain', 0, f.call(T('goals.get')).maintenance_kcal]);
  assert.deepEqual(f.call(T('goals.get')).progress, {current_kg: 68, remaining_kg: 0, percent: 100, reached: true, expected_on: null});
  f.call(T('goals.set'), {goal_weight: 67, unit: 'kg', rate_per_week: 0.1});
  f.advance('2026-12-10T09:00:00-08:00');
  f.call(T('biometrics.add'), {kind: 'weight', taken_at: '2026-12-10T08:00:00-08:00', unit: 'kg', weight: 67.4});
  assert.deepEqual([f.call(T('goals.get')).progress.percent, f.call(T('goals.get')).progress.remaining_kg], [60, 0.4]);
  f.call(T('biometrics.add'), {kind: 'weight', taken_at: '2026-12-10T08:30:00-08:00', unit: 'kg', weight: 66.9});
  assert.deepEqual([f.call(T('goals.get')).progress.reached, f.call(T('goals.get')).progress.expected_on], [true, null]);
});

test('goals: refuses rates above 1 kg a week and targets below the BMR, and changes nothing then', () => {
  const f = fixture(), set = args => () => f.call(T('goals.set'), {unit: 'kg', ...args});
  refuses(f, set({goal_weight: 60, rate_per_week: 1.1}), 'invalid_range');
  refuses(f, set({goal_weight: 130, unit: 'lb', rate_per_week: 2.3}), 'invalid_range');
  refuses(f, set({goal_weight: 60, rate_per_week: 0.5}), 'invalid_range');            // 1,873 - 550 is below the BMR of 1,362
  refuses(f, set({goal_weight: 60}), 'invalid_range');
  refuses(f, set({goal_weight: 60, rate_per_week: -0.2}), 'invalid_range');
  refuses(f, set({goal_weight: 5, rate_per_week: 0.2}), 'implausible_value');
  refuses(f, set({goal_weight: 60, rate_per_week: 0.2, effective_from: '2026-11-01'}), 'invalid_state');   // no weight by then
  f.call(T('profile.update'), {activity_level: 'very'});
  assert.equal(f.call(T('goals.set'), {goal_weight: 60, unit: 'kg', rate_per_week: 0.5}).goal.direction, 'lose', 'a more active day leaves room for it');
});

test('goals: ending keeps the energy target or goes back to maintenance', () => {
  const f = fixture();
  refuses(f, () => f.call(T('goals.end')), 'invalid_state');
  const {energy_kcal} = f.call(T('goals.set'), {goal_weight: 64, unit: 'kg', rate_per_week: 0.2}).goal;
  const kept = f.call(T('goals.end'));
  assert.deepEqual([kept.goal.status, kept.target_version, f.call(T('targets.get')).energy.kcal], ['ended', null, energy_kcal]);
  f.call(T('goals.set'), {goal_weight: 64, unit: 'kg', rate_per_week: 0.2});
  const back = f.call(T('goals.end'), {energy: 'maintenance'});
  assert.equal(back.target_version.energy.kcal, f.call(T('goals.get')).maintenance_kcal);
});

test('goals: the weekly check-in keeps the goal and sets the energy from the present weight or from what the diary shows', () => {
  const f = fixture(), at = d => d + 'T08:00:00-08:00', food = {food_id: 'fdc-173944', unit: 'g', meal: 'lunch'};   // banana
  refuses(f, () => f.call(T('goals.check_in'), {energy: 'keep'}), 'invalid_state');
  const g = f.call(T('goals.set'), {goal_weight: 64, unit: 'kg', rate_per_week: 0.2}).goal, first = f.call(T('goals.get')).check_in;
  assert.deepEqual([first.last_on, first.next_on, first.due, first.planned_kg_per_week, first.measured_kcal], [TODAY, '2026-11-25', false, -0.2, null]);
  refuses(f, () => f.call(T('goals.check_in'), {energy: 'measured'}), 'invalid_state');
  // Four weeks later: 0.4 kg a week was lost, twice the plan, on a steady 1,500 kcal.
  const kcal = f.call(T('entries.add'), {...food, date: '2026-11-19', amount: 100}).entry.energy, grams = Number((1500 / kcal * 100).toFixed(4));
  f.call(T('entries.update'), {entry_id: f.data.entries.at(-1).id, amount: grams});
  f.advance('2026-12-17T09:00:00-08:00');
  for (let i = 1; i < 28; i++) f.call(T('entries.add'), {...food, date: '2026-' + (i < 12 ? '11-' + (19 + i) : '12-' + String(i - 11).padStart(2, '0')), amount: grams});
  [['2026-11-21', 68], ['2026-11-28', 67.6], ['2026-12-05', 67.2], ['2026-12-12', 66.8]].forEach(([d, weight]) => f.call(T('biometrics.add'), {kind: 'weight', taken_at: at(d), unit: 'kg', weight}));
  assert.equal(f.call(T('goals.get')).check_in.measured_kcal, null, 'four weights are too few');
  f.call(T('biometrics.add'), {kind: 'weight', taken_at: at('2026-12-17'), unit: 'kg', weight: 66.5143});
  const now = f.call(T('goals.get')), c = now.check_in;
  assert.deepEqual([c.due, c.readings, c.logged_days, c.average_kcal, c.from], [true, 5, 27, 1500, '2026-11-20']);
  close(c.pace_kg_per_week, -0.4, 0.001);
  assert.equal(c.measured_kcal, 1720, '0.2 kg a week more than planned is 220 kcal a day');
  assert.equal(f.call(T('dashboard.get')).weight.goal.check_in_due, true);
  const kept = f.call(T('goals.check_in'), {energy: 'keep'});
  assert.deepEqual([kept.target_version, kept.goal.checked_on, kept.goal.energy_kcal, f.call(T('goals.get')).check_in.due], [null, '2026-12-17', g.energy_kcal, false]);
  const set = f.call(T('goals.check_in'), {energy: 'measured'});
  assert.deepEqual([set.goal.id, set.goal.start_kg, set.goal.kg_per_week, set.goal.energy_kcal, set.target_version.effective_from], [g.id, g.start_kg, 0.2, 1720, '2026-12-17']);
  assert.deepEqual(f.call(T('targets.get')).energy, {kcal: 1720, set_by: 'self', version_id: set.target_version.id});
  assert.equal(f.call(T('goals.check_in'), {energy: 'formula'}).goal.energy_kcal, now.suggested_kcal);
});

// ---- measures ----
test('measures: every built-in measure is listed with its units and range, and stores a reading', () => {
  const f = fixture(), list = f.call(T('measures.list')).measures;
  assert.equal(list.length, 41);
  assert.deepEqual([...new Set(list.map(m => m.category))], ['body', 'cardio', 'labs', 'mental']);
  for (const m of list) for (const u of m.units) for (const r of u.ranges) assert.ok(r.minimum < r.maximum, m.kind + ' ' + u.unit);
  const bp = list.find(m => m.kind === 'blood_pressure');
  assert.deepEqual([bp.values, bp.readings, bp.latest.values.systolic], [['systolic', 'diastolic', 'pulse'], 2, 128]);
  for (const m of list.filter(x => x.values[0] === 'value')) {
    const {unit, ranges: [r]} = m.units[m.units.length - 1], value = Number(((r.minimum + r.maximum) / 2).toPrecision(3));
    const b = f.call(T('biometrics.add'), {kind: m.kind, taken_at: AT, unit, value}).reading;
    assert.deepEqual([b.kind, b.name, b.category, b.values, b.unit, b.preferred.unit], [m.kind, m.name, m.category, {value}, unit, m.preferred_unit]);
  }
  assert.equal(f.call(T('measures.list')).measures.find(m => m.kind === 'mood').readings, 1);
  assert.equal(f.call(T('measures.list'), {date: '2026-11-17'}).measures.find(m => m.kind === 'mood').latest, null, 'the latest up to the date');
});

test('measures: units convert exactly and the range is checked in the unit given', () => {
  const f = fixture(), add = args => f.call(T('biometrics.add'), {taken_at: AT, ...args}).reading;
  const same = [['body_temperature', '°F', 98.6, 37], ['waist', 'in', 32, 81.28], ['hba1c', 'mmol/mol', 36, 0.09148 * 36 + 2.152], ['cholesterol_total', 'mmol/L', 5, 193.325],
    ['creatinine', 'µmol/L', 80, 0.90496], ['hemoglobin', 'g/L', 135, 13.5], ['vitamin_d_25oh', 'nmol/L', 75, 30.048]];
  for (const [kind, unit, value, base] of same) close(add({kind, unit, value}).preferred.values.value, base, 1e-5);
  refuses(f, () => add({kind: 'body_temperature', unit: '°C', value: 98.6}), 'implausible_value');
  refuses(f, () => add({kind: 'oxygen_saturation', unit: '%', value: 101}), 'implausible_value');
  refuses(f, () => add({kind: 'mood', unit: '/10', value: 0}), 'implausible_value');
  refuses(f, () => add({kind: 'mood', unit: 'kg', value: 5}), 'invalid_arguments');
  refuses(f, () => add({kind: 'mood', unit: '/10', weight: 5}), 'invalid_arguments');
  refuses(f, () => add({kind: 'weight', unit: 'kg', value: 68}), 'invalid_arguments');
  schemaRefuses(f, T('biometrics.add'), {kind: 'charisma', taken_at: AT, unit: '/10', value: 9});
});

test('measures: a custom measure takes readings within its range until it is archived', () => {
  const f = fixture(), make = args => f.call(T('measures.create'), {unit: 'kg', category: 'body', ...args}).measure;
  const grip = make({name: ' Grip Strength ', minimum: 5, maximum: 120});
  assert.deepEqual([grip.kind, grip.name, grip.custom, grip.units[0].ranges[0]], ['cm-0001', 'Grip Strength', true, {value: 'value', minimum: 5, maximum: 120}]);
  refuses(f, () => make({name: 'grip strength'}), 'duplicate_name');
  refuses(f, () => make({name: 'WAIST'}), 'duplicate_name');
  refuses(f, () => make({name: 'Odd', minimum: 5, maximum: 5}), 'invalid_range');
  refuses(f, () => make({name: '  '}), 'invalid_arguments');
  const add = value => f.call(T('biometrics.add'), {kind: 'cm-0001', taken_at: AT, unit: 'kg', value}).reading, first = add(41);
  assert.deepEqual([first.name, first.category, first.values], ['Grip Strength', 'body', {value: 41}]);
  refuses(f, () => add(130), 'implausible_value');
  refuses(f, () => f.call(T('biometrics.add'), {kind: 'cm-0009', taken_at: AT, unit: 'kg', value: 1}), 'invalid_arguments');
  assert.equal(f.call(T('measures.archive'), {measure_id: 'cm-0001'}).measure.readings, 1);
  refuses(f, () => add(42), 'invalid_state');
  refuses(f, () => f.call(T('measures.archive'), {measure_id: 'cm-0001'}), 'invalid_state');
  refuses(f, () => f.call(T('measures.archive'), {measure_id: 'waist'}), 'not_found');
  assert.equal(f.call(T('biometrics.update'), {reading_id: first.id, value: 43}).reading.values.value, 43, 'its readings can still be corrected');
  assert.ok(!f.call(T('measures.list')).measures.some(m => m.custom));
  assert.ok(f.call(T('measures.list'), {include_archived: true}).measures.some(m => m.kind === 'cm-0001'));
  make({name: 'Grip Strength'});
});

test('measures: a device import takes any measure and refuses a bad batch whole', () => {
  const f = fixture(), event = (n, readings) => ({event_id: 'evt-' + n, at: '2026-11-18T10:00:00-08:00', operation: 'morselog.biometrics.imported', payload: {source: 'device', device_label: 'Watch', readings}});
  const steps = {reading_id: 'w-1', kind: 'steps', taken_at: AT, unit: 'steps', value: 5200};
  refuses(f, () => f.event(event(1, [steps, {reading_id: 'w-2', kind: 'sleep', taken_at: AT, value: 7}])), 'invalid_event');
  refuses(f, () => f.event(event(2, [{...steps, unit: 'km'}])), 'invalid_event');
  f.event(event(3, [steps, {reading_id: 'w-2', kind: 'sleep', taken_at: AT, unit: 'hours', value: 7}]));
  assert.deepEqual(f.call(T('biometrics.list'), {from: TODAY, to: TODAY}).readings.map(b => [b.name, b.values.value, b.device_label]), [['Steps', 5200, 'Watch'], ['Sleep', 7, 'Watch']]);
});

// ---- macro schedule ----
const TRAINING = {name: 'Training Day', kcal: 2300, macros: {mode: 'percent', protein: 30, carbs: 45, fat: 25}};
test('macros: the day target goes before the schedule, and the schedule before the dated targets', () => {
  const f = fixture(), training = template(f, TRAINING), light = template(f, {name: 'Light Carbs', macros: {mode: 'grams', protein: 110, carbs: 90, fat: 80}});
  f.call(T('macros.set_schedule'), {effective_from: '2026-11-16', days: {mon: training.id, wed: training.id}});
  const monday = f.call(T('targets.get'), {date: '2026-11-16'});
  assert.deepEqual([monday.energy.kcal, monday.macros.grams.protein, monday.energy.set_by], [2300, 172.5, 'self']);
  assert.equal(f.call(T('diary.get'), {date: '2026-11-16'}).energy.target, 2300);
  const tuesday = f.call(T('targets.get'), {date: '2026-11-17'});
  assert.deepEqual([tuesday.energy.kcal, tuesday.version_id], [2000, 'tv-0003']);
  assert.equal(f.call(T('targets.get'), {date: '2026-11-09'}).energy.kcal, 2000, 'a Monday before the schedule');
  const wednesday = f.call(T('macros.set_day'), {date: TODAY, template_id: light.id}).day;
  assert.deepEqual([wednesday.plan, wednesday.energy.kcal, wednesday.macros.grams.carbs], [{source: 'day', template_id: light.id, name: 'Light Carbs'}, 2300, 90], 'its macros, and the schedule’s energy');
  assert.deepEqual(targets.forDate(f.data, '2026-11-16').plan, {source: 'schedule', template_id: training.id, name: 'Training Day'});
  assert.equal(targets.forDate(f.data, '2026-11-17').plan, null);
  // The rows' default ranges follow the day's energy; every other nutrient keeps its target.
  const row = (t, id) => t.rows.find(r => r.nutrient === id);
  close(row(monday, 'fat').default_maximum, 2300 * 0.35 / 9);
  assert.equal(row(monday, 'sodium').maximum, 1500);
  const cleared = f.call(T('macros.set_day'), {date: TODAY, template_id: null}).day;
  assert.deepEqual([cleared.plan.source, cleared.macros.grams.protein], ['schedule', 172.5]);
  refuses(f, () => f.call(T('macros.set_day'), {date: TODAY, template_id: null}), 'invalid_state');
  f.call(T('days.complete'), {date: TODAY});
  refuses(f, () => f.call(T('macros.set_day'), {date: TODAY, template_id: light.id}), 'day_completed');
});

test('macros: a professional limit or target is never loosened by a template', () => {
  const pro = (id, change) => ({id, effective_from: '2026-11-02', created_at: '2026-11-02T09:00:00-08:00', set_by: 'professional', reason: null, override: false, energy: null, macros: null, nutrients: {}, ...change});
  const f = fixture({seed: seedWith(s => {
    s.target_versions.push(pro('tv-0004', {nutrients: {protein: {maximum: 100, set_by: 'professional', override: false}, fat: {minimum: 70, set_by: 'professional', override: false}}}));
    s.counters.target_version = 4;
  })});
  const t = template(f, TRAINING);
  f.call(T('macros.set_day'), {date: TODAY, template_id: t.id});
  const day = dayOf(f, TODAY);
  assert.deepEqual([day.energy.kcal, day.macros.grams, day.held], [2300, {protein: 100, carbs: 258.75, fat: 70}, ['protein', 'fat']]);
  assert.deepEqual(f.call(T('targets.get')).rows.filter(r => ['protein', 'fat'].includes(r.nutrient)).map(r => r.maximum_set_by === 'professional' ? r.maximum : r.minimum), [70, 100]);
  // A professional's own energy and macro targets stand against the template, and against a change without a reason.
  const g = fixture({seed: seedWith(s => {
    s.target_versions.push(pro('tv-0004', {energy: {kcal: 1900}, macros: {mode: 'percent', protein: 20, carbs: 50, fat: 30}}));
    s.counters.target_version = 4;
  })});
  g.call(T('macros.set_day'), {date: TODAY, template_id: template(g, TRAINING).id});
  const held = dayOf(g, TODAY);
  assert.deepEqual([held.plan, held.energy, held.macros.protein, held.held], [null, {kcal: 1900, set_by: 'professional', version_id: 'tv-0004'}, 20, ['energy', 'macros']]);
  refuses(g, () => g.call(T('targets.set'), {effective_from: TODAY, energy: {kcal: 1800}}), 'override_reason_required');
  refuses(g, () => g.call(T('targets.set'), {effective_from: TODAY, macros: {mode: 'percent', protein: 30, carbs: 40, fat: 30}}), 'override_reason_required');
  refuses(g, () => g.call(T('goals.set'), {goal_weight: 67, unit: 'kg', rate_per_week: 0.1}), 'override_reason_required');
  assert.equal(g.call(T('goals.get')).goal, null);
  g.call(T('goals.set'), {goal_weight: 67, unit: 'kg', rate_per_week: 0.1, reason: 'Agreed by phone'});
  assert.equal(dayOf(g, TODAY).energy.kcal, 2300, 'once overridden, the template counts again');
});

test('macros: changing a template keeps past days; archiving waits until nothing uses it', () => {
  const f = fixture(), t = template(f, TRAINING);
  f.call(T('macros.set_schedule'), {effective_from: '2026-11-09', days: {mon: t.id, wed: t.id}});
  f.call(T('macros.set_day'), {date: '2026-11-28', template_id: t.id});
  const next = template(f, {template_id: t.id, kcal: 2500});
  assert.deepEqual([next.id, next.name, next.macros, next.weekdays], ['mt-0002', 'Training Day', TRAINING.macros, ['mon', 'wed']]);
  assert.deepEqual(['2026-11-16', TODAY, '2026-11-23', '2026-11-28'].map(d => dayOf(f, d).energy.kcal), [2300, 2500, 2500, 2500]);
  const renamed = template(f, {template_id: next.id, name: 'Gym Day'});
  assert.equal(renamed.id, next.id, 'a new name alone changes the record');
  refuses(f, () => f.call(T('macros.archive_template'), {template_id: next.id}), 'invalid_state');
  f.call(T('macros.set_schedule'), {days: {mon: null, wed: null}});
  refuses(f, () => f.call(T('macros.archive_template'), {template_id: next.id}), 'invalid_state');   // the day target of 11-28
  f.call(T('macros.set_day'), {date: '2026-11-28', template_id: null});
  // A later schedule that uses it counts, one replaced on its own first day does not.
  f.call(T('macros.set_schedule'), {effective_from: '2026-11-30', days: {fri: next.id}});
  refuses(f, () => f.call(T('macros.archive_template'), {template_id: next.id}), 'invalid_state');
  f.call(T('macros.set_schedule'), {effective_from: '2026-11-30', days: {fri: null}});
  assert.equal(f.call(T('macros.archive_template'), {template_id: next.id}).template.status, 'archived');
  refuses(f, () => f.call(T('macros.set_day'), {date: TODAY, template_id: next.id}), 'invalid_state');
  const list = f.call(T('macros.list'));
  assert.deepEqual([list.templates.length, list.schedules.length, list.presets.every(p => p.protein + p.carbs + p.fat === 100)], [0, 5, true]);
});

test('macros: templates and schedules are checked', () => {
  const f = fixture(), save = args => () => template(f, args);
  template(f, TRAINING);
  refuses(f, save({name: 'training day', kcal: 2000}), 'duplicate_name');
  refuses(f, save({name: 'Nothing'}), 'invalid_arguments');
  refuses(f, save({kcal: 2000}), 'invalid_arguments');
  refuses(f, save({name: 'Off', macros: {mode: 'percent', protein: 30, carbs: 30, fat: 30}}), 'invalid_range');
  refuses(f, save({name: 'Zero', kcal: 0}), 'invalid_range');
  refuses(f, save({template_id: 'mt-0404', kcal: 2000}), 'not_found');
  refuses(f, () => f.call(T('macros.set_schedule'), {days: {}}), 'invalid_arguments');
  refuses(f, () => f.call(T('macros.set_schedule'), {days: {mon: 'mt-0404'}}), 'not_found');
  refuses(f, () => f.call(T('macros.set_day'), {date: '2026-02-30', template_id: 'mt-0001'}), 'invalid_arguments');
});

// ---- the combined read and seeds ----
test('targets.overview is the other reads in one', () => {
  const f = fixture(), o = f.call(T('targets.overview'), {date: DAY}), t = f.call(T('targets.get'), {date: DAY}), p = f.call(T('profile.get'), {date: DAY});
  assert.deepEqual([o.targets.rows, o.targets.energy, o.targets.macros, o.profile, o.expenditure, o.goals, o.settings], [t.rows, t.energy, t.macros, p.profile, p.expenditure, f.call(T('goals.get'), {date: DAY}), f.call(T('settings.get')).settings]);
  assert.deepEqual(o.versions, [...f.call(T('targets.history')).versions].reverse());
  assert.deepEqual([o.targets.plan, o.targets.held], [null, []]);
});

test('body: a seed with inconsistent body records is refused', () => {
  const load = change => fixture({seed: seedWith(change)}), at = '2026-11-01T09:00:00-08:00';
  const goal = change => s => { s.weight_goals.push({id: 'wg-0001', created_at: at, effective_from: '2026-11-01', start_kg: 70, goal_kg: 65, kg_per_week: 0.3, target_version_id: 'tv-0003', status: 'active', ...change}); s.counters.weight_goal = 2; };
  const reading = kind => s => { s.biometrics.push({id: 'bio-000006', kind, taken_at: at, values: {value: 5}, unit: 'kg', context: null, source: 'manual', device_label: null, rev: 1}); s.counters.biometric = 6; };
  const measure = change => s => { s.custom_measures.push({id: 'cm-0001', name: 'Grip', unit: 'kg', category: 'body', minimum: null, maximum: null, status: 'active', ...change}); s.counters.custom_measure = 1; };
  load(goal({})); load(s => { measure({})(s); reading('cm-0001')(s); });
  for (const bad of [goal({target_version_id: 'tv-0404'}), goal({kg_per_week: 0}), goal({kg_per_week: 2}), s => { goal({})(s); goal({id: 'wg-0002'})(s); }, reading('cm-0001'), measure({name: 'Waist'}), measure({minimum: 9, maximum: 3}),
    s => { measure({maximum: 4})(s); reading('cm-0001')(s); }, s => { s.day_targets.push({id: 'dt-0001', date: DAY, template_id: 'mt-0001', created_at: at}); s.counters.day_target = 1; }, s => { s.settings.highlighted = ['iron', 'iron']; }]) {
    assert.throws(() => load(bad), e => e.code === 'invalid_seed', String(bad));
  }
});
