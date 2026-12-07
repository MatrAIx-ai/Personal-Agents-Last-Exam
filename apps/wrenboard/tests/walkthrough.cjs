#!/usr/bin/env node
'use strict';
// Records the click-through of the three core flows as a video, with real clicks in Chromium on the shared Web Host:
//   1. search, filter, save a posting, switch on the alert of the search;
//   2. choose a résumé version, apply in three steps, see the status in My Applications, reload;
//   3. open to work: hide from one more employer, see the result, save.
// It also writes the three pictures paired with the original at the original's viewport (951 x 667).
// Usage: node apps/wrenboard/tests/walkthrough.cjs <output directory>. The checks themselves are in web.browser.cjs.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
let root = __dirname;
while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout.'); root = parent; }
const {chromium} = require('playwright'), {start} = require(path.join(root, 'runtime/web/server.cjs'));
const out = path.resolve(process.argv[2] || path.join(root, '.artifacts/wrenboard-walkthrough'));
(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrenboard-walk-')), browser = await chromium.launch({headless: true});
  const host = await start({app: 'wrenboard', registry: path.resolve(__dirname, '../registry.json'), stateDir, run: 'walkthrough'});
  try {
    const settle = async page => { await page.waitForFunction(() => /^Signed in as |^Saved/.test(document.querySelector('#status').textContent)); await page.waitForTimeout(250); };
    // The paired pictures, before anything is changed.
    const still = await (await browser.newContext({viewport: {width: 951, height: 667}})).newPage();
    await still.goto(host.accessUrl); await settle(still);
    for (const [name, address] of [['wrenboard-job-search', '#/jobs?q=analyst'], ['wrenboard-open-to-work', '#/profile/open-to-work'], ['wrenboard-apply-resume', '#/jobs/post-ot-221/apply']]) {
      await still.evaluate(a => { document.querySelector('#status').textContent = 'Loading…'; location.hash = a; }, address); await settle(still); await still.screenshot({path: path.join(out, name + '.png')}); }
    await still.context().close();
    const context = await browser.newContext({viewport: {width: 1280, height: 800}, recordVideo: {dir: out, size: {width: 1280, height: 800}}}), page = await context.newPage();
    const pause = (ms = 1100) => page.waitForTimeout(ms), click = async selector => { await page.hover(selector); await pause(350); await page.click(selector); await settle(page); await pause(); };
    await page.goto(host.accessUrl); await settle(page); await pause();
    // 1. Search, filter, save, alert.
    await page.click('input[name=query]'); await page.type('input[name=query]', 'analyst', {delay: 90}); await page.press('input[name=query]', 'Enter'); await settle(page); await pause();
    await page.selectOption('select[name=work-mode]', 'hybrid'); await settle(page); await pause();
    await click('.collection .wb-job >> nth=1'); await click('[data-action="postings.save"]'); await click('[data-action="searches.create"]');
    // 2. Résumé version, apply, status.
    await page.selectOption('select[name=work-mode]', 'remote'); await settle(page); await pause(); await click('[data-record-id="post-ot-221"]'); await click('[data-action=apply]');
    await page.selectOption('.wb-apply [name=version]', '3'); await settle(page); await pause(1400);
    await click('#next');
    await page.selectOption('.wb-apply [name="q:q1"]', 'true'); await pause(500);
    await page.type('.wb-apply [name="q:q2"]', 'The late-delivery dashboard: dispatch stopped phoning depots.', {delay: 25}); await pause(600);
    await click('#preview-button'); await page.mouse.wheel(0, 500); await pause(1600);
    await click('[data-action="applications.submit"]'); await pause(1200);
    await page.reload(); await settle(page); await pause(1400);
    // 3. Open to work.
    await click('[data-view=profile]'); await click('#visibility [data-action="account.update"]');
    await page.locator('label:has(input[name=hidden][value="emp-finchline"])').scrollIntoViewIfNeeded(); await pause(500);
    await page.click('label:has(input[name=hidden][value="emp-finchline"])'); await page.waitForFunction(() => document.querySelectorAll('#visibility-preview [data-affiliate-id]').length === 1);
    await page.locator('#visibility-preview').scrollIntoViewIfNeeded(); await pause(1800);
    await click('.wb-otw-form [data-action="account.update"]'); await pause(1500);
    const video = page.video(); await context.close(); fs.renameSync(await video.path(), path.join(out, 'walkthrough.webm'));
    console.log('Written to ' + out);
  } finally { await browser.close(); await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
})().catch(e => { console.error(e); process.exitCode = 1; });
