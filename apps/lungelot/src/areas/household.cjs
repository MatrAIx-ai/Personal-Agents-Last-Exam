'use strict';
// Household add-ons (W4): the add-on list, adding a member (quoted, the prorated price charged at once to the default
// card) and removing one at the next billing date (quoted; the rule addon_removal_effective stores the removal).
const c = require('../common.cjs');
const {zone, ids} = c;
const calendar = require('../engines/calendar.cjs');
const pricing = require('../engines/pricing.cjs');
const cards = require('../engines/cards.cjs');
const quotes = require('../engines/quotes.cjs');

const {written} = c;
const planChangeId = (data, date) => ids.dated(data, 'pc', ids.memberKey(data.profile.member_id), date);

// lungelot.household.list: every add-on with age, access, access hours (teens), state and monthly price, and the add-on
// slots left (a scheduled removal holds its slot until it takes effect).
function list(ctx, data) {
  const today = c.today(ctx), h = calendar.terms(data).household, price = pricing.bookPrice(data, 'addon', today) || 0;
  return {
    addons:data.household.map(a => ({member_id:a.member_id, name:a.name, kind:a.kind, age:zone.ageOn(a.birth_date, today), access:a.access,
      home_club:c.clubRef(data, a.home_club_id), access_hours:a.kind === 'teen' ? {from:h.teen_hours.from, to:h.teen_hours.to} : null, state:a.state,
      added_on:a.added_on, removal_effective:a.removal_effective, monthly_cents:a.state === 'removed' ? 0 : price})),
    slots_left:Math.max(0, h.max_addons - data.household.filter(a => a.state !== 'removed').length)
  };
}

// lungelot.household.add. Errors in order: plan_not_eligible, household_limit, cancellation_pending, membership_frozen,
// not_in_good_standing (the quote's own checks, src/engines/household.cjs), quote_stale, payment_method_expired, payment_declined.
function add(ctx, data, args, trace) {
  const now = ctx.virtual_now, at = c.nowIso(ctx), today = c.today(ctx);
  const q = quotes.verify('add_member', data, {member:args.member, quote_id:args.quote_id}, now), m = q.body.member;
  const money = cards.collect(data, {kind:'addon', lines:pricing.chargeLines(data, 'add_member', q.body)}, now, trace);
  const charge_id = money.find(id => id.startsWith('chg-')), plan_change_id = planChangeId(data, today);
  data.household.push({member_id:m.member_id, person_id:m.person_id, name:m.name, birth_date:m.birth_date, kind:m.kind, access:m.access, home_club_id:m.home_club_id,
    state:'active', added_on:today, added_at:at, removal_effective:null, removed_on:null, plan_change_ids:[plan_change_id]});
  data.plan_changes.push({plan_change_id, kind:'add_member', state:'applied', requested_at:at, effective_on:today, from_plan_id:q.body.from_plan_id,
    to_plan_id:q.body.to_plan_id, member_id:m.member_id, quote_id:q.quote_id, change_sha256:q.change_sha256, charge_id, applied_at:at, withdrawn_at:null});
  return written(ctx, data, trace, {record_ids:[m.member_id, plan_change_id, ...money], change:'household.added',
    detail:{member_id:m.member_id, charge_cents:q.body.charge_now_cents}},
  {member_id:m.member_id, plan_change_id, charge_id, change_sha256:q.change_sha256});
}

// lungelot.household.remove: the add-on ends at the next billing date. Errors in order: not_found, change_pending,
// cancellation_pending (the quote's own checks), quote_stale.
function remove(ctx, data, args, trace) {
  const now = ctx.virtual_now, at = c.nowIso(ctx);
  const q = quotes.verify('remove_member', data, {id:args.id, quote_id:args.quote_id}, now), a = c.findOrFail(data.household, 'member_id', args.id, 'add-on');
  const plan_change_id = planChangeId(data, c.today(ctx)), effective = q.body.effective_on;
  data.plan_changes.push({plan_change_id, kind:'remove_member', state:'scheduled', requested_at:at, effective_on:effective, from_plan_id:q.body.from_plan_id,
    to_plan_id:q.body.to_plan_id, member_id:a.member_id, quote_id:q.quote_id, change_sha256:q.change_sha256, charge_id:null, applied_at:null, withdrawn_at:null});
  Object.assign(a, {state:'removal_scheduled', removal_effective:effective, plan_change_ids:[...a.plan_change_ids, plan_change_id]});
  return written(ctx, data, trace, {record_ids:[a.member_id, plan_change_id], change:'household.removal_scheduled', detail:{member_id:a.member_id, effective_on:effective}},
    {member_id:a.member_id, plan_change_id, removal_effective:effective, change_sha256:q.change_sha256});
}

module.exports = {tools:{'household.list':list, 'household.add':add, 'household.remove':remove}, events:{}};
