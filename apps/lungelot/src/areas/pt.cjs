'use strict';
// Personal training (W5): packages and sessions, derived slots, the calendar export, booking and cancelling, and the
// trainer's cancellation event. Checks and counts come from src/engines/pt.cjs; real hours decide the 24-hour limit.
const c = require('../common.cjs');
const {zone} = c;
const pt = require('../engines/pt.cjs');
const notices = require('../notices.cjs');
const {ics} = require('../documents/ics.cjs');

const {written} = c;
const byStartDesc = (a, b) => zone.parse(b.start) - zone.parse(a.start) || (a.session_id < b.session_id ? 1 : -1);
// A session leaves the booked state: returned (cancelled, by the trainer or the club) or forfeited (late_cancelled).
function close(s, state, reason, at) {
  Object.assign(s, {state, cancel_reason:reason, cancelled_at:at, changed_at:at, ics_sequence:s.ics_sequence + 1});
}

// lungelot.pt.list: packages with their counts and sessions newest first.
function list(ctx, data) {
  return {
    packages:data.pt_packages.slice().sort((a, b) => (a.purchased_on < b.purchased_on ? 1 : a.purchased_on > b.purchased_on ? -1 : 0)).map(p => ({
      package_id:p.package_id, size:p.size, purchased_on:p.purchased_on, expires_on:p.expires_on, ...pt.counts(data, p.package_id), state:p.state,
      forfeited_count:p.forfeited_count})),
    sessions:data.pt_sessions.slice().sort(byStartDesc).map(s => ({session_id:s.session_id, package_id:s.package_id,
      trainer:{trainer_id:s.trainer_id, name:c.trainer(data, s.trainer_id).name}, club:c.clubRef(data, s.club_id), start:s.start, end:s.end, state:s.state,
      cancel_reason:s.cancel_reason, note:s.note, ics_sequence:s.ics_sequence}))
  };
}

// lungelot.pt.slots: derived slots, each bookable now or with the first book check that refuses it.
const slots = (ctx, data, args) => ({slots:pt.slots(data, args, ctx.virtual_now)});

// lungelot.pt.ics: the session export for a calendar App. Errors: not_found.
const exportIcs = (ctx, data, args) => ics(data, args.id);

// lungelot.pt.book. Errors in order: not_found (slot, package), not_in_good_standing, membership_inactive_on_date,
// booking_window, slot_unavailable, session_conflict, no_sessions_left, package_expires_before_session.
function book(ctx, data, args, trace) {
  const b = pt.checkBook(data, {id:args.id, package_id:args.package_id === undefined ? null : args.package_id}, ctx.virtual_now);
  data.pt_sessions.push({session_id:b.session_id, package_id:b.package_id, trainer_id:b.trainer_id, club_id:b.club_id, start:b.start, end:b.end, state:'booked',
    booked_at:c.nowIso(ctx), changed_at:null, cancelled_at:null, cancel_reason:null, ics_sequence:0, note:null});
  return written(ctx, data, trace, {record_ids:[b.session_id], change:'pt_session.booked', detail:{package_id:b.package_id}},
    {session_id:b.session_id, package_id:b.package_id, available:pt.counts(data, b.package_id).available});
}

// lungelot.pt.cancel. Errors in order: not_found, not_cancellable, late_cancellation. 24 h or more ahead the session
// returns to its package; later, with accept_forfeit, it is late_cancelled and counts as used.
function cancel(ctx, data, args, trace) {
  const r = pt.checkCancel(data, {id:args.id, accept_forfeit:args.accept_forfeit === true}, ctx.virtual_now), at = c.nowIso(ctx);
  const s = c.session(data, r.session_id), out = [s.session_id];
  close(s, r.outcome, 'member', at);
  const pkg = c.findOrFail(data.pt_packages, 'package_id', s.package_id, 'PT package');
  if (r.outcome === 'late_cancelled' && pkg.state === 'active' && pt.counts(data, pkg.package_id).used >= pkg.size) {
    Object.assign(pkg, {state:'exhausted', closed_at:at});
    out.push(pkg.package_id);
  }
  return written(ctx, data, trace, {record_ids:out, change:'pt_session.' + r.outcome, detail:{package_id:s.package_id, hours_ahead:Math.round(r.hours_ahead * 100) / 100}},
    {session_id:s.session_id, state:s.state});
}

// lungelot.pt.trainer_cancelled: returned even inside 24 hours, with a pt_session_update notice.
// Rejected when, in order: not_found, not_booked.
function trainerCancelled(ctx, data, payload, trace) {
  const s = c.session(data, payload.session_id);
  if (s.state !== 'booked') c.fail('not_booked', 'Session ' + s.session_id + ' is ' + s.state.replace(/_/g, ' ') + ', not booked; the trainer cannot cancel it.');
  close(s, 'cancelled_by_trainer', 'trainer', c.nowIso(ctx));
  const n = notices.build('pt_session_update', 'trainer', data, {object_id:s.session_id, event_id:trace.event_id, nowMs:ctx.virtual_now});
  data.notices.push(n);
  c.append(ctx, data, {trace, record_ids:[s.session_id, n.notice_id], change:'pt_session.cancelled_by_trainer',
    detail:payload.reason === undefined ? null : {reason:payload.reason}});
}

module.exports = {tools:{'pt.list':list, 'pt.slots':slots, 'pt.ics':exportIcs, 'pt.book':book, 'pt.cancel':cancel}, events:{'pt.trainer_cancelled':trainerCancelled}};
