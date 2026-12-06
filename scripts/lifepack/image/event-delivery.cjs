'use strict';
const { isDeepStrictEqual } = require('node:util');
const BUSINESS_REJECTIONS = ['no_match', 'invalid_state'];
function validateRejections(value = []) {
  if (!Array.isArray(value) || value.some(s => !BUSINESS_REJECTIONS.includes(s)) || new Set(value).size !== value.length)
    throw new Error('allow_rejections must be a unique list containing only no_match or invalid_state');
  return value;
}
const stable = snapshot => { const { audit, ...rest } = snapshot; return rest; };
async function deliverEvent(conn, entry, record) {
  const allowed = validateRejections(entry.allow_rejections);
  const before = await conn.call('env.snapshot');
  if (before.status !== 'ok' || !before.snapshot) throw new Error('event pre-snapshot failed');
  const result = await conn.call('env.apply_event', { expected_version: before.version, event: entry.event });
  let accepted = result.status === 'committed';
  let unchanged = null;
  if (!accepted && allowed.includes(result.status)) {
    const after = await conn.call('env.snapshot');
    unchanged = after.status === 'ok' && !!after.snapshot && result.applied === false &&
      isDeepStrictEqual(result.version, before.version) && isDeepStrictEqual(after.version, before.version) &&
      isDeepStrictEqual(stable(after.snapshot), stable(before.snapshot));
    accepted = unchanged;
  }
  // Persist every returned decision, including fatal rejections, before proceeding.
  await record({ id: entry.id, app: entry.app, event: entry.event, allow_rejections: allowed,
    result, accepted, unchanged, observed_at: new Date().toISOString() });
  if (!accepted) throw new Error(`event ${entry.id}: ${result.status}; unexpected rejection or state change`);
  return result;
}
module.exports = { validateRejections, deliverEvent };
