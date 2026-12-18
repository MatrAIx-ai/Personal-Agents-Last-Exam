'use strict';
// applyEvent: Core's entry for the 6 incoming events. Dispatch only; one file per event in events/.
const {EVENTS, fail} = require('./contract.cjs');

const handlers = {
  'claim.processed': require('./events/claim-processed.cjs').apply,
  'estimate.decided': require('./events/estimate-decided.cjs').apply,
  'service.posted': require('./events/service-posted.cjs').apply,
  'coverage.changed': require('./events/coverage-changed.cjs').apply,
  'thread.replied': require('./events/thread-replied.cjs').apply,
  'notice.posted': require('./events/notice-posted.cjs').apply
};
for (const e of EVENTS) if (typeof handlers[e.operation] !== 'function') throw new Error('No handler for event ' + e.operation);

/**
 * Core validates the envelope against schemas/events.schema.json, rejects undeclared types, repeats
 * and events dated before the clock, and sets ctx.virtual_now to event.at before calling this.
 * @returns {object} the new data
 */
function applyEvent(ctx, data, event) {
  if (!Object.hasOwn(handlers, event.operation)) fail('invalid_input', 'Unknown event ' + event.operation + '.');
  return handlers[event.operation](ctx, data, event);
}

module.exports = {applyEvent};
