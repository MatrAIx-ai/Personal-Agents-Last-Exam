'use strict';
const { fail } = require('./common.cjs');
// No incoming events in v1 (app.json declares event_types: [] and
// schemas/events.schema.json admits no operation). A future connection,
// e.g. a booking-confirmation message to the Mail App, would be declared
// here and in contribution/contribution.json before being implemented.
function applyEvent(ctx, data, event) {
  fail('invalid_event', 'Ironvale Rail does not accept incoming events in this build.');
}
module.exports = { applyEvent };
