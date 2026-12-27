'use strict';
// Agent-facing operations. Core has already checked policy, arguments, expected_version and request_id
// (a repeated request_id returns the stored receipt before this runs).
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const TOOLS = new Map(require('../tools.json').map(t => [t.name, t]));

// Operation -> owning area module; the module's ops[operation] is the handler.
const OPS = {
  'account.get':'reads', 'week.get':'reads', 'menu.get':'reads', 'dishes.get':'reads', 'orders.list':'reads', 'orders.get':'reads', 'budget.get':'reads',
  'profile.get':'reads', 'ratings.list':'reads', 'reports.list':'reads', 'notices.list':'reads',
  'days.pick':'days', 'days.confirm':'days', 'days.set_autopilot':'days', 'days.skip':'days', 'days.unskip':'days', 'days.set_office':'days',
  'profile.update':'account', 'payment.set_default':'account', 'payment.pay_due':'account',
  'orders.report':'aftercare', 'ratings.set':'aftercare'
};
function handler(name) {
  const op = typeof name === 'string' && name.startsWith(c.PREFIX) ? name.slice(c.PREFIX.length) : null;
  const fn = op && Object.hasOwn(OPS, op) && areas.area(OPS[op]).ops[op];
  if (!fn || !TOOLS.has(name)) c.fail('unknown_tool', 'Unknown business operation.');
  return fn;
}
// The handler of one of the 11 writes; nomnibus.employee.acted runs it with actor employee.
function writeHandler(name) {
  if (!TOOLS.has(name) || TOOLS.get(name).read_only) c.fail('invalid_event', String(name) + ' is not a Nomnibus write.');
  return handler(name);
}
// Reads: fn(ctx, data, args, null) computes views (settle.effective inside); the dispatcher adds as_of.
// Writes: by {actor:'agent', id:request_id}, then every due cutoff is stored, then fn(ctx, data, args, by).
function handleTool(ctx, data, name, args) {
  const fn = handler(name);
  if (TOOLS.get(name).read_only) return {data, result:{as_of:c.asOf(ctx), ...fn(ctx, data, args, null)}};
  const by = c.toolBy(args.request_id);
  areas.settle(ctx, data);
  const result = fn(ctx, data, args, by);
  return {data, result};
}
module.exports = {handleTool, handler, writeHandler, OPS, TOOLS};
