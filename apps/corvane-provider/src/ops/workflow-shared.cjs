'use strict';
/*
 * What the claims, estimates, threads and documents modules share.
 * newestFirst (list order), checkRequest (the checks of claims.submit and estimates.request) and
 * resultLines / resultTotals (a claim's or an estimate's lines and totals, under the amount names of each).
 */
const {fail, normalizeTooth, LIMITS} = require('../contract.cjs');
const {versionOn, procedureRule} = require('../engine/plan.cjs');
const {ref} = require('./shared.cjs');

/** A copy of items, newest first by time(item), an ISO date-time; at the same instant the later record comes first. */
function newestFirst(items, time) {
  return items.slice().reverse().sort((a, b) => Date.parse(time(b)) - Date.parse(time(a)));
}

/**
 * The checks of claims.submit and estimates.request, in the contract's order: the member exists, the
 * provider belongs to the practice, there are 1 to 10 lines, then for each line the procedure is in
 * the list, the tooth is a tooth, a tooth is given when the member's plan version on date requires
 * one, and the fee is positive. The first failure is invalid_input; operations.cjs has already
 * checked the date.
 * @returns {object[]} the lines to store: procedure_id, tooth (only when given, normalized), fee_cents
 */
function checkRequest(data, args, date) {
  const member = data.members.find(m => m.id === args.member_id);
  if (!member) fail('invalid_input', 'No member has the ID ' + args.member_id + '.');
  if (!data.practice.providers.some(p => p.id === args.provider_id)) {
    fail('invalid_input', 'The provider ' + args.provider_id + ' does not belong to this practice.');
  }
  if (args.lines.length < 1 || args.lines.length > LIMITS.request_lines) {
    fail('invalid_input', 'Give 1 to ' + LIMITS.request_lines + ' lines; this request has ' + args.lines.length + '.');
  }
  const version = versionOn(data.plans.find(p => p.id === member.plan_id), date);
  return args.lines.map((line, i) => {
    const procedure = data.procedures.find(p => p.id === line.procedure_id);
    if (!procedure) fail('invalid_input', 'Line ' + (i + 1) + ': ' + line.procedure_id + ' is not in the procedure list.');
    const where = 'Line ' + (i + 1) + ' (' + procedure.name + '): ';
    const tooth = normalizeTooth(line.tooth);
    if (tooth === false) fail('invalid_input', where + line.tooth.trim() + ' is not a tooth; use 1-32 or A-T.');
    const rule = version ? procedureRule(version, procedure.id) : null;
    if (rule && rule.tooth_required && tooth === null) fail('invalid_input', where + 'a tooth is required for this procedure.');
    if (line.fee_cents < 1) fail('invalid_input', where + 'the fee must be more than $0.00.');
    return {procedure_id: procedure.id, ...(tooth === null ? {} : {tooth}), fee_cents: line.fee_cents};
  });
}

/**
 * The lines of a claim or an estimate as its read returns them. pay and owe name the two amounts:
 * corvane_paid_cents / patient_owes_cents on a claim, corvane_would_pay_cents / patient_would_owe_cents
 * on an estimate. Amounts, outcome, reason and note are null until the line is priced. A denied line
 * has no allowed amount, so its four amounts are null and its reason says why.
 */
function resultLines(data, owner, pay, owe) {
  return owner.lines.map((line, i) => {
    const amount = key => (line.outcome === 'denied' ? null : (line[key] ?? null));
    return {
      line_no: i + 1,
      procedure: ref(data.procedures, line.procedure_id),
      tooth: line.tooth ?? null,
      fee_cents: line.fee_cents,
      outcome: line.outcome ?? null,
      allowed_cents: amount('allowed_cents'),
      deductible_cents: amount('deductible_cents'),
      [pay]: amount('paid_cents'),
      [owe]: amount('patient_cents'),
      reason: line.reason ?? null,
      note: line.note ?? null
    };
  });
}

/**
 * Sums over the lines; every amount but the fee is null while the lines are not priced. The fee adds up
 * every line; a denied line adds nothing to the other totals, whatever amounts it stores.
 */
function resultTotals(owner, priced, pay, owe) {
  const sum = key => owner.lines.reduce((total, line) =>
    total + (key !== 'fee_cents' && line.outcome === 'denied' ? 0 : line[key]), 0);
  const amount = key => (priced ? sum(key) : null);
  return {fee_cents: sum('fee_cents'), allowed_cents: amount('allowed_cents'), deductible_cents: amount('deductible_cents'),
    [pay]: amount('paid_cents'), [owe]: amount('patient_cents')};
}

module.exports = {newestFirst, checkRequest, resultLines, resultTotals};
