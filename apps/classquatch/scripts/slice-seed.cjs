'use strict';
// Cuts the generated timeline (data/timeline.json) at a clock: a seed valid at that clock plus the later
// records as an ordered event schedule. The seed is the state after every timeline step at or before the
// clock, built by the App's own handlers; later steps become events. Steps with no event form (course setup,
// extension requests and withdrawals, post edits and deletes, read marks) cannot be scheduled: they are
// dropped with every step that needs them and listed in the report.
//   node scripts/slice-seed.cjs --clock 2026-03-23T08:00:00-06:00 --out DIR [--timeline FILE] [--no-check]
const fs = require('node:fs'), path = require('node:path');
const c = require('../src/common.cjs');
const dates = require('../src/dates.cjs');
const areas = require('../src/areas.cjs');
const {applyEvent} = require('../src/events.cjs');
const {OPS} = require('../src/operations.cjs');
const {validateSeed} = require('../src/model.cjs');
const {root, readJson, writeJson, arg, has, sha256:sha} = require('./lib.cjs');
const BINDING = {people:[{person_id:'person-noor', name:'Noor Haddad'}], accounts:[{app_id:'classquatch', account_id:'acct-noor', owner_person_id:'person-noor'}]};

// ---- files: scheduled submissions carry real bytes; seeded ones keep metadata only ----------------
// A file spec {filename, mime_type, size, seed} always yields the same bytes.
function fileBytes(spec) {
  const words = [];
  let h = sha(spec.seed);
  while (words.join(' ').length < spec.size) {words.push(h.slice(0, 8)); h = sha(h);}
  const body = (spec.title || spec.filename) + '\n' + words.join(' ');
  if (spec.mime_type === 'application/pdf') {
    const head = '%PDF-1.4\n% ' + (spec.title || spec.filename) + '\n', tail = '\n%%EOF\n';
    return Buffer.from(head + body.slice(0, Math.max(0, spec.size - head.length - tail.length)) + tail);
  }
  return Buffer.from(body.slice(0, spec.size));
}
function fileIn(spec) {
  const bytes = fileBytes(spec);
  return {filename:spec.filename, mime_type:spec.mime_type, base64:bytes.toString('base64'), sha256:sha(bytes)};
}
// The event Core receives: file specs turned into files.read-shaped objects.
function materialize(event) {
  const p = event.payload;
  if (!p || !Array.isArray(p.files)) return event;
  return {...event, payload:{...p, files:p.files.map(f => f.base64 ? f : fileIn(f))}};
}
const metadataOnly = {add:({files}) => files.map(() => null), read() {throw Object.assign(new Error('Seeded files are metadata only'), {code:'not_available'});}};
function memoryAssets() {
  const blobs = new Map();
  return {blobs, add({object_id, files}) {return files.map(f => {const id = 'att-' + sha(object_id + '|' + f.filename + '|' + f.sha256).slice(0, 40); blobs.set(id, f); return id;});},
    read(id) {if (!blobs.has(id)) throw Object.assign(new Error('Missing asset'), {code:'not_available'}); return blobs.get(id);}};
}
const context = (assets, at = null) => ({app_id:'classquatch', role:'infra', virtual_now:at, binding:BINDING, assets});

// ---- one timeline step through the App's handlers -----------------------------------------------
// setup: a term's courses, rubrics and initial items published together (one deadline-group sync).
// event: any of the twelve events, exactly as Infra applies it.
// op: her own action with no event form, run through the tool handler with acted_by {event, student}.
function applyStep(ctx, data, step) {
  ctx.virtual_now = step.at;
  if (step.k === 'event') return applyEvent(ctx, data, materialize(step.event));
  const actedBy = {kind:'event', event_id:step.id, actor:step.k === 'op' ? 'student' : 'instructor'};
  if (step.k === 'op') {
    c.writable(data, c.courseOf(data, step.args.id));
    areas.settle(ctx, data);
    const args = step.args.documents ? {...step.args, documents:step.args.documents.map(f => f.base64 ? f : fileIn(f))} : step.args;
    areas.area(OPS[step.op]).ops[step.op](ctx, data, c.copy(args), actedBy);
  } else if (step.k === 'setup') {
    areas.settle(ctx, data);
    for (const course of step.courses) {
      c.unusedId(data, course.course_id);
      data.courses.push({...c.copy(course), history:[{at:step.at, action:'course_published', acted_by:actedBy, detail:null}]});
    }
    data.rubrics.push(...c.copy(step.rubrics));
    const publish = areas.area('courses').events['item.published'];
    for (const payload of step.items) publish(ctx, data, c.copy(payload), actedBy, {event_id:step.id});
  } else c.fail('invalid_event', 'Unknown timeline step ' + step.k + '.');
  dates.syncGroups(ctx, data, actedBy);
  return data;
}
const loadTimeline = (file = path.join(root, 'data/timeline.json')) => readJson(file);
const ms = v => Date.parse(v);

// Steps after the clock as events, in `at` order. Returns {events, dropped}.
function scheduleAfter(timeline, clockMs, courseIds) {
  const later = timeline.steps.filter(s => ms(s.at) > clockMs), events = [], dropped = [], gone = new Set();
  const attempts = new Map();
  for (const s of later) if (s.attempt) {if (!attempts.has(s.attempt)) attempts.set(s.attempt, []); attempts.get(s.attempt).push(s);}
  for (const s of later) {
    const why = s.k === 'setup' ? 'course setup has no event form'
      : s.course_id && !courseIds.has(s.course_id) ? 'course ' + s.course_id + ' is set up after the clock'
      : (s.needs || []).some(id => gone.has(id)) ? 'needs a dropped step'
      : s.k === 'op' && !(s.attempt && attempts.get(s.attempt)[0].k === 'event') ? s.op + ' has no event form'
      : null;
    if (why) {gone.add(s.id); dropped.push({id:s.id, at:s.at, why}); continue;}
    if (s.k === 'op') continue;
    let event = s.event;
    if (s.attempt) {
      // Her attempt as one student.acted event at its real start: the answers she saved, and submitted_at = the time she submitted it.
      const rest = attempts.get(s.attempt).filter(x => x !== s), answers = new Map();
      for (const x of rest) if (x.op === 'quizzes.attempts.answer') for (const a of x.args.answers) answers.set(a.question_id, a.value);
      const submitted = rest.find(x => x.op === 'quizzes.attempts.submit');
      event = {...event, payload:{...event.payload, answers:[...answers].map(([question_id, value]) => ({question_id, value})), ...(submitted ? {submitted_at:submitted.at} : {})}};
    }
    events.push(materialize(event));
  }
  return {events, dropped};
}

// The seed at the clock and the schedule after it; `check` replays the schedule on a copy and validates both ends.
function slice(timeline, clock, {check = true} = {}) {
  const clockMs = ms(clock);
  if (!Number.isFinite(clockMs)) c.fail('invalid_time', 'The clock ' + clock + ' is not a valid time.');
  const data = c.copy(timeline.base), ctx = context(metadataOnly);
  for (const step of timeline.steps) {
    if (ms(step.at) > clockMs) break;
    try {applyStep(ctx, data, step);} catch (e) {throw new Error('Step ' + step.id + ' at ' + step.at + ' failed: ' + (e.code || '') + ' ' + e.message);}
  }
  ctx.virtual_now = clock;
  validateSeed(ctx, data);
  const {events, dropped} = scheduleAfter(timeline, clockMs, new Set(data.courses.map(x => x.course_id)));
  if (check) replay(data, clock, events);
  return {seed:data, clock, schedule:events, dropped};
}
// Applies the schedule in order to a copy of the seed as Infra would; throws on the first refusal.
function replay(seed, clock, events, {validateEvery = 0} = {}) {
  const data = c.copy(seed), ctx = context(memoryAssets(), clock);
  let previous = ms(clock);
  events.forEach((event, i) => {
    if (ms(event.at) < previous) throw new Error('Event ' + event.event_id + ' is out of order.');
    previous = ms(event.at);
    ctx.virtual_now = event.at;
    try {applyEvent(ctx, data, c.copy(event));} catch (e) {throw new Error('Event ' + event.event_id + ' (' + event.operation + ') refused: ' + (e.code || '') + ' ' + e.message);}
    if (validateEvery && (i + 1) % validateEvery === 0) validateSeed(ctx, data);
  });
  validateSeed(ctx, data);
  return {data, assets:ctx.assets};
}

if (require.main === module) {
  const clock = arg('--clock'), out = arg('--out');
  if (!clock || !out) {console.error('usage: node scripts/slice-seed.cjs --clock <instant> --out DIR [--timeline FILE] [--no-check]'); process.exit(64);}
  const tl = loadTimeline(arg('--timeline') || undefined);
  const r = slice(tl, clock, {check:!has('--no-check')});
  const tag = clock.replace(/[^0-9T]/g, '').slice(0, 13);
  fs.mkdirSync(out, {recursive:true});
  writeJson(path.join(out, 'seed-' + tag + '.json'), r.seed);
  writeJson(path.join(out, 'schedule-' + tag + '.json'), r.schedule, 1);
  console.log('Slice at ' + clock + ': ' + require('../src/model.cjs').records(r.seed).length + ' records, ' + r.schedule.length + ' scheduled events, ' + r.dropped.length + ' unschedulable steps dropped -> ' + path.relative(process.cwd(), out));
}

module.exports = {applyStep, slice, replay, scheduleAfter, loadTimeline, materialize, fileIn, fileBytes, context, metadataOnly, memoryAssets, BINDING};
