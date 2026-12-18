'use strict';
// GUI layout comparison with the reference family portal (ShiftCare), with the repository's gui-layout-compare skill.
//
//   node scripts/layout-capture.cjs            # from apps/porchlight; writes evidence/layout/
//
// Starts one Host with the okafor seed (sandbox profile, only Porchlight loaded), measures each Porchlight page in the
// state of its reference page with scripts/layout_capture.py, then scores the pairs against
// evidence/layout/reference.json with layout_compare.py, which writes layout-compare.txt and report/.
// The reference pages were measured from MHTML captures kept outside the repository (evidence/layout/README.md).
// Browser: as tests/gui-browser.cjs: `python3` with Playwright, PORCHLIGHT_PYTHON for another interpreter, or
// PORCHLIGHT_PLAYWRIGHT_SIF=<path>/playwright-python.sif to run it in an Apptainer image with a pylib/ beside it.
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {start} = require('./gui-host.cjs');

const appDir = path.resolve(__dirname, '..');
let root = appDir; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { if (root === path.dirname(root)) throw Error('public runtime not found'); root = path.dirname(root); }
const skill = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const out = path.join(appDir, 'evidence/layout');
const work = path.join(root, '.artifacts/porchlight-layout');

function python(args) {
  if (process.env.PORCHLIGHT_PYTHON) return [...process.env.PORCHLIGHT_PYTHON.split(' '), ...args];
  const sif = process.env.PORCHLIGHT_PLAYWRIGHT_SIF;
  if (!sif) return ['python3', ...args];
  const c = path.dirname(path.resolve(sif)), tmp = path.join(work, 'tmp'); fs.mkdirSync(tmp, {recursive: true});
  return ['apptainer', 'exec', '--cleanenv', '--env', 'PYTHONPATH=' + c + '/pylib,PLAYWRIGHT_BROWSERS_PATH=/ms-playwright,TMPDIR=' + tmp,
    '--bind', root + ':' + root, '--bind', c + ':' + c, sif, 'python3', ...args];
}
function run(args, stdoutFile) {
  const [cmd, ...rest] = python(args);
  return new Promise(resolve => {
    const child = spawn(cmd, rest, {stdio: ['ignore', stdoutFile ? 'pipe' : 'inherit', 'inherit']});
    let text = '';
    if (stdoutFile) child.stdout.on('data', d => { text += d; process.stdout.write(d); });
    child.on('exit', c => { if (stdoutFile) fs.writeFileSync(stdoutFile, text); resolve(c ?? 1); });
    child.on('error', e => { console.error(e.message); resolve(1); });
  });
}

async function main() {
  fs.mkdirSync(work, {recursive: true}); fs.mkdirSync(out, {recursive: true});
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const stateDir = path.join(work, 'state-' + stamp);
  const host = await start({run: 'layout-' + stamp, seed: 'okafor', profile: 'sandbox', stateDir});
  let code;
  try {
    const config = path.join(work, 'config-' + stamp + '.json');
    fs.rmSync(path.join(out, 'shots-app'), {recursive: true, force: true});
    fs.writeFileSync(config, JSON.stringify({access: host.accessUrl, origin: host.url, facts: path.join(skill, 'layout_facts.py'),
      out: path.join(out, 'candidate.json'), shots: path.join(out, 'shots-app'), shots_rel: 'shots-app', width: 1440, height: 900}));
    code = await run([path.join(__dirname, 'layout_capture.py'), config]);
    fs.rmSync(config, {force: true});
  } finally { await host.close(); }
  if (code) { process.exitCode = code; return; }
  code = await run([path.join(skill, 'layout_compare.py'), path.join(out, 'reference.json'), path.join(out, 'candidate.json'),
    '--title', 'Porchlight family portal and the ShiftCare Family Portal'], path.join(out, 'layout-compare.txt'));
  process.exitCode = code;
}
main().catch(e => { console.error(e); process.exitCode = 1; });
