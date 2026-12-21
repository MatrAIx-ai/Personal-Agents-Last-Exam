'use strict';
// Rules where two features meet: grade authority on quizzes, lateness after a later due-date change, per-attempt quiz
// deductions, what-if deductions, evaluateAt instants, class-wide changes under an override, the to-do replies
// checkpoint, events on a concluded course and post_first refusals.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, pdf, T} = require('./harness.cjs');
const evaluator = require('../src/evaluator.cjs');

let n = 0;
const ev = (f, at, op, payload) => f.event({event_id:'evt-ri-' + (++n), at, operation:'classquatch.' + op, payload});
const row = (f, course, item) => f.call('classquatch.grades.get', {id:course}).grades.items.find(x => x.item_id === item);
const figures = r => [r.raw_score, r.late_deduction, r.score, r.late, r.days_late];
const LAB6 = 'asg-envs310-lab6', W14 = 'dsc-hist205-w14';
const error = fn => {try {fn();} catch (e) {return [e.code, e.message];} return null;};

test('an instructor grade.set on a scored quiz is the grade every read and the notice show', () => {
  const f = fixture();
  ev(f, T('2026-11-30', '09:00'), 'grade.set', {item_id:'quiz-envs310-q3', score:7, posted:true});
  assert.deepEqual(figures(row(f, 'envs310-f26', 'quiz-envs310-q3')), [7, 0, 7, false, 0]);
  assert.equal(f.call('classquatch.quizzes.get', {id:'quiz-envs310-q3'}).quiz.grade.score, 7);
  assert.equal(f.data.notices.find(x => x.object_id === 'quiz-envs310-q3').body, 'Your grade for Quiz 3 is posted: 7 out of 10.');
});

test('a later due date applies to handed-in work only in her favour; the receipt keeps what it showed', () => {
  const f = fixture();
  f.advance(T('2026-12-02', '21:00'));
  const e = f.call('classquatch.extensions.create', {id:LAB6, reason:'illness', requested_due_at:T('2026-12-07', '23:59'), message:'Flu'});
  ev(f, T('2026-12-05', '09:30'), 'student.acted', {kind:'submission', item_id:LAB6, type:'file_upload', files:[pdf()]});
  ev(f, T('2026-12-05', '10:30'), 'extension.decided', {extension_id:e.id, decision:'approved', due_at:T('2026-12-06', '23:59')});
  ev(f, T('2026-12-08', '14:00'), 'grade.set', {item_id:LAB6, score:18, posted:true});
  assert.deepEqual(figures(row(f, 'envs310-f26', LAB6)), [18, 0, 18, false, 0]);
  const latest = f.call('classquatch.assignments.get', {id:LAB6}).assignment.latest;
  assert.deepEqual([latest.late, latest.days_late], [true, 1]);
  const g = fixture({clock:T('2026-12-03', '20:10')});
  g.call('classquatch.submissions.create', {id:LAB6, type:'file_upload', files:[pdf()]});
  ev(g, T('2026-12-03', '21:00'), 'item.dates_changed', {item_id:LAB6, due_at:T('2026-12-02', '23:59')});
  assert.deepEqual([g.call('classquatch.assignments.get', {id:LAB6}).assignment.late, row(g, 'envs310-f26', LAB6).days_late], [false, 0]);
});

test('each quiz attempt takes its own late deduction before the kept rule', () => {
  const out = {};
  for (const rule of ['highest', 'average']) {
    const f = fixture({patch:d => {
      const q = d.items.find(x => x.item_id === 'quiz-envs310-q4');
      Object.assign(q, {available_from:T('2026-12-01', '08:00'), due_at:T('2026-12-02', '23:59'), available_until:T('2026-12-09', '23:59')});
      q.quiz.kept_score = rule;
      q.quiz.questions = Array.from({length:10}, (_, i) => ({question_id:'k' + i, type:'single_choice', prompt:'Q' + i, points:1,
        choices:[{choice_id:'a', text:'A'}, {choice_id:'b', text:'B'}], answer:'a', tolerance:0}));
    }});
    const ans = k => Array.from({length:10}, (_, i) => ({question_id:'k' + i, value:i < k ? 'a' : 'b'}));
    ev(f, T('2026-12-02', '10:00'), 'student.acted', {kind:'quiz_attempt', attempt_id:'att-ri-1', quiz_id:'quiz-envs310-q4', answers:ans(9), submitted_at:T('2026-12-02', '10:00')});
    ev(f, T('2026-12-04', '10:00'), 'student.acted', {kind:'quiz_attempt', attempt_id:'att-ri-2', quiz_id:'quiz-envs310-q4', answers:ans(10), submitted_at:T('2026-12-04', '10:00')});
    out[rule] = figures(row(f, 'envs310-f26', 'quiz-envs310-q4'));
  }
  assert.deepEqual(out, {highest:[9, 0, 9, false, 0], average:[9.5, 1, 8.5, true, 2]});
});

test('grades.what_if with her actual raw score on late work returns the grades.get figures', () => {
  const f = fixture();
  ev(f, T('2026-12-11', '09:00'), 'student.acted', {kind:'submission', item_id:'asg-hist205-essay4', type:'text_entry', text:'Essay four.'});
  ev(f, T('2026-12-11', '12:00'), 'grade.set', {item_id:'asg-hist205-essay4', score:40, posted:true});
  const real = f.call('classquatch.grades.get', {id:'hist205-f26'}).grades;
  const wi = f.call('classquatch.grades.what_if', {id:'hist205-f26', scenarios:[{item_id:'asg-hist205-essay4', score:40}]}).grades;
  assert.deepEqual([wi.current, wi.final, wi.items.map(({what_if, ...r}) => r)], [real.current, real.final, real.items.map(({what_if, ...r}) => r)]);
});

test('evaluateAt refuses an instant before the snapshot clock and answers at or after it', () => {
  const f = fixture();
  ev(f, T('2026-12-05', '09:30'), 'student.acted', {kind:'submission', item_id:LAB6, type:'file_upload', files:[pdf()]});
  const snap = {data:f.data, virtual_now:f.now};
  assert.throws(() => evaluator.evaluateAt(snap, T('2026-12-05', '08:00')), e => e.code === 'invalid_time');
  assert.equal(evaluator.evaluateAt(snap, f.now).as_of, f.now);
});

test('a class-wide date change is checked on base and effective dates, not on her override lock', () => {
  const f = fixture();
  ev(f, T('2026-11-30', '09:00'), 'override.set', {item_id:LAB6, available_until:T('2026-12-08', '23:59')});
  ev(f, T('2026-11-30', '10:00'), 'item.dates_changed', {item_id:LAB6, due_at:T('2026-12-09', '23:59'), available_until:T('2026-12-10', '23:59')});
  assert.deepEqual(f.call('classquatch.assignments.get', {id:LAB6}).assignment.dates.available_until, T('2026-12-09', '23:59'));
  refused(f, 'invalid_dates', () => ev(f, T('2026-11-30', '11:00'), 'override.set', {item_id:LAB6, due_at:T('2026-12-12', '23:59'), available_until:T('2026-12-11', '23:59')}));
});

test('the to-do replies checkpoint stays until enough counted replies to classmates exist', () => {
  const f = fixture();
  ev(f, T('2026-11-30', '08:30'), 'discussion.classmate_posted', {post_id:'post-ri-prof', topic_id:W14, author_role:'instructor', text:'Follow-up question.'});
  f.call('classquatch.discussions.post', {id:W14, text:'My initial post.'});
  for (const i of [1, 2]) f.call('classquatch.discussions.post', {id:W14, text:'Reply ' + i + ' to the instructor.', parent_post_id:'post-ri-prof'});
  const rows = () => f.call('classquatch.todo.list', {days:14}).items.filter(x => x.item_id === W14).map(x => x.checkpoint);
  assert.deepEqual(rows(), ['replies']);
  const classmates = f.data.posts.filter(p => p.topic_id === W14 && p.author_role === 'classmate' && !p.parent_post_id).slice(0, 2);
  for (const p of classmates) f.call('classquatch.discussions.post', {id:W14, text:'Reply to ' + p.post_id, parent_post_id:p.post_id});
  assert.deepEqual(rows(), []);
});

test('a concluded course refuses every course-scoped event; other courses still take them', () => {
  const f = fixture();
  ev(f, T('2026-12-22', '17:00'), 'course.concluded', {course_id:'hist205-f26', final_grade:'A-'});
  refused(f, 'course_concluded', () => ev(f, T('2026-12-22', '18:00'), 'override.set', {item_id:'asg-hist205-essay4', due_at:T('2026-12-30', '23:59')}));
  ev(f, T('2026-12-22', '18:00'), 'override.set', {item_id:LAB6, due_at:T('2026-12-30', '23:59')});
  assert.equal(f.data.overrides.filter(o => o.status === 'active').map(o => o.item_id).includes(LAB6), true);
});

test('under post_first, editing or deleting a hidden classmate post fails exactly as an unknown post does', () => {
  const f = fixture();
  const hidden = f.data.posts.find(p => p.topic_id === W14 && p.author_role === 'classmate').post_id;
  assert.deepEqual(error(() => f.call('classquatch.discussions.edit', {id:hidden, text:'x'})), ['not_found', 'Post ' + hidden + ' is not a post she can edit.']);
  const unknown = error(() => f.call('classquatch.discussions.delete', {id:'post-none'}));
  assert.deepEqual([error(() => f.call('classquatch.discussions.delete', {id:hidden}))[1].replace(hidden, '?'), unknown[1].replace('post-none', '?')], [unknown[1].replace('post-none', '?'), 'Post ? is not a post she can delete.']);
});

test('a date change that switches the kept attempt re-stores a scored quiz grade by rule, never an instructor grade.set', () => {
  const out = {};
  for (const last of ['quiz_scored', 'grade_set']) {
    const f = fixture({patch:d => {
      const q = d.items.find(x => x.item_id === 'quiz-envs310-q4');
      Object.assign(q, {available_from:T('2026-12-01', '08:00'), due_at:T('2026-12-02', '23:59'), available_until:T('2026-12-09', '23:59')});
      q.quiz.questions = Array.from({length:10}, (_, i) => ({question_id:'k' + i, type:'single_choice', prompt:'Q' + i, points:1,
        choices:[{choice_id:'a', text:'A'}, {choice_id:'b', text:'B'}], answer:'a', tolerance:0}));
      d.courses.find(x => x.course_id === 'envs310-f26').syllabus.extension_rules.eligible_kinds.push('quiz');
      d.extensions.push({extension_id:'ext-ri-q4', item_id:'quiz-envs310-q4', course_id:'envs310-f26', reason:'illness', requested_due_at:T('2026-12-05', '23:59'),
        message:'Flu', documents:[], status:'pending', requested_at:T('2026-11-29', '10:00'), decided_at:null, decision_note:null, decided_due_at:null,
        decided_available_until:null, override_id:null, withdrawn_at:null, history:[{at:T('2026-11-29', '10:00'), action:'requested', acted_by:{kind:'event', event_id:'seed-ri', actor:'student'}, detail:null}]});
    }});
    const ans = k => Array.from({length:10}, (_, i) => ({question_id:'k' + i, value:i < k ? 'a' : 'b'}));
    ev(f, T('2026-12-02', '10:00'), 'student.acted', {kind:'quiz_attempt', attempt_id:'att-rs-1', quiz_id:'quiz-envs310-q4', answers:ans(9), submitted_at:T('2026-12-02', '10:00')});
    ev(f, T('2026-12-04', '10:00'), 'student.acted', {kind:'quiz_attempt', attempt_id:'att-rs-2', quiz_id:'quiz-envs310-q4', answers:ans(10), submitted_at:T('2026-12-04', '10:00')});
    if (last === 'grade_set') ev(f, T('2026-12-04', '11:00'), 'grade.set', {item_id:'quiz-envs310-q4', score:7});
    const posted = f.data.notices.filter(x => x.kind === 'grade_posted');
    const e = ev(f, T('2026-12-04', '12:00'), 'extension.decided', {extension_id:'ext-ri-q4', decision:'approved'}).notices.filter(x => x.event_id === 'evt-ri-' + n);
    const g = f.data.grades.find(x => x.item_id === 'quiz-envs310-q4');
    out[last] = [g.score, row(f, 'envs310-f26', 'quiz-envs310-q4').raw_score, f.call('classquatch.quizzes.get', {id:'quiz-envs310-q4'}).quiz.kept_score_value, g.history.at(-1).acted_by.kind];
    assert.deepEqual([f.data.notices.filter(x => x.kind === 'grade_posted'), e.map(x => x.kind)], [posted, ['extension_decided', 'due_date_changed']]);
  }
  assert.deepEqual(out, {quiz_scored:[10, 10, 10, 'rule'], grade_set:[7, 7, 10, 'event']});
});

test('a late quiz attempt keeps the days late issued at its start when the due date later moves earlier; on-time attempts store none', () => {
  const f = fixture({patch:d => Object.assign(d.items.find(x => x.item_id === 'quiz-envs310-q4'), {available_from:T('2026-12-01', '08:00'), due_at:T('2026-12-02', '23:59')})});
  ev(f, T('2026-12-03', '10:00'), 'student.acted', {kind:'quiz_attempt', attempt_id:'att-dl-1', quiz_id:'quiz-envs310-q4', answers:[], submitted_at:T('2026-12-03', '10:00')});
  ev(f, T('2026-12-03', '11:00'), 'item.dates_changed', {item_id:'quiz-envs310-q4', due_at:T('2026-12-01', '12:00')});
  const a = f.data.quiz_attempts.find(x => x.attempt_id === 'att-dl-1');
  assert.deepEqual([a.days_late, row(f, 'envs310-f26', 'quiz-envs310-q4').days_late], [1, 1]);
  assert.throws(() => fixture({patch:d => {d.quiz_attempts.find(x => x.attempt_id === 'att-envs310-q3-1').days_late = 1;}}), e => e.code === 'invalid_seed');
});

test('a class replies date earlier than her individual due date moves to it, so the class-wide change is taken; a class open date after it is still refused', () => {
  const f = fixture();
  ev(f, T('2026-11-30', '09:00'), 'override.set', {item_id:W14, due_at:T('2026-12-04', '23:59')});
  ev(f, T('2026-11-30', '10:00'), 'item.dates_changed', {item_id:W14, due_at:T('2026-12-01', '23:59'), replies_due_at:T('2026-12-03', '23:59')});
  const d = f.call('classquatch.discussions.get', {id:W14}).topic.dates;
  assert.deepEqual([d.due_at, d.replies_due_at], [T('2026-12-04', '23:59'), T('2026-12-04', '23:59')]);
  assert.match(f.data.notices.find(x => x.event_id === 'evt-ri-' + n).body, /The class replies due date for .* moved to Thursday, December 3, 2026, 11:59 PM MST\.\n\nYour individual replies due date is Friday, December 4, 2026, 11:59 PM MST\./);
  ev(f, T('2026-11-30', '11:00'), 'override.set', {item_id:LAB6, due_at:T('2026-12-06', '23:59')});
  refused(f, 'invalid_dates', () => ev(f, T('2026-11-30', '12:00'), 'item.dates_changed', {item_id:LAB6, available_from:T('2026-12-07', '08:00'), due_at:T('2026-12-10', '23:59'), available_until:T('2026-12-12', '23:59')}));
});

test('a grade.set or what-if raw score on a late quiz takes the kept attempt\'s rate x days late, not the deduction capped at its own raw score', () => {
  const f = fixture({patch:d => {
    const q = d.items.find(x => x.item_id === 'quiz-envs310-q4');
    Object.assign(q, {available_from:T('2026-12-01', '08:00'), due_at:T('2026-12-02', '23:59'), available_until:T('2026-12-09', '23:59')});
    q.quiz.questions = Array.from({length:10}, (_, i) => ({question_id:'k' + i, type:'single_choice', prompt:'Q' + i, points:1,
      choices:[{choice_id:'a', text:'A'}, {choice_id:'b', text:'B'}], answer:'a', tolerance:0}));
  }});
  ev(f, T('2026-12-06', '10:00'), 'student.acted', {kind:'quiz_attempt', attempt_id:'att-cap-1', quiz_id:'quiz-envs310-q4',
    answers:Array.from({length:10}, (_, i) => ({question_id:'k' + i, value:i < 2 ? 'a' : 'b'})), submitted_at:T('2026-12-06', '10:00')});
  const wi = f.call('classquatch.grades.what_if', {id:'envs310-f26', scenarios:[{item_id:'quiz-envs310-q4', score:10}]}).grades.items.find(x => x.item_id === 'quiz-envs310-q4');
  const stored = figures(row(f, 'envs310-f26', 'quiz-envs310-q4'));
  ev(f, T('2026-12-06', '11:00'), 'grade.set', {item_id:'quiz-envs310-q4', score:10});
  assert.deepEqual([stored, figures(wi), figures(row(f, 'envs310-f26', 'quiz-envs310-q4'))], [[2, 2, 0, true, 4], [10, 4, 6, true, 4], [10, 4, 6, true, 4]]);
});
