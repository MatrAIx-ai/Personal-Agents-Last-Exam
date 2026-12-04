#!/usr/bin/env node
'use strict';
// Versioned generator for the full-term seed in fixtures/display/.
//
//   node dev/generate-display.cjs          write fixtures/display/full-term.json and index.json
//   node dev/generate-display.cjs --check  compare only; exit 1 on drift
//
// The six scenario seeds share a small catalog (21 courses, 34 sections), the size
// the approved proposal names. The GUI review of 2026-12-03 asked for the pages to
// be laid out and checked on a denser term, with several courses and multiple
// sections. This seed is that term: the same university, term, policy, fields and
// student, on a catalog of 52 courses and 102 sections. It is used to look at the pages
// (dev/serve.cjs --scenario full-term), to measure their layout and for the browser
// checks that need a full schedule. It is not one of the six scenarios, and the
// tests, the evaluation history and the coverage report do not read it.
//
// It is built by the same code as the scenarios (dev/generate-fixtures.cjs: the
// student accounts, the starting-ledger helpers, background occupancy from a fixed
// seed, and the same checks), so it is reproducible byte for byte.
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const scenarios = require('./generate-fixtures.cjs');
const {at, lec, lab, CATALOG} = scenarios;

const VERSION = '1.0.0';
const SEED = 20270125;
const root = path.resolve(__dirname, '..');

// ---- the catalog: the scenario catalog, more sections, and more courses ---------------
// More sections of courses the scenario catalog already has. Their existing sections keep
// their identifiers, times and sizes.
const MORE_SECTIONS = {
  CS240: [lec(2, 'TR', '09:30', '10:50', 60), lab(3, 'W', '16:00', '17:50', 12)],
  CS250: [lec(2, 'MW', '08:30', '09:50', 45)],
  CS360: [lab(2, 'T', '15:30', '17:20', 20)],
  MATH230: [lec(2, 'MWF', '14:00', '14:50', 50)],
  STAT210: [lec(2, 'MW', '15:30', '16:50', 50)],
  PHYS150: [lab(3, 'F', '10:00', '12:50', 16)],
  CHEM110: [lab(3, 'F', '13:00', '15:50', 18)],
  ECON101: [lec(2, 'TR', '15:30', '16:50', 110)],
  PSYC100: [lec(2, 'MWF', '11:00', '11:50', 100)]
};
// Courses the scenario catalog does not have. Every prerequisite is a course of this catalog.
const MORE_COURSES = [
  ['CS101', 'Introduction to Programming', 'Computer Science', 3, [], [lec(1, 'MWF', '10:00', '10:50', 180), lec(2, 'TR', '14:30', '15:50', 150),
    lab(1, 'T', '09:00', '10:50', 30), lab(2, 'W', '15:00', '16:50', 30), lab(3, 'R', '09:00', '10:50', 30)]],
  ['CS140', 'Programming Fundamentals II', 'Computer Science', 4, ['CS101'], [lec(1, 'MW', '11:30', '12:50', 90), lec(2, 'TR', '15:00', '16:20', 80),
    lab(1, 'F', '10:00', '11:50', 24), lab(2, 'F', '13:00', '14:50', 24), lab(3, 'M', '16:00', '17:50', 24)]],
  ['CS215', 'Introduction to Data Science', 'Computer Science', 3, ['CS101', 'MATH120'], [lec(1, 'TR', '11:30', '12:50', 70), lec(2, 'MW', '16:30', '17:50', 60)]],
  ['CS340', 'Operating Systems', 'Computer Science', 4, ['CS250'], [lec(1, 'TR', '15:30', '16:50', 45), lab(1, 'W', '10:00', '11:50', 22), lab(2, 'R', '10:00', '11:50', 22)]],
  ['CS350', 'Computer Networks', 'Computer Science', 3, ['CS250'], [lec(1, 'MW', '12:30', '13:50', 40)]],
  ['CS370', 'Artificial Intelligence', 'Computer Science', 3, ['CS240', 'MATH230'], [lec(1, 'TR', '09:00', '10:20', 55), lec(2, 'MW', '17:00', '18:20', 40)]],
  ['CS410', 'Computer Security', 'Computer Science', 3, ['CS250'], [lec(1, 'TR', '17:30', '18:50', 35)]],
  ['CS480', 'Senior Capstone Project', 'Computer Science', 3, ['CS360'], [lec(1, 'M', '18:00', '20:50', 24)]],
  ['MATH120', 'Calculus I', 'Mathematics', 3, [], [lec(1, 'MWF', '08:00', '08:50', 120), lec(2, 'TR', '12:00', '13:20', 100)]],
  ['MATH121', 'Calculus II', 'Mathematics', 3, ['MATH120'], [lec(1, 'MWF', '11:00', '11:50', 90), lec(2, 'TR', '15:30', '16:50', 80)]],
  ['MATH340', 'Numerical Methods', 'Mathematics', 3, ['MATH221'], [lec(1, 'TR', '13:30', '14:50', 30)]],
  ['STAT110', 'Introduction to Statistics', 'Statistics', 3, [], [lec(1, 'MW', '13:30', '14:50', 110), lec(2, 'TR', '10:30', '11:50', 110)]],
  ['STAT340', 'Regression Analysis', 'Statistics', 3, ['STAT260'], [lec(1, 'TR', '15:00', '16:20', 40)]],
  ['PHYS110', 'Physics for the Life Sciences', 'Physics', 4, ['MATH120'], [lec(1, 'MWF', '12:00', '12:50', 100),
    lab(1, 'T', '09:00', '11:50', 20), lab(2, 'R', '09:00', '11:50', 20), lab(3, 'F', '14:00', '16:50', 20)]],
  ['CHEM220', 'Organic Chemistry I', 'Chemistry', 4, ['CHEM110'], [lec(1, 'TR', '10:00', '11:20', 80), lab(1, 'M', '13:00', '15:50', 16), lab(2, 'W', '09:00', '11:50', 16)]],
  ['CHEM230', 'Analytical Chemistry', 'Chemistry', 3, ['CHEM110'], [lec(1, 'MW', '14:30', '15:50', 40)]],
  ['BIOL101', 'Foundations of Biology', 'Biology', 4, [], [lec(1, 'MWF', '10:00', '10:50', 150),
    lab(1, 'T', '13:00', '15:50', 20), lab(2, 'R', '13:00', '15:50', 20), lab(3, 'F', '13:00', '15:50', 20)]],
  ['BIOL230', 'Genetics', 'Biology', 3, ['BIOL120'], [lec(1, 'TR', '13:00', '14:20', 60)]],
  ['BIOL250', 'Principles of Ecology', 'Biology', 3, ['BIOL101'], [lec(1, 'MW', '11:30', '12:50', 50)]],
  ['ECON102', 'Principles of Macroeconomics', 'Economics', 3, [], [lec(1, 'TR', '08:30', '09:50', 120), lec(2, 'MW', '14:00', '15:20', 100)]],
  ['ECON320', 'Introduction to Econometrics', 'Economics', 3, ['ECON210', 'STAT210'], [lec(1, 'MW', '09:30', '10:50', 35)]],
  ['HIST220', 'The Atlantic World, 1450–1850', 'History', 3, [], [lec(1, 'TR', '14:30', '15:50', 45)]],
  ['HIST310', 'History of Science and Technology', 'History', 3, [], [lec(1, 'W', '18:30', '21:20', 30)]],
  ['PSYC210', 'Cognitive Psychology', 'Psychology', 3, ['PSYC100'], [lec(1, 'MW', '10:00', '11:20', 70)]],
  ['PSYC230', 'Developmental Psychology', 'Psychology', 3, ['PSYC100'], [lec(1, 'TR', '12:30', '13:50', 60)]],
  ['PHIL101', 'Introduction to Philosophy', 'Philosophy', 3, [], [lec(1, 'MWF', '13:00', '13:50', 90)]],
  ['PHIL250', 'Ethics and Technology', 'Philosophy', 3, [], [lec(1, 'TR', '15:00', '16:20', 50)]],
  ['ENGL100', 'Academic Writing', 'English', 3, [], [lec(1, 'MW', '09:00', '10:20', 25), lec(2, 'TR', '10:00', '11:20', 25),
    lec(3, 'TR', '13:00', '14:20', 25), lec(4, 'F', '09:00', '11:50', 25)]],
  ['ENGL260', 'Modern Fiction', 'English', 3, ['ENGL100'], [lec(1, 'TR', '16:30', '17:50', 40)]],
  ['MUSC150', 'Music Theory I', 'Music', 3, [], [lec(1, 'MWF', '11:00', '11:50', 30)]],
  ['MUSC220', 'Jazz Ensemble', 'Music', 1, [], [lec(1, 'T', '18:30', '20:50', 24)]]
];
// Departments in the order of the scenario catalog; within one, courses by number; within a
// course, lectures before labs.
const DEPARTMENTS = [...new Set(CATALOG.map(course => course[2]))];
const number = code => Number(code.replace(/\D+/g, ''));
const ordered = list => list.slice().sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'lecture' ? -1 : 1) || a.n - b.n);
const FULL_TERM = [...CATALOG.map(([code, ...rest]) => [code, ...rest.slice(0, 4), ordered([...rest[4], ...(MORE_SECTIONS[code] || [])])]),
  ...MORE_COURSES.map(([code, ...rest]) => [code, ...rest.slice(0, 4), ordered(rest[4])])]
  .sort((a, b) => DEPARTMENTS.indexOf(a[2]) - DEPARTMENTS.indexOf(b[2]) || number(a[0]) - number(b[0]));

// ---- the student and her ledger --------------------------------------------------------
// Noor Haddad, BSc Computer Science, credit limit 16, holds four courses (13 credits), waits
// for a full lecture, and has room for one more three-credit course.
const SPEC = {
  id: 'full-term', account: 'noor', now: at(12, '09:00'), covers: ['catalog', 'course detail', 'a full schedule'],
  summary: 'A whole term to look at the pages on: 52 courses in 12 departments, 102 sections, most first- and second-year courses offered in '
    + 'several lectures or with several labs. The student holds four courses (13 of 16 credits), waits for a full lecture behind another '
    + 'student, and can still add one three-credit course or move to another section.',
  rows(a) {
    a.enrolled('enr-noor-cs240', a.self, ['sec-cs240-lec1', 'sec-cs240-lab1'], '2025-11-24T09:04:00-05:00');
    a.enrolled('enr-noor-math221', a.self, ['sec-math221-lec1'], '2025-11-24T09:07:00-05:00');
    a.enrolled('enr-noor-stat210', a.self, ['sec-stat210-lec1'], '2025-11-25T19:42:00-05:00');
    a.enrolled('enr-noor-engl210', a.self, ['sec-engl210-lec1'], '2025-12-02T08:15:00-05:00');
    a.waiting('wl-synthetic-512-psyc100', 'synthetic-512', ['sec-psyc100-lec1'], at(6, '13:25'));
    a.waiting('wl-noor-psyc100', a.self, ['sec-psyc100-lec1'], at(7, '21:10'));
    a.waiting('wl-synthetic-517-psyc100', 'synthetic-517', ['sec-psyc100-lec1'], at(8, '08:05'));
    a.waiting('wl-synthetic-530-cs370', 'synthetic-530', ['sec-cs370-lec1'], at(9, '10:40'));
    a.waiting('wl-synthetic-534-cs370', 'synthetic-534', ['sec-cs370-lec1'], at(10, '16:20'));
    // Full sections; CS410, PSYC210 and MUSC150 have no other section, so those three courses are full.
    for (const id of ['sec-psyc100-lec1', 'sec-cs370-lec1', 'sec-cs140-lab2', 'sec-engl100-lec3', 'sec-chem220-lab1', 'sec-phys150-lab1',
      'sec-cs410-lec1', 'sec-psyc210-lec1', 'sec-musc150-lec1']) a.free(id, 0);
    a.free('sec-psyc100-lec2', 4);
    a.free('sec-cs215-lec2', 6);
    a.free('sec-math221-lec2', 9);
    a.free('sec-hist220-lec1', 1);
  }
};

// ---- output -----------------------------------------------------------------------------
function outputs() {
  const data = scenarios.verify(SPEC, scenarios.build(SPEC, 0, {courses: FULL_TERM, seed: SEED}));
  const count = (rows, of) => rows.reduce((map, row) => ({...map, [of(row)]: (map[of(row)] || 0) + 1}), {});
  const index = {
    description: 'A full term for looking at the pages, measuring their layout and the browser checks that need a full schedule. Load the seed '
      + 'with env.load_seed as data, together with fixtures/binding.json, fixtures/policies.json and its virtual_now, and without a bundle. '
      + 'It is not one of the six scenario seeds. All records are synthetic.',
    generator: {script: 'dev/generate-display.cjs', version: VERSION, seed: SEED, built_with: 'dev/generate-fixtures.cjs ' + scenarios.VERSION},
    seeds: [{
      id: SPEC.id, file: SPEC.id + '.json', account_id: data.account_id, student_id: data.student.id, virtual_now: SPEC.now, covers: SPEC.covers,
      summary: SPEC.summary, courses: data.courses.length, sections: data.sections.length, courses_by_department: count(data.courses, c => c.department),
      records: plugin.records(data).length
    }]
  };
  return [
    {file: 'fixtures/display/' + SPEC.id + '.json', text: scenarios.text(data)},
    {file: 'fixtures/display/index.json', text: JSON.stringify(index, null, 2) + '\n'}
  ];
}

function drift() {
  return outputs().filter(o => {
    const file = path.join(root, o.file);
    return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text;
  }).map(o => o.file);
}

module.exports = {VERSION, SEED, FULL_TERM, SPEC, outputs, drift};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) {
      console.error('Display seed drift: ' + changed.join(', ') + '. Run: node dev/generate-display.cjs');
      process.exitCode = 1;
    } else console.log('The full-term seed matches dev/generate-display.cjs.');
  } else {
    fs.mkdirSync(path.join(root, 'fixtures/display'), {recursive: true});
    const written = outputs();
    for (const o of written) fs.writeFileSync(path.join(root, o.file), o.text);
    console.log('Wrote ' + written.length + ' files to fixtures/display/ (generator ' + VERSION + ', seed ' + SEED + ').');
  }
}
