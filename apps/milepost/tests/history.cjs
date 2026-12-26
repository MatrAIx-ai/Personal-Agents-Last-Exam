'use strict';
// The 2025-26 history in data/history-2025-2026/: generated without drift; loadable at any time in the window with
// only what existed by then; realistic against the students' own study rules; consistent with their 2027
// fixtures, which it leaves unchanged; and counted as coverage.json reports.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawnSync} = require('node:child_process');
const {fixture} = require('./harness.cjs');
const {ms, local} = require('../src/time.cjs');
const h = require('../scripts/build-history.cjs');
const fixtures = require('../scripts/build-fixtures.cjs');
const catalog = require('../data/history-2025-2026/catalog.json');
const catalog2027 = require('../fixtures/catalog/courses.json');
const coverage = require('../data/history-2025-2026/coverage.json');
const {CUTOFF, laterChanges} = require('./history-later.cjs');

const root = path.resolve(__dirname, '..');
const TZ = 'America/New_York';
const minutesOf = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const dayOf = iso => local(iso, TZ).date;
const committed = id => Object.fromEntries(h.FILES.map(f => [f, require(path.join(root, 'data/history-2025-2026/students', id, f))]));
const fixture2027 = id => Object.fromEntries(fixtures.FILES.map(f => [f, require(path.join(root, 'fixtures/students', id, f))]));
const monthEnds = () => {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    out.push(h.wall(TZ, last, '23:59'));
  }
  return out;
};
const timesOf = data => [
  ...data.practice.flatMap(s => [s.ended_at, s.recorded_at]), ...data.results.map(r => r.posted_at),
  ...data.plan.flatMap(b => [b.created_at, b.updated_at]), ...data.assessments.flatMap(a => [a.created_at, a.updated_at])];

test('history: the generator reproduces every committed bundle and coverage.json byte for byte', () => {
  assert.deepEqual(h.run({check: true}), []);
  assert.deepEqual(h.STUDENTS, ['daniel', 'maya']);
  assert.equal(h.WINDOW_END, '2026-12-31T23:59:00-05:00');
});

test('history: catalog of 4 terms, 4 courses, 17 units, 63 skills and 16 assessments, cited by section and separate from 2027', () => {
  const units = catalog.courses.flatMap(c => c.units), skills = units.flatMap(u => u.skills);
  assert.deepEqual([catalog.terms.length, catalog.courses.length, units.length, skills.length, catalog.assessments.length], [4, 4, 17, 63, 16]);
  for (const u of units) assert.match(u.see, /^Chapter \d+$/);
  for (const s of skills) assert.match(s.see, /^\d+\.\d+$/);
  for (const r of Object.values(catalog.references)) {
    assert.equal(r.license, 'CC BY-NC-SA 4.0', 'Recorded license matches openstax.org (read 2026-11-29)');
    assert.match(r.contents, /^https:\/\/openstax\.org\/apps\/archive\/20260604\.144757\/contents\/[0-9a-f-]+@[0-9a-f]+\.json$/);
    assert.match(r.contents_sha256, /^[0-9a-f]{64}$/);
  }
  const old = catalog2027.courses.flatMap(c => c.units.flatMap(u => u.skills));
  assert.equal(new Set(skills.map(s => s.title)).size, 63, 'Skill names are unique');
  assert.ok(skills.every(s => !old.some(o => o.id === s.id || o.title === s.title)), 'No ID or name repeats a 2027 skill');
  const termOf = new Map(catalog.terms.map((t, i) => [t.course, i]));
  const courseOf = new Map(catalog.courses.flatMap(c => c.units.flatMap(u => u.skills.map(s => [s.id, c.id]))));
  for (const c of catalog.courses) {
    const t = catalog.terms[termOf.get(c.id)];
    c.units.forEach((u, i) => {
      assert.ok(u.from >= t.start && u.from <= t.end && (i === 0 ? u.from === t.start : u.from > c.units[i - 1].from), 'Unit dates run through the term: ' + u.id);
      for (const s of u.skills) for (const p of s.prerequisites) assert.ok(termOf.get(courseOf.get(p)) <= termOf.get(c.id), 'Prerequisites come from the same or an earlier course: ' + s.id);
    });
  }
  for (const a of catalog.assessments) {
    const t = catalog.terms[termOf.get(a.course)], dates = [a.date, ...(a.moves || []).map(m => m.date)];
    assert.ok(dates.every(d => d.slice(0, 10) >= t.start && d.slice(0, 10) <= t.end), 'Assessment inside its term: ' + a.id);
    assert.ok(Object.keys(a.targets).every(s => courseOf.get(s) === a.course), 'Targets belong to the course: ' + a.id);
    for (const m of a.moves || []) assert.ok(m.at < a.date && m.at < m.date, 'A move is announced before both dates: ' + a.id);
  }
});

for (const id of h.STUDENTS) {
  test(`history (${id}): every month end loads with only what existed by then; nothing grows backwards`, () => {
    let before = null;
    for (const cutoff of [h.timeline(id).accountAt, ...monthEnds()]) {
      const data = h.historyAt(id, cutoff).files['seed.json'];
      assert.ok(timesOf(data).every(t => ms(t) <= ms(cutoff)), 'Nothing dated after the cutoff ' + cutoff);
      const counts = ['courses', 'skills', 'assessments', 'results', 'practice', 'plan'].map(k => data[k].length);
      if (before) assert.ok(counts.every((n, i) => n >= before[i]), 'Counts only grow: ' + cutoff);
      before = counts;
    }
    assert.deepEqual(h.historyAt(id, h.WINDOW_END).files, committed(id));
    assert.throws(() => h.historyAt(id, '2024-12-31T12:00:00-05:00'), /cutoff must lie between/);
    assert.throws(() => h.historyAt(id, '2027-01-01T00:00:00-05:00'), /cutoff must lie between/);
  });

  test(`history (${id}): a bundle at a cutoff is the same whatever happens after it`, () => {
    const T = CUTOFF, t = h.timeline(id), other = laterChanges(t);
    assert.deepEqual(h.historyFrom(other, T), h.historyFrom(t, T));
    assert.notDeepEqual(h.historyFrom(other, h.WINDOW_END).files['seed.json'], h.historyFrom(t, h.WINDOW_END).files['seed.json'], 'The changes do show after them');
    // What the Agent reads at the cutoff, tool by tool.
    const reads = tl => {
      const b = h.historyFrom(tl, T).files, f = fixture({seed: b['seed.json'], now: T, binding: b['binding.json']});
      return ['milepost.courses.list', 'milepost.skills.list', 'milepost.mastery.get', 'milepost.assessments.list', 'milepost.practice.list',
        'milepost.plan.list', 'milepost.preferences.get'].map(name => f.call(name));
    };
    assert.deepEqual(reads(other), reads(t));
  });

  test(`history (${id}): each record appears at the minute it comes to exist, not a minute before`, () => {
    const t = h.timeline(id), justBefore = iso => new Date(ms(iso) - 60000).toISOString();
    const seedAt = cutoff => h.historyAt(id, cutoff).files['seed.json'];
    const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
    const reported = t.practice.filter(s => s.source === 'student_report');
    assert.ok(reported.length > 0);
    for (const s of reported) {
      assert.ok(!seedAt(justBefore(s.recorded_at)).practice.some(x => x.id === s.id), 'A reported session shows only once reported: ' + s.id);
      assert.ok(seedAt(s.recorded_at).practice.some(x => x.id === s.id));
    }
    for (const r of t.results) {
      const a = seedAt(justBefore(r.posted_at)).assessments.find(x => x.id === r.assessment_id);
      assert.ok(!seedAt(justBefore(r.posted_at)).results.some(x => x.id === r.id) && a && ms(a.date) < ms(r.posted_at), 'A result shows only once posted: ' + r.id);
      assert.ok(seedAt(r.posted_at).results.some(x => x.id === r.id));
    }
    for (const [course, at] of [...t.added].slice(1)) {
      assert.ok(!seedAt(justBefore(at)).courses.some(c => c.id === course) && seedAt(at).courses.some(c => c.id === course), 'A course shows from the evening before its term: ' + course);
    }
    t.rules.slice(1).forEach((r, i) => {
      assert.deepEqual(seedAt(justBefore(r.at)).preferences, t.rules[i].preferences, 'The old rules hold until the change');
      assert.deepEqual(seedAt(r.at).preferences, r.preferences);
    });
    for (const a of t.assessments) a.versions.slice(1).forEach((v, i) => {
      assert.equal(seedAt(justBefore(v.at)).assessments.find(x => x.id === a.id).date, a.versions[i].date, 'The old date holds until the move: ' + a.id);
      assert.equal(seedAt(v.at).assessments.find(x => x.id === a.id).date, v.date);
    });
    for (const created of [...new Set(t.plan.map(b => b.created_at))]) {
      const midweek = h.wall(TZ, addDays(dayOf(created), 3), '12:00'), data = seedAt(midweek);
      for (const b of data.plan.filter(x => x.created_at === created)) {
        const session = t.practice.find(s => s.block_id === b.id);
        assert.equal(b.done, !!session && ms(session.recorded_at) <= ms(midweek), 'Done only once its session is recorded: ' + b.id);
        assert.equal(b.updated_at, b.done ? session.ended_at : created);
      }
    }
  });

  test(`history (${id}): sessions and plans follow the study rules in force; terms are busier than breaks`, () => {
    const t = h.timeline(id), data = committed(id)['seed.json'];
    const rulesAt = iso => t.rules.filter(r => ms(r.at) <= ms(iso)).pop().preferences;
    const inWindow = (start, minutes, rules) => {
      const l = local(start, TZ), w = rules.available_hours.find(x => x.day === l.weekday);
      return !!w && l.minutes >= minutesOf(w.from) && l.minutes + minutes <= minutesOf(w.to) && !rules.rest_days.includes(l.weekday);
    };
    const startOf = s => new Date(ms(s.ended_at) - s.minutes * 60000).toISOString();
    for (const s of data.practice) {
      if (s.source === 'platform') assert.ok(inWindow(startOf(s), s.minutes, rulesAt(startOf(s))), 'Inside the study rules: ' + s.id);
      else assert.ok(ms(s.recorded_at) > ms(s.ended_at) && s.block_id === null, 'A reported session is recorded after it ended: ' + s.id);
    }
    const daily = new Map();
    for (const s of data.practice) daily.set(dayOf(s.ended_at), (daily.get(dayOf(s.ended_at)) || 0) + s.minutes);
    for (const [day, minutes] of daily) assert.ok(minutes <= rulesAt(h.wall(TZ, day, '23:59')).daily_cap_minutes, 'Within the daily cap: ' + day);
    for (const b of data.plan) {
      const rules = rulesAt(b.created_at);
      assert.ok(inWindow(b.start, b.minutes, rules) && b.minutes >= rules.block_minutes.min && b.minutes <= rules.block_minutes.max, 'Block follows the rules: ' + b.id);
    }
    const perWeek = (from, until) => data.practice.filter(s => dayOf(s.ended_at) >= from && dayOf(s.ended_at) <= until).length / ((Date.parse(until) - Date.parse(from)) / 604800000 + 1 / 7);
    catalog.terms.forEach((term, i) => {
      const pause = t.profile.breaks[i];
      assert.ok(perWeek(term.start, term.end) > 2 * perWeek(pause.from, pause.until), `Term ${term.id} is busier than the break after it`);
    });
    const inBreak = s => t.profile.breaks.some(p => dayOf(s.ended_at) >= p.from && dayOf(s.ended_at) <= p.until);
    assert.ok(data.practice.some(s => s.source === 'student_report'), 'Some break practice is reported by the student');
    assert.ok(data.practice.filter(s => s.source === 'student_report').every(inBreak), 'Only break practice is reported by the student');
    for (const iso of timesOf(data)) {
      const l = local(iso, TZ);
      assert.ok(iso.slice(0, 10) === l.date && minutesOf(iso.slice(11, 16)) === l.minutes, 'Written with the New York offset in force: ' + iso);
    }
    assert.deepEqual(t.rules[t.rules.length - 1].preferences, t.base.preferences, 'The last 2025-26 rules are the 2027 rules');
    assert.deepEqual(data.evaluator.learner_params, t.base.learner_params);
    assert.deepEqual([data.account_id, data.owner_person_id, data.student], [t.base.account_id, t.base.person_id, t.base.student]);
  });

  test(`history (${id}): added to the 2027 fixture, it loads at the fixture's time and changes nothing the Agent reads about 2027`, () => {
    const plain = fixture2027(id), merged = h.withHistory(plain, id), now = h.timeline(id).base.now;
    const a = fixture({seed: plain['seed.json'], now, binding: plain['binding.json']});
    const b = fixture({seed: merged.files['seed.json'], now, binding: merged.files['binding.json']});
    const skills2027 = plain['seed.json'].skills.map(s => s.id);
    assert.deepEqual(b.call('milepost.mastery.get', {skill_ids: skills2027}), a.call('milepost.mastery.get', {skill_ids: skills2027}));
    assert.deepEqual(b.call('milepost.plan.list').blocks.filter(x => !x.id.startsWith('blk-202')), a.call('milepost.plan.list').blocks);
    for (const x of plain['seed.json'].assessments.filter(x => ms(x.date) > ms(now))) {
      assert.deepEqual(b.call('milepost.plan.project', {assessment_id: x.id}), a.call('milepost.plan.project', {assessment_id: x.id}));
    }
    assert.deepEqual(b.call('milepost.preferences.get'), a.call('milepost.preferences.get'));
    assert.equal(b.call('milepost.courses.list').courses.length, 7);
    assert.equal(merged.files['dataset.json'].expected_counts.records, plain['dataset.json'].expected_counts.records + committed(id)['dataset.json'].expected_counts.records);
  });
}

test('history: coverage.json reproduces from an independent count of the committed bundles', () => {
  const union = new Set();
  for (const id of h.STUDENTS) {
    const t = h.timeline(id), data = committed(id)['seed.json'];
    const dates = new Set([...data.practice.map(s => dayOf(s.ended_at)), ...data.results.map(r => dayOf(r.posted_at)), ...data.plan.map(b => dayOf(b.created_at)),
      ...t.rules.map(r => dayOf(r.at)), ...[...t.added.values()].map(dayOf)]);
    const s = coverage.students[id];
    assert.equal(s.activity_dates, dates.size);
    assert.deepEqual([s.earliest, s.latest], [[...dates].sort()[0], [...dates].sort().pop()]);
    assert.deepEqual(s.months_without_activity, [], 'Activity in all 24 months');
    assert.equal(Object.keys(s.by_month).length, 24);
    assert.equal(s.schedules_not_counted.assessment_dates, 16);
    for (const d of dates) union.add(d);
  }
  assert.equal(coverage.union.activity_dates, union.size);
  assert.equal(coverage.time_zone, TZ);
  const readme = fs.readFileSync(path.join(root, 'data/history-2025-2026/README.md'), 'utf8');
  const [d, m] = h.STUDENTS.map(id => coverage.students[id].activity_dates);
  assert.ok(readme.includes(`Daniel has activity on ${d} dates and Maya on ${m}; ${coverage.union.activity_dates} dates have activity by either student, ${coverage.union.both_students} by both.`),
    'The README states the counts of coverage.json');
  assert.deepEqual(coverage.window, {from: '2025-01-01', to: '2026-12-31'});
});

test('history: the command line writes the bundle at a given time and refuses bad arguments', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'milepost-history-'));
  try {
    const cutoff = '2026-03-15T12:00:00-04:00', script = path.join(root, 'scripts/build-history.cjs');
    const ok = spawnSync(process.execPath, [script, '--at', 'maya', cutoff, out], {encoding: 'utf8'});
    assert.equal(ok.status, 0, ok.stderr);
    const files = h.historyAt('maya', cutoff).files;
    for (const f of h.FILES) assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')), files[f]);
    assert.equal(spawnSync(process.execPath, [script, '--at', 'nobody', cutoff, out], {encoding: 'utf8'}).status, 2);
  } finally { fs.rmSync(out, {recursive: true, force: true}); }
});
