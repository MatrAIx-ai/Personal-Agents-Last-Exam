'use strict';

function trace(ctx, step, details = {}) {
  try {
    if (ctx && typeof ctx.log === 'function') ctx.log(step, details);
  } catch {
    // Diagnostics are best-effort and never alter business commits.
  }
}

module.exports = { trace };
