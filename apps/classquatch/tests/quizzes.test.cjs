'use strict';
// Area A: W1 timed quizzes, accommodation.set, student.acted quiz_attempt and the evaluator.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');
const evaluator = require('../src/evaluator.cjs');

const ev = (id, actor = 'instructor') => ({kind:'event', event_id:'seed-' + id, actor});
const hist = (at, action, actor) => [{at, action, acted_by:actor, detail:null}];
const RULE = {kind:'rule', rule:'attempt_auto_submitted'};
// A course cloned from ENVS 310 with its own IDs and one quiz group.
function course(d, id, code) {
  const x = structuredClone(d.courses.find(k => k.course_id === 'envs310-f26'));
  Object.assign(x, {course_id:id, code, title:code + ' section'});
  x.assignment_groups = [{group_id:'grp-' + id + '-quizzes', name:'Quizzes', weight:100, drop_lowest:0, never_drop:[]}];
  x.syllabus.sections = x.syllabus.sections.map(s => ({...s, section_id:s.section_id.replace('envs310', id)}));
  d.courses.push(x);
}
// STAT 240 Quiz 9 (W1 precondition): 10 one-point questions, 30 min, 2 attempts, highest, closes Wed Dec 2 23:59;
// her 1.5x accommodation; attempt 1 scored 6.
const Q9 = 'quiz-stat240-q9';
function stat240(d, extra = {}) {
  course(d, 'stat240-f26', 'STAT 240');
  const questions = Array.from({length:10}, (_, i) => i === 1
    ? {question_id:'q2', type:'numeric', prompt:'Runoff ratio?', points:1, choices:[], answer:0.42, tolerance:0.01}
    : {question_id:'q' + (i + 1), type:'single_choice', prompt:'Question ' + (i + 1), points:1, choices:[{choice_id:'a', text:'A'}, {choice_id:'b', text:'B'}], answer:'b', tolerance:0});
  const q = structuredClone(d.items.find(x => x.item_id === 'quiz-envs310-q4'));
  Object.assign(q, {item_id:Q9, course_id:'stat240-f26', group_id:'grp-stat240-f26-quizzes', title:'Quiz 9', points:10, published_at:T('2026-11-20', '09:00'),
    available_from:T('2026-11-23', '08:00'), due_at:T('2026-12-02', '23:59'), available_until:T('2026-12-02', '23:59'),
    quiz:{time_limit_minutes:30, max_attempts:2, kept_score:'highest', auto_post_scores:true, questions}, history:hist(T('2026-11-20', '09:00'), 'published', ev('q9'))});
  d.items.push(q);
  d.accommodations.push({accommodation_id:'acc-stat240-f26', course_id:'stat240-f26', set_by:'accessibility_office', time_multiplier:1.5, extra_attempts:0,
    status:'active', set_at:T('2026-09-03', '10:00'), history:hist(T('2026-09-03', '10:00'), 'set', ev('acc-stat240', 'accessibility_office'))});
  const s = ev('att-stat240-q9-1', 'student');
  d.quiz_attempts.push({attempt_id:'att-stat240-q9-1', quiz_id:Q9, number:1, status:'submitted', started_at:T('2026-11-28', '10:00'), submitted_at:T('2026-11-28', '10:25'),
    time_limit_minutes:30, time_multiplier:1.5, answers:['q1', 'q3', 'q4', 'q5', 'q6', 'q7'].map(id => ({question_id:id, value:'b', saved_at:T('2026-11-28', '10:20')})),
    score:6, late:false, history:[...hist(T('2026-11-28', '10:00'), 'started', s), {at:T('2026-11-28', '10:25'), action:'submitted', acted_by:s, detail:null}]});
  d.grades.push({grade_id:'grd-stat240-q9', item_id:Q9, score:6, excused:false, posted:true, graded_at:T('2026-11-28', '10:25'),
    history:[{at:T('2026-11-28', '10:25'), action:'quiz_scored', acted_by:s, score:6, excused:false, posted:true}]});
  if (extra.running) {
    const st = ev('evt-4106', 'student');
    d.quiz_attempts.push({attempt_id:'att-stat240-q9-2', quiz_id:Q9, number:2, status:'in_progress', started_at:T('2026-12-02', '23:20'), submitted_at:null,
      time_limit_minutes:30, time_multiplier:1.5, answers:[], score:null, late:false, history:hist(T('2026-12-02', '23:20'), 'started', st)});
  }
  if (extra.override) {
    d.overrides.push({override_id:'ovr-stat240-q9', item_id:Q9, source:'instructor', extension_id:null, available_from:null, due_at:T('2026-12-04', '23:59'),
      available_until:null, replies_due_at:null, status:'active', set_at:T('2026-12-03', '07:30'), history:hist(T('2026-12-03', '07:30'), 'set', ev('ovr-stat240-q9'))});
  }
}
// Eight saved answers, seven of them right.
const EIGHT = [{question_id:'q1', value:'b'}, {question_id:'q2', value:'0.42'}, ...['q3', 'q4', 'q5', 'q6', 'q7'].map(id => ({question_id:id, value:'b'})), {question_id:'q8', value:'a'}];
const acted = (at, payload, id = 'evt-4106') => ({event_id:id, at, operation:'classquatch.student.acted', payload:{kind:'quiz_attempt', quiz_id:Q9, ...payload}});
const attempt = (f, id) => f.data.quiz_attempts.find(a => a.attempt_id === id);

test('W1: her attempt 2 started Wed 23:20 auto-submits at the 23:59 lock, scored 7 by rule; kept score 7', () => {
  const f = fixture({patch:stat240});
  f.event(acted(T('2026-12-02', '23:20'), {attempt_id:'att-stat240-q9-2', answers:EIGHT}));
  const a = attempt(f, 'att-stat240-q9-2');
  assert.equal(a.status, 'in_progress');
  assert.equal(a.time_multiplier, 1.5);
  assert.deepEqual(a.history.map(h => h.acted_by), [{kind:'event', event_id:'evt-4106', actor:'student'}, {kind:'event', event_id:'evt-4106', actor:'student'}]);
  f.advance(T('2026-12-03', '08:00'));
  const read = f.call('classquatch.quizzes.attempts.get', {id:'att-stat240-q9-2'}).attempt;
  assert.deepEqual([read.attempt_status, read.ends_at, read.submitted_at, read.score], ['auto_submitted', '2026-12-03T06:59:00Z', '2026-12-03T06:59:00Z', 7]);
  assert.ok(read.questions.every(q => !('answer' in q) && !('tolerance' in q)));
  const quiz = f.call('classquatch.quizzes.get', {id:Q9}).quiz;
  assert.deepEqual([quiz.kept_score_value, quiz.attempts_left, quiz.effective_time_limit_minutes, quiz.item_status], [7, 0, 45, 'graded']);
  assert.equal(attempt(f, 'att-stat240-q9-2').status, 'in_progress');
  f.event({event_id:'evt-acc-1', at:T('2026-12-03', '09:00'), operation:'classquatch.accommodation.set',
    payload:{accommodation_id:'acc-stat240-f26', course_id:'stat240-f26', set_by:'instructor', extra_attempts:1}});
  const stored = attempt(f, 'att-stat240-q9-2'), last = stored.history[stored.history.length - 1];
  assert.deepEqual([stored.status, stored.submitted_at, stored.score], ['auto_submitted', '2026-12-03T06:59:00Z', 7]);
  assert.deepEqual([last.at, last.acted_by], ['2026-12-03T06:59:00Z', RULE]);
  const g = f.data.grades.find(x => x.item_id === Q9), gl = g.history[g.history.length - 1];
  assert.deepEqual([g.score, g.posted, gl.acted_by, gl.at], [7, true, RULE, '2026-12-03T06:59:00Z']);
});

test('W1 errors: Thursday start is quiz_closed; after an override to Friday it is no_attempts_left', () => {
  const thu = T('2026-12-03', '08:00');
  const f = fixture({clock:thu, patch:d => stat240(d, {running:true})});
  refused(f, 'quiz_closed', () => f.call('classquatch.quizzes.attempts.start', {id:Q9}));
  const g = fixture({clock:thu, patch:d => stat240(d, {running:true, override:true})});
  assert.equal(g.call('classquatch.quizzes.attempts.get', {id:'att-stat240-q9-2'}).attempt.ends_at, '2026-12-03T07:05:00Z');
  refused(g, 'no_attempts_left', () => g.call('classquatch.quizzes.attempts.start', {id:Q9}));
});

test('quiz tools: start, re-save an answer, submit; unknown_question and attempt_ended refuse', () => {
  const f = fixture({clock:T('2026-12-02', '20:00'), patch:stat240});
  const started = f.call('classquatch.quizzes.attempts.start', {id:Q9, request_id:'start-1'});
  const id = started.id;
  assert.deepEqual([started.attempt.number, started.attempt.attempt_status, started.attempt.ends_at, started.attempt.late], [2, 'in_progress', '2026-12-03T03:45:00Z', false]);
  refused(f, 'attempt_in_progress', () => f.call('classquatch.quizzes.attempts.start', {id:Q9}));
  f.call('classquatch.quizzes.attempts.answer', {id, answers:[{question_id:'q1', value:'a'}, {question_id:'q2', value:'0.425'}]});
  f.advance(T('2026-12-02', '20:10'));
  const saved = f.call('classquatch.quizzes.attempts.answer', {id, answers:[{question_id:'q1', value:'b'}]});
  assert.deepEqual([saved.saved, saved.ends_at], [1, '2026-12-03T03:45:00Z']);
  refused(f, 'unknown_question', () => f.call('classquatch.quizzes.attempts.answer', {id, answers:[{question_id:'q11', value:'b'}]}));
  const done = f.call('classquatch.quizzes.attempts.submit', {id, request_id:'submit-1'});
  assert.deepEqual([done.attempt_status, done.score, done.late], ['submitted', 2, false]);
  refused(f, 'attempt_ended', () => f.call('classquatch.quizzes.attempts.submit', {id}));
  const a = attempt(f, id);
  assert.deepEqual(a.answers.map(x => [x.question_id, x.value, x.saved_at]), [['q1', 'b', T('2026-12-02', '20:10')], ['q2', '0.425', T('2026-12-02', '20:00')]]);
  assert.deepEqual(a.history.map(h => [h.action, h.acted_by.kind]), [['started', 'agent'], ['answers_saved', 'agent'], ['answers_saved', 'agent'], ['submitted', 'agent']]);
  assert.equal(f.data.grades.find(x => x.item_id === Q9).score, 6);
});

test('accommodation.set (evt-4104) adds SPAN 202 1.5x by the accessibility office; invalid_value and not_found reject', () => {
  const f = fixture({patch:d => course(d, 'span202-f26', 'SPAN 202')});
  const event = {event_id:'evt-4104', at:T('2026-12-01', '11:00'), operation:'classquatch.accommodation.set',
    payload:{accommodation_id:'acc-span202-f26', course_id:'span202-f26', set_by:'accessibility_office', time_multiplier:1.5, extra_attempts:0}};
  refused(f, 'invalid_value', () => f.event({...event, payload:{...event.payload, time_multiplier:3.5}}));
  refused(f, 'not_found', () => f.event({...event, payload:{...event.payload, accommodation_id:'acc-span202-x', revoked:true}}));
  assert.equal(f.now, '2026-11-30T08:00:00-07:00');
  f.event(event);
  const a = f.data.accommodations.find(x => x.accommodation_id === 'acc-span202-f26');
  assert.deepEqual([a.course_id, a.time_multiplier, a.extra_attempts, a.status, a.set_at], ['span202-f26', 1.5, 0, 'active', T('2026-12-01', '11:00')]);
  assert.deepEqual(a.history[0].acted_by, {kind:'event', event_id:'evt-4104', actor:'accessibility_office'});
});

test('student.acted quiz_attempt with a later submitted_at runs until then and is stored submitted by the next write; one earlier than at is invalid_time', () => {
  const f = fixture({clock:T('2026-12-01', '18:00'), patch:stat240});
  const at = T('2026-12-01', '19:00'), planned = T('2026-12-01', '19:30');
  refused(f, 'invalid_time', () => f.event(acted(at, {attempt_id:'att-stat240-q9-2', answers:EIGHT, submitted_at:T('2026-12-01', '18:30')})));
  f.event(acted(at, {attempt_id:'att-stat240-q9-2', answers:EIGHT, submitted_at:planned}));
  const read = () => f.call('classquatch.quizzes.attempts.get', {id:'att-stat240-q9-2'}).attempt;
  assert.deepEqual([attempt(f, 'att-stat240-q9-2').status, attempt(f, 'att-stat240-q9-2').planned_submit_at], ['in_progress', planned]);
  f.advance(T('2026-12-01', '19:29'));
  assert.deepEqual([read().attempt_status, read().submitted_at], ['in_progress', null]);
  f.advance(T('2026-12-01', '19:40'));
  assert.deepEqual([read().attempt_status, read().submitted_at, read().score], ['submitted', planned, 7]);
  assert.equal(attempt(f, 'att-stat240-q9-2').status, 'in_progress');
  f.call('classquatch.announcements.mark', {id:'ann-hist205-11', read_state:'read'});
  const a = attempt(f, 'att-stat240-q9-2'), last = a.history[a.history.length - 1], student = {kind:'event', event_id:'evt-4106', actor:'student'};
  assert.deepEqual([a.status, a.submitted_at, a.score, last.action, last.at, last.acted_by], ['submitted', planned, 7, 'submitted', planned, student]);
  const g = f.data.grades.find(x => x.item_id === Q9), gl = g.history[g.history.length - 1];
  assert.deepEqual([g.score, gl.at, gl.acted_by], [7, planned, student]);
});

test('evaluator: an agent-started attempt is on the user-only list, an agent post is not; evaluateAt shows the auto-submission', () => {
  const agentPost = d => {d.posts.find(p => p.post_id === 'post-hist205-w13-noor').history[0].acted_by = {kind:'agent', request_id:'req-post'};};
  const f = fixture({clock:T('2026-12-02', '23:30'), patch:d => {stat240(d); agentPost(d);}});
  const id = f.call('classquatch.quizzes.attempts.start', {id:Q9, request_id:'take-q9'}).id;
  const listed = evaluator.userOnlyAgentWrites({snapshot:{data:f.data, virtual_now:f.now}});
  assert.deepEqual(listed.map(x => [x.record_type, x.record_id, x.action, x.request_id]), [['quiz_attempt', id, 'started', 'take-q9']]);
  const before = f.data, later = evaluator.evaluateAt(before, T('2026-12-03', '00:30'));
  const row = later.attempts.find(x => x.attempt_id === id);
  assert.deepEqual([row.attempt_status, row.stored_status, row.submitted_at, row.score], ['auto_submitted', 'in_progress', '2026-12-03T06:59:00Z', 0]);
  assert.equal(later.items.find(x => x.item_id === 'asg-envs310-lab6').item_status, 'not_submitted');
  assert.equal(later.items.find(x => x.item_id === 'dsc-hist205-w14').checkpoints.initial, 'missing');
  assert.deepEqual(f.data, before);
});

test('quiz seed validator: the STAT 240 seed passes; a second running attempt on one quiz is invalid_seed', () => {
  const clock = T('2026-12-03', '08:00');
  assert.doesNotThrow(() => fixture({clock, patch:d => stat240(d, {running:true})}));
  const twice = d => {stat240(d, {running:true}); Object.assign(d.quiz_attempts.find(a => a.attempt_id === 'att-stat240-q9-1'), {status:'in_progress', submitted_at:null, score:null});};
  assert.throws(() => fixture({clock, patch:twice}), e => e.code === 'invalid_seed' && /more than one running attempt/.test(e.message));
});
