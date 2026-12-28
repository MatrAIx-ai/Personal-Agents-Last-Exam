'use strict';
// Measures Tripmend's nine scored layout pairs with the gui-layout-compare skill.
//
//   node apps/tripmend/dev/layout.cjs candidate             measure Tripmend's pages into evidence/layout/candidate.json
//   node apps/tripmend/dev/layout.cjs reference DIR         measure the saved Allianz pages in DIR into evidence/layout/reference.json
//   node apps/tripmend/dev/layout.cjs compare               score the pairs and write layout-compare.txt and report/
//
// Run from the repository root. It needs Python 3.9 or newer with Playwright for Python;
// set LAYOUT_PYTHON to that interpreter if it is not python3. The saved pages stay
// outside the repository, and reference.json names each one by its file name only.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..'), out = path.join(app, 'evidence/layout');
const skill = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const python = process.env.LAYOUT_PYTHON || 'python3';
const VIEW = ['--width', '1440', '--height', '900', '--browser', 'chrome', '--settle-ms', '1500'];
const DATASET = 'okonjo';
// The made-up trip of the reference captures: Portugal, 5 to 14 March 2027, two travelers.
const TRIP = 'regions=PT&depart=2027-03-05&return=2027-03-14&deposit=2026-12-20&t=trv-1%3A240000%2Ctrv-2%3A240000';
// Pair name, Tripmend route, saved Allianz page.
const PAIRS = [
  ['home', '/', 'home.mhtml'],
  ['results', '/quote?' + TRIP, 'results.mhtml'],
  ['travelers', '/buy?' + TRIP + '&plan=plus&addon=0&total=28800', 'travelers.mhtml'],
  ['plans', '/plans', 'plans.mhtml'],
  ['plan', '/plans/plus', 'plan.mhtml'],
  ['alerts', '/alerts', 'alerts.mhtml'],
  ['alert', '/alerts/<newest>', 'alert.mhtml'],
  ['claims', '/claims', 'claims.mhtml'],
  ['checklist', '/claims/checklist', 'checklist.mhtml']
];
// claim_start, the claim tool's first step, is not applicable: neither of its first screens has the twelve pieces of
// text the measure needs, so the author recorded the pair as N/A on 28 December 2026 and it is left out of both lists.
// Asynchronous, because the Host that serves Tripmend's pages runs in this same process.
function run(args) {
  return new Promise((resolve, reject) => spawn(python, args, {cwd:root, stdio:'inherit'})
    .on('exit', code => code === 0 ? resolve() : reject(Error('layout_facts.py exited with ' + code))).on('error', reject));
}
// layout_facts.py writes a picture per page into shots-ref/ or shots-app/ beside the facts, so the facts name it by a
// short relative path. The report copies the pictures it shows; the two folders themselves are not committed.
const shots = side => { const dir = path.join(out, 'shots-' + side); fs.rmSync(dir, {recursive:true, force:true}); fs.mkdirSync(dir, {recursive:true}); return dir; };

async function candidate() {
  const {serve} = require('./serve.cjs');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmend-layout-state-'));
  const {host} = await serve({dataset:DATASET, run:'layout-' + DATASET, stateDir});
  try {
    const events = JSON.parse(fs.readFileSync(path.join(app, 'data/evaluation', DATASET, 'seed.json'), 'utf8')).known_events;
    const newest = [...events].sort((a, b) => Date.parse(b.known_at) - Date.parse(a.known_at))[0].id;
    const pages = PAIRS.map(([name, route]) => name + '=' + host.url + '/#' + route.replace('<newest>', newest));
    fs.mkdirSync(out, {recursive:true});
    await run([path.join(skill, 'layout_facts.py'), path.join(out, 'candidate.json'), ...VIEW, '--shots', shots('app'), '--first', host.accessUrl, ...pages]);
  } finally {
    await host.close();
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
}
async function reference(dir) {
  if (!dir || !fs.existsSync(dir)) { console.error('Give the folder of the saved Allianz pages.'); process.exit(2); }
  const present = PAIRS.filter(([, , file]) => fs.existsSync(path.join(dir, file)));
  const missing = PAIRS.filter(p => !present.includes(p)).map(([name]) => name);
  if (missing.length) console.log('Not saved, so not measured: ' + missing.join(', '));
  fs.mkdirSync(out, {recursive:true});
  await run([path.join(skill, 'layout_facts.py'), path.join(out, 'reference.json'), ...VIEW, '--shots', shots('ref'),
    ...present.map(([name, , file]) => name + '=' + 'file://' + path.resolve(dir, file))]);
  // The facts name each saved page by its file name, never by the folder it is kept in.
  const facts = JSON.parse(fs.readFileSync(path.join(out, 'reference.json'), 'utf8'));
  const text = JSON.stringify(facts, null, 2).split('file://' + path.resolve(dir) + '/').join('file:///tripmend-sources/allianz-pages/');
  fs.writeFileSync(path.join(out, 'reference.json'), text + '\n');
}
function compare() {
  const r = spawnSync(python, [path.join(skill, 'layout_compare.py'), path.join(out, 'reference.json'), path.join(out, 'candidate.json'),
    '--title', 'Tripmend and Allianz Travel Insurance'], {cwd:root, encoding:'utf8'});
  fs.writeFileSync(path.join(out, 'layout-compare.txt'), r.stdout);
  process.stdout.write(r.stdout.split('\n').slice(-3).join('\n'));
  if (r.status !== 0) { process.stderr.write(r.stderr); process.exit(r.status || 1); }
}

const [mode, arg] = process.argv.slice(2);
if (mode === 'candidate') candidate().catch(error => { console.error(error); process.exit(1); });
else if (mode === 'reference') reference(arg).catch(error => { console.error(error.message); process.exit(1); });
else if (mode === 'compare') compare();
else { console.error('Usage: node apps/tripmend/dev/layout.cjs candidate | reference DIR | compare'); process.exit(2); }
