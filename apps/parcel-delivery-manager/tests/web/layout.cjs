#!/usr/bin/env node
'use strict';
// The App's side of the layout comparison (skills/env/skills/gui-layout-compare). Starts the
// shared Web Host on a run of its own, loads a seed into it through Infra MCP, and has the
// skill's layout_facts.py measure each page in that one session, at the viewport the GUI
// evidence is captured at.
//
//   node tests/web/layout.cjs [DIR] [--seed ID] [--as-of TIME] [--actor PERSON] [NAME=/address ...]
//
// Writes DIR/candidate.json and DIR/shots-app/ (DIR defaults to evidence/layout). With no seed it
// loads the two-year dataset as it stands at the end of its window, and with no pages it measures
// the pairs that evidence/reference/references.json records, each under the name its reference
// page has. A page is NAME=/address.
// Needs a public PALE checkout (or PALE_RUNTIME_ROOT), and Python 3.9 or newer with Playwright
// and Chromium: PYTHON names the interpreter (default python3), LAYOUT_PORT the Host's port
// (default 4317). The reference side is measured by tests/web/layout-reference.py and the two
// are scored with the skill's layout_compare.py; evidence/layout/README.md has the commands.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');

const appDir = path.resolve(__dirname, '../..');
let runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) {
  let root = appDir;
  while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) {
    const parent = path.dirname(root);
    if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    root = parent;
  }
  runtime = path.join(root, 'runtime');
}
const {start} = require(path.join(runtime, 'web/server.cjs'));
const APP = require('../../app.json').app_id;
const registry = path.join(appDir, 'web.registry.json');
const script = path.join(path.dirname(runtime), 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py');
// The viewport of evidence/sequences.json, and the wait after each page has loaded.
const WIDTH = 1280, HEIGHT = 800, SETTLE_MS = 1200;
// The pages measured when none is named: the pairs of the layout comparison, in the dataset as
// it stands at the end of its window (run clock 2027-01-01T05:00:00Z) for its recipient. Pages
// with no reference page that can be measured are listed beside them as not applicable.
const {layout} = require('../../evidence/reference/references.json');
const PAGES = Object.fromEntries(layout.pairs.map(pair => [pair.name, pair.app_page]));

async function main() {
  const args = process.argv.slice(2), options = {seed: layout.seed}, pages = [];
  let out = path.join(appDir, 'evidence/layout');
  for (let i = 0; i < args.length; i++) {
    const key = {'--seed': 'seed', '--as-of': 'asOf', '--actor': 'actor'}[args[i]];
    if (key) options[key] = args[++i];
    else if (/^[\w-]+=\//.test(args[i])) pages.push(args[i].split(/=(.*)/s).slice(0, 2));
    else out = args[i];
  }
  if (!pages.length) { assert.equal(options.seed, layout.seed, 'Name the pages to measure in seed ' + options.seed + ' as NAME=/address.'); pages.push(...Object.entries(PAGES)); }
  out = path.resolve(out);
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-layout-'));
  const host = await start({app: APP, registry, stateDir, run: 'layout', profile: 'sandbox', port: Number(process.env.LAYOUT_PORT || 4317)});
  let status = 1;
  try {
    const loaded = await require('../../scripts/load-seed.cjs').loadSeed({...options, run: 'layout', stateDir, registry});
    console.log('Seed ' + loaded.seed + ' as ' + loaded.owner_person_id + ', run clock ' + loaded.virtual_now);
    const origin = new URL(host.accessUrl).origin;
    // The Host answers from this process, so the measurement runs beside it, not in its place.
    const measuring = spawn(process.env.PYTHON || 'python3', [script, path.join(out, 'candidate.json'), '--width', WIDTH, '--height', HEIGHT, '--settle-ms', SETTLE_MS, '--browser', 'chromium',
      '--shots', path.join(out, 'shots-app'), '--first', host.accessUrl, ...pages.map(([name, address]) => name + '=' + origin + address)].map(String), {stdio: 'inherit'});
    status = await new Promise(done => { measuring.on('error', e => { console.error(e.message); done(1); }); measuring.on('exit', code => done(code ?? 1)); });
  } finally {
    await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  process.exitCode = status;
}
module.exports = {PAGES, WIDTH, HEIGHT, SETTLE_MS};
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });
