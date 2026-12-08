'use strict';
/*
 * What a member has used in a benefit year, and what is left in each view. Depends on dates, plan
 * and history. Nothing here is stored: totals are sums over history.paidLines.
 */
const history = require('./history.cjs');

/**
 * @typedef {object} Usage
 * @property {number} annual_max_used_cents paid_cents of the member's non-orthodontic lines in the year
 * @property {number} deductible_paid_member_cents deductible_cents of the member's lines in the year
 * @property {number} deductible_paid_family_cents the same over every member of the family
 * @property {number} ortho_lifetime_paid_cents paid_cents of all the member's orthodontic lines, any year
 */

/**
 * Sums the member's paid lines dated inside the benefit year (whatever their date relative to today).
 * @param {object} data the seed
 * @param {object} member seed members[] entry
 * @param {{start: string, end: string}} year a dates.benefitYear() result
 * @returns {Usage}
 */
function usage(data, member, year) {
  const orthodontic = new Set(data.procedures.filter(p => p.orthodontic).map(p => p.id));
  const inYear = line => line.date >= year.start && line.date <= year.end;
  const used = {annual_max_used_cents: 0, deductible_paid_member_cents: 0, deductible_paid_family_cents: 0, ortho_lifetime_paid_cents: 0};
  for (const line of history.paidLines(data, member.id)) {
    const ortho = orthodontic.has(line.procedure_id);
    if (ortho) used.ortho_lifetime_paid_cents += line.paid_cents;
    if (!inYear(line)) continue;
    if (!ortho) used.annual_max_used_cents += line.paid_cents;
    used.deductible_paid_member_cents += line.deductible_cents;
  }
  for (const id of history.familyIds(data, member)) {
    for (const line of history.paidLines(data, id)) if (inYear(line)) used.deductible_paid_family_cents += line.deductible_cents;
  }
  return used;
}

/**
 * What is left under one view's figures, never below zero: annual maximum less used; the lesser of
 * (individual deductible less the member's) and (family deductible less the family's); orthodontic
 * lifetime maximum less the orthodontic paid (null when the view has no orthodontic benefit).
 * @param {object} figures versions[].views[viewId]
 * @param {Usage} used
 * @returns {{annual_max_remaining_cents: number, deductible_remaining_cents: number, ortho_remaining_cents: number|null}}
 */
function remaining(figures, used) {
  const left = cents => Math.max(0, cents);
  return {
    annual_max_remaining_cents: left(figures.annual_max_cents - used.annual_max_used_cents),
    deductible_remaining_cents: left(Math.min(figures.deductible_individual_cents - used.deductible_paid_member_cents,
      figures.deductible_family_cents - used.deductible_paid_family_cents)),
    ortho_remaining_cents: figures.ortho ? left(figures.ortho.lifetime_max_cents - used.ortho_lifetime_paid_cents) : null
  };
}

module.exports = {usage, remaining};
