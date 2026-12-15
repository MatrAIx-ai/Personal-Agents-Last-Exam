'use strict';
// Real, publicly listed courses, for reference only: facts with their source,
// readable by the Agent and the page, and out of reach of everything else.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {APP, fixture, read, rejected, root} = require('./support.cjs');

const CATALOG = read('data/public-courses/courses.json'), LINKS = read('data/public-courses/links.json'), PAGES = read('data/public-courses/sources.json');
const SEEDS = ['fixtures/minimal.json', ...read('fixtures/scenarios/index.json').scenarios.map(s => 'fixtures/scenarios/' + s.file),
  ...read('fixtures/display/index.json').seeds.map(s => 'fixtures/display/' + s.file), ...read('data/evaluation/index.json').seeds.map(s => 'data/evaluation/' + s.file)];

test('the real courses are read with their source, are marked as not offered here, and reading them changes nothing', () => {
  const f = fixture(), before = f.data, all = f.call('reference.search');
  assert.deepEqual([all.institution, all.term, all.offered_here, all.courses.length], ['University of California, Berkeley', 'Spring 2026', false, 15]);
  assert.match(all.collected_on, /^2026-12-\d\d$/);
  // The result is the stored facts plus, for each lecture, the address of its own public page.
  assert.deepEqual(all.courses.map(({lectures, ...c}) => ({...c, lectures: lectures.map(({source_url, ...l}) => l)})), CATALOG.courses);
  for (const c of all.courses) for (const l of c.lectures) {
    const [, number] = l.label.split(' '), slug = c.code.toLowerCase().replace(/ /g, '-');
    assert.equal(l.source_url, 'https://classes.berkeley.edu/content/2026-spring-' + slug + '-' + number + '-lec-' + number, c.code + ' ' + l.label);
  }
  // Both filters, alone and together; an unknown subject is an empty list, not an error.
  const codes = args => f.call('reference.search', args).courses.map(c => c.code);
  assert.deepEqual(codes({subject: 'mathematics'}), ['MATH 51', 'MATH 52', 'MATH 53', 'MATH 54', 'MATH 55']);
  assert.deepEqual(codes({query: 'DATA STRUCTURES'}), ['COMPSCI 61B']);
  assert.deepEqual(codes({query: 'probability', subject: 'Statistics'}), ['STAT 20', 'STAT 134']);
  assert.deepEqual(codes({subject: 'History'}), []);
  assert.deepEqual(f.data, before);
});

test('a real course cannot be registered for, and is in no seed and no catalog of the university', () => {
  const f = fixture(), real = f.call('reference.search').courses[0];
  rejected(f, () => f.call('course.get', {id: real.id}), 'not_found');
  for (const args of [{section_ids: [real.id]}, {section_ids: [real.id + '-lec-001']}]) {
    rejected(f, () => f.call('enrollment.enroll', args), 'not_found');
    rejected(f, () => f.call('waitlist.join', args), 'not_found');
    assert.deepEqual(f.call('change.preview', {action: 'enroll', ...args}).failures.map(x => x.code), ['not_found']);
  }
  const own = new Set(f.call('catalog.search').courses.flatMap(c => [c.id, c.code, c.title]));
  for (const c of CATALOG.courses) assert.ok(!own.has(c.id) && !own.has(c.code), c.code + ' is not in the university\'s catalog');
  // No seed carries one, so no run, reset or event ever holds or changes them.
  for (const file of SEEDS) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const c of CATALOG.courses) assert.ok(!text.includes(c.id) && !text.includes('"' + c.code + '"'), file + ' holds ' + c.code);
    assert.ok(!/berkeley/i.test(text), file + ' names the institution');
  }
});

test('the stored real courses are bare facts, five of each subject, each traced to a declared source', () => {
  const keys = (object, expected, label) => assert.deepEqual(Object.keys(object), expected, label);
  const ids = CATALOG.courses.map(c => c.id), labels = read('evidence/data/labels.json'), sources = read('contribution/dataset.json').sources;
  assert.equal(new Set(ids).size, 15);
  assert.deepEqual(['Computer Science', 'Mathematics', 'Statistics'].map(s => CATALOG.courses.filter(c => c.subject === s).length), [5, 5, 5]);
  for (const c of CATALOG.courses) {
    // Nothing but facts: no description, instructor, room, class number, seat count or picture.
    keys(c, ['id', 'subject', 'code', 'title', 'units', 'lectures'], c.id);
    assert.ok(Number.isInteger(c.units) && c.units > 0 && c.lectures.length > 0);
    for (const l of c.lectures) {
      keys(l, ['label', 'meetings'], c.id);
      assert.ok(l.meetings.length > 0);
      for (const m of l.meetings) { keys(m, ['days', 'start', 'end'], c.id); assert.ok(m.start < m.end, c.id + ' meets forwards in time'); }
    }
    assert.deepEqual(Object.keys(LINKS[c.id]), c.lectures.map(l => l.label), c.id + ' has one link a lecture');
  }
  assert.deepEqual([Object.keys(LINKS), Object.keys(labels)], [ids, ids]);
  // Every record names the saved page it was read from, and that page is a declared source whose reuse is still to be confirmed.
  for (const id of ids) {
    const label = labels[id], page = PAGES.find(p => p.source_id === label.source_id);
    assert.deepEqual([label.label, label.page_sha256, label.collected_at], ['real', page.page_sha256, page.collected_at], id);
  }
  for (const page of PAGES) {
    const declared = sources.find(s => s.source_id === page.source_id);
    assert.deepEqual([declared.kind, declared.uri, declared.collection.collected_at, declared.usage], ['collected', page.uri, page.collected_at, 'review_required'], page.source_id);
  }
  // The link a person can follow is kept apart from the record, as the repository's data check asks.
  assert.ok(!/https?:|berkeley\.edu/.test(fs.readFileSync(path.join(root, 'data/public-courses/courses.json'), 'utf8')));
  assert.equal(read('tools.json').find(t => t.name === APP + '.reference.search').read_only, true);
});
