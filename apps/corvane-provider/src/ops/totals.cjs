'use strict';
/*
 * Totals and Service history.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 */
const {fail, benefitYearType} = require('../contract.cjs');
const dates = require('../engine/dates.cjs');
const plan = require('../engine/plan.cjs');
const coverage = require('../engine/coverage.cjs');
const history = require('../engine/history.cjs');
const engineTotals = require('../engine/totals.cjs');
const shared = require('./shared.cjs');

/** What is used and what is left in each view, by the version in force on day. */
function figures(data, member, memberPlan, year, day) {
  const version = plan.versionOn(memberPlan, day);
  if (!version) return null;
  const used = engineTotals.usage(data, member, year);
  return {
    ...used,
    views: plan.viewIds(memberPlan).map(viewId => {
      const view = version.views[viewId];
      const left = engineTotals.remaining(view, used);
      return {
        network: shared.viewRef(data, viewId),
        annual_max_cents: view.annual_max_cents,
        annual_max_remaining_cents: left.annual_max_remaining_cents,
        deductible_individual_cents: view.deductible_individual_cents,
        deductible_family_cents: view.deductible_family_cents,
        deductible_remaining_cents: left.deductible_remaining_cents,
        ortho_lifetime_max_cents: view.ortho ? view.ortho.lifetime_max_cents : null,
        ortho_remaining_cents: left.ortho_remaining_cents
      };
    })
  };
}

/** totals.get */
function totals(ctx, data, args) {
  const member = shared.findMember(data, args.member_id);
  const memberPlan = data.plans.find(p => p.id === member.plan_id);
  const startMonth = memberPlan.benefit_year_start_month;
  if (args.benefit_year !== undefined && !(args.benefit_year >= 1900 && args.benefit_year <= 2100)) {
    fail('invalid_input', 'The benefit year must be a year from 1900 to 2100.');
  }
  const defaulted = [];
  const date = shared.dateInput(ctx, data, args, defaulted);
  let year;
  if (args.benefit_year === undefined) {
    defaulted.push('benefit_year');
    year = dates.benefitYear(date, startMonth);
  } else {
    year = dates.benefitYearStarting(args.benefit_year, startMonth);
  }
  // The figures of the version in force on date, or on the nearest day of the benefit year asked for.
  const day = date < year.start ? year.start : date > year.end ? year.end : date;
  const covered = coverage.statusOn(member, date) === 'active';
  return {
    data,
    result: {
      member: shared.memberEcho(data, member, date),
      date,
      network: null,
      defaulted,
      benefit_year: {type: benefitYearType(startMonth), start: year.start, end: year.end},
      figures: covered ? figures(data, member, memberPlan, year, day) : null
    }
  };
}

/** history.list */
function list(ctx, data, args) {
  const member = shared.findMember(data, args.member_id);
  const from = args.from ?? null, to = args.to ?? null;
  if (from !== null && to !== null && from > to) fail('invalid_input', 'The from date is after the to date.');
  const date = shared.today(ctx, data);
  const lines = history.paidLines(data, member.id)
    .filter(l => (from === null || l.date >= from) && (to === null || l.date <= to))
    .map(l => ({date: l.date, procedure: shared.ref(data.procedures, l.procedure_id), tooth: l.tooth,
      allowed_cents: l.allowed_cents, deductible_cents: l.deductible_cents, paid_cents: l.paid_cents}));
  return {data, result: {member: shared.memberEcho(data, member, date), date, network: null, defaulted: [], from, to, lines}};
}

module.exports = {totals, history: list};
