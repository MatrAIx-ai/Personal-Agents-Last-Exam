'use strict';
// Workflow 3: dated target versions over the package defaults, judged by date, with the professional-limit rule.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, DAY, refuses, schemaRefuses, catalog, close} = require('./util.cjs');

const row = (t, id) => t.rows.find(r => r.nutrient === id);
const set = (f, args) => f.call(T('targets.set'), {effective_from: '2026-11-18', ...args}).target_version;

test('targets: the seed resolves professional, self and default rows for a date', () => {
  const f = fixture();
  const t = f.call(T('targets.get'), {date: DAY});
  assert.deepEqual([t.date, t.version_id, t.effective_from], [DAY, 'tv-0003', '2026-11-01']);
  // Every nutrient but energy has a row, and this person counts net carbs, which have their own beside carbs.
  assert.deepEqual(t.rows.map(r => r.nutrient), catalog().registry.filter(n => n.id !== 'energy').flatMap(n => (n.id === 'carbs' ? ['carbs', 'net_carbs'] : [n.id])));
  // The split is the target; the general range gives way to it but is still named.
  assert.deepEqual(['protein', 'net_carbs', 'carbs', 'fat'].map(id => [row(t, id).target, row(t, id).minimum, row(t, id).maximum]), [[125, null, null], [225, null, null], [null, null, null], [t.macros.grams.fat, null, null]]);
  assert.ok(row(t, 'carbs').default_minimum > 0 && row(t, 'protein').set_by === 'self');
  const sodium = row(t, 'sodium');
  assert.deepEqual([sodium.maximum, sodium.maximum_set_by, sodium.set_by, sodium.override], [1500, 'professional', 'professional', false]);
  const fiber = row(t, 'fiber');
  assert.deepEqual([fiber.minimum, fiber.minimum_set_by], [30, 'self']);
  assert.deepEqual(t.energy, {kcal: 2000, set_by: 'self', version_id: 'tv-0001'});
  assert.deepEqual([t.macros.mode, t.macros.protein, t.macros.carbs, t.macros.fat], ['percent', 25, 45, 30]);
  assert.deepEqual([t.macros.grams.protein, t.macros.grams.carbs], [125, 225]);
  close(t.macros.grams.fat, 2000 * 0.3 / 9);
  for (const r of t.rows) {
    if (r.minimum_set_by === 'default') assert.equal(r.minimum, r.default_minimum);
    if (r.maximum_set_by === 'default') assert.equal(r.maximum, r.default_maximum);
    if (r.target === null && r.minimum === null && r.maximum === null) assert.equal(r.set_by, null, 'a nutrient with no source value is "Not set"');
  }
  // Before any version, only defaults apply.
  const early = f.call(T('targets.get'), {date: '2024-12-31'});
  assert.deepEqual([early.version_id, early.macros], [null, null]);
  assert.ok(early.rows.every(r => [r.minimum_set_by, r.maximum_set_by].every(s => s === null || s === 'default')));
  assert.equal(row(early, 'sodium').maximum, row(early, 'sodium').default_maximum);
  // Today is the default date.
  assert.equal(f.call(T('targets.get')).date, '2026-11-18');
  refuses(f, () => f.call(T('targets.get'), {date: '2026-11-31'}), 'invalid_arguments');
});

test('targets: defaults come from the DRI group of the profile and cite their sources', () => {
  const f = fixture();
  const dri = catalog().dri, t = f.call(T('targets.get'), {date: DAY});
  const group = dri.groups.find(g => g.sex === 'female' && g.age_min <= 38 && 38 <= (g.age_max ?? 200) && g.life_stage === 'general');
  assert.ok(group, 'dri.json has a group for a 38-year-old woman');
  assert.equal(t.defaults_source.group, group.id);
  const sourceIds = new Set(dri.sources.map(s => s.id));
  assert.ok(t.defaults_source.sources.length >= 1 && t.defaults_source.sources.every(s => sourceIds.has(s.id) && /^https:\/\//.test(s.url)));
  const ruled = new Set(['carbs', 'fat', 'saturated', 'protein']);
  for (const v of dri.values.filter(x => x.group === group.id && !ruled.has(x.nutrient))) {
    assert.equal(row(t, v.nutrient)['default_' + v.kind], v.value, v.nutrient + ' ' + v.kind + ' comes from ' + v.source);
  }
  // form_specific_uls (supplement-only ULs) are never target maximums.
  for (const u of (dri.form_specific_uls || []).filter(x => x.group === group.id)) {
    const max = dri.values.find(v => v.group === group.id && v.nutrient === u.nutrient && v.kind === 'maximum');
    assert.equal(row(t, u.nutrient).default_maximum, max ? max.value : null, u.nutrient);
  }
});

test('targets: macro defaults follow the documented rule (RDA vs AMDR, protein per kg of the latest weight)', () => {
  const f = fixture();
  const dri = catalog().dri, t = f.call(T('targets.get'), {date: DAY}), kcal = 2000;   // tv-0001 sets 2,000 kcal
  const group = t.defaults_source.group;
  const pct = id => dri.percent_ranges.find(r => r.group === group && r.nutrient === id);
  const rda = dri.values.find(v => v.group === group && v.nutrient === 'carbs' && v.kind === 'minimum');
  close(row(t, 'carbs').default_minimum, Math.max(rda ? rda.value : 0, pct('carbs').min_pct / 100 * kcal / 4));
  close(row(t, 'carbs').default_maximum, pct('carbs').max_pct / 100 * kcal / 4);
  close(row(t, 'fat').default_minimum, pct('fat').min_pct / 100 * kcal / 9);
  close(row(t, 'fat').default_maximum, pct('fat').max_pct / 100 * kcal / 9);
  if (pct('saturated')) close(row(t, 'saturated').default_maximum, pct('saturated').max_pct / 100 * kcal / 9);
  // With a lower energy target the RDA (130 g) is the larger carbs minimum.
  set(f, {effective_from: '2026-11-18', energy: {kcal: 1000}});
  const low = f.call(T('targets.get'), {date: '2026-11-18'});
  close(row(low, 'carbs').default_minimum, Math.max(rda ? rda.value : 0, pct('carbs').min_pct / 100 * 1000 / 4));
  if (rda) assert.equal(row(low, 'carbs').default_minimum, rda.value);
  close(row(low, 'fat').default_maximum, pct('fat').max_pct / 100 * 1000 / 9);
  // Protein: 1.2 to 1.6 g per kg of the latest weight on or before the date; no weight means "Not set".
  const rule = dri.per_kg.find(r => r.nutrient === 'protein');
  assert.deepEqual([rule.value, rule.upper], [1.2, 1.6]);
  close(row(t, 'protein').default_minimum, 1.2 * 68.4);           // 68.4 kg on 2026-11-14
  close(row(t, 'protein').default_maximum, 1.6 * 68.4);
  const d17 = f.call(T('targets.get'), {date: '2026-11-17'});     // 150.2 lb on 2026-11-17
  close(row(d17, 'protein').default_minimum, 1.2 * 150.2 * 0.45359237);
  const none = row(f.call(T('targets.get'), {date: '2026-11-13'}), 'protein');
  assert.deepEqual([none.default_minimum, none.default_maximum, none.target], [null, null, 125]);
});

test('targets: the default energy uses the DRI row for sex, age and activity, open-ended for 76 and older', () => {
  const dri = catalog().dri;
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.target_versions[0].energy = null;
  const g = fixture({seed});
  const row38 = dri.energy.find(e => e.sex === 'female' && e.age_min <= 38 && 38 <= e.age_max && e.activity === 'moderately_active');
  assert.deepEqual(g.call(T('targets.get'), {date: DAY}).energy, {kcal: row38.kcal, set_by: 'default', version_id: null});
  const old = structuredClone(seed);
  old.profile.birth_date = '1940-05-01';                          // 86 on 2026-11-16
  old.profile.activity = 'sedentary';
  const o = fixture({seed: old}).call(T('targets.get'), {date: DAY});
  const open = dri.energy.find(e => e.sex === 'female' && e.age_max === null && e.activity === 'sedentary');
  assert.ok(open && open.age_min <= 86, 'dri.json has an open-ended energy row');
  assert.deepEqual(o.energy, {kcal: open.kcal, set_by: 'default', version_id: null});
  assert.equal(o.defaults_source.group, dri.groups.find(x => x.sex === 'female' && x.age_max === null && x.life_stage === 'general').id);
});

test('targets: pregnancy trimesters and lactation months select their DRI group and energy adjustment', () => {
  const dri = catalog().dri;
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.target_versions[0].energy = null;                       // let the default energy show
  seed.profile.life_stage = [{kind: 'pregnancy', from: '2026-01-05', to: '2026-09-30'}, {kind: 'lactation', from: '2026-10-01', to: null}];
  const f = fixture({seed});
  const at = date => f.call(T('targets.get'), {date});
  const base = dri.energy.find(e => e.sex === 'female' && e.age_min <= 38 && 38 <= e.age_max && e.activity === 'moderately_active').kcal;
  const expect = (date, find, adjust) => {
    const group = dri.groups.find(find), t = at(date);
    const fallback = dri.groups.find(g => g.sex === 'female' && g.life_stage === 'general' && g.age_min <= 38 && 38 <= (g.age_max ?? 200));
    assert.equal(t.defaults_source.group, (group || fallback).id, date);
    const a = adjust && dri.energy_adjustments.find(adjust);
    assert.equal(t.energy.kcal, base + (a ? a.kcal_change : 0), date + ' energy');
  };
  const preg = n => g => g.life_stage === 'pregnancy' && g.trimester === n && g.age_min <= 38 && 38 <= g.age_max;
  expect('2025-12-31', g => false, null);                                                     // before: general
  expect('2026-01-05', preg(1), a => a.life_stage === 'pregnancy' && a.trimester === 1);        // day 0
  expect('2026-04-05', preg(1), a => a.life_stage === 'pregnancy' && a.trimester === 1);        // day 90
  expect('2026-04-06', preg(2), a => a.life_stage === 'pregnancy' && a.trimester === 2);        // day 91
  expect('2026-07-06', preg(3), a => a.life_stage === 'pregnancy' && a.trimester === 3);        // day 182
  const lact = (lo) => g => g.life_stage === 'lactation' && g.postpartum_months_min === lo && g.age_min <= 38 && 38 <= g.age_max;
  expect('2026-10-01', lact(0), a => a.life_stage === 'lactation' && a.postpartum_months_min === 0);
  expect('2027-04-30', lact(0), a => a.life_stage === 'lactation' && a.postpartum_months_min === 0);   // 6 whole months
  expect('2027-05-01', lact(7), a => a.life_stage === 'lactation' && a.postpartum_months_min === 7);
  expect('2027-10-01', lact(7), a => a.life_stage === 'lactation' && a.postpartum_months_min === 7);   // 12 months
  expect('2027-11-01', g => false, null);                                                     // 13 months: general
  // The pregnancy group changes the default rows (for example the iron minimum).
  const iron = d => at(d).rows.find(r => r.nutrient === 'iron').default_minimum;
  const pregIron = dri.values.find(v => v.group === dri.groups.find(preg(2)).id && v.nutrient === 'iron' && v.kind === 'minimum');
  if (pregIron) assert.equal(iron('2026-05-01'), pregIron.value);
});

test('targets: a new version applies from its date; past days stay judged by the targets of their own date', () => {
  const f = fixture();
  // A nutrient eaten on 2026-11-17 with no minimum and no professional limit, capped at 1 from that date.
  const d17before = f.call(T('diary.get'), {date: '2026-11-17'});
  const pick = d17before.targets.rows.find(r => r.minimum === null && r.maximum_set_by !== 'professional' && d17before.totals.nutrients[r.nutrient] > 1 &&
    f.call(T('diary.get'), {date: DAY}).totals.nutrients[r.nutrient] > 1 && (r.maximum === null || r.maximum > 1));
  assert.ok(pick, 'a nutrient to cap');
  const id = pick.nutrient;
  const v = set(f, {effective_from: '2026-11-17', nutrients: {[id]: {maximum: 1}}, reason: 'Testing a cap'});
  assert.deepEqual([v.id, v.set_by, v.effective_from, v.created_at, v.reason], ['tv-0004', 'self', '2026-11-17', f.ctx.virtual_now, 'Testing a cap']);
  assert.deepEqual(v.nutrients, {[id]: {maximum: 1, set_by: 'self', override: false}});
  const d16 = f.call(T('diary.get'), {date: DAY}), d17 = f.call(T('diary.get'), {date: '2026-11-17'});
  assert.notEqual(row(d16.targets, id).maximum, 1);
  assert.notEqual(row(d16.targets, id).status, 'over');
  assert.deepEqual([row(d17.targets, id).maximum, row(d17.targets, id).status], [1, 'over']);
  assert.equal(d17.targets.version_id, 'tv-0004');
  const range = f.call(T('diary.range'), {from: DAY, to: '2026-11-17'}).days;
  assert.ok(range[1].over.includes(id) && !range[0].over.includes(id));
  // A minimum above the maximum in effect (including a default) is refused.
  if (pick.default_minimum === null) refuses(f, () => set(f, {effective_from: '2026-11-17', nutrients: {[id]: {minimum: 5}}}), 'invalid_range');
  // Energy and macros are versioned the same way.
  set(f, {effective_from: '2026-11-17', energy: {kcal: 1800}, macros: {mode: 'grams', protein: 100, carbs: 200, fat: 60}});
  assert.deepEqual(f.call(T('diary.get'), {date: '2026-11-17'}).energy.target, 1800);
  assert.deepEqual(f.call(T('diary.get'), {date: '2026-11-17'}).macros.protein.target, 100);
  assert.deepEqual(f.call(T('diary.get'), {date: DAY}).energy.target, 2000);
  // null clears a side back to "Not set" (defaults do not come back under a version that clears them).
  set(f, {effective_from: '2026-11-19', nutrients: {[id]: {maximum: null}}});
  const cleared = row(f.call(T('targets.get'), {date: '2026-11-19'}), id);
  assert.equal(cleared.maximum, null);
  assert.equal(cleared.maximum_set_by, 'self');
});

test('targets: loosening a professional limit needs override_reason; tightening does not and does not release it', () => {
  const f = fixture();
  refuses(f, () => set(f, {nutrients: {sodium: {maximum: 2000}}}), 'override_reason_required');
  refuses(f, () => set(f, {nutrients: {sodium: {maximum: null}}}), 'override_reason_required');
  const tighter = set(f, {nutrients: {sodium: {maximum: 1200}}});
  assert.deepEqual(tighter.nutrients.sodium, {maximum: 1200, set_by: 'self', override: false});
  set(f, {effective_from: '2026-11-19', nutrients: {sodium: {maximum: 1450}}});   // still within the 1,500 mg limit
  refuses(f, () => set(f, {effective_from: '2026-11-20', nutrients: {sodium: {maximum: 1600}}}), 'override_reason_required');
  const over = set(f, {effective_from: '2026-11-20', nutrients: {sodium: {maximum: 1800}}, override_reason: 'Endurance race week'});
  assert.deepEqual([over.nutrients.sodium.override, over.override_reason], [true, 'Endurance race week']);
  const r = row(f.call(T('targets.get'), {date: '2026-11-20'}), 'sodium');
  assert.deepEqual([r.maximum, r.maximum_set_by, r.override], [1800, 'self', true]);
  // Once overridden, later self changes need no reason.
  set(f, {effective_from: '2026-11-21', nutrients: {sodium: {maximum: 2300}}});
  // Before the professional version takes effect there is nothing to override, and the limit still applies after it.
  set(f, {effective_from: '2026-10-01', nutrients: {sodium: {maximum: 3000}}});
  assert.equal(row(f.call(T('targets.get'), {date: DAY}), 'sodium').maximum, 1500);
  assert.equal(row(f.call(T('targets.get'), {date: '2026-10-10'}), 'sodium').maximum, 3000);
  // The other side of a professional nutrient is free.
  set(f, {effective_from: '2026-11-18', nutrients: {sodium: {minimum: 500}}});
});

test('targets: a professional minimum cannot be lowered without a reason (seeded professional row)', () => {
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.target_versions.push({id: 'tv-0004', effective_from: '2026-11-10', created_at: '2026-11-10T09:00:00-08:00', set_by: 'professional',
    reason: 'Dietitian: protein floor', override_reason: null, energy: null, macros: null,
    nutrients: {protein: {minimum: 90, set_by: 'professional', override: false}}});
  seed.counters.target_version = 4;
  const f = fixture({seed});
  refuses(f, () => set(f, {nutrients: {protein: {minimum: 80}}}), 'override_reason_required');
  set(f, {nutrients: {protein: {minimum: 95}}});
  const ok = set(f, {effective_from: '2026-11-19', nutrients: {protein: {minimum: 60}}, override_reason: 'Rest week'});
  assert.equal(ok.nutrients.protein.override, true);
});

test('targets: invalid ranges, unknown nutrients and empty changes are refused', () => {
  const f = fixture();
  refuses(f, () => set(f, {nutrients: {fiber: {minimum: -1}}}), 'invalid_range');
  refuses(f, () => set(f, {nutrients: {sodium: {minimum: 1600}}}), 'invalid_range');           // above the 1,500 mg maximum
  refuses(f, () => set(f, {nutrients: {iron: {minimum: 10, maximum: 5}}}), 'invalid_range');
  refuses(f, () => set(f, {energy: {kcal: 0}}), 'invalid_range');
  refuses(f, () => set(f, {macros: {mode: 'percent', protein: 30, carbs: 30, fat: 30}}), 'invalid_range');
  refuses(f, () => set(f, {macros: {mode: 'grams', protein: -5, carbs: 30, fat: 30}}), 'invalid_range');
  refuses(f, () => set(f, {nutrients: {flavour: {minimum: 1}}}), 'invalid_nutrient');
  refuses(f, () => set(f, {nutrients: {energy: {minimum: 1}}}), 'invalid_nutrient');
  refuses(f, () => set(f, {}), 'invalid_arguments');
  refuses(f, () => set(f, {nutrients: {}}), 'invalid_arguments');
  refuses(f, () => set(f, {nutrients: {fiber: {}}}), 'invalid_arguments');
  refuses(f, () => set(f, {effective_from: '2026-02-29', nutrients: {fiber: {minimum: 20}}}), 'invalid_arguments');
  schemaRefuses(f, T('targets.set'), {effective_from: '2026-11-18', nutrients: {fiber: {target: 20}}});
  set(f, {macros: {mode: 'percent', protein: 30, carbs: 40.3, fat: 30}});   // within the 0.5 rounding allowance
});

test('targets: history lists every version in effective order and filters by nutrient', () => {
  const f = fixture();
  set(f, {effective_from: '2026-10-20', nutrients: {sodium: {maximum: 1400}}});   // created last, effective before tv-0003
  assert.deepEqual(f.call(T('targets.history')).versions.map(v => v.id), ['tv-0001', 'tv-0002', 'tv-0004', 'tv-0003']);
  assert.deepEqual(f.call(T('targets.history'), {nutrient: 'sodium'}).versions.map(v => v.id), ['tv-0002', 'tv-0004']);
  assert.deepEqual(f.call(T('targets.history'), {nutrient: 'energy'}).versions.map(v => v.id), ['tv-0001']);
  assert.deepEqual(f.call(T('targets.history'), {nutrient: 'zinc'}).versions, []);
  schemaRefuses(f, T('targets.history'), {nutrient: 'flavour'});
});

test('targets: targets.get reports the profile facts its defaults use on that date', () => {
  const f = fixture();
  const p = f.call(T('targets.get'), {date: DAY}).profile;
  assert.deepEqual(p, {display_name: 'Maya Chen', timezone: 'America/Los_Angeles', sex: 'female', birth_date: '1988-03-14', age: 38,
    height_cm: 165, activity_level: 'moderately_active', weight_kg: 68.4, life_stage: null});
  // Age in whole years on the requested date; the latest weight on or before it (lb converted to kg), or null.
  assert.equal(f.call(T('targets.get'), {date: '2026-03-13'}).profile.age, 37);
  assert.equal(f.call(T('targets.get'), {date: '2026-03-14'}).profile.age, 38);
  close(f.call(T('targets.get'), {date: '2026-11-17'}).profile.weight_kg, 150.2 * 0.45359237, 1e-6);
  assert.equal(f.call(T('targets.get'), {date: '2026-11-13'}).profile.weight_kg, null);
  assert.equal(f.call(T('targets.get')).profile.weight_kg, f.call(T('targets.get'), {date: '2026-11-17'}).profile.weight_kg, 'today');
  // Pregnancy (trimester) and lactation (whole months since the birth) as the defaults see them.
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.profile.life_stage = [{kind: 'pregnancy', from: '2026-01-05', to: '2026-09-30'}, {kind: 'lactation', from: '2026-10-01', to: null}];
  const g = fixture({seed});
  const stage = date => g.call(T('targets.get'), {date}).profile.life_stage;
  assert.equal(stage('2025-12-31'), null);
  assert.deepEqual(stage('2026-04-06'), {kind: 'pregnancy', from: '2026-01-05', to: '2026-09-30', trimester: 2, postpartum_months: null});
  assert.deepEqual(stage('2027-05-01'), {kind: 'lactation', from: '2026-10-01', to: null, trimester: null, postpartum_months: 7});
});
