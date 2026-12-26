'use strict';
// Area D: courses, items, overrides and item date changes.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

const ROUTE = {assignment:'assignments', quiz:'quiz', discussion:'discussions', course_event:'calendar'};
const plain = s => s.replace(/[  ]/g, ' ');
const longDate = (data, value) => plain(dates.longDate(data, value));
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const sameTime = (a, b) => (a === null || a === undefined) ? (b === null || b === undefined) : (b !== null && b !== undefined && c.parse(a) === c.parse(b));
function inOrder(...values) {
  const set = values.filter(v => v !== null && v !== undefined);
  for (let i = 1; i < set.length; i++) if (c.parse(set[i - 1]) > c.parse(set[i])) return false;
  return true;
}
// Base dates and her effective dates must stay in order. When an override is being set (override.set, extension.decided),
// a lock it names must not end before her deadlines; a class-wide change checks only the base and effective dates.
function checkDates(data, item, overrideLock = true) {
  const b = dates.baseDates(item), d = dates.effectiveDates(data, item), ov = overrideLock ? dates.activeOverride(data, item.item_id) : null;
  const ok = inOrder(b.available_from, b.due_at, b.replies_due_at, b.available_until) && inOrder(d.available_from, d.due_at, d.replies_due_at, d.available_until)
    && (!ov || ov.available_until === null || inOrder(d.due_at, d.replies_due_at, ov.available_until));
  if (!ok) c.fail('invalid_dates', item.title + ': dates must run available from, due, replies due, then lock.');
}

// ---- views ----------------------------------------------------------------------
function personView(data, id) {
  const p = data.people.find(x => x.participant_id === id);
  return {participant_id:id, display_name:c.participantName(data, id, p && p.role !== 'classmate' ? 'Instructor' : null), role:p ? p.role : 'instructor'};
}
function courseSummary(data, x) {
  return {id:x.course_id, course_id:x.course_id, term_id:x.term_id, code:x.code, title:x.title, course_status:x.status,
    instructors:x.instructor_ids.map(id => personView(data, id)), official_final_grade:x.status === 'concluded' ? x.final_grade : null,
    unread_announcements:areas.area('announcements').unreadCount(data, x.course_id)};
}
function termStart(data, termId) {
  const t = data.terms.find(x => x.term_id === termId);
  return t ? t.starts_on : '';
}
function coursesList(ctx, data, args) {
  if (args.term_id !== undefined && !data.terms.some(t => t.term_id === args.term_id)) c.fail('not_found', 'Term ' + args.term_id + ' does not exist in this account.');
  const status = args.course_status || 'all';
  const rows = data.courses.filter(x => (args.term_id === undefined || x.term_id === args.term_id) && (status === 'all' || x.status === status));
  rows.sort((a, b) => cmp(termStart(data, b.term_id), termStart(data, a.term_id)) || cmp(a.code, b.code) || cmp(a.course_id, b.course_id));
  return {courses:rows.map(x => courseSummary(data, x))};
}
function coursesGet(ctx, data, args) {
  const x = c.course(data, args.id);
  return {course:{...courseSummary(data, x), concluded_at:x.concluded_at, grading:c.copy(x.grading), assignment_groups:c.copy(x.assignment_groups),
    syllabus:c.copy(x.syllabus), rubrics:c.copy(data.rubrics.filter(r => r.course_id === x.course_id))}};
}
// The instant an item sorts by: her effective due date, else a course event's start, else when it opens.
function sortAt(data, item) {
  const d = dates.effectiveDates(data, item);
  const at = d.due_at || (item.course_event ? item.course_event.starts_at : null) || d.available_from;
  return at === null ? Infinity : c.parse(at);
}
function itemsList(ctx, data, args) {
  if (args.course_id !== undefined) c.course(data, args.course_id);
  const rows = data.items.filter(it => !it.removed && (args.course_id === undefined || it.course_id === args.course_id) && (args.kind === undefined || it.kind === args.kind));
  return {items:rows.map(it => ({at:sortAt(data, it), s:areas.itemSummary(ctx, data, it)}))
    .sort((a, b) => a.at - b.at || cmp(a.s.course_code, b.s.course_code) || cmp(a.s.title, b.s.title) || cmp(a.s.item_id, b.s.item_id)).map(r => r.s)};
}

// ---- due_date_changed notices ------------------------------------------------------
const CHECKPOINTS = item => item.kind === 'discussion' ? [['due_at', 'initial post due date'], ['replies_due_at', 'replies due date']] : [['due_at', 'due date']];
function dueNotice(ctx, data, event, actedBy, item, paragraphs) {
  if (!paragraphs.length) return;
  const course = c.course(data, item.course_id);
  c.addNotice(ctx, data, event, actedBy, {kind:'due_date_changed', course_id:course.course_id, object_type:item.kind, object_id:item.item_id,
    title:course.code + ': ' + item.title + ' due date changed', body:paragraphs.join('\n\n'), route_id:ROUTE[item.kind]});
}
// Her own dates changed (override set or cleared, extension approved): her new date, and the class date when they differ.
function notifyPersonal(ctx, data, event, actedBy, item, before) {
  const after = dates.effectiveDates(data, item), out = [];
  for (const [f, name] of CHECKPOINTS(item)) {
    if (sameTime(before[f], after[f])) continue;
    if (after[f] === null) out.push('Your ' + name + ' for ' + item.title + ' was removed.');
    else if (after.source === null || sameTime(after[f], after.base[f])) out.push('Your ' + name + ' for ' + item.title + ' is now the class ' + name + ', ' + longDate(data, after[f]) + '.');
    else {
      out.push('Your ' + name + ' for ' + item.title + ' is now ' + longDate(data, after[f]) + '.');
      if (after.base[f] !== null) out.push('The class ' + name + ' is ' + longDate(data, after.base[f]) + '.');
    }
  }
  dueNotice(ctx, data, event, actedBy, item, out);
}
// A class-wide change: the new class date, and her own date when her override keeps it.
function notifyClassWide(ctx, data, event, actedBy, item, oldBase) {
  const after = dates.effectiveDates(data, item), ov = dates.activeOverride(data, item.item_id), out = [];
  if (dates.availability(after, c.now(ctx)) === 'locked') return;
  for (const [f, name] of CHECKPOINTS(item)) {
    if (sameTime(oldBase[f], after.base[f])) continue;
    const kept = ov && (ov[f] !== null || !sameTime(after[f], after.base[f]));
    if (after.base[f] === null) out.push('The class ' + name + ' for ' + item.title + ' was removed.');
    else if (kept || oldBase[f] === null) out.push('The class ' + name + ' for ' + item.title + ' moved to ' + longDate(data, after.base[f]) + '.');
    else out.push('The ' + name + ' for ' + item.title + ' moved from ' + longDate(data, oldBase[f]) + ' to ' + longDate(data, after.base[f]) + '.');
    if (kept) out.push('Your ' + (ov.source === 'extension' ? 'extended ' : 'individual ') + name + (ov[f] !== null ? ' stays ' : ' is ') + longDate(data, after[f]) + '.');
  }
  dueNotice(ctx, data, event, actedBy, item, out);
}

// ---- events ---------------------------------------------------------------------------
function replaceOverride(ctx, data, itemId, actedBy, newId) {
  const old = dates.activeOverride(data, itemId);
  if (old) {
    old.status = 'replaced';
    c.record(ctx, old, 'replaced', actedBy, 'replaced by ' + newId);
  }
}
function overrideSet(ctx, data, p, actedBy, event) {
  const item = c.item(data, p.item_id), before = dates.effectiveDates(data, item);
  if (p.clear === true) {
    const old = dates.activeOverride(data, item.item_id);
    if (!old) c.fail('not_found', item.title + ' has no individual dates to clear.');
    old.status = 'cleared';
    c.record(ctx, old, 'cleared', actedBy);
  } else {
    if (item.kind === 'course_event') c.fail('invalid_dates', item.title + ' is a course event; it has no individual dates.');
    const fields = Object.fromEntries(dates.FIELDS.map(f => [f, p[f] === undefined ? null : p[f]]));
    if (dates.FIELDS.every(f => fields[f] === null)) c.fail('invalid_dates', 'The override for ' + item.title + ' names no date.');
    if (fields.replies_due_at !== null && item.kind !== 'discussion') c.fail('invalid_dates', item.title + ' is not a discussion; it has no replies date.');
    const id = c.unusedId(data, p.override_id !== undefined ? p.override_id : c.deriveId('ovr', data, item.item_id, event.event_id));
    replaceOverride(ctx, data, item.item_id, actedBy, id);
    const o = {override_id:id, item_id:item.item_id, source:'instructor', extension_id:null, ...fields, status:'active', set_at:ctx.virtual_now, history:[]};
    c.record(ctx, o, 'set', actedBy);
    data.overrides.push(o);
  }
  checkDates(data, item);
  notifyPersonal(ctx, data, event, actedBy, item, before);
}

const COMMON = ['item_id', 'course_id', 'kind', 'group_id', 'title', 'description', 'points', 'late_exempt', 'accepts_extensions', 'rubric_id', 'available_from', 'due_at', 'available_until'];
const KIND_FIELDS = {
  assignment:[...COMMON, 'submission_types', 'allowed_mime_types', 'max_files', 'max_attempts'],
  quiz:[...COMMON, 'time_limit_minutes', 'max_attempts', 'kept_score', 'auto_post_scores', 'questions'],
  discussion:[...COMMON, 'prompt', 'post_first', 'allow_edits', 'initial_points', 'replies_points', 'replies_required', 'replies_due_at'],
  course_event:['item_id', 'course_id', 'kind', 'title', 'description', 'rubric_id', 'starts_at', 'ends_at', 'location']
};
function itemPublished(ctx, data, p, actedBy) {
  c.unusedId(data, p.item_id);
  const course = c.course(data, p.course_id), kind = p.kind, v = (k, d = null) => p[k] === undefined ? d : p[k];
  const stray = Object.keys(p).filter(k => !KIND_FIELDS[kind].includes(k));
  if (stray.includes('group_id')) c.fail('unknown_group', 'A course event belongs to no assignment group.');
  if (stray.length) c.fail('invalid_event', 'Fields ' + stray.join(', ') + ' do not apply to a ' + kind.replace('_', ' ') + '.');
  if (kind !== 'course_event' && !course.assignment_groups.some(g => g.group_id === p.group_id)) c.fail('unknown_group', 'Group ' + (p.group_id || '(none)') + ' is not an assignment group of ' + course.code + '.');
  if (p.rubric_id !== undefined && !data.rubrics.some(r => r.rubric_id === p.rubric_id && r.course_id === course.course_id)) c.fail('not_found', 'Rubric ' + p.rubric_id + ' does not exist in ' + course.code + '.');
  const item = {item_id:p.item_id, course_id:course.course_id, kind, group_id:v('group_id'), title:p.title, description:v('description', ''), points:v('points'),
    late_exempt:v('late_exempt', false), accepts_extensions:v('accepts_extensions', kind !== 'course_event'), rubric_id:v('rubric_id'), published_at:ctx.virtual_now,
    available_from:v('available_from'), due_at:v('due_at'), available_until:v('available_until'), removed:false,
    assignment:null, quiz:null, discussion:null, course_event:null, history:[]};
  if (kind === 'assignment') {
    if (item.points === null) c.fail('invalid_event', 'An assignment needs points possible.');
    const types = v('submission_types', ['file_upload']);
    item.assignment = {submission_types:types, allowed_mime_types:v('allowed_mime_types', types.includes('file_upload') ? ['application/pdf'] : []), max_files:v('max_files', 1), max_attempts:v('max_attempts')};
  } else if (kind === 'quiz') {
    if (!p.questions) c.fail('invalid_event', 'A quiz needs questions.');
    if (item.points === null) item.points = c.round2(p.questions.reduce((s, q) => s + q.points, 0));
    item.quiz = {time_limit_minutes:v('time_limit_minutes'), max_attempts:v('max_attempts', 1), kept_score:v('kept_score', 'highest'), auto_post_scores:v('auto_post_scores', true), questions:p.questions};
  } else if (kind === 'discussion') {
    const replies = v('replies_points', 0), initial = v('initial_points', (item.points === null ? 0 : item.points) - replies);
    if (item.points === null) item.points = initial + replies;
    if (initial < 0 || Math.abs(initial + replies - item.points) > 1e-9) c.fail('invalid_event', 'Initial and replies points must add up to the topic points.');
    item.discussion = {prompt:v('prompt', item.description || item.title), post_first:v('post_first', false), allow_edits:v('allow_edits', true), initial_points:initial, replies_points:replies,
      replies_required:v('replies_required', 0), replies_due_at:v('replies_due_at')};
  } else {
    if (!p.starts_at || !p.ends_at) c.fail('invalid_event', 'A course event needs a start and an end.');
    if (c.parse(p.starts_at) >= c.parse(p.ends_at)) c.fail('invalid_dates', item.title + ' must end after it starts.');
    item.course_event = {starts_at:p.starts_at, ends_at:p.ends_at, location:v('location')};
  }
  checkDates(data, item);
  c.record(ctx, item, 'published', actedBy);
  data.items.push(item);
}
function itemDatesChanged(ctx, data, p, actedBy, event) {
  const item = c.item(data, p.item_id), keys = dates.FIELDS.filter(f => p[f] !== undefined);
  if (!keys.length && p.removed !== true) c.fail('invalid_dates', 'The change for ' + item.title + ' names no date.');
  if (keys.length && item.kind === 'course_event') c.fail('invalid_dates', item.title + ' is a course event; it has no due dates.');
  if (p.replies_due_at !== undefined && item.kind !== 'discussion') c.fail('invalid_dates', item.title + ' is not a discussion; it has no replies date.');
  const oldBase = dates.baseDates(item);
  for (const f of keys) {
    if (f === 'replies_due_at') item.discussion.replies_due_at = p[f];
    else item[f] = p[f];
  }
  if (keys.length) {
    checkDates(data, item, false);
    c.record(ctx, item, 'dates_changed', actedBy, keys.join(', '));
  }
  if (p.removed === true) {
    item.removed = true;
    c.record(ctx, item, 'removed', actedBy);
    return;
  }
  notifyClassWide(ctx, data, event, actedBy, item, oldBase);
}

// Override rules stored on the records: no override on a course event, at least one date, an extension override names an approved request.
function validate(ctx, data) {
  const nowMs = c.now(ctx);
  for (const o of data.overrides) {
    const it = data.items.find(x => x.item_id === o.item_id), what = 'Override ' + o.override_id;
    if (it.kind === 'course_event') c.fail('invalid_seed', what + ' is on a course event.');
    if (dates.FIELDS.every(f => o[f] === null)) c.fail('invalid_seed', what + ' names no date.');
    if (c.parse(o.set_at) > nowMs) c.fail('invalid_seed', what + ' is set after the clock.');
    const e = o.extension_id && data.extensions.find(x => x.extension_id === o.extension_id);
    if (e && (e.status !== 'approved' || e.item_id !== o.item_id)) c.fail('invalid_seed', what + ' names a request that was not approved for its item.');
  }
}

module.exports = {
  ops:{'courses.list':coursesList, 'courses.get':coursesGet, 'items.list':itemsList},
  events:{'override.set':overrideSet, 'item.published':itemPublished, 'item.dates_changed':itemDatesChanged},
  validate, ROUTE, plain, longDate, cmp, checkDates, replaceOverride, notifyPersonal, sameTime
};
