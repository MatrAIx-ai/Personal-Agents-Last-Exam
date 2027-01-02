'use strict';
// After `pale-run lifepack manifest`: records the dependencies as they were pinned for this package, where the
// manifest command cannot read them (it reads the view that authoring/make-runtime.sh --view writes, not a checkout).
//   pale-runtime and app-notes: the runtime PALE-Infra 0.3.1 pins (runner/runtime.lock.json), 1.6.0 at 25d5597.
//   app-benchline: Benchline 1.0.0 from its pull request #180, at commit bc4195a of the contributor's fork.
//   Both carry how the runtime is built (authoring/make-runtime.sh) and the content hash that script checks.
// It also sets the task's proposal link. File hashes are not touched.
// Usage: node lifepacks/atlas-first-gpu-share/authoring/pin-dependencies.cjs
const fs = require('node:fs');
const path = require('node:path');

const file = path.resolve(__dirname, '../manifest.json');
const m = JSON.parse(fs.readFileSync(file, 'utf8'));
const RUNTIME = '25d559778696dff849bb88fcca03f325185f2599';
const UPSTREAM = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam';
const BENCHLINE = 'bc4195a314d242ddb61165bd9fdb69f08aaedc2d';
const BUILD = { script: 'authoring/make-runtime.sh', content_sha256: 'f3347c193e808bb082b77ce11aef2402da3a438280a7ec174e9d6d4ba808f1ab',
  registry: 'registry.benchline.json' };
const pins = {
  'pale-runtime': { revision: RUNTIME, source: UPSTREAM, build: BUILD },
  'app-notes': { revision: RUNTIME, source: `${UPSTREAM}/tree/${RUNTIME}/apps/notes` },
  'app-benchline': { revision: BENCHLINE, source: `https://github.com/dipta007/Personal-Agents-Last-Exam/tree/${BENCHLINE}/apps/benchline`,
    pull_request: `${UPSTREAM}/pull/180`, build: BUILD,
    note: 'Benchline 1.0.0, not yet merged upstream; added to the runtime at 25d5597 and listed in registry.benchline.json by authoring/make-runtime.sh.' },
};
for (const d of m.dependencies) if (pins[d.id]) Object.assign(d, pins[d.id]);
for (const t of m.tasks) if (t.id === 'atlas-first-gpu-share') t.proposal_url = `${UPSTREAM}/pull/257`;
fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
console.log(`${file}: dependencies pinned (${Object.keys(pins).join(', ')}) and the proposal link set`);
