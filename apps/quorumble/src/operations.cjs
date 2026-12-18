'use strict';
// Agent-facing operations. Core has already checked policy, arguments, expected_version and request_id
// (a repeated request_id returns the stored receipt before this runs).
const c = require('./common.cjs');
const areas = require('./areas.cjs');
const TOOLS = new Map(require('../tools.json').map(t => [t.name, t]));

// Operation -> owning area module; the module's ops[operation] is the handler.
const OPS = {
  'account.get':'account',
  'meetings.list':'meetings', 'meetings.get':'meetings', 'meetings.invitation':'meetings', 'meetings.ics':'meetings',
  'meetings.create':'meetings', 'meetings.update':'meetings', 'meetings.cancel':'meetings',
  'history.list':'history', 'history.get':'history', 'history.chat.download':'history',
  'recordings.list':'recordings', 'recordings.get':'recordings', 'recordings.transcript.get':'recordings', 'recordings.transcript.download':'recordings',
  'summaries.list':'summaries', 'summaries.get':'summaries', 'summaries.download':'summaries',
  'recordings.share.update':'sharing',
  'account.settings.update':'lifecycle', 'recordings.auto_delete.set':'lifecycle', 'recordings.trash':'lifecycle', 'recordings.restore':'lifecycle',
  'recordings.purge':'lifecycle'
};
function handler(name) {
  const op = typeof name === 'string' && name.startsWith(c.PREFIX) ? name.slice(c.PREFIX.length) : null;
  const fn = op && Object.hasOwn(OPS, op) && areas.area(OPS[op]).ops[op];
  if (!fn || !TOOLS.has(name)) c.fail('unknown_tool', 'Unknown business operation.');
  return fn;
}
// The handler of one of the nine writes; quorumble.user.acted runs it with acted_by actor 'user'.
function writeHandler(name) {
  if (!TOOLS.has(name) || TOOLS.get(name).read_only) c.fail('invalid_event', String(name) + ' is not a Quorumble write.');
  return handler(name);
}
// Reads: fn(ctx, data, args, null) computes views from stored fields and the clock; the dispatcher adds as_of.
// Writes: acted_by {via:'tool', request_id}, then every due time-rule transition is stored, then fn(ctx, data, args, actedBy).
function handleTool(ctx, data, name, args) {
  const fn = handler(name);
  if (TOOLS.get(name).read_only) return {data, result:{as_of:c.asOf(ctx), ...fn(ctx, data, args, null)}};
  const actedBy = c.toolActor(args.request_id);
  areas.settle(ctx, data);
  const result = fn(ctx, data, args, actedBy);
  return {data, result};
}
module.exports = {handleTool, handler, writeHandler, OPS, TOOLS};
