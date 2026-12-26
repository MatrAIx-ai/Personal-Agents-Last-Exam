'use strict';
// Quotes. build(kind, data, inputs, now) runs the read's checks and returns the body:
// the normalised inputs, the effective dates and every figure, with no clock, version or new record ID, so the token
// changes exactly when a figure does. verify() rebuilds the body for a quoted write and refuses quote_stale with the
// current figures in words; the write's own checks come before it and the card checks after it.
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const money = require('../money.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');
const pricing = require('./pricing.cjs');
const freeze = require('./freeze.cjs');
const cancellation = require('./cancellation.cjs');
const household = require('./household.cjs');

const KINDS = ['upgrade', 'downgrade', 'add_member', 'remove_member', 'freeze_request', 'freeze_end', 'cancel'];
const named = list => list.map(a => ({member_id:a.member_id, name:a.name}));
// plan.change checks in order: same_plan, change_pending, cancellation_pending, membership_frozen, (upgrade) not_in_good_standing.
function checkPlanChange(data, kind, nowMs) {
  const plan = membership.planAt(data, nowMs), target = kind === 'upgrade' ? 'all_clubs' : 'home_club', today = calendar.today(nowMs);
  if (plan === target) fail('same_plan', 'The membership is already on ' + pricing.planName(data, plan) + '.');
  const pending = data.plan_changes.find(p => p.state === 'scheduled' && (p.kind === 'downgrade' || p.kind === 'remove_member'));
  if (pending) fail('change_pending', 'A change is already scheduled for ' + zone.longDate(pending.effective_on) + ': ' + (pending.kind === 'downgrade'
    ? 'the switch to ' + pricing.planName(data, pending.to_plan_id) : 'the removal of ' + (membership.memberOf(data, pending.member_id) || {name:pending.member_id}).name) +
    ' (' + pending.plan_change_id + '). Withdraw it first.');
  membership.refuseIfCancelling(data, 'changing the plan');
  const f = membership.coveringFreeze(data, today);
  if (f) fail('membership_frozen', 'The membership is frozen until ' + zone.longDate(zone.addDays(f.ended_on || f.resume_on, -1)) + ' (freeze ' + f.freeze_id + '); change the plan after it ends.');
  if (kind === 'upgrade') membership.refuseIfPastDue(data, nowMs, 'upgrading');
}
const promoHeld = (data, D) => pricing.promotionApplies(data, data.agreement.promotion && data.agreement.promotion.plan_id, D);
function upgrade(data, inputs, nowMs) {
  checkPlanChange(data, 'upgrade', nowMs);
  const today = calendar.today(nowMs), cyc = calendar.cycleOf(data, today), left = zone.daysBetween(today, cyc.next), on = {plan_id:'all_clubs'};
  const before = pricing.monthlyTotal(data, today), after = pricing.monthlyTotal(data, today, on);
  return {action:'upgrade', effective_on:today, from_plan_id:membership.planAt(data, nowMs), to_plan_id:'all_clubs', member:null,
    monthly_before_cents:before, monthly_after_cents:after, left, days:cyc.days, charge_now_cents:money.prorate(Math.max(0, after - before), left, cyc.days),
    promotion_ends:null, addons_ending:[], passes_lost:{per_cycle:0, issued:[]}, who_loses_access:[],
    first_dues:{date:cyc.next, cents:pricing.monthlyTotal(data, cyc.next, on)}};
}
function downgrade(data, inputs, nowMs) {
  checkPlanChange(data, 'downgrade', nowMs);
  const eff = calendar.nextBillingDate(data, calendar.today(nowMs)), addons = membership.addonsOn(data, zone.addDays(eff, -1));
  const perCycle = id => (data.plans.find(p => p.plan_id === id) || {passes_per_cycle:0}).passes_per_cycle;
  const from = membership.planAt(data, nowMs), after = pricing.monthlyTotal(data, eff, {plan_id:'home_club'});
  return {action:'downgrade', effective_on:eff, from_plan_id:from, to_plan_id:'home_club', member:null,
    monthly_before_cents:pricing.monthlyTotal(data, eff), monthly_after_cents:after, left:0, days:0, charge_now_cents:0,
    promotion_ends:promoHeld(data, zone.addDays(eff, -1)) ? eff : null, addons_ending:named(addons),
    passes_lost:{per_cycle:perCycle(from) - perCycle('home_club'),
      issued:data.passes.filter(p => p.state === 'issued' && p.visit_date >= eff).map(p => ({pass_id:p.pass_id, visit_date:p.visit_date}))},
    who_loses_access:named(addons), first_dues:{date:eff, cents:after}};
}
const BUILD = {upgrade, downgrade, add_member:household.quoteAdd, remove_member:household.quoteRemove, freeze_request:freeze.quoteRequest,
  freeze_end:freeze.quoteEnd, cancel:cancellation.quote};
function build(kind, data, inputs = {}, nowMs) {
  if (!BUILD[kind]) throw new Error('Unknown quote kind ' + kind);
  return BUILD[kind](data, inputs || {}, nowMs);
}
const token = body => ids.quoteToken(body);
const fmt = money.format, day = zone.longDate;
const list = items => (items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]);
const names = people => list(people.map(p => membership.firstName(p.name)));
// The current figures in words, for quote_stale.
function summary(kind, q) {
  if (kind === 'upgrade') return 'the upgrade to All Clubs now charges ' + fmt(q.charge_now_cents) + ' today (' + q.left + ' of ' + q.days +
    ' days), and dues from ' + day(q.first_dues.date) + ' are ' + fmt(q.first_dues.cents) + ' a month.';
  if (kind === 'downgrade') return 'the downgrade now takes effect on ' + day(q.effective_on) + '; dues from then are ' + fmt(q.monthly_after_cents) +
    ' a month' + (q.who_loses_access.length ? ', and ' + names(q.who_loses_access) + ' lose access' : '') + '.';
  if (kind === 'add_member') return 'adding ' + q.member.name + ' now charges ' + fmt(q.charge_now_cents) + ' today (' + q.left + ' of ' + q.days +
    ' days), and dues from ' + day(q.first_dues.date) + ' are ' + fmt(q.first_dues.cents) + ' a month.';
  if (kind === 'remove_member') return membership.firstName(q.member.name) + "'s add-on now ends on " + day(q.effective_on) + '; dues from then are ' + fmt(q.monthly_after_cents) + ' a month.';
  if (kind === 'freeze_request') return 'a ' + calendar.plural(q.cycles, 'cycle') + ' freeze from ' + day(q.start) + ' through ' + day(q.last_frozen_day) +
    ' now costs ' + fmt(money.sum(q.fees.map(f => f.cents))) + ' in freeze fees' + q.annual_fee_inside.map(f => ', plus the ' + fmt(f.cents) +
    ' annual fee on ' + day(f.date)).join('') + '; dues from ' + day(q.resume_on) + ' are ' + fmt(q.monthly_after_cents) + ' a month.';
  if (kind === 'freeze_end') return q.mode === 'cancel' ? 'the freeze has not started and would be cancelled free.' : 'ending the freeze on ' + day(q.end_on) +
    ' now charges ' + fmt(q.charge_cents) + ' (' + fmt(q.prorated_cents) + ' prorated dues for ' + q.left + ' of ' + q.days + ' days minus the ' +
    fmt(q.fee_credit_cents) + ' freeze fee).';
  if (kind === 'cancel') return 'the cancellation now takes effect on ' + day(q.effective_on) + ' (last club day ' + day(q.last_club_day) + ')' +
    (q.charges_due.length ? '; still due: ' + list(q.charges_due.map(c => fmt(c.cents) + ' on ' + day(c.date))) : '; nothing more is due') + '.';
  throw new Error('Unknown quote kind ' + kind);
}
// For a quoted write: rebuilds the quote at now and compares its quote_id with inputs.quote_id.
function verify(kind, data, inputs, nowMs) {
  const body = build(kind, data, inputs, nowMs), t = token(body);
  if (inputs.quote_id !== t.quote_id) fail('quote_stale', (inputs.quote_id ? 'The quote changed: ' : 'This change needs a current quote: ') +
    summary(kind, body) + ' Ask for a new quote before confirming.');
  return {body, quote_id:t.quote_id, change_sha256:t.change_sha256};
}
module.exports = {KINDS, checkPlanChange, build, token, summary, verify};
