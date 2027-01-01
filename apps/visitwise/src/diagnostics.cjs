'use strict';
// Optional host hook (ctx.log). Diagnostics carry IDs and counters only, never names, visit reasons, intake answers,
// notice text or addresses, and they must never change a business result or throw.
function log(ctx, step, details = {}) {
  try { if (typeof ctx?.log === 'function') ctx.log(step, details); } catch {}
}
module.exports = {log};
