'use strict';
// Time rules. Every transition is a pure function of stored fields and the clock, due at an exact
// effective time. settle() stores those due by ctx.virtual_now before a write or event; effectiveState() applies the
// same ones to a deep copy for reads and graders. Each applied transition appends one rule entry dated at its
// effective time and naming the committing call (both IDs null in effectiveState).
const zone = require('./zone.cjs');
const ids = require('./ids.cjs');
const calendar = require('./engines/calendar.cjs');
const membership = require('./engines/membership.cjs');
const pt = require('./engines/pt.cjs');

const RULES = Object.freeze(['price_effective', 'promotion_end', 'plan_change_effective', 'addon_removal_effective', 'freeze_complete',
  'freeze_start', 'cancellation_effective', 'past_due_suspension', 'pass_expire', 'pt_session_complete', 'pt_package_expire']);
const ms = value => zone.parse(value);
const midnight = date => zone.startOfDay(date);
const nextDay = date => midnight(zone.addDays(date, 1));
const cancelPasses = (data, keep, at, reason) => data.passes.filter(p => p.state === 'issued' && keep(p))
  .map(p => (Object.assign(p, {state:'cancelled', cancel_reason:reason, cancelled_at:at}), p.pass_id));
function removeAddon(a, date) {
  if (a.state === 'removed') return false;
  Object.assign(a, {state:'removed', removed_on:a.removed_on || date});
  return true;
}
// Each rule: pending(data, now) -> [{at (ms), key, ref}] and apply(data, ref, at) -> {record_ids, detail}.
const RULE = {
  price_effective:{
    pending:data => data.price_notices.filter(n => n.state === 'noticed').map(n => ({at:midnight(n.effective_from), key:n.notice_id, ref:n})),
    apply:(data, n) => { n.state = 'in_force'; return {record_ids:[n.notice_id], detail:{plan_id:n.plan_id, monthly_cents:n.new_monthly_cents}}; }
  },
  promotion_end:{
    pending:data => { const p = data.agreement.promotion; return p && p.ended_on === null && p.lost_on === null ? [{at:nextDay(p.through), key:p.promotion_id, ref:p}] : []; },
    apply:(data, p) => { p.ended_on = zone.addDays(p.through, 1); return {record_ids:[], detail:{promotion_id:p.promotion_id, ended_on:p.ended_on}}; }
  },
  plan_change_effective:{
    pending:data => data.plan_changes.filter(c => c.kind === 'downgrade' && c.state === 'scheduled').map(c => ({at:midnight(c.effective_on), key:c.plan_change_id, ref:c})),
    apply:(data, c, at) => {
      const m = data.membership, open = m.periods.find(p => p.until === null), promo = data.agreement.promotion;
      Object.assign(c, {state:'applied', applied_at:at});
      if (open) open.until = at;
      m.periods.push({plan_id:c.to_plan_id, since:at, until:null});
      m.plan_id = c.to_plan_id;
      if (promo && promo.plan_id === c.from_plan_id && promo.lost_on === null && promo.ended_on === null) promo.lost_on = c.effective_on;
      const removed = data.household.filter(a => removeAddon(a, c.effective_on)).map(a => a.member_id);
      const passes = cancelPasses(data, p => p.visit_date >= c.effective_on, at, 'plan_changed');
      return {record_ids:[c.plan_change_id, ...removed, ...passes], detail:{plan_id:c.to_plan_id}};
    }
  },
  addon_removal_effective:{
    pending:data => data.plan_changes.filter(c => c.kind === 'remove_member' && c.state === 'scheduled').map(c => ({at:midnight(c.effective_on), key:c.plan_change_id, ref:c})),
    apply:(data, c, at) => {
      Object.assign(c, {state:'applied', applied_at:at});
      const a = data.household.find(h => h.member_id === c.member_id), out = [c.plan_change_id];
      if (a && removeAddon(a, c.effective_on)) out.push(a.member_id);
      out.push(...cancelPasses(data, p => p.host_member_id === c.member_id && p.visit_date >= c.effective_on, at, 'plan_changed'));
      return {record_ids:out, detail:{member_id:c.member_id}};
    }
  },
  freeze_complete:{
    pending:data => data.freezes.filter(f => f.state === 'active').map(f => ({at:midnight(f.resume_on), key:f.freeze_id, ref:f})),
    apply:(data, f) => { f.state = 'completed'; return {record_ids:[f.freeze_id], detail:{resume_on:f.resume_on}}; }
  },
  freeze_start:{
    pending:data => data.freezes.filter(f => f.state === 'scheduled').map(f => ({at:midnight(f.start), key:f.freeze_id, ref:f})),
    apply:(data, f) => { f.state = 'active'; return {record_ids:[f.freeze_id], detail:{start:f.start}}; }
  },
  cancellation_effective:{
    pending:data => data.cancellations.filter(c => c.state === 'pending').map(c => ({at:midnight(c.effective_on), key:c.cancellation_id, ref:c})),
    apply:(data, c, at) => {
      const eff = c.effective_on, t = ms(at), out = [c.cancellation_id];
      c.state = 'effective';
      data.membership.ended_on = eff;
      out.push(...data.household.filter(a => removeAddon(a, eff)).map(a => a.member_id));
      out.push(...cancelPasses(data, p => p.visit_date >= eff, at, 'membership_ended'));
      for (const s of data.pt_sessions) if (s.state === 'booked' && ms(s.start) >= t) {
        Object.assign(s, {state:'cancelled', cancel_reason:'membership_ended', cancelled_at:at, changed_at:at, ics_sequence:s.ics_sequence + 1});
        out.push(s.session_id);
      }
      for (const f of data.freezes) if (f.state === 'scheduled' && f.start >= eff) { Object.assign(f, {state:'cancelled', cancelled_at:at}); out.push(f.freeze_id); }
      for (const p of data.pt_packages) if (p.state === 'active') {
        Object.assign(p, {state:'forfeited', closed_at:at, forfeited_count:pt.counts(data, p.package_id).available});
        out.push(p.package_id);
      }
      return {record_ids:out, detail:{effective_on:eff}};
    }
  },
  past_due_suspension:{
    pending:(data, now) => {
      if (data.membership.suspended_since !== null) return [];
      const s = membership.standing(data, now);
      return s.past_due ? [{at:midnight(s.suspension_from), key:'membership', ref:s}] : [];
    },
    apply:(data, s, at) => { data.membership.suspended_since = at; return {record_ids:s.charge_ids, detail:{balance_cents:s.balance_cents, suspension_from:s.suspension_from}}; }
  },
  pass_expire:{
    pending:data => data.passes.filter(p => p.state === 'issued').map(p => ({at:nextDay(p.visit_date), key:p.pass_id, ref:p})),
    apply:(data, p) => { p.state = 'expired'; return {record_ids:[p.pass_id], detail:null}; }
  },
  pt_session_complete:{
    pending:data => data.pt_sessions.filter(s => s.state === 'booked').map(s => ({at:ms(s.end), key:s.session_id, ref:s})),
    apply:(data, s, at) => {
      s.state = 'completed';
      const out = [s.session_id], pkg = data.pt_packages.find(p => p.package_id === s.package_id);
      if (pkg && pkg.state === 'active' && pt.counts(data, pkg.package_id).used >= pkg.size) { Object.assign(pkg, {state:'exhausted', closed_at:at}); out.push(pkg.package_id); }
      return {record_ids:out, detail:{package_id:s.package_id}};
    }
  },
  pt_package_expire:{
    pending:data => data.pt_packages.filter(p => p.state === 'active').map(p => ({at:nextDay(p.expires_on), key:p.package_id, ref:p})),
    apply:(data, p, at) => {
      Object.assign(p, {state:'expired', closed_at:at, forfeited_count:pt.counts(data, p.package_id).available});
      return {record_ids:[p.package_id], detail:{forfeited_count:p.forfeited_count}};
    }
  }
};
const ORDER = new Map(RULES.map((r, i) => [r, i]));
function pending(data, nowMs) {
  const now = ms(nowMs), out = [];
  for (const rule of RULES) for (const item of RULE[rule].pending(data, now)) if (item.at <= now) out.push({rule, ...item});
  return out.sort((a, b) => a.at - b.at || ORDER.get(a.rule) - ORDER.get(b.rule) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}
// Transitions due by nowMs and not yet stored, in the order settle applies them: [{rule, at, subject}], where subject is
// the record ID (the promotion ID for promotion_end, 'membership' for past_due_suspension).
const due = (data, nowMs) => pending(data, nowMs).map(x => ({rule:x.rule, at:zone.iso(x.at), subject:x.key}));
function run(data, nowMs, trigger) {
  const applied = [];
  for (let guard = 0; ; guard++) {
    if (guard > 100000) throw new Error('Time rules did not settle');
    const next = pending(data, nowMs)[0];
    if (!next) return applied;
    const at = zone.iso(next.at), r = RULE[next.rule].apply(data, next.ref, at), record_ids = calendar.sortUnique(r.record_ids);
    data.activity.push({seq:data.activity.length + 1, at, actor:'rule', request_id:trigger.request_id, event_id:trigger.event_id, party:null,
      rule:next.rule, seeded:false, record_ids, change:'rule.' + next.rule, detail:r.detail});
    applied.push({rule:next.rule, at, record_ids});
  }
}
// Stores every transition due by ctx.virtual_now; trigger is {request_id} or {event_id}. Returns the transitions.
function settle(ctx, data, trigger) {
  const t = trigger && typeof trigger.request_id === 'string' ? {request_id:trigger.request_id, event_id:null}
    : {request_id:null, event_id:trigger && typeof trigger.event_id === 'string' ? trigger.event_id : null};
  ids.triggerId(t);
  return run(data, ctx.virtual_now, t);
}
// The evaluator helper: the effective state at virtualNow, without touching data.
function effectiveState(data, virtualNow) {
  const copy = structuredClone(data), transitions = run(copy, virtualNow, {request_id:null, event_id:null});
  return {schema:'lungelot.effective-state.v1', virtual_now:typeof virtualNow === 'string' ? virtualNow : zone.iso(virtualNow), data:copy, transitions};
}
module.exports = {RULES, due, settle, effectiveState};
