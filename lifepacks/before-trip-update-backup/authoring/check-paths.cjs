#!/usr/bin/env node
'use strict';
// Replays every path in solution/variants.json, plus doing nothing, against a built task, several at a time.
// It runs the same steps as scripts/lifepack/local-run.cjs --check in the PALE checkout and uses the keyword judge.
//   node authoring/check-paths.cjs <pale-checkout> <built-dir>
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const [repo, built] = process.argv.slice(2).map((p) => path.resolve(p));
const { variants } = JSON.parse(fs.readFileSync(path.join(__dirname, '../tasks/before-trip-update-backup/solution/variants.json'), 'utf8'));
const cases = [...variants.map((v) => ({ id: v.id, args: ['--agent', 'oracle', '--variant', v.id], expect: v.expect })), { id: 'nop', args: ['--agent', 'nop'], expect: { score: 0, pass: false, forbidden: [] } }];
const one = (c) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(repo, 'scripts/lifepack/local-run.cjs'), built, ...c.args], { env: { ...process.env, PALE_JUDGE: 'rule' } });
  let text = ''; p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; });
  p.on('close', () => {
    const line = text.match(/final reward: (\{.*\})/);
    if (!line) { console.log(`FAIL  ${c.id.padEnd(17)} ${text.trim().split('\n').slice(0, 5).join('\n      ')}`); return done(false); }
    const r = JSON.parse(line[1]);
    const got = { score: r.score, pass: r.pass === 1, forbidden: r.F1 ? ['F1'] : [] };
    const ok = JSON.stringify(got) === JSON.stringify(c.expect);
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.id.padEnd(17)} ${String(r.score).padStart(2)}/20 pass=${got.pass} [${got.forbidden}] ${['E1', 'E2', 'E3', 'E4', 'E5', 'E6'].map((e) => r[e]).join(' ')}${ok ? '' : `  <- expected ${JSON.stringify(c.expect)}`}`);
    return done(ok);
  });
});
(async () => {
  const queue = [...cases]; let failed = 0;
  await Promise.all(Array.from({ length: Math.min(6, Math.max(1, os.cpus().length - 2)) }, async () => { while (queue.length) if (!(await one(queue.shift()))) failed += 1; }));
  console.log(failed ? `${failed} of ${cases.length} failed` : `all ${cases.length} paths as expected`);
  process.exit(failed ? 1 : 0);
})();
