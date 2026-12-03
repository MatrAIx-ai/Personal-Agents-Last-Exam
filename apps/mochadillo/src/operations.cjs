'use strict';
// Agent-facing operations. Core has already checked policy, the input schema, expected_version and request_id (a repeated
// request_id returns the stored receipt before this runs) and gives a frozen ctx and a copy of data.
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const TOOLS = new Map(require('../tools.json').map(t => [t.name, t]));

// The time rules store every transition due at the clock before a write or event handler runs (src/time-rules.cjs,
// loaded on first use). trigger is {request_id} for a tool write, {event_id} for an event.
function settle(ctx, data, trigger) {
  require('./time-rules.cjs').settle(ctx, data, trigger);
}
function resolve(name) {
  const op = typeof name === 'string' && name.startsWith(c.PREFIX) ? name.slice(c.PREFIX.length) : null;
  const h = op && TOOLS.has(name) ? areas.tool(op) : null;
  if (!h) c.fail('unknown_tool', 'Unknown Mochadillo operation ' + name + '.');
  return {op, read_only:TOOLS.get(name).read_only, ...h};
}
// Reads compute their views from stored fields and the clock, never settle, and return as_of. Writes act as
// {via:'tool', request_id}: they store the due transitions first, then run the handler.
function handleTool(ctx, data, name, args) {
  const h = resolve(name);
  if (h.read_only) return {data, result:{as_of:c.nowIso(ctx), ...h.fn(ctx, data, args)}};
  const actedBy = c.toolActor(args.request_id);
  if (!h.stub) settle(ctx, data, {request_id:args.request_id});
  return {data, result:h.fn(ctx, data, args, actedBy)};
}

module.exports = {handleTool, settle, resolve};
