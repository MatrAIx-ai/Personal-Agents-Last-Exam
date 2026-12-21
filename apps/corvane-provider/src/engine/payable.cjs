'use strict';
/*
 * Whether a procedure is payable for a member on a date, and the next date it would be. Depends on
 * dates, plan, coverage and history.
 *
 * The five checks run in this order and the first failure is the reason (the keys of
 * contract.REASONS): coverage (covered on the date), not_covered (the version in force has a rule),
 * age (age on the date inside the rule's age band; orthodontic procedures use the age on the
 * member's earliest paid orthodontic line, if any), waiting (Covered since + waiting_months has
 * passed), limit (one more paid line on the date keeps the procedure's group within its limit).
 * Payable ignores the deductible and the annual maximum.
 */
const dates = require('./dates.cjs');
const plans = require('./plan.cjs');
const coverage = require('./coverage.cjs');
const history = require('./history.cjs');

/** At most this many candidate dates are re-checked; equal to contract.LIMITS.next_date_rounds (a test checks). */
const ROUNDS = 50;

/**
 * @typedef {'coverage'|'not_covered'|'age'|'waiting'|'limit'} ReasonCode
 * @typedef {{date: string, procedure_id: string, tooth: string|null}} LineRef a paid line, or one
 *   priced earlier in the same claim (history.PaidLine fits)
 */

const planOf = (data, member) => data.plans.find(p => p.id === member.plan_id);
const isOrthodontic = (data, procedureId) => data.procedures.some(p => p.id === procedureId && p.orthodontic);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const inBand = (limit, age) => (limit.min_age == null || age >= limit.min_age) && (limit.max_age == null || age <= limit.max_age);
const asLine = l => ({date: l.date, procedure_id: l.procedure_id, tooth: l.tooth ?? null});

/** The lines of one group: the procedure's, and only that tooth's when tooth is not undefined. */
const groupOf = (lines, procedureId, tooth) =>
  lines.filter(l => l.procedure_id === procedureId && (tooth === undefined || l.tooth === tooth));

/** The day orthodontic treatment starts: the earliest of date and the orthodontic lines among lines. */
function treatmentStart(data, lines, date) {
  let start = date;
  for (const l of lines) if (l.date < start && isOrthodontic(data, l.procedure_id)) start = l.date;
  return start;
}

/**
 * groupHolds on a known treatment start: start is the day orthodontic treatment starts (every line's
 * age is taken on it), or null when each line's age is taken on its own date.
 */
function replay(plan, member, lines, start) {
  const sorted = lines.slice().sort(byDate);
  for (let i = 0; i < sorted.length; i++) {
    const line = sorted[i];
    const version = plans.versionOn(plan, line.date);
    const rule = version && plans.procedureRule(version, line.procedure_id);
    if (!rule) continue;
    const limit = rule.limit;
    if (!inBand(limit, dates.ageOn(member.date_of_birth, start || line.date))) return {ok: false, reason: 'age', line};
    if (limit.period === 'none') continue;
    const yearStart = limit.period === 'benefit_year' ? dates.benefitYear(line.date, plan.benefit_year_start_month).start : null;
    let count = 0;
    for (let j = 0; j <= i; j++) {
      const earlier = sorted[j].date;
      if (limit.period === 'lifetime' || (yearStart !== null && earlier >= yearStart) ||
        (limit.period === 'rolling_months' && dates.addMonths(earlier, limit.months) > line.date)) count++;
    }
    if (count > limit.count) return {ok: false, reason: 'limit', line};
  }
  return {ok: true};
}

/** check() on the member's paid lines given (history plus the lines of the claim being priced). */
function checkLines(data, member, procedureId, tooth, date, lines) {
  if (coverage.statusOn(member, date) !== 'active') return {payable: false, reason: 'coverage'};
  const plan = planOf(data, member);
  const version = plans.versionOn(plan, date);
  const rule = version && plans.procedureRule(version, procedureId);
  if (!rule) return {payable: false, reason: 'not_covered'};
  const start = isOrthodontic(data, procedureId) ? treatmentStart(data, lines, date) : null;
  if (!inBand(rule.limit, dates.ageOn(member.date_of_birth, start || date))) return {payable: false, reason: 'age'};
  if (date < dates.addMonths(coverage.coveredSince(member), rule.waiting_months)) return {payable: false, reason: 'waiting'};
  const limit = rule.limit;
  if (limit.period !== 'none' && !(limit.per === 'tooth' && tooth === null)) {
    const group = groupOf(lines, procedureId, limit.per === 'tooth' ? tooth : undefined);
    group.push({date, procedure_id: procedureId, tooth});
    const held = replay(plan, member, group, start);
    if (!held.ok) return {payable: false, reason: held.reason};
  }
  return {payable: true};
}

/**
 * The next date the failed check allows, by the version in force on day, or null. Candidates only
 * move forward.
 */
function candidate(data, plan, member, procedureId, tooth, day, reason, lines) {
  let next = null;
  if (reason === 'coverage') {
    if (coverage.statusOn(member, day) === 'not_yet_effective') next = member.effective_on;
  } else if (reason !== 'not_covered') {
    const rule = plans.procedureRule(plans.versionOn(plan, day), procedureId);
    const limit = rule.limit;
    if (reason === 'age') {
      const start = isOrthodontic(data, procedureId) ? treatmentStart(data, lines, day) : day;
      if (limit.min_age != null && dates.ageOn(member.date_of_birth, start) < limit.min_age) {
        next = dates.birthday(member.date_of_birth, limit.min_age);
      }
    } else if (reason === 'waiting') {
      next = dates.addMonths(coverage.coveredSince(member), rule.waiting_months);
    } else if (limit.period === 'benefit_year') {
      next = dates.addDays(dates.benefitYear(day, plan.benefit_year_start_month).end, 1);
    } else if (limit.period === 'rolling_months') {
      for (const l of groupOf(lines, procedureId, limit.per === 'tooth' ? tooth : undefined)) {
        const out = dates.addMonths(l.date, limit.months);
        if (out > day && (next === null || out < next)) next = out;
      }
    }
  }
  return next !== null && next > day ? next : null;
}

/**
 * The five checks on one date. A group is the member's paid lines of the procedure (of the same
 * tooth when the limit is per tooth), from any office; lines dated after date count too. When the
 * limit is per tooth and tooth is null, the limit check is skipped.
 * @param {object} data the seed
 * @param {object} member seed members[] entry
 * @param {string} procedureId
 * @param {string|null} tooth normalized tooth
 * @param {string} date 'YYYY-MM-DD'
 * @param {LineRef[]} [extraLines] lines paid earlier in the claim being priced; they count as history
 * @returns {{payable: true}|{payable: false, reason: ReasonCode}}
 */
function check(data, member, procedureId, tooth, date, extraLines = []) {
  const lines = [...history.paidLines(data, member.id), ...extraLines.map(asLine)];
  return checkLines(data, member, procedureId, tooth ?? null, date, lines);
}

/**
 * check() plus, when not payable, the next date on which all five checks pass: the earliest of the
 * failed check's candidate (coverage: effective_on when not yet effective; age: the birthday that
 * reaches min_age; waiting: Covered since + waiting_months; limit: next benefit year start, or the
 * earliest date a group line leaves the rolling window) and the next version's start, re-checked
 * on that day and searched onward. null when there is no candidate, the candidate is after
 * terminated_on, or after 50 rounds.
 * @param {object} data
 * @param {object} member
 * @param {string} procedureId
 * @param {string|null} tooth
 * @param {string} date
 * @returns {{payable: boolean, reason: ReasonCode|null, next_date: string|null}}
 */
function answer(data, member, procedureId, tooth, date) {
  tooth = tooth ?? null;
  const lines = history.paidLines(data, member.id);
  const first = checkLines(data, member, procedureId, tooth, date, lines);
  if (first.payable) return {payable: true, reason: null, next_date: null};
  const plan = planOf(data, member);
  let day = date, reason = first.reason;
  for (let round = 0; round < ROUNDS; round++) {
    const own = candidate(data, plan, member, procedureId, tooth, day, reason, lines);
    const version = plans.nextVersionStart(plan, day);
    const next = own === null ? version : version === null || own < version ? own : version;
    if (next === null || (member.terminated_on != null && next > member.terminated_on)) break;
    const result = checkLines(data, member, procedureId, tooth, next, lines);
    if (result.payable) return {payable: false, reason: first.reason, next_date: next};
    day = next;
    reason = result.reason;
  }
  return {payable: false, reason: first.reason, next_date: null};
}

/**
 * The latest date on or before date on which the procedure was paid for the member: for that tooth
 * when tooth is given, else for any tooth.
 * @param {object} data
 * @param {string} memberId
 * @param {string} procedureId
 * @param {string|null} tooth
 * @param {string} date
 * @returns {string|null} 'YYYY-MM-DD'
 */
function lastPaidDate(data, memberId, procedureId, tooth, date) {
  for (const l of history.paidLines(data, memberId)) {
    if (l.procedure_id === procedureId && l.date <= date && (tooth == null || l.tooth === tooth)) return l.date;
  }
  return null;
}

/**
 * Replays one group in date order against the rule in force on each line's date. Each line's age
 * (for an orthodontic procedure, the age on the member's earliest paid orthodontic line, the day
 * treatment started) must be inside that rule's age band, so orthodontic instalments paid after
 * the member's age leaves the band still hold. No line may exceed the count in its window
 * (benefit year; rolling months, where an earlier line is inside when its date plus the months is
 * after the later date; or lifetime). The same function answers check()'s limit step and seed
 * validation step 5.
 * @param {object} data
 * @param {object} member
 * @param {LineRef[]} lines the group's lines, any order
 * @returns {{ok: true}|{ok: false, reason: 'age'|'limit', line: LineRef}}
 */
function groupHolds(data, member, lines) {
  if (!lines.length) return {ok: true};
  const start = isOrthodontic(data, lines[0].procedure_id)
    ? treatmentStart(data, [...history.paidLines(data, member.id), ...lines], lines[0].date) : null;
  return replay(planOf(data, member), member, lines, start);
}

module.exports = {check, answer, lastPaidDate, groupHolds};
