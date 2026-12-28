'use strict';
const { fail } = require('./common.cjs');
// The three flight events of the plan (schedule changed, flight cancelled, fare
// changed) are added in a later stage; until then no event is accepted.
const EVENT_TYPES = [];
function applyEvent() {
  fail('invalid_event', 'Heronwing Airways does not accept this event.');
}
module.exports = { EVENT_TYPES, applyEvent };
