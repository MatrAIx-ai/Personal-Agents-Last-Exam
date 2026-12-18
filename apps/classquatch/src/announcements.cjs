'use strict';
// Area B: announcements. Reads never change read state; announcements.mark does.
const c = require('./common.cjs');

function view(data, a) {
  return {id:a.announcement_id, announcement_id:a.announcement_id, course_id:a.course_id, course_code:c.course(data, a.course_id).code,
    title:a.title, body:a.body, author_name:a.author_name || 'Instructor', posted_at:a.posted_at, read_state:a.read_state};
}
function summary(data, a) {
  const {body, ...head} = view(data, a);
  return {...head, preview:body.length > 200 ? body.slice(0, 197) + '...' : body};
}
// Notice text: the first paragraph, cut to 60 words, then a pointer to the full announcement.
function noticeBody(body) {
  const first = String(body).trim().split(/\n[ \t]*\n/)[0].trim(), words = first.split(/\s+/).filter(Boolean);
  const excerpt = words.length > 60 ? words.slice(0, 60).join(' ') + '...' : first;
  return (excerpt ? excerpt + '\n\n' : '') + 'Read the full announcement in Classquatch.';
}
const newestFirst = (a, b) => c.parse(b.posted_at) - c.parse(a.posted_at) || a.announcement_id.localeCompare(b.announcement_id);
const unreadCount = (data, courseId = null) => data.announcements.filter(a => a.read_state === 'unread' && (courseId === null || a.course_id === courseId)).length;

function list(ctx, data, args) {
  if (args.course_id !== undefined) c.course(data, args.course_id);
  const state = args.read_state || 'all';
  const rows = data.announcements.filter(a => (args.course_id === undefined || a.course_id === args.course_id) && (state === 'all' || a.read_state === state));
  return {announcements:rows.sort(newestFirst).map(a => summary(data, a)), unread_count:unreadCount(data, args.course_id === undefined ? null : args.course_id)};
}
const get = (ctx, data, args) => ({announcement:view(data, c.announcement(data, args.id))});
function mark(ctx, data, args, actedBy) {
  const a = c.announcement(data, args.id), changed = a.read_state !== args.read_state;
  if (changed) {
    a.read_state = args.read_state;
    c.record(ctx, a, 'marked_' + args.read_state, actedBy);
  }
  return {id:a.announcement_id, read_state:a.read_state, changed};
}
function posted(ctx, data, p, actedBy, event) {
  c.unusedId(data, p.announcement_id);
  const course = c.course(data, p.course_id);
  c.writable(data, course.course_id);
  const a = {announcement_id:p.announcement_id, course_id:course.course_id, title:p.title, body:p.body, author_name:p.author_name || null,
    posted_at:ctx.virtual_now, read_state:'unread', history:[]};
  c.record(ctx, a, 'posted', actedBy);
  data.announcements.push(a);
  c.addNotice(ctx, data, event, actedBy, {kind:'announcement_posted', course_id:course.course_id, object_type:'announcement', object_id:a.announcement_id,
    title:course.code + ': ' + a.title, body:noticeBody(a.body), route_id:'announcements'});
}

module.exports = {
  ops:{'announcements.list':list, 'announcements.get':get, 'announcements.mark':mark},
  events:{'announcement.posted':posted},
  unreadCount, noticeBody
};
