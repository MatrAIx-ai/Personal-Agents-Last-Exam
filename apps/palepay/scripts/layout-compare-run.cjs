#!/usr/bin/env node
'use strict';
// Measures the publicly accessible Venmo profile page (https://venmo.com/u/venmo)
// against PalePay's /people/pr-owen-1 using the exact FACTS JS from
// skills/env/skills/gui-layout-compare/scripts/layout_facts.py, then invokes
// layout_compare.py to score and render evidence/layout/report/index.html.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const LAYOUT_DIR = path.join(APP, 'evidence/layout');
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const { start } = require(path.join(REPO, 'runtime/web/server.cjs'));

const WIDTH = 1280;
const HEIGHT = 860;
const SETTLE_MS = 1800;

function extractFactsJs() {
  const py = fs.readFileSync(path.join(REPO, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'), 'utf8');
  const m = py.match(/FACTS = r"""([\s\S]*?)"""/);
  if (!m) throw new Error('Could not extract FACTS from layout_facts.py');
  return m[1];
}

function shotName(name) {
  const safe = name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._]+|[._]+$/g, '') || 'page';
  const digest = crypto.createHash('sha1').update(name).digest('hex').slice(0, 8);
  return `${safe}-${digest}.jpg`;
}

async function main() {
  const factsJs = extractFactsJs();
  fs.mkdirSync(path.join(LAYOUT_DIR, 'shots-ref'), { recursive: true });
  fs.mkdirSync(path.join(LAYOUT_DIR, 'shots-app'), { recursive: true });

  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-layout-'));
  let host, browser;

  try {
    host = await start({ app: 'palepay', registry: prepared.registry, run: 'layout-run', stateDir, profile: 'scenario', port: 0 });
    browser = await chromium.launch({ headless: true });

    // 1. Measure reference: public signed-out Venmo profile page (https://venmo.com/u/venmo)
    const refCtx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
    const refPage = await refCtx.newPage();
    await refPage.goto('https://venmo.com/u/venmo', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await refPage.waitForTimeout(SETTLE_MS);
    const refFacts = await refPage.evaluate(`(${factsJs})()`);
    const refShot = shotName('profile');
    await refPage.screenshot({ path: path.join(LAYOUT_DIR, 'shots-ref', refShot), type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: WIDTH, height: Math.min(HEIGHT, 2400) } });
    refFacts.shot = path.join('shots-ref', refShot);
    await refCtx.close();

    // 2. Measure candidate: PalePay /people/pr-owen-1
    const appCtx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
    const appPage = await appCtx.newPage();
    await appPage.goto(host.accessUrl, { waitUntil: 'networkidle' });
    await appPage.waitForSelector('h1.page-title');
    await appPage.goto(host.url + '/people/pr-owen-1', { waitUntil: 'networkidle' });
    await appPage.waitForSelector('[data-profile-hero="pr-owen-1"]');
    await appPage.waitForTimeout(SETTLE_MS);
    const appFacts = await appPage.evaluate(`(${factsJs})()`);
    const appShot = shotName('profile');
    await appPage.screenshot({ path: path.join(LAYOUT_DIR, 'shots-app', appShot), type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: WIDTH, height: Math.min(HEIGHT, 2400) } });
    appFacts.shot = path.join('shots-app', appShot);
    await appCtx.close();

    const refJsonPath = path.join(LAYOUT_DIR, 'reference.json');
    const candJsonPath = path.join(LAYOUT_DIR, 'candidate.json');
    fs.writeFileSync(refJsonPath, JSON.stringify({ profile: refFacts }, null, 1) + '\n');
    fs.writeFileSync(candJsonPath, JSON.stringify({ profile: appFacts }, null, 1) + '\n');

    // 3. Run layout_compare.py to score and build report/index.html
    const cmp = spawnSync(
      'python3',
      [
        path.join(REPO, 'skills/env/skills/gui-layout-compare/scripts/layout_compare.py'),
        refJsonPath,
        candJsonPath,
        '--title',
        'PalePay and Venmo (public profile)',
      ],
      { encoding: 'utf8' }
    );
    fs.writeFileSync(path.join(LAYOUT_DIR, 'layout-compare.txt'), cmp.stdout);
    console.log(cmp.stdout);
    if (cmp.stderr) console.error(cmp.stderr);
  } finally {
    if (browser) await browser.close();
    if (host) await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
