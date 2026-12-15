'use strict';
// Agent-facing operations. Core has already checked policy, the input schema, expected_version and request_id (a repeated
// request_id returns the stored receipt before this runs) and gives a frozen ctx and a copy of data.
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const TOOLS = new Map(require('../tools.json').map(t => [t.name, t]));

// The time rules (src/time-rules.cjs, loaded on first use) store every transition due at the clock before a write or event
// handler runs; trace is {request_id} for a tool write, {event_id, party} for an event.
function settle(ctx, data, trace) {
  require('./time-rules.cjs').settle(ctx, data, trace);
}
// Reads never settle: they build their views from the effective state at the clock, a deep copy, so data is unchanged.
const effective = (ctx, data) => require('./time-rules.cjs').effectiveState(data, ctx.virtual_now).data;
function resolve(name) {
  const op = typeof name === 'string' && name.startsWith(c.PREFIX) ? name.slice(c.PREFIX.length) : null;
  const h = op && TOOLS.has(name) ? areas.tool(op) : null;
  if (!h) c.fail('unknown_tool', 'Unknown Lungelot operation ' + name + '.');
  return {op, read_only:TOOLS.get(name).read_only, ...h};
}
// A committed write appends at least one activity entry of its own; otherwise the dispatcher
// refuses its own result.
function handleTool(ctx, data, name, args) {
  const h = resolve(name);
  if (h.read_only) return {data, result:{as_of:c.nowIso(ctx), ...h.fn(ctx, h.stub ? data : effective(ctx, data), args)}};
  const trace = c.toolTrace(args.request_id);
  if (!h.stub) settle(ctx, data, trace);
  const before = data.activity.length, result = h.fn(ctx, data, args, trace);
  if (data.activity.length <= before) throw new Error(name + ' would commit without an activity entry.');
  return {data, result};
}

module.exports = {handleTool, settle, effective, resolve};
