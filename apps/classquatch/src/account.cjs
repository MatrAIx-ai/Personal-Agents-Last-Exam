'use strict';
// Area D: account.get and notices.list.
const c = require('./common.cjs');
const areas = require('./areas.cjs');

// The term whose dates (first day of classes to grades due) contain today in the site's time zone; the latest such term wins.
function currentTerm(data, nowMs) {
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:data.site.timezone, year:'numeric', month:'2-digit', day:'2-digit'}).format(nowMs);
  const open = data.terms.filter(t => t.starts_on <= today && today <= t.grades_due_on).sort((a, b) => a.starts_on < b.starts_on ? 1 : -1);
  return open.length ? open[0].term_id : null;
}
function get(ctx, data) {
  return {account:{account_id:data.account_id, student:c.copy(data.student), site:c.copy(data.site), terms:c.copy(data.terms), current_term_id:currentTerm(data, c.now(ctx)),
    course_ids:data.courses.map(x => x.course_id), unread_announcements:areas.area('announcements').unreadCount(data)}};
}

const noticeView = n => ({id:n.notice_id, notice_id:n.notice_id, kind:n.kind, event_id:n.event_id, created_at:n.created_at, course_id:n.course_id,
  object_type:n.object_type, object_id:n.object_id, title:n.title, body:n.body, route_id:n.route_id});
function notices(ctx, data, args) {
  if (args.course_id !== undefined) c.course(data, args.course_id);
  const since = args.since === undefined ? -Infinity : c.parse(args.since);
  const rows = data.notices.filter(n => (args.kind === undefined || n.kind === args.kind) && (args.course_id === undefined || n.course_id === args.course_id) && c.parse(n.created_at) >= since);
  rows.sort((a, b) => c.parse(b.created_at) - c.parse(a.created_at) || (a.notice_id < b.notice_id ? -1 : a.notice_id > b.notice_id ? 1 : 0));
  return {notices:rows.map(noticeView)};
}

// Notices and deadline-group updates are activity: neither may be dated after the clock.
function validate(ctx, data) {
  const nowMs = c.now(ctx);
  for (const n of data.notices) if (c.parse(n.created_at) > nowMs) c.fail('invalid_seed', 'Notice ' + n.notice_id + ' is created after the clock.');
  for (const g of data.deadline_groups) if (c.parse(g.updated_at) > nowMs) c.fail('invalid_seed', 'Deadline group ' + g.group_id + ' is updated after the clock.');
}

module.exports = {
  ops:{'account.get':get, 'notices.list':notices},
  events:{},
  validate
};
