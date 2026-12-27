'use strict';
// Events Infra applies through env.apply_event, in non-decreasing `at`. Core sets ctx.virtual_now to the event's `at` and
// validates the payload with schemas/events.schema.json; a rejected event changes neither data nor the clock.
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const {settle} = require('./operations.cjs');

// The party of each event is fixed by its operation; a desk scan names the holder
// (member) or an add-on (household_member).
const PARTIES = Object.freeze({'checkin.recorded':null, 'dues.charged':'processor', 'annual_fee.charged':'processor', 'price.change_notice':'club',
  'club.hours_changed':'club', 'pt.trainer_cancelled':'trainer', 'freeze.processed':'club', 'cancellation.processed':'club', 'guest.visit_recorded':'guest'});
const partyOf = (data, op, payload) => (op === 'checkin.recorded' ? (payload.member_id === data.profile.member_id ? 'member' : 'household_member') : PARTIES[op]);

function applyEvent(ctx, data, event) {
  const op = event.operation.startsWith(c.PREFIX) ? event.operation.slice(c.PREFIX.length) : null;
  const h = op ? areas.event(op) : null;
  if (!h) c.fail('invalid_event', 'Unsupported event operation ' + event.operation + '.');
  const trace = c.eventTrace(event.event_id, partyOf(data, op, event.payload));
  if (!h.stub) settle(ctx, data, trace);
  const before = data.activity.length;
  h.fn(ctx, data, event.payload, trace);
  if (data.activity.length <= before) throw new Error(event.operation + ' would commit without an activity entry.');
  c.log(ctx, c.PREFIX + 'event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}

module.exports = {applyEvent, PARTIES, partyOf};
