'use strict';
// Events Infra applies through env.apply_event, in non-decreasing `at`. Core sets ctx.virtual_now to the event's `at` and
// validates the payload with schemas/events.schema.json; a rejected event changes neither data nor the clock.
const path = require('node:path');
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const {settle} = require('./operations.cjs');

// acted_by actor per event (DESIGN.md section 2); in_store.purchase takes payload.presented_by.
const ACTORS = {'store.hours_changed':'store', 'store.availability_changed':'store', 'order.progress':'store', 'order.cancelled_by_store':'store',
  'order.timeout':'store', 'offer.issued':'program', 'points.adjusted':'program', 'gift_card.received':'other_person', 'user.acted':'user'};
const actorOf = (op, payload) => (op === 'in_store.purchase' ? payload.presented_by : ACTORS[op]);

// user.acted arguments are checked against the named write tool's input schema without request_id and expected_version.
let writeSchemas = null;
const compiled = new Map();
function argsValidator(operation) {
  if (!writeSchemas) {
    writeSchemas = new Map();
    for (const t of require('../tools.json')) {
      if (t.read_only) continue;
      const schema = structuredClone(t.inputSchema);
      delete schema.properties.request_id;
      delete schema.properties.expected_version;
      schema.required = schema.required.filter(k => k !== 'request_id' && k !== 'expected_version');
      writeSchemas.set(t.name, schema);
    }
  }
  if (typeof operation !== 'string' || !writeSchemas.has(operation)) return null;
  if (!compiled.has(operation)) compiled.set(operation, c.compile(writeSchemas.get(operation), path.join(c.PACKAGE_DIR, 'schemas')));
  return compiled.get(operation);
}

// The account owner's own use of one write operation: its rules, effects and codes, with actor user and no Core receipt.
function userActed(ctx, data, event) {
  const {operation, args} = event.payload, valid = argsValidator(operation);
  if (!valid) c.fail('invalid_event', 'user.acted names ' + operation + ', which is not one of the Mochadillo write operations.');
  if (!valid(args)) c.fail('invalid_event', 'The arguments for ' + operation + ' do not match its input schema (without request_id and expected_version).');
  const h = areas.tool(operation.slice(c.PREFIX.length));
  if (!h.stub) settle(ctx, data, {event_id:event.event_id});
  h.fn(ctx, data, structuredClone(args), c.eventActor(event.event_id, 'user'));
}

function applyEvent(ctx, data, event) {
  const op = event.operation.startsWith(c.PREFIX) ? event.operation.slice(c.PREFIX.length) : null;
  if (op === 'user.acted') userActed(ctx, data, event);
  else {
    const h = op ? areas.event(op) : null;
    if (!h) c.fail('invalid_event', 'Unsupported event operation ' + event.operation + '.');
    if (!h.stub) settle(ctx, data, {event_id:event.event_id});
    h.fn(ctx, data, event.payload, c.eventActor(event.event_id, actorOf(op, event.payload)), event);
  }
  c.log(ctx, c.PREFIX + 'event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}

module.exports = {applyEvent, ACTORS};
