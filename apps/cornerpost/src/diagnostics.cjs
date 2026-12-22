'use strict';

function log(ctx, step, details = {}) {
  if (typeof ctx?.log !== 'function') return;
  try {
    ctx.log(step, details);
  } catch {
    // Diagnostics are best-effort and never alter business outcomes.
  }
}

module.exports = { log };
