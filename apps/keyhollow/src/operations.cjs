'use strict';
// Agent tools. Each area module owns its handlers; this file only dispatches.
// Every write takes expected_version and request_id, which Core checks first.
const {fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const AREAS = require('./areas/index.cjs');
const {sweep} = require('./core/cleanup.cjs');

const READS = Object.assign({}, ...AREAS.map(a => a.READS || {}));
const WRITES = Object.assign({}, ...AREAS.map(a => a.WRITES || {}));

function handleTool(ctx, data, name, args) {
  if (READS[name]) return {data, result:READS[name](ctx, sweep(structuredClone(data), ctx.virtual_now), args)};
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Keyhollow operation.');
  if (data.account.deleted_at) fail('not_allowed_for_status', 'This account has been deleted.');
  const result = WRITES[name](ctx, sweep(data, ctx.virtual_now), args);
  // Identifiers only: never a value, a password, a code or a file.
  log(ctx, name, {object_id:args.id ?? args.organization_id ?? null, ...(args.field ? {field:args.field} : {}),
    ...(result.item?.id ? {result_id:result.item.id} : {})});
  return {data, result};
}
module.exports = {handleTool, READS, WRITES};
