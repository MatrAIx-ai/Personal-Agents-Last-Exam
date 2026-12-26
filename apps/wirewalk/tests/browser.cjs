#!/usr/bin/env node
'use strict';
// Browser acceptance for Wirewalk's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on
// the same run. Writes an ordered, annotated sequence per workflow, screenshots and report.json. Each
// required workflow records its ordered core interaction (action, visible result, reload, MCP readback).
// Sequence S1 shows the open page following a change made through MCP by itself; R1 visits every route
// directly, reloads it and steps Back and Forward; C1 clicks every visible control on each route; every
// console error and failed request is recorded with its route.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the
// repository root, then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/wirewalk/tests/browser.cjs [--out DIR] [--browser chrome]
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startWirewalk} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const outIndex = process.argv.indexOf('--out'), browserIndex = process.argv.indexOf('--browser');
// --browser chrome runs the suite in the installed Google Chrome instead of Playwright's Chromium, as reviewers use.
const CHANNEL = browserIndex > 0 ? process.argv[browserIndex + 1] : null;
if (CHANNEL && CHANNEL !== 'chrome') throw Error('--browser takes only "chrome" (the default is Playwright\'s Chromium)');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/wirewalk-web'));
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
const task = file => JSON.parse(fs.readFileSync(path.join(pkg, 'examples/task-data', file), 'utf8'));
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
// Waits end on the page's own signals, not on a fixed time: a render has finished when #app[data-renders] has gone
// up and #app is no longer aria-busy. RENDER_MS only bounds such a wait, generously, so that a slow or busy machine
// (Bookmarks draws 127 posts and 171 pictures) waits instead of failing. FOLLOW_MS bounds the wait for the page to
// pick up a change made elsewhere by itself; it checks every 3 seconds, and the time it took is recorded.
const RENDER_MS = 180000, FOLLOW_MS = 30000, ACTION_MS = 60000;
// The two answers that mean Wirewalk was busy, which the Host sends as HTTP 400: Core's write lock and the Host's own
// 6-second limit on an MCP call (runtime/client.cjs).
const LOCKED = /App is locked; retry later/, BUSY = /App is locked; retry later|MCP request timed out/;
const HOST_TIMEOUT = {error: 'MCP request timed out: tools/call'}; // the Host's body for a timed-out call
// Dario's task data ends at 17:02 on Oct. 12, 2026; the early run sits before the first bookmark of the dataset.
const DARIO_CLOCK = '2026-10-12T18:00:00-07:00', EARLY_CLOCK = '2025-01-01T12:00:00-08:00';
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// Wirewalk's reads carry no time zone for the reader; the evaluation dataset declares its reader's, and
// the page shows every time there, formatted as below. The browser runs in another zone (TIMEZONE).
const ACCOUNT_ZONE = data('dataset.json').sources.map(x => x.generation?.parameters?.time_zone).find(Boolean);
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const shownTime = iso => { const p = Object.fromEntries(zoned.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName; };
const shownDate = iso => new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric'}).format(new Date(iso));
const ZONE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) (PST|PDT)$/;
// Lists show a time as X does ("now", "12m", "3h", "Oct 5", "Mar 25, 2025"), with the full time as the tooltip.
const SHORT_TIME = /^(now|\d{1,2}[mh]|[A-Z][a-z]{2} \d{1,2}(, \d{4})?)$/;
const KIND = {original: 'Original post', reply: 'Reply', quote: 'Quote', repost: 'Repost'}; // as the page names post types
// Internal IDs the page must never show: post and image asset IDs, and the readers' account and person
// IDs, from the evaluation dataset and Dario's task data. Account handles (accounts[].id) are not among
// them: Wirewalk's handle is the account's public name, shown as "@handle" as on the reference site.
const IDS = (() => {
  const sets = [data('seed.json'), task('seed.json')], binds = [data('binding.json'), task('binding.json')];
  return [...new Set([...sets.flatMap(x => [x.account_id, x.owner_person_id, ...x.posts.map(p => p.id), ...x.posts.flatMap(p => p.media.map(m => m.asset_id))]),
    ...binds.flatMap(b => [...b.people.map(x => x.person_id), ...b.accounts.map(x => x.account_id)])])];
})();
const ID_PATTERN = new RegExp('(?<![A-Za-z0-9-])(' + IDS.map(id => id.replace(/[.]/g, '\\.')).sort((x, y) => y.length - x.length).join('|') + ')(?![A-Za-z0-9-])');
// The same instant written at another offset ("Z" for 0), for records that must still show Pacific wall time.
function atOffset(iso, minutes) {
  const t = new Date(Date.parse(iso) + minutes * 60000).toISOString().slice(0, 19), a = Math.abs(minutes);
  return t + (minutes === 0 ? 'Z' : (minutes < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'));
}

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/^(w|s|m|r|c)\d.*\.(png|jpg)$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch({headless: true, ...(CHANNEL ? {channel: CHANNEL} : {})});
  const report = {
    schema: 'wirewalk.browser-acceptance.v1', app_id: 'wirewalk', package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: (CHANNEL ? 'Google Chrome ' : 'Chromium ') + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    reader_account: data('seed.json').account_id, started_at: new Date().toISOString(), runs: {}, checks: [], sequences: [], console: [], requests: [], expected_failures: [], test_call_retries: [],
    account_time_zone: ACCOUNT_ZONE, visible_scan: {states: 0, ids_watched: IDS.length, times_seen: 0, targets_seen: 0, hits: []}, passed: false
  };
  const hosts = [], clients = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq, recording = true;
  const sequence = (id, title, reference, note) => { seq = {id, title, reference, ...(note ? {note} : {}), steps: []}; report.sequences.push(seq); };
  // The ordered core interaction of a required workflow, by step number: the action, its visible result,
  // a reload that shows it persisted, and the MCP read that matches what the page shows.
  const core = (...parts) => { seq.core_interaction = parts.map(([part, step, what]) => ({part, step, what})); };
  // Each failure a step provokes on purpose (docs/gui-standard.md part 4: a denied operation, an interrupted
  // request, a refused write), with what the page showed and how it recovered.
  const provoked = (failure, cause, message, recovery) => report.expected_failures.push({sequence: seq.id, step: seq.steps.length + 1, failure, cause, message, recovery});
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and
  // input values must hold no UTC or Z-suffixed or raw ISO time and no internal ID; every shown <time>
  // must be in the account zone's format (or, in lists, a short time whose tooltip is), and no clock time
  // the page writes may lack PST or PDT. (What
  // people wrote, post text, quotes, link cards, image descriptions and bios, is theirs: an image
  // description quoting a departure board's "11:40 PM" is not a time the page shows.) Nor may any of it, or a
  // link target or picture source, show an empty value where a value belongs: "null", "undefined", "NaN" or
  // "[object Object]" (no record in the data contains these words, so nothing is exempt).
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      const texts = [document.body.innerText];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(n.getAttribute(a));
      for (const n of document.querySelectorAll('input,textarea')) texts.push(n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent);
      const authored = '.post-text,.ww-focal-text,.ww-quote-text,.ww-text,.ww-media,.ww-card,.ww-bio', page = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) if (n.parentElement && !n.parentElement.closest(authored) && shown(n.parentElement)) page.push(n.data);
      const targets = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).concat([...document.querySelectorAll('img[src]')].map(i => i.getAttribute('src')));
      return {texts, page, targets, times: [...document.querySelectorAll('time')].filter(shown).map(t => ({text: t.textContent.trim(), title: t.getAttribute('title')}))};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      for (const m of t.matchAll(/\b(?:null|undefined|NaN)\b|\[object Object\]/g)) hit('empty-value', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
    for (const t of seen.targets) if (/(?:^|[/=#])(?:null|undefined|NaN)(?:$|[/&.?#])|\[object Object\]|object%20Object/.test(t)) hit('empty-value', 'link or picture ' + t);
    for (const t of seen.page) for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)/g)) hit('time-without-zone', m[0]);
    // Each shown time is the full time in the account zone, or a short time whose tooltip is.
    for (const t of seen.times) if (!(ZONE_TIME.test(t.text) && !t.title || SHORT_TIME.test(t.text) && ZONE_TIME.test(t.title || ''))) hit('time-format', t.text + ' [' + t.title + ']');
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length; report.visible_scan.targets_seen += seen.targets.length;
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.jpg';
    await scan(page, seq.id + '-' + n);
    if (shot) { await pictures(page); await page.screenshot({path: path.join(out, file), type: 'jpeg', quality: 85}); }
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  // Waits until every picture in the window has loaded (lazy ones further down load when scrolled to), and
  // returns the in-window pictures that failed.
  // A picture that is not laid out (inside a hidden part of the page, such as the account row at phone
  // width) is not in the window.
  const pictures = page => page.waitForFunction(() => [...document.images].every(i => { const b = i.getBoundingClientRect(); return !b.width || !b.height || b.bottom < 0 || b.top > innerHeight || i.complete; }), undefined, {timeout: RENDER_MS})
    .then(() => page.evaluate(() => [...document.images].filter(i => { const b = i.getBoundingClientRect(); return b.width && b.height && b.bottom >= 0 && b.top <= innerHeight && i.naturalWidth === 0; }).map(i => i.getAttribute('src'))));
  // The test's own MCP and Infra calls ask again when Core answers that the App is locked by another write (it
  // commits nothing then): up to 5 more times, after 0.25, 0.5, 1, 2 and 4 seconds. They are counted in the report.
  const mcp = async (role, run, stateDir, registry, name) => {
    const c = new Client('wirewalk', role, run, stateDir, name, {registry});
    await c.initialize(); clients.push(c);
    const once = c.call.bind(c);
    c.call = async (tool, args) => {
      for (let attempt = 0; ; attempt++) {
        try { return await once(tool, args); }
        catch (e) {
          if (attempt === 5 || !LOCKED.test(e.message)) throw e;
          report.test_call_retries.push({run, tool, attempt: attempt + 1});
          await new Promise(done => setTimeout(done, 250 * 2 ** attempt));
        }
      }
    };
    return c;
  };
  async function host(run, opts = {}) {
    const h = await startWirewalk({run, ...opts});
    hosts.push(h);
    const agent = await mcp('agent', run, h.stateDir, h.registry, 'wirewalk-browser-independent-reader');
    report.runs[run] = {profile: opts.profile || 'sandbox', account: data('seed.json').account_id, clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    return {...h, agent};
  }
  // A second account instance: Dario Mendes (ww-dario) from examples/task-data, loaded through Infra.
  async function darioHost(run) {
    const prepared = prepare(pkg), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wirewalk-web-'));
    let h;
    try { h = await start({app: 'wirewalk', registry: prepared.registry, run, stateDir, profile: 'sandbox'}); }
    catch (e) { prepared.cleanup(); throw e; }
    hosts.push({close: async () => { await h.close(); prepared.cleanup(); }});
    const infra = await mcp('infra', run, stateDir, prepared.registry, 'wirewalk-browser-setup');
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'browser-load-dario', data: task('seed.json'),
      binding: task('binding.json'), policies: data('policies.json'), virtual_now: DARIO_CLOCK,
      bundle: {...snap.snapshot.resources.bundle, dataset: task('dataset.json'), catalog: task('assets.catalog.json')}});
    check('W4 setup: a second account instance loads examples/task-data (Dario Mendes)', loaded.status === 'ready');
    const agent = await mcp('agent', run, stateDir, prepared.registry, 'wirewalk-browser-independent-reader');
    report.runs[run] = {profile: 'sandbox', account: task('seed.json').account_id, clock: DARIO_CLOCK, state_dir: path.basename(stateDir)};
    return {...h, agent, infra};
  }
  const routeOf = page => { try { return new URL(page.url()).hash || '#/'; } catch { return ''; } };
  // A failed request is expected only when a step causes it on purpose (page.expectedRequests), or when it
  // is one of the page's own reads cut off by the test's own reload or visit (net::ERR_ABORTED while the
  // test is navigating the tab, see navigate()).
  function failed(page, h, url, method, why, call) {
    if (!recording) return null;
    const u = new URL(url), cut = page.navigating && why === 'net::ERR_ABORTED' && /^\/(api|img)\//.test(u.pathname);
    const entry = {run: h.run, route: routeOf(page), sequence: seq ? seq.id : null, step: seq ? seq.steps.length + 1 : null, method, path: u.pathname, failure: why,
      ...(call ? {call} : {}), ...(cut ? {recovery: 'the reloaded page reads Wirewalk again'} : {}),
      expected: cut ? 'a read or picture cut off by the test\'s own reload' : page.expectedRequests.some(r => r.test(why)) ? 'caused on purpose by this step' : false};
    Object.defineProperty(entry, 'page', {value: page}); Object.defineProperty(entry, 'at', {value: page.calls.length});
    report.requests.push(entry);
    return entry;
  }
  // A page 400 is expected without being caused on purpose only when Wirewalk was busy (Core's lock or the Host's
  // timeout, as the recorded body says), the page asked again with the identical call, and that call succeeded.
  // Each such failure is then listed in expected_failures with its count. Every other failed request stays unexpected.
  async function classifyBusy() {
    await Promise.all(report.requests.map(x => x.bodyRead));
    const busy = report.requests.filter(x => !x.expected && x.failure === 'HTTP 400' && BUSY.test(x.body || '') && x.call);
    for (const x of busy) {
      const retry = x.page.calls.slice(x.at).find(c => c.post === x.call && c.status === 200 && ['ok', 'committed'].includes(c.result));
      if (!retry) continue;
      x.expected = 'Wirewalk was busy; the page asked again with the same call, which succeeded';
      x.recovery = 'the identical call, asked again by the page, succeeded';
      const tool = JSON.parse(x.call).name, failure = 'HTTP 400 "' + JSON.parse(x.body).error + '" on ' + tool;
      const known = report.expected_failures.find(f => f.failure === failure && f.retried);
      if (known) known.count++;
      else report.expected_failures.push({sequence: x.sequence, step: x.step, failure, cause: 'Wirewalk was busy (' + (LOCKED.test(x.body) ? 'another write held the lock' : 'the MCP call took longer than 6 seconds') + ')',
        message: 'none: the page asked again at once', recovery: x.recovery, retried: true, count: 1});
    }
    // The browser logs each 400 as "Failed to load resource"; as many of those lines are the same, expected failures.
    for (const run of new Set(report.requests.map(x => x.run))) {
      const need = report.requests.filter(x => x.run === run && /^Wirewalk was busy/.test(String(x.expected))).length;
      const have = report.console.filter(c => c.run === run && c.busy).length;
      for (const c of report.console.filter(c => c.run === run && !c.expected && /status of 400/.test(c.text)).slice(0, Math.max(0, need - have))) {
        c.expected = true; Object.defineProperty(c, 'busy', {value: true});
      }
    }
  }
  // Opens the page in a new browser context with the access link, or, with {context, hash}, a new tab of
  // that context (its session) directly at a route.
  // before(page) runs before the first visit (to route requests or expect failures); wait: false skips waiting for a
  // first render, for a first load that is meant to fail.
  async function open(h, viewport = DESKTOP, {context, hash, timezoneId = TIMEZONE, before, wait = true} = {}) {
    context ??= await browser.newContext({viewport, timezoneId});
    const page = await context.newPage();
    page.setDefaultTimeout(ACTION_MS);
    page.expected = []; page.expectedRequests = []; page.calls = [];
    page.on('console', m => { if (recording && ['error', 'warning'].includes(m.type())) report.console.push({run: h.run, route: routeOf(page), type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => { if (recording) report.console.push({run: h.run, route: routeOf(page), type: 'pageerror', text: e.message, expected: false}); });
    page.on('requestfailed', r => failed(page, h, r.url(), r.method(), r.failure()?.errorText || 'failed'));
    page.on('response', r => {
      const call = new URL(r.url()).pathname === '/api/call' ? r.request().postData() : null;
      if (call) { const c = {post: call, status: r.status(), result: null}; page.calls.push(c); r.json().then(b => { c.result = b.status || null; }, () => {}); }
      if (r.status() >= 400) {
        const entry = failed(page, h, r.url(), r.request().method(), 'HTTP ' + r.status(), call);
        if (entry) Object.defineProperty(entry, 'bodyRead', {value: r.text().then(b => { entry.body = b.slice(0, 300); }, () => {})});
      }
    });
    if (before) await before(page);
    await navigate(page, () => page.goto(hash ? h.url + '/' + hash : h.accessUrl));
    if (wait) await after(page, 0);
    return page;
  }
  // A reload or a visit of a new address ends the document, cutting off any read in flight (the page reads
  // again every few seconds); such a cut is expected only while the test itself navigates the tab.
  async function navigate(page, how) { page.navigating = true; try { return await how(); } finally { page.navigating = false; } }
  const reload = async page => { await navigate(page, () => page.reload()); await after(page, 0); };
  // The page counts completed renders in #app[data-renders]; an action has finished when the count
  // has gone up and the page is no longer busy.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n, {timeout: RENDER_MS});
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false', undefined, {timeout: RENDER_MS});
  // The post page shows one post in focus (.ww-focal); the chain above and the replies below are post cells.
  const focal = '.ww-focal';
  const selected = (page, id) => page.waitForSelector(focal + '[data-post-id="' + id + '"]', {timeout: RENDER_MS}).then(() => settled(page));
  const statusIs = (page, text) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), text, {timeout: RENDER_MS}).then(() => settled(page));
  const write = async (page, selector, done) => { await act(page, () => page.click(selector)); await statusIs(page, done); };
  async function route(page, hash, id) {
    await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash));
    if (id) await selected(page, id);
  }
  const click = (page, selector) => act(page, () => page.click(selector));
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  // The posts in the centre column, in page order: list cells, or the chain, the focal post and the replies.
  const shown = page => page.locator('#records [data-post-id]').evaluateAll(rows => rows.map(r => r.dataset.postId));
  const ids = posts => posts.map(p => p.id);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // The "On this page" panel, and the accounts it should name for these posts (a repost counts as its source's).
  const panelAccounts = page => page.locator('.ww-side [data-panel=people] a.ww-mini').evaluateAll(a => a.map(x => decodeURIComponent(x.getAttribute('href').split('/').pop())));
  const authorsOf = posts => [...new Set(posts.map(p => p.kind === 'repost' && p.source ? p.source.author_id : p.author.id))].slice(0, 4);
  const marks = async agent => (await agent.call('wirewalk.bookmarks.list')).bookmarks.map(b => b.post.id);
  const card = id => '#records [data-post-id="' + id + '"]';
  const search = '.ww-side [role=search] input'; // the search box at the top of the right column
  // A post as its cell shows it: author, then the opening words of the text it displays.
  const who = async (page, id) => {
    const words = (await text(page, card(id) + ' .post-text')).split(' ');
    return (await text(page, card(id) + ' .post-name')) + ' "' + words.slice(0, 8).join(' ') + (words.length > 8 ? '…' : '') + '"';
  };

  try {
    const a = await host('browser-wirewalk-a');
    const page = await open(a);
    check('The access link opens a session and lands on Home', /#\/feed$/.test(page.url()) && (await text(page, '.section-title')) === 'Home');
    // The empty-value scan is live: a "null" planted in text, "undefined" in a tooltip and "NaN" in a link address
    // are found, then removed with their hits, so a quiet scan later means a clean page.
    await page.evaluate(() => {
      const probe = Object.assign(document.createElement('p'), {id: 'scan-probe', textContent: 'Posts: null. ', title: 'undefined'});
      probe.append(Object.assign(document.createElement('a'), {href: '#/account/NaN', textContent: 'profile'}));
      document.body.append(probe);
    });
    const hitsBefore = report.visible_scan.hits.length, targetsBefore = report.visible_scan.targets_seen, timesBefore = report.visible_scan.times_seen;
    await scan(page, 'scan-self-test');
    const planted = report.visible_scan.hits.slice(hitsBefore).filter(x => x.kind === 'empty-value').map(x => x.value);
    report.visible_scan.hits.splice(hitsBefore); report.visible_scan.states--;
    report.visible_scan.targets_seen = targetsBefore; report.visible_scan.times_seen = timesBefore;
    await page.evaluate(() => document.getElementById('scan-probe').remove());
    check('The empty-value scan finds a planted "null" in text, "undefined" in a tooltip and "NaN" in a link address',
      planted.some(v => v.startsWith('null in "')) && planted.some(v => v.startsWith('undefined in "')) && planted.some(v => v === 'link or picture #/account/NaN'));

    // W1. Feed to post (approved proposal check: open a conversation from the feed).
    sequence('w1', 'Feed to post', {product: 'X', page: 'Home timeline, then a post with its replies', url: 'https://x.com/home'});
    let feed;
    await step(page, 'Open Home from the left navigation.', 'The public feed under the "Home" header, newest first, starting with Pine Hollow Neighbors\' "Smoke over the ridge north of Pine Hollow tonight…".', async () => {
      await click(page, 'nav a:has-text("Home")');
      feed = await a.agent.call('wirewalk.feed.list', {limit: 20});
      check('W1 Home shows the first feed page in feed.list order, newest first', same(await shown(page), ids(feed.posts)));
      check('W1 card times are short, from Wirewalk\'s clock, with the full time in the account zone as the tooltip, in a non-Pacific browser',
        (await text(page, card('p18') + ' .ww-time')) === 'now' && (await page.getAttribute(card('p18') + ' .ww-time time', 'title')) === 'Oct 10, 2026, 9:10 PM PDT' &&
        (await text(page, card('p10') + ' .ww-time')) === '3m');
      const recent = await page.locator('.ww-side [data-panel=bookmarks] a.ww-mini').evaluateAll(a => a.map(x => decodeURIComponent(x.getAttribute('href').split('/').pop())));
      const saved = (await a.agent.call('wirewalk.bookmarks.list')).bookmarks;
      const authors = await page.locator('.ww-side [data-panel=people] a.ww-mini').evaluateAll(a => a.map(x => decodeURIComponent(x.getAttribute('href').split('/').pop())));
      const order = [...new Set(feed.posts.map(p => p.kind === 'repost' ? p.source.author_id : p.author.id))].slice(0, 4);
      check('W1 Home\'s side column shows the three latest bookmarks (as bookmarks.list orders them) and the first accounts whose posts the feed shows',
        same(recent, saved.slice(0, 3).map(b => b.post.id)) && same(authors, order));
      check('W1 the Home header is the first thing in the timeline column and stays at the top while scrolling',
        (await page.$eval('.ww-main > .ww-head', h => getComputedStyle(h).position)) === 'sticky' && (await text(page, '.ww-head .section-title')) === 'Home');
      return (await text(page, '.collection-count')) + '; first ' + (await shown(page)).length + ' shown, newest ' + (await who(page, 'p18')) + ' at "' + (await text(page, card('p18') + ' .ww-time')) + '" (' + (await page.getAttribute(card('p18') + ' .ww-time time', 'title')) + ')';
    });
    await step(page, 'Click "Show more" at the end of the timeline.', 'The next 20 posts are added below, from the feed cursor.', async () => {
      await click(page, '[data-action=more]');
      const next = await a.agent.call('wirewalk.feed.list', {limit: 20, cursor: feed.next_cursor}), now = await shown(page);
      check('W1 Show more appends exactly the next cursor page', now.length === 40 && same(now.slice(20), ids(next.posts)));
      return 'Status "' + (await text(page, '#status')) + '"; 40 posts listed, the last ' + (await who(page, now[39]));
    });
    await step(page, 'Click the time on Tessa Lu\'s reply, "Which direction? The photo cuts off the destination column."', 'The reply\'s post page: "Replying to @mika-sorensen" and its time in the account\'s time zone.', async () => {
      await click(page, card('p10') + ' .ww-time'); await selected(page, 'p10');
      const posted = await text(page, focal + ' .ww-stamp time'), replyTo = await text(page, focal + ' .ww-replying');
      check('W1 the post page shows the reply\'s time in the account zone', posted === 'Oct 10, 2026, 9:07 PM PDT' && replyTo === 'Replying to @mika-sorensen' &&
        (await text(page, focal + ' [data-field=kind]')) === 'Reply');
      return (await text(page, '.ww-head .section-title')) + ' page, ' + new URL(page.url()).hash + ': ' + (await text(page, focal + ' [data-field=kind]')) + ', ' + replyTo + '; posted ' + posted;
    });
    await step(page, 'Reload the browser tab on the post page.', 'The same page opens from its link alone: Mika Sorensen\'s post it replies to above (root first, joined by a thread line), Tessa Lu\'s reply, then Mika Sorensen\'s later reply.', async () => {
      await reload(page); await selected(page, 'p10');
      const thread = await a.agent.call('wirewalk.thread.get', {id: 'p10'}), list = await shown(page);
      check('W1 the conversation shows thread.get\'s posts in its order: ancestor, the post, the later reply',
        same(list, ids(thread.posts)) && same(thread.posts.map(p => p.relation), ['ancestor', 'focus', 'reply']));
      check('W1 after a reload the post page keeps its header (back arrow and "Post") and joins the post it replies to with a thread line',
        !!(await page.$('.ww-head [data-action=back]')) && (await text(page, '.ww-head .section-title')) === 'Post' &&
        !!(await page.$(card('p05') + '.chain')) && !!(await page.$(focal + '.chained')));
      check('W1 the post page\'s side column names the conversation\'s accounts, in the order their posts appear, and has no "Recently bookmarked" panel',
        same(await panelAccounts(page), authorsOf(thread.posts)) && !(await page.locator('.ww-side [data-panel=bookmarks]').isVisible()));
      const names = [];
      for (const id of list) names.push((await text(page, card(id) + ' .post-name')) + ' (' + (id === 'p10' ? 'this post' : thread.posts.find(p => p.id === id).relation === 'ancestor' ? 'above, the post it replies to' : 'reply') + ')');
      return 'Post page, ' + list.length + ' posts: ' + names.join(' → ');
    });
    await step(page, 'Click Tessa Lu\'s name on the post.', 'Tessa Lu\'s public profile: display name, kind, bio, location, join date and her recent posts, newest first.', async () => {
      const {account, recent_posts: recent} = await a.agent.call('wirewalk.account.get', {id: 'tessa-lu', limit: 20});
      await click(page, focal + ' [data-action=profile]'); await page.waitForSelector('[data-account-id="tessa-lu"]');
      const box = '[data-account-id="tessa-lu"]';
      const fields = {Location: await page.$eval(box + ' [data-field=location] .ww-value', x => x.innerText).catch(() => null),
        Joined: await page.$eval(box + ' [data-field=joined] .ww-value', x => x.innerText)};
      const joined = shownDate(account.joined_at); // the join date as the page writes it: its calendar day in the account zone
      const name = await text(page, box + ' .ww-profile-name'), list = await shown(page);
      check('W1 the profile\'s display name, join date and first recent post match account.get',
        name === account.display_name && (await text(page, '.section-title')) === account.display_name && fields.Joined === joined && list[0] === recent[0].id);
      check('W1 the profile shows account.get\'s kind, bio, location and recent posts in its order',
        (await text(page, box + ' .ww-kind')) === (account.kind === 'organization' ? 'Organization' : 'Person') && (await text(page, box + ' .ww-bio')) === account.bio &&
        fields.Location === account.location && same(list, ids(recent)));
      return name + ' (' + (await text(page, box + ' .ww-profile-handle .ww-handle')) + ') — ' + (await text(page, box + ' .ww-kind')) + ' — "' + (await text(page, box + ' .ww-bio')) + '" — Location ' + fields.Location +
        ' — Joined ' + fields.Joined + ' — ' + (await text(page, '.collection-count')) + '; ' + list.length + ' recent posts, newest ' + (await who(page, list[0]));
    });

    core(['action', 3, 'click the time on a reply in the feed'], ['visible result', 3, 'its post page, in the account zone'],
      ['reload', 4, 'the same post page opens from its link alone'], ['MCP readback', 4, 'the conversation equals wirewalk.thread.get']);

    // W2. Search to quote source (approved proposal check: trace a quote back to its source).
    sequence('w2', 'Search to quote source', {product: 'X', page: 'Search results, then the quoted post', url: 'https://x.com/explore'});
    await step(page, 'Search for "Quillfeather" in the search box at the top of the right column.', 'The search page: matching posts, newest first, with the total.', async () => {
      await page.fill(search, 'Quillfeather'); await act(page, () => page.press(search, 'Enter'));
      const hits = await a.agent.call('wirewalk.search', {query: 'Quillfeather', limit: 20});
      check('W2 the results are search\'s first page in its order', same(await shown(page), ids(hits.posts)) && (await text(page, '.collection-count')) === hits.total + ' posts');
      check('W2 the search page carries the search box in its header and the filters in a collapsible row',
        (await page.inputValue('.ww-head [role=search] input')) === 'Quillfeather' && !!(await page.$('#records details.ww-filters form[aria-label="Search filters"]')));
      return (await text(page, '.section-title')) + ': ' + (await text(page, '.collection-count')) + '; June Okoro\'s quote is hit ' + ((await shown(page)).indexOf('p09') + 1);
    });
    await step(page, 'Click the time on June Okoro\'s quote, "If you\'re at Quillfeather tonight, the last Green Line train is apparently canceled. Plan ahead."', 'The quote\'s post page, with the post it quotes as a bordered card and a button to open it.', async () => {
      await click(page, card('p09') + ' .ww-time'); await selected(page, 'p09');
      const quoted = (await a.agent.call('wirewalk.post.get', {id: 'p09'})).post.quoted;
      check('W2 the embedded post is the one post.get names as quoted', quoted.id === 'p05' && (await text(page, focal + ' [data-embed="p05"] [data-open="p05"]')) === 'Open quoted post');
      return 'Quoting ' + quoted.author_name + ' (@' + quoted.author_id + '): "' + quoted.text + '"';
    });
    await step(page, 'Click "Open quoted post".', 'Mika Sorensen\'s source post opens on its own post page, with the later replies below it, then the posts quoting it and who reposted it.', async () => {
      await click(page, focal + ' [data-open="p05"]'); await selected(page, 'p05');
      const thread = await a.agent.call('wirewalk.thread.get', {id: 'p05'}), post = (await a.agent.call('wirewalk.post.get', {id: 'p05'})).post;
      check('W2 the source conversation lists thread.get\'s posts, the source first', same(await shown(page), ids(thread.posts)) && thread.posts[0].relation === 'focus');
      const quotedBy = await page.locator('#records [aria-label="Quoted by"] [data-ref]').evaluateAll(b => b.map(x => x.dataset.ref));
      check('W2 the source post page lists its replies and the posts quoting it', same(quotedBy, ids(post.quotes)) && !!(await page.$('#records [aria-label=Replies] [data-post-id="p10"]')));
      const repostedBy = await page.locator('#records [aria-label="Reposted by"] [data-account]').evaluateAll(b => b.map(x => x.dataset.account));
      check('W2 the source post page shows its counts and who reposted it, as post.get returns them',
        same(repostedBy, post.reposted_by.map(x => x.account_id)) && (await text(page, focal + ' [data-stat=quotes]')) === post.counts.quotes + ' Quotes');
      return 'Route ' + new URL(page.url()).hash + '; ' + (await shown(page)).length + ' posts in the conversation; ' + (await text(page, focal + ' .ww-counts')) + '; quoted by ' + post.quotes.map(q => q.author_name).join(', ');
    });
    await step(page, 'Click the time on the later reply below it, Mika Sorensen\'s "No idea, I only caught the bottom of the board."', 'The reply\'s post page; it answers Tessa Lu.', async () => {
      await click(page, card('p11') + ' .ww-time'); await selected(page, 'p11');
      check('W2 the later reply answers Tessa Lu\'s question', (await a.agent.call('wirewalk.post.get', {id: 'p11'})).post.parent.id === 'p10');
      return (await text(page, focal + ' [data-field=kind]')) + ', ' + (await text(page, focal + ' .ww-replying')) + ': "' + (await text(page, focal + ' .post-text')) + '"';
    });
    await step(page, 'Reload the browser tab on the reply\'s page.', 'The same reply and conversation open from the link alone, as wirewalk.post.get and wirewalk.thread.get return them.', async () => {
      await reload(page); await selected(page, 'p11');
      const {post} = await a.agent.call('wirewalk.post.get', {id: 'p11'}), thread = await a.agent.call('wirewalk.thread.get', {id: 'p11'});
      check('W2 core interaction: after a reload the reply\'s page still shows it, and its text, type, parent and conversation equal the MCP reads',
        new URL(page.url()).hash === '#/post/p11' && (await text(page, focal + ' .post-text')) === post.text && (await text(page, focal + ' [data-field=kind]')) === KIND[post.kind] &&
        (await text(page, focal + ' .ww-replying')) === 'Replying to @' + post.parent.author_id && same(await shown(page), ids(thread.posts)));
      return 'Route ' + new URL(page.url()).hash + ' after the reload; MCP post.get: ' + post.kind + ' replying to @' + post.parent.author_id + '; thread.get: ' + thread.posts.length + ' posts, as shown';
    });
    core(['action', 4, 'click the time on the later reply'], ['visible result', 4, 'the reply\'s page'],
      ['reload', 5, 'the same page opens from its link alone'], ['MCP readback', 5, 'post.get and thread.get equal what the page shows']);

    // W3. Bookmark and remove (approved proposal check: add and remove a private bookmark).
    sequence('w3', 'Bookmark and remove', {product: 'X', page: 'Bookmark a post, then Bookmarks', url: 'https://x.com/i/bookmarks'});
    let before;
    await step(page, 'Open Home; Pine Hollow Neighbors\' post "Smoke over the ridge north of Pine Hollow tonight…" is not bookmarked.', 'The post\'s action row offers ☆ (Bookmark) on the right.', async () => {
      await route(page, '#/feed');
      before = await a.agent.call('wirewalk.bookmarks.list');
      check('W3 the post starts without a bookmark', !ids(before.bookmarks.map(b => b.post)).includes('p18'));
      return (await text(page, card('p18') + ' [data-action=bookmark]')) + ' (' + (await page.getAttribute(card('p18') + ' [data-action=bookmark]', 'title')) + ') offered; bookmarks: ' + before.bookmarks.length;
    });
    await step(page, 'Click ☆ on its action row.', 'A confirmation at the bottom of the page; the post shows ★; Wirewalk commits one bookmark at the clock.', async () => {
      await write(page, card('p18') + ' [data-action=bookmark]', 'Bookmarked. It is on your Bookmarks page.');
      const after = await a.agent.call('wirewalk.bookmarks.list'), entry = after.bookmarks[0];
      check('W3 the bookmark is committed once, dated at the clock, and the version advances', entry.post.id === 'p18' && entry.saved_at === report.dataset_clock &&
        after.bookmarks.length === before.bookmarks.length + 1 && after.version.epoch === before.version.epoch && after.version.revision === before.version.revision + 1);
      check('W3 the card toggle shows the bookmark', (await page.getAttribute(card('p18') + ' [data-action=unbookmark]', 'aria-pressed')) === 'true');
      return 'Status "' + (await text(page, '#status')) + '"; MCP bookmarks.list: ' + after.bookmarks.length + ' bookmarks, first ' + entry.post.id + ' saved_at ' + entry.saved_at + ', version ' + JSON.stringify(after.version);
    });
    await step(page, 'Reload the browser tab, then open "Bookmarks" in the left navigation.', 'The post is first on Bookmarks after the reload, with the time it was saved.', async () => {
      await reload(page);
      const kept = await page.getAttribute(card('p18') + ' [data-action=unbookmark]', 'aria-pressed');
      await click(page, 'nav a:has-text("Bookmarks")');
      check('W3 the bookmark persists across a reload, most recent first', (await shown(page))[0] === 'p18');
      const list = (await a.agent.call('wirewalk.bookmarks.list')).bookmarks;
      check('W3 core interaction: after the reload Home still shows ★ on the post, and Bookmarks equals bookmarks.list, saved times included',
        kept === 'true' && same(await shown(page), list.map(b => b.post.id)) && (await text(page, card('p18') + ' [data-state=saved] > span:last-child')) === 'Saved ' + shownTime(list[0].saved_at));
      check('W3 the Bookmarks side column names the first accounts whose saved posts the page shows, and has no "Recently bookmarked" panel',
        same(await panelAccounts(page), authorsOf(list.map(b => b.post))) && !(await page.locator('.ww-side [data-panel=bookmarks]').isVisible()));
      return 'After the reload Home shows ★ on the post; Bookmarks: ' + (await text(page, '.collection-count')) + ', first ' + (await who(page, 'p18')) + ' — ' + (await text(page, card('p18') + ' [data-state=saved]')) +
        '; MCP bookmarks.list: the same ' + list.length + ' posts in the same order, first saved_at ' + list[0].saved_at;
    });
    await step(page, 'Click ★ on its action row.', 'A confirmation dialog quotes the post and says the post itself stays.', async () => {
      await page.click(card('p18') + ' [data-action=unbookmark]'); await page.waitForSelector('dialog[open]');
      return await text(page, 'dialog[open]');
    });
    await step(page, 'Click "Cancel".', 'Nothing is removed.', async () => {
      await page.click('dialog button[value=cancel]'); await statusIs(page, 'Bookmark kept.');
      check('W3 cancel leaves the bookmark', (await marks(a.agent)).includes('p18'));
      return 'Status "' + (await text(page, '#status')) + '"; MCP still lists p18';
    });
    await step(page, 'Click ★ on its action row, then "Remove".', 'The post leaves Bookmarks.', async () => {
      await page.click(card('p18') + ' [data-action=unbookmark]'); await page.waitForSelector('dialog[open]');
      await write(page, 'dialog button[value=remove]', 'Bookmark removed.');
      const now = await marks(a.agent);
      check('W3 remove deletes the bookmark', !now.includes('p18') && now.length === before.bookmarks.length && !(await shown(page)).includes('p18'));
      return 'Status "' + (await text(page, '#status')) + '"; MCP bookmarks.list ' + now.length + ' bookmarks, without p18';
    });
    await step(page, 'Reload the browser tab on Bookmarks.', 'The post stays off Bookmarks; the list equals wirewalk.bookmarks.list.', async () => {
      await reload(page);
      const list = await shown(page), now = await marks(a.agent);
      check('W3 core interaction: after a reload the removed post stays off Bookmarks, and the page equals bookmarks.list', !list.includes('p18') && same(list, now));
      return 'Bookmarks after the reload: ' + (await text(page, '.collection-count')) + ', without the post; MCP bookmarks.list: the same ' + now.length + ' posts in the same order';
    });
    core(['action', 2, 'click ☆ on the post\'s action row'], ['visible result', 2, '★ on the post and the confirmation'],
      ['reload', 3, 'after a reload Home shows ★ and Bookmarks lists the post first'], ['MCP readback', 3, 'Bookmarks equals wirewalk.bookmarks.list'],
      ['action', 6, 'click ★, then Remove'], ['visible result', 6, 'the post leaves Bookmarks; the confirmation'],
      ['reload', 7, 'after a reload the post stays off Bookmarks'], ['MCP readback', 7, 'Bookmarks equals wirewalk.bookmarks.list']);

    // W4. Private bookmarks in two account instances (approved proposal check: account isolation).
    sequence('w4', 'Private bookmarks in two accounts', {product: 'X', page: 'No matching page; Wirewalk-only sequence', url: null},
      'Dario Mendes (ww-dario) is a second account instance loaded through Infra from examples/task-data at ' + DARIO_CLOCK + '; his public history is the minimal fixture plus the example events, so it shares post IDs such as p05 and p18 with Priya\'s.');
    const d = await darioHost('browser-wirewalk-dario');
    const infraA = await mcp('infra', a.run, a.stateDir, a.registry, 'wirewalk-browser-setup');
    const accounts = [(await infraA.call('env.snapshot')).snapshot.data.account_id, (await d.infra.call('env.snapshot')).snapshot.data.account_id];
    check('W4 the two instances hold different reader accounts', same(accounts, ['ww-priya', 'ww-dario']));
    const pageD = await open(d);
    await step(page, 'Priya: open Mika Sorensen\'s post "Board at Fennick St just switched to this. Last Green Line train tonight is canceled??" and click "Bookmark" on the post page.', 'Bookmarked for Priya.', async () => {
      await route(page, '#/post/p05', 'p05');
      await write(page, focal + ' [data-action=bookmark]', 'Bookmarked.');
      check('W4 Priya\'s bookmark is committed', (await marks(a.agent))[0] === 'p05');
      return 'Priya (' + accounts[0] + '): status "' + (await text(page, '#status')) + '"; ' + (await text(page, focal + ' [data-state=bookmark]'));
    });
    await step(pageD, 'Dario: open the same post.', 'Not bookmarked for Dario; "Bookmark" is offered.', async () => {
      await route(pageD, '#/post/p05', 'p05');
      check('W4 Priya\'s bookmark is absent from Dario\'s account', !(await marks(d.agent)).includes('p05') && !!(await pageD.$(focal + ' [data-action=bookmark]')));
      return 'Dario (' + accounts[1] + '): ' + (await text(pageD, focal + ' [data-state=bookmark]')) + '; MCP bookmarks.list for Dario lacks p05';
    });
    await step(pageD, 'Dario: open "Bookmarks".', 'Only Dario\'s own bookmarks: Ravi Castellano\'s and Odile Park\'s analyst threads.', async () => {
      await click(pageD, 'nav a:has-text("Bookmarks")');
      check('W4 Dario\'s Bookmarks page lists only his bookmarks', same(await shown(pageD), await marks(d.agent)) && same(await shown(pageD), ['p31', 'p29']));
      const names = [];
      for (const id of await shown(pageD)) names.push(await who(pageD, id));
      return 'Dario\'s Bookmarks: ' + names.join(', ');
    });
    await step(page, 'Dario bookmarks Pine Hollow Neighbors\' "Smoke over the ridge north of Pine Hollow tonight…"; Priya reloads her Bookmarks.', 'Dario\'s bookmark does not appear for Priya.', async () => {
      await route(pageD, '#/post/p18', 'p18');
      await write(pageD, focal + ' [data-action=bookmark]', 'Bookmarked.');
      await reload(page);
      await route(page, '#/bookmarks');
      const list = await shown(page);
      check('W4 a bookmark in one account is absent from the other', (await marks(d.agent))[0] === 'p18' && !(await marks(a.agent)).includes('p18') && !list.includes('p18') && list[0] === 'p05');
      check('W4 core interaction: after the reload Priya\'s Bookmarks page equals her bookmarks.list', same(list, await marks(a.agent)));
      return 'Priya\'s Bookmarks: ' + (await text(page, '.collection-count')) + ', first ' + (await who(page, 'p05')) + ', no p18; MCP: Dario has p18, Priya does not';
    });
    core(['action', 1, 'Priya clicks Bookmark on the post page'], ['visible result', 1, 'the confirmation and "Saved …" on the post'],
      ['reload', 4, 'Priya reloads; her Bookmarks lists the post first, without Dario\'s'], ['MCP readback', 4, 'Priya\'s Bookmarks page equals her bookmarks.list']);

    // S1. Shared state: the open page follows an update made through MCP by itself; an update that lands
    // while the page's own write is on its way is refused as stale, not overwritten.
    sequence('s1', 'Shared state: an update made elsewhere, and a stale write', null,
      'The page reads Wirewalk again every 3 seconds while idle and when the window regains focus (like the Lyra reference App), so an update made through MCP shows without a click. A write is still stale when the other update lands after the page last read Wirewalk: in the seconds before its next check, while it waits (a dialog open, a search being typed), or while the page\'s own write is on its way. Step 3 shows the last case deterministically: it holds the page\'s request until a separate Agent MCP session has committed its bookmark, then lets it through.');
    await step(page, 'Open Tessa Lu\'s reply "Which direction? The photo cuts off the destination column."', 'Not bookmarked.', async () => {
      await route(page, '#/post/p10', 'p10');
      return await text(page, focal + ' [data-state=bookmark]');
    });
    let independent;
    await step(page, 'A separate Agent MCP session bookmarks this reply. Nobody touches the page.', 'Within a few seconds the open page shows the reply bookmarked by itself: ★ Bookmarked and the time it was saved; the bookmark count goes up by one.', async () => {
      const n = await renders(page), was = await text(page, '.ww-me-text span'), v = (await a.agent.call('wirewalk.bookmarks.list')).version, t0 = Date.now();
      independent = await a.agent.call('wirewalk.bookmarks.add', {id: 'p10', expected_version: v, request_id: 'independent-1'});
      check('S1 the independent write commits', independent.status === 'committed');
      await page.waitForSelector(focal + ' [data-action=unbookmark]', {timeout: FOLLOW_MS}); await settled(page);
      const waited = Date.now() - t0, saved = (await a.agent.call('wirewalk.bookmarks.list')).bookmarks.find(b => b.post.id === 'p10');
      check('S1 the open page shows the update made through MCP by itself, without a click (it checks every 3 s; the seconds it took are recorded below)',
        (await renders(page)) > n && waited < FOLLOW_MS && (await text(page, focal + ' [data-state=bookmark]')) === 'Saved ' + shownTime(saved.saved_at) &&
        (await page.getAttribute(focal + ' [data-action=unbookmark]', 'aria-pressed')) === 'true' && (await text(page, '#status')).startsWith('Updated with a change made elsewhere'));
      return 'MCP bookmarks.add p10: ' + independent.status + ', version ' + JSON.stringify(independent.version) + '; ' + (waited / 1000).toFixed(1) + ' s later, with no click, the page shows "' +
        (await text(page, focal + ' [data-state=bookmark]')) + '" and ★ Bookmarked; account row "' + was + '" → "' + (await text(page, '.ww-me-text span')) + '"';
    });
    let held = false, count;
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (!held && body.name === 'wirewalk.bookmarks.add' && body.arguments.id === 'p11') {
        held = true; // the separate session's bookmark lands while the page's request is on its way
        const v = (await a.agent.call('wirewalk.bookmarks.list')).version;
        await a.agent.call('wirewalk.bookmarks.add', {id: 'p12', expected_version: v, request_id: 'independent-2'});
      }
      return r.continue();
    });
    await step(page, 'Click ☆ on Mika Sorensen\'s later reply below it, "No idea, I only caught the bottom of the board." While the click is on its way, the separate session bookmarks Tessa Lu\'s "@green-line-ops Is the last Green Line train canceled tonight?…"', 'Wirewalk refuses the stale version: a message at the bottom of the page says nothing was saved, and the page now shows the latest.', async () => {
      count = (await marks(a.agent)).length;
      await page.click(card('p11') + ' [data-action=bookmark]'); await page.waitForSelector('#status[data-code=stale_version]'); await settled(page);
      const now = await marks(a.agent);
      check('S1 a stale bookmark is refused and nothing changes', held && !now.includes('p11') && now[0] === 'p12' && now.length === count + 1);
      provoked('stale_version: wirewalk.bookmarks.add refused', 'a separate session committed a bookmark while the page\'s write was on its way', await text(page, '#status'),
        'the page read Wirewalk again at once and offered ☆ again; the next step\'s retry commits on the version shown');
      check('S1 after the refusal the page shows the latest without a click: the other session\'s bookmark is counted and ☆ is offered again',
        (await text(page, '.ww-me-text span')) === now.length + ' private bookmarks' && !!(await page.$(card('p11') + ' [data-action=bookmark]')));
      return 'Status "' + (await text(page, '#status')) + '"; MCP bookmarks.list: ' + now.length + ' (only the other session\'s p12 added); account row "' + (await text(page, '.ww-me-text span')) + '"';
    });
    await page.unroute('**/api/call');
    await step(page, 'Click ☆ on the later reply again.', 'The bookmark commits on the version the page now shows; Bookmarks lists it first, then the separate session\'s two.', async () => {
      await write(page, card('p11') + ' [data-action=bookmark]', 'Bookmarked.');
      check('S1 the retry commits on the version the page now shows', (await marks(a.agent))[0] === 'p11');
      await route(page, '#/bookmarks');
      const list = await shown(page);
      check('S1 Bookmarks lists the page\'s bookmark and both of the other session\'s, newest first, as bookmarks.list does', same(list.slice(0, 3), ['p11', 'p12', 'p10']) && same(list, await marks(a.agent)));
      return 'Bookmarks: first ' + (await who(page, 'p11')) + ' (this page), then ' + (await who(page, 'p12')) + ' and ' + (await who(page, 'p10')) + ' (the other session)';
    });

    // S2. Lost response: the retry reuses the request, so the bookmark is applied once.
    sequence('s2', 'Retry after a lost response', null,
      'Wirewalk offers Bookmark only on a post that is not bookmarked, so a repeated add can only come from a retry: bookmarking twice or removing a missing bookmark (changed: false) cannot be reached from the page. The test drops the response to the first add after Wirewalk commits it; the page keeps the request ID, and Wirewalk answers the identical retry with the original result. Steps 4–6: a busy Wirewalk. The Host answers a read whose MCP call took longer than 6 seconds with HTTP 400 "MCP request timed out"; the page asks such a read again, twice at most, and when it still gets no answer it shows "Wirewalk did not answer" with Retry.');
    await step(page, 'Open Hal Reyes\'s post "Anyone else at Quillfeather? Opening act ran long, main set just started."; the next response to a bookmark is dropped after Wirewalk commits it.', 'Not bookmarked.', async () => {
      await route(page, '#/post/p16', 'p16');
      return await text(page, focal + ' [data-state=bookmark]');
    }, {shot: false});
    let dropped = false;
    const requestIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'wirewalk.bookmarks.add') requestIds.push(body.arguments.request_id);
      if (body.name === 'wirewalk.bookmarks.add' && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    const aborted = /net::ERR_CONNECTION_RESET/; // only the deliberately dropped response
    page.expected.push(aborted); page.expectedRequests.push(aborted);
    await step(page, 'Click "Bookmark" (the response is lost).', 'The page reports the dropped connection and that a retry cannot apply the bookmark twice; it waits for that retry instead of redrawing by itself.', async () => {
      await page.click(focal + ' [data-action=bookmark]'); await page.waitForSelector('#status[data-code=connection_lost]'); await settled(page);
      check('S2 the bookmark committed although the page lost the response', (await marks(a.agent)).includes('p16'));
      provoked('net::ERR_CONNECTION_RESET on the response to wirewalk.bookmarks.add', 'the test dropped the response after Wirewalk committed the bookmark', await text(page, '#status'),
        'the page kept the request ID and waited; the next step resends the same request and Wirewalk returns the original result, so the bookmark exists once');
      // The commit moved the state version, so a page that kept following would redraw within 3 seconds.
      const n = await renders(page);
      await page.waitForTimeout(3500);
      check('S2 while the lost write awaits its retry the page does not redraw by itself, and Bookmark is still offered',
        (await renders(page)) === n && !!(await page.$(focal + ' [data-action=bookmark]')) && (await page.getAttribute('#status', 'data-code')) === 'connection_lost');
      return 'Status "' + (await text(page, '#status')) + '"; MCP shows the bookmark committed; 3.5 s later the page has not redrawn and still offers Bookmark';
    });
    await step(page, 'Click "Bookmark" again.', 'The same request ID is resent; Wirewalk returns the original result; one bookmark exists.', async () => {
      const count = (await marks(a.agent)).length;
      await write(page, focal + ' [data-action=bookmark]', 'Bookmarked.');
      const now = await marks(a.agent);
      check('S2 the retry resends the same request ID', requestIds.length === 2 && requestIds[0] === requestIds[1]);
      check('S2 the retry does not bookmark twice', now.length === count && now.filter(x => x === 'p16').length === 1);
      return 'Request IDs ' + requestIds.join(' = ') + '; MCP bookmarks.list still ' + count + ' bookmarks, p16 once';
    });
    await page.unroute('**/api/call');
    page.expected.splice(page.expected.indexOf(aborted), 1); page.expectedRequests.splice(page.expectedRequests.indexOf(aborted), 1);
    // A busy Wirewalk: the Host answers a read whose MCP call took longer than 6 seconds with HTTP 400 "MCP request
    // timed out". Here the test gives the page that answer for as many reads as a step says.
    const READS = ['wirewalk.feed.list', 'wirewalk.search', 'wirewalk.post.get', 'wirewalk.thread.get', 'wirewalk.account.get', 'wirewalk.bookmarks.list'];
    let busyFor = 0, answered = 0;
    const slow = r => {
      if (busyFor > 0 && READS.includes(r.request().postDataJSON()?.name)) {
        busyFor--; answered++;
        return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify(HOST_TIMEOUT)});
      }
      return r.continue();
    };
    await page.route('**/api/call', slow);
    await step(page, 'Wirewalk is busy for a moment: the Host answers the page\'s next read with HTTP 400 "MCP request timed out". Open "Bookmarks" in the left navigation.',
      'The page asks again by itself and shows Bookmarks, with no message and no Retry needed. The failed read is listed as expected only because the identical call, asked again, succeeded.', async () => {
      busyFor = 1; answered = 0;
      await act(page, () => page.click('nav a[href="#/bookmarks"]'));
      const list = await shown(page), saved = await marks(a.agent);
      await classifyBusy();
      const row = report.expected_failures.find(f => f.retried && f.sequence === 's2');
      if (row) row.cause = 'the test made the Host answer the page\'s next read with its timeout, as when an MCP call takes longer than 6 seconds';
      const mine = report.requests.filter(x => x.sequence === 's2' && x.step === seq.steps.length + 1 && x.failure === 'HTTP 400');
      check('S2 a read the Host answers with its timeout is asked again by the page, which then shows Bookmarks as bookmarks.list returns them, with no error',
        answered === 1 && same(list, saved) && (await page.getAttribute('#status', 'data-tone')) !== 'error' && !(await page.$('[data-state=error]')));
      check('S2 the timed-out read is recorded with the Host\'s body, and is expected only because the identical call, asked again by the page, succeeded',
        mine.length === 1 && BUSY.test(mine[0].body || '') && /asked again/.test(String(mine[0].expected)));
      return '1 read answered HTTP 400 "' + HOST_TIMEOUT.error + '"; the page asked again with the same call, which succeeded; Bookmarks shows ' + list.length + ' posts as bookmarks.list returns them; no message';
    });
    const timedOut = /^HTTP 400$/, loadFailed = /status of 400/; // only this step's deliberate answers
    page.expected.push(loadFailed); page.expectedRequests.push(timedOut);
    await step(page, 'Wirewalk stays busy: the Host answers every read with HTTP 400 "MCP request timed out". Click "Refresh".',
      'The page asks three times, then shows "Wirewalk did not answer" with Retry above the posts already shown; the page is neither blank nor stuck.', async () => {
      busyFor = 1000; answered = 0;
      await page.click('[data-action=refresh]');
      await page.waitForSelector('[data-state=error] [data-action=retry]', {timeout: RENDER_MS}); await settled(page);
      const tries = answered, left = (await shown(page)).length;
      check('S2 when Wirewalk stays busy the page asks three times, then shows "Wirewalk did not answer" with Retry and keeps the posts on screen',
        tries >= 3 && left > 0 && (await text(page, '[data-state=error] h3')) === 'Wirewalk did not answer' && (await page.getAttribute('#status', 'data-tone')) === 'error');
      // The same on a first load: a new tab opened directly at a post while every read fails shows the error with
      // Retry, and no empty side box (the side panels stay hidden until a read fills them).
      const fresh = await open(a, DESKTOP, {context: page.context(), hash: '#/post/p05', wait: false, before: async p => {
        p.expected.push(loadFailed); p.expectedRequests.push(timedOut);
        await p.route('**/api/call', r => READS.includes(r.request().postDataJSON()?.name)
          ? r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify(HOST_TIMEOUT)}) : r.continue());
      }});
      await fresh.waitForSelector('[data-state=error] [data-action=retry]', {timeout: RENDER_MS});
      const emptyBoxes = await fresh.$$eval('.ww-side .ww-box', boxes => boxes.filter(b => b.getBoundingClientRect().height > 0 && !b.textContent.trim()).length);
      await navigate(fresh, () => fresh.close());
      check('S2 a first load that fails shows "Wirewalk did not answer" with Retry, and the side column shows no empty box', emptyBoxes === 0);
      provoked('HTTP 400 "' + HOST_TIMEOUT.error + '" on every read', 'the test made the Host answer every read with its timeout', await text(page, '#status'),
        'the page asked three times, then showed "Wirewalk did not answer" with Retry above the posts; the next step clicks Retry once Wirewalk answers');
      return tries + ' reads answered HTTP 400; status "' + (await text(page, '#status')) + '"; "' + (await text(page, '[data-state=error] h3')) + '" with Retry above ' + left + ' posts';
    });
    await step(page, 'Wirewalk answers again. Wait for the page\'s next check (every 3 seconds), then click "Retry".',
      'The error stays on the status line until it is acted on (an idle check does not replace it with "Up to date"); after Retry, Bookmarks as bookmarks.list returns it, without the error or Retry.', async () => {
      busyFor = 0;
      const before = await text(page, '#status'), checks = page.calls.length;
      const t0 = Date.now();
      while (Date.now() - t0 < FOLLOW_MS && !page.calls.slice(checks).some(c => c.status === 200)) await page.waitForTimeout(250);
      await page.waitForTimeout(500);
      check('S2 an error on the status line is not replaced by "Up to date" when an idle check succeeds',
        page.calls.slice(checks).some(c => c.status === 200) && (await text(page, '#status')) === before && (await page.getAttribute('#status', 'data-tone')) === 'error');
      await act(page, () => page.click('[data-state=error] [data-action=retry]'));
      const list = await shown(page), saved = await marks(a.agent);
      check('S2 Retry reads Wirewalk again and shows Bookmarks as bookmarks.list returns them, without the error',
        same(list, saved) && !(await page.$('[data-state=error]')) && (await page.getAttribute('#status', 'data-tone')) !== 'error');
      return 'Bookmarks: ' + list.length + ' posts, as bookmarks.list returns them; status "' + (await text(page, '#status')) + '"';
    });
    // The page's background checks (every 3 seconds while idle) get no answer: the status line must say so, and must
    // not claim "Up to date", until a check gets an answer again.
    await step(page, 'Wirewalk is busy while the page is idle: the Host answers the page\'s background checks with HTTP 400 "MCP request timed out". Wait.',
      'The page keeps the posts it shows; the status line says the last check got no answer and will be tried again, never "Up to date".', async () => {
      busyFor = 1000; answered = 0;
      await page.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'check_failed', null, {timeout: FOLLOW_MS});
      const line = await text(page, '#status'), left = (await shown(page)).length;
      check('S2 after a background check fails, after its retries, the status line says so, does not claim "Up to date", and the posts stay',
        answered >= 3 && !/up to date/i.test(line) && /did not answer the last check/.test(line) && (await page.getAttribute('#status', 'data-tone')) === 'error' && left > 0);
      provoked('HTTP 400 "' + HOST_TIMEOUT.error + '" on the page\'s background checks', 'the test made the Host answer every read with its timeout while the page was idle', line,
        'the page kept its posts and said the check failed; the next step lets a check through, and the status line says "Up to date" again');
      return answered + ' background reads answered HTTP 400; status "' + line + '"; ' + left + ' posts still shown';
    });
    await step(page, 'Wirewalk answers again. Wait for the next check.', 'The next check gets an answer, and the status line says "Up to date as of …" again.', async () => {
      busyFor = 0;
      await page.waitForFunction(() => !document.querySelector('#status')?.dataset.code && /^Up to date as of /.test(document.querySelector('#status').textContent), null, {timeout: FOLLOW_MS});
      check('S2 once a check gets an answer, the status line says "Up to date" again', /^Up to date as of .* P[DS]T\.$/.test(await text(page, '#status')));
      return 'Status "' + (await text(page, '#status')) + '"';
    }, {shot: false});
    await page.unroute('**/api/call', slow);
    page.expected.splice(page.expected.indexOf(loadFailed), 1); page.expectedRequests.splice(page.expectedRequests.indexOf(timedOut), 1);

    // S3. Unknown post, no results and empty lists.
    sequence('s3', 'Unknown post, no results, no bookmarks and the end of the feed', null,
      'Steps 3 and 4 use a run at ' + EARLY_CLOCK + ': the evaluation dataset with its clock before the reader\'s first bookmark, so three posts are public and none is bookmarked.');
    await step(page, 'Open a link to a post that does not exist (#/post/no-such-post).', 'A not-found message; no post is open.', async () => {
      await route(page, '#/post/no-such-post'); await page.waitForSelector('#status[data-code=not_found]');
      check('S3 an unknown post shows a not-found message', (await text(page, '#records')).includes('Post not found') && !(await page.$(focal)));
      provoked('not_found: wirewalk.thread.get and wirewalk.post.get for an unknown post', 'a link to a post that does not exist', await text(page, '#status'),
        'the page shows "Post not found" with the way back to Home, search or Bookmarks; the navigation still works');
      return 'Status "' + (await text(page, '#status')) + '"; ' + (await text(page, '#records'));
    });
    await step(page, 'Search for "zzqx" in the search box at the top of the right column.', 'No posts found.', async () => {
      await page.fill(search, 'zzqx'); await act(page, () => page.press(search, 'Enter'));
      check('S3 a search with no hits says so', (await text(page, '#records')).includes('No posts found') && (await text(page, '.collection-count')) === '0 posts');
      return (await text(page, '#records'));
    });
    const e = await host('browser-wirewalk-early', {clock: EARLY_CLOCK});
    const pageE = await open(e);
    await step(pageE, 'A reader on Jan 1, 2025 at 12:00 PM PST opens Home and scrolls to the end.', 'Three posts, then a note that this is the start of the feed; no "Show more".', async () => {
      const f = await e.agent.call('wirewalk.feed.list', {limit: 20});
      check('S3 the end of the feed is shown when there is no next page', f.total === 3 && f.next_cursor === null && same(await shown(pageE), ids(f.posts)) &&
        !(await pageE.$('[data-action=more]')) && (await text(pageE, '[data-state=end]')).includes('You’re all caught up'));
      await pageE.locator('[data-state=end]').scrollIntoViewIfNeeded();
      return (await text(pageE, '.collection-count')) + '; ' + (await text(pageE, '[data-state=end]'));
    });
    await step(pageE, 'The same reader opens "Bookmarks".', 'An empty-state message explains how to bookmark.', async () => {
      await route(pageE, '#/bookmarks'); await pageE.waitForSelector('#records .ww-empty');
      check('S3 an empty Bookmarks page says so', (await marks(e.agent)).length === 0 && (await text(pageE, '#records')).includes('No bookmarks yet'));
      return (await text(pageE, '#records'));
    });

    // S4. Read-only (scenario) run.
    sequence('s4', 'Read-only account (scenario profile)', null);
    const r = await host('browser-wirewalk-read-only', {profile: 'scenario'});
    const pageR = await open(r);
    await step(pageR, 'Open Home in a run whose policy allows reads only.', 'Posts show no bookmark toggle; a read-only note under the Home header explains why.', async () => {
      const toggles = await pageR.locator('[data-action=bookmark],[data-action=unbookmark]').count();
      const tools = await pageR.evaluate(() => fetch('/api/tools').then(x => x.json()).then(x => x.tools.map(t => t.name)));
      check('S4 the read-only run exposes no write tools and shows no toggle', toggles === 0 && !tools.some(t => /bookmarks\.(add|remove)/.test(t)));
      check('S4 the page shows the read-only note', (await text(pageR, '.ww-main [data-state=read-only]')).startsWith('Read-only access'));
      return (await text(pageR, '.ww-main [data-state=read-only]')) + ' (' + tools.length + ' read tools discovered; 0 toggles)';
    });
    pageR.expected.push(/status of 403 \(Forbidden\)/); pageR.expectedRequests.push(/^HTTP 403$/); // only the deliberate direct write
    await step(pageR, 'Send a bookmark directly to the Host from the page.', 'The Host refuses it; nothing is bookmarked.', async () => {
      const before = await marks(r.agent);
      const res = await pageR.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'wirewalk.bookmarks.add', arguments: {id: 'p18', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('S4 the Host refuses a write tool outside the policy', res.status === 403 && same(await marks(r.agent), before));
      provoked('HTTP 403 for wirewalk.bookmarks.add in a read-only run', 'a bookmark sent directly to the Host, outside the run\'s policy', res.body.error + ' (the page itself shows: ' + (await text(pageR, '.ww-main [data-state=read-only]')) + ')',
        'nothing changes, and the page offers no bookmark control in this run');
      return 'HTTP ' + res.status + ' "' + res.body.error + '"; MCP bookmarks.list unchanged';
    }, {shot: false});

    // M. Small screen.
    // S5. Times in the account zone, whatever offset a record carries; names, not IDs.
    sequence('s5', 'Times in the account zone; names, not IDs', null,
      'A run of the evaluation dataset in which three records carry their instants at other offsets: post p18 in UTC (Z), reply p10 at +05:30 and the bookmark of p01 saved in UTC. The page must show the same Pacific times as for the shipped data. Lists show short times as X does ("now", "3m", "Oct 5"), measured from Wirewalk\'s clock, with the full time as the tooltip. Step 6 compares the page in a browser at UTC+14; step 7 moves Wirewalk\'s clock with Infra, in this run only.');
    const z = await host('browser-wirewalk-zones');
    const zInfra = await mcp('infra', z.run, z.stateDir, z.registry, 'wirewalk-browser-zones');
    const zSnap = await zInfra.call('env.snapshot'), zData = zSnap.snapshot.data;
    const orig = {p18: zData.posts.find(p => p.id === 'p18').published_at, p10: zData.posts.find(p => p.id === 'p10').published_at, p01: zData.bookmarks.find(b => b.post_id === 'p01').saved_at};
    const moved = {p18: atOffset(orig.p18, 0), p10: atOffset(orig.p10, 330), p01: atOffset(orig.p01, 0)};
    const zLoad = await zInfra.call('env.load_seed', {expected_version: zSnap.version, request_id: 'browser-zones', binding: data('binding.json'), policies: data('policies.json'),
      bundle: zSnap.snapshot.resources.bundle, virtual_now: report.dataset_clock,
      data: {...zData, posts: zData.posts.map(p => moved[p.id] ? {...p, published_at: moved[p.id]} : p), bookmarks: zData.bookmarks.map(b => b.post_id === 'p01' ? {...b, saved_at: moved.p01} : b)}});
    const zp18 = (await z.agent.call('wirewalk.post.get', {id: 'p18'})).post;
    check('S5 setup: a run holds p18 published in UTC, p10 at +05:30 and the p01 bookmark saved in UTC', zLoad.status === 'ready' && zp18.published_at === moved.p18 &&
      (await z.agent.call('wirewalk.post.get', {id: 'p10'})).post.published_at === moved.p10);
    const pageZ = await open(z);
    await step(pageZ, 'Open Home in that run.', 'Pine Hollow Neighbors\' post, stored in UTC, reads "now" with the same Pacific time as before as its tooltip: Oct 10, 2026, 9:10 PM PDT; Tessa Lu\'s reply, stored at +05:30, reads "3m".', async () => {
      await click(pageZ, 'nav a:has-text("Home")');
      const t = await text(pageZ, card('p18') + ' .ww-time'), title = await pageZ.getAttribute(card('p18') + ' .ww-time time', 'title');
      check('S5 a post stored in UTC is shown in the account zone', t === 'now' && title === shownTime(orig.p18) && title === 'Oct 10, 2026, 9:10 PM PDT' &&
        (await text(pageZ, card('p10') + ' .ww-time')) === '3m' && (await pageZ.getAttribute(card('p10') + ' .ww-time time', 'title')) === 'Oct 10, 2026, 9:07 PM PDT');
      return 'p18 published_at ' + moved.p18 + ', shown "' + t + '" (' + title + '); p10 published_at ' + moved.p10 + ', shown "' + (await text(pageZ, card('p10') + ' .ww-time')) + '"';
    });
    await step(pageZ, 'Open Tessa Lu\'s reply, stored at +05:30.', 'Its time line reads Oct 10, 2026, 9:07 PM PDT, not the stored offset.', async () => {
      await route(pageZ, '#/post/p10', 'p10');
      const t = await text(pageZ, focal + ' .ww-stamp time');
      check('S5 a post stored at +05:30 is shown in the account zone', t === shownTime(orig.p10) && t === 'Oct 10, 2026, 9:07 PM PDT');
      return 'p10 published_at ' + moved.p10 + ', shown "' + t + '"';
    });
    await step(pageZ, 'Open Bookmarks.', 'The p01 bookmark, saved in UTC, shows its saved time in the account zone; every bookmark carries PDT or PST.', async () => {
      await click(pageZ, 'nav a:has-text("Bookmarks")');
      const saved = await text(pageZ, card('p01') + ' .ww-context[data-state=saved] > span:last-child');
      const all = await pageZ.locator('#records .ww-context[data-state=saved] time').allInnerTexts();
      const list = (await z.agent.call('wirewalk.bookmarks.list')).bookmarks;
      check('S5 a bookmark saved in UTC is shown in the account zone, and every saved time matches bookmarks.list', saved === 'Saved ' + shownTime(orig.p01) &&
        same(all, list.map(b => shownTime(b.saved_at))) && all.every(x => ZONE_TIME.test(x)));
      return list.length + ' bookmarks; p01 saved_at ' + moved.p01 + ', shown "' + saved + '"';
    });
    await step(pageZ, 'Search with From and To both set to 2026-10-10.', 'Whole days in Pacific Time: the results are what wirewalk.search returns from 00:00 to 23:59:59 PDT on that day.', async () => {
      await route(pageZ, '#/search/' + encodeURIComponent('since=2026-10-10&until=2026-10-10'));
      const list = await shown(pageZ);
      const expected = await z.agent.call('wirewalk.search', {since: '2026-10-10T00:00:00-07:00', until: '2026-10-10T23:59:59-07:00', limit: 20});
      check('S5 date filters are whole days in the account zone', list.length > 0 && same(list, ids(expected.posts)));
      return (await text(pageZ, '#records .collection-count')) + '; ' + (await text(pageZ, '.ww-filter-form .ww-fine'));
    });
    await pageZ.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await step(pageZ, 'Open Pine Hollow Neighbors\' post and click "Copy link to post".', 'The page shows no post ID; the link is copied and is post.get\'s link.', async () => {
      await route(pageZ, '#/post/p18', 'p18');
      const href = await pageZ.getAttribute(focal + ' [data-action=copy-link]', 'href');
      await pageZ.click(focal + ' [data-action=copy-link]'); await statusIs(pageZ, 'Link copied.');
      const copied = await pageZ.evaluate(() => navigator.clipboard.readText());
      check('S5 the post link is copied, not printed', href === zp18.link && copied === zp18.link && !(await text(pageZ, focal)).includes('p18'));
      return 'Link text "' + (await text(pageZ, focal + ' [data-action=copy-link]')) + '"; copied ' + copied.replace(/[^/]+$/, '…');
    });
    const FAR_ZONE = 'Pacific/Kiritimati'; // UTC+14, so a time taken from the browser would differ by a day
    await step(pageZ, 'Open Home and Tessa Lu\'s reply in a second browser whose zone is ' + FAR_ZONE + ' (UTC+14), beside the ' + TIMEZONE + ' one.', 'Both browsers show the same text, times included: the page never reads the browser\'s zone.', async () => {
      const far = await open(z, DESKTOP, {timezoneId: FAR_ZONE}), seen = {};
      for (const [what, hash, id] of [['Home', '#/feed'], ['the reply\'s page', '#/post/p10', 'p10']]) {
        for (const [zone, pg] of [[TIMEZONE, pageZ], [FAR_ZONE, far]]) {
          await route(pg, hash, id);
          seen[what + ' ' + zone] = await pg.evaluate(() => [document.querySelector('#records').innerText, document.querySelector('.ww-box dl').innerText,
            [...document.querySelectorAll('#records time')].map(t => t.title).join('|')].join('\n'));
        }
      }
      await navigate(far, () => far.context().close());
      await route(pageZ, '#/feed');
      check('S5 the page reads the same in a browser at UTC+14 as in one at UTC+5:30: Home and the post page, times and tooltips included',
        seen['Home ' + TIMEZONE] === seen['Home ' + FAR_ZONE] && seen['the reply\'s page ' + TIMEZONE] === seen['the reply\'s page ' + FAR_ZONE] && seen['Home ' + TIMEZONE].includes('Oct 10, 2026, 9:10 PM PDT'));
      return 'Home and the reply\'s page: identical text in ' + TIMEZONE + ' and ' + FAR_ZONE + ' (' + seen['Home ' + TIMEZONE].length + ' and ' + seen['the reply\'s page ' + TIMEZONE].length + ' characters)';
    });
    const LATER = '2026-10-11T00:10:00-07:00';
    await step(pageZ, 'Infra moves Wirewalk\'s clock forward three hours (env.advance_time, to Oct 11, 2026, 12:10 AM PDT). Nobody touches the page.', 'The open page follows by itself: Pine Hollow Neighbors\' post now reads "3h", with the same tooltip, and the feed is as of Oct 11, 2026, 12:10 AM PDT.', async () => {
      const n = await renders(pageZ), version = (await zInfra.call('env.snapshot')).version;
      const advanced = await zInfra.call('env.advance_time', {expected_version: version, virtual_now: LATER, request_id: 'browser-clock-3h'});
      await pageZ.waitForFunction(sel => document.querySelector(sel)?.textContent.trim() === '3h', card('p18') + ' .ww-time', {timeout: FOLLOW_MS}); await settled(pageZ);
      const asOf = await pageZ.$eval('.ww-box dl', d => d.innerText.match(/As of\s+(.*)/)[1].trim());
      check('S5 short times and the feed\'s clock follow Wirewalk\'s clock, not the browser\'s: after Infra advances it three hours the open page reads "3h" without a click',
        advanced.status === 'committed' && (await renders(pageZ)) > n && (await pageZ.getAttribute(card('p18') + ' .ww-time time', 'title')) === 'Oct 10, 2026, 9:10 PM PDT' &&
        asOf === 'Oct 11, 2026, 12:10 AM PDT' && (await text(pageZ, card('p10') + ' .ww-time')) === '3h');
      return 'env.advance_time to ' + LATER + ': ' + advanced.status + '; the page now reads "' + (await text(pageZ, card('p18') + ' .ww-time')) + '" for Pine Hollow Neighbors\' post (tooltip ' +
        (await pageZ.getAttribute(card('p18') + ' .ww-time time', 'title')) + '); As of ' + asOf;
    });

    // R1. Every route: a direct visit, a reload, Back and Forward return the same page and state, with no
    // console error or failed request (docs/gui-standard.md on main, part 4, "Check that every control works"). A fresh run.
    sequence('r1', 'Every route: direct visit, reload, Back and Forward', null,
      'A fresh run of the evaluation dataset (browser-wirewalk-routes). Each route is opened in a new tab of the signed-in browser by its address alone. What it shows (the route, the header, the posts in order, the post in focus, the bookmark toggles, the search filters and the feed facts) is compared after a reload, after leaving it for another page and stepping Back, and after Forward and Back again. Console errors and failed requests are recorded with the route they happened on.');
    const q = await host('browser-wirewalk-routes');
    check('R1 setup: a new run starts from the dataset alone; the bookmarks made in the other runs are not in it',
      same((await marks(q.agent)).sort(), data('seed.json').bookmarks.map(b => b.post_id).sort()) && !same((await marks(q.agent)).sort(), (await marks(a.agent)).sort()));
    const pageQ = await open(q);
    await pageQ.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const ROUTES = [['Home', '#/feed'], ['a post page opened from Home', '#/feed//p10'], ['a post page', '#/post/p05'], ['a profile', '#/account/tessa-lu'],
      ['search results', '#/search/' + encodeURIComponent('q=Quillfeather')], ['the Picture credits page', '#/credits'], ['a filtered search', '#/search/' + encodeURIComponent('author=tessa-lu&kind=reply')],
      ['the search page before a search', '#/search'], ['Bookmarks', '#/bookmarks']];
    const stateOf = page => page.evaluate(() => {
      const one = s => document.querySelector(s), form = one('.ww-filter-form');
      return {route: one('#app').dataset.rendered, header: one('.ww-head .section-title')?.textContent ?? one('.ww-head input')?.value ?? null,
        posts: [...document.querySelectorAll('#records [data-post-id]')].map(x => x.dataset.postId), focal: one('.ww-focal')?.dataset.postId || null,
        toggles: [...document.querySelectorAll('#records [aria-pressed]')].map(x => x.getAttribute('aria-pressed')).join(''),
        filters: form ? [...new FormData(form)].map(([k, v]) => k + '=' + v).join('&') : null, about: one('.ww-box dl')?.innerText.replace(/\s+/g, ' ') || null};
    });
    const unclean = (run, hash) => [...report.console, ...report.requests].filter(x => x.run === run && x.route === hash && !x.expected);
    for (const [what, hash] of ROUTES) {
      await step(pageQ, 'Open ' + what + ' (' + hash + ') in a new tab by its address alone; reload it; open another page from the navigation and step Back, then Forward and Back again.', 'The same page and state each time; no console error and no failed request.', async () => {
        const tab = await open(q, DESKTOP, {context: pageQ.context(), hash}), away = hash === '#/feed' ? '#/bookmarks' : '#/feed';
        const first = await stateOf(tab), broken = await pictures(tab);
        let sideNote = '';
        // The side column sticks to the top of the window, so it must fit the window or scroll within itself, with its
        // last link reachable (Home's panels are taller than a 900 px window).
        if (hash === '#/feed' || hash === '#/search/' + encodeURIComponent('q=Quillfeather')) {
          const side = await tab.evaluate(() => {
            const s = document.querySelector('.ww-side'), b = s.getBoundingClientRect();
            const links = () => [...s.querySelectorAll('a, button, input')].filter(n => n.getBoundingClientRect().height);
            const out = {height: Math.round(b.height), fits: b.height <= innerHeight, scrolls: getComputedStyle(s).overflowY !== 'visible' && s.scrollHeight > s.clientHeight + 1};
            s.scrollTop = s.scrollHeight;
            const last = links().pop().getBoundingClientRect();
            out.lastLinkBottom = Math.round(last.bottom); out.reachable = last.top >= 0 && last.bottom <= innerHeight;
            s.scrollTop = 0;
            return out;
          });
          check('R1 ' + what + ': the side column fits the window or scrolls within itself, and its last link can be brought into view', (side.fits || side.scrolls) && side.reachable);
          sideNote = '; side column ' + side.height + ' px' + (side.scrolls ? ', scrolls within itself' : '') + ', last link reachable at ' + side.lastLinkBottom + ' px';
        }
        const imgs = await tab.evaluate(() => [...document.images].map(i => ({src: i.getAttribute('src'), alt: i.alt})));
        await reload(tab); const reloaded = await stateOf(tab);
        await act(tab, () => tab.click('nav a[href="' + away + '"]')); const other = await stateOf(tab);
        await act(tab, () => navigate(tab, () => tab.goBack())); const back = await stateOf(tab);
        await act(tab, () => navigate(tab, () => tab.goForward())); const forward = await stateOf(tab);
        await act(tab, () => navigate(tab, () => tab.goBack())); const again = await stateOf(tab);
        await scan(tab, seq.id + '-' + (seq.steps.length + 1));
        await navigate(tab, () => tab.close());
        check('R1 ' + what + ': a direct visit, a reload, Back and Forward show the same page and state',
          first.route === hash && first.header !== null && [reloaded, back, again].every(x => same(x, first)) && same(forward, other) && other.route === away);
        check('R1 ' + what + ': no console error and no failed request', unclean(q.run, hash).length === 0);
        // Wherever X shows pictures (avatars, banners, link cards, post media) the page shows image files from
        // the package: the photographs in gui/public/img (JPEG; a person's avatar is drawn initials, not a file), and a post image's catalogued file from assets/.
        check('R1 ' + what + ': its pictures are image files from the package with alt text, and every one in view loaded',
          (hash === '#/search' || hash === '#/credits' || imgs.length > 0) && broken.length === 0 && imgs.every(i => /^\/(img\/(a|b|l)\/[^/]+\.jpg|[^/]+\.png)$/.test(i.src) && i.alt.trim()));
        return 'Route ' + first.route + ': ' + (first.header ? 'header "' + first.header + '"' : 'the header holds the empty search box') + ', ' + first.posts.length + ' posts' + (first.focal ? ' with one in focus' : '') + (first.filters ? ', filters "' + first.filters + '"' : '') +
          ', ' + imgs.length + ' pictures (' + new Set(imgs.map(i => i.src)).size + ' different files)' +
          '; the same after a direct visit, a reload, Back from ' + away + ', and Back after Forward; ' + unclean(q.run, hash).length + ' console errors or failed requests' + sideNote;
      }, {shot: false});
    }
    // An address that names no page never shows a page with nothing highlighted: Home is shown under its own
    // address, highlighted, with a note, and Back skips the stray address.
    await step(pageQ, 'Open addresses that name no Wirewalk page in a new tab: #/nonsense/x/p10, #/constructor and one that cannot be decoded (#/%E0). Then, on Bookmarks, change the address to #/elsewhere and step Back.',
      'Home each time, highlighted in the navigation, under the address #/feed, with the note "' + 'That address is not a Wirewalk page, so Home is shown.' + '"; Back returns to Bookmarks.', async () => {
      const NOTE = 'That address is not a Wirewalk page, so Home is shown.', STRAY = ['#/nonsense/x/p10', '#/constructor', '#/%E0'];
      const look = tab => tab.evaluate(() => ({hash: location.hash, current: [...document.querySelectorAll('nav [aria-current="page"]')].map(a => a.getAttribute('href')),
        status: document.querySelector('#status').textContent, noteSeen: (b => b.width > 1 && b.height > 1)(document.querySelector('#status').getBoundingClientRect())}));
      const homeTab = await open(q, DESKTOP, {context: pageQ.context(), hash: '#/feed'}), home = await stateOf(homeTab);
      await navigate(homeTab, () => homeTab.close());
      const seen = [];
      for (const hash of STRAY) {
        const tab = await open(q, DESKTOP, {context: pageQ.context(), hash});
        seen.push({hash, state: await stateOf(tab), look: await look(tab)});
        if (seen.length === 1) await scan(tab, seq.id + '-' + (seq.steps.length + 1));
        await navigate(tab, () => tab.close());
      }
      const tab = await open(q, DESKTOP, {context: pageQ.context(), hash: '#/bookmarks'});
      await act(tab, () => tab.evaluate(() => { location.hash = '#/elsewhere'; }));
      const typed = {hash: '#/elsewhere', state: await stateOf(tab), look: await look(tab)};
      await act(tab, () => navigate(tab, () => tab.goBack()));
      const backTo = await look(tab);
      await navigate(tab, () => tab.close());
      const homeLike = x => x.look.hash === '#/feed' && same(x.look.current, ['#/feed']) && x.look.status === NOTE && x.look.noteSeen && x.state.route === '#/feed' && same(x.state.posts, home.posts);
      check('R1 an address that names no page (' + STRAY.join(', ') + ', and #/elsewhere typed on Bookmarks) shows Home under #/feed, highlighted, with a visible note; Back from it returns to Bookmarks',
        [...seen, typed].every(homeLike) && backTo.hash === '#/bookmarks' && same(backTo.current, ['#/bookmarks']));
      check('R1 addresses that name no page: no console error and no failed request', [...STRAY, '#/elsewhere', '#/feed'].every(h => unclean(q.run, h).length === 0));
      return [...seen, typed].map(x => x.hash + ' showed ' + x.look.hash + ' (' + x.state.posts.length + ' posts, highlighted ' + (x.look.current.join(', ') || 'nothing') + ', note "' + x.look.status + '"' + (x.look.noteSeen ? ', visible' : ', NOT visible') + ')').join('; ') +
        '; Back from it returned to ' + backTo.hash + ' with ' + (backTo.current.join(', ') || 'nothing') + ' highlighted';
    }, {shot: false});

    // C1. Every visible control responds (docs/gui-standard.md on main, part 4).
    sequence('c1', 'Every visible control responds', null,
      'The same run as R1. On each route the test lists every visible link, button, disclosure, field and clickable post cell; a control it cannot classify fails the check. It then operates one control per distinct effect (every distinct link target, and each kind of button, disclosure and field) and checks the named result: the route and page it opens, a fresh read, the confirmation, the dialog, the pressed state, the scroll position or the copied link. It returns to the route after each, and removes the bookmark it adds through the page.');
    const controlsOf = page => page.evaluate(() => {
      // checkVisibility, not the box alone: a closed <details> still lays out its contents, unseen.
      const seen = n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && n.checkVisibility({visibilityProperty: true}); };
      return [...document.querySelectorAll('#app a[href], #app button, #app summary, #app input, #app select, #app textarea, #app [role=button], #app [tabindex]:not([tabindex="-1"]), #records article.ww-post')]
        .filter(seen).map(n => ({tag: n.tagName.toLowerCase(), href: n.getAttribute('href'), action: n.dataset.action || null, stat: n.dataset.stat || null, open: n.dataset.open || null,
          type: n.getAttribute('type'), name: n.getAttribute('name'), form: n.closest('form')?.className || null, target: n.getAttribute('target'), rel: n.getAttribute('rel')}));
    });
    function classify(c) {
      if (c.tag === 'article') return ['cell', 'a post cell'];
      if (c.tag === 'a' && c.action === 'copy-link') return ['copy-link', 'Copy link to post'];
      if (c.tag === 'button' && c.action === 'copy-card') return ['copy-card', 'a link card (copies its address)'];
      if (c.tag === 'button' && c.action === 'copy-profile-link') return ['copy-profile-link', 'the profile link (copies it)'];
      if (c.tag === 'a' && c.href?.startsWith('#/')) return ['link', 'link ' + c.href];
      // The Picture credits page's links leave the page: Commons source pages and licence pages, in a new tab.
      if (c.tag === 'a' && /^https:\/\/(commons\.wikimedia\.org|creativecommons\.org)\//.test(c.href || '')) return ['outside-link', 'outside link to ' + new URL(c.href).host];
      if (c.tag === 'button' && ['refresh', 'back', 'more', 'bookmark', 'unbookmark', 'all-posts', 'clear-filters'].includes(c.action)) return [c.action, c.action];
      if (c.tag === 'button' && c.stat) return ['count', 'count ' + c.stat];
      if (c.tag === 'button' && c.open) return ['open', 'open ' + c.open];
      if (c.tag === 'button' && c.type === 'submit' && c.form === 'ww-filter-form') return ['apply', 'Apply filters'];
      if (c.tag === 'summary') return ['summary', 'filters disclosure'];
      if (c.tag === 'input' && c.type === 'search') return ['search', 'search box (' + c.form + ')'];
      if (['input', 'select'].includes(c.tag) && c.form === 'ww-filter-form') return ['field', 'filter ' + c.name];
      return null;
    }
    const FIELD = {author: 'june-okoro', kind: 'quote', since: '2026-10-01', until: '2026-10-10'};
    const SECTION = {replies: '#records [aria-label=Replies]', quotes: '#records [aria-label="Quoted by"]', reposts: '#records [aria-label="Reposted by"]'};
    const searchArgs = page => new URLSearchParams(decodeURIComponent(routeOf(page).replace(/^#\/search\/?/, '')));
    // Operates one control and says whether the expected result followed.
    async function operate(page, hash, kind, c, fields) {
      const first = sel => page.locator(sel).first(), drawn = () => page.getAttribute('#app', 'data-rendered');
      const moved = async target => routeOf(page) === target && (await drawn()) === target;
      switch (kind) {
        case 'link': {
          const target = new URL(c.href, page.url()).hash;
          await act(page, () => first('#app a[href="' + c.href + '"]:visible').click());
          return target === hash ? (await drawn()) === hash : moved(target); // a link to the open page reads it again
        }
        case 'outside-link': { // checked, not followed: the test never leaves the Host for the internet
          const a = first('#app a[href^="https://' + new URL(c.href).host + '/"]:visible');
          const [target, rel, href] = await Promise.all([a.getAttribute('target'), a.getAttribute('rel'), a.getAttribute('href')]);
          return target === '_blank' && /\bnoopener\b/.test(rel || '') && /^https:\/\//.test(href) && routeOf(page) === hash;
        }
        case 'cell': {
          const cell = first('#records article.ww-post:has(.post-text):visible'), target = new URL(await cell.locator('.ww-time').getAttribute('href'), page.url()).hash;
          await act(page, () => cell.locator('.post-text').click());
          return moved(target);
        }
        case 'refresh': { await act(page, () => first('#app [data-action=refresh]').click()); return (await drawn()) === hash; }
        case 'back': { await act(page, () => first('#app [data-action=back]').click()); return routeOf(page) !== hash && (await drawn()) === routeOf(page); }
        case 'more': {
          const before = (await shown(page)).length;
          await act(page, () => first('#app [data-action=more]').click());
          const grew = (await shown(page)).length > before && (await text(page, '#status')).startsWith('Showing ');
          await reload(page); return grew;
        }
        case 'bookmark': {
          const button = first('#app [data-action=bookmark]:visible'), id = await button.evaluate(n => n.closest('[data-post-id]').dataset.postId), on = '[data-post-id="' + id + '"] [data-action=unbookmark]';
          await act(page, () => button.click()); await statusIs(page, 'Bookmarked');
          const added = (await marks(q.agent)).includes(id) && (await page.getAttribute(on, 'aria-pressed')) === 'true';
          await first(on).click(); await page.waitForSelector('dialog[open]');
          await act(page, () => page.click('dialog button[value=remove]')); await statusIs(page, 'Bookmark removed.');
          return added && !(await marks(q.agent)).includes(id); // ☆, then ★ and Remove in the dialog
        }
        case 'unbookmark': {
          const button = first('#app [data-action=unbookmark]:visible'), id = await button.evaluate(n => n.closest('[data-post-id]').dataset.postId);
          await button.click(); await page.waitForSelector('dialog[open]');
          await page.click('dialog button[value=cancel]'); await statusIs(page, 'Bookmark kept.');
          return (await marks(q.agent)).includes(id); // the dialog's Cancel
        }
        case 'count': {
          await page.evaluate(() => window.scrollTo(0, 0));
          await first('#app button[data-stat="' + c.stat + '"]').click();
          return page.$eval(SECTION[c.stat], n => Math.abs(n.getBoundingClientRect().top - document.querySelector('.ww-head').getBoundingClientRect().height) <= 2 ||
            Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1);
        }
        case 'open': { await act(page, () => first('#app [data-open="' + c.open + '"]').click()); return moved('#/post/' + encodeURIComponent(c.open)); }
        case 'all-posts': {
          const id = await page.getAttribute('[data-account-id]', 'data-account-id');
          await act(page, () => first('#app [data-action=all-posts]').click()); return moved('#/search/' + encodeURIComponent('author=' + id));
        }
        case 'clear-filters': {
          const words = searchArgs(page).get('q');
          await act(page, () => first('#app [data-action=clear-filters]').click()); return moved(words ? '#/search/' + encodeURIComponent('q=' + words) : '#/search');
        }
        case 'apply': {
          for (const name of fields) { if (name === 'kind') await page.selectOption('.ww-filter-form select[name=kind]', FIELD.kind); else await page.fill('.ww-filter-form input[name=' + name + ']', FIELD[name]); }
          await act(page, () => first('.ww-filter-form button[type=submit]').click());
          const got = searchArgs(page);
          return fields.every(name => got.get(name) === FIELD[name]); // the fields hold what was typed, and Apply carries it into the route
        }
        case 'summary': {
          const open = () => page.$eval('#records details.ww-filters', d => d.open), was = await open();
          await first('#records details.ww-filters > summary').click(); const flipped = await open();
          await first('#records details.ww-filters > summary').click();
          return flipped !== was && (await open()) === was;
        }
        case 'search': {
          const input = first((c.form.includes('side') ? '.ww-side' : '.ww-head') + ' [role=search] input');
          await input.fill('Fennick'); await act(page, () => input.press('Enter'));
          return routeOf(page).startsWith('#/search/') && searchArgs(page).get('q') === 'Fennick';
        }
        case 'copy-card': {
          const card = first('#app [data-action=copy-card]:visible'), address = await card.getAttribute('data-link'), before = routeOf(page);
          await card.click(); await statusIs(page, 'Link address copied.');
          return (await page.evaluate(() => navigator.clipboard.readText())) === address && routeOf(page) === before && (await text(page, '#status')).includes('not opened');
        }
        case 'copy-profile-link': {
          const id = await page.getAttribute('[data-account-id]', 'data-account-id'), {account} = await q.agent.call('wirewalk.account.get', {id});
          await first('#app [data-action=copy-profile-link]').click(); await statusIs(page, 'Profile link copied.');
          return (await page.evaluate(() => navigator.clipboard.readText())) === account.link;
        }
        case 'copy-link': {
          const link = first('#app [data-action=copy-link]'), href = await link.getAttribute('href');
          await link.click(); await statusIs(page, 'Link copied.');
          return (await page.evaluate(() => navigator.clipboard.readText())) === href;
        }
      }
      return false;
    }
    const SWEEP = ['#/feed', '#/feed//p10', '#/post/p05', '#/post/p09', '#/account/tessa-lu', '#/account/corvale-transit', '#/search/' + encodeURIComponent('q=Quillfeather'), '#/search/' + encodeURIComponent('author=tessa-lu&kind=reply'), '#/bookmarks', '#/credits'];
    report.control_sweep = [];
    for (const hash of SWEEP) {
      await step(pageQ, 'On ' + hash + ', operate every visible control.', 'Every visible control is a known kind, and each responds with its expected result.', async () => {
        await route(pageQ, hash);
        const all = await controlsOf(pageQ), distinct = new Map(), unknown = [], results = [];
        for (const c of all) { const k = classify(c); if (!k) unknown.push(c); else if (!distinct.has(k[1])) distinct.set(k[1], {kind: k[0], c}); }
        const fields = [...distinct.values()].filter(x => x.kind === 'field').map(x => x.c.name);
        for (const [key, {kind, c}] of distinct) {
          if (kind === 'field') continue; // filled, then carried into the route by Apply filters
          if (routeOf(pageQ) !== hash) await route(pageQ, hash);
          let ok = false, error;
          try { ok = await operate(pageQ, hash, kind, c, fields); } catch (e) { error = e.message.split('\n')[0]; }
          results.push({control: key, responded: !!ok, ...(error ? {error} : {})});
          if (kind === 'apply') for (const name of fields) results.push({control: 'filter ' + name, responded: !!ok});
        }
        if (routeOf(pageQ) !== hash) await route(pageQ, hash);
        report.control_sweep.push({route: hash, visible: all.length, unknown, operated: results});
        const kinds = {};
        for (const {kind} of distinct.values()) kinds[kind] = (kinds[kind] || 0) + 1;
        check('C1 ' + hash + ': every visible control is of a kind the test checks', unknown.length === 0);
        check('C1 ' + hash + ': every distinct control responded with its expected result', results.length > 0 && results.every(x => x.responded));
        return all.length + ' visible controls, ' + distinct.size + ' distinct (' + Object.entries(kinds).map(([k, n]) => n + ' ' + k).join(', ') + '); ' +
          results.filter(x => x.responded).length + ' of ' + results.length + ' operated responded as expected';
      }, {shot: false});
    }

    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, id, what] of [['#/feed', null, 'Home feed'], ['#/post/p10', 'p10', 'conversation of Tessa Lu\'s reply'], ['#/bookmarks', null, 'Bookmarks page']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'One column with the navigation bar at the bottom, readable without horizontal scrolling.', async () => {
        await route(phone, hash, id);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M ' + what + ' fits a 390 px screen', width <= PHONE.width);
        const bar = await phone.$eval('.ww-left', n => { const b = n.getBoundingClientRect(); return {position: getComputedStyle(n).position, bottom: Math.round(b.bottom), width: Math.round(b.width)}; });
        const side = await phone.$eval('.ww-side', n => getComputedStyle(n).display);
        check('M ' + what + ' uses one column with the navigation bar at the bottom', bar.position === 'fixed' && bar.bottom === PHONE.height && bar.width === PHONE.width && side === 'none');
        return 'Page width ' + width + ' px; navigation bar fixed at the bottom, ' + bar.width + ' px wide; right column hidden';
      });
    }

    // The photographs' authors and licences must be reachable at every width: the side column, which links to Picture
    // credits, is hidden at 1023 px and less, so the page has a footer link under the list.
    await step(phone, 'At 390×844, scroll to the end of Home.', 'The footer under the list shows "Picture credits", visible above the navigation bar; the side column, which also links there, is hidden.', async () => {
      await route(phone, '#/feed');
      const seen = await phone.evaluate(() => {
        const a = document.querySelector('.ww-foot a[href="#/credits"]');
        a.scrollIntoView({block: 'center'});
        const r = a.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {text: a.textContent, shown: a.checkVisibility() && r.width > 0 && r.height > 0 && (top === a || a.contains(top)),
          side: [...document.querySelectorAll('.ww-side a[href="#/credits"]')].some(x => x.checkVisibility())};
      });
      check('M Picture credits: at 390 px the footer link is visible and not covered, while the side column\'s link is hidden', seen.shown && seen.text === 'Picture credits' && !seen.side);
      return 'Footer link "' + seen.text + '" visible and not covered; side column link hidden';
    });
    await step(phone, 'Click "Picture credits" in the footer.', 'The Picture credits page: every photograph with its Commons page, author and licence.', async () => {
      await act(phone, () => phone.click('.ww-foot a[href="#/credits"]'));
      const credits = Object.keys(JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures).length;
      const listed = await phone.locator('#records .ww-credit').count();
      check('M Picture credits: the footer link opens the credits page, which lists every photograph', routeOf(phone) === '#/credits' && (await text(phone, '.ww-head .section-title')) === 'Picture credits' && listed === credits);
      return routeOf(phone) + ': "' + (await text(phone, '.ww-head .section-title')) + '", ' + listed + ' photographs listed, as credits.json holds';
    });

    // W5 and M2. Bookmark a post from its own page, open Bookmarks, reload: the post is listed once, and MCP returns it
    // once. The same click-through at the desktop width and at 390×844, each with its own post and its own tab.
    const POSTS = {p03: 'Green Line Service\'s post "Westbound Green Line trains are running about 5 minutes late…"', p02: 'Corvale Scanner\'s post "Quillfeather Hall show tonight: doors at 7 pm…"'};
    for (const [sid, id, viewport, size] of [['w5', 'p03', DESKTOP, '1360×900'], ['m2', 'p02', PHONE, '390×844']]) {
      sequence(sid, 'Post page to Bookmarks, then a reload (' + size + ')', sid === 'w5' ? {product: 'X', page: 'Bookmark a post from its page, then Bookmarks', url: 'https://x.com/i/bookmarks'} : null,
        'A new tab at ' + size + ' on run A. The post is one that no other sequence bookmarks, so "once" is a real count.');
      const tab = await open(a, viewport), S = sid.toUpperCase(), times = list => list.filter(x => x === id).length;
      await step(tab, 'At ' + size + ', open Home: ' + POSTS[id] + ' is not bookmarked.', 'The post on Home with ☆ on its action row.', async () => {
        check(S + ' the post starts without a bookmark', !(await marks(a.agent)).includes(id) && !!(await tab.$(card(id) + ' [data-action=bookmark]')));
        if (viewport === PHONE) {
          // X's phone layout: a slim bar on top, one full-width column of posts, the navigation bar at the bottom.
          const box = await tab.evaluate(() => { const b = s => { const r = document.querySelector(s).getBoundingClientRect(); return {top: Math.round(r.top), height: Math.round(r.height), width: Math.round(r.width), bottom: Math.round(r.bottom)}; };
            return {head: b('.ww-head'), you: b('.ww-head .ww-head-me'), mark: b('.ww-head .ww-head-mark'), title: b('.ww-head .section-title'), bar: b('.ww-left'), row: b('#records [data-post-id]')}; });
          check(S + ' Home at 390 px: a slim top bar (your account on the left, Wirewalk\'s mark) over the title row, as X\'s bar over its timeline tabs; full-width posts; the navigation bar at the bottom',
            box.head.top === 0 && box.you.bottom <= 53 && box.mark.bottom <= 53 && box.you.width > 0 && box.mark.width > 0 && box.title.top >= 53 && box.head.height <= 108 &&
            box.row.width === PHONE.width && box.bar.bottom === PHONE.height && box.bar.width === PHONE.width);
          return 'MCP: not bookmarked; ☆ offered; top bar 53 px over the title row (' + box.head.height + ' px in all), rows ' + box.row.width + ' px wide, navigation bar ' + box.bar.height + ' px at the bottom';
        }
        return 'MCP: not bookmarked; ☆ offered on ' + (await who(tab, id));
      });
      await step(tab, 'Click the post\'s time.', 'The post\'s page: the post in focus, "Not bookmarked" and a "Bookmark" button.', async () => {
        await click(tab, card(id) + ' .ww-time'); await selected(tab, id);
        check(S + ' the post page opens with "Bookmark" offered', (await text(tab, focal + ' [data-state=bookmark]')) === 'Not bookmarked' && !!(await tab.$(focal + ' [data-action=bookmark]')));
        return routeOf(tab) + ': "' + (await text(tab, focal + ' [data-state=bookmark]')) + '", ' + (await text(tab, focal + ' [data-action=bookmark]'));
      });
      await step(tab, 'Click "Bookmark" on the post page.', 'The confirmation; the post shows "Saved …" and "Bookmarked"; Wirewalk holds the bookmark once.', async () => {
        await write(tab, focal + ' [data-action=bookmark]', 'Bookmarked. It is on your Bookmarks page.');
        const now = await marks(a.agent);
        check(S + ' the bookmark is committed once, first', now[0] === id && times(now) === 1 && (await tab.getAttribute(focal + ' [data-action=unbookmark]', 'aria-pressed')) === 'true');
        return 'Status "' + (await text(tab, '#status')) + '"; ' + (await text(tab, focal + ' [data-state=bookmark]')) + '; MCP bookmarks.list: ' + id + ' first, once';
      });
      await step(tab, 'Open "Bookmarks" in the navigation.', 'Bookmarks lists the post first, once.', async () => {
        await click(tab, 'nav a:has-text("Bookmarks")');
        const list = await shown(tab);
        check(S + ' Bookmarks lists the post first, once', list[0] === id && times(list) === 1);
        if (viewport === PHONE) {
          const bar = await tab.evaluate(() => ({back: !!document.querySelector('.ww-head [data-action=back]'), title: document.querySelector('.ww-head .section-title')?.textContent, sub: document.querySelector('.ww-head .ww-sub')?.textContent || ''}));
          check(S + ' Bookmarks at 390 px: a back arrow, the title "Bookmarks" and its count in the top bar', bar.back && bar.title === 'Bookmarks' && /^\d[\d,]* posts/.test(bar.sub));
        }
        return (await text(tab, '.collection-count')) + '; first ' + (await who(tab, id)) + ', listed ' + times(list) + ' time';
      });
      await step(tab, 'Reload the browser tab.', 'Bookmarks again: the post first and listed once; the page equals wirewalk.bookmarks.list, which returns the post once.', async () => {
        await reload(tab);
        const list = await shown(tab), saved = await marks(a.agent);
        check(S + ' core interaction: after the reload the post is listed once, first, and the page equals bookmarks.list, which returns the same post once',
          routeOf(tab) === '#/bookmarks' && list[0] === id && times(list) === 1 && same(list, saved) && saved[0] === id && times(saved) === 1);
        return 'After the reload: ' + (await text(tab, '.collection-count')) + ', ' + id + ' first and listed ' + times(list) + ' time; MCP bookmarks.list returns ' + saved[0] + ' first, ' + times(saved) + ' time, and the same ' + saved.length + ' posts in the same order';
      });
      core(['action', 3, 'click Bookmark on the post page'], ['visible result', 3, 'the confirmation and "Saved …" on the post'],
        ['reload', 5, 'after a reload Bookmarks lists the post first, once'], ['MCP readback', 5, 'bookmarks.list returns the same post once, and equals the page']);
      await navigate(tab, () => tab.close());
    }

    // S6 (1360×900) and M3 (390×844). A navigation whose reads fail or are overtaken by a later click. The test answers the
    // page's reads itself.
    for (const [sid, viewport, size] of [['s6', DESKTOP, '1360×900'], ['m3', PHONE, '390×844']]) {
      sequence(sid, 'A failed or overtaken navigation' + (sid === 's6' ? '' : ' (' + size + ')'), null,
        'Every navigation reads the reader\'s bookmarks (the account row counts them), so when the test answers wirewalk.bookmarks.list with HTTP 500 every page fails. After each navigation the address, the highlighted navigation item, the header and the list must name the same place, whether its reads succeed, fail or are overtaken by a later click; a late answer for a place the reader has left, a success or a failure, must change nothing. Late failures carry their own message, so a late failure shown by mistake would be seen. The same steps run at 1360×900 (S6) and at 390×844 (M3), each in a new tab.');
      const nv = await open(a, viewport), S = sid.toUpperCase();
      const FAIL = 'Injected failure: Wirewalk could not read the bookmarks.', LATE = 'Injected late failure: the bookmarks read of a place the reader left.';
      const hold = ms => new Promise(done => setTimeout(done, ms));
      const http500 = (r, error) => r.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error})});
      // The test's answers: outage (every bookmarks.list fails, after `slow` ms), late (the next bookmarks.list is held 2.5 s,
      // then fails with LATE) and lateHome (Home's 20 posts are held 2 s). A held read records when it was asked and answered.
      const plan = {outage: false, slow: 0, late: null, lateHome: null}, heldRead = () => ({asked: false, answered: false});
      let failures = 0, failedBefore = 0;
      await nv.route('**/api/call', async r => {
        const {name, arguments: args = {}} = (() => { try { return r.request().postDataJSON() || {}; } catch { return {}; } })();
        if (name === 'wirewalk.bookmarks.list' && plan.late && !plan.late.asked) {
          const late = plan.late; late.asked = true; await hold(2500); await http500(r, LATE); late.answered = true; return;
        }
        if (name === 'wirewalk.bookmarks.list' && plan.outage) { plan.asked = true; if (plan.slow) await hold(plan.slow); await http500(r, FAIL); failures++; return; }
        if (name === 'wirewalk.feed.list' && args.limit === 20 && plan.lateHome && !plan.lateHome.asked) {
          const late = plan.lateHome; late.asked = true; await hold(2000); await r.continue(); late.answered = true; return;
        }
        return r.continue();
      });
      const failedLoad = /status of 500/, failedRequest = /^HTTP 500$/; // only this sequence's deliberate answers
      nv.expected.push(failedLoad); nv.expectedRequests.push(failedRequest);
      const until = async (cond, what) => { const t0 = Date.now(); while (!cond()) { if (Date.now() - t0 > ACTION_MS) throw Error(S + ': timed out waiting for ' + what); await nv.waitForTimeout(50); } };
      // After an action that ends in a failed read: the failure was answered and the page is no longer busy.
      const failsOnce = async action => { const n = failures; await action(); await until(() => failures > n, 'a failed read'); await settled(nv); };
      // What the page shows: the address, the highlighted navigation item, the header, the list, the status line.
      const place = () => nv.evaluate(() => ({
        hash: location.hash, nav: [...document.querySelectorAll('nav a[aria-current=page] .ww-nav-label')].map(n => n.textContent).join('|'),
        head: document.querySelector('.ww-head .section-title')?.textContent || (document.querySelector('.ww-head .ww-search') ? 'the search box' : ''),
        posts: document.querySelectorAll('#records [data-post-id]').length, loading: !!document.querySelector('#records .ww-loading'),
        trouble: [...document.querySelectorAll('[data-state=error] p')].map(n => n.textContent), inList: !!document.querySelector('#records > [data-state=error]'),
        status: document.querySelector('#status').textContent, error: document.querySelector('#status').dataset.error === 'true',
        recent: (n => !!n && !n.hidden && n.getClientRects().length > 0)(document.querySelector('.ww-side [data-panel=bookmarks]'))}));
      const say = s => s.hash + ': "' + s.nav + '" highlighted, header ' + s.head + ', ' + (s.loading ? 'Loading…' : s.trouble.length ? s.trouble.length + ' "Wirewalk did not answer" panel ("' + s.trouble.join('" / "') + '")' : s.posts + ' posts') + '; status "' + s.status + '"';
      // The place is consistent: hash, highlighted item and header name `where`; with `failed`, one panel (FAIL) in place of the list.
      const at = (s, hash, nav, head, failed) => s.hash === hash && s.nav === nav && s.head === head && !s.loading &&
        (failed ? s.posts === 0 && s.inList && same(s.trouble, [FAIL]) && s.status === FAIL : s.trouble.length === 0 && !s.error);
      let seen;
      await step(nv, 'Open Home in a new tab.', 'Home, highlighted, with its posts.', async () => {
        seen = await place();
        check(S + ' Home is shown with Home highlighted', at(seen, '#/feed', 'Home', 'Home', false) && seen.posts === 20);
        return say(seen);
      });
      await step(nv, 'Wirewalk cannot read the bookmarks: the test answers every wirewalk.bookmarks.list with HTTP 500. Click "Bookmarks".',
        'Bookmarks is highlighted and titled; "Wirewalk did not answer" with Retry in place of its list.', async () => {
        plan.outage = true;
        await failsOnce(() => nv.click('nav a:has-text("Bookmarks")'));
        seen = await place();
        check(S + ' a failed Bookmarks read shows Bookmarks, highlighted, with the failure in place of its list, and none of Home\'s side panels ("Recently bookmarked")',
          at(seen, '#/bookmarks', 'Bookmarks', 'Bookmarks', true) && !seen.recent);
        provoked('HTTP 500 on wirewalk.bookmarks.list (an outage)', 'the test answered every bookmarks read with HTTP 500', seen.status,
          'the page names the place it failed to show and offers Retry; steps 3 and 4 navigate during the outage, step 5 recovers');
        return say(seen);
      });
      await step(nv, 'The outage goes on. Click "Home".', 'Home is highlighted and titled, with its own failure in place of the list; nothing of Bookmarks stays.', async () => {
        await failsOnce(() => nv.click('nav a:has-text("Home")'));
        seen = await place();
        check(S + ' after a failed Bookmarks read, Home during the outage shows Home, highlighted, and one failure in place of its list (the navigation does not stay on Bookmarks)', at(seen, '#/feed', 'Home', 'Home', true));
        return say(seen);
      });
      await step(nv, 'Click the browser\'s Back button.', 'Bookmarks again, highlighted and titled, with its failure.', async () => {
        await failsOnce(() => navigate(nv, () => nv.goBack()));
        seen = await place();
        check(S + ' Back during the outage shows Bookmarks, highlighted, with one failure in place of its list', at(seen, '#/bookmarks', 'Bookmarks', 'Bookmarks', true));
        return say(seen);
      }, {shot: false});
      await step(nv, 'Wirewalk answers again. Click "Home".', 'Home with its posts, no failure.', async () => {
        plan.outage = false;
        await click(nv, 'nav a:has-text("Home")');
        seen = await place();
        check(S + ' once Wirewalk answers, Home is drawn', at(seen, '#/feed', 'Home', 'Home', false) && seen.posts === 20);
        return say(seen);
      }, {shot: false});
      await step(nv, 'Click "Bookmarks": the test holds its read and fails it after 2.5 s. Before that, click "Home": the outage begins, and the test holds Home\'s bookmarks read for 0.8 s before failing it.',
        'While Home reads, Home is already highlighted and titled, with a loading note: the navigation follows the click at once.', async () => {
        plan.late = heldRead();
        await nv.click('nav a:has-text("Bookmarks")');
        await until(() => plan.late.asked, 'the Bookmarks read');
        Object.assign(plan, {outage: true, slow: 800, asked: false}); failedBefore = failures;
        await nv.click('nav a:has-text("Home")');
        await until(() => plan.asked, 'Home\'s read');
        seen = await place();
        check(S + ' while Home reads after a pending Bookmarks, Home is highlighted and titled with a loading note', seen.hash === '#/feed' && seen.nav === 'Home' && seen.head === 'Home' && seen.loading && !plan.late.answered);
        return say(seen);
      });
      await step(nv, 'Wait until Home\'s read fails and, later, the Bookmarks read fails too.', 'Home, highlighted, with its own failure; the late Bookmarks failure changes nothing.', async () => {
        await until(() => failures > failedBefore && plan.late.answered, 'both failures'); await settled(nv); await nv.waitForTimeout(300);
        seen = await place();
        check(S + ' a pending Bookmarks read overtaken by Home: Home, highlighted, shows its own failure, and the late Bookmarks failure neither shows nor moves the navigation',
          at(seen, '#/feed', 'Home', 'Home', true) && !seen.trouble.includes(LATE) && seen.status !== LATE);
        provoked('HTTP 500 on a late wirewalk.bookmarks.list for a place the reader had left', 'the test held a Bookmarks read and failed it after the reader clicked Home', seen.status,
          'the late failure is dropped: the page stays on Home with Home\'s own failure; the next step clicks Retry');
        return say(seen);
      });
      await step(nv, 'Wirewalk answers again. Click "Retry".', 'Home with its posts.', async () => {
        Object.assign(plan, {outage: false, slow: 0});
        await click(nv, '#records [data-action=retry]');
        seen = await place();
        check(S + ' Retry draws Home', at(seen, '#/feed', 'Home', 'Home', false) && seen.posts === 20);
        return say(seen);
      }, {shot: false});
      await step(nv, 'Click "Bookmarks": the test holds its read and fails it after 2.5 s. Meanwhile click "Search", which Wirewalk answers; wait for the late failure.',
        'Search, highlighted, with its search box; the late Bookmarks failure changes nothing: no message, no panel.', async () => {
        plan.late = heldRead();
        await nv.click('nav a:has-text("Bookmarks")');
        await until(() => plan.late.asked, 'the Bookmarks read');
        await click(nv, 'nav a:has-text("Search")');
        await until(() => plan.late.answered, 'the late failure'); await nv.waitForTimeout(300);
        seen = await place();
        check(S + ' a late Bookmarks failure overtaken by a Search that succeeds shows nothing: Search stays, highlighted, with no failure', at(seen, '#/search', 'Search', 'the search box', false));
        return say(seen);
      });
      await step(nv, 'Open "Bookmarks". Click "Home": the test holds Home\'s 20 posts for 2 s. Meanwhile the outage begins and the reader clicks "Search".',
        'Search, highlighted, with its own failure in place of its list.', async () => {
        plan.late = null;
        await click(nv, 'nav a:has-text("Bookmarks")');
        plan.lateHome = heldRead();
        await nv.click('nav a:has-text("Home")');
        await until(() => plan.lateHome.asked, 'Home\'s posts');
        plan.outage = true;
        await failsOnce(() => nv.click('nav a:has-text("Search")'));
        seen = await place();
        check(S + ' Search clicked while Home\'s posts are late shows Search, highlighted, with its own failure', at(seen, '#/search', 'Search', 'the search box', true) && !plan.lateHome.answered);
        return say(seen);
      });
      await step(nv, 'Wait for Home\'s late posts.', 'Nothing changes: Search stays, highlighted, with its failure; Home\'s posts are not drawn.', async () => {
        await until(() => plan.lateHome.answered, 'Home\'s late posts'); await nv.waitForTimeout(500);
        seen = await place();
        check(S + ' Home\'s late posts, answered after the reader moved to Search, neither draw Home nor move the navigation', at(seen, '#/search', 'Search', 'the search box', true));
        return say(seen);
      });
      await step(nv, 'Wirewalk answers again. Click "Home".', 'Home with its posts.', async () => {
        Object.assign(plan, {outage: false, lateHome: null});
        await click(nv, 'nav a:has-text("Home")');
        seen = await place();
        check(S + ' after the late reads, Home is drawn normally', at(seen, '#/feed', 'Home', 'Home', false) && seen.posts === 20);
        return say(seen);
      }, {shot: false});
      await nv.unroute('**/api/call');
      await navigate(nv, () => nv.close());
    }

    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone: no UTC, no Z-suffixed or raw ISO time, PST or PDT on every time', scanned.states >= 30 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows an internal ID (' + scanned.ids_watched + ' post, image, account and person IDs watched) in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
    check('No page state shows an empty value ("null", "undefined", "NaN" or "[object Object]") in text, labels, placeholders, tooltips, alt text, options, inputs, or its ' + scanned.targets_seen + ' link targets and picture sources', scanned.states >= 30 && scanned.targets_seen > 0 && hits(['empty-value']).length === 0);
    await classifyBusy();
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    check('No failed request (' + report.requests.length + ' recorded with their bodies, each caused on purpose, cut off by the test\'s own reload, or a busy answer whose identical call the page asked again with success)', report.requests.every(x => x.expected));
    const deliberate = report.requests.filter(x => x.expected === 'caused on purpose by this step');
    check('Each failure a step provoked (' + report.expected_failures.length + ') is recorded with the message shown and the recovery, and covers every deliberate failed request',
      report.expected_failures.length >= 4 && report.expected_failures.every(x => x.message && x.recovery) &&
      deliberate.every(x => report.expected_failures.some(f => f.failure.includes(x.failure.replace(/^HTTP /, 'HTTP ')))));
    recording = false;
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
  } finally {
    recording = false;
    report.finished_at = new Date().toISOString();
    for (const c of clients) await c.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();
