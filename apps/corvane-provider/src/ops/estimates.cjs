'use strict';
/*
 * Estimates.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 * Nothing here prices a line: estimate.decided stores the amounts, and the reads show what is stored
 * (a denied line shows its reason and no amounts; see workflow-shared.cjs).
 * The stored status is pending, answered or cancelled; expired is derived on every read.
 */
const {fail, nextId, ENUMS, ID_PREFIX, LIMITS} = require('../contract.cjs');
const {localDate, addDays} = require('../engine/dates.cjs');
const {ref, viewRef, findMember, memberRef, today} = require('./shared.cjs');
const {allIds} = require('../model.cjs');
const {newestFirst, checkRequest, resultLines, resultTotals} = require('./workflow-shared.cjs');

const PAY = 'corvane_would_pay_cents', OWE = 'patient_would_owe_cents';

/** The last day an answered estimate is valid: the decision's local date plus 180 days; null before a decision. */
function validUntil(data, estimate) {
  if (estimate.decided_at === undefined) return null;
  return addDays(localDate(estimate.decided_at, data.timezone), LIMITS.estimate_valid_days);
}

/** The status a read returns: the stored one, or expired once an answered estimate's valid_until is before today. */
function estimateStatus(data, estimate, day) {
  return estimate.status === 'answered' && validUntil(data, estimate) < day ? 'expired' : estimate.status;
}

function findEstimate(data, estimateId) {
  const estimate = data.estimates.find(e => e.id === estimateId);
  if (!estimate) fail('not_found', 'No estimate has the ID ' + estimateId + '.');
  return estimate;
}

/** The head of an estimate, shared by the list row and the detail. */
function estimateHead(data, estimate, day) {
  return {
    estimate_id: estimate.id,
    member: memberRef(data.members.find(m => m.id === estimate.member_id)),
    provider: ref(data.practice.providers, estimate.provider_id),
    planned_date: estimate.planned_date,
    status: estimateStatus(data, estimate, day),
    requested_at: estimate.requested_at
  };
}

function estimateResult(data, estimate, day) {
  return {
    ...estimateHead(data, estimate, day),
    cancelled_at: estimate.cancelled_at ?? null,
    decided_at: estimate.decided_at ?? null,
    valid_until: validUntil(data, estimate),
    network: estimate.network_id === undefined ? null : viewRef(data, estimate.network_id),
    lines: resultLines(data, estimate, PAY, OWE),
    totals: resultTotals(estimate, estimate.status === 'answered', PAY, OWE)
  };
}

/** estimates.list: status filters on the status a read returns, so answered excludes expired. */
function list(ctx, data, args) {
  if (args.status !== undefined && !ENUMS.estimate_status.includes(args.status)) {
    fail('invalid_input', 'Status must be pending, answered, cancelled or expired.');
  }
  if (args.member_id !== undefined) findMember(data, args.member_id);
  const day = today(ctx, data);
  const estimates = data.estimates.filter(e => (args.status === undefined || estimateStatus(data, e, day) === args.status) &&
    (args.member_id === undefined || e.member_id === args.member_id));
  return {
    data,
    result: {
      estimates: newestFirst(estimates, e => e.requested_at).map(estimate => {
        const totals = resultTotals(estimate, estimate.status === 'answered', PAY, OWE);
        return {...estimateHead(data, estimate, day), valid_until: validUntil(data, estimate),
          fee_cents: totals.fee_cents, [PAY]: totals[PAY], [OWE]: totals[OWE]};
      })
    }
  };
}

/** estimates.get */
function get(ctx, data, args) {
  return {data, result: {estimate: estimateResult(data, findEstimate(data, args.estimate_id), today(ctx, data))}};
}

/** estimates.request: a new pending estimate; the same request sent twice is stored twice. */
function request(ctx, data, args) {
  const lines = checkRequest(data, args, args.planned_date);
  const estimate = {
    id: nextId(ID_PREFIX.estimate, allIds(data)),
    member_id: args.member_id,
    provider_id: args.provider_id,
    planned_date: args.planned_date,
    status: 'pending',
    requested_at: ctx.virtual_now,
    lines
  };
  data.estimates.push(estimate);
  return {data, result: {estimate: estimateResult(data, estimate, today(ctx, data))}};
}

/** estimates.cancel: only a pending estimate. */
function cancel(ctx, data, args) {
  const estimate = findEstimate(data, args.estimate_id);
  const day = today(ctx, data);
  const status = estimateStatus(data, estimate, day);
  if (status !== 'pending') fail('invalid_state', 'Estimate ' + estimate.id + ' is ' + status + '; only a pending estimate can be cancelled.');
  estimate.status = 'cancelled';
  estimate.cancelled_at = ctx.virtual_now;
  return {data, result: {estimate: estimateResult(data, estimate, day)}};
}

module.exports = {list, get, request, cancel};
