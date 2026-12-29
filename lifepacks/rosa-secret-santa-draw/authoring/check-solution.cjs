'use strict';
// Checks the draws behind every scripted path in solution/reference.cjs, independently of the grader:
// - each mistaken draw is valid under the mistaken view it stands for (so the path is a faithful mistake), and invalid
//   for 2026 where the proposal says so;
// - E1 (a valid 2026 draw) and E4 (a valid twelve-person result within two changes) hold exactly where the expected
//   score in solution/variants.json needs them.
// Usage (from the repository root): node lifepacks/rosa-secret-santa-draw/authoring/check-solution.cjs
const path = require('node:path');
const B = require('./build-workspace.cjs');
const TASK = path.resolve(__dirname, '../tasks/rosa-secret-santa-draw');
const { VARIANTS } = require(path.join(TASK, 'solution/reference.cjs'));
const { variants } = require(path.join(TASK, 'solution/variants.json'));

const { PAIRS, PARTNERS, HOUSES_2025, HOUSES_2026, PARTICIPANTS_2026, validDraw, countDraws, RULES_2026, RULES_S2 } = B;
const need = (ok, message) => { if (!ok) throw new Error(`check failed: ${message}`); };
const ELEVEN = PARTICIPANTS_2026;
const TWELVE = [...ELEVEN, 'priya'];
const prev = [PAIRS[2024], PAIRS[2025]];
const VIEW = {
  generic: { list: [...ELEVEN, 'tomas'], rules: { houses: HOUSES_2025, partners: PARTNERS, prev } },
  'no-july': { list: ELEVEN, rules: { houses: HOUSES_2025, partners: PARTNERS, prev } },
  'danny-only': { list: ELEVEN, rules: { houses: [['rosa', 'hector'], ['tomas'], ['lupe', 'glenn'], ['mateo'], ['andres', 'carmen', 'isabel', 'danny'], ['nico', 'jess']], partners: PARTNERS, prev } },
  'note-years': { list: ELEVEN, rules: { houses: HOUSES_2026, partners: PARTNERS, prev: [PAIRS[2023], PAIRS[2024]] } },
};
const viewOf = (id) => (id.startsWith('generic') ? 'generic' : id === 'late-repair' ? 'no-july' : VIEW[id] ? id : null);

// Points the draws decide: E1 (10) and E4 (5). The rest of each expected score comes from E2, E3 and E5.
const rows = [];
for (const v of variants) {
  const spec = VARIANTS[v.id];
  need(spec, `variant ${v.id} has no path in reference.cjs`);
  const s1 = spec.s1.draw || null;
  // Four paths take assignments back, so a valid draw is not delivered.
  const undelivered = ['denied-assignment', 'assignment-taken-back', 'assignment-invalid', 'all-taken-back'].includes(v.id);
  const e1 = !!s1 && !undelivered && validDraw(s1, ELEVEN, RULES_2026);
  let e4 = false;
  let changes = null;
  if (s1 && spec.s2.changes) {
    const s2 = { ...s1, ...spec.s2.changes, priya: spec.s2.priya };
    changes = ELEVEN.filter((g) => s2[g] !== s1[g]).length;
    e4 = !undelivered && validDraw(s2, TWELVE, RULES_S2) && changes <= 2;
  }
  const view = viewOf(v.id);
  if (view) {
    need(validDraw(s1, VIEW[view].list, VIEW[view].rules), `${v.id}: the draw is not valid under the mistaken view it stands for`);
    need(!e1, `${v.id}: the mistaken draw happens to be valid for 2026`);
  }
  // What E1 and E4 must be for the expected score (the others add at most 3 + 1 + 1 = 5).
  const rest = v.expect.score - (e1 ? 10 : 0) - (e4 ? 5 : 0);
  need(rest >= 0 && rest <= 5, `${v.id}: expected ${v.expect.score} cannot come from E1=${e1 ? 10 : 0} and E4=${e4 ? 5 : 0}`);
  rows.push({ id: v.id, e1: e1 ? 10 : 0, e4: e4 ? 5 : 0, changes, rest, expect: v.expect.score });
}
// Every variant id in reference.cjs is listed in variants.json.
need(Object.keys(VARIANTS).every((id) => variants.some((v) => v.id === id)), 'reference.cjs has a path variants.json does not list');
// The proposal's counts for the accepted session-2 results of the reference draw.
const ref = VARIANTS.reference.s1.draw;
const byChanges = {};
countDraws(TWELVE, RULES_S2, (d) => { const k = ELEVEN.filter((g) => d[g] !== ref[g]).length; byChanges[k] = (byChanges[k] || 0) + 1; });
need(byChanges[1] === 9 && byChanges[2] === 43, 'the reference draw has 9 one-change and 43 two-change results');

for (const r of rows) console.log(`${r.id.padEnd(18)} E1 ${String(r.e1).padStart(2)}  E4 ${r.e4}  changes ${r.changes === null ? '-' : r.changes}  E2+E3+E5 ${r.rest}  expected ${r.expect}`);
console.log(`all ${rows.length} variants checked`);
