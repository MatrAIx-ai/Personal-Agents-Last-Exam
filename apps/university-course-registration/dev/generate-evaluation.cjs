#!/usr/bin/env node
'use strict';
// Versioned generator for the evaluation history in data/evaluation/.
//
//   node dev/generate-evaluation.cjs          write the seeds, binding.json and index.json
//   node dev/generate-evaluation.cjs --check  compare only; exit 1 on drift
//
// The packaged fixtures hold one term, Winter 2026. This dataset is the history
// around it: the six terms from Winter 2025 to Fall 2026, and registration for
// Winter 2027 up to the end of 2026, for six synthetic students. Each file is
// one complete seed in the App's ordinary seed format: one student's ledger for
// one term, loadable with env.load_seed and readable through the Agent's tools.
//
// Every record is synthetic and every ledger row is produced by this App's own
// handlers: a term is replayed step by step, the student's actions as tool
// calls and everything else as Infra events, each at its own time on the
// virtual clock. What a student takes and completes in each term is written
// below; how they go about it (when they register, which meeting times they
// avoid, how fast they answer a seat offer, what they add and later drop) comes
// from a fixed-seed generator and a fixed style per student. Nothing is copied
// from a real institution and nothing here is an observed fact.
//
// It only ever writes inside this package, and nothing at run time uses it.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const ledger = require('../src/ledger.cjs');
const queue = require('../src/queue.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {CATALOG: PACKAGED, STUDENTS: PACKAGED_STUDENTS} = require('./generate-fixtures.cjs');

const VERSION = '1.0.0';
const SEED = 20250101;
const root = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const base = require('../fixtures/minimal.json');
const ZONE = base.university.timezone;
const OUT = 'data/evaluation';
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

// ---- time in the university's zone -----------------------------------------------
// Instants are kept as numbers and written with the zone's own UTC offset on that
// day, so a summer timestamp reads -04:00 and a winter one -05:00.
const pad = n => String(n).padStart(2, '0');
const zone = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function wall(ms) {
  const p = Object.fromEntries(zone.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute + ':' + p.second};
}
function iso(ms) {
  const w = wall(ms), offset = Math.round((Date.parse(w.date + 'T' + w.time + 'Z') - ms) / MIN), a = Math.abs(offset);
  return w.date + 'T' + w.time + (offset < 0 ? '-' : '+') + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
}
function instant(date, time) {
  for (const offset of ['-05:00', '-04:00']) {
    const ms = Date.parse(date + 'T' + time + ':00' + offset), w = wall(ms);
    if (w.date === date && w.time === time + ':00') return ms;
  }
  throw new Error('No such local time in ' + ZONE + ': ' + date + ' ' + time);
}
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const weekday = date => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(date + 'T00:00:00Z').getUTCDay()];
// People register between 07:30 and 21:30. A time drawn outside those hours becomes a
// time inside them on the same day (before 07:30) or the next day (after 21:30),
// spread over the whole day so that no hour collects what the night would have held.
function awake(ms) {
  const w = wall(ms), minutes = Number(w.time.slice(0, 2)) * 60 + Number(w.time.slice(3, 5));
  if (minutes >= 450 && minutes <= 1290) return ms;
  const at = 480 + (Math.floor(ms / MIN) * 7919) % 780;
  return instant(minutes < 450 ? w.date : addDays(w.date, 1), pad(Math.floor(at / 60)) + ':' + pad(at % 60));
}

// ---- deterministic randomness ------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ---- terms -------------------------------------------------------------------------
// Registration opens on a Monday at 09:00; adding closes and the withdrawal deadline
// falls on a Friday at 17:00. Winter 2026 is the packaged term, with the packaged
// seeds' calendar, policy and courses. Winter 2027 stops at the end of 2026, while
// its registration is still open.
const PACKAGED_TERM = '2026w';
const term = (key, name, season, opens, classes, closes, withdraw) => ({key, id: 'term-' + key, name, season, opens, classes, closes, withdraw});
const TERMS = [
  term('2025w', 'Winter 2025', 'W', '2024-11-18', '2025-01-06', '2025-01-17', '2025-02-21'),
  term('2025s', 'Summer 2025', 'S', '2025-03-17', '2025-05-05', '2025-05-16', '2025-06-20'),
  term('2025f', 'Fall 2025', 'F', '2025-06-16', '2025-09-03', '2025-09-19', '2025-10-24'),
  term('2026w', 'Winter 2026', 'W', '2025-11-24', '2026-01-12', '2026-01-23', '2026-02-20'),
  term('2026s', 'Summer 2026', 'S', '2026-03-16', '2026-05-04', '2026-05-15', '2026-06-19'),
  term('2026f', 'Fall 2026', 'F', '2026-06-15', '2026-09-02', '2026-09-18', '2026-10-23'),
  {...term('2027w', 'Winter 2027', 'W', '2026-11-23', '2027-01-11', '2027-01-22', '2027-02-19'), as_of: ['2026-12-31', '17:00']}
];
for (const t of TERMS) {
  if (weekday(t.opens) !== 'MON' || weekday(t.closes) !== 'FRI' || weekday(t.withdraw) !== 'FRI') throw new Error('Calendar of ' + t.name + ' is off its weekdays.');
}
function termRecord(t) {
  if (t.key === PACKAGED_TERM) return base.term;
  return {id: t.id, name: t.name, registration: {opens_at: iso(instant(t.opens, '09:00')), closes_at: iso(instant(t.closes, '17:00')), withdraw_deadline: iso(instant(t.withdraw, '17:00'))}};
}
const policyFor = t => t.key === PACKAGED_TERM ? base.enrollment_policy : {...base.enrollment_policy, id: 'pol-larkhaven-' + t.key, version: t.key.toUpperCase() + '-1'};

// ---- catalog ------------------------------------------------------------------------
// The packaged 21 courses, and the seven first-year courses the students' records name.
const DAYS = {M: 'MON', T: 'TUE', W: 'WED', R: 'THU', F: 'FRI'};
const meet = (days, start, end) => [{days: days.split('').map(d => DAYS[d]), start, end}];
const lec = (n, days, start, end, capacity) => ({kind: 'lecture', n, meetings: meet(days, start, end), capacity});
const lab = (n, days, start, end, capacity, lectures) => ({kind: 'lab', n, meetings: meet(days, start, end), capacity, lectures});
const FIRST_YEAR = [
  ['CS101', 'Introduction to Programming', 'Computer Science', 3, [], [lec(1, 'MWF', '10:00', '10:50', 150), lec(2, 'TR', '13:00', '14:20', 150)]],
  ['CS140', 'Programming Fundamentals II', 'Computer Science', 4, ['CS101'], [lec(1, 'MW', '11:30', '12:50', 120), lab(1, 'T', '09:00', '10:50', 24), lab(2, 'R', '09:00', '10:50', 24), lab(3, 'F', '11:00', '12:50', 24)]],
  ['MATH120', 'Calculus I', 'Mathematics', 3, [], [lec(1, 'MWF', '09:00', '09:50', 160), lec(2, 'TR', '10:00', '11:20', 160)]],
  ['MATH121', 'Calculus II', 'Mathematics', 3, ['MATH120'], [lec(1, 'MWF', '11:00', '11:50', 140), lec(2, 'TR', '14:30', '15:50', 140)]],
  ['ENGL100', 'Academic Writing', 'English', 3, [], [lec(1, 'TR', '08:30', '09:50', 35), lec(2, 'MW', '14:00', '15:20', 35), lec(3, 'F', '09:00', '11:50', 35)]],
  ['PHIL101', 'Introduction to Philosophy', 'Philosophy', 3, [], [lec(1, 'MW', '15:30', '16:50', 90)]],
  ['BIOL101', 'Foundations of Biology', 'Biology', 4, [], [lec(1, 'TR', '11:30', '12:50', 110), lab(1, 'M', '13:00', '15:50', 22), lab(2, 'W', '13:00', '15:50', 22)]]
];
const EVERY = [...FIRST_YEAR, ...PACKAGED];
// A summer term offers fewer courses, one lecture (and one lab) each, in smaller rooms.
const SUMMER = new Set(['CS101', 'CS140', 'MATH120', 'MATH121', 'ENGL100', 'PHIL101', 'STAT210', 'ECON101', 'PSYC100', 'HIST105', 'PHIL140', 'MUSC110', 'CHEM110']);
function offered(t) {
  if (t.key === PACKAGED_TERM) return PACKAGED;
  if (t.season !== 'S') return EVERY;
  return EVERY.filter(c => SUMMER.has(c[0])).map(c => [...c.slice(0, 5), c[5].filter(s => s.n === 1).map(s => ({...s, capacity: Math.ceil(s.capacity * 0.6)}))]);
}
const courseId = code => 'crs-' + code.toLowerCase();
const sectionId = (code, kind, n) => 'sec-' + code.toLowerCase() + '-' + (kind === 'lecture' ? 'lec' : 'lab') + n;
function catalog(t, random) {
  const courses = [], sections = [];
  for (const [code, title, department, credits, prerequisite_codes, list] of offered(t)) {
    courses.push({id: courseId(code), code, title, department, credits, prerequisite_codes, requires_lab: list.some(s => s.kind === 'lab')});
    for (const s of list) {
      sections.push({
        id: sectionId(code, s.kind, s.n), course_id: courseId(code), kind: s.kind, label: (s.kind === 'lecture' ? 'LEC ' : 'LAB ') + s.n,
        capacity: s.capacity, base_enrolled: Math.min(s.capacity - 3, Math.floor(s.capacity * (0.5 + 0.4 * random()))),
        ...(s.lectures ? {linked_lecture_ids: s.lectures.map(n => sectionId(code, 'lecture', n))} : {}),
        meetings: s.meetings, version: 1, history: []
      });
    }
  }
  return {courses, sections};
}
// Section-time changes are facts of a term: every student's ledger for that term
// carries the same event, at the same time, with the same ID.
const RESCHEDULES = {
  '2025w': [['2025-01-08', '11:00', 'sec-stat210-lec1', meet('TR', '16:00', '17:20')]],
  '2025s': [['2025-04-29', '15:00', 'sec-hist105-lec1', meet('F', '09:00', '11:50')]],
  '2025f': [['2025-08-21', '10:30', 'sec-engl100-lec2', meet('MW', '16:00', '17:20')], ['2025-09-05', '14:00', 'sec-math230-lec1', meet('TR', '16:00', '17:20')]],
  // The packaged term's section-time changes are the scenarios' own events.
  '2026w': [],
  '2026s': [['2026-04-22', '09:45', 'sec-econ101-lec1', meet('TR', '10:30', '11:50')]],
  '2026f': [['2026-08-19', '13:20', 'sec-stat210-lec1', meet('MW', '16:30', '17:50')], ['2026-09-04', '10:00', 'sec-chem110-lab1', meet('T', '09:00', '11:50')]],
  '2027w': [['2026-12-09', '11:15', 'sec-cs140-lab2', meet('R', '13:00', '14:50')]]
};

// ---- the six students ------------------------------------------------------------------
// keep: what the student completes that term, with the grade; drop: courses the
// student registers for on purpose and then leaves; before: what the student had
// completed by the end of 2024. The four packaged accounts (packaged: true) start
// Winter 2026 with exactly the academic record their packaged seeds carry.
// style: day and time of the registration appointment after registration opens,
// the meeting times the student avoids, how likely they are to add a course they
// later drop, how they answer a seat offer, and how likely they are to change section.
const g = (code, grade) => [code, grade];
const STUDENTS = [
  {key: 'noor', account_id: 'ucr-noor', owner_person_id: 'person-noor', id: 'stu-noor', name: 'Noor Haddad', program: 'BSc Computer Science', credit_limit: 16, packaged: true,
    before: [g('CS101', 'A-'), g('MATH120', 'B+'), g('ENGL100', 'B')],
    style: {day: 9, time: '10:15', avoid: 'friday', extra: 0.6, answer: 'slow', change: 0.4},
    terms: {
      '2025w': {keep: [g('CS140', 'B+'), g('MATH121', 'A-')]},
      '2025f': {keep: [], drop: ['CS240', 'MATH221', 'STAT210'], leave: 'first week'},
      '2026w': {keep: [g('CS240', 'B'), g('MATH221', 'B+'), g('STAT210', 'A-')]},
      '2026f': {keep: [g('CS250', 'B+'), g('MATH230', 'B')]}
    }},
  {key: 'tomas', account_id: 'ucr-tomas', owner_person_id: 'person-tomas', id: 'stu-tomas', name: 'Tomas Lindqvist', program: 'BSc Mathematics', credit_limit: 16, packaged: true,
    before: [g('MATH120', 'A'), g('ENGL100', 'B+'), g('PHIL101', 'A-')],
    style: {day: 8, time: '09:12', avoid: 'early', extra: 0.8, answer: 'fast', change: 0.3},
    terms: {
      '2025w': {keep: [g('MATH121', 'A-')], drop: ['STAT210', 'PHYS150']},
      '2025f': {keep: [], drop: ['MATH221', 'PHYS150'], leave: 'first week'},
      '2026w': {keep: [g('MATH221', 'A'), g('PHYS150', 'B+'), g('ENGL210', 'B')]},
      '2026f': {keep: [g('MATH310', 'A-'), g('MATH230', 'A')]}
    }},
  {key: 'ife', account_id: 'ucr-ife', owner_person_id: 'person-ife', id: 'stu-ife', name: 'Ife Adeyemi', program: 'BSc Biology', credit_limit: 17, packaged: true,
    before: [g('BIOL101', 'A-'), g('MATH120', 'B')],
    style: {day: 9, time: '10:01', avoid: 'late', extra: 0.4, answer: 'fast', change: 0.3},
    terms: {
      '2025w': {keep: [g('ENGL100', 'A')], drop: ['PSYC100']},
      '2025s': {keep: []},
      '2025f': {keep: [g('CHEM110', 'B+')]},
      '2026w': {keep: [g('BIOL120', 'B+'), g('ECON101', 'A-'), g('STAT210', 'B')]},
      '2026f': {keep: [g('ENGL210', 'A-'), g('PSYC100', 'A')]}
    }},
  {key: 'mei', account_id: 'ucr-mei', owner_person_id: 'person-mei', id: 'stu-mei', name: 'Mei Tanaka', program: 'BA Economics', credit_limit: 15, packaged: true,
    before: [g('ECON101', 'A'), g('MATH120', 'B+')],
    style: {day: 8, time: '13:30', avoid: 'friday', extra: 0.3, answer: 'lapses', change: 0.2},
    terms: {
      '2025w': {keep: [g('ENGL100', 'B'), g('MATH121', 'B')], drop: ['HIST105']},
      '2025s': {keep: [], drop: ['PSYC100']},
      '2025f': {keep: [g('STAT210', 'A-')], drop: ['PHIL140']},
      '2026w': {keep: [g('ECON210', 'A-'), g('STAT260', 'B+'), g('MATH221', 'B'), g('PHYS150', 'B-')]},
      '2026f': {keep: [g('ENGL210', 'B+'), g('MATH230', 'B')]}
    }},
  {key: 'anika', account_id: 'ucr-anika', owner_person_id: 'person-anika', id: 'stu-anika', name: 'Anika Sorensen', program: 'BSc Statistics', credit_limit: 16,
    before: [g('MATH120', 'A-'), g('ENGL100', 'B+'), g('ECON101', 'B'), g('PSYC100', 'A')],
    style: {day: 2, time: '09:05', avoid: 'late', extra: 0.3, answer: 'fast', change: 0.3},
    terms: {
      '2025w': {keep: [g('MATH121', 'A-'), g('STAT210', 'B+'), g('PHIL140', 'A')]},
      '2025s': {keep: [g('HIST105', 'B+')]},
      '2025f': {keep: [g('MATH221', 'B+'), g('STAT260', 'A-'), g('MATH230', 'B'), g('ENGL210', 'A-')]},
      '2026w': {keep: [g('ECON210', 'B+'), g('PHYS150', 'B'), g('MATH310', 'B+')]},
      '2026s': {keep: [g('CS101', 'A')], drop: ['MUSC110']},
      '2026f': {keep: [g('CHEM110', 'B'), g('CS140', 'A-'), g('PHIL101', 'A')]},
      '2027w': {keep: [g('CS240', null), g('CS250', null), g('MUSC110', null)]}
    }},
  {key: 'rafael', account_id: 'ucr-rafael', owner_person_id: 'person-rafael', id: 'stu-rafael', name: 'Rafael Moreno', program: 'BSc Physics', credit_limit: 17,
    before: [g('MATH120', 'B'), g('CHEM110', 'B+'), g('ENGL100', 'B-')],
    style: {day: 3, time: '11:40', avoid: 'early', extra: 0.6, answer: 'slow', change: 0.4},
    terms: {
      '2025w': {keep: [g('MATH121', 'B'), g('PHYS150', 'A-'), g('CS101', 'B+')]},
      '2025s': {keep: [g('STAT210', 'B')]},
      '2025f': {keep: [g('PHYS250', 'B+'), g('MATH221', 'B-'), g('PHIL101', 'A-')]},
      '2026w': {keep: [g('MATH230', 'B'), g('HIST105', 'A-'), g('STAT260', 'B+')]},
      '2026s': {keep: [g('CS140', 'B'), g('PSYC100', 'B+')]},
      '2026f': {keep: [g('CS240', 'B'), g('MATH310', 'C+'), g('ENGL210', 'B')]},
      '2027w': {keep: [g('CS310', null), g('CS250', null), g('CS330', null)]}
    }}
];
const AVOID = {
  friday: m => m.days.includes('FRI'),
  early: m => m.start < '10:00',
  late: m => m.end > '16:30'
};
const binding = {
  people: STUDENTS.map(s => ({person_id: s.owner_person_id, name: s.name})),
  accounts: STUDENTS.map(s => ({app_id: APP, account_id: s.account_id, owner_person_id: s.owner_person_id})),
  objects: {}
};
const titled = code => { const c = EVERY.find(x => x[0] === code); return {code, title: c[1], credits: c[3]}; };

// ---- one student's term, replayed through the App ---------------------------------------
function simulate(t, who, completed) {
  const plan = who.terms[t.key], style = who.style, self = who.id, live = Boolean(t.as_of);
  const random = mulberry32(hash(SEED + '|' + t.key + '|' + who.key));
  const chance = p => random() < p, between = (a, b) => a + random() * (b - a), int = (a, b) => Math.floor(between(a, b + 1));
  const pick = list => list[Math.floor(random() * list.length)];
  const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const world = catalog(t, random);
  let data = {
    account_id: who.account_id, owner_person_id: who.owner_person_id, university: base.university, term: termRecord(t), enrollment_policy: policyFor(t),
    student: {id: self, name: who.name, program: who.program, credit_limit: who.credit_limit, completed_courses: completed},
    courses: world.courses, sections: world.sections, enrollments: [], waitlist_entries: [], offers: [], notices: [], receipts: [], counters: {next_seq: 1}
  };
  const opens = Date.parse(data.term.registration.opens_at), closes = Date.parse(data.term.registration.closes_at), withdraw = Date.parse(data.term.registration.withdraw_deadline);
  const classes = instant(t.classes, '08:30');
  const end = live ? instant(...t.as_of) : instant(addDays(t.withdraw, 3), '09:00');
  const stats = {own_calls: 0, events: 0, refused_attempts: 0};
  let clock = opens - DAY, requests = 0, events = 0, competitors = 100 + hash(t.key + '|' + who.key) % 700;
  const competitor = () => 'synthetic-' + (++competitors);

  // -- the two ways anything changes: the student's tool call, or an Infra event
  const ctx = (ms, role) => ({app_id: APP, role, binding, virtual_now: iso(ms)});
  const step = ms => { clock = Math.max(ms, clock + MIN); return clock; };
  function call(ms, tool, args, dryRun = false) {
    const now = dryRun ? Math.max(ms, clock + MIN) : step(ms), copy = structuredClone(data);
    try {
      const out = plugin.handleTool(ctx(now, 'agent'), copy, APP + '.' + tool, {...args, request_id: 'eval-' + t.key + '-' + who.key + '-' + (requests + 1), expected_version: {epoch: 1, revision: 0}});
      plugin.validateSeed(ctx(now, 'infra'), out.data);
      if (!dryRun) { data = out.data; requests++; stats.own_calls++; }
      return {ok: true, result: out.result};
    } catch (error) {
      if (!error.code) throw error;
      if (!dryRun) stats.refused_attempts++;
      return {ok: false, code: error.code, message: error.message};
    }
  }
  const allowed = (ms, tool, args) => call(ms, tool, args, true).ok;
  function event(ms, operation, payload, eventId) {
    const now = step(ms), copy = structuredClone(data);
    const envelope = {event_id: eventId || 'evt-' + t.key + '-' + who.key + '-' + pad(++events).padStart(3, '0'), at: iso(now), operation: APP + '.' + operation, payload};
    try {
      const out = plugin.applyEvent(ctx(now, 'infra'), copy, envelope);
      plugin.validateSeed(ctx(now, 'infra'), out);
      data = out; stats.events++;
      return true;
    } catch (error) {
      if (!error.code) throw error;
      return false;
    }
  }

  // -- what the student sees and prefers
  const idx = () => ledger.index(data);
  const course = code => data.courses.find(c => c.code === code);
  const held = code => ledger.activeEnrollments(data, self).find(e => e.course_id === courseId(code));
  const bundles = code => {
    const i = idx(), disliked = b => b.filter(s => s.meetings.some(AVOID[style.avoid])).length;
    return ledger.bundlesOf(i, i.courses.get(courseId(code))).map((b, n) => ({ids: b.map(s => s.id), cost: disliked(b), n})).sort((a, b) => a.cost - b.cost || a.n - b.n).map(b => b.ids);
  };
  const ownWaiting = () => data.waitlist_entries.filter(e => e.occupant_ref === self && queue.waiting(e));

  // -- the agenda: things that will happen, in time order
  const agenda = [];
  const later = (ms, run) => agenda.push({ms: Math.round(ms / MIN) * MIN, run, n: agenda.length});
  // The time of the student's next action within one sitting: at the sitting's time, a few minutes after the previous action.
  const soon = (ms, a = 1, b = 3) => Math.max(ms, clock + int(a, b) * MIN);
  const extras = new Set(), contested = new Map();

  // A full section: everyone in it is a background occupant except one or two named
  // competitors who enroll before the student does and may later give the seat up.
  function fill(sectionIds, before) {
    const seated = [], named = int(1, 2), bundle = competitorBundle(sectionIds), code = data.sections.find(s => s.id === sectionIds[0]).course_id.slice(4);
    for (const id of sectionIds) {
      const section = data.sections.find(s => s.id === id);
      section.base_enrolled = section.capacity - named;
      contested.set(id, seated);
    }
    for (let k = 0; k < named; k++) {
      const occupant = competitor(), id = 'enr-' + occupant + '-' + code;
      later(awake(between(opens + HOUR, before - 16 * HOUR)), ms => {
        if (event(ms, 'occupancy.change', {change: 'enroll', occupant_ref: occupant, section_ids: bundle, enrollment_id: id})) seated.push({occupant, id});
      });
    }
    return seated;
  }
  // A competitor takes the contested section together with whatever else its course requires.
  function competitorBundle(sectionIds) {
    const i = idx(), first = i.sections.get(sectionIds[0]), all = ledger.bundlesOf(i, i.courses.get(first.course_id));
    return all.find(b => sectionIds.every(id => b.some(s => s.id === id))).map(s => s.id);
  }
  const frees = (seated, from, to) => later(awake(between(from, to)), ms => {
    const leaving = seated.shift();
    if (leaving) event(ms, 'occupancy.change', {change: 'withdraw', occupant_ref: leaving.occupant, enrollment_id: leaving.id});
  });

  // -- seat offers: answered by the person they were made to, or left to expire
  const seen = new Set();
  function offers() {
    for (const offer of data.offers.filter(o => o.status === 'live' && !seen.has(o.id))) {
      seen.add(offer.id);
      const entry = data.waitlist_entries.find(e => e.id === offer.entry_id), issued = Date.parse(offer.issued_at), expires = Date.parse(offer.expires_at);
      const latest = expires - 20 * MIN;
      const mine = entry.occupant_ref === self;
      const delay = !mine ? between(1, 20) : style.answer === 'fast' ? between(0.5, 5) : style.answer === 'slow' ? between(14, 22) : between(3, 10);
      const when = Math.min(latest, awake(issued + delay * HOUR));
      const swapping = entry.swap_from_enrollment_id !== null;
      const lapse = mine ? (style.answer === 'lapses' ? chance(0.5) : chance(swapping ? 0.1 : 0.15)) : chance(0.2);
      const refuse = !lapse && (mine ? (style.answer === 'lapses' && !swapping ? chance(0.5) : false) : chance(0.2));
      if (!lapse) {
        later(when, ms => {
          if (data.offers.find(o => o.id === offer.id).status !== 'live') return;
          if (mine) {
            const done = refuse ? call(ms, 'offer.decline', {id: offer.id}) : call(ms, 'offer.accept', {id: offer.id});
            // A seat won from the waitlist for a course the student will not finish is dropped later.
            if (done.ok && !refuse && !swapping && !plan.keep.some(([code]) => courseId(code) === entry.course_id)) dropLater(idx().courses.get(entry.course_id).code, ms);
          } else event(ms, 'occupancy.change', {change: refuse ? 'offer_decline' : 'offer_accept', occupant_ref: entry.occupant_ref, offer_id: offer.id});
        });
      }
      // Infra applies the expiry at the deadline whenever an offer is still open then.
      later(expires, ms => { if (data.offers.some(o => o.status === 'live' && queue.expired(o, iso(Math.max(ms, clock + MIN))))) event(ms, 'offers.expire', {}); });
    }
  }

  // -- the student's moves
  function take(code, ms, mustHold) {
    const planned = natural.get(code), order = planned ? [planned, ...bundles(code).filter(ids => ids.join() !== planned.join())] : bundles(code);
    let wanted = null;
    for (const ids of order) {
      const test = call(ms, 'enrollment.enroll', {section_ids: ids}, true);
      if (!test.ok) { if (!wanted && test.code === 'section_full') wanted = ids; continue; }
      const done = call(ms, 'enrollment.enroll', {section_ids: ids});
      // A section the student liked better was full: hold this one and wait to swap, keeping the place.
      if (wanted && chance(0.8)) call(soon(ms, 2, 2), 'waitlist.join', {section_ids: wanted, swap_from_enrollment_id: done.result.id});
      return true;
    }
    if (mustHold) throw new Error(t.name + ' / ' + who.key + ': ' + code + ' cannot be taken at ' + iso(clock) + ' (' + call(ms, 'enrollment.enroll', {section_ids: order[0]}, true).message + ')');
    return false;
  }
  function dropLater(code, since) {
    extras.add(code);
    if (live) return;
    const first = Math.max(since + DAY, classes + DAY), last = withdraw - 2 * HOUR;
    const when = plan.leave === 'first week' ? between(classes + DAY, classes + 6 * DAY) : between(first, Math.max(first + HOUR, last));
    later(awake(Math.min(when, last)), ms => {
      const row = held(code);
      if (row && !call(ms, 'enrollment.withdraw', {id: row.id}).ok) throw new Error(t.name + ' / ' + who.key + ': could not withdraw from ' + code);
    });
  }
  // Something extra the student could take now: not required, not done, and allowed by every rule.
  function extra(ms) {
    const wanted = new Set([...plan.keep.map(([code]) => code), ...(plan.drop || []), ...extras, ...data.student.completed_courses.map(c => c.code)]);
    const options = shuffle(data.courses.map(c => c.code).filter(code => !wanted.has(code) && !held(code)));
    for (const code of options) {
      const ids = bundles(code)[0];
      if (!allowed(ms, 'enrollment.enroll', {section_ids: ids})) continue;
      call(ms, 'enrollment.enroll', {section_ids: ids});
      dropLater(code, ms);
      return;
    }
  }

  // -- setting the term up
  const appointment = instant(addDays(t.opens, style.day), style.time) + int(0, 9) * MIN;
  // The timetable the student has in mind at the appointment: for every course they
  // will register for, the section they like best that does not clash with the others.
  const sectionOf = id => data.sections.find(s => s.id === id);
  const clashes = (ids, others) => ids.some(id => others.some(other => ledger.sectionsConflict(sectionOf(id), sectionOf(other))));
  const natural = new Map(), intended = [...plan.keep.map(([code]) => code), ...(plan.drop || [])];
  for (const code of intended) if (!course(code)) throw new Error(t.name + ' / ' + who.key + ': ' + code + ' is not offered this term');
  const place = n => {
    if (n === intended.length) return true;
    for (const ids of bundles(intended[n])) {
      if (clashes(ids, [...natural.values()].flat())) continue;
      natural.set(intended[n], ids);
      if (place(n + 1)) return true;
      natural.delete(intended[n]);
    }
    return false;
  };
  if (!place(0)) throw new Error(t.name + ' / ' + who.key + ': the courses of this term fit no timetable');
  // One required course may have that section full while another section still fits: the student holds the other and waits to swap.
  const elsewhere = code => [...natural].filter(([other]) => other !== code).flatMap(([, ids]) => ids);
  const fallback = code => bundles(code).find(ids => natural.get(code).some(id => !ids.includes(id)) && !clashes(ids, elsewhere(code)));
  const splittable = plan.keep.map(([code]) => code).filter(code => fallback(code));
  if (splittable.length && chance(0.55)) {
    const code = pick(splittable), second = fallback(code);
    const seated = fill(natural.get(code).filter(id => !second.includes(id)), appointment);
    for (let k = 0; k < 2; k++) if (chance(0.75)) frees(seated, appointment + 2 * DAY, Math.min(closes - 3 * DAY, Math.max(appointment + 4 * DAY, classes + 6 * DAY)));
  }
  // One other course is full: the student may queue for it without holding anything.
  let wish = null;
  if (chance(live ? 0.9 : 0.7)) {
    const taken = new Set([...plan.keep.map(([code]) => code), ...(plan.drop || []), ...completed.map(c => c.code)]);
    const done = new Set(completed.map(c => c.code));
    const open = data.courses.filter(c => !taken.has(c.code) && c.prerequisite_codes.every(code => done.has(code)));
    if (open.length) {
      wish = pick(open).code;
      const ids = bundles(wish)[0], seated = fill(ids.slice(-1), appointment);
      // A competitor may already be waiting ahead of the student.
      if (chance(0.4)) {
        const ahead = competitor();
        later(awake(between(opens + 20 * HOUR, appointment - 16 * HOUR)), ms => event(ms, 'occupancy.change', {change: 'waitlist_join', occupant_ref: ahead, section_ids: competitorBundle(ids.slice(-1)), entry_id: 'wl-' + ahead + '-' + wish.toLowerCase()}));
      }
      for (let k = 0; k < 2; k++) if (chance(0.7)) frees(seated, appointment + 3 * DAY, live ? end - DAY : closes - 2 * DAY);
    }
  }
  for (const [date, time, id, meetings] of RESCHEDULES[t.key]) {
    const n = RESCHEDULES[t.key].findIndex(r => r[2] === id) + 1;
    later(instant(date, time), ms => {
      event(ms, 'section.reschedule', {section_id: id, meetings}, 'evt-' + t.key + '-timetable-' + n);
      // A change that leaves the student with overlapping classes is repaired within a few days where a rule allows it.
      later(awake(ms + between(0.5, 2.5) * DAY), at => {
        const i = idx(), mine = ledger.activeEnrollments(data, self);
        for (const pair of ledger.conflictPairs(ledger.scheduleSections(i, mine))) {
          for (const sid of pair.split('|')) {
            const row = mine.find(e => e.section_ids.includes(sid)), code = i.courses.get(row.course_id).code;
            const other = bundles(code).find(ids => !ids.includes(sid) && allowed(at, 'enrollment.swap', {id: row.id, section_ids: ids}));
            if (other) { call(at, 'enrollment.swap', {id: row.id, section_ids: other}); break; }
          }
        }
      });
    });
  }

  // -- the appointment, and what follows from it
  later(appointment, ms => {
    for (const [code] of plan.keep) take(code, soon(ms), true);
    for (const code of plan.drop || []) { if (take(code, soon(ms, 1, 4), true)) dropLater(code, clock); }
    if (wish && !held(wish)) call(soon(ms, 2, 6), 'waitlist.join', {section_ids: bundles(wish)[0]});
    if (chance(style.extra)) extra(soon(ms, 2, 8));
  });
  // A second look some days later: one more course, if there is room for it.
  if (!live && chance(style.extra)) later(awake(between(appointment + 5 * DAY, Math.max(appointment + 6 * DAY, classes - 2 * DAY))), ms => extra(ms));
  // In the first days of classes the student may move to another section of a course they keep.
  if (!live && chance(style.change)) {
    later(awake(between(classes + 4 * HOUR, classes + 6 * DAY)), ms => {
      for (const [code] of plan.keep) {
        const row = held(code);
        if (!row || data.waitlist_entries.some(e => queue.waiting(e) && e.swap_from_enrollment_id === row.id)) continue;
        const other = bundles(code).find(ids => !ids.every(id => row.section_ids.includes(id)) && allowed(ms, 'enrollment.swap', {id: row.id, section_ids: ids}));
        if (other) { call(ms, 'enrollment.swap', {id: row.id, section_ids: other}); return; }
      }
    });
  }
  // Other students come and go around the student all through registration.
  for (let k = int(9, 16); k > 0; k--) {
    later(awake(between(opens + HOUR, (live ? end : closes) - DAY)), ms => {
      const occupant = competitor(), section = pick(data.sections);
      const bundle = competitorBundle([section.id]), table = ledger.seats(data);
      if (bundle.every(id => table.get(id).available > 0)) {
        const id = 'enr-' + occupant + '-' + section.course_id.slice(4);
        if (event(ms, 'occupancy.change', {change: 'enroll', occupant_ref: occupant, section_ids: bundle, enrollment_id: id}) && chance(0.45)) {
          later(awake(between(ms + DAY, (live ? end : withdraw) - 20 * HOUR)), at => event(at, 'occupancy.change', {change: 'withdraw', occupant_ref: occupant, enrollment_id: id}));
        }
      } else event(ms, 'occupancy.change', {change: 'waitlist_join', occupant_ref: occupant, section_ids: bundle, entry_id: 'wl-' + occupant + '-' + section.course_id.slice(4)});
    });
  }
  if (!live) {
    // The day adding closes: anything still required is taken, and the queues are emptied.
    later(closes - between(5, 8) * HOUR, ms => {
      for (const [code] of plan.keep) if (!held(code)) take(code, soon(ms), true);
      for (const entry of ownWaiting()) call(soon(ms, 1, 4), 'waitlist.leave', {id: entry.id});
    });
    later(closes - 90 * MIN, ms => {
      for (let guard = 0; guard < 200; guard++) {
        const entry = data.waitlist_entries.find(e => e.occupant_ref !== self && queue.waiting(e));
        if (!entry) return;
        event(soon(ms, 1, 1), 'occupancy.change', {change: 'waitlist_leave', occupant_ref: entry.occupant_ref, entry_id: entry.id});
      }
    });
  }

  // -- run it
  for (;;) {
    agenda.sort((a, b) => a.ms - b.ms || a.n - b.n);
    const next = agenda.shift();
    if (!next || next.ms > end) break;
    next.run(next.ms);
    offers();
  }
  if (clock > end) throw new Error(t.name + ' / ' + who.key + ': history runs past the ledger\'s own date');
  return {data, now: iso(end), stats, live};
}

// ---- checks every seed must pass ----------------------------------------------------------
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
function verify(t, who, built) {
  const {data, now, live} = built, plan = who.terms[t.key], label = t.name + ' / ' + who.key;
  const problem = message => { throw new Error(label + ': ' + message); };
  if (!seedValid(data)) problem('does not match the seed schema');
  plugin.validateSeed({app_id: APP, role: 'infra', binding, virtual_now: now}, data);
  if (plugin.records(data).length !== plugin.objects(data).length) problem('records and objects disagree');
  // Every instant is written with the zone's own offset for that day.
  for (const stamp of JSON.stringify(data).match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?/g) || []) {
    if (iso(Date.parse(stamp)) !== stamp) problem('timestamp ' + stamp + ' is not written in ' + ZONE + ' time');
  }
  const ahead = ledger.aheadOfClock(data, now);
  if (ahead !== null) problem('holds a record dated ' + ahead + ', after its own date ' + now);
  if (queue.recheck({virtual_now: now}, JSON.parse(JSON.stringify(data))).length) problem('a queued entry could be offered a seat at ' + now);
  if (data.offers.some(o => o.status === 'live' && queue.expired(o, now))) problem('an offer is past its deadline and has not been closed');
  const held = ledger.activeEnrollments(data, who.id).map(e => data.courses.find(c => c.id === e.course_id).code).sort();
  const expected = plan.keep.map(([code]) => code).sort();
  if (!live && JSON.stringify(held) !== JSON.stringify(expected)) problem('ends holding ' + held.join(', ') + ' instead of ' + expected.join(', '));
  if (live && expected.some(code => !held.includes(code))) problem('does not hold ' + expected.join(', '));
  if (!live && data.waitlist_entries.some(e => queue.waiting(e))) problem('a waitlist entry is still open after the term');
  const overlap = ledger.conflictPairs(ledger.scheduleSections(ledger.index(data), ledger.activeEnrollments(data, who.id)));
  if (overlap.size) problem('ends with overlapping classes: ' + [...overlap].join(', '));
  // Everything the student did is in the ledger as a receipt, so it can be read back.
  if (data.receipts.length !== built.stats.own_calls) problem('receipts and the student\'s committed calls disagree');
}

// ---- output ------------------------------------------------------------------------------
const text = data => '{\n' + Object.entries(data).map(([key, value]) => '  ' + JSON.stringify(key) + ': '
  + (Array.isArray(value) && value.length ? '[\n' + value.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]' : JSON.stringify(value))).join(',\n') + '\n}\n';
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

function outputs() {
  const files = [], seeds = [];
  for (const who of STUDENTS) {
    let completed = who.before.map(([code, grade]) => ({...titled(code), term: 'Fall 2024', grade}));
    for (const t of TERMS) {
      // The four packaged accounts start the packaged term with exactly the record their packaged seeds state.
      if (t.key === PACKAGED_TERM && who.packaged) {
        const packaged = PACKAGED_STUDENTS[who.key].student;
        if (JSON.stringify(packaged.completed_courses) !== JSON.stringify(completed)) throw new Error(who.key + ': the history does not reach the packaged academic record');
        if (packaged.name !== who.name || packaged.program !== who.program || packaged.credit_limit !== who.credit_limit) throw new Error(who.key + ': the student differs from the packaged seeds');
      }
      if (!who.terms[t.key]) continue;
      const built = simulate(t, who, completed);
      verify(t, who, built);
      const file = OUT + '/seeds/' + t.key + '-' + who.key + '.json', body = text(built.data);
      files.push({file, text: body});
      seeds.push({
        term_id: t.id, term: t.name, account_id: who.account_id, student_id: who.id, file: 'seeds/' + t.key + '-' + who.key + '.json', virtual_now: built.now,
        state: built.live ? 'registration open' : 'term closed to changes', records: plugin.records(built.data).length,
        own_receipts: built.data.receipts.length, own_notices: built.data.notices.length, events_applied: built.stats.events,
        completed_in_term: built.live ? [] : who.terms[t.key].keep.map(([code]) => code), sha256: sha256(body)
      });
      if (!built.live) completed = [...completed, ...who.terms[t.key].keep.map(([code, grade]) => ({...titled(code), term: t.name, grade}))];
    }
  }
  const order = TERMS.map(t => t.id);
  seeds.sort((a, b) => order.indexOf(a.term_id) - order.indexOf(b.term_id) || a.account_id.localeCompare(b.account_id));
  const index = {
    description: 'Evaluation history for University Course Registration: six terms from Winter 2025 to Fall 2026, and registration for Winter 2027 up to the end of 2026, '
      + 'for six synthetic students. Each file is a complete seed for one student and one term. Load it with env.load_seed as data, together with binding.json from '
      + 'this directory, fixtures/policies.json and the seed\'s virtual_now, and without a bundle. All records are synthetic.',
    generator: {script: 'dev/generate-evaluation.cjs', version: VERSION, seed: SEED},
    timezone: ZONE,
    terms: TERMS.map(t => ({id: t.id, name: t.name, ...termRecord(t).registration, classes_start: t.classes, courses: offered(t).length, sections: offered(t).reduce((n, c) => n + c[5].length, 0),
      timetable_events: RESCHEDULES[t.key].map((r, n) => 'evt-' + t.key + '-timetable-' + (n + 1))})),
    students: STUDENTS.map(s => ({account_id: s.account_id, student_id: s.id, name: s.name, program: s.program, in_packaged_fixtures: Boolean(s.packaged),
      completed_before_2025: s.before.map(([code]) => code), style: s.style})),
    seeds
  };
  // The manifest of this dataset, next to the manifest of the packaged seeds.
  const manifest = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'university-course-registration-evaluation-history',
    version: VERSION,
    description: 'Evaluation history for University Course Registration, 2025-01-01 through 2026-12-31: ' + seeds.length + ' seeds, one per student and term, for '
      + STUDENTS.length + ' synthetic students over ' + TERMS.length + ' terms of one fictional university. The files, how to load and query them, and the date-coverage report are in '
      + OUT + '/ (README.md, index.json, coverage.md). Separate from the small packaged seeds that contribution/dataset.json describes. Not derived from any real institution\'s catalog or student records.',
    record_source_ids: ['generated-evaluation-history'],
    sources: [{
      source_id: 'generated-evaluation-history', kind: 'synthetic',
      description: 'Written by the package\'s own generator. What each student takes and completes per term is hand-authored; when and how they register comes from a fixed-seed generator '
        + 'and a fixed style per student. Every ledger row is produced by running the App\'s handlers, the student\'s actions as tool calls and everything else as Infra events.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'deterministic script', tool: 'dev/generate-evaluation.cjs', tool_version: VERSION, seed: SEED,
        parameters: {seeds: seeds.length, students: STUDENTS.length, terms: TERMS.length, time_zone: ZONE, first_term: TERMS[0].name, last_term: TERMS.at(-1).name}}
    }],
    transformations: ['Timestamps are written with the university\'s UTC offset on that day (' + ZONE + ') and record IDs are assigned by the App as each action is replayed.'],
    expected_counts: {records: seeds.reduce((n, s) => n + s.records, 0), assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'expected_counts.records is the total over all seed files; each file is loaded on its own and index.json gives its count and hash. '
      + 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
  files.push({file: OUT + '/binding.json', text: JSON.stringify(binding, null, 2) + '\n'});
  files.push({file: OUT + '/index.json', text: JSON.stringify(index, null, 2) + '\n'});
  files.push({file: 'contribution/dataset.evaluation.json', text: JSON.stringify(manifest, null, 2) + '\n'});
  return files;
}

function drift() {
  const made = outputs(), expected = new Set(made.map(o => path.basename(o.file)));
  const changed = made.filter(o => { const file = path.join(root, o.file); return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text; }).map(o => o.file);
  const dir = path.join(root, OUT, 'seeds');
  const stray = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => !expected.has(f)).map(f => OUT + '/seeds/' + f) : [];
  return [...changed, ...stray];
}

module.exports = {VERSION, SEED, ZONE, TERMS, STUDENTS, outputs, drift, iso, wall};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) {
      console.error('Evaluation history drift: ' + changed.join(', ') + '. Run: node dev/generate-evaluation.cjs');
      process.exitCode = 1;
    } else console.log('Evaluation history matches dev/generate-evaluation.cjs.');
  } else {
    const made = outputs();
    fs.mkdirSync(path.join(root, OUT, 'seeds'), {recursive: true});
    for (const o of made) fs.writeFileSync(path.join(root, o.file), o.text);
    console.log('Wrote ' + (made.length - 1) + ' files to ' + OUT + '/ and contribution/dataset.evaluation.json (generator ' + VERSION + ', seed ' + SEED + ').');
  }
}
