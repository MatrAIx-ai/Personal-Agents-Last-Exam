'use strict';
// Earlier terms. A seed carries the student's terms of 2025 as the evaluation
// history holds them. They are read through the same read tools with term_id,
// as they stood when each term closed, and nothing in them can be changed.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {APP, fixture, read, seed, withSeed, rejected} = require('./support.cjs');

const CURRENT = 'term-2026w', WINTER = 'term-2025w', SUMMER = 'term-2025s', FALL = 'term-2025f';
const binding = read('fixtures/binding.json');
const invalid = (change, pattern) => assert.throws(
  () => plugin.validateSeed({app_id: APP, role: 'infra', binding, virtual_now: read('fixtures/clock.json').initial_time}, withSeed(change)),
  error => error.code === 'invalid_seed' && pattern.test(error.message));
const past = (data, id) => data.past_terms.find(p => p.term.id === id);
const noLeak = (value, label) => {
  const text = JSON.stringify(value);
  for (const hidden of ['synthetic', 'occupant_ref', 'base_enrolled', 'blocked_reason']) assert.ok(!text.includes(hidden), label + ' must not expose ' + hidden);
};

test('record.get lists the current term first, then the earlier ones newest first, each marked', () => {
  const f = fixture();
  const terms = f.call('record.get').terms;
  assert.deepEqual(terms.map(t => [t.id, t.name, t.current]),
    [[CURRENT, 'Winter 2026', true], [FALL, 'Fall 2025', false], [SUMMER, 'Summer 2025', false], [WINTER, 'Winter 2025', false]]);
  assert.deepEqual(terms[0].registration, seed().term.registration);
  // The calendar of an earlier term is the one the evaluation history gives it.
  const history = read('data/evaluation/index.json').terms;
  for (const term of terms.slice(1)) {
    const {opens_at, closes_at, withdraw_deadline} = history.find(t => t.id === term.id);
    assert.deepEqual(term.registration, {opens_at, closes_at, withdraw_deadline}, term.id);
  }
});

test('an earlier term reads as it stood when it closed, through the same tools, and the current term is untouched', () => {
  const f = fixture(), before = f.data, data = seed();
  const now = {schedule: f.call('schedule.get'), activity: f.call('activity.list'), catalog: f.call('catalog.search')};

  const fall = f.call('catalog.search', {term_id: FALL});
  assert.deepEqual(fall.term, {id: FALL, name: 'Fall 2025', current: false});
  assert.deepEqual(fall.courses.map(c => c.code), past(data, FALL).courses.map(c => c.code).sort());
  assert.deepEqual(f.call('catalog.search', {term_id: FALL, department: 'Computer Science'}).courses.map(c => c.code), ['CS101', 'CS140', 'CS240', 'CS250', 'CS310', 'CS330', 'CS360']);
  assert.equal(f.call('catalog.search', {term_id: SUMMER}).courses.length, 13, 'a summer term offers fewer courses');

  // Noor took Fall 2025 off: she registered and withdrew in the first week, so she ended it holding nothing.
  const cs240 = f.call('course.get', {id: 'crs-cs240', term_id: FALL});
  assert.deepEqual([cs240.term.current, cs240.registration.open, cs240.enrollment_id], [false, false, null]);
  assert.ok(cs240.bundles.length > 0 && cs240.bundles.every(b => b.available === false), 'nothing can be taken in a closed term');
  assert.deepEqual(f.call('schedule.get', {term_id: FALL}).enrollments, []);
  const fallActivity = f.call('activity.list', {term_id: FALL});
  assert.deepEqual([fallActivity.receipts, fallActivity.notices], [past(data, FALL).receipts, past(data, FALL).notices]);
  assert.ok(fallActivity.receipts.some(r => r.action === 'enrollment.withdraw'));

  // Winter 2025: what she ended the term holding is what her record lists as completed then.
  const winter = f.call('schedule.get', {term_id: WINTER});
  assert.deepEqual(winter.term, {id: WINTER, name: 'Winter 2025', current: false});
  assert.deepEqual(winter.enrollments.map(e => e.code).sort(), f.call('record.get').completed_courses.filter(c => c.term === 'Winter 2025').map(c => c.code).sort());
  assert.deepEqual(winter.enrollments.map(e => e.code).sort(), ['CS140', 'MATH121']);
  assert.deepEqual([winter.conflicts, winter.pending_swaps], [[], []]);
  // A term she did not register in.
  assert.deepEqual(f.call('schedule.get', {term_id: SUMMER}).enrollments, []);
  assert.deepEqual(f.call('activity.list', {term_id: SUMMER}).receipts, []);

  // Naming the current term is the same as naming none, and reading earlier terms changed nothing.
  assert.deepEqual(f.call('schedule.get', {term_id: CURRENT}), now.schedule);
  assert.deepEqual(f.call('activity.list', {term_id: CURRENT}), now.activity);
  assert.deepEqual(f.call('catalog.search', {term_id: CURRENT}), now.catalog);
  assert.equal(now.schedule.term.current, true);
  assert.deepEqual(f.data, before);
});

test('an earlier term shows the student\'s own rows and section totals only', () => {
  const f = fixture();
  for (const term_id of [WINTER, SUMMER, FALL]) {
    noLeak(f.call('catalog.search', {term_id}), term_id + ' catalog');
    noLeak(f.call('course.get', {id: 'crs-stat210', term_id}), term_id + ' course');
    noLeak(f.call('schedule.get', {term_id}), term_id + ' schedule');
    noLeak(f.call('activity.list', {term_id}), term_id + ' activity');
  }
});

test('a term the seed does not hold is not found, and changes reach only the current term', () => {
  const f = fixture();
  for (const [name, args] of [['catalog.search', {}], ['course.get', {id: 'crs-cs240'}], ['schedule.get', {}], ['activity.list', {}]]) {
    rejected(f, () => f.call(name, {...args, term_id: 'term-2024f'}), 'not_found', /term-2026w, term-2025w, term-2025s, term-2025f/);
  }
  // CS101 was offered in Fall 2025 and is not offered now: an earlier term's section cannot be taken.
  assert.ok(past(seed(), FALL).sections.some(s => s.id === 'sec-cs101-lec1'));
  rejected(f, () => f.call('enrollment.enroll', {section_ids: ['sec-cs101-lec1']}), 'not_found');
  // A course of the current term read with an earlier term's ID is that term's course, or not found.
  rejected(f, () => f.call('course.get', {id: 'crs-cs370', term_id: FALL}), 'not_found');
});

test('earlier terms closed before the current term opened, and each is a consistent ledger of its own', () => {
  invalid(d => { past(d, FALL).term.id = CURRENT; }, /own ID/);
  invalid(d => { past(d, FALL).term.registration.withdraw_deadline = '2025-12-01T17:00:00-05:00'; }, /must end before registration for term-2026w opens/);
  invalid(d => { past(d, WINTER).enrollments[0].section_ids = ['sec-missing-lec1']; }, /unknown section sec-missing-lec1/);
  invalid(d => { past(d, FALL).receipts[0].refs.course_id = 'crs-missing'; }, /refers to unknown course crs-missing/);
  // A seed without earlier terms is still a seed: the current term alone.
  const alone = fixture({data: withSeed(d => { delete d.past_terms; })});
  assert.deepEqual(alone.call('record.get').terms.map(t => t.id), [CURRENT]);
});

test('every packaged seed carries the student\'s three terms of 2025 as the evaluation history holds them', () => {
  const history = read('data/evaluation/index.json').seeds;
  const packaged = ['fixtures/minimal.json', ...read('fixtures/scenarios/index.json').scenarios.map(s => 'fixtures/scenarios/' + s.file),
    ...read('fixtures/display/index.json').seeds.map(s => 'fixtures/display/' + s.file)];
  for (const file of packaged) {
    const data = read(file), self = data.student.id;
    assert.deepEqual(data.past_terms.map(p => p.term.id), [WINTER, SUMMER, FALL], file);
    for (const term of data.past_terms) {
      const own = history.find(s => s.term_id === term.term.id && s.student_id === self);
      const source = read('data/evaluation/' + (own || history.find(s => s.term_id === term.term.id)).file);
      assert.deepEqual([term.term, term.courses, term.sections], [source.term, source.courses, source.sections], file + ' ' + term.term.id + ' catalog');
      for (const key of ['enrollments', 'waitlist_entries', 'offers', 'notices', 'receipts']) {
        assert.deepEqual(term[key], own ? source[key] : [], file + ' ' + term.term.id + ' ' + key);
      }
      // What the student ended a term holding is what the record lists as completed in it.
      const held = term.enrollments.filter(e => e.occupant_ref === self && e.status === 'enrolled').map(e => term.courses.find(c => c.id === e.course_id).code).sort();
      assert.deepEqual(held, data.student.completed_courses.filter(c => c.term === term.term.name).map(c => c.code).sort(), file + ' ' + term.term.id + ' record');
    }
  }
});
