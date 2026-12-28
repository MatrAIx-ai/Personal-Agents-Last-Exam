'use strict';
/*
 * Benefits summary and Limitations and exclusions.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 */
const {fail, ANSWERS, CATEGORIES, PANELS, limitText} = require('../contract.cjs');
const plan = require('../engine/plan.cjs');
const coverage = require('../engine/coverage.cjs');
const shared = require('./shared.cjs');

/** A rule's limit as the reads return it (contract LIMIT): every key present, the printed form in text. */
function limitResult(limit) {
  return {
    period: limit.period,
    count: limit.period === 'none' ? null : limit.count,
    months: limit.period === 'rolling_months' ? limit.months : null,
    per: limit.per,
    min_age: limit.min_age ?? null,
    max_age: limit.max_age ?? null,
    text: limitText(limit)
  };
}

const versionRef = version => (version ? {id: version.id, effective_from: version.effective_from} : null);

/** One of the insurer's common services on the summary: its limit, or why none is shown. */
function commonService(data, version, procedureId) {
  const rule = plan.procedureRule(version, procedureId);
  const procedure = shared.ref(data.procedures, procedureId);
  if (!rule) return {procedure, answer: 'not_covered', answer_text: ANSWERS.not_covered, limit: null};
  if (!rule.shown_online) return {procedure, answer: 'not_shown_online', answer_text: ANSWERS.not_shown_online, limit: null};
  return {procedure, answer: 'figures', answer_text: null, limit: limitResult(rule.limit)};
}

function figures(data, version, viewId) {
  const view = version.views[viewId];
  return {
    annual_max_cents: view.annual_max_cents,
    deductible_individual_cents: view.deductible_individual_cents,
    deductible_family_cents: view.deductible_family_cents,
    categories: Object.entries(CATEGORIES).map(([id, name]) => ({id, name, corvane_pays_pct: view.category_pct[id]})),
    common_services: data.insurer.common_service_ids.map(id => commonService(data, version, id)),
    ortho: view.ortho ? {corvane_pays_pct: view.ortho.pct, lifetime_max_cents: view.ortho.lifetime_max_cents,
      age_limit: view.ortho.age_limit ?? null, payment: view.ortho.payment} : null
  };
}

/** benefits.summary */
function summary(ctx, data, args) {
  const member = shared.findMember(data, args.member_id);
  const memberPlan = data.plans.find(p => p.id === member.plan_id);
  const defaulted = [];
  const date = shared.dateInput(ctx, data, args, defaulted);
  const viewId = shared.viewInput(data, memberPlan, args, defaulted);
  const version = plan.versionOn(memberPlan, date);
  const covered = coverage.statusOn(member, date) === 'active';
  return {
    data,
    result: {
      member: shared.memberEcho(data, member, date),
      date,
      network: shared.viewRef(data, viewId),
      defaulted,
      views: shared.views(data, memberPlan),
      plan_version: versionRef(version),
      figures: covered && version ? figures(data, version, viewId) : null
    }
  };
}

/** benefits.panel */
function panel(ctx, data, args) {
  const member = shared.findMember(data, args.member_id);
  if (!Object.hasOwn(PANELS, args.panel)) {
    fail('invalid_input', 'The panel ' + args.panel + ' is not one of: ' + Object.keys(PANELS).join(', ') + '.');
  }
  const defaulted = [];
  const date = shared.dateInput(ctx, data, args, defaulted);
  const version = plan.versionOn(data.plans.find(p => p.id === member.plan_id), date);
  return {
    data,
    result: {
      member: shared.memberEcho(data, member, date),
      date,
      network: null,
      defaulted,
      plan_version: versionRef(version),
      panel: {id: args.panel, title: PANELS[args.panel], text: version ? version.panels[args.panel] : null}
    }
  };
}

module.exports = {summary, panel, limitResult};
