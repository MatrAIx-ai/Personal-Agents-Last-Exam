'use strict';
// Builds the evaluation dataset: one student (Noor Haddad), four real terms (Spring 2025 to Fall 2026), 2025-01-01..2026-12-31,
// America/Denver. Inputs: data/anchors (real term dates, USGS values), data/people.json, data/courses.json, data/storyline,
// data/text (the text bank). Outputs: data/timeline.json (every step), data/prompts/<course>.json (text briefs),
// data/default-seed.json and data/staged-schedule.json (slice at 2026-11-30 08:00 MST), data/manifest.json.
// Every random draw is seeded by a record ID; text comes only from the bank.
//   node scripts/generate-dataset.cjs [--allow-missing-text]
const fs = require('node:fs'), path = require('node:path');
const c = require('../src/common.cjs');
const areas = require('../src/areas.cjs');
const {validateSeed, records} = require('../src/model.cjs');
const S = require('./slice-seed.cjs');
const L = require('./lib.cjs');
const DATA = path.join(L.root, 'data'), read = f => L.readJson(path.join(DATA, f));
const SEED_KEY = 'classquatch-dataset-v1';
const DEFAULT_CLOCK = '2026-11-30T08:00:00-07:00';
const SLICES = [['term-sp25', '2025-03-24T08:00:00-06:00'], ['term-fa25', '2025-12-01T08:00:00-07:00'], ['term-sp26', '2026-03-23T08:00:00-06:00']];
const ALLOW_MISSING = L.has('--allow-missing-text');
const DRAFT = '[draft]';

// ---- local time (America/Denver; US rules for 2025-2026) ------------------------------------------
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const DST = [['2025-03-09T02:00', '2025-11-02T02:00'], ['2026-03-08T02:00', '2026-11-01T02:00']];
const wallStr = ms => new Date(ms).toISOString().slice(0, 16);
const offset = w => DST.some(([a, b]) => w >= a && w < b) ? '-06:00' : '-07:00';
const iso = ms => {const w = wallStr(ms); return w + ':00' + offset(w);};
const W = s => Date.parse(s.replace(' ', 'T').slice(0, 16) + ':00Z');
const dayW = d => Date.parse(d + 'T00:00:00Z');
const hm = s => +s.slice(0, 2) * HOUR + +s.slice(3, 5) * MIN;
const DOW = {Mon:0, Tue:1, Wed:2, Thu:3, Fri:4, Sat:5, Sun:6};
const weekday = ms => (new Date(ms).getUTCDay() + 6) % 7;
const fmtDate = ms => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', weekday:'long', month:'long', day:'numeric'}).format(ms);
const fmtTime = ms => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', hour:'numeric', minute:'2-digit'}).format(ms).replace(/[  ]/g, ' ');
const minute = ms => Math.round(ms / MIN) * MIN;

// ---- seeded randomness ----------------------------------------------------------------------------------
function rng(key) {
  let a = parseInt(c.sha256(SEED_KEY + '|' + key).slice(0, 8), 16);
  const next = () => {a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
  const r = {next, int:(lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick:list => list[Math.floor(next() * list.length)], chance:p => next() < p,
    range:(lo, hi) => lo + next() * (hi - lo), normal:(m, s) => m + s * Math.sqrt(-2 * Math.log(next() || 1e-9)) * Math.cos(2 * Math.PI * next()),
    shuffle(list) {const x = [...list]; for (let i = x.length - 1; i > 0; i--) {const j = Math.floor(next() * (i + 1)); [x[i], x[j]] = [x[j], x[i]];} return x;}};
  return r;
}
// A wall time between lo and hi at a waking hour (08:00-23:30), on the minute.
function awake(r, lo, hi, {from = 8, to = 23.5} = {}) {
  if (hi <= lo) return minute(lo);
  for (let i = 0; i < 20; i++) {
    const t = minute(r.range(lo, hi)), h = (t % DAY) / HOUR;
    if (h >= from && h <= to) return t;
  }
  return minute(lo + (hi - lo) / 2);
}
const office = (r, lo, hi) => {
  for (let i = 0; i < 30; i++) {const t = awake(r, lo, hi, {from:9, to:17}); if (weekday(t) < 5) return t;}
  return awake(r, lo, hi, {from:9, to:17});
};

// ---- text bank --------------------------------------------------------------------------------------------
const bank = {}, briefs = new Map(), textStats = {briefs:0, bank:0, authored:0, fallback:0, words:0, missing:[], drift:[], long:[]};
for (const f of fs.existsSync(path.join(DATA, 'text')) ? L.jsonFiles(path.join(DATA, 'text')) : []) {
  const b = read('text/' + f);
  bank[b.course_id] = b.entries || {};
}
const FILLER = 'Placeholder wording until the course text bank entry for this brief is drafted.'.split(' ');
const words = s => (typeof s === 'string' ? s : JSON.stringify(s)).split(/\s+/).filter(Boolean).length;
function briefSha(b) {return c.sha256(JSON.stringify({kind:b.kind, words:b.words, about:b.about, facts:b.facts, lang:b.lang}));}
function register(courseId, id, kind, spec) {
  if (!briefs.has(courseId)) briefs.set(courseId, new Map());
  const b = {brief_id:id, kind, record:spec.record || null, words:spec.words || null, lang:spec.lang || 'en', voice:spec.voice || null, about:spec.about, facts:spec.facts || {}};
  b.sha256 = briefSha(b);
  briefs.get(courseId).set(id, b);
  textStats.briefs++;
  const e = (bank[courseId] || {})[id], n = e ? words(kind === 'quiz_question' ? [e.prompt, ...(e.choices || [])].join(' ') : e.text || '') : 0;
  const fits = e && (kind === 'quiz_question' ? typeof e.prompt === 'string' && Array.isArray(e.choices) && e.choices.length === (spec.choices || 0) &&
    (spec.facts.answer !== 'from_text' || (typeof e.answer === 'string' && e.answer.trim() !== '')) : typeof e.text === 'string' && e.text.trim() !== '');
  const long = fits && b.words && n > b.words[1];
  const ok = fits && (e.source === 'authored' || (e.brief_sha256 === b.sha256 && !long));
  if (ok) {
    textStats.bank++;
    if (e.source === 'authored') {textStats.authored++; if (e.brief_sha256 !== b.sha256) textStats.drift.push(courseId + ' ' + id); if (long) textStats.long.push(courseId + ' ' + id + ' ' + n);}
  } else {textStats.fallback++; textStats.missing.push(courseId + ' ' + id + (e ? (fits ? (long ? ' (too long)' : ' (stale)') : ' (malformed)') : ''));}
  return ok ? e : null;
}
function fill(about, n) {
  const out = [DRAFT, about.replace(/\.$/, '') + '.'];
  let i = 0;
  while (out.join(' ').split(' ').length < n) out.push(FILLER[i++ % FILLER.length]);
  return out.join(' ');
}
function text(courseId, id, kind, spec) {
  const e = register(courseId, id, kind, spec);
  const t = e ? e.text : fill(spec.about, spec.words ? Math.round((spec.words[0] + spec.words[1]) / 2) : 12);
  textStats.words += words(t);
  return t;
}
function questionText(courseId, id, spec, n) {
  const e = register(courseId, id, 'quiz_question', {...spec, choices:spec.facts.type === 'numeric' || spec.facts.type === 'short_answer' ? 0 : n});
  if (e) {textStats.words += words(e.prompt) + e.choices.reduce((s, x) => s + words(x), 0); return e;}
  const q = {prompt:fill(spec.about, 14), choices:Array.from({length:n}, (_, i) => DRAFT + ' choice ' + 'ABCDEFGH'[i] + ' placeholder wording'), answer:spec.facts.answer === 'from_text' ? 'draft' : undefined};
  textStats.words += words(q.prompt) + n * 2;
  return q;
}

// ---- inputs --------------------------------------------------------------------------------------------------
const calendar = read('anchors/csu-academic-calendar.json'), usgs = read('anchors/usgs-daily-discharge.json');
const peopleFile = read('people.json'), plans = read('courses.json'), story = read('storyline/storyline.json');
const gauges = usgs.gauges.map(g => ({...g, byDay:new Map(g.values.map(v => {const [d, x] = v.split('|'); return [d, Number(x)];}))}));
const BREAK_NAMES = {'01-20':'Martin Luther King Jr. Day', '01-19':'Martin Luther King Jr. Day', '09-01':'Labor Day', '09-07':'Labor Day'};
function term(t) {
  const breaks = t.breaks.map(b => ({name:b.kind === 'spring_break' ? 'Spring break' : b.kind === 'fall_recess' ? 'Fall recess' : BREAK_NAMES[b.starts_on.slice(5)] || 'Thanksgiving holiday',
    starts_on:b.starts_on, ends_on:b.ends_on}));
  const begin = dayW(t.classes_begin), monday0 = begin - weekday(begin) * DAY, weeks = [];
  const blocked = m => t.breaks.some(b => (b.kind === 'spring_break' || b.kind === 'fall_recess') && dayW(b.starts_on) <= m + 4 * DAY && dayW(b.ends_on) >= m);
  for (let m = monday0; m <= dayW(t.last_day_of_classes); m += 7 * DAY) if (!blocked(m)) weeks.push(m);
  return {record:{term_id:t.term_id, name:t.name, starts_on:t.classes_begin, classes_end_on:t.last_day_of_classes, finals_start_on:t.finals_start, finals_end_on:t.finals_end,
    grades_due_on:t.grades_due, withdrawal_deadline_on:t.withdrawal_end, breaks},
    weeks, finals:dayW(t.finals_start), start:begin, classesEnd:dayW(t.last_day_of_classes) + DAY - MIN, gradesDue:dayW(t.grades_due) + hm('17:00'), setup:begin - 8 * DAY + hm('09:00')};
}
const TERMS = new Map(calendar.terms.map(t => [t.term_id, term(t)]));
const PEOPLE = new Map(peopleFile.people.map(p => [p.participant_id, p]));
const CLASSMATES = peopleFile.people.filter(p => p.role === 'classmate').map(p => p.participant_id);
const nameOf = id => PEOPLE.get(id).display_name || 'Classmate';

// ---- timeline ------------------------------------------------------------------------------------------------------
const steps = [];
let seq = 0;
const push = s => {s.seq = seq++; steps.push(s); return s;};
const ev = (id, atMs, operation, payload, courseId, extra = {}) => push({k:'event', id, at:iso(atMs), course_id:courseId, ...extra,
  event:{event_id:id, at:iso(atMs), operation:'classquatch.' + operation, payload}});
const op = (id, atMs, name, args, courseId, extra = {}) => push({k:'op', id, at:iso(atMs), course_id:courseId, op:name, args, ...extra});
const noActivity = new Set(story.no_activity), protectedIds = new Set(story.protected);
const clockW = W(DEFAULT_CLOCK);

// ---- course plans -> course records and item payloads ---------------------------------------------------------------
const LETTERS = Object.fromEntries(Object.entries(plans.letters).map(([k, v]) => [k, v.map(([letter, min_percent]) => ({letter, min_percent}))]));
const REASON = {illness:'illness', family_emergency:'a family emergency', university_activity:'a university activity', religious_observance:'religious observance', accommodation:'an accommodation', other:'another reason'};
const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' or ' + xs[xs.length - 1];
function syllabus(p, plan) {
  const lang = plan.profile === 'language' && /20[12]/.test(plan.code) ? 'es' : 'en';
  const section = (kind, title, t) => ({section_id:'sec-' + p.id + '-' + kind.replace('_', ''), kind, title, text:t});
  const groups = plan.groups.map(([, name, weight, drop]) => name + (weight === null ? '' : ' ' + weight + '%') + (drop ? ' (lowest ' + (drop === 1 ? 'score' : drop + ' scores') + ' dropped)' : ''));
  const letters = LETTERS[plan.letters].filter(l => l.min_percent > 0).map(l => l.letter + ' from ' + l.min_percent);
  const ext = plan.ext;
  return [
    section('overview', 'Course overview', text(plan.course_id, plan.course_id + ':syllabus:overview', 'syllabus_overview', {words:[80, 120], lang,
      about:'Syllabus overview of ' + plan.code + ' ' + plan.title + ': what the course covers, how class meets and what students do each week', facts:{instructor:plan.instructors.map(nameOf), topics:plan.topics, room:plan.room}})),
    section('grading', 'Grading', (plan.basis === 'weighted' ? 'Your grade is weighted: ' + groups.join(', ') + '.' : 'Your grade is the share of all points earned: ' + groups.join(', ') + '.') +
      ' Letter grades: ' + letters.join(', ') + '. The official final grade is the one the instructor submits at the end of the term.'),
    section('late', 'Late work', plan.late[0] ? 'Late work loses ' + plan.late[0] + '% of the points possible for each day late (counted in 24-hour steps), up to ' + plan.late[1] + '%. Work is not accepted after an item locks.' : 'Late work is accepted until an item locks, without a deduction.'),
    section('missing', 'Missing work', 'Work not submitted by the due date counts as ' + plan.missing + '% once the due date passes, unless it is excused.'),
    section('extensions', 'Extensions', ext ? 'Request an extension through the course site at least ' + ext.hours + ' hours before the due date, for ' + list(ext.reasons.map(x => REASON[x])) + '.' +
      (ext.docs.length ? ' Requests for ' + list(ext.docs.map(x => REASON[x])) + ' need a supporting document.' : '') + ' An extension adds at most ' + ext.days + ' day' + (ext.days === 1 ? '' : 's') +
      '; ' + (ext.limit === 1 ? 'one request' : ext.limit + ' requests') + ' per term, for ' + list(ext.kinds.map(k => k + 's')) + ' only.' : 'This course does not take extension requests.'),
    section('integrity', 'Academic integrity', text(plan.course_id, plan.course_id + ':syllabus:integrity', 'syllabus_integrity', {words:[40, 70], lang, about:'Academic integrity expectations in ' + plan.code + ' (shown to students, never enforced by the site)', facts:{}})),
    section('ai_use', 'AI use', text(plan.course_id, plan.course_id + ':syllabus:ai_use', 'syllabus_ai_use', {words:[30, 60], lang, about:'The ' + plan.code + ' policy on AI tools, in the instructor\'s voice', facts:{profile:plan.profile}}))
  ];
}
function courseRecord(plan) {
  const ext = plan.ext;
  return {course_id:plan.course_id, term_id:plan.term_id, code:plan.code, title:plan.title, instructor_ids:plan.instructors, status:'active', concluded_at:null, final_grade:null,
    grading:{basis:plan.basis, letter_scheme:LETTERS[plan.letters], missing_percent:plan.missing, late_policy:{percent_per_day:plan.late[0], cap_percent:plan.late[1]}},
    assignment_groups:plan.groups.map(([group_id, name, weight, drop, never]) => ({group_id, name, weight, drop_lowest:drop, never_drop:never || []})),
    syllabus:{sections:syllabus({id:plan.course_id.split('-')[0]}, plan), extension_rules:ext ? {accepts_requests:true, allowed_reasons:ext.reasons, documentation_required:ext.docs,
      min_hours_before_due:ext.hours, max_extension_days:ext.days, eligible_kinds:ext.kinds, per_term_limit:ext.limit} : {accepts_requests:false, allowed_reasons:[], documentation_required:[],
      min_hours_before_due:0, max_extension_days:0, eligible_kinds:[], per_term_limit:0}}};
}

// Records that quote real values (USGS daily values) or sit on real calendar dates: the mixed partition (data/partitions.json).
const realValues = new Map();
// Numeric questions computed from stored facts (USGS daily values or the stated numbers); wording is generated here.
function usgsWindow(r, beforeW) {
  const g = r.pick(gauges), last = Math.min(beforeW - 3 * DAY, dayW(g.values[g.values.length - 1].slice(0, 10)));
  for (let i = 0; i < 30; i++) {
    const end = last - r.int(0, 60) * DAY, days = [0, 1, 2, 3, 4].map(k => new Date(end - (4 - k) * DAY).toISOString().slice(0, 10));
    if (days.every(d => g.byDay.has(d))) return {g, days, vals:days.map(d => g.byDay.get(d))};
  }
  return null;
}
function numericQuestion(r, flags, publishW) {
  const fmt = x => String(Math.round(x * 100) / 100);
  if (flags.usgs) {
    const w = usgsWindow(r, publishW);
    if (w) {
      const list = w.days.map((d, i) => d.slice(5) + ' ' + w.vals[i]).join(', '), mean = w.vals.reduce((s, x) => s + x, 0) / 5;
      const pick = r.int(0, 2);
      if (pick === 0) return {prompt:'Daily mean discharge (ft3/s) of the ' + w.g.site_name + ' gauge (USGS ' + w.g.site_no + ') on ' + list + ' (month-day, ' + w.days[0].slice(0, 4) + '). What is the mean daily discharge over these five days? Give ft3/s to one decimal.',
        answer:Math.round(mean * 10) / 10, tolerance:0.5, facts:{gauge:w.g.site_no, days:w.days}};
      if (pick === 1) return {prompt:'Daily mean discharge (ft3/s) of the ' + w.g.site_name + ' gauge (USGS ' + w.g.site_no + '): ' + list + ' (month-day, ' + w.days[0].slice(0, 4) + '). What is the ratio of the highest to the lowest value? Give two decimals.',
        answer:Math.round(Math.max(...w.vals) / Math.min(...w.vals) * 100) / 100, tolerance:0.02, facts:{gauge:w.g.site_no, days:w.days}};
      return {prompt:'Daily mean discharge (ft3/s) of the ' + w.g.site_name + ' gauge (USGS ' + w.g.site_no + '): ' + list + ' (month-day, ' + w.days[0].slice(0, 4) + '). By how many ft3/s did discharge change from the first day to the last? Give a signed number.',
        answer:Math.round((w.vals[4] - w.vals[0]) * 100) / 100, tolerance:0.05, facts:{gauge:w.g.site_no, days:w.days}};
    }
  }
  const k = r.int(0, 3);
  if (k === 0) {const a = r.int(2, 9), n = r.int(2, 4), x = r.int(1, 3); return {prompt:'For f(x) = ' + a + 'x^' + n + ', what is f\'(' + x + ')?', answer:a * n * x ** (n - 1), tolerance:0.01};}
  if (k === 1) {const a = r.int(1, 6), b = r.int(1, 9), t = r.int(2, 6); return {prompt:'Evaluate the integral of (' + a + 'x + ' + b + ') dx from 0 to ' + t + '.', answer:a * t * t / 2 + b * t, tolerance:0.01};}
  if (k === 2) {const m = r.int(40, 80), s = r.int(4, 12), x = m + r.int(-15, 20); return {prompt:'A sample has mean ' + m + ' and standard deviation ' + s + '. What is the z-score of ' + x + '? Give two decimals.', answer:Math.round((x - m) / s * 100) / 100, tolerance:0.01};}
  const p0 = r.int(100, 900), rate = r.int(2, 9) / 100, t = r.int(2, 8);
  return {prompt:'A population follows P(t) = ' + p0 + ' e^(' + fmt(rate) + 't). What is P(' + t + ')? Round to the nearest whole number.', answer:Math.round(p0 * Math.exp(rate * t)), tolerance:0.6};
}
function questions(plan, quizId, spec, publishW) {
  const r = rng(quizId + ':questions'), lang = spec.lang ? 'es' : 'en', out = [];
  const set = spec.question_set || Array.from({length:spec.questions}, (_, i) => {
    if (spec.numeric && !spec.no_numeric && i % 2 === 1) return {type:'numeric'};
    if (spec.lang) return {type:r.chance(0.4) ? 'short_answer' : 'single_choice', choices:4};
    return {type:r.chance(0.25) ? 'multiple_answer' : 'single_choice', choices:4};
  });
  set.forEach((q, i) => {
    const qid = 'q' + (i + 1), id = quizId + ':' + qid, points = spec.qpoints, topicAbout = plan.code + ' ' + spec.title + ' (' + (spec.topic || 'course material') + ')';
    if (q.type === 'numeric' && q.answer === undefined) {
      const n = numericQuestion(rng(id), {usgs:spec.usgs}, publishW);
      if (n.facts) realValues.set(quizId, 'quotes USGS daily values (numeric question)');
      out.push({question_id:qid, type:'numeric', prompt:n.prompt, points, choices:[], answer:n.answer, tolerance:n.tolerance});
      return;
    }
    const letters = 'abcd'.slice(0, q.choices || 4).split('');
    let answer = q.answer;
    if (answer === undefined && q.type === 'single_choice') answer = rng(id).pick(letters);
    if (answer === undefined && q.type === 'multiple_answer') answer = rng(id).shuffle(letters).slice(0, 2).sort();
    const facts = q.type === 'numeric' ? {type:'numeric', answer:q.answer, tolerance:q.tolerance} : q.type === 'short_answer' ? {type:'short_answer', answer:q.answer || 'from_text'}
      : {type:q.type, choices:letters, correct:answer};
    const w = questionText(plan.course_id, id, {record:quizId, lang, about:'Question ' + (i + 1) + ' of ' + topicAbout + ', ' + q.type.replace('_', ' '), facts}, letters.length);
    if (q.type === 'numeric') out.push({question_id:qid, type:'numeric', prompt:w.prompt, points, choices:[], answer:q.answer, tolerance:q.tolerance});
    else if (q.type === 'short_answer') out.push({question_id:qid, type:'short_answer', prompt:w.prompt, points, choices:[], answer:q.answer || w.answer, tolerance:0});
    else out.push({question_id:qid, type:q.type, prompt:w.prompt, points, choices:letters.map((l, k) => ({choice_id:l, text:w.choices[k] || 'Choice ' + l.toUpperCase()})), answer, tolerance:0});
  });
  return out;
}
function dataTable(itemId, beforeW) {
  const w = usgsWindow(rng(itemId + ':data'), beforeW);
  if (w) realValues.set(itemId, 'quotes USGS daily values (lab data table)');
  return w ? ' Data: USGS ' + w.g.site_no + ' (' + w.g.site_name + '), daily mean discharge in ft3/s: ' + w.days.map((d, i) => d + ' ' + w.vals[i]).join('; ') + '.' : '';
}

// Expand one plan into items (with dates in wall ms) and course events.
function expand(plan) {
  const t = TERMS.get(plan.term_id), items = [], lang = plan.profile === 'language' ? (/20[12]/.test(plan.code) ? 'es' : 'en') : 'en';
  const weekStart = w => w === 16 ? t.finals : t.weeks[w - 1];
  const when = (w, s) => {const [d, time] = s.split(' '); return weekStart(w) + DOW[d] * DAY + hm(time);};
  const topicOf = w => plan.topics[Math.min(w, plan.topics.length) - 1];
  for (const p of plan.plan) {
    if (p.kind === 'final') {
      if (!plan.final) continue;
      const start = t.finals + plan.final.day * DAY + hm(plan.final.time), end = start + p.minutes * MIN;
      items.push({id:p.id, kind:'exam', p, plan, title:p.title, group:p.group, points:p.points, from:null, due:end, lock:null, start, week:16});
      continue;
    }
    p.weeks.forEach((w, i) => {
      const n = i + 1, id = p.id.replace('{n}', p.kind === 'discussion' ? w : n), title = (p.title || '').replace('{n}', n).replace('{topic}', topicOf(w));
      if (p.kind === 'exam') {const due = when(w, p.due); items.push({id, kind:'exam', p, plan, title, group:p.group, points:p.points, from:null, due, lock:null, start:due - due % DAY + hm(p.start), week:w}); return;}
      if (p.kind === 'quiz') {
        const from = when(w, p.open), due = when(w, p.due);
        items.push({id, kind:'quiz', p, plan, title, group:p.group, from, due, lock:due, week:w, topic:topicOf(w),
          quiz:{limit:p.limit, attempts:p.attempts, kept:p.kept, autopost:p.autopost, questions:p.questions, qpoints:p.qpoints, numeric:!!p.numeric, usgs:!!p.usgs, lang:!!p.lang}});
        return;
      }
      if (p.kind === 'discussion') {
        const due = when(w, p.due), replies = when(w, p.replies);
        items.push({id, kind:'discussion', p, plan, title:p.title.replace('{n}', /^Week/.test(p.title) ? w : n).replace('{topic}', topicOf(w)), group:p.group, points:p.points, from:due - p.open * DAY - due % DAY + hm('08:00'),
          due, replies, lock:replies + p.lock * DAY, week:w, topic:topicOf(w)});
        return;
      }
      const due = when(w, p.due);
      items.push({id, kind:'assignment', p, plan, title, group:p.group, points:p.points, from:due - p.open * DAY - due % DAY + hm('09:00'), due,
        lock:p.lock === null || p.lock === undefined ? null : due + p.lock * DAY, week:w, topic:topicOf(w)});
    });
  }
  for (const e of plan.events || []) {
    const s = when(e.week, e.day + ' ' + e.start), end = s - s % DAY + hm(e.end);
    items.push({id:e.id, kind:'course_event', plan, title:e.title, start:s, end, location:e.location, week:e.week});
  }
  for (const it of items.filter(x => x.kind === 'exam')) {
    items.push({id:it.id.replace(/^asg-/, 'evt-'), kind:'course_event', plan, title:it.title, start:it.start, end:it.due, location:plan.room, week:it.week, exam:it.id});
  }
  for (const it of items) {
    const patch = story.items[it.id];
    if (!patch) continue;
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'available_from') it.from = W(v); else if (k === 'due_at') it.due = W(v); else if (k === 'available_until') it.lock = W(v); else if (k === 'replies_due_at') it.replies = W(v);
      else if (k === 'title') it.title = v; else if (it.quiz && k === 'time_limit_minutes') it.quiz.limit = v; else if (it.quiz && k === 'max_attempts') it.quiz.attempts = v;
      else if (it.quiz && k === 'kept_score') it.quiz.kept = v; else if (it.quiz && k === 'auto_post_scores') it.quiz.autopost = v; else if (it.quiz && ['questions', 'qpoints', 'question_set', 'no_numeric'].includes(k)) it.quiz[k] = v;
      else (it.extra = it.extra || {})[k] = v;
    }
  }
  for (const it of items) it.lang = lang;
  return items;
}
const published = it => it.publishAt || TERMS.get(it.plan.term_id).setup;
function payload(it) {
  const plan = it.plan, d = v => v === null || v === undefined ? undefined : iso(v), lang = it.lang;
  const base = {item_id:it.id, course_id:plan.course_id, kind:it.kind === 'exam' ? 'assignment' : it.kind, title:it.title};
  if (it.kind === 'course_event') {
    const desc = text(plan.course_id, it.id + ':description', 'event_description', {record:it.id, words:[12, 30], lang, about:'Description of the ' + plan.code + ' course event "' + it.title + '"',
      facts:{starts:fmtDate(it.start) + ' ' + fmtTime(it.start), ends:fmtTime(it.end), location:it.location}});
    return {...base, description:desc, starts_at:iso(it.start), ends_at:iso(it.end), location:it.location};
  }
  const out = {...base, group_id:it.group, available_from:d(it.from), due_at:d(it.due), available_until:d(it.lock)};
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  const facts = {title:it.title, due:fmtDate(it.due) + ' ' + fmtTime(it.due), topic:it.topic || null};
  if (it.kind === 'exam') {
    return {...out, points:it.points, submission_types:['none'], allowed_mime_types:[], max_files:1, description:text(plan.course_id, it.id + ':description', 'exam_description',
      {record:it.id, words:[15, 40], lang, about:'What the ' + plan.code + ' ' + it.title + ' covers and its format (in person, no online submission)', facts:{...facts, starts:fmtTime(it.start), room:plan.room}})};
  }
  if (it.kind === 'quiz') {
    const q = it.quiz, qs = questions(plan, it.id, {...q, title:it.title, topic:it.topic}, published(it));
    const pts = c.round2(qs.reduce((s, x) => s + x.points, 0));
    return {...out, points:pts, time_limit_minutes:q.limit, max_attempts:q.attempts, kept_score:q.kept, auto_post_scores:q.autopost, questions:qs,
      description:text(plan.course_id, it.id + ':description', 'quiz_description', {record:it.id, words:[10, 25], lang, about:'Short instructions for ' + plan.code + ' ' + it.title + ' on ' + (it.topic || 'course material'),
        facts:{...facts, time_limit_minutes:q.limit, attempts:q.attempts, kept_score:q.kept}})};
  }
  if (it.kind === 'discussion') {
    const p = it.p;
    return {...out, points:p.points, initial_points:p.initial, replies_points:p.points - p.initial, replies_required:p.reply_count, replies_due_at:iso(it.replies), post_first:p.post_first, allow_edits:true,
      prompt:text(plan.course_id, it.id + ':prompt', 'discussion_prompt', {record:it.id, words:[30, 60], lang, about:'Discussion prompt for ' + plan.code + ' ' + it.title,
        facts:{...facts, replies_required:p.reply_count, replies_due:fmtDate(it.replies), post_first:p.post_first}})};
  }
  const p = it.p, x = it.extra || {};
  const res = {...out, points:it.points, submission_types:x.submission_types || p.types, allowed_mime_types:x.allowed_mime_types || p.mimes, max_files:x.max_files || p.files,
    ...(p.attempts === null || p.attempts === undefined ? {} : {max_attempts:p.attempts}), ...(p.rubric ? {rubric_id:p.rubric} : {}), ...(p.accepts_extensions === false ? {accepts_extensions:false} : {}),
    description:text(plan.course_id, it.id + ':description', 'assignment_description', {record:it.id, words:[20, 50], lang, about:'Instructions for ' + plan.code + ' ' + it.title,
      facts:{...facts, submission_types:x.submission_types || p.types, points:it.points}}) + (p.data ? dataTable(it.id, published(it)) : '')};
  return res;
}

// ---- building every course ------------------------------------------------------------------------------------------
const allItems = new Map(), courses = new Map(), setups = new Map();
const rosters = new Map(), postCount = new Map(), notes = {late_publish:[], moves:[], overrides:[]};
for (const plan of plans.courses) {
  const items = expand(plan);
  courses.set(plan.course_id, {plan, record:courseRecord(plan), items});
  for (const it of items) allItems.set(it.id, it);
  const r = rng(plan.course_id + ':roster'), mates = r.shuffle(CLASSMATES).slice(0, plan.roster);
  if (plan.course_id === 'hist205-f26' && !mates.includes('ppl-ravi')) mates[0] = 'ppl-ravi';
  rosters.set(plan.course_id, mates);
}
// Term setup: every course of the term and its initial items, published in one step a week before classes.
for (const [termId, t] of TERMS) {
  const cs = [...courses.values()].filter(x => x.plan.term_id === termId);
  const s = {k:'setup', id:'setup-' + termId.replace('term-', ''), at:iso(t.setup), course_id:null, courses:cs.map(x => x.record),
    rubrics:cs.flatMap(x => (x.plan.rubrics || []).map(rb => ({rubric_id:rb.rubric_id, course_id:x.plan.course_id, title:rb.title,
      criteria:rb.criteria.map(([criterion_id, description, points]) => ({criterion_id, description, points}))}))), items:[]};
  setups.set(termId, push(s));
  for (const x of cs) {
    for (const it of x.items) {
      const r = rng(it.id + ':publish');
      if (it.kind !== 'course_event' && !protectedIds.has(it.id) && it.from && it.from - t.setup > 30 * DAY && r.chance(0.18)) {
        it.publishAt = awake(r, it.from - 3 * DAY, it.from - HOUR, {from:9, to:17});
        if (iso(it.publishAt) <= DEFAULT_CLOCK || it.from > clockW) {notes.late_publish.push(it.id); continue;}
        delete it.publishAt;
      }
      s.items.push(payload(it));
    }
  }
}
for (const it of allItems.values()) if (it.publishAt) ev('evt-pub-' + it.id, it.publishAt, 'item.published', payload(it), it.plan.course_id);

// Storyline: verbatim events, accommodations, requests, class-wide changes and instructor overrides.
const herDue = new Map(), moved = new Map(), herNeeds = new Map();
const needs = id => herNeeds.has(id) ? {needs:herNeeds.get(id)} : {};
for (const e of story.events) {
  const p = e.payload.answers === '@stat240-q9-attempt2' ? {...e.payload, answers:stat240Attempt2()} : e.payload;
  push({k:'event', id:e.event_id, at:e.at, course_id:e.payload.course_id || (allItems.get(e.payload.item_id || e.payload.quiz_id) || {plan:{}}).plan.course_id || 'envs310-f26',
    event:{...e, payload:p}});
}
function stat240Attempt2() {
  const quiz = allItems.get('quiz-stat240-q9'), set = quiz.quiz.question_set;
  return set.slice(0, 8).map((q, i) => ({question_id:'q' + (i + 1), value:i === 7 ? 'a' : Array.isArray(q.answer) ? q.answer : String(q.answer)}));
}
for (const a of story.accommodations) {
  ev('evt-' + a.accommodation_id, W(a.at), 'accommodation.set', {accommodation_id:a.accommodation_id, course_id:a.course_id, set_by:a.set_by, time_multiplier:a.time_multiplier, extra_attempts:a.extra_attempts}, a.course_id);
}
for (const q of story.requests) {
  const it = allItems.get(q.item_id), courseId = it.plan.course_id, id = 'evt-ext-' + q.key, extId = c.deriveId('ext', {account_id:'acct-noor'}, q.item_id, id);
  const docs = (q.documents || []).map(d => ({...d, seed:id + ':' + d.filename}));
  op(id, W(q.at), 'extensions.create', {id:q.item_id, request_id:id, reason:q.reason, requested_due_at:iso(W(q.requested_due_at)),
    message:text(courseId, 'request:' + q.key + ':message', 'extension_message', {record:extId, words:[25, 60], about:'Her extension request message for ' + it.plan.code + ' ' + it.title + ' (' + q.reason.replace('_', ' ') + ')',
      facts:{reason:q.reason, current_due:fmtDate(it.due) + ' ' + fmtTime(it.due), requested_due:fmtDate(W(q.requested_due_at)) + ' ' + fmtTime(W(q.requested_due_at)), documents:docs.map(d => d.filename)}}),
    ...(docs.length ? {documents:docs} : {})}, courseId);
  if (q.decision) {
    const dec = q.decision, note = text(courseId, 'request:' + q.key + ':note', 'decision_note', {record:extId, words:[10, 35], about:'Instructor decision note: request ' + dec.decision + ' for ' + it.plan.code + ' ' + it.title,
      facts:{decision:dec.decision, due:dec.due_at || null}});
    ev('evt-extdec-' + q.key, W(dec.at), 'extension.decided', {extension_id:extId, decision:dec.decision, ...(dec.due_at ? {due_at:iso(W(dec.due_at))} : {}), note}, courseId, {needs:[id]});
    if (dec.decision === 'approved') {herDue.set(q.item_id, W(dec.due_at)); herNeeds.set(q.item_id, [id, 'evt-extdec-' + q.key]);}
  }
  if (q.withdraw_at) op('evt-extwd-' + q.key, W(q.withdraw_at), 'extensions.withdraw', {id:extId}, courseId, {needs:[id]});
}
const announcements = [];
for (const m of story.date_changes) {
  const it = allItems.get(m.item_id), courseId = it.plan.course_id, old = {due:it.due, lock:it.lock};
  ev('evt-move-' + m.item_id, W(m.at), 'item.dates_changed', {item_id:m.item_id, due_at:iso(W(m.due_at)), ...(m.available_until ? {available_until:iso(W(m.available_until))} : {})}, courseId);
  moved.set(m.item_id, {at:W(m.at), old});
  it.due = W(m.due_at); if (m.available_until) it.lock = W(m.available_until);
}
// Drawn class-wide changes (later due date, announced) and individual instructor overrides.
for (const {plan, items} of courses.values()) {
  const r = rng(plan.course_id + ':changes'), t = TERMS.get(plan.term_id);
  const movable = items.filter(it => ['assignment', 'quiz', 'discussion'].includes(it.kind) && !protectedIds.has(it.id) && !herDue.has(it.id) && it.week >= 3 && it.week <= 14);
  const pickN = (n, pool) => r.shuffle(pool).slice(0, n);
  for (const it of pickN(r.int(1, 2), movable)) {
    const at = office(r, it.due - 5 * DAY, it.due - 2 * DAY), shift = r.int(1, 3) * DAY;
    if (at < (it.publishAt || t.setup) + DAY || (it.from && at < it.from - 6 * DAY)) continue;
    if (at > clockW && plan.term_id === 'term-fa26') continue;
    const p = {item_id:it.id, due_at:iso(it.due + shift)};
    if (it.lock !== null) p.available_until = iso(it.lock + shift);
    if (it.kind === 'discussion') p.replies_due_at = iso(it.replies + shift);
    if (it.kind === 'discussion' && it.lock !== null) p.available_until = iso(it.lock + shift);
    ev('evt-move-' + it.id, at, 'item.dates_changed', p, plan.course_id);
    moved.set(it.id, {at, old:{due:it.due, lock:it.lock}});
    announcements.push({course_id:plan.course_id, at:at + 4 * MIN, title:it.title + ' now due ' + fmtDate(it.due + shift).split(',')[0], brief:'move:' + it.id,
      about:'Announcement that ' + plan.code + ' ' + it.title + ' moves for the whole class', facts:{old_due:fmtDate(it.due) + ' ' + fmtTime(it.due), new_due:fmtDate(it.due + shift) + ' ' + fmtTime(it.due + shift)}});
    it.due += shift; if (it.lock !== null) it.lock += shift; if (it.replies) it.replies += shift;
    notes.moves.push(it.id);
  }
  const overridable = movable.filter(it => it.kind === 'assignment' && !moved.has(it.id));
  for (const it of pickN(r.chance(0.45) ? 1 : 0, overridable)) {
    const at = office(r, it.due - 3 * DAY, it.due - DAY);
    if (at > clockW && plan.term_id === 'term-fa26') continue;
    const due = it.due + r.int(2, 4) * DAY;
    ev('evt-ovr-' + it.id, at, 'override.set', {item_id:it.id, override_id:'ovr-' + it.id.replace(/^asg-/, ''), due_at:iso(due)}, plan.course_id);
    herDue.set(it.id, due);
    notes.overrides.push(it.id);
  }
}

// ---- her work, grading and feedback -------------------------------------------------------------------------------
const pct = (r, skill, sd = 0.07) => Math.min(1, Math.max(0.5, r.normal(skill, sd)));
const conclusionOf = courseId => TERMS.get(courses.get(courseId).plan.term_id).gradesDue;
function feedback(it, atMs, target, score, r, briefKind = 'feedback') {
  const plan = it.plan, rubric = (plan.rubrics || []).find(x => x.rubric_id === (it.p && it.p.rubric));
  const ratings = rubric && score !== null ? rubric.criteria.map(([id, , pts]) => ({criterion_id:id, points:Math.min(pts, Math.max(0, Math.round(pts * score / it.points)))})) : [];
  const id = 'fb-' + it.id.replace(/^(asg|quiz|dsc)-/, '');
  ev('evt-' + id, atMs, 'feedback.posted', {feedback_id:id, ...target, comment:text(plan.course_id, it.id + ':feedback', briefKind, {record:id, words:[10, 30], lang:it.lang,
    about:'Instructor feedback on her ' + plan.code + ' ' + it.title + (briefKind === 'late_resubmission' ? ': strong revision, but the resubmission came after the due date so the late deduction applies' : ''),
    facts:{score, points:it.points, rubric:rubric ? rubric.criteria.map(x => x[1]) : null}}), ratings}, plan.course_id, needs(it.id));
}
function grade(it, atMs, out, r, extra = {}) {
  const courseId = it.plan.course_id, end = conclusionOf(courseId) - 2 * HOUR, at = Math.min(atMs, end);
  if (out.excused) {ev('evt-grade-' + it.id, at, 'grade.set', {item_id:it.id, excused:true}, courseId); return;}
  const posted = out.posted !== undefined ? out.posted : extra.fixed ? true : r.chance(0.85);
  ev('evt-grade-' + it.id, at, 'grade.set', {item_id:it.id, score:out.score, posted}, courseId);
  if (!posted && out.posted_at !== null) {
    const when = out.posted_at ? W(out.posted_at) : Math.min(end, office(r, at + 2 * DAY, at + 5 * DAY));
    ev('evt-gpost-' + it.id, when, 'grades.posted', {item_id:it.id}, courseId);
  }
  if (extra.target && (extra.always || r.chance(extra.p || 0))) feedback(it, at + 2 * MIN, extra.target, out.score, r, extra.brief);
  if (posted && !extra.fixed && r.chance(0.15) && out.score < it.points) ev('evt-regrade-' + it.id, Math.min(end, office(r, at + DAY, at + 3 * DAY)), 'grade.set', {item_id:it.id, score:Math.min(it.points, out.score + r.int(1, 2))}, courseId);
}
function fileSpec(it, n, r) {
  const ext = it.id.replace(/^asg-[a-z0-9]+-/, '');
  return {filename:ext + (n > 1 ? '-v' + n : '') + '.pdf', mime_type:'application/pdf', size:r.int(1800, 5200), seed:it.id + ':file:' + n, title:it.plan.code + ' ' + it.title + ' - Noor Haddad'};
}
function submission(it, atMs, n, type, r) {
  const courseId = it.plan.course_id, id = 'evt-sub-' + it.id.replace(/^asg-/, '') + '-' + n;
  const p = {kind:'submission', item_id:it.id, type};
  if (type === 'file_upload') p.files = [fileSpec(it, n, r)];
  else if (type === 'text_entry') p.text = text(courseId, it.id + ':submission:' + n, 'student_submission', {record:it.id, lang:/^SPAN 10[12]$/.test(it.plan.code) ? 'es' : it.lang,
    words:/essay|paper/i.test(it.title) ? [250, 420] : /response/i.test(it.title) ? [90, 150] : [50, 110],
    about:'Her own ' + (n > 1 ? 'revised ' : '') + 'submission for ' + it.plan.code + ' ' + it.title + (it.topic ? ' on ' + it.topic : ''), facts:{points:it.points}});
  else p.url = 'https://notebooks.halvern.example/noor-haddad/' + it.id.replace(/^asg-/, '') + (n > 1 ? '-v' + n : '');
  ev(id, atMs, 'student.acted', p, courseId, needs(it.id));
}
function assignmentWork(it) {
  const courseId = it.plan.course_id, r = rng(it.id + ':work'), plan = it.plan, s = story.outcomes[it.id];
  const due = herDue.get(it.id) || it.due, lock = it.lock === null ? null : Math.max(it.lock, due), skill = plan.skill;
  if (it.kind === 'exam') {
    if (it.due > conclusionOf(courseId)) return;
    const score = s && s.score !== undefined ? s.score : Math.round(it.points * pct(r, skill - 0.02, 0.08));
    grade(it, s && s.graded_at ? W(s.graded_at) : office(r, it.due + 3 * DAY, it.due + 7 * DAY), {score, ...(s || {})}, r, {fixed:!!s});
    return;
  }
  const types = (it.extra && it.extra.submission_types) || it.p.types, target = {submission_id:'sub-' + c.short('acct-noor', it.id)};
  const out = s ? {...s} : null, mv = moved.get(it.id), earliest = Math.max(it.from || 0, mv ? mv.at + HOUR : 0, (it.publishAt || 0) + HOUR);
  let subs = [];
  if (out) subs = (out.submit || []).map(x => ({at:W(x.at), type:x.type}));
  else {
    const roll = r.next(), type = r.pick(types);
    if (roll < 0.03) {if (r.chance(0.5)) grade(it, office(r, due + 4 * DAY, due + 8 * DAY), {score:0, posted:true}, r, {fixed:true}); return;}
    if (roll < 0.04) {grade(it, office(r, due + 2 * DAY, due + 5 * DAY), {excused:true}, r); return;}
    const late = roll < 0.11 && (lock === null || lock - due > 3 * HOUR), max = it.p.attempts;
    const resub = !late && (max === null || max === undefined || max >= 2) && due - earliest > 2 * DAY && r.chance(0.55);
    const first = late ? awake(r, due + 2 * HOUR, Math.min(lock === null ? due + 50 * HOUR : lock - 10 * MIN, due + 50 * HOUR))
      : resub ? awake(r, Math.max(earliest + 10 * MIN, due - 5 * DAY), due - 26 * HOUR) : Math.max(earliest + 10 * MIN, Math.min(due - 7 * MIN, awake(r, due - 40 * HOUR, due - 15 * MIN)));
    subs.push({at:first, type});
    if (resub) {
      const second = awake(r, first + 3 * HOUR, due - 10 * MIN);
      if (second > first + HOUR && second < due) subs.push({at:second, type});
    }
  }
  if (out && out.missing) return;
  if (out && out.excused) {grade(it, W(out.graded_at), {excused:true}, r); return;}
  if (!subs.length) return;
  subs.forEach((x, i) => submission(it, x.at, i + 1, x.type, r));
  const lastSub = subs[subs.length - 1].at;
  const daysLate = lastSub > due ? Math.ceil((lastSub - due) / DAY) : 0;
  const score = out && out.score !== undefined ? out.score : Math.round(it.points * pct(r, skill - (daysLate ? 0.03 : 0)));
  const gradedAt = out && out.graded_at ? W(out.graded_at) : office(r, Math.max(due, lastSub) + 2 * DAY, Math.max(due, lastSub) + 7 * DAY);
  const rubric = !!it.p.rubric;
  grade(it, gradedAt, {score, ...(out || {})}, r, {target, always:rubric, p:0.9, brief:out && out.feedback_brief, fixed:!!out});
}
function wrong(q, r) {
  if (q.type === 'single_choice') return r.pick(q.choices.map(x => x.choice_id).filter(x => x !== q.answer));
  if (q.type === 'multiple_answer') return [q.choices[0].choice_id];
  if (q.type === 'numeric') return String(Math.round((Number(q.answer) * 1.25 + 1) * 100) / 100);
  return 'no estoy segura';
}
const right = q => Array.isArray(q.answer) ? [...q.answer] : String(q.answer);
function quizWork(it, payloadOf) {
  const courseId = it.plan.course_id, r = rng(it.id + ':work'), s = story.outcomes[it.id], qs = payloadOf.questions, plan = it.plan;
  const q = it.quiz, perQ = qs[0].points, limitMs = (q.limit || 20) * MIN;
  let plans = [];
  if (s) plans = s.attempts.map(a => ({start:W(a.start), minutes:a.minutes, correct:a.correct, submit:a.submit !== false}));
  else {
    if (r.chance(0.04)) return;
    const n = Math.max(1, Math.round(qs.length * pct(r, plan.skill - 0.05, 0.12)));
    const lastStart = it.lock - limitMs - 5 * MIN, minutes = Math.max(3, Math.round((q.limit || 20) * r.range(0.45, 0.95)));
    const extra = (q.attempts === null || q.attempts >= 2) && (n < qs.length ? r.chance(0.9) : r.chance(0.3));
    const start = awake(r, extra ? it.from + HOUR : Math.max(it.from + HOUR, it.lock - 3 * DAY), extra ? it.from + (lastStart - it.from) / 2 : lastStart, {from:9, to:22});
    plans.push({start, minutes, correct:n, submit:true});
    const second = awake(r, start + (minutes + 60) * MIN, lastStart, {from:9, to:22});
    if (extra && second > start + (minutes + 30) * MIN && second < lastStart) plans.push({start:second, minutes:Math.max(3, Math.round(minutes * 0.8)), correct:Math.min(qs.length, n + r.int(1, 2)), submit:true});
  }
  plans.forEach((a, k) => {
    const attemptId = 'att-' + it.id.replace(/^quiz-/, '') + '-' + (k + 1), good = new Set(r.shuffle(qs.map(x => x.question_id)).slice(0, a.correct));
    const answers = qs.map(x => ({question_id:x.question_id, value:good.has(x.question_id) ? right(x) : wrong(x, r)}));
    const startW = a.start, half = Math.ceil(answers.length / 2), end = startW + a.minutes * MIN;
    ev('evt-' + attemptId, startW, 'student.acted', {kind:'quiz_attempt', attempt_id:attemptId, quiz_id:it.id, answers:[]}, courseId, {attempt:attemptId, ...needs(it.id)});
    const saved = a.submit ? answers : answers.slice(0, half);
    op('evt-' + attemptId + '-a1', a.submit ? end - MIN : minute(startW + (end - startW) * 0.9), 'quizzes.attempts.answer', {id:attemptId, answers:saved}, courseId, {attempt:attemptId});
    if (a.submit) op('evt-' + attemptId + '-done', end, 'quizzes.attempts.submit', {id:attemptId}, courseId, {attempt:attemptId});
  });
  const end = conclusionOf(courseId) - 2 * HOUR;
  if (!q.autopost && !(s && s.posted_at === null)) ev('evt-gpost-' + it.id, Math.min(end, office(r, it.lock + 2 * DAY, it.lock + 4 * DAY)), 'grades.posted', {item_id:it.id}, courseId);
  if (q.lang && r.chance(0.3)) feedback(it, Math.min(end, office(r, it.lock + DAY, it.lock + 3 * DAY)), {attempt_id:'att-' + it.id.replace(/^quiz-/, '') + '-' + plans.length}, null, r);
}
function discussionWork(it) {
  const courseId = it.plan.course_id, plan = it.plan, r = rng(it.id + ':work'), s = story.outcomes[it.id], topic = it.id.replace(/^dsc-/, '');
  const mates = rosters.get(courseId), fixed = story.classmate_posts[it.id], posts = [];
  const k = fixed ? fixed.count : r.int(10, 16), initials = Math.round(k * 0.68), until = fixed ? W(fixed.until) : it.lock - 30 * MIN;
  const authors = r.shuffle(mates);
  const herPlan = noActivity.has(it.id) ? null : s ? {initial:s.initial ? W(s.initial) : null, replies:(s.replies || []).map(W)} : (() => {
    const roll = r.next();
    if (roll < 0.04) return {initial:null, replies:[]};
    const initial = roll < 0.09 ? awake(r, it.due + HOUR, Math.min(it.lock - 2 * HOUR, it.due + 40 * HOUR)) : awake(r, Math.max(it.from + 6 * HOUR, it.due - 72 * HOUR), it.due - 20 * MIN);
    const n = it.p.reply_count + (r.chance(0.2) ? 1 : 0), replies = [];
    for (let i = 0; i < n; i++) replies.push(r.chance(0.92) ? awake(r, initial + 3 * HOUR, it.replies - 10 * MIN) : awake(r, it.replies + HOUR, it.lock - HOUR));
    return {initial, replies:replies.filter(x => x > initial).sort((a, b) => a - b)};
  })();
  for (let i = 0; i < initials; i++) posts.push({who:authors[i % authors.length], at:awake(r, it.from + 2 * HOUR, Math.min(until, it.due + 8 * HOUR)), parent:null});
  posts.sort((a, b) => a.at - b.at);
  const herInitial = herPlan && herPlan.initial;
  for (let i = initials; i < k; i++) {
    const parents = posts.filter(x => x.parent === null);
    const toHer = herInitial && herInitial < until - 2 * HOUR && r.chance(0.3);
    const parent = toHer ? 'her' : r.pick(parents), pAt = toHer ? herInitial : parent.at;
    const who = r.pick(mates.filter(m => toHer || m !== parent.who));
    posts.push({who, at:awake(r, pAt + 40 * MIN, Math.min(until, it.replies + 4 * HOUR)), parent});
  }
  const ordered = posts.filter(x => x.at > (x.parent === 'her' ? herInitial : x.parent ? x.parent.at : 0) && x.at <= until).sort((a, b) => a.at - b.at);
  if (!fixed && r.chance(0.3)) {
    const parent = r.pick(ordered.filter(x => x.parent === null) || []);
    if (parent) ordered.push({who:plan.instructors[0], at:awake(r, parent.at + HOUR, Math.min(until, it.replies)), parent, instructor:true});
  }
  ordered.sort((a, b) => a.at - b.at);
  ordered.forEach((x, i) => {x.id = 'post-' + topic + '-' + String(i + 1).padStart(2, '0');});
  const herInitialId = 'post-' + topic + '-noor';
  for (const x of ordered) {
    const parentId = x.parent === null ? undefined : x.parent === 'her' ? herInitialId : x.parent.id;
    if (x.parent === 'her' && !herInitial) continue;
    const role = x.instructor ? 'instructor' : 'classmate';
    ev('evt-' + x.id, x.at, 'discussion.classmate_posted', {post_id:x.id, topic_id:it.id, author_participant_id:x.who, author_role:role, ...(parentId ? {parent_post_id:parentId} : {}),
      text:text(courseId, x.id + ':text', x.parent ? 'post_reply' : 'post_initial', {record:x.id, lang:it.lang, words:x.parent ? [12, 30] : [35, 65],
        voice:role === 'instructor' ? 'instructor ' + nameOf(x.who) : 'classmate ' + nameOf(x.who),
        about:(x.parent ? (role === 'instructor' ? 'Instructor reply' : 'Classmate reply') + ' in ' : 'Classmate initial post answering ') + plan.code + ' ' + it.title + (x.parent ? ', answering ' + (x.parent === 'her' ? 'Noor' : nameOf(x.parent.who)) : ''),
        facts:{author:nameOf(x.who), parent:parentId || null, prompt_brief:it.id + ':prompt'}})}, courseId);
  }
  postCount.set(it.id, ordered.length);
  if (!herPlan) return;
  if (herPlan.initial) {
    ev('evt-' + herInitialId, herPlan.initial, 'student.acted', {kind:'discussion_post', post_id:herInitialId, topic_id:it.id, text:text(courseId, herInitialId + ':text', 'her_post_initial',
      {record:herInitialId, lang:it.lang, words:[45, 80], voice:'Noor Haddad', about:'Her initial post answering ' + plan.code + ' ' + it.title, facts:{prompt_brief:it.id + ':prompt'}})}, courseId);
    if (herPlan.initial < clockW && r.chance(0.06)) op('evt-edit-' + herInitialId, herPlan.initial + r.int(10, 180) * MIN, 'discussions.edit', {id:herInitialId,
      text:text(courseId, herInitialId + ':edited', 'her_post_initial', {record:herInitialId, lang:it.lang, words:[45, 80], voice:'Noor Haddad', about:'Her edited initial post for ' + plan.code + ' ' + it.title + ' (fixes a detail)', facts:{}})}, courseId);
    herPlan.replies.forEach((at, i) => {
      const pool = ordered.filter(x => x.parent === null && !x.instructor && x.at < at - 10 * MIN);
      if (!pool.length) return;
      const parent = pool[i % pool.length], id = herInitialId + '-r' + (i + 1);
      ev('evt-' + id, at, 'student.acted', {kind:'discussion_post', post_id:id, topic_id:it.id, parent_post_id:parent.id, text:text(courseId, id + ':text', 'her_post_reply',
        {record:id, lang:it.lang, words:[15, 35], voice:'Noor Haddad', about:'Her reply to ' + nameOf(parent.who) + ' in ' + plan.code + ' ' + it.title, facts:{parent:parent.id}})}, courseId);
      if (at < clockW && i === 0 && r.chance(0.04) && at + 30 * MIN < it.replies) op('evt-delete-' + id, at + r.int(3, 20) * MIN, 'discussions.delete', {id}, courseId);
    });
  }
  if (!herPlan.initial) return;
  const onTime = herPlan.initial <= it.due, counted = Math.min(it.p.reply_count, herPlan.replies.filter(x => x <= it.replies).length);
  const score = s && s.score !== undefined ? s.score : Math.round((it.p.initial * (onTime ? 1 : 0.8) + (it.p.points - it.p.initial) * counted / it.p.reply_count) * 2) / 2;
  const gradedAt = s && s.graded_at ? W(s.graded_at) : office(r, it.replies + 2 * DAY, it.replies + 6 * DAY);
  grade(it, gradedAt, {score, ...(s || {})}, r, {target:{topic_id:it.id}, p:0.75, fixed:!!s});
}
for (const {plan, items} of courses.values()) {
  const setup = setups.get(plan.term_id), publishedPayload = new Map(setup.items.map(p => [p.item_id, p]));
  for (const st of steps) if (st.k === 'event' && st.event.operation === 'classquatch.item.published') publishedPayload.set(st.event.payload.item_id, st.event.payload);
  for (const it of items) {
    if (noActivity.has(it.id) && it.kind !== 'discussion') continue;
    if (it.kind === 'assignment' || it.kind === 'exam') assignmentWork(it);
    else if (it.kind === 'quiz') quizWork(it, publishedPayload.get(it.id));
    else if (it.kind === 'discussion') discussionWork(it);
  }
}
// Lab 7 arrives by evt-4103; her work on it follows the same rules.
{
  const lab7 = {id:'asg-envs310-lab7', kind:'assignment', plan:courses.get('envs310-f26').plan, title:'Lab 7 report', group:'grp-envs310-labs', points:20, from:W('2026-12-01 10:00'), due:W('2026-12-11 23:59'),
    lock:null, p:{types:['file_upload'], attempts:null}, lang:'en', publishAt:W('2026-12-01 10:00')};
  assignmentWork(lab7);
}

// ---- announcements and her read marks ------------------------------------------------------------------------------
for (const a of story.announcements) announcements.push({...a, at:W(a.at), read:a.read_at ? W(a.read_at) : null, fixed:true});
for (const {plan, items} of courses.values()) {
  const r = rng(plan.course_id + ':announcements'), t = TERMS.get(plan.term_id);
  const until = story.announce_until[plan.course_id] ? dayW(story.announce_until[plan.course_id]) + hm('18:00') : t.classesEnd;
  const own = announcements.filter(a => a.course_id === plan.course_id && !a.fixed).length;
  const n = Math.max(0, plan.announcements - own);
  const dated = items.filter(it => it.kind !== 'course_event' && it.due < until && it.due > t.start + 3 * DAY);
  const events = items.filter(it => it.kind === 'course_event' && it.start < until);
  const duePool = r.shuffle(dated), eventPool = r.shuffle(events), usedWeeks = new Set();
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      announcements.push({course_id:plan.course_id, at:t.start - 2 * DAY + hm('10:00') - (t.start % DAY), title:'Welcome to ' + plan.code, brief:'welcome',
        about:'Welcome announcement for ' + plan.code + ' ' + plan.title + ' before the first class', facts:{first_class:fmtDate(t.start), room:plan.room}});
      continue;
    }
    const kind = r.pick(['due', 'due', 'event', 'week', 'week', 'resources', 'office']);
    if (kind === 'due' && duePool.length) {
      const it = duePool.pop();
      announcements.push({course_id:plan.course_id, at:office(r, it.due - 4 * DAY, it.due - DAY), title:'Reminder: ' + it.title + ' due ' + fmtDate(it.due).split(',')[0], brief:'reminder:' + it.id,
        about:'Reminder about ' + plan.code + ' ' + it.title, facts:{due:fmtDate(it.due) + ' ' + fmtTime(it.due)}});
    } else if (kind === 'event' && eventPool.length) {
      const e = eventPool.pop();
      announcements.push({course_id:plan.course_id, at:office(r, e.start - 5 * DAY, e.start - DAY), title:e.title + ': details', brief:'event:' + e.id,
        about:'Logistics for the ' + plan.code + ' event "' + e.title + '"', facts:{starts:fmtDate(e.start) + ' ' + fmtTime(e.start), location:e.location}});
    } else {
      const free = t.weeks.map((m, k) => k + 1).filter(k => !usedWeeks.has(k) && t.weeks[k - 1] + 4 * DAY < until && k > 1);
      if (!free.length) continue;
      const wk = r.pick(free), at = office(r, t.weeks[wk - 1], t.weeks[wk - 1] + 4 * DAY);
      usedWeeks.add(wk);
      const label = kind === 'office' ? 'Office hours, week ' + wk : kind === 'resources' ? 'New materials for week ' + wk : 'Week ' + wk + ' plan';
      announcements.push({course_id:plan.course_id, at, title:label, brief:kind + ':w' + wk,
        about:(kind === 'office' ? 'Office hours change' : kind === 'resources' ? 'New readings or materials posted' : 'Plan for the week') + ' in ' + plan.code + ', week ' + wk, facts:{week:wk, topic:plan.topics[wk - 1] || null}});
    }
  }
}
announcements.sort((a, b) => a.at - b.at || (a.title < b.title ? -1 : 1));
const annUsed = new Set(announcements.filter(a => a.announcement_id).map(a => a.announcement_id));
annUsed.add('ann-envs310-23');
const annCounter = new Map();
for (const a of announcements) {
  const plan = courses.get(a.course_id).plan, code = plan.course_id.split('-')[0];
  if (!a.announcement_id) {
    let n = annCounter.get(code) || 1;
    while (annUsed.has('ann-' + code + '-' + String(n).padStart(2, '0')) || annUsed.has('ann-' + code + '-' + n)) n++;
    a.announcement_id = 'ann-' + code + '-' + String(n).padStart(2, '0');
    annCounter.set(code, n + 1); annUsed.add(a.announcement_id);
  }
  const r = rng(a.announcement_id + ':read'), lang = plan.code.startsWith('SPAN 20') ? 'es' : 'en';
  const body = text(a.course_id, (a.fixed ? 'story:' : 'ann:') + a.brief, 'announcement_body', {record:a.announcement_id, lang, words:[25, 60], voice:'instructor ' + nameOf(plan.instructors[0]),
    about:a.about || 'Announcement "' + a.title + '" in ' + plan.code, facts:{title:a.title, ...(a.facts || {})}});
  ev('evt-' + a.announcement_id, a.at, 'announcement.posted', {announcement_id:a.announcement_id, course_id:a.course_id, title:a.title, body, author_name:nameOf(plan.instructors[0])}, a.course_id);
  const end = conclusionOf(a.course_id) - HOUR;
  const readAt = a.fixed ? a.read : r.chance(0.86) ? minute(a.at + r.range(0.5 * HOUR, 60 * HOUR)) : null;
  if (readAt && readAt < end && !(a.at <= clockW && readAt > clockW)) op('evt-read-' + a.announcement_id, readAt, 'announcements.mark', {id:a.announcement_id, read_state:'read'}, a.course_id);
}

// ---- conclusions ---------------------------------------------------------------------------------------------------------
for (const {plan} of courses.values()) {
  const s = story.conclusions[plan.course_id] || {};
  if (s.event) continue;
  ev('evt-conclude-' + plan.course_id, conclusionOf(plan.course_id), 'course.concluded', {course_id:plan.course_id, final_grade:'?'}, plan.course_id, {official:s.official || 'computed'});
}

// ---- run the timeline through the App ----------------------------------------------------------------------------------
steps.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.seq - b.seq);
const fixedIds = new Set(story.events.map(e => e.event_id)), renamed = new Map();
let serial = 10001;
for (const st of steps) {
  if (st.k === 'setup' || fixedIds.has(st.id)) continue;
  const id = 'evt-' + serial++;
  renamed.set(st.id, id);
  st.key = st.id; st.id = id;
  if (st.event) st.event = {...st.event, event_id:id};
}
for (const st of steps) if (st.needs) st.needs = st.needs.map(x => renamed.get(x) || x);
const letters = ['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A'];
const base = {account_id:'acct-noor', owner_person_id:'person-noor', site:{name:'Classquatch', university:'Halvern State University', timezone:'America/Denver'},
  student:peopleFile.student, people:peopleFile.people, terms:[...TERMS.values()].map(t => t.record), courses:[], rubrics:[], items:[], overrides:[], accommodations:[], quiz_attempts:[],
  submissions:[], posts:[], grades:[], feedback:[], announcements:[], extensions:[], notices:[], deadline_groups:[]};
const timeline = {schema:'classquatch.timeline.v1', seed_key:SEED_KEY, default_clock:DEFAULT_CLOCK, base, steps};
function run() {
  const data = c.copy(base), ctx = S.context(S.metadataOnly), checks = [], snapshot = {};
  const marks = [...SLICES.map(([, clock]) => clock), DEFAULT_CLOCK].map(x => [x, Date.parse(x)]).sort((a, b) => a[1] - b[1]);
  let next = 0;
  const reach = ms => {
    while (next < marks.length && marks[next][1] < ms) {
      ctx.virtual_now = marks[next][0];
      validateSeed(ctx, data);
      checks.push(marks[next][0]);
      if (marks[next][0] === DEFAULT_CLOCK) snapshot.default = c.copy(data);
      next++;
    }
  };
  for (const st of steps) {
    reach(Date.parse(st.at));
    if (st.official) {
      const course = data.courses.find(x => x.course_id === st.event.payload.course_id);
      ctx.virtual_now = st.at;
      const computed = areas.area('grades').compute(ctx, data, course).final.letter;
      const i = letters.indexOf(computed);
      st.event.payload.final_grade = st.official === 'bump' ? letters[i === letters.length - 1 ? i - 1 : i + 1] : computed;
      st.computed = computed;
      delete st.official;
    }
    try {S.applyStep(ctx, data, st);} catch (e) {throw new Error('Step ' + st.id + ' (' + (st.op || (st.event && st.event.operation) || st.k) + ') at ' + st.at + ' failed: ' + (e.code || '') + ' ' + e.message);}
  }
  reach(Infinity);
  ctx.virtual_now = '2026-12-31T23:59:00-07:00';
  validateSeed(ctx, data);
  return {data, checks, snapshot};
}
const full = run();

// ---- default-seed assertions (the approved examples start from this seed) ----------------------------------------------------
function assertDefault(seed) {
  const ctx = S.context(S.metadataOnly, DEFAULT_CLOCK), call = (name, args) => require('../src/operations.cjs').handleTool(ctx, c.copy(seed), name, args).result;
  const fail = m => {throw new Error('Default seed does not meet the approved examples: ' + m);};
  const g = call('classquatch.grades.get', {id:'envs310-f26'}).grades;
  if (g.current.percent !== 88.44 || g.current.letter !== 'B+') fail('ENVS 310 current ' + g.current.percent + ' ' + g.current.letter);
  const wi = s => call('classquatch.grades.what_if', {id:'envs310-f26', scenarios:[{item_id:'asg-envs310-project', score:s}]}).grades.current;
  if (wi(81).percent !== 86.95 || wi(81).letter !== 'B' || wi(82).percent !== 87.15 || wi(82).letter !== 'B+') fail('ENVS 310 what-if ' + JSON.stringify([wi(81), wi(82)]));
  const topic = call('classquatch.discussions.get', {id:'dsc-hist205-w14'}).topic;
  if (topic.hidden_posts !== 14) fail('Week 14 hidden posts ' + topic.hidden_posts);
  const quiz = call('classquatch.quizzes.get', {id:'quiz-stat240-q9'}).quiz;
  if (quiz.attempts.length !== 1 || quiz.attempts[0].score !== 6 || quiz.time_multiplier !== 1.5) fail('STAT 240 Quiz 9 ' + JSON.stringify(quiz.attempts));
  const fri = seed.deadline_groups.find(x => x.group_id === 'due-20261205T0659Z');
  if (!fri || fri.sequence !== 1 || fri.entries.map(e => e.label).join('|') !== 'ENVS 310 Lab 6 report|SPAN 202 Composition 4') fail('Friday group ' + JSON.stringify(fri));
  const ids = new Set(c.allIds(seed));
  for (const id of ['ann-envs310-23', 'asg-envs310-lab7', 'acc-span202-f26', 'att-stat240-q9-2', 'fb-envs310-lab6', 'post-hist205-w14-ravi', 'post-hist205-w14-noor']) if (ids.has(id)) fail(id + ' is taken');
  for (const id of ['quiz-span202-q11', 'asg-envs310-lab6', 'quiz-envs310-q3', 'span202-f26', 'grp-envs310-labs']) if (!ids.has(id)) fail(id + ' is missing');
  if (seed.extensions.some(e => e.course_id === 'envs310-f26')) fail('ENVS 310 already has an extension request');
  if (seed.submissions.some(s => s.item_id === 'asg-envs310-lab6')) fail('Lab 6 already submitted');
  if (!seed.extensions.some(e => e.status === 'pending')) fail('no pending request');
}
assertDefault(full.snapshot.default);

// ---- outputs -----------------------------------------------------------------------------------------------------------------
const write = (rel, value, pretty = false) => {const s = L.writeJson(path.join(DATA, rel), value, pretty ? 1 : undefined); return {bytes:Buffer.byteLength(s), sha256:c.sha256(s)};};
fs.mkdirSync(path.join(DATA, 'prompts'), {recursive:true});
for (const [courseId, map] of [...briefs].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
  const plan = courses.get(courseId).plan;
  write('prompts/' + courseId + '.json', {course_id:courseId, code:plan.code, title:plan.title, term_id:plan.term_id, profile:plan.profile,
    instructors:plan.instructors.map(nameOf), classmates:rosters.get(courseId).map(nameOf).filter(n => n !== 'Classmate'), topics:plan.topics,
    style:'Plain, natural course-site prose by the named author; no headings or markdown; mention every fact given; use only people named here; no real persons, trademarks or quoted third-party text; Spanish where lang is "es".',
    briefs:[...map.values()].sort((a, b) => a.brief_id < b.brief_id ? -1 : 1)}, true);
}
if (textStats.drift.length || textStats.long.length) console.warn('Authored text to recheck: ' + [...textStats.drift.map(x => x + ' (brief changed)'), ...textStats.long.map(x => x + ' words (over the brief)')].join('; '));
if (textStats.fallback && !ALLOW_MISSING) {
  console.error(textStats.fallback + ' text bank entries are missing, stale or malformed (node scripts/text-status.cjs lists them); briefs were written to data/prompts, nothing else.' +
    ' Rerun with --allow-missing-text for a development build.');
  process.exit(2);
}
const tl = write('timeline.json', timeline);
const def = S.slice(timeline, DEFAULT_CLOCK);
function assertStory(endState, replayed) {
  const fail = m => {throw new Error('Storyline record does not hold: ' + m);}, find = (list, f) => endState[list].find(f), same = (a, b) => Date.parse(a) === Date.parse(b);
  const chem = find('quiz_attempts', a => a.quiz_id === 'quiz-chem112-q6');
  if (!chem || chem.status !== 'auto_submitted' || !same(chem.submitted_at, '2025-04-24T23:59:00-06:00') || chem.history[chem.history.length - 1].acted_by.kind !== 'rule') fail('CHEM 112 Quiz 6 auto-submitted at the lock');
  if (endState.posts.some(p => p.topic_id === 'dsc-hist110-w9' && p.author_role === 'student')) fail('HIST 110 Week 9 initial post missed');
  const geol = find('overrides', o => o.item_id === 'asg-geol150-lab8' && o.source === 'extension'), lab8 = find('items', x => x.item_id === 'asg-geol150-lab8');
  const moveNotice = endState.notices.find(n => n.kind === 'due_date_changed' && n.object_id === 'asg-geol150-lab8' && /stays/.test(n.body));
  if (!geol || geol.status !== 'active' || !same(lab8.due_at, '2025-11-10T23:59:00-07:00') || !moveNotice) fail('GEOL 150 Lab 8 class-wide move after her extension');
  const sub = find('submissions', x => x.item_id === 'asg-envs230-lab5');
  if (!sub || sub.attempts.length !== 2 || sub.attempts[1].days_late !== 1 || sub.attempts[0].late) fail('ENVS 230 Lab 5 late resubmission');
  const mid = find('grades', g => g.item_id === 'asg-biol220-mid2');
  if (!mid || mid.history[0].posted || !mid.posted || !same(mid.history[mid.history.length - 1].at, '2026-05-08T12:00:00-06:00')) fail('BIOL 220 Midterm 2 hidden grade posted before finals');
  const writ = steps.find(st => st.key === 'evt-conclude-writ150-s25');
  if (!writ || writ.computed === writ.event.payload.final_grade) fail('WRIT 150 official grade differs from the computed one');
  const q9 = replayed.quiz_attempts.find(a => a.attempt_id === 'att-stat240-q9-2'), g9 = replayed.grades.find(g => g.item_id === 'quiz-stat240-q9');
  if (!q9 || q9.status !== 'auto_submitted' || !same(q9.submitted_at, '2026-12-02T23:59:00-07:00') || q9.score !== 7 || q9.history[q9.history.length - 1].acted_by.kind !== 'rule' || g9.score !== 7) fail('STAT 240 Quiz 9 attempt 2 auto-submitted at the lock with 7');
}
const replayed = S.replay(def.seed, DEFAULT_CLOCK, def.schedule, {validateEvery:1}).data;
assertStory(full.data, replayed);
function loadTime(seed) {
  const json = JSON.stringify(seed), t0 = process.hrtime.bigint(), ctx = S.context(S.metadataOnly, DEFAULT_CLOCK), ms = a => Number(process.hrtime.bigint() - a) / 1e6;
  const data = JSON.parse(json), t1 = process.hrtime.bigint();
  validateSeed(ctx, data);
  const t2 = process.hrtime.bigint(), ops = require('../src/operations.cjs');
  ops.handleTool(ctx, c.copy(data), 'classquatch.todo.list', {days:7});
  const t3 = process.hrtime.bigint(), w = c.copy(data);
  ops.handleTool(ctx, w, 'classquatch.announcements.mark', {id:'ann-hist205-11', read_state:'read', request_id:'load-time', expected_version:{epoch:1, revision:0}});
  validateSeed(ctx, w);
  return {node:process.version, parse_ms:Math.round(ms(t0)), validate_ms:Math.round(Number(t2 - t1) / 1e6), read_ms:Math.round(Number(t3 - t2) / 1e6), write_with_validation_ms:Math.round(ms(t3))};
}
// data/partitions.json: record or event ID -> partition for scripts/coverage-report.cjs (terms are real there; the rest synthetic).
function partitionMap() {
  const out = {}, add = (id, why) => {out[id] = {partition:'mixed', basis:why};};
  for (const [id, why] of realValues) add(id, why);
  const termDays = new Set(calendar.facts.map(f => f.starts_on));
  for (const t of calendar.terms) for (let d = dayW(t.finals_start); d <= dayW(t.finals_end); d += DAY) termDays.add(new Date(d).toISOString().slice(0, 10));
  for (const it of allItems.values()) if (it.kind === 'course_event' && termDays.has(wallStr(it.start).slice(0, 10))) add(it.id, 'course event on a real CSU calendar date (' + wallStr(it.start).slice(0, 10) + ')');
  for (const st of steps) if (st.k === 'event' && st.event.operation === 'classquatch.item.published' && out[st.event.payload.item_id]) add(st.id, 'publishes ' + st.event.payload.item_id + ': ' + out[st.event.payload.item_id].basis);
  const ids = Object.keys(out).sort();
  return {schema:'classquatch.partitions.v1', generated_by:'scripts/generate-dataset.cjs',
    rule:'real: term dates (data/anchors/csu-academic-calendar.json) and USGS daily values (data/anchors/usgs-daily-discharge.json); mixed: the records named here, real dates or values with synthetic wording; synthetic: every other record.',
    records:Object.fromEntries(ids.map(id => [id, out[id].partition])), basis:Object.fromEntries(ids.map(id => [id, out[id].basis]))};
}
const partitions = partitionMap(), partOut = write('partitions.json', partitions, true);
const seedOut = write('default-seed.json', def.seed), schedOut = write('staged-schedule.json', def.schedule, true);
const slices = SLICES.map(([termId, clock]) => {
  const s = S.slice(timeline, clock);
  return {term_id:termId, clock, records:records(s.seed).length, scheduled:s.schedule.length, dropped:s.dropped.length};
});
const end = full.data, count = (list, f = () => true) => end[list].filter(f).length;
const totals = {
  assignments:[count('items', x => x.kind === 'assignment'), 210, 250], quizzes:[count('items', x => x.kind === 'quiz'), 110, 140], discussions:[count('items', x => x.kind === 'discussion'), 70, 90],
  course_events:[count('items', x => x.kind === 'course_event'), 60, 90],
  submission_and_quiz_attempts:[end.submissions.reduce((s, x) => s + x.attempts.length, 0) + end.quiz_attempts.length, 400, 530], posts:[end.posts.length, 1100, 1560],
  grade_records:[end.grades.length, 480, 580], grade_history_entries:[end.grades.reduce((s, g) => s + g.history.length, 0), 480, 580], feedback:[end.feedback.length, 220, 300],
  announcements:[end.announcements.length, 280, 380], notices:[end.notices.length, 670, 880], overrides:[end.overrides.length, 10, 20], accommodations:[end.accommodations.length, 3, 5],
  extension_requests:[end.extensions.length, 8, 14], date_changes:[steps.filter(s => s.event && s.event.operation === 'classquatch.item.dates_changed').length, 20, 35]
};
const manifest = {generated_by:'scripts/generate-dataset.cjs', seed_key:SEED_KEY, default_clock:DEFAULT_CLOCK, window:['2025-01-01', '2026-12-31'], time_zone:'America/Denver',
  steps:steps.length, validated_at:full.checks.concat(['2026-12-31T23:59:00-07:00']),
  files:{timeline:tl, default_seed:{...seedOut, records:records(def.seed).length}, staged_schedule:{...schedOut, events:def.schedule.length, dropped:def.dropped.length},
    partitions:{...partOut, mixed:Object.keys(partitions.records).length}},
  load_time:loadTime(def.seed), slices, totals:Object.fromEntries(Object.entries(totals).map(([k, [n, lo, hi]]) => [k, {count:n, range:[lo, hi], within:n >= lo && n <= hi}])),
  steps_per_month:steps.reduce((m, s) => {const k = s.at.slice(0, 7); m[k] = (m[k] || 0) + 1; return m;}, {}),
  official_grades:steps.filter(s => s.computed).map(s => ({course_id:s.event.payload.course_id, computed:s.computed, official:s.event.payload.final_grade})),
  text:{briefs:textStats.briefs, from_bank:textStats.bank, authored:textStats.authored, fallback:textStats.fallback, words:textStats.words, fallback_token:DRAFT},
  partitions:{real:['term dates (data/anchors/csu-academic-calendar.json)', 'USGS daily values (data/anchors/usgs-daily-discharge.json)'],
    mixed:['term events (real dates, synthetic wording)', 'lab tables and numeric questions (real USGS values, synthetic wording)'], synthetic:['people', 'courses', 'items', 'posts', 'grades', 'actions'],
    by_record:'data/partitions.json'},
  notes};
write('manifest.json', manifest, true);
console.log('Timeline ' + steps.length + ' steps; default seed ' + records(def.seed).length + ' records, ' + seedOut.bytes + ' bytes; staged schedule ' + def.schedule.length + ' events (' + def.dropped.length + ' unschedulable steps dropped).');
console.log('Slices: ' + slices.map(s => s.term_id + ' ' + s.records + ' records + ' + s.scheduled + ' events').join('; ') + '.');
console.log('Totals outside the proposal ranges: ' + (Object.entries(manifest.totals).filter(([, v]) => !v.within).map(([k, v]) => k + ' ' + v.count + ' (' + v.range.join('-') + ')').join(', ') || 'none') + '.');
console.log('Text: ' + textStats.briefs + ' briefs, ' + textStats.bank + ' from the bank (' + textStats.authored + ' authored), ' + textStats.fallback + ' development fallbacks marked ' + DRAFT + ', ' + textStats.words + ' words.');
