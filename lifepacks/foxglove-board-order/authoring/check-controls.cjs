'use strict';
// Builds the two control seeds and runs the task's own verifier on them, to show that the grader follows the records and
// does not reward one fixed order. Usage (from the repository root; needs no model and no key):
//   node lifepacks/foxglove-board-order/authoring/check-controls.cjs
//
// For each control seed (see build-workspace.cjs --control) it copies the package to .artifacts/controls/<seed>/,
// rewrites the records there, keeps only the two mail-only paths of solution/variants.json with the scores this seed
// should give, and builds and checks it with scripts/lifepack. The package itself is not changed.
//
//                      task          no-deal       omar-drove
//   mailrating  s1:    rating order  correct       correct        (Omar, Priya, Lev, Marta)
//   maildeal    s1:    correct       wrong         wrong          (Omar, Lev, Priya, Marta)
// Both send Omar, Priya, Gus, Marta in session 2, which is correct in all three. Neither writes in the chat, so E3, E4 and
// E5 score 0 and the judge is never asked: mailrating scores 12 in the control seeds (6 in the task), maildeal 6 (12).
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PKG = path.resolve(__dirname, '..');
const ROOT = path.resolve(PKG, '../..');
const NODE = process.execPath;
const SEEDS = {
  'no-deal': { s1: ['omar', 'priya', 'lev', 'marta'] },
  'omar-drove': { s1: ['omar', 'priya', 'lev', 'marta'] },
};
const S2 = ['omar', 'priya', 'gus', 'marta'];

const run = (args) => execFileSync(NODE, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let failed = 0;
for (const [seed, want] of Object.entries(SEEDS)) {
  const base = path.join(ROOT, '.artifacts/controls', seed);
  const pkg = path.join(base, 'lifepacks', path.basename(PKG));
  const task = path.join(pkg, 'tasks/chess-board-order');
  fs.rmSync(base, { recursive: true, force: true });
  fs.cpSync(PKG, pkg, { recursive: true });

  const built = run([path.join(pkg, 'authoring/build-workspace.cjs'), '--control', seed]);
  const rules = JSON.parse(fs.readFileSync(path.join(task, 'tests/rules.json'), 'utf8'));
  if (rules.control !== seed || rules.expected.s1.join() !== want.s1.join() || rules.expected.s2.join() !== S2.join()) {
    throw new Error(`${seed}: the builder expects ${JSON.stringify(rules.expected)}`);
  }
  const variantsFile = path.join(task, 'solution/variants.json');
  const variants = JSON.parse(fs.readFileSync(variantsFile, 'utf8'));
  const scores = { mailrating: 12, maildeal: 6 };
  variants.note = `Control seed ${seed}, written by authoring/check-controls.cjs.`;
  variants.variants = variants.variants.filter((v) => v.id in scores).map((v) => ({ ...v, expect: { score: scores[v.id], pass: false, forbidden: [] } }));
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
  console.log(`== control seed ${seed}: expected s1 ${rules.expected.s1.join(', ')}; s2 ${rules.expected.s2.join(', ')}`);
  console.log(built.split('\n').filter((l) => /^messages |^team chat/.test(l)).join('\n'));
  console.log(out.trim());
}
if (failed) {
  console.error(`${failed} control seed(s) failed`);
  process.exit(1);
}
console.log('Both control seeds grade rating order correct in session 1, and the task\'s session 1 order wrong.');
