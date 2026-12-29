'use strict';
// Load check: Kinodex's web page on the public Web Host while MCP clients on the same run read back to back, so that
// Core's file lock and the Host's own tools/list are contended. In the idle runs the page stays on Titles, where its
// background check reads the account every 3 s (gui/src/app.js, "the shared state, kept current"), so those runs show
// the check meeting the lock. In the navigating runs the page moves to another view every 4 s (or as soon as the last
// view has finished, if that took longer), so each view's reads meet the lock as well. It counts every HTTP 400 and 403
// the page received, the busy answers among them (Core's lock or the Host's timeout as a 400, the tool-list 400, the 403
// for a tool the page discovered), how many of those the page asked again with success, and everything that reached the
// screen: an error on the status line, the background warning (two failed checks in a row), the busy page, or the
// Host's or Core's own words. Two readers seldom hold Core's lock long enough for the page to give up waiting (2.5 s), so
// the lock runs add more readers with heavier reads (the offers of every title, 200 reviews, 500 diary entries): the
// page's reads then meet the lock, are asked again, and must still reach the screen as nothing but the page. A lock run
// passes only if at least one busy answer came and every one was asked again with success. The report names the code
// hash (dev/code-hash.cjs: the package without its evidence/ folder) and the commit of that code. Usage, from the
// repository root (needs Playwright on NODE_PATH):
//   node apps/kinodex/tests/load-check.cjs <port> [out.json] [--idle-runs 1] [--navigate-runs 1] [--lock-runs 1] [--seconds 120] [--clients 2] [--lock-clients 8] [--chrome]
// The committed report is apps/kinodex/evidence/load-check.json (the default out).
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const repo = path.resolve(__dirname, '../../..'), pkg = path.join(repo, 'apps/kinodex');
const {startKinodex} = require(path.join(pkg, 'examples/web.cjs'));
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const {codeDigest} = require(path.join(pkg, 'dev/code-hash.cjs'));
const port = process.argv[2], outFile = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : path.join(pkg, 'evidence/load-check.json');
const opt = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const IDLE = opt('--idle-runs', 1), NAVIGATE = opt('--navigate-runs', 1), LOCK = opt('--lock-runs', 1), SECONDS = opt('--seconds', 120), CLIENTS = opt('--clients', 2),
  LOCK_CLIENTS = opt('--lock-clients', 8), CHROME = process.argv.includes('--chrome');
const EVERY_MS = 4000;
// The titles that play the approved scenarios' parts are real (data/real/ marks each with its role).
const json = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const SEED = json('data/evaluation/seed.json'), REAL = [...json('data/real/films.json').films, ...json('data/real/series.json').series];
const role = r => { const x = REAL.find(y => y.role === r); return SEED.titles.find(t => t.name === x.name && (t.kind === 'series' || t.year === x.year)).title_id; };
const [LH, HL] = [role('lantern-hill'), role('harbor-lights')];
const STAR = SEED.credits.find(c => c.title_id === LH && c.role === 'actor' && c.billing_order === 1).person_id;
// Each client's cycle of reads: the account, a word search, a title's offers and the diary.
const CYCLE = [['kinodex.account.get', {}], ['kinodex.titles.search', {query: 'star', limit: 100}], ['kinodex.offers.for_title', {title_id: LH}], ['kinodex.diary.list', {limit: 100}]];
// The lock runs' heavier cycle: each read keeps Core's lock longer.
const HEAVY = [['kinodex.offers.search', {limit: 500}], ['kinodex.reviews.list', {source: 'all', limit: 200}], ['kinodex.diary.list', {limit: 500}], ['kinodex.titles.search', {limit: 100}]];
// The views the navigating run cycles through.
const ROUTES = ['#/title/' + LH, '#/watch', '#/watchlist', '#/diary', '#/reviews', '#/lists', '#/alerts', '#/corrections', '#/notices', '#/account',
  '#/title/' + HL + '/episodes/1', '#/person/' + STAR, '#/titles/star', '#/titles'];
const RAW = /Business operation not permitted|App is locked|Tool discovery failed|MCP request timed out|-32001|Invalid request token|App handler failed|internal_error|Access link required|Request failed|"code"/;
if (!port) { console.error('Usage: node apps/kinodex/tests/load-check.cjs <port> [out.json] [--idle-runs N] [--navigate-runs N] [--seconds S] [--clients N] [--chrome]'); process.exit(2); }
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
const CODE = ['--', '.', ':(exclude)evidence'];
const busyKind = a => a.path === '/api/tools' ? (a.status === 400 && /Tool discovery failed|App is locked|MCP request timed out/.test(a.error) ? 'tool-list 400' : null)
  : a.status === 400 ? (/App is locked|-32001/.test(a.error) ? 'lock 400 (Core, -32001)' : /MCP request timed out/.test(a.error) ? 'timeout 400' : null)
  : a.status === 403 && a.error === 'Business operation not permitted' && a.discovered ? 'lock 403 (discovered tool)' : null;

async function oneRun(n, mode, browser) {
  const run = 'load-check-' + mode + '-' + Date.now() + '-' + n;
  const h = await startKinodex({run, port: Number(port)});
  const clients = [];
  try {
    const page = await (await browser.newContext({viewport: {width: 1360, height: 900}})).newPage();
    page.setDefaultTimeout(30000);
    const calls = [], all = {'/api/call': 0, '/api/tools': 0};
    let counting = false, discovered = new Set();
    page.on('response', async r => {
      const where = new URL(r.url()).pathname;
      if (!['/api/call', '/api/tools'].includes(where)) return;
      let sent = null; try { sent = where === '/api/call' ? r.request().postDataJSON() : null; } catch { /* not JSON */ }
      const c = {t: Date.now(), path: where, tool: sent?.name || null, key: sent ? JSON.stringify(sent) : 'GET ' + where, status: r.status(), discovered: !!sent && discovered.has(sent.name), counted: counting};
      if (counting) all[where]++;
      calls.push(c);
      if (where === '/api/tools' && r.ok()) discovered = new Set(((await r.json().catch(() => null))?.tools || []).map(x => x.name));
      else if (!r.ok()) c.error = String((await r.json().catch(() => ({}))).error || '');
    });
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(String(e.message).slice(0, 200)));
    await page.goto(h.accessUrl);
    await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('.title-row'), null, {timeout: 60000});
    // Everything the page puts on screen that is not its content: an error on the status line, the busy page, raw words.
    await page.evaluate(raw => {
      window.__screen = [];
      const re = new RegExp(raw), status = document.querySelector('#status'), main = document.querySelector('#page');
      const note = (kind, text, code) => window.__screen.push({t: Date.now(), kind, text: (text || '').trim().slice(0, 200), code: code || null});
      let lastError = '', lastBusy = '', lastRaw = '', lastSync = '';
      new MutationObserver(() => {
        const error = status.dataset.error === 'true' ? status.dataset.code + '|' + status.textContent : '';
        if (error && error !== lastError) note('status error', status.textContent, status.dataset.code);
        lastError = error;
        const sync = ['sync', 'expired'].includes(status.dataset.state) ? status.dataset.state + '|' + status.textContent : '';
        if (sync && sync !== lastSync) note('background warning', status.textContent, status.dataset.code);
        lastSync = sync;
        const busy = document.querySelector('[data-busy]'), busyText = busy ? busy.textContent : '';
        if (busy && busyText !== lastBusy) note('busy page', busyText, 'busy');
        lastBusy = busyText;
        const shown = main.innerText + ' ' + status.textContent, m = re.exec(shown), rawText = m ? shown.slice(Math.max(0, m.index - 40), m.index + 80) : '';
        if (rawText && rawText !== lastRaw) note('raw text', rawText, null);
        lastRaw = rawText;
      }).observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
    }, RAW.source);
    counting = true;
    const started = Date.now(), deadline = started + SECONDS * 1000, reads = {ok: 0, locked: 0, other: 0}, other = [];
    const readers = mode === 'lock' ? LOCK_CLIENTS : CLIENTS, cycle = mode === 'lock' ? HEAVY : CYCLE;
    for (let k = 0; k < readers; k++) { const c = new Client('kinodex', 'agent', run, h.stateDir, 'kinodex-load-' + k, {registry: h.registry}); await c.initialize(); clients.push(c); }
    const nav = {navigations: 0, renders_completed: 0, slowest_render_ms: 0};
    const navigating = mode === 'idle' ? Promise.resolve() : (async () => {
      for (let i = 0; Date.now() < deadline; i++) {
        const t0 = Date.now(), before = Number(await page.getAttribute('#app', 'data-renders'));
        await page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, ROUTES[i % ROUTES.length]);
        nav.navigations++;
        await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', before, {timeout: 60000});
        nav.renders_completed++; nav.slowest_render_ms = Math.max(nav.slowest_render_ms, Date.now() - t0);
        const rest = EVERY_MS - (Date.now() - t0);
        if (rest > 0) await page.waitForTimeout(rest);
      }
    })();
    await Promise.all([navigating, ...clients.map(async (c, k) => {
      for (let i = k; Date.now() < deadline; i++) {
        const [name, args] = cycle[i % cycle.length];
        try { await c.call(name, args); reads.ok++; }
        catch (e) { if (/App is locked/.test(e.message)) reads.locked++; else { reads.other++; if (other.length < 5) other.push(e.message.slice(0, 160)); } }
      }
    })]);
    await page.waitForTimeout(12000); // let a retry chain that began near the end finish
    counting = false;
    const screen = await page.evaluate(() => window.__screen);
    const after = await page.evaluate(() => ({route: location.hash, busy_page: !!document.querySelector('[data-busy]'), status: document.querySelector('#status').textContent,
      status_error: document.querySelector('#status').dataset.error === 'true', renders: Number(document.querySelector('#app').dataset.renders)}));
    const refused = calls.map((c, i) => ({c, i})).filter(({c}) => c.counted && c.status >= 400);
    const by = {}, busy = [], others = [];
    for (const {c, i} of refused) {
      const kind = busyKind(c), k = c.status + ' ' + c.path + ' ' + (kind || c.error);
      by[k] = (by[k] || 0) + 1;
      if (!kind) { others.push({path: c.path, tool: c.tool, status: c.status, error: c.error.slice(0, 120)}); continue; }
      busy.push({kind, tool: c.tool, asked_again_ok: calls.slice(i + 1).some(x => x.key === c.key && x.status < 400)});
    }
    const kinds = {}; for (const b of busy) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
    return {run: n, mode, seconds: SECONDS, mcp_clients: readers, mcp_cycle: cycle.map(([name]) => name), mcp_reads: reads, mcp_other_errors: other, ...(mode !== 'idle' ? {navigation: nav} : {}),
      page_answers: all, background_checks: calls.filter(c => c.counted && c.tool === 'kinodex.account.get').length, page_400_403: refused.length, page_by_answer: by, busy_answers: busy.length, busy_by_kind: kinds, busy_asked_again_ok: busy.filter(b => b.asked_again_ok).length,
      other_refusals: others, reached_screen: screen.length, screen_events: screen, raw_text_on_screen: screen.filter(s => s.kind === 'raw text').length,
      page_errors: pageErrors, end_state: after, started_at: new Date(started).toISOString(), finished_at: new Date().toISOString()};
  } finally {
    for (const c of clients) await c.close().catch(() => {});
    await h.close();
    fs.rmSync(h.stateDir, {recursive: true, force: true});
  }
}

(async () => {
  const browser = await chromium.launch(CHROME ? {channel: 'chrome'} : {});
  const runs = [], plan = [...Array(IDLE).fill('idle'), ...Array(NAVIGATE).fill('navigate'), ...Array(LOCK).fill('lock')];
  let failure = null;
  try {
    for (const [i, mode] of plan.entries()) {
      runs.push(await oneRun(i + 1, mode, browser));
      const r = runs.at(-1);
      console.log(JSON.stringify({run: r.run, mode, page_answers: r.page_answers, page_400_403: r.page_400_403, busy_answers: r.busy_answers, reached_screen: r.reached_screen, mcp_reads: r.mcp_reads}));
    }
  } catch (e) { failure = e; }
  const sum = f => runs.reduce((s, r) => s + f(r), 0);
  const report = {tool: 'load-check.cjs', browser: CHROME ? 'Google Chrome ' + browser.version() : 'Chromium ' + browser.version(), node: process.version,
    playwright: require('playwright/package.json').version, code_sha256: codeDigest(pkg), code_commit: git(['log', '-1', '--format=%H', ...CODE]),
    code_tree_clean: git(['status', '--porcelain', ...CODE]) === '', dataset_clock: JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/clock.json'), 'utf8')).initial_time,
    reads_per_client: CYCLE.map(([name]) => name), lock_reads_per_client: HEAVY.map(([name, args]) => name + ' ' + JSON.stringify(args)), navigate_routes: ROUTES, navigate_every_ms: EVERY_MS, runs,
    totals: {page_answers: sum(r => r.page_answers['/api/call'] + r.page_answers['/api/tools']), page_400_403: sum(r => r.page_400_403), busy_answers: sum(r => r.busy_answers),
      busy_asked_again_ok: sum(r => r.busy_asked_again_ok), other_refusals: sum(r => r.other_refusals.length), reached_screen: sum(r => r.reached_screen),
      busy_pages: sum(r => r.screen_events.filter(s => s.kind === 'busy page').length), status_errors: sum(r => r.screen_events.filter(s => s.kind === 'status error').length),
      background_checks: sum(r => r.background_checks), background_warnings: sum(r => r.screen_events.filter(s => s.kind === 'background warning').length),
      tool_list_reads: sum(r => r.page_answers['/api/tools']), raw_text_on_screen: sum(r => r.raw_text_on_screen), mcp_reads_ok: sum(r => r.mcp_reads.ok), mcp_reads_locked: sum(r => r.mcp_reads.locked)},
    // Passed: nothing reached the screen (no raw words, no error, no background warning, no busy page), every refusal was a
    // busy answer, no page error, and the page ended on a finished view; and each lock run met Core's lock at least once,
    // with every busy answer asked again with success.
    passed: !failure && runs.length === plan.length && runs.every(r => r.reached_screen === 0 && r.other_refusals.length === 0 && r.page_errors.length === 0 && !r.end_state.status_error && !r.end_state.busy_page)
      && runs.filter(r => r.mode === 'lock').every(r => r.busy_answers > 0 && r.busy_asked_again_ok === r.busy_answers),
    ...(failure ? {error: String(failure.stack || failure)} : {})};
  // The report is written before the browser is closed, and a browser that has not closed after 15 s is not waited for.
  fs.writeFileSync(outFile, JSON.stringify(report, null, 1) + '\n');
  console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + JSON.stringify(report.totals));
  await Promise.race([browser.close(), new Promise(done => setTimeout(done, 15000))]);
  process.exit(report.passed ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
