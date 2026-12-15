'use strict';
// Membership, plan in force, add-ons and standing. With {asOf}, only facts recorded at or before
// that instant count: cancellations, freezes and plan changes by requested_at, add-ons by added_at, attempts and payments
// by at (validateSeed rules 6 and 11). A scheduled downgrade is projected onto the dates from its effective date, so
// quotes and schedules show what the rule will store.
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');
const money = require('../money.cjs');
const calendar = require('./calendar.cjs');

const ms = value => zone.parse(value);
const cut = asOf => (asOf === null || asOf === undefined ? Infinity : ms(asOf));
const seen = (value, asOf) => value === null || value === undefined || ms(value) <= cut(asOf);
const firstName = name => String(name).trim().split(/\s+/)[0];

function planAt(data, tMs) {
  const t = ms(tMs);
  for (const p of data.membership.periods) if (ms(p.since) <= t && (p.until === null || t < ms(p.until))) return p.plan_id;
  return null;
}
const scheduledDowngrade = (data, asOf = null) =>
  data.plan_changes.find(p => p.kind === 'downgrade' && p.state === 'scheduled' && seen(p.requested_at, asOf)) || null;
// The plan on local date D: the period at 00:00 of D, or the plan a scheduled downgrade brings from its effective date.
function planOn(data, D, {asOf = null} = {}) {
  const d = zone.toDate(D), dg = scheduledDowngrade(data, asOf);
  return dg && dg.effective_on <= d ? dg.to_plan_id : planAt(data, zone.startOfDay(d));
}
const cancellationsSeen = (data, asOf) => data.cancellations.filter(c => seen(c.requested_at, asOf));
function inEffect(data, D, {asOf = null} = {}) {
  const d = zone.toDate(D), m = data.membership;
  if (d < m.started_on || (m.ended_on && m.ended_on <= d)) return false;
  return !cancellationsSeen(data, asOf).some(c => (c.state === 'pending' || c.state === 'effective') && c.effective_on <= d);
}
const pendingCancellation = (data, asOf = null) => cancellationsSeen(data, asOf).find(c => c.state === 'pending') || null;
// A freeze covers D when it is not cancelled and start <= D < (ended_on ?? resume_on).
const covers = (f, d) => f.state !== 'cancelled' && f.start <= d && d < (f.ended_on || f.resume_on);
const coveringFreeze = (data, D, {asOf = null} = {}) => {
  const d = zone.toDate(D);
  return data.freezes.find(f => seen(f.requested_at, asOf) && covers(f, d)) || null;
};
// Add-ons in effect on D. atStart: the state at 00:00 of D (an add-on added on D is not yet in it), as postings use.
const addonActive = (a, d) => (a.removed_on === null || a.removed_on > d) && (a.removal_effective === null || a.removal_effective > d);
function addonsOn(data, D, {asOf = null, atStart = false} = {}) {
  const d = zone.toDate(D), dg = scheduledDowngrade(data, asOf);
  if (dg && dg.effective_on <= d) return [];
  return data.household.filter(a => seen(a.added_at, asOf) && (atStart ? a.added_on < d : a.added_on <= d) && addonActive(a, d));
}
// The holder or an add-on: {member_id, name, role: 'holder' | 'addon', record}.
function memberOf(data, memberId) {
  if (memberId === data.profile.member_id) return {member_id:memberId, name:data.profile.name, role:'holder', record:data.profile};
  const a = data.household.find(h => h.member_id === memberId);
  return a ? {member_id:memberId, name:a.name, role:'addon', record:a} : null;
}
function standing(data, tMs, {asOf = null} = {}) {
  const t = ms(tMs), limit = cut(asOf), paid = new Set(), unpaid = [];
  for (const p of data.payments) if (ms(p.at) <= limit) for (const id of p.charge_ids) paid.add(id);
  let balance = 0, since = null;
  for (const c of data.charges) {
    if (paid.has(c.charge_id)) continue;
    const tried = c.attempts.filter(a => ms(a.at) <= limit).sort((a, b) => ms(a.at) - ms(b.at));
    if (!tried.length || tried[tried.length - 1].outcome !== 'declined') continue;
    balance += c.amount_cents;
    unpaid.push(c.charge_id);
    const first = zone.localDate(tried.find(a => a.outcome === 'declined').at);
    if (since === null || first < since) since = first;
  }
  const suspension_from = since && zone.addDays(since, calendar.terms(data).past_due_grace_days);
  return {balance_cents:balance, past_due:balance > 0, past_due_since:since, suspension_from,
    suspended:balance > 0 && zone.localDate(t) >= suspension_from, charge_ids:unpaid.sort()};
}
function flags(data, tMs) {
  const d = zone.localDate(ms(tMs)), s = standing(data, tMs), pc = pendingCancellation(data);
  return {frozen:!!coveringFreeze(data, d), past_due:s.past_due, suspended:s.suspended,
    pending_cancellation:!!pc && pc.effective_on > d, cancelled:!inEffect(data, d)};
}
const STATE_ORDER = ['cancelled', 'past_due', 'frozen', 'pending_cancellation'];
function state(data, tMs) {
  const f = flags(data, tMs);
  return STATE_ORDER.find(k => f[k]) || 'active';
}
// Refusal texts shared by the engines (figures in the member's terms).
function refuseIfPastDue(data, tMs, what) {
  const s = standing(data, tMs);
  if (s.past_due) fail('not_in_good_standing', 'The account is past due: ' + money.format(s.balance_cents) + ' unpaid since ' +
    zone.longDate(s.past_due_since) + ' (check-ins are refused from ' + zone.longDate(s.suspension_from) + '). Pay the balance in Billing before ' + what + '.');
}
function refuseIfCancelling(data, what) {
  const c = data.cancellations.find(x => x.state === 'pending' || x.state === 'effective');
  if (!c) return;
  if (c.state === 'effective') fail('cancellation_pending', 'The membership ended on ' + zone.longDate(c.effective_on) + ' (cancellation ' + c.confirmation + '); ' + what + ' is no longer possible.');
  fail('cancellation_pending', 'A cancellation is pending (confirmation ' + c.confirmation + ', effective ' + zone.longDate(c.effective_on) +
    ', last club day ' + zone.longDate(zone.addDays(c.effective_on, -1)) + '). Reverse it in Membership > Cancel before ' + what + '.');
}
module.exports = {seen, firstName, planAt, planOn, scheduledDowngrade, inEffect, pendingCancellation, covers, coveringFreeze,
  addonActive, addonsOn, memberOf, standing, flags, state, refuseIfPastDue, refuseIfCancelling};
