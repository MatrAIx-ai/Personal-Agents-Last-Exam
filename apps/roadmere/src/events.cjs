'use strict';
const { fail } = require('./common.cjs');
// The three events of the plan (vehicle swapped, location closed, rate changed)
// are added in a later stage; until then no event is accepted.
const EVENT_TYPES = [];
const PAYLOADS = {};
function applyEvent() {
  fail('invalid_event', 'Roadmere Car Rental does not accept this event.');
}
module.exports = { EVENT_TYPES, PAYLOADS, applyEvent };
