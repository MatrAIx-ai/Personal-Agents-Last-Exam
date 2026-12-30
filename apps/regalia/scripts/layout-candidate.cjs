'use strict';
// Measures the student pages with the gui-layout-compare skill's layout_facts.py in the states of the Vireo pages in
// evidence/layout/reference.json, and writes evidence/layout/candidate.json and evidence/layout/shots-app/. Two sandbox runs:
// the seed before-application goes from an empty list to a submitted application, and the default evaluation seed hannah
// from Needs Correction to Approved. States are reached through the Agent and Infra connections, not by the browser.
//
//   node scripts/layout-candidate.cjs          # from apps/regalia
//
// Browser: python3 with Playwright and Chrome by default; REGALIA_PLAYWRIGHT_SIF=<path>/playwright-python.sif runs
// layout_facts.py with Playwright's Chromium in that Apptainer image (pylib/ next to the image), as tests/gui-browser.cjs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const {start} = require('./gui-host.cjs');

const appDir = path.resolve(__dirname, '..');
let root = appDir; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.join(appDir, 'evidence/layout'), shots = path.join(out, 'shots-app');
const facts = path.join(root, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py');
const work = path.join(root, '.artifacts/regalia-layout'), stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

// Asynchronous: the Web Host runs in this process, so a blocking spawn would stop it from answering the browser.
async function measure(file, access, pages, clicks = []) {
  const sif = process.env.REGALIA_PLAYWRIGHT_SIF;
  const args = [facts, file, ...pages, '--width', '1440', '--height', '900', '--settle-ms', '1500', '--shots', shots, '--first', access, ...clicks.flatMap(c => ['--click', c])];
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

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
async function session(seed, work_) {
  const run = 'layout-' + seed + '-' + stamp, stateDir = path.join(work, 'state'), host = await start({run, seed, profile: 'sandbox', stateDir});
  const infra = new Client('regalia', 'infra', run, stateDir, 'regalia-layout', {registry: host.registry}), agent = new Client('regalia', 'agent', run, stateDir, 'regalia-layout', {registry: host.registry});
  let n = 0;
  const version = async () => (await infra.call('env.snapshot')).version, all = {};
  const ok = r => { if (r.status !== 'committed') throw Error(JSON.stringify(r).slice(0, 400)); return r; };
  const s = {
    all, page: async (pages, clicks) => Object.assign(all, await measure(path.join(work, 'part-' + seed + '-' + (++n) + '.json'), host.accessUrl, Object.entries(pages).map(([k, v]) => k + '=' + host.url + v), clicks)),
    write: async (name, args) => ok(await agent.call('regalia.' + name, {...args, expected_version: await version(), request_id: 'layout-' + (++n)})),
    approve: async id => { const snap = await infra.call('env.snapshot'); return ok(await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'layout-approve', at: snap.snapshot.virtual_now, operation: 'regalia.format.reviewed', payload: {submission_id: id, result: 'approved', changes: []}}})); }
  };
  try { await infra.initialize(); await agent.initialize(); await work_(s); return all; } finally { await Promise.allSettled([infra.close(), agent.close()]); await host.close(); }
}

async function main() {
  fs.mkdirSync(work, {recursive: true});
  fs.rmSync(shots, {recursive: true, force: true}); fs.mkdirSync(shots, {recursive: true});
  const LIST = '/submission/history', VIEW = '/submission/view';
  const first = await session('before-application', async s => {
    await s.page({'submissions-empty': LIST, 'new-submission': '/submission/new'});
    await s.write('application.update', {personal: {college: 'College of Engineering', major: 'Robotics', permanent_phone: '312-555-0105', permanent_address: '14 Gantry Street, Fairmont, IL 60999', permanent_email: 'wen.zhao@mail.example'},
      licenses: {repository: true, database: true}, information: {abstract: 'Legged robots lose footing on loose and uneven ground. This dissertation learns a terrain-aware locomotion policy from onboard sensing and tests it in simulation and on a quadruped robot.', keywords: ['legged robots'], subjects: ['Robotics'], embargo_months: 24}});
    await s.page({'personal-information': '/submission/step/1', 'license-agreement': '/submission/step/2', 'document-information': '/submission/step/3', 'file-upload': '/submission/step/4', 'submissions-in-progress': LIST, 'confirm-submit': '/submission/step/5'});
    await s.write('application.submit', {version_id: 'doc-1.v4'});
    await s.page({'submission-complete': '/submission/complete', 'submissions-submitted': LIST, 'submission-view-submitted': VIEW});
  });
  const second = await session('hannah', async s => {
    await s.page({'submissions-needs-correction': LIST, 'submission-view-needs-correction': VIEW});
    const bytes = Buffer.from('%PDF-1.4\n% version 16\n%%EOF\n');
    const added = await s.write('document.add', {id: 'doc-1', file: {filename: 'Hannah_Okoye_Strand_dissertation_v16.pdf', mime_type: 'application/pdf', base64: bytes.toString('base64'), sha256: sha(bytes)}});
    await s.page({'submission-view-replaced': VIEW, 'corrections-confirm': VIEW}, ['corrections-confirm=Corrections Completed']);
    const sent = await s.write('application.submit', {version_id: added.version_id});
    await s.page({'submission-corrected': '/submission/corrected', 'submission-view-corrected': VIEW});
    await s.approve(sent.submission.id);
    await s.page({'submissions-approved': LIST, 'submission-view-approved': VIEW});
  });
  const all = {...first, ...second};
  for (const page of Object.values(all)) { if (page.measurement_error) throw Error(page.measurement_error); if (page.shot) page.shot = 'shots-app/' + path.basename(page.shot); }
  // Vireo's versions of these two pages hold a few lines of text and no structure the skill can score. They are N/A pairs:
  // their pictures are kept in evidence/layout/unscored/ and they are left out of both facts files.
  const aside = path.join(out, 'unscored'); fs.mkdirSync(aside, {recursive: true});
  for (const name of ['new-submission', 'submission-corrected']) { fs.renameSync(path.join(out, all[name].shot), path.join(aside, name + '-regalia.jpg')); delete all[name]; }
  fs.writeFileSync(path.join(out, 'candidate.json'), JSON.stringify(all, null, 1) + '\n');
  console.log('Wrote evidence/layout/candidate.json: ' + Object.keys(all).join(', '));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
