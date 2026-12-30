'use strict';
// Load check: Kitewatch's web page left idle on Home (its background check reads the account every 3 s) while MCP
// clients on the same run read back to back, so that Core's lock and the Host's own tools/list are contended. It counts
// every HTTP 400 and 403 the page received and every one that reached the screen: an error message, an in-page error or
// a background-check warning. The report names the code hash (apps/kitewatch/tests/code-hash.cjs: the package without
// evidence/) and the commit of the code it ran, never the full package hash, which changes when the report is added.
// Usage, from the repository root (needs Playwright on NODE_PATH):
//   node apps/kitewatch/evidence/load-check.cjs <port> [out.json] [--runs 2] [--seconds 120] [--clients 2] [--chrome]
//   (out.json defaults to apps/kitewatch/evidence/load-check.json)
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const repo = path.resolve(__dirname, '../../..'), pkg = path.join(repo, 'apps/kitewatch');
const {codeDigest} = require(path.join(pkg, 'tests/code-hash.cjs'));
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
const {startKitewatch} = require(path.join(repo, 'apps/kitewatch/examples/web.cjs'));
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const port = process.argv[2], outFile = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : path.join(__dirname, 'load-check.json');
const opt = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const RUNS = opt('--runs', 2), SECONDS = opt('--seconds', 120), CLIENTS = opt('--clients', 2), CHROME = process.argv.includes('--chrome');
const CLOCK = '2026-11-25T09:00:00-08:00';
// Each client's cycle of reads: the account, a word search and the largest channel's first page.
const CYCLE = [['kitewatch.account.get', {}], ['kitewatch.videos.search', {query: 'space', limit: 20}], ['kitewatch.channels.get', {channel_id: 'ch-nasa', limit: 50}]];
if (!port) { console.error('Usage: node load-check.cjs <port> [out.json] [--runs N] [--seconds S] [--clients N] [--chrome]'); process.exit(2); }

async function oneRun(n, browser) {
  const run = 'load-check-' + Date.now() + '-' + n;
  const h = await startKitewatch({run, port: Number(port), clock: CLOCK});
  const clients = [];
  try {
    const page = await (await browser.newContext({viewport: {width: 1360, height: 900}})).newPage();
    const answers = [], all = {'/api/call': 0, '/api/tools': 0};
    let counting = false;
    page.on('response', async r => {
      const p = new URL(r.url()).pathname;
      if (!['/api/call', '/api/tools'].includes(p)) return;
      if (counting) all[p]++;
      if (r.status() < 400) return;
      const body = await r.json().catch(() => ({}));
      let tool = null; try { tool = r.request().postDataJSON()?.name || null; } catch {}
      answers.push({t: Date.now(), path: p, status: r.status(), error: String(body.error || '').slice(0, 120), tool});
    });
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(String(e.message).slice(0, 200)));
    await page.goto(h.accessUrl);
    await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('[data-feed] [data-video]'), null, {timeout: 60000});
    // Everything the page puts on screen that is not its content: an error message, an in-page error, a check warning.
    await page.evaluate(() => {
      window.__screen = [];
      const app = document.querySelector('#app'), toast = document.querySelector('#toast');
      const note = (kind, text, code) => window.__screen.push({t: Date.now(), kind, text: (text || '').trim().slice(0, 200), code: code || null});
      let lastToast = '', lastError = '', lastSync = app.dataset.sync || '';
      new MutationObserver(() => {
        const shown = toast && !toast.hidden && toast.dataset.error ? toast.dataset.code + '|' + document.querySelector('#toast-text').textContent : '';
        if (shown && shown !== lastToast) note('message', document.querySelector('#toast-text').textContent, toast.dataset.code);
        lastToast = shown;
        const err = document.querySelector('[data-load-error]'), errText = err ? err.textContent : '';
        if (err && errText !== lastError) note('in-page error', errText, err.getAttribute('data-load-error'));
        lastError = errText;
        if (app.dataset.sync !== lastSync && app.dataset.sync === 'failed') note('check warning', 'data-sync=failed', 'sync_failed');
        lastSync = app.dataset.sync;
      }).observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
    });
    counting = true;
    const started = Date.now(), deadline = started + SECONDS * 1000, reads = {ok: 0, locked: 0, other: 0}, other = [];
    for (let k = 0; k < CLIENTS; k++) { const c = new Client('kitewatch', 'agent', run, h.stateDir, 'kitewatch-load-' + k, {registry: h.registry}); await c.initialize(); clients.push(c); }
    await Promise.all(clients.map(async (c, k) => {
      for (let i = k; Date.now() < deadline; i++) {
        const [name, args] = CYCLE[i % CYCLE.length];
        try { await c.call(name, args); reads.ok++; }
        catch (e) { if (/App is locked/.test(e.message)) reads.locked++; else { reads.other++; if (other.length < 5) other.push(e.message.slice(0, 160)); } }
      }
    }));
    await page.waitForTimeout(12000);   // let a retry chain that began near the end finish
    counting = false;
    const screen = await page.evaluate(() => window.__screen);
    const after = await page.evaluate(() => ({sync: document.querySelector('#app').dataset.sync, feed: document.querySelectorAll('[data-feed] [data-video]').length}));
    const by = {}; for (const a of answers) { const k = a.status + ' ' + a.path + ' ' + (a.error.includes('App is locked') ? 'App is locked (Core, -32001)' : a.error); by[k] = (by[k] || 0) + 1; }
    const raw = screen.filter(s => /Business operation not permitted|App is locked|-32001|timed out|Tool discovery failed|\{/.test(s.text));
    return {run: n, seconds: SECONDS, mcp_clients: CLIENTS, mcp_reads: reads, mcp_other_errors: other,
      page_answers: all, page_400_403: answers.length, page_by_answer: by, reached_screen: screen.length, screen_events: screen, raw_text_on_screen: raw.length,
      page_errors: pageErrors, end_state: after, started_at: new Date(started).toISOString(), finished_at: new Date().toISOString()};
  } finally { for (const c of clients) await c.close().catch(() => {}); await h.close(); }
}

(async () => {
  const browser = await chromium.launch(CHROME ? {channel: 'chrome'} : {});
  const runs = [];
  try { for (let n = 1; n <= RUNS; n++) { runs.push(await oneRun(n, browser)); console.log(JSON.stringify({run: n, page_400_403: runs.at(-1).page_400_403, reached_screen: runs.at(-1).reached_screen})); } }
  finally { await browser.close(); }
  const report = {tool: 'load-check.cjs', code_sha256: codeDigest(fs.realpathSync(pkg)), code_commit: git(['log', '-1', '--format=%H', '--', '.', ':(exclude)evidence']),
    code_tree_clean: git(['status', '--porcelain', '--', '.', ':(exclude)evidence']) === '', browser: CHROME ? 'Google Chrome ' + browser.version() : 'Chromium ' + browser.version(), node: process.version, clock: CLOCK,
    reads_per_client: CYCLE.map(([n]) => n), runs,
    totals: {page_answers: runs.reduce((s, r) => s + r.page_answers['/api/call'] + r.page_answers['/api/tools'], 0), page_400_403: runs.reduce((s, r) => s + r.page_400_403, 0), reached_screen: runs.reduce((s, r) => s + r.reached_screen, 0), raw_text_on_screen: runs.reduce((s, r) => s + r.raw_text_on_screen, 0)},
    passed: runs.every(r => r.reached_screen === 0 && r.raw_text_on_screen === 0 && r.end_state.feed > 0)};
  fs.writeFileSync(outFile, JSON.stringify(report, null, 1) + '\n');
  console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + JSON.stringify(report.totals));
  process.exit(report.passed ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
