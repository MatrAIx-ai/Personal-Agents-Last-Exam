'use strict';
// Infra events. The three proposal events are declared with their payload schemas; they are built in a
// later stage of this package. Until then every event returns not_implemented and changes nothing.
const { fail } = require('./util.cjs');

const DECLARED = ['hyott.rate.changed', 'hyott.property.closed', 'hyott.award.category_changed'];
const EVENT_TYPES = [];
function applyEvent(ctx, data, event) {
  fail('not_implemented', `${event.operation} is declared but not implemented in this version.`);
}
module.exports = { applyEvent, EVENT_TYPES, DECLARED };
