'use strict';

// All workflow acceptance checks, in proposal matrix order. Checks marked
// mcpOnly need several real runs or process restarts and are skipped by the
// App-only harness.

const w1 = require('./w1.cjs');
const w2 = require('./w2.cjs');
const w3w4 = require('./w3w4.cjs');
const iso = require('./isolation.cjs');

const checks = [...w1.checks, ...w2.checks, ...w3w4.checks, ...iso.checks];
const ids = new Set();
for (const c of checks) {
  if (ids.has(c.id)) throw new Error('Duplicate check ' + c.id);
  ids.add(c.id);
}

module.exports = {checks};
