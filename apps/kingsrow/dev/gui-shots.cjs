#!/usr/bin/env node
'use strict';
// Starts the shared Web Host for Kingsrow on a fresh run, applies the example event
// through the Infra connection, visits every page at 1440x900 and saves screenshots and
// browser console errors to .artifacts/kingsrow-shots/. Needs `npm ci` and
// `npx playwright install chromium` at the repository root.
const path = require('node:path'), fs = require('node:fs');
const repo = path.resolve(__dirname, '../../..');
const {start} = require(path.join(repo, 'runtime/web/server.cjs'));
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const {chromium} = require(path.join(repo, 'node_modules/playwright'));

const out = path.join(repo, '.artifacts/kingsrow-shots');
const prepared = require(path.join(repo, 'runtime/prepare.cjs')).prepare(path.resolve(__dirname, '..'));
process.once('exit', prepared.cleanup);
const registry = prepared.registry;
const stateDir = path.join(repo, '.artifacts/kingsrow-state');
const run = 'gui-' + Date.now();
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['/', '/game/g-marek-09', '/game/g-marek-01', '/analysis?game=g-jonah-04', '/analysis?game=g-marek-09',
  '/@/p-marek', '/@/p-daniela/following', '/team', '/team/t-halsted', '/swiss/sw-rapid-1210', '/training', '/training/dashboard/30', '/study', '/study/st-marek', '/about'];

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const host = await start({app: 'kingsrow', registry, run, stateDir, profile: 'sandbox'});
  const infra = new Client('kingsrow', 'infra', run, stateDir, 'kingsrow-gui-shots', {registry});
  await infra.initialize();
  const snap = await infra.call('env.snapshot', {});
  const event = require('../examples/scenario.json');
  const applied = await infra.call('env.apply_event', {expected_version: snap.version, event});
  console.log('event', applied.status);
  await infra.close();
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 1440, height: 900}});
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(host.accessUrl);
  await page.waitForSelector('.site-header', {timeout: 15000});
  const report = [];
  for (const p of pages) {
    await page.goto(host.url + p);
    await page.waitForSelector('.site-header', {timeout: 15000});
    await page.waitForTimeout(400);
    const name = (p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home') + '.png';
    await page.screenshot({path: path.join(out, name), fullPage: false});
    report.push({page: p, title: await page.title(), error: await page.locator('.page-error').count()});
  }
  await browser.close();
  await host.close();
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({run, report, errors}, null, 2));
  console.log(JSON.stringify({report, errors}, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
