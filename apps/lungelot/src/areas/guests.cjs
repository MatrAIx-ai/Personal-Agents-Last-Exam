'use strict';
// Guest passes (W4): the allowance, issuing and cancelling passes, and the guest's visit at the desk. A refused visit is
// committed on the pass (attempts) and the pass stays issued; only an unknown pass rejects the event.
const c = require('../common.cjs');
const {zone} = c;
const calendar = require('../engines/calendar.cjs');
const guests = require('../engines/guests.cjs');

const {written} = c;

// lungelot.guests.list: the allowance of the current and the next billing cycle, passes newest first, guests.
function list(ctx, data) {
  const today = c.today(ctx), allowance = date => {
    const a = guests.allowance(data, {date}, ctx.virtual_now);
    return {cycle_start:a.cycle_start, allowed:a.allowed, used:a.used, left:a.left};
  };
  return {
    allowance:[allowance(today), allowance(calendar.nextBillingDate(data, today))],
    passes:data.passes.slice().sort((a, b) => (a.visit_date < b.visit_date ? 1 : a.visit_date > b.visit_date ? -1 : zone.parse(b.issued_at) - zone.parse(a.issued_at)))
      .map(p => structuredClone(p)),
    guests:data.guests.map(g => structuredClone(g))
  };
}

// lungelot.guests.issue. Errors in order: not_found (club, host), plan_not_eligible, not_in_good_standing,
// visit_date_out_of_range, club_not_on_plan, club_closed, guest_underage, one_guest_per_visit, allowance_exhausted.
function issue(ctx, data, args, trace) {
  const r = guests.checkIssue(data, args, ctx.virtual_now), at = c.nowIso(ctx), out = [r.pass_id];
  if (!r.guest_exists) {
    data.guests.push({guest_id:r.guest_id, name:args.guest.name.trim(), birth_date:args.guest.birth_date, person_id:args.guest.person_id || null, waiver:'none',
      waiver_signed_at:null});
    out.push(r.guest_id);
  }
  data.passes.push({pass_id:r.pass_id, guest_id:r.guest_id, host_member_id:r.host_member_id, club_id:r.club_id, visit_date:r.visit_date, state:'issued', issued_at:at,
    plan_id_at_issue:r.plan_id_at_issue, cancelled_at:null, cancel_reason:null, used_at:null, void_reason:null, attempts:[]});
  return written(ctx, data, trace, {record_ids:out, change:'pass.issued', detail:{visit_date:r.visit_date, club_id:r.club_id, left:r.left}},
    {pass_id:r.pass_id, guest_id:r.guest_id, left:r.left});
}

// lungelot.guests.cancel: before its visit date; the pass stops counting. Errors in order: not_found, pass_not_cancellable.
function cancel(ctx, data, args, trace) {
  guests.checkCancel(data, {id:args.id}, ctx.virtual_now);
  const p = c.pass(data, args.id);
  Object.assign(p, {state:'cancelled', cancel_reason:'member', cancelled_at:c.nowIso(ctx)});
  return written(ctx, data, trace, {record_ids:[p.pass_id], change:'pass.cancelled', detail:{reason:'member'}}, {pass_id:p.pass_id, state:p.state});
}

// The first refusal reason of a visit, or null: pass_not_valid, wrong_club_or_date (only for a check-in that exists),
// host_not_checked_in (unknown or refused check-in), waiver_missing.
function refusal(data, p, checkin, signedAtDesk) {
  if (p.state !== 'issued') return 'pass_not_valid';
  if (checkin && (checkin.club_id !== p.club_id || zone.localDate(checkin.at) !== p.visit_date || checkin.member_id !== p.host_member_id)) return 'wrong_club_or_date';
  if (!checkin || checkin.outcome !== 'admitted') return 'host_not_checked_in';
  if (c.findOrFail(data.guests, 'guest_id', p.guest_id, 'guest').waiver !== 'on_file' && signedAtDesk !== true) return 'waiver_missing';
  return null;
}

// lungelot.guest.visit_recorded: committed either way. Used: the pass is used and a desk-signed waiver is kept.
// Refused: the reason goes to pass.attempts and the pass stays issued. Rejected when: not_found (pass).
function visitRecorded(ctx, data, payload, trace) {
  const p = c.pass(data, payload.pass_id), at = c.nowIso(ctx), checkin = c.find(data.checkins, 'checkin_id', payload.host_checkin_id);
  const reason = refusal(data, p, checkin, payload.waiver_signed_at_desk);
  p.attempts.push({at, event_id:trace.event_id, outcome:reason ? 'refused' : 'used', reason});
  if (reason) {
    c.append(ctx, data, {trace, record_ids:[p.pass_id], change:'pass.refused', detail:{reason}});
    return;
  }
  const g = c.findOrFail(data.guests, 'guest_id', p.guest_id, 'guest'), out = [p.pass_id];
  Object.assign(p, {state:'used', used_at:at});
  if (g.waiver !== 'on_file') {
    Object.assign(g, {waiver:'on_file', waiver_signed_at:at});
    out.push(g.guest_id);
  }
  c.append(ctx, data, {trace, record_ids:out, change:'pass.used', detail:{host_checkin_id:payload.host_checkin_id}});
}

module.exports = {tools:{'guests.list':list, 'guests.issue':issue, 'guests.cancel':cancel}, events:{'guest.visit_recorded':visitRecorded}};
