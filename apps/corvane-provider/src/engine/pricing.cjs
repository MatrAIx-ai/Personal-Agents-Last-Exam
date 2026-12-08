'use strict';
/*
 * Line-by-line pricing of a claim or an estimate. The top of the engine: uses dates, plan, payable
 * and totals.
 */
const dates = require('./dates.cjs');
const plans = require('./plan.cjs');
const payable = require('./payable.cjs');
const totals = require('./totals.cjs');

/**
 * @typedef {object} PricedLine the priced fields of a claims[]/estimates[] line
 * @property {'paid'|'denied'} outcome
 * @property {number} allowed_cents
 * @property {number} deductible_cents
 * @property {number} paid_cents what Corvane pays (claim) or would pay (estimate)
 * @property {number} patient_cents allowed_cents - paid_cents
 * @property {import('./payable.cjs').ReasonCode|null} reason denied lines: the first failed check
 * @property {'annual_max'|'ortho_max'|null} note paid lines whose payment a maximum reduced (keys of contract.NOTES)
 */

/**
 * Prices lines in order under a view, as of date. Per line: payable.check (lines paid earlier in this
 * call count toward limits); a failure is denied with all amounts 0. Otherwise allowed = min(fee,
 * plan allowed); the deductible left (if the rule applies it) comes off first; Corvane pays
 * floor((rest * pct + 50) / 100), capped by the annual maximum left (orthodontic lines: by the
 * orthodontic lifetime maximum left, and they do not use the annual maximum); the line's deductible
 * and payment then count for the next line. A line the cap cuts to zero is still paid, and counts
 * toward limits. What is left is counted over the benefit year containing date, from every paid line
 * in it. Nothing in data changes.
 * @param {object} data the seed
 * @param {object} member seed members[] entry
 * @param {string} viewId a view of the member's plan
 * @param {string} date date_of_service or planned_date
 * @param {{procedure_id: string, tooth?: string, fee_cents: number}[]} lines claim or estimate lines
 * @returns {PricedLine[]} one per line, same order
 */
function price(data, member, viewId, date, lines) {
  const plan = data.plans.find(p => p.id === member.plan_id);
  const version = plans.versionOn(plan, date);
  const used = totals.usage(data, member, dates.benefitYear(date, plan.benefit_year_start_month));
  const paidEarlier = [];
  return lines.map(line => {
    const tooth = line.tooth ?? null;
    const check = payable.check(data, member, line.procedure_id, tooth, date, paidEarlier);
    if (!check.payable) {
      return {outcome: 'denied', allowed_cents: 0, deductible_cents: 0, paid_cents: 0, patient_cents: 0, reason: check.reason, note: null};
    }
    const procedure = data.procedures.find(p => p.id === line.procedure_id);
    const rule = plans.procedureRule(version, procedure.id);
    const left = totals.remaining(version.views[viewId], used);
    const allowed = Math.min(line.fee_cents, plans.allowedCents(rule, viewId));
    const deductible = rule.deductible_applies ? Math.min(allowed, left.deductible_remaining_cents) : 0;
    const uncapped = Math.floor(((allowed - deductible) * plans.corvanePct(version, viewId, procedure) + 50) / 100);
    const max = procedure.orthodontic ? left.ortho_remaining_cents : left.annual_max_remaining_cents;
    const paid = Math.min(uncapped, max);
    used.deductible_paid_member_cents += deductible;
    used.deductible_paid_family_cents += deductible;
    if (procedure.orthodontic) used.ortho_lifetime_paid_cents += paid;
    else used.annual_max_used_cents += paid;
    paidEarlier.push({date, procedure_id: procedure.id, tooth});
    const note = paid < uncapped ? (procedure.orthodontic ? 'ortho_max' : 'annual_max') : null;
    return {outcome: 'paid', allowed_cents: allowed, deductible_cents: deductible, paid_cents: paid, patient_cents: allowed - paid,
      reason: null, note};
  });
}

module.exports = {price};
