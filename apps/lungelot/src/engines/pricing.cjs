'use strict';
// Prices and postings. Integer cents; proration rounds once, on the summed total.
const zone = require('../zone.cjs');
const money = require('../money.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');

const ms = value => zone.parse(value);
const planName = (data, planId) => { const p = data.plans.find(x => x.plan_id === planId); return p ? p.name : planId; };
// The price book on D: the entry with the latest effective_from <= D.
function bookPrice(data, planId, D) {
  const d = zone.toDate(D);
  let best = null;
  for (const e of data.price_book) if (e.plan_id === planId && e.effective_from <= d && (!best || e.effective_from > best.effective_from)) best = e;
  return best ? best.monthly_cents : null;
}
// The promotion applies to plan_id on D inside its window and before it is lost; onPlan overrides "the plan in force
// at 00:00 of D is that plan" for a quote that puts her on the plan.
function promotionApplies(data, planId, D, {onPlan = null, asOf = null} = {}) {
  const p = data.agreement.promotion, d = zone.toDate(D);
  if (!p || p.plan_id !== planId || d < p.from || d > p.through || (p.lost_on !== null && p.lost_on <= d)) return false;
  return onPlan === null ? membership.planOn(data, d, {asOf}) === planId : onPlan;
}
function planPrice(data, planId, D, opts = {}) {
  return promotionApplies(data, planId, D, opts) ? data.agreement.promotion.monthly_cents : bookPrice(data, planId, D);
}
const addonsOn = membership.addonsOn;
// Monthly lines on D: the plan (or the promotion) plus one line per add-on. opts.plan_id puts her on that plan;
// opts.without drops add-ons; opts.extra adds one more add-on {member_id, name}; opts.atStart/asOf as for postings.
function monthlyLines(data, D, opts = {}) {
  const d = zone.toDate(D), plan = opts.plan_id || membership.planOn(data, d, opts);
  if (!plan) return [];
  const promo = promotionApplies(data, plan, d, {onPlan:opts.plan_id ? true : null, asOf:opts.asOf || null});
  const lines = [{code:promo ? 'promotion' : 'plan', label:planName(data, plan) + (promo ? ' (promotion)' : ''), member_id:calendar.holder(data),
    cents:promo ? data.agreement.promotion.monthly_cents : bookPrice(data, plan, d)}];
  if (plan === 'home_club') return lines;
  const without = new Set(opts.without || []), addons = addonsOn(data, d, opts).filter(a => !without.has(a.member_id));
  if (opts.extra) addons.push(opts.extra);
  const price = bookPrice(data, 'addon', d);
  for (const a of addons) lines.push({code:'addon', label:'Add-on: ' + membership.firstName(a.name), member_id:a.member_id, cents:price});
  return lines;
}
const total = lines => money.sum(lines.map(l => l.cents));
const monthlyTotal = (data, D, opts = {}) => total(monthlyLines(data, D, opts));
// The freeze fee is waived for a medical freeze with a note, unless the club rejected the note by asOf.
function feeWaived(data, f, asOf = null) {
  const n = f.note, limit = asOf === null ? Infinity : ms(asOf);
  if (f.kind !== 'medical' || !calendar.terms(data).freeze.medical_waiver || !n || ms(n.attached_at) > limit) return false;
  return !(n.state === 'rejected' && n.decided_at !== null && ms(n.decided_at) <= limit);
}
// Lines of the posting for billing date B from the facts recorded by postedAt (null: every stored fact); null when B
// is not billable (the membership is not in effect on B).
function duesLines(data, B, postedAtMs = null) {
  const asOf = postedAtMs === null || postedAtMs === undefined ? null : ms(postedAtMs);
  if (!membership.inEffect(data, B, {asOf})) return null;
  const f = membership.coveringFreeze(data, B, {asOf});
  if (f) {
    const waived = feeWaived(data, f, asOf);
    return [{code:waived ? 'freeze_fee_waived' : 'freeze_fee', label:waived ? 'Freeze fee (waived, medical note)' : 'Freeze fee',
      member_id:calendar.holder(data), cents:waived ? 0 : f.fee_cents}];
  }
  return monthlyLines(data, B, {asOf, atStart:true});
}
const annualFee = (data, F, postedAtMs = null) =>
  (membership.inEffect(data, F, {asOf:postedAtMs === null || postedAtMs === undefined ? null : ms(postedAtMs)}) ? calendar.terms(data).annual_fee_cents : null);
function annualFeeLines(data, F, postedAtMs = null) {
  const cents = annualFee(data, F, postedAtMs);
  return cents === null ? null : [{code:'annual_fee', label:'Annual fee', member_id:calendar.holder(data), cents}];
}
const DUES_KINDS = ['dues', 'freeze_fee'];
const posting = (data, date, kinds) => data.charges.find(c => c.date === date && kinds.includes(c.kind)) || null;
const kindOf = lines => (lines.length === 1 && lines[0].code.startsWith('freeze_fee') ? 'freeze_fee' : 'dues');
// Billing dates after the latest posting and up to today, in effect, without a posting (awaiting_posting). With no
// posting at all, the current cycle's billing date only.
function awaitingPostings(data, nowMs) {
  const today = calendar.today(nowMs);
  let last = null;
  for (const c of data.charges) if (DUES_KINDS.includes(c.kind) && (last === null || c.date > last)) last = c.date;
  const from = last === null ? calendar.cycleOf(data, today).start : zone.addDays(last, 1), out = [];
  for (const d of calendar.billingDates(data, from, zone.addDays(today, 1))) {
    if (d < data.membership.started_on || posting(data, d, DUES_KINDS)) continue;
    const lines = duesLines(data, d);
    if (lines) out.push({date:d, kind:kindOf(lines), lines, projected_cents:total(lines)});
  }
  return out;
}
// Projected postings for billing dates and fee dates in [from, to) that have none yet: [{date, kind, lines, cents}].
function projected(data, from, to) {
  const out = [];
  for (const d of calendar.billingDates(data, from, to)) {
    if (posting(data, d, DUES_KINDS)) continue;
    const lines = duesLines(data, d);
    if (lines) out.push({date:d, kind:kindOf(lines), lines, cents:total(lines)});
  }
  for (const f of calendar.feeDates(data, from, to)) {
    if (posting(data, f, ['annual_fee'])) continue;
    const lines = annualFeeLines(data, f);
    if (lines) out.push({date:f, kind:'annual_fee', lines, cents:total(lines)});
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
// Lines of an agent-initiated charge from its quote body (section 4.2): upgrade, add_member, freeze_end.
function chargeLines(data, action, q) {
  const span = ' (' + q.left + ' of ' + q.days + ' days)', me = calendar.holder(data);
  if (action === 'upgrade') return [{code:'upgrade_proration', label:'Upgrade to ' + planName(data, q.to_plan_id) + ', prorated' + span, member_id:me, cents:q.charge_now_cents}];
  if (action === 'add_member') return [{code:'addon_proration', label:'Add-on: ' + membership.firstName(q.member.name) + ', prorated' + span, member_id:q.member.member_id, cents:q.charge_now_cents}];
  if (action === 'freeze_end') {
    const lines = [{code:'freeze_end_proration', label:'Dues after the freeze ends early, prorated' + span, member_id:me, cents:q.prorated_cents}];
    if (q.fee_credit_cents > 0) lines.push({code:'freeze_fee_credit', label:'Freeze fee of this cycle, credited', member_id:me, cents:-q.fee_credit_cents});
    return lines;
  }
  throw new Error('No charge lines for ' + action);
}
module.exports = {prorate:money.prorate, planName, bookPrice, promotionApplies, planPrice, addonsOn, monthlyLines, monthlyTotal,
  feeWaived, duesLines, annualFee, annualFeeLines, posting, awaitingPostings, projected, chargeLines, total};
