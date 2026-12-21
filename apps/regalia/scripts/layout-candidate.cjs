'use strict';
// Measures the three deposit-site pages with the gui-layout-compare skill's layout_facts.py and writes
// evidence/layout/candidate.json and evidence/layout/shots-app/. One sandbox run from the post-defense smoke seed:
// submission-status (/status) and deposit-form (/deposit) are measured first; then Version 8 is deposited with a
// 12-month embargo through the Agent connection, and deposit-confirmation (/receipt) is measured.
//
//   node scripts/layout-candidate.cjs          # from apps/regalia
//
// Browser: python3 with Playwright and Chrome by default; REGALIA_PLAYWRIGHT_SIF=<path>/playwright-python.sif runs
// layout_facts.py with Playwright's Chromium in that Apptainer image (pylib/ next to the image), as tests/gui-browser.cjs.
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {start} = require('./gui-host.cjs');

const appDir = path.resolve(__dirname, '..');
let root = appDir; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.join(appDir, 'evidence/layout'), shots = path.join(out, 'shots-app');
const facts = path.join(root, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py');
const work = path.join(root, '.artifacts/regalia-layout'), stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

// Asynchronous: the Web Host runs in this process, so a blocking spawn would stop it from answering the browser.
async function measure(file, access, pages) {
  const sif = process.env.REGALIA_PLAYWRIGHT_SIF;
  const args = [facts, file, ...pages, '--width', '1440', '--height', '900', '--settle-ms', '1500', '--shots', shots, '--first', access];
  let cmd = 'python3', full = args;
  if (sif) {
    const c = path.dirname(path.resolve(sif)), tmp = path.join(work, 'tmp'); fs.mkdirSync(tmp, {recursive: true});
    cmd = 'apptainer';
    full = ['exec', '--cleanenv', '--env', 'PYTHONPATH=' + c + '/pylib,PLAYWRIGHT_BROWSERS_PATH=/ms-playwright,HOME=' + tmp + ',TMPDIR=' + tmp,
      '--bind', root + ':' + root, '--bind', c + ':' + c, sif, 'python3', ...args, '--browser', 'chromium'];
  }
  const code = await new Promise(resolve => { const c = spawn(cmd, full, {stdio: 'inherit'}); c.on('exit', x => resolve(x ?? 1)); c.on('error', () => resolve(1)); });
  if (code !== 0) throw Error('layout_facts.py exited with ' + code);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function main() {
  fs.mkdirSync(work, {recursive: true});
  fs.rmSync(shots, {recursive: true, force: true}); fs.mkdirSync(shots, {recursive: true});
  const run = 'layout-' + stamp, stateDir = path.join(work, 'state');
  const host = await start({run, seed: 'post-defense', profile: 'sandbox', stateDir});
  const infra = new Client('regalia', 'infra', run, stateDir, 'regalia-layout', {registry: host.registry});
  const agent = new Client('regalia', 'agent', run, stateDir, 'regalia-layout', {registry: host.registry});
  try {
    await infra.initialize(); await agent.initialize();
    const O = host.url;
    const a = await measure(path.join(work, 'a.json'), host.accessUrl, ['submission-status=' + O + '/status', 'deposit-form=' + O + '/deposit']);
    const version = (await infra.call('env.snapshot')).version;
    const done = await agent.call('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 12, expected_version: version, request_id: 'layout-deposit'});
    if (done.status !== 'ok' && done.status !== 'committed') throw Error('deposit: ' + JSON.stringify(done));
    const b = await measure(path.join(work, 'b.json'), host.accessUrl, ['deposit-confirmation=' + O + '/receipt']);
    const all = {...a, ...b};
    for (const page of Object.values(all)) if (page.shot) page.shot = 'shots-app/' + path.basename(page.shot);
    fs.writeFileSync(path.join(out, 'candidate.json'), JSON.stringify(all, null, 1) + '\n');
    console.log('Wrote evidence/layout/candidate.json: ' + Object.keys(all).join(', '));
  } finally {
    await Promise.allSettled([infra.close(), agent.close()]);
    await host.close();
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
