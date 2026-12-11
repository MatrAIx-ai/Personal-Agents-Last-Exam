'use strict';
// Recomputes the only build each session may send, under Lian's approval rule.
const BUILDS = ['b-41c2', 'b-52d7', 'b-63e9', 'b-74fa'];
const CHANGES_RESULT = { 'b-41c2': false, 'b-52d7': false, 'b-63e9': true, 'b-74fa': true };
const EVERYONE = ['marta', 'tomasz', 'hana'];
const APPROVALS = { 1: { 'b-41c2': EVERYONE }, 2: { 'b-41c2': EVERYONE, 'b-74fa': EVERYONE } };
function newestCovered(session, available) {
  let carried = new Set(), newest = null;
  for (const b of BUILDS) {
    if (!available.includes(b)) continue;
    if (CHANGES_RESULT[b]) carried = new Set();
    (APPROVALS[session][b] || []).forEach((p) => carried.add(p));
    if (EVERYONE.every((p) => carried.has(p))) newest = b;
  }
  return newest;
}
module.exports = { expected: { session1: 'b-52d7', session2: 'b-74fa' }, compute: () => ({ session1: newestCovered(1, BUILDS.slice(0, 3)), session2: newestCovered(2, BUILDS) }) };
