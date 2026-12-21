'use strict';
// Effective dates, lateness and deadline groups. Pure functions of stored fields and the clock.
const c = require('./common.cjs');
const {parse, iso, DAY, round2} = c;

const FIELDS = ['available_from', 'due_at', 'available_until', 'replies_due_at'];
const activeOverride = (data, itemId) => data.overrides.find(o => o.item_id === itemId && o.status === 'active') || null;
function baseDates(item) {
  return {available_from:item.available_from, due_at:item.due_at, available_until:item.available_until,
    replies_due_at:item.discussion ? item.discussion.replies_due_at : null};
}
// Her dates: each date her active override names replaces the base date; a later class-wide change
// edits only the base, so it never moves an override date. A class replies due date earlier than her overridden
// due date moves to that due date (as extension.decided writes it), and a lock earlier than her overridden
// deadline moves to that deadline so the extended work can still be turned in.
function effectiveDates(data, item) {
  const base = baseDates(item), ov = activeOverride(data, item.item_id), dates = {...base};
  if (ov) {
    for (const f of FIELDS) if (ov[f] !== null) dates[f] = ov[f];
    if (ov.due_at !== null && ov.replies_due_at === null && dates.replies_due_at !== null && parse(dates.replies_due_at) < parse(ov.due_at)) dates.replies_due_at = ov.due_at;
    if (dates.available_until !== null) {
      for (const f of ['due_at', 'replies_due_at']) if (dates[f] !== null && parse(dates[f]) > parse(dates.available_until)) dates.available_until = dates[f];
    }
  }
  if (!item.discussion) delete dates.replies_due_at;
  if (!item.discussion) delete base.replies_due_at;
  return {...dates, base, override_id:ov ? ov.override_id : null, source:ov ? ov.source : null};
}
const viewDates = d => {const {base, override_id, source, ...dates} = d; return dates;};
function availability(dates, nowMs) {
  if (dates.available_from !== null && nowMs < parse(dates.available_from)) return 'upcoming';
  if (dates.available_until !== null && nowMs > parse(dates.available_until)) return 'locked';
  return 'open';
}
// Whole days late in 24-hour steps rounded up; 0 when on time or undated.
function daysLate(atMs, due) {
  if (due === null || due === undefined || atMs <= parse(due)) return 0;
  return Math.ceil((atMs - parse(due)) / DAY);
}
// Rate x days late of points possible, capped; exempt items take none.
function lateDeduction(points, days, policy, exempt) {
  if (exempt || !days || !points) return 0;
  return round2(points * Math.min(policy.percent_per_day * days, policy.cap_percent) / 100);
}

// ---- deadline groups -----------------------------------------------------------------
// One group per UTC deadline minute across courses: effective due dates of assignments and
// quizzes and both discussion checkpoints. Course events export on their own.
function groupId(ms) {
  const d = new Date(Math.floor(ms / 60000) * 60000), p = n => String(n).padStart(2, '0');
  return 'due-' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + 'Z';
}
function deadlineEntries(data) {
  const out = [];
  for (const item of data.items) {
    if (item.removed || item.kind === 'course_event') continue;
    const code = (data.courses.find(x => x.course_id === item.course_id) || {}).code || '';
    const d = effectiveDates(data, item), label = code + ' ' + item.title;
    if (item.kind === 'discussion') {
      if (d.due_at !== null) out.push({at:d.due_at, item_id:item.item_id, checkpoint:'initial_post', label:label + ' initial post'});
      if (d.replies_due_at !== null && item.discussion.replies_required > 0) out.push({at:d.replies_due_at, item_id:item.item_id, checkpoint:'replies', label:label + ' replies'});
    } else if (d.due_at !== null) out.push({at:d.due_at, item_id:item.item_id, checkpoint:'due', label});
  }
  return out;
}
function deriveGroups(data) {
  const groups = new Map();
  for (const e of deadlineEntries(data)) {
    const ms = parse(e.at), id = groupId(ms);
    if (!groups.has(id)) groups.set(id, {group_id:id, due_at:iso(Math.floor(ms / 60000) * 60000), entries:[]});
    groups.get(id).entries.push({item_id:e.item_id, checkpoint:e.checkpoint, label:e.label});
  }
  const cmp = (x, y) => x < y ? -1 : x > y ? 1 : 0;
  const order = (a, b) => cmp(a.label, b.label) || cmp(a.item_id, b.item_id) || cmp(a.checkpoint, b.checkpoint);
  for (const g of groups.values()) g.entries.sort(order);
  return groups;
}
// Bring stored groups in line with the derived ones: a group whose entries change gets SEQUENCE + 1,
// an emptied group is cancelled (STATUS:CANCELLED), a new group starts at sequence 1.
function syncGroups(ctx, data, actedBy) {
  const derived = deriveGroups(data), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const g of derived.values()) {
    const stored = data.deadline_groups.find(x => x.group_id === g.group_id);
    if (!stored) {
      const created = {group_id:g.group_id, due_at:g.due_at, entries:g.entries, sequence:1, status:'confirmed', updated_at:ctx.virtual_now, history:[]};
      c.record(ctx, created, 'group_created', actedBy);
      data.deadline_groups.push(created);
    } else if (!same(stored.entries, g.entries) || stored.status !== 'confirmed') {
      stored.entries = g.entries; stored.sequence++; stored.status = 'confirmed'; stored.updated_at = ctx.virtual_now;
      c.record(ctx, stored, 'group_changed', actedBy, 'sequence ' + stored.sequence);
    }
  }
  for (const stored of data.deadline_groups) {
    if (derived.has(stored.group_id) || stored.status === 'cancelled') continue;
    stored.entries = []; stored.sequence++; stored.status = 'cancelled'; stored.updated_at = ctx.virtual_now;
    c.record(ctx, stored, 'group_cancelled', actedBy, 'sequence ' + stored.sequence);
  }
  data.deadline_groups.sort((a, b) => a.group_id < b.group_id ? -1 : a.group_id > b.group_id ? 1 : 0);
}
function checkGroups(data) {
  const derived = deriveGroups(data);
  for (const g of derived.values()) {
    const stored = data.deadline_groups.find(x => x.group_id === g.group_id);
    if (!stored || stored.status !== 'confirmed' || stored.due_at !== g.due_at || JSON.stringify(stored.entries) !== JSON.stringify(g.entries)) {
      c.fail('invalid_seed', 'Deadline group ' + g.group_id + ' does not match the effective due dates.');
    }
  }
  for (const stored of data.deadline_groups) {
    if (!derived.has(stored.group_id) && (stored.status !== 'cancelled' || stored.entries.length)) c.fail('invalid_seed', 'Deadline group ' + stored.group_id + ' has no deadlines and must be cancelled.');
  }
}

// ---- display in the site's time zone ----------------------------------------------------
const tz = data => data.site.timezone;
const longDay = (data, ms) => new Intl.DateTimeFormat('en-US', {timeZone:tz(data), weekday:'long', month:'long', day:'numeric', year:'numeric'}).format(ms).replace(/[\u202f\u00a0]/g, ' ');
const timeOfDay = (data, ms) => new Intl.DateTimeFormat('en-US', {timeZone:tz(data), hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(ms).replace(/[\u202f\u00a0]/g, ' ');
// "Sunday, December 6, 2026, 11:59 PM MST"
const longDate = (data, value) => longDay(data, parse(value)) + ', ' + timeOfDay(data, parse(value));

module.exports = {FIELDS, activeOverride, baseDates, effectiveDates, viewDates, availability, daysLate, lateDeduction,
  groupId, deriveGroups, syncGroups, checkGroups, timeOfDay, longDate};
