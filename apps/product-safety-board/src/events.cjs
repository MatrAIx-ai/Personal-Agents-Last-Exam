'use strict';
// Infra events. The six event types of the approved proposal are declared in contribution/contribution.json
// with status "declared"; none is implemented in this version, so every call returns not_implemented and
// changes nothing.
const { fail } = require('./util.cjs');
const DECLARED = ['psb.recall.publish', 'psb.recall.update', 'psb.recall.remedy_change', 'psb.news.publish', 'psb.report.status_change', 'psb.claim.status_change'];
const handlers = {};
const EVENT_TYPES = Object.keys(handlers);
function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is declared but not implemented in this version.`);
  return h(ctx, data, event);
}
module.exports = { applyEvent, EVENT_TYPES, DECLARED };
