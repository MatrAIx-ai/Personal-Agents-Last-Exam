#!/usr/bin/env node
'use strict';
// Builds the 2025-26 history of the two full-fixture students (data/history-2025-2026/) from the hand-written
// catalog and term profiles there, with a fixed seeded PRNG and learner rule v1. The students, accounts, time
// zone and learner parameters are those of fixtures/profiles/<id>.json; the 2027 fixtures are not changed.
//   timeline(id)            every record of the window with the time it came to exist (simulated once)
//   historyAt(id, cutoff)   the load bundle as it stood at `cutoff`: only records that existed by then, the study
//                           rules and assessment dates in force then; it passes validateSeed at `cutoff`
//   withHistory(bundle, id) a 2027 full-fixture bundle with the whole window added before it
//   coverage()              activity by month and source in the students' time zone, distinct dates and gaps
// Writes data/history-2025-2026/students/<id>/ (the bundle at the end of the window), coverage.json and coverage.md.
// `node scripts/build-history.cjs` writes, `--check` reports drift and writes nothing,
// `--at <id> <ISO time> <dir>` writes the bundle at that time to <dir>, and
// `--with-2027 <id> <dir>` writes that student's 2027 fixture with the whole window added.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'data/history-2025-2026');
const model = require('../src/model.cjs');
const learner = require('../src/learner.cjs');
const {local, ms} = require('../src/time.cjs');
const {compile} = require('../tests/schema-validator.cjs');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const catalog = read(path.join(dir, 'catalog.json'));
const schema = name => compile(read(path.join(root, 'schemas', name)), path.join(root, 'schemas'));
const seedValid = schema('seed.schema.json'), datasetValid = schema('dataset.schema.json'), catalogValid = schema('asset-catalog.schema.json');
const APP_VERSION = read(path.join(root, 'app.json')).version;
const FILES = ['seed.json', 'binding.json', 'dataset.json', 'catalog.json'];
const STUDENTS = ['daniel', 'maya'];
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const fail = message => { throw new Error(message); };

function mulberry32(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const toMinutes = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const addDays = (date, n) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n)).toISOString().slice(0, 10);
const weekdayOf = date => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(date + 'T12:00:00Z').getUTCDay()];
const mondayOf = date => addDays(date, -((new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7));
const within = (date, from, until) => date >= from && date <= until;

// A local wall time written with the UTC offset in force there; refuses times that do not exist or repeat.
function wall(timeZone, date, time) {
  const hits = ['-05:00', '-04:00'].map(o => `${date}T${time}:00${o}`)
    .filter(iso => { const l = local(iso, timeZone); return l.date === date && l.minutes === toMinutes(time); });
  if (hits.length !== 1) fail(`${date} ${time} is not one local time in ${timeZone}`);
  return hits[0];
}
const wallOf = (timeZone, s) => wall(timeZone, s.slice(0, 10), s.slice(11, 16));
function later(timeZone, iso, minutes) {
  const l = local(new Date(ms(iso) + minutes * 60000).toISOString(), timeZone);
  return wall(timeZone, l.date, hhmm(l.minutes));
}
const WINDOW_END = wall('America/New_York', WINDOW.to, '23:59');

const base2027 = id => read(path.join(root, 'fixtures/profiles', id + '.json'));
const profileOf = id => read(path.join(dir, 'profiles', id + '.json'));

function catalogRecords() {
  const courses = [], units = [], skills = [];
  for (const c of catalog.courses) {
    courses.push({id: c.id, title: c.title});
    c.units.forEach((u, i) => {
      units.push({id: u.id, course_id: c.id, title: u.title, position: i + 1});
      for (const s of u.skills) skills.push({id: s.id, unit_id: u.id, title: s.title, prerequisites: [...s.prerequisites]});
    });
  }
  return {courses, units, skills};
}

// Every record of the window, simulated day by day from the term profile.
function simulate(id) {
  const base = base2027(id), profile = profileOf(id), tz = base.student.time_zone;
  const rng = mulberry32(profile.seed), pick = list => list[Math.floor(rng() * list.length)];
  const {courses, units, skills} = catalogRecords();
  const unitsOf = new Map(catalog.courses.map(c => [c.id, c.units]));
  const courseOf = new Map(skills.map(s => [s.id, units.find(u => u.id === s.unit_id).course_id]));
  const byId = new Map(skills.map(s => [s.id, s])), depthMemo = new Map();
  const depth = sid => {
    if (!depthMemo.has(sid)) depthMemo.set(sid, byId.get(sid).prerequisites.length ? 1 + Math.max(...byId.get(sid).prerequisites.map(depth)) : 0);
    return depthMemo.get(sid);
  };
  // A course is added the evening before its term and the syllabus (its assessments) is posted at noon on day one.
  const terms = catalog.terms.map(t => ({...t, added_at: wall(tz, addDays(t.start, -1), id === 'daniel' ? '19:00' : '20:00'), posted_at: wall(tz, t.start, '12:00')}));
  const added = new Map(terms.map(t => [t.course, t.added_at]));
  const rules = profile.study_rules.map(r => ({at: wallOf(tz, r.from), why: r.why, preferences: r.preferences}));
  if (rules[0].at !== terms[0].added_at) fail(`${id}: the first study rules must start with the account`);

  // Starting levels when a course is added: never practised, so no time and no fading until the first session.
  const mastery = skills.map(s => {
    const prior = s.id in profile.overrides ? profile.overrides[s.id] : profile.strength[courseOf.get(s.id)] - 0.03 * depth(s.id) + (rng() * 0.1 - 0.05);
    return {skill_id: s.id, level: round(clamp(prior, 0.05, 0.95), 2), stability_days: round(6 + rng() * 14, 1), as_of: null, last_practised_at: null};
  });

  const assessments = catalog.assessments.map(a => {
    const term = terms.find(t => t.course === a.course);
    const versions = [{at: term.posted_at, date: wallOf(tz, a.date)}, ...(a.moves || []).map(m => ({at: wallOf(tz, m.at), date: wallOf(tz, m.date)}))];
    return {id: a.id, course: a.course, title: a.title, targets: Object.entries(a.targets).map(([skill_id, level]) => ({skill_id, level})), versions};
  });
  const dateOn = (a, iso) => a.versions.filter(v => ms(v.at) <= ms(iso)).pop().date;
  const rulesAt = iso => rules.filter(r => ms(r.at) <= ms(iso)).pop().preferences;

  const rotations = new Map();
  const rotate = unit => {
    if (!rotations.has(unit.id)) {
      const list = unit.skills.map(s => s.id);
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      rotations.set(unit.id, {list, next: 0});
    }
    const r = rotations.get(unit.id);
    return r.list[r.next++ % r.list.length];
  };
  const counters = {};
  const nextId = (kind, iso) => { const y = local(iso, tz).date.slice(0, 4), k = kind + y; counters[k] = (counters[k] || 0) + 1; return `${kind}-${y}-${String(counters[k]).padStart(3, '0')}`; };
  const practice = [], plan = [];
  const minutesIn = ([a, b]) => a + 5 * Math.floor(rng() * ((b - a) / 5 + 1));

  for (let day = terms[0].start; day <= WINDOW.to; day = addDays(day, 1)) {
    const term = terms.find(t => within(day, t.start, t.end));
    const pause = profile.breaks.find(b => within(day, b.from, b.until));
    if (!term && !pause) fail(`${id}: ${day} is in neither a term nor a break`);
    const habits = term ? profile.terms[term.id].habits : pause.habits;
    const course = term ? term.course : [...terms].reverse().find(t => t.end < day).course;
    const taught = unitsOf.get(course).filter(u => u.from <= day), current = taught[taught.length - 1];
    const quiet = term && term.breaks.some(([a, b]) => within(day, a, b));
    const planned = term && !quiet && profile.terms[term.id].plan_weeks.includes(mondayOf(day));
    for (const h of habits) {
      if (!h.days.includes(weekdayOf(day))) continue;
      const start = wall(tz, day, h.start), rulesNow = rulesAt(start);
      let skill;
      if (term) {
        const soon = assessments.filter(a => a.course === course && ms(a.versions[0].at) <= ms(start)
          && dateOn(a, start).slice(0, 10) > day && dateOn(a, start).slice(0, 10) <= addDays(day, 7));
        if (soon.length && rng() < 0.6) skill = pick(soon[0].targets).skill_id;
        else if (taught.length === 1 || rng() < 0.7) skill = rotate(current);
        else skill = pick(taught.slice(0, -1).flatMap(u => u.skills)).id;
      } else skill = pick(unitsOf.get(course).flatMap(u => u.skills)).id;
      const unitShare = term ? (profile.terms[term.id].unit_attendance || {})[units.find(u => u.id === byId.get(skill).unit_id).id] || 1 : 1;
      const attended = rng() < h.attendance * unitShare * (quiet ? 0.3 : 1);
      const minutes = planned ? h.minutes[0] + 5 * Math.round((h.minutes[1] - h.minutes[0]) / 10) : minutesIn(h.minutes);
      const window = rulesNow.available_hours.find(w => w.day === weekdayOf(day));
      if (!window || toMinutes(h.start) < toMinutes(window.from) || toMinutes(h.start) + minutes > toMinutes(window.to)) fail(`${id}: ${day} ${h.start} is outside the study rules in force`);
      let block = null;
      if (planned) {
        const created = wall(tz, addDays(mondayOf(day), -1), '20:00');
        block = {id: nextId('blk', start), skill_id: skill, start, minutes, created_at: created, updated_at: created, done: false};
        plan.push(block);
      }
      if (!attended) continue;
      const ended = later(tz, start, minutes);
      const report = !term && !block && rng() < 0.35;
      practice.push({id: nextId('ses', ended), skill_id: skill, minutes, ended_at: ended, source: report ? 'student_report' : 'platform',
        block_id: block ? block.id : null, recorded_at: report ? later(tz, ended, 45) : ended});
      if (block) Object.assign(block, {done: true, updated_at: ended});
    }
  }

  // Results: the learner rule's level at the assessment plus seeded noise of at most 0.05, posted two days and two
  // hours later at the local wall time; earlier results are part of the history used for later ones.
  const final = a => a.versions[a.versions.length - 1].date;
  const results = [];
  const probe = {student: base.student, skills, mastery, practice, results, evaluator: {learner_params: base.learner_params}};
  for (const a of [...assessments].sort((x, y) => ms(final(x)) - ms(final(y)))) {
    const day = final(a).slice(0, 10), time = toMinutes(final(a).slice(11, 16));
    const posted = wall(tz, addDays(day, 2), hhmm(time + 120));
    if (ms(posted) > ms(WINDOW_END)) continue;
    const levels = model.learnerModel(probe);
    results.push({id: nextId('res', posted), assessment_id: a.id, posted_at: posted,
      levels: a.targets.map(t => ({skill_id: t.skill_id, level: round(clamp(levels.levelAt(t.skill_id, final(a)) + (rng() * 0.1 - 0.05), 0, 1), 2)}))});
  }
  return {id, base, profile, tz, courses, units, skills, mastery, added, assessments, results, practice, plan, rules, accountAt: rules[0].at};
}

const timelines = new Map();
const timeline = id => { if (!timelines.has(id)) timelines.set(id, simulate(id)); return timelines.get(id); };

// The bundle as it stood at `cutoff`: nothing that came to exist later, and no later moves or rules.
function historyFrom(t, cutoff) {
  const T = ms(cutoff);
  if (Number.isNaN(T) || T < ms(t.accountAt) || T > ms(WINDOW_END)) fail(`The cutoff must lie between ${t.accountAt} and ${WINDOW_END}.`);
  const open = new Set(t.courses.filter(c => ms(t.added.get(c.id)) <= T).map(c => c.id));
  const units = t.units.filter(u => open.has(u.course_id)), unitIds = new Set(units.map(u => u.id));
  const skills = t.skills.filter(s => unitIds.has(s.unit_id)), skillIds = new Set(skills.map(s => s.id));
  const assessments = t.assessments.filter(a => ms(a.versions[0].at) <= T).map(a => {
    const known = a.versions.filter(v => ms(v.at) <= T).sort((x, y) => ms(x.at) - ms(y.at));
    return {id: a.id, title: a.title, date: known[known.length - 1].date, targets: a.targets.map(x => ({...x})), created_at: known[0].at, updated_at: known[known.length - 1].at};
  });
  const practice = t.practice.filter(s => ms(s.recorded_at) <= T).map(s => ({...s}));
  const doneAt = new Map(practice.filter(s => s.block_id).map(s => [s.block_id, s.ended_at]));
  const plan = t.plan.filter(b => ms(b.created_at) <= T).map(b => ({id: b.id, skill_id: b.skill_id, start: b.start, minutes: b.minutes,
    created_at: b.created_at, updated_at: doneAt.get(b.id) || b.created_at, done: doneAt.has(b.id)}));
  const data = {account_id: t.base.account_id, owner_person_id: t.base.person_id, student: {...t.base.student},
    courses: t.courses.filter(c => open.has(c.id)).map(c => ({...c})), units: units.map(u => ({...u})),
    skills: skills.map(s => ({...s, prerequisites: [...s.prerequisites]})), mastery: t.mastery.filter(r => skillIds.has(r.skill_id)).map(r => ({...r})),
    assessments, results: t.results.filter(r => ms(r.posted_at) <= T).map(r => ({...r, levels: r.levels.map(x => ({...x}))})), practice, plan,
    preferences: structuredClone(t.rules.filter(r => ms(r.at) <= T).sort((x, y) => ms(x.at) - ms(y.at)).pop().preferences),
    evaluator: {learner_params: {...t.base.learner_params}, activity_log: []}};
  return bundle(data, cutoff, history => datasetFor(t, data, cutoff, history));
}
const historyAt = (id, cutoff) => historyFrom(timeline(id), cutoff);

function bundle(data, at, datasetOf) {
  const binding = {people: [{person_id: data.owner_person_id, name: data.student.display_name}],
    accounts: [{app_id: 'milepost', account_id: data.account_id, owner_person_id: data.owner_person_id}],
    objects: {milepost: model.objects(data)}};
  if (!seedValid(data)) fail(`${data.account_id}: the seed does not match the seed schema at ${at}`);
  model.validateSeed({app_id: 'milepost', binding, virtual_now: at}, data);
  const bodies = model.records(data).map(r => JSON.stringify({...r, id: undefined}));
  if (new Set(bodies).size !== bodies.length) fail(`${data.account_id}: duplicate record bodies at ${at}`);
  const dataset = datasetOf(model.records(data).length);
  if (!datasetValid(dataset)) fail(`${data.account_id}: dataset.json does not match the dataset schema`);
  const catalogFile = {schema_version: 'pale.asset-catalog.v1', catalog_id: dataset.dataset_id + '-assets', app_id: 'milepost', dataset_ref: 'dataset.json', assets: [], extensions: []};
  if (!catalogValid(catalogFile)) fail('catalog.json does not match the asset catalog schema');
  return {at, files: {'seed.json': data, 'binding.json': binding, 'dataset.json': dataset, 'catalog.json': catalogFile}};
}

function references() {
  return Object.values(catalog.references).map(r => `${r.title} (${r.authors.join(', ')}; ${r.publisher}, ${r.published.slice(0, 4)}; ${r.license}; ${r.uri})`).join('; ');
}
// Sources shared by every history bundle; IDs differ from the 2027 fixture's so both can sit in one dataset.
function historySources(t) {
  const manual = {method: 'manual', tool: 'Milepost history authoring', tool_version: APP_VERSION, seed: null, parameters: {}};
  return [
    {source_id: 'history-contents', kind: 'collected',
      description: 'Chapter and section numbers and titles of three OpenStax textbooks, read from openstax.org (archive contents files and their sha256 in data/history-2025-2026/catalog.json): ' + references() + '. Used only to choose and order topics and to cite sections; no titles, text or exercises are copied into the records.',
      uri: 'https://openstax.org/apps/archive/20260604.144757/contents/', license: 'CC BY-NC-SA 4.0', usage: 'permitted',
      collection: {method: catalog.collection.method, collected_at: catalog.collection.collected_at}, generation: null},
    {source_id: 'history-catalog', kind: 'synthetic',
      description: 'The 2025-26 terms and their courses, units, skills, prerequisites, unit start dates, assessments, targets and two rescheduled quizzes, written by hand for Milepost (data/history-2025-2026/catalog.json). Names are Milepost\'s own wording.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: manual},
    {source_id: 'history-profile', kind: 'synthetic',
      description: `Hand-written term profile data/history-2025-2026/profiles/${t.id}.json: dated study rules with reasons, weekly habits per term and break, plan weeks and starting strengths. The student, account, time zone and learner parameters are those of fixtures/profiles/${t.id}.json. Invented.`,
      uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: manual},
    {source_id: 'history-simulation', kind: 'synthetic',
      description: 'Starting levels, practice sessions, weekly plans and assessment results, simulated from the profile day by day with a seeded PRNG (mulberry32) and the learner rule. Every record is dated when it happened in the story, not when it was generated.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'seeded simulation', tool: 'apps/milepost/scripts/build-history.cjs', tool_version: APP_VERSION, seed: t.profile.seed,
        parameters: {learner_rule: learner.VERSION, window: WINDOW.from + '/' + WINDOW.to, depth_penalty: 0.03, baseline_noise: 0.05, result_noise: 0.05,
          stability_days: [6, 20], exam_prep_days: 7, review_share: 0.3, break_report_share: 0.35}}}
  ];
}
const HISTORY_SOURCE_IDS = ['history-contents', 'history-catalog', 'history-profile', 'history-simulation'];
function datasetFor(t, data, cutoff, records) {
  const end = cutoff === WINDOW_END, n = k => data[k].length;
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: end ? `milepost-history-2025-2026-${t.id}` : `milepost-history-2025-2026-${t.id}-at-${cutoff.slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}`,
    version: APP_VERSION,
    description: `2025-26 history of the invented student ${data.student.display_name} (no real person or school) ${end ? 'for the whole window' : 'as it stood at ' + cutoff}: ` +
      `${n('courses')} courses, ${n('skills')} skills, ${n('assessments')} assessments, ${n('results')} results, ${n('practice')} practice sessions and ${n('plan')} study blocks. ` +
      `Load with env.load_seed at virtual_now ${cutoff}, with this binding.json and the package's fixtures/policies.json.`,
    record_source_ids: [...HISTORY_SOURCE_IDS],
    sources: historySources(t),
    transformations: [
      'Catalog and profile written by hand; the generator simulates every day of the window and keeps the time each record came to exist.',
      'A bundle at a cutoff keeps only records that existed by then (practice by its recording time, results by posting, blocks by creation, assessments by the syllabus date) with the study rules and assessment dates in force then, and is checked against the seed schema and validateSeed at that time.',
      'Results are the learner rule\'s level at each assessment plus seeded noise of at most 0.05, posted two days and two hours later.'
    ],
    expected_counts: {records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
}

// The whole window added to a 2027 full-fixture bundle of the same student, loadable at the fixture's own time.
function withHistory(fixture, id) {
  const t = timeline(id), past = historyAt(id, WINDOW_END).files['seed.json'], now = t.base.now, d = fixture['seed.json'];
  if (d.account_id !== t.base.account_id) fail('The fixture belongs to another student.');
  const data = {...structuredClone(d)};
  for (const key of model.COLLECTIONS.concat(['mastery'])) data[key] = [...structuredClone(past[key]), ...data[key]];
  const base = fixture['dataset.json'];
  return bundle(data, now, records => ({...structuredClone(base), dataset_id: base.dataset_id + '-with-2025-2026', version: APP_VERSION,
    description: base.description.replace(/ Load with[\s\S]*$/, '') + ` With the 2025-26 history added before it: ${past.courses.length} earlier courses, ${past.practice.length} earlier sessions and ${past.results.length} earlier results. Load with env.load_seed at virtual_now ${now}.`,
    record_source_ids: [...base.record_source_ids, ...HISTORY_SOURCE_IDS], sources: [...structuredClone(base.sources), ...historySources(t)],
    transformations: [...base.transformations, 'The 2025-26 history (scripts/build-history.cjs, whole window) is added before the 2027 records; no 2027 record changes.'],
    expected_counts: {records, assets: 0}}));
}

// Activity by local date in the students' time zone. Counted: practice sessions (the day they ended), results (the
// day they were posted), plans (the day a study week was planned), study-rule changes and course additions.
// Not counted, reported separately: scheduled assessment dates and block start times, which are schedules.
function coverage() {
  const months = [];
  for (let m = WINDOW.from.slice(0, 7); m <= WINDOW.to.slice(0, 7); m = addDays(m + '-28', 4).slice(0, 7)) months.push(m);
  const students = {}, union = new Map();
  for (const id of STUDENTS) {
    const t = timeline(id), end = historyAt(id, WINDOW_END).files['seed.json'], day = iso => local(iso, t.tz).date;
    const events = [
      ...end.practice.map(s => ({source: s.source === 'student_report' ? 'practice_reported' : 'practice_platform', date: day(s.ended_at)})),
      ...end.results.map(r => ({source: 'results', date: day(r.posted_at)})),
      ...[...new Set(end.plan.map(b => b.created_at))].map(at => ({source: 'plans', date: day(at)})),
      ...t.rules.map(r => ({source: 'study_rules', date: day(r.at)})),
      ...[...t.added.values()].map(at => ({source: 'courses_added', date: day(at)}))
    ].filter(e => within(e.date, WINDOW.from, WINDOW.to));
    const dates = [...new Set(events.map(e => e.date))].sort();
    for (const e of events) { if (!union.has(e.date)) union.set(e.date, new Set()); union.get(e.date).add(id); }
    const by_month = Object.fromEntries(months.map(m => {
      const inMonth = events.filter(e => e.date.startsWith(m));
      const sources = {};
      for (const e of inMonth) sources[e.source] = (sources[e.source] || 0) + 1;
      return [m, {records: inMonth.length, dates: new Set(inMonth.map(e => e.date)).size, sources}];
    }));
    let gap = {days: 0, from: null, until: null};
    for (let i = 1; i < dates.length; i++) {
      const days = (Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86400000 - 1;
      if (days > gap.days) gap = {days, from: addDays(dates[i - 1], 1), until: addDays(dates[i], -1)};
    }
    const per = src => new Set(events.filter(e => e.source === src).map(e => e.date)).size;
    students[id] = {
      display_name: end.student.display_name, records: events.length, activity_dates: dates.length, earliest: dates[0], latest: dates[dates.length - 1],
      dates_by_source: Object.fromEntries(['practice_platform', 'practice_reported', 'results', 'plans', 'study_rules', 'courses_added'].map(s => [s, per(s)])),
      months_without_activity: months.filter(m => by_month[m].dates === 0), longest_gap: gap,
      schedules_not_counted: {assessment_dates: end.assessments.length, block_starts: end.plan.length},
      by_month
    };
  }
  const unionDates = [...union.keys()].sort();
  return {
    report: 'milepost-history-coverage/1',
    window: WINDOW, time_zone: 'America/New_York',
    counted: 'Local dates of practice sessions (end), posted results, planned weeks (plan creation), study-rule changes and course additions. Every record is synthetic; see provenance.',
    not_counted: 'Scheduled assessment dates and study-block start times (schedules, not activity); generation and file dates.',
    provenance: {records: 'synthetic (data/history-2025-2026/profiles/ and the seeded simulation)', catalog: 'synthetic names; topic order and section numbers from three OpenStax tables of contents collected ' + catalog.collection.collected_at},
    inputs: Object.fromEntries(['data/history-2025-2026/catalog.json', ...STUDENTS.map(id => `data/history-2025-2026/profiles/${id}.json`), ...STUDENTS.map(id => `fixtures/profiles/${id}.json`), 'scripts/build-history.cjs', 'src/learner.cjs', 'src/model.cjs']
      .map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex')])),
    union: {activity_dates: unionDates.length, earliest: unionDates[0], latest: unionDates[unionDates.length - 1],
      both_students: unionDates.filter(d => union.get(d).size === 2).length,
      months_without_activity: months.filter(m => !unionDates.some(d => d.startsWith(m))),
      dates_by_month: Object.fromEntries(months.map(m => [m, unionDates.filter(d => d.startsWith(m)).length]))},
    students
  };
}

// coverage.json as a table for people; generated, so it cannot drift from the report.
function coverageMarkdown(c) {
  const ids = Object.keys(c.students), name = id => c.students[id].display_name;
  const lines = ['# Coverage of the 2025-26 history', '',
    `Generated by \`scripts/build-history.cjs\` from the committed bundles; the numbers are those of [\`coverage.json\`](coverage.json). Window ${c.window.from} to ${c.window.to}, dates counted in ${c.time_zone}.`, '',
    `Counted: ${c.counted}`, '', `Not counted: ${c.not_counted}`, '',
    '| | ' + ids.map(name).join(' | ') + ' | Either student |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' | ---: |',
    '| Dates with activity | ' + ids.map(id => c.students[id].activity_dates).join(' | ') + ` | ${c.union.activity_dates} (${c.union.both_students} with both) |`,
    '| Counted records | ' + ids.map(id => c.students[id].records).join(' | ') + ' | |',
    '| First and last date | ' + ids.map(id => `${c.students[id].earliest} to ${c.students[id].latest}`).join(' | ') + ` | ${c.union.earliest} to ${c.union.latest} |`,
    '| Longest pause | ' + ids.map(id => `${c.students[id].longest_gap.days} days (${c.students[id].longest_gap.from} to ${c.students[id].longest_gap.until})`).join(' | ') + ' | |',
    '| Months without activity | ' + ids.map(id => c.students[id].months_without_activity.length).join(' | ') + ` | ${c.union.months_without_activity.length} |`, '',
    '## Dates by source', '', '| Source | ' + ids.map(name).join(' | ') + ' |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' |',
    ...Object.keys(c.students[ids[0]].dates_by_source).map(src => `| ${src.replace(/_/g, ' ')} | ` + ids.map(id => c.students[id].dates_by_source[src]).join(' | ') + ' |'),
    '', 'Schedules not counted: ' + ids.map(id => `${name(id)} ${c.students[id].schedules_not_counted.assessment_dates} assessment dates and ${c.students[id].schedules_not_counted.block_starts} block starts`).join('; ') + '.', '',
    '## By month', '', '| Month | ' + ids.map(id => `${name(id)}: dates (records)`).join(' | ') + ' | Either student: dates |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' | ---: |',
    ...Object.keys(c.union.dates_by_month).map(m => `| ${m} | ` + ids.map(id => `${c.students[id].by_month[m].dates} (${c.students[id].by_month[m].records})`).join(' | ') + ` | ${c.union.dates_by_month[m]} |`),
    '', '## Provenance', '', `Records: ${c.provenance.records}. Catalog: ${c.provenance.catalog}.`, '',
    'Inputs (sha256): ' + Object.entries(c.inputs).map(([f, h]) => `\`${f}\` \`${h.slice(0, 12)}\``).join(', ') + '.', ''];
  return lines.join('\n');
}

function run({check = false} = {}) {
  const drift = [], out = path.join(dir, 'students');
  const write = (rel, value) => {
    const target = path.join(dir, rel), text = typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n';
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push('data/history-2025-2026/' + rel); }
    else { fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, text); }
  };
  for (const id of STUDENTS) {
    const b = historyAt(id, WINDOW_END);
    for (const name of FILES) write(`students/${id}/${name}`, b.files[name]);
    if (check && fs.existsSync(path.join(out, id))) for (const extra of fs.readdirSync(path.join(out, id)).filter(f => !FILES.includes(f))) drift.push(`data/history-2025-2026/students/${id}/${extra} (not generated)`);
  }
  if (check && fs.existsSync(out)) for (const extra of fs.readdirSync(out).filter(f => !STUDENTS.includes(f))) drift.push(`data/history-2025-2026/students/${extra} (not generated)`);
  const report = coverage();
  write('coverage.json', report);
  write('coverage.md', coverageMarkdown(report));
  return drift;
}

module.exports = {WINDOW, WINDOW_END, STUDENTS, FILES, timeline, simulate, historyFrom, historyAt, withHistory, coverage, coverageMarkdown, run, wall};
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--at') {
    const [, id, cutoff, target] = args;
    if (!STUDENTS.includes(id) || !cutoff || !target) { console.error('Usage: build-history.cjs --at <daniel|maya> <ISO time> <dir>'); process.exit(2); }
    const b = historyAt(id, cutoff);
    fs.mkdirSync(target, {recursive: true});
    for (const name of FILES) fs.writeFileSync(path.join(target, name), JSON.stringify(b.files[name], null, 2) + '\n');
    console.log(`Wrote the bundle of ${id} at ${cutoff} to ${target}: ${b.files['dataset.json'].expected_counts.records} records.`);
  } else if (args[0] === '--with-2027') {
    const [, id, target] = args;
    if (!STUDENTS.includes(id) || !target) { console.error('Usage: build-history.cjs --with-2027 <daniel|maya> <dir>'); process.exit(2); }
    const fixture = Object.fromEntries(FILES.map(f => [f, read(path.join(root, 'fixtures/students', id, f))]));
    const b = withHistory(fixture, id);
    fs.mkdirSync(target, {recursive: true});
    for (const name of FILES) fs.writeFileSync(path.join(target, name), JSON.stringify(b.files[name], null, 2) + '\n');
    console.log(`Wrote the 2027 fixture of ${id} with the 2025-26 history to ${target}: ${b.files['dataset.json'].expected_counts.records} records, load at ${b.at}.`);
  } else {
    const check = args.includes('--check'), drift = run({check});
    if (drift.length) { console.error('Generated history drift: ' + drift.join(', ')); process.exit(1); }
    console.log(check ? 'The 2025-26 history matches its catalog and profiles.' : 'Wrote data/history-2025-2026/students/<id>/, coverage.json and coverage.md.');
  }
}
