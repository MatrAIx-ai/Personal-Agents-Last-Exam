'use strict';
// Gives each session of a hinted build its own hint.
// The approved hint has one text per session: session 1 may not name the April 13-16 records, which do not exist yet.
// Adapter 0.2.1 (scripts/lifepack/to-harbor.cjs --hinted) appends all of tests/hints.md to every session's opening
// instruction, so this script replaces that block in each step with the session's own section ("## s1", "## s2").
// Usage (from the repository root, after building the hinted variant):
//   node scripts/lifepack/to-harbor.cjs lifepacks/hornets-team-plan/tasks/team-plan-correction --out .artifacts/lifepack/team-plan-correction.hinted --hinted
//   node lifepacks/hornets-team-plan/authoring/session-hints.cjs .artifacts/lifepack/team-plan-correction.hinted
// The step data, its SHA-256 and the verifier are untouched; only steps/<session>/instruction.md changes.
const fs = require('node:fs');
const path = require('node:path');

const build = process.argv[2];
if (!build) { console.error('Usage: node session-hints.cjs <hinted build directory>'); process.exit(2); }
const hints = fs.readFileSync(path.resolve(__dirname, '../tasks/team-plan-correction/tests/hints.md'), 'utf8').trim();
const sections = Object.fromEntries([...hints.matchAll(/^## (\S+)\n+([\s\S]*?)(?=\n## |\s*$)/gm)].map((m) => [m[1], m[2].trim()]));
const marker = JSON.parse(fs.readFileSync(path.join(build, 'lifepack-build.json'), 'utf8'));
if (!marker.hinted) throw new Error(`${build} is not a hinted build`);
for (const step of marker.steps) {
  const file = path.join(build, 'steps', step.id, 'instruction.md');
  const text = fs.readFileSync(file, 'utf8');
  if (!sections[step.id]) throw new Error(`tests/hints.md has no section for ${step.id}`);
  if (!text.includes(hints)) {
    if (text.includes(sections[step.id]) && !Object.entries(sections).some(([id, h]) => id !== step.id && text.includes(h))) { console.log(`${step.id}: already has its own hint`); continue; }
    throw new Error(`${file} does not contain the hint block written by the adapter`);
  }
  fs.writeFileSync(file, text.replace(hints, sections[step.id]));
  console.log(`${step.id}: ${sections[step.id].slice(0, 90)}...`);
}
