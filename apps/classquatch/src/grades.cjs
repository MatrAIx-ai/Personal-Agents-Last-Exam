'use strict';
// Area C: grade engine, what-if, grade events, feedback and course conclusion.
// Every figure is computed unrounded and rounded half up to two decimals only when shown.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

const EPS = 1e-9;
const gradable = (data, id) => {
  const item = data.items.find(x => x.item_id === id && !x.removed);
  if (!item || item.kind === 'course_event') c.fail('not_found', 'Gradable item ' + id + ' does not exist in this account.');
  return item;
};
const num = x => String(c.round2(x));
function letterFor(scheme, percent) {
  if (percent === null) return null;
  const hit = [...scheme].sort((a, b) => b.min_percent - a.min_percent).find(l => percent >= l.min_percent);
  return hit ? hit.letter : null;
}

// One item's grade: GRADE_VIEW fields plus the earned points it adds to the current and final grade
// (null when the item is left out). Precedence: excused > posted score > hidden > missing > ungraded.
// Quizzes read the stored grade, or the one the next write would store while an attempt past its end is unstored.
function currentGrade(ctx, data, item, work) {
  const stored = c.grade(data, item.item_id), quizzes = areas.area('quizzes');
  if (item.kind !== 'quiz' || typeof quizzes.gradeAt !== 'function') return stored;
  const v = quizzes.gradeAt(ctx, data, item);
  return v && {...v, graded_at:stored && stored.score === v.score ? stored.graded_at : work.submitted_at};
}
function itemGrade(ctx, data, course, item, hypo = null) {
  const work = areas.workState(ctx, data, item), g = currentGrade(ctx, data, item, work), due = dates.effectiveDates(data, item).due_at;
  const points = item.points, posted = !!(g && g.posted), gradedAt = g && g.posted ? g.graded_at : null;
  const base = {item_id:item.item_id, raw_score:null, late_deduction:0, score:null, points, posted, graded_at:null};
  // A raw score (stored or hypothetical) takes the late deduction of her work: other kinds rate x days late; a quiz the kept
  // figure's for its own raw score, and for another raw score (grade.set, what-if) the kept attempt's rate x days late,
  // never more than that raw score.
  const nominal = dates.lateDeduction(points, work.days_late, course.grading.late_policy, item.late_exempt);
  const deductionFor = raw => item.kind !== 'quiz' ? nominal : raw === work.kept_raw ? work.late_deduction : Math.min(work.nominal_deduction || 0, raw);
  const scoredView = raw => ({...base, grade_status:'graded', raw_score:raw, late_deduction:c.round2(deductionFor(raw)), score:c.round2(Math.max(0, raw - deductionFor(raw)))});
  let view, current = null, final = null;
  if (hypo) {
    if (hypo.excused) view = {...base, grade_status:'excused', graded_at:gradedAt};
    else {
      view = {...scoredView(hypo.score), graded_at:gradedAt};
      current = final = Math.max(0, hypo.score - deductionFor(hypo.score));
    }
  } else if (g && g.excused) view = {...base, grade_status:'excused', graded_at:gradedAt};
  else if (g && g.score !== null && g.posted) {
    view = {...scoredView(g.score), graded_at:g.graded_at};
    current = final = Math.max(0, g.score - deductionFor(g.score));
  } else if (g && g.score !== null) {
    view = {...base, grade_status:'hidden', posted:false};
    final = 0;
  } else if (due !== null && c.now(ctx) > c.parse(due) && !work.submitted) {
    const earned = points * course.grading.missing_percent / 100;
    view = {...base, grade_status:'missing', score:c.round2(earned)};
    current = final = earned;
  } else {
    view = {...base, grade_status:'ungraded'};
    final = 0;
  }
  return {view, current, final, work};
}

// Drop exactly min(drop_lowest, droppable, counted - 1) items so the kept percentage is highest;
// ties drop the earlier due dates (undated last), then the lower item IDs. never_drop items stay.
function dropSet(entries, group) {
  const droppable = entries.filter(e => !group.never_drop.includes(e.item_id));
  const k = Math.max(0, Math.min(group.drop_lowest, droppable.length, entries.length - 1));
  if (!k) return [];
  const sumE = entries.reduce((s, e) => s + e.earned, 0), sumP = entries.reduce((s, e) => s + e.possible, 0);
  const ratio = set => {const p = sumP - set.reduce((s, e) => s + e.possible, 0); return p > 0 ? (sumE - set.reduce((s, e) => s + e.earned, 0)) / p : -Infinity;};
  const key = set => set.map(e => [e.due === null ? Infinity : e.due, e.item_id]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const better = (a, b) => {
    const ra = ratio(a), rb = ratio(b);
    if (Math.abs(ra - rb) > EPS) return ra > rb;
    const ka = key(a), kb = key(b);
    for (let i = 0; i < ka.length; i++) {
      if (ka[i][0] !== kb[i][0]) return ka[i][0] < kb[i][0];
      if (ka[i][1] !== kb[i][1]) return ka[i][1] < kb[i][1];
    }
    return false;
  };
  let best = null, count = 0;
  const walk = (start, chosen) => {
    if (count > 20000) return;
    if (chosen.length === k) {count++; if (!best || better(chosen, best)) best = [...chosen]; return;}
    for (let i = start; i <= droppable.length - (k - chosen.length); i++) walk(i + 1, [...chosen, droppable[i]]);
  };
  walk(0, []);
  return best.map(e => e.item_id);
}
function groupFigure(entries, group) {
  const dropped = dropSet(entries, group), kept = entries.filter(e => !dropped.includes(e.item_id));
  const earned = kept.reduce((s, e) => s + e.earned, 0), possible = kept.reduce((s, e) => s + e.possible, 0);
  return {percent:possible > 0 ? earned / possible * 100 : null, earned, possible, kept:kept.map(e => e.item_id), dropped};
}
function courseFigure(course, figures) {
  const counted = figures.filter(x => x.fig.percent !== null);
  const earned = counted.reduce((s, x) => s + x.fig.earned, 0), possible = counted.reduce((s, x) => s + x.fig.possible, 0);
  let percent = null;
  if (course.grading.basis === 'weighted') {
    const total = counted.reduce((s, x) => s + x.group.weight, 0);
    if (total > 0) percent = counted.reduce((s, x) => s + x.group.weight * x.fig.percent, 0) / total;
  } else if (possible > 0) percent = earned / possible * 100;
  const shown = percent === null ? null : c.round2(percent);
  return {total:counted.reduce((s, x) => s + (x.group.weight || 0), 0),
    figure:{percent:shown, letter:letterFor(course.grading.letter_scheme, shown), points_earned:c.round2(earned), points_possible:c.round2(possible)}};
}

// The gradebook of one course; hypo maps item_id -> {score} or {excused:true} (what-if, nothing stored).
function compute(ctx, data, course, hypo = new Map()) {
  const items = data.items.filter(x => x.course_id === course.course_id && !x.removed && x.kind !== 'course_event');
  const groupIndex = id => course.assignment_groups.findIndex(g => g.group_id === id);
  const rows = items.map(item => {
    const r = itemGrade(ctx, data, course, item, hypo.get(item.item_id) || null), due = dates.effectiveDates(data, item).due_at;
    return {item, due:due === null ? null : c.parse(due), ...r};
  }).sort((a, b) => groupIndex(a.item.group_id) - groupIndex(b.item.group_id) || (a.due === null) - (b.due === null) || (a.due || 0) - (b.due || 0) ||
    (a.item.title < b.item.title ? -1 : a.item.title > b.item.title ? 1 : 0));
  const entries = (which, groupId) => rows.filter(r => r.item.group_id === groupId && r[which] !== null)
    .map(r => ({item_id:r.item.item_id, earned:r[which], possible:r.item.points, due:r.due}));
  const current = course.assignment_groups.map(group => ({group, fig:groupFigure(entries('current', group.group_id), group)}));
  const final = course.assignment_groups.map(group => ({group, fig:groupFigure(entries('final', group.group_id), group)}));
  const cur = courseFigure(course, current), fin = courseFigure(course, final);
  const weighted = course.grading.basis === 'weighted';
  const groups = current.map(({group, fig}, i) => ({group_id:group.group_id, name:group.name, weight:group.weight,
    effective_weight:weighted && fig.percent !== null && cur.total > 0 ? c.round2(group.weight * 100 / cur.total) : null,
    current_percent:fig.percent === null ? null : c.round2(fig.percent), final_percent:final[i].fig.percent === null ? null : c.round2(final[i].fig.percent),
    counted_item_ids:fig.kept, dropped_item_ids:fig.dropped}));
  const droppedIds = new Set(current.flatMap(x => x.fig.dropped));
  return {course_id:course.course_id, basis:course.grading.basis, current:cur.figure, final:fin.figure, groups,
    items:rows.map(r => ({...r.view, title:r.item.title, kind:r.item.kind, group_id:r.item.group_id, dropped:droppedIds.has(r.item.item_id),
      late:r.work.late, days_late:r.work.days_late, what_if:hypo.has(r.item.item_id)})),
    official_final_grade:course.final_grade};
}

// GRADE_VIEW for one item, shown on the assignment, quiz and discussion pages; null for course events.
function gradeView(ctx, data, item) {
  if (item.kind === 'course_event') return null;
  return itemGrade(ctx, data, c.course(data, item.course_id), item).view;
}

const get = (ctx, data, args) => ({grades:compute(ctx, data, c.course(data, args.id))});
function whatIf(ctx, data, args) {
  const course = c.course(data, args.id), hypo = new Map();
  for (const s of args.scenarios) {
    const item = data.items.find(x => x.item_id === s.item_id && !x.removed && x.kind !== 'course_event' && x.course_id === course.course_id);
    if (!item) c.fail('not_found', 'Gradable item ' + s.item_id + ' is not in ' + course.code + '.');
    if (s.excused === true) {
      if (s.score !== undefined) c.fail('invalid_score', item.title + ': a what-if is either a score or excused, not both.');
      hypo.set(item.item_id, {excused:true});
    } else {
      if (s.score === undefined) c.fail('invalid_score', item.title + ': a what-if needs a score from 0 to ' + item.points + ' or excused: true.');
      if (s.score < 0 || s.score > item.points) c.fail('invalid_score', 'A what-if score of ' + s.score + ' is outside 0 to ' + item.points + ' points for ' + item.title + '.');
      hypo.set(item.item_id, {score:s.score});
    }
  }
  return {grades:compute(ctx, data, course, hypo)};
}

// ---- events -------------------------------------------------------------------------------
function postedNotice(ctx, data, event, actedBy, item) {
  const course = c.course(data, item.course_id), v = gradeView(ctx, data, item);
  const extra = v.late_deduction > 0 ? ' (' + num(v.raw_score) + ' before a ' + num(v.late_deduction) + '-point late deduction)' : '';
  c.addNotice(ctx, data, event, actedBy, {kind:'grade_posted', course_id:course.course_id, object_type:item.kind, object_id:item.item_id,
    title:course.code + ': ' + item.title + ' graded', body:'Your grade for ' + item.title + ' is posted: ' + num(v.score) + ' out of ' + num(item.points) + extra + '.', route_id:'grades'});
}
const visibleScore = g => g && g.posted && !g.excused && g.score !== null ? g.score : null;

function gradeSet(ctx, data, p, actedBy, event) {
  const item = gradable(data, p.item_id);
  c.writable(data, item.course_id);
  const hasScore = Object.hasOwn(p, 'score') && p.score !== null;
  if (p.excused === true && hasScore) c.fail('invalid_score', item.title + ': an excused grade has no score.');
  if (hasScore && (p.score < 0 || p.score > item.points)) c.fail('invalid_score', 'A score of ' + p.score + ' is outside 0 to ' + item.points + ' points for ' + item.title + '.');
  const prior = c.grade(data, item.item_id), before = visibleScore(prior);
  const changes = {posted:p.posted !== undefined ? p.posted : prior ? prior.posted : true};
  if (p.excused === true) Object.assign(changes, {excused:true, score:null});
  else if (Object.hasOwn(p, 'score')) Object.assign(changes, {excused:false, score:p.score});
  else if (p.excused === false) changes.excused = false;
  const g = c.setGrade(ctx, data, item.item_id, changes, actedBy, 'grade_set');
  if (visibleScore(g) !== null && visibleScore(g) !== before) postedNotice(ctx, data, event, actedBy, item);
}
function gradesPosted(ctx, data, p, actedBy, event) {
  const item = gradable(data, p.item_id);
  const g = c.grade(data, item.item_id);
  if (!g || g.posted || (g.score === null && !g.excused)) c.fail('nothing_hidden', item.title + ' has no hidden grade to post.');
  c.setGrade(ctx, data, item.item_id, {posted:true}, actedBy, 'grades_posted');
  if (g.score !== null) postedNotice(ctx, data, event, actedBy, item);
}
function feedbackPosted(ctx, data, p, actedBy) {
  c.unusedId(data, p.feedback_id);
  const named = ['submission_id', 'attempt_id', 'topic_id'].filter(k => p[k] !== undefined);
  if (named.length !== 1) c.fail('invalid_event', 'Feedback names exactly one of submission_id, attempt_id or topic_id.');
  if (p.attempt !== undefined && p.submission_id === undefined) c.fail('invalid_event', 'Feedback attempt goes with submission_id.');
  let item, target_type, target_id, attempt;
  if (p.submission_id !== undefined) {
    const s = c.submission(data, p.submission_id);
    item = gradable(data, s.item_id);
    attempt = p.attempt !== undefined ? p.attempt : s.attempts[s.attempts.length - 1].attempt;
    if (!s.attempts.some(a => a.attempt === attempt)) c.fail('not_found', 'Submission ' + s.submission_id + ' has no attempt ' + attempt + '.');
    [target_type, target_id] = ['submission', s.submission_id];
  } else if (p.attempt_id !== undefined) {
    const a = c.attempt(data, p.attempt_id);
    item = gradable(data, a.quiz_id);
    [target_type, target_id, attempt] = ['quiz_attempt', a.attempt_id, a.number];
  } else {
    item = c.item(data, p.topic_id, 'discussion');
    [target_type, target_id, attempt] = ['discussion', item.item_id, null];
  }
  const course = c.course(data, item.course_id);
  const rubric = item.rubric_id ? data.rubrics.find(r => r.rubric_id === item.rubric_id) : null, seen = new Set();
  const ratings = (p.ratings || []).map(r => {
    const k = rubric ? rubric.criteria.find(x => x.criterion_id === r.criterion_id) : null;
    if (!k || seen.has(r.criterion_id)) c.fail('unknown_criterion', item.title + (k ? ' rates ' + r.criterion_id + ' twice.' : ' has no rubric criterion ' + r.criterion_id + '.'));
    seen.add(r.criterion_id);
    if (r.points < 0 || r.points > k.points) c.fail('invalid_score', 'A rating of ' + r.points + ' is outside 0 to ' + k.points + ' points for ' + r.criterion_id + '.');
    return {criterion_id:r.criterion_id, points:r.points, comment:r.comment === undefined ? null : r.comment};
  });
  const instructor = data.people.find(x => x.participant_id === course.instructor_ids[0]);
  const f = {feedback_id:p.feedback_id, item_id:item.item_id, target_type, target_id, attempt, comment:p.comment, ratings,
    author_name:p.author_name || (instructor && instructor.display_name) || null, posted_at:ctx.virtual_now, history:[]};
  c.record(ctx, f, 'posted', actedBy);
  data.feedback.push(f);
}
function courseConcluded(ctx, data, p, actedBy) {
  const course = c.course(data, p.course_id);
  if (course.status === 'concluded') c.fail('already_concluded', course.code + ' was already concluded on ' + dates.longDate(data, course.concluded_at) + '.');
  Object.assign(course, {status:'concluded', concluded_at:ctx.virtual_now, final_grade:p.final_grade});
  c.record(ctx, course, 'concluded', actedBy, 'official final grade ' + p.final_grade);
}

// Area rules on stored grades and feedback (Core runs validateSeed on every later state).
function validate(ctx, data) {
  const nowMs = c.now(ctx), bad = msg => c.fail('invalid_seed', msg);
  for (const g of data.grades) {
    const item = data.items.find(x => x.item_id === g.item_id), last = g.history[g.history.length - 1];
    if (g.score !== null && item.points !== null && g.score > item.points + EPS) bad('Grade ' + g.grade_id + ' is above the ' + item.points + ' points possible.');
    if (c.parse(g.graded_at) > nowMs) bad('Grade ' + g.grade_id + ' is graded after the clock.');
    if (last.score !== g.score || last.excused !== g.excused || last.posted !== g.posted) bad('Grade ' + g.grade_id + ' does not match its latest history entry.');
  }
  for (const f of data.feedback) {
    if (c.parse(f.posted_at) > nowMs) bad('Feedback ' + f.feedback_id + ' is posted after the clock.');
    if (f.target_type === 'submission') {
      const s = data.submissions.find(x => x.submission_id === f.target_id);
      if (s.item_id !== f.item_id || !s.attempts.some(a => a.attempt === f.attempt)) bad('Feedback ' + f.feedback_id + ' names a submission attempt of another item.');
    } else if (f.target_type === 'quiz_attempt') {
      const a = data.quiz_attempts.find(x => x.attempt_id === f.target_id);
      if (a.quiz_id !== f.item_id || f.attempt !== a.number) bad('Feedback ' + f.feedback_id + ' names an attempt of another quiz.');
    } else if (f.target_id !== f.item_id || f.attempt !== null) bad('Feedback ' + f.feedback_id + ' names another topic.');
    const item = data.items.find(x => x.item_id === f.item_id), rubric = data.rubrics.find(r => r.rubric_id === item.rubric_id);
    for (const r of f.ratings) if (r.points > rubric.criteria.find(k => k.criterion_id === r.criterion_id).points + EPS) bad('Feedback ' + f.feedback_id + ' rates ' + r.criterion_id + ' above its points.');
  }
}

module.exports = {
  ops:{'grades.get':get, 'grades.what_if':whatIf},
  events:{'grade.set':gradeSet, 'grades.posted':gradesPosted, 'feedback.posted':feedbackPosted, 'course.concluded':courseConcluded},
  validate, gradeView, compute
};
