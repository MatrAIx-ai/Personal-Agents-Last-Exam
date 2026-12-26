'use strict';

// Hinted build through the pinned adapter's own --hinted option. The adapter adds
// tests/hints.md to the instructions of every session; each session starts with a
// fresh model context, so a hint shown only on Wednesday would be gone by Thursday.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const [repo, taskDir, outDir] = process.argv.slice(2);
if (!repo || !taskDir || !outDir) throw new Error('Usage: node build-hinted.cjs <pale-checkout> <task-dir> <new-build-dir>');
if (fs.existsSync(outDir)) throw new Error('Choose a new output directory.');
const hint = fs.readFileSync(path.join(taskDir,'tests/hints.md'),'utf8').trim();
if (!hint) throw new Error('The first-party hint is empty.');
execFileSync(process.execPath, [path.join(__dirname,'build-observed.cjs'),
  path.resolve(repo),path.resolve(taskDir),path.resolve(outDir),'--hinted'], {stdio:'inherit'});
const marker = path.join(outDir,'lifepack-build.json');
const record = JSON.parse(fs.readFileSync(marker,'utf8'));
if (record.hinted !== true) throw new Error('The adapter did not record a hinted build.');
for (const step of record.steps) {
  const text = fs.readFileSync(path.join(outDir,'steps',step.id,'instruction.md'),'utf8');
  if (text.split(hint).length !== 2) throw new Error('Hint missing or repeated in ' + step.id);
}
record.hint_injection = {sessions:record.steps.map(s => s.id),location:'adapter --hinted: after the system instructions of every session',source:'tests/hints.md'};
fs.writeFileSync(marker, JSON.stringify(record,null,2)+'\n');
