'use strict';
/*
 * Event claim.processed. Payload, effect and errors: EVENTS in src/contract.cjs.
 * apply(ctx, data, event) -> data. ctx.virtual_now equals event.at while it runs; ctx.role is infra.
 * Throw not_found / invalid_input as listed; Core then validates the result (seed schema and
 * validateSeed), so the handler does not repeat those checks. The steps are those of
 * estimate.decided too (pricing-shared.cjs).
 */
const {decide} = require('./pricing-shared.cjs');

/** A received claim is priced as of its date of service and becomes processed; any other claim stays unchanged. */
const CLAIM = {list: 'claims', idKey: 'claim_id', noun: 'claim', date: 'date_of_service', open: 'received',
  status: 'processed', at: 'processed_at'};

function apply(ctx, data, event) {
  return decide(data, event, CLAIM);
}

module.exports = {apply};
