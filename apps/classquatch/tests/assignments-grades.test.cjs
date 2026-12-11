'use strict';
// Area C: W3 gradebook, W4 assignments and submissions, grade/feedback/conclusion events, student.acted submission.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, pdf, png, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const CREATE = 'classquatch.submissions.create';
const example = id => structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id));
const seedActor = id => ({kind:'event', event_id:'seed-' + id, actor:'instructor'});
const grade = (item_id, score, excused = false) => ({grade_id:'grd-' + item_id, item_id, score, excused, posted:true, graded_at:T('2026-11-10', '12:00'),
  history:[{at:T('2026-11-10', '12:00'), action:'grade_set', acted_by:seedActor(item_id), score, excused, posted:true}]});
const clone = (d, fromId, item_id, title, due) => ({...structuredClone(d.items.find(x => x.item_id === fromId)), item_id, title, published_at:T('2026-10-01', '09:00'),
  available_from:T('2026-10-01', '09:00'), due_at:due, available_until:null, history:[{at:T('2026-10-01', '09:00'), action:'published', acted_by:seedActor(item_id), detail:null}]});
// W3 precondition: labs 18, missing, 17, excused (of 20); quizzes 9, 6, 10 (hidden by evt-4105), Quiz 4 ungraded (of 10); project ungraded.
const W3 = d => {
  d.items.push(clone(d, 'asg-envs310-lab5', 'asg-envs310-lab2', 'Lab 2 report', T('2026-10-16', '23:59')),
    clone(d, 'asg-envs310-lab5', 'asg-envs310-lab3', 'Lab 3 report', T('2026-10-30', '23:59')),
    clone(d, 'asg-envs310-lab5', 'asg-envs310-lab4', 'Lab 4 report', T('2026-11-06', '23:59')),
    clone(d, 'quiz-envs310-q3', 'quiz-envs310-q1', 'Quiz 1', T('2026-10-09', '23:59')),
    clone(d, 'quiz-envs310-q3', 'quiz-envs310-q2', 'Quiz 2', T('2026-10-23', '23:59')));
  d.grades.push(grade('asg-envs310-lab3', 17), grade('asg-envs310-lab4', null, true), grade('quiz-envs310-q1', 9), grade('quiz-envs310-q2', 6));
};
const whatIf = (f, score) => f.call('classquatch.grades.what_if', {id:'envs310-f26', scenarios:[{item_id:'asg-envs310-project', score}]}).grades.current;

test('W4: Lab 6 PDF receipt on time, PNG refused, Saturday resubmission 1 day late posts 18 as 16, closed after the lock', () => {
  const f = fixture({clock:T('2026-12-03', '20:10')}), lab = pdf('lab6.pdf', 38 * 1024);
  refused(f, 'file_type_not_allowed', () => f.call(CREATE, {id:'asg-envs310-lab6', type:'file_upload', files:[png('lab6.png')]}));
  const out = f.call(CREATE, {id:'asg-envs310-lab6', type:'file_upload', files:[lab], request_id:'sub-req-1'}), r = out.receipt;
  assert.equal(out.id, r.submission_id);
  assert.deepEqual([r.attempt, r.late, r.days_late, r.files[0].filename, r.files[0].size, r.files[0].sha256, r.files[0].stored], [1, false, 0, 'lab6.pdf', 38 * 1024, lab.sha256, true]);
  assert.match(r.receipt_code, /^CQ-[0-9A-F]{10}$/);
  assert.deepEqual(f.data.submissions.find(s => s.submission_id === r.submission_id).attempts[0].acted_by, {kind:'agent', request_id:'sub-req-1'});
  const view = f.call('classquatch.assignments.get', {id:'asg-envs310-lab6'}).assignment;
  assert.deepEqual([view.item_status, view.attempts_used, view.attempts_left, view.latest.receipt_code], ['submitted', 1, null, r.receipt_code]);
  const back = f.call('classquatch.submissions.file', {id:r.submission_id, attempt:1, file_id:r.files[0].file_id});
  assert.deepEqual(back.file, {filename:'lab6.pdf', mime_type:'application/pdf', base64:lab.base64, sha256:lab.sha256});

  f.advance(T('2026-12-05', '09:30'));
  const r2 = f.call(CREATE, {id:'asg-envs310-lab6', type:'file_upload', files:[pdf('lab6-v2.pdf', 4096)]}).receipt;
  assert.deepEqual([r2.submission_id, r2.attempt, r2.late, r2.days_late], [r.submission_id, 2, true, 1]);
  f.advance(T('2026-12-08', '00:01'));
  refused(f, 'closed', () => f.call(CREATE, {id:'asg-envs310-lab6', type:'file_upload', files:[lab]}));
  f.event({event_id:'evt-c1', at:T('2026-12-08', '10:00'), operation:'classquatch.grade.set', payload:{item_id:'asg-envs310-lab6', score:18}});
  const g = f.call('classquatch.assignments.get', {id:'asg-envs310-lab6'}).assignment.grade;
  assert.deepEqual([g.grade_status, g.raw_score, g.late_deduction, g.score], ['graded', 18, 2, 16]);
  assert.deepEqual(f.data.notices.filter(n => n.event_id === 'evt-c1').map(n => n.body), ['Your grade for Lab 6 report is posted: 16 out of 20 (18 before a 2-point late deduction).']);
  assert.equal(f.call('classquatch.submissions.get', {id:r.submission_id}).submission.attempts.length, 2);
});

test('W3: ENVS 310 current 88.44% B+, what-if 86.95% B and 87.15% B+; posting the hidden quiz gives 90.31% A- and one notice', () => {
  const f = fixture({patch:W3});
  f.event(example('evt-4105'));
  const g = f.call('classquatch.grades.get', {id:'envs310-f26'}).grades;
  assert.deepEqual(g.current, {percent:88.44, letter:'B+', points_earned:44, points_possible:50});
  const [labs, quizzes, project] = g.groups;
  assert.deepEqual([labs.current_percent, labs.effective_weight, labs.dropped_item_ids], [87.5, 62.5, ['asg-envs310-lab2']]);
  assert.deepEqual([quizzes.current_percent, quizzes.effective_weight, quizzes.dropped_item_ids], [90, 37.5, ['quiz-envs310-q2']]);
  assert.deepEqual([project.current_percent, project.effective_weight], [null, null]);
  const q3 = g.items.find(r => r.item_id === 'quiz-envs310-q3');
  assert.deepEqual([q3.grade_status, q3.score, q3.raw_score], ['hidden', null, null]);
  assert.equal(g.items.find(r => r.item_id === 'asg-envs310-lab2').grade_status, 'missing');
  const before = f.data;
  assert.deepEqual([whatIf(f, 81).percent, whatIf(f, 81).letter, whatIf(f, 82).percent, whatIf(f, 82).letter], [86.95, 'B', 87.15, 'B+']);
  assert.equal(whatIf(f, 81.25).percent, 87);
  refused(f, 'invalid_score', () => whatIf(f, 120));
  assert.deepEqual(f.data, before);
  assert.equal(f.data.notices.filter(n => n.event_id === 'evt-4105').length, 0);

  f.event(example('evt-4107'));
  const after = f.call('classquatch.grades.get', {id:'envs310-f26'}).grades;
  assert.deepEqual([after.groups[1].current_percent, after.current.percent, after.current.letter], [95, 90.31, 'A-']);
  assert.deepEqual([whatIf(f, 73.75).percent, whatIf(f, 73.75).letter], [87, 'B+']);
  assert.deepEqual(f.data.notices.filter(n => n.event_id === 'evt-4107').map(n => [n.kind, n.object_id, n.title]), [['grade_posted', 'quiz-envs310-q3', 'ENVS 310: Quiz 3 graded']]);
});

test('grade.set excuses without a notice and refuses bad scores and course events; grades.posted refuses nothing_hidden', () => {
  const f = fixture(), set = (event_id, payload) => ({event_id, at:T('2026-12-01', '09:00'), operation:'classquatch.grade.set', payload});
  refused(f, 'invalid_score', () => f.event(set('evt-c2', {item_id:'asg-envs310-lab6', score:25})));
  refused(f, 'not_found', () => f.event(set('evt-c3', {item_id:'evt-envs310-field', score:1})));
  refused(f, 'nothing_hidden', () => f.event({event_id:'evt-c4', at:T('2026-12-01', '09:00'), operation:'classquatch.grades.posted', payload:{item_id:'asg-envs310-lab5'}}));
  f.event(set('evt-c5', {item_id:'asg-envs310-lab6', excused:true}));
  const g = f.data.grades.find(x => x.item_id === 'asg-envs310-lab6');
  assert.deepEqual([g.excused, g.score, g.posted, g.history[0].acted_by], [true, null, true, {kind:'event', event_id:'evt-c5', actor:'instructor'}]);
  assert.equal(f.call('classquatch.assignments.get', {id:'asg-envs310-lab6'}).assignment.item_status, 'excused');
  assert.equal(f.data.notices.filter(n => n.event_id === 'evt-c5').length, 0);
  const hist = f.call('classquatch.grades.get', {id:'hist205-f26'}).grades;
  assert.deepEqual([hist.basis, hist.current.percent, hist.current.points_earned, hist.current.points_possible], ['points', 100, 10, 10]);
  assert.equal(hist.items.find(r => r.item_id === 'asg-hist205-essay3').grade_status, 'hidden');
});

test('feedback.posted adds rubric ratings to a submission attempt; unknown criterion and over-range rating are refused', () => {
  const at = T('2026-12-03', '20:10'), student = {kind:'event', event_id:'seed-lab6', actor:'student'};
  const f = fixture({clock:T('2026-12-04', '08:00'), patch:d => d.submissions.push({submission_id:'sub-envs310-lab6', item_id:'asg-envs310-lab6', attempts:[{attempt:1, submitted_at:at,
    type:'file_upload', files:[{file_id:'file-lab6-1', filename:'lab6.pdf', mime_type:'application/pdf', size:38912, sha256:'a'.repeat(64), asset_id:null}], text:null, url:null,
    late:false, days_late:0, receipt_code:'CQ-0123456789', acted_by:student}], history:[{at, action:'submitted', acted_by:student, detail:null}]})});
  const ev = example('evt-4111');
  refused(f, 'unknown_criterion', () => f.event({...ev, payload:{...ev.payload, ratings:[{criterion_id:'crit-style', points:1}]}}));
  refused(f, 'invalid_score', () => f.event({...ev, payload:{...ev.payload, ratings:[{criterion_id:'crit-analysis', points:9}]}}));
  f.event(ev);
  const fb = f.call('classquatch.submissions.get', {id:'sub-envs310-lab6'}).feedback;
  assert.deepEqual(fb.map(x => [x.feedback_id, x.target_type, x.attempt, x.comment, x.author_name]), [['fb-envs310-lab6', 'submission', 1, 'Units missing in Table 2.', 'Dr. Adaeze Okafor']]);
  assert.deepEqual(fb[0].ratings, [{criterion_id:'crit-analysis', description:'Analysis of discharge trends', points:7, points_possible:8, comment:null}]);
  refused(f, 'not_found', () => f.call('classquatch.submissions.file', {id:'sub-envs310-lab6', attempt:1, file_id:'file-lab6-1'}));
});

test('course.concluded makes ENVS 310 read-only with the official grade; a second conclusion is refused', () => {
  const f = fixture();
  f.event(example('evt-4112'));
  const course = f.data.courses.find(x => x.course_id === 'envs310-f26');
  assert.deepEqual([course.status, course.concluded_at, course.final_grade], ['concluded', '2026-12-22T17:00:00-07:00', 'B+']);
  const g = f.call('classquatch.grades.get', {id:'envs310-f26'}).grades;
  assert.equal(g.official_final_grade, 'B+');
  assert.notEqual(g.final.letter, 'B+');
  refused(f, 'already_concluded', () => f.event({...example('evt-4112'), event_id:'evt-c6'}));
  refused(f, 'course_concluded', () => f.event({event_id:'evt-c7', at:f.now, operation:'classquatch.grade.set', payload:{item_id:'asg-envs310-lab5', score:20}}));
  refused(f, 'course_concluded', () => f.call(CREATE, {id:'asg-envs310-project', type:'file_upload', files:[pdf()]}));
});

test('student.acted submission records acted_by student and lateness against her override; a URL on a text assignment is refused', () => {
  const f = fixture(), at = T('2026-12-09', '21:00');
  const ev = {event_id:'evt-c8', at, operation:'classquatch.student.acted', payload:{kind:'submission', item_id:'asg-hist205-essay4', type:'text_entry', text:'The Dust Bowl lived on in family stories.'}};
  refused(f, 'submission_type_not_allowed', () => f.event({...ev, payload:{kind:'submission', item_id:'asg-hist205-essay4', type:'url', url:'https://example.org/essay'}}));
  f.event(ev);
  const s = f.data.submissions.find(x => x.item_id === 'asg-hist205-essay4'), a = s.attempts[0];
  assert.deepEqual([a.late, a.days_late, a.submitted_at, a.acted_by], [false, 0, at, {kind:'event', event_id:'evt-c8', actor:'student'}]);
  assert.deepEqual(s.history.map(h => h.action), ['submitted']);
});

test('validate rejects a grade above the points possible and a submission attempt of a type the assignment does not take', () => {
  assert.throws(() => fixture({patch:d => {d.grades[0].score = 25; d.grades[0].history[0].score = 25;}}), e => e.code === 'invalid_seed');
  assert.throws(() => fixture({patch:d => Object.assign(d.submissions[0].attempts[0], {type:'url', files:[], url:'https://example.org/lab5'})}), e => e.code === 'invalid_seed');
});
