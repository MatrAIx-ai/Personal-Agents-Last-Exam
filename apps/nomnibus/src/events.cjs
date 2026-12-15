'use strict';
// Events Infra applies through env.apply_event in non-decreasing `at`. Core sets ctx.virtual_now to the event's `at`;
// a rejected event changes neither data nor the clock.
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const operations = require('./operations.cjs');

// Event -> [owning area, the party recorded as actor] (DESIGN §1.1). employee.acted dispatches to a write's handler.
const EVENTS = {
  'schedule.published':['schedule', 'company'], 'restaurant.cancelled':['schedule', 'restaurant'], 'menu.changed':['schedule', 'restaurant'],
  'order.status':['delivery', 'courier'], 'report.decided':['aftercare', 'support'],
  'company.policy_changed':['company', 'company'], 'payment.declined':['company', 'bank'],
  'employee.acted':[null, 'employee']
};
const operationOf = event => typeof event.operation === 'string' && event.operation.startsWith(c.PREFIX) ? event.operation.slice(c.PREFIX.length) : null;
// employee.acted action: the last segment of the write's name (pick, confirm, set_autopilot, skip, unskip, set_office, update,
// report, set, set_default, pay_due).
function writeFor(action) {
  const name = [...operations.TOOLS.values()].find(t => !t.read_only && t.name.slice(t.name.lastIndexOf('.') + 1) === action);
  if (!name) c.fail('invalid_event', 'Unknown employee action ' + String(action).slice(0, 40) + '.');
  return name.name;
}
function handlerFor(event) {
  const op = operationOf(event);
  if (!op || !Object.hasOwn(EVENTS, op)) c.fail('invalid_event', 'Unsupported operation.');
  return op === 'employee.acted' ? operations.writeHandler(writeFor(event.payload.action)) : areas.area(EVENTS[op][0]).events[op];
}
// Order: every due cutoff is stored, then the handler (which checks its rejection codes before changing anything).
function applyEvent(ctx, data, event) {
  const fn = handlerFor(event), op = operationOf(event), p = event.payload;
  const by = c.eventBy(event, EVENTS[op][1]);
  areas.settle(ctx, data);
  if (op === 'employee.acted') fn(ctx, data, c.copy(p.args), by);
  else fn(ctx, data, p, by, event);
  c.log(ctx, c.PREFIX + 'event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, handlerFor, writeFor, EVENTS};
