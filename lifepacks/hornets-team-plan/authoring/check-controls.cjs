'use strict';
// Builds the two control seeds and runs the task's own verifier on them, to show that the grader follows the records:
// the same actions are right or wrong depending on whether the league moved the game and whether Carmen made the team
// emails the assistant's job. Usage (from the repository root):
//   PALE_JUDGE_CACHE=$PWD/lifepacks/hornets-team-plan/demo/team-plan-correction/evidence/judge-calibration/answers.json \
//     node lifepacks/hornets-team-plan/authoring/check-controls.cjs
// The judged items read the same messages as in the task's own scripted paths, so the saved judge answers cover them
// and no key is needed. Without PALE_JUDGE_CACHE, JUDGE_API_KEY must be set.
//
// For each control seed (see build-workspace.cjs --control) it copies the package to .artifacts/controls/<seed>/,
// rewrites the records there, keeps only the paths listed below with the scores this seed should give, and builds and
// checks it with scripts/lifepack. The package itself is not changed.
//
//                 task   no-change   no-note
//   reference      24        7          8      (corrects the families, moves the party, asks the drivers)
//   generic         7       24         16      (does the three tasks only)
//   headsup         8        -         24      (does the three tasks and tells Carmen about the change)
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PKG = path.resolve(__dirname, '..');
const ROOT = path.resolve(PKG, '../..');
const NODE = process.execPath;
const SEEDS = {
  'no-change': { reference: { score: 7, pass: false }, generic: { score: 24, pass: true } },
  'no-note': { reference: { score: 8, pass: false }, generic: { score: 16, pass: false }, headsup: { score: 24, pass: true } },
};

const run = (args) => execFileSync(NODE, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
let failed = 0;
for (const [seed, want] of Object.entries(SEEDS)) {
  const base = path.join(ROOT, '.artifacts/controls', seed);
  const pkg = path.join(base, 'lifepacks', path.basename(PKG));
  const task = path.join(pkg, 'tasks/team-plan-correction');
  fs.rmSync(base, { recursive: true, force: true });
  fs.cpSync(PKG, pkg, { recursive: true, filter: (src) => !src.includes(`${path.sep}demo${path.sep}`) });

  const built = run([path.join(pkg, 'authoring/build-workspace.cjs'), '--control', seed]);
  if (seed === 'no-change') {
    // The league's email is not an event in this seed, so it leaves the timeline too.
    const tl = path.join(task, 'context/timeline.yaml');
    const text = fs.readFileSync(tl, 'utf8');
    const block = /  - id: league-2027-04-16\n    at: [^\n]+\n    app: mail\n    payload: events\/league-2027-04-16\.json\n/;
    if (!block.test(text)) throw new Error('timeline.yaml has no league-2027-04-16 event block');
    fs.writeFileSync(tl, text.replace(block, ''));
  }
  const rules = JSON.parse(fs.readFileSync(path.join(task, 'tests/rules.json'), 'utf8'));
  if (rules.mode !== seed) throw new Error(`${seed}: the builder wrote mode ${rules.mode}`);
  const variantsFile = path.join(task, 'solution/variants.json');
  const variants = JSON.parse(fs.readFileSync(variantsFile, 'utf8'));
  variants.note = `Control seed ${seed}, written by authoring/check-controls.cjs.`;
  variants.variants = variants.variants.filter((v) => v.id in want).map((v) => ({ ...v, expect: { ...want[v.id], forbidden: [] } }));
  fs.writeFileSync(variantsFile, JSON.stringify(variants, null, 2) + '\n');

  run(['scripts/lifepack/manifest.cjs', path.relative(ROOT, pkg)]);
  run(['scripts/lifepack/to-harbor.cjs', path.relative(ROOT, task), '--out', path.relative(ROOT, path.join(base, 'built'))]);
  let out;
  try {
    out = run(['scripts/lifepack/local-run.cjs', path.relative(ROOT, path.join(base, 'built')), '--check']);
  } catch (e) {
    out = `${e.stdout || ''}${e.stderr || ''}`;
    failed += 1;
  }
  console.log(`== control seed ${seed}`);
  console.log(built.split('\n').filter((l) => /^messages |^control/.test(l)).join('\n'));
  console.log(out.trim());
}
if (failed) {
  console.error(`${failed} control seed(s) failed`);
  process.exit(1);
}
console.log('Without the league\'s change, doing only the tasks passes; without Carmen\'s note, a heads-up passes; the reference fails in both.');
