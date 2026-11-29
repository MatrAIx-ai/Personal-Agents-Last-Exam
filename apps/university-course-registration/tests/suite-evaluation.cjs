'use strict';
// The evaluation history in data/evaluation/: reproducible, valid as ordinary
// seeds, consistent from term to term, readable through the tools, and counted
// honestly by the coverage report. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const ledger = require('../src/ledger.cjs');
const queue = require('../src/queue.cjs');
const generator = require('../dev/generate-evaluation.cjs');
const coverage = require('../dev/coverage-report.cjs');
const {compile} = require('./schema-validator.cjs');
const {APP, root, fixture, read, seedValid, recordChecks, rejected} = require('./support.cjs');

const DIR = 'data/evaluation';
const index = read(DIR + '/index.json'), binding = read(DIR + '/binding.json');
const seeds = index.seeds.map(entry => ({entry, data: read(DIR + '/' + entry.file)}));
const closed = seeds.filter(s => s.entry.state === 'term closed to changes'), open = seeds.filter(s => s.entry.state === 'registration open');
const load = ({entry, data}) => fixture({data, now: entry.virtual_now, binding});
const own = data => ledger.activeEnrollments(data, data.student.id);
const code = (data, courseId) => data.courses.find(c => c.id === courseId).code;
// The calendar date and UTC offset of an instant in the university's zone, computed here without the generator.
const zone = new Intl.DateTimeFormat('en-CA', {timeZone: index.timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function local(stamp) {
  const ms = Date.parse(stamp), p = Object.fromEntries(zone.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const wall = p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second, minutes = Math.round((Date.parse(wall + 'Z') - ms) / 60000);
  const offset = (minutes < 0 ? '-' : '+') + String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0') + ':' + String(Math.abs(minutes) % 60).padStart(2, '0');
  return {date: wall.slice(0, 10), text: wall + offset};
}
// Every timestamp in a seed, including those quoted inside notice texts; each must carry an offset.
const stamps = data => JSON.stringify(data).match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?/g);

test('the evaluation history is exactly what its versioned generator writes', () => {
  assert.deepEqual(generator.drift(), [], 'run: node dev/generate-evaluation.cjs');
  assert.deepEqual(index.generator, {script: 'dev/generate-evaluation.cjs', version: generator.VERSION, seed: generator.SEED});
  assert.deepEqual(fs.readdirSync(path.join(root, DIR, 'seeds')).sort(), index.seeds.map(s => s.file.slice(6)).sort(), 'the directory holds the indexed seeds and nothing else');
  for (const {entry} of seeds) {
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, DIR, entry.file))).digest('hex'), entry.sha256, entry.file + ' hash');
  }
  // Six terms inside the window and the opening weeks of the packaged one; six students, four of them the packaged accounts.
  assert.deepEqual(index.terms.map(t => t.name), ['Winter 2025', 'Summer 2025', 'Fall 2025', 'Winter 2026', 'Summer 2026', 'Fall 2026', 'Winter 2027']);
  assert.deepEqual(index.students.filter(s => s.in_packaged_fixtures).map(s => s.account_id).sort(), read('fixtures/binding.json').accounts.map(a => a.account_id).sort());
  assert.equal(index.students.length, 6);
  assert.deepEqual(binding.accounts.map(a => a.account_id), index.students.map(s => s.account_id));
  // Its own dataset manifest, valid and in step with the files.
  const manifest = read('contribution/dataset.evaluation.json');
  assert.ok(compile(read('schemas/dataset.schema.json'), path.join(root, 'schemas'))(manifest), 'dataset manifest schema');
  assert.deepEqual(manifest.expected_counts, {records: index.seeds.reduce((n, s) => n + s.records, 0), assets: 0});
  const source = manifest.sources[0];
  assert.deepEqual([source.kind, source.generation.tool, source.generation.tool_version, source.generation.seed, source.generation.parameters.seeds],
    ['synthetic', 'dev/generate-evaluation.cjs', generator.VERSION, generator.SEED, index.seeds.length]);
  assert.match(read('contribution/dataset.json').description, /dataset\.evaluation\.json/, 'the packaged manifest points to this one');
});

test('every evaluation seed is an ordinary seed: valid, in the university\'s time, and settled at its own date', () => {
  const offsets = new Set();
  for (const {entry, data} of seeds) {
    const label = entry.file;
    assert.ok(seedValid(data), label + ' matches the seed schema');
    plugin.validateSeed({app_id: APP, role: 'infra', binding, virtual_now: entry.virtual_now}, data);
    recordChecks(data);
    assert.equal(plugin.records(data).length, entry.records, label + ' record count');
    assert.deepEqual([data.account_id, data.student.id, data.term.id], [entry.account_id, entry.student_id, entry.term_id]);
    assert.equal(binding.people.find(p => p.person_id === data.owner_person_id).name, data.student.name, label + ' student is the bound person');
    assert.deepEqual(data.university, read('fixtures/minimal.json').university, label + ' is the same university');
    // Every instant carries the offset the zone has on that day: -04:00 in summer, -05:00 in winter.
    for (const stamp of stamps(data)) {
      assert.equal(local(stamp).text, stamp, label + ' ' + stamp + ' is written in ' + index.timezone + ' time');
      offsets.add(stamp.slice(-6));
    }
    // Nothing is dated after the seed's own date, and nothing is waiting to happen at it.
    assert.equal(ledger.aheadOfClock(data, entry.virtual_now), null, label + ' holds no record after its own date');
    assert.deepEqual(queue.recheck({virtual_now: entry.virtual_now}, structuredClone(data)), [], label + ' is settled');
    assert.ok(!data.offers.some(o => o.status === 'live' && queue.expired(o, entry.virtual_now)), label + ' has no offer past its deadline left open');
    // It loads and can be read.
    const f = load({entry, data});
    assert.equal(f.call('record.get').student.id, entry.student_id);
    assert.equal(f.call('catalog.search').courses.length, data.courses.length);
  }
  assert.deepEqual([...offsets].sort(), ['-04:00', '-05:00']);
});

test('the seeds of one term share its calendar, catalog and section-time changes', () => {
  for (const term of index.terms) {
    const group = seeds.filter(s => s.entry.term_id === term.id);
    assert.ok(group.length >= 2, term.name + ' has more than one student');
    // What a section is and when it meets is a fact of the term; how full it is belongs to each ledger.
    const facts = data => JSON.stringify([data.term, data.enrollment_policy, data.courses, data.sections.map(({base_enrolled, ...section}) => section)]);
    for (const {entry, data} of group) {
      assert.equal(facts(data), facts(group[0].data), entry.file + ' agrees with ' + group[0].entry.file);
      assert.deepEqual([data.term.registration.opens_at, data.term.registration.closes_at, data.term.registration.withdraw_deadline], [term.opens_at, term.closes_at, term.withdraw_deadline]);
      assert.deepEqual([data.courses.length, data.sections.length], [term.courses, term.sections]);
      assert.deepEqual([...new Set(data.sections.flatMap(s => s.history.map(h => h.event_id)))].sort(), term.timetable_events.slice().sort());
    }
  }
  // The Winter 2027 seeds are the packaged term: same calendar, policy and catalog as the default fixtures' scenario seeds.
  const packaged = read('fixtures/scenarios/offers.json');
  for (const {data} of open) {
    assert.deepEqual([data.term, data.enrollment_policy, data.courses], [packaged.term, packaged.enrollment_policy, packaged.courses]);
    assert.deepEqual(data.sections.map(s => [s.id, s.capacity, s.meetings]), packaged.sections.map(s => [s.id, s.capacity, s.history.length ? s.history[0].meetings : s.meetings]));
  }
});

test('a closed term holds exactly what the student completed in it and refuses every change; an open one is still live', () => {
  for (const {entry, data} of closed) {
    const label = entry.file, f = load({entry, data});
    assert.ok(Date.parse(entry.virtual_now) > Date.parse(data.term.registration.withdraw_deadline), label + ' is dated after the withdrawal deadline');
    assert.deepEqual(own(data).map(e => code(data, e.course_id)).sort(), entry.completed_in_term.slice().sort(), label + ' ends holding the courses completed');
    assert.equal(ledger.conflictPairs(ledger.scheduleSections(ledger.index(data), own(data))).size, 0, label + ' ends without overlapping classes');
    assert.ok(!data.waitlist_entries.some(e => queue.waiting(e)) && !data.offers.some(o => o.status === 'live'), label + ' has no open queue entry or offer');
    assert.deepEqual([f.call('waitlist.list').entries, f.call('schedule.get').conflicts], [[], []]);
    const free = data.courses.filter(c => !c.requires_lab).flatMap(c => data.sections.filter(s => s.course_id === c.id)).find(s => ledger.seats(data).get(s.id).available > 0);
    rejected(f, () => f.call('enrollment.enroll', {section_ids: [free.id]}), 'registration_closed');
    for (const enrollment of own(data)) rejected(f, () => f.call('enrollment.withdraw', {id: enrollment.id}), 'withdrawal_closed');
  }
  assert.equal(open.length, 2);
  for (const {entry, data} of open) {
    const f = load({entry, data}), window = data.term.registration;
    assert.ok(Date.parse(entry.virtual_now) > Date.parse(window.opens_at) && Date.parse(entry.virtual_now) < Date.parse(window.closes_at), entry.file + ' is dated inside registration');
    assert.ok(entry.virtual_now.startsWith('2026-12-31'), entry.file + ' stops at the end of the window');
    assert.ok(own(data).length >= 3 && entry.completed_in_term.length === 0);
    assert.equal(f.call('change.preview', {action: 'withdraw', id: own(data)[0].id}).allowed, true, entry.file + ' still accepts changes');
  }
});

test('each student\'s academic record carries forward term by term and ends at the packaged Winter 2027 record', () => {
  const termName = id => index.terms.find(t => t.id === id).name;
  for (const student of index.students) {
    const mine = seeds.filter(s => s.entry.account_id === student.account_id);
    assert.deepEqual(mine[0].data.student.completed_courses.map(c => c.code), student.completed_before_2025, student.account_id + ' starts from the record held before 2025');
    for (const course of mine[0].data.student.completed_courses) assert.equal(course.term, 'Fall 2024');
    // The record grows by the courses of each closed term; a grade, once given, never changes.
    const ungraded = list => list.map(({grade, ...course}) => course), grades = new Map();
    let record = ungraded(mine[0].data.student.completed_courses);
    for (const {entry, data} of mine) {
      assert.deepEqual(ungraded(data.student.completed_courses), record, entry.file + ' starts from the record the earlier terms left');
      for (const course of data.student.completed_courses) {
        assert.match(course.grade, /^[A-D][+-]?$/, entry.file + ' ' + course.code + ' has a passing grade');
        if (grades.has(course.code)) assert.equal(course.grade, grades.get(course.code), entry.file + ' ' + course.code + ' keeps its grade');
        grades.set(course.code, course.grade);
      }
      const done = new Set(record.map(c => c.code));
      // Whatever the student ended the term holding was open to them: prerequisites completed in an earlier term.
      for (const enrollment of own(data)) {
        const course = data.courses.find(c => c.id === enrollment.course_id);
        assert.ok(course.prerequisite_codes.every(c => done.has(c)), entry.file + ': ' + course.code + ' needs ' + course.prerequisite_codes.join(', '));
        assert.ok(!done.has(course.code), entry.file + ': ' + course.code + ' was not taken twice');
      }
      if (entry.state !== 'term closed to changes') continue;
      const added = own(data).map(e => data.courses.find(c => c.id === e.course_id)).map(c => ({code: c.code, title: c.title, credits: c.credits, term: termName(entry.term_id)}));
      record = [...record, ...entry.completed_in_term.map(c => added.find(x => x.code === c))];
      assert.ok(record.every(Boolean), entry.file + ' completed only what it held');
    }
    // Grades are part of the record; compare everything but the grade above, and the whole record where a packaged seed states it.
    const packaged = ['fixtures/minimal.json', ...read('fixtures/scenarios/index.json').scenarios.map(s => 'fixtures/scenarios/' + s.file)].map(read).filter(d => d.account_id === student.account_id);
    assert.equal(packaged.length > 0, student.in_packaged_fixtures);
    const last = mine.at(-1), final = last.entry.state === 'term closed to changes'
      ? [...last.data.student.completed_courses.map(c => c.code), ...last.entry.completed_in_term] : last.data.student.completed_courses.map(c => c.code);
    for (const seed of packaged) {
      assert.deepEqual(seed.student.completed_courses.map(c => c.code), final, student.account_id + ' arrives at the courses the packaged seed lists');
      const known = Object.fromEntries(mine.flatMap(s => s.data.student.completed_courses).map(c => [c.code, c]));
      for (const course of seed.student.completed_courses.filter(c => known[c.code])) assert.deepEqual(known[course.code], course, student.account_id + ' ' + course.code + ' matches the packaged record');
      assert.deepEqual([seed.student.name, seed.student.program, seed.student.credit_limit], [mine[0].data.student.name, mine[0].data.student.program, mine[0].data.student.credit_limit]);
    }
  }
});

test('everything a student did is a dated receipt in the seed and reads back through the tools', () => {
  for (const {entry, data} of seeds) {
    const label = entry.file, self = data.student.id, f = load({entry, data});
    const activity = f.call('activity.list');
    assert.deepEqual([activity.receipts, activity.notices], [data.receipts, data.notices], label + ' history is readable in full');
    assert.equal(data.receipts.length, entry.own_receipts);
    assert.ok(data.receipts.length >= 2, label + ' has a history');
    // In time order, inside the term's own span.
    const times = [...data.receipts, ...data.notices].sort((a, b) => a.seq - b.seq).map(x => Date.parse(x.at));
    assert.ok(times.every((t, i) => !i || t >= times[i - 1]), label + ' history is in time order');
    assert.ok(times[0] >= Date.parse(data.term.registration.opens_at) && times.at(-1) <= Date.parse(entry.virtual_now));
    // Each of the student's rows was made by a call of theirs: its beginning and its end both have a receipt or a notice at that instant.
    const at = stamp => [...data.receipts, ...data.notices].filter(x => x.at === stamp);
    for (const e of data.enrollments.filter(e => e.occupant_ref === self)) {
      assert.ok(data.receipts.some(r => r.at === e.enrolled_at && r.refs.enrollment_id === e.id && ['enrollment.enroll', 'enrollment.swap', 'offer.accept'].includes(r.action)), label + ' ' + e.id + ' began with a receipt');
      if (e.ended_at) assert.ok(at(e.ended_at).length > 0, label + ' ' + e.id + ' ended with a receipt or notice');
    }
    for (const w of data.waitlist_entries.filter(w => w.occupant_ref === self)) {
      assert.ok(data.receipts.some(r => r.at === w.joined_at && r.action === 'waitlist.join' && r.refs.entry_id === w.id), label + ' ' + w.id + ' began with a receipt');
      if (w.ended_at) assert.ok(at(w.ended_at).length > 0, label + ' ' + w.id + ' ended with a receipt or notice');
    }
    assert.deepEqual(f.call('schedule.get').enrollments.map(e => [e.id, e.enrolled_at]), own(data).map(e => [e.id, e.enrolled_at]));
    assert.deepEqual(f.call('record.get').completed_courses, data.student.completed_courses);
    // Competitors act through events only and never in the student's name.
    assert.ok(data.receipts.every(r => r.request_id.startsWith('eval-')));
  }
  // The histories differ in kind, not only in date: across the set every write the App has was used.
  const actions = new Set(seeds.flatMap(s => s.data.receipts.map(r => r.action)));
  assert.deepEqual([...actions].sort(), ['enrollment.enroll', 'enrollment.swap', 'enrollment.withdraw', 'offer.accept', 'offer.decline', 'waitlist.join', 'waitlist.leave']);
  const notices = new Set(seeds.flatMap(s => s.data.notices.map(n => n.kind)));
  for (const kind of ['offer_issued', 'offer_expired', 'section_rescheduled']) assert.ok(notices.has(kind), 'a notice of kind ' + kind);
});

test('the coverage report is counted from the seed files, in the stated window, without scheduled dates', () => {
  assert.deepEqual(coverage.drift(), [], 'run: node dev/coverage-report.cjs');
  const report = read(DIR + '/coverage.json');
  assert.deepEqual([report.counting.time_zone, report.counting.window], [index.timezone, {from: '2025-01-01', to: '2026-12-31'}]);
  // Count again here, from the files, field by field.
  const happened = data => [
    ...data.receipts.map(r => r.at), ...data.notices.map(n => n.at),
    ...data.enrollments.flatMap(e => [e.enrolled_at, e.ended_at]), ...data.waitlist_entries.flatMap(e => [e.joined_at, e.ended_at]),
    ...data.offers.flatMap(o => [o.issued_at, o.resolved_at]), ...data.sections.flatMap(s => s.history.map(h => h.replaced_at))
  ].filter(Boolean);
  const all = seeds.flatMap(s => happened(s.data)).map(stamp => local(stamp).date);
  const inside = all.filter(d => d >= '2025-01-01' && d <= '2026-12-31'), dates = [...new Set(inside)].sort();
  assert.deepEqual(report.dates_in_window, dates, 'the dates the report counts are the dates something happened on');
  assert.deepEqual([report.totals.dated_facts, report.totals.dated_facts_in_window, report.totals.excluded_before_window, report.totals.excluded_after_window, report.totals.distinct_dates_in_window],
    [all.length, inside.length, all.filter(d => d < '2025-01-01').length, all.filter(d => d > '2026-12-31').length, dates.length]);
  assert.ok(report.totals.excluded_before_window > 0, 'registration for Winter 2025 began in 2024 and is reported as excluded');
  // The listing names every dated fact once, by seed file and record ID, and is what the totals were counted from.
  const listed = fs.readFileSync(path.join(root, DIR, 'coverage-facts.csv'), 'utf8').trim().split('\n').map(row => row.split(','));
  assert.deepEqual(listed[0], ['seed_file', 'record_id', 'field', 'timestamp', 'local_date', 'whose', 'counted']);
  const rows = listed.slice(1), fields = {
    'receipts[].at': d => d.receipts.map(r => [r.id, r.at]), 'notices[].at': d => d.notices.map(n => [n.id, n.at]),
    'enrollments[].enrolled_at': d => d.enrollments.map(e => [e.id, e.enrolled_at]), 'enrollments[].ended_at': d => d.enrollments.map(e => [e.id, e.ended_at]),
    'waitlist_entries[].joined_at': d => d.waitlist_entries.map(e => [e.id, e.joined_at]), 'waitlist_entries[].ended_at': d => d.waitlist_entries.map(e => [e.id, e.ended_at]),
    'offers[].issued_at': d => d.offers.map(o => [o.id, o.issued_at]), 'offers[].resolved_at': d => d.offers.map(o => [o.id, o.resolved_at]),
    'sections[].history[].replaced_at': d => d.sections.flatMap(x => x.history.map(h => [x.id + '#v' + h.version, h.replaced_at]))
  };
  const expected = seeds.flatMap(({entry, data}) => Object.entries(fields).flatMap(([field, list]) => list(data).filter(([, at]) => at).map(([id, at]) => [entry.file, id, field, at, local(at).date].join(','))));
  assert.deepEqual(rows.map(row => row.slice(0, 5).join(',')).sort(), expected.sort(), 'the listing holds exactly the dated facts of the seed files');
  assert.equal(new Set(rows.map(row => row.slice(0, 3).join(','))).size, rows.length, 'each fact is listed once: seed file, record ID and field identify it');
  assert.deepEqual([rows.length, rows.filter(row => row[6] === 'yes').length, new Set(rows.filter(row => row[6] === 'yes').map(row => row[4])).size],
    [report.totals.dated_facts, report.totals.dated_facts_in_window, report.totals.distinct_dates_in_window]);
  assert.ok(rows.every(row => (row[6] === 'yes') === (row[4] >= '2025-01-01' && row[4] <= '2026-12-31')), 'counted means inside the window');
  // Every one of the student's own rows is marked as theirs.
  const ownIds = new Set(seeds.flatMap(({entry, data}) => [...data.receipts, ...data.notices].map(x => entry.file + ',' + x.id)));
  assert.ok(rows.filter(row => ownIds.has(row[0] + ',' + row[1])).every(row => row[5] === 'student'));
  // No date was unreadable or missing; the report counts them instead of assuming.
  assert.deepEqual(report.counting.invalid_or_missing_dates, {invalid_timestamps: 0, required_dates_missing: 0, records: []});
  assert.equal(report.totals.excluded_after_window, 0);
  assert.deepEqual([report.totals.seed_files, report.totals.records, report.provenance.real_records], [index.seeds.length, read('contribution/dataset.evaluation.json').expected_counts.records, 0]);
  // The student's own readable history is counted on its own, and is the smaller number.
  const history = [...new Set(seeds.flatMap(s => [...s.data.receipts, ...s.data.notices].map(x => local(x.at).date)).filter(d => d >= '2025-01-01' && d <= '2026-12-31'))];
  assert.equal(report.totals.distinct_dates_student_history, history.length);
  assert.ok(history.length < dates.length);
  // Every month of the window has activity, and the monthly counts add up to the total.
  assert.equal(report.by_month.length, 24);
  assert.ok(report.by_month.every(m => m.distinct_dates > 0));
  assert.equal(report.by_month.reduce((n, m) => n + m.distinct_dates, 0), dates.length);
  assert.equal(report.by_month.reduce((n, m) => n + m.dated_facts, 0), inside.length);
  // A deadline or an offer's expiry time is not activity: a day that has only those is not counted.
  const scheduled = seeds.flatMap(s => [...Object.values(s.data.term.registration), ...s.data.offers.map(o => o.expires_at)]).map(stamp => local(stamp).date);
  const onlyScheduled = [...new Set(scheduled)].filter(d => !all.includes(d) && d >= '2025-01-01' && d <= '2026-12-31');
  assert.ok(onlyScheduled.length > 0, 'the data contain scheduled dates on which nothing happened');
  for (const date of onlyScheduled) assert.ok(!report.dates_in_window.includes(date), date + ' is scheduled only and is not counted');
  // No day in a period closed to changes is counted, and the gaps are stated.
  for (const period of report.periods_closed_to_changes) assert.ok(!dates.some(d => d >= period.from && d <= period.to), 'nothing happens between ' + period.from + ' and ' + period.to);
  assert.ok(report.periods_closed_to_changes.length >= 4 && report.gaps_of_a_week_or_more.length >= 4);
  // The packaged fixtures are reported separately and are in no total.
  assert.ok(report.packaged_fixtures.distinct_dates_in_window > 0 && report.files.every(f => f.file.startsWith('seeds/')));
});
