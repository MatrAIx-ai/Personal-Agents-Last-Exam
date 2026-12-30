'use strict';
// The browser session the page checks share (tests/web-quality.cjs, tests/web-f2.cjs): a fresh Host run on a random
// port above 20000, an Infra and an Agent MCP connection to the same run, and a Chromium page at 1280 x 900 with a
// mouse or at 390 x 844 as a phone (touch, device pixel ratio 2), with the helpers a check uses. Needs the
// repository's pinned Playwright.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const locate = require('../scripts/locate.cjs');
const runtime = locate.runtimeDir();
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [path.dirname(runtime)]}));
const registry = path.join(locate.packageDir, 'web.registry.json');
const out = locate.option('output') || path.join(path.dirname(runtime), '.artifacts/web/platewright-quality');
const only = (process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] || '' : '').split(',').filter(Boolean);
const P = 'platewright.';
const WAIT = {timeout: 30000};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function session(browser, phone, run = 'quality') {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'platewright-' + run + '-'));
  // A random port above 20000; another one when it is taken.
  let host;
  for (let i = 0; !host; i++) {
    try { host = await start({app: 'platewright', registry, run, stateDir, profile: 'sandbox', port: 20001 + Math.floor(Math.random() * 40000)}); }
    catch (e) { if (e.code !== 'EADDRINUSE' || i >= 5) throw e; }
  }
  const infra = new Client('platewright', 'infra', run, stateDir, run + '-infra', {registry}); await infra.initialize();
  const mcp = new Client('platewright', 'agent', run, stateDir, run + '-agent', {registry}); await mcp.initialize();
  const ctx = await browser.newContext(phone ? {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, deviceScaleFactor: 2} : {viewport: {width: 1280, height: 900}});
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const idle = () => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && !document.querySelector('#records .empty h3')?.textContent.startsWith('Loading') && !document.querySelector('.pw-panel[aria-busy="true"]') && !/^Saving/.test(document.querySelector('#status')?.textContent || ''), null, WAIT);
  let opened = false;
  const go = async hash => { if (!opened) { opened = true; await page.goto(host.accessUrl); await idle(); }
    await page.goto(host.url + '/' + hash); await idle(); await sleep(300); };
  const event = async (operation, payload) => { const snap = await infra.call('env.snapshot', {});
    const r = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'ev-' + Math.random().toString(36).slice(2), at: '2026-11-08T09:00:00-05:00', operation: P + operation, payload}});
    if (r.status !== 'committed' && r.status !== 'ok') throw new Error('event refused: ' + JSON.stringify(r).slice(0, 300)); return r; };
  // A press as a person makes it: a click with the mouse, a tap on the phone.
  const press = async loc => { const b = await loc.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  const twice = async (loc, gap = 120) => { const b = await loc.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    for (let i = 0; i < 2; i++) { if (i) await sleep(gap); if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); } };
  const nav = async label => { if (phone && !(await page.evaluate(() => document.body.classList.contains('pw-drawer-open')))) await page.click('.pw-burger');
    await page.click(`nav button:has-text("${label}")`); await idle(); await sleep(300); };
  const status = () => page.evaluate(() => ({text: document.querySelector('#status')?.textContent || '', error: !!document.querySelector('#status')?.dataset.error}));
  const forms = () => page.evaluate(() => [...document.querySelectorAll('dialog[open]:not(.pw-sheet), section.pw-formpage')].map(d => d.getAttribute('aria-label')));
  const close = async () => { await ctx.close(); await mcp.close?.(); await infra.close?.(); await host.close?.(); fs.rmSync(stateDir, {recursive: true, force: true}); };
  return {page, mcp, idle, go, event, press, twice, nav, status, forms, errors, close, phone};
}

// Runs CHECKS ({name: async s => [ok, detail]}) at both widths, each on a fresh session; writes report.json to dir.
async function runChecks(CHECKS, {schema, run, dir = out, filter = only}) {
  fs.mkdirSync(dir, {recursive: true});
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const [name, fn] of Object.entries(CHECKS)) {
      if (filter.length && !filter.some(o => name.startsWith(o))) continue;
      for (const phone of [false, true]) {
        const s = await session(browser, phone, run), label = name + (phone ? ' @390 touch' : ' @1280');
        let ok = false, detail;
        try { [ok, detail] = await fn(s); if (s.errors.length) { ok = false; detail = {detail, errors: s.errors}; } }
        catch (e) { detail = {error: String(e.stack || e).slice(0, 800), pageErrors: s.errors}; try { await s.page.screenshot({path: path.join(dir, name.slice(0, 3).trim() + (phone ? '-390' : '-1280') + '-error.png')}); } catch (x) { /* no picture */ } }
        finally { await s.close(); }
        results.push({name: label, passed: !!ok, detail});
        process.stdout.write((ok ? 'ok   ' : 'FAIL ') + label + (ok ? '' : ' ' + JSON.stringify(detail).slice(0, 600)) + '\n');
      }
    }
  } finally { await browser.close(); }
  const report = {schema, node: process.version, passed: results.every(r => r.passed), count: results.length, failed: results.filter(r => !r.passed).length, results};
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  process.stdout.write(`${results.length - report.failed} of ${results.length} checks pass\n`);
  if (!report.passed) process.exitCode = 1;
  return report;
}

module.exports = {session, runChecks, sleep, WAIT, P, out, only};
