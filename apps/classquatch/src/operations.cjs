'use strict';
// Agent-facing operations. Core has already checked policy, arguments, expected_version and request_id
// (a repeated request_id returns the stored receipt before this runs).
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');
const TOOLS = new Map(require('../tools.json').map(t => [t.name, t]));

// Operation -> owning area module; the module's ops[operation] is the handler.
const OPS = {
  'account.get':'account', 'notices.list':'account',
  'courses.list':'courses', 'courses.get':'courses', 'items.list':'courses',
  'calendar.list':'calendar', 'calendar.ics':'calendar', 'todo.list':'calendar',
  'extensions.list':'extensions', 'extensions.create':'extensions', 'extensions.withdraw':'extensions',
  'quizzes.get':'quizzes', 'quizzes.attempts.get':'quizzes', 'quizzes.attempts.start':'quizzes', 'quizzes.attempts.answer':'quizzes', 'quizzes.attempts.submit':'quizzes',
  'discussions.get':'discussions', 'discussions.post':'discussions', 'discussions.edit':'discussions', 'discussions.delete':'discussions',
  'announcements.list':'announcements', 'announcements.get':'announcements', 'announcements.mark':'announcements',
  'assignments.get':'assignments', 'submissions.get':'assignments', 'submissions.file':'assignments', 'submissions.create':'assignments',
  'grades.get':'grades', 'grades.what_if':'grades'
};
function handler(name) {
  const op = name.startsWith(c.PREFIX) ? name.slice(c.PREFIX.length) : null;
  const fn = op && OPS[op] && areas.area(OPS[op]).ops[op];
  if (!fn || !TOOLS.has(name)) c.fail('unknown_tool', 'Unknown business operation.');
  return fn;
}
// Reads compute views from stored fields and the clock and return as_of. Writes record acted_by
// {kind:'agent', request_id}, are refused on a concluded course, first store due transitions,
// and leave the deadline groups re-derived.
function handleTool(ctx, data, name, args) {
  const fn = handler(name);
  if (TOOLS.get(name).read_only) return {data, result:{as_of:c.asOf(ctx), ...fn(ctx, data, args, null)}};
  const actedBy = c.agentActor(args.request_id);
  c.writable(data, c.courseOf(data, args.id));
  areas.settle(ctx, data);
  const result = fn(ctx, data, args, actedBy);
  dates.syncGroups(ctx, data, actedBy);
  return {data, result};
}
module.exports = {handleTool, OPS};
