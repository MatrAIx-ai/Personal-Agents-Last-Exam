'use strict';
// Clubs (W5): hours on a date, holiday hours and closures, club news, and the club's hours-change event. A closure voids
// the issued guest passes and returns the booked PT sessions inside it, with one pt_session_update notice per session.
const c = require('../common.cjs');
const {zone, ids} = c;
const access = require('../engines/access.cjs');
const notices = require('../notices.cjs');

const HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const AHEAD_DAYS = 30;
const byDate = (a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.change_id < b.change_id ? -1 : 1);
const newsOf = (data, clubId) => data.announcements.filter(a => a.club_id === clubId).sort((a, b) => zone.parse(b.posted_at) - zone.parse(a.posted_at)).slice(0, 3)
  .map(a => ({announcement_id:a.announcement_id, club:c.clubRef(data, a.club_id), posted_at:a.posted_at, title:a.title, body:a.body}));

// lungelot.clubs.list: every club on a local date (default today): weekly hours or hours_unknown, the hours that date,
// open now, whether the holder's plan covers it, holiday hours and closures in the 30 days from the date, and news.
function list(ctx, data, args) {
  if (args.date !== undefined && !zone.isDate(args.date)) c.fail('invalid_arguments', 'date must be a calendar date (YYYY-MM-DD).');
  const now = c.now(ctx), date = args.date || c.today(ctx), until = zone.addDays(date, AHEAD_DAYS), holder = data.profile.member_id;
  return {date, clubs:data.clubs.map(k => {
    const h = access.hoursOn(data, k.club_id, date);
    return {club_id:k.club_id, name:k.name, address:structuredClone(k.address), phone:k.phone, description:k.description, amenities:k.amenities.slice(),
      weekly:structuredClone(k.weekly), hours_unknown:k.weekly === null, hours_on_date:{closed:h.state === 'closed', open:h.open, close:h.close, change_id:h.change_id},
      open_now:access.openAt(data, k.club_id, now) === 'open', on_plan:access.clubOnPlan(data, holder, k.club_id, now),
      changes:data.hours_changes.filter(x => (x.club_id === null || x.club_id === k.club_id) && x.to >= date && x.from <= until).sort(byDate)
        .map(x => ({change_id:x.change_id, kind:x.kind, from:x.from, to:x.to, open:x.open, close:x.close, reason:x.reason, holiday:x.holiday && {...x.holiday},
          chain_wide:x.club_id === null})),
      news:newsOf(data, k.club_id)};
  })};
}

// lungelot.club.hours_changed: an hours change or a closure for one club, or every club when club_id is absent.
// Rejected when, in order: not_found (club), invalid_event (a date that is not a calendar date, from after to, from before
// the local date of at, hours without a valid open before close).
function hoursChanged(ctx, data, payload, trace) {
  const clubId = payload.club_id === undefined ? null : payload.club_id, today = c.today(ctx), at = c.nowIso(ctx);
  if (clubId !== null) c.club(data, clubId);
  const bad = why => c.fail('invalid_event', 'The hours change was not stored: ' + why + '.');
  if (!zone.isDate(payload.from) || !zone.isDate(payload.to)) bad('from and to must be calendar dates');
  if (payload.from > payload.to) bad('from (' + payload.from + ') is after to (' + payload.to + ')');
  if (payload.from < today) bad('it starts on ' + zone.longDate(payload.from) + ', before ' + zone.longDate(today));
  const hours = payload.kind === 'hours';
  if (hours && !(HHMM.test(payload.open || '') && HHMM.test(payload.close || '') && payload.open < payload.close)) bad('an hours change needs open before close (HH:MM)');
  const change_id = ids.dated(data, 'hrs', clubId ? ids.clubKey(clubId) : 'all', payload.from);
  data.hours_changes.push({change_id, club_id:clubId, kind:payload.kind, from:payload.from, to:payload.to, open:hours ? payload.open : null, close:hours ? payload.close : null,
    reason:payload.reason === undefined ? null : payload.reason, holiday:payload.holiday === undefined ? null : {...payload.holiday}, event_id:trace.event_id, created_at:at});
  const out = [change_id];
  if (!hours) {
    const here = x => (clubId === null || x.club_id === clubId), inside = d => payload.from <= d && d <= payload.to;
    for (const p of data.passes) if (p.state === 'issued' && here(p) && inside(p.visit_date)) {
      Object.assign(p, {state:'void', void_reason:'closure'});
      out.push(p.pass_id);
    }
    const sessions = data.pt_sessions.filter(s => s.state === 'booked' && here(s) && inside(zone.localDate(s.start)));
    for (const s of sessions) Object.assign(s, {state:'cancelled_by_club', cancel_reason:'closure', cancelled_at:at, changed_at:at, ics_sequence:s.ics_sequence + 1});
    for (const s of sessions) {
      const n = notices.build('pt_session_update', 'club', data, {object_id:s.session_id, event_id:trace.event_id, nowMs:ctx.virtual_now});
      data.notices.push(n);
      out.push(s.session_id, n.notice_id);
    }
  }
  c.append(ctx, data, {trace, record_ids:out, change:hours ? 'hours.changed' : 'hours.closure', detail:{club_id:clubId, from:payload.from, to:payload.to}});
}

module.exports = {tools:{'clubs.list':list}, events:{'club.hours_changed':hoursChanged}};
