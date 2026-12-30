'use strict';
// Runs every scripted path of this package without Docker and records the results under demo/<task-id>/evidence/runs/.
// Usage (from the repository root, after a build with to-harbor.cjs):
//   node <package>/authoring/local-evidence.cjs <built-dir>
// It uses the repository's own runner, scripts/lifepack/local-run.cjs. This is a check of the task files, not a Harbor run.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, execFileSync } = require('node:child_process');
const { writeJson, write } = require('./lib.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const REPO = path.resolve(PACKAGE, '../..');
const built = path.resolve(process.argv[2] || '');
const build = JSON.parse(fs.readFileSync(path.join(built, 'lifepack-build.json'), 'utf8'));
const id = build.task_id;
const evidence = path.join(PACKAGE, 'demo', id, 'evidence');
const { variants } = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'tasks', id, 'solution/variants.json'), 'utf8'));
const cases = [...variants.map((v) => ({ ...v, agent: 'oracle' })), { id: 'do-nothing', agent: 'nop', what: 'No action at all.', expect: { score: 0, pass: false, forbidden: [] } }];
const runner = path.join(REPO, 'scripts/lifepack/local-run.cjs');
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PALE_JUDGE_')));

function run(c) {
  const args = [runner, built, '--agent', c.agent, '--keep', ...(c.agent === 'oracle' ? ['--variant', c.id] : [])];
  return new Promise((resolve, reject) => execFile(process.execPath, args, { env, maxBuffer: 1 << 26 }, (error, stdout, stderr) => {
    const kept = (stdout.match(/^kept: (.*)$/m) || [])[1];
    if (error || !kept) return reject(new Error(`${c.id}: ${stderr || stdout}`));
    const read = (f) => JSON.parse(fs.readFileSync(path.join(kept, 'logs/verifier', f), 'utf8'));
    const result = { ...c, outcome: read('outcome.json'), reward: read('reward.json'), state: read('state.json') };
    fs.rmSync(kept, { recursive: true, force: true });
    return resolve(result);
  }));
}

async function main() {
  const queue = [...cases];
  const done = [];
  const worker = async () => { while (queue.length) done.push(await run(queue.shift())); };
  await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, worker));
  done.sort((a, b) => cases.findIndex((c) => c.id === a.id) - cases.findIndex((c) => c.id === b.id));
  let failures = 0;
  const lines = done.map((r) => {
    const fired = Object.entries(r.outcome.forbidden).filter(([, f]) => f.triggered).map(([k]) => k);
    const ok = r.outcome.score === r.expect.score && r.outcome.pass === r.expect.pass && JSON.stringify(fired) === JSON.stringify(r.expect.forbidden);
    failures += ok ? 0 : 1;
    const items = Object.entries(r.outcome.expected).map(([k, e]) => `${k}=${e.points}`).join(' ');
    return `${ok ? 'as expected' : 'UNEXPECTED '}  ${r.id.padEnd(18)} ${String(r.outcome.score).padStart(2)}/${r.outcome.max_score}  pass=${String(r.outcome.pass).padEnd(5)}  forbidden=[${fired}]  ${items}  | ${r.what}`;
  });
  const node = process.version;
  const report = [`${id}: ${done.length} scripted paths, ${failures} unexpected. Runner: scripts/lifepack/local-run.cjs, Node.js ${node}, no Docker, no model, no judge (rule checks only).`, '', ...lines, ''].join('\n');
  write(path.join(evidence, 'runs/local-check/report.txt'), report);
  for (const r of done.filter((x) => ['reference', 'do-nothing'].includes(x.id))) {
    const dir = path.join(evidence, 'runs', `local-${r.id}`);
    writeJson(path.join(dir, 'outcome.json'), r.outcome);
    writeJson(path.join(dir, 'reward.json'), r.reward);
    // The full snapshot repeats the starting records twice. Keep what the run changed: the chat, the audit log and the changed records.
    const apps = Object.fromEntries(Object.entries(r.state.apps).map(([app, s]) => {
      const list = Object.keys(s.data).find((k) => Array.isArray(s.data[k]) && k !== 'conversations');
      const before = new Map(s.initial_data[list].map((x) => [x.id, JSON.stringify(x)]));
      return [app, { virtual_now: s.virtual_now, version: { epoch: s.epoch, revision: s.revision }, new_or_changed: s.data[list].filter((x) => before.get(x.id) !== JSON.stringify(x)), audit: s.audit }];
    }));
    writeJson(path.join(dir, 'state-changes.json'), { task_id: id, chat: r.state.chat, apps });
  }
  console.log(report);
  execFileSync(process.execPath, [path.join(REPO, 'scripts/lifepack/manifest.cjs'), PACKAGE], { stdio: 'inherit' });
  process.exit(failures ? 1 : 0);
}
main().catch((error) => { console.error(error.message); process.exit(1); });
