#!/usr/bin/env node
'use strict';
// Date coverage of the evaluation history in data/evaluation/, counted from the
// seed files themselves.
//
//   node dev/coverage-report.cjs          write data/evaluation/coverage.json, coverage.md and coverage-facts.csv
//   node dev/coverage-report.cjs --check  compare only; exit 1 on drift
//
// What is counted: a date on which something happened in a ledger. The
// authoritative field of each source is listed in SOURCES below. Every
// timestamp is converted to a calendar date in the university's time zone
// before dates are counted. Dates that only say when something is due or
// allowed (a registration window, a withdrawal deadline, the expiry time of a
// seat offer) are scheduled dates: they are reported separately and never
// counted as activity. Records outside the coverage window stay in the files
// and are reported as excluded. coverage-facts.csv lists every dated fact that
// was looked at, one line each, with its seed file and record ID.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const DIR = 'data/evaluation';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
const DAY = 86400000;

// source -> rows of [record id, timestamp, whose it is]. "own" is the account's
// student, whose rows the Agent can read; "other" is a synthetic competitor,
// present in the ledger and visible to the Agent only as section totals.
const SOURCES = {
  'receipts[].at': {reads: 'activity.list', what: 'a change the student committed', rows: d => d.receipts.map(r => [r.id, r.at, 'own'])},
  'notices[].at': {reads: 'activity.list', what: 'a notice to the student (seat offered, offer expired, section moved, swap cancelled)', rows: d => d.notices.map(n => [n.id, n.at, 'own'])},
  'enrollments[].enrolled_at': {reads: 'schedule.get for a current enrollment', what: 'an enrollment began', rows: d => d.enrollments.map(e => [e.id, e.enrolled_at, whose(d, e.occupant_ref)])},
  'enrollments[].ended_at': {reads: null, what: 'an enrollment ended (withdrawn or replaced by a swap)', rows: d => d.enrollments.filter(e => e.ended_at).map(e => [e.id, e.ended_at, whose(d, e.occupant_ref)])},
  'waitlist_entries[].joined_at': {reads: 'waitlist.list while waiting', what: 'a place in a queue was taken', rows: d => d.waitlist_entries.map(e => [e.id, e.joined_at, whose(d, e.occupant_ref)])},
  'waitlist_entries[].ended_at': {reads: null, what: 'a queue entry ended (fulfilled, left, declined, expired or cancelled)', rows: d => d.waitlist_entries.filter(e => e.ended_at).map(e => [e.id, e.ended_at, whose(d, e.occupant_ref)])},
  'offers[].issued_at': {reads: 'waitlist.list while open', what: 'a seat was offered', rows: d => d.offers.map(o => [o.id, o.issued_at, whose(d, d.waitlist_entries.find(e => e.id === o.entry_id).occupant_ref)])},
  'offers[].resolved_at': {reads: null, what: 'an offer was accepted, declined, expired or cancelled', rows: d => d.offers.filter(o => o.resolved_at).map(o => [o.id, o.resolved_at, whose(d, d.waitlist_entries.find(e => e.id === o.entry_id).occupant_ref)])},
  'sections[].history[].replaced_at': {reads: 'schedule.get (cause of a conflict) and the notice', what: 'a section\'s meeting times were changed', rows: d => d.sections.flatMap(s => s.history.map(h => [s.id + '#v' + h.version, h.replaced_at, 'timetable']))}
};
const SCHEDULED = {
  'term.registration.opens_at': d => [d.term.registration.opens_at],
  'term.registration.closes_at': d => [d.term.registration.closes_at],
  'term.registration.withdraw_deadline': d => [d.term.registration.withdraw_deadline],
  'courses[].registration_window': d => d.courses.flatMap(c => c.registration_window ? [c.registration_window.opens_at, c.registration_window.closes_at] : []),
  'offers[].expires_at': d => d.offers.map(o => o.expires_at)
};
function whose(data, occupant) { return occupant === data.student.id ? 'own' : 'other'; }

function build() {
  const index = read(DIR + '/index.json'), zone = index.timezone;
  const format = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'});
  // The calendar date of a timestamp in the zone, or null when it is not a timestamp.
  const localDate = stamp => {
    const ms = typeof stamp === 'string' ? Date.parse(stamp) : NaN;
    if (!Number.isFinite(ms)) return null;
    const p = Object.fromEntries(format.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    return p.year + '-' + p.month + '-' + p.day;
  };
  const inWindow = date => date >= WINDOW.from && date <= WINDOW.to;
  const facts = [], scheduled = [], files = [], unusable = [];
  for (const seed of index.seeds) {
    const file = DIR + '/' + seed.file, hash = sha256(file);
    if (hash !== seed.sha256) throw new Error(file + ' does not match the hash in index.json');
    const data = read(file);
    files.push({file: seed.file, term: seed.term, account_id: seed.account_id, sha256: hash, records: seed.records});
    for (const [source, spec] of Object.entries(SOURCES)) {
      for (const [id, stamp, who] of spec.rows(data)) {
        const date = localDate(stamp);
        // A date that is absent or cannot be read is reported and is not counted anywhere.
        if (date === null) unusable.push({file: seed.file, source, id, value: stamp === undefined ? null : stamp, problem: stamp == null ? 'missing' : 'invalid'});
        else facts.push({file: seed.file, term: seed.term, student: data.student.id, source, id, at: stamp, date, who});
      }
    }
    for (const [source, rows] of Object.entries(SCHEDULED)) for (const stamp of rows(data)) if (localDate(stamp)) scheduled.push({source, date: localDate(stamp), term: seed.term});
  }
  const counted = facts.filter(f => inWindow(f.date));
  const distinct = list => [...new Set(list.map(f => f.date))].sort();
  const readable = f => f.source === 'receipts[].at' || f.source === 'notices[].at';
  const all = distinct(counted);

  // every month of the window
  const months = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const key = y + '-' + String(m).padStart(2, '0'), rows = counted.filter(f => f.date.startsWith(key));
    months.push({month: key, dated_facts: rows.length, distinct_dates: distinct(rows).length,
      distinct_dates_student_history: distinct(rows.filter(readable)).length,
      facts_student: rows.filter(f => f.who === 'own').length, facts_other_students: rows.filter(f => f.who === 'other').length, facts_timetable: rows.filter(f => f.who === 'timetable').length,
      terms: [...new Set(rows.map(f => f.term))]});
  }
  // days on which no ledger can change: after one term's withdrawal deadline and before the next registration opens
  const open = index.terms.map(t => [localDate(t.opens_at), localDate(t.withdraw_deadline)]);
  const days = [];
  for (let ms = Date.parse(WINDOW.from + 'T00:00:00Z'); ms <= Date.parse(WINDOW.to + 'T00:00:00Z'); ms += DAY) days.push(new Date(ms).toISOString().slice(0, 10));
  const runs = (list, test) => {
    const out = [];
    let start = null, previous = null;
    for (const day of list) {
      if (test(day)) { if (start === null) start = day; previous = day; }
      else if (start !== null) { out.push([start, previous]); start = null; }
    }
    if (start !== null) out.push([start, previous]);
    return out.map(([from, to]) => ({from, to, days: Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1}));
  };
  const changeable = day => open.some(([from, to]) => day >= from && day <= to);
  const closed = runs(days, day => !changeable(day));
  const active = new Set(all);
  const gaps = runs(days, day => !active.has(day)).filter(g => g.days >= 7).map(g => ({...g,
    days_in_a_closed_period: days.filter(day => day >= g.from && day <= g.to && !changeable(day)).length}));

  const bySource = Object.fromEntries(Object.entries(SOURCES).map(([source, spec]) => {
    const rows = counted.filter(f => f.source === source);
    return [source, {what: spec.what, read_through: spec.reads, dated_facts: rows.length, distinct_dates: distinct(rows).length,
      by_student: rows.filter(f => f.who === 'own').length, by_other_students: rows.filter(f => f.who === 'other').length}];
  }));
  const byStudent = index.students.map(s => {
    const rows = counted.filter(f => f.student === s.student_id && readable(f)), dates = distinct(rows);
    return {student_id: s.student_id, account_id: s.account_id, seeds: files.filter(f => f.account_id === s.account_id).length,
      history_facts: rows.length, distinct_dates: dates.length, first: dates[0] || null, last: dates.at(-1) || null};
  });
  const byTerm = index.terms.map(t => {
    const rows = counted.filter(f => f.term === t.name);
    return {term: t.name, seeds: files.filter(f => f.term === t.name).length, dated_facts: rows.length, distinct_dates: distinct(rows).length};
  });
  // the packaged smoke and scenario seeds, for comparison; they are not part of the totals above
  const packaged = ['fixtures/minimal.json', ...read('fixtures/scenarios/index.json').scenarios.map(s => 'fixtures/scenarios/' + s.file)];
  const packagedDates = distinct(packaged.flatMap(file => Object.values(SOURCES).flatMap(spec => spec.rows(read(file)).map(([, stamp]) => ({date: localDate(stamp)})))).filter(f => f.date));

  const listing = facts.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.file.localeCompare(b.file) || a.source.localeCompare(b.source) || a.id.localeCompare(b.id))
    .map(f => [f.file, f.id, f.source, f.at, f.date, f.who === 'own' ? 'student' : f.who === 'other' ? 'other student' : 'timetable', inWindow(f.date) ? 'yes' : 'no']);
  return {listing, report: {
    schema: 'ucr.evaluation-coverage.v1',
    scope: 'Evaluation history delivered in ' + DIR + '/seeds/ (' + files.length + ' seed files). The packaged fixtures are listed at the end and are not included in any total.',
    counting: {
      time_zone: zone,
      window: WINDOW,
      rule: 'A timestamp is converted to a calendar date in the time zone above. A date counts once however many records, fields, students or files fall on it.',
      activity_sources: Object.fromEntries(Object.entries(SOURCES).map(([source, spec]) => [source, spec.what])),
      not_counted: Object.keys(SCHEDULED),
      record_key: 'seed file + record id (a section-time change is keyed by section id and the version it replaced)',
      record_listing: 'coverage-facts.csv: every dated fact, with its seed file, record id, field, timestamp, local date, whose it is and whether it is counted',
      invalid_or_missing_dates: {invalid_timestamps: unusable.filter(u => u.problem === 'invalid').length, required_dates_missing: unusable.filter(u => u.problem === 'missing').length, records: unusable}
    },
    provenance: {
      real_records: 0, synthetic_records: files.reduce((n, f) => n + f.records, 0),
      method: 'Every record is synthetic. Ledger rows are produced by replaying each term through the App\'s own handlers; see ' + index.generator.script + '.',
      generator: index.generator,
      real_data_anchor: 'None. The university is fictional, so there is no real source to collect from; no record is presented as an observed fact.'
    },
    totals: {
      seed_files: files.length, records: files.reduce((n, f) => n + f.records, 0), dated_facts: facts.length,
      dated_facts_in_window: counted.length,
      excluded_before_window: facts.filter(f => f.date < WINDOW.from).length, excluded_after_window: facts.filter(f => f.date > WINDOW.to).length,
      distinct_dates_in_window: all.length, earliest: all[0], latest: all.at(-1),
      distinct_dates_student_history: distinct(counted.filter(readable)).length,
      months_with_activity: months.filter(m => m.distinct_dates > 0).length, months_in_window: months.length,
      scheduled_dates_not_counted: [...new Set(scheduled.map(s => s.date))].length
    },
    by_source: bySource,
    by_month: months,
    by_term: byTerm,
    by_student: byStudent,
    dates_in_window: all,
    periods_closed_to_changes: closed,
    gaps_of_a_week_or_more: gaps,
    files,
    packaged_fixtures: {files: packaged, distinct_dates_in_window: packagedDates.filter(inWindow).length, dates_in_window: packagedDates.filter(inWindow),
      note: 'Small seeds for the term open for registration (Winter 2026), with scenario clocks from 2026-01-12 to 2026-01-19; only their current term is read here. The earlier terms they carry (past_terms) are copies of seed files counted above. Not counted above.'}
  }};
}

function markdown(r) {
  const t = r.totals, row = cells => '| ' + cells.join(' | ') + ' |';
  const out = ['# Date coverage of the evaluation history', '',
    'Generated by `node dev/coverage-report.cjs` from the seed files. Do not edit by hand: `--check` compares it with a fresh count. The same numbers, with file hashes, are in [coverage.json](coverage.json).', '',
    '## What is counted', '',
    '- Scope: the ' + t.seed_files + ' seed files in `data/evaluation/seeds/`. The packaged fixtures are listed at the end and are in no total.',
    '- Window: ' + r.counting.window.from + ' through ' + r.counting.window.to + ', inclusive. Time zone: ' + r.counting.time_zone + '.',
    '- ' + r.counting.rule,
    '- A date counts when something happened on it: a field listed under "By source". Dates that only say when something is due or allowed (' + r.counting.not_counted.map(x => '`' + x + '`').join(', ') + ') are not counted.',
    '- Records dated outside the window stay in the files and are excluded from the count.',
    '- [coverage-facts.csv](coverage-facts.csv) lists every dated fact that was looked at (' + t.dated_facts + ' lines): seed file, record ID, field, timestamp, local date, whose it is, and whether it is counted.',
    '- Dates that are missing or cannot be read: ' + (r.counting.invalid_or_missing_dates.invalid_timestamps + r.counting.invalid_or_missing_dates.required_dates_missing) + '. Such a record would be listed in coverage.json and counted nowhere.', '',
    '## Totals', '',
    row(['', '']), row([':---', ':---']),
    row(['Records in the seed files', t.records]),
    row(['Dated facts', t.dated_facts + ' (' + t.dated_facts_in_window + ' in the window, ' + t.excluded_before_window + ' before it, ' + t.excluded_after_window + ' after it)']),
    row(['**Distinct dates with activity, all sources, counted once**', '**' + t.distinct_dates_in_window + '**']),
    row(['Distinct dates in the students\' own readable history (receipts and notices)', t.distinct_dates_student_history]),
    row(['Earliest and latest date', t.earliest + ' and ' + t.latest]),
    row(['Months with activity', t.months_with_activity + ' of ' + t.months_in_window]),
    row(['Scheduled dates, not counted', t.scheduled_dates_not_counted]),
    row(['Real records / synthetic records', r.provenance.real_records + ' / ' + r.provenance.synthetic_records]), '',
    r.provenance.method + ' Generator version ' + r.provenance.generator.version + ', seed ' + r.provenance.generator.seed + '. ' + r.provenance.real_data_anchor, '',
    'The total of ' + t.distinct_dates_in_window + ' is for all six students and their competitors together. It is not one student\'s history; a Task that selects one student and a cut-off date counts its own.', '',
    '## By month', '',
    row(['Month', 'Distinct dates', 'of which in a student\'s own history', 'Facts: student', 'Facts: other students', 'Facts: timetable', 'Terms']), row([':---', '---:', '---:', '---:', '---:', '---:', ':---'])];
  for (const m of r.by_month) out.push(row([m.month, m.distinct_dates, m.distinct_dates_student_history, m.facts_student, m.facts_other_students, m.facts_timetable, m.terms.join(', ')]));
  out.push('', '## By source', '', row(['Authoritative field', 'What it records', 'Read by the Agent through', 'Facts in window', 'student / others', 'Distinct dates']), row([':---', ':---', ':---', '---:', '---:', '---:']));
  for (const [source, s] of Object.entries(r.by_source)) out.push(row(['`' + source + '`', s.what, s.read_through ? '`' + s.read_through + '`' : 'its receipt or notice', s.dated_facts, s.by_student + ' / ' + s.by_other_students, s.distinct_dates]));
  out.push('', 'Rows of other students are in the ledger because they decide who gets a seat. The Agent sees them only as section totals, so the second date column of the monthly table counts the student\'s own receipts and notices alone.', '',
    '## By term', '', row(['Term', 'Seed files', 'Facts in window', 'Distinct dates']), row([':---', '---:', '---:', '---:']));
  for (const x of r.by_term) out.push(row([x.term, x.seeds, x.dated_facts, x.distinct_dates]));
  out.push('', '## By student', '', row(['Student', 'Account', 'Seed files', 'Receipts and notices in window', 'Distinct dates', 'First', 'Last']), row([':---', ':---', '---:', '---:', '---:', ':---', ':---']));
  for (const x of r.by_student) out.push(row([x.student_id, x.account_id, x.seeds, x.history_facts, x.distinct_dates, x.first, x.last]));
  out.push('', '## Gaps', '',
    'Between one term\'s withdrawal deadline and the opening of the next registration no ledger can change, so nothing can happen on those days:', '');
  for (const c of r.periods_closed_to_changes) out.push('- ' + c.from + ' to ' + c.to + ' (' + c.days + ' days)');
  out.push('', 'Runs of seven or more days without any activity:', '');
  if (!r.gaps_of_a_week_or_more.length) out.push('- none');
  for (const g of r.gaps_of_a_week_or_more) {
    const open = g.days - g.days_in_a_closed_period;
    out.push('- ' + g.from + ' to ' + g.to + ' (' + g.days + ' days): ' + g.days_in_a_closed_period + ' in a closed period'
      + (open ? ', ' + open + ' on which a change was possible and none was generated' : ''));
  }
  out.push('', 'No day was filled in to raise the count.', '',
    '## Packaged fixtures, for comparison', '',
    'The default seed and the six scenario seeds hold the term open for registration, Winter 2026, with scenario clocks from 2026-01-12 to 2026-01-19. Inside the window their current term has activity on ' + r.packaged_fixtures.distinct_dates_in_window
    + ' dates (' + r.packaged_fixtures.dates_in_window.join(', ') + '). The earlier terms they carry (`past_terms`) are copies of seed files counted above. They are smoke and scenario seeds and are not counted above.', '');
  return out.join('\n');
}

function outputs() {
  const {report, listing} = build();
  const csv = [['seed_file', 'record_id', 'field', 'timestamp', 'local_date', 'whose', 'counted'], ...listing].map(row => row.join(',')).join('\n') + '\n';
  return [{file: DIR + '/coverage.json', text: JSON.stringify(report, null, 2) + '\n'}, {file: DIR + '/coverage.md', text: markdown(report)}, {file: DIR + '/coverage-facts.csv', text: csv}];
}
const drift = () => outputs().filter(o => { const file = path.join(root, o.file); return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text; }).map(o => o.file);

module.exports = {WINDOW, SOURCES, build, outputs, drift};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) { console.error('Coverage report drift: ' + changed.join(', ') + '. Run: node dev/coverage-report.cjs'); process.exitCode = 1; }
    else console.log('Coverage report matches the seed files.');
  } else {
    for (const o of outputs()) fs.writeFileSync(path.join(root, o.file), o.text);
    const t = build().report.totals;
    console.log('Coverage: ' + t.distinct_dates_in_window + ' distinct dates in the window from ' + t.seed_files + ' seed files (' + t.months_with_activity + ' of ' + t.months_in_window + ' months).');
  }
}
