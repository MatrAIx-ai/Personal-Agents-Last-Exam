'use strict';
// Policy versions and declined charges (W5, DESIGN §1.2, §7, §10). Each handler checks its rejection codes before changing anything.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const autopilot = require('./autopilot.cjs');
const notices = require('./notices.cjs');

const ruleKey = r => (r.team_id || '') + '|' + (r.office_id || '');
// Whether the day's choice is served at its (new) office on its date.
function served(data, day) {
  const cur = day.selection || day.suggestion, menu = cal.menuOf(data, day.office_id, day.date), ix = c.index(data);
  return !cur || (!!menu && cur.lines.every(l => menu.restaurant_ids.includes(ix.dish.get(l.dish_id).restaurant_id) && !menu.dishCancelled.has(l.dish_id)));
}

// A version from effective_from (a Monday). Omitted fields come from the version in force the day before (closures: only those
// on or after effective_from). New closures drop the choice of open days; a home-office change moves her open days there and
// re-applies the autopilot where the choice is not served. Ordered days cannot be hit: any day from effective_from that is
// already ordered is locked, so the event is effective_in_past.
function policyChanged(ctx, data, p, by, event) {
  const nowMs = c.now(ctx), at = c.isoLocal(nowMs), ix = c.index(data), teams = new Set(data.teams.map(t => t.team_id)), from = p.effective_from;
  const invalid = msg => c.fail('invalid_policy', msg);
  if (!c.isDate(from) || c.weekdayIndex(from) !== 1) invalid('effective_from ' + from + ' is not a Monday.');
  if (data.policies.some(x => x.policy_id === p.policy_id || x.effective_from === from)) invalid('A policy ' + p.policy_id + ' or a version from ' + from + ' already exists.');
  const base = cal.policyOn(data, c.addDays(from, -1)), keys = ['subsidy', 'overage_allowed', 'cutoff', 'office_id', 'team_id'];
  if (!base && keys.some(k => p[k] === undefined)) invalid('No earlier version to inherit from; give every field.');
  const field = k => c.copy(p[k] !== undefined ? p[k] : base[k]);
  const policy = {policy_id:p.policy_id, effective_from:from, announced_at:at, event_id:event.event_id, subsidy:field('subsidy'), overage_allowed:field('overage_allowed'),
    cutoff:field('cutoff'), closures:(p.closures !== undefined ? [...p.closures] : base.closures.filter(d => d >= from)).sort(), office_id:field('office_id'), team_id:field('team_id')};
  const rules = policy.subsidy.rules;
  if (!ix.office.has(policy.office_id) || rules.some(r => r.office_id !== undefined && !ix.office.has(r.office_id))) c.fail('unknown_office', 'The policy names an unknown office.');
  if (!teams.has(policy.team_id) || rules.some(r => r.team_id !== undefined && !teams.has(r.team_id))) invalid('The policy names an unknown team.');
  if (new Set(rules.map(ruleKey)).size !== rules.length) invalid('Two subsidy rules have the same team and office.');
  if (policy.closures.some(d => !c.isDate(d) || d < from)) invalid('Closures must be dates on or after ' + from + '.');
  if (!rules.some(r => (r.team_id === undefined || r.team_id === policy.team_id) && (r.office_id === undefined || r.office_id === policy.office_id))) {
    invalid('No subsidy rule matches her team ' + policy.team_id + ' at ' + policy.office_id + '.');
  }
  const locked = data.days.find(d => d.date >= from && cal.locked(d, nowMs));
  if (from <= c.localDate(nowMs) || locked) c.fail('effective_in_past', 'Days from ' + from + ' are already locked' + (locked ? ' (' + locked.day_id + ')' : '') + '.');

  const open = data.days.filter(d => !d.outcome && d.date >= from).sort((a, b) => a.date < b.date ? -1 : 1);
  const before = new Map(open.map(d => [d.day_id, {closed:cal.isClosed(data, d.date), home:cal.homeOffice(data, d.date)}]));
  data.policies.push(policy);
  data.policies.sort((a, b) => a.effective_from < b.effective_from ? -1 : 1);
  for (const day of open) {
    const was = before.get(day.day_id);
    if (cal.isClosed(data, day.date)) {
      if (!was.closed) {
        day.selection = null; day.suggestion = null;
        c.record(day, at, 'closed', c.systemBy('closure', event.event_id));
      }
      continue;
    }
    if (policy.office_id !== was.home && day.office_id === was.home) {
      day.office_id = policy.office_id;
      c.record(day, at, 'office_changed', by, policy.office_id);
      if (!day.skipped && !served(data, day)) autopilot.apply(data, day, at, c.systemBy('autopilot', event.event_id));
    }
  }
  notices.add(data, 'policy_changed', at, event.event_id, null, {policy_id:policy.policy_id, effective_from:from});
}

// The bank declines a charge: it becomes declined, the amount due rises, and payment_declined tells her.
function paymentDeclined(ctx, data, p, by, event) {
  const ch = c.find(data.charges, 'charge_id', p.charge_id);
  if (!ch) c.fail('not_found', 'Charge ' + p.charge_id + ' does not exist.');
  if (ch.status === 'declined') c.fail('already_declined', 'Charge ' + ch.charge_id + ' is already declined.');
  if (ch.refunded_cents > 0) c.fail('refunded', 'Charge ' + ch.charge_id + ' was refunded (' + c.dollars(ch.refunded_cents) + ').');
  const at = c.isoLocal(c.now(ctx)), order = c.find(data.orders, 'order_id', ch.order_id);
  ch.status = 'declined';
  ch.declined = {at, reason:p.reason, by:c.copy(by)};
  if (order) c.record(order, at, 'charge_declined', by, ch.charge_id + ': ' + p.reason);
  notices.add(data, 'payment_declined', at, event.event_id, null, {charge_id:ch.charge_id, amount_cents:ch.amount_cents, card_id:ch.card_id});
}

module.exports = {ops:{}, events:{'company.policy_changed':policyChanged, 'payment.declined':paymentDeclined}};
