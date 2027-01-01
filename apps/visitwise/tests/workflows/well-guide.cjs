'use strict';
// The Well Guide's list (gui/src/guide.js): what it makes of a household's visits, and that each of its searches finds
// somebody, for every account delivered.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, T} = require('./util.cjs');
const {seedFiles} = require('../seed-check.cjs'), binding = require('../../seeds/binding.json');

const ALL = Boolean(process.env.VISITWISE_TEST_ALL);
const source = fs.readFileSync(path.join(__dirname, '..', '..', 'gui', 'src', 'guide.js'), 'utf8');
const load = () => import('data:text/javascript,' + encodeURIComponent(source));
const visit = (id, patient, reason, start, status = 'completed') => ({id, status, start, patient: {id: patient}, visit_reason: {id: reason, label: reason}});

test('well guide: the last finished and the next booked visit of each kind, for an adult and for a child, and nothing that was not a visit', async () => {
  const {guideOf} = await load(), plan = (kind, id) => ({kind, plan_id: id, active_today: true});
  const people = [{id: 'a', age: 38, coverages: [plan('medical', 'm1'), {...plan('dental', 'd1'), active_today: false}]}, {id: 'k', age: 6, coverages: [plan('medical', 'm2'), plan('dental', 'd2')]}];
  const [adult, child] = guideOf(people, [visit('1', 'a', 'annual-physical', '2025-03-01T09:00:00-08:00'), visit('2', 'a', 'annual-physical', '2026-04-01T09:00:00-07:00'), visit('3', 'a', 'eye-exam', '2026-05-01T09:00:00-07:00', 'no_show'),
    visit('4', 'a', 'dental-cleaning', '2026-06-01T09:00:00-07:00', 'cancelled_by_patient'), visit('5', 'a', 'skin-check', '2027-01-05T09:00:00-08:00', 'booked'), visit('6', 'k', '12-month-well-baby-checkup', '2021-06-01T09:00:00-07:00'), visit('7', 'k', 'sore-throat', '2026-06-01T09:00:00-07:00')]);
  assert.deepEqual(adult.lines.map(l => [l.key, l.last && l.last.id, l.next && l.next.id]), [['physical', '2', null], ['dental', null, null], ['eye', null, null], ['skin', null, '5']]);
  assert.deepEqual([adult.done, child.done, child.lines.map(l => [l.key, l.last && l.last.id])], [1, 1, [['well', '6'], ['dental', null], ['eye', null]]]);
  assert.deepEqual(adult.lines.map(l => l.search), [{reason: 'annual-physical', patient: 'a', plan: 'm1'}, {reason: 'dental-cleaning'}, {reason: 'eye-exam'}, {reason: 'skin-check', radius: '25', patient: 'a', plan: 'm1'}], 'a plan that is not active, or of another kind, is not searched with');
  // No sentence of the list tells anybody what to do, or how often.
  assert.ok(!/\b(should|recommend|overdue|due|every (year|six|\d)|once a year|times a year)\b/i.test(source.replace(/^\/\/.*$/gm, '')));
});

test('well guide: every search it offers finds somebody, for every person of every account', async () => {
  const {guideOf} = await load(), empty = [];
  let asked = 0;
  // Every fourth account in npm test, all of them in npm run test:long.
  for (const file of seedFiles().filter((x, i) => ALL || i % 4 === 0)) {
    const seed = JSON.parse(fs.readFileSync(file, 'utf8')), f = fixture({packaged: true, logging: false, validateEachCall: false, seed, now: seed.virtual_now, binding});
    const people = f.call(T('household.get')).patients, visits = f.call(T('appointments.list'), {when: 'all'}).appointments, found = new Map();
    for (const g of guideOf(people, visits)) for (const l of g.lines) {
      asked++;
      const {reason, patient, plan, radius} = l.search, args = {visit_reason_id: reason, ...(radius ? {radius_miles: Number(radius)} : {}), ...(patient ? {patient_id: patient, plan_id: plan} : {})}, key = JSON.stringify(args);
      const today = f.call(T('household.get')).today, {addDays} = require('../../src/common.cjs');
      if (!found.has(key)) found.set(key, f.call(T('search'), {...args, date_from: today, date_to: addDays(today, 12)}));
      const r = found.get(key);
      if (!r.total) empty.push([path.basename(file, '.json'), g.person.first_name, l.key, plan || 'no plan', r.none_found.because].join(' '));
    }
  }
  assert.ok(asked > (ALL ? 700 : 150), asked + ' searches');
  assert.deepEqual(empty, [], empty.length + ' of ' + asked);
});
