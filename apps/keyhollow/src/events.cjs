'use strict';
// Infra events: actions of outside actors whose timing the Task decides. Each area
// module owns its handlers; this file only dispatches.
const {fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const AREAS = require('./areas/index.cjs');
const {sweep} = require('./core/cleanup.cjs');

const HANDLERS = Object.assign({}, ...AREAS.map(a => a.EVENTS || {}));

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) fail('invalid_event', 'Unsupported operation.');
  HANDLERS[event.operation](ctx, sweep(data, event.at), event.payload, event.at);
  log(ctx, 'keyhollow.event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, HANDLERS};
