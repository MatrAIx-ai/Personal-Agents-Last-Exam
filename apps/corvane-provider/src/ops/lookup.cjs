'use strict';
/*
 * Procedure lookup.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 */
const {fail, ANSWERS, REASONS, LIMITS, normalizeTooth} = require('../contract.cjs');
const plan = require('../engine/plan.cjs');
const coverage = require('../engine/coverage.cjs');
const payable = require('../engine/payable.cjs');
const shared = require('./shared.cjs');
const {limitResult} = require('./benefits.cjs');

const EMPTY = {answer: null, answer_text: null, patient_pays_pct: null, limit: null, last_paid_date: null, payable: null,
  not_payable_reason: null, next_payable_date: null};

/** The lines as asked: each names a procedure of the list and, if anything, a tooth. */
function readLines(data, lines) {
  if (lines.length > LIMITS.lookup_lines) {
    fail('invalid_input', 'Look up at most ' + LIMITS.lookup_lines + ' lines at a time; this request has ' + lines.length + '.');
  }
  return lines.map((line, i) => {
    const procedure = data.procedures.find(p => p.id === line.procedure_id);
    if (!procedure) fail('invalid_input', 'Line ' + (i + 1) + ': ' + line.procedure_id + ' is not in the procedure list.');
    const tooth = normalizeTooth(line.tooth);
    if (tooth === false) fail('invalid_input', 'Line ' + (i + 1) + ': ' + line.tooth + ' is not a tooth; use 1-32 or A-T.');
    return {procedure, tooth};
  });
}

/** Whether the plan would pay on date, and the next date if not, as the line prints it. */
function payableOn(data, member, procedure, tooth, date) {
  const answer = payable.answer(data, member, procedure.id, tooth, date);
  return {payable: answer.payable, not_payable_reason: answer.reason && REASONS[answer.reason], next_payable_date: answer.next_date};
}

/** The answer other than figures that a line gets under version, or null when it gets figures. */
function answerKind(version, procedure, tooth) {
  const rule = version && plan.procedureRule(version, procedure.id);
  return !rule ? 'not_covered' : !rule.shown_online ? 'not_shown_online' : rule.tooth_required && tooth === null ? 'tooth_required' : null;
}

/**
 * A line for a member not covered on date: payable false and the reason. A member not yet effective
 * gets the next date only for a line that would get figures on the effective date.
 */
function uncoveredLine(data, member, memberPlan, procedure, tooth, date) {
  const line = {...EMPTY, ...payableOn(data, member, procedure, tooth, date)};
  if (coverage.statusOn(member, date) === 'not_yet_effective' && answerKind(plan.versionOn(memberPlan, member.effective_on), procedure, tooth)) {
    line.next_payable_date = null;
  }
  return line;
}

/**
 * One answered line for a member covered on date. The four kinds of answer are tried in this order:
 * not covered, not shown online, tooth required, figures.
 */
function answerLine(data, member, version, viewId, procedure, tooth, date) {
  const kind = answerKind(version, procedure, tooth);
  if (kind) return {...EMPTY, answer: kind, answer_text: ANSWERS[kind]};
  const rule = plan.procedureRule(version, procedure.id);
  const pct = plan.corvanePct(version, viewId, procedure);
  return {
    ...EMPTY,
    answer: 'figures',
    patient_pays_pct: pct === null ? null : 100 - pct,
    limit: limitResult(rule.limit),
    last_paid_date: payable.lastPaidDate(data, member.id, procedure.id, tooth, date),
    ...payableOn(data, member, procedure, tooth, date)
  };
}

/** procedures.lookup */
function lookup(ctx, data, args) {
  const member = shared.findMember(data, args.member_id);
  const memberPlan = data.plans.find(p => p.id === member.plan_id);
  const defaulted = [];
  const date = shared.dateInput(ctx, data, args, defaulted);
  const viewId = shared.viewInput(data, memberPlan, args, defaulted);
  const asked = readLines(data, args.lines ?? []);
  const covered = coverage.statusOn(member, date) === 'active';
  const version = plan.versionOn(memberPlan, date);
  const lines = asked.map(({procedure, tooth}) => ({
    procedure: {id: procedure.id, name: procedure.name},
    tooth,
    ...(covered ? answerLine(data, member, version, viewId, procedure, tooth, date)
      : uncoveredLine(data, member, memberPlan, procedure, tooth, date))
  }));
  return {
    data,
    result: {
      member: shared.memberEcho(data, member, date),
      date,
      network: shared.viewRef(data, viewId),
      defaulted,
      procedures: data.procedures.map(p => ({id: p.id, name: p.name})),
      lines
    }
  };
}

module.exports = {lookup};
