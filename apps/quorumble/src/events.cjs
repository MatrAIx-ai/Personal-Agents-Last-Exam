'use strict';
// Events Infra applies through env.apply_event in non-decreasing `at`. Core sets ctx.virtual_now to the event's `at`;
// a rejected event changes neither data nor the clock.
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const operations = require('./operations.cjs');

// Event -> owning area module; the module's events[operation] is the handler. user.acted dispatches here to a write's handler.
const EVENTS = {
  'meeting.held':'history',
  'recording.processed':'recordings', 'transcript.ready':'recordings',
  'summary.ready':'summaries',
  'share.received':'sharing', 'share.revoked':'sharing', 'share.access_attempt':'sharing',
  'invitation.received':'meetings', 'meeting.changed_by_host':'meetings',
  'org.updated':'lifecycle',
  'user.acted':null
};
// Who acted (DESIGN §2), computed before the handler runs; a handler that rejects the event never stores it.
function actor(data, op, p) {
  switch (op) {
    case 'recording.processed': case 'transcript.ready': case 'summary.ready': return 'service';
    case 'org.updated': return 'org_admin';
    case 'user.acted': return 'user';
    case 'meeting.held': return c.actorFor(data, p.started_by.includes('@') ? {email:p.started_by} : {person_id:p.started_by});
    case 'invitation.received': return c.actorFor(data, p.host);
    case 'share.received': return c.actorFor(data, p.owner);
    case 'share.access_attempt': return c.actorFor(data, {email:p.viewer.email || null});
    case 'meeting.changed_by_host': {const m = c.find(data.meetings, 'meeting_id', p.meeting_id); return m ? c.actorFor(data, m.host) : 'unknown_person';}
    case 'share.revoked': {const s = c.find(data.received_shares, 'share_id', p.share_id); return s ? c.actorFor(data, s.owner) : 'unknown_person';}
    default: return 'unknown_person';
  }
}
const operationOf = event => typeof event.operation === 'string' && event.operation.startsWith(c.PREFIX) ? event.operation.slice(c.PREFIX.length) : null;
// The function that handles an event: the area's handler, or for user.acted the handler of the write it runs.
function handlerFor(event) {
  const op = operationOf(event);
  if (!op || !Object.hasOwn(EVENTS, op)) c.fail('invalid_event', 'Unsupported operation.');
  return op === 'user.acted' ? operations.writeHandler(event.payload.operation) : areas.area(EVENTS[op]).events[op];
}
// Order: actor, then every due time-rule transition, then the handler (which checks its rejection codes before changing anything).
// quorumble.user.acted runs the write's handler with its rules and effects (invitee emails included), actor 'user', IDs keyed
// by event_id (c.keyOf); it has no receipt and is rejected with the write's codes.
function applyEvent(ctx, data, event) {
  const fn = handlerFor(event), op = operationOf(event), p = event.payload;
  const actedBy = c.eventActor(event, actor(data, op, p));
  areas.settle(ctx, data);
  if (op === 'user.acted') fn(ctx, data, c.copy(p.args), actedBy);
  else fn(ctx, data, p, actedBy, event);
  c.log(ctx, c.PREFIX + 'event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, handlerFor, EVENTS};
