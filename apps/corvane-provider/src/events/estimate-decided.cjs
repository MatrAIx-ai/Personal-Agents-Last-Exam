'use strict';
/*
 * Event estimate.decided. Payload, effect and errors: EVENTS in src/contract.cjs.
 * apply(ctx, data, event) -> data. ctx.virtual_now equals event.at while it runs; ctx.role is infra.
 * Throw not_found / invalid_input as listed; Core then validates the result (seed schema and
 * validateSeed), so the handler does not repeat those checks. The steps are those of
 * claim.processed too (pricing-shared.cjs).
 */
const {decide} = require('./pricing-shared.cjs');

/**
 * A pending estimate is priced as a claim on its planned date would be and becomes answered; any other
 * estimate stays unchanged. No total changes, because an estimate's lines never join the history.
 * valid_until is derived from decided_at on every read.
 */
const ESTIMATE = {list: 'estimates', idKey: 'estimate_id', noun: 'estimate', date: 'planned_date', open: 'pending',
  status: 'answered', at: 'decided_at'};

function apply(ctx, data, event) {
  return decide(data, event, ESTIMATE);
}

module.exports = {apply};
