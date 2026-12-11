'use strict';
// After `pale-run lifepack manifest`: records the dependencies as they were pinned for this package, where the
// manifest command cannot read them from the checkout (the runtime copy with Benchline is not a git checkout).
//   pale-runtime and app-notes: the runtime PALE-Infra 0.3.1 pins (runner/runtime.lock.json), 1.6.0 at 25d5597.
//   app-benchline: Benchline 1.0.0 from its pull request #180, at commit bc4195a of the contributor's fork.
// It also sets the task's proposal link. File hashes are not touched.
// Usage: node lifepacks/atlas-first-gpu-share/authoring/pin-dependencies.cjs
const fs = require('node:fs');
const path = require('node:path');

const file = path.resolve(__dirname, '../manifest.json');
const m = JSON.parse(fs.readFileSync(file, 'utf8'));
const RUNTIME = '25d559778696dff849bb88fcca03f325185f2599';
const UPSTREAM = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam';
const pins = {
  'pale-runtime': { revision: RUNTIME, source: UPSTREAM },
  'app-notes': { revision: RUNTIME, source: `${UPSTREAM}/tree/${RUNTIME}/apps/notes` },
  'app-benchline': { revision: 'bc4195a', source: 'https://github.com/dipta007/Personal-Agents-Last-Exam/tree/bc4195a/apps/benchline',
    pull_request: `${UPSTREAM}/pull/180`, note: 'Benchline 1.0.0, not yet merged upstream; registered in the runtime copy by registry.benchline.json.' },
};
for (const d of m.dependencies) if (pins[d.id]) Object.assign(d, pins[d.id]);
for (const t of m.tasks) if (t.id === 'atlas-first-gpu-share') t.proposal_url = `${UPSTREAM}/pull/257`;
fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
console.log(`${file}: dependencies pinned (${Object.keys(pins).join(', ')}) and the proposal link set`);
