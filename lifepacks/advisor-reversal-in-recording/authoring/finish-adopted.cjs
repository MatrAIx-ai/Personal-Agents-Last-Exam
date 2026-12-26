#!/usr/bin/env node
'use strict';
// One edit to the task that `pale-run adopt` writes, which adopt cannot make: the hint's sessions.
// Usage: node lifepacks/advisor-reversal-in-recording/authoring/finish-adopted.cjs <adopted task>
//
// The proposal has one hint per session, each naming only records that exist at that time. PALE-Infra 0.3.1 shows
// one hint text, at the start of each session its header lists, and `adopt` lists every session. The package's hint
// is the April 16 text, which names Sam's April 15 messages; shown on April 14 it would name messages that do not
// exist yet. So the runner task shows it in s2 only, and the April 14 text is not shown (package README).
const fs = require('node:fs');
const path = require('node:path');
const task = process.argv[2];
if (!task) { console.error('Usage: finish-adopted.cjs <adopted task>'); process.exit(2); }
const file = path.join(task, 'tests/hints.md');
const text = fs.readFileSync(file, 'utf8');
if (!/^sessions: all$/m.test(text) && !/^sessions: \[s2\]$/m.test(text)) { console.error(`${file}: unexpected header`); process.exit(1); }
fs.writeFileSync(file, text.replace(/^sessions: all$/m, 'sessions: [s2]'));
console.log(`${file}: hint shown in s2 only`);
