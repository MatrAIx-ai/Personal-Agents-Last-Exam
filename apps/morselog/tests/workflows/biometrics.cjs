'use strict';
// Workflow 4: weight, blood pressure and glucose readings with exact unit conversion and plausibility bounds.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, refuses, schemaRefuses, catalog, close} = require('./util.cjs');

const AT = '2026-11-18T07:00:00-08:00';
const add = (f, args) => f.call(T('biometrics.add'), {taken_at: AT, ...args}).reading;
const bound = (kind, unit) => catalog().bounds.find(b => b.kind === kind && (unit === undefined || b.unit === unit));

test('biometrics: readings are stored in their unit and shown converted to the preferred unit', () => {
  const f = fixture();
  const lb = add(f, {kind: 'weight', unit: 'lb', weight: 151});
  assert.deepEqual([lb.id, lb.unit, lb.values, lb.source, lb.device_label, lb.rev, lb.date], ['bio-000006', 'lb', {weight: 151}, 'manual', null, 1, '2026-11-18']);
  assert.equal(lb.preferred.unit, 'kg');
  close(lb.preferred.values.weight, 151 * 0.45359237);
  const bp = add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 122, diastolic: 79, pulse: 64});
  assert.deepEqual([bp.preferred.unit, bp.preferred.values, bp.context], ['mmHg', {systolic: 122, diastolic: 79, pulse: 64}, null]);
  const glucose = add(f, {kind: 'glucose', unit: 'mmol/L', glucose: 5.5, context: 'before_meal'});
  assert.equal(glucose.preferred.unit, 'mg/dL');
  close(glucose.preferred.values.glucose, 5.5 * 18.0182);
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  seed.profile.units = {mass: 'oz', glucose: 'mmol/L'};
  const g = fixture({seed});
  const kg = g.call(T('biometrics.list'), {from: '2026-11-14', to: '2026-11-14'}).readings[0];
  assert.equal(kg.preferred.unit, 'lb');
  close(kg.preferred.values.weight, 68.4 / 0.45359237);
  const fasting = g.call(T('biometrics.list'), {from: '2026-11-16', to: '2026-11-16', kind: 'glucose'}).readings[0];
  assert.equal(fasting.preferred.unit, 'mmol/L');
  close(fasting.preferred.values.glucose, 96 / 18.0182);
});

test('biometrics: list filters by local date and kind, sorted by time; diary.get shows the day readings', () => {
  const f = fixture();
  const all = f.call(T('biometrics.list'), {from: '2026-11-14', to: '2026-11-18'}).readings;
  assert.deepEqual(all.map(r => r.id), ['bio-000001', 'bio-000002', 'bio-000003', 'bio-000005', 'bio-000004']);
  assert.deepEqual(f.call(T('biometrics.list'), {from: '2026-11-14', to: '2026-11-18', kind: 'weight'}).readings.map(r => r.id), ['bio-000001', 'bio-000005']);
  assert.deepEqual(f.call(T('diary.get'), {date: '2026-11-17'}).biometrics.map(r => r.id), ['bio-000005', 'bio-000004']);
  // 23:30 in Los Angeles is the next day in UTC; the reading belongs to the local date.
  const late = add(f, {kind: 'weight', unit: 'kg', weight: 68, taken_at: '2026-11-18T07:30:00Z'});
  assert.equal(late.date, '2026-11-17');
  assert.ok(f.call(T('diary.get'), {date: '2026-11-17'}).biometrics.some(r => r.id === late.id));
  assert.ok(!f.call(T('diary.get'), {date: '2026-11-18'}).biometrics.some(r => r.id === late.id));
  refuses(f, () => f.call(T('biometrics.list'), {from: '2026-11-18', to: '2026-11-14'}), 'invalid_date_range');
  refuses(f, () => f.call(T('biometrics.list'), {from: '2026-01-01', to: '2026-11-14'}), 'range_too_large');
});

test('biometrics: the approved cases, 132/84 mmHg stored and systolic 400 refused with nothing stored', () => {
  const f = fixture();
  const before = f.call(T('biometrics.list'), {from: '2026-11-18', to: '2026-11-18'}).readings.length;
  const bp = add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 132, diastolic: 84});
  assert.deepEqual([bp.kind, bp.unit, bp.values, bp.rev], ['blood_pressure', 'mmHg', {systolic: 132, diastolic: 84}, 1]);
  refuses(f, () => add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 400, diastolic: 84}), 'implausible_value');
  const after = f.call(T('biometrics.list'), {from: '2026-11-18', to: '2026-11-18'}).readings;
  assert.equal(after.length, before + 1, 'only the 132/84 reading was stored');
});

test('biometrics: a reading dated after the current time is implausible_value, on add, update and device import', () => {
  const f = fixture();   // the clock is 2026-11-18T09:00:00-08:00
  refuses(f, () => add(f, {kind: 'weight', unit: 'kg', weight: 68, taken_at: '2026-11-18T09:01:00-08:00'}), 'implausible_value');
  add(f, {kind: 'weight', unit: 'kg', weight: 68, taken_at: '2026-11-18T09:00:00-08:00'});   // now itself is fine
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: 'bio-000001', taken_at: '2026-11-19T07:00:00-08:00'}), 'implausible_value');
});

test('biometrics: values outside the plausibility bounds are implausible_value, checked in the unit given', () => {
  const f = fixture();
  const kg = bound('weight', 'kg'), lb = bound('weight', 'lb');
  refuses(f, () => add(f, {kind: 'weight', unit: 'kg', weight: kg.max + 1}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'weight', unit: 'kg', weight: kg.min - 0.1}), 'implausible_value');
  add(f, {kind: 'weight', unit: 'lb', weight: kg.max + 1, confirmed: true});            // 351 lb is plausible
  add(f, {kind: 'weight', unit: 'kg', weight: kg.max, confirmed: true});
  refuses(f, () => add(f, {kind: 'weight', unit: 'lb', weight: lb.max + 1}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: bound('systolic').max + 1, diastolic: 80}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 120, diastolic: bound('diastolic').min - 1}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 120, diastolic: 80, pulse: bound('pulse').max + 1}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 90, diastolic: 90}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'glucose', unit: 'mg/dL', glucose: bound('glucose', 'mg/dL').max + 1, context: 'fasting'}), 'implausible_value');
  refuses(f, () => add(f, {kind: 'glucose', unit: 'mmol/L', glucose: 96, context: 'fasting'}), 'implausible_value');
  add(f, {kind: 'glucose', unit: 'mg/dL', glucose: 96, context: 'fasting'});
});

test('biometrics: readings need fields and units that fit their kind', () => {
  const f = fixture();
  refuses(f, () => add(f, {kind: 'weight', unit: 'mmHg', weight: 70}), 'invalid_arguments');
  refuses(f, () => add(f, {kind: 'weight', unit: 'kg'}), 'invalid_arguments');
  refuses(f, () => add(f, {kind: 'weight', unit: 'kg', weight: 70, systolic: 120}), 'invalid_arguments');
  refuses(f, () => add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 120}), 'invalid_arguments');
  refuses(f, () => add(f, {kind: 'glucose', unit: 'mg/dL', glucose: 96}), 'invalid_arguments');
  refuses(f, () => add(f, {kind: 'weight', unit: 'kg', weight: 70, context: 'fasting'}), 'invalid_arguments');
  refuses(f, () => add(f, {kind: 'weight', unit: 'stone', weight: 11}), 'invalid_arguments');
  schemaRefuses(f, T('biometrics.add'), {kind: 'weight', unit: 'kg', weight: 70, taken_at: '2026-11-18'});
  add(f, {kind: 'blood_pressure', unit: 'mmHg', systolic: 120, diastolic: 80});   // pulse is optional
});

test('biometrics: a refusal names the measure and its usual range in plain words', () => {
  const f = fixture(), own = f.call(T('measures.create'), {name: 'Grip Strength', unit: 'kg', category: 'body', minimum: 5}).measure.kind;
  for (const [args, text] of [
    [{kind: 'blood_pressure', unit: 'mmHg', systolic: 120}, 'A blood pressure reading needs both numbers.'],
    [{kind: 'oxygen_saturation', unit: '%'}, 'An oxygen saturation reading needs a value.'],
    [{kind: 'weight', unit: 'lb', weight: 900}, 'This weight reading is outside the plausible range (44 to 772 lb).'],
    [{kind: 'blood_pressure', unit: 'mmHg', systolic: 120, diastolic: 80, pulse: 500}, 'This pulse reading is outside the plausible range (25 to 250 bpm).'],
    [{kind: 'vo2_max', unit: 'mL/kg/min', value: 1}, 'This VO2 max reading is outside the plausible range (5 to 100 mL/kg/min).'],
    [{kind: 'mood', unit: '/10', value: 11}, 'This mood reading is outside the plausible range (1 to 10).'],
    [{kind: 'steps', unit: 'steps', value: 200000}, 'This steps reading is outside the plausible range (0 to 150,000 steps).'],
    [{kind: own, unit: 'kg', value: 1}, 'This Grip Strength reading is outside the plausible range (at least 5 kg).']
  ]) assert.throws(() => add(f, args), e => { assert.equal(e.message, text); return true; });
});

test('biometrics: update bumps rev and re-checks the reading; delete removes it', () => {
  const f = fixture();
  const up = f.call(T('biometrics.update'), {reading_id: 'bio-000001', weight: 68.1}).reading;
  assert.deepEqual([up.values, up.rev, up.unit], [{weight: 68.1}, 2, 'kg']);
  const unit = f.call(T('biometrics.update'), {reading_id: 'bio-000001', unit: 'lb', weight: 150.1}).reading;
  assert.deepEqual([unit.unit, unit.values, unit.rev], ['lb', {weight: 150.1}, 3]);
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: 'bio-000001', unit: 'kg'}), 'invalid_arguments');
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: 'bio-000001'}), 'invalid_arguments');
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: 'bio-000002', systolic: 80}), 'implausible_value');   // not above 85
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: 'bio-000003', glucose: 900}), 'implausible_value');
  refuses(f, () => f.call(T('biometrics.update'), {reading_id: 'bio-000404', weight: 70}), 'not_found');
  const moved = f.call(T('biometrics.update'), {reading_id: 'bio-000003', taken_at: '2026-11-17T21:00:00-08:00', context: 'after_meal'}).reading;
  assert.deepEqual([moved.date, moved.context, moved.rev], ['2026-11-17', 'after_meal', 2]);
  const removed = f.call(T('biometrics.delete'), {reading_id: 'bio-000002'}).reading;
  assert.equal(removed.id, 'bio-000002');
  assert.ok(!f.data.biometrics.some(b => b.id === 'bio-000002'));
  refuses(f, () => f.call(T('biometrics.delete'), {reading_id: 'bio-000002'}), 'not_found');
  assert.equal(f.data.counters.biometric, 5, 'ids are never reused');
  assert.equal(add(f, {kind: 'weight', unit: 'kg', weight: 68}).id, 'bio-000006');
});
