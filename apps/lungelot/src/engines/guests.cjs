'use strict';
// Guest passes. The allowance is the plan's passes_per_cycle per billing cycle of the visit
// date, shared by every host of the account. A pass counts once issued and stops counting when cancelled or voided by a
// closure, which "returns ... passes (void)" [§3 events]; a void pass still holds its host's day (validateSeed rule 8).
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');
const access = require('./access.cjs');

const counts = p => p.state !== 'cancelled';
const allowanceCounts = p => counts(p) && p.state !== 'void';
const perCycle = (data, planId) => { const p = data.plans.find(x => x.plan_id === planId); return p ? p.passes_per_cycle : 0; };
// The cycle of a date (default today): {cycle_start, next, allowed, used, left}.
function allowance(data, args = {}, nowMs) {
  const d = args.date || calendar.today(nowMs), cyc = calendar.cycleOf(data, d);
  const allowed = perCycle(data, membership.planOn(data, d > cyc.start ? d : cyc.start));
  const used = data.passes.filter(p => allowanceCounts(p) && p.visit_date >= cyc.start && p.visit_date < cyc.next).length;
  return {cycle_start:cyc.start, next:cyc.next, allowed, used, left:Math.max(0, allowed - used)};
}
// Issue checks in order (section 4.8). Returns what the pass needs: the matched guest (or null and the new guest ID).
function checkIssue(data, args, nowMs) {
  const today = calendar.today(nowMs), t = calendar.terms(data).guests, {guest, visit_date, club_id} = args;
  const host = args.host_member_id || data.profile.member_id;
  if (!guest || typeof guest.name !== 'string' || !guest.name.trim() || !zone.isDate(guest.birth_date)) fail('invalid_arguments', 'guest needs a name and a birth_date (YYYY-MM-DD).');
  if (!zone.isDate(visit_date)) fail('invalid_arguments', 'visit_date must be a calendar date (YYYY-MM-DD).');
  const club = access.clubOf(data, club_id), m = membership.memberOf(data, host);
  if (!m) fail('not_found', 'There is no member ' + host + ' on this account.');
  const plan = membership.planOn(data, visit_date);
  if (perCycle(data, plan) === 0) fail('plan_not_eligible', 'The ' + (data.plans.find(p => p.plan_id === plan) || {name:plan}).name +
    ' plan in force on ' + zone.longDate(visit_date) + ' includes no guest passes.');
  membership.refuseIfPastDue(data, nowMs, 'issuing a guest pass');
  const latest = zone.addDays(today, t.window_days), pc = membership.pendingCancellation(data), f = membership.coveringFreeze(data, visit_date);
  if (visit_date < today) fail('visit_date_out_of_range', 'The visit date ' + zone.longDate(visit_date) + ' is in the past.');
  if (visit_date > latest) fail('visit_date_out_of_range', 'Passes can be issued up to ' + t.window_days + ' days ahead, until ' + zone.longDate(latest) + '.');
  if (pc && visit_date >= pc.effective_on) fail('visit_date_out_of_range', 'The membership ends on ' + zone.longDate(pc.effective_on) + ' (pending cancellation); the last club day is ' +
    zone.longDate(zone.addDays(pc.effective_on, -1)) + '.');
  if (f) fail('visit_date_out_of_range', 'The membership is frozen on ' + zone.longDate(visit_date) + ' (freeze ' + f.freeze_id + ').');
  if (m.role === 'addon' && (m.record.added_on > visit_date || !membership.addonActive(m.record, visit_date))) fail('visit_date_out_of_range',
    m.name + "'s add-on is not in effect on " + zone.longDate(visit_date) + '.');
  if (!access.clubOnPlan(data, host, club_id, zone.startOfDay(visit_date))) fail('club_not_on_plan', m.name + ' cannot use Lungelot ' + club.name + '; the pass must be for a club on the host\'s plan.');
  const hours = access.hoursOn(data, club_id, visit_date);
  if (hours.state === 'closed') fail('club_closed', 'Lungelot ' + club.name + ' is closed on ' + zone.longDate(visit_date) + '.');
  const age = zone.ageOn(guest.birth_date, visit_date);
  if (age < t.min_age) fail('guest_underage', 'Guests must be ' + t.min_age + ' or older on the visit date; ' + guest.name.trim() + ' is ' + age + ' on ' + zone.longDate(visit_date) + '.');
  const same = data.passes.find(p => counts(p) && p.host_member_id === host && p.visit_date === visit_date);
  if (same) fail('one_guest_per_visit', m.name + ' already has guest pass ' + same.pass_id + ' for ' + zone.longDate(visit_date) + '; one guest per member per day.');
  const a = allowance(data, {date:visit_date}, nowMs);
  if (a.left < 1) fail('allowance_exhausted', 'All ' + a.allowed + ' guest passes of the cycle ' + zone.longDate(a.cycle_start) + ' to ' +
    zone.longDate(zone.addDays(a.next, -1)) + ' are used; the next cycle starts ' + zone.longDate(a.next) + '.');
  const name = guest.name.trim(), found = data.guests.find(g => g.name === name && g.birth_date === guest.birth_date) || null;
  return {host_member_id:host, club_id, visit_date, guest_id:found ? found.guest_id : ids.guestId(data, name), guest_exists:!!found,
    plan_id_at_issue:membership.planAt(data, nowMs), left:a.left - 1,
    pass_id:ids.dated(data, 'gp', ids.memberKey(host), visit_date)};
}
// guests.cancel checks: not_found, pass_not_cancellable (only an issued pass dated after today).
function checkCancel(data, {id}, nowMs) {
  const p = data.passes.find(x => x.pass_id === id), today = calendar.today(nowMs);
  if (!p) fail('not_found', 'There is no guest pass ' + id + '.');
  if (p.state !== 'issued' || p.visit_date <= today) fail('pass_not_cancellable', 'Guest pass ' + id + ' for ' + zone.longDate(p.visit_date) + ' is ' +
    (p.state === 'issued' ? 'dated today or earlier' : p.state) + '; only an issued pass dated after today can be cancelled.');
  return {pass_id:id};
}
module.exports = {allowance, checkIssue, checkCancel};
