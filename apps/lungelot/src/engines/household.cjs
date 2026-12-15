'use strict';
// Household add-ons: add checks in order, the add quote (prorated now) and the removal quote
// (at the next billing date). The rule addon_removal_effective stores the removal.
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const money = require('../money.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');
const pricing = require('./pricing.cjs');

const H = data => calendar.terms(data).household;
const ACCESS = ['all_clubs', 'home_club'];
const inEffectNow = (data, today) => data.household.filter(a => a.state !== 'removed' && a.added_on <= today && membership.addonActive(a, today));
// Add checks: plan_not_eligible, household_limit, cancellation_pending, membership_frozen, not_in_good_standing.
// Returns the normalised member {member_id, name, birth_date, person_id, kind, access, home_club_id, age}.
function checkAdd(data, {member}, nowMs) {
  const h = H(data), today = calendar.today(nowMs);
  if (!member || typeof member.name !== 'string' || !member.name.trim() || !zone.isDate(member.birth_date) || !ACCESS.includes(member.access)) {
    fail('invalid_arguments', 'member needs a name, a birth_date (YYYY-MM-DD) and access (all_clubs or home_club).');
  }
  const name = member.name.trim(), age = zone.ageOn(member.birth_date, today), plan = membership.planAt(data, nowMs);
  if (plan !== 'all_clubs') fail('plan_not_eligible', 'Add-ons need the All Clubs plan; the membership is on ' + pricing.planName(data, plan) + '.');
  if (age < h.teen_min_age) fail('plan_not_eligible', 'Add-ons must be at least ' + h.teen_min_age + '; ' + name + ' is ' + age + ' on ' + zone.longDate(today) + '.');
  const kind = age >= h.adult_min_age ? 'adult' : 'teen';
  if (kind === 'teen' && member.access !== 'home_club') fail('plan_not_eligible', 'A teen add-on (' + h.teen_min_age + '-' + h.teen_max_age +
    ') has home-club access only, ' + h.teen_hours.from + '-' + h.teen_hours.to + '; ' + name + ' is ' + age + '.');
  const current = inEffectNow(data, today);
  if (current.length >= h.max_addons) fail('household_limit', 'The account already has ' + current.length + ' add-ons (' +
    current.map(a => a.name).join(', ') + '); at most ' + h.max_addons + ', and a scheduled removal counts until it takes effect.');
  membership.refuseIfCancelling(data, 'adding a member');
  const f = membership.coveringFreeze(data, today);
  if (f) fail('membership_frozen', 'The membership is frozen until ' + zone.longDate(zone.addDays(f.ended_on || f.resume_on, -1)) + ' (freeze ' + f.freeze_id + '); add members after it ends.');
  membership.refuseIfPastDue(data, nowMs, 'adding a member');
  return {member_id:ids.memberId(data, name), name, birth_date:member.birth_date, person_id:member.person_id || null, kind,
    access:kind === 'teen' ? 'home_club' : member.access, home_club_id:data.profile.home_club_id, age};
}
const named = list => list.map(a => ({member_id:a.member_id, name:a.name}));
const noPasses = {per_cycle:0, issued:[]};
// Quote of adding a member today: the add-on price prorated over the days left in this cycle.
function quoteAdd(data, args, nowMs) {
  const m = checkAdd(data, args, nowMs), today = calendar.today(nowMs), cyc = calendar.cycleOf(data, today), left = zone.daysBetween(today, cyc.next);
  const extra = {member_id:m.member_id, name:m.name};
  return {action:'add_member', effective_on:today, from_plan_id:'all_clubs', to_plan_id:'all_clubs', member:m,
    monthly_before_cents:pricing.monthlyTotal(data, today), monthly_after_cents:pricing.monthlyTotal(data, today, {extra}),
    left, days:cyc.days, charge_now_cents:money.prorate(pricing.bookPrice(data, 'addon', today), left, cyc.days), promotion_ends:null,
    addons_ending:[], passes_lost:noPasses, who_loses_access:[], first_dues:{date:cyc.next, cents:pricing.monthlyTotal(data, cyc.next, {extra})}};
}
// Removal checks: not_found, change_pending (already scheduled or removed), cancellation_pending; the add-on ends at the
// next billing date and its passes from that date are cancelled.
function quoteRemove(data, {id}, nowMs) {
  const a = data.household.find(x => x.member_id === id), today = calendar.today(nowMs);
  if (!a) fail('not_found', 'There is no add-on ' + id + ' on this account.');
  if (a.state !== 'active') fail('change_pending', a.name + "'s add-on is " + (a.state === 'removed' ? 'already removed' : 'already scheduled to end on ' +
    zone.longDate(a.removal_effective)) + '.');
  membership.refuseIfCancelling(data, 'removing an add-on');
  const eff = calendar.nextBillingDate(data, today), passes = data.passes.filter(p => p.state === 'issued' && p.host_member_id === id && p.visit_date >= eff);
  const after = pricing.monthlyTotal(data, eff, {without:[id]});
  return {action:'remove_member', effective_on:eff, from_plan_id:membership.planOn(data, eff), to_plan_id:membership.planOn(data, eff),
    member:{member_id:a.member_id, name:a.name}, monthly_before_cents:pricing.monthlyTotal(data, eff), monthly_after_cents:after, left:0, days:0,
    charge_now_cents:0, promotion_ends:null, addons_ending:named([a]), passes_lost:{per_cycle:0, issued:passes.map(p => ({pass_id:p.pass_id, visit_date:p.visit_date}))},
    who_loses_access:named([a]), first_dues:{date:eff, cents:after}};
}
module.exports = {checkAdd, quoteAdd, quoteRemove};
