'use strict';
// Workflow 5: Infra events. A device batch is stored whole or not at all; a catalog correction appends a version.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../../plugin.cjs');
const {fixture, T, refuses, per100, close, entriesOf} = require('./util.cjs');

const [SYNC, FIX] = require('../../examples/events.json');
const SOUP = 'fdc-171148';
const batch = (readings, extra = {}) => ({...SYNC, event_id: 'evt-test-' + readings.length, ...extra,
  payload: {...SYNC.payload, readings}});
const reading = (id, extra) => ({reading_id: id, kind: 'blood_pressure', taken_at: '2026-11-19T07:02:00-08:00', systolic: 120, diastolic: 80, ...extra});
const correction = extra => ({...FIX, ...extra, payload: {...FIX.payload, ...(extra && extra.payload)}});

test('events: a device batch adds readings with source device at the event time', () => {
  const f = fixture();
  assert.equal(SYNC.operation, 'morselog.biometrics.imported');
  f.event(SYNC);
  assert.equal(f.ctx.virtual_now, SYNC.at);
  const r = f.call(T('biometrics.list'), {from: '2026-11-19', to: '2026-11-19'}).readings;
  assert.deepEqual(r.map(x => [x.id, x.source, x.device_label, x.rev]), [[SYNC.payload.readings[0].reading_id, 'device', SYNC.payload.device_label, 1]]);
  const g = fixture();
  g.event(batch([
    reading('bio-dev-a'),
    {reading_id: 'bio-dev-b', kind: 'weight', taken_at: '2026-11-19T07:05:00-08:00', unit: 'lb', weight: 150},
    {reading_id: 'bio-dev-c', kind: 'glucose', taken_at: '2026-11-19T07:06:00-08:00', unit: 'mmol/L', glucose: 5.4, context: 'fasting'}
  ]));
  assert.equal(g.data.biometrics.length, 8);
  assert.equal(g.data.counters.biometric, 5, 'device ids come from the event, not the counter');
});

test('events: one implausible reading refuses the whole batch; malformed batches are invalid_event', () => {
  const f = fixture();
  const cases = [
    [batch([reading('bio-dev-a'), reading('bio-dev-b', {systolic: 400})]), 'implausible_value'],
    [batch([reading('bio-dev-a'), reading('bio-dev-b', {systolic: 80, diastolic: 80})]), 'implausible_value'],
    [batch([reading('bio-dev-a'), reading('bio-dev-a')]), 'invalid_event'],
    [batch([reading('bio-000001')]), 'invalid_event'],
    [batch([reading('bio-999999')]), 'invalid_event'],   // unused, but in the App's own ID sequence
    [batch([reading('bio-dev-late', {taken_at: '2026-11-19T07:30:00-08:00'})]), 'implausible_value'],   // after the event's own time
    [batch([{reading_id: 'bio-dev-w', kind: 'weight', taken_at: '2026-11-19T07:05:00-08:00', weight: 70}]), 'invalid_event'],
    [batch([{reading_id: 'bio-dev-g', kind: 'glucose', taken_at: '2026-11-19T07:05:00-08:00', unit: 'mg/dL', glucose: 96}]), 'invalid_event'],
    [batch([reading('bio-dev-a', {unit: 'kg'})]), 'invalid_event']
  ];
  for (const [event, code] of cases) refuses(f, () => f.event(event), code);
  assert.equal(f.ctx.virtual_now, '2026-11-18T09:00:00-08:00', 'a refused event does not move the clock in the harness');
  const manual = batch([reading('bio-dev-a')]);
  manual.payload.source = 'manual';
  assert.throws(() => f.event(manual), /Event schema/);
});

test('events: a catalog correction appends a version, flags older entries and never changes logged totals', () => {
  const f = fixture();
  assert.equal(FIX.operation, 'morselog.catalog.corrected');
  const before = f.call(T('diary.get'), {date: '2026-11-15'});
  f.event(SYNC);
  f.event(FIX);
  const after = f.call(T('diary.get'), {date: '2026-11-15'});
  assert.deepEqual(after.totals, before.totals, 'past days keep the values of the version they pinned');
  const soup = entriesOf(after).find(e => e.food.id === SOUP);
  assert.deepEqual([soup.food.version, soup.food.latest_version, soup.catalog_corrected], [1, 2, true]);
  assert.ok(entriesOf(after).filter(e => e.food.id !== SOUP).every(e => !e.catalog_corrected));
  const [record] = f.data.catalog_corrections;
  assert.deepEqual(record, {id: 'cc-0001', food_id: SOUP, from_version: 1, to_version: 2, nutrient: FIX.payload.nutrient,
    value: FIX.payload.corrected.value, unit: 'mg', per: '100 g', note: FIX.payload.note, at: FIX.at});
  const v2 = f.call(T('foods.get'), {food_id: SOUP}).food;
  assert.deepEqual([v2.version, v2.latest_version, v2.nutrients.sodium], [2, 2, FIX.payload.corrected.value]);
  assert.deepEqual(v2.versions.map(v => [v.version, v.created_at]), [[1, null], [2, FIX.at]]);
  assert.equal(v2.corrections.length, 1);
  assert.equal(f.call(T('foods.get'), {food_id: SOUP, version: 1}).food.nutrients.sodium, per100(SOUP, 'sodium'));
  const fresh = f.call(T('entries.add'), {date: '2026-11-19', meal: 'lunch', food_id: SOUP, amount: 100, unit: 'g'}).entry;
  assert.deepEqual([fresh.food.version, fresh.catalog_corrected], [2, false]);
  close(f.call(T('diary.get'), {date: '2026-11-19'}).totals.nutrients.sodium, FIX.payload.corrected.value);
  // A second correction chains from version 2.
  f.event(correction({event_id: 'evt-fix-3', at: '2026-11-20T09:00:00-08:00', payload: {nutrient: 'potassium',
    corrected: {value: 150, unit: 'mg', per: '100 g'}}}));
  const v3 = f.call(T('foods.get'), {food_id: SOUP}).food;
  assert.deepEqual([v3.version, v3.nutrients.sodium, v3.nutrients.potassium], [3, FIX.payload.corrected.value, 150]);
  assert.deepEqual(f.data.catalog_corrections.map(c => [c.from_version, c.to_version]), [[1, 2], [2, 3]]);
});

test('events: corrections of unknown foods, in the wrong unit, or of unknown nutrients are refused', () => {
  const f = fixture();
  refuses(f, () => f.event(correction({payload: {food_id: 'fdc-1'}})), 'not_found');
  refuses(f, () => f.event(correction({payload: {food_id: 'cf-0001'}})), 'not_found');
  refuses(f, () => f.event(correction({payload: {corrected: {value: 0.41, unit: 'g', per: '100 g'}}})), 'invalid_event');
  // The event schema already restricts nutrients; the App refuses them too when called directly.
  const ctx = {...f.ctx, role: 'infra', virtual_now: FIX.at};
  assert.throws(() => plugin.applyEvent(ctx, f.data, correction({payload: {nutrient: 'flavour'}})), e => e.code === 'invalid_nutrient');
  assert.throws(() => plugin.applyEvent(ctx, f.data, {...FIX, operation: 'morselog.unknown'}), e => e.code === 'invalid_event');
});
