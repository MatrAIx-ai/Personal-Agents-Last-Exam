'use strict';
// Budget engine (DESIGN §6): amount rules, per meal and per week subsidy, allocation at cutoffs in date order, credit before
// card, amount due, projections of open days and the autopilot cap.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const derive = require('./derive.cjs');

// Most specific rule first: team and office, team, office, default. No match: 0.
function amountFor(policy, officeId, teamId) {
  const rank = r => (r.team_id !== undefined && r.office_id !== undefined) ? 0 : r.team_id !== undefined ? 1 : r.office_id !== undefined ? 2 : 3;
  const match = policy.subsidy.rules.filter(r => (r.team_id === undefined || r.team_id === teamId) && (r.office_id === undefined || r.office_id === officeId));
  match.sort((a, b) => rank(a) - rank(b));
  return match.length ? match[0].amount_cents : 0;
}
// Per meal: the amount for the delivery office on the date. Per week: the weekly allowance (home office, version on the Monday).
const mealAmount = (data, date, officeId) => {const p = cal.policyOrFail(data, date); return amountFor(p, officeId, p.team_id);};
function weekAllowance(data, weekStart) {
  const p = cal.policyOn(data, weekStart);
  return p && p.subsidy.type === 'per_week' ? amountFor(p, p.office_id, p.team_id) : null;
}
const subsidyType = (data, date) => cal.policyOrFail(data, date).subsidy.type;

function creditBalance(data) {
  let sum = 0;
  for (const r of data.reports) if (r.decision && r.decision.kind === 'credited') sum += r.decision.amount_cents;
  for (const o of data.orders) sum -= o.credit_cents;
  for (const p of data.payments) sum -= p.credit_cents;
  return sum;
}
const unsettled = data => data.charges.filter(ch => ch.status === 'declined' && !ch.settled_by && ch.amount_cents > ch.refunded_cents);
const amountDue = data => unsettled(data).reduce((s, ch) => s + ch.amount_cents - ch.refunded_cents, 0);
// A card is valid through the last day of its expiry month.
const cardExpired = (card, date) => date.slice(0, 7) > card.exp_year + '-' + String(card.exp_month).padStart(2, '0');
const tolerance = (data, date) => {
  const p = cal.policyOn(data, date);
  return p && p.overage_allowed && amountDue(data) === 0 ? data.profile.overage_tolerance_cents : 0;
};

// Lines priced under the revision in force on the date: [{dish_id, options, price_cents, restaurant_id, course}], or null when a dish
// cannot be served then (no revision).
function priceLines(data, date, lines) {
  try {
    return lines.map(l => {
      const cfg = derive.configure(data, l.dish_id, date, l.options || []);
      return {dish_id:l.dish_id, revision:cfg.revision.effective_date, options:[...(l.options || [])], price_cents:cfg.price_cents, restaurant_id:cfg.dish.restaurant_id,
        course:cfg.revision.course};
    });
  } catch (e) {
    if (e.code) return null;
    throw e;
  }
}
const total = priced => priced.reduce((s, l) => s + l.price_cents, 0);
// Subsidies already fixed per week (non-cancelled orders), by Monday.
function fixedByWeek(data) {
  const m = new Map();
  for (const o of data.orders) if (o.status !== 'cancelled') {
    const w = c.mondayOf(o.date);
    m.set(w, (m.get(w) || 0) + o.subsidy_cents);
  }
  return m;
}
const openDay = (data, day) => !day.outcome && !day.skipped && !cal.isClosed(data, day.date);
const byDate = list => [...list].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

// Projection of every open day in date order (selections consume allowance and credit; suggestions show if_confirmed figures
// without consuming). override = {day_id, lines|null} evaluates a hypothetical selection of one day.
// Returns Map day_id -> {total_cents, subsidy_cents, credit_cents, personal_cents, card_cents, if_confirmed}.
function project(data, override = null) {
  const used = fixedByWeek(data), out = new Map();
  let credit = creditBalance(data);
  for (const day of byDate(data.days)) {
    if (!openDay(data, day)) continue;
    const selected = override && override.day_id === day.day_id ? override.lines : day.selection && day.selection.lines;
    const lines = selected || (day.suggestion && day.suggestion.lines);
    if (!lines) continue;
    const priced = priceLines(data, day.date, lines);
    if (!priced || !cal.policyOn(data, day.date)) continue;
    const t = total(priced), w = c.mondayOf(day.date), allowance = weekAllowance(data, w);
    const subsidy = allowance === null ? Math.min(t, mealAmount(data, day.date, day.office_id)) : Math.min(t, Math.max(0, allowance - (used.get(w) || 0)));
    const personal = t - subsidy, cr = Math.min(Math.max(credit, 0), personal);
    if (selected) {used.set(w, (used.get(w) || 0) + subsidy); credit -= cr;}
    out.set(day.day_id, {total_cents:t, subsidy_cents:subsidy, credit_cents:cr, personal_cents:personal, card_cents:personal - cr, if_confirmed:!selected});
  }
  return out;
}
// Allocation at the cutoff (settle, date order): only stored orders count as fixed.
function allocate(data, day, priced) {
  const t = total(priced), allowance = weekAllowance(data, c.mondayOf(day.date)), policy = cal.policyOrFail(data, day.date);
  const subsidy = allowance === null ? Math.min(t, mealAmount(data, day.date, day.office_id))
    : Math.min(t, Math.max(0, allowance - (fixedByWeek(data).get(c.mondayOf(day.date)) || 0)));
  const personal = t - subsidy;
  if (personal > 0 && !policy.overage_allowed) return {over_budget:true, total_cents:t, subsidy_cents:subsidy};
  const credit = Math.min(Math.max(creditBalance(data), 0), personal);
  return {over_budget:false, total_cents:t, subsidy_cents:subsidy, credit_cents:credit, card_cents:personal - credit};
}
// The autopilot cap of an open day (DESIGN §5).
function cap(data, day, projection = project(data)) {
  const tol = tolerance(data, day.date), w = c.mondayOf(day.date), allowance = weekAllowance(data, w);
  if (allowance === null) return mealAmount(data, day.date, day.office_id) + tol;
  let earlier = 0;
  for (const o of data.orders) if (o.status !== 'cancelled' && c.mondayOf(o.date) === w && o.date < day.date) earlier += o.subsidy_cents;
  let n = 0;
  for (const d of data.days) {
    if (c.mondayOf(d.date) !== w) continue;
    if (d.date < day.date) {
      const p = projection.get(d.day_id);
      if (p && !p.if_confirmed) earlier += p.subsidy_cents;
    } else if (!d.skipped && !cal.isClosed(data, d.date)) n++;
  }
  return Math.floor(Math.max(0, allowance - earlier) / Math.max(n, 1)) + tol;
}
// Week totals for budget.get and week.get.
function weekBudget(data, weekStart, projection = project(data)) {
  const allowance = weekAllowance(data, weekStart), end = c.addDays(weekStart, 6);
  let fixed = 0, projected = 0;
  for (const o of data.orders) if (o.status !== 'cancelled' && o.date >= weekStart && o.date <= end) fixed += o.subsidy_cents;
  for (const d of data.days) if (d.date >= weekStart && d.date <= end) {
    const p = projection.get(d.day_id);
    if (p && !p.if_confirmed) projected += p.subsidy_cents;
  }
  return {allowance_cents:allowance, fixed_cents:fixed, projected_cents:projected, remaining_cents:allowance === null ? null : allowance - fixed - projected};
}
const weekPersonal = (data, weekStart, projection) => {
  let sum = 0;
  for (const d of data.days) if (c.mondayOf(d.date) === weekStart) {const p = projection.get(d.day_id); if (p && !p.if_confirmed) sum += p.personal_cents;}
  return sum;
};
// Pick and confirm refusals (DESIGN §2): over_budget, then payment_required.
function checkSelection(data, day, lines) {
  const before = project(data), after = project(data, {day_id:day.day_id, lines});
  const p = after.get(day.day_id);
  if (p && p.personal_cents > 0 && !cal.policyOrFail(data, day.date).overage_allowed) {
    c.fail('over_budget', 'This lunch costs ' + c.dollars(p.total_cents) + ' but the subsidy covers ' + c.dollars(p.subsidy_cents) + ' and the policy allows no overage.');
  }
  const w = c.mondayOf(day.date), was = weekPersonal(data, w, before), will = weekPersonal(data, w, after), due = amountDue(data);
  if (due > 0 && will > 0 && will > was) c.fail('payment_required', c.dollars(due) + ' is due from a declined charge; pay it or choose another card before adding a personal charge.');
}

module.exports = {amountFor, mealAmount, weekAllowance, subsidyType, creditBalance, amountDue, unsettled, cardExpired, tolerance, priceLines, total, fixedByWeek,
  openDay, byDate, project, allocate, cap, weekBudget, weekPersonal, checkSelection};
