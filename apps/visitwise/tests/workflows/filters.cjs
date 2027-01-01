'use strict';
// Every search filter and what it offers: filter_options counts what the same search lists with that value, on the test
// catalog and on the package's. And the two ways open times are read (a search's and a profile's) agree.
const test = require('node:test');
const assert = require('node:assert/strict');
const packageData = require('../../src/data.cjs');
const catalog = require('../../src/catalog.cjs');
const availability = require('../../src/availability.cjs');
const {fixture, catalogWith, TEST_CATALOG, T, MIA, HUI, refuses, openSlot} = require('./util.cjs');
const {dateRange, addDays} = require('../../src/common.cjs');

const ids = out => out.results.map(r => r.provider.id);
// Every option a search offers, against the search with that option: [label, count offered, total found].
function offered(f, args) {
  const base = f.call(T('search'), args), o = base.filter_options, rows = [];
  const add = (label, count, change) => rows.push([label, count, f.call(T('search'), {...args, ...change}).total]);
  for (const x of o.languages) add('language ' + x.value, x.count, {language: x.value});
  for (const x of o.genders) add('gender ' + x.value, x.count, {gender: x.value});
  for (const x of o.visit_types) add('visit type ' + x.value, x.count, {visit_type: x.value});
  for (const x of o.times) add(x.value, x.count, {before_10am: x.value === 'before_10am', after_5pm: x.value === 'after_5pm'});
  for (const x of o.weekdays) add('weekday ' + x.value, x.count, {weekdays: [x.value]});
  for (const x of o.hospitals.slice(0, 12)) add('hospital ' + x.id, x.count, {hospital_id: x.id});
  if (o.new_patients) add('new patients', o.new_patients, {new_patients: true});
  if (o.sees_children) add('children', o.sees_children, {sees_children: true});
  return {base, rows};
}

test('filters: every option offered finds as many clinicians as it says, alone and on top of other filters', () => {
  const f = fixture({logging: false}), wide = {radius_miles: 50, date_from: '2026-12-19', date_to: '2027-01-01'};
  let checked = 0;
  for (const args of [wide, {...wide, language: 'Mandarin'}, {...wide, gender: 'female', visit_type: 'video'}, {...wide, before_10am: true}, {...wide, weekdays: [6, 7], after_5pm: true}, {...wide, patient_id: MIA},
    {...wide, new_patients: true, sees_children: true}, {...wide, hospital_id: 'hosp-harbor-test-hospital'}, {date_from: '2026-12-23', date_to: '2026-12-23', radius_miles: 50, include_later: true},
    {date_from: '2026-12-23', date_to: '2026-12-23', radius_miles: 50, include_later: true, visit_type: 'video', before_10am: true}, {metro: 'nyc', date_from: '2026-12-21', date_to: '2026-12-21'}]) {
    const {rows} = offered(f, args);
    for (const [label, count, total] of rows) assert.equal(total, count, JSON.stringify(args) + ' + ' + label);
    checked += rows.length;
  }
  assert.ok(checked > 60, checked + ' options checked');
});

test('filters: on the package catalog, the options of each city and of a specialty search are true', () => {
  const f = fixture({packaged: true, logging: false, validateEachCall: false});
  for (const metro of f.call(T('locations.list')).metros.filter((m, i) => process.env.VISITWISE_TEST_ALL || i % 4 === 1)) for (const args of [{metro: metro.id, date_from: '2026-12-21', date_to: '2026-12-27'},
    {metro: metro.id, specialty_id: 'dentists', include_later: true, date_from: '2026-12-25', date_to: '2026-12-25'}]) {
    const {base, rows} = offered(f, args);
    assert.ok(base.total > 0, JSON.stringify(args));
    for (const [label, count, total] of rows) assert.equal(total, count, JSON.stringify(args) + ' + ' + label);
  }
});

test('filters: time of day, weekdays, children, hospital, practice and insurer', () => {
  const f = fixture(), week = {radius_miles: 50, date_from: '2026-12-19', date_to: '2026-12-25'};
  const hour = r => r.next_open.start.slice(11, 16), day = r => r.next_open.start.slice(0, 10);
  for (const r of f.call(T('search'), {...week, before_10am: true}).results) assert.ok(hour(r) < '10:00', hour(r));
  for (const r of f.call(T('search'), {...week, after_5pm: true}).results) assert.ok(hour(r) >= '17:00', hour(r));
  const either = f.call(T('search'), {...week, before_10am: true, after_5pm: true}).results;
  assert.ok(either.length >= 1 && either.every(r => hour(r) < '10:00' || hour(r) >= '17:00'), 'both means either');
  const weekend = f.call(T('search'), {...week, weekdays: [7, 6]});
  assert.deepEqual(weekend.filters_applied.weekdays, [6, 7]);
  assert.ok(weekend.results.length && weekend.results.every(r => ['2026-12-19', '2026-12-20'].includes(day(r)) && r.days.every(d => ['2026-12-19', '2026-12-20'].includes(d.date) || d.open_count === 0)));
  const kids = fixture({catalog: catalogWith(({la}) => { for (const p of la.providers) if (['prv-001', 'prv-002'].includes(p.id)) p.sees_children = true; })}).call(T('search'), {...week, sees_children: true});
  assert.deepEqual(new Set(ids(kids)), new Set(['prv-001', 'prv-002']), 'those whose record says so');
  const harbor = f.call(T('search'), {...week, hospital_id: 'hosp-harbor-test-hospital'});
  assert.deepEqual([ids(harbor).sort(), harbor.filters_applied.labels.hospital], [['prv-004', 'prv-005'], 'Harbor Test Hospital']);
  assert.equal(f.call(T('search'), {...week, hospital_id: 'hosp-st-example-medical-center-harlem'}).total, 0, 'a hospital of another city is known and empty here');
  assert.deepEqual(ids(f.call(T('search'), {...week, practice_id: 'prac-002'})).sort(), ['prv-001', 'prv-002']);
  const insurer = f.call(T('search'), {...week, carrier_id: 'harborline'});
  assert.ok(insurer.total > 0 && insurer.results.every(r => r.in_network === true));
  for (const r of insurer.results) assert.ok(f.call(T('providers.get'), {provider_id: r.provider.id}).accepted_plans.some(p => p.carrier_id === 'harborline' && p.active_today), r.provider.id);
  assert.equal(f.call(T('search'), {carrier_id: 'cobaltcare', plan_id: 'cobaltcare-hmo-gold'}).filters_applied.labels.carrier, 'CobaltCare');
  refuses(f, () => f.call(T('search'), {carrier_id: 'sunmesa', plan_id: 'cobaltcare-hmo-gold'}), 'invalid_arguments');
  for (const args of [{hospital_id: 'hosp-none'}, {practice_id: 'prac-none'}, {carrier_id: 'none'}]) refuses(f, () => f.call(T('search'), args), 'not_found');
});

test('filters: a proposal example in full: pediatrics, 5 miles, plan, Mandarin, weekend days', () => {
  const f = fixture(), out = f.call(T('search'), {specialty_id: 'pediatricians', zip: '90034', radius_miles: 5, plan_id: 'cobaltcare-ppo-silver', language: 'Mandarin', weekdays: [6], date_from: '2026-12-19', date_to: '2027-01-01'});
  assert.deepEqual(ids(out), ['prv-003']);
  assert.ok(out.results[0].days.every(d => d.open_count === 0 || new Date(d.date + 'T00:00:00Z').getUTCDay() === 6));
});

// The open slots of a day, as a search counts them and as a profile lists them.
function compare(folder, metroId, from, days, every = 1) {
  packageData.useCatalog(folder);
  const f = fixture(folder ? {} : {packaged: true}), ctx = f.ctx, ix = catalog.index(f.data), part = ix.store.part(metroId);
  let open = 0;
  part.list.forEach((p, i) => {
    if (i % every) return;
    for (const date of dateRange(from, addDays(from, days - 1))) {
      const listed = availability.providerSlots(ix, ctx, p, [date]).get(date).filter(s => s.state === 'open').map(s => s.slot_id + ' ' + s.start + ' ' + s.end).sort();
      const counted = availability.openTimes(ix, ctx, part, p, date).flatMap(g => g.starts.map(m => { const s = availability.slotAt(p, date, g, m); return s.slot_id + ' ' + s.start + ' ' + s.end; })).sort();
      assert.deepEqual(counted, listed, p.id + ' ' + date);
      open += listed.length;
    }
  });
  return open;
}
test('slots: a search and a profile see the same open times, on ordinary days, holidays and clock changes', () => {
  for (const metro of ['la', 'nyc', 'chicago', 'phoenix']) for (const from of ['2026-12-19', '2027-03-12', '2027-11-05', '2027-07-04']) assert.ok(compare(TEST_CATALOG, metro, from, 5) >= 0);
  packageData.useCatalog(null);
  for (const metro of packageData.get().store.metros.keys()) assert.ok(compare(null, metro, '2026-12-19', 14, 9) > 100, metro);
  // With a hold and a booking on the calendar the search reads the same grid as the profile.
  const f = fixture(), slot = openSlot(f, 'prv-004', '2026-12-25'), count = () => f.call(T('search'), {date_from: '2026-12-25', date_to: '2026-12-25', radius_miles: 50}).results.find(r => r.provider.id === 'prv-004').days[0].open_count;
  const before = count();
  f.call(T('slots.hold'), {slot_id: slot.slot_id, patient_id: HUI});
  assert.equal(count(), before - 1);
});
test('slots: a public holiday of the metro closes every office of that city', () => {
  const f = fixture(), open = (id, date) => f.call(T('providers.availability'), {provider_id: id, date_from: date, date_to: date}).days[0].slots.length;
  assert.deepEqual([open('prv-003', '2027-07-05'), open('prv-003', '2027-07-12') > 0, open('prv-901', '2027-07-05') > 0], [0, true, true]);
  assert.equal(f.call(T('search'), {date_from: '2027-07-05', date_to: '2027-07-05', radius_miles: 50}).total, 0);
});
