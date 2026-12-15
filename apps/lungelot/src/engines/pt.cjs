'use strict';
// Personal training: derived slots, booking and cancelling checks, package counts. Hours are
// real elapsed time (the 24-hour and 2-hour limits), dates are local.
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');
const access = require('./access.cjs');

const ms = value => zone.parse(value);
const P = data => calendar.terms(data).pt;
const USED = ['completed', 'late_cancelled'];
// used = completed or late-cancelled sessions; available = size - used - booked.
function counts(data, packageId) {
  const pkg = data.pt_packages.find(p => p.package_id === packageId);
  if (!pkg) fail('not_found', 'There is no PT package ' + packageId + '.');
  let used = 0, booked = 0;
  for (const s of data.pt_sessions) if (s.package_id === packageId) { if (USED.includes(s.state)) used++; else if (s.state === 'booked') booked++; }
  return {used, booked, available:pkg.size - used - booked};
}
// A package covers sessions starting before 00:00 of expires_on + 1.
const validAt = (pkg, startMs) => ms(startMs) < zone.startOfDay(zone.addDays(pkg.expires_on, 1));
const when = startMs => zone.weekdayDate(startMs) + ' at ' + zone.clock(startMs);
const usable = data => data.pt_packages.filter(p => p.state === 'active' && counts(data, p.package_id).available > 0);
function trainerOf(data, trainerId) {
  const t = data.trainers.find(x => x.trainer_id === trainerId);
  if (!t) fail('not_found', 'There is no trainer ' + trainerId + '.');
  return t;
}
// The slot named by a slot ID, if the trainer offers that weekday and time on or before the schedule horizon.
function slotOf(data, slotId) {
  const s = ids.parseSlot(slotId), t = s && data.trainers.find(x => x.trainer_id === s.trainer_id);
  if (!s || !t || s.date > data.schedule_horizon) return null;
  const wd = zone.weekday(s.date);
  if (!t.weekly.some(w => w.weekday === wd && w.times.includes(s.time))) return null;
  const start = zone.atLocal(s.date, s.time);
  return {slot_id:slotId, trainer:t, date:s.date, time:s.time, start, end:start + P(data).session_minutes * zone.MINUTE};
}
const taken = (data, slot) => slot.trainer.blocked.some(b => b.date === slot.date && (b.time === null || b.time === slot.time)) ||
  data.pt_sessions.some(s => s.trainer_id === slot.trainer.trainer_id && s.state !== 'cancelled' && !s.state.startsWith('cancelled_') && ms(s.start) === slot.start) ||
  access.openAt(data, slot.trainer.club_id, slot.start) === 'closed';
// The first failing book check for a slot at now (after not_found and not_in_good_standing), or the chosen package.
function slotCheck(data, slot, nowMs, packageId = null) {
  const now = ms(nowMs), p = P(data);
  if (!membership.inEffect(data, slot.date) || membership.coveringFreeze(data, slot.date)) return {code:'membership_inactive_on_date',
    message:'The membership is not in effect or is frozen on ' + zone.longDate(slot.date) + '; no session can be booked that day.'};
  if (slot.start < now + p.book_min_hours * zone.HOUR || slot.start > now + p.book_max_days * zone.DAY) return {code:'booking_window',
    message:'Sessions can be booked from ' + p.book_min_hours + ' hours to ' + p.book_max_days + ' days ahead; ' + when(slot.start) + ' is outside that window.'};
  if (taken(data, slot)) return {code:'slot_unavailable', message:'The slot on ' + when(slot.start) + ' with ' + slot.trainer.name + ' is not available.'};
  const clash = data.pt_sessions.find(s => s.state === 'booked' && ms(s.start) < slot.end && slot.start < ms(s.end));
  if (clash) return {code:'session_conflict', message:'Session ' + clash.session_id + ' on ' + when(ms(clash.start)) + ' overlaps that time.'};
  const pkgs = packageId ? data.pt_packages.filter(x => x.package_id === packageId && x.state === 'active' && counts(data, x.package_id).available > 0) : usable(data);
  if (!pkgs.length) return {code:'no_sessions_left', message:packageId ? 'Package ' + packageId + ' has no sessions left.' : 'No active PT package has sessions left.'};
  const valid = pkgs.filter(x => validAt(x, slot.start)).sort((a, b) => (a.expires_on < b.expires_on ? -1 : a.expires_on > b.expires_on ? 1 : 0));
  if (!valid.length) return {code:'package_expires_before_session', message:'The sessions left expire before ' + zone.longDate(slot.date) + ' (' +
    pkgs.map(x => x.package_id + ' on ' + zone.longDate(x.expires_on)).join(', ') + '); book an earlier slot.'};
  return {code:null, package_id:valid[0].package_id};
}
const SLOT_REASONS = {session_conflict:'slot_unavailable'};
// Slots from `from` (default today) to `to` (default from + book_max_days), never past the schedule horizon.
function slots(data, args = {}, nowMs) {
  const p = P(data), from = args.from || calendar.today(nowMs);
  if (!zone.isDate(from) || (args.to !== undefined && !zone.isDate(args.to))) fail('invalid_arguments', 'from and to must be calendar dates (YYYY-MM-DD).');
  const max = zone.addDays(from, p.book_max_days), to = args.to || max;
  if (to < from || to > max) fail('invalid_arguments', 'to must be on or after from and at most ' + p.book_max_days + ' days later.');
  if (args.club_id) access.clubOf(data, args.club_id);
  if (args.trainer_id) trainerOf(data, args.trainer_id);
  const last = to < data.schedule_horizon ? to : data.schedule_horizon, out = [];
  const trainers = data.trainers.filter(t => (!args.club_id || t.club_id === args.club_id) && (!args.trainer_id || t.trainer_id === args.trainer_id))
    .sort((a, b) => (a.trainer_id < b.trainer_id ? -1 : 1));
  for (let d = from; d <= last; d = zone.addDays(d, 1)) {
    const wd = zone.weekday(d);
    for (const t of trainers) for (const w of t.weekly) if (w.weekday === wd) for (const time of w.times) {
      const slot = slotOf(data, ids.slotId(t.trainer_id, zone.atLocal(d, time)));
      if (!slot) continue;
      const c = slotCheck(data, slot, nowMs);
      out.push({slot_id:slot.slot_id, trainer:{trainer_id:t.trainer_id, name:t.name}, club:{club_id:t.club_id, name:access.clubOf(data, t.club_id).name}, start:zone.iso(slot.start), end:zone.iso(slot.end),
        bookable:c.code === null, reason:c.code === null ? null : SLOT_REASONS[c.code] || c.code});
    }
  }
  return out.sort((a, b) => ms(a.start) - ms(b.start) || (a.slot_id < b.slot_id ? -1 : 1));
}
// Book checks in order: not_found, not_in_good_standing, membership_inactive_on_date, booking_window, slot_unavailable,
// session_conflict, no_sessions_left, package_expires_before_session. Returns what the session record needs.
function checkBook(data, {id, package_id = null}, nowMs) {
  const slot = slotOf(data, id);
  if (!slot) fail('not_found', 'There is no slot ' + id + '.');
  if (package_id !== null && !data.pt_packages.some(x => x.package_id === package_id)) fail('not_found', 'There is no PT package ' + package_id + '.');
  membership.refuseIfPastDue(data, nowMs, 'booking a session');
  const c = slotCheck(data, slot, nowMs, package_id);
  if (c.code) fail(c.code, c.message);
  return {slot_id:slot.slot_id, trainer_id:slot.trainer.trainer_id, club_id:slot.trainer.club_id, start:zone.iso(slot.start), end:zone.iso(slot.end),
    package_id:c.package_id, session_id:ids.dated(data, 'pts', ids.memberKey(data.profile.member_id), slot.start)};
}
// Cancel checks: not_found, not_cancellable (not booked or already started), late_cancellation (under cancel_hours of real
// time ahead without accept_forfeit: true). outcome: 'cancelled' (returned) or 'late_cancelled' (forfeited).
function checkCancel(data, {id, accept_forfeit = false}, nowMs) {
  const s = data.pt_sessions.find(x => x.session_id === id), now = ms(nowMs), hours = P(data).cancel_hours;
  if (!s) fail('not_found', 'There is no PT session ' + id + '.');
  if (s.state !== 'booked' || now >= ms(s.start)) fail('not_cancellable', 'Session ' + id + ' on ' + when(ms(s.start)) + ' is ' +
    (s.state === 'booked' ? 'already under way or over' : s.state.replace(/_/g, ' ')) + ' and cannot be cancelled.');
  const ahead = ms(s.start) - now, late = ahead < hours * zone.HOUR;
  if (late && accept_forfeit !== true) fail('late_cancellation', 'The session on ' + when(ms(s.start)) + ' starts in ' + Math.round(ahead / zone.MINUTE) / 60 +
    ' hours; cancelling less than ' + hours + ' hours ahead forfeits it. Cancel with accept_forfeit: true to forfeit the session.');
  return {session_id:id, outcome:late ? 'late_cancelled' : 'cancelled', hours_ahead:ahead / zone.HOUR};
}
module.exports = {counts, validAt, usable, trainerOf, slotOf, slots, checkBook, checkCancel};
