'use strict';
// Area registry and cross-area hooks. Area modules load lazily so they may require this file at top level;
// cross-area calls go through area(name) inside function bodies, never top-level requires of another area.
const c = require('./common.cjs');
const dates = require('./dates.cjs');

const NAMES = ['account', 'courses', 'calendar', 'extensions', 'quizzes', 'discussions', 'announcements', 'assignments', 'grades'];
let cache = null;
function modules() {
  if (!cache) cache = Object.fromEntries(NAMES.map(n => [n, require('./' + n + '.cjs')]));
  return cache;
}
const area = name => modules()[name];
const list = () => NAMES.map(area);
const AREAS = {[Symbol.iterator]: function* () {yield* list();}};

// Transitions due at the current time (for example an attempt auto-submitted at its end), stored by
// every write and event before its own change. Reads compute the same facts without storing them.
function settle(ctx, data) {
  for (const m of list()) if (typeof m.settle === 'function') m.settle(ctx, data);
}

// Work facts for one item come from the area owning its kind; until that area implements
// workState the item reads as not submitted.
const KIND_OWNER = {assignment:'assignments', quiz:'quizzes', discussion:'discussions'};
const NO_WORK = Object.freeze({submitted:false, submitted_at:null, late:false, days_late:0});
function workState(ctx, data, item) {
  const owner = KIND_OWNER[item.kind] && area(KIND_OWNER[item.kind]);
  return owner && typeof owner.workState === 'function' ? owner.workState(ctx, data, item) : {...NO_WORK};
}
// excused > graded (posted) > submitted > missing (past her effective due date, nothing submitted) > not_submitted.
function itemStatus(ctx, data, item) {
  if (item.kind === 'course_event') return {item_status:'not_applicable', late:false};
  const work = workState(ctx, data, item), owner = item.kind === 'quiz' ? area('quizzes') : null, g = owner && typeof owner.gradeAt === 'function' ? owner.gradeAt(ctx, data, item) : c.grade(data, item.item_id), due = dates.effectiveDates(data, item).due_at;
  let status = 'not_submitted';
  if (g && g.excused) status = 'excused';
  else if (g && g.posted && g.score !== null) status = 'graded';
  else if (work.submitted) status = 'submitted';
  else if (due !== null && c.now(ctx) > c.parse(due)) status = 'missing';
  return {item_status:status, late:work.late};
}
// Whether she may request an extension on this item: the course accepts requests, its kind is eligible and the item allows it.
function extensionsAccepted(data, item) {
  const rules = c.course(data, item.course_id).syllabus.extension_rules;
  return rules.accepts_requests && rules.eligible_kinds.includes(item.kind) && item.accepts_extensions;
}
// Summary every item view starts from (ITEM_SUMMARY in scripts/contracts.cjs).
function itemSummary(ctx, data, item) {
  const course = c.course(data, item.course_id), d = dates.effectiveDates(data, item), s = itemStatus(ctx, data, item);
  return {id:item.item_id, item_id:item.item_id, course_id:item.course_id, course_code:course.code, kind:item.kind, title:item.title, group_id:item.group_id,
    points:item.points, base_dates:d.base, dates:dates.viewDates(d), override_source:d.source, availability:dates.availability(d, c.now(ctx)),
    item_status:s.item_status, late:s.late, extensions_accepted:extensionsAccepted(data, item)};
}

module.exports = {AREAS, area, list, settle, workState, itemStatus, extensionsAccepted, itemSummary};
