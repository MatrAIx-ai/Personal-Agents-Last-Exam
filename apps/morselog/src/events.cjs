'use strict';
// Infra events. Core applies each event at its `at` time (ctx.virtual_now === event.at), keys idempotency
// by event_id, and commits nothing when a handler throws.
const biometrics = require('./biometrics.cjs');
const catalog = require('./catalog.cjs');
const {APP, fail} = require('./common.cjs');

const HANDLERS = {
  [APP + '.biometrics.imported']: biometrics.importReadings,   // a device batch, refused whole if any reading is implausible
  [APP + '.catalog.corrected']: catalog.applyCorrection        // the next version of a catalog food
};

function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) fail('invalid_event', 'Unsupported event operation.');
  return handler(ctx, data, event);
}

module.exports = {applyEvent};
