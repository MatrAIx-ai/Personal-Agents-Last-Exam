'use strict';
// Measures the ten scored Merrowby pages for the gui-layout-compare skill and
// writes evidence/layout/candidate.json in the skill's format. It runs the
// skill's own FACTS function, read from layout_facts.py, in Chromium through the
// repository's pinned Node Playwright, so the measurement needs no Python
// package. Pages are measured in the evaluation account quintero, as
// evidence/layout/README.md records.
//
//   node dev/layout-candidate.cjs [--width 1940 --height 872]   (from apps/merrowby, inside the public checkout)
//
// The size must match the reference side. The references were measured in the
// author's own Chrome window, whose page area was 1940 by 872 CSS pixels.
const {spawn} = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const skill = path.join(root, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py');
const out = path.join(app, 'evidence/layout/candidate.json'), shots = path.join(app, 'evidence/layout/shots-app');
const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : fallback; };
const WIDTH = arg('width', 1940), HEIGHT = arg('height', 872), SETTLE_MS = 1200;
const PAIRS = {home:'#/home', card:'#/card', fees:'#/fees', times:'#/times', renew:'#/renew', status:'#/applications/ap-1', offices:'#/offices',
  office:'#/offices/of-2', book:'#/appointments/new', report:'#/report'};

const source = fs.readFileSync(skill, 'utf8');
const FACTS = /FACTS = r"""([\s\S]*?)"""/.exec(source)[1];
// The skill names each picture after its pair, with a hash so names never collide.
const shotName = name => name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) + '-' + crypto.createHash('sha256').update(name).digest('hex') + '.jpg';

function startHost(stateDir) {
  const child = spawn(process.execPath, [path.join(app, 'dev/serve.cjs'), '--dataset', 'quintero', '--run', 'layout-quintero', '--state-dir', stateDir],
    {cwd:app, stdio:['ignore', 'pipe', 'pipe']});
  return new Promise((resolve, reject) => {
    let text = '';
    child.stdout.on('data', b => { text += b; const m = /Open (\S+)/.exec(text); if (m) resolve({child, url:m[1]}); });
    child.stderr.on('data', b => { text += b; });
    child.on('exit', code => reject(Error('The Web Host exited (' + code + '): ' + text)));
  });
}

(async () => {
  const {chromium} = require('playwright');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-layout-'));
  const host = await startHost(stateDir);
  const browser = await chromium.launch({headless:true});
  try {
    const context = await browser.newContext({viewport:{width:WIDTH, height:HEIGHT}, deviceScaleFactor:1});
    const page = await context.newPage();
    const load = async url => {
      await page.goto(url, {waitUntil:'domcontentloaded', timeout:90000});
      await page.waitForLoadState('networkidle', {timeout:20000}).catch(() => {});
      await page.evaluate('document.fonts.ready');
      await page.waitForTimeout(SETTLE_MS);
    };
    // The access link opens the Host's session; every page then shares it.
    await load(host.url);
    const origin = new URL(host.url).origin, got = {};
    fs.rmSync(shots, {recursive:true, force:true});
    fs.mkdirSync(shots, {recursive:true});
    for (const [name, route] of Object.entries(PAIRS)) {
      await load(origin + '/' + route);
      // Node Playwright evaluates a string as an expression, so the function is called explicitly.
      const facts = await page.evaluate('(' + FACTS + ')()');
      // Record the route, not the run's port, so the file is the same on every rerun.
      facts.url = 'http://127.0.0.1/' + route;
      const file = shotName(name);
      await page.screenshot({path:path.join(shots, file), fullPage:true, type:'jpeg', quality:70,
        clip:{x:0, y:0, width:facts.viewport, height:Math.min(2400, facts.scroll_h)}});
      got[name] = {...facts, shot:path.join('shots-app', file)};
      console.log(name + ': measured ' + route + ' (' + (await page.title()) + ')');
    }
    fs.writeFileSync(out, JSON.stringify(got, null, 1) + '\n');
    console.log(Object.keys(got).length + ' pages measured -> ' + path.relative(root, out));
  } finally {
    await browser.close();
    host.child.kill('SIGTERM');
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
