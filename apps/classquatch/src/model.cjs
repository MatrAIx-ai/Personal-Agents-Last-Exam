'use strict';
// Seed validation and the data-relationship hooks Core calls. Core also runs validateSeed on every later state.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const {AREAS} = require('./areas.cjs');
const {fail, parse} = c;

function references(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  if (data.student.person_id !== data.owner_person_id) fail('invalid_seed', 'The student must be the account owner.');
}
function ordered(what, ...values) {
  const set = values.filter(v => v !== null && v !== undefined);
  for (let i = 1; i < set.length; i++) if (parse(set[i - 1]) > parse(set[i])) fail('invalid_seed', what + ': dates are out of order.');
}
function history(what, h, nowMs) {
  let previous = -Infinity;
  for (const entry of h) {
    const at = parse(entry.at);
    if (at < previous) fail('invalid_seed', what + ': history is out of order.');
    if (at > nowMs) fail('invalid_seed', what + ': history is after the clock.');
    previous = at;
  }
}
const RECORD_LISTS = c.COLLECTIONS.map(([list]) => list).filter(l => l !== 'people' && l !== 'terms' && l !== 'rubrics');

function validateSeed(ctx, data) {
  references(ctx, data);
  const nowMs = c.now(ctx);
  const seen = new Set();
  for (const id of c.allIds(data)) {
    if (seen.has(id)) fail('invalid_seed', 'Duplicate ID ' + id + '.');
    seen.add(id);
  }
  const people = new Set(data.people.map(p => p.participant_id)), terms = new Set(data.terms.map(t => t.term_id));
  const courses = new Map(data.courses.map(x => [x.course_id, x])), items = new Map(data.items.map(x => [x.item_id, x]));
  const rubrics = new Map(data.rubrics.map(r => [r.rubric_id, r]));
  for (const t of data.terms) {
    ordered('Term ' + t.term_id, t.starts_on + 'T00:00:00Z', t.classes_end_on + 'T00:00:00Z', t.finals_start_on + 'T00:00:00Z', t.finals_end_on + 'T00:00:00Z', t.grades_due_on + 'T00:00:00Z');
    for (const b of t.breaks) ordered('Term ' + t.term_id + ' break', b.starts_on + 'T00:00:00Z', b.ends_on + 'T00:00:00Z');
  }
  for (const x of data.courses) {
    if (!terms.has(x.term_id)) fail('invalid_seed', 'Course ' + x.course_id + ' names unknown term ' + x.term_id + '.');
    for (const p of x.instructor_ids) if (!people.has(p)) fail('invalid_seed', 'Course ' + x.course_id + ' names unknown instructor ' + p + '.');
    if ((x.status === 'concluded') !== (x.concluded_at !== null && x.final_grade !== null)) fail('invalid_seed', 'Course ' + x.course_id + ': only a concluded course has concluded_at and an official final grade.');
    if (x.concluded_at !== null && parse(x.concluded_at) > nowMs) fail('invalid_seed', 'Course ' + x.course_id + ' is concluded after the clock.');
    const weights = x.assignment_groups.map(g => g.weight);
    if (x.grading.basis === 'weighted') {
      if (weights.some(w => w === null) || Math.abs(weights.reduce((s, w) => s + w, 0) - 100) > 1e-9) fail('invalid_seed', 'Course ' + x.course_id + ': group weights must sum to 100.');
    } else if (weights.some(w => w !== null)) fail('invalid_seed', 'Course ' + x.course_id + ' uses points; its groups carry no weight.');
    for (const g of x.assignment_groups) for (const id of g.never_drop) {
      if (!items.has(id) || items.get(id).group_id !== g.group_id) fail('invalid_seed', 'Group ' + g.group_id + ' never_drop names ' + id + ', not one of its items.');
    }
    history('Course ' + x.course_id, x.history, nowMs);
  }
  for (const r of data.rubrics) if (!courses.has(r.course_id)) fail('invalid_seed', 'Rubric ' + r.rubric_id + ' names unknown course.');
  for (const it of data.items) {
    const what = 'Item ' + it.item_id, course = courses.get(it.course_id);
    if (!course) fail('invalid_seed', what + ' names unknown course ' + it.course_id + '.');
    for (const k of ['assignment', 'quiz', 'discussion', 'course_event']) if ((it[k] !== null) !== (it.kind === k)) fail('invalid_seed', what + ' must carry exactly its ' + it.kind + ' details.');
    if (it.kind === 'course_event') {
      if (it.group_id !== null || it.points !== null || it.due_at !== null) fail('invalid_seed', what + ': a course event has no group, points or due date.');
      ordered(what, it.course_event.starts_at, it.course_event.ends_at);
      if (parse(it.course_event.starts_at) >= parse(it.course_event.ends_at)) fail('invalid_seed', what + ' ends before it starts.');
    } else {
      if (!course.assignment_groups.some(g => g.group_id === it.group_id)) fail('invalid_seed', what + ' names group ' + it.group_id + ', not a group of its course.');
      if (it.points === null) fail('invalid_seed', what + ' needs points possible.');
    }
    if (it.discussion && Math.abs(it.discussion.initial_points + it.discussion.replies_points - it.points) > 1e-9) fail('invalid_seed', what + ': checkpoint points must add up to the item points.');
    if (it.rubric_id !== null && (!rubrics.has(it.rubric_id) || rubrics.get(it.rubric_id).course_id !== it.course_id)) fail('invalid_seed', what + ' names a rubric outside its course.');
    ordered(what, it.available_from, it.due_at, it.discussion ? it.discussion.replies_due_at : null, it.available_until);
    if (parse(it.published_at) > nowMs) fail('invalid_seed', what + ' is published after the clock.');
    history(what, it.history, nowMs);
  }
  const active = new Set();
  for (const o of data.overrides) {
    const it = items.get(o.item_id);
    if (!it) fail('invalid_seed', 'Override ' + o.override_id + ' names unknown item.');
    if (o.status === 'active') {
      if (active.has(o.item_id)) fail('invalid_seed', 'Item ' + o.item_id + ' has more than one active override.');
      active.add(o.item_id);
      const d = dates.effectiveDates(data, it);
      ordered('Override ' + o.override_id, d.available_from, d.due_at, d.replies_due_at, d.available_until);
    }
    if ((o.source === 'extension') !== (o.extension_id !== null) || (o.extension_id !== null && !data.extensions.some(e => e.extension_id === o.extension_id))) fail('invalid_seed', 'Override ' + o.override_id + ': an extension override names its request.');
    if (o.replies_due_at !== null && it.kind !== 'discussion') fail('invalid_seed', 'Override ' + o.override_id + ': only a discussion has a replies date.');
  }
  for (const a of data.accommodations) if (!courses.has(a.course_id)) fail('invalid_seed', 'Accommodation ' + a.accommodation_id + ' names unknown course.');
  const kindOf = (id, kind, what) => {const it = items.get(id); if (!it || it.kind !== kind) fail('invalid_seed', what + ' names ' + id + ', not a ' + kind.replace('_', ' ') + '.');};
  for (const a of data.quiz_attempts) kindOf(a.quiz_id, 'quiz', 'Attempt ' + a.attempt_id);
  for (const s of data.submissions) {
    kindOf(s.item_id, 'assignment', 'Submission ' + s.submission_id);
    s.attempts.forEach((a, i) => {
      if (a.attempt !== i + 1) fail('invalid_seed', 'Submission ' + s.submission_id + ': attempts are numbered from 1 in order.');
      if (parse(a.submitted_at) > nowMs) fail('invalid_seed', 'Submission ' + s.submission_id + ' attempt ' + a.attempt + ' is after the clock.');
      if (i && parse(a.submitted_at) < parse(s.attempts[i - 1].submitted_at)) fail('invalid_seed', 'Submission ' + s.submission_id + ': attempts are out of order.');
    });
  }
  const posts = new Map(data.posts.map(p => [p.post_id, p]));
  for (const p of data.posts) {
    kindOf(p.topic_id, 'discussion', 'Post ' + p.post_id);
    if (p.parent_post_id !== null && (!posts.has(p.parent_post_id) || posts.get(p.parent_post_id).topic_id !== p.topic_id)) fail('invalid_seed', 'Post ' + p.post_id + ' replies to a post outside its topic.');
    if (p.author_participant_id !== null && !people.has(p.author_participant_id)) fail('invalid_seed', 'Post ' + p.post_id + ' names unknown author.');
    if (parse(p.posted_at) > nowMs) fail('invalid_seed', 'Post ' + p.post_id + ' is after the clock.');
  }
  const graded = new Set();
  for (const g of data.grades) {
    if (!items.has(g.item_id) || items.get(g.item_id).kind === 'course_event') fail('invalid_seed', 'Grade ' + g.grade_id + ' names an ungradable item.');
    if (graded.has(g.item_id)) fail('invalid_seed', 'Item ' + g.item_id + ' has more than one grade.');
    graded.add(g.item_id);
    if (g.excused && g.score !== null) fail('invalid_seed', 'Grade ' + g.grade_id + ': an excused item has no score.');
    history('Grade ' + g.grade_id, g.history, nowMs);
  }
  for (const f of data.feedback) {
    if (!items.has(f.item_id)) fail('invalid_seed', 'Feedback ' + f.feedback_id + ' names unknown item.');
    const target = f.target_type === 'submission' ? data.submissions.find(s => s.submission_id === f.target_id)
      : f.target_type === 'quiz_attempt' ? data.quiz_attempts.find(a => a.attempt_id === f.target_id) : items.get(f.target_id);
    if (!target) fail('invalid_seed', 'Feedback ' + f.feedback_id + ' names unknown ' + f.target_type + '.');
    const rubric = rubrics.get(items.get(f.item_id).rubric_id);
    for (const r of f.ratings) if (!rubric || !rubric.criteria.some(k => k.criterion_id === r.criterion_id)) fail('invalid_seed', 'Feedback ' + f.feedback_id + ' rates unknown criterion ' + r.criterion_id + '.');
  }
  for (const a of data.announcements) {
    if (!courses.has(a.course_id)) fail('invalid_seed', 'Announcement ' + a.announcement_id + ' names unknown course.');
    if (parse(a.posted_at) > nowMs) fail('invalid_seed', 'Announcement ' + a.announcement_id + ' is posted after the clock.');
  }
  for (const e of data.extensions) {
    if (!items.has(e.item_id) || items.get(e.item_id).course_id !== e.course_id) fail('invalid_seed', 'Extension ' + e.extension_id + ' names an item outside its course.');
    if ((e.status === 'approved') !== (e.override_id !== null)) fail('invalid_seed', 'Extension ' + e.extension_id + ': only an approved request names its override.');
    if (parse(e.requested_at) > nowMs) fail('invalid_seed', 'Extension ' + e.extension_id + ' is requested after the clock.');
  }
  for (const n of data.notices) {
    if (!courses.has(n.course_id) || !seen.has(n.object_id)) fail('invalid_seed', 'Notice ' + n.notice_id + ' names an unknown course or object.');
    if (n.notice_id !== c.noticeId(data, n.event_id, n.kind, n.object_id)) fail('invalid_seed', 'Notice ' + n.notice_id + ' does not match its derived ID.');
  }
  for (const list of RECORD_LISTS) for (const r of data[list]) if (list !== 'courses' && list !== 'items' && list !== 'grades') history(list + ' record', r.history, nowMs);
  dates.checkGroups(data);
  for (const area of AREAS) if (typeof area.validate === 'function') area.validate(ctx, data);
}

// Account-level business records (dataset counts and asset ownership).
const records = data => RECORD_LISTS.flatMap(list => data[list]);
const objects = data => c.COLLECTIONS.filter(([list]) => RECORD_LISTS.includes(list)).flatMap(([list, key]) => data[list].map(r => r[key]));
function assetReferences(data) {
  const refs = [];
  for (const s of data.submissions) for (const a of s.attempts) for (const f of a.files) if (f.asset_id) refs.push({asset_id:f.asset_id, object_id:s.submission_id, object_type:'submission'});
  for (const e of data.extensions) for (const f of e.documents) if (f.asset_id) refs.push({asset_id:f.asset_id, object_id:e.extension_id, object_type:'extension_request'});
  return refs;
}

module.exports = {validateSeed, records, objects, references:() => [], assetReferences};
