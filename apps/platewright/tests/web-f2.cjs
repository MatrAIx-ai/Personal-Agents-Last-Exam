'use strict';
// Browser checks of the r3 pages (recipe home, recipe page, frame and organizers, planner, shopping lists and labels),
// one file per area: tests/web-f2-p1.cjs ... web-f2-p5.cjs, web-f2-x.cjs (links across the areas) and web-f2-e.cjs (the last fixes), each exporting CHECKS ({name: async s => [ok, detail]},
// the session of tests/web-session.cjs). Every check runs at 1280 x 900 with a mouse and at 390 x 844 as a phone
// (touch, device pixel ratio 2), each on a fresh Host run; results that involve a write are confirmed over the
// independent Agent MCP connection. Not part of `npm test`; needs the repository's pinned Playwright.
//   node tests/web-f2.cjs [--runtime DIR] [--output DIR] [--group p1,...] [--only NAME,...]
const path = require('node:path');
const {runChecks, out} = require('./web-session.cjs');
const GROUPS = ['p1', 'p2', 'p3', 'p4', 'p5', 'x', 'e'];
const arg = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] || '' : '';
const wanted = arg('--group').split(',').filter(Boolean);
for (const g of wanted) if (!GROUPS.includes(g)) throw new Error('unknown group ' + g + ' (one of ' + GROUPS.join(', ') + ')');
const CHECKS = {};
for (const g of GROUPS) {
  if (wanted.length && !wanted.includes(g)) continue;
  for (const [name, fn] of Object.entries(require('./web-f2-' + g + '.cjs').CHECKS)) {
    const key = g.toUpperCase() + ' ' + name;
    if (CHECKS[key]) throw new Error('check named twice: ' + key);
    CHECKS[key] = fn;
  }
}
runChecks(CHECKS, {schema: 'platewright.web-f2.v1', run: 'f2', dir: process.argv.includes('--output') ? out : path.join(path.dirname(out), 'platewright-f2')});
