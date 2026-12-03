'use strict';
// Events Infra applies through env.apply_event, in non-decreasing `at` order. Core sets ctx.virtual_now to the
// event's `at`; a rejected event changes neither data nor the clock.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

// Event -> owning area module; the module's events[operation] is the handler (student.acted dispatches by kind).
const EVENTS = {
  'override.set':'courses', 'item.published':'courses', 'item.dates_changed':'courses',
  'extension.decided':'extensions',
  'accommodation.set':'quizzes',
  'discussion.classmate_posted':'discussions',
  'announcement.posted':'announcements',
  'grade.set':'grades', 'grades.posted':'grades', 'feedback.posted':'grades', 'course.concluded':'grades',
  'student.acted':null
};
const STUDENT_ACTED = {quiz_attempt:['quizzes', 'quiz_id'], discussion_post:['discussions', 'topic_id'], submission:['assignments', 'item_id']};
// The payload field naming the course an event changes; a concluded course refuses every course-scoped event
// (course_concluded) except course.concluded itself, which answers already_concluded.
const TARGET = {'override.set':['item_id'], 'item.published':['course_id'], 'item.dates_changed':['item_id'], 'extension.decided':['extension_id'],
  'accommodation.set':['course_id'], 'discussion.classmate_posted':['topic_id'], 'announcement.posted':['course_id'], 'grade.set':['item_id'],
  'grades.posted':['item_id'], 'feedback.posted':['submission_id', 'attempt_id', 'topic_id']};
// Events that can move her effective dates for one item; a quiz grade is then re-stored by rule (quizzes.restoreAfterDates).
const DATE_EVENTS = ['override.set', 'item.dates_changed'];
function actor(op, payload) {
  if (op === 'student.acted') return 'student';
  if (op === 'accommodation.set') return payload.set_by;
  if (op === 'discussion.classmate_posted') return payload.author_role === 'instructor' ? 'instructor' : 'classmate';
  return 'instructor';
}
function applyEvent(ctx, data, event) {
  const op = event.operation.startsWith(c.PREFIX) ? event.operation.slice(c.PREFIX.length) : null;
  if (!op || !Object.hasOwn(EVENTS, op)) c.fail('invalid_event', 'Unsupported operation.');
  const p = event.payload, actedBy = c.eventActor(event, actor(op, p));
  areas.settle(ctx, data);
  if (op === 'student.acted') {
    const [owner, key] = STUDENT_ACTED[p.kind];
    c.writable(data, c.courseOf(data, p[key]));
    areas.area(owner).studentActed(ctx, data, p, actedBy, event);
  } else {
    const key = (TARGET[op] || []).find(k => p[k] !== undefined);
    if (key) c.writable(data, c.courseOf(data, p[key]));
    areas.area(EVENTS[op]).events[op](ctx, data, p, actedBy, event);
    const moved = op === 'extension.decided' ? (data.extensions.find(e => e.extension_id === p.extension_id) || {}).item_id : DATE_EVENTS.includes(op) ? p.item_id : null;
    if (moved) areas.area('quizzes').restoreAfterDates(ctx, data, moved);
  }
  dates.syncGroups(ctx, data, actedBy);
  c.log(ctx, c.PREFIX + 'event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, EVENTS};
