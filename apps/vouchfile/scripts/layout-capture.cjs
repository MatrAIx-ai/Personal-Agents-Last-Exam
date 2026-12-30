'use strict';
// GUI layout comparison with the reference service (Interfolio Dossier), with the repository's gui-layout-compare skill.
//
//   node scripts/layout-capture.cjs       # from apps/vouchfile; npm run evidence:layout
//
// Starts a Host with the default seed in a new run, measures each page in the state of its reference page with
// scripts/layout_capture.py (candidate.json, shots-app/), then scores the pairs against evidence/layout/reference.json with
// layout_compare.py (layout-compare.txt, report/). VOUCHFILE_PYTHON and VOUCHFILE_BROWSER work as in tests/gui-browser.cjs.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync, spawn} = require('node:child_process');
const {start, findRoot} = require('./gui-host.cjs');

async function main() {
  const root = findRoot(), out = path.join(path.resolve(__dirname, '..'), 'evidence/layout'), skill = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
  const stamp = Date.now().toString(36), stateDir = path.join(root, '.artifacts/vouchfile-layout/state-' + stamp), [python, ...rest] = (process.env.VOUCHFILE_PYTHON || 'python3').split(' ');
  fs.rmSync(path.join(out, 'shots-app'), {recursive: true, force: true});
  const host = await start({run: 'layout-' + stamp, stateDir});
  try {
    const code = await new Promise(done => spawn(python, [...rest, path.join(__dirname, 'layout_capture.py'), host.accessUrl, skill, out, process.env.VOUCHFILE_BROWSER || 'chrome'], {stdio: 'inherit'}).on('exit', done));
    if (code) { process.exitCode = 1; return; }
  } finally { await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
  const scored = spawnSync(python, [...rest, path.join(skill, 'layout_compare.py'), 'reference.json', 'candidate.json', '--title', 'Vouchfile and Interfolio Dossier'], {cwd: out, encoding: 'utf8'});
  // The report path is printed relative to this checkout.
  fs.writeFileSync(path.join(out, 'layout-compare.txt'), scored.stdout.split(root).join('<checkout>')); process.stdout.write(scored.stdout.split('\n').slice(-3).join('\n') + scored.stderr);
  process.exitCode = scored.status;
}
main().catch(error => { console.error(error); process.exitCode = 1; });
