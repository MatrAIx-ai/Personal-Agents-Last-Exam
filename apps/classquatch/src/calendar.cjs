'use strict';
// Area D: calendar list, .ics export and to-do.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');

const MAX_RANGE_DAYS = 120, MAX_ICS = 2000, CRLF = '\r\n';
const GROUP_PATTERN = /^due-[0-9]{8}T[0-9]{4}Z$/;
const D = () => areas.area('courses');

// ---- calendar.list -------------------------------------------------------------------
function entriesFor(data, item, from, to) {
  const course = c.course(data, item.course_id), d = dates.effectiveDates(data, item), out = [];
  const head = {item_id:item.item_id, course_id:item.course_id, course_code:course.code, kind:item.kind, title:item.title};
  const point = (type, at, baseAt) => {
    if (at === null || c.parse(at) < from || c.parse(at) > to) return;
    out.push({entry_type:type, ...head, start:at, end:null, group_id:dates.groupId(c.parse(at)), base_at:baseAt, overridden:!D().sameTime(at, baseAt), location:null});
  };
  const span = (type, start, end, baseAt, overridden, location) => {
    if (start === null || c.parse(start) > to || c.parse(end === null ? start : end) < from) return;
    out.push({entry_type:type, ...head, start, end, group_id:null, base_at:baseAt, overridden, location});
  };
  if (item.kind === 'course_event') span('course_event', item.course_event.starts_at, item.course_event.ends_at, item.course_event.starts_at, false, item.course_event.location);
  else if (item.kind === 'discussion') {
    point('initial_post', d.due_at, d.base.due_at);
    if (item.discussion.replies_required > 0) point('replies', d.replies_due_at, d.base.replies_due_at);
  } else {
    point('due', d.due_at, d.base.due_at);
    if (item.kind === 'quiz') span('quiz_window', d.available_from, d.available_until, d.base.available_from,
      !D().sameTime(d.available_from, d.base.available_from) || !D().sameTime(d.available_until, d.base.available_until), null);
  }
  return out;
}
const groupView = g => ({id:g.group_id, group_id:g.group_id, due_at:g.due_at, sequence:g.sequence, group_status:g.status, entries:c.copy(g.entries)});
function list(ctx, data, args) {
  const from = c.parse(args.from), to = c.parse(args.to);
  if (!(to > from) || to - from > MAX_RANGE_DAYS * c.DAY) c.fail('invalid_range', 'The range must run forward and span at most ' + MAX_RANGE_DAYS + ' days; ' + args.from + ' to ' + args.to + ' does not.');
  if (args.course_id !== undefined) c.course(data, args.course_id);
  const mine = it => args.course_id === undefined || it.course_id === args.course_id;
  const entries = data.items.filter(it => !it.removed && mine(it)).flatMap(it => entriesFor(data, it, from, to));
  const cmp = D().cmp;
  entries.sort((a, b) => c.parse(a.start) - c.parse(b.start) || cmp(a.course_code, b.course_code) || cmp(a.title, b.title) || cmp(a.entry_type, b.entry_type));
  const inCourse = g => args.course_id === undefined || g.entries.some(e => (data.items.find(x => x.item_id === e.item_id) || {}).course_id === args.course_id);
  const groups = data.deadline_groups.filter(g => c.parse(g.due_at) >= from && c.parse(g.due_at) <= to && inCourse(g)).map(groupView);
  return {from:args.from, to:args.to, entries, groups};
}

// ---- calendar.ics ----------------------------------------------------------------------
const stamp = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
const esc = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// RFC 5545 folding: lines over 75 octets continue on lines starting with one space.
function fold(line) {
  if (Buffer.byteLength(line) <= 75) return line;
  const parts = [];
  let cur = '', limit = 75;
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > limit) {parts.push(cur); cur = ''; limit = 74;}
    cur += ch;
  }
  parts.push(cur);
  return parts.join(CRLF + ' ');
}
function calendarText(ev) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Classquatch//Courses 1.0//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:' + ev.uid, 'DTSTAMP:' + stamp(ev.stamp), 'DTSTART:' + stamp(ev.start), 'DTEND:' + stamp(ev.end), 'SUMMARY:' + ev.summary,
    'LOCATION:' + ev.location, 'SEQUENCE:' + ev.sequence, 'STATUS:' + ev.status, 'END:VEVENT', 'END:VCALENDAR'];
  return lines.map(fold).join(CRLF) + CRLF;
}
// SUMMARY lists every label; when the text would pass 2,000 characters the tail reads "and N more".
function groupText(data, g, stampMs) {
  const due = c.parse(g.due_at), labels = g.entries.map(e => esc(e.label));
  const head = 'Due ' + D().plain(dates.timeOfDay(data, due)) + ': ';
  const ev = {uid:g.group_id + '@classquatch.example', stamp:stampMs, start:due - 60000, end:due, location:'Classquatch', sequence:g.sequence,
    status:g.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'};
  if (!labels.length) return calendarText({...ev, summary:head + 'no deadlines (cancelled)'});
  for (let k = labels.length; k >= 1; k--) {
    const text = calendarText({...ev, summary:head + labels.slice(0, k).join('\\, ') + (k < labels.length ? ' and ' + (labels.length - k) + ' more' : '')});
    if (text.length <= MAX_ICS) return text;
  }
  return calendarText({...ev, summary:head + labels.length + ' deadlines'});
}
function ics(ctx, data, args) {
  const stampMs = Math.floor(c.now(ctx) / 1000) * 1000;
  let kind, sequence, text;
  if (GROUP_PATTERN.test(args.id)) {
    const g = data.deadline_groups.find(x => x.group_id === args.id);
    if (!g) c.fail('not_found', 'Deadline group ' + args.id + ' does not exist in this account.');
    kind = 'deadline_group'; sequence = g.sequence; text = groupText(data, g, stampMs);
  } else {
    const item = c.item(data, args.id, 'course_event'), course = c.course(data, item.course_id), e = item.course_event;
    kind = 'course_event'; sequence = 0;
    text = calendarText({uid:item.item_id + '@classquatch.example', stamp:stampMs, start:c.parse(e.starts_at), end:c.parse(e.ends_at),
      summary:esc(course.code + ' ' + item.title), location:esc(e.location || 'Classquatch'), sequence:0, status:'CONFIRMED'});
  }
  const bytes = Buffer.from(text);
  return {id:args.id, export_kind:kind, sequence, text,
    file:{filename:args.id + '.ics', mime_type:'text/calendar', base64:bytes.toString('base64'), sha256:c.sha256(bytes)}};
}

// ---- todo.list ---------------------------------------------------------------------------
function todo(ctx, data, args) {
  const days = args.days === undefined ? 7 : args.days;
  if (!Number.isInteger(days) || days < 1 || days > 30) c.fail('invalid_range', 'The to-do looks 1 to 30 days ahead; ' + days + ' is outside that range.');
  const now = c.now(ctx), end = now + days * c.DAY, rows = [];
  for (const item of data.items) {
    if (item.removed || item.kind === 'course_event' || c.course(data, item.course_id).status === 'concluded') continue;
    const status = areas.itemStatus(ctx, data, item).item_status, d = dates.effectiveDates(data, item);
    if (status === 'excused' || status === 'graded' || dates.availability(d, now) === 'locked') continue;
    const checks = item.kind === 'discussion'
      ? [['initial_post', d.due_at, areas.workState(ctx, data, item).submitted, item.discussion.initial_points],
        ...(item.discussion.replies_required > 0 ? [['replies', d.replies_due_at, areas.area('discussions').countedReplies(data, item) >= item.discussion.replies_required, item.discussion.replies_points]] : [])]
      : [['due', d.due_at, status === 'submitted', item.points]];
    const code = c.course(data, item.course_id).code;
    for (const [checkpoint, at, done, points] of checks) {
      if (done || at === null || c.parse(at) > end) continue;
      const overdue = c.parse(at) < now;
      rows.push({item_id:item.item_id, course_id:item.course_id, course_code:code, kind:item.kind, title:item.title, checkpoint, due_at:at,
        reason:overdue ? 'overdue_open' : 'due_soon', late:overdue, points});
    }
  }
  const cmp = D().cmp;
  rows.sort((a, b) => c.parse(a.due_at) - c.parse(b.due_at) || cmp(a.course_code, b.course_code) || cmp(a.title, b.title) || cmp(a.checkpoint, b.checkpoint));
  return {from:ctx.virtual_now, to:c.iso(end), items:rows, unread_announcements:areas.area('announcements').unreadCount(data)};
}

module.exports = {
  ops:{'calendar.list':list, 'calendar.ics':ics, 'todo.list':todo},
  events:{}
};
