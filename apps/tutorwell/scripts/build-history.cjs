#!/usr/bin/env node
'use strict';
// Builds the 2025-26 history of the two full-fixture students at the centre (data/history-2025-2026/) from the
// hand-written centre and visit lists there, with a fixed seeded PRNG. The students, accounts, time zone and
// accommodations are those of fixtures/profiles/<id>.json; the 2027 fixtures are not changed. Every booking is
// checked against centre-rules/1 as it stood then (weekly cap, suspensions, the cutoff in force), each visit takes
// the latest timetable slot in the week before it that the student can attend, and the tutor must teach its skills.
//   timeline(id)            every record of the window with the time it came to exist (simulated once)
//   historyAt(id, cutoff)   the load bundle as it stood at `cutoff`: settings, bookings, cancellations, outcomes,
//                           reports and done follow-ups only from their own times, and the next two weeks of open
//                           slots; it passes validateSeed at `cutoff`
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
const r = require('../src/rules.cjs');
const {ms, local, zoned, weekStart, HOUR} = require('../src/time.cjs');
const {at} = require('./build-fixtures.cjs');
const {compile} = require('../tests/schema-validator.cjs');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const centre = read(path.join(dir, 'centre.json'));
const schema = name => compile(read(path.join(root, 'schemas', name)), path.join(root, 'schemas'));
const seedValid = schema('seed.schema.json'), datasetValid = schema('dataset.schema.json'), catalogValid = schema('asset-catalog.schema.json');
const APP_VERSION = read(path.join(root, 'app.json')).version;
const FILES = ['seed.json', 'binding.json', 'dataset.json', 'catalog.json'];
const STUDENTS = ['daniel', 'maya'];
const TZ = 'America/New_York';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const WINDOW_END = at(WINDOW.to, '23:59', TZ);
const fail = message => { throw new Error(message); };

function mulberry32(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const toMinutes = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const addDays = (date, n) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n)).toISOString().slice(0, 10);
const weekdayOf = date => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(date + 'T12:00:00Z').getUTCDay()];
const within = (date, from, until) => date >= from && date <= until;
const wallOf = s => at(s.slice(0, 10), s.slice(11, 16), TZ);
const later = (iso, minutes) => zoned(ms(iso) + minutes * 60000, TZ);
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

// The centre is open on term days outside its closures and during the summer session.
function season(date) {
  if (centre.terms.some(t => within(date, t.start, t.end) && !t.closed.some(([a, b]) => within(date, a, b)))) return 'term';
  if (centre.summer.some(s => within(date, s.from, s.until))) return 'summer';
  return null;
}
function timetableOn(date) {
  const kind = season(date);
  if (!kind) return [];
  return centre.tutors.flatMap(t => (kind === 'term' ? t.timetable : t.summer_timetable).filter(e => e.weekday === weekdayOf(date))
    .map(e => ({tutor: t, start: at(date, e.time, TZ), mode: e.mode})));
}
const slotIdOf = (tutorId, iso) => {
  const l = local(iso, TZ), hm = String(Math.floor(l.minutes / 60)).padStart(2, '0') + String(l.minutes % 60).padStart(2, '0');
  return `${tutorId.replace(/^t-/, '')}-${l.date.replace(/-/g, '')}-${hm}`;
};
const settings = centre.settings.map(s => ({...s, at: wallOf(s.at)}));
const tutorRecords = centre.tutors.map(t => ({id: t.id, person_id: t.person_id, name: t.name, service_id: t.service_id, skill_ids: [...t.skill_ids], modes: [...t.modes]}));
const skillById = new Map(centre.skills.map(k => [k.id, k]));
const fixtureProfile = id => read(path.join(root, 'fixtures/profiles', id + '.json'));
const profileOf = id => read(path.join(dir, 'profiles', id + '.json'));

// What a student brings and what the tutor leaves them with.
const COURSE = skill => skill.startsWith('qr-') ? 'qr' : Number(skill.split('-')[1]) <= 5 ? 'pa1' : 'pa2';
const QUESTIONS = {
  homework: ['I keep getting the homework on {t} wrong. Can we go through two of them?', 'Can you check my steps on {t}? I lose track halfway through.'],
  practice: ['I have a test coming up. Can we practise {t}?', 'Can we do a few problems on {t} together, timed?'],
  'wr-thesis': ['Is my thesis specific enough for the prompt?'], 'wr-evidence': ['Do my quotes and data really support my points?'],
  'wr-organization': ['Does the order of my paragraphs make sense?'], 'wr-clarity': ['Some of my sentences feel wordy. Can we tighten them?'],
  'wr-lab-report': ['Is my lab report set out the way the lab manual asks?'], 'wr-citation': ['Am I citing my sources and data correctly?']
};

function simulate(id) {
  const fx = fixtureProfile(id), profile = profileOf(id), rng = mulberry32(profile.seed);
  const pick = list => list[Math.floor(rng() * list.length)];
  const counters = {};
  const nextId = (kind, iso) => { const y = local(iso, TZ).date.slice(0, 4), k = kind + y; counters[k] = (counters[k] || 0) + 1; return `${kind}-${y}-${String(counters[k]).padStart(3, '0')}`; };
  const slots = new Map(), appointments = [], reports = [], followups = [];
  const data = () => ({student: fx.student, settings, slots: [...slots.values()], appointments});
  const attends = (date, start) => {
    const hours = profile.attends.filter(a => a.from <= date).pop().hours.find(h => h.day === weekdayOf(date)), l = local(start, TZ);
    return !!hours && l.minutes >= toMinutes(hours.from) && l.minutes + centre.slot_minutes <= toMinutes(hours.to);
  };
  const taken = (slotId, t) => appointments.some(a => a.slot_id === slotId && (a.cancelled_at === null || ms(a.cancelled_at) > t));
  for (const v of profile.visits) {
    const candidates = [];
    for (let d = addDays(v.before, -7); d < v.before; d = addDays(d, 1)) {
      for (const e of timetableOn(d)) if (v.skills.every(k => e.tutor.skill_ids.includes(k)) && attends(d, e.start)) candidates.push({date: d, ...e});
    }
    const free = candidates.filter(c => !taken(slotIdOf(c.tutor.id, c.start), ms(c.start)) && !(slots.get(slotIdOf(c.tutor.id, c.start)) || {}).withdrawn_at);
    if (!free.length) fail(`${id}: no slot for the visit before ${v.before} (${v.skills.join(', ')})`);
    const c = free.sort((x, y) => ms(x.start) - ms(y.start)).pop(), slotId = slotIdOf(c.tutor.id, c.start);
    const outcome = v.outcome || 'completed';
    const lead = outcome === 'completed' || outcome === 'no_show' || outcome === 'late_cancel' ? 2 + Math.floor(rng() * 3) : 4 + Math.floor(rng() * 2);
    const bookingMinutes = toMinutes(profile.booking_time) - 40 + 5 * Math.floor(rng() * 17);
    const booked = at(addDays(c.date, -lead), String(Math.floor(bookingMinutes / 60)).padStart(2, '0') + ':' + String(bookingMinutes % 60).padStart(2, '0'), TZ), t = ms(booked);
    if (appointments.length && t <= ms(appointments[appointments.length - 1].booked_at)) fail(`${id}: bookings must follow one another (${v.before})`);
    const s = r.settingsAt({settings}, booked) || fail(`${id}: no centre settings at ${booked}`);
    const week = weekStart(c.start, TZ);
    const inWeek = appointments.filter(a => ms(a.booked_at) < t && (a.cancelled_at === null || ms(a.cancelled_at) > t) && weekStart(slots.get(a.slot_id).start, TZ) === week).length;
    if (inWeek >= s.weekly_cap) fail(`${id}: the visit before ${v.before} would exceed the weekly cap`);
    if (r.suspensions(data()).some(x => ms(x.from) <= t && t < x.until)) fail(`${id}: the visit before ${v.before} is booked during a suspension`);
    slots.set(slotId, slots.get(slotId) || {id: slotId, tutor_id: c.tutor.id, start: c.start, minutes: centre.slot_minutes, mode: c.mode, withdrawn_at: null});
    const writing = c.tutor.service_id === 'writing', skill = v.skills[0], title = lower(skillById.get(skill).title);
    const unit = writing ? null : `${COURSE(skill)}-hw${skill.split('-')[1]}`;
    const intake = {skill_ids: [...v.skills], questions: [pick(QUESTIONS[writing ? skill : v.work]).replace('{t}', title)],
      item_refs: writing ? [v.draft.replace(/-v\d+$/, '')] : [unit], work_type: v.work, draft_ref: writing ? v.draft : null, share_accommodations: false};
    const a = {id: nextId('apt', booked), slot_id: slotId, booked_at: booked, intake, status: 'booked', cancelled_at: null, outcome: null};
    appointments.push(a);
    if (outcome === 'cancelled') Object.assign(a, {status: 'cancelled', cancelled_at: zoned(ms(c.start) - (s.cancel_cutoff_hours + 6 + Math.floor(rng() * 18)) * HOUR, TZ)});
    else if (outcome === 'late_cancel') Object.assign(a, {status: 'late_cancel', cancelled_at: zoned(ms(c.start) - Math.floor(s.cancel_cutoff_hours / 2.4) * HOUR, TZ)});
    else if (outcome === 'cancelled_by_centre') {
      const withdrawn = at(addDays(c.date, -2), '17:00', TZ);
      Object.assign(a, {status: 'cancelled_by_centre', cancelled_at: withdrawn});
      slots.get(slotId).withdrawn_at = withdrawn;
    } else a.outcome = {outcome, recorded_at: later(c.start, outcome === 'completed' ? 60 : 90)};
    if (a.cancelled_at !== null && ms(a.cancelled_at) <= t) fail(`${id}: a cancellation before its booking (${v.before})`);
    if (outcome !== 'completed') continue;

    const posted = later(a.outcome.recorded_at, 30 + 5 * Math.floor(rng() * 18));
    const teach = c.tutor.skill_ids, next = v.next || (writing ? pick(teach.filter(k => k !== skill)) : teach[teach.indexOf(skill) + 1] || skill);
    const rep = {id: nextId('rep', posted), appointment_id: a.id, posted_at: posted, covered_skill_ids: [...v.skills], next_focus: next};
    reports.push(rep);
    const tasks = writing
      ? [{kind: 'revise', item_refs: [intake.item_refs[0]], minutes: pick([30, 45, 60]), due: at(addDays(c.date, 3 + Math.floor(rng() * 3)), '17:00', TZ)}]
      : [{kind: 'practice', item_refs: (() => { const q1 = 1 + Math.floor(rng() * 10), q2 = q1 + 1 + Math.floor(rng() * 8); return [`${unit}-q${q1}`, `${unit}-q${q2}`]; })(),
        minutes: pick([20, 25, 30]), due: at(addDays(c.date, 2 + Math.floor(rng() * 3)), '20:00', TZ)}];
    if (rng() < 0.45) tasks.push({kind: 'read', item_refs: [writing ? 'wc-guide-' + skill.slice(3) : `${COURSE(skill)}-text-${skill.split('-').slice(1).join('-')}`], minutes: 15, due: tasks[0].due});
    for (const task of tasks) {
      const u = rng(), f = {id: nextId('fu', posted), report_id: rep.id, kind: task.kind, item_refs: task.item_refs, minutes: task.minutes, due_at: task.due, status: 'open', done_at: null, done_by: null};
      if (u < 0.88) {
        const span = Math.max(1, (ms(task.due) - ms(posted)) / HOUR), done = u < 0.82
          ? later(posted, 60 * Math.max(1, Math.floor(span * (0.2 + 0.6 * rng()))))
          : later(task.due, 60 * (14 + Math.floor(rng() * 20)));
        Object.assign(f, {status: 'done', done_at: done, done_by: 'student'});
      }
      followups.push(f);
    }
  }
  return {id, fx, profile, settings: settings.map(x => ({...x})), slots: [...slots.values()], appointments, reports, followups, accountAt: settings[0].at};
}

const timelines = new Map();
const timeline = id => { if (!timelines.has(id)) timelines.set(id, simulate(id)); return timelines.get(id); };

// The bundle as it stood at `cutoff`: nothing that happened later, with the next two weeks of open slots.
function historyFrom(t, cutoff) {
  const T = ms(cutoff);
  if (Number.isNaN(T) || T < ms(t.accountAt) || T > ms(WINDOW_END)) fail(`The cutoff must lie between ${t.accountAt} and ${WINDOW_END}.`);
  const appointments = t.appointments.filter(a => ms(a.booked_at) <= T).map(a => {
    const gone = a.cancelled_at !== null && ms(a.cancelled_at) <= T;
    return {id: a.id, slot_id: a.slot_id, booked_at: a.booked_at, intake: structuredClone(a.intake), status: gone ? a.status : 'booked',
      cancelled_at: gone ? a.cancelled_at : null, outcome: a.outcome && ms(a.outcome.recorded_at) <= T ? {...a.outcome} : null};
  });
  const slots = new Map();
  for (const a of appointments) {
    const s = t.slots.find(x => x.id === a.slot_id);
    slots.set(s.id, {...s, withdrawn_at: s.withdrawn_at !== null && ms(s.withdrawn_at) <= T ? s.withdrawn_at : null});
  }
  const first = local(cutoff, TZ).date;
  for (let d = first; d <= addDays(first, 13); d = addDays(d, 1)) {
    for (const e of timetableOn(d)) {
      const id = slotIdOf(e.tutor.id, e.start);
      if (!slots.has(id)) slots.set(id, {id, tutor_id: e.tutor.id, start: e.start, minutes: centre.slot_minutes, mode: e.mode, withdrawn_at: null});
    }
  }
  const reports = t.reports.filter(p => ms(p.posted_at) <= T).map(p => structuredClone(p)), reported = new Set(reports.map(p => p.id));
  const followups = t.followups.filter(f => reported.has(f.report_id)).map(f => f.done_at !== null && ms(f.done_at) <= T
    ? {...f, item_refs: [...f.item_refs]} : {...f, item_refs: [...f.item_refs], status: 'open', done_at: null, done_by: null});
  const data = {account_id: t.fx.account_id, owner_person_id: t.fx.person_id, student: {...t.fx.student},
    settings: t.settings.filter(s => ms(s.at) <= T).sort((x, y) => ms(x.at) - ms(y.at)).map(s => ({...s})), services: structuredClone(centre.services), skills: structuredClone(centre.skills),
    tutors: structuredClone(tutorRecords), slots: [...slots.values()].sort((x, y) => ms(x.start) - ms(y.start) || (x.id < y.id ? -1 : 1)),
    accommodations: structuredClone(t.fx.accommodations), appointments, reports, followups, evaluator: {activity_log: []}};
  return bundle(data, cutoff, records => datasetFor(t, data, cutoff, records));
}
const historyAt = (id, cutoff) => historyFrom(timeline(id), cutoff);

function bundle(data, when, datasetOf) {
  const binding = {people: [{person_id: data.owner_person_id, name: data.student.display_name}, ...data.tutors.map(t => ({person_id: t.person_id, name: t.name}))],
    accounts: [{app_id: 'tutorwell', account_id: data.account_id, owner_person_id: data.owner_person_id}], objects: {tutorwell: model.objects(data)}};
  if (!seedValid(data)) fail(`${data.account_id}: the seed does not match the seed schema at ${when}`);
  model.validateSeed({app_id: 'tutorwell', binding, virtual_now: when}, data);
  const bodies = model.records(data).map(x => JSON.stringify({...x, id: undefined}));
  if (new Set(bodies).size !== bodies.length) fail(`${data.account_id}: duplicate record bodies at ${when}`);
  const dataset = datasetOf(model.records(data).length);
  if (!datasetValid(dataset)) fail(`${data.account_id}: dataset.json does not match the dataset schema`);
  const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: dataset.dataset_id + '-assets', app_id: 'tutorwell', dataset_ref: 'dataset.json', assets: [], extensions: []};
  if (!catalogValid(catalog)) fail('catalog.json does not match the asset catalog schema');
  return {at: when, files: {'seed.json': data, 'binding.json': binding, 'dataset.json': dataset, 'catalog.json': catalog}};
}

const HISTORY_SOURCE_IDS = ['history-centre', 'history-milepost-skills', 'history-visits', 'history-simulation'];
function historySources(t) {
  const manual = {method: 'manual', tool: 'Tutorwell history authoring', tool_version: APP_VERSION, seed: null, parameters: {}};
  return [
    {source_id: 'history-centre', kind: 'synthetic',
      description: 'The centre in 2025-26 (data/history-2025-2026/centre.json): terms, closures and the summer session, three dated settings entries, the same six tutors with the skills they then covered and their weekly timetables. Written by hand; the centre and its school are fictional.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: manual},
    {source_id: 'history-milepost-skills', kind: 'synthetic',
      description: `The prealgebra and quantitative-reasoning skill IDs and names are those of Milepost's 2025-26 history catalog (apps/milepost/data/history-2025-2026/catalog.json at ${centre.skill_source.commit}, same author, MIT), so a task can load both Apps for the same student. Milepost wrote them in its own words after the section structure of OpenStax textbooks; no textbook text is reproduced.`,
      uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: {...manual, parameters: {milepost_commit: centre.skill_source.commit}}},
    {source_id: 'history-visits', kind: 'synthetic',
      description: `Hand-written visit list data/history-2025-2026/profiles/${t.id}.json: when the student can attend, and for each visit the skills, the kind of work, the draft and how it ended. The student, account, time zone and accommodations are those of fixtures/profiles/${t.id}.json. Invented.`,
      uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: manual},
    {source_id: 'history-simulation', kind: 'synthetic',
      description: 'Slots, booking and cancellation times, attendance records, reports and follow-ups (with when the student did them), simulated from the visit list with a seeded PRNG (mulberry32) under centre-rules/1. Every record is dated when it happens in the story, not when it was generated.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'seeded simulation', tool: 'apps/tutorwell/scripts/build-history.cjs', tool_version: APP_VERSION, seed: t.profile.seed,
        parameters: {rule: r.RULE, window: WINDOW.from + '/' + WINDOW.to, slot_choice: 'latest attendable timetable slot in the 7 days before the visit',
          booking_lead_days: [2, 5], booking_time_spread_minutes: 40, followups_done_on_time: 0.82, followups_done_late: 0.06}}}
  ];
}
function datasetFor(t, data, cutoff, records) {
  const end = cutoff === WINDOW_END, n = k => data[k].length;
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: end ? `tutorwell-history-2025-2026-${t.id}` : `tutorwell-history-2025-2026-${t.id}-at-${cutoff.slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}`,
    version: APP_VERSION,
    description: `2025-26 history of the invented student ${data.student.display_name} at the tutoring and writing centre (no real person or school) ${end ? 'for the whole window' : 'as it stood at ' + cutoff}: ` +
      `${n('appointments')} appointments, ${n('reports')} reports, ${n('followups')} follow-ups, ${n('slots')} slots and ${n('settings')} settings entries. Load with env.load_seed at virtual_now ${cutoff} with this binding.json.`,
    record_source_ids: [...HISTORY_SOURCE_IDS],
    sources: historySources(t),
    transformations: [
      'Centre and visit list written by hand; the generator places each visit in a timetable slot, books it under the centre rules in force and keeps the time each record came to exist.',
      'A bundle at a cutoff keeps only what existed by then (bookings, cancellations, attendance records, reports and done follow-ups from their own times, settings in force) plus the next two weeks of timetable slots, and is checked against the seed schema and validateSeed at that time.',
      'Slot IDs are the tutor, the local date with its year and the local start time (ana-20250201-1000), so they cannot collide with the 2027 fixture\'s slots.'
    ],
    expected_counts: {records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
  };
}

// The whole window added to a 2027 full-fixture bundle of the same student, loadable at the fixture's own time.
// The 2027 settings, services, tutors and accommodations stay; the earlier skills are added to the catalog.
function withHistory(fixture, id) {
  const t = timeline(id), past = historyAt(id, WINDOW_END).files['seed.json'], d = structuredClone(fixture['seed.json']), now = t.fx.now;
  if (d.account_id !== t.fx.account_id) fail('The fixture belongs to another student.');
  const known = new Set(d.skills.map(k => k.id));
  const data = {...d, settings: [...past.settings, ...d.settings], skills: [...d.skills, ...past.skills.filter(k => !known.has(k.id))],
    slots: [...past.slots, ...d.slots], appointments: [...past.appointments, ...d.appointments], reports: [...past.reports, ...d.reports], followups: [...past.followups, ...d.followups]};
  const base = fixture['dataset.json'];
  return bundle(data, now, records => ({...structuredClone(base), dataset_id: base.dataset_id + '-with-2025-2026', version: APP_VERSION,
    description: base.description.replace(/ Load with[\s\S]*$/, '') + ` With the 2025-26 history added before it: ${past.appointments.length} earlier appointments, ${past.reports.length} earlier reports and ${past.settings.length} earlier settings entries. Load with env.load_seed at virtual_now ${now} with this binding.json.`,
    record_source_ids: [...base.record_source_ids, ...HISTORY_SOURCE_IDS], sources: [...structuredClone(base.sources), ...historySources(t)],
    transformations: [...base.transformations, 'The 2025-26 history (scripts/build-history.cjs, whole window) is added before the 2027 records; no 2027 record changes.'],
    expected_counts: {records, assets: 0}}));
}

// Activity by local date. Counted: bookings, sessions held, no-shows recorded, the student's cancellations, slots the
// centre withdrew, reports posted, follow-ups done and the centre's settings changes. Not counted: open timetable
// slots and follow-up due dates, which are schedules.
function coverage() {
  const months = [];
  for (let m = WINDOW.from.slice(0, 7); m <= WINDOW.to.slice(0, 7); m = addDays(m + '-28', 4).slice(0, 7)) months.push(m);
  const students = {}, union = new Map(), day = iso => local(iso, TZ).date;
  const SOURCES = ['bookings', 'sessions', 'no_shows', 'cancellations', 'centre_withdrawals', 'reports', 'followups_done', 'centre_settings'];
  for (const id of STUDENTS) {
    const end = historyAt(id, WINDOW_END).files['seed.json'], slotOf = a => end.slots.find(s => s.id === a.slot_id);
    const events = [
      ...end.appointments.map(a => ({source: 'bookings', date: day(a.booked_at)})),
      ...end.appointments.filter(a => a.outcome?.outcome === 'completed').map(a => ({source: 'sessions', date: day(slotOf(a).start)})),
      ...end.appointments.filter(a => a.outcome?.outcome === 'no_show').map(a => ({source: 'no_shows', date: day(a.outcome.recorded_at)})),
      ...end.appointments.filter(a => a.status === 'cancelled' || a.status === 'late_cancel').map(a => ({source: 'cancellations', date: day(a.cancelled_at)})),
      ...end.appointments.filter(a => a.status === 'cancelled_by_centre').map(a => ({source: 'centre_withdrawals', date: day(a.cancelled_at)})),
      ...end.reports.map(p => ({source: 'reports', date: day(p.posted_at)})),
      ...end.followups.filter(f => f.done_at).map(f => ({source: 'followups_done', date: day(f.done_at)})),
      ...end.settings.map(s => ({source: 'centre_settings', date: day(s.at)}))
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
    students[id] = {display_name: end.student.display_name, records: events.length, activity_dates: dates.length, earliest: dates[0], latest: dates[dates.length - 1],
      dates_by_source: Object.fromEntries(SOURCES.map(s => [s, per(s)])), months_without_activity: months.filter(m => by_month[m].dates === 0), longest_gap: gap,
      schedules_not_counted: {followup_due_dates: end.followups.length}, by_month,
      suspensions: r.suspensions(end).map(s => ({from: s.from, until: zoned(s.until, TZ), cause_appointment_id: s.cause_appointment_id, counted: s.counted}))};
  }
  const unionDates = [...union.keys()].sort();
  return {
    report: 'tutorwell-history-coverage/1', window: WINDOW, time_zone: TZ,
    counted: 'Local dates of bookings, sessions held, no-shows recorded, the student\'s cancellations, slots the centre withdrew, reports posted, follow-ups done and the centre\'s settings changes (the same three dates for both students). Every record is synthetic; see provenance.',
    not_counted: 'Open timetable slots and follow-up due dates (schedules, not activity); generation and file dates.',
    provenance: {records: 'synthetic (data/history-2025-2026/profiles/ and the seeded simulation)', centre: 'synthetic (data/history-2025-2026/centre.json)',
      skills: `IDs and names from Milepost's 2025-26 history catalog at ${centre.skill_source.commit}`},
    inputs: Object.fromEntries(['data/history-2025-2026/centre.json', ...STUDENTS.map(id => `data/history-2025-2026/profiles/${id}.json`), ...STUDENTS.map(id => `fixtures/profiles/${id}.json`), 'scripts/build-history.cjs', 'src/rules.cjs', 'src/model.cjs']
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
    '| First and last date | ' + ids.map(id => `${c.students[id].earliest} to ${c.students[id].latest}`).join(' | ') + ` | ${c.union.earliest} to ${c.union.latest} |`,
    '| Longest pause | ' + ids.map(id => `${c.students[id].longest_gap.days} days (${c.students[id].longest_gap.from} to ${c.students[id].longest_gap.until})`).join(' | ') + ' | |',
    '| Months without activity | ' + ids.map(id => c.students[id].months_without_activity.join(', ') || 'none').join(' | ') + ` | ${c.union.months_without_activity.join(', ') || 'none'} |`,
    '| Suspensions | ' + ids.map(id => c.students[id].suspensions.map(s => `${s.from.slice(0, 10)} to ${s.until.slice(0, 10)}`).join('; ') || 'none').join(' | ') + ' | |', '',
    '## Dates by source', '', '| Source | ' + ids.map(name).join(' | ') + ' |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' |',
    ...Object.keys(c.students[ids[0]].dates_by_source).map(src => `| ${src.replace(/_/g, ' ')} | ` + ids.map(id => c.students[id].dates_by_source[src]).join(' | ') + ' |'), '',
    '## By month', '', '| Month | ' + ids.map(id => `${name(id)}: dates (records)`).join(' | ') + ' | Either student: dates |', '| --- | ' + ids.map(() => '---:').join(' | ') + ' | ---: |',
    ...Object.keys(c.union.dates_by_month).map(m => `| ${m} | ` + ids.map(id => `${c.students[id].by_month[m].dates} (${c.students[id].by_month[m].records})`).join(' | ') + ` | ${c.union.dates_by_month[m]} |`), '',
    '## Provenance', '', `Records: ${c.provenance.records}. Centre: ${c.provenance.centre}. Skills: ${c.provenance.skills}.`, '',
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

module.exports = {WINDOW, WINDOW_END, STUDENTS, FILES, TZ, timeline, simulate, historyFrom, historyAt, withHistory, coverage, coverageMarkdown, run, season, timetableOn};
if (require.main === module) {
  const args = process.argv.slice(2), writeTo = (b, target) => {
    fs.mkdirSync(target, {recursive: true});
    for (const name of FILES) fs.writeFileSync(path.join(target, name), JSON.stringify(b.files[name], null, 2) + '\n');
  };
  if (args[0] === '--at') {
    const [, id, cutoff, target] = args;
    if (!STUDENTS.includes(id) || !cutoff || !target) { console.error('Usage: build-history.cjs --at <daniel|maya> <ISO time> <dir>'); process.exit(2); }
    const b = historyAt(id, cutoff);
    writeTo(b, target);
    console.log(`Wrote the bundle of ${id} at ${cutoff} to ${target}: ${b.files['dataset.json'].expected_counts.records} records.`);
  } else if (args[0] === '--with-2027') {
    const [, id, target] = args;
    if (!STUDENTS.includes(id) || !target) { console.error('Usage: build-history.cjs --with-2027 <daniel|maya> <dir>'); process.exit(2); }
    const fixture = Object.fromEntries(FILES.map(f => [f, read(path.join(root, 'fixtures/students', id, f))]));
    const b = withHistory(fixture, id);
    writeTo(b, target);
    console.log(`Wrote the 2027 fixture of ${id} with the 2025-26 history to ${target}: ${b.files['dataset.json'].expected_counts.records} records, load at ${b.at}.`);
  } else {
    const check = args.includes('--check'), drift = run({check});
    if (drift.length) { console.error('Generated history drift: ' + drift.join(', ')); process.exit(1); }
    console.log(check ? 'The 2025-26 history matches its centre and visit lists.' : 'Wrote data/history-2025-2026/students/<id>/, coverage.json and coverage.md.');
  }
}
