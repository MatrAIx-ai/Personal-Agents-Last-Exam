'use strict';
/*
 * Claims.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 * Nothing here prices a line: claim.processed stores the amounts, and the reads show what is stored
 * (a denied line shows its reason and no amounts; see workflow-shared.cjs).
 */
const {fail, nextId, printDate, ENUMS, ID_PREFIX} = require('../contract.cjs');
const {ref, viewRef, findMember, memberRef, today} = require('./shared.cjs');
const {allIds} = require('../model.cjs');
const {newestFirst, checkRequest, resultLines, resultTotals} = require('./workflow-shared.cjs');

const PAY = 'corvane_paid_cents', OWE = 'patient_owes_cents';

function findClaim(data, claimId) {
  const claim = data.claims.find(c => c.id === claimId);
  if (!claim) fail('not_found', 'No claim has the ID ' + claimId + '.');
  return claim;
}

/** The head of a claim, shared by the list row and the detail. */
function claimHead(data, claim) {
  return {
    claim_id: claim.id,
    member: memberRef(data.members.find(m => m.id === claim.member_id)),
    provider: ref(data.practice.providers, claim.provider_id),
    date_of_service: claim.date_of_service,
    status: claim.status,
    submitted_at: claim.submitted_at
  };
}

function claimResult(data, claim) {
  return {
    ...claimHead(data, claim),
    voided_at: claim.voided_at ?? null,
    processed_at: claim.processed_at ?? null,
    network: claim.network_id === undefined ? null : viewRef(data, claim.network_id),
    lines: resultLines(data, claim, PAY, OWE),
    totals: resultTotals(claim, claim.status === 'processed', PAY, OWE)
  };
}

/** claims.list */
function list(ctx, data, args) {
  if (args.status !== undefined && !ENUMS.claim_status.includes(args.status)) {
    fail('invalid_input', 'Status must be received, processed or voided.');
  }
  if (args.member_id !== undefined) findMember(data, args.member_id);
  const claims = data.claims.filter(c => (args.status === undefined || c.status === args.status) &&
    (args.member_id === undefined || c.member_id === args.member_id));
  return {
    data,
    result: {
      claims: newestFirst(claims, c => c.submitted_at).map(claim => {
        const totals = resultTotals(claim, claim.status === 'processed', PAY, OWE);
        return {...claimHead(data, claim), fee_cents: totals.fee_cents, [PAY]: totals[PAY], [OWE]: totals[OWE]};
      })
    }
  };
}

/** claims.get */
function get(ctx, data, args) {
  return {data, result: {claim: claimResult(data, findClaim(data, args.claim_id))}};
}

/**
 * claims.submit: a new received claim; the same claim sent twice is stored twice. A claim is for a
 * completed visit: a date of service after today is refused before the member, provider and line checks.
 */
function submit(ctx, data, args) {
  const day = today(ctx, data);
  if (args.date_of_service > day) fail('invalid_input', 'Date of service is after today, ' + printDate(day) + '; a claim is for a completed visit.');
  const lines = checkRequest(data, args, args.date_of_service);
  const claim = {
    id: nextId(ID_PREFIX.claim, allIds(data)),
    member_id: args.member_id,
    provider_id: args.provider_id,
    date_of_service: args.date_of_service,
    status: 'received',
    submitted_at: ctx.virtual_now,
    lines
  };
  data.claims.push(claim);
  return {data, result: {claim: claimResult(data, claim)}};
}

/** claims.void: only a received claim. */
function voidClaim(ctx, data, args) {
  const claim = findClaim(data, args.claim_id);
  if (claim.status !== 'received') {
    fail('invalid_state', 'Claim ' + claim.id + ' is ' + claim.status + '; only a received claim can be voided.');
  }
  claim.status = 'voided';
  claim.voided_at = ctx.virtual_now;
  return {data, result: {claim: claimResult(data, claim)}};
}

module.exports = {list, get, submit, void: voidClaim};
