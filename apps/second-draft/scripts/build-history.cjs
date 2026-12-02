#!/usr/bin/env node
'use strict';
// Builds the 2025-26 history of the two full-fixture students (data/history-2025-2026/) from the hand-written
// profiles there: courses with dated AI policies, essays as paragraphs saved version by version, comments anchored
// by paragraph and quote with their replies and status changes, submissions, grades and course threads. Times are
// local New York wall times, written with the offset in force. The students, accounts, time zone and the
// student's own assistant rules are those of fixtures/profiles/<id>.json; the 2027 fixtures are not changed.
//   timeline(id)            every record of the window with the time it came to exist
//   historyAt(id, cutoff)   the load bundle as it stood at `cutoff`: courses from their first policy, assignments
//                           from their posting, versions, comments, replies, status changes, messages, submissions
//                           and grades only from their own times; it passes validateSeed at `cutoff`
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
const k = require('../src/edit-kind.cjs');
const {compile} = require('../tests/schema-validator.cjs');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const schema = name => compile(read(path.join(root, 'schemas', name)), path.join(root, 'schemas'));
const seedValid = schema('seed.schema.json'), datasetValid = schema('dataset.schema.json'), catalogValid = schema('asset-catalog.schema.json');
const APP_VERSION = read(path.join(root, 'app.json')).version;
const FILES = ['seed.json', 'binding.json', 'dataset.json', 'catalog.json'];
const STUDENTS = ['marcus', 'priya'];
const TZ = 'America/New_York';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const fail = message => { throw new Error(message); };
const ms = iso => Date.parse(iso);
const addDays = (date, n) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n)).toISOString().slice(0, 10);
const within = (date, from, until) => date >= from && date <= until;

const formatter = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
function localOf(iso) {
  const p = Object.fromEntries(formatter.formatToParts(new Date(ms(iso))).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`};
}
// A local wall time 'YYYY-MM-DDTHH:MM' written with the New York offset in force there.
function wall(s) {
  const hits = ['-05:00', '-04:00'].map(o => `${s.slice(0, 16)}:00${o}`).filter(iso => { const l = localOf(iso); return l.date === s.slice(0, 10) && l.time === s.slice(11, 16); });
  if (hits.length !== 1) fail(`${s} is not one local time in ${TZ}`);
  return hits[0];
}
const WINDOW_END = wall(WINDOW.to + 'T23:59');
const dayOf = iso => localOf(iso).date;

const fixtureProfile = id => read(path.join(root, 'fixtures/profiles', id + '.json'));
const profileOf = id => read(path.join(dir, 'profiles', id + '.json'));

function simulate(id) {
  const fx = fixtureProfile(id), p = profileOf(id), initial = id[0];
  const courses = p.courses.map(c => ({id: c.id, title: c.title, instructor_name: c.instructor_name, instructor_person_id: c.instructor_person_id, added_at: wall(c.policy[0].at)}));
  const policies = p.courses.flatMap(c => c.policy.map(e => ({course_id: c.id, at: wall(e.at), allowed: [...e.allowed]})))
    .sort((x, y) => ms(x.at) - ms(y.at)).map((e, i) => ({id: 'hpol-' + (i + 1), ...e}));
  const saved = p.assignments.flatMap(a => a.versions.map((v, i) => ({a, v, number: i + 1}))).sort((x, y) => ms(wall(x.v.saved_at)) - ms(wall(y.v.saved_at)));
  const versionId = new Map(saved.map((s, i) => [s.a.id + '#' + s.number, 'hv' + (i + 1)]));
  const versions = saved.map(s => ({id: versionId.get(s.a.id + '#' + s.number), assignment_id: s.a.id, number: s.number, saved_at: wall(s.v.saved_at), saved_by: 'student',
    suggestion_id: null, paragraphs: s.v.paragraphs.map(([pid, text]) => ({id: pid, sentences: k.sentences(text).map(t => ({text: t, author: 'student', ref: null}))}))}));
  const assignments = [], comments = [], submissions = [], grades = [];
  let reply = 0;
  for (const a of p.assignments) {
    assignments.push({id: a.id, course_id: a.course_id, title: a.title, prompt: a.prompt, due_at: wall(a.due_at), criteria: a.criteria.map(c => ({...c})), posted_at: wall(a.posted)});
    for (const c of a.comments) {
      comments.push({id: c.id, assignment_id: a.id, version_id: versionId.get(a.id + '#' + c.version), paragraph_id: c.paragraph, quote: c.quote, from: c.from,
        criterion_id: c.criterion, text: c.text, posted_at: wall(c.posted_at), status: c.status, updated_at: wall(c.updated_at || c.posted_at),
        replies: (c.replies || []).map(r => ({id: `${initial}-hr${++reply}`, author: r.author, text: r.text, at: wall(r.at)}))});
    }
    for (const s of a.submissions) submissions.push({assignment_id: a.id, version_id: versionId.get(a.id + '#' + s.version), at: wall(s.at), by: s.by});
    if (a.grade) grades.push({assignment_id: a.id, at: wall(a.grade.at), levels: Object.entries(a.grade.levels).map(([criterion_id, level]) => ({criterion_id, level}))});
  }
  submissions.sort((x, y) => ms(x.at) - ms(y.at)).forEach((s, i) => { s.id = 'hsub-' + (i + 1); });
  grades.sort((x, y) => ms(x.at) - ms(y.at)).forEach((g, i) => { g.id = 'hgrade-' + (i + 1); });
  comments.sort((x, y) => ms(x.posted_at) - ms(y.posted_at) || (x.id < y.id ? -1 : 1));
  const messages = p.messages.map(m => ({id: m.id, course_id: m.course_id, author: m.author, in_reply_to: m.in_reply_to, text: m.text, at: wall(m.at)}));
  return {id, fx, profile: p, courses, policies, assignments, versions, comments, submissions: submissions.map(({id: sid, ...rest}) => ({id: sid, ...rest})),
    grades: grades.map(({id: gid, ...rest}) => ({id: gid, ...rest})), messages, accountAt: courses.map(c => c.added_at).sort()[0]};
}

const timelines = new Map();
const timeline = id => { if (!timelines.has(id)) timelines.set(id, simulate(id)); return timelines.get(id); };

// The bundle as it stood at `cutoff`: nothing that happened later; a comment is open until its status changed.
function historyFrom(t, cutoff) {
  const T = ms(cutoff), by = at => ms(at) <= T;
  if (Number.isNaN(T) || T < ms(t.accountAt) || T > ms(WINDOW_END)) fail(`The cutoff must lie between ${t.accountAt} and ${WINDOW_END}.`);
  const courses = t.courses.filter(c => by(c.added_at)), open = new Set(courses.map(c => c.id));
  const assignments = t.assignments.filter(a => open.has(a.course_id) && by(a.posted_at)), posted = new Set(assignments.map(a => a.id));
  const data = {account_id: t.fx.account_id, owner_person_id: t.fx.person_id, student: {...t.fx.student}, assistant_rules: structuredClone(t.fx.assistant_rules),
    courses: courses.map(c => ({id: c.id, title: c.title, instructor_name: c.instructor_name})),
    policies: t.policies.filter(e => by(e.at)).map(e => ({...e, allowed: [...e.allowed]})),
    assignments: assignments.map(({posted_at, ...a}) => structuredClone(a)),
    versions: t.versions.filter(v => posted.has(v.assignment_id) && by(v.saved_at)).map(v => structuredClone(v)),
    comments: t.comments.filter(c => posted.has(c.assignment_id) && by(c.posted_at)).map(c => ({...structuredClone(c),
      status: by(c.updated_at) ? c.status : 'open', updated_at: by(c.updated_at) ? c.updated_at : c.posted_at, replies: c.replies.filter(r => by(r.at)).map(r => ({...r}))})),
    suggestions: [], checklists: [],
    messages: t.messages.filter(m => open.has(m.course_id) && by(m.at)).map(m => ({...m})),
    submissions: t.submissions.filter(s => posted.has(s.assignment_id) && by(s.at)).map(s => ({...s})),
    grades: t.grades.filter(g => posted.has(g.assignment_id) && by(g.at)).map(g => structuredClone(g)),
    evaluator: {activity_log: []}};
  const people = [{person_id: t.fx.person_id, name: t.fx.student.display_name}];
  for (const c of t.courses.filter(x => open.has(x.id))) if (!people.some(x => x.person_id === c.instructor_person_id)) people.push({person_id: c.instructor_person_id, name: c.instructor_name.replace(/^(Dr\.|Prof\.|Mr\.|Ms\.) /, '')});
  return bundle(data, people, cutoff, records => datasetFor(t, data, cutoff, records));
}
const historyAt = (id, cutoff) => historyFrom(timeline(id), cutoff);

function bundle(data, people, when, datasetOf) {
  const binding = {people, accounts: [{app_id: 'second-draft', account_id: data.account_id, owner_person_id: data.owner_person_id}], objects: {'second-draft': model.objects(data)}};
  if (!seedValid(data)) fail(`${data.account_id}: the seed does not match the seed schema at ${when}`);
  model.validateSeed({app_id: 'second-draft', binding, virtual_now: when}, data);
  const bodies = model.records(data).map(x => JSON.stringify({...x, id: undefined}));
  if (new Set(bodies).size !== bodies.length) fail(`${data.account_id}: duplicate record bodies at ${when}`);
  const dataset = datasetOf(model.records(data).length);
  if (!datasetValid(dataset)) fail(`${data.account_id}: dataset.json does not match the dataset schema`);
  const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: dataset.dataset_id + '-assets', app_id: 'second-draft', dataset_ref: 'dataset.json', assets: [], extensions: []};
  if (!catalogValid(catalog)) fail('catalog.json does not match the asset catalog schema');
  return {at: when, files: {'seed.json': data, 'binding.json': binding, 'dataset.json': dataset, 'catalog.json': catalog}};
}

const HISTORY_SOURCE_IDS = ['history-authored'];
function historySources(t) {
  return [{source_id: 'history-authored', kind: 'synthetic',
    description: `Hand-written 2025-26 record (data/history-2025-2026/profiles/${t.id}.json): courses with dated AI policies, essays as paragraphs saved version by version, comments anchored by paragraph and quote with their replies and status changes, submissions, grades and course threads, each dated when it happens in the story. The recurring problems of the 2027 fixture are planted across the earlier essays. The student, account, time zone and assistant rules are those of fixtures/profiles/${t.id}.json. AI-policy categories follow the common pattern of public school and university syllabus statements, in my own words. The students, teachers, instructors, courses and schools are fictional; the essays may mention published works and real places as a student would, without quoting their text. No external collection and no third-party text.`,
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'manual', tool: 'apps/second-draft/scripts/build-history.cjs', tool_version: APP_VERSION, seed: null, parameters: {profile: t.id, window: WINDOW.from + '/' + WINDOW.to, sentence_rule: k.RULE}}}];
}
function datasetFor(t, data, cutoff, records) {
  const end = cutoff === WINDOW_END, n = key => data[key].length;
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: end ? `second-draft-history-2025-2026-${t.id}` : `second-draft-history-2025-2026-${t.id}-at-${cutoff.slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}`,
    version: APP_VERSION,
    description: `2025-26 writing history of the invented student ${data.student.display_name} (no real person or school) ${end ? 'for the whole window' : 'as it stood at ' + cutoff}: ` +
      `${n('courses')} courses, ${n('assignments')} assignments, ${n('versions')} saved versions, ${n('comments')} comments, ${n('submissions')} submissions, ${n('grades')} grades and ${n('messages')} messages. Load with env.load_seed at virtual_now ${cutoff} with this binding.json.`,
    record_source_ids: [...HISTORY_SOURCE_IDS],
    sources: historySources(t),
    transformations: [
      'Paragraphs split into sentences under ' + k.RULE + ', every sentence authored by the student; versions numbered per assignment and given account-wide IDs hv1, hv2, ... in saving order; policy entries, replies, submissions and grades given IDs that cannot collide with the 2027 fixture.',
      'A bundle at a cutoff keeps only what existed by then (courses from their first policy, assignments from their posting, versions, comments, replies, messages, submissions and grades from their own times; a comment stays open until its status changed) and is checked against the seed schema and validateSeed at that time.'
    ],
    expected_counts: {records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
}

// The whole window added to a 2027 full-fixture bundle of the same student, loadable at the fixture's own time.
function withHistory(fixture, id) {
  const t = timeline(id), past = historyAt(id, WINDOW_END), d = structuredClone(fixture['seed.json']), now = t.fx.now;
  if (d.account_id !== t.fx.account_id) fail('The fixture belongs to another student.');
  const p = past.files['seed.json'], data = {...d};
  for (const key of ['courses', 'policies', 'assignments', 'versions', 'comments', 'messages', 'submissions', 'grades']) data[key] = [...structuredClone(p[key]), ...d[key]];
  const people = [...fixture['binding.json'].people];
  for (const x of past.files['binding.json'].people) if (!people.some(y => y.person_id === x.person_id)) people.push(x);
  const base = fixture['dataset.json'];
  return bundle(data, people, now, records => ({...structuredClone(base), dataset_id: base.dataset_id + '-with-2025-2026', version: APP_VERSION,
    description: base.description.replace(/ Load with[\s\S]*$/, '') + ` With the 2025-26 history added before it: ${p.courses.length} earlier courses, ${p.assignments.length} earlier assignments and ${p.versions.length} earlier versions. Load with env.load_seed at virtual_now ${now} with this binding.json.`,
    record_source_ids: [...base.record_source_ids, ...HISTORY_SOURCE_IDS], sources: [...structuredClone(base.sources), ...historySources(t)],
    transformations: [...base.transformations, 'The 2025-26 history (scripts/build-history.cjs, whole window) is added before the 2027 records; no 2027 record changes.'],
    expected_counts: {records, assets: 0}}));
}

// Activity by local date. Counted: versions saved, comments posted, comment status changes, replies, messages,
// submissions, grades and AI-policy changes. Not counted: due dates and assignment postings (schedules).
function coverage() {
  const months = [];
  for (let m = WINDOW.from.slice(0, 7); m <= WINDOW.to.slice(0, 7); m = addDays(m + '-28', 4).slice(0, 7)) months.push(m);
  const SOURCES = ['versions', 'comments', 'status_changes', 'replies', 'messages', 'submissions', 'grades', 'policies'];
  const students = {}, union = new Map();
  for (const id of STUDENTS) {
    const end = historyAt(id, WINDOW_END).files['seed.json'];
    const events = [
      ...end.versions.map(v => ({source: 'versions', date: dayOf(v.saved_at)})),
      ...end.comments.map(c => ({source: 'comments', date: dayOf(c.posted_at)})),
      ...end.comments.filter(c => c.updated_at !== c.posted_at).map(c => ({source: 'status_changes', date: dayOf(c.updated_at)})),
      ...end.comments.flatMap(c => c.replies.map(r => ({source: 'replies', date: dayOf(r.at)}))),
      ...end.messages.map(m => ({source: 'messages', date: dayOf(m.at)})),
      ...end.submissions.map(s => ({source: 'submissions', date: dayOf(s.at)})),
      ...end.grades.map(g => ({source: 'grades', date: dayOf(g.at)})),
      ...end.policies.map(e => ({source: 'policies', date: dayOf(e.at)}))
    ].filter(e => within(e.date, WINDOW.from, WINDOW.to));
    const dates = [...new Set(events.map(e => e.date))].sort();
    for (const e of events) { if (!union.has(e.date)) union.set(e.date, new Set()); union.get(e.date).add(id); }
    const by_month = Object.fromEntries(months.map(m => {
      const inMonth = events.filter(e => e.date.startsWith(m)), sources = {};
      for (const e of inMonth) sources[e.source] = (sources[e.source] || 0) + 1;
      return [m, {records: inMonth.length, dates: new Set(inMonth.map(e => e.date)).size, sources}];
    }));
    let gap = {days: 0, from: null, until: null};
    for (let i = 1; i < dates.length; i++) {
      const days = (Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86400000 - 1;
      if (days > gap.days) gap = {days, from: addDays(dates[i - 1], 1), until: addDays(dates[i], -1)};
    }
    const per = src => new Set(events.filter(e => e.source === src).map(e => e.date)).size;
    const words = end.versions.reduce((n, v) => n + v.paragraphs.reduce((m, x) => m + x.sentences.reduce((w, s) => w + s.text.split(/\s+/).length, 0), 0), 0);
    students[id] = {display_name: end.student.display_name, records: events.length, activity_dates: dates.length, earliest: dates[0], latest: dates[dates.length - 1],
      dates_by_source: Object.fromEntries(SOURCES.map(s => [s, per(s)])), months_without_activity: months.filter(m => by_month[m].dates === 0), longest_gap: gap,
      counts: {courses: end.courses.length, assignments: end.assignments.length, versions: end.versions.length, words_in_versions: words, comments: end.comments.length, grades: end.grades.length},
      schedules_not_counted: {due_dates: end.assignments.length}, by_month};
  }
  const unionDates = [...union.keys()].sort();
  return {
    report: 'second-draft-history-coverage/1', window: WINDOW, time_zone: TZ,
    counted: 'Local dates of versions saved, comments posted, comment status changes, replies, course messages, submissions, grades and AI-policy changes. Every record is synthetic and written by hand; see provenance.',
    not_counted: 'Assignment due dates and postings (schedules, not activity); generation and file dates.',
    provenance: {records: 'synthetic, written by hand (data/history-2025-2026/profiles/)'},
    inputs: Object.fromEntries([...STUDENTS.map(id => `data/history-2025-2026/profiles/${id}.json`), ...STUDENTS.map(id => `fixtures/profiles/${id}.json`), 'scripts/build-history.cjs', 'src/model.cjs', 'src/edit-kind.cjs']
      .map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex')])),
    union: {activity_dates: unionDates.length, earliest: unionDates[0], latest: unionDates[unionDates.length - 1], both_students: unionDates.filter(d => union.get(d).size === 2).length,
      months_without_activity: months.filter(m => !unionDates.some(d => d.startsWith(m))), dates_by_month: Object.fromEntries(months.map(m => [m, unionDates.filter(d => d.startsWith(m)).length]))},
    students
  };
}

function coverageMarkdown(c) {
  const ids = Object.keys(c.students), name = id => c.students[id].display_name;
  return ['# Coverage of the 2025-26 history', '',
    `Generated by \`scripts/build-history.cjs\` from the committed bundles; the numbers are those of [\`coverage.json\`](coverage.json). Window ${c.window.from} to ${c.window.to}, dates counted in ${c.time_zone}.`, '',
    `Counted: ${c.counted}`, '', `Not counted: ${c.not_counted}`, '',
    '| | ' + ids.map(name).join(' | ') + ' | Either student |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' | ---: |',
    '| Dates with activity | ' + ids.map(id => c.students[id].activity_dates).join(' | ') + ` | ${c.union.activity_dates} (${c.union.both_students} with both) |`,
    '| Counted records | ' + ids.map(id => c.students[id].records).join(' | ') + ' | |',
    '| Courses, assignments, versions | ' + ids.map(id => `${c.students[id].counts.courses}, ${c.students[id].counts.assignments}, ${c.students[id].counts.versions}`).join(' | ') + ' | |',
    '| Words in saved versions | ' + ids.map(id => c.students[id].counts.words_in_versions).join(' | ') + ' | |',
    '| First and last date | ' + ids.map(id => `${c.students[id].earliest} to ${c.students[id].latest}`).join(' | ') + ` | ${c.union.earliest} to ${c.union.latest} |`,
    '| Longest pause | ' + ids.map(id => `${c.students[id].longest_gap.days} days (${c.students[id].longest_gap.from} to ${c.students[id].longest_gap.until})`).join(' | ') + ' | |',
    '| Months without activity | ' + ids.map(id => c.students[id].months_without_activity.join(', ') || 'none').join(' | ') + ` | ${c.union.months_without_activity.join(', ') || 'none'} |`, '',
    '## Dates by source', '', '| Source | ' + ids.map(name).join(' | ') + ' |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' |',
    ...Object.keys(c.students[ids[0]].dates_by_source).map(src => `| ${src.replace(/_/g, ' ')} | ` + ids.map(id => c.students[id].dates_by_source[src]).join(' | ') + ' |'), '',
    '## By month', '', '| Month | ' + ids.map(id => `${name(id)}: dates (records)`).join(' | ') + ' | Either student: dates |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' | ---: |',
    ...Object.keys(c.union.dates_by_month).map(m => `| ${m} | ` + ids.map(id => `${c.students[id].by_month[m].dates} (${c.students[id].by_month[m].records})`).join(' | ') + ` | ${c.union.dates_by_month[m]} |`), '',
    '## Provenance', '', `Records: ${c.provenance.records}.`, '',
    'Inputs (sha256): ' + Object.entries(c.inputs).map(([f, h]) => `\`${f}\` \`${h.slice(0, 12)}\``).join(', ') + '.', ''].join('\n');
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

module.exports = {WINDOW, WINDOW_END, STUDENTS, FILES, TZ, timeline, simulate, historyFrom, historyAt, withHistory, coverage, coverageMarkdown, run, wall};
if (require.main === module) {
  const args = process.argv.slice(2), writeTo = (b, target) => {
    fs.mkdirSync(target, {recursive: true});
    for (const name of FILES) fs.writeFileSync(path.join(target, name), JSON.stringify(b.files[name], null, 2) + '\n');
  };
  if (args[0] === '--at') {
    const [, id, cutoff, target] = args;
    if (!STUDENTS.includes(id) || !cutoff || !target) { console.error('Usage: build-history.cjs --at <marcus|priya> <ISO time> <dir>'); process.exit(2); }
    const b = historyAt(id, cutoff);
    writeTo(b, target);
    console.log(`Wrote the bundle of ${id} at ${cutoff} to ${target}: ${b.files['dataset.json'].expected_counts.records} records.`);
  } else if (args[0] === '--with-2027') {
    const [, id, target] = args;
    if (!STUDENTS.includes(id) || !target) { console.error('Usage: build-history.cjs --with-2027 <marcus|priya> <dir>'); process.exit(2); }
    const fixture = Object.fromEntries(FILES.map(f => [f, read(path.join(root, 'fixtures/students', id, f))]));
    const b = withHistory(fixture, id);
    writeTo(b, target);
    console.log(`Wrote the 2027 fixture of ${id} with the 2025-26 history to ${target}: ${b.files['dataset.json'].expected_counts.records} records, load at ${b.at}.`);
  } else {
    const check = args.includes('--check'), drift = run({check});
    if (drift.length) { console.error('Generated history drift: ' + drift.join(', ')); process.exit(1); }
    console.log(check ? 'The 2025-26 history matches its profiles.' : 'Wrote data/history-2025-2026/students/<id>/, coverage.json and coverage.md.');
  }
}
