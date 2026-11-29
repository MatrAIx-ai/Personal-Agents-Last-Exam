'use strict';
// The 2025-26 history in data/history-2025-2026/: generated without drift; loadable at any time in the window with
// only what existed by then; consistent with the 2027 fixtures (the same instructors, policies that lead into
// 2027's, the recurring problems), which it leaves unchanged; and counted as coverage.json reports.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawnSync} = require('node:child_process');
const {fixture} = require('./harness.cjs');
const h = require('../scripts/build-history.cjs');
const fixtures = require('../scripts/build-fixtures.cjs');
const coverage = require('../data/history-2025-2026/coverage.json');
const {CUTOFF, laterChanges} = require('./history-later.cjs');

const root = path.resolve(__dirname, '..');
const ms = iso => Date.parse(iso);
const committed = id => Object.fromEntries(h.FILES.map(f => [f, require(path.join(root, 'data/history-2025-2026/students', id, f))]));
const fixture2027 = id => Object.fromEntries(fixtures.FILES.map(f => [f, require(path.join(root, 'fixtures/students', id, f))]));
const profile = id => require(path.join(root, 'data/history-2025-2026/profiles', id + '.json'));
const profile2027 = id => require(path.join(root, 'fixtures/profiles', id + '.json'));
const dayOf = iso => new Intl.DateTimeFormat('en-CA', {timeZone: h.TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(ms(iso)));
const justBefore = iso => new Date(ms(iso) - 60000).toISOString();
const monthEnds = () => {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(h.wall(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) + 'T23:59'));
  return out;
};
const timesOf = d => [...d.policies.map(e => e.at), ...d.versions.map(v => v.saved_at), ...d.comments.flatMap(c => [c.posted_at, c.updated_at, ...c.replies.map(r => r.at)]),
  ...d.messages.map(m => m.at), ...d.submissions.map(s => s.at), ...d.grades.map(g => g.at)];
// Every Agent read: the course-wide ones and, for each visible assignment, its drafts, comments and checklist.
function reads(f, data) {
  const out = ['second-draft.assignments.list', 'second-draft.policies.get', 'second-draft.messages.list', 'second-draft.preferences.get'].map(n => f.call(n));
  for (const a of data.assignments) for (const n of ['second-draft.drafts.list', 'second-draft.drafts.get', 'second-draft.comments.list', 'second-draft.checklist.get']) out.push(f.call(n, {assignment_id: a.id}));
  return out;
}

test('history: the generator reproduces every committed bundle and coverage.json byte for byte', () => {
  assert.deepEqual(h.run({check: true}), []);
  assert.deepEqual(h.STUDENTS, ['marcus', 'priya']);
  assert.equal(h.WINDOW_END, '2026-12-31T23:59:00-05:00');
});

test('history: the same instructors as in 2027, policies that lead into 2027\'s, and IDs apart from the 2027 fixtures', () => {
  const p27 = Object.fromEntries(h.STUDENTS.map(id => [id, profile2027(id)]));
  const instructors27 = new Map(Object.values(p27).flatMap(p => p.courses.map(c => [c.instructor_person_id, c])));
  for (const id of h.STUDENTS) {
    const p = profile(id), old = p27[id];
    for (const c of p.courses) {
      const later = instructors27.get(c.instructor_person_id);
      if (later) assert.equal(c.instructor_name, later.instructor_name, 'Same person, same name: ' + c.instructor_person_id);
    }
    const ids = kind => new Set(old[kind].map(x => x.id)), clash = (list, set) => list.filter(x => set.has(x.id)).map(x => x.id);
    assert.deepEqual(clash(p.courses, ids('courses')), []);
    assert.deepEqual(clash(p.assignments, ids('assignments')), []);
    assert.deepEqual(clash(p.messages, ids('messages')), []);
    assert.deepEqual(p.assignments.flatMap(a => a.comments).filter(c => old.assignments.some(a => a.comments.some(x => x.id === c.id))).map(c => c.id), []);
    for (const a of p.assignments) for (const v of a.versions) for (const [, text] of v.paragraphs) {
      assert.ok(!/\b(Mr|Mrs|Ms|Dr|Prof|Jr|Sr|St|vs|etc|e\.g|i\.e)\./.test(text), 'No abbreviation splits a sentence: ' + a.id);
    }
  }
  const lastPolicy = (p, course) => p.courses.find(c => c.id === course).policy.at(-1).allowed;
  assert.deepEqual(lastPolicy(profile('marcus'), 'engl-110-s26'), lastPolicy(p27.priya, 'engl-110'), 'Dr. Weiss narrows English 110 in March 2026 to the policy she still uses in 2027');
  assert.deepEqual(lastPolicy(profile('marcus'), 'bio-110-f26'), lastPolicy(p27.marcus, 'bio-220'), 'Prof. Mbeki keeps his policy');
  assert.deepEqual(lastPolicy(profile('marcus'), 'phil-100-u26'), lastPolicy(p27.marcus, 'phil-101'), 'Dr. Lindqvist keeps her policy');
});

for (const id of h.STUDENTS) {
  test(`history (${id}): every month end loads with only what existed by then; nothing grows backwards`, () => {
    let before = null;
    for (const cutoff of [h.timeline(id).accountAt, ...monthEnds()]) {
      const data = h.historyAt(id, cutoff).files['seed.json'];
      assert.ok(timesOf(data).every(x => ms(x) <= ms(cutoff)), 'Nothing dated after the cutoff ' + cutoff);
      const counts = ['courses', 'policies', 'assignments', 'versions', 'comments', 'messages', 'submissions', 'grades'].map(k => data[k].length);
      if (before) assert.ok(counts.every((n, i) => n >= before[i]), 'Counts only grow: ' + cutoff);
      before = counts;
    }
    assert.deepEqual(h.historyAt(id, h.WINDOW_END).files, committed(id));
    assert.throws(() => h.historyAt(id, '2025-01-01T12:00:00-05:00'), /cutoff must lie between/);
    assert.throws(() => h.historyAt(id, '2027-01-01T00:00:00-05:00'), /cutoff must lie between/);
  });

  test(`history (${id}): each record appears at the minute it comes to exist, not a minute before`, () => {
    const t = h.timeline(id), seedAt = cutoff => h.historyAt(id, cutoff).files['seed.json'], has = (list, x) => list.some(y => y.id === x.id);
    const appears = (kind, x, at) => assert.ok(!has(seedAt(justBefore(at))[kind], x) && has(seedAt(at)[kind], x), `${kind} shows from its own time: ${x.id}`);
    for (const c of t.courses.slice(1)) appears('courses', c, c.added_at);
    for (const a of t.assignments) if (ms(a.posted_at) > ms(t.accountAt)) appears('assignments', a, a.posted_at);
    for (const kind of ['versions', 'messages', 'submissions', 'grades']) for (const x of t[kind]) appears(kind, x, x.saved_at || x.at);
    for (const e of t.policies.filter(x => ms(x.at) > ms(t.accountAt))) appears('policies', e, e.at);
    for (const c of t.comments) {
      appears('comments', c, c.posted_at);
      if (c.updated_at !== c.posted_at) {
        assert.equal(seedAt(justBefore(c.updated_at)).comments.find(x => x.id === c.id).status, 'open', 'Open until its status changed: ' + c.id);
        assert.equal(seedAt(c.updated_at).comments.find(x => x.id === c.id).status, c.status);
      }
      for (const r of c.replies) if (r.at !== c.posted_at) {
        assert.ok(!seedAt(justBefore(r.at)).comments.find(x => x.id === c.id).replies.some(x => x.id === r.id), 'A reply shows from its time: ' + r.id);
      }
    }
  });

  test(`history (${id}): a bundle at a cutoff is the same whatever happens after it`, () => {
    const t = h.timeline(id), other = laterChanges(t);
    assert.deepEqual(h.historyFrom(other, CUTOFF), h.historyFrom(t, CUTOFF));
    assert.notDeepEqual(h.historyFrom(other, h.WINDOW_END).files['seed.json'], h.historyFrom(t, h.WINDOW_END).files['seed.json'], 'The changes do show after them');
    const agent = tl => {
      const b = h.historyFrom(tl, CUTOFF).files;
      return reads(fixture({seed: b['seed.json'], now: CUTOFF, binding: b['binding.json']}), b['seed.json']);
    };
    assert.deepEqual(agent(other), agent(t));
  });

  test(`history (${id}): drafts before due dates, grades after submissions, and the recurring problems in both years`, () => {
    const data = committed(id)['seed.json'];
    for (const a of data.assignments) {
      const subs = data.submissions.filter(s => s.assignment_id === a.id), grade = data.grades.find(g => g.assignment_id === a.id);
      assert.ok(subs.length >= 1 && subs.every(s => ms(s.at) <= ms(a.due_at)), 'Submitted on time: ' + a.id);
      assert.ok(!grade || subs.some(s => ms(s.at) < ms(grade.at)), 'Graded after a submission: ' + a.id);
      assert.ok(data.versions.filter(v => v.assignment_id === a.id).every(v => v.paragraphs.every(p => p.sentences.every(s => s.author === 'student'))), 'Every sentence is the student\'s: ' + a.id);
    }
    const flagged = (criteria, year) => data.comments.filter(c => criteria.includes(c.criterion_id) && c.posted_at.startsWith(year)).length;
    const recurring = id === 'priya' ? [['thesis', 'focus', 'argument'], ['mechanics']] : [['evidence', 'sources', 'readings', 'support', 'argument', 'interpretation']];
    for (const criteria of recurring) for (const year of ['2025', '2026']) assert.ok(flagged(criteria, year) >= 2, `Flagged in ${year}: ${criteria.join('/')}`);
    assert.deepEqual(data.assistant_rules, profile2027(id).assistant_rules);
  });

  test(`history (${id}): added to the 2027 fixture, it loads at the fixture's time and the Agent's 2027 reads are unchanged`, () => {
    const plain = fixture2027(id), merged = h.withHistory(plain, id), now = h.timeline(id).fx.now;
    const a = fixture({seed: plain['seed.json'], now, binding: plain['binding.json']});
    const b = fixture({seed: merged.files['seed.json'], now, binding: merged.files['binding.json']});
    for (const x of plain['seed.json'].assignments) for (const n of ['second-draft.drafts.list', 'second-draft.drafts.get', 'second-draft.comments.list', 'second-draft.checklist.get']) {
      assert.deepEqual(b.call(n, {assignment_id: x.id}), a.call(n, {assignment_id: x.id}), `${n} ${x.id}`);
    }
    for (const c of plain['seed.json'].courses) for (const n of ['second-draft.policies.get', 'second-draft.messages.list', 'second-draft.assignments.list']) {
      assert.deepEqual(b.call(n, {course_id: c.id}), a.call(n, {course_id: c.id}), `${n} ${c.id}`);
    }
    assert.deepEqual(b.call('second-draft.preferences.get'), a.call('second-draft.preferences.get'));
    assert.equal(merged.files['dataset.json'].expected_counts.records, merged.files['binding.json'].objects['second-draft'].length);
  });
}

test('history: coverage.json reproduces from an independent count of the committed bundles', () => {
  const union = new Set();
  for (const id of h.STUDENTS) {
    const d = committed(id)['seed.json'];
    const dates = new Set([...d.versions.map(v => dayOf(v.saved_at)), ...d.comments.map(c => dayOf(c.posted_at)), ...d.comments.filter(c => c.updated_at !== c.posted_at).map(c => dayOf(c.updated_at)),
      ...d.comments.flatMap(c => c.replies.map(r => dayOf(r.at))), ...d.messages.map(m => dayOf(m.at)), ...d.submissions.map(s => dayOf(s.at)), ...d.grades.map(g => dayOf(g.at)), ...d.policies.map(e => dayOf(e.at))]);
    const s = coverage.students[id];
    assert.equal(s.activity_dates, dates.size);
    assert.deepEqual([s.earliest, s.latest], [[...dates].sort()[0], [...dates].sort().pop()]);
    assert.deepEqual(s.months_without_activity, [], 'Activity in all 24 months');
    for (const x of dates) union.add(x);
  }
  assert.equal(coverage.union.activity_dates, union.size);
  const readme = fs.readFileSync(path.join(root, 'data/history-2025-2026/README.md'), 'utf8');
  const [m, p] = h.STUDENTS.map(id => coverage.students[id].activity_dates);
  assert.ok(readme.includes(`Marcus has activity on ${m} dates and Priya on ${p}; ${coverage.union.activity_dates} dates have activity by either student, ${coverage.union.both_students} by both.`),
    'The README states the counts of coverage.json');
});

test('history: the command line writes the bundle at a given time and refuses bad arguments', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'second-draft-history-'));
  try {
    const cutoff = '2026-03-15T12:00:00-04:00', script = path.join(root, 'scripts/build-history.cjs');
    const ok = spawnSync(process.execPath, [script, '--at', 'priya', cutoff, out], {encoding: 'utf8'});
    assert.equal(ok.status, 0, ok.stderr);
    const files = h.historyAt('priya', cutoff).files;
    for (const f of h.FILES) assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')), files[f]);
    assert.equal(spawnSync(process.execPath, [script, '--at', 'nobody', cutoff, out], {encoding: 'utf8'}).status, 2);
  } finally { fs.rmSync(out, {recursive: true, force: true}); }
});
