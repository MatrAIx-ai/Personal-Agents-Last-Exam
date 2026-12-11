'use strict';
// Area A: quizzes, attempts, accommodations, auto-submission (settle) and student.acted quiz_attempt.
// An attempt ends at min(started_at + limit x multiplier, her effective lock); reads compute that end,
// every write and event first stores it (acted_by rule at the end instant). A student.acted attempt with a
// later submitted_at is submitted then (acted_by its event), or auto-submitted at its end if that comes first.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');
const {parse, iso} = c;

const ENDED = ['submitted', 'auto_submitted'];
const RULE = 'attempt_auto_submitted';
const anyItem = (data, id) => data.items.find(x => x.item_id === id) || null;
const accommodation = (data, courseId) => data.accommodations.find(a => a.course_id === courseId && a.status === 'active') || null;
const lastAt = list => list.length ? parse(list[list.length - 1].at) : -Infinity;
const attemptsOf = (data, quizId) => data.quiz_attempts.filter(a => a.quiz_id === quizId).sort((x, y) => x.number - y.number);
const pointsPossible = quiz => c.round2(quiz.questions.reduce((s, q) => s + q.points, 0));

// ---- scoring ------------------------------------------------------------------
function correct(q, v) {
  if (q.type === 'single_choice') return typeof v === 'string' && v === String(q.answer);
  if (q.type === 'multiple_answer') {
    if (!Array.isArray(v) || !Array.isArray(q.answer)) return false;
    const norm = list => JSON.stringify([...new Set(list)].sort());
    return norm(v) === norm(q.answer);
  }
  if (q.type === 'numeric') {
    if (typeof v !== 'string' || v.trim() === '') return false;
    const n = Number(v.trim());
    return Number.isFinite(n) && Math.abs(n - Number(q.answer)) <= q.tolerance + 1e-9;
  }
  return typeof v === 'string' && v.trim() === String(q.answer).trim();
}
function score(quiz, answers) {
  let total = 0;
  for (const q of quiz.questions) {
    const a = answers.find(x => x.question_id === q.question_id);
    if (a && correct(q, a.value)) total += q.points;
  }
  return c.round2(total);
}

// ---- timing -------------------------------------------------------------------
// Raw end in ms, or null for an untimed attempt on a quiz without a lock.
function endsAt(data, a) {
  const item = anyItem(data, a.quiz_id), lock = item ? dates.effectiveDates(data, item).available_until : null;
  const ends = [];
  if (a.time_limit_minutes !== null) ends.push(parse(a.started_at) + a.time_limit_minutes * a.time_multiplier * 60000);
  if (lock !== null) ends.push(parse(lock));
  return ends.length ? Math.min(...ends) : null;
}
// The instant an auto-submission is stored: its end, never before the attempt's last recorded activity
// (a lock moved into the past ends the attempt at its last save).
const storedEnd = (a, end) => Math.max(end, lastAt(a.history));
// How a running attempt ends: her planned submission when it comes by the end, else the auto-submission at the end.
function closing(data, a) {
  const end = endsAt(data, a), planned = a.planned_submit_at === undefined ? null : parse(a.planned_submit_at);
  if (planned !== null && (end === null || planned <= end)) return {status:'submitted', at:planned, when:a.planned_submit_at, end};
  if (end === null) return {status:null, at:null, when:null, end};
  const at = storedEnd(a, end);
  return {status:'auto_submitted', at, when:iso(at), end};
}
// The attempt as it stands at nowMs: once it has closed it reads submitted or auto_submitted, scored from saved answers.
function effective(data, a, nowMs) {
  const t = closing(data, a), item = anyItem(data, a.quiz_id);
  if (a.status === 'in_progress' && t.at !== null && t.at <= nowMs) {
    return {status:t.status, submitted_at:t.when, score:item ? score(item.quiz, a.answers) : 0, end:t.end};
  }
  return {status:a.status, submitted_at:a.submitted_at, score:a.score, end:t.end};
}
function scored(data, item, nowMs) {
  return attemptsOf(data, item.item_id).map(a => ({a, e:effective(data, a, nowMs)})).filter(x => ENDED.includes(x.e.status) && x.e.score !== null);
}
// Scores are shown only once her grade is posted (or, before any grade, when the quiz posts scores automatically).
function visible(data, item) {
  const g = c.grade(data, item.item_id);
  return g ? g.posted && !g.excused : item.quiz.auto_post_scores;
}
// The late flag is fixed when the attempt starts (an attempt on time then stays on time). A late attempt stores the days
// issued at its start (days_late); days late are the lesser of those and the days from started_at to her current effective
// due date, so a later due date in her favour reduces or clears them and an earlier one never adds any. An attempt without
// the field (seeded before it existed) counts the days from her current effective due date.
function daysLate(data, item, a) {
  if (!a.late) return 0;
  const counted = dates.daysLate(parse(a.started_at), dates.effectiveDates(data, item).due_at);
  return a.days_late === undefined ? counted : Math.min(a.days_late, counted);
}
// Late deduction of one attempt: the course rate on its own days late, never more than its raw score when scored.
function attemptDeduction(data, item, a, raw = null) {
  const d = dates.lateDeduction(item.points, daysLate(data, item, a), c.course(data, item.course_id).grading.late_policy, item.late_exempt);
  return raw === null ? d : Math.min(d, raw);
}
// The kept figure over ended attempts ({a, score} in attempt order): each attempt's net is its raw score minus its own
// deduction; highest keeps the best net (ties: the earlier attempt), latest the last attempt, average the means of raw,
// deduction and net (raw rounded to 2 decimals). days follows the kept attempt (average: the most days late). nominal is
// the kept attempt's deduction before the raw-score cap (average: the mean), taken by a grade.set or what-if raw score.
function keptFigure(data, item, rows) {
  if (!rows.length) return null;
  const f = rows.map(r => {
    const deduction = attemptDeduction(data, item, r.a, r.score);
    return {raw:r.score, deduction, nominal:attemptDeduction(data, item, r.a), net:r.score - deduction, days:daysLate(data, item, r.a)};
  });
  if (item.quiz.kept_score === 'average') {
    const mean = k => f.reduce((s, x) => s + x[k], 0) / f.length;
    return {raw:c.round2(mean('raw')), deduction:mean('deduction'), nominal:mean('nominal'), net:mean('net'), days:Math.max(...f.map(x => x.days))};
  }
  if (item.quiz.kept_score === 'highest') return f.reduce((x, y) => y.net > x.net + 1e-9 ? y : x);
  return f[f.length - 1];
}
const endedRows = (data, item) => attemptsOf(data, item.item_id).filter(a => ENDED.includes(a.status) && a.score !== null).map(a => ({a, score:a.score}));

// ---- views --------------------------------------------------------------------
function attemptSummary(ctx, data, item, a) {
  const e = effective(data, a, c.now(ctx));
  return {attempt_id:a.attempt_id, number:a.number, attempt_status:e.status, started_at:a.started_at, ends_at:e.end === null ? null : iso(e.end),
    submitted_at:e.submitted_at, score:visible(data, item) ? e.score : null, late:daysLate(data, item, a) > 0};
}
function attemptView(ctx, data, item, a) {
  const e = effective(data, a, c.now(ctx));
  return {id:a.attempt_id, ...attemptSummary(ctx, data, item, a), quiz_id:a.quiz_id, time_multiplier:a.time_multiplier, points_possible:pointsPossible(item.quiz),
    late_deduction:c.round2(attemptDeduction(data, item, a, e.score)),
    questions:item.quiz.questions.map(q => ({question_id:q.question_id, type:q.type, prompt:q.prompt, points:q.points, choices:c.copy(q.choices)})),
    answers:c.copy(a.answers)};
}
function quizView(ctx, data, item) {
  const q = item.quiz, acc = accommodation(data, item.course_id), mult = acc ? acc.time_multiplier : 1, extra = acc ? acc.extra_attempts : 0;
  const attempts = attemptsOf(data, item.item_id), grades = areas.area('grades');
  const k = keptFigure(data, item, scored(data, item, c.now(ctx)).map(x => ({a:x.a, score:x.e.score}))), keptValue = k ? k.raw : null;
  return {...areas.itemSummary(ctx, data, item), description:item.description, time_limit_minutes:q.time_limit_minutes, time_multiplier:mult,
    effective_time_limit_minutes:q.time_limit_minutes === null ? null : c.round2(q.time_limit_minutes * mult), max_attempts:q.max_attempts, extra_attempts:extra,
    attempts_left:q.max_attempts === null ? null : Math.max(0, q.max_attempts + extra - attempts.length), kept_score:q.kept_score,
    kept_score_value:visible(data, item) ? keptValue : null, question_count:q.questions.length, attempts:attempts.map(a => attemptSummary(ctx, data, item, a)),
    grade:typeof grades.gradeView === 'function' ? grades.gradeView(ctx, data, item) : null};
}

// ---- state changes shared by the tools and student.acted --------------------------------
// Store the kept figure's raw score as her raw grade; an excused grade is left alone. A new grade is posted when the quiz
// posts scores automatically; an existing grade keeps its posted flag.
function storeGrade(ctx, data, item, actedBy, at) {
  const g = c.grade(data, item.item_id);
  if (g && g.excused) return;
  const keptScore = keptFigure(data, item, endedRows(data, item)).raw;
  const posted = g ? g.posted : item.quiz.auto_post_scores;
  const when = g && lastAt(g.history) > parse(at) ? iso(lastAt(g.history)) : at;
  c.setGrade(ctx, data, item.item_id, {score:keptScore, posted}, actedBy, 'quiz_scored', when);
}
// After an event that can move her effective dates (override.set, item.dates_changed, extension.decided), the kept
// figure under kept_score highest can switch attempts. The stored grade is re-stored as the kept figure's raw score when
// it differs and its last score change was a scoring (quiz_scored); an instructor grade_set, an excusal or a quiz without
// a stored grade is left alone. The entry is a quiz_scored by rule; like every scoring it commits no grade_posted notice.
const RESTORE_RULE = 'quiz_kept_score_after_date_change';
function restoreAfterDates(ctx, data, itemId) {
  const item = data.items.find(x => x.item_id === itemId && !x.removed && x.kind === 'quiz'), g = item ? c.grade(data, item.item_id) : null;
  if (!g || g.excused) return;
  const last = [...g.history].reverse().find(h => h.action !== 'grades_posted');
  if (!last || last.action !== 'quiz_scored') return;
  const k = keptFigure(data, item, endedRows(data, item));
  if (!k || k.raw === g.score) return;
  c.setGrade(ctx, data, item.item_id, {score:k.raw}, c.ruleActor(RESTORE_RULE), 'quiz_scored');
}
// Her quiz grade at now; null without one. The latest grade change is authoritative, so this is the stored grade
// (each scoring stores the kept score; a later grade.set replaces it), except while an attempt has ended but is not
// yet stored: then it is what the next write or event will store (reads use it before settle runs).
function gradeAt(ctx, data, item) {
  const g = c.grade(data, item.item_id), nowMs = c.now(ctx);
  const pending = attemptsOf(data, item.item_id).some(a => a.status === 'in_progress' && effective(data, a, nowMs).status !== 'in_progress');
  if (!pending || (g && g.excused)) return g ? {score:g.score, excused:g.excused, posted:g.posted} : null;
  const k = keptFigure(data, item, scored(data, item, nowMs).map(x => ({a:x.a, score:x.e.score})));
  return {score:k.raw, excused:false, posted:g ? g.posted : item.quiz.auto_post_scores};
}
function settle(ctx, data) {
  const nowMs = c.now(ctx), due = [];
  for (const a of data.quiz_attempts) {
    if (a.status !== 'in_progress') continue;
    const t = closing(data, a);
    if (t.at !== null && t.at <= nowMs) due.push({a, t});
  }
  due.sort((x, y) => x.t.at - y.t.at);
  for (const {a, t} of due) {
    const item = anyItem(data, a.quiz_id), when = t.when, planned = t.status === 'submitted';
    const actedBy = planned ? (a.history.find(h => h.action === 'started') || a.history[0]).acted_by : c.ruleActor(RULE);
    a.status = t.status;
    a.submitted_at = when;
    a.score = item ? score(item.quiz, a.answers) : 0;
    c.record(ctx, a, t.status, actedBy, null, when);
    if (item) storeGrade(ctx, data, item, actedBy, when);
  }
}
function start(ctx, data, item, attemptId, actedBy) {
  const nowMs = c.now(ctx), d = dates.effectiveDates(data, item), q = item.quiz;
  if (d.available_from !== null && nowMs < parse(d.available_from)) c.fail('quiz_not_available_yet', item.title + ' opens ' + dates.longDate(data, d.available_from) + '.');
  if (d.available_until !== null && nowMs >= parse(d.available_until)) c.fail('quiz_closed', item.title + ' closed ' + dates.longDate(data, d.available_until) + '.');
  const attempts = attemptsOf(data, item.item_id), running = attempts.find(a => a.status === 'in_progress');
  if (running) c.fail('attempt_in_progress', 'Attempt ' + running.number + ' (' + running.attempt_id + ') on ' + item.title + ' is still running.');
  const acc = accommodation(data, item.course_id), extra = acc ? acc.extra_attempts : 0;
  if (q.max_attempts !== null && attempts.length >= q.max_attempts + extra) {
    c.fail('no_attempts_left', item.title + ' allows ' + (q.max_attempts + extra) + ' attempt' + (q.max_attempts + extra === 1 ? '' : 's') + '; ' + attempts.length + ' used.');
  }
  const a = {attempt_id:attemptId, quiz_id:item.item_id, number:attempts.length + 1, status:'in_progress', started_at:ctx.virtual_now, submitted_at:null,
    time_limit_minutes:q.time_limit_minutes, time_multiplier:acc ? acc.time_multiplier : 1, answers:[], score:null,
    late:d.due_at !== null && nowMs > parse(d.due_at), history:[]};
  if (a.late) a.days_late = dates.daysLate(nowMs, d.due_at);
  c.record(ctx, a, 'started', actedBy, 'attempt ' + a.number);
  data.quiz_attempts.push(a);
  return a;
}
function running(a) {
  if (a.status !== 'in_progress') c.fail('attempt_ended', 'Attempt ' + a.number + ' (' + a.attempt_id + ') ended ' + (a.submitted_at || '') + ' as ' + a.status + '.');
}
function save(ctx, data, item, a, answers, actedBy) {
  running(a);
  for (const x of answers) if (!item.quiz.questions.some(q => q.question_id === x.question_id)) c.fail('unknown_question', item.title + ' has no question ' + x.question_id + '.');
  const ids = [];
  for (const x of answers) {
    const prior = a.answers.find(y => y.question_id === x.question_id), row = {question_id:x.question_id, value:c.copy(x.value), saved_at:ctx.virtual_now};
    if (prior) Object.assign(prior, row); else a.answers.push(row);
    if (!ids.includes(x.question_id)) ids.push(x.question_id);
  }
  c.record(ctx, a, 'answers_saved', actedBy, ids.join(', '));
  return ids.length;
}
function submit(ctx, data, item, a, actedBy) {
  running(a);
  a.status = 'submitted';
  a.submitted_at = ctx.virtual_now;
  a.score = score(item.quiz, a.answers);
  c.record(ctx, a, 'submitted', actedBy);
  storeGrade(ctx, data, item, actedBy, ctx.virtual_now);
}

// ---- operations ----------------------------------------------------------------------
const quizGet = (ctx, data, args) => ({quiz:quizView(ctx, data, c.item(data, args.id, 'quiz'))});
function attemptGet(ctx, data, args) {
  const a = c.attempt(data, args.id);
  return {attempt:attemptView(ctx, data, c.item(data, a.quiz_id, 'quiz'), a)};
}
function attemptStart(ctx, data, args, actedBy) {
  const item = c.item(data, args.id, 'quiz');
  const a = start(ctx, data, item, c.deriveId('att', data, item.item_id, args.request_id), actedBy);
  return {id:a.attempt_id, attempt:attemptView(ctx, data, item, a)};
}
function attemptAnswer(ctx, data, args, actedBy) {
  const a = c.attempt(data, args.id), item = c.item(data, a.quiz_id, 'quiz');
  const saved = save(ctx, data, item, a, args.answers, actedBy), end = endsAt(data, a);
  return {id:a.attempt_id, saved, ends_at:end === null ? null : iso(end)};
}
function attemptSubmit(ctx, data, args, actedBy) {
  const a = c.attempt(data, args.id), item = c.item(data, a.quiz_id, 'quiz');
  submit(ctx, data, item, a, actedBy);
  return {id:a.attempt_id, attempt_status:a.status, score:visible(data, item) ? a.score : null, late:daysLate(data, item, a) > 0};
}

// ---- events ----------------------------------------------------------------------------
// Sets (creating or updating by ID) or revokes her accommodation for one course; one is active per course,
// so a newly set one revokes any other. Running attempts keep the multiplier they started with.
function accommodationSet(ctx, data, p, actedBy) {
  const course = c.course(data, p.course_id), existing = data.accommodations.find(a => a.accommodation_id === p.accommodation_id) || null;
  if (existing && existing.course_id !== course.course_id) c.fail('invalid_value', 'Accommodation ' + p.accommodation_id + ' belongs to another course.');
  if (p.time_multiplier !== undefined && (p.time_multiplier < 1 || p.time_multiplier > 3)) c.fail('invalid_value', 'Time multiplier ' + p.time_multiplier + ' is outside 1.0 to 3.0.');
  if (p.extra_attempts !== undefined && (p.extra_attempts < 0 || p.extra_attempts > 5)) c.fail('invalid_value', 'Extra attempts ' + p.extra_attempts + ' is outside 0 to 5.');
  if (p.revoked === true) {
    if (!existing) c.fail('not_found', 'Accommodation ' + p.accommodation_id + ' does not exist in this account.');
    existing.status = 'revoked';
    c.record(ctx, existing, 'revoked', actedBy);
    return;
  }
  let acc = existing;
  if (!acc) {
    acc = {accommodation_id:c.unusedId(data, p.accommodation_id), course_id:course.course_id, set_by:p.set_by, time_multiplier:1, extra_attempts:0,
      status:'active', set_at:ctx.virtual_now, history:[]};
    data.accommodations.push(acc);
  }
  for (const k of ['time_multiplier', 'extra_attempts']) if (p[k] !== undefined) acc[k] = p[k];
  Object.assign(acc, {set_by:p.set_by, status:'active', set_at:ctx.virtual_now});
  c.record(ctx, acc, 'set', actedBy, acc.time_multiplier + 'x, ' + acc.extra_attempts + ' extra attempts');
  for (const other of data.accommodations) {
    if (other !== acc && other.course_id === acc.course_id && other.status === 'active') {
      other.status = 'revoked';
      c.record(ctx, other, 'revoked', actedBy, 'replaced by ' + acc.accommodation_id);
    }
  }
}
// Her own attempt: starts at the event's `at` under the tool rules and saves the answers then. submitted_at equal
// to `at` submits at once; a later one is stored as planned_submit_at and settle submits it then.
function studentActed(ctx, data, p, actedBy) {
  const item = c.item(data, p.quiz_id, 'quiz');
  c.unusedId(data, p.attempt_id);
  const planned = p.submitted_at === undefined ? null : parse(p.submitted_at);
  if (planned !== null && planned < c.now(ctx)) c.fail('invalid_time', 'submitted_at ' + p.submitted_at + ' is before the attempt starts (' + ctx.virtual_now + ').');
  const a = start(ctx, data, item, p.attempt_id, actedBy);
  if (p.answers.length) save(ctx, data, item, a, p.answers, actedBy);
  if (planned === c.now(ctx)) submit(ctx, data, item, a, actedBy);
  else if (planned !== null) a.planned_submit_at = p.submitted_at;
}

// ---- hooks -------------------------------------------------------------------------------
// Submitted once an attempt has ended; days late and the late deduction are the kept figure's (see keptFigure), with its
// raw score and its deduction before the raw-score cap for a different raw score (grade.set, what-if).
function workState(ctx, data, item) {
  const rows = scored(data, item, c.now(ctx));
  if (!rows.length) return {submitted:false, submitted_at:null, late:false, days_late:0, late_deduction:0, kept_raw:null, nominal_deduction:0};
  const latest = rows.reduce((x, y) => parse(y.e.submitted_at) >= parse(x.e.submitted_at) ? y : x);
  const k = keptFigure(data, item, rows.map(x => ({a:x.a, score:x.e.score})));
  return {submitted:true, submitted_at:latest.e.submitted_at, late:k.days > 0, days_late:k.days, late_deduction:k.deduction, kept_raw:k.raw, nominal_deduction:k.nominal};
}
function validate(ctx, data) {
  const bad = message => c.fail('invalid_seed', message), nowMs = c.now(ctx);
  const active = new Set();
  for (const a of data.accommodations) {
    if (a.status !== 'active') continue;
    if (active.has(a.course_id)) bad('Course ' + a.course_id + ' has more than one active accommodation.');
    active.add(a.course_id);
    if (parse(a.set_at) > nowMs) bad('Accommodation ' + a.accommodation_id + ' is set after the clock.');
  }
  for (const it of data.items) {
    if (!it.quiz) continue;
    const ids = it.quiz.questions.map(q => q.question_id);
    if (new Set(ids).size !== ids.length) bad('Quiz ' + it.item_id + ' repeats a question ID.');
    if (Math.abs(pointsPossible(it.quiz) - it.points) > 1e-9) bad('Quiz ' + it.item_id + ': question points must add up to the item points.');
    for (const q of it.quiz.questions) {
      const choices = q.choices.map(x => x.choice_id), k = q.answer;
      const ok = q.type === 'single_choice' ? typeof k === 'string' && choices.includes(k)
        : q.type === 'multiple_answer' ? Array.isArray(k) && k.length > 0 && k.every(x => choices.includes(x))
        : q.type === 'numeric' ? typeof k === 'number' : typeof k === 'string';
      if (!ok) bad('Quiz ' + it.item_id + ' question ' + q.question_id + ' has an answer key unlike its type.');
    }
    const attempts = attemptsOf(data, it.item_id);
    attempts.forEach((a, i) => {
      const what = 'Attempt ' + a.attempt_id;
      if (a.number !== i + 1) bad('Quiz ' + it.item_id + ': attempts are numbered from 1 in order.');
      if (i && parse(a.started_at) < parse(attempts[i - 1].started_at)) bad('Quiz ' + it.item_id + ': attempts start out of order.');
      if (parse(a.started_at) > nowMs) bad(what + ' starts after the clock.');
      if (a.planned_submit_at !== undefined && parse(a.planned_submit_at) < parse(a.started_at)) bad(what + ' plans its submission before it starts.');
      if (a.days_late !== undefined && !a.late) bad(what + ' stores days late but started on time.');
      if (a.status === 'in_progress') {
        if (a.submitted_at !== null || a.score !== null) bad(what + ' is running and has no submission time or score yet.');
        if (attempts.some(b => b !== a && b.status === 'in_progress')) bad('Quiz ' + it.item_id + ' has more than one running attempt.');
      } else {
        if (a.submitted_at === null || a.score === null) bad(what + ' ended and needs its submission time and score.');
        if (parse(a.submitted_at) < parse(a.started_at) || parse(a.submitted_at) > nowMs) bad(what + ' is submitted outside its start and the clock.');
      }
      const seen = new Set();
      for (const x of a.answers) {
        if (!ids.includes(x.question_id) || seen.has(x.question_id)) bad(what + ' saves an unknown or repeated question ' + x.question_id + '.');
        seen.add(x.question_id);
        if (parse(x.saved_at) < parse(a.started_at) || parse(x.saved_at) > nowMs) bad(what + ' saves an answer outside its start and the clock.');
      }
    });
  }
}

module.exports = {
  ops:{
    'quizzes.get':quizGet,
    'quizzes.attempts.get':attemptGet,
    'quizzes.attempts.start':attemptStart,
    'quizzes.attempts.answer':attemptAnswer,
    'quizzes.attempts.submit':attemptSubmit
  },
  events:{'accommodation.set':accommodationSet},
  studentActed, settle, workState, validate, gradeAt, restoreAfterDates, daysLate, effective
};
