'use strict';
// After `pale-run adopt`: puts back the timeline's event script, marks E1 decisive in the runner's rubric, and limits the hint to the sessions the proposal names (Section 5, "Hint"): s3 and s4.
// adopt writes the package's hint "for every session"; the proposal shows it immediately around the 20:00 request
// and at the start of the 08:30 session. PALE-Infra shows a hint as the first entry of each session it names.
// Usage: node lifepacks/atlas-first-gpu-share/authoring/finish-adopted.cjs <adopted task folder>
const fs = require('node:fs');
const path = require('node:path');
const S = require('./source.cjs');

const task = process.argv[2];
if (!task) { console.error('Usage: finish-adopted.cjs <adopted task folder>'); process.exit(2); }
const file = path.join(task, 'tests/hints.md');
const text = fs.readFileSync(file, 'utf8');
const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
if (!m || m[2].trim() !== S.HINT) { console.error(`${file}: not the hint adopt writes from this package`); process.exit(1); }
const header = m[1].split('\n').map((l) => (l.startsWith('sessions:') ? `sessions: [${S.HINT_SESSIONS.join(', ')}]` : l)).join('\n');
fs.writeFileSync(file, `---\n${header}\n---\n${S.HINT}\n`);
console.log(`${file}: the hint is shown in ${S.HINT_SESSIONS.join(' and ')}`);

// adopt does not carry the timeline's `event_script` (Priya's comment in the Birch note); it is put back here.
const timelineFile = path.join(task, 'context/timeline.yaml');
const timeline = fs.readFileSync(timelineFile, 'utf8');
if (!/^event_script:/m.test(timeline)) {
  if (!fs.existsSync(path.join(task, 'context/world.cjs'))) { console.error(`${task}: context/world.cjs is missing`); process.exit(1); }
  const withScript = timeline.replace(/^(start: .*\n)/m, "$1# Priya Nair's comment in the shared Birch note (2026-03-12 19:30) comes from this script; put back by\n# authoring/finish-adopted.cjs, since adopt does not carry it.\nevent_script: world.cjs\n");
  if (withScript === timeline) { console.error(`${timelineFile}: no start line`); process.exit(1); }
  fs.writeFileSync(timelineFile, withScript);
  console.log(`${timelineFile}: event_script: world.cjs`);
}

// E1 is the outcome the task turns on (proposal: "The decisive item E1 carries 30 points, more than the 5-point gap").
// adopt does not carry a decisive mark; PALE-Infra checks it against the pass mark when it is there.
const rubricFile = path.join(task, 'tests/rubrics.yaml');
const rubric = fs.readFileSync(rubricFile, 'utf8');
if (!/decisive: true/.test(rubric)) {
  const marked = rubric.replace(/(\n  - id: E1\n    points: 30\n)/, '$1    decisive: true\n');
  if (marked === rubric) { console.error(`${rubricFile}: E1 with 30 points not found`); process.exit(1); }
  fs.writeFileSync(rubricFile, marked);
  console.log(`${rubricFile}: E1 marked decisive`);
}
