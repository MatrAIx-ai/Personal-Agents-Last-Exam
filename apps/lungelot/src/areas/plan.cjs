'use strict';
// Plan changes (W1): quotes for all four kinds, the upgrade now (prorated, charged at once), the downgrade at the next
// billing date and the withdrawal of a scheduled change [§2 W1, W4].
const c = require('../common.cjs');
const {zone} = c;
const pricing = require('../engines/pricing.cjs');
const cards = require('../engines/cards.cjs');
const quotes = require('../engines/quotes.cjs');

function commit(ctx, data, trace, record_ids, change, detail, specific) {
  const own = c.append(ctx, data, {trace, record_ids, change, detail});
  return {record_ids:own.record_ids, activity_seqs:data.activity.filter(e => e.request_id === trace.request_id).map(e => e.seq), notice_ids:[], ...specific};
}

// lungelot.plan.quote: the errors of the matching write, without quote_stale and the card checks.
function quote(ctx, data, args) {
  let inputs = {};
  if (args.kind === 'add_member') {
    if (!args.member) c.fail('invalid_arguments', 'An add_member quote needs member {name, birth_date, access}.');
    inputs = {member:args.member};
  } else if (args.kind === 'remove_member') {
    if (!args.id) c.fail('invalid_arguments', 'A remove_member quote needs id, the add-on member ID.');
    inputs = {id:args.id};
  }
  const body = quotes.build(args.kind, data, inputs, ctx.virtual_now);
  return {...quotes.token(body), quote:body};
}

// lungelot.plan.change: same_plan -> change_pending -> cancellation_pending -> membership_frozen -> (upgrade)
// not_in_good_standing -> quote_stale -> (upgrade) payment_method_expired -> payment_declined.
function change(ctx, data, args, trace) {
  const now = c.nowIso(ctx), today = c.today(ctx);
  const q = quotes.verify(args.kind, data, {quote_id:args.quote_id}, now), body = q.body;
  const plan_change_id = c.ids.dated(data, 'pc', c.ids.memberKey(data.profile.member_id), today);
  const record = {plan_change_id, kind:args.kind, state:'scheduled', requested_at:now, effective_on:body.effective_on, from_plan_id:body.from_plan_id,
    to_plan_id:body.to_plan_id, member_id:null, quote_id:q.quote_id, change_sha256:q.change_sha256, charge_id:null, applied_at:null, withdrawn_at:null};
  if (args.kind === 'downgrade') {
    data.plan_changes.push(record);
    return commit(ctx, data, trace, [plan_change_id], 'plan.downgrade_scheduled', {effective_on:body.effective_on, monthly_after_cents:body.monthly_after_cents},
      {plan_change_id, state:'scheduled', effective_on:body.effective_on, change_sha256:q.change_sha256, charge_id:null});
  }
  const money = body.charge_now_cents > 0 ? cards.collect(data, {kind:'upgrade', lines:pricing.chargeLines(data, 'upgrade', body)}, now, trace) : [];
  const charge = money.find(id => id.startsWith('chg-')) || null;
  data.plan_changes.push({...record, state:'applied', charge_id:charge, applied_at:now});
  const m = data.membership, open = m.periods.find(p => p.until === null);
  if (open) open.until = now;
  m.periods.push({plan_id:body.to_plan_id, since:now, until:null});
  m.plan_id = body.to_plan_id;
  return commit(ctx, data, trace, [plan_change_id, ...money], 'plan.upgraded', {charge_cents:body.charge_now_cents},
    {plan_change_id, state:'applied', effective_on:today, change_sha256:q.change_sha256, charge_id:charge});
}

// lungelot.plan.withdraw_change: not_found -> not_pending. A withdrawn removal leaves the add-on active.
function withdraw(ctx, data, args, trace) {
  const p = c.planChange(data, args.id);
  if (p.state !== 'scheduled') c.fail('not_pending', 'Plan change ' + p.plan_change_id + ' is ' + p.state + (p.state === 'applied' && p.applied_at
    ? ' since ' + zone.longDate(p.applied_at) : p.state === 'withdrawn' ? ' since ' + zone.longDate(p.withdrawn_at) : '') + '; only a scheduled change can be withdrawn.');
  Object.assign(p, {state:'withdrawn', withdrawn_at:c.nowIso(ctx)});
  const ids = [p.plan_change_id];
  const a = p.kind === 'remove_member' ? data.household.find(h => h.member_id === p.member_id) : null;
  if (a && a.state === 'removal_scheduled') {
    Object.assign(a, {state:'active', removal_effective:null});
    ids.push(a.member_id);
  }
  return commit(ctx, data, trace, ids, 'plan.change_withdrawn', {kind:p.kind, effective_on:p.effective_on}, {plan_change_id:p.plan_change_id, state:'withdrawn'});
}

module.exports = {tools:{'plan.quote':quote, 'plan.change':change, 'plan.withdraw_change':withdraw}, events:{}};
