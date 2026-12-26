'use strict';
// The 2025-26 history in data/history-2025-2026/: generated without drift; loadable at any time in the window with
// only what existed by then; a history the centre's rules allow and the students could attend; consistent with
// the 2027 fixtures, which it leaves unchanged; and counted as coverage.json reports.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawnSync} = require('node:child_process');
const {fixture} = require('./harness.cjs');
const {ms, local, weekStart} = require('../src/time.cjs');
const r = require('../src/rules.cjs');
const h = require('../scripts/build-history.cjs');
const fixtures = require('../scripts/build-fixtures.cjs');
const centre = require('../data/history-2025-2026/centre.json');
const centre2027 = require('../fixtures/centre.json');
const coverage = require('../data/history-2025-2026/coverage.json');
const {CUTOFF, laterChanges} = require('./history-later.cjs');

const root = path.resolve(__dirname, '..');
const TZ = h.TZ;
const dayOf = iso => local(iso, TZ).date;
const minutesOf = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const committed = id => Object.fromEntries(h.FILES.map(f => [f, require(path.join(root, 'data/history-2025-2026/students', id, f))]));
const fixture2027 = id => Object.fromEntries(fixtures.FILES.map(f => [f, require(path.join(root, 'fixtures/students', id, f))]));
const READS = ['tutorwell.services.list', 'tutorwell.tutors.list', 'tutorwell.slots.list', 'tutorwell.appointments.list', 'tutorwell.reports.list', 'tutorwell.profile.get'];
const monthEnds = () => {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(fixtures.at(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10), '23:59', TZ));
  return out;
};
const timesOf = data => [...data.settings.map(s => s.at), ...data.appointments.flatMap(a => [a.booked_at, a.cancelled_at, a.outcome && a.outcome.recorded_at]),
  ...data.slots.map(s => s.withdrawn_at), ...data.reports.map(p => p.posted_at), ...data.followups.map(f => f.done_at)].filter(Boolean);
const justBefore = iso => new Date(ms(iso) - 60000).toISOString();

test('history: the generator reproduces every committed bundle and coverage.json byte for byte', () => {
  assert.deepEqual(h.run({check: true}), []);
  assert.deepEqual(h.STUDENTS, ['daniel', 'maya']);
  assert.equal(h.WINDOW_END, '2026-12-31T23:59:00-05:00');
});

test('history: the 2025-26 centre has the 2027 tutors, timetables and writing skills, and 46 earlier math skills', () => {
  const math = centre.skills.filter(k => k.service_id === 'math'), writing = centre.skills.filter(k => k.service_id === 'writing');
  assert.equal(math.length, 46);
  assert.ok(math.every(k => /^(pre-(2|3|4|5|6|7|8|9|10)|qr-(6|7|8))-\d+$/.test(k.id)), 'Math skills are the earlier courses\' skills');
  assert.equal(new Set(centre.skills.map(k => k.title)).size, centre.skills.length);
  assert.deepEqual(writing, centre2027.skills.filter(k => k.service_id === 'writing'));
  assert.deepEqual(centre.services, centre2027.services);
  for (const t of centre.tutors) {
    const t27 = centre2027.tutors.find(x => x.id === t.id);
    assert.deepEqual([t.person_id, t.name, t.service_id, t.modes, t.timetable], [t27.person_id, t27.name, t27.service_id, t27.modes, t27.timetable], 'Same tutor and timetable: ' + t.id);
    assert.ok(t.skill_ids.every(k => centre.skills.find(x => x.id === k)?.service_id === t.service_id));
    assert.ok(t.summer_timetable.every(e => t.timetable.some(x => x.weekday === e.weekday && x.time === e.time && x.mode === e.mode)), 'Summer hours are some of the term hours');
  }
  assert.deepEqual(centre.settings.map(s => s.at), [...centre.settings.map(s => s.at)].sort());
  assert.equal(centre.skill_source.commit.length, 40);
});

for (const id of h.STUDENTS) {
  test(`history (${id}): every month end loads with only what existed by then; nothing grows backwards`, () => {
    let before = null;
    for (const cutoff of [h.timeline(id).accountAt, ...monthEnds()]) {
      const data = h.historyAt(id, cutoff).files['seed.json'];
      assert.ok(timesOf(data).every(t => ms(t) <= ms(cutoff)), 'Nothing dated after the cutoff ' + cutoff);
      const used = new Set(data.appointments.map(a => a.slot_id)), tutors = new Map(centre.tutors.map(x => [x.id, x]));
      for (const s of data.slots.filter(x => !used.has(x.id))) {
        const l = local(s.start, TZ), season = h.season(l.date), tutor = tutors.get(s.tutor_id);
        const table = season === 'term' ? tutor.timetable : season === 'summer' ? tutor.summer_timetable : [];
        assert.ok(table.some(e => e.weekday === l.weekday && minutesOf(e.time) === l.minutes && e.mode === s.mode), 'An open slot is in that day\'s timetable: ' + s.id);
        assert.ok(l.date >= dayOf(cutoff) && Date.parse(l.date) <= Date.parse(dayOf(cutoff)) + 13 * 86400000, 'Open slots cover the next two weeks: ' + s.id);
      }
      const counts = ['settings', 'appointments', 'reports', 'followups'].map(k => data[k].length);
      if (before) assert.ok(counts.every((n, i) => n >= before[i]), 'Counts only grow: ' + cutoff);
      before = counts;
    }
    assert.deepEqual(h.historyAt(id, h.WINDOW_END).files, committed(id));
    assert.throws(() => h.historyAt(id, '2025-01-01T12:00:00-05:00'), /cutoff must lie between/);
    assert.throws(() => h.historyAt(id, '2027-01-01T00:00:00-05:00'), /cutoff must lie between/);
  });

  test(`history (${id}): each record appears at the minute it comes to exist, not a minute before`, () => {
    const t = h.timeline(id), seedAt = cutoff => h.historyAt(id, cutoff).files['seed.json'];
    for (const a of t.appointments) {
      assert.ok(!seedAt(justBefore(a.booked_at)).appointments.some(x => x.id === a.id) && seedAt(a.booked_at).appointments.some(x => x.id === a.id), 'A booking shows once made: ' + a.id);
      if (a.cancelled_at) {
        assert.equal(seedAt(justBefore(a.cancelled_at)).appointments.find(x => x.id === a.id).status, 'booked', 'Booked until cancelled: ' + a.id);
        assert.equal(seedAt(a.cancelled_at).appointments.find(x => x.id === a.id).status, a.status);
      }
      if (a.outcome) {
        assert.equal(seedAt(justBefore(a.outcome.recorded_at)).appointments.find(x => x.id === a.id).outcome, null, 'No outcome before it is recorded: ' + a.id);
        assert.deepEqual(seedAt(a.outcome.recorded_at).appointments.find(x => x.id === a.id).outcome, a.outcome);
      }
    }
    for (const p of t.reports) assert.ok(!seedAt(justBefore(p.posted_at)).reports.some(x => x.id === p.id) && seedAt(p.posted_at).reports.some(x => x.id === p.id), 'A report shows once posted: ' + p.id);
    for (const f of t.followups.filter(x => x.done_at)) {
      assert.equal(seedAt(justBefore(f.done_at)).followups.find(x => x.id === f.id).status, 'open', 'Open until done: ' + f.id);
      assert.equal(seedAt(f.done_at).followups.find(x => x.id === f.id).status, 'done');
    }
    for (const s of t.settings.slice(1)) assert.ok(!seedAt(justBefore(s.at)).settings.some(x => x.id === s.id) && seedAt(s.at).settings.some(x => x.id === s.id), 'Settings show from their time: ' + s.id);
    for (const s of t.slots.filter(x => x.withdrawn_at)) {
      assert.equal(seedAt(justBefore(s.withdrawn_at)).slots.find(x => x.id === s.id).withdrawn_at, null, 'Not withdrawn before the centre withdraws it: ' + s.id);
      assert.equal(seedAt(s.withdrawn_at).slots.find(x => x.id === s.id).withdrawn_at, s.withdrawn_at);
    }
  });

  test(`history (${id}): a bundle at a cutoff is the same whatever happens after it`, () => {
    const t = h.timeline(id), other = laterChanges(t);
    assert.deepEqual(h.historyFrom(other, CUTOFF), h.historyFrom(t, CUTOFF));
    assert.notDeepEqual(h.historyFrom(other, h.WINDOW_END).files['seed.json'], h.historyFrom(t, h.WINDOW_END).files['seed.json'], 'The changes do show after them');
    const reads = tl => {
      const b = h.historyFrom(tl, CUTOFF).files, f = fixture({seed: b['seed.json'], now: CUTOFF, binding: b['binding.json']});
      return READS.map(name => f.call(name));
    };
    assert.deepEqual(reads(other), reads(t));
  });

  test(`history (${id}): every booking is one the centre's rules allowed and the student could attend`, () => {
    const t = h.timeline(id), data = committed(id)['seed.json'], tutors = new Map(centre.tutors.map(x => [x.id, x]));
    const slotOf = a => data.slots.find(s => s.id === a.slot_id);
    for (const a of data.appointments) {
      const s = slotOf(a), tutor = tutors.get(s.tutor_id), l = local(s.start, TZ), when = ms(a.booked_at);
      const season = h.season(l.date), table = season === 'term' ? tutor.timetable : tutor.summer_timetable;
      assert.ok(season && table.some(e => e.weekday === l.weekday && minutesOf(e.time) === l.minutes && e.mode === s.mode), 'In the centre timetable then: ' + a.id);
      assert.ok(a.intake.skill_ids.every(k => tutor.skill_ids.includes(k)), 'The tutor covers the intake: ' + a.id);
      const hours = t.profile.attends.filter(x => x.from <= l.date).pop().hours.find(x => x.day === l.weekday);
      assert.ok(hours && l.minutes >= minutesOf(hours.from) && l.minutes + s.minutes <= minutesOf(hours.to), 'The student could attend: ' + a.id);
      assert.equal(tutor.service_id === 'writing', a.intake.draft_ref !== null, 'Writing intakes bring a draft: ' + a.id);
      const week = weekStart(s.start, TZ), cap = r.settingsAt(data, a.booked_at).weekly_cap;
      const others = data.appointments.filter(b => b !== a && ms(b.booked_at) < when && (b.cancelled_at === null || ms(b.cancelled_at) > when) && weekStart(slotOf(b).start, TZ) === week);
      assert.ok(others.length < cap, 'Within the weekly cap when booked: ' + a.id);
      assert.ok(!r.suspensions(data).some(x => ms(x.from) <= when && when < x.until), 'Not booked while suspended: ' + a.id);
    }
    for (const p of data.reports) {
      const tutor = tutors.get(slotOf(data.appointments.find(a => a.id === p.appointment_id)).tutor_id);
      assert.ok(p.covered_skill_ids.every(k => tutor.skill_ids.includes(k)), 'The report covers what the tutor teaches: ' + p.id);
    }
    assert.ok(data.followups.every(f => f.done_by === null || f.done_by === 'student'), 'Only the student marks follow-ups done');
    assert.ok(r.incidents(data).every(i => ms(i.dated_at) < ms('2026-11-25T00:00:00-05:00')), 'No incident close enough to count in 2027');
    const expected = id === 'daniel' ? [['apt-2025-013', 'apt-2025-014']] : [];
    assert.deepEqual(r.suspensions(data).map(s => s.counted), expected, 'Daniel is suspended once in November 2025; Maya never');
    assert.deepEqual(data.accommodations, fixtures.profiles().find(p => p.id === id).accommodations);
  });

  test(`history (${id}): added to the 2027 fixture, it loads at the fixture's time and the Agent's 2027 reads are unchanged`, () => {
    const plain = fixture2027(id), merged = h.withHistory(plain, id), now = h.timeline(id).fx.now;
    const a = fixture({seed: plain['seed.json'], now, binding: plain['binding.json']});
    const b = fixture({seed: merged.files['seed.json'], now, binding: merged.files['binding.json']});
    for (const name of ['tutorwell.profile.get', 'tutorwell.slots.list', 'tutorwell.tutors.list']) assert.deepEqual(b.call(name), a.call(name), name);
    const ids = new Set(plain['seed.json'].appointments.map(x => x.id)), reps = new Set(plain['seed.json'].reports.map(x => x.id));
    assert.deepEqual(b.call('tutorwell.appointments.list').appointments.filter(x => ids.has(x.id)), a.call('tutorwell.appointments.list').appointments);
    assert.deepEqual(b.call('tutorwell.reports.list').reports.filter(x => reps.has(x.id)), a.call('tutorwell.reports.list').reports);
    assert.equal(merged.files['dataset.json'].expected_counts.records, merged.files['binding.json'].objects.tutorwell.length);
  });
}

test('history: coverage.json reproduces from an independent count of the committed bundles', () => {
  const union = new Set();
  for (const id of h.STUDENTS) {
    const data = committed(id)['seed.json'], slotOf = a => data.slots.find(s => s.id === a.slot_id);
    const dates = new Set([...data.appointments.map(a => dayOf(a.booked_at)), ...data.appointments.filter(a => a.cancelled_at).map(a => dayOf(a.cancelled_at)),
      ...data.appointments.filter(a => a.outcome?.outcome === 'completed').map(a => dayOf(slotOf(a).start)), ...data.appointments.filter(a => a.outcome?.outcome === 'no_show').map(a => dayOf(a.outcome.recorded_at)),
      ...data.reports.map(p => dayOf(p.posted_at)), ...data.followups.filter(f => f.done_at).map(f => dayOf(f.done_at)), ...data.settings.map(s => dayOf(s.at))]);
    const s = coverage.students[id];
    assert.equal(s.activity_dates, dates.size);
    assert.deepEqual([s.earliest, s.latest], [[...dates].sort()[0], [...dates].sort().pop()]);
    assert.equal(Object.keys(s.by_month).length, 24);
    for (const d of dates) union.add(d);
  }
  assert.equal(coverage.union.activity_dates, union.size);
  assert.deepEqual(coverage.union.months_without_activity, [], 'Every month has activity');
  const readme = fs.readFileSync(path.join(root, 'data/history-2025-2026/README.md'), 'utf8');
  const [d, m] = h.STUDENTS.map(id => coverage.students[id].activity_dates);
  assert.ok(readme.includes(`Daniel has activity on ${d} dates and Maya on ${m}; ${coverage.union.activity_dates} dates have activity by either student, ${coverage.union.both_students} by both.`),
    'The README states the counts of coverage.json');
});

test('history: the command line writes the bundle at a given time and refuses bad arguments', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tutorwell-history-'));
  try {
    const cutoff = '2026-03-15T12:00:00-04:00', script = path.join(root, 'scripts/build-history.cjs');
    const ok = spawnSync(process.execPath, [script, '--at', 'maya', cutoff, out], {encoding: 'utf8'});
    assert.equal(ok.status, 0, ok.stderr);
    const files = h.historyAt('maya', cutoff).files;
    for (const f of h.FILES) assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')), files[f]);
    assert.equal(spawnSync(process.execPath, [script, '--at', 'nobody', cutoff, out], {encoding: 'utf8'}).status, 2);
  } finally { fs.rmSync(out, {recursive: true, force: true}); }
});
