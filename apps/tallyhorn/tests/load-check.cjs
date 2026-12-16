#!/usr/bin/env node
'use strict';
// Load check: Tallyhorn's web page on the public Web Host while MCP clients on the same run read back to back, so that
// Core's lock on the App's state and the Host's own tools/list are contended. In the idle runs the page stays on Scores
// and makes only its background check (it reads the state version every 3 s). In the navigating run it also moves to
// another page every 4 s (or as soon as the last page has finished, if that took longer), so each page's reads meet the
// lock. It counts every HTTP 400 and 403 the page received, the busy answers among them (Core's lock or the Host's
// timeout as a 400, the tool-list 400, the 403 for a tool the page discovered), how many of those the page asked again
// with success, and everything that reached the screen: an error on the status line (the "may be out of date" warning
// included), the busy page, a part of a page that says it could not be read, or the Host's or Core's own words. The report names the code hash (dev/code-hash.cjs) and the
// commit of the code it ran, never the full package hash. Not part of `npm test`; needs Playwright on NODE_PATH.
// Usage, from the repository root:
//   node apps/tallyhorn/tests/load-check.cjs <port> <out.json> [--idle-runs 2] [--navigate-runs 1] [--seconds 120] [--clients 2] [--chrome]
// The committed run writes apps/tallyhorn/evidence/load-check.json.
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {startTallyhorn} = require(path.join(pkg, 'examples/web.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {codeDigest, EVIDENCE} = require(path.join(pkg, 'dev/code-hash.cjs'));
const [port, outFile] = process.argv.slice(2);
const opt = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const IDLE = opt('--idle-runs', 2), NAVIGATE = opt('--navigate-runs', 1), SECONDS = opt('--seconds', 120), CLIENTS = opt('--clients', 2), CHROME = process.argv.includes('--chrome');
const EVERY_MS = 4000, VIEWPORT = {width: 1360, height: 900}, TIMEZONE = 'Asia/Kolkata';
// Each client's cycle of reads: the day's games, a player search, the account and the league.
const CYCLE = [['tallyhorn.games.list', {limit: 400}], ['tallyhorn.players.search', {query: 'an', limit: 100}], ['tallyhorn.account.get', {}], ['tallyhorn.league.get', {}]];
// The pages the navigating run cycles through.
const ROUTES = ['#/standings', '#/injuries', '#/team', '#/players', '#/claims', '#/trades', '#/alerts', '#/notices', '#/game/g-20261201-min-por', '#/club/tm-por',
  '#/player/pl-dario-venn', '#/watch', '#/calendar', '#/league', '#/matchup', '#/scores'];
const RAW = /Business operation not permitted|App is locked|Tool discovery failed|MCP request|-32001|Invalid request token|App handler failed|internal_error|invalid_plugin_result|"code"/;
if (!port || !outFile) { console.error('Usage: node load-check.cjs <port> <out.json> [--idle-runs N] [--navigate-runs N] [--seconds S] [--clients N] [--chrome]'); process.exit(2); }
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
const busyKind = a => a.path === '/api/tools' ? (a.status === 400 && /Tool discovery failed|App is locked|MCP request timed out/.test(a.error) ? 'tool-list 400' : null)
  : a.status === 400 ? (/App is locked/.test(a.error) ? 'lock 400 (Core, -32001)' : /MCP request timed out/.test(a.error) ? 'timeout 400' : null)
  : a.status === 403 && a.error === 'Business operation not permitted' && a.discovered ? 'lock 403 (discovered tool)' : null;

async function oneRun(n, mode, browser) {
  const run = 'load-check-' + mode + '-' + Date.now() + '-' + n;
  const h = await startTallyhorn({run, port: Number(port)});
  const clients = [];
  try {
    const page = await (await browser.newContext({viewport: VIEWPORT, timezoneId: TIMEZONE})).newPage();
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
    await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.querySelector('#app').dataset.rendered, null, {timeout: 60000});
    // Everything the page puts on screen that is not its content: an error on the status line, the busy page, raw words.
    await page.evaluate(raw => {
      window.__screen = [];
      const re = new RegExp(raw), status = document.querySelector('#status'), main = document.querySelector('#page');
      const note = (kind, text, code) => window.__screen.push({t: Date.now(), kind, text: (text || '').trim().slice(0, 200), code: code || null});
      let lastError = '', lastBusy = '', lastRaw = '', lastPart = '';
      new MutationObserver(() => {
        const error = status.dataset.error === 'true' ? status.dataset.code + '|' + status.textContent : '';
        if (error && error !== lastError) note('status error', status.textContent, status.dataset.code);
        lastError = error;
        const busy = document.querySelector('[data-busy]'), busyText = busy ? busy.textContent : '';
        if (busy && busyText !== lastBusy) note('busy page', busyText, 'busy');
        lastBusy = busyText;
        // A part of a page that could not be read (a rail, the current day, a form's list) says so in place.
        const part = [...main.querySelectorAll('[data-part-missing]')].map(x => x.dataset.partMissing || x.textContent).join('|');
        if (part && part !== lastPart) note('part missing', part, 'part_missing');
        lastPart = part;
        const shown = main.innerText + ' ' + status.textContent, m = re.exec(shown), rawText = m ? shown.slice(Math.max(0, m.index - 40), m.index + 80) : '';
        if (rawText && rawText !== lastRaw) note('raw text', rawText, null);
        lastRaw = rawText;
      }).observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
    }, RAW.source);
    counting = true;
    const started = Date.now(), deadline = started + SECONDS * 1000, reads = {ok: 0, locked: 0, other: 0}, other = [];
    for (let k = 0; k < CLIENTS; k++) { const c = new Client('tallyhorn', 'agent', run, h.stateDir, 'tallyhorn-load-' + k, {registry: h.registry}); await c.initialize(); clients.push(c); }
    const nav = {navigations: 0, renders_completed: 0, slowest_render_ms: 0};
    const navigating = mode !== 'navigate' ? Promise.resolve() : (async () => {
      for (let i = 0; Date.now() < deadline; i++) {
        const t0 = Date.now(), before = Number(await page.getAttribute('#app', 'data-renders'));
        await page.evaluate(x => { if (location.hash === x) document.querySelector('[data-action=refresh]').click(); else location.hash = x; }, ROUTES[i % ROUTES.length]);
        nav.navigations++;
        await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', before, {timeout: 60000});
        nav.renders_completed++; nav.slowest_render_ms = Math.max(nav.slowest_render_ms, Date.now() - t0);
        const rest = EVERY_MS - (Date.now() - t0);
        if (rest > 0) await page.waitForTimeout(rest);
      }
    })();
    await Promise.all([navigating, ...clients.map(async (c, k) => {
      for (let i = k; Date.now() < deadline; i++) {
        const [name, args] = CYCLE[i % CYCLE.length];
        try { await c.call(name, args); reads.ok++; }
        catch (e) { if (/App is locked/.test(e.message)) reads.locked++; else { reads.other++; if (other.length < 5) other.push(e.message.slice(0, 160)); } }
      }
    })]);
    await page.waitForTimeout(15000); // let a retry chain that began near the end finish (a read's longest chain is about 15 s)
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
    return {run: n, mode, seconds: SECONDS, mcp_clients: CLIENTS, mcp_reads: reads, mcp_other_errors: other, ...(mode === 'navigate' ? {navigation: nav} : {}),
      page_answers: all, page_400_403: refused.length, page_by_answer: by, busy_answers: busy.length, busy_by_kind: kinds, busy_asked_again_ok: busy.filter(b => b.asked_again_ok).length,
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
  const runs = [], plan = [...Array(IDLE).fill('idle'), ...Array(NAVIGATE).fill('navigate')];
  let failure = null;
  try {
    for (const [i, mode] of plan.entries()) {
      runs.push(await oneRun(i + 1, mode, browser));
      const r = runs.at(-1);
      console.log(JSON.stringify({run: r.run, mode, page_answers: r.page_answers, page_400_403: r.page_400_403, busy_answers: r.busy_answers, reached_screen: r.reached_screen, mcp_reads: r.mcp_reads}));
    }
  } catch (e) { failure = e; }
  const sum = f => runs.reduce((s, r) => s + f(r), 0);
  const report = {schema: 'tallyhorn.load-check.v1', tool: 'tests/load-check.cjs', browser: CHROME ? 'Google Chrome ' + browser.version() : 'Chromium ' + browser.version(), node: process.version,
    playwright: require('playwright/package.json').version, viewport: VIEWPORT, browser_timezone: TIMEZONE,
    // The code this run tested: the code hash (the package without its evidence/ folder), the last commit that changed
    // the package outside evidence/, and whether the package outside evidence/ was clean.
    code_sha256: codeDigest(pkg), code_commit: git(['log', '-1', '--format=%H', '--', '.', ':(exclude)' + EVIDENCE]),
    code_tree_clean: git(['status', '--porcelain', '--', '.', ':(exclude)' + EVIDENCE]) === '', dataset_clock: JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/clock.json'), 'utf8')).initial_time,
    reads_per_client: CYCLE.map(([name]) => name), navigate_routes: ROUTES, navigate_every_ms: EVERY_MS, runs,
    totals: {page_answers: sum(r => r.page_answers['/api/call'] + r.page_answers['/api/tools']), page_400_403: sum(r => r.page_400_403), busy_answers: sum(r => r.busy_answers),
      busy_asked_again_ok: sum(r => r.busy_asked_again_ok), other_refusals: sum(r => r.other_refusals.length), reached_screen: sum(r => r.reached_screen),
      busy_pages: sum(r => r.screen_events.filter(s => s.kind === 'busy page').length), status_errors: sum(r => r.screen_events.filter(s => s.kind === 'status error').length),
      parts_missing: sum(r => r.screen_events.filter(s => s.kind === 'part missing').length),
      raw_text_on_screen: sum(r => r.raw_text_on_screen), mcp_reads_ok: sum(r => r.mcp_reads.ok), mcp_reads_locked: sum(r => r.mcp_reads.locked)},
    // Passed: nothing reached the screen (no error on the status line, no busy page, no part that could not be read, no
    // raw words), every refusal was a busy answer, no page error, and the page ended on a finished page with no error.
    passed: !failure && runs.length === plan.length && runs.every(r => r.reached_screen === 0 && r.other_refusals.length === 0 && r.page_errors.length === 0 && !r.end_state.status_error && !r.end_state.busy_page),
    ...(failure ? {error: String(failure.stack || failure)} : {})};
  // The report is written before the browser is closed, and a browser that has not closed after 15 s is not waited for.
  fs.writeFileSync(outFile, JSON.stringify(report, null, 1) + '\n');
  console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + JSON.stringify(report.totals));
  await Promise.race([browser.close(), new Promise(done => setTimeout(done, 15000))]);
  process.exit(report.passed ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
