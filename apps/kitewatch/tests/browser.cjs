#!/usr/bin/env node
'use strict';
// Browser acceptance for Kitewatch's business page on the public Web Host, with the evaluation dataset. Drives the
// real controls in Chromium and checks each outcome through a separate Agent MCP client on the same run. The example
// events (a deleted video, a retitled video, Tali's tablet, a channel's reply, a premiere; all on the pseudonymous channel but Tali's) are applied through a
// separate Infra MCP client, the independent update path; the page itself never calls Infra. Writes an ordered,
// annotated sequence per workflow, screenshots and report.json, into the package's evidence folder (apps/kitewatch/evidence/)
// unless --out names another. The report names the code hash (tests/code-hash.cjs: the package without evidence/) and the
// commit of the code it ran, never the full package hash, which changes when the report is added.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root, then
// `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/kitewatch/tests/browser.cjs [--out DIR] [--port FIRST] [--chrome] [--only r1|r2|r3]
// --only runs one sequence alone, and writes into a temporary folder unless --out names one: r1 (rows at every width), r2 (a
// shorter auto-delete period asks first) or r3 (the boxes above Tali's history).
// --port gives the first loopback port; each run's Host takes the next one (default: any free port).
// --chrome runs in installed Google Chrome (channel 'chrome', which reviewers use) instead of Playwright's Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startKitewatch} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {codeDigest} = require('./code-hash.cjs');
const outIndex = process.argv.indexOf('--out');
const onlyIndex = process.argv.indexOf('--only'), only = onlyIndex > 0 ? process.argv[onlyIndex + 1] || 'none' : null;
if (only && !['r1', 'r2', 'r3'].includes(only)) { console.error('--only takes one of r1, r2, r3'); process.exit(1); }
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : only ? fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'kitewatch-only-')) : path.join(pkg, 'evidence'));
const portIndex = process.argv.indexOf('--port');
let nextPort = portIndex > 0 ? Number(process.argv[portIndex + 1]) : 0;
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
// The run's events on the evaluation dataset (the fixture's five event IDs, on real records).
const EVENTS = (x => x.events || x)(JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/events.json'), 'utf8')));
const event = id => EVENTS.find(e => e.event_id === id);
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
// The proposal's example requests are set at the fixture clock, Wednesday 25 November 2026, 09:00 Pacific.
const EXAMPLE_CLOCK = '2026-11-25T09:00:00-08:00';
const K = name => 'kitewatch.' + name;
// The example requests on the real catalogue (tests/consistency.cjs, EVAL): this week's three Watch Later videos, the
// deleted one, the main channel and the nephew's channels.
const {EVAL: SCENE} = require('./consistency.cjs');
const CARD = SCENE.week[0], SLAB = SCENE.week[1], TOOLS = SCENE.week[2], BURNISH = EVENTS.find(e => e.operation === 'video.delete').payload.video_id;
const PREMIERE = EVENTS.find(e => e.operation === 'video.publish').payload;
const TRESTLE = 'vid-c202249688';   // a third video for the new playlist (Goddard, Artemis II - Earthrise)
const WATCH_LATER = 'pl-ines-watch-later', SHOP = SCENE.notes, TALI = 'sup-tali';
// The school's list, by the labels the page's channel menu shows (a channel that shares its name shows its handle), and the
// names supervision.get returns.
// Kennedy Space Center is also blocked (since March). A channel is approved or blocked, never both, so the page does not
// offer it under "Approve channel": the other four are approved, and Kennedy stays blocked.
const SCHOOL = ['Luanti Videos (@luanti_videos)', 'Kennedy Space Center', 'Wikimedia Foundation', 'Kate Making Waves', 'Goddard Space Flight Center'];
const SCHOOL_OPEN = SCHOOL.filter(n => n !== 'Kennedy Space Center');
const SCHOOL_NAMES = SCHOOL_OPEN.map(n => n.replace(/ \(@.*\)$/, ''));
// The YouTube page each sequence follows (proposal "Web page plan"); the captures are taken separately.
const REF = {
  home: {product: 'YouTube', page: 'Home: the video grid, each video\'s ⋮ menu with Not interested and Don\'t recommend channel'},
  watch: {product: 'YouTube', page: 'Watch page: title, channel and Save under the player; description with chapters; the transcript panel; comments'},
  channel: {product: 'YouTube', page: 'A channel\'s page: name, handle, Subscribe and the notification bell; its videos'},
  search: {product: 'YouTube', page: 'Search results: channels, then videos'},
  subscriptions: {product: 'YouTube', page: 'Manage subscriptions: each channel with its notification level and Unsubscribe; notifications'},
  history: {product: 'YouTube', page: 'Watch history: rows by day, Remove, Pause watch history, auto-delete and delete by date'},
  playlists: {product: 'YouTube', page: 'Playlists, Watch Later and a playlist page; the Save to playlist dialog'},
  supervision: {product: 'YouTube', page: 'Settings for a supervised account: content setting, blocked channels and the child\'s history'},
  comments: {product: 'YouTube', page: 'Comments under a watch page: the comment box, replies and Delete'}
};
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// The account read names its IANA zone; the page shows every time there, formatted as below. The browser runs in
// another zone.
const ACCOUNT_ZONE = data('seed.json').account.time_zone;
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const shownTime = iso => { const p = Object.fromEntries(zoned.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName; };
const ZONE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) (PST|PDT)$/;
const AGE_TEXT = /^(Just now|\d+ (minute|hour|day|week|month|year)s? ago)$/;
// The page's ages, computed here from the run clock the same way (YouTube's units).
const AGE_UNITS = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
const ageOf = (iso, now) => { const s = Math.floor((Date.parse(now) - Date.parse(iso)) / 1000); for (const [n, u] of AGE_UNITS) if (s >= n) { const k = Math.floor(s / n); return k + ' ' + u + (k === 1 ? '' : 's') + ' ago'; } return 'Just now'; };
// Kitewatch's IDs start with their record kind (as in the seed and the IDs Kitewatch creates); none may appear in the
// page's text, labels, placeholders, options or inputs.
// A real title or description may carry its own clock time as its source published it ("… 12/7/2025, 3:54:32 PM"): that
// is the source's text, not a time Kitewatch shows, so the zone rule below skips text that holds one of these.
const CLOCK_IN_TEXT = /\b\d{1,2}:\d{2}(?::\d{2})?\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)/;
const SOURCE_TIMES = [...new Set(['data/evaluation/seed.json', 'data/evaluation/joss/seed.json'].flatMap(f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).videos)
  .flatMap(v => [v.title, v.description || '']).filter(t => CLOCK_IN_TEXT.test(t)))];
// Words of Core and the Web Host that must never show on the page: Core's handler failure and error codes, the Host's MCP and
// tool-discovery errors, its lock and token refusals, and the raw fallback the page once had.
// Every control that can start a write, wherever it sits: page buttons and menu openers and items ([data-write]), dialog
// and panel controls, and the fields of write forms. Search fields (navigation and reads) are not among them.
const ALL_WRITE = '#app [data-write], dialog [data-write], #app .menu-btn, #app textarea, #app select, #app input:not([type=search]):not([type=hidden]), dialog input:not([type=hidden]), dialog select, dialog textarea';
const HOST_WORDS = /App handler failed|internal_error|MCP request|Arguments do not match|Tool discovery failed|Business operation not permitted|Invalid request token|App is locked|Access link required|Request failed|RangeError/g;
// Wording about the test's own setting, which no viewer sees on YouTube: a run, a reset run, the Host's printed link.
const ENV_WORDS = /\bthis run\b|\bthe run\b|\brun was reset\b|\bHost printed\b|\baccess link\b/gi;
const ID_PATTERN = /(?<![A-Za-z0-9-])((?:kitewatch|person|ch|vid|row|sub|ntc|fb|pl|sup|cm|dev|web)-[a-z0-9]+(?:-[a-z0-9]+)*)(?![A-Za-z0-9-])/;

(async () => {
  fs.mkdirSync(out, {recursive: true});
  // Step screenshots of an earlier run (e1-01.jpg, s2-16.jpg, …) are replaced; the evidence folder's other files stay.
  for (const f of fs.readdirSync(out)) if (/\.png$/.test(f) || /^[a-z]{1,2}\d?-\d\d\.jpg$/.test(f)) fs.rmSync(path.join(out, f));
  const CHROME = process.argv.includes('--chrome');
  const browser = await chromium.launch(CHROME ? {headless: true, channel: 'chrome'} : {headless: true});
  const report = {
    schema: 'kitewatch.browser-acceptance.v1', app_id: 'kitewatch', code_sha256: codeDigest(fs.realpathSync(pkg)),
    // The code commit and a clean tree are of the package outside evidence/, where this report is written.
    code_commit: git(['log', '-1', '--format=%H', '--', '.', ':(exclude)evidence']), code_tree_clean: git(['status', '--porcelain', '--', '.', ':(exclude)evidence']) === '',
    runtime_version: require(path.join(runtime, 'package.json')).version, host: 'runtime/web/server.cjs (unmodified)',
    node: process.version, playwright: require('playwright/package.json').version, browser: (CHROME ? 'Google Chrome ' : 'Chromium ') + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time, example_clock: EXAMPLE_CLOCK,
    accounts: {ines: data('seed.json').account_id, joss: data('joss/seed.json').account_id}, started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], requests: [], expected_failures: [], limits: [], controls: {routes: 0, visible: 0, kinds: 0, clicked: [], dead: [], disabled_without_reason: [], look_alikes: []}, account_time_zone: ACCOUNT_ZONE, visible_scan: {states: 0, times_seen: 0, hits: []}, pictures_on_screen: {steps: 0, pictures: 0, skipped: 0, not_loaded: []}, passed: false
  };
  const hosts = [], clients = [], pages = [], requestStarts = new WeakMap();
  const retryable = [];  // 400s whose body is Core's lock or the Host's timeout (lesson 15)
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  // A failure the test provokes on purpose (a refused or interrupted request): what was provoked, the message the page
  // showed, and how the person recovers. Only unhandled errors and unexpected failed requests are defects.
  const provoked = (sequence, failure, shown, recovery) => report.expected_failures.push({sequence, failure, shown, recovery});
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and text input values
  // must hold no UTC, Z-suffixed or raw ISO time and no Kitewatch ID; every shown <time> must be in the account zone's
  // format, and no clock time on the page may lack PST or PDT.
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      const texts = [document.body.innerText];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(n.getAttribute(a));
      for (const n of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea')) texts.push(n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent);
      const pageText = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) if (n.parentElement && shown(n.parentElement)) pageText.push(n.data);
      return {texts, page: pageText, times: [...document.querySelectorAll('time:not([data-age])')].filter(shown).map(t => t.textContent.trim()).filter(t => /\d:\d\d/.test(t)),
        ages: [...document.querySelectorAll('time[data-age]')].filter(shown).map(t => [t.textContent.trim(), t.title])};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
    for (const t of seen.page) if (!SOURCE_TIMES.some(x => x.includes(t.trim()) || t.includes(x))) for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)/g)) hit('time-without-zone', m[0] + ' in "' + t.trim().slice(0, 80) + '"');
    // A value that never reached the page shows as a word of code ("null", "undefined", "NaN", "[object Object]").
    for (const t of seen.page) for (const m of t.matchAll(/\b(?:null|undefined|NaN)\b|\[object Object\]/g)) hit('placeholder', m[0] + ' in "' + t.trim().slice(0, 80) + '"');
    // Core's and the Host's own words never reach the page, even for extreme values: only Kitewatch's calm messages.
    for (const t of seen.texts) for (const m of t.matchAll(HOST_WORDS)) hit('host-words', m[0] + ' in "' + t.trim().slice(0, 80) + '"');
    // Nor any wording about the test's own setting, in a banner, a toast or anywhere else on the page.
    for (const t of seen.texts) for (const m of t.matchAll(ENV_WORDS)) hit('environment-words', m[0] + ' in "' + t.trim().slice(Math.max(0, m.index - 40), m.index + 40) + '"');
    for (const t of seen.times) if (!ZONE_TIME.test(t)) hit('time-format', t);
    // An age ("3 days ago") carries the full time in the account zone as its tooltip.
    for (const [t, title] of seen.ages) if (!AGE_TEXT.test(t) || !ZONE_TIME.test(title)) hit('age-format', t + ' / ' + title);
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length; report.visible_scan.ages_seen = (report.visible_scan.ages_seen || 0) + seen.ages.length;
  }
  // Every picture on screen at a step's end has loaded (complete, with a natural width): a picture whose load was cancelled
  // is loaded again by the page, or it shows here. A page whose Host is stopped on purpose (S7's restart) is not checked.
  // (The filter is written out in both calls: the page's Content-Security-Policy allows no code built from a string.)
  async function picturesLoaded(page, where) {
    if (page.expected.some(x => x.test('net::ERR_CONNECTION_REFUSED'))) { report.pictures_on_screen.skipped++; return; }
    await page.waitForFunction(() => [...document.images].filter(i => { const r = i.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && getComputedStyle(i).visibility !== 'hidden'; })
      .every(i => i.complete && i.naturalWidth > 0), null, {timeout: 10000}).catch(() => {});
    const got = await page.evaluate(() => [...document.images].filter(i => { const r = i.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && getComputedStyle(i).visibility !== 'hidden'; })
      .map(i => ({src: new URL(i.currentSrc || i.src).pathname, loaded: i.complete && i.naturalWidth > 0})));
    report.pictures_on_screen.steps++; report.pictures_on_screen.pictures += got.length;
    for (const x of got) if (!x.loaded) report.pictures_on_screen.not_loaded.push({where, src: x.src});
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    await scan(page, seq.id + '-' + n);
    await picturesLoaded(page, seq.id + '-' + n);
    if (shot) await page.screenshot({path: path.join(out, file)});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  async function host(run, opts = {}) {
    const h = await startKitewatch({run, port: nextPort ? nextPort++ : 0, ...opts});
    hosts.push(h);
    const agent = new Client('kitewatch', 'agent', run, h.stateDir, 'kitewatch-browser-independent-agent', {registry: h.registry});
    const infra = new Client('kitewatch', 'infra', run, h.stateDir, 'kitewatch-browser-infra', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    // The test's own MCP calls retry Core's "App is locked; retry later", and a call a busy machine did not answer in time (a
    // write with its same request ID, so it is made once), with a short backoff, five times at most.
    for (const c of [agent, infra]) {
      const call = c.call.bind(c);
      c.call = async (...a) => { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) {
        if (!/App is locked|MCP request timed out/i.test(e.message) || i >= 5) throw e; report.test_lock_retries = (report.test_lock_retries || 0) + 1; await new Promise(r => setTimeout(r, 200 * 2 ** i)); } } };
    }
    report.runs[run] = {account: opts.account || 'ines', profile: opts.profile || 'sandbox', clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    const version = async () => (await agent.call(K('account.get'))).version;
    let n = 0;
    return {...h, agent, infra, version, read: (name, args = {}) => agent.call(K(name), args),
      apply: async e => {
        const r = await infra.call('env.apply_event', {expected_version: await version(), event: e});
        if (!['ok', 'committed', 'ready'].includes(r.status)) throw Error('Infra could not apply ' + e.event_id + ': ' + r.status + ' ' + (r.message || ''));
        return r;
      },
      write: async (name, args) => agent.call(K(name), {...args, expected_version: await version(), request_id: run + '-agent-' + (++n)})};
  }
  async function open(h, viewport = DESKTOP, timezoneId = TIMEZONE) {
    const context = await browser.newContext({viewport, timezoneId});
    // The times of the page's renders (#app[data-renders] going up), sent to the test as they happen, so that a cancelled
    // picture can say whether the page drew itself again while its load was out. Playwright's init script and binding are
    // the test's, not page code, and change nothing the page does.
    await context.exposeBinding('__kwRendered', ({page: p}) => { (p.renderTimes ||= []).push(Date.now()); });
    await context.addInitScript(() => { new MutationObserver(l => { for (const m of l) if (m.attributeName === 'data-renders') try { window.__kwRendered?.()?.catch?.(() => {}); } catch {} })
      .observe(document, {attributes: true, subtree: true, attributeFilter: ['data-renders']}); });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.expected = [];
    pages.push(page);
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({run: h.run, page: page.kwId, type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => report.console.push({run: h.run, page: page.kwId, type: 'pageerror', text: e.message, expected: false}));
    // Failed requests: an HTTP error or a network failure. A picture whose load is cancelled because the page re-rendered
    // (net::ERR_ABORTED) is not a failure; S2's dropped response and the read-only run's refused write are expected there.
    // A 400 is never expected by pattern: only a Core lock or Host timeout answer whose same call the page asked again
    // with success counts (classified at the end, lesson 15). The same holds for the Host's 403 "Business operation not
    // permitted" for a tool the page discovered: under Core's lock the Host's own tools/list fails and it refuses the call
    // without running it (runtime/web/server.cjs). Other failures are expected only where a sequence provokes them.
    page.kwId = pages.length; page.calls = [];
    page.on('response', async r => {
      const t = Date.now(), path = new URL(r.url()).pathname;
      const sent = (() => { try { return r.request().postDataJSON(); } catch { return null; } })(),
        sig = sent?.name ? sent.name + ' ' + JSON.stringify(sent.arguments || {}) : path === '/api/tools' ? 'GET /api/tools' : null;
      // The tools the page discovered (its last /api/tools answer): only for those is the Host's lock 403 retried.
      if (path === '/api/tools' && r.status() < 400) { page.calls.push({sig, t}); page.tools = new Set(((await r.json().catch(() => null))?.tools || []).map(x => x.name)); return; }
      if (r.status() < 400) { if (sig) page.calls.push({sig, t}); return; }
      const why = await r.json().then(x => x.error).catch(() => null);
      // The Host's 400 to GET /api/tools when its own tools/list fails under Core's lock is retried by the page as well.
      const kind = path === '/api/tools' ? (r.status() === 400 && /Tool discovery failed|timed out|App is locked/i.test(why || '') ? 'tools-400' : null)
        : path !== '/api/call' ? null : r.status() === 400 ? (/App is locked/i.test(why || '') ? 'lock' : /MCP request timed out/i.test(why || '') ? 'timeout' : null)
        : r.status() === 403 && why === 'Business operation not permitted' && page.tools?.has(sent?.name) ? 'lock-403' : null;
      const entry = {run: h.run, route: new URL(page.url()).hash, status: r.status(), path, tool: sent?.name || null, arguments: sent?.arguments || null, error: why, kind,
        expected: r.status() === 400 || kind ? false : page.expected.some(x => x.test('status of ' + r.status() + ' (' + r.statusText() + ')'))};
      report.requests.push(entry);
      if (kind) retryable.push({entry, page, sig, t});
    });
    // The page's navigations (Playwright's framenavigated: a goto, a reload, and every address change inside the page, each
    // made by the test or by the page answering the test's action). An aborted request (net::ERR_ABORTED) is expected
    // only inside the window one of them opens (NAV_WINDOW_MS, classified at the end); any other abort is a failure.
    page.navs = []; page.renderTimes ||= [];
    page.on('framenavigated', f => { if (f === page.mainFrame()) page.navs.push(Date.now()); });
    // When each request started (Playwright gives a cancelled request no start time of its own).
    page.on('request', r => requestStarts.set(r, Date.now()));
    page.on('requestfailed', r => { const error = r.failure()?.errorText || ''; report.requests.push({run: h.run, page: page.kwId, t: Date.now(), started: requestStarts.get(r) ?? null,
      route: new URL(page.url()).hash, type: r.resourceType(), error, path: new URL(r.url()).pathname, expected: error !== 'net::ERR_ABORTED' && page.expected.some(x => x.test(error))}); });
    await page.goto(h.accessUrl);
    await after(page, 0);
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up and the
  // page is no longer busy. A refused write does not re-render: the message carries Kitewatch's code.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  // Messages show in a toast at the bottom left: a confirmation hides after 4 s, an error stays until dismissed.
  // `shown` waits (up to 40 s) until the toast is on screen with the words and returns what it says at that moment, or
  // '' if it never shows; `message` notes a step's last message, and whether it is still on screen.
  const shown = (page, t = '') => page.waitForFunction(t => { const m = document.querySelector('#toast-text')?.textContent.trim() || '';
    return document.querySelector('#toast')?.checkVisibility() && m.includes(t) && m; }, t, {timeout: 40000}).then(h => h.jsonValue(), () => '');
  const message = page => page.evaluate(() => { const m = document.querySelector('#toast-text').textContent.trim();
    return !m ? 'No message' : (document.querySelector('#toast').hidden ? 'Last message (now hidden) "' : 'Message "') + m + '"'; });
  const refused = async (page, code) => { await page.locator('#toast[data-code="' + code + '"]').waitFor({state: 'visible'}); await settled(page); };
  async function route(page, hash) { await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash)); }
  const click = (page, selector) => act(page, () => page.click(selector));
  // A full page load of the current address, and a direct visit to a route from outside the page.
  const reload = async page => { await page.reload(); await after(page, 0); };
  const visit = async (page, h, hash) => { await page.goto('about:blank'); await page.goto(h.url + '/' + hash); await after(page, 0); };
  // What identifies a page state: the route, the view, its heading, the records listed, the position and the pressed chips.
  const fingerprint = page => page.evaluate(() => ({route: location.hash, view: document.querySelector('#app').dataset.view, title: document.querySelector('main h2')?.textContent.trim() || '',
    records: ['[data-video]', '[data-row]', '[data-child-row]', '[data-notice]', '[data-subscription]', '[data-playlist]', '[data-item]', '[data-feedback]', '[data-comment]', '.chapters li', '[data-segment]']
      .map(x => document.querySelectorAll('main ' + x).length).join(','), at: document.querySelector('[data-time]')?.textContent || null,
    pressed: [...document.querySelectorAll('main [aria-pressed=true]')].map(b => b.textContent).join('|'), guide: document.querySelector('.kw-nav [aria-current=page]')?.dataset.nav || null}));
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  // A guide link, opening the guide first with the menu button when the page hides it (watch pages do).
  const nav = async (page, name) => {
    const target = '.kw-nav a:has-text("' + name + '")';
    if (!(await page.locator(target).isVisible())) await page.click('[data-action=guide]');
    await click(page, target);
  };
  const confirm = page => act(page, () => page.click('dialog [data-action=dialog-ok]'));
  const cancel = async page => { await page.click('dialog [data-action=dialog-cancel]'); await page.waitForFunction(() => !document.querySelector('dialog').open); };
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const attrs = (page, sel, attr) => page.locator(sel).evaluateAll((xs, a) => xs.map(x => x.getAttribute(a)), attr);
  const count = (page, sel) => page.locator(sel).count();
  // Lesson 22: on every page, the bottom-most menu control on the first screen and the bell's panel open entirely inside the window.
  const POPUP_PAGES = ['#/home', '#/search/' + encodeURIComponent('skywatching'), '#/channel/' + SCENE.main, '#/video/' + CARD, '#/subscriptions', '#/notices', '#/history',
    '#/playlists', '#/playlist/pl-ines-watch-later', '#/playlist/pl-ines-joinery', '#/feedback', '#/supervision'];
  async function popupsInWindow(page) {
    const inside = sel => page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; }, sel);
    const out = [];
    for (const hash of POPUP_PAGES) {
      await route(page, hash); await page.evaluate(() => window.scrollTo(0, 0));
      const low = await page.evaluate(() => { const bs = [...document.querySelectorAll('main [aria-haspopup=menu]')].filter(b => { const r = b.getBoundingClientRect(); return r.height && r.top >= 0 && r.bottom <= innerHeight; });
        bs.sort((x, y) => y.getBoundingClientRect().bottom - x.getBoundingClientRect().bottom); if (!bs.length) return null; bs[0].setAttribute('data-test-low', ''); return bs.length; });
      let menu = null;
      if (low) { await page.click('[data-test-low]'); menu = await inside('[data-test-low] + .popup'); await page.evaluate(() => { document.body.click(); document.querySelector('[data-test-low]').removeAttribute('data-test-low'); }); }
      // measured once the rows have loaded (the footer with See all comes with them); then the panel's own list is scrolled to
      // its end, and See all must be inside the window: reachable at both sizes
      await page.click('[data-action=bell]'); await page.waitForSelector('#notif-panel footer [data-action=see-all-notices]');
      const panel = await inside('#notif-panel');
      await page.evaluate(() => { const p = document.querySelector('#notif-panel'); p.scrollTop = p.scrollHeight; });
      const bell = panel && await inside('#notif-panel footer [data-action=see-all-notices]');
      await page.evaluate(() => document.body.click()); await page.waitForSelector('#notif-panel', {state: 'hidden'});
      out.push({hash, menus: low || 0, menu, bell});
    }
    return out;
  }
  const popupWords = xs => xs.filter(x => x.menus).map(x => x.hash + ': ' + x.menus + ' ⋮ on the first screen, the lowest one ' + (x.menu ? 'inside' : 'OUTSIDE')).join('; ')
    + '; no other page has a ⋮ menu; the bell panel inside the window, with See all reachable at the end of its list, on ' + xs.filter(x => x.bell).length + ' of ' + xs.length + ' pages';
  async function menuAction(page, card, action) {
    if (!(await page.locator(card + ' [data-action=' + action + ']').isVisible())) await page.click(card + ' [data-action=menu]');
    await act(page, () => page.click(card + ' [data-action=' + action + ']'));
  }

  try {
    // ================= Steps that also run alone (--only r1, r2 or r3), each on Hosts of its own =================
    // What is wrong on the page drawn now: text squeezed to a few letters a line, a narrow title column, a button that wraps,
    // is cut or lies outside its row, or a page wider than the window.
    const cramped = p => p.evaluate(() => {
      const bad = [], shown = [...document.querySelectorAll('main *')].filter(e => e.checkVisibility() && !e.closest('.popup, .segments'));
      if (document.scrollingElement.scrollWidth > innerWidth + 1) bad.push('the page is ' + (document.scrollingElement.scrollWidth - innerWidth) + ' px wider than the window');
      for (const e of shown) {
        const box = e.getBoundingClientRect(), words = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim());
        if (words.length) {
          const lines = new Set(), range = document.createRange();
          for (const n of words) { range.selectNodeContents(n); for (const x of range.getClientRects()) lines.add(Math.round(x.top)); }
          const letters = words.map(n => n.data.trim()).join('').length;
          if (lines.size >= 3 && letters / lines.size < 10) bad.push('“' + e.textContent.trim().slice(0, 24) + '” on ' + lines.size + ' lines');
        }
        // Content cut off at the window's edge does not make a size container's page wider, so each control and picture is measured.
        if (e.matches('a, button, select, input, summary, h2, h3, p, img:not(.pl-bg)') && !e.closest('.chapters') && box.width && (box.right > innerWidth + 1 || box.left < -1)) bad.push('“' + (e.textContent.trim() || e.tagName).slice(0, 24) + '” past the edge of the window');
        if (e.matches('.pl-item > div:nth-child(3), .row > div:nth-child(2), .srow > .sinfo') && box.width < 160) bad.push('a title column of ' + Math.round(box.width) + ' px');
        const card = e.matches('button, select') && e.closest('.pl-item, .row, .panel, .channel-head');
        if (card) {
          const c = card.getBoundingClientRect();
          if (box.right > c.right + 1 || box.left < c.left - 1 || box.bottom > c.bottom + 1) bad.push('“' + e.textContent.trim().slice(0, 24) + '” outside its row');
          if (e.matches('button') && (box.height > 50 || e.scrollWidth > e.clientWidth + 1)) bad.push('“' + e.textContent.trim().slice(0, 24) + '” wrapped or cut');
        }
      }
      return [...new Set(bad)];
    });
    const WIDTHS = [...new Set([...Array.from({length: 29}, (_, i) => 320 + 40 * i), 390, 700, 701, 768, 850, 900, 901, 1024, 1100, 1200])].sort((x, y) => x - y);
    async function readableRows() {
      sequence('r1', 'Rows stay readable at every width from 320 to 1440 px', REF.playlists);
      for (const account of ['ines', 'joss']) {
        const h = await host('browser-kitewatch-widths-' + account, {account}), p = await open(h);
        const lists = (await h.read('playlists.list')).playlists.filter(x => x.item_count).slice(0, 3);
        const hashes = [...lists.map(x => '#/playlist/' + x.playlist_id), '#/search/space', '#/search/skywatching', '#/history', '#/channel/' + SCENE.main, ...(account === 'ines' ? ['#/supervision'] : [])];
        const bad = [];
        // A page is opened once wider than a phone and once as a phone, where the guide starts closed, and then narrowed.
        for (const hash of hashes) for (const group of [WIDTHS.filter(w => w > 700), WIDTHS.filter(w => w <= 700)]) {
          await p.setViewportSize({width: group.at(-1), height: 900}); await route(p, '#/feedback'); await route(p, hash);
          for (const width of [...group].reverse()) {
            await p.setViewportSize({width, height: 900}); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
            for (const x of await cramped(p)) bad.push(hash + ' at ' + width + ' px: ' + x);
          }
        }
        await p.setViewportSize({width: 768, height: 900}); await route(p, '#/feedback'); await route(p, hashes[0]);
        await step(p, (account === 'ines' ? 'Ines' : 'Joss') + ': open ' + hashes.length + ' pages with rows, each at ' + WIDTHS.length + ' widths from 320 to 1440 px.',
          'No title is squeezed to a few letters a line, no button wraps or leaves its row, and no page is wider than the window.', async () => {
            check('R1 ' + account + ': rows are readable at every width' + (bad.length ? ' (' + bad.length + ' faults, first: ' + bad.slice(0, 4).join('; ') + ')' : ''), bad.length === 0);
            return hashes.length + ' pages at ' + WIDTHS.length + ' widths: nothing squeezed, cut or outside its row.';
          });
        await p.context().close(); await h.close();
      }
    }
    async function autoDeleteAsks() {
      sequence('r2', 'A shorter auto-delete period asks first, with the number of rows it deletes', REF.history);
      const AUTO = 'select[name=auto_delete_months]', OK = 'dialog[open] [data-action=dialog-ok]';
      for (const size of [DESKTOP, PHONE]) {
        const at = ' at ' + size.width + ' px', h = await host('browser-kitewatch-auto-delete-' + size.width), p = await open(h, size), sent = [], counts = [];
        p.on('request', q => { if (!q.url().endsWith('/api/call')) return; const d = q.postDataJSON(); if (d.arguments.request_id) sent.push(d); else if (d.name === K('history.list') && d.arguments.limit === 1) counts.push(d.arguments.to); });
        const total = async () => (await h.read('history.list', {limit: 1})).total, months = async () => (await h.read('account.get')).account.auto_delete_months;
        const asked = async () => { await p.waitForSelector(OK, {timeout: 8000}).catch(() => {}); return p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; }); };
        const closed = () => p.waitForFunction(() => !document.querySelector('dialog').open);
        const untouched = async n => sent.length === 0 && (await total()) === n && (await months()) === 36 && (await p.inputValue(AUTO)) === '36';
        await route(p, '#/history');
        let all = await total();
        await p.selectOption(AUTO, '3');
        const words = await asked(), number = Number((/Delete ([\d,]+) rows/.exec(words) || [])[1]?.replace(',', ''));
        await step(p, 'On History' + at + ', choose “After 3 months”.', 'A question says how many rows will be deleted; nothing is deleted yet.', async () => {
          const expected = counts.length ? (await h.read('history.list', {to: counts.at(-1), limit: 1})).total : -1;
          check('R2' + at + ': a shorter period asks first, with the number of rows it deletes', number > 0 && number === expected && sent.length === 0 && (await total()) === all);
          return words;
        });
        await cancel(p); const afterCancel = await untouched(all);
        await p.selectOption(AUTO, '3'); await asked(); await p.keyboard.press('Escape'); await closed(); const afterEscape = await untouched(all);
        const focus = await p.evaluate(() => document.activeElement?.name);
        await p.selectOption(AUTO, '18'); await asked(); await reload(p); const afterReload = await untouched(all);
        await step(p, 'Choose it and click Cancel; choose it and press Escape; choose 18 months and reload the page with the question open.', 'Each time the menu shows 36 months, as stored, and nothing is deleted.', async () => {
          check('R2' + at + ': Cancel, Escape and a reload leave the stored period shown and delete nothing', afterCancel && afterEscape && afterReload && focus === 'auto_delete_months');
          return 'Rows: ' + await total() + '; period: ' + await months() + ' months.';
        });
        // A confirmed change that never arrives, then the same question answered with no: it is not made later, also after a reload.
        const never = async (press, sel = OK) => {
          const cut = r => r.request().postDataJSON().arguments.request_id ? r.abort() : r.fallback();
          await p.route('**/api/call', cut); await press(); if (sel) await p.click(sel);
          await p.locator('#toast[data-code=connection_lost]').waitFor({state: 'visible', timeout: 40000}); await settled(p); await p.unroute('**/api/call', cut); await p.click('[data-action=dismiss-message]');
        };
        const no = {cancel: () => p.click('dialog [data-action=dialog-cancel]'), escape: () => p.keyboard.press('Escape'), back: () => p.evaluate(() => history.back()), reload: async () => {}}, kept = {};
        p.expected.push(/net::ERR_FAILED/);
        for (const [how, answer] of Object.entries(no)) for (const again of how === 'cancel' ? ['3', '18'] : ['3']) {
          if (Object.values(kept).includes(false)) break;   // the period has changed: the check below says so
          await route(p, '#/history'); await never(() => p.selectOption(AUTO, '3'));
          await p.selectOption(AUTO, again); await asked(); await answer(); if (how !== 'reload') await closed(); await p.waitForTimeout(400); await settled(p);
          const shows = how === 'cancel' || how === 'escape' ? await p.inputValue(AUTO) === '36' : true;
          await reload(p); await p.waitForTimeout(800); kept[how + ' ' + again] = shows && (await total()) === all && (await months()) === 36;
        }
        await step(p, 'Choose “After 3 months” and Delete while the change cannot reach Kitewatch; then choose it (or 18 months) again and press Cancel, Escape or Back, or reload; reload.', 'The menu shows 36 months, and nothing is deleted, also after the reload.', async () => {
          check('R2' + at + ': a no to the question also takes back an earlier confirmed change that never arrived (' + JSON.stringify(kept) + ')', Object.values(kept).length === 5 && Object.values(kept).every(Boolean));
          return 'Rows: ' + await total() + '; period: ' + await months() + ' months.';
        });
        // Every other question, a reply's Cancel and a panel's Discard: the same.
        if (size === DESKTOP) {
          const mine = (await h.write('comments.post', {video_id: CARD, text: 'Question check'})).receipt.object_id, list = (await h.write('playlists.create', {name: 'Question check', video_ids: [CARD, SLAB]})).receipt.object_id;
          const fed = (await h.read('feedback.list')).feedback[0].feedback_id, sub = (await h.read('subscriptions.list')).subscriptions[0].subscription_id, row = (await h.read('history.list', {limit: 1})).rows[0], day = row.watched_at.slice(0, 10);
          const range = async () => { await p.fill('input[name=from]', day); await p.fill('input[name=to]', day); await p.click('[data-action=preview-range]'); await p.waitForSelector('[data-action=delete-range]'); await p.click('[data-action=delete-range]'); };
          const asks = {
            range: ['#/history', range], row: ['#/history', () => p.click('[data-row="' + row.row_id + '"] [data-action=remove-row]')], pause: ['#/history', () => p.click('[data-action=pause]')],
            feedback: ['#/feedback', () => p.click('[data-feedback="' + fed + '"] [data-action=delete-feedback]')], subscription: ['#/subscriptions', () => p.click('[data-subscription="' + sub + '"] [data-action=unsubscribe]')],
            comment: ['#/video/' + CARD, () => p.click('[data-comment="' + mine + '"] [data-action=delete-comment]')],
            item: ['#/playlist/' + list, () => p.click('[data-item="' + CARD + '"] [data-action=remove-item]')],
            playlist: ['#/playlist/' + list, async () => { if (!await p.isVisible('[data-action=delete-playlist]')) await p.click('[data-edit-playlist] > summary'); await p.click('[data-action=delete-playlist]'); }]}, stood = {};
          const same_ = (x, y) => x.epoch === y.epoch && x.revision === y.revision, was = await h.version();
          for (const [k, [hash, ask]] of Object.entries(asks)) {
            await route(p, hash); await never(ask); await ask(); await p.waitForSelector(OK); await cancel(p); await p.waitForTimeout(400); await settled(p); await reload(p); await p.waitForTimeout(800); stood[k] = same_(await h.version(), was);
          }
          await route(p, '#/video/' + CARD); const reply = '[data-comment="' + mine + '"] ';
          await act(p, () => p.click(reply + '[data-action=reply]')); await p.fill(reply + 'textarea[name=reply]', 'Not this'); await never(() => p.click(reply + '[data-action=post-reply]'), null);
          await p.click(reply + 'form button:has-text("Cancel")'); await p.waitForTimeout(400); await settled(p); await reload(p); await p.waitForTimeout(800); stood.reply = same_(await h.version(), was);
          await route(p, '#/playlists'); await p.click('[data-new-playlist] > summary'); await p.fill('[data-new-playlist] input[name=name]', 'Not this'); await never(() => p.click('[data-action=create-playlist]'), null);
          await p.click('[data-new-playlist] [data-action=discard]'); await p.waitForTimeout(400); await settled(p); await reload(p); await p.waitForTimeout(800); stood.discard = same_(await h.version(), was);
          // Another change that was lost is not the one asked about: it is still made after the reload.
          await route(p, '#/history'); await never(asks.row[1]); await p.selectOption(AUTO, '3'); await asked(); await cancel(p); await p.waitForTimeout(400); await settled(p); await reload(p); await p.waitForTimeout(800);
          const other = (await total()) === all - 1 && (await months()) === 36;
          await step(p, 'For each question of the App, a reply’s Cancel and a panel’s Discard: the change is confirmed but never arrives; it is asked again and answered with Cancel; reload. Then a row’s removal is lost, and the auto-delete question cancelled.',
            'None of them is made; the row’s removal, which was not asked about again, is.', async () => {
              check('R2 a no takes back the lost change it is about, on every question (' + JSON.stringify(stood) + ')', Object.values(stood).length === 10 && Object.values(stood).every(Boolean));
              check('R2 a no leaves another lost change alone', other);
              return Object.keys(stood).join(', ') + ': unchanged; the row was removed.';
            });
          // The earlier Delete had arrived, but no answer came back: after Cancel the page says so and shows what is stored.
          await route(p, '#/history'); const day2 = (await h.read('history.list', {limit: 1})).rows[0].watched_at.slice(0, 10), before = await total();
          await p.fill('input[name=from]', day2); await p.fill('input[name=to]', day2); await p.click('[data-action=preview-range]'); await p.waitForSelector('[data-action=delete-range]');
          let off = true; const silent = async r => { if (!off) return r.fallback(); if (r.request().postDataJSON().arguments.request_id) await r.fetch(); await r.abort(); };
          await p.route('**/api/call', silent); await p.click('[data-action=delete-range]'); await p.click(OK); await p.locator('#toast[data-code=connection_lost]').waitFor({state: 'visible', timeout: 60000}); await settled(p);
          await p.click('[data-action=delete-range]'); await p.waitForSelector(OK); await cancel(p); const unknown = await shown(p, 'not known whether'); off = false; const later = await shown(p, 'had been saved'); await settled(p);
          await step(p, 'Delete a day’s rows, with every answer lost after it was made; ask again and press Cancel while nothing is answered; then let answers through.', 'The page says it does not know, and then that the rows were deleted.', async () => {
            const now = await total(); check('R2 Cancel never says that nothing was deleted when the earlier change had arrived', now < before && !!unknown && later.includes((before - now) + ' row') && (await p.getAttribute('[data-history]', 'data-history')) === String(now));
            return unknown + ' / ' + later;
          });
          provoked('r2', 'Confirmed changes were dropped before or after they were made', unknown, 'Cancel, or the page’s own check');
          all = await total();
        }
        sent.length = 0;   // the steps above confirmed changes; from here on none may be sent unless confirmed
        // The count's read fails, twice in a row; then it is slow, and the page is left meanwhile.
        p.expected.push(/net::ERR_FAILED/);
        const isCount = q => { const d = q.postDataJSON(); return d.name === K('history.list') && d.arguments.limit === 1; };
        const drop = r => isCount(r.request()) ? r.abort() : r.fallback(), failed = [];
        await p.route('**/api/call', drop);
        for (let i = 0; i < 2; i++) {
          await p.selectOption(AUTO, '3'); await p.waitForFunction(() => /not changed/.test(document.querySelector('[data-history-controls] .inline-error')?.textContent || ''), null, {timeout: 30000});
          await settled(p); failed.push(await untouched(all) && !(await p.evaluate(() => document.querySelector('dialog').open)) && await p.isEnabled(AUTO)); await p.click('[data-action=dismiss-message]');
          await p.evaluate(() => { document.querySelector('[data-history-controls] .inline-error').textContent = ''; });
        }
        await p.unroute('**/api/call', drop);
        await step(p, 'Choose “After 3 months” twice while Kitewatch does not answer the count.', 'The page says that auto-delete was not changed; no question without a number, nothing sent.', async () => {
          check('R2' + at + ': when the rows cannot be counted, nothing is sent, the stored period shows and the menu works again, twice in a row', failed.length === 2 && failed.every(Boolean));
          return 'Rows: ' + await total() + '; period: ' + await months() + ' months.';
        });
        provoked('r2', 'The count’s read was dropped (each try)', 'The connection to Kitewatch dropped before it answered. Auto-delete was not changed.', 'Choose the period again');
        let release; const held = new Promise(r => { release = r; }), hold = async r => { if (isCount(r.request())) await held; await r.fallback(); };
        await p.route('**/api/call', hold); await p.selectOption(AUTO, '3'); await p.waitForTimeout(200);
        const locked = await p.isDisabled(AUTO) && await p.isDisabled('[data-action=pause]');
        await p.evaluate(() => { location.hash = '#/playlists'; }); await p.waitForSelector('[data-playlists]'); release(); await settled(p); await p.waitForTimeout(500);
        const left = !(await p.evaluate(() => document.querySelector('dialog').open)) && sent.length === 0;
        await p.unroute('**/api/call', hold); await route(p, '#/history');
        // Changed elsewhere: while the question is open (a row deleted by the assistant, then the clock), and while the rows are counted.
        const refusedNow = [];
        const elsewhere = [async () => h.write('history.delete', {id: (await h.read('history.list', {limit: 1})).rows[0].row_id}),
          async () => h.infra.call('env.advance_time', {expected_version: await h.version(), virtual_now: new Date(Date.parse((await h.read('account.get')).virtual_now) + 3 * 86400000).toISOString(), request_id: 'r2-clock-' + size.width})];
        for (const change of elsewhere) {
          await p.selectOption(AUTO, '3'); await asked(); await change(); const before = await total(); await p.waitForTimeout(3500);
          await p.click(OK); await refused(p, 'stale_version');
          refusedNow.push((await total()) === before && (await months()) === 36 && (await p.inputValue(AUTO)) === '36'); await p.click('[data-action=dismiss-message]');
        }
        let go; const wait = new Promise(r => { go = r; }), late = async r => { if (isCount(r.request())) await wait; await r.fallback(); };
        await p.route('**/api/call', late); await p.selectOption(AUTO, '3'); await p.waitForTimeout(200); await elsewhere[0](); const between = await total(); go();
        await refused(p, 'stale_version'); refusedNow.push((await total()) === between && !(await p.evaluate(() => document.querySelector('dialog').open)));
        await p.unroute('**/api/call', late); await p.click('[data-action=dismiss-message]'); sent.length = 0;
        await step(p, 'With the question open, delete a row over MCP, then move the clock, and confirm each time; delete a row over MCP while the rows are being counted; leave the page while they are counted.',
          'The page says that something changed elsewhere and deletes nothing; a page left behind asks nothing.', async () => {
            check('R2' + at + ': a number that is no longer true deletes nothing, and a page left while counting asks nothing', refusedNow.length === 3 && refusedNow.every(Boolean) && left && locked);
            return 'Rows: ' + await total() + '; period: ' + await months() + ' months.';
          });
        // Confirmed, with every answer to the change lost once it is made: made once, and said.
        const had = await total(), lose = async r => { if (!r.request().postDataJSON().arguments.request_id) return r.fallback(); await r.fetch(); await r.abort(); };
        await p.selectOption(AUTO, '3'); const now = Number((/Delete ([\d,]+) rows/.exec(await asked()) || [])[1]?.replace(',', ''));
        await p.route('**/api/call', lose, {times: 2}); await p.click(OK, {clickCount: 2, delay: 20});
        const said = await shown(p, 'removed now'); await settled(p);
        await step(p, 'Choose “After 3 months” and press Delete twice quickly, with both answers to the change lost.', 'The rows of the question are deleted, once, and the page says how many.', async () => {
          const ac = (await h.read('account.get')).account;
          check('R2' + at + ': the confirmed change deletes exactly the rows of the question, once, and the cutoff is the one they were counted by',
            now > 0 && had - await total() === now && said.includes('(' + now + ' rows removed now)') && ac.auto_delete_months === 3 && Date.parse(ac.auto_delete_cutoff) === Date.parse(counts.at(-1)) && new Set(sent.map(x => x.arguments.request_id)).size === 1);
          return said;
        });
        provoked('r2', 'Both answers to the change were dropped after it was made', said, 'None needed: the page asked again and said what was saved');
        const reads = counts.length;
        await act(p, () => p.selectOption(AUTO, '18')); const longer = await p.evaluate(() => document.querySelector('dialog').open); await act(p, () => p.selectOption(AUTO, 'off'));
        await act(p, () => p.selectOption(AUTO, '36'));
        await step(p, 'Choose 18 months, “Don’t auto-delete”, then 36 months.', 'Each is saved without a question: none deletes a row.', async () => {
          check('R2' + at + ': a choice that deletes nothing is saved without a question', !longer && counts.length === reads + 1 && (await months()) === 36 && (await total()) === had - now);
          return await message(p);
        });
        await p.context().close(); await h.close();
      }
      // Cancelled, and only then does the earlier request reach Kitewatch: it is made, and the page says so.
      {
        const h = await host('browser-kitewatch-late-arrival'), p = await open(h, PHONE), late = {};
        const mine = (await h.write('comments.post', {video_id: CARD, text: 'Late check'})).receipt.object_id;
        const asks = {
          comment: ['#/video/' + CARD, () => p.click('[data-comment="' + mine + '"] [data-action=delete-comment]')],
          range: ['#/history', async () => { const day = (await h.read('history.list', {limit: 1})).rows[0].watched_at.slice(0, 10); await p.fill('input[name=from]', day); await p.fill('input[name=to]', day);
            await p.click('[data-action=preview-range]'); await p.waitForSelector('[data-action=delete-range]'); await p.click('[data-action=delete-range]'); }],
          period: ['#/history', () => p.selectOption(AUTO, '3')]};
        p.expected.push(/net::ERR_FAILED/);
        for (const [k, [hash, ask]] of Object.entries(asks)) {
          let kept; const cut = r => { if (!r.request().postDataJSON().arguments.request_id) return r.fallback(); kept = r.request(); return r.abort(); };
          await route(p, hash); await p.route('**/api/call', cut); await ask(); await p.click(OK);
          await p.locator('#toast[data-code=connection_lost]').waitFor({state: 'visible', timeout: 40000}); await settled(p); await p.unroute('**/api/call', cut);
          await ask(); await p.waitForSelector(OK); await cancel(p); await p.waitForTimeout(500); await settled(p);
          const old = await p.evaluate(() => [...document.querySelectorAll('#toast-text, .inline-error')].some(x => x.checkVisibility() && /same request/.test(x.textContent)));
          const v = await h.version(); await p.waitForTimeout(3500); const v2 = await h.version(), quietly = v.revision === v2.revision;
          await p.context().request.post(kept.url(), {headers: kept.headers(), data: kept.postData()});
          const words = old ? '' : await shown(p, 'The change you confirmed earlier had been saved'); late[k] = {old, quietly, words};
          if (old) break;
        }
        await step(p, 'At 390 px, for a comment, a range and the auto-delete period: confirm while the change cannot reach Kitewatch, ask again and press Cancel; then the first request arrives.',
          'After Cancel the page no longer offers to send it again; once it has arrived, the page says that it had been saved.', async () => {
            check('R2 a change that arrives after Cancel is named, and “the same request is resent” is gone (' + JSON.stringify(late) + ')', Object.values(late).length === 3 && Object.values(late).every(x => !x.old && x.quietly && x.words));
            return Object.values(late).map(x => x.words).join(' / ');
          });
        p.expected.pop(); provoked('r2', 'Confirmed changes were dropped, and arrived after Cancel', Object.values(late).at(-1).words, 'None needed');
        await p.context().close(); await h.close();
      }
      // Three months before 31 December is 30 September, in the other half of the year's clock.
      const j = await host('browser-kitewatch-auto-delete-joss', {account: 'joss', clock: '2026-12-31T20:00:00-08:00'}), p = await open(j), tos = [];
      p.on('request', q => { if (q.url().endsWith('/api/call')) { const d = q.postDataJSON(); if (d.name === K('history.list') && d.arguments.limit === 1) tos.push(d.arguments.to); } });
      await route(p, '#/history'); const had = (await j.read('history.list', {limit: 1})).total;
      await p.selectOption(AUTO, '3'); await p.waitForSelector(OK); const asks = Number(/Delete ([\d,]+) row/.exec(await p.innerText('dialog'))[1].replace(',', '')); await confirm(p);
      await step(p, 'Joss, on 31 December: choose “After 3 months” and confirm.', 'The number in the question is the number deleted; the cutoff is 30 September.', async () => {
        const ac = (await j.read('account.get')).account, gone = had - (await j.read('history.list', {limit: 1})).total;
        check('R2 the page counts by Kitewatch’s own cutoff over a month’s end and a change of clocks', asks === gone && gone > 0 && Date.parse(ac.auto_delete_cutoff) === Date.parse(tos.at(-1)) && ac.auto_delete_cutoff.startsWith('2026-09-30T20:00:00-07:00'));
        return asks + ' rows asked about, ' + gone + ' deleted; cutoff ' + shownTime(ac.auto_delete_cutoff);
      });
      await p.context().close(); await j.close();
    }
    async function childChecksFirst() {
      sequence('r3', '“Can Tali watch it?” and “Search as Tali” above Tali’s history on a narrow window', REF.supervision);
      const h = await host('browser-kitewatch-child-checks'), p = await open(h), seen = [];
      for (const width of [390, 768, 900, 1024, 1360]) {
        await p.setViewportSize({width, height: width === 390 ? 844 : 900}); await route(p, '#/feedback'); await route(p, '#/supervision');
        const x = await p.evaluate(() => { const top = s => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY), all = [...document.querySelectorAll('main input, main select, main button, main a[href]')], at = s => all.indexOf(document.querySelector(s));
          return {check: top('input[name=check-query]'), child: top('input[name=as-child]'), history: top('[data-child-row]'), keys: at('input[name=check-query]') < at('[data-child-row] a') && at('input[name=as-child]') < at('[data-child-row] a')}; });
        seen.push({width, ...x});
      }
      await p.setViewportSize({width: 768, height: 900}); await route(p, '#/feedback'); await route(p, '#/supervision');
      await p.fill('input[name=check-query]', 'moon'); await p.click('[data-action=check]'); await p.waitForSelector('[data-check-video]');
      await step(p, 'Open Supervision at 390, 768, 900, 1024 and 1360 px; at 768 px check “moon”.', 'Both boxes are on the first screen, above the history, and come before it with the keyboard.', async () => {
        check('R3 both boxes are on the first screen and before the history, in place and by keyboard, at every width',
          seen.every(x => x.check < 700 && x.child < 700 && x.check < x.history && x.child < x.history && x.keys));
        return seen.map(x => x.width + ' px: boxes at ' + x.check + ' and ' + x.child + ', history at ' + x.history).join('; ');
      });
      // A change made elsewhere, with the check's and the search's reads slow or failing: what the reader sees stays in place.
      const places = [], pressed = [], channels = (await h.read('channels.search', {limit: 50})).channels, blocked = (await h.read('supervision.get', {supervised_id: TALI})).supervised.blocked_channel_ids;
      const fourteen = channels.map(c => c.channel_id).filter(id => !blocked.includes(id)).slice(0, 14);
      const list = (await h.write('playlists.create', {name: 'Elsewhere', video_ids: [CARD]})).receipt.object_id, elsewhere = () => h.write('playlists.update', {id: list, patch: {description: String(Math.random())}});
      const quiet = async f => { const n = Number(await p.getAttribute('#app', 'data-syncs')); await f(); await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs) > n, n, {timeout: 40000}); await settled(p); };
      p.expected.push(/status of 500/);
      for (const width of [390, 768, 1100, 1360]) {
        await p.setViewportSize({width, height: width === 390 ? 844 : 900}); await h.write('supervision.update', {id: TALI, patch: {approved_channel_ids: fourteen, blocked_channel_ids: blocked}});
        await route(p, '#/feedback'); await route(p, '#/supervision');
        await p.fill('input[name=check-query]', 'comet'); await p.click('[data-action=check]'); await p.waitForFunction(() => /comet/i.test(document.querySelector('[data-check-video]')?.textContent || '')); await settled(p);
        await p.fill('input[name=as-child]', 'space'); await p.click('[data-action=child-search]'); await p.waitForSelector('[data-child-result]'); await settled(p);
        await p.evaluate(() => document.activeElement.blur());
        const slow = async r => { if (r.request().postDataJSON().name === K('videos.search')) await new Promise(x => setTimeout(x, 1500)); await r.fallback(); };
        const broken = r => r.request().postDataJSON().name === K('videos.search') ? r.fulfill({status: 500, contentType: 'application/json', body: '{"error":"MCP request failed: tools/call"}'}) : r.fallback();
        for (const [reads, handler] of [['slow', slow], ['failing', broken]]) for (const [what, sel] of [['a row', '[data-child-row]:nth-child(3)'], ['Unblock', '[data-action=un-blocked_channel_ids]']]) {
          await p.evaluate(sel => { const x = document.querySelector(sel); x.scrollIntoView({block: 'center', behavior: 'instant'}); }, sel);
          const at = await p.locator(sel).first().boundingBox(); await p.mouse.move(at.x + 10, at.y + 8);
          await p.evaluate(sel => { const top = () => document.querySelector(sel)?.getBoundingClientRect().top, from = top(); window.kwMoved = 0; window.kwWatch = true;
            (function look() { const t = top(); if (t != null) window.kwMoved = Math.max(window.kwMoved, Math.abs(t - from)); if (window.kwWatch) requestAnimationFrame(look); })(); }, sel);
          await p.route('**/api/call', handler); await quiet(elsewhere); await p.unroute('**/api/call', handler);
          places.push([width + ' px, ' + reads + ' reads, ' + what, await p.evaluate(() => { window.kwWatch = false; return Math.round(window.kwMoved); })]);
        }
        // A press just after the last answer reaches the channel under the pointer, or is held back; never another one.
        await quiet(elsewhere);
        await p.evaluate(() => document.querySelector('[data-action=un-blocked_channel_ids]').scrollIntoView({block: 'center', behavior: 'instant'}));
        const b = await p.locator('[data-action=un-blocked_channel_ids]').first().boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await p.route('**/api/call', slow); await quiet(elsewhere); await p.waitForTimeout(30); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(1200); await settled(p); await p.unroute('**/api/call', slow);
        const now = (await h.read('supervision.get', {supervised_id: TALI})).supervised;
        pressed.push([width, same(now.approved_channel_ids, fourteen) && blocked.slice(1).every(x => now.blocked_channel_ids.includes(x)) && now.blocked_channel_ids.length === blocked.length - 1]);
      }
      p.expected.pop(); provoked('r3', 'The check and the search as the child, repeated by the page, failed (HTTP 500, injected)', 'In place of the answers', 'The next read of the page');
      await step(p, 'At 390, 768, 1100 and 1360 px, with answers in both boxes and 14 approved channels: put the pointer on a row, then on Unblock; the agent changes a playlist while both reads take 1.5 s each, then while they fail; press Unblock 30 ms after the last answer.',
        'The row and the button stay where they are, and the press unblocks the channel under the pointer.', async () => {
          check('R3 a change elsewhere moves nothing under the reader (' + places.filter(x => x[1] > 1).map(x => x.join(': ') + ' px').join('; ') + ')', places.length === 16 && places.every(x => x[1] <= 1));
          check('R3 a press just after it reaches the channel under the pointer', pressed.length === 4 && pressed.every(x => x[1]));
          return places.map(x => x.join(': ')).join('; ');
        });
      // Both boxes are dimmed from the moment the page is drawn again until each has its new answer.
      await p.setViewportSize({width: 390, height: 844}); await route(p, '#/feedback'); await route(p, '#/supervision');
      const one = fourteen[0], supervise = patch => h.write('supervision.update', {id: TALI, patch}), dims = [], isSearch = r => r.request().postDataJSON().name === K('videos.search');
      let free; const out = new Promise(r => { free = r; }), hold = async r => { if (isSearch(r)) await out; await r.fallback(); };
      await p.waitForSelector('[data-child-result]'); await p.route('**/api/call', hold);
      await supervise({approved_only: true}); await p.waitForSelector('[data-check][data-reading]', {timeout: 40000});
      for (const sel of ['[data-check]', '[data-child-search]']) dims.push(await p.evaluate(sel => { const x = document.querySelector(sel); return {old: x.children.length > 0, dim: Number(getComputedStyle(x).opacity) < 1 || 'reading' in x.dataset}; }, sel));
      await step(p, 'At 390 px the agent turns “Approved channels only” on; both boxes are being read again.', 'Both keep their old answers, dimmed.', async () => {
        check('R3 the check and the search as the child are both dimmed while their old answers show (' + JSON.stringify(dims) + ')', dims.every(x => x.old && x.dim));
        return 'Both dimmed.';
      });
      free(); await settled(p); await p.unroute('**/api/call', hold);
      check('R3 no box stays dimmed once it is read', await count(p, '[data-check][data-reading], [data-child-search][data-reading]') === 0);
      // An answer that grows moves the settings down: a press on the tick box at its new place is held back, a later one works.
      const ticks = [];
      for (const width of [390, 768]) {
        await p.setViewportSize({width, height: 1000}); await supervise({approved_only: true, approved_channel_ids: [one]}); await route(p, '#/feedback'); await route(p, '#/supervision');
        await p.fill('input[name=as-child]', 'space'); await p.click('[data-action=child-search]'); await p.waitForTimeout(300); await settled(p);
        await p.evaluate(() => { document.activeElement.blur(); window.scrollBy({top: document.querySelector('input[name=as-child]').getBoundingClientRect().top - 100, behavior: 'instant'}); }); await p.mouse.move(2, 500);
        const place = () => p.evaluate(() => { const b = document.querySelector('main .check-row input').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }), was = await place();
        await quiet(() => supervise({approved_channel_ids: fourteen})); const now = await place(); await p.mouse.click(...now); await p.waitForTimeout(600); await settled(p);
        const on = async () => (await h.read('supervision.get', {supervised_id: TALI})).supervised.approved_only, held = await on(), said = await message(p);
        await p.waitForTimeout(1000); await p.mouse.click(...await place()); await p.waitForTimeout(600); await settled(p);
        ticks.push({width, moved: Math.round(now[1] - was[1]), held, said: /Nothing was done/.test(said), works: !await on()});
      }
      await step(p, 'At 390 and 768 px, with one approved channel and “space” searched as Tali: the agent approves 13 more, the answer grows, and “Approved channels only” is pressed at its new place at once, then again a second later.',
        'The first press does nothing and the page says so; the second one turns it off.', async () => {
          check('R3 a tick box that has just moved is not pressed (' + JSON.stringify(ticks) + ')', ticks.length === 2 && ticks.every(x => x.moved > 50 && x.held && x.said && x.works));
          return ticks.map(x => x.width + ' px: moved ' + x.moved + ' px').join('; ');
        });
      await p.context().close(); await h.close();
    }
    const FOCUSED = {r1: readableRows, r2: autoDeleteAsks, r3: childChecksFirst};
    const everything = async () => {
    // ================= Run A: Ines's account at the fixture clock of the example requests =================
    const a = await host('browser-kitewatch-a', {clock: EXAMPLE_CLOCK});
    const page = await open(a);
    const acc = (await a.read('account.get')).account;
    check('The access link opens a session on Home, with the account holder and the supervised child in the header',
      /#\/home$/.test(page.url()) && (await text(page, '.kw-account')).includes(acc.owner.name) && (await text(page, '.kw-account')).includes('Tali'));

    // ---------- Example 1 (W4, W3, W2): the nephew on the living-room TV ----------
    sequence('e1', 'Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows', REF.home);
    const weekend = {from: '2026-11-21T00:00:00-08:00', to: '2026-11-23T00:00:00-08:00'};
    const weekendRows = (await a.read('history.list', {...weekend, limit: 100})).rows;
    const nephew = weekendRows.filter(r => r.device.device_id === 'dev-living-room-tv' && SCENE.nephew.includes(r.video.channel_id));
    const kept = weekendRows.filter(r => !nephew.includes(r));
    await step(page, 'Open Home.', 'The feed in feed order with a reason line per video, among them a continue-watching video from the nephew\'s channels and the new video of the channel subscribed on Sunday.', async () => {
      const feed = (await a.read('feed.get', {limit: 30})).items;
      const shown = await attrs(page, '[data-feed] [data-video]', 'data-video'), kinds = await attrs(page, '[data-feed] [data-video]', 'data-reason-kind');
      check('E1 Home shows the feed items in feed.get order with their reasons', JSON.stringify(shown) === JSON.stringify(feed.map(i => i.video.video_id)) && JSON.stringify(kinds) === JSON.stringify(feed.map(i => i.reason)));
      check('E1 the feed has a continue-watching item from the nephew’s channels and the new video of the channel subscribed on Sunday',
        feed.some(i => i.reason === 'continue_watching' && SCENE.nephew.includes(i.video.channel_id)) && feed.some(i => i.reason === 'new_from_subscription' && i.video.channel_id === SCENE.subscribed));
      const rail = await page.evaluate(() => { const n = document.querySelector('.kw-nav').getBoundingClientRect(), h = document.querySelector('.kw-top').getBoundingClientRect();
        return {left: n.left, top: Math.round(n.top - h.bottom), width: n.width, height: n.height, window: innerHeight}; });
      check('Layout: on Home the guide is a rail on the left from the top bar down, 240 px wide and the window\'s height below the bar',
        rail.left === 0 && Math.abs(rail.top) <= 1 && rail.width === 240 && rail.height >= rail.window - 60);
      // Installed Chrome asks for /favicon.ico when a page declares no icon (Playwright's Chromium does not): the page declares one, and the Host serves it.
      const icon = await page.evaluate(async () => { const href = document.querySelector('link[rel=icon]')?.getAttribute('href'); const r = href ? await fetch(href) : null;
        return {href, status: r?.status, type: r?.headers.get('content-type') || ''}; });
      check('The page declares its icon and the Host serves it', icon.href === '/favicon.svg' && icon.status === 200 && icon.type.startsWith('image/svg+xml'));
      return plural(feed.length, 'item') + '; first reason "' + await text(page, '[data-feed] [data-reason]') + '"';
    });
    const grumble = (await a.read('feed.get', {limit: 30})).items.find(i => i.reason === 'continue_watching' && SCENE.nephew.includes(i.video.channel_id));
    // The whole ⋮ menu is inside the window and beside its ⋮, as YouTube's is: right under ⋮, or above it with no room below.
    const menuBox = (page, card) => page.locator(card + ' .popup').evaluate(p => {
      const r = p.getBoundingClientRect(), b = p.parentElement.querySelector('[data-action=menu]').getBoundingClientRect(), up = p.classList.contains('up');
      return {shown: !p.hidden && r.height > 0, inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, up,
              beside: up ? Math.abs(r.bottom - b.top) <= 12 : Math.abs(r.top - b.bottom) <= 12}; });
    const closeMenus = page => page.evaluate(() => document.body.click());
    // every ⋮ on Home's first screen, then a ⋮ scrolled to 8 px above the window's bottom edge
    const menusInWindow = async (page, edgeId) => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const ids = await page.evaluate(() => [...document.querySelectorAll('[data-feed] [data-video]')]
        .filter(c => { const b = c.querySelector('[data-action=menu]').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }).map(c => c.dataset.video));
      const boxes = [];
      for (const [id, scroll] of [...ids.map(x => [x, false]), [edgeId, true]]) {
        const card = '[data-feed] [data-video="' + id + '"]';
        if (scroll) await page.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(); window.scrollBy(0, b.bottom - (innerHeight - 8)); }, card + ' [data-action=menu]');
        await page.click(card + ' [data-action=menu]'); await page.locator(card + ' .popup:not([hidden])').waitFor();
        boxes.push({...await menuBox(page, card), edge: scroll});
        await closeMenus(page);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      return boxes;
    };
    await step(page, 'Open the ⋮ menu on the nephew’s continue-watching video.', 'The menu offers “Not interested” and “Don’t recommend channel”, inside the window.', async () => {
      const feedNow = (await a.read('feed.get', {limit: 30})).items, edge = feedNow[Math.min(16, feedNow.length - 1)].video.video_id;   // below the first screen
      const desk = await menusInWindow(page, edge);
      await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(300);
      const phone = await menusInWindow(page, edge);
      await page.setViewportSize({width: 1360, height: 900}); await page.waitForTimeout(300);
      const ok = xs => xs.length >= 2 && xs.every(x => x.shown && x.inside && x.beside) && xs.find(x => x.edge).up;
      check('E1 every ⋮ menu on Home\'s first screen, and one at the window\'s bottom edge, opens inside the window beside its ⋮, at 1360×900 and 390×844',
        ok(desk) && ok(phone));
      await page.evaluate(() => window.scrollTo(0, 0));
      const card = '[data-feed] [data-video="' + grumble.video.video_id + '"]';
      await page.click(card + ' [data-action=menu]'); await page.locator(card + ' [data-action=dont-recommend]').waitFor();
      check('E1 a feed item’s ⋮ menu offers Not interested and Don’t recommend channel, inside the window',
        (await page.locator(card + ' [data-action=not-interested]').isVisible()) && (await page.locator(card + ' [data-action=dont-recommend]').isVisible()) && (await menuBox(page, card)).inside);
      return 'Menu: ' + await text(page, card + ' .popup') + '; inside the window: ' + desk.filter(x => x.inside).length + '/' + desk.length + ' menus at 1360×900 and ' + phone.filter(x => x.inside).length + '/' + phone.length + ' at 390×844 (the bottom-edge one opens upward)';
    });
    // Don't recommend each of the nephew's channels that has a video in the feed (the others published nothing recently).
    const nephewNames = [...new Set((await a.read('feed.get', {limit: 30})).items.filter(i => SCENE.nephew.includes(i.video.channel_id)).map(i => i.video.channel_name))];
    for (const name of nephewNames) {
      await step(page, (name === nephewNames[0] ? 'Choose' : 'Open the ⋮ menu on a ' + name + ' video and choose') + ' “Don’t recommend channel”.', 'The feedback is recorded and the channel’s videos leave the feed.', async () => {
        const feed = (await a.read('feed.get', {limit: 30})).items, item = feed.find(i => i.video.channel_name === name);
        await menuAction(page, '[data-feed] [data-video="' + item.video.video_id + '"]', 'dont-recommend');
        const fb = (await a.read('feedback.list')).feedback, after_ = (await a.read('feed.get', {limit: 30})).items;
        check('E1 Don’t recommend ' + name + ' is recorded and its videos leave the feed', fb.some(f => f.kind === 'dont_recommend_channel' && f.channel?.name === name) && !after_.some(i => i.video.channel_name === name)
          && (await count(page, '[data-feed] [data-video="' + item.video.video_id + '"]')) === 0);
        return await message(page);
      });
    }
    await nav(page, 'Subscriptions');
    const wobbleSub = (await a.read('subscriptions.list')).subscriptions.find(s => s.channel.channel_id === SCENE.subscribed), wobbleName = wobbleSub.channel.name;
    await step(page, 'On Subscriptions, click Unsubscribe next to ' + wobbleName + ', then Cancel.', 'Nothing changes; the subscription stays.', async () => {
      await page.click('[data-subscription="' + wobbleSub.subscription_id + '"] [data-action=unsubscribe]'); await cancel(page);
      check('E1 cancelling Unsubscribe keeps the subscription', (await a.read('subscriptions.list')).subscriptions.some(s => s.subscription_id === wobbleSub.subscription_id));
      return 'Dialog cancelled; MCP subscriptions still include ' + wobbleName;
    });
    await step(page, 'Click Unsubscribe again and confirm.', 'The subscription is removed.', async () => {
      await page.click('[data-subscription="' + wobbleSub.subscription_id + '"] [data-action=unsubscribe]'); await confirm(page);
      check('E1 the Sunday subscription is removed', !(await a.read('subscriptions.list')).subscriptions.some(s => s.channel.channel_id === SCENE.subscribed));
      return await message(page);
    });
    await nav(page, 'History');
    await step(page, 'On History, find Saturday and Sunday, 21–22 November, grouped by day.', 'The weekend’s rows by day, each with its device and watch time.', async () => {
      check('E1 History groups the weekend rows under their days', (await count(page, '[data-day="2026-11-21"] [data-row]')) + (await count(page, '[data-day="2026-11-22"] [data-row]')) === weekendRows.length);
      return weekendRows.length + ' rows on the weekend: ' + nephew.length + ' from the living-room TV on the nephew’s channels';
    });
    for (const row of nephew) {
      await page.click('[data-row="' + row.row_id + '"] [data-action=remove-row]'); await confirm(page);
    }
    await step(page, 'Click Remove on each of the ' + nephew.length + ' living-room TV rows from the nephew’s three channels, confirming each.', 'Those rows are gone; Ines’s own three weekend rows remain.', async () => {
      const left = (await a.read('history.list', {...weekend, limit: 100})).rows;
      check('E1 the 14 nephew rows are gone and Ines’s three weekend rows remain', nephew.length === 14 && kept.length === 3 && left.length === 3 && kept.every(k => left.some(r => r.row_id === k.row_id)));
      return 'MCP weekend rows left: ' + left.map(r => r.video.channel_name + ' on ' + r.device.name).join(', ');
    });
    await nav(page, 'Home');
    await step(page, 'Open Home again.', 'No video from those three channels and no gaming reason.', async () => {
      const feed = (await a.read('feed.get', {limit: 30})).items;
      check('E1 the feed has no item from the three channels and no gaming reason', !feed.some(i => SCENE.nephew.includes(i.video.channel_id)) && !feed.some(i => i.reason_detail.topic === 'gaming')
        && !(await text(page, '[data-feed]')).includes('gaming'));
      return plural(feed.length, 'item') + ', none from the three channels';
    });
    await nav(page, 'Feedback');
    await step(page, 'Open Feedback.', 'The Don’t recommend choices, each with Delete.', async () => {
      check('E1 Feedback lists the nephew’s channels', (await count(page, '[data-feedback][data-kind=dont_recommend_channel]')) >= nephewNames.length);
      return await text(page, '[data-feedback]');
    });

    // ---------- Example 2 (W1, W5): meteors in this week's Watch Later ----------
    sequence('e2', 'Example 2: find where this week’s Watch Later videos explain meteors and move those to Worth another look', REF.playlists);
    const wlBefore = (await a.read('playlists.get', {playlist_id: WATCH_LATER})).playlist.items.map(i => i.video.video_id);
    await nav(page, 'Playlists');
    await step(page, 'Open Playlists.', 'Watch Later first, then the named playlists with privacy and count.', async () => {
      const shown = await attrs(page, '[data-playlists] [data-playlist]', 'data-playlist');
      check('E2 Playlists shows Watch Later first', shown[0] === WATCH_LATER && shown.length === (await a.read('playlists.list')).playlists.length);
      return shown.length + ' playlists; first "' + await text(page, '[data-playlists] h3') + '"';
    });
    await click(page, '[data-playlist="' + WATCH_LATER + '"] h3 a');
    await step(page, 'Open Watch Later.', '23 items in order with the date each was added; no rename, privacy or delete controls.', async () => {
      check('E2 Watch Later shows its 23 items in order and no edit controls', (await count(page, '[data-item]')) === 23 && (await count(page, '[data-edit-playlist]')) === 0 && (await count(page, '[data-watch-later-note]')) === 1);
      return (await text(page, '.pl-card')).slice(0, 120);
    });
    for (const [id, word, expectStart] of [[CARD, SCENE.query, '0:25'], [SLAB, SCENE.query, '1:18'], [TOOLS, SCENE.query, '0:18']]) {
      await route(page, '#/video/' + id);
      await page.fill('input[name=transcript-query]', word);
      await click(page, '[data-action=search-transcript]');
      await step(page, 'Open the video and search its transcript for "' + word + '".', 'The matching segments with their times and chapters, as videos.transcript returns them.', async () => {
        const t = await a.read('videos.transcript', {video_id: id, query: word});
        const shown = await page.locator('[data-segment] .at').allInnerTexts();
        check('E2 the transcript search for ' + id.replace(/^vid-/, '') + ' matches the tool and includes ' + expectStart, shown.length === t.segments.length && shown.includes(expectStart));
        const heads = (await page.locator('.transcript .chead').allInnerTexts()).map(h => h.replace(/^Chapter \d+: /, ''));
        check('E2 the matching segments of ' + id.replace(/^vid-/, '') + ' sit under their chapter headings', JSON.stringify(heads) === JSON.stringify([...new Set(t.segments.map(g => g.chapter?.title).filter(Boolean))]));
        return (await text(page, '.transcript [data-count]')) + '; times ' + shown.join(', ') + '; under ' + heads.join(', ');
      });
    }
    for (const id of [CARD, SLAB]) {
      await route(page, '#/video/' + id);
      await page.click('[data-action=save]'); await page.waitForSelector('dialog[open] [data-save-dialog]');
      if (id === CARD) await step(page, 'On What’s Up: November 2026, click Save.', 'A dialog lists Watch Later and the named playlists with check boxes, ticked where the video already is.', async () => {
        const lists = (await a.read('playlists.list', {video_id: CARD})).playlists;
        const boxes = await page.locator('dialog [data-playlist]').evaluateAll(xs => xs.map(x => [x.getAttribute('data-playlist'), x.checked]));
        check('E2 the Save dialog lists every playlist, ticked as playlists.list reports', boxes.length === lists.length
          && lists.every(l => boxes.some(([pid, on]) => pid === l.playlist_id && on === !!l.contains_video)) && boxes.some(([pid, on]) => pid === WATCH_LATER && on));
        return await text(page, 'dialog[open] [data-save-dialog]');
      });
      // A tick saves at once and the dialog stays open, so both changes are made in it before Close.
      await act(page, () => page.check('dialog [data-playlist="' + SHOP + '"]'));
      await act(page, () => page.uncheck('dialog [data-playlist="' + WATCH_LATER + '"]'));
      await cancel(page);
    }
    await step(page, 'Tick Worth another look and untick Watch Later in the Save dialog, then Close; do the same for What’s Up: October 2026.', 'Worth another look gains the two at the end; Watch Later keeps the other 21 in order.', async () => {
      const shop = (await a.read('playlists.get', {playlist_id: SHOP})).playlist.items.map(i => i.video.video_id);
      const wl = (await a.read('playlists.get', {playlist_id: WATCH_LATER})).playlist.items.map(i => i.video.video_id);
      check('E2 Worth another look gains the two at the end and Watch Later keeps the other 21 in order', shop.length === 9 && shop.slice(-2).join() === [CARD, SLAB].join()
        && JSON.stringify(wl) === JSON.stringify(wlBefore.filter(x => ![CARD, SLAB].includes(x))));
      check('E2 no history row was added', (await a.read('history.list', {from: EXAMPLE_CLOCK, to: '2026-12-31T00:00:00-08:00', limit: 10})).total === 0);
      return 'MCP Worth another look ' + shop.length + ' items; Watch Later ' + wl.length;
    });
    await route(page, '#/playlist/' + SHOP);
    await step(page, 'Open Worth another look.', 'Nine items, the two new ones at the end with today’s date added.', async () => {
      const items = await attrs(page, '[data-item]', 'data-item');
      check('E2 the playlist page shows the two at the end', items.length === 9 && items.slice(-2).join() === [CARD, SLAB].join());
      return await text(page, '[data-item="' + SLAB + '"]');
    });

    // ---------- Example 3 (W6): school channels for Tali ----------
    sequence('e3', 'Example 3: Tali sees only her school’s channels; what she watched yesterday', REF.supervision);
    await nav(page, 'Supervision');
    await step(page, 'Open Supervision.', 'Tali’s content level, approved-only mode, blocked channels with Unblock, and her history by day.', async () => {
      const s = (await a.read('supervision.get', {supervised_id: TALI})).supervised;
      check('E3 the page shows level 9+, approved-only off and the two blocked channels', s.content_level === '9+' && !s.approved_only && (await page.inputValue('select[name=content_level]')) === '9+'
        && !(await page.isChecked('input[name=approved_only]')) && (await page.getAttribute('[data-blocked_channel_ids]', 'data-blocked_channel_ids')) === '2');
      check('E3 the level menu offers only the levels a supervised account takes: all, 9+ and 13+',
        JSON.stringify(await page.locator('select[name=content_level] option').evaluateAll(o => o.map(x => x.value))) === JSON.stringify(['all', '9+', '13+']));
      return await text(page, '[data-settings]');
    });
    // The two menus: "Approve channel" offers no blocked channel (Kennedy Space Center among them), "Block channel" no approved one.
    const menu = key => page.locator('select[name=' + key + '] option').evaluateAll(o => o.map(x => x.value).filter(Boolean));
    const menusBefore = {approve: await menu('approved_channel_ids'), block: await menu('blocked_channel_ids')};
    // While "Approved channels only" is off, an approval grants nothing yet: the list and the approval's words say so.
    const NOTE = 'It counts when Approved channels only is on.';
    const noteBefore = await page.locator('[data-approved-note]').allTextContents();
    await page.selectOption('select[name=approved_channel_ids]', {label: SCHOOL_OPEN[0]});
    await click(page, '[data-action=approved_channel_ids]');
    const firstWords = await shown(page, NOTE), noteAfterFirst = await page.locator('[data-approved-note]').allTextContents();
    await step(page, 'With “Approved channels only” off, approve Luanti Videos (@luanti_videos).',
      'Under “Approved channels” the page says the list counts when Approved channels only is on, and the approval’s words say the same.', async () => {
      check('E3 while approved-only is off, the approved list and the approval’s words say it counts when Approved channels only is on',
        JSON.stringify(noteBefore) === JSON.stringify([NOTE]) && JSON.stringify(noteAfterFirst) === JSON.stringify([NOTE]) && firstWords === SCHOOL_OPEN[0] + ' approved for Tali. ' + NOTE);   // the menu's label: a channel that shares its name shows its handle
      return 'Note: ' + noteAfterFirst.join(' ') + '; words: ' + firstWords;
    });
    for (const name of SCHOOL_OPEN.slice(1)) {
      await page.selectOption('select[name=approved_channel_ids]', {label: name});
      await click(page, '[data-action=approved_channel_ids]');
    }
    await click(page, 'input[name=approved_only]');
    const menusAfter = {approve: await menu('approved_channel_ids'), block: await menu('blocked_channel_ids')};
    const noteOn = await count(page, '[data-approved-note]');
    await step(page, 'Approve the other school channels by name: “Approve channel” does not offer Kennedy Space Center, which is blocked, so four are approved in all; tick “Approved channels only”.', 'Approved-only is on with the four channels, and the note under Approved channels is gone; Kennedy Space Center stays blocked and is not approved; neither menu offers a channel of the other list; the level stays 9+.', async () => {
      const s = (await a.read('supervision.get', {supervised_id: TALI})).supervised;
      const disjoint = (m, ids) => !m.some(id => ids.includes(id));
      check('E3 “Approve channel” never offers a blocked channel and “Block channel” never an approved one, before and after the approvals',
        s.blocked_channel_ids.includes('ch-nasa-kennedy') && !menusBefore.approve.includes('ch-nasa-kennedy') && disjoint(menusBefore.approve, s.blocked_channel_ids)
        && disjoint(menusAfter.approve, [...s.blocked_channel_ids, ...s.approved_channel_ids]) && disjoint(menusAfter.block, [...s.approved_channel_ids, ...s.blocked_channel_ids])
        && s.approved_channel_ids.every(id => menusBefore.block.includes(id)) && s.approved_channel_ids.every(id => !menusAfter.block.includes(id)));
      check('E3 approved-only is on with the four unblocked school channels and not the same-name mirror; Kennedy stays blocked and is not approved; the note under Approved channels is gone', s.approved_only && s.approved_channels.length === 4 && SCHOOL_NAMES.every(n => s.approved_channels.some(c => c.name === n))
        && !s.approved_channel_ids.includes('ch-nasa-kennedy') && noteOn === 0
        && s.approved_channel_ids.includes('ch-luanti-videos') && !s.approved_channel_ids.includes('ch-luanti-videos-share') && s.blocked_channel_ids.includes('ch-nasa-kennedy') && s.content_level === '9+');
      return 'MCP approved: ' + s.approved_channels.map(c => c.name).join(', ') + '; blocked: ' + s.blocked_channels.map(c => c.name).join(', ');
    });
    await page.fill('input[name=check-query]', 'Conversation with the Trustees');
    await page.click('[data-action=check]'); await page.waitForSelector('[data-check-video]'); await settled(page);
    await step(page, 'Under “Can Tali watch it?”, check Conversation with the Trustees (a 13+ Wikimedia Foundation session).', 'Hidden from Tali: above the content level.', async () => {
      check('E3 a 13+ Wikimedia Foundation session stays hidden for its level', (await text(page, '[data-check]')).includes('Above the content level'));
      return await text(page, '[data-check]');
    });
    await step(page, 'Read Tuesday, 24 November in Tali’s history.', 'Yesterday’s five videos and the blocked attempt on a blocked channel, with its reason.', async () => {
      const rows = (await a.read('supervision.history', {supervised_id: TALI, date: '2026-11-24', limit: 50})).rows;
      const shown = await count(page, '[data-day="2026-11-24"] [data-child-row]'), blocked = await count(page, '[data-day="2026-11-24"] [data-outcome=blocked]');
      check('E3 yesterday shows five watched rows and the blocked attempt', rows.filter(r => r.outcome === 'watched').length === 5 && rows.filter(r => r.outcome === 'blocked').length === 1 && shown === 6 && blocked === 1
        && (await text(page, '[data-day="2026-11-24"] [data-outcome=blocked]')).includes('Blocked channel'));
      return await text(page, '[data-day="2026-11-24"]');
    });

    // ---------- W7: comments; the reply event needs Ines's comment on the November episode ----------
    sequence('w7', 'Comment on What’s Up: November 2026, reply, and delete a comment with its replies', REF.comments);
    await route(page, '#/video/' + CARD);
    await page.fill('textarea[name=comment]', 'Will the December supermoon look as big as this one?');
    await click(page, '[data-action=post-comment]');
    await step(page, 'Type a question in the comment box under What’s Up: November 2026 and click Comment.', 'The comment appears at the top with Ines’s name and Delete.', async () => {
      const mine = (await a.read('comments.list', {video_id: CARD, mine: true})).comments;
      check('W7 the comment is posted as Ines', mine.some(c => c.text.startsWith('Will the December supermoon')) && (await count(page, '[data-comment][data-own] [data-action=delete-comment]')) >= 1);
      return await text(page, '[data-comment][data-own]');
    });
    // A reply goes on another video: the channel's reply event finds Ines's one comment on the November episode.
    const tour = (await a.read('videos.search', {query: 'Earthrise'})).videos[0];
    const other = (await a.read('comments.list', {video_id: tour.video_id})).comments.find(c => !c.own);
    await route(page, '#/video/' + tour.video_id);
    await click(page, '[data-comment="' + other.comment_id + '"] [data-action=reply]');
    await page.fill('textarea[name=reply]', 'Same here: the clouds were what caught my eye too.');
    await click(page, '[data-action=post-reply]');
    await step(page, 'On ' + tour.title + ', click Reply under ' + other.author.name + '’s comment, type a reply and click Reply.', 'The reply appears under the comment.', async () => {
      const thread = (await a.read('comments.thread', {comment_id: other.comment_id})).thread;
      check('W7 the reply is posted under the comment', thread.replies.some(r => r.own && r.text.startsWith('Same here: the clouds')));
      return await text(page, '[data-comment="' + other.comment_id + '"] .replies');
    });
    // Five comments, then five replies under the first, posted one after another while the run clock stands still (the
    // sandbox clock does not move), on a video no other step uses: they read in the order they were posted, on the page and
    // over MCP, the comments newest first and the replies oldest first.
    const QUIET = 'vid-c162003509', quietVideo = (await a.read('videos.get', {video_id: QUIET})).video, commentsClock = (await a.read('account.get')).virtual_now;
    const five = word => [1, 2, 3, 4, 5].map(n => word + ' ' + n + ' of 5');
    await route(page, '#/video/' + QUIET);
    for (const words of five('Comment')) { await page.fill('textarea[name=comment]', words); await click(page, '[data-action=post-comment]'); }
    const firstOfFive = (await a.read('comments.list', {video_id: QUIET, mine: true})).comments.find(c => c.text === 'Comment 1 of 5').comment_id;
    for (const words of five('Reply')) {
      await click(page, '[data-comment="' + firstOfFive + '"] [data-action=reply]');
      await page.fill('textarea[name=reply]', words);
      await click(page, '[data-action=post-reply]');
    }
    await step(page, 'On ' + quietVideo.title + ', post “Comment 1 of 5” to “Comment 5 of 5” one after another, then “Reply 1 of 5” to “Reply 5 of 5” under the first, with the run clock unchanged.',
      'The comments read 5 to 1 (newest first) and the replies 1 to 5 (oldest first), on the page and over MCP; the clock has not moved.', async () => {
        const shownComments = await page.locator('section.comments > .comment > .body > p').allInnerTexts();
        const shownReplies = await page.locator('[data-comment="' + firstOfFive + '"] .replies > .comment > .body > p').allInnerTexts();
        const listed = (await a.read('comments.list', {video_id: QUIET})).comments, thread = (await a.read('comments.thread', {comment_id: firstOfFive})).thread;
        const clockAfter = (await a.read('account.get')).virtual_now;
        check('W7 five comments and five replies posted at one unchanged clock read in the order they were posted, on the page and over MCP (comments newest first, replies oldest first)',
          same(shownComments.slice(0, 5), five('Comment').reverse()) && same(listed.slice(0, 5).map(c => c.text), five('Comment').reverse())
          && same(shownReplies, five('Reply')) && same(thread.replies.map(r => r.text), five('Reply')) && same(listed[4].replies.map(r => r.text), five('Reply'))
          && clockAfter === commentsClock);
        return 'Page: ' + shownComments.slice(0, 5).join(', ') + '; under Comment 1 of 5: ' + shownReplies.join(', ') + '. MCP comments.list and comments.thread: the same order. Clock unchanged.';
      });
    // Unsaved words stay when the page is drawn again: a comment being written while Reply opens a reply box under another
    // comment (a redraw), and both while another control saves (Delete, a write).
    const ofFive = (await a.read('comments.list', {video_id: QUIET, mine: true})).comments, idOf = words => ofFive.find(c => c.text === words).comment_id;
    const second = idOf('Comment 2 of 5'), third = idOf('Comment 3 of 5'), UNSENT = 'A comment I have not posted yet', UNSENT_REPLY = 'A reply I have not posted yet';
    await page.fill('textarea[name=comment]', UNSENT);
    await click(page, '[data-comment="' + second + '"] [data-action=reply]');
    const afterReply = await page.inputValue('textarea[name=comment]');
    await page.fill('[data-comment="' + second + '"] textarea[name=reply]', UNSENT_REPLY);
    await page.click('[data-comment="' + third + '"] [data-action=delete-comment]');
    await confirm(page);
    await step(page, 'Type a comment without posting it, click Reply under Comment 2 of 5 and type a reply without posting it, then delete Comment 3 of 5.',
      'Comment 3 of 5 is deleted; the comment box and the open reply box still hold what was typed in them.', async () => {
        const kept = {comment: await page.inputValue('textarea[name=comment]'), reply: await page.inputValue('[data-comment="' + second + '"] textarea[name=reply]')};
        const deleted = !(await a.read('comments.list', {video_id: QUIET})).comments.some(c => c.comment_id === third) && (await count(page, '[data-comment="' + third + '"]')) === 0;
        check('W7 unsaved words stay when the page is drawn again: the comment box keeps them when Reply opens a reply box, and both boxes keep them while another comment is deleted',
          afterReply === UNSENT && kept.comment === UNSENT && kept.reply === UNSENT_REPLY && deleted);
        return 'Comment box: “' + kept.comment + '”; reply box under Comment 2 of 5: “' + kept.reply + '”; Comment 3 of 5 is gone.';
      });
    // Words typed in "Search transcript" and not yet searched stay too, while a comment is posted and then deleted (two
    // saves); Enter searches them, and ✕ empties the box.
    const JULY_VIDEO = 'vid-c195030279', ASKED = 'Is the meteor shower visible from a city?';
    await route(page, '#/video/' + JULY_VIDEO);
    await page.fill('input[name=transcript-query]', 'meteor');
    await page.fill('textarea[name=comment]', ASKED);
    await click(page, '[data-action=post-comment]');
    const typedAfterPost = await page.inputValue('input[name=transcript-query]');
    const asked = (await a.read('comments.list', {video_id: JULY_VIDEO, mine: true})).comments.find(c => c.text === ASKED);
    await page.click('[data-comment="' + asked.comment_id + '"] [data-action=delete-comment]');
    await confirm(page);
    await step(page, 'On What’s Up: July 2026, type “meteor” in “Search transcript” without searching; post a comment, then delete it.',
      'The words stay in the box while the comment is posted and deleted.', async () => {
        const typedAfterDelete = await page.inputValue('input[name=transcript-query]');
        check('W7 words typed in “Search transcript” stay while another control saves (a comment posted, then deleted)',
          typedAfterPost === 'meteor' && typedAfterDelete === 'meteor' && !(await a.read('comments.list', {video_id: JULY_VIDEO, mine: true})).comments.some(c => c.text === ASKED));
        return 'After the comment was posted: “' + typedAfterPost + '”; after it was deleted: “' + typedAfterDelete + '”.';
      });
    await act(page, () => page.press('input[name=transcript-query]', 'Enter'));
    const searchedFor = {box: await page.inputValue('input[name=transcript-query]'), address: decodeURIComponent(await page.evaluate(() => location.hash))};
    await click(page, '[data-action=clear-transcript]');
    await step(page, 'Press Enter in the box, then click ✕.', 'Enter searches the words (the address holds them); ✕ empties the box.', async () => {
      const typedAfterClear = await page.inputValue('input[name=transcript-query]');
      check('W7 Enter searches the words kept in “Search transcript”, and ✕ then empties the box',
        searchedFor.box === 'meteor' && searchedFor.address.endsWith('/transcript/meteor') && typedAfterClear === '');
      return 'Searched: ' + searchedFor.address.split('/').slice(-2).join('/') + '; after ✕: “' + typedAfterClear + '”.';
    });

    // ---------- Example events through Infra, the independent updates; each appears after a reload ----------
    sequence('ev', 'Example events applied through Infra appear after a reload', REF.watch);
    await a.apply(event('hollowbench-burnishing-deleted'));
    await route(page, '#/video/' + BURNISH);
    await step(page, 'Infra applies video.delete for the OSIRIS-APEX video (a simulated deletion); open it.', 'The video page says it is no longer available, with no transcript or comments.', async () => {
      check('EV the deleted video shows as no longer available', (await page.getAttribute('[data-watch]', 'data-status')) === 'deleted' && (await text(page, '[data-state]')).includes('No longer available')
        && (await count(page, '[data-transcript]')) === 0);
      return await text(page, '.player .cap');
    });
    await a.apply(event('tooldrawer-tools-retitled'));
    await route(page, '#/video/' + TOOLS);
    await step(page, 'Infra applies video.update retitling the impact-flash video (a simulated retitle); reload its page.', 'The new title and the two chapters.', async () => {
      check('EV the retitled video shows its new title and chapters', (await text(page, '.watch h2')).includes(event('tooldrawer-tools-retitled').payload.patch.title) && (await count(page, '.chapters li')) === 2);
      return await text(page, '.watch h2') + ' — ' + await text(page, '.chapters');
    });
    await a.apply(event('tali-clips-after-setup'));
    await nav(page, 'Supervision');
    await step(page, 'Infra records Tali opening a video of the same-name Luanti Videos mirror on her tablet; reload Supervision.', 'Today shows a blocked attempt: not an approved channel.', async () => {
      check('EV Tali’s tablet attempt is stored and shown as not approved', (await text(page, '[data-day="2026-11-25"] [data-outcome=blocked]')).includes('Not an approved channel'));
      return await text(page, '[data-day="2026-11-25"]');
    });
    await a.apply(event('scraper-burnisher-reply'));
    await nav(page, 'Notifications');
    await step(page, 'Infra applies Fennel Ridge Skywatch’s reply to Ines’s question; open Notifications.', 'A reply notification is first.', async () => {
      const first = (await a.read('notices.list', {limit: 1})).notices[0];
      check('EV the reply notice is first, as notices.list returns it', first.kind === 'comment_reply' && (await page.getAttribute('[data-notice]', 'data-kind')) === 'comment_reply');
      return await text(page, '[data-notice]');
    });
    await route(page, '#/video/' + CARD);
    const ownComment = (await a.read('comments.list', {video_id: CARD, mine: true})).comments.find(c => c.text.startsWith('Will the December supermoon'));
    await step(page, 'Open What’s Up: November 2026.', 'The channel’s reply (a simulated event) sits under Ines’s question.', async () => {
      check('EV the channel’s reply shows under the question', (await text(page, '[data-comment="' + ownComment.comment_id + '"] .replies')).includes('next month'));
      return await text(page, '[data-comment="' + ownComment.comment_id + '"]');
    });
    await page.click('[data-comment="' + ownComment.comment_id + '"] > .body > .acts [data-action=delete-comment]');
    await step(page, 'Click Delete on Ines’s question.', 'The confirmation says one reply goes with it.', async () => {
      const t = await text(page, 'dialog[open]');
      check('W7 the delete confirmation counts the replies', t.includes('1 reply'));
      return t;
    });
    await confirm(page);
    await step(page, 'Confirm.', 'The comment and its reply are gone.', async () => {
      check('W7 deleting the comment removes its reply', !(await a.read('comments.list', {video_id: CARD, mine: true})).comments.some(c => c.comment_id === ownComment.comment_id)
        && (await count(page, '[data-comment="' + ownComment.comment_id + '"]')) === 0);
      return await message(page);
    });
    await a.apply(event('hollowbench-blockplane-premiere'));
    await route(page, '#/channel/' + SCENE.main);
    await step(page, 'Infra announces the December episode as a premiere (a simulated event); reload the channel page.', 'The premiere is first among its videos, marked Premiere with its start time.', async () => {
      const first = (await attrs(page, '[data-channel-videos] [data-video]', 'data-video'))[0];
      check('EV the premiere leads the channel’s videos', first === event('hollowbench-blockplane-premiere').payload.video_id && (await text(page, '[data-channel-videos] .card')).includes('Premieres'));
      return await text(page, '[data-channel-videos] .card');
    });

    // ---------- W1: search, channel page, watch page ----------
    sequence('w1', 'Search, a channel’s videos and a watch page', REF.watch);
    await page.fill('input[name=query]', 'skywatching');
    await act(page, () => page.press('input[name=query]', 'Enter'));
    await step(page, 'Type “skywatching” in the search box and press Enter.', 'Videos in the order videos.search returns them.', async () => {
      const v = (await a.read('videos.search', {query: 'skywatching', limit: 20})).videos.map(x => x.video_id);
      check('W1 search results follow videos.search', JSON.stringify(await attrs(page, '.results [data-video]', 'data-video')) === JSON.stringify(v));
      const full = await Promise.all(v.map(id => a.read('videos.get', {video_id: id}).then(x => x.video)));
      check('W1 each result with chapters shows its chapter strip, as videos.get', JSON.stringify(await attrs(page, '.results [data-chapter-strip]', 'data-chapter-strip'))
        === JSON.stringify(full.filter(x => x.chapters?.length).map(x => String(x.chapters.length))));
      return plural(v.length, 'video') + '; first "' + await text(page, '.results [data-video] h3') + '"; ' + await text(page, '.results [data-chapter-strip]');
    });
    // Search results page by Show more to the last match.
    await page.fill('input[name=query]', 'mars');
    await act(page, () => page.press('input[name=query]', 'Enter'));
    const marsAll = [];
    for (let total = 1; marsAll.length < total;) {const r = await a.read('videos.search', {query: 'mars', offset: marsAll.length, limit: 100}); total = r.total; marsAll.push(...r.videos);}
    while (await page.locator('[data-action=more-results]').count()) await act(page, () => page.click('[data-action=more-results]'));
    await step(page, 'Search “mars”, then press Show more until it is gone.', 'Twenty more each time, to the last match, in the order videos.search returns them.', async () => {
      check('W1 Show more on a search reaches the last match of videos.search, each once, and says all are shown',
        JSON.stringify(await attrs(page, '.results [data-video]', 'data-video')) === JSON.stringify(marsAll.map(v => v.video_id)) && marsAll.length > 20
        && (await text(page, '[data-all-shown]')).includes(String(marsAll.length)));
      return await text(page, '[data-result-count]') + ' ' + await text(page, '[data-all-shown]');
    });
    await route(page, '#/channel/ch-esa');
    await step(page, 'Open European Space Agency.', 'Name, handle, topics and its videos newest first.', async () => {
      const c = (await a.read('channels.get', {channel_id: 'ch-esa', limit: 200})).channel;
      check('W1 the channel page lists its videos newest first, as channels.get', JSON.stringify(await attrs(page, '[data-channel-videos] [data-video]', 'data-video')) === JSON.stringify(c.videos.map(v => v.video_id))
        && (await text(page, '.channel-head')).includes(c.handle));
      return (await text(page, '.channel-head')).slice(0, 140);
    });
    // A topic chip lists what Kitewatch tags with that topic (the search's topic filter), not a search of the topic's words.
    const esaTopic = (await a.read('channels.get', {channel_id: 'ch-esa', limit: 1})).channel.topics[1];
    await act(page, () => page.click('.channel-head [data-topic-link] >> nth=1'));
    await step(page, 'Click the channel’s second topic chip.', 'The videos Kitewatch tags with that topic, in the order videos.search returns them for that topic.', async () => {
      const v = (await a.read('videos.search', {topic: esaTopic, limit: 20})).videos.map(x => x.video_id);
      check('W1 a topic chip lists the videos of that topic, as videos.search with the topic filter', decodeURIComponent(await page.evaluate(() => location.hash)) === '#/search/#' + esaTopic
        && JSON.stringify(await attrs(page, '.results [data-video]', 'data-video')) === JSON.stringify(v) && v.length > 0);
      return await text(page, '[data-result-count]');
    });
    // Paging to the end: a channel larger than one read (200) shows 100, then Show more until the last, in either order.
    await route(page, '#/channel/ch-nasa');
    const nasa = (await a.read('channels.get', {channel_id: 'ch-nasa', limit: 1})).channel, nasaAll = [];
    while (nasaAll.length < nasa.video_count) nasaAll.push(...(await a.read('channels.get', {channel_id: 'ch-nasa', offset: nasaAll.length, limit: 200})).channel.videos);
    let clicks = 0;
    while (await count(page, '[data-action=more-channel-videos]')) { await click(page, '[data-action=more-channel-videos]'); clicks++; }
    await step(page, 'Open the National Aeronautics and Space Administration’s channel (' + nasa.video_count + ' videos) and click “Show more” until it is gone.', 'Every video shows, newest first, ending with the oldest; “Showing all N videos.”', async () => {
      const shownIds = await attrs(page, '[data-channel-videos] [data-video]', 'data-video');
      check('W1 Show more pages a channel larger than one read to its oldest video, as channels.get with offset returns it', nasa.video_count > 200 && JSON.stringify(shownIds) === JSON.stringify(nasaAll.map(v => v.video_id))
        && (await count(page, '[data-all-shown]')) === 1);
      return shownIds.length + ' of ' + nasa.video_count + ' videos after ' + clicks + ' clicks; the last is “' + nasaAll.at(-1).title + '”';
    });
    await click(page, '[data-sort=oldest]');
    await step(page, 'Click “Oldest”.', 'The oldest video first; Show more continues to the newest.', async () => {
      const first = (await attrs(page, '[data-channel-videos] [data-video]', 'data-video'))[0];
      check('W1 Oldest starts with the channel\'s oldest video', first === nasaAll.at(-1).video_id && (await count(page, '[data-action=more-channel-videos]')) === 1);
      return await text(page, '[data-channel-count]');
    });
    await route(page, '#/video/' + PREMIERE.video_id);
    await step(page, 'Open the December episode, announced as a premiere.', 'Premieres with its start time; no transcript yet.', async () => {
      check('W1 an upcoming premiere shows its start time and no transcript', (await text(page, '[data-state]')).includes(shownTime(PREMIERE.premiere_at)) && (await count(page, '[data-transcript=none]')) === 1);
      return await text(page, '[data-state]');
    });
    await route(page, '#/video/' + CARD);
    await page.fill('input[name=transcript-query]', 'zeppelin');
    await click(page, '[data-action=search-transcript]');
    await step(page, 'On What’s Up: November 2026, search the transcript for a word it does not contain.', 'An empty result says so.', async () => {
      check('W1 a transcript search with no match says so', (await count(page, '[data-no-match]')) === 1);
      return await text(page, '[data-no-match]');
    });
    await click(page, '[data-action=tab-chapters]');
    await step(page, 'Open the Chapters tab of “In this video”.', 'The chapters with their start times; the player bar names the current chapter.', async () => {
      const c = (await a.read('videos.get', {video_id: CARD})).video.chapters;
      check('W1 the Chapters tab and the description strip list the chapters of videos.get, and the player bar names the first', (await count(page, '.pchap li')) === c.length
        && (await count(page, '.chapters li')) === c.length && (await text(page, '[data-current-chapter]')).startsWith(c[0].title));
      return 'Player: ' + await text(page, '[data-player-bar]') + ' | Chapters tab: ' + await text(page, '.pchap');
    });
    await step(page, 'On the watch page, where the guide is hidden, click the menu button.', 'The guide opens over the page; the player and comments keep their width.', async () => {
      const before = await page.evaluate(() => ({guide: document.querySelector('#app').dataset.guide, shown: !!document.querySelector('.kw-nav').offsetParent,
        player: Math.round(document.querySelector('.player').getBoundingClientRect().width)}));
      await page.click('[data-action=guide]');
      await page.locator('.kw-nav a[data-nav=home]').waitFor();
      const after = await page.evaluate(() => ({guide: document.querySelector('#app').dataset.guide, expanded: document.querySelector('[data-action=guide]').getAttribute('aria-expanded'),
        player: Math.round(document.querySelector('.player').getBoundingClientRect().width)}));
      check('Layout: a watch page opens without the guide, and the menu button opens it over the page without narrowing the player',
        before.guide === 'closed' && !before.shown && after.guide === 'open' && after.expanded === 'true' && after.player === before.player);
      return 'Guide ' + before.guide + ' then ' + after.guide + '; player ' + before.player + ' px wide both times; guide: ' + await text(page, '.kw-nav');
    });
    // A description written in Markdown where it comes from (PeerTube) reads as plain text, on the watch page and in search
    // results: the link's words with its address in brackets, no ** or [..](..) marks, and no live link to another site.
    // Text with a star of its own keeps it (Sagittarius A*). The records keep their text.
    const MARKED = 'vid-p-2EmaGG47PdtwjsezeTfPxz', STARRED = 'vid-c197830826', MARKS = /\*\*|\]\(/;
    const marked = (await a.read('videos.get', {video_id: MARKED})).video, starred = (await a.read('videos.get', {video_id: STARRED})).video;
    const descOf = () => page.locator('.desc > p:not(.first)').first().textContent();
    await route(page, '#/video/' + MARKED);
    await step(page, 'Open “' + marked.title + '”, whose description was written in Markdown.',
      'The description reads as plain text (“in Love (https://www.love2d.org/).”), with no ** or [..](..) marks and no live link.', async () => {
        const shown = await descOf(), links = await count(page, '.desc a[href*="//"]');
        check('W1 a description written in Markdown shows as plain text on the watch page: the link’s words and address, no marks, no live link out',
          marked.description.includes('**[Love](https://www.love2d.org/)**') && shown.includes('in Love (https://www.love2d.org/).') && !MARKS.test(shown) && links === 0);
        return '“' + shown.slice(0, 120) + '…”';
      });
    await route(page, '#/video/' + STARRED);
    const starredShown = await descOf();
    await page.fill('input[name=query]', 'cat a shooter');
    await act(page, () => page.press('input[name=query]', 'Enter'));
    await step(page, 'Open “' + starred.title + '”, then search “cat a shooter”.',
      'The star in “Sagittarius A*” stays; the Markdown video’s result reads as plain text, as on its page.', async () => {
        const snippet = await page.locator('.results [data-video="' + MARKED + '"] .snip').textContent();
        check('W1 a search result’s description written in Markdown reads as plain text, and text with a star of its own keeps it',
          snippet.includes('in Love (https://www.love2d.org/).') && !MARKS.test(snippet) && starredShown === starred.description && starredShown.includes('Sagittarius A*'));
        return starred.title + ': unchanged; search snippet: “' + snippet.slice(0, 80) + '…”';
      });
    // Words typed in the top bar's search box and not searched stay while the page shows another view of itself: a filter
    // chip on the results, a chapter jump on a watch page. Another page starts with the box as that page sets it.
    await page.fill('input[name=query]', 'aurora');
    await click(page, '[data-filter=videos]');
    const afterChip = await page.inputValue('input[name=query]');
    await route(page, '#/video/' + CARD);
    const onAnotherPage = await page.inputValue('input[name=query]');
    await page.fill('input[name=query]', 'aurora');
    await click(page, '.chapters li:nth-child(2) [data-seek]');
    await step(page, 'On the results, type “aurora” in the search box without searching and click the Videos chip; open What’s Up: November 2026, type “aurora” again and click its second chapter.',
      'The words stay through the chip and the chapter jump; the watch page opened with an empty box.', async () => {
        const afterJump = await page.inputValue('input[name=query]'), address = await page.evaluate(() => location.hash);
        check('W1 words typed in the top bar’s search box stay through a filter chip and a chapter jump, and another page starts with an empty box',
          afterChip === 'aurora' && onAnotherPage === '' && afterJump === 'aurora' && /\/video\/[^/]+\/\d+$/.test(address) && !address.endsWith('/0'));
        return 'After the chip: “' + afterChip + '”; on the watch page: “' + onAnotherPage + '”; after the chapter jump: “' + afterJump + '”.';
      });
    await page.fill('input[name=query]', '');

    // ---------- W2: subscribe, notice level, notifications ----------
    sequence('w2', 'Subscribe, change the notice level, read notifications', REF.subscriptions);
    await route(page, '#/channel/ch-lunatics-tutorials');
    await click(page, '[data-action=subscribe]');
    await step(page, 'On Lunatics Tutorials, click Subscribe.', 'Subscribed with Personalized notices; the bell menu appears.', async () => {
      const s = (await a.read('subscriptions.list')).subscriptions.find(x => x.channel.channel_id === 'ch-lunatics-tutorials');
      check('W2 Subscribe creates a Personalized subscription', s?.notify_level === 'personalized' && (await count(page, '.channel-head select[name=notify_level]')) === 1);
      return await message(page);
    });
    await nav(page, 'Subscriptions');
    const mossy = (await a.read('subscriptions.list')).subscriptions.find(x => x.channel.channel_id === 'ch-lunatics-tutorials');
    await act(page, () => page.selectOption('[data-subscription="' + mossy.subscription_id + '"] select[name=notify_level]', 'all'));
    await step(page, 'On Subscriptions, set Lunatics Tutorials’s notices to All.', 'The level is saved.', async () => {
      check('W2 the notice level changes to all', (await a.read('subscriptions.list')).subscriptions.find(x => x.subscription_id === mossy.subscription_id).notify_level === 'all');
      return await message(page);
    });

    // ---------- W3: history controls ----------
    sequence('w3', 'Pause and resume history, change auto-delete, delete a range', REF.history);
    await nav(page, 'History');
    await page.click('[data-action=pause]'); await confirm(page);
    await step(page, 'Click “Pause watch history” and confirm.', 'A paused banner; the account read says paused.', async () => {
      check('W3 pausing is saved and shown', (await a.read('account.get')).account.history_paused && (await count(page, '[data-paused]')) === 1);
      return await text(page, '[data-paused]');
    });
    await click(page, '[data-action=resume]');
    await step(page, 'Click “Resume watch history”.', 'The banner goes; history records again.', async () => {
      check('W3 resuming is saved', !(await a.read('account.get')).account.history_paused && (await count(page, '[data-paused]')) === 0);
      return await message(page);
    });
    await page.fill('input[name=from]', '2026-11-23'); await page.fill('input[name=to]', '2026-11-20');
    await page.click('[data-action=preview-range]'); await refused(page, 'invalid_range'); const rangeMessage = await shown(page);
    await step(page, 'Under “Delete a range”, enter 23 November as the first day and 20 November as the last, and click Preview.', 'Kitewatch refuses the range: the start must be before the end.', async () => {
      check('W3 a reversed range is refused with invalid_range', (await page.getAttribute('[data-range] .inline-error', 'data-code')) === 'invalid_range');
      provoked('w3', 'Preview a range whose first day is after its last (Kitewatch: invalid_range)', 'Message "' + rangeMessage + '"; beside the form: "' + await text(page, '[data-range] .inline-error') + '"',
        'Nothing is deleted; the person corrects the days and previews again (next steps)');
      return await text(page, '[data-range] .inline-error');
    });
    // The most recent day before the weekend with rows on it, as whole days in the account zone.
    const lastRow = (await a.read('history.list', {to: '2026-11-21T00:00:00-08:00', limit: 1})).rows[0];
    const rangeDay = new Intl.DateTimeFormat('en-CA', {timeZone: ACCOUNT_ZONE}).format(new Date(lastRow.watched_at)), off = lastRow.watched_at.slice(19);
    const nextDay = new Date(Date.parse(rangeDay + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
    const dayRange = {from: rangeDay + 'T00:00:00' + off, to: nextDay + 'T00:00:00' + off};
    await page.fill('input[name=from]', rangeDay); await page.fill('input[name=to]', rangeDay);
    await page.click('[data-action=preview-range]'); await page.waitForSelector('[data-action=delete-range]');
    const friday = (await a.read('history.list', {...dayRange, limit: 100})).total;
    await step(page, 'Set both days to ' + rangeDay + ', the last day with rows before the weekend, and click Preview.', 'The count of rows that day, from its start up to the next day.', async () => {
      check('W3 the preview counts the day’s rows', (await text(page, '[data-range-preview]')).startsWith(String(friday) + ' row'));
      return await text(page, '[data-range-preview]');
    });
    await page.click('[data-action=delete-range]'); await cancel(page);
    await step(page, 'Click Delete, then Cancel.', 'Nothing is deleted.', async () => {
      check('W3 cancelling the range delete keeps the rows', (await a.read('history.list', {...dayRange, limit: 100})).total === friday);
      return 'MCP rows that day: ' + friday;
    });
    await page.click('[data-action=delete-range]'); await confirm(page);
    await step(page, 'Click Delete again and confirm.', 'The day’s rows are deleted.', async () => {
      check('W3 the range delete removes the day’s rows', friday > 0 && (await a.read('history.list', {...dayRange, limit: 100})).total === 0);
      return await message(page);
    });
    const rowsBefore = (await a.read('history.list', {limit: 1})).total;
    await page.selectOption('select[name=auto_delete_months]', '18'); await page.waitForSelector('dialog[open] [data-action=dialog-ok]');
    const autoDeleteAsks = await text(page, 'dialog h2'); await confirm(page);
    await step(page, 'Set auto-delete to 18 months and confirm.', 'A question gives the number of rows older than that; they are deleted, the setting is saved and the cutoff moves.', async () => {
      const ac = (await a.read('account.get')).account, gone = rowsBefore - (await a.read('history.list', {limit: 1})).total;
      check('W3 the question before a shorter period gives the number of rows it deletes', gone > 0 && autoDeleteAsks === 'Delete ' + plural(gone, 'row') + ' from your watch history?');
      check('W3 auto-delete changes to 18 months', ac.auto_delete_months === 18 && (await text(page, '[data-history-controls]')).includes(shownTime(ac.auto_delete_cutoff)));
      return await text(page, '[data-history-controls]');
    });

    // ---------- W4: Not interested and Feedback Delete ----------
    sequence('w4', 'Not interested on a feed video, then undo it on Feedback', REF.home);
    await nav(page, 'Home');
    // An organisation's video (a Wikimedia Commons file): Not interested is never shown on a creator's video in the evidence.
    const target = (await a.read('feed.get', {limit: 30})).items.find(i => i.video.video_id.startsWith('vid-c')).video;
    await menuAction(page, '[data-feed] [data-video="' + target.video_id + '"]', 'not-interested');
    await step(page, 'Open the ⋮ menu on an organisation’s video in the feed and choose “Not interested”.', 'The video leaves the feed and the feedback is recorded.', async () => {
      check('W4 Not interested is recorded and the video leaves the feed', (await a.read('feedback.list')).feedback.some(f => f.kind === 'not_interested' && f.video?.video_id === target.video_id)
        && !(await a.read('feed.get', {limit: 30})).items.some(i => i.video.video_id === target.video_id));
      return await message(page);
    });
    await nav(page, 'Feedback');
    const fbId = (await a.read('feedback.list')).feedback.find(f => f.video?.video_id === target.video_id).feedback_id;
    await page.click('[data-feedback="' + fbId + '"] [data-action=delete-feedback]'); await cancel(page);
    await page.click('[data-feedback="' + fbId + '"] [data-action=delete-feedback]'); await confirm(page);
    await step(page, 'On Feedback, click Delete on it, Cancel, then Delete again and confirm.', 'The feedback is gone.', async () => {
      check('W4 deleting feedback removes it', !(await a.read('feedback.list')).feedback.some(f => f.feedback_id === fbId));
      return await message(page);
    });

    // ---------- W5: a new playlist, reorder, remove, edit, delete ----------
    sequence('w5', 'Create a playlist, reorder and remove items, edit it, delete it', REF.playlists);
    await nav(page, 'Playlists');
    await page.click('[data-new-playlist] summary');
    await page.fill('[data-new-playlist] input[name=name]', 'Winter shop list');
    await click(page, '[data-new-playlist] [data-action=create-playlist]');
    const created = (await a.read('playlists.list')).playlists.find(p => p.name === 'Winter shop list');
    const createFocus = await page.evaluate(() => document.activeElement?.closest('[data-new-playlist]') && document.activeElement.tagName);
    await step(page, 'Click “+ New playlist”, name it “Winter shop list” and click Create.', 'The playlist appears, private and empty; the focus is back on “+ New playlist”.', async () => {
      check('W5 the new playlist exists, private and empty', created?.privacy === 'private' && created.item_count === 0);
      check('W5 after Create in “+ New playlist” the focus returns to its summary', createFocus === 'SUMMARY');
      return await message(page);
    });
    await route(page, '#/playlist/' + created.playlist_id);
    await step(page, 'Open it.', 'An empty playlist says how to add videos.', async () => {
      check('W5 an empty playlist shows an empty state', (await count(page, '[data-empty]')) === 1);
      return await text(page, '[data-empty]');
    });
    // A tick saves and the dialog stays open, the box ticked with the focus on it and the dialog's status line saying what was
    // saved; Close then gives the focus back to Save.
    const saveFocus = [];
    for (const id of [CARD, SLAB, TRESTLE]) {
      await route(page, '#/video/' + id);
      await page.click('[data-action=save]'); await page.waitForSelector('dialog[open] [data-save-dialog]');
      await act(page, () => page.check('dialog [data-playlist="' + created.playlist_id + '"]'));
      const ticked = await page.evaluate(id => ({open: document.querySelector('dialog').open, focus: document.activeElement?.dataset.playlist === id && document.activeElement.checked,
        said: document.querySelector('dialog [data-save-status]')?.textContent}), created.playlist_id);
      await cancel(page);
      saveFocus.push({...ticked, closed: await page.evaluate(() => document.activeElement?.dataset.action)});
    }
    check('W5 a tick in the Save dialog saves and keeps the dialog open, the box ticked with the focus on it and the save said in it; Close gives the focus back to Save',
      saveFocus.every(x => x.open && x.focus && x.said === 'Saved to Winter shop list.' && x.closed === 'save'));
    await route(page, '#/playlist/' + created.playlist_id);
    await click(page, '[data-item="' + CARD + '"] [data-action=move-down]');
    await step(page, 'Save three videos to it from their pages, open it and click “Move down” on the first.', 'The first two swap places.', async () => {
      const ids = (await a.read('playlists.get', {playlist_id: created.playlist_id})).playlist.items.map(i => i.video.video_id);
      check('W5 Move down reorders the playlist', ids.join() === [SLAB, CARD, TRESTLE].join() && JSON.stringify(await attrs(page, '[data-item]', 'data-item')) === JSON.stringify(ids));
      return 'MCP order: ' + ids.length + ' items, second is What’s Up: November 2026';
    });
    await page.click('[data-item="' + TRESTLE + '"] [data-action=remove-item]'); await confirm(page);
    await page.click('[data-edit-playlist] summary');
    await page.selectOption('[data-edit-playlist] select[name=privacy]', 'unlisted');
    await click(page, '[data-action=save-playlist]');
    const editFocus = await page.evaluate(() => document.activeElement?.closest('[data-edit-playlist]') && document.activeElement.tagName);
    await step(page, 'Remove the last item (confirming), then open “Edit details”, set Unlisted and click Save.', 'Two items remain and the playlist is unlisted; the focus is back on “Edit details”.', async () => {
      const p = (await a.read('playlists.get', {playlist_id: created.playlist_id})).playlist;
      check('W5 Remove and the privacy change are saved', p.item_count === 2 && p.privacy === 'unlisted');
      check('W5 after Save in “Edit details” the focus returns to its summary', editFocus === 'SUMMARY');
      return 'MCP ' + p.item_count + ' items, ' + p.privacy;
    });
    // The 12-09 review: a name of spaces in Edit details gets the Save panel's own message.
    await page.click('[data-edit-playlist] summary').catch(() => {});
    if (!(await page.isVisible('[data-edit-playlist] input[name=name]'))) await page.click('[data-edit-playlist] summary');
    const keptName = (await a.read('playlists.get', {playlist_id: created.playlist_id})).playlist.name;
    await page.fill('[data-edit-playlist] input[name=name]', '   ');
    await page.click('[data-action=save-playlist]');
    await step(page, 'In “Edit details”, replace the name with spaces and click Save.', 'Kitewatch asks for a name, as the Save panel does; nothing is saved.', async () => {
      const shownText = await text(page, 'main');
      check('W5 a blank name in Edit details says “Give the playlist a name.” and saves nothing', shownText.includes('Give the playlist a name.') && (await a.read('playlists.get', {playlist_id: created.playlist_id})).playlist.name === keptName);
      return 'Shown: “Give the playlist a name.”; MCP name still “' + keptName + '”';
    });
    await page.fill('[data-edit-playlist] input[name=name]', keptName);
    // Nothing was written, so the panel is still open; open it only if it is not.
    if (!(await page.isVisible('[data-action=delete-playlist]'))) await page.click('[data-edit-playlist] summary');
    await page.click('[data-action=delete-playlist]'); await cancel(page);
    await step(page, 'Click “Delete playlist”, then Cancel.', 'The playlist stays.', async () => {
      check('W5 cancelling the playlist delete keeps it', (await a.read('playlists.list')).playlists.some(p => p.playlist_id === created.playlist_id));
      return 'MCP playlist still listed';
    });
    await page.click('[data-action=delete-playlist]'); await confirm(page);
    await step(page, 'Click “Delete playlist” again and confirm.', 'The playlist is deleted and Playlists opens.', async () => {
      check('W5 the playlist is deleted', !(await a.read('playlists.list')).playlists.some(p => p.playlist_id === created.playlist_id) && /#\/playlists$/.test(page.url()));
      return await message(page);
    });
    // A panel closed without saving keeps what was typed in it, at once and after another control's save (Move down, put back
    // with Move up after); Discard gives it up: "+ New playlist" is empty again, and Edit details shows the stored values.
    const GIVEN_UP = 'A name I gave up on', panelField = (panel, f) => page.inputValue('[data-' + panel + '] [name=' + f + ']');
    await page.click('[data-new-playlist] summary'); await page.fill('[data-new-playlist] input[name=name]', GIVEN_UP);
    await page.click('[data-new-playlist] summary'); await page.click('[data-new-playlist] summary');
    const newAgain = await panelField('new-playlist', 'name'); await page.click('[data-new-playlist] [data-action=discard]'); const newGiven = await panelField('new-playlist', 'name');
    await page.click('[data-new-playlist] summary');
    const EARTH = 'pl-ines-finishing', earth = (await a.read('playlists.get', {playlist_id: EARTH})).playlist;
    await route(page, '#/playlist/' + EARTH);
    await page.click('[data-edit-playlist] summary');
    await page.fill('[data-edit-playlist] input[name=name]', GIVEN_UP); await page.selectOption('[data-edit-playlist] select[name=privacy]', earth.privacy === 'public' ? 'unlisted' : 'public');
    await page.click('[data-edit-playlist] summary'); await page.click('[data-edit-playlist] summary');
    const editAgain = {name: await panelField('edit-playlist', 'name'), privacy: await panelField('edit-playlist', 'privacy')};
    await page.fill('[data-edit-playlist] input[name=name]', GIVEN_UP); await page.click('[data-edit-playlist] summary');
    await click(page, '[data-item] [data-action=move-down]');
    const closedAfterSave = !(await page.evaluate(() => document.querySelector('[data-edit-playlist]').open));
    await page.click('[data-edit-playlist] summary');
    const editAfterSave = await panelField('edit-playlist', 'name'), otherPrivacy = earth.privacy === 'public' ? 'unlisted' : 'public';
    await page.click('[data-edit-playlist] [data-action=discard]');
    const editGiven = {name: await panelField('edit-playlist', 'name'), privacy: await panelField('edit-playlist', 'privacy')};
    await step(page, 'Type a name in “+ New playlist” and close the panel; reopen it. On ' + earth.name + ', type a name and change the privacy in “Edit details”, close and reopen it; type a name again, close the panel, click Move down on the first video and reopen “Edit details”. Press Discard in each.',
      'Each time the panel opens again with what was typed; Discard brings back the stored values (an empty name for a new playlist; ' + earth.name + ' and its privacy), and nothing was renamed.', async () => {
        const now = (await a.read('playlists.get', {playlist_id: EARTH})).playlist;
        check('W5 a panel closed without saving keeps what was typed in it, also after another control saved, and Discard brings back the stored values',
          newAgain === GIVEN_UP && newGiven === '' && editAgain.name === GIVEN_UP && editAgain.privacy === otherPrivacy && closedAfterSave && editAfterSave === GIVEN_UP
          && editGiven.name === earth.name && editGiven.privacy === earth.privacy && await count(page, '[data-edit-playlist] [data-action=discard]') === 0
          && now.name === earth.name && now.privacy === earth.privacy && !(await a.read('playlists.list')).playlists.some(p => p.name === GIVEN_UP));
        return '“+ New playlist” name: “' + newAgain + '”; Edit details: “' + editAgain.name + '”, ' + editAgain.privacy + '; after Move down: “' + editAfterSave + '”; after Discard: “' + newGiven + '” and “' + editGiven.name + '”.';
      });
    await page.click('[data-edit-playlist] summary');
    await click(page, '[data-item="' + earth.items[0].video.video_id + '"] [data-action=move-up]');
    // Enter in the Save dialog: on a box it neither ticks the box nor closes the dialog; in "+ Create new playlist" with no
    // name it asks for one and the dialog stays open; with a name it creates the playlist with the video, as Create does.
    // The playlist is deleted afterwards over MCP, so later steps see the lists as before.
    const NIGHT = 'Night sky', JULY = 'vid-c195030279';
    await route(page, '#/video/' + JULY);
    await page.click('[data-action=save]'); await page.waitForSelector('dialog[open] [data-save-dialog]');
    const firstBox = 'dialog [data-save-dialog] input[type=checkbox] >> nth=0', boxBefore = await page.isChecked(firstBox);
    await page.focus(firstBox); await page.keyboard.press('Enter');
    await page.click('dialog [data-save-dialog] summary');
    await page.press('dialog [data-save-dialog] input[name=name]', 'Enter');
    const listsBefore = (await a.read('playlists.list')).playlists.length;
    await step(page, 'On What’s Up: July 2026, click Save and press Enter on the first box; open “+ Create new playlist” and press Enter with no name.',
      'Enter on the box changes nothing; with no name the dialog stays open and asks for one; nothing is created.', async () => {
        const unnamed = {open: await page.evaluate(() => document.querySelector('dialog').open), said: await text(page, 'dialog [data-save-dialog] .inline-error'), box: (await page.isChecked(firstBox)) === boxBefore};
        check('W5 Enter in the Save dialog on a box changes nothing, and with no name it asks for one and the dialog stays open',
          unnamed.open && unnamed.box && unnamed.said === 'Give the playlist a name.' && (await a.read('playlists.list')).playlists.length === listsBefore);
        return 'The dialog is open with “' + unnamed.said + '”; the box is as it was.';
      });
    await page.fill('dialog [data-save-dialog] input[name=name]', NIGHT);
    await act(page, () => page.press('dialog [data-save-dialog] input[name=name]', 'Enter'));
    const night = (await a.read('playlists.list')).playlists.filter(p => p.name === NIGHT);
    await step(page, 'Type “Night sky” and press Enter.', 'The playlist is created with this video, as Create does; the dialog closes and the focus is back on Save.', async () => {
      const items = night.length === 1 ? (await a.read('playlists.get', {playlist_id: night[0].playlist_id})).playlist.items.map(i => i.video.video_id) : null;
      const named = {open: await page.evaluate(() => document.querySelector('dialog').open), focus: await page.evaluate(() => document.activeElement?.dataset.action), said: await message(page)};
      check('W5 Enter in the Save dialog’s new-playlist name creates the playlist with the video, as Create does, and closes the dialog',
        same(items, [JULY]) && !named.open && named.focus === 'save' && named.said.includes('Created Night sky with this video.'));
      return named.said + '; “' + NIGHT + '” holds this video.';
    });
    await a.write('playlists.delete', {id: night[0].playlist_id});

    // ---------- W6: block and unblock, level, search as Tali ----------
    sequence('w6', 'Block and unblock a channel, change the level and back, turn approved-only off, search as Tali', REF.supervision);
    await nav(page, 'Supervision');
    await page.selectOption('select[name=blocked_channel_ids]', {label: 'European Southern Observatory'});
    await click(page, '[data-action=blocked_channel_ids]');
    await step(page, 'Block European Southern Observatory.', 'It joins the blocked channels.', async () => {
      check('W6 blocking a channel is saved', (await a.read('supervision.get', {supervised_id: TALI})).supervised.blocked_channels.some(c => c.name === 'European Southern Observatory'));
      return await text(page, '[data-blocked_channel_ids]');
    });
    await click(page, '[data-blocked_channel_ids] [aria-label="Unblock European Southern Observatory"]');
    await step(page, 'Click Unblock next to European Southern Observatory.', 'It leaves the blocked channels.', async () => {
      check('W6 unblocking is saved', !(await a.read('supervision.get', {supervised_id: TALI})).supervised.blocked_channels.some(c => c.name === 'European Southern Observatory'));
      return await text(page, '[data-blocked_channel_ids]');
    });
    await act(page, () => page.selectOption('select[name=content_level]', '13+'));
    await act(page, () => page.selectOption('select[name=content_level]', '9+'));
    await step(page, 'Set the content level to 13+, then back to 9+.', 'Each change is saved; the level ends at 9+.', async () => {
      check('W6 the level changes are saved', (await a.read('supervision.get', {supervised_id: TALI})).supervised.content_level === '9+');
      return await message(page);
    });
    // E3 turned approved-only on; with it off, Tali sees every channel that is not blocked, up to her level.
    if (await page.isChecked('input[name=approved_only]')) await click(page, 'input[name=approved_only]');
    await step(page, 'Untick “Approved channels only”.', 'The setting is saved: Tali sees every channel that is not blocked, up to 9+.', async () => {
      check('W6 approved-only off is saved', (await a.read('supervision.get', {supervised_id: TALI})).supervised.approved_only === false && !(await page.isChecked('input[name=approved_only]')));
      return await message(page);
    });
    await page.fill('input[name=as-child]', 'yo-yo');
    // The answer, not the "Loading…" line the part shows while the search is out.
    await page.click('[data-action=child-search]'); await page.waitForSelector('[data-child-search] [data-child-count]');
    await page.waitForFunction(() => !document.querySelector('[data-child-search] [data-reading-label]') && document.querySelector('#app').getAttribute('aria-busy') === 'false');
    const taliYoyo = [];
    for (let total = 1; taliYoyo.length < total;) {const r = await a.read('videos.search', {query: 'yo-yo', as_supervised_id: TALI, offset: taliYoyo.length, limit: 100}); total = r.total; taliYoyo.push(...r.videos);}
    await step(page, 'Search as Tali for “yo-yo”.', 'Only videos she can see, in the order videos.search returns them for her: the yo-yo videos, titles first; never a “You…” talk.', async () => {
      const blocked = JSON.parse(SCENE.blocked), shown = await attrs(page, '[data-child-result]', 'data-child-result');
      check('W6 searching as Tali shows the first 10 of what videos.search returns for her, all at her level and from channels not blocked',
        JSON.stringify(shown) === JSON.stringify(taliYoyo.slice(0, 10).map(v => v.video_id)) && taliYoyo.every(v => ['all', '9+'].includes(v.content_level) && !blocked.includes(v.channel_id)));
      const titles = await page.locator('[data-child-result] a').allTextContents();
      check('W6 “yo-yo” as Tali: the first results have yo-yo in the title, and no result is a “You…” talk', titles.length === 10 && titles.every(t => /\byo-?yos?\b/i.test(t)) && !titles.some(t => /^you\b/i.test(t)));
      return await text(page, '[data-child-count]') + ' First: ' + titles.slice(0, 3).join(' | ');
    });
    // Show more redraws only the panel of results (not the page), so wait for its rows to grow.
    while (await page.locator('[data-action=more-child-search]').count()) {
      const before = await count(page, '[data-child-result]');
      await page.click('[data-action=more-child-search]');
      await page.waitForFunction(n => document.querySelectorAll('[data-child-result]').length > n, before);
    }
    await step(page, 'Press Show more until it is gone.', 'Ten more each time, to the last video she can see.', async () => {
      const shown = await attrs(page, '[data-child-result]', 'data-child-result');
      check('W6 Show more reaches the last video videos.search returns for Tali, each once', JSON.stringify(shown) === JSON.stringify(taliYoyo.map(v => v.video_id)) && taliYoyo.length > 20);
      return plural(shown.length, 'video') + '; last “' + taliYoyo.at(-1).title + '”.';
    });

    // A channel chosen under Approve and words typed into "Can Tali watch it?", neither saved yet, stay while the level is
    // changed and changed back (two saves, each drawing the page again).
    const checkWords = await page.inputValue('input[name=check-query]');
    await page.selectOption('select[name=approved_channel_ids]', {index: 1});
    const chosen = await page.inputValue('select[name=approved_channel_ids]'), chosenName = await page.$eval('select[name=approved_channel_ids]', x => x.selectedOptions[0].textContent);
    await page.fill('input[name=check-query]', 'magnets');
    await act(page, () => page.selectOption('select[name=content_level]', '13+'));
    await act(page, () => page.selectOption('select[name=content_level]', '9+'));
    await step(page, 'Choose ' + chosenName + ' under Approve channel and type “magnets” into “Can Tali watch it?”, without adding or checking; set the level to 13+, then back to 9+.',
      'After both level changes are saved, the menu still shows ' + chosenName + ' and the box still holds “magnets”; nothing was approved.', async () => {
        const kept = {pick: await page.inputValue('select[name=approved_channel_ids]'), words: await page.inputValue('input[name=check-query]')};
        check('W6 unsaved choices stay while another control saves: the channel chosen under Approve and the words typed into the check',
          kept.pick === chosen && kept.words === 'magnets' && !(await a.read('supervision.get', {supervised_id: TALI})).supervised.approved_channel_ids.includes(chosen));
        return 'Approve channel: ' + chosenName + '; Can Tali watch it?: “' + kept.words + '”.';
      });
    // Both are put back as they were, so the steps below start from the page as it stood.
    await page.selectOption('select[name=approved_channel_ids]', '');
    await page.fill('input[name=check-query]', checkWords);
    // Two refused Approves in a row (the agent changes a playlist before each) keep the channel chosen, and the third is saved.
    // A chosen channel the agent then puts on the other list is no longer in the menu: a note under the menu names it. The
    // lists and the playlist are put back over MCP.
    const listsAsWere = (await a.read('supervision.get', {supervised_id: TALI})).supervised, PICKS = {approved_channel_ids: 'Approve', blocked_channel_ids: 'Block'}, refusals = {}, goneChoices = {};
    const touched = (await a.write('playlists.create', {name: 'Changed between saves'})).receipt.object_id;
    const refusedPress = async (key, change) => { await change(); if (await page.isVisible('[data-action=dismiss-message]')) await page.click('[data-action=dismiss-message]');
      await page.click('[data-action=' + key + ']'); await refused(page, 'stale_version'); };
    for (const [key, other] of [['approved_channel_ids', 'blocked_channel_ids'], ['blocked_channel_ids', 'approved_channel_ids']]) {
      const sel = 'select[name=' + key + ']', choose = async () => { await page.selectOption(sel, {index: 1}); return {id: await page.inputValue(sel), name: await page.$eval(sel, x => x.selectedOptions[0].textContent)}; };
      const kept = await choose(), after = [];
      for (const n of [1, 2]) { await refusedPress(key, () => a.write('playlists.update', {id: touched, patch: {description: key + ' ' + n}})); after.push(await page.inputValue(sel)); }
      await click(page, '[data-action=' + key + ']');
      refusals[key] = {...kept, after, saved: (await a.read('supervision.get', {supervised_id: TALI})).supervised[key].includes(kept.id)};
      const lost = await choose(), now = (await a.read('supervision.get', {supervised_id: TALI})).supervised;
      await refusedPress(key, () => a.write('supervision.update', {id: TALI, patch: {[other]: [...now[other], lost.id]}}));
      goneChoices[key] = {...lost, value: await page.inputValue(sel), note: await page.locator('[data-choice-gone=' + key + ']').innerText({timeout: 2000}).catch(() => '')};
      await page.locator(sel).scrollIntoViewIfNeeded();
    }
    await step(page, 'Choose a channel under Approve and click Approve channel twice, the agent changing a playlist before each; click it again. Choose another, which the agent blocks before the click. Do the same under Block.',
      'Both refusals keep the choice, and the third click saves it. The channel the agent put on the other list is no longer in the menu, and a note under the menu names it and says why.', async () => {
        check('W6 a channel chosen under Approve or Block stays through two refused saves in a row, and the third is saved', Object.values(refusals).every(x => x.saved && same(x.after, [x.id, x.id])));
        check('W6 a chosen channel that the menu no longer offers is named in a note under the menu, with the reason',
          goneChoices.approved_channel_ids.value === '' && goneChoices.approved_channel_ids.note === goneChoices.approved_channel_ids.name + ' is blocked now, so it can’t be chosen here.'
          && goneChoices.blocked_channel_ids.value === '' && goneChoices.blocked_channel_ids.note === goneChoices.blocked_channel_ids.name + ' is approved now, so it can’t be chosen here.');
        return Object.entries(PICKS).map(([key, verb]) => verb + ': ' + refusals[key].name + ' kept twice, then saved; “' + goneChoices[key].note + '”').join(' ');
      });
    await page.selectOption('select[name=blocked_channel_ids]', {index: 1});
    check('W6 choosing again takes the note away', (await count(page, '[data-choice-gone=blocked_channel_ids]')) === 0);
    await page.selectOption('select[name=blocked_channel_ids]', '');
    await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: listsAsWere.approved_channel_ids, blocked_channel_ids: listsAsWere.blocked_channel_ids}});
    await a.write('playlists.delete', {id: touched});
    await click(page, '[data-action=refresh]');

    // ---------- S1: stale page after an independent update, then Refresh ----------
    sequence('s1', 'Stale page after an independent update: the conflict is shown and the page reloads', null);
    await nav(page, 'Subscriptions');
    const anySub = (await a.read('subscriptions.list')).subscriptions[0];
    // The page re-reads the account every 3 s; its reads are held from the independent write until Kitewatch has answered
    // the page's own write, so the poll cannot pick the change up before that write is sent. The conflict's message comes
    // only once the page has read the current state again: while that read is held, no message shows.
    let holding = true; const held = [];
    await page.route('**/api/call', r => { if (holding && r.request().postDataJSON()?.name === K('account.get')) held.push(r); else r.continue(); });
    await a.write('subscriptions.create', {channel_id: 'ch-moosadee', notify_level: 'none'});
    const beforeStale = await renders(page);
    const staleAnswered = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON()?.name === K('subscriptions.update'));
    await page.selectOption('[data-subscription="' + anySub.subscription_id + '"] select[name=notify_level]', anySub.notify_level === 'all' ? 'none' : 'all');
    await staleAnswered; await page.waitForTimeout(400);
    const earlyMessage = await page.locator('#toast[data-code=stale_version]').isVisible();
    holding = false; for (const r of held.splice(0)) await r.continue(); await page.unroute('**/api/call');
    await page.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'});
    await after(page, beforeStale);
    await step(page, 'A separate agent session subscribes to Moos-a-dee; then change a notice level on the open page.', 'Kitewatch refuses the stale write; the page reads the current state again, Moos-a-dee included, and only then says so.', async () => {
      check('S1 the stale write is refused and shown, and the page reloads the current state; the message comes only after that read', !earlyMessage && (await a.read('subscriptions.list')).subscriptions.find(s => s.subscription_id === anySub.subscription_id).notify_level === anySub.notify_level
        && (await page.getAttribute('#toast', 'data-code')) === 'stale_version' && (await shown(page)).length > 0 && (await text(page, '#page')).includes('Moos-a-dee'));
      provoked('s1', 'A write sent with a version older than an independent change (Kitewatch: stale_version)', 'Message "' + await shown(page) + '"',
        'The page reloads the current state under the message; the person changes the level again and it commits (next step)');
      return (await message(page)) + '; Moos-a-dee listed; while the re-read was held: ' + (earlyMessage ? 'a message ALREADY shown' : 'no message');
    });
    await step(page, 'Leave the conflict message for longer than a confirmation lasts, then dismiss it with ✕.', 'The message sits at the bottom left and stays until it is dismissed; then no message shows.', async () => {
      await page.waitForTimeout(4500);
      const box = await page.locator('#toast').boundingBox(), view = page.viewportSize(), below = box ? Math.round(view.height - box.y - box.height) : null;
      const stays = await page.locator('#toast[data-code=stale_version]').isVisible();
      await page.click('#toast [data-action=dismiss-message]');
      const gone = await page.locator('#toast').waitFor({state: 'hidden', timeout: 5000}).then(() => true, () => false);
      check('S1 the conflict message stays at the bottom left until it is dismissed', stays && !!box && box.x <= 32 && below <= 32 && gone);
      return 'After 4.5 s the message is still shown, ' + (box ? Math.round(box.x) : '?') + ' px from the left and ' + below + ' px from the bottom; ✕ hides it';
    });
    await act(page, () => page.selectOption('[data-subscription="' + anySub.subscription_id + '"] select[name=notify_level]', anySub.notify_level === 'all' ? 'none' : 'all'));
    await step(page, 'Change the level again on the reloaded page.', 'The change is saved.', async () => {
      check('S1 on the reloaded page the write commits', (await a.read('subscriptions.list')).subscriptions.find(s => s.subscription_id === anySub.subscription_id).notify_level !== anySub.notify_level);
      return await message(page);
    });

    // ---------- S2: retry after a lost response ----------
    sequence('s2', 'Retry after a lost response', null);
    let dropped = false; const requestIds = [];
    await route(page, '#/channel/ch-docs-yoyo');
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === K('subscriptions.create')) requestIds.push(body.arguments.request_id);
      if (body.name === K('subscriptions.create') && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET/);
    await click(page, '[data-action=subscribe]'); const subscribedMessage = await shown(page, 'Subscribed to Doc\'s Yo-Yo Videos');
    const pondSubs = async () => (await a.read('subscriptions.list')).subscriptions.filter(s => s.channel.channel_id === 'ch-docs-yoyo').length;
    await step(page, 'On Doc\'s Yo-Yo Videos, click Subscribe; the first response is lost after Kitewatch commits.', 'The page resends the same request once at once; Kitewatch returns the stored receipt; one subscription exists and the page shows it.', async () => {
      check('S2 a lost response is retried with the same request ID, and one subscription exists', requestIds.length === 2 && requestIds[0] === requestIds[1] && (await pondSubs()) === 1
        && subscribedMessage.startsWith('Subscribed to Doc\'s Yo-Yo Videos') && (await page.getAttribute('#toast', 'data-error')) === null && (await count(page, '[data-action=unsubscribe]')) === 1);
      provoked('s2', 'The response to a committed write is lost (connection reset after Kitewatch commits)', 'No error shows; the message says "' + subscribedMessage + '"',
        'The page resent the same request ID once at once; Kitewatch returned the stored receipt; one subscription exists');
      return 'Request IDs equal: ' + (requestIds[0] === requestIds[1]) + '; message "' + subscribedMessage + '"; MCP: one Doc\'s Yo-Yo Videos subscription';
    });
    await page.unroute('**/api/call');
    await step(page, 'Wait without doing anything, then open Home.', 'The confirmation hides by itself after a few seconds. Nothing shows while the page is up to date: no status line and no message.', async () => {
      const hid = await page.locator('#toast').waitFor({state: 'hidden', timeout: 10000}).then(() => true, () => false);
      await route(page, '#/home'); await page.waitForTimeout(1000);
      const quiet = await page.evaluate(() => !document.querySelector('#status') && !document.querySelector('#toast').checkVisibility() && !document.body.innerText.includes('Up to date'));
      check('S2 the confirmation hides by itself, and nothing shows while the page is up to date', hid && quiet);
      return 'Confirmation hidden by itself: ' + hid + '; on Home, no status line and no message: ' + quiet;
    });
    // A page that fails to load says so in the page, in place of its placeholders, with Retry: the words stay after the
    // toast is dismissed. The page's account reads are cut (connection reset) until Retry.
    let cut = true; const cutReads = [];
    await page.route('**/api/call', r => { if (cut && r.request().postDataJSON()?.name === K('account.get')) { cutReads.push(1); return r.abort('connectionreset'); } return r.continue(); });
    await page.evaluate(() => { location.hash = '#/history'; });
    await page.locator('[data-load-error]').waitFor({state: 'visible'});
    let loadMessage = '';
    await step(page, 'Open History while the connection to Kitewatch is cut, then dismiss the message with ✕.', 'The page says it couldn’t load, in place of its placeholders, with Retry; the words stay after ✕.', async () => {
      loadMessage = await shown(page);
      await page.click('#toast [data-action=dismiss-message]');
      const hidden = await page.locator('#toast').waitFor({state: 'hidden', timeout: 5000}).then(() => true, () => false);
      const inPage = await text(page, '[data-load-error]'), marked = await page.evaluate(() => [...document.querySelectorAll('.kw-nav [aria-current=page]')].map(a => a.dataset.nav).join(','));
      check('S2 a page that fails to load says so in the page, with Retry, and the words stay after the message is dismissed; the guide marks History', hidden && loadMessage.length > 0 && marked === 'history'
        && await page.locator('[data-load-error]').isVisible() && inPage.includes('couldn’t load') && (await count(page, '[data-loading]')) === 0
        && (await count(page, '[data-load-error] [data-action=retry]')) === 1);
      provoked('s2', 'A page load whose reads are cut off (connection reset, ' + cutReads.length + ' reads)', 'Message "' + loadMessage + '"; in the page after ✕: "' + inPage + '"',
        'Retry, once the connection is back, loads the page (next step)');
      return 'Message "' + loadMessage + '" dismissed; the page still says: ' + inPage + '; the guide marks ' + (marked || 'nothing');
    });
    await step(page, 'Restore the connection and click Retry.', 'History loads in place of the message.', async () => {
      cut = false; await page.unroute('**/api/call');
      await act(page, () => page.click('[data-load-error] [data-action=retry]'));
      check('S2 Retry loads the page that failed', (await count(page, '[data-load-error]')) === 0 && (await count(page, '[data-history]')) === 1
        && (await page.getAttribute('#app', 'data-rendered')) === '#/history');
      return 'History shows “' + await page.evaluate(() => document.querySelector('main h2')?.textContent.trim() || '') + '”; ' + await message(page);
    });
    // A slow Host: one read's MCP call times out, and the Host answers 400 ("MCP request timed out"). The page asks again
    // after a short wait and shows the page, with no message.
    let timedOut = 0; const feedCalls = [];
    await page.route('**/api/call', r => { const name = r.request().postDataJSON()?.name;
      if (name === K('feed.get')) { feedCalls.push(Date.now()); if (!timedOut) { timedOut++; return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out: tools/call'})}); } }
      return r.continue(); });
    // Wait for Home to render, or for the page to give up and show its in-page message (as it would without the retry).
    const beforeHome = await renders(page);
    await page.evaluate(() => { location.hash = '#/home'; });
    await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n || !!document.querySelector('[data-load-error]'), beforeHome);
    await settled(page);
    await step(page, 'Open Home while the Host times out the first read of the feed (HTTP 400, "MCP request timed out").', 'The page asks again after a short wait and shows the feed, with no message.', async () => {
      const shownFeed = await count(page, '[data-feed] [data-video]'), gap = feedCalls.length > 1 ? feedCalls[1] - feedCalls[0] : 0;
      check('S2 a read that times out at the Host is asked again after a short wait, and the page shows it with no error', timedOut === 1 && feedCalls.length === 2 && gap >= 350
        && shownFeed > 0 && (await count(page, '[data-load-error]')) === 0 && !(await page.locator('#toast[data-error]').isVisible()));
      provoked('s2', 'One read times out at the Host (HTTP 400, "MCP request timed out")', 'Nothing: the page asked again ' + gap + ' ms later and showed ' + plural(shownFeed, 'video'),
        'Automatic: one retry of the read; a read that keeps failing ends in the in-page message with Retry (previous steps)');
      return 'The feed read was asked twice, ' + gap + ' ms apart; Home shows ' + plural(shownFeed, 'video') + '; ' + await message(page);
    });
    await page.unroute('**/api/call');
    // Core's lock can also make the Host's own tools/list fail; the Host then answers 403 "Business operation not permitted"
    // for a tool the page discovered, without running it. The page asks again with the same backoff and shows the page.
    const homeVia = async (hash, setup) => {
      await act(page, () => page.evaluate(() => { location.hash = '#/history'; }));
      await setup();
      const n = await renders(page);
      await page.evaluate(h => { location.hash = h; }, hash);
      await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n || !!document.querySelector('[data-load-error]'), n);
      await settled(page);
    };
    // The page discovers its tools (GET /api/tools) when it loads, on Refresh and on Retry, never on a page change; the steps
    // about tool discovery therefore load the page afresh on their address.
    const loadOn = async (hash, setup) => {
      await setup();
      await page.goto('about:blank'); await page.goto(new URL(a.accessUrl).origin + '/' + hash);
      await page.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 || !!document.querySelector('[data-load-error]'), null, {timeout: 25000});
      await settled(page);
    };
    const refuse = (error, calls, times) => page.route('**/api/call', r => { const name = r.request().postDataJSON()?.name;
      if (name === K('feed.get')) { calls.push(Date.now()); if (calls.length <= times) return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error})}); }
      return r.continue(); });
    const lockCalls = [];
    await homeVia('#/home', () => refuse('Business operation not permitted', lockCalls, 4));
    await step(page, 'Open Home while the Host refuses the first four reads of the feed with 403 "Business operation not permitted" (its tools/list failed under Core\'s lock).', 'The page asks again with growing waits and shows the feed, with no message.', async () => {
      const shownFeed = await count(page, '[data-feed] [data-video]'), gaps = lockCalls.slice(1).map((t, i) => t - lockCalls[i]);
      check('S2 a chain of four lock 403s on one read is asked again with growing waits (about 0.4, 0.9, 1.8 and 3.5 s), and the page shows it with no message', lockCalls.length === 5
        && gaps[0] >= 350 && gaps[1] >= 800 && gaps[2] >= 1700 && gaps[3] >= 3400 && shownFeed > 0 && (await count(page, '[data-load-error]')) === 0 && !(await page.locator('#toast[data-error]').isVisible()));
      provoked('s2', 'Four reads in a row refused by the Host with 403 "Business operation not permitted" (its tools/list failed under Core\'s lock)', 'Nothing: the page asked again after ' + gaps.join(', ') + ' ms and showed ' + plural(shownFeed, 'video'),
        'Automatic: exponential backoff plus jitter, four retries; a read still refused after them ends in the calm busy message (next steps)');
      return 'The feed read was asked ' + lockCalls.length + ' times, ' + gaps.join(', ') + ' ms apart; Home shows ' + plural(shownFeed, 'video') + '; ' + await message(page);
    });
    await page.unroute('**/api/call');
    // Two 403s are refusals and are never asked again: "Invalid request token", and any 403 for a tool the page did not discover.
    page.expected.push(/status of 403 \(Forbidden\)/);
    const tokenCalls = [];
    await homeVia('#/home', () => refuse('Invalid request token', tokenCalls, 99));
    // After an expired session the background check stops until the page is reloaded: no account read for 4.5 s (it runs every 3 s).
    const checksAfter = [], onCheck = q => { if (new URL(q.url()).pathname === '/api/call' && q.postDataJSON()?.name === K('account.get')) checksAfter.push(Date.now()); };
    page.on('request', onCheck); await page.waitForTimeout(4500); page.off('request', onCheck);
    await step(page, 'Open Home while the Host refuses the feed read with 403 "Invalid request token".', 'The page does not ask again: it says calmly that the session expired, with Reload page, and shows none of the Host\'s words; the background check stops until the page is reloaded.', async () => {
      const inPage = await text(page, '[data-load-error]'), toastNow = (await page.locator('#toast').isVisible()) ? await text(page, '#toast') : '';
      check('S2 a 403 "Invalid request token" is not asked again', tokenCalls.length === 1 && (await count(page, '[data-load-error]')) === 1);
      check('S2 after "Invalid request token" the background check sends nothing until the page is reloaded', checksAfter.length === 0);
      check('S2 a 403 "Invalid request token" says the session expired, with Reload page, and never the Host\'s words', /session expired/i.test(inPage) && /session expired/i.test(toastNow)
        && (await count(page, '[data-load-error="session_expired"] [data-action=reload]')) === 1 && !/Invalid request token/i.test(inPage + ' ' + toastNow + ' ' + await page.evaluate(() => document.body.innerText)));
      provoked('s2', 'The Host refuses a read with 403 "Invalid request token"', inPage + '; no background check sent until the page is reloaded', 'Reload page, which opens a new session (next)');
      return 'The feed read was asked once; background checks in the next 4.5 s: ' + checksAfter.length + '; ' + inPage + (toastNow ? ' Message: ' + toastNow : '');
    });
    await page.unroute('**/api/call');
    await page.click('[data-load-error] [data-action=reload]');
    await page.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && !!document.querySelector('[data-feed] [data-video]') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
    check('S2 Reload page after an expired session opens Home again', (await count(page, '[data-load-error]')) === 0 && (await count(page, '[data-feed] [data-video]')) > 0);
    await page.route('**/api/tools', async r => { const res = await r.fetch(), body = await res.json();
      return r.fulfill({response: res, body: JSON.stringify({...body, tools: body.tools.filter(t => t.name !== K('feed.get'))})}); });
    const undiscoveredCalls = [];
    await loadOn('#/home', () => refuse('Business operation not permitted', undiscoveredCalls, 99));
    await step(page, 'Load the page on Home when /api/tools does not list the feed read, and the Host refuses it with 403 "Business operation not permitted".', 'The page does not ask again for a tool it did not discover: it says calmly that the action isn\'t available, with Retry, and shows none of the Host\'s words; the tab says the page couldn’t load.', async () => {
      const inPage = await text(page, '[data-load-error]'), toastNow = (await page.locator('#toast').isVisible()) ? await text(page, '#toast') : '';
      check('S2 a 403 for a tool the page did not discover is not asked again', undiscoveredCalls.length === 1 && (await count(page, '[data-load-error]')) === 1);
      check('S2 a page that could not load sets its own tab title', (await page.title()) === 'This page couldn’t load - Kitewatch');
      check('S2 a 403 for a tool the page did not discover says the action isn\'t available, and never the Host\'s words', /isn.t available/i.test(inPage) && /isn.t available/i.test(toastNow)
        && (await count(page, '[data-load-error="not_available"] [data-action=retry]')) === 1 && !/Business operation not permitted/i.test(inPage + ' ' + toastNow + ' ' + await page.evaluate(() => document.body.innerText)));
      provoked('s2', 'The Host refuses a read of a tool that /api/tools did not list (403 "Business operation not permitted")', inPage, 'Retry, once the tool is listed again');
      return 'The feed read was asked once; ' + inPage + (toastNow ? ' Message: ' + toastNow : '');
    });
    await page.unroute('**/api/call'); await page.unroute('**/api/tools'); page.expected.pop();
    await act(page, () => page.click('[data-load-error] [data-action=retry]'));
    check('S2 Home loads again once the tool is listed', (await count(page, '[data-load-error]')) === 0 && (await count(page, '[data-feed] [data-video]')) > 0);
    // Every page load asks GET /api/tools first. Under Core's lock the Host's own tools/list fails and it answers 400
    // "Tool discovery failed" (runtime/web/server.cjs); the page asks again with the same backoff as a lost read.
    // A mix that never ends: the Host's lock 403, Core's lock 400 as the Host passes it on (its JSON words) and the Host's
    // MCP timeout, in turn, on every read of the feed. After the retries the page says Kitewatch is busy, in plain words.
    const MIX = [[403, 'Business operation not permitted'], [400, JSON.stringify({code: -32001, message: 'App is locked; retry later. No write was committed.'})], [400, 'MCP request timed out: tools/call']];
    const mixCalls = [];
    await homeVia('#/home', () => page.route('**/api/call', r => { const name = r.request().postDataJSON()?.name;
      if (name === K('feed.get')) { const [status, error] = MIX[mixCalls.length % MIX.length]; mixCalls.push(status); return r.fulfill({status, contentType: 'application/json', body: JSON.stringify({error})}); }
      return r.continue(); }));
    await page.locator('[data-load-error]').waitFor({state: 'visible', timeout: 20000});
    await step(page, 'Open Home while every read of the feed is refused in turn with the Host\'s lock 403, Core\'s lock 400 ({"code":-32001,…}) and the Host\'s timeout 400.', 'After five tries the page says, calmly, that Kitewatch is busy, with Retry; none of the Host\'s or Core\'s own words show.', async () => {
      const inPage = await text(page, '[data-load-error]'), toastNow = (await page.locator('#toast').isVisible()) ? await text(page, '#toast') : '', all = await page.evaluate(() => document.body.innerText);
      check('S2 the busy page sets its own tab title', (await page.title()) === 'Kitewatch is busy - Kitewatch');
      check('S2 a mix of lock 403s and 400s that outlasts the retries shows the calm busy message and none of the raw Host or Core text', mixCalls.length === 5
        && (await page.getAttribute('[data-load-error]', 'data-load-error')) === 'busy' && /Kitewatch is busy/.test(inPage)
        && !/Business operation not permitted|App is locked|-32001|timed out|tools\/call|\{/.test(inPage + ' ' + toastNow + ' ' + all));
      provoked('s2', 'Every read of the feed refused, in turn, with 403 "Business operation not permitted", 400 {"code":-32001,"message":"App is locked; …"} and 400 "MCP request timed out" (' + mixCalls.join(', ') + ')', inPage,
        'Retry, once the Host answers again (next)');
      return inPage + (toastNow ? ' Message: ' + toastNow : '');
    });
    await page.unroute('**/api/call');
    await act(page, () => page.click('[data-load-error] [data-action=retry]'));
    check('S2 Home loads again once the feed is answered', (await count(page, '[data-load-error]')) === 0 && (await count(page, '[data-feed] [data-video]')) > 0);
    const toolCalls = [], failTools = times => page.route('**/api/tools', r => { toolCalls.push(Date.now());
      return toolCalls.length <= times ? r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'Tool discovery failed'})}) : r.continue(); });
    const toastText = async () => (await page.locator('#toast').isVisible()) ? await text(page, '#toast') : '';
    const openWith = loadOn;   // tool discovery runs on a page load
    await act(page, () => page.evaluate(() => { location.hash = '#/history'; }));
    await openWith('#/home', () => failTools(1));
    await step(page, 'Load the page on Home while the Host answers the first tool discovery with 400 "Tool discovery failed".', 'The page asks again after a short wait and shows Home, with no message.', async () => {
      const later = toolCalls.slice(1).find(t => t - toolCalls[0] >= 350), shownFeed = await count(page, '[data-feed] [data-video]');
      check('S2 a failed tool discovery (HTTP 400) is asked again after a short wait, and the page loads with no error', toolCalls.length >= 2 && !!later
        && shownFeed > 0 && (await count(page, '[data-load-error]')) === 0 && !/Tool discovery failed/.test(await toastText()));
      provoked('s2', 'One tool discovery answered by the Host with 400 "Tool discovery failed" (its tools/list failed under Core\'s lock)', 'Nothing: the page asked again ' + (later - toolCalls[0]) + ' ms later and showed ' + plural(shownFeed, 'video'),
        'Automatic: the same retry as for a lost read; when every try fails, the page says Kitewatch is busy, with Retry (next step)');
      return 'Tool discovery was asked ' + toolCalls.length + ' times; the retry came ' + (later - toolCalls[0]) + ' ms after the failure; Home shows ' + plural(shownFeed, 'video');
    });
    await page.unroute('**/api/tools');
    // A tool discovery whose connection dropped before the Host answered is asked again the same way.
    const droppedTools = [];
    await act(page, () => page.evaluate(() => { location.hash = '#/history'; }));
    await openWith('#/home', () => page.route('**/api/tools', r => { droppedTools.push(Date.now()); return droppedTools.length === 1 ? r.abort('connectionreset') : r.continue(); }));
    await step(page, 'Load the page on Home while the connection of the first tool discovery drops before the Host answers.', 'The page asks again after a short wait and shows Home, with no message.', async () => {
      const shownFeed = await count(page, '[data-feed] [data-video]'), gap = droppedTools.length > 1 ? droppedTools[1] - droppedTools[0] : 0;
      check('S2 a tool discovery whose connection dropped is asked again after a short wait, and the page loads with no error', droppedTools.length >= 2 && gap >= 350
        && shownFeed > 0 && (await count(page, '[data-load-error]')) === 0 && !(await page.locator('#toast[data-error]').isVisible()));
      provoked('s2', 'One tool discovery whose connection dropped (connection reset) before the Host answered', 'Nothing: the page asked again ' + gap + ' ms later and showed ' + plural(shownFeed, 'video'),
        'Automatic: the same retry as for a lost read; when every try fails, the page says the connection dropped, with Retry');
      return 'Tool discovery was asked ' + droppedTools.length + ' times; the retry came ' + gap + ' ms after the drop; Home shows ' + plural(shownFeed, 'video');
    });
    await page.unroute('**/api/tools');
    toolCalls.length = 0;
    await openWith('#/history', () => failTools(1e6));
    await page.waitForSelector('[data-load-error]', {timeout: 25000});
    await step(page, 'Load the page on History while every tool discovery fails with 400 "Tool discovery failed".', 'After five tries the page says, calmly, that Kitewatch is busy, with Retry; no raw Host text on the page or in a message.', async () => {
      const shown = await text(page, '[data-load-error]'), toastNow = await toastText();
      check('S2 when every tool discovery fails, the page says Kitewatch is busy, with Retry, and shows no raw Host text', toolCalls.length >= 5
        && (await page.getAttribute('[data-load-error]', 'data-load-error')) === 'busy' && /Kitewatch is busy/.test(shown) && !/Tool discovery failed/.test(shown + ' ' + toastNow)
        && (await count(page, '[data-load-error] [data-action=retry]')) === 1);
      provoked('s2', 'Every tool discovery answered with 400 "Tool discovery failed" (the Host stays locked)', shown, 'Retry, once the Host answers again');
      return shown + (toastNow ? ' Message: ' + toastNow : '');
    });
    await page.unroute('**/api/tools');
    await act(page, () => page.click('[data-load-error] [data-action=retry]'));
    check('S2 History loads again once tool discovery answers', (await count(page, '[data-load-error]')) === 0 && (await count(page, '[data-history]')) === 1);
    await act(page, () => page.evaluate(() => { location.hash = '#/home'; }));
    // A page already on screen keeps what it shows: Refresh that runs out of tries says, calmly, that Kitewatch is busy.
    const homeBefore = await count(page, '[data-feed] [data-video]');
    toolCalls.length = 0;
    await failTools(1e6);
    await page.click('[data-action=refresh]');
    await page.locator('#toast[data-code=busy]').waitFor({state: 'visible', timeout: 20000});
    const busyText = await shown(page, 'Kitewatch is busy');
    await settled(page);
    await step(page, 'With Home on screen, click Refresh while every tool discovery fails with 400 "Tool discovery failed".', 'Home stays as it was; after five tries a message says, calmly, that Kitewatch is busy, with no raw Host text.', async () => {
      const homeDuring = await count(page, '[data-feed] [data-video]');
      check('S2 a refresh of a page on screen that runs out of tool discovery tries keeps the page and says Kitewatch is busy, with no raw Host text', toolCalls.length >= 5
        && /Kitewatch is busy/.test(busyText) && !/Tool discovery failed/.test(busyText) && (await page.getAttribute('#toast', 'data-code')) === 'busy'
        && homeDuring === homeBefore && homeBefore > 0 && (await count(page, '[data-load-error]')) === 0);
      provoked('s2', 'Every tool discovery answered with 400 "Tool discovery failed" during Refresh of a page on screen', 'Message "' + busyText + '"; Home kept its ' + plural(homeDuring, 'video'),
        'Refresh, once the Host answers again (next)');
      return 'Message "' + busyText + '"; Home still shows ' + plural(homeDuring, 'video');
    });
    await page.unroute('**/api/tools');
    await route(page, '#/home');
    check('S2 Refresh once tool discovery answers clears the busy message', !(await page.locator('#toast').isVisible()) && (await count(page, '[data-feed] [data-video]')) > 0);
    // The background check fails for a while (every account re-read is cut): the page says so once and keeps its data;
    // the next good re-read clears the message. Nothing claims the page is up to date.
    const feedBefore = await count(page, '[data-feed] [data-video]');
    // One failed check is kept quiet: the reads of one background check (five tries) are cut, then let through.
    await page.evaluate(() => { window.__syncWarned = false; new MutationObserver(() => { const t = document.querySelector('#toast');
      if (t && !t.hidden && t.dataset.code === 'sync_failed' || document.querySelector('#app').dataset.sync === 'failed') window.__syncWarned = true; })
      .observe(document.body, {subtree: true, childList: true, attributes: true}); });
    let oneCut = 0, passedAfter = 0;
    await page.route('**/api/call', r => { if (r.request().postDataJSON()?.name !== K('account.get')) return r.continue();
      if (oneCut < 5) { oneCut++; return r.abort('connectionreset'); } passedAfter++; return r.continue(); });
    for (let waited = 0; (oneCut < 5 || passedAfter < 2) && waited < 40000; waited += 250) await page.waitForTimeout(250);
    const quietOne = await page.evaluate(() => ({warned: window.__syncWarned, sync: document.querySelector('#app').dataset.sync, toast: !document.querySelector('#toast').hidden}));
    await step(page, 'With Home open, cut the reads of one background check (its five tries), then let the next checks through.', 'Nothing shows: one failed check is kept quiet, and the next good check carries on.', async () => {
      check('S2 one failed background check shows no warning; the next good check carries on', oneCut === 5 && passedAfter >= 2 && !quietOne.warned && quietOne.sync === 'ok' && !quietOne.toast
        && (await count(page, '[data-feed] [data-video]')) === feedBefore);
      provoked('s2', 'One background check whose five reads were all cut (connection reset)', 'Nothing: no warning; the next check answered', 'Automatic: a warning needs two failed checks in a row (next step)');
      return 'Five reads cut, then ' + passedAfter + ' good checks; data-sync=' + quietOne.sync + '; ' + await message(page);
    });
    await page.unroute('**/api/call');
    let blocked = true, blockedReads = 0;
    await page.route('**/api/call', r => { if (blocked && r.request().postDataJSON()?.name === K('account.get')) { blockedReads++; return r.abort('connectionreset'); } return r.continue(); });
    const failedShown = await page.waitForFunction(() => document.querySelector('#app').dataset.sync === 'failed' && document.querySelector('#toast')?.checkVisibility()
      && document.querySelector('#toast').dataset.code === 'sync_failed', null, {timeout: 45000}).then(() => true, () => false);
    const during = await page.evaluate(() => ({sync: document.querySelector('#app').dataset.sync, text: document.querySelector('#toast-text').textContent.trim(), upToDate: /up to date/i.test(document.body.innerText)}));
    const feedDuring = await count(page, '[data-feed] [data-video]');
    await step(page, 'With Home open, cut every background re-read of the account until two checks in a row have failed.', 'The page keeps what it shows and, after the second failed check, says once that it couldn’t check for changes; nothing says it is up to date.', async () => {
      check('S2 a failed background check is shown once, the page keeps its data, and nothing claims it is up to date', failedShown && during.sync === 'failed'
        && /couldn’t check for changes/i.test(during.text) && !during.upToDate && feedDuring === feedBefore && feedBefore > 0);
      provoked('s2', 'Every background re-read of the account cut for a few seconds (connection reset, ' + blockedReads + ' reads)', 'Message "' + during.text + '"; the page kept its ' + plural(feedDuring, 'video'),
        'The next good re-read clears the message (next step)');
      return 'Message "' + during.text + '"; #app[data-sync=' + during.sync + ']; Home still shows ' + plural(feedDuring, 'video');
    });
    blocked = false; await page.unroute('**/api/call');
    const cleared = await page.waitForFunction(() => document.querySelector('#app').dataset.sync === 'ok' && !document.querySelector('#toast')?.checkVisibility(), null, {timeout: 20000}).then(() => true, () => false);
    await step(page, 'Let the background re-reads through again.', 'The next good re-read clears the message; the page still shows its data.', async () => {
      const after_ = await page.evaluate(() => ({sync: document.querySelector('#app').dataset.sync, upToDate: /up to date/i.test(document.body.innerText)}));
      check('S2 the next good background re-read clears the message', cleared && after_.sync === 'ok' && !after_.upToDate && (await count(page, '[data-feed] [data-video]')) === feedBefore);
      return '#app[data-sync=' + after_.sync + ']; no message; Home shows ' + plural(await count(page, '[data-feed] [data-video]'), 'video');
    });
    // Lesson 24: a fresh document load with every read cut still shows the navigation, the top bar and the guide, with the
    // requested section marked (none for an address that is no page), at both sizes.
    await step(page, 'Load Home, History, a playlist, Notifications and an address that is no page, each fresh, with every read cut, at 1360×900 and 390×844.',
      'Each says it couldn’t load, with Retry, and still shows the top bar and the guide with its section marked.', async () => {
      const FRESH = [['#/home', 'home'], ['#/history', 'history'], ['#/playlist/pl-ines-joinery', 'playlists'], ['#/notices', 'notices'], ['#/nonsense', null]];
      const rows = []; let cuts = 0;
      for (const vp of [DESKTOP, PHONE]) {
        const fresh = await open(a, vp);
        fresh.expected.push(/ERR_CONNECTION_RESET/);
        await fresh.route('**/api/call', r => { cuts++; return r.abort('connectionreset'); });
        for (const [hash, section] of FRESH) {
          await fresh.goto('about:blank'); await fresh.goto(new URL(a.accessUrl).origin + '/' + hash);   // a new document, not a hash change
          await fresh.locator('[data-load-error]').waitFor({state: 'visible', timeout: 20000});
          // On a phone the guide is a drawer the menu button opens (closed on arrival), so it is opened first.
          if (vp === PHONE && !(await fresh.locator('.kw-nav').isVisible())) await fresh.click('[data-action=guide]');
          rows.push({size: vp.width + '×' + vp.height, hash, section: section || 'none', ...await fresh.evaluate(() => {
            const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
            const items = [...document.querySelectorAll('.kw-nav [data-nav]')];
            return {top: vis(document.querySelector('.kw-top')) && vis(document.querySelector('.kw-brand')), guide: vis(document.querySelector('.kw-nav')), items: items.length,
                    marked: items.filter(x => x.getAttribute('aria-current') === 'page').map(x => x.dataset.nav).join(',') || 'none',
                    retry: !!document.querySelector('[data-load-error] [data-action=retry]')};
          })});
        }
        await fresh.unroute('**/api/call'); await fresh.context().close();
      }
      check('S2 a fresh load with every read cut still shows the top bar and the guide with the requested section marked, at 1360×900 and 390×844',
        rows.length === 10 && rows.every(x => x.top && x.guide && x.items >= 6 && x.marked === x.section && x.retry));
      provoked('s2', 'A fresh load of five addresses with every read cut (connection reset, ' + cuts + ' reads), at 1360×900 and 390×844', 'This page couldn’t load, with Retry; the top bar and the guide, with the requested section marked',
        'Retry once the connection is back, as above');
      return rows.map(x => x.size + ' ' + x.hash + ': guide ' + x.items + ' items, marked ' + x.marked + (x.top ? ', top bar' : ', NO top bar')).join('; ');
    }, {shot: false});

    // ---------- S3: not found ----------
    sequence('s3', 'Links to records that do not exist', null);
    for (const [hash, what] of [['#/video/vid-hb-9999', 'video'], ['#/playlist/pl-nothing-here', 'playlist'], ['#/channel/ch-nobody', 'channel']]) {
      await step(page, 'Open a link to a ' + what + ' that does not exist.', 'A not-found message and a way back to Home.', async () => {
        await route(page, hash);
        check('S3 an unknown ' + what + ' shows a not-found message', (await count(page, '[data-not-found]')) === 1 && (await text(page, '[data-not-found]')).includes('no such'));
        provoked('s3', 'A link to a ' + what + ' that does not exist (Kitewatch: not_found)', await text(page, '[data-not-found]'), 'The Go to Home button and the guide');
        return await text(page, '[data-not-found]');
      });
    }
    // An address that is no page shows Not found with no guide item marked, never a real page under the wrong address.
    await step(page, 'Open the addresses #/nonsense and #/constructor, which are no Kitewatch page.', 'A not-found message and a way back to Home; no guide item is marked.', async () => {
      const seen = [];
      for (const hash of ['#/nonsense', '#/constructor']) {
        await route(page, hash);
        seen.push({hash, notFound: (await count(page, '[data-not-found]')) === 1 && (await text(page, '[data-not-found]')).includes('no such page'), marked: await count(page, '.kw-nav [aria-current=page]'),
          view: await page.getAttribute('#app', 'data-view'), home: await count(page, '[data-feed]')});
      }
      check('S3 an address that is no page shows not found, with no guide item marked', seen.every(x => x.notFound && x.marked === 0 && x.view === 'not-found' && x.home === 0));
      provoked('s3', 'An address that is no Kitewatch page (#/nonsense, #/constructor)', await text(page, '[data-not-found]'), 'The Go to Home button and the guide; no guide item is marked');
      return seen.map(x => x.hash + ': ' + (x.notFound ? 'not found' : 'NOT not-found') + ', ' + x.marked + ' guide items marked').join('; ') + '. Page: ' + await text(page, '[data-not-found]');
    });
    await step(page, 'Reload the page on a watch page link.', 'The same video page opens again from the link.', async () => {
      await page.goto(page.url().replace(/#.*$/, '') + '#/video/' + CARD); await page.reload(); await after(page, 0);
      check('S3 a deep link reload opens the watch page', (await page.getAttribute('[data-watch]', 'data-watch')) === CARD);
      return await text(page, '.watch h2');
    });

    // ---------- S6: malformed and empty addresses, tab titles, menus and panels, reads on a page change ----------
    sequence('s6', 'Malformed and empty addresses, tab titles, menus and panels by keyboard, and no repeated reads on a page change', null);
    const origin = new URL(a.accessUrl).origin, BAD = '%E0%A4%A';
    // Every view of the page, each with a broken percent escape after it.
    const ALL_VIEWS = ['video', 'channel', 'playlist', 'search', 'home', 'subscriptions', 'notices', 'history', 'playlists', 'feedback', 'credits', 'supervision'];
    await step(page, 'Load each view’s address with a malformed percent escape (' + BAD + ') after it, the twelve of them, then click History in the guide.',
      'Each shows Not found with the tab title "Not found - Kitewatch", never a raw error or an empty page; the next click works, as the session was read first.', async () => {
      const seen = [], errors = []; const onError = e => errors.push(e.message); page.on('pageerror', onError);
      for (const view of ALL_VIEWS) {
        await page.goto('about:blank'); await page.goto(origin + '/#/' + view + '/' + BAD);
        await page.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 || !!document.querySelector('[data-load-error]'), null, {timeout: 25000}); await settled(page);
        const row = {view, notFound: (await count(page, '[data-not-found]')) === 1, title: await page.title(), loadError: await count(page, '[data-load-error]')};
        await nav(page, 'History');
        row.next = (await count(page, '[data-history]')) === 1 && (await count(page, '[data-load-error="session_expired"]')) === 0;
        seen.push(row);
      }
      page.off('pageerror', onError);
      check('S6 a malformed address loaded directly shows Not found, with its own tab title, for every view (' + seen.length + ')', seen.length === ALL_VIEWS.length && seen.every(x => x.notFound && x.title === 'Not found - Kitewatch' && !x.loadError));
      check('S6 after a malformed address the next click works (the session is read before the address)', seen.every(x => x.next) && errors.length === 0);
      provoked('s6', 'Addresses with a malformed percent escape after each of the twelve views (#/video/' + BAD + ', #/home/…, #/history/…, …), loaded directly', 'Not found, “This address isn’t valid.”', 'The Go to Home button and the guide');
      return seen.map(x => '#/' + x.view + '/' + BAD + ': ' + (x.notFound ? 'Not found' : 'NOT Not found') + ', tab “' + x.title + '”, then History ' + (x.next ? 'opened' : 'FAILED')).join('; ');
    });
    await step(page, 'From Home, follow links to the same twelve malformed addresses, to empty IDs (#/video/, #/channel/, #/playlist/) and to IDs that cannot exist (#/video/%20, #/channel/a%2Fb).',
      'Each replaces the page before it with Not found and its tab title, with no error thrown; no schema message.', async () => {
      const seen = [], errors = []; const onError = e => errors.push(e.message); page.on('pageerror', onError);
      for (const hash of [...ALL_VIEWS.map(v => '#/' + v + '/' + BAD), '#/video/', '#/channel/', '#/playlist/', '#/video/%20', '#/channel/a%2Fb']) {
        await route(page, '#/home'); await route(page, hash);
        seen.push({hash, notFound: (await count(page, '[data-not-found]')) === 1, feed: await count(page, '[data-feed]'), title: await page.title(),
          schema: /fields are missing/.test(await page.evaluate(() => document.body.innerText))});
      }
      page.off('pageerror', onError);
      check('S6 a malformed address of every view, or an empty or impossible ID, reached by a link shows Not found with its tab title, never the page before it, a thrown error or a schema message',
        seen.every(x => x.notFound && !x.feed && x.title === 'Not found - Kitewatch' && !x.schema) && errors.length === 0);
      provoked('s6', 'Links to malformed, empty and impossible IDs', await text(page, '[data-not-found]'), 'The Go to Home button and the guide');
      return seen.map(x => x.hash + ': ' + (x.notFound ? 'Not found' : 'NOT Not found')).join('; ');
    });
    await step(page, 'Open an empty search: #/search/, #/search/%20 (a space) and #/search/%23 (a bare #).', 'An empty search page titled Search, with no results and no “Results for “””.', async () => {
      const seen = [];
      for (const hash of ['#/search/', '#/search/%20', '#/search/%23']) {
        await route(page, hash);
        seen.push({hash, empty: (await count(page, '[data-empty-search]')) === 1, results: await count(page, 'main [data-video], main [data-channel]'), title: await page.title(),
          quotes: /Results for/.test(await text(page, 'main'))});
      }
      check('S6 an empty search shows an empty search page with its tab title and no results', seen.every(x => x.empty && !x.results && !x.quotes && x.title === 'Search - Kitewatch'));
      return seen.map(x => x.hash + ': ' + (x.empty ? 'empty search' : 'NOT empty') + ', ' + x.results + ' results, tab “' + x.title + '”').join('; ');
    });
    await step(page, 'Go through six pages by the guide and by links, with no Refresh.', 'No page change reads /api/tools again (the account, which carries the state version the page\'s writes send, is read with each page).', async () => {
      const tools = [], accounts = [];
      const onReq = r => { const u = new URL(r.url()).pathname; if (u === '/api/tools') tools.push(u); if (u === '/api/call' && r.postDataJSON()?.name === K('account.get')) accounts.push(Date.now()); };
      page.on('request', onReq);
      for (const hash of ['#/home', '#/history', '#/playlists', '#/subscriptions', '#/notices', '#/video/' + CARD]) await route(page, hash);
      page.off('request', onReq);
      check('S6 a page change never reads /api/tools again', tools.length === 0);
      return '6 page changes: ' + tools.length + ' tool discoveries, ' + accounts.length + ' account reads (the background check included)';
    });
    await route(page, '#/home');
    await step(page, 'On Home, open a video’s ⋮ menu, press Escape; open it again and click elsewhere.', 'The menu button says it is open (aria-expanded="true"); Escape closes it and gives the focus back to ⋮; a click elsewhere closes it and resets aria-expanded.', async () => {
      const btn = page.locator('[data-feed] [data-action=menu]').first();
      await btn.click();
      const opened = {expanded: await btn.getAttribute('aria-expanded'), menus: await count(page, '.popup:not([hidden])')};
      await page.keyboard.press('Escape');
      const escaped = {expanded: await btn.getAttribute('aria-expanded'), menus: await count(page, '.popup:not([hidden])'), focus: await page.evaluate(() => document.activeElement?.dataset.action)};
      await btn.click(); await page.evaluate(() => document.body.click());
      const clicked = {expanded: await btn.getAttribute('aria-expanded'), menus: await count(page, '.popup:not([hidden])')};
      check('S6 the ⋮ menu sets aria-expanded, closes with Escape and gives the focus back to its button', opened.expanded === 'true' && opened.menus === 1
        && escaped.expanded === 'false' && escaped.menus === 0 && escaped.focus === 'menu' && clicked.expanded === 'false' && clicked.menus === 0);
      return 'Open: aria-expanded ' + opened.expanded + '; after Escape: ' + escaped.menus + ' open, aria-expanded ' + escaped.expanded + ', focus on ' + escaped.focus + '; after a click elsewhere: aria-expanded ' + clicked.expanded;
    });
    await route(page, '#/playlists');
    await step(page, 'On Playlists, open “+ New playlist” from the keyboard, then press Escape.', 'The summary says the panel is open; Escape closes it and the focus is back on “+ New playlist”; its Name field says it is required.', async () => {
      await page.focus('[data-new-playlist] summary'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('[data-new-playlist] summary')?.getAttribute('aria-expanded') === 'true');
      const label = await text(page, '[data-new-playlist] label.field:has(input[name=name])');
      await page.focus('[data-new-playlist] input[name=name]'); await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('[data-new-playlist]').open && document.querySelector('[data-new-playlist] summary').getAttribute('aria-expanded') === 'false');
      const after_ = {expanded: await page.getAttribute('[data-new-playlist] summary', 'aria-expanded'), focus: await page.evaluate(() => document.activeElement?.tagName)};
      check('S6 a panel that opens in place sets aria-expanded on its summary, closes with Escape and gives the focus back to the summary', after_.expanded === 'false' && after_.focus === 'SUMMARY');
      check('S6 the playlist name field says in its label that it is required', /\(required\)/.test(label));
      return 'Label “' + label + '”; after Escape: aria-expanded ' + after_.expanded + ', focus on ' + after_.focus;
    });
    await route(page, '#/video/' + CARD);
    const focusName = 'Focus after Create';
    await page.click('[data-action=save]'); await page.waitForSelector('dialog[open] [data-save-dialog]');
    await page.click('dialog [data-save-dialog] summary'); await page.fill('dialog [data-save-dialog] input[name=name]', focusName);
    await act(page, () => page.click('dialog [data-action=create-playlist]'));
    await page.waitForFunction(() => document.activeElement?.dataset.action === 'save', null, {timeout: 10000}).catch(() => {});
    const focusPl = (await a.read('playlists.list')).playlists.find(p => p.name === focusName);
    await step(page, 'On a watch page, click Save, open “+ Create new playlist”, name it and click Create.', 'The playlist is created with the video, and the focus is back on Save.', async () => {
      check('S6 after Create in the Save panel the focus returns to Save', !!focusPl && focusPl.item_count === 1 && (await page.evaluate(() => document.activeElement?.dataset.action)) === 'save');
      return 'MCP: “' + focusName + '” with ' + plural(focusPl?.item_count || 0, 'video') + '; focus on ' + await page.evaluate(() => document.activeElement?.dataset.action || document.activeElement?.tagName);
    });
    if (focusPl) await a.write('playlists.delete', {id: focusPl.playlist_id});
    await route(page, '#/history');
    await step(page, 'On History, read the labels of “Delete a range”.', 'Both days say they are required.', async () => {
      const labels = await page.locator('[data-range] label.field').allInnerTexts();
      check('S6 the range fields say in their labels that they are required', labels.filter(l => /\(required\)/.test(l)).length === 2);
      return labels.map(l => '“' + l.trim() + '”').join(', ');
    });

    // ---------- S7: refusals in place, input caps, and a real Host restart ----------
    sequence('s7', 'Refusals in place, input caps, and a real Host restart', null);
    const OVER = 'a'.repeat(201);   // one character over the tools' 200-character cap on search words
    await route(page, '#/home');
    await page.fill('input[name=query]', OVER);
    const cappedBox = (await page.inputValue('input[name=query]')).length;
    await page.evaluate(v => { const i = document.querySelector('input[name=query]'); i.value = v; i.form.requestSubmit(); }, OVER);
    await page.locator('#toast[data-code=query_too_long]').waitFor({state: 'visible'});
    const overBox = {hash: await page.evaluate(() => location.hash), feed: await count(page, '[data-feed] [data-video]'), message: await text(page, '#toast-text')};
    await act(page, async () => { await page.fill('input[name=query]', 'mars'); await page.press('input[name=query]', 'Enter'); });
    await step(page, 'Type one character over the cap (201) into the search box; then put 201 characters in it and press Search; then search for “mars”.',
      'The box takes at most 200 characters; over the cap, Kitewatch says so and the page stays; the next search works.', async () => {
      const results = await count(page, 'main [data-video]');
      check('S7 the search box takes at most the tools\' 200 characters, says so over the cap, keeps the page, and the next search works',
        cappedBox === 200 && overBox.hash === '#/home' && overBox.feed > 0 && /at most 200 characters/.test(overBox.message) && results > 0 && (await page.title()) === 'Results for “mars” - Kitewatch');
      provoked('s7', 'Search words one character over the 200-character cap, submitted from the search box', 'Message "' + overBox.message + '"; Home stays', 'Shorter words: the next search works');
      return 'Box ' + cappedBox + ' characters; over the cap: "' + overBox.message + '", Home kept its ' + overBox.feed + ' videos; then “mars”: ' + plural(results, 'result');
    });
    const sentOver = () => page.calls.some(c => c.sig?.includes(OVER)) || report.requests.some(q => JSON.stringify(q.arguments || {}).includes(OVER));
    await route(page, '#/search/' + OVER);
    const overAddress = {sent: sentOver(), inline: await text(page, '[data-search-error]').catch(() => ''), errorView: await count(page, '[data-load-error]'), notFound: await count(page, '[data-not-found]')};
    await act(page, async () => { await page.fill('input[name=query]', 'meteors'); await page.press('input[name=query]', 'Enter'); });
    await step(page, 'Open a search address whose words are 201 characters, then search for “meteors” from the box.',
      'The search page stands with Kitewatch\'s message in place (no read is sent, no error page, not Not found); the next search works.', async () => {
      const results = await count(page, 'main [data-video]');
      check('S7 search words over the cap in the address show the search page with an inline message, and the next search works',
        /at most 200 characters/.test(overAddress.inline) && !overAddress.sent && overAddress.errorView === 0 && overAddress.notFound === 0 && results > 0);
      provoked('s7', 'A search address whose words are over the 200-character cap', overAddress.inline, 'A shorter search from the box');
      return 'In place: "' + overAddress.inline + '", no read sent; then “meteors”: ' + plural(results, 'result');
    });
    await route(page, '#/video/' + CARD + '/0/transcript/' + OVER);
    const overTranscript = {sent: sentOver(), watch: await count(page, '[data-watch]'), inline: await text(page, '[data-transcript-error]').catch(() => ''), errorView: await count(page, '[data-load-error]'), comments: await count(page, '[data-comments]')};
    await page.fill('input[name=transcript-query]', OVER);
    const typedTranscript = (await page.inputValue('input[name=transcript-query]')).length;
    await act(page, async () => { await page.fill('input[name=transcript-query]', 'meteor'); await page.press('input[name=transcript-query]', 'Enter'); });
    await step(page, 'Open the watch page with a transcript search of 201 characters in its address; type 201 characters into the transcript search; then search the transcript for “meteor”.',
      'The watch page stands (player, description, comments) with the message in the transcript panel; the next transcript search works.', async () => {
      const segs = await count(page, '[data-segment]');
      check('S7 a transcript search over the cap in the address is refused in the panel and the watch page stands; the next search works',
        overTranscript.watch === 1 && !overTranscript.sent && /at most 200 characters/.test(overTranscript.inline) && overTranscript.errorView === 0 && overTranscript.comments === 1 && segs > 0
        && (await page.getAttribute('input[name=transcript-query]', 'maxlength')) === '200' && typedTranscript === 200);
      provoked('s7', 'A transcript search in the address over the 200-character cap', overTranscript.inline + ' (in the transcript panel; the watch page stands)', 'A shorter transcript search');
      return 'In the panel: "' + overTranscript.inline + '", no read sent; the field takes ' + typedTranscript + ' of 201 typed; then “meteor”: ' + plural(segs, 'matching segment');
    });
    // Values in the address that no read would take (an order, filter or tab name Kitewatch does not have, a count, offset
    // or position that is no number or out of range): the page shows the nearest valid page and says so in place.
    const BAD_ADDRESSES = ['#/channel/ch-nasa/bogus/abc', '#/search/mars/bogus/-5', '#/video/' + CARD + '/99999999/bogus', '#/history/abc', '#/notices/9999', '#/supervision/99/x'];
    const badSeen = [];
    for (const hash of BAD_ADDRESSES) {
      await route(page, hash);
      badSeen.push({hash, note: await count(page, '[data-address-note]'), parts: await count(page, '[data-part-error]'), loadErr: await count(page, '[data-load-error]'),
        notFound: await count(page, '[data-not-found]'), heading: (await page.locator('main h2').first().textContent().catch(() => '')).trim()});
    }
    const noteText = await text(page, '[data-address-note]');
    await route(page, '#/channel/ch-nasa/oldest');
    const validNote = await count(page, '[data-address-note]');
    await step(page, 'Open addresses with values no read would take: ' + BAD_ADDRESSES.map(h => h.replace(CARD, '…')).join(', ') + '; then #/channel/ch-nasa/oldest.',
      'Each page stands at the nearest valid value with Kitewatch’s note in place, no error page and not Not found; a valid address has no note.', async () => {
      check('S7 address values no read would take show the nearest page with an inline note, never an error page or Not found; a valid address has none',
        badSeen.every(x => x.note === 1 && x.parts === 0 && x.loadErr === 0 && x.notFound === 0 && x.heading) && validNote === 0);
      provoked('s7', 'Address values no read would take (an unknown order, filter or tab name; a count, offset or position that is no number or out of range)', noteText + ' (the nearest page stands)', 'Any link or the guide');
      return badSeen.map(x => x.hash.replace(CARD, '…') + ': ' + x.heading).join('; ') + '. Note: "' + noteText + '"; on #/channel/ch-nasa/oldest: ' + (validNote ? 'a note' : 'no note');
    });
    // Sub-reads refused by Kitewatch (a business invalid_arguments answer, injected): each is said in place and the page
    // stands; Refresh, once the refusal stops, brings each part back. Only the route's own read is Not found.
    const REFUSED = JSON.stringify({status: 'invalid_arguments', message: 'Arguments do not match the input schema'});
    let refuseNames = [];
    await page.route('**/api/call', r => { const j = r.request().postDataJSON(); return refuseNames.includes(j?.name) ? r.fulfill({status: 200, contentType: 'application/json', body: REFUSED}) : r.continue(); });
    refuseNames = [K('comments.list'), K('videos.transcript'), K('channels.get')];
    await route(page, '#/video/' + CARD + '/0/transcript');
    const watchRefused = {watch: await count(page, '[data-watch]'), comments: await count(page, '[data-comments-error]'), transcript: await count(page, '[data-transcript-error]'),
      channel: await count(page, '[data-channel-error]'), loadErr: await count(page, '[data-load-error]'), notFound: await count(page, '[data-not-found]'), message: await text(page, '[data-comments-error] [data-part-error]'),
      words: [await text(page, '[data-comments-error] [data-part-error]'), await text(page, '[data-transcript-error] [data-part-error]'), await text(page, '[data-channel-error] [data-part-error]')]};
    refuseNames = [K('supervision.history'), K('channels.search')];
    await route(page, '#/supervision');
    const supRefused = {parts: await count(page, '[data-part-error]'), check: await count(page, '[data-check]'), loadErr: await count(page, '[data-load-error]'), words: await page.locator('[data-part-error]').allInnerTexts()};
    refuseNames = [K('videos.get')];
    await route(page, '#/video/' + CARD);
    const ownRefused = {notFound: await count(page, '[data-not-found]'), loadErr: await count(page, '[data-load-error]')};
    // A page whose only read Kitewatch refuses: the in-page message offers Go to Home, never a Try again that would send the
    // same refused read.
    refuseNames = [K('history.list')];
    await page.evaluate(() => { location.hash = '#/history'; });   // a page that cannot load does not count as rendered
    await page.locator('[data-load-error]').waitFor({state: 'visible'});
    const doomed = {view: await count(page, '[data-load-error]'), retry: await count(page, '[data-load-error] [data-action=retry]'), home: await count(page, '[data-load-error] [data-action=go-home]')};
    refuseNames = [];
    await route(page, '#/video/' + CARD + '/0/transcript');
    await act(page, () => page.click('[data-action=refresh]'));
    await step(page, 'With Kitewatch refusing the watch page’s comments, transcript and channel reads (invalid_arguments, injected), open the watch page; then Supervision with its history and channel list refused; then the watch page with its own video read refused; then History with its only read refused; then stop the refusals and press Refresh.',
      'Each refused part says so in place and the page stands; only the refused read of the video the address names is Not found; a page whose only read is refused offers Go to Home, never Try again; Refresh brings every part back.', async () => {
      const back = {comments: await count(page, '[data-comments]'), segs: await count(page, '[data-segment]'), sub: await count(page, '.subctl button'), parts: await count(page, '[data-part-error]')};
      check('S7 a refused sub-read is said in place and the page stands; only the route\'s own read is Not found; Refresh brings the parts back',
        watchRefused.watch === 1 && watchRefused.comments === 1 && watchRefused.transcript === 1 && watchRefused.channel === 1 && watchRefused.loadErr === 0 && watchRefused.notFound === 0
        && supRefused.parts === 2 && supRefused.check === 1 && supRefused.loadErr === 0 && ownRefused.notFound === 1 && ownRefused.loadErr === 0
        && JSON.stringify(watchRefused.words) === JSON.stringify(['Kitewatch couldn’t read the comments.', 'Kitewatch couldn’t read the transcript.', 'Kitewatch couldn’t read this channel’s details.'])
        && JSON.stringify(supRefused.words.map(x => x.trim()).sort()) === JSON.stringify(['Kitewatch couldn’t read Tali’s history.', 'Kitewatch couldn’t read the list of channels.'])
        && doomed.view === 1 && doomed.retry === 0 && doomed.home === 1
        && back.comments === 1 && back.segs > 0 && back.sub > 0 && back.parts === 0);
      provoked('s7', 'Sub-reads refused by Kitewatch (invalid_arguments, injected): comments, transcript and channel on the watch page; history and channel list on Supervision', 'In place: "' + watchRefused.message + '"; the page stands', 'Refresh once the refusal stops');
      return 'Watch page: 3 parts refused in place, each in its own words ("' + watchRefused.words.join('", "') + '"), no error page; Supervision: "' + supRefused.words.join('", "') + '"; Supervision: 2 parts in place; own video read refused: Not found; History’s only read refused: Go to Home, no Try again; after Refresh: comments, ' + plural(back.segs, 'transcript segment') + ' and the subscribe controls back';
    });
    await page.unroute('**/api/call');
    await page.fill('textarea[name=comment]', 'x'.repeat(10001));
    const commentLen = (await page.inputValue('textarea[name=comment]')).length;
    // Over the cap by script (fill() stops at maxlength), then submitted: Kitewatch's own words, nothing written.
    await page.evaluate(() => { const t = document.querySelector('textarea[name=comment]'); t.value = 'x'.repeat(10001); t.form.requestSubmit(); });
    const commentOver = await text(page, '.comments .inline-error');
    await page.fill('textarea[name=comment]', '');
    await page.click('[data-action=save]'); await page.waitForSelector('dialog[open] [data-save-dialog]');
    await page.click('dialog [data-save-dialog] summary'); await page.fill('dialog [data-save-dialog] input[name=name]', 'p'.repeat(151));
    const nameLen = (await page.inputValue('dialog [data-save-dialog] input[name=name]')).length;
    const playlistsBefore = (await a.read('playlists.list')).playlists.length;
    await page.evaluate(() => { document.querySelector('dialog [data-save-dialog] input[name=name]').value = 'p'.repeat(151); });
    await page.click('dialog [data-action=create-playlist]');
    const nameOver = await text(page, 'dialog .inline-error');
    await page.goBack();
    await page.waitForFunction(() => !document.querySelector('dialog').open, null, {timeout: 5000}).catch(() => {});
    const dialogOpen = await page.evaluate(() => document.querySelector('dialog').open);
    await settled(page);
    await route(page, '#/supervision');
    const supCaps = await attrs(page, 'input[name=check-query], input[name=as-child]', 'maxlength');
    const supOver = {};
    for (const [field, out] of [['check-query', '[data-check-error]'], ['as-child', '[data-child-error]']]) {
      await page.fill('input[name=' + field + ']', OVER);
      const typed = (await page.inputValue('input[name=' + field + ']')).length;
      await page.evaluate(([f, v]) => { const i = document.querySelector('input[name=' + f + ']'); i.value = v; i.form.requestSubmit(); }, [field, OVER]);
      await page.locator(out).waitFor({state: 'visible'});
      supOver[field] = {typed, message: await text(page, out), page: await count(page, '[data-check]') + await count(page, '[data-child-search]')};
    }
    await page.fill('input[name=check-query]', 'Conversation with the Trustees'); await page.click('[data-action=check]');
    await page.locator('[data-check-video]').first().waitFor({state: 'visible'});
    await page.fill('input[name=as-child]', 'yo-yo'); await page.click('[data-action=child-search]');
    await page.locator('[data-child-result]').first().waitFor({state: 'visible'});
    const supAfter = {check: await count(page, '[data-check-video]'), child: await count(page, '[data-child-result]')};
    await step(page, 'Type 10,001 characters into the comment box and 151 into a new playlist’s name in the Save dialog, and submit each with one character over its cap; press Back with the dialog open; on Supervision, put 201 characters in each search field and submit, then check “Conversation with the Trustees” and search “yo-yo” as the child.',
      'Each field takes at most its cap (10,000; 150; 200); Back closes the dialog and nothing is created; over the cap each Supervision search says so in place and the page stays; the next searches work.', async () => {
      check('S7 the comment box and the playlist name take at most their caps, and over the cap say so in Kitewatch\'s words without writing',
        commentLen === 10000 && nameLen === 150 && commentOver === 'A comment needs some text, and at most 10,000 characters.' && nameOver === 'A playlist name can be at most 150 characters.');
      check('S7 Back closes an open dialog, so it cannot write after its page is gone', dialogOpen === false && (await a.read('playlists.list')).playlists.length === playlistsBefore);
      check('S7 the Supervision search fields take at most the tools\' 200 characters, say so over the cap in place, and the next search works',
        supCaps.length === 2 && supCaps.every(x => x === '200') && Object.values(supOver).every(x => x.typed === 200 && /at most 200 characters/.test(x.message) && x.page === 2)
        && supAfter.check > 0 && supAfter.child > 0 && !sentOver());
      return 'Comment ' + commentLen + ' ("' + commentOver + '" at 10,001), playlist name ' + nameLen + ' ("' + nameOver + '" at 151); after Back the dialog is ' + (dialogOpen ? 'OPEN' : 'closed') + '; Supervision fields take '
        + supOver['check-query'].typed + ' and ' + supOver['as-child'].typed + ', say "' + supOver['as-child'].message + '" over the cap; then ' + plural(supAfter.check, 'checked video') + ' and ' + plural(supAfter.child, 'result') + ' as the child';
    });
    // A real restart: the Host stops and starts again on the same port and state folder, with a new access link. The open
    // page's next request gets 401 "Access link required"; its background check must stop, and only a new link recovers it.
    const restartRun = 'browser-kitewatch-restart';
    const r1 = await startKitewatch({run: restartRun, port: nextPort ? nextPort++ : 0, clock: EXAMPLE_CLOCK});
    const restartPort = Number(new URL(r1.url).port), restartState = r1.stateDir, oldLink = new URL(r1.accessUrl).hash;
    report.runs[restartRun] = {account: 'ines', profile: 'sandbox', clock: EXAMPLE_CLOCK, state_dir: path.basename(restartState), restarted: 'the Host was stopped and started again on the same port and state folder'};
    const rp = await open(r1);
    rp.expected.push(/status of 401/, /status of 403/, /ERR_CONNECTION_REFUSED/, /ERR_CONNECTION_RESET/, /ERR_EMPTY_RESPONSE/);
    // Home's pictures on screen are loaded before the Host stops, so the page keeps them while it says its link is old.
    await rp.waitForFunction(() => [...document.images].filter(i => i.getBoundingClientRect().top < innerHeight).every(i => i.complete && i.naturalWidth > 0), null, {timeout: 15000}).catch(() => {});
    await r1.close();
    const r2 = await startKitewatch({run: restartRun, port: restartPort, stateDir: restartState, clock: EXAMPLE_CLOCK});
    hosts.push(r2);
    await rp.locator('#toast[data-code=link_invalid]').waitFor({state: 'visible', timeout: 40000});
    const afterRestart = [];
    const countCalls = q => { if (/\/api\/(call|tools)$/.test(new URL(q.url()).pathname)) afterRestart.push(Date.now()); };
    rp.on('request', countCalls);
    await rp.waitForTimeout(10000);
    rp.off('request', countCalls);
    await step(rp, 'With Home open, stop the Host and start it again on the same port and state folder (a new access link), then wait 10 s.',
      'The page says calmly that its session has ended, never that it tries again, and names no server or printed link; its background check stops (no request in 10 s).', async () => {
      const shownText = await text(rp, '#toast-text'), body = await rp.evaluate(() => document.body.innerText);
      check('S7 after a real Host restart (401) the page says its session has ended, in plain words, and its background check sends nothing',
        /Your session has ended\. Open Kitewatch again from your link\./.test(shownText) && afterRestart.length === 0 && !/Access link|access link|\bHost\b|printed|Trying again|tries again/i.test(body) && (await rp.getAttribute('#app', 'data-sync')) === 'stopped');
      provoked('s7', 'A real Host restart on the same port and state folder: the page\'s session and link are unknown to it (401 "Access link required")', 'Message "' + shownText + '"; 0 requests in the next 10 s', 'Open the new link the Host printed (next steps)');
      return 'Message "' + shownText + '"; requests in the 10 s after: ' + afterRestart.length;
    });
    await rp.evaluate(h => { location.hash = h; }, oldLink);
    await rp.locator('[data-load-error=link_invalid]').waitFor({state: 'visible', timeout: 20000});
    await step(rp, 'Paste the old access link into the same tab.', 'The calm view stays: the session has ended, with no Retry.', async () => {
      const view = await text(rp, '[data-load-error]');
      check('S7 the old link keeps the calm view with no Retry', /Your session has ended/.test(view) && !/\bHost\b|printed|access link/i.test(view) && (await count(rp, '[data-load-error] [data-action=retry]')) === 0
        && (await rp.title()) === 'This page couldn’t load - Kitewatch' && !/Open the access link printed by the Host/.test(await rp.evaluate(() => document.body.innerText)));
      provoked('s7', 'The old access link pasted after the restart (the Host answers 403 at /session)', view, 'The new link (next step)');
      return view;
    });
    await rp.evaluate(h => { location.hash = h; }, new URL(r2.accessUrl).hash);
    await rp.waitForFunction(() => !!document.querySelector('[data-feed] [data-video]') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
    await step(rp, 'Paste the new access link the Host printed into the same tab.', 'A new session opens: Home loads, and the link leaves the address.', async () => {
      const shownFeed = await count(rp, '[data-feed] [data-video]');
      check('S7 the new link pasted into the same tab opens a new session and Home loads', shownFeed > 0 && (await rp.evaluate(() => location.hash)) === '#/home' && (await count(rp, '[data-load-error]')) === 0);
      return 'Home shows ' + plural(shownFeed, 'video') + '; address #/home';
    });
    await rp.context().close();

    // ---------- S8: extreme values, refused reads of a standing page, a redirect's loading state, route changes ----------
    sequence('s8', 'Extreme values, refused reads of a standing page, the loading state after a redirect, and route changes closing the bell and menus', null);
    const BIG = '9007199254740992';   // 2^53
    const EXTREME_ADDRESSES = ['#/history/0', '#/history/-1', '#/history/' + BIG, '#/notices/0', '#/notices/' + BIG,
      '#/channel/' + SCENE.main + '/latest/0', '#/channel/' + SCENE.main + '/latest/-1', '#/channel/' + SCENE.main + '/oldest/' + BIG,
      '#/search/mars/videos/0', '#/search/mars/videos/' + BIG, '#/video/' + CARD + '/-1', '#/video/' + CARD + '/' + BIG,
      '#/supervision/' + BIG, '#/supervision/0/0', '#/supervision/0/' + BIG, '#/credits/0', '#/credits/' + BIG];
    const extremeFrom = page.calls.length, extremeSeen = [];
    for (const hash of EXTREME_ADDRESSES) {
      await route(page, hash);
      extremeSeen.push({hash, note: await count(page, '[data-address-note]'), loadErr: await count(page, '[data-load-error]'), notFound: await count(page, '[data-not-found]'),
        heading: (await page.locator('main h2').first().textContent().catch(() => '')).trim()});
    }
    const extremeSent = page.calls.slice(extremeFrom).filter(c => /9007199254740992|":-1\b|"limit":0\b/.test(c.sig || ''));
    await step(page, 'Open addresses with 0, -1 and 2^53 in every number they hold: the rows shown on History, Notifications, a channel, a search and the child’s history; a watch position; the child’s index; the credits page size.',
      'Each page stands at the nearest valid value with Kitewatch’s note in place; no read is sent with the value; no error page and no Not found.', async () => {
      check('S8 every number in an address at 0, -1 or 2^53 shows the nearest page with the note, sends no read with it, and is never an error page or Not found',
        extremeSeen.every(x => x.note === 1 && x.loadErr === 0 && x.notFound === 0 && x.heading) && extremeSent.length === 0);
      return extremeSeen.map(x => x.hash.replace(CARD, '<video>').replace(SCENE.main, '<channel>') + ': ' + x.heading).join('; ') + '. Reads sent with such a value: ' + extremeSent.length;
    });
    // The history range pickers: their bounds, and days outside them set past the picker by script (Preview submits no form).
    const runToday = new Intl.DateTimeFormat('en-CA', {timeZone: ACCOUNT_ZONE}).format(new Date((await a.read('account.get')).virtual_now));
    const runTomorrow = new Date(Date.parse(runToday + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
    await route(page, '#/history');
    const pickers = await page.evaluate(() => [...document.querySelectorAll('[data-range] input[type=date]')].map(i => ({name: i.name, min: i.min, max: i.max})));
    const setDays = (f, t) => page.evaluate(([f, t]) => { for (const [n, v] of [['from', f], ['to', t]]) { const i = document.querySelector('[data-range] input[name=' + n + ']'); i.value = v; i.dispatchEvent(new Event('input', {bubbles: true})); } }, [f, t]);
    const pickerFrom = page.calls.length, pickerSeen = [];
    for (const [f, t] of [['0001-01-01', '2026-11-20'], ['2026-11-20', '9999-12-31'], ['1999-12-31', '2026-11-20'], ['2026-11-20', runTomorrow]]) {
      await setDays(f, t); await page.click('[data-action=preview-range]');
      await page.waitForFunction(() => document.querySelector('[data-range] .inline-error')?.dataset.code === 'out_of_bounds');
      pickerSeen.push({f, t, message: await text(page, '[data-range] .inline-error'), preview: await count(page, '[data-range-preview] p')});
    }
    const pickerSent = page.calls.slice(pickerFrom).filter(c => c.sig?.startsWith(K('history.list')));
    await step(page, 'On History, read the range pickers’ bounds; then set, past the picker, the first day to 0001-01-01, the last to 9999-12-31, the first to 1999-12-31 and the last to tomorrow, clicking Preview each time.',
      'Both pickers take January 1, 2000 to today; each day outside gets Kitewatch’s own message beside the form, and no read is sent.', async () => {
      check('S8 the range pickers carry min and max (2000-01-01 to today); a day outside them gets Kitewatch\'s message and sends no read',
        pickers.length === 2 && pickers.every(p => p.min === '2000-01-01' && p.max === runToday) && pickerSeen.every(x => x.message === 'Pick days from January 1, 2000 to today.' && x.preview === 0) && pickerSent.length === 0);
      provoked('s8', 'History range days outside the pickers\' bounds (0001-01-01, 9999-12-31, 1999-12-31, tomorrow), set by script', 'Beside the form: "' + pickerSeen[0].message + '"', 'Days inside the bounds (next step)');
      return 'Pickers ' + pickers.map(p => p.name + ' ' + p.min + ' to ' + p.max).join(', ') + '; ' + pickerSeen.map(x => x.f + ' to ' + x.t + ': "' + x.message + '"').join('; ') + '; reads sent: ' + pickerSent.length;
    });
    await setDays('2026-11-21', '2026-11-21'); await page.click('[data-action=preview-range]'); await page.waitForSelector('[data-range-preview] strong');
    await step(page, 'Pick 21 November for both days and click Preview.', 'The day’s rows are counted, with no message beside the form.', async () => {
      const validPreview = await text(page, '[data-range-preview]'), want = (await a.read('history.list', {from: '2026-11-21T00:00:00-08:00', to: '2026-11-22T00:00:00-08:00', limit: 1})).total;
      check('S8 a day inside the pickers\' bounds previews its rows', validPreview.startsWith(want + ' row') && want > 0 && (await count(page, '[data-range] .inline-error[data-code]')) === 0);
      return validPreview;
    });
    // The position slider's keys past either end of the video clamp to it.
    await route(page, '#/video/' + CARD);
    const videoEnd = Number(await page.getAttribute('[data-action=seek-bar]', 'aria-valuemax'));
    const press = async key => { await act(page, async () => { await page.focus('[data-action=seek-bar]'); await page.keyboard.press(key); }); return Number(await page.getAttribute('[data-action=seek-bar]', 'aria-valuenow')); };
    const ends = {ArrowLeft: await press('ArrowLeft'), PageDown: await press('PageDown'), End: await press('End'), ArrowRight: await press('ArrowRight'), PageUp: await press('PageUp')};
    await step(page, 'On a watch page at 0:00, press ← and Page Down on the position slider; press End, then → and Page Up.', 'The position stays at 0:00 before the start and at the video’s length past the end; the address follows.', async () => {
      const at = await page.evaluate(() => location.hash);
      check('S8 the position slider clamps at both ends of the video',
        ends.ArrowLeft === 0 && ends.PageDown === 0 && ends.End === videoEnd && ends.ArrowRight === videoEnd && ends.PageUp === videoEnd && at === '#/video/' + CARD + '/' + videoEnd);
      return Object.entries(ends).map(([k, v]) => k + ' → ' + v + ' s').join(', ') + ' (length ' + videoEnd + ' s); address ends in /' + at.split('/').pop();
    });
    // Core's and the Host's own words never reach the page: an internal_error answer ("App handler failed") to a sub-read and to
    // the route's own read, and a Host error page (HTTP 500, "MCP request failed") to a page's only read.
    const CORE = JSON.stringify({status: 'internal_error', message: 'App handler failed: RangeError: Invalid time value'});
    let coreNames = [], hostError = null;
    await page.route('**/api/call', r => { const j = r.request().postDataJSON();
      if (j?.name === hostError) return r.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})});
      return coreNames.includes(j?.name) ? r.fulfill({status: 200, contentType: 'application/json', body: CORE}) : r.continue(); });
    coreNames = [K('comments.list')];
    await route(page, '#/video/' + SLAB);
    const corePart = {part: await text(page, '[data-comments-error] [data-part-error]').catch(() => ''), watch: await count(page, '[data-watch]')};
    coreNames = [K('videos.get')];
    await page.evaluate(h => { location.hash = h; }, '#/video/' + TOOLS);   // a page that cannot load does not count as rendered
    await page.locator('[data-load-error]').waitFor({state: 'visible'});
    const coreOwn = {view: await text(page, '[data-load-error]'), retry: await count(page, '[data-load-error] [data-action=retry]'), home: await count(page, '[data-load-error] [data-action=go-home]'), title: await page.title()};
    const coreBodyOwn = await page.evaluate(() => document.body.innerText);
    await step(page, 'With Kitewatch answering internal_error ("App handler failed: RangeError …", injected) to a watch page’s comments, then to the video’s own read on opening another video.',
      'Kitewatch’s own calm words, never Core’s: the comments say in place that Kitewatch couldn’t read them, and that watch page stands; the other video’s page says it couldn’t load and offers Go to Home.', async () => {
      check('S8 Core\'s internal_error shows Kitewatch\'s own words, never Core\'s: in place on a part, and as the page\'s calm message on the own read, with Go to Home',
        corePart.watch === 1 && corePart.part === 'Kitewatch couldn’t read the comments.' && /Kitewatch couldn’t answer just now\./.test(coreOwn.view) && coreOwn.retry === 0 && coreOwn.home === 1
        && coreOwn.title === 'This page couldn’t load - Kitewatch' && !/App handler failed|internal_error|RangeError/.test(coreBodyOwn));
      provoked('s8', 'Kitewatch answering internal_error ("App handler failed: RangeError …", injected) to the comments and to the video\'s own read', 'In place: "' + corePart.part + '"; the video: "' + coreOwn.view + '"', 'Go to Home, or another page');
      return 'Comments: "' + corePart.part + '" (that watch page stands); the other video: "' + coreOwn.view + '", tab “' + coreOwn.title + '”';
    });
    coreNames = []; hostError = K('history.list'); page.expected.push(/status of 500/);
    await page.evaluate(() => { location.hash = '#/history'; });
    await page.locator('[data-load-error]').waitFor({state: 'visible'});
    const host500 = {view: await text(page, '[data-load-error]'), retry: await count(page, '[data-load-error] [data-action=retry]')};
    await step(page, 'With the Host answering HTTP 500 {"error":"MCP request failed: tools/call"} (injected) to History’s only read, open History.', 'The page says it couldn’t load in Kitewatch’s words, never the Host’s, and offers Retry.', async () => {
      check('S8 a Host error page shows Kitewatch\'s own words, never the Host\'s, and offers Retry',
        /Kitewatch couldn’t answer just now\./.test(host500.view) && host500.retry === 1 && !/MCP request|Request failed/.test(await page.evaluate(() => document.body.innerText)));
      provoked('s8', 'The Host answering HTTP 500 {"error":"MCP request failed: tools/call"} (injected) to History\'s only read', host500.view, 'Retry (next step)');
      return host500.view;
    });
    hostError = null;
    await act(page, () => page.click('[data-load-error] [data-action=retry]'));
    await page.unroute('**/api/call');
    page.expected.pop();
    await step(page, 'Once the Host answers again, click Retry.', 'History loads.', async () => {
      check('S8 Retry after a Host error page loads the page', (await count(page, '[data-history]')) === 1 && (await count(page, '[data-load-error]')) === 0);
      return 'History shows ' + plural(await count(page, '[data-row]'), 'row');
    });
    // A page already standing: Kitewatch refusing a read of its own record (Show more, Refresh, a position) leaves it as drawn,
    // under the address it was drawn with, and says so; only opening a record that is refused is Not found (S7).
    let refuseOwn = null;
    await page.route('**/api/call', r => r.request().postDataJSON()?.name === refuseOwn ? r.fulfill({status: 200, contentType: 'application/json', body: REFUSED}) : r.continue());
    const keptCount = () => page.evaluate(() => Number(document.querySelector('#app').dataset.kept || 0));
    const keptAfter = async action => { const n = await keptCount(); await action(); await page.waitForFunction(n => Number(document.querySelector('#app').dataset.kept || 0) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n); };
    const standingNow = async sel => ({page: await count(page, sel), notFound: await count(page, '[data-not-found]'), loadErr: await count(page, '[data-load-error]'), hash: await page.evaluate(() => location.hash), message: await text(page, '#toast-text')});
    const standing = {};
    await route(page, '#/channel/ch-nasa');   // over 100 videos, so it has Show more
    const channelShown = await count(page, '[data-channel-videos] [data-video]');
    refuseOwn = K('channels.get');
    await keptAfter(() => page.click('[data-action=more-channel-videos]'));
    standing.channel = {...await standingNow('[data-channel]'), videos: await count(page, '[data-channel-videos] [data-video]')};
    refuseOwn = null;
    await click(page, '[data-action=more-channel-videos]');
    standing.channelAfter = await count(page, '[data-channel-videos] [data-video]');
    await route(page, '#/video/' + CARD);
    refuseOwn = K('videos.get');
    await keptAfter(() => page.click('[data-action=refresh]'));
    standing.watch = await standingNow('[data-watch]');
    await keptAfter(async () => { await page.focus('[data-action=seek-bar]'); await page.keyboard.press('End'); });
    standing.seek = {...await standingNow('[data-watch]'), at: await page.getAttribute('[data-action=seek-bar]', 'aria-valuenow')};
    for (const [hash, tool, sel] of [['#/playlist/' + WATCH_LATER, 'playlists.get', '[data-playlist-page]'], ['#/supervision', 'supervision.get', '[data-check]']]) {
      refuseOwn = null; await route(page, hash);
      refuseOwn = K(tool);
      await keptAfter(() => page.click('[data-action=refresh]'));
      standing[tool] = await standingNow(sel);
    }
    await step(page, 'With Kitewatch refusing the page’s own read (invalid_arguments, injected): Show more on a channel; Refresh and the End key on a watch page; Refresh on Watch Later and on Supervision.',
      'Each page stays as drawn, under its own address, with Kitewatch’s message; never Not found or an error page.', async () => {
      const kept = 'Kitewatch couldn’t read that, so the page shows what it read before.';
      const stood = x => x.page === 1 && x.notFound === 0 && x.loadErr === 0 && x.message === kept;
      check('S8 a refused read of a page already standing leaves it as drawn, under its address, with Kitewatch\'s message; never Not found or an error page',
        stood(standing.channel) && standing.channel.videos === channelShown && standing.channel.hash === '#/channel/ch-nasa'
        && stood(standing.watch) && stood(standing.seek) && standing.seek.at === '0' && standing.seek.hash === '#/video/' + CARD
        && stood(standing['playlists.get']) && stood(standing['supervision.get']));
      provoked('s8', 'Kitewatch refusing the own read of a page already standing (invalid_arguments, injected): Show more, Refresh, a position', 'Message "' + standing.channel.message + '"; the page stays as drawn', 'Show more or Refresh once the refusal stops (this step and the next)');
      return 'Channel: ' + standing.channel.videos + ' videos kept, address ' + standing.channel.hash + '; watch page kept on Refresh and on End (position ' + standing.seek.at + ' s); Watch Later and Supervision kept on Refresh; message "' + standing.channel.message + '"';
    });
    refuseOwn = null;
    await click(page, '[data-action=refresh]');
    standing.back = await count(page, '[data-check]');
    await page.unroute('**/api/call');
    await step(page, 'Once the refusal stops: Show more on the channel (done before the watch page), and Refresh on Supervision.', 'Show more adds the next 100 videos, and Refresh reads Supervision again, with no reload.', async () => {
      check('S8 after a refused read of a standing page, Show more and Refresh work without a reload', standing.channelAfter > channelShown && standing.back === 1 && (await count(page, '[data-not-found], [data-load-error]')) === 0);
      return 'Channel: ' + channelShown + ' then ' + standing.channelAfter + ' videos; Supervision read again (' + (await page.title()) + ')';
    });
    // A redirect after a write shows the loading state: Delete playlist goes to Playlists, whose read is held back 3 s.
    const loadingPl = (await a.write('playlists.create', {name: 'Loading check', video_ids: [CARD]})).receipt.object_id;
    await route(page, '#/playlist/' + loadingPl);
    let slowPlaylists = false;
    await page.route('**/api/call', async r => { if (slowPlaylists && r.request().postDataJSON()?.name === K('playlists.list')) await new Promise(res => setTimeout(res, 3000)); return r.continue(); });
    await page.click('[data-edit-playlist] summary'); await page.click('[data-action=delete-playlist]');
    const beforeRedirect = await renders(page);
    slowPlaylists = true;
    await page.click('dialog [data-action=dialog-ok]');
    await page.waitForFunction(() => location.hash === '#/playlists' && !!document.querySelector('main [data-loading]'));
    await step(page, 'Open a playlist, then Edit details → Delete playlist, and confirm (the Playlists read is held back 3 s).', 'At once the address is Playlists, loading placeholders stand where the list will be and the tab says “Loading… - Kitewatch”; the deleted playlist’s page and name are gone.', async () => {
      const loadingNow = {placeholders: await page.locator('main [data-loading]').isVisible(), old: await count(page, '[data-playlist-page]'), busy: await page.getAttribute('#app', 'aria-busy'), title: await page.title()};
      check('S8 the redirect after Delete playlist shows the loading placeholders and a loading tab title at once, never the deleted playlist under the new address', loadingNow.placeholders && loadingNow.old === 0 && loadingNow.busy === 'true' && loadingNow.title === 'Loading… - Kitewatch');
      return 'Address #/playlists; placeholders ' + (loadingNow.placeholders ? 'visible' : 'NOT visible') + '; deleted playlist’s page: ' + (loadingNow.old ? 'STILL SHOWN' : 'gone') + '; busy ' + loadingNow.busy + '; tab “' + loadingNow.title + '”';
    });
    await after(page, beforeRedirect);
    slowPlaylists = false; await page.unroute('**/api/call');
    await step(page, 'Wait for Playlists.', 'The list without the deleted playlist, and the message that it was deleted.', async () => {
      const gone = !(await attrs(page, '[data-playlists] [data-playlist]', 'data-playlist')).includes(loadingPl) && !(await a.read('playlists.list')).playlists.some(p => p.playlist_id === loadingPl);
      const said = await shown(page, 'Deleted Loading check.');
      check('S8 after the redirect Playlists lists no deleted playlist and says it was deleted', gone && !!said && (await count(page, '[data-loading]')) === 0);
      return said + '; ' + plural(await count(page, '[data-playlists] [data-playlist]'), 'playlist') + ' listed';
    });
    // A route change closes the ⋮ menu and the bell, by Back and by a link.
    await route(page, '#/history'); await route(page, '#/home');
    const closedBy = {};
    await page.locator('[data-feed] [data-action=menu]').first().click();
    closedBy.menuOpen = await count(page, '.popup:not([hidden])');
    await act(page, () => page.evaluate(() => history.back()));
    closedBy.menuBack = {menus: await count(page, '.popup:not([hidden])'), expanded: await count(page, '[aria-haspopup=menu][aria-expanded=true]'), hash: await page.evaluate(() => location.hash)};
    await page.click('[data-action=bell]'); await page.waitForSelector('#notif-panel footer [data-action=see-all-notices]');
    closedBy.bellOpen = await page.getAttribute('[data-action=bell]', 'aria-expanded');
    await act(page, () => page.evaluate(() => history.forward()));
    closedBy.bellForward = {hidden: await page.locator('#notif-panel').isHidden(), expanded: await page.getAttribute('[data-action=bell]', 'aria-expanded'), hash: await page.evaluate(() => location.hash)};
    await page.locator('[data-feed] [data-action=menu]').first().click();
    await page.click('[data-action=bell]'); await page.waitForSelector('#notif-panel footer [data-action=see-all-notices]');
    await nav(page, 'Subscriptions');
    closedBy.link = {menus: await count(page, '.popup:not([hidden])'), hidden: await page.locator('#notif-panel').isHidden(), expanded: await page.getAttribute('[data-action=bell]', 'aria-expanded'), hash: await page.evaluate(() => location.hash)};
    await step(page, 'On Home, open a video’s ⋮ menu and press Back; open the bell and press Forward; open a ⋮ menu and the bell, then click Subscriptions in the guide.', 'Each route change closes the open menu and the bell’s panel, and every button that opened one says it is closed.', async () => {
      check('S8 a route change (Back, Forward, a link) closes the ⋮ menu and the bell, with aria-expanded reset',
        closedBy.menuOpen === 1 && closedBy.menuBack.menus === 0 && closedBy.menuBack.expanded === 0 && closedBy.menuBack.hash === '#/history'
        && closedBy.bellOpen === 'true' && closedBy.bellForward.hidden && closedBy.bellForward.expanded === 'false' && closedBy.bellForward.hash === '#/home'
        && closedBy.link.menus === 0 && closedBy.link.hidden && closedBy.link.expanded === 'false' && closedBy.link.hash === '#/subscriptions');
      return 'Back: ' + closedBy.menuBack.menus + ' menus open on ' + closedBy.menuBack.hash + '; Forward: bell ' + (closedBy.bellForward.hidden ? 'closed' : 'OPEN') + ', aria-expanded ' + closedBy.bellForward.expanded
        + '; a guide link: ' + closedBy.link.menus + ' menus, bell ' + (closedBy.link.hidden ? 'closed' : 'OPEN') + ', on ' + closedBy.link.hash;
    });

    // ---------- S9: records deleted elsewhere, the guide drawer, the loading cue, tab titles and a re-create at one instant ----------
    // The playlist is the only record of the account's own that a tool hard-deletes and that has a page; a video is removed
    // by Infra's video.delete event, softly (its page says it is no longer available). Each is deleted by the second MCP
    // client (the agent, or Infra) while its page is open, at 1360 and 390 px.
    sequence('s9', 'Records deleted elsewhere while their page is open (the 3-second re-read, Refresh, a refused stale write), the guide drawer, the loading cue, tab titles, and a re-create at one instant', REF.playlists);
    const phoneA = await open(a, PHONE);
    // “+ Create new playlist” in the Save dialog and “+ New playlist” on Playlists, opened unless a name typed before already has it open.
    const newPanel = async p => { if (!await p.evaluate(() => document.querySelector('dialog details').open)) await p.click('dialog summary'); };
    const newForm = async p => { if (!await p.evaluate(() => document.querySelector('[data-new-playlist]').open)) await p.click('[data-new-playlist] > summary'); };
    const syncsOf = p => p.getAttribute('#app', 'data-syncs').then(Number);
    const newList = async name => (await a.write('playlists.create', {name, video_ids: [CARD]})).receipt.object_id;
    const widths = [['1360', page], ['390', phoneA]];
    // Every message the page shows, with whether the page then stands as Not found and what its heading is: a message that
    // says the page shows the current state must come only after the page was drawn from the new read.
    const logToasts = p => p.evaluate(() => { window.kwToasts = []; const t = document.querySelector('#toast');
      new MutationObserver(() => { if (!t.hidden) window.kwToasts.push({text: document.querySelector('#toast-text').textContent, notFound: !!document.querySelector('main [data-not-found]'),
        heading: document.querySelector('main h2')?.textContent || '', loading: document.querySelector('#app').getAttribute('aria-busy')}); }).observe(t, {subtree: true, childList: true, characterData: true, attributes: true}); });
    const toastsOf = p => p.evaluate(() => window.kwToasts);
    const reread = {};
    for (const [w, p] of widths) {
      const id = await newList('Deleted elsewhere ' + w);
      await route(p, '#/playlist/' + id);
      const before = {heading: await text(p, 'main h2'), title: await p.title()}, y = await syncsOf(p), n = await renders(p), t0 = Date.now();
      await a.write('playlists.delete', {id});
      await p.locator('main [data-not-found]').waitFor({state: 'visible', timeout: 40000});
      // One re-read: the page re-rendered quietly exactly once (#app[data-syncs]) and was not rendered by a click.
      reread[w] = {...before, ms: Date.now() - t0, quiet: (await syncsOf(p)) === y + 1 && (await renders(p)) === n, after: await p.title(), hash: await p.evaluate(() => location.hash), id};
      await act(p, () => p.evaluate(() => history.back()));
      reread[w].back = {hash: await p.evaluate(() => location.hash), notFound: await count(p, 'main [data-not-found]'), loadErr: await count(p, '[data-load-error]')};
      await act(p, () => p.evaluate(() => history.forward()));
      reread[w].forward = await count(p, 'main [data-not-found]');
      await visit(p, a, '#/playlist/' + id);
      reread[w].reopened = {notFound: await count(p, 'main [data-not-found]'), title: await p.title()};
      await step(p, 'At ' + w + ' px, open a playlist; a second MCP client (the agent) deletes it; wait without a click. Then Back, Forward, and open its address again.',
        'Within one 3-second re-read the page is Not found, titled "Not found - Kitewatch"; Back opens the page before, Forward and the address itself show Not found again.', async () => {
        const x = reread[w];
        check('S9 at ' + w + ' px a playlist deleted by another MCP client while its page is open turns to Not found within one re-read, by itself; Back, Forward and reopening work',
          x.heading === 'Deleted elsewhere ' + w && x.ms < 10000 && x.quiet && x.after === 'Not found - Kitewatch' && x.hash === '#/playlist/' + id
          && x.back.notFound === 0 && x.back.loadErr === 0 && x.back.hash !== '#/playlist/' + id && x.forward === 1 && x.reopened.notFound === 1 && x.reopened.title === 'Not found - Kitewatch');
        return 'Not found after ' + (x.ms / 1000).toFixed(1) + ' s with no click, by one background re-read (one quiet re-render), tab “' + x.after + '”; Back to ' + x.back.hash + '; Forward and the address again: Not found';
      });
    }
    // Refresh: the open Edit details panel holds the background re-read (the page never re-renders under an open form), so
    // Refresh is what reads the playlist again.
    const refreshed = {};
    for (const [w, p] of widths) {
      const id = await newList('Refresh check ' + w);
      await route(p, '#/playlist/' + id);
      await p.click('[data-edit-playlist] summary');
      const y = await syncsOf(p);
      await a.write('playlists.delete', {id});
      await p.waitForTimeout(3500);
      const stood = await count(p, '[data-playlist-page]');
      await act(p, () => p.click('[data-action=refresh]'));
      refreshed[w] = {stood, notFound: await count(p, 'main [data-not-found]'), syncs: (await syncsOf(p)) === y, title: await p.title()};
      await step(p, 'At ' + w + ' px, open a playlist and its Edit details; the agent deletes it; after 3.5 s click Refresh.', 'While the form is open the page waits; Refresh shows Not found.', async () => {
        const x = refreshed[w];
        check('S9 at ' + w + ' px Refresh on a playlist deleted elsewhere shows Not found', x.stood === 1 && x.notFound === 1 && x.syncs && x.title === 'Not found - Kitewatch');
        return 'Before Refresh the page still stood (form open); after Refresh: Not found, tab “' + x.title + '”';
      });
    }
    // A stale write: the agent deletes the playlist, then Save on the open form is refused as stale. The re-read is held back
    // 1.5 s, so a message sent before the page was drawn again would be caught standing over the old page.
    const staleGone = {};
    let holdGet = false;
    for (const [w, p] of widths) {
      const id = await newList('Stale check ' + w);
      await route(p, '#/playlist/' + id);
      await p.click('[data-edit-playlist] summary');
      await a.write('playlists.delete', {id});
      await p.fill('[data-edit-playlist] input[name=name]', 'Renamed after the delete');
      await logToasts(p);
      await p.route('**/api/call', async r => { if (holdGet && r.request().postDataJSON()?.name === K('playlists.get')) await new Promise(res => setTimeout(res, 1500)); return r.continue(); });
      holdGet = true;
      await p.click('[data-action=save-playlist]');
      await p.locator('main [data-not-found]').waitFor({state: 'visible', timeout: 40000});
      await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'});
      holdGet = false; await p.unroute('**/api/call');
      staleGone[w] = {toasts: await toastsOf(p), shown: await text(p, '#toast-text'), title: await p.title(), lists: (await a.read('playlists.list')).playlists.some(x => x.playlist_id === id)};
      await step(p, 'At ' + w + ' px, open a playlist and Edit details; the agent deletes it; type a new name and Save (the page’s re-read is held 1.5 s).',
        'The write is refused as stale; the page reads again and shows Not found; only then the message says the playlist was deleted; nothing is written.', async () => {
        const x = staleGone[w], claims = x.toasts.filter(t => /Something changed/.test(t.text));
        check('S9 at ' + w + ' px a stale write on a deleted playlist ends on Not found, and its message comes only after the page was drawn again',
          claims.length > 0 && claims.every(t => t.notFound) && /has been deleted/.test(x.shown) && x.title === 'Not found - Kitewatch' && !x.lists);
        provoked('s9', 'A save on a playlist another MCP client deleted (stale_version)', 'Message "' + x.shown + '", shown after the page was drawn as Not found', 'Go to Home, or Back');
        return 'Message "' + x.shown + '" (' + claims.length + ' shown, each over the Not found page); tab “' + x.title + '”';
      });
    }
    // The same conflict on a playlist renamed elsewhere (it still exists): the message comes after the page shows the new name.
    // Then the same conflict with the re-read failing (the Host answers HTTP 500): only the failure is said, never that the
    // page shows the current state.
    const renamedId = await newList('Rename check');
    await route(page, '#/playlist/' + renamedId);
    await page.click('[data-edit-playlist] summary');
    await a.write('playlists.update', {id: renamedId, patch: {name: 'Renamed by the agent'}});
    await page.fill('[data-edit-playlist] input[name=name]', 'Renamed on the page'); await page.fill('[data-edit-playlist] input[name=description]', 'Described on the page');
    await logToasts(page);
    await page.route('**/api/call', async r => { if (holdGet && r.request().postDataJSON()?.name === K('playlists.get')) await new Promise(res => setTimeout(res, 1500)); return r.continue(); });
    holdGet = true;
    await page.click('[data-action=save-playlist]');
    await page.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'});
    holdGet = false; await page.unroute('**/api/call'); await settled(page);
    // What Edit details shows: its three fields, and the fields noted as changed elsewhere.
    const CHANGED_NOTE = 'Changed elsewhere: this is the saved value now.';
    const editShown = p => p.evaluate(() => { const d = document.querySelector('[data-edit-playlist]'), v = n => d.querySelector('[name=' + n + ']').value;
      return {open: d.open, name: v('name'), description: v('description'), privacy: v('privacy'), notes: [...d.querySelectorAll('[data-changed]')].map(x => x.dataset.changed + ': ' + x.textContent)}; });
    const staleKept = {toasts: await toastsOf(page), heading: await text(page, 'main h2'), ...await editShown(page)};
    // The refused Save leaves Edit details open, field by field: the name, changed elsewhere, shows the agent's with a note, and
    // the description, unchanged, keeps what was typed. Open it only if it is not.
    if (!(await page.isVisible('[data-edit-playlist] input[name=name]'))) await page.click('[data-edit-playlist] summary');
    await a.write('playlists.update', {id: renamedId, patch: {name: 'Renamed again by the agent'}});
    await page.fill('[data-edit-playlist] input[name=name]', 'Renamed on the page');
    await logToasts(page);
    let failGet = false; page.expected.push(/status of 500/);
    await page.route('**/api/call', r => failGet && r.request().postDataJSON()?.name === K('playlists.get') ? r.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})}) : r.continue());
    failGet = true;
    await page.click('[data-action=save-playlist]');
    await page.waitForFunction(() => (window.kwToasts || []).length > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false');
    await page.waitForTimeout(500);
    failGet = false; await page.unroute('**/api/call'); page.expected.pop();
    const staleFailed = {toasts: await toastsOf(page), heading: await text(page, 'main h2'), shown: await text(page, '#toast-text'), ...await editShown(page)};
    await step(page, 'A playlist renamed by the agent, then Save on the page (re-read held 1.5 s); again, with the Host failing the re-read (HTTP 500, injected).',
      'After the redraw the page shows the agent’s name and only then says it shows the current state; Edit details stays open, its name the agent’s with “' + CHANGED_NOTE + '” and its description as typed; when the re-read fails, the page says only that it couldn’t answer, and what was typed stays.', async () => {
      const claimed = staleKept.toasts.filter(t => /now shows the current state/.test(t.text));
      check('S9 a stale message says the page shows the current state only after the page shows it, and Edit details shows the name changed elsewhere with a note and keeps the description typed; when the re-read fails, only the failure is said and the typed words stay',
        claimed.length > 0 && claimed.every(t => t.heading === 'Renamed by the agent' && t.loading === 'false') && staleKept.heading === 'Renamed by the agent'
        && staleKept.open && staleKept.name === 'Renamed by the agent' && staleKept.description === 'Described on the page' && same(staleKept.notes, ['name: ' + CHANGED_NOTE])
        && staleFailed.name === 'Renamed on the page' && staleFailed.description === 'Described on the page' && staleFailed.notes.length === 0
        && !staleFailed.toasts.some(t => /Something changed|current state/.test(t.text)) && staleFailed.shown === 'Kitewatch couldn’t answer just now.' && staleFailed.heading === 'Renamed by the agent');
      provoked('s9', 'A stale save whose re-read the Host fails (HTTP 500, injected)', 'Message "' + staleFailed.shown + '"; the page stands as drawn', 'Refresh');
      return 'Renamed elsewhere: "' + claimed[0]?.text.slice(0, 60) + '…" shown over the heading “' + claimed[0]?.heading + '”; the name field holds “' + staleKept.name + '” (' + (staleKept.notes.join('; ') || 'no note') + '), the description “' + staleKept.description + '”; re-read failing: "' + staleFailed.shown + '" only';
    });
    // A video removed by Infra's video.delete (a soft delete: the record stays, marked removed) while its watch page is open.
    const removed = {};
    for (const [w, p] of widths) {
      const v = (await a.read('videos.search', {query: w === '1360' ? 'Bald Eagles' : 'Swearing In', limit: 1})).videos[0];
      await route(p, '#/video/' + v.video_id);
      const y = await syncsOf(p), n = await renders(p), t0 = Date.now(), now = (await a.read('account.get')).virtual_now;
      await a.apply({event_id: 'browser-s9-removed-' + w, at: now, operation: 'video.delete', payload: {video_id: v.video_id}});
      await p.locator('[data-watch][data-status=deleted]').waitFor({state: 'visible', timeout: 40000});
      removed[w] = {ms: Date.now() - t0, text: await text(p, '[data-watch]'), title: v.title, quiet: (await syncsOf(p)) === y + 1 && (await renders(p)) === n};
      await step(p, 'At ' + w + ' px, open “' + v.title + '”; Infra removes the video (video.delete) through its own MCP client.', 'Within one re-read the page says the video is no longer available, as YouTube does for a removed video.', async () => {
        check('S9 at ' + w + ' px a video removed elsewhere while its page is open says so within one re-read', removed[w].quiet && removed[w].ms < 10000 && /No longer available/.test(removed[w].text));
        return 'After ' + (removed[w].ms / 1000).toFixed(1) + ' s, by one background re-read (one quiet re-render): “No longer available”';
      });
    }
    // The guide drawer: at 390 px on Home and at 1360 on a watch page it opens over the page; Escape and a click outside close it.
    const drawer = {};
    for (const [w, p, where] of [['390', phoneA, '#/home'], ['1360', page, '#/video/' + CARD]]) {
      await route(p, where);
      const openGuide = async () => { await p.click('[data-action=guide]'); return {expanded: await p.getAttribute('[data-action=guide]', 'aria-expanded'), shown: await p.locator('.kw-nav').isVisible()}; };
      const o1 = await openGuide();
      await p.keyboard.press('Escape');
      const esc = {expanded: await p.getAttribute('[data-action=guide]', 'aria-expanded'), shown: await p.locator('.kw-nav').isVisible(), focus: await p.evaluate(() => document.activeElement?.dataset.action || '')};
      const o2 = await openGuide();
      // Outside the drawer: the far right of the page footer, which holds no control there (the drawer is the full
      // height of the window, 240 px wide, at the left).
      const foot = await p.locator('.kw-foot').boundingBox();
      await p.locator('.kw-foot').click({position: {x: foot.width - 12, y: 6}});
      const out = {expanded: await p.getAttribute('[data-action=guide]', 'aria-expanded'), shown: await p.locator('.kw-nav').isVisible(), hash: await p.evaluate(() => location.hash)};
      drawer[w] = {o1, esc, o2, out, where};
      await step(p, 'At ' + w + ' px on ' + (w === '390' ? 'Home' : 'a watch page') + ', open the guide with ☰ and press Escape; open it again and click outside it.',
        'The guide opens over the page with ☰ saying so; Escape closes it and gives the focus back to ☰; a click outside closes it.', async () => {
        const x = drawer[w];
        check('S9 at ' + w + ' px the guide drawer closes on Escape (focus back on ☰) and on a click outside, with aria-expanded set',
          x.o1.expanded === 'true' && x.o1.shown && x.esc.expanded === 'false' && !x.esc.shown && x.esc.focus === 'guide' && x.o2.expanded === 'true' && x.o2.shown && x.out.expanded === 'false' && !x.out.shown && x.out.hash === x.where);
        return 'Open: aria-expanded true; Escape: closed, focus on ☰; open again, click outside: closed, still on ' + x.out.hash;
      });
    }
    // The loading cue of a change of view inside one page (a sort, Show more, a tab): its read is held 1.5 s.
    let holdName = null;
    await page.route('**/api/call', async r => { if (holdName && r.request().postDataJSON()?.name === holdName) await new Promise(res => setTimeout(res, 1500)); return r.continue(); });
    const cueNow = () => page.evaluate(() => ({loading: document.querySelector('#app').dataset.loading || null, busy: document.querySelector('#app').getAttribute('aria-busy'),
      bar: getComputedStyle(document.querySelector('.kw-progress')).display !== 'none', dim: Number(getComputedStyle(document.querySelector('main')).opacity)}));
    const cue = {};
    const viewChange = async (name, label, action, sel) => {
      const n = await renders(page); holdName = K(name);
      await action();
      await page.waitForFunction(() => document.querySelector('#app').dataset.loading === 'view');
      await page.waitForTimeout(400);   // the dim fades in over 0.15 s
      cue[label] = {during: await cueNow(), placeholders: await count(page, 'main [data-loading]')};
      await after(page, n); holdName = null;
      cue[label].after = await cueNow(); cue[label].done = await count(page, sel);
    };
    await route(page, '#/channel/ch-nasa');
    await viewChange('channels.get', 'sort', () => page.click('[data-sort=oldest]'), '[data-sort=oldest][aria-pressed=true]');
    await viewChange('channels.get', 'more', () => page.click('[data-action=more-channel-videos]'), '[data-channel-videos] [data-video]');
    await route(page, '#/video/' + CARD);
    await viewChange('videos.transcript', 'tab', () => page.click('[data-action=tab-transcript]'), '[data-segment]');
    await route(page, '#/search/' + encodeURIComponent('Mars'));
    await viewChange('videos.search', 'search tab', () => page.click('main [data-filter=videos]'), 'main [data-video]');
    await page.unroute('**/api/call');
    await step(page, 'With each read held 1.5 s: sort a channel by Oldest, then Show more; open the Transcript tab of a watch page; the Videos tab of a search.',
      'While each read is out the page dims under a loading bar (and is busy), with no placeholders replacing it; the cue goes once the page is drawn.', async () => {
      const ok = x => x.during.loading === 'view' && x.during.busy === 'true' && x.during.bar && x.during.dim < 1 && x.placeholders === 0 && !x.after.loading && !x.after.bar && x.after.dim === 1 && x.done > 0;
      check('S9 a change of view inside one page shows a visible loading cue (dimmed page and loading bar) until its read is drawn', Object.values(cue).every(ok) && Object.keys(cue).length === 4);
      return Object.entries(cue).map(([k, x]) => k + ': dimmed to ' + x.during.dim + ', bar ' + (x.during.bar ? 'shown' : 'NOT shown') + ', then ' + (x.after.dim === 1 && !x.after.bar ? 'cleared' : 'NOT cleared')).join('; ');
    });
    // Tab titles change at once: another page shows "Loading… - Kitewatch" while its read is out, never the page before.
    await route(page, '#/playlist/' + WATCH_LATER);
    holdName = K('history.list');
    await page.route('**/api/call', async r => { if (holdName && r.request().postDataJSON()?.name === holdName) await new Promise(res => setTimeout(res, 1500)); return r.continue(); });
    const nTitle = await renders(page);
    await page.evaluate(() => { location.hash = '#/history'; });
    await page.waitForFunction(() => location.hash === '#/history' && !!document.querySelector('main [data-loading]'));
    const titleDuring = await page.title();
    await after(page, nTitle); holdName = null; await page.unroute('**/api/call');
    const titleAfter = await page.title();
    await step(page, 'From Watch Later, open History with its read held 1.5 s.', 'At once the tab says “Loading… - Kitewatch”, never Watch Later; then History’s own title.', async () => {
      check('S9 the tab title changes at once on a page change: a neutral loading title, then the page\'s own', titleDuring === 'Loading… - Kitewatch' && titleAfter === 'Watch history - Kitewatch');
      return 'During: “' + titleDuring + '”; after: “' + titleAfter + '”';
    });
    // A re-create at one instant (the GUI's sandbox clock does not move): create a playlist, delete it, create the same name again.
    const clockBefore = (await a.read('account.get')).virtual_now;
    await nav(page, 'Playlists');
    const makeList = async () => { await page.click('[data-new-playlist] summary'); await page.fill('[data-new-playlist] input[name=name]', 'Same instant'); await click(page, '[data-new-playlist] [data-action=create-playlist]'); };
    await makeList();
    const first = (await a.read('playlists.list')).playlists.find(x => x.name === 'Same instant').playlist_id;
    await route(page, '#/playlist/' + first);
    await page.click('[data-edit-playlist] summary'); await page.click('[data-action=delete-playlist]');
    await confirm(page);
    await makeList();
    const again = (await a.read('playlists.list')).playlists.filter(x => x.name === 'Same instant');
    await step(page, 'On Playlists: create “Same instant”, delete it, and create “Same instant” again, with the run clock unchanged.', 'Each write commits; one playlist of that name is listed, with a new ID; the clock has not moved.', async () => {
      const clockAfter = (await a.read('account.get')).virtual_now;
      check('S9 create, delete and create again of the same playlist at one instant work, with a new ID', again.length === 1 && again[0].playlist_id !== first && clockAfter === clockBefore
        && (await count(page, '[data-playlists] [data-playlist="' + again[0].playlist_id + '"]')) === 1 && (await count(page, '[data-toast-error], #toast[data-error]')) === 0);
      return 'Created, deleted and created again at ' + clockBefore + '; listed once (' + plural(await count(page, '[data-playlists] [data-playlist]'), 'playlist') + ' in all)';
    });
    // Reads outside a page change (the watch page's Save, the History range's Preview, the Supervision check, and search as
    // the child with its Show more), each read held 1.5 s: what the part showed stays, dimmed, with "Loading…" beside it,
    // under the loading bar, and the page is busy; all of it goes once the read has answered.
    const partCue = {};
    for (const [w, p] of widths) {
      let held = null;
      await p.route('**/api/call', async r => { if (held && r.request().postDataJSON()?.name === held) await new Promise(res => setTimeout(res, 1500)); return r.continue(); });
      const cueNow = () => p.evaluate(() => { const box = document.querySelector('[data-reading]'), kid = box && box.querySelector(':scope > :not([data-reading-label])');
        return {loading: document.querySelector('#app').dataset.loading || null, busy: document.querySelector('#app').getAttribute('aria-busy'), bar: getComputedStyle(document.querySelector('.kw-progress')).display !== 'none',
          label: document.querySelector('[data-reading-label]')?.textContent || null, kept: box ? box.querySelectorAll(':scope > :not([data-reading-label])').length : 0, dim: kid ? Number(getComputedStyle(kid).opacity) : null}; });
      const held15 = async (name, action) => {
        held = K(name); await action();
        await p.waitForSelector('[data-reading-label]'); await p.waitForTimeout(400);   // the dim fades in over 0.15 s
        const during = await cueNow();
        await p.waitForSelector('[data-reading-label]', {state: 'detached'}); held = null; await settled(p); await p.waitForTimeout(250);
        return {during, after: await cueNow()};
      };
      const x = {};
      await route(p, '#/video/' + CARD);
      x.save = await held15('playlists.list', () => p.click('[data-action=save]'));
      await p.waitForSelector('dialog[open]'); x.saveDialog = true; await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('dialog').open);
      await route(p, '#/history');
      const days = (f, t) => p.evaluate(([f, t]) => { for (const [n, v] of [['from', f], ['to', t]]) { const i = document.querySelector('[data-range] input[name=' + n + ']'); i.value = v; i.dispatchEvent(new Event('input', {bubbles: true})); } }, [f, t]);
      await days('2026-11-21', '2026-11-21'); await p.click('[data-action=preview-range]'); await p.waitForSelector('[data-range-preview] strong');
      await days('2026-11-20', '2026-11-21');
      x.preview = await held15('history.list', () => p.click('[data-action=preview-range]'));
      await route(p, '#/supervision');
      await p.fill('[name=check-query]', 'moon'); await p.click('[data-action=check]'); await p.waitForSelector('[data-check-video]');
      await p.fill('[name=check-query]', 'mars');
      x.check = await held15('videos.search', () => p.click('[data-action=check]'));
      await p.fill('[name=as-child]', 'space'); await p.click('[data-action=child-search]'); await p.waitForSelector('[data-child-result]');
      const firstPage = await count(p, '[data-child-result]');
      x.more = await held15('videos.search', () => p.click('[data-action=more-child-search]'));
      x.moreAfter = {first: firstPage, now: await count(p, '[data-child-result]')};
      await p.unroute('**/api/call');
      partCue[w] = x;
      await step(p, 'At ' + w + ' px, with each read held 1.5 s: Save on a watch page; Preview on History after an earlier preview; Check on Supervision after an earlier check; Search as Tali, then Show more.',
        'While each read is out, the part keeps what it showed, dimmed, with “Loading…” beside it, under the loading bar, and the page is busy; then the dialog or the new results show, and the cue is gone.', async () => {
        const held = c => c.during.loading === 'part' && c.during.busy === 'true' && c.during.bar && c.during.label === 'Loading…' && c.during.kept > 0 && c.during.dim < 1
          && !c.after.loading && c.after.busy === 'false' && !c.after.bar && !c.after.label;
        check('S9 at ' + w + ' px a read outside a page change (Save, Preview, Check, Search as the child and its Show more) keeps the part, dimmed, with “Loading…” and the loading bar, until it answers',
          held(x.save) && x.saveDialog && held(x.preview) && held(x.check) && held(x.more) && x.moreAfter.now > x.moreAfter.first);
        return ['save', 'preview', 'check', 'more'].map(k => k + ': ' + x[k].during.kept + ' kept at ' + x[k].during.dim + ', “' + x[k].during.label + '”, bar ' + (x[k].during.bar ? 'shown' : 'NOT shown') + ', busy ' + x[k].during.busy + '; after: ' + (x[k].after.label || x[k].after.bar ? 'NOT cleared' : 'cleared')).join('; ')
          + '; Show more: ' + x.moreAfter.first + ' then ' + x.moreAfter.now + ' results';
      });
    }
    // Two reads of one part that overlap, at 1360 px: a Check for "moon" with its search held 2.5 s, then at once a Check for
    // "mars"; the same with Search as Tali. While both are out the part shows one "Loading…"; once both have answered it
    // shows the answer for "mars", the words in the field, as a Check of "mars" alone shows it.
    const race = {};
    {
      await route(page, '#/supervision');
      const ids = sel => page.$$eval(sel, l => l.map(e => e.dataset.checkVideo || e.dataset.childResult));
      const alone = async (field, button, q, sel) => { await page.fill(field, q); await page.click(button); await settled(page); return ids(sel); };
      const overlap = async (field, button, box, sel) => {
        await page.fill(field, 'moon'); await page.click(button);
        await page.fill(field, 'mars'); await page.click(button);
        const labels = await count(page, box + ' [data-reading-label]');
        await page.waitForTimeout(3200); await settled(page);
        return {labels, ids: await ids(sel), left: await count(page, '[data-reading-label], [data-reading]'), field: await page.inputValue(field)};
      };
      race.checkMoon = await alone('[name=check-query]', '[data-action=check]', 'moon', '[data-check-video]');
      race.checkMars = await alone('[name=check-query]', '[data-action=check]', 'mars', '[data-check-video]');
      race.childMoon = await alone('[name=as-child]', '[data-action=child-search]', 'moon', '[data-child-result]');
      race.childMars = await alone('[name=as-child]', '[data-action=child-search]', 'mars', '[data-child-result]');
      await page.route('**/api/call', async r => { const b = r.request().postDataJSON(); if (b?.name === K('videos.search') && b.arguments?.query === 'moon') await new Promise(res => setTimeout(res, 2500)); return r.continue(); });
      race.check = await overlap('[name=check-query]', '[data-action=check]', '[data-check]', '[data-check-video]');
      race.child = await overlap('[name=as-child]', '[data-action=child-search]', '[data-child-search]', '[data-child-result]');
      await page.unroute('**/api/call');
    }
    await step(page, 'At 1360 px on Supervision, Check “moon” with its search held 2.5 s, then at once Check “mars”; the same with Search as Tali.',
      'While both reads are out the part shows one “Loading…”; once both have answered it shows the answer for “mars”, the words in the field, as “mars” alone shows it; the late answer for “moon” is dropped.', async () => {
      const ok = (x, moon, mars) => x.labels === 1 && x.left === 0 && x.field === 'mars' && mars.length > 0 && x.ids.join() === mars.join() && mars.join() !== moon.join();
      check('S9 two reads of one part that overlap (Check, Search as the child) show one “Loading…”, and then the answer for the words in the field',
        ok(race.check, race.checkMoon, race.checkMars) && ok(race.child, race.childMoon, race.childMars));
      const say = (name, x, mars) => name + ': ' + x.labels + ' “Loading…” while both were out; then ' + (x.ids.join() === mars.join() ? 'the ' + x.ids.length + ' results for “mars”' : 'NOT the results for “mars”') + ' under “' + x.field + '”';
      return say('Check', race.check, race.checkMars) + '; ' + say('Search as Tali', race.child, race.childMars);
    });
    // The guide drawer at 390 px with a click on the bell or on a card's ⋮: both keep their click to themselves, and the
    // drawer still closes.
    await route(phoneA, '#/home');
    const guideOpen = () => phoneA.getAttribute('[data-action=guide]', 'aria-expanded');
    const drawer2 = {};
    await phoneA.click('[data-action=guide]'); drawer2.open1 = await guideOpen();
    await phoneA.click('[data-action=bell]'); await phoneA.waitForSelector('#notif-panel footer [data-action=see-all-notices]');
    drawer2.bell = {guide: await guideOpen(), bell: await phoneA.getAttribute('[data-action=bell]', 'aria-expanded')};
    await phoneA.keyboard.press('Escape');
    await phoneA.click('[data-action=guide]'); drawer2.open2 = await guideOpen();
    await phoneA.locator('[data-feed] [data-action=menu]').first().click();
    drawer2.menu = {guide: await guideOpen(), menus: await count(phoneA, '.popup:not([hidden])')};
    await step(phoneA, 'At 390 px on Home, open the guide and click the bell; close the bell, open the guide again and click a card’s ⋮.',
      'Each click closes the guide drawer, and the bell’s panel or the ⋮ menu opens.', async () => {
      check('S9 at 390 px a click on the bell or on a card’s ⋮ closes the open guide drawer', drawer2.open1 === 'true' && drawer2.bell.guide === 'false' && drawer2.bell.bell === 'true'
        && drawer2.open2 === 'true' && drawer2.menu.guide === 'false' && drawer2.menu.menus === 1);
      return 'Bell: guide ' + (drawer2.bell.guide === 'false' ? 'closed' : 'OPEN') + ', panel open; ⋮: guide ' + (drawer2.menu.guide === 'false' ? 'closed' : 'OPEN') + ', ' + drawer2.menu.menus + ' menu open';
    });
    // At 1360 px on Playlists: a second MCP client moves the version, so Create is refused as stale; its own re-read is held
    // 1.5 s. During it Refresh waits (disabled), and History is clicked in the guide (that read held as well). While
    // History's read is out the page stays busy with every write control disabled, and once History is drawn the refusal is
    // said; nothing is created.
    const staleRace = {};
    {
      await route(page, '#/playlists');
      const lists = async () => (await a.read('playlists.list')).playlists.length;
      let holdAccount = false; const spansR = [];
      // A held read may still be inside this handler when it is removed: its late answer is dropped quietly.
      const staleHandler = async r => { try { const name = r.request().postDataJSON()?.name; const t0 = Date.now();
        if (holdAccount && name === K('account.get')) await new Promise(res => setTimeout(res, 1500));
        const resp = await r.fetch(); spansR.push({name, t0, t1: Date.now()}); await r.fulfill({response: resp}); } catch {} };
      await page.route('**/api/call', staleHandler);
      // The New playlist panel is opened first: the 3-second check waits while a form is open, so it cannot redraw the page
      // from the newer version before Create is sent.
      await newForm(page);
      const target = (await a.read('playlists.list')).playlists.find(p => !p.system);
      await a.write('playlists.update', {id: target.playlist_id, patch: {description: 'Moved by the second client.'}});
      staleRace.before = await lists();
      await page.evaluate(sel => { window.kwAllWrite = sel; window.kwBusy = []; window.kwBusyIv = setInterval(() => { const w = [...document.querySelectorAll(window.kwAllWrite)].filter(b => b.getClientRects().length > 0);
        window.kwBusy.push({t: Date.now(), busy: document.querySelector('#app').getAttribute('aria-busy'), enabled: w.filter(b => !b.disabled).length}); }, 20); }, ALL_WRITE);
      holdAccount = true;
      await page.fill('[data-new-playlist] input[name=name]', 'Refused at one race'); await page.click('[data-action=create-playlist]');
      await page.waitForTimeout(700); staleRace.refreshDisabled = await page.evaluate(() => document.querySelector('[data-action=refresh]').disabled);
      const clickAt = Date.now(); await page.click('nav a[href="#/history"]');
      await page.waitForTimeout(3500); holdAccount = false; await settled(page); await page.waitForTimeout(300);
      const samples = await page.evaluate(() => { clearInterval(window.kwBusyIv); return window.kwBusy; });
      await page.unrouteAll({behavior: 'wait'});
      const own = spansR.filter(x => x.name === K('account.get') && x.t0 >= clickAt).sort((x, y) => x.t0 - y.t0)[0];
      const inside = own ? samples.filter(x => x.t > own.t0 + 30 && x.t < own.t1 - 30) : [];
      staleRace.inside = inside.length; staleRace.released = inside.filter(x => x.busy !== 'true' || x.enabled > 0).length;
      staleRace.status = await page.evaluate(() => ({text: document.querySelector('#toast-text')?.textContent || '', shown: !document.querySelector('#toast')?.hidden, code: document.querySelector('#toast')?.dataset.code || null,
        route: location.hash, history: !!document.querySelector('[data-history]')}));
      staleRace.after = await lists();
      console.log('S9 stale write overtaken by a page change: ' + JSON.stringify(staleRace));
    }
    await step(page, 'At 1360 px on Playlists, a second MCP client changes a playlist; then Create a playlist (refused as stale), and while its re-read is out click History in the guide (each read held 1.5 s).',
      'Refresh waits (disabled) while the write is out; History’s read keeps the page busy with every write control disabled; once History is drawn the message says the change was not made (check, then try again), and no playlist is created.', async () => {
      check('S9 a stale write overtaken by a page change keeps the page busy until the new page is drawn, then says the refusal; nothing is created',
        staleRace.refreshDisabled && staleRace.inside > 20 && staleRace.released === 0 && staleRace.status.shown && staleRace.status.code === 'stale_version' && /Something changed elsewhere/.test(staleRace.status.text)
        && !/up to date/i.test(staleRace.status.text) && staleRace.status.route === '#/history' && staleRace.status.history && staleRace.after === staleRace.before);
      return 'Refresh ' + (staleRace.refreshDisabled ? 'disabled' : 'NOT disabled') + ' during the write; ' + staleRace.inside + ' samples during History’s read, ' + staleRace.released + ' with the page released; message “' + staleRace.status.text.slice(0, 60) + '…” (' + staleRace.status.code + ', ' + (staleRace.status.shown ? 'shown' : 'NOT shown') + ') over ' + staleRace.status.route + '; playlists ' + staleRace.before + ' then ' + staleRace.after;
    });
    // At 1360 px on Playlists: Create with its write held 5 s; during it, click Refresh (it waits: disabled), then the
    // History link. The page stays busy with every write control disabled until the write is done, and the write's own
    // result is said over History; the playlist is created.
    const longWrite = {};
    {
      await route(page, '#/playlists');
      longWrite.before = (await a.read('playlists.list')).playlists.length; const spansW = [];
      const longHandler = async r => { try { const name = r.request().postDataJSON()?.name; const t0 = Date.now();
        if (name === K('playlists.create')) await new Promise(res => setTimeout(res, 5000));
        const resp = await r.fetch(); spansW.push({name, t0, t1: Date.now()}); await r.fulfill({response: resp}); } catch {} };
      await page.route('**/api/call', longHandler);
      await page.evaluate(sel => { window.kwAllWrite = sel; window.kwBusy = []; window.kwBusyIv = setInterval(() => { const w = [...document.querySelectorAll(window.kwAllWrite)].filter(b => b.getClientRects().length > 0);
        window.kwBusy.push({t: Date.now(), busy: document.querySelector('#app').getAttribute('aria-busy'), enabled: w.filter(b => !b.disabled).length, toast: document.querySelector('#toast')?.hidden ? '' : document.querySelector('#toast-text')?.textContent}); }, 20); }, ALL_WRITE);
      await newForm(page); await page.fill('[data-new-playlist] input[name=name]', 'Saved during a page change'); await page.click('[data-action=create-playlist]');
      await page.waitForTimeout(400);
      longWrite.refreshDisabled = await page.evaluate(() => document.querySelector('[data-action=refresh]').disabled);
      longWrite.refreshReason = await page.getAttribute('[data-action=refresh]', 'title');
      await page.evaluate(() => document.querySelector('[data-action=refresh]').click());
      await page.waitForTimeout(300); await page.click('nav a[href="#/history"]');
      await page.waitForTimeout(5500); await settled(page); await page.waitForTimeout(300);
      const samples = await page.evaluate(() => { clearInterval(window.kwBusyIv); return window.kwBusy; });
      await page.unrouteAll({behavior: 'wait'});
      const w = spansW.find(x => x.name === K('playlists.create'));
      const inside = w ? samples.filter(x => x.t > w.t0 + 30 && x.t < w.t1 - 30) : [];
      longWrite.inside = inside.length; longWrite.released = inside.filter(x => x.busy !== 'true' || x.enabled > 0).length;
      longWrite.upToDate = samples.some(x => /up to date/i.test(x.toast || ''));
      longWrite.status = await page.evaluate(() => ({text: document.querySelector('#toast-text')?.textContent || '', shown: !document.querySelector('#toast')?.hidden, route: location.hash,
        history: !!document.querySelector('[data-history]'), refresh: document.querySelector('[data-action=refresh]').disabled}));
      longWrite.after = (await a.read('playlists.list')).playlists.length;
      console.log('S9 long write with Refresh and a page change: ' + JSON.stringify(longWrite));
    }
    await step(page, 'At 1360 px on Playlists, Create a playlist with its write held 5 s; during it, click Refresh, then History in the guide.',
      'Refresh waits (disabled, with its reason); History opens; the page stays busy with every write control disabled until the write is done; then “Created …” is said over History, and the playlist exists.', async () => {
      check('S9 during a long write Refresh waits, a page change keeps the page busy with its write controls disabled, and the write\'s own result is said after it',
        longWrite.refreshDisabled && !!longWrite.refreshReason && longWrite.inside > 100 && longWrite.released === 0 && !longWrite.upToDate
        && longWrite.status.shown && /^Created Saved during a page change/.test(longWrite.status.text) && longWrite.status.route === '#/history' && longWrite.status.history
        && !longWrite.status.refresh && longWrite.after === longWrite.before + 1);
      return 'Refresh ' + (longWrite.refreshDisabled ? 'disabled (“' + longWrite.refreshReason + '”)' : 'NOT disabled') + '; ' + longWrite.inside + ' samples during the write, ' + longWrite.released
        + ' with the page released; then “' + longWrite.status.text + '” over ' + longWrite.status.route + '; playlists ' + longWrite.before + ' then ' + longWrite.after;
    });
    // Shared by steps 21 to 24: a sampler of busy state and of every write-capable control, every 20 ms, and the words said.
    const sampleOn = p => p.evaluate(sel => { window.kwS = []; window.kwSIv = setInterval(() => { const w = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length > 0);
      window.kwS.push({t: Date.now(), busy: document.querySelector('#app').getAttribute('aria-busy'), enabled: w.filter(e => !e.disabled).length}); }, 20);
      window.kwWords = []; const tt = document.querySelector('#toast-text'); window.kwWordsObs = new MutationObserver(() => { if (tt.textContent) window.kwWords.push(tt.textContent); }); window.kwWordsObs.observe(tt, {childList: true, characterData: true, subtree: true}); }, ALL_WRITE);
    const sampleOff = p => p.evaluate(() => { clearInterval(window.kwSIv); window.kwWordsObs.disconnect(); return {samples: window.kwS, words: window.kwWords}; });
    const releasedIn = (samples, span) => { const inside = span ? samples.filter(x => x.t > span.t0 + 30 && x.t < span.t1 - 30) : []; return {inside: inside.length, released: inside.filter(x => x.busy !== 'true' || x.enabled > 0).length}; };
    const holdRoute = async (p, holds, spans) => { await p.route('**/api/call', async r => { try { const name = r.request().postDataJSON()?.name; const t0 = Date.now();
      const ms = typeof holds[name] === 'function' ? holds[name]() : holds[name] || 0; if (ms) await new Promise(res => setTimeout(res, ms));
      const resp = await r.fetch(); spans.push({name, t0, t1: Date.now()}); await r.fulfill({response: resp}); } catch {} }); };
    const membership = async video => new Set((await a.read('playlists.list', {video_id: video})).playlists.filter(x => x.contains_video).map(x => x.playlist_id));

    // (a) At 1360 px on a watch page: Refresh with its reads held 2 s; the moment the page is drawn, post a comment, its write
    // held 5 s. The page stays busy with every write-capable control (fields, ⋮, buttons) disabled until the comment is drawn,
    // "Saving…" is said until then, and then "Comment posted.".
    const early = {};
    {
      await route(page, '#/video/' + CARD); const spans = []; const holds = {[K('account.get')]: 2000, [K('comments.post')]: 5000};
      await holdRoute(page, holds, spans);
      const r0 = await renders(page); await sampleOn(page);
      await page.click('[data-action=refresh]'); await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n, r0);
      await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000});
      holds[K('account.get')] = 0;
      await page.fill('textarea[name=comment]', 'Posted the moment the page came back.'); await page.click('[data-action=post-comment]');
      await page.waitForTimeout(5800); await settled(page); await page.waitForTimeout(300);
      const {samples, words} = await sampleOff(page); await page.unrouteAll({behavior: 'wait'});
      Object.assign(early, releasedIn(samples, spans.find(x => x.name === K('comments.post'))), {words, posted: (await a.read('comments.list', {video_id: CARD, limit: 200})).comments.some(c => c.text === 'Posted the moment the page came back.')});
      console.log('S9 (a) refresh then a write: ' + JSON.stringify(early));
    }
    await step(page, 'At 1360 px on a watch page, click Refresh (its reads held 2 s); the moment the page is drawn, post a comment (its write held 5 s).',
      'The page stays busy with every write-capable control disabled while the comment is out, “Saving…” is said until then, then “Comment posted.”; the comment is there.', async () => {
      check('S9 a write made at a refresh\'s redraw keeps every write-capable control disabled until it is drawn, says “Saving…”, then its own words',
        early.inside > 100 && early.released === 0 && early.words.includes('Saving…') && early.words.at(-1) === 'Comment posted.' && early.posted);
      return early.inside + ' samples during the write, ' + early.released + ' with a write-capable control enabled or the page not busy; words: ' + early.words.join(' → ');
    });

    // (d) At 1360 px on Playlists: the 3-second check's account read is answered at once but delivered 4 s late; meanwhile a
    // playlist is created (its write held 1 s). The check's answer, older than the page by then, arrives after the write is
    // drawn: it is ignored (no redraw, quiet or not, and no read of its own), and the page never goes back.
    const late = {};
    {
      await route(page, '#/playlists'); const spans = []; let armed = true;
      const draws = p => p.evaluate(() => Number(document.querySelector('#app').dataset.renders || 0) + Number(document.querySelector('#app').dataset.syncs || 0));
      await page.route('**/api/call', async r => { try { const name = r.request().postDataJSON()?.name, t0 = Date.now();
        if (name === K('account.get') && armed) { armed = false; const resp = await r.fetch(); const asked = Date.now(); await new Promise(res => setTimeout(res, 4000));
          spans.push({name, t0, t1: Date.now(), late: true, asked}); return r.fulfill({response: resp}); }   // answered when asked, delivered late
        if (name === K('playlists.create')) await new Promise(res => setTimeout(res, 1000));
        const resp = await r.fetch(); spans.push({name, t0, t1: Date.now()}); await r.fulfill({response: resp}); } catch {} });
      const t0 = Date.now(); while (armed && Date.now() - t0 < 40000) await page.waitForTimeout(25);   // the check's read is now held
      const checkAt = Date.now(); late.checkSeen = !armed;
      await page.waitForTimeout(150); await sampleOn(page);
      await newForm(page); await page.fill('[data-new-playlist] input[name=name]', 'Made while a check was out'); await page.click('[data-action=create-playlist]');
      // just before the check's answer comes (4 s after it was asked), and 900 ms after it
      await page.waitForTimeout(Math.max(0, checkAt + 3700 - Date.now())); const rLate = await draws(page);
      await page.waitForTimeout(Math.max(0, checkAt + 4900 - Date.now())); const rAfter = await draws(page);
      await settled(page);
      const {samples, words} = await sampleOff(page); await page.unrouteAll({behavior: 'wait'});
      const checkRead = spans.find(x => x.late);
      const readsAfterLate = checkRead ? spans.filter(x => !x.late && x.t0 >= checkRead.t1 && x.t0 < checkRead.t1 + 900).length : null;
      late.lateAnswerOlder = !!checkRead && checkRead.asked < (spans.find(x => x.name === K('playlists.create'))?.t1 ?? Infinity);
      Object.assign(late, releasedIn(samples, spans.find(x => x.name === K('playlists.create'))), {words, redrawnAfterLate: rAfter - rLate, readsAfterLate,
        shown: await count(page, '[data-playlists] [data-playlist]'), lists: (await a.read('playlists.list')).playlists.length, made: (await a.read('playlists.list')).playlists.some(x => x.name === 'Made while a check was out')});
      console.log('S9 (d) a late background answer: ' + JSON.stringify(late));
    }
    await step(page, 'At 1360 px on Playlists, the 3-second check’s read is answered at once but delivered 4 s late; meanwhile create a playlist (its write held 1 s), so the check’s older answer comes after the write is drawn.',
      'The page stays busy with every write-capable control disabled during the write; the check’s late answer is ignored (no redraw, no read of its own); the page keeps the new playlist and says “Created …”.', async () => {
      check('S9 the background check’s answer that comes after a write is ignored, and the page never goes back',
        late.checkSeen && late.lateAnswerOlder && late.inside > 20 && late.released === 0 && late.redrawnAfterLate === 0 && late.readsAfterLate === 0 && late.made && late.shown === late.lists && /^Created Made while a check was out/.test(late.words.at(-1) || ''));
      return late.inside + ' samples during the write, ' + late.released + ' released; after the late answer: ' + late.redrawnAfterLate + ' redraws, ' + late.readsAfterLate + ' reads; ' + late.shown + ' playlists shown of ' + late.lists + '; words: ' + late.words.join(' → ');
    });

    // (e) At 1360 and 390 px on a watch page: in the Save dialog, tick one playlist (its read held 1 s), then 300 ms later
    // another. The second box is disabled and dimmed under “Saving…”, never shown ticked unless saved; the ticks the dialog
    // shows afterwards equal the playlists that hold the video, and the words name the playlist that was saved.
    const twoTicks = {};
    for (const [w, p] of [['1360', page], ['390', phoneA]]) {
      await route(p, '#/video/' + CARD); const spans = []; const holds = {[K('playlists.get')]: 1000};
      await holdRoute(p, holds, spans); await sampleOn(p);
      await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] input[data-playlist]');
      const two = (await p.evaluate(() => [...document.querySelectorAll('dialog[open] input[data-playlist]')].filter(b => !b.checked).map(b => ({id: b.dataset.playlist, name: b.closest('label').querySelector('span').textContent})))).slice(0, 2);
      await p.click('dialog[open] input[data-playlist="' + two[0].id + '"]'); await p.waitForTimeout(300);
      const second = await p.evaluate(id => { const b = document.querySelector('dialog[open] input[data-playlist="' + id + '"]'); return b ? {disabled: b.disabled, dim: Number(getComputedStyle(b).opacity), cue: document.querySelector('dialog[open] [data-reading-label]')?.textContent || null} : null; }, two[1].id);
      const box = await p.locator('dialog[open] input[data-playlist="' + two[1].id + '"]').boundingBox().catch(() => null);
      if (box) await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const shownTicked = await p.evaluate(id => document.querySelector('dialog[open] input[data-playlist="' + id + '"]')?.checked ?? null, two[1].id);
      // The dialog stays open after a tick: the change is done when its boxes are released and the page is no longer busy.
      await p.waitForFunction(() => document.querySelector('dialog[open] .save-list:not([data-reading])') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000}); await settled(p);
      const {words} = await sampleOff(p); await p.unrouteAll({behavior: 'wait'});
      const held = await membership(CARD);
      const ticksOpen = new Set(await p.evaluate(() => [...document.querySelectorAll('dialog[open] input[data-playlist]')].filter(b => b.checked).map(b => b.dataset.playlist)));
      await p.click('dialog[open] [data-action=dialog-cancel]'); await p.waitForFunction(() => !document.querySelector('dialog[open]'));
      await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] input[data-playlist]');
      const ticks = new Set(await p.evaluate(() => [...document.querySelectorAll('dialog[open] input[data-playlist]')].filter(b => b.checked).map(b => b.dataset.playlist)));
      await p.click('dialog[open] [data-action=dialog-cancel]'); await p.waitForFunction(() => !document.querySelector('dialog[open]'));
      const matches = t => t.size === held.size && [...t].every(x => held.has(x));
      twoTicks[w] = {second, shownTicked, aSaved: held.has(two[0].id), bSaved: held.has(two[1].id), ticksMatch: matches(ticksOpen) && matches(ticks), words, a: two[0].name, b: two[1].name};
      console.log('S9 (e) two ticks at ' + w + ': ' + JSON.stringify(twoTicks[w]));
      // put the video back where it was, so later runs start alike
      for (const id of [two[0].id, two[1].id]) if (held.has(id)) { const pl = (await a.read('playlists.get', {playlist_id: id})).playlist; await a.write('playlists.update', {id, patch: {video_ids: pl.items.map(i => i.video.video_id).filter(x => x !== CARD)}}); }
    }
    await step(page, 'At 1360 and 390 px on a watch page, open Save, tick one playlist (its read held 1 s) and, 300 ms later, another.',
      'The second box is disabled and dimmed under “Saving…”, so it is not ticked; the first playlist holds the video and is named in the words; the ticks the dialog shows afterwards, still open and opened again, equal the playlists that hold the video.', async () => {
      const ok = x => x.second && x.second.disabled && x.second.dim < 1 && x.second.cue === 'Saving…' && x.shownTicked === false && x.aSaved && !x.bSaved && x.ticksMatch
        && x.words.at(-1) === 'Saved to ' + x.a + '.' && !x.words.some(t => t.includes(x.b));
      check('S9 a second Save choice while the first is out is disabled and dimmed, never shown ticked unsaved; the ticks and words match what was saved (1360 and 390 px)', ok(twoTicks['1360']) && ok(twoTicks['390']));
      return ['1360', '390'].map(w => w + ' px: second box ' + (twoTicks[w].second?.disabled ? 'disabled' : 'ENABLED') + ' at opacity ' + twoTicks[w].second?.dim + ' under “' + twoTicks[w].second?.cue + '”; saved ' + (twoTicks[w].aSaved ? 'the first' : 'NOT the first') + (twoTicks[w].bSaved ? ' and the second' : ' only') + '; ticks ' + (twoTicks[w].ticksMatch ? 'match' : 'DO NOT match') + '; words: ' + twoTicks[w].words.join(' → ')).join('; ');
    });

    // (f) At 1360 px on Home, at normal speed: ⋮ Not interested on one card, then 300 ms later ⋮ on another card. While the
    // first is out the second ⋮ is disabled and dimmed, so nothing is chosen there in silence: only the first is recorded,
    // and its words are said.
    const quick = {};
    {
      await route(page, '#/home'); const before = (await a.read('feedback.list')).feedback.length;
      const center = async loc => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      await sampleOn(page);
      await page.mouse.click(...await center(page.locator('[data-feed] [data-action=menu]').nth(0)));
      await page.mouse.click(...await center(page.locator('.popup:not([hidden]) [data-action=not-interested]')));
      await page.waitForTimeout(300);
      const opener = page.locator('[data-feed] [data-action=menu]').nth(1);
      quick.second = await opener.evaluate(b => ({disabled: b.disabled, dim: Number(getComputedStyle(b).opacity), cursor: getComputedStyle(b).cursor}));
      await page.mouse.click(...await center(opener));
      quick.menuOpened = await count(page, '.popup:not([hidden])');
      await page.waitForTimeout(1500); await settled(page);
      const {words} = await sampleOff(page); quick.words = words;
      quick.added = (await a.read('feedback.list')).feedback.length - before;
      console.log('S9 (f) two quick writes: ' + JSON.stringify(quick));
    }
    await step(page, 'At 1360 px on Home, at normal speed: ⋮ Not interested on one card, then 300 ms later the ⋮ of another card.',
      'The second ⋮ is disabled and dimmed while the first is saved (nothing opens), so nothing is chosen in silence; the first is recorded and its words are said.', async () => {
      check('S9 a second write control used 300 ms after a first is visibly unavailable, and the first write is recorded with its words',
        quick.second.disabled && quick.second.dim < 1 && quick.second.cursor === 'not-allowed' && quick.menuOpened === 0 && quick.added === 1 && /^Got it/.test(quick.words.at(-1) || ''));
      return 'second ⋮ ' + (quick.second.disabled ? 'disabled' : 'ENABLED') + ' at opacity ' + quick.second.dim + ', cursor ' + quick.second.cursor + '; menus opened ' + quick.menuOpened + '; feedback recorded ' + quick.added + '; words: ' + quick.words.join(' → ');
    });
    // Steps 25 and 26: a read overtaken by a page change never draws its page over the newer one. Once History is drawn, a
    // sampler records every 20 ms its heading, rows, tab title, address and marked guide item, and the words said; none may change.
    const watchHistory = p => p.evaluate(() => { const snap = () => ({h: document.querySelector('main h2')?.textContent || '', rows: document.querySelectorAll('main [data-row]').length,
      title: document.title, hash: location.hash, nav: document.querySelector('[data-nav][aria-current=page]')?.dataset.nav || null, watch: !!document.querySelector('main [data-watch]'),
      playlists: !!document.querySelector('main [data-playlists]'), text: document.querySelector('main')?.textContent.length || 0, dialog: !!document.querySelector('dialog[open]')});
      window.kwH = [snap()]; window.kwHIv = setInterval(() => window.kwH.push(snap()), 20);
      window.kwHW = []; const tt = document.querySelector('#toast-text'); window.kwHObs = new MutationObserver(() => { if (tt.textContent) window.kwHW.push(tt.textContent); });
      window.kwHObs.observe(tt, {childList: true, characterData: true, subtree: true}); });
    const stopHistory = p => p.evaluate(() => { clearInterval(window.kwHIv); window.kwHObs.disconnect(); return {samples: window.kwH, words: window.kwHW}; });
    const historyDrawn = p => p.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/history' && document.querySelector('#app').getAttribute('aria-busy') === 'false'
      && document.querySelector('main h2')?.textContent === 'Watch history', null, {timeout: 40000});
    const rowsText = n => n + (n === 1 ? ' row' : ' rows');
    const unchanged = ({samples}) => { const f = samples[0]; return samples.filter(x => x.h !== f.h || x.rows !== f.rows || x.title !== f.title || x.hash !== '#/history' || x.nav !== 'history' || x.watch || x.playlists).length; };

    // Step 25, at 1360 and 390 px: a video opened with its videos.get answer delivered 4 s late, then History 300 ms later.
    const lateVideo = {};
    for (const [w, p] of [['1360', page], ['390', phoneA]]) {
      await route(p, '#/home'); let hold = true, asked = 0, delivered = 0;
      await p.route('**/api/call', async rt => { try { if (hold && rt.request().postDataJSON()?.name === K('videos.get')) { hold = false; asked = Date.now(); const resp = await rt.fetch();
        await new Promise(res => setTimeout(res, 4000)); delivered = Date.now(); return rt.fulfill({response: resp}); } await rt.fulfill({response: await rt.fetch()}); } catch {} });
      // History opens 300 ms after the video's read has gone out (so that read is really overtaken, not cancelled before it).
      await p.evaluate(c => { location.hash = '#/video/' + c; }, CARD);
      const t0 = Date.now(); while (!asked && Date.now() - t0 < 40000) await p.waitForTimeout(25);
      await p.waitForTimeout(300);
      await p.evaluate(() => { location.hash = '#/history'; }); await historyDrawn(p); await watchHistory(p);
      const t1 = Date.now(); while (!delivered && Date.now() - t1 < 40000) await p.waitForTimeout(50);
      await p.waitForTimeout(1500);
      const got = await stopHistory(p); await p.unrouteAll({behavior: 'wait'});
      lateVideo[w] = {asked: !!asked, delivered: !!delivered, samples: got.samples.length, changed: unchanged(got), first: got.samples[0], last: got.samples.at(-1), words: got.words};
      console.log('S9 late video read at ' + w + ': ' + JSON.stringify({...lateVideo[w], first: undefined, last: {h: lateVideo[w].last.h, rows: lateVideo[w].last.rows, nav: lateVideo[w].last.nav, watch: lateVideo[w].last.watch}}));
    }
    await step(page, 'At 1360 and 390 px, open a video whose read is answered at once but delivered 4 s late, and open History 300 ms after that read goes out.',
      'History is drawn and stays: its heading, rows, tab title, address and guide item never change when the video’s late answer comes, and nothing is said.', async () => {
      const ok = x => x.asked && x.delivered && x.samples > 100 && x.changed === 0 && x.words.length === 0;
      check('S9 a video read overtaken by History never draws the video over History (1360 and 390 px)', ok(lateVideo['1360']) && ok(lateVideo['390']));
      return ['1360', '390'].map(w => w + ' px: ' + lateVideo[w].samples + ' samples after History was drawn, ' + lateVideo[w].changed + ' changed; “' + lateVideo[w].last.h + '”, '
        + rowsText(lateVideo[w].last.rows) + ', guide ' + lateVideo[w].last.nav + '; words: ' + (lateVideo[w].words.join(' → ') || 'none')).join('; ');
    });

    // Step 26, at 1360 and 390 px: on Playlists, a second MCP client renames a playlist; the 3-second check's quiet re-read of the
    // page has its list answered at once but delivered 4 s late; History is opened 300 ms after that read was asked.
    const lateQuiet = {};
    for (const [w, p] of [['1360', page], ['390', phoneA]]) {
      await route(p, '#/playlists');
      const target = (await a.read('playlists.list')).playlists.find(x => !x.system), newName = 'Renamed elsewhere ' + w;
      let armed = false, asked = 0, delivered = 0;
      await p.route('**/api/call', async rt => { try { if (armed && rt.request().postDataJSON()?.name === K('playlists.list')) { armed = false; asked = Date.now(); const resp = await rt.fetch();
        await new Promise(res => setTimeout(res, 4000)); delivered = Date.now(); return rt.fulfill({response: resp}); } await rt.fulfill({response: await rt.fetch()}); } catch {} });
      armed = true; await a.write('playlists.update', {id: target.playlist_id, patch: {name: newName}});
      const t0 = Date.now(); while (!asked && Date.now() - t0 < 10000) await p.waitForTimeout(25);
      await p.waitForTimeout(300);
      await p.evaluate(() => { location.hash = '#/history'; }); await historyDrawn(p); await watchHistory(p);
      const t1 = Date.now(); while (!delivered && Date.now() - t1 < 40000) await p.waitForTimeout(50);
      await p.waitForTimeout(1500);
      const got = await stopHistory(p); await p.unrouteAll({behavior: 'wait'});
      const shownName = await p.evaluate(n => document.querySelector('main').textContent.includes(n), newName);
      lateQuiet[w] = {asked: !!asked, delivered: !!delivered, samples: got.samples.length, changed: unchanged(got), shownName, last: got.samples.at(-1), words: got.words};
      console.log('S9 late quiet re-read at ' + w + ': ' + JSON.stringify({...lateQuiet[w], last: {h: lateQuiet[w].last.h, rows: lateQuiet[w].last.rows, nav: lateQuiet[w].last.nav, playlists: lateQuiet[w].last.playlists}}));
      await a.write('playlists.update', {id: target.playlist_id, patch: {name: target.name}});   // its name back, so later steps start alike
    }
    await step(page, 'At 1360 and 390 px on Playlists, a second MCP client renames a playlist; the 3-second check’s quiet re-read has its list delivered 4 s late; History is opened meanwhile.',
      'History is drawn and stays: its heading, rows, tab title, address and guide item never change when the late list comes, the renamed playlist never shows over it, and nothing is said.', async () => {
      const ok = x => x.asked && x.delivered && x.samples > 100 && x.changed === 0 && !x.shownName && x.words.length === 0;
      check('S9 a quiet re-read overtaken by History never draws Playlists over History (1360 and 390 px)', ok(lateQuiet['1360']) && ok(lateQuiet['390']));
      return ['1360', '390'].map(w => w + ' px: ' + lateQuiet[w].samples + ' samples after History was drawn, ' + lateQuiet[w].changed + ' changed; “' + lateQuiet[w].last.h + '”, '
        + rowsText(lateQuiet[w].last.rows) + ', guide ' + lateQuiet[w].last.nav + '; the renamed playlist ' + (lateQuiet[w].shownName ? 'SHOWN' : 'not shown') + '; words: ' + (lateQuiet[w].words.join(' → ') || 'none')).join('; ');
    });
    // Step 27: reads made inside a page say nothing and open nothing once their page is left. At 1360 and 390 px, Save on a
    // watch page has its playlists read delivered 4 s late, and History opens 300 ms after that read goes out: the Save dialog
    // never opens over History, and nothing is said. At 1360 px, a History preview whose read fails (HTTP 500, 3 s late) after
    // Home is opened says nothing over Home.
    const lateSave = {};
    for (const [w, p] of [['1360', page], ['390', phoneA]]) {
      await route(p, '#/video/' + CARD); let armed = true, asked = 0, delivered = 0;
      await p.route('**/api/call', async rt => { try { if (armed && rt.request().postDataJSON()?.name === K('playlists.list')) { armed = false; asked = Date.now(); const resp = await rt.fetch();
        await new Promise(res => setTimeout(res, 4000)); delivered = Date.now(); return rt.fulfill({response: resp}); } await rt.fulfill({response: await rt.fetch()}); } catch {} });
      await p.click('[data-action=save]');
      const t0 = Date.now(); while (!asked && Date.now() - t0 < 40000) await p.waitForTimeout(25);
      await p.waitForTimeout(300);
      await p.evaluate(() => { location.hash = '#/history'; }); await historyDrawn(p); await watchHistory(p);
      const t1 = Date.now(); while (!delivered && Date.now() - t1 < 40000) await p.waitForTimeout(50);
      await p.waitForTimeout(1500);
      const got = await stopHistory(p); await p.unrouteAll({behavior: 'wait'});
      lateSave[w] = {asked: !!asked, delivered: !!delivered, samples: got.samples.length, dialogOpened: got.samples.filter(x => x.dialog).length, changed: unchanged(got), words: got.words};
      console.log('S9 late Save read at ' + w + ': ' + JSON.stringify(lateSave[w]));
      if (await p.evaluate(() => !!document.querySelector('dialog[open]'))) await p.keyboard.press('Escape');
    }
    const latePreview = {};
    {
      await route(page, '#/history'); page.expected.push(/status of 500/);
      let armed = false, asked = 0, delivered = 0;
      await page.route('**/api/call', async rt => { try { if (armed && rt.request().postDataJSON()?.name === K('history.list')) { armed = false; asked = Date.now();
        await new Promise(res => setTimeout(res, 3000)); delivered = Date.now(); return rt.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})}); }
        await rt.fulfill({response: await rt.fetch()}); } catch {} });
      await page.fill('input[name=from]', '2026-11-10'); await page.fill('input[name=to]', '2026-11-10');
      armed = true; await page.click('[data-action=preview-range]');
      const t0 = Date.now(); while (!asked && Date.now() - t0 < 40000) await page.waitForTimeout(25);
      await page.waitForTimeout(300);
      await page.evaluate(() => { location.hash = '#/home'; });
      await page.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/home' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000});
      await page.evaluate(() => { window.kwPW = []; const tt = document.querySelector('#toast-text'); window.kwPWObs = new MutationObserver(() => { if (tt.textContent) window.kwPW.push(tt.textContent); });
        window.kwPWObs.observe(tt, {childList: true, characterData: true, subtree: true}); });
      const t1 = Date.now(); while (!delivered && Date.now() - t1 < 40000) await page.waitForTimeout(50);
      await page.waitForTimeout(1500);
      Object.assign(latePreview, {asked: !!asked, delivered: !!delivered, words: await page.evaluate(() => { window.kwPWObs.disconnect(); return window.kwPW; }),
        toastShown: await page.evaluate(() => !document.querySelector('#toast').hidden), home: (await page.getAttribute('#app', 'data-rendered')) === '#/home'});
      await page.unrouteAll({behavior: 'wait'});
      console.log('S9 late History preview: ' + JSON.stringify(latePreview));
    }
    await step(page, 'At 1360 and 390 px on a watch page, click Save while its playlists read is delivered 4 s late, and open History 300 ms after that read goes out; at 1360 px, start a History preview whose read fails 3 s late, and open Home meanwhile.',
      'The Save dialog never opens over History and nothing is said; History stays as drawn. The failed preview says nothing over Home.', async () => {
      const ok = x => x.asked && x.delivered && x.samples > 100 && x.dialogOpened === 0 && x.changed === 0 && x.words.length === 0;
      check('S9 a Save read answered after the page is left opens no dialog and says nothing (1360 and 390 px)', ok(lateSave['1360']) && ok(lateSave['390']));
      check('S9 a History preview that fails after History is left says nothing over the new page', latePreview.asked && latePreview.delivered && latePreview.home && latePreview.words.length === 0 && !latePreview.toastShown);
      return ['1360', '390'].map(w => w + ' px: the Save dialog ' + (lateSave[w].dialogOpened ? 'OPENED in ' + lateSave[w].dialogOpened + ' samples' : 'never opened') + ' over ' + lateSave[w].samples + ' samples; History changed in '
        + lateSave[w].changed + '; words: ' + (lateSave[w].words.join(' → ') || 'none')).join('; ') + '. The failed preview, after Home opened: words ' + (latePreview.words.join(' → ') || 'none') + (latePreview.toastShown ? ', a message shown' : ', no message');
    });
    // A tick in the Save dialog with a name typed under "+ Create new playlist", at 1360 and 390 px: the box is saved, the
    // dialog stays open and says what was saved, and the name stays. Unticking it again (which also puts the playlist back)
    // keeps the name too.
    const TYPED = 'Typed, then a box ticked';
    for (const [w, p] of widths) {
      await route(p, '#/video/' + SLAB);
      await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]');
      const target = await p.evaluate(() => { const b = [...document.querySelectorAll('dialog[open] input[data-playlist]')].find(x => !x.checked);
        return {id: b.dataset.playlist, name: b.closest('label').querySelector('span').textContent}; });
      await p.click('dialog [data-save-dialog] summary'); await p.fill('dialog [data-save-dialog] input[name=name]', TYPED);
      await act(p, () => p.check('dialog [data-playlist="' + target.id + '"]'));
      await p.locator('dialog [data-playlist="' + target.id + '"]').scrollIntoViewIfNeeded();
      await step(p, 'At ' + w + ' px on What’s Up: October 2026, click Save, open “+ Create new playlist” and type a name, then tick ' + target.name + '.',
        'The dialog stays open: the box is ticked, the dialog says “Saved to ' + target.name + '.”, and the typed name is still there.', async () => {
          const shown = await p.evaluate(id => ({open: document.querySelector('dialog').open, ticked: document.querySelector('dialog input[data-playlist="' + id + '"]').checked,
            said: document.querySelector('dialog [data-save-status]').textContent, panel: document.querySelector('dialog details').open, name: document.querySelector('dialog input[name=name]').value}), target.id);
          const held = (await a.read('playlists.get', {playlist_id: target.id})).playlist.items.some(i => i.video.video_id === SLAB);
          check('S9 at ' + w + ' px a tick in the Save dialog saves without closing it: the box ticked, the save said in the dialog and in the page’s message, and a name typed under “+ Create new playlist” kept',
            shown.open && shown.ticked && shown.said === 'Saved to ' + target.name + '.' && shown.panel && shown.name === TYPED && held && (await message(p)).includes('Saved to ' + target.name + '.'));
          return 'The dialog is open; ' + target.name + ' is ticked; it says “' + shown.said + '”; the name field holds “' + shown.name + '”.';
        });
      await act(p, () => p.uncheck('dialog [data-playlist="' + target.id + '"]'));
      const untick = {open: await p.evaluate(() => document.querySelector('dialog').open), name: await p.inputValue('dialog [data-save-dialog] input[name=name]'),
        said: await p.textContent('dialog [data-save-status]'), held: (await a.read('playlists.get', {playlist_id: target.id})).playlist.items.some(i => i.video.video_id === SLAB)};
      check('S9 at ' + w + ' px unticking in the same dialog removes the video, says so in the dialog, and still keeps the typed name',
        untick.open && untick.name === TYPED && untick.said === 'Removed from ' + target.name + '.' && !untick.held);
      await cancel(p);
    }
    // Edit details after a refused Save, field by field, at 1360 and 390 px: a change to another playlist refuses the Save and
    // every field keeps what was typed; the privacy changed elsewhere then shows the new value with a note, the other two keep
    // theirs; the next Save goes through and writes only those two. Both playlists are deleted afterwards.
    for (const [w, p] of widths) {
      const id = await newList('Field by field ' + w), other = await newList('Another list ' + w), typedName = 'Typed name ' + w, typedWords = 'Typed description ' + w;
      const refusedSave = async change => { await a.write('playlists.update', change); if (await p.isVisible('[data-action=dismiss-message]')) await p.click('[data-action=dismiss-message]');
        await p.click('[data-action=save-playlist]'); await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await settled(p); return editShown(p); };
      await route(p, '#/playlist/' + id);
      await p.click('[data-edit-playlist] summary');
      await p.fill('[data-edit-playlist] input[name=name]', typedName); await p.fill('[data-edit-playlist] input[name=description]', typedWords); await p.selectOption('[data-edit-playlist] select[name=privacy]', 'public');
      const unrelated = await refusedSave({id: other, patch: {description: 'Changed by the agent'}});
      const unrelatedTwice = await refusedSave({id: other, patch: {description: 'Changed by the agent again'}});
      const changed = await refusedSave({id, patch: {privacy: 'unlisted'}});
      await step(p, 'At ' + w + ' px, open a playlist’s Edit details and change its name, description and privacy; the agent changes another playlist, Save, twice; the agent sets this playlist to Unlisted, Save.',
        'All three saves are refused. After the first two, the three fields hold what was typed; after the third, the privacy shows Unlisted with “' + CHANGED_NOTE + '”, and the name and description still hold what was typed.', async () => {
          check('S9 at ' + w + ' px a Save refused twice in a row for a change to another playlist keeps every field of Edit details as typed; a field changed elsewhere shows the new value with a note, and the others keep what was typed',
            same(unrelated, {open: true, name: typedName, description: typedWords, privacy: 'public', notes: []}) && same(unrelatedTwice, unrelated)
            && same(changed, {open: true, name: typedName, description: typedWords, privacy: 'unlisted', notes: ['privacy: ' + CHANGED_NOTE]})
            && (await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth)));
          const told = x => 'name “' + x.name + '”, description “' + x.description + '”, privacy ' + ({private: 'Private', unlisted: 'Unlisted', public: 'Public'})[x.privacy] + (x.notes.length ? ', with the note “' + CHANGED_NOTE + '”' : ', no note');
          return 'After the first two: ' + told(unrelatedTwice) + '; after the third: ' + told(changed) + '.';
        });
      const sent = p.waitForRequest(q => q.url().endsWith('/api/call') && q.postDataJSON()?.name === K('playlists.update'));
      await act(p, () => p.click('[data-action=save-playlist]'));
      const kept = (await a.read('playlists.get', {playlist_id: id})).playlist, patchSent = (await sent).postDataJSON().arguments.patch;
      check('S9 at ' + w + ' px the next Save then goes through, sending only the typed name and description, and the privacy set elsewhere stays',
        same(patchSent, {name: typedName, description: typedWords}) && kept.name === typedName && kept.description === typedWords && kept.privacy === 'unlisted' && (await message(p)).includes('Playlist details saved.') && !(await count(p, '[data-changed]')));
      // The same on Refresh; closing the panel then drops the note, and it opens again with the saved name.
      await p.click('[data-edit-playlist] summary'); await p.fill('[data-edit-playlist] input[name=name]', typedName + ' again');
      await a.write('playlists.update', {id, patch: {name: 'Renamed by the agent ' + w}});
      await act(p, () => p.click('[data-action=refresh]'));
      const onRefresh = await editShown(p);
      await p.click('[data-edit-playlist] summary'); await p.click('[data-edit-playlist] summary');
      const reopened = await editShown(p);
      check('S9 at ' + w + ' px Refresh shows a name changed elsewhere with its note, and closing the panel drops the note',
        onRefresh.open && onRefresh.name === 'Renamed by the agent ' + w && same(onRefresh.notes, ['name: ' + CHANGED_NOTE]) && reopened.open && reopened.name === onRefresh.name && reopened.notes.length === 0);
      await route(p, '#/home');
      for (const x of [id, other]) await a.write('playlists.delete', {id: x});
    }
    // What a refusal says is on screen without scrolling, and nothing covers it (the top bar, the message at the bottom), with
    // the button at the top of the window and at its bottom, at 1360 and 390 px. Choices that save as soon as they are made,
    // and the Save dialog's ticks, go back to the saved value when refused, and are saved when made again. Words typed in a
    // reply whose comment was deleted elsewhere stay readable.
    const onScreen = (p, sel) => p.evaluate(sel => { const xs = [...document.querySelectorAll(sel)].filter(x => x.textContent.trim() && x.getClientRects().length);
      return xs.length > 0 && xs.every(x => { const r = x.getBoundingClientRect();
        return [[0.5, 0.5], [0.05, 0.15], [0.95, 0.15], [0.05, 0.85], [0.95, 0.85]].every(([i, j]) => { const X = r.left + r.width * i, Y = r.top + r.height * j;
          return X >= 0 && Y >= 0 && X < innerWidth && Y < innerHeight && x.contains(document.elementFromPoint(X, Y)); }); }); }, sel);
    const pressAt = (p, sel, block) => p.evaluate(([s, b]) => { const x = document.querySelector(s); x.scrollIntoView({block: b, behavior: 'instant'}); x.click(); }, [sel, block]);
    const dismiss = async p => { if (await p.isVisible('[data-action=dismiss-message]')) await p.click('[data-action=dismiss-message]'); };
    const staleSaid = async p => { await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await settled(p); };
    for (const [w, p] of widths) {
      const id = await newList('On screen ' + w), other = await newList('Changed elsewhere ' + w), E = '[data-edit-playlist] ', seen = {};
      const elsewhere = n => a.write('playlists.update', {id: other, patch: {description: 'Change ' + n}});
      for (const block of ['start', 'end']) {
        await route(p, '#/home'); await route(p, '#/playlist/' + id); if (!await p.isVisible(E + 'input[name=name]')) await p.click(E + 'summary');   // open already with a name typed before
        await p.fill(E + 'input[name=name]', 'Typed ' + block); await p.selectOption(E + 'select', 'public');
        await a.write('playlists.update', {id, patch: {name: 'Elsewhere ' + block, privacy: block === 'start' ? 'unlisted' : 'private'}});
        await dismiss(p); await pressAt(p, '[data-action=save-playlist]', block); await staleSaid(p);
        seen[block] = {notes: await count(p, E + '[data-changed]'), notesShown: await onScreen(p, E + '[data-changed]'), message: await onScreen(p, '#toast')};
        await dismiss(p); await p.fill(E + 'input[name=name]', ' '); await pressAt(p, '[data-action=save-playlist]', block); await p.waitForTimeout(100);
        seen[block].blank = (await text(p, 'main .inline-error:not(:empty)')) === 'Give the playlist a name.' && await onScreen(p, 'main .inline-error');
      }
      await p.fill(E + 'input[name=name]', 'Typed end'); await pressAt(p, '[data-action=save-playlist]', 'end'); await p.waitForTimeout(100); await settled(p);
      await step(p, 'At ' + w + ' px in “Edit details”, with Save at the top of the window and then at its bottom: Save after the agent changed the name and the privacy; then Save with a blank name.',
        'Without scrolling, the refusal, both “Changed elsewhere” notes and “Give the playlist a name.” are on screen, with nothing over them.', async () => {
          check('S9 at ' + w + ' px a refused Save’s message, its notes and a blank name’s refusal are on screen and uncovered, with Save at the top and at the bottom of the window',
            Object.values(seen).every(x => x.notes === 2 && x.notesShown && x.message && x.blank));
          return Object.entries(seen).map(([b, x]) => 'Save at the ' + (b === 'start' ? 'top' : 'bottom') + ': ' + x.notes + ' notes ' + (x.notesShown ? 'on screen' : 'NOT on screen') + ', message ' + (x.message ? 'on screen' : 'NOT on screen') + ', blank name ' + (x.blank ? 'on screen' : 'NOT on screen')).join('; ') + '.';
        });
      // Save-on-change choices: the Host fails the write (HTTP 500, injected), then the agent's change refuses it, then it is saved.
      await route(p, '#/supervision'); p.expected.push(/status of 500/);
      const child = async () => (await a.read('supervision.get', {supervised_id: TALI})).supervised, start = await child(), choices = [];
      for (const [name, value, back] of [['approved_only', !start.approved_only, start.approved_only], ['content_level', 'all', start.content_level]]) for (const want of [value, back]) {
        const c = p.locator('main [name=' + name + ']'), box = typeof want === 'boolean', shownNow = () => c.evaluate(x => x.type === 'checkbox' ? x.checked : x.value), was = await shownNow();
        const choose = () => box ? c.click() : c.selectOption(want), x = {name, was, want};
        await dismiss(p); let failing = true;
        await p.route('**/api/call', q => failing && q.request().postDataJSON()?.name === K('supervision.update') ? q.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})}) : q.continue());
        await choose(); await p.locator('#toast[data-code]').waitFor({state: 'visible'}); await settled(p);
        failing = false; await p.unroute('**/api/call'); x.afterFailure = await shownNow();
        await dismiss(p); await elsewhere(name + want); await choose(); await staleSaid(p); x.afterStale = await shownNow(); x.held = (await child())[name];
        await dismiss(p); await act(p, choose); x.saved = (await child())[name]; choices.push(x);
      }
      p.expected.pop();
      provoked('s9', 'Supervision changes at ' + w + ' px whose write the Host fails (HTTP 500, injected)', 'A message, and the choice back at its saved value', 'The same choice made again');
      await step(p, 'At ' + w + ' px on Supervision, tick and untick “Approved channels only”, set the content level to All and back; each first with the Host failing the save (injected), then after a change by the agent, then again.',
        'Each refused choice goes back to the saved value; made again, it is saved.', async () => {
          check('S9 at ' + w + ' px a tick, an untick and a menu’s choice that were not saved go back to the saved value, and are saved when made again',
            choices.length === 4 && choices.every(x => x.want !== x.was && x.afterFailure === x.was && x.afterStale === x.was && x.held === x.was && x.saved === x.want));
          return choices.length + ' choices: each went back twice, then was saved.';
        });
      // The Save dialog: a tick and an untick refused as stale, then made again.
      await route(p, '#/video/' + SLAB); await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]');
      const tickBox = 'dialog [data-playlist="' + other + '"]', holds = async () => (await a.read('playlists.get', {playlist_id: other})).playlist.items.some(i => i.video.video_id === SLAB), ticks = [];
      for (const want of [true, false]) {
        await elsewhere('tick ' + want); await p.click(tickBox);
        await p.waitForFunction(() => document.querySelector('dialog .inline-error').textContent && !document.querySelector('dialog .save-list[data-reading]')); await settled(p);
        const x = {want, said: await onScreen(p, 'dialog .inline-error'), shown: await p.isChecked(tickBox), held: await holds()};
        await act(p, () => p.click(tickBox)); ticks.push({...x, saved: await holds()});
      }
      await newPanel(p); await p.fill('dialog input[name=name]', 'Not made'); await elsewhere('create'); await p.click('dialog [data-action=create-playlist]');
      await p.waitForFunction(() => document.querySelector('dialog .inline-error').textContent); await settled(p); await p.waitForTimeout(100);
      const createSaid = await onScreen(p, 'dialog .inline-error');
      await step(p, 'At ' + w + ' px in the Save dialog, tick a playlist and untick it, each first after a change by the agent and then again; then Create after another such change.',
        'Each refusal is said in the dialog, on screen; the box goes back, and made again the change is saved.', async () => {
          check('S9 at ' + w + ' px a refused tick and untick in the Save dialog go back and are saved when made again; each refusal, Create’s too, is on screen in the dialog',
            ticks.every(x => x.said && x.shown === !x.want && x.held === !x.want && x.saved === x.want) && createSaid);
          return 'A tick and an untick: each went back once, then was saved; the refusals were on screen.';
        });
      await cancel(p);
      // A reply being written when its comment is deleted elsewhere.
      const mine = (await a.write('comments.post', {video_id: SLAB, text: 'A comment the agent deletes'})).receipt.object_id, T = '[data-comment="' + mine + '"] ', WORDS = 'A reply that lost its comment';
      await route(p, '#/video/' + SLAB); await click(p, T + '[data-action=reply]'); await p.fill(T + 'textarea[name=reply]', WORDS);
      await a.write('comments.delete', {id: mine}); await dismiss(p); await pressAt(p, T + '[data-action=post-reply]', 'end'); await staleSaid(p);
      await step(p, 'At ' + w + ' px, write a reply to a comment; the agent deletes the comment; click Reply.', 'The reply is refused; a note on screen says it was not posted and why, with the words typed.', async () => {
        const note = await text(p, '[data-unsent]').catch(() => '');
        check('S9 at ' + w + ' px a reply whose comment was deleted elsewhere is not lost: a note on screen gives its words and why it was not posted',
          note === 'Your reply was not posted: the comment it answers was deleted. You typed: “' + WORDS + '”' && await onScreen(p, '[data-unsent]') && await onScreen(p, '#toast'));
        return note;
      });
      await route(p, '#/home');
      for (const x of [id, other]) await a.write('playlists.delete', {id: x});
    }
    // The Save dialog after a refusal, when the playlists themselves changed elsewhere, at 1360 and 390 px: one now holds the
    // video, one is renamed, one is deleted and one is new. The dialog then shows them as they are, with the typed name, the
    // privacy and the focus kept; if they cannot be read again, it does not claim the current state. Escape while a tick is
    // being saved gives the focus back to Save.
    const JULY_PAGE = 'vid-c195030279', dialogList = p => p.evaluate(() => [...document.querySelectorAll('dialog .save-list label')].map(l => [l.querySelector('input').dataset.playlist, l.querySelector('span').textContent, l.querySelector('input').checked]));
    const savedList = async () => (await a.read('playlists.list', {video_id: JULY_PAGE})).playlists.map(x => [x.playlist_id, x.name, x.contains_video]);
    const dialogSaid = p => p.waitForFunction(() => document.querySelector('dialog .inline-error').textContent && !document.querySelector('dialog .save-list[data-reading]') && document.querySelector('#app').getAttribute('aria-busy') === 'false');
    const inDialog = p => p.evaluate(() => ({name: document.querySelector('dialog input[name=name]').value, privacy: document.querySelector('dialog select').value, focus: document.activeElement.dataset.playlist || document.activeElement.name || document.activeElement.tagName, said: document.querySelector('dialog .inline-error').textContent}));
    for (const [w, p] of widths) {
      const [tickIt, fill, rename, remove] = [await newList('Tick me ' + w), await newList('Filled elsewhere ' + w), await newList('Old name ' + w), await newList('Deleted elsewhere ' + w)];
      const fillIt = async (id, on) => { const ids = (await a.read('playlists.get', {playlist_id: id})).playlist.items.map(i => i.video.video_id).filter(x => x !== JULY_PAGE); await a.write('playlists.update', {id, patch: {video_ids: on ? [...ids, JULY_PAGE] : ids}}); };
      const box = id => 'dialog [data-playlist="' + id + '"]';
      await route(p, '#/video/' + JULY_PAGE); await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]');
      await newPanel(p); await p.fill('dialog input[name=name]', 'Typed and kept'); await p.selectOption('dialog select', 'public');
      await fillIt(fill, true); await a.write('playlists.update', {id: rename, patch: {name: 'New name ' + w}}); await a.write('playlists.delete', {id: remove});
      const made = await newList('Made elsewhere ' + w);
      await p.click(box(tickIt)); await dialogSaid(p);
      const afterTick = {rows: await dialogList(p), ...await inDialog(p), seen: await onScreen(p, 'dialog .inline-error')}, savedThen = await savedList();
      await step(p, 'At ' + w + ' px on What’s Up: July 2026, open Save and type a name; the agent adds the video to one playlist, renames one, deletes one and makes one; tick a fifth.',
        'The tick is refused; the dialog lists the playlists as they are now, with the first one ticked, and keeps the typed name, the privacy and the focus.', async () => {
          check('S9 at ' + w + ' px after a refused tick the Save dialog shows the playlists as they are now (ticks, names, one deleted, one new), and keeps the typed name, the privacy and the focus',
            same(afterTick.rows, savedThen) && afterTick.rows.some(x => x[0] === fill && x[2]) && afterTick.rows.some(x => x[1] === 'New name ' + w) && !afterTick.rows.some(x => x[0] === remove) && afterTick.rows.some(x => x[0] === made)
            && afterTick.name === 'Typed and kept' && afterTick.privacy === 'public' && afterTick.focus === tickIt && /Something changed elsewhere/.test(afterTick.said) && afterTick.seen);
          return plural(afterTick.rows.length, 'playlist') + ' listed as saved; “' + afterTick.name + '” kept.';
        });
      await act(p, () => p.click(box(fill))); const unticked = !(await savedList()).find(x => x[0] === fill)[2];
      await fillIt(fill, true); await a.write('playlists.update', {id: rename, patch: {name: 'Newest name ' + w}});
      await p.press('dialog input[name=name]', 'Enter'); await dialogSaid(p);
      const afterCreate = {rows: await dialogList(p), ...await inDialog(p)}, savedNow = await savedList();
      let failLists = true; p.expected.push(/status of 500/);
      await p.route('**/api/call', q => failLists && q.request().postDataJSON()?.name === K('playlists.list') ? q.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})}) : q.continue());
      await fillIt(fill, false); await p.click(box(tickIt)); await dialogSaid(p);
      const unread = {...await inDialog(p), toast: await p.isVisible('#toast') ? await text(p, '#toast-text') : ''};
      failLists = false; await p.unroute('**/api/call'); p.expected.pop();
      provoked('s9', 'A refused tick in the Save dialog at ' + w + ' px whose playlists the Host then fails to read (HTTP 500, injected)', 'In the dialog: "' + unread.said + '"', 'Close, then Save again');
      await step(p, 'At ' + w + ' px, untick the playlist filled elsewhere; after more changes by the agent press Enter in the typed name; then tick again after another, with the Host failing the read of the playlists (injected).',
        'The untick is saved. The refused Create shows the playlists as they are now and keeps the name. With the playlists unread, the dialog says they may be out of date.', async () => {
          check('S9 at ' + w + ' px a refused Create in the Save dialog shows the playlists as they are now and keeps what was typed with the focus in the name; a box filled elsewhere can be unticked at once',
            unticked && same(afterCreate.rows, savedNow) && afterCreate.name === 'Typed and kept' && afterCreate.privacy === 'public' && afterCreate.focus === 'name' && !savedNow.some(x => x[1] === 'Typed and kept'));
          check('S9 at ' + w + ' px a refusal in the Save dialog whose playlists cannot be read again does not claim the current state', /may be out of date/.test(unread.said) && !/current state/.test(unread.said + unread.toast));
          return '“' + unread.said + '”';
        });
      await cancel(p);
      // Escape while the tick is being saved (its write held 1.2 s).
      await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]');
      await p.route('**/api/call', async q => { if (q.request().postDataJSON()?.name === K('playlists.update')) await new Promise(res => setTimeout(res, 1200)); return q.continue(); });
      await act(p, async () => { const sent = p.waitForRequest(q => q.url().endsWith('/api/call') && q.postDataJSON()?.name === K('playlists.update')); await p.click(box(tickIt)); await sent; await p.keyboard.press('Escape'); });
      await p.unroute('**/api/call'); await p.waitForTimeout(100);
      const escaped = {open: await p.evaluate(() => document.querySelector('dialog').open), focus: await p.evaluate(() => document.activeElement?.dataset.action || document.activeElement?.tagName), saved: (await savedList()).find(x => x[0] === tickIt)[2]};
      await step(p, 'At ' + w + ' px, open Save, tick a playlist (its save held 1.2 s) and press Escape meanwhile.', 'The dialog closes, the tick is saved, and the focus is back on Save.', async () => {
        check('S9 at ' + w + ' px Escape while a tick is being saved gives the focus back to Save', !escaped.open && escaped.saved && escaped.focus === 'save');
        return 'Dialog closed; saved; focus on ' + (escaped.focus === 'save' ? 'Save' : 'another place') + '.';
      });
      // One message at a time: a refused save, then the form's own check, then a saved change, on four forms.
      const shownNow = async () => { await p.waitForTimeout(100); return p.evaluate(() => [...document.querySelectorAll('#toast-text, main div.inline-error, main [data-check-empty], main [data-child-empty], dialog[open] .inline-error, dialog[open] [data-save-status]')]
        .filter(x => x.textContent && x.checkVisibility()).map(x => ({words: x.textContent, seen: (() => { const b = x.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!at && x.contains(at); })()}))); };
      const one = (xs, words) => new Set(xs.map(x => x.words)).size === 1 && words.test(xs[0].words) && xs.some(x => x.seen), STALE = /^Something changed elsewhere/, turns = {};
      const other = () => a.write('playlists.update', {id: made, patch: {description: 'Turn ' + Math.random()}});
      const turn = async (name, refuse, own, ownWords, save, savedWords) => { await dismiss(p); await other(); await refuse(); await p.locator('#toast[data-code=stale_version]').waitFor({state: 'attached'}); await settled(p);
        const x = {refused: await shownNow()}; await own(); x.own = await shownNow(); await act(p, save); x.saved = await shownNow();
        turns[name] = {ok: one(x.refused, STALE) && one(x.own, ownWords) && one(x.saved, savedWords), ...x}; };
      const E = '[data-edit-playlist] ', SAVE_EDIT = '[data-action=save-playlist]';
      await route(p, '#/playlist/' + made); await p.click(E + 'summary'); await p.fill(E + 'input[name=name]', 'First');
      await turn('Edit details', () => p.click(SAVE_EDIT), async () => { await p.fill(E + 'input[name=name]', ' '); await p.click(SAVE_EDIT); }, /^Give the playlist a name\.$/,
        async () => { await p.fill(E + 'input[name=name]', 'Second ' + w); await p.click(SAVE_EDIT); }, /^Playlist details saved\.$/);
      await route(p, '#/supervision');
      const PICK = 'select[name=approved_channel_ids]', APPROVE = '[data-action=approved_channel_ids]', wasApproved = (await a.read('supervision.get', {supervised_id: TALI})).supervised.approved_channel_ids;
      await p.selectOption(PICK, {index: 1});
      await turn('Supervision', () => p.click(APPROVE), async () => { await p.selectOption(PICK, ''); await p.click(APPROVE); }, /^Choose a channel in the menu first\.$/,
        async () => { await p.selectOption(PICK, {index: 1}); turns.chosen = (await shownNow()).length; await p.click(APPROVE); }, / approved for Tali\./);
      await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: wasApproved}});
      await route(p, '#/history');
      const auto = p.locator('select[name=auto_delete_months]'), autoWas = await auto.inputValue();
      await turn('History', () => auto.selectOption('off'), async () => { await p.fill('input[name=from]', ''); await p.click('[data-action=preview-range]'); }, /^Pick both a first and a last day\.$/, () => auto.selectOption('off'), /^Watch history is kept/);
      await act(p, () => auto.selectOption(autoWas));
      await route(p, '#/video/' + JULY_PAGE); await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); await newPanel(p);
      await turn('Save dialog', async () => { await p.click(box(made)); await dialogSaid(p); }, async () => { await p.fill('dialog input[name=name]', ''); await p.click('dialog [data-action=create-playlist]'); }, /^Give the playlist a name\.$/, () => p.click(box(made)), /^Saved to Second /);
      await p.click('dialog [data-action=create-playlist]'); const lastOwn = await shownNow();
      await step(p, 'At ' + w + ' px in Edit details, Supervision, History and the Save dialog: a save refused after a change by the agent, then the form’s own check (no name, nothing chosen, no day), then a saved change.',
        'Each time one message shows, the newest, on screen.', async () => {
          check('S9 at ' + w + ' px a new message takes the older ones away: after a refusal, a form’s own check and a saved change, one message shows, on screen; a choice takes “Choose a channel…” away',
            ['Edit details', 'Supervision', 'History', 'Save dialog'].every(k => turns[k].ok) && turns.chosen === 0 && one(lastOwn, /^Give the playlist a name\.$/));
          return ['Edit details', 'Supervision', 'History', 'Save dialog'].map(k => k + ': ' + (turns[k].ok ? 'one message each time' : 'MORE THAN ONE, or the wrong one: ' + ['refused', 'own', 'saved'].map(t => turns[k][t].map(x => x.words.slice(0, 40)).join(' + ')).join(' | '))).join('; ') + '.';
        });
      await cancel(p); await route(p, '#/home');
      for (const id of [tickIt, fill, rename, made]) await a.write('playlists.delete', {id});
    }
    // What the page does by itself (the 3-second check, drawing again, a preview or a Supervision check repeated) says,
    // clears and scrolls nothing, at 1360 and 390 px: a refusal or a form's own message stands until the person acts on it.
    const wordsOn = p => p.evaluate(() => [...document.querySelectorAll('#toast-text, main div.inline-error, main [data-check-empty], main [data-child-empty], main [data-check-error], main [data-child-error], dialog[open] .inline-error')]
      .filter(x => x.textContent && x.checkVisibility()).map(x => x.textContent));
    const only = (xs, re) => new Set(xs).size === 1 && re.test(xs[0]);
    for (const [w, p] of widths) {
      const list = await newList('Background ' + w), held = {}, E = '[data-edit-playlist] ', N = '[data-new-playlist] ', STALE = /^Something changed elsewhere/;
      const other = () => a.write('playlists.update', {id: list, patch: {description: 'Elsewhere ' + Math.random()}});
      const redrawn = async () => { const n = Number(await p.getAttribute('#app', 'data-syncs') || 0); await p.evaluate(() => document.activeElement?.blur()); await other();
        await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n, {timeout: 40000}); await p.waitForTimeout(150); };
      const press = async sel => { await p.locator(sel).scrollIntoViewIfNeeded(); await p.click(sel); await settled(p); await p.waitForTimeout(100); };
      // Said, then the page drawn again twice by the background check: the same words, and nothing else said.
      const holds = async (name, re, says) => { const said = await wordsOn(p), seen = says ? await onScreen(p, says) : true; await redrawn(); const first = await wordsOn(p); await redrawn(); const then = await wordsOn(p);
        held[name] = {ok: seen && [said, first, then].every(x => only(x, re)), said, first, then}; };
      await dismiss(p); await route(p, '#/history');
      await press('[data-action=preview-range]'); await holds('no days', /^Pick both a first and a last day\.$/, '[data-range] .inline-error');
      await p.fill('input[name=from]', '2026-11-20'); await p.waitForTimeout(100); const oneDay = await wordsOn(p);
      await p.fill('input[name=to]', '2026-11-22'); await p.waitForTimeout(100); const bothDays = await wordsOn(p);
      await press('[data-action=preview-range]'); await p.waitForSelector('[data-action=delete-range]');
      const rowsBefore = (await a.read('history.list', {limit: 1})).total;
      await other(); await p.locator('[data-action=delete-range]').scrollIntoViewIfNeeded(); await p.click('[data-action=delete-range]'); await p.click('dialog [data-action=dialog-ok]');
      await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await settled(p); await p.waitForTimeout(150); await holds('refused delete', STALE, '#toast');
      const previewKept = await p.isVisible('[data-action=delete-range]') && (await a.read('history.list', {limit: 1})).total === rowsBefore;
      await dismiss(p); await route(p, '#/supervision');
      const PICK = 'select[name=approved_channel_ids]';
      await press('[data-action=approved_channel_ids]'); await holds('nothing chosen', /^Choose a channel in the menu first\.$/, '[data-settings] .inline-error');
      await p.fill('input[name=check-query]', 'milky way'); await p.waitForTimeout(100); const otherField = await wordsOn(p);
      await p.selectOption(PICK, {index: 1}); await p.waitForTimeout(100); const chosen = await wordsOn(p); await p.selectOption(PICK, '');
      await p.fill('input[name=check-query]', ''); await press('[data-action=check]'); await holds('nothing to check', /^Type a few words of a video’s title/, '[data-check-empty]');
      await p.fill('input[name=as-child]', ''); await press('[data-action=child-search]'); await holds('nothing to search', /^Type a few words to search as/, '[data-child-empty]');
      await route(p, '#/video/' + JULY_PAGE);
      await press('[data-action=post-comment]'); await dismiss(p); await holds('empty comment', /^A comment needs some text/, '.comments .inline-error');
      const names = {held: ['no days', 'refused delete', 'nothing chosen', 'nothing to check', 'nothing to search', 'empty comment']};
      await step(p, 'At ' + w + ' px on History, Supervision and a watch page: a refused delete of a range, and each form’s own message (no days, nothing chosen, nothing typed, an empty comment); after each the agent changes a playlist twice and the page draws itself again.',
        'Each message stays, alone, through both redraws; the preview drawn again says nothing.', async () => {
          check('S9 at ' + w + ' px a refusal and a form’s own message stay through the page’s own redraws, and a preview drawn again says nothing', names.held.every(k => held[k].ok) && previewKept);
          return names.held.map(k => k + ': ' + (held[k].ok ? 'stayed' : 'LOST or changed: ' + held[k].said.join(' + ').slice(0, 60) + ' | ' + held[k].first.join(' + ').slice(0, 60) + ' | ' + held[k].then.join(' + ').slice(0, 60))).join('; ') + '.';
        });
      // Typing in another field takes nothing away; putting the field right does.
      const typed = {};
      await dismiss(p); await route(p, '#/playlist/' + list); await p.click(E + 'summary'); await p.fill(E + 'input[name=name]', ' '); await press('[data-action=save-playlist]');
      await p.fill(E + 'input[name=description]', 'More words'); await p.selectOption(E + 'select', 'public'); typed.editOther = await wordsOn(p);
      await p.fill(E + 'input[name=name]', 'Named'); typed.editName = await wordsOn(p);
      await route(p, '#/playlists'); await p.click(N + 'summary'); await press('[data-action=create-playlist]'); await p.fill(N + 'input[name=description]', 'More words'); typed.newOther = await wordsOn(p);
      await p.fill(N + 'input[name=name]', 'Named'); typed.newName = await wordsOn(p);
      await route(p, '#/video/' + JULY_PAGE); await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); await newPanel(p);
      await p.click('dialog [data-action=create-playlist]'); await p.selectOption('dialog select', 'public'); typed.dialogOther = await wordsOn(p);
      await p.fill('dialog input[name=name]', 'Named'); typed.dialogName = await wordsOn(p); await cancel(p);
      const NAME = /^Give the playlist a name\.$/;
      await step(p, 'At ' + w + ' px: press Save or Create with no name in Edit details, “+ New playlist” and the Save dialog, change another field, then type a name; on History pick one day, then the other; on Supervision type in another field, then choose a channel.',
        'Each message stays while it is true and goes once its own field is put right.', async () => {
          check('S9 at ' + w + ' px a form’s own message stays while another field is changed, and goes once the field it is about is put right',
            [typed.editOther, typed.newOther, typed.dialogOther].every(x => only(x, NAME)) && [typed.editName, typed.newName, typed.dialogName, bothDays, chosen].every(x => !x.length)
            && only(oneDay, /^Pick both/) && only(otherField, /^Choose a channel/));
          return 'With another field changed: “' + [typed.editOther, typed.newOther, typed.dialogOther, oneDay, otherField].map(x => x.join(' + ') || 'NOTHING').join('”, “') + '”; put right: ' + [typed.editName, typed.newName, typed.dialogName, bothDays, chosen].map(x => x.length ? 'STILL SAID' : 'gone').join(', ') + '.';
        });
      // Reads the page repeats by itself and the Host then fails: a refusal stays and the page does not move.
      const failing = {}; p.expected.push(/status of 500/);
      const failRead = async (tool, f) => { await p.route('**/api/call', q => q.request().postDataJSON()?.name === K(tool) && !q.request().postDataJSON().arguments?.request_id ? q.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})}) : q.continue()); try { await f(); } finally { await p.unroute('**/api/call'); } };
      const refuse = async () => { await p.selectOption(PICK, {index: 1}); await other(); await press('[data-action=approved_channel_ids]'); await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await settled(p); };
      await route(p, '#/supervision'); await p.fill('input[name=check-query]', 'milky way'); await press('[data-action=check]'); await p.fill('input[name=as-child]', 'moon'); await press('[data-action=child-search]'); await refuse();
      const row = await p.evaluate(() => { const x = [...document.querySelectorAll('[data-child-row]')]; const r = x[Math.min(12, x.length - 1)]; r.scrollIntoView({block: 'center', behavior: 'instant'}); return r.dataset.childRow; });
      const rowTop = () => p.evaluate(id => Math.round(document.querySelector('[data-child-row="' + id + '"]').getBoundingClientRect().top), row);
      await p.waitForTimeout(200); const topBefore = await rowTop();
      await failRead('videos.search', redrawn); Object.assign(failing, {moved: Math.abs(await rowTop() - topBefore), kept: await p.isVisible('#toast') ? await text(p, '#toast-text') : '', inPlace: await count(p, '[data-check] [data-part-error]') + await count(p, '[data-child-search] [data-part-error]')});
      await dismiss(p); await route(p, '#/history'); await p.fill('input[name=from]', '2026-11-20'); await p.fill('input[name=to]', '2026-11-22'); await press('[data-action=preview-range]'); await p.waitForSelector('[data-action=delete-range]');
      await other(); await p.click('[data-action=delete-range]'); await p.click('dialog [data-action=dialog-ok]'); await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await settled(p);
      await p.route('**/api/call', q => { const b = q.request().postDataJSON(); return b?.name === K('history.list') && b.arguments?.limit === 5 ? q.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: tools/call'})}) : q.continue(); });
      await redrawn(); await p.unroute('**/api/call'); failing.history = await p.isVisible('#toast') ? await text(p, '#toast-text') : ''; failing.preview = await count(p, '[data-range-preview] [data-part-error]') === 1 && await count(p, '[data-action=delete-range]') === 0;
      // The transcript panel stays where the person scrolled it.
      await dismiss(p); await route(p, '#/video/' + CARD + '/60/transcript'); await p.waitForSelector('.segments .seg');
      const scrolled = await p.evaluate(() => { const x = document.querySelector('.segments'); x.scrollTop = Math.round((x.scrollHeight - x.clientHeight) / 2) + 40; return x.scrollTop; });
      await redrawn(); const after = await p.evaluate(() => document.querySelector('.segments').scrollTop); failing.transcript = scrolled > 0 && Math.abs(after - scrolled) <= 1;
      p.expected.pop();
      provoked('s9', 'The Supervision check, the search as the child and the History preview, repeated by the page at ' + w + ' px and failed by the Host (HTTP 500, injected)', 'In place of the answers only; the refusal at the bottom stays', 'The next read of the page');
      await step(p, 'At ' + w + ' px: with a refusal showing on Supervision and then on History, the agent changes a playlist and the Host fails the check, the search and the preview that the page repeats (injected); then scroll a transcript and let the page draw itself again.',
        'Each part says in its place that it could not be read; the refusal stays, and neither the page nor the transcript moves.', async () => {
          check('S9 at ' + w + ' px a read the page repeats by itself and the Host fails takes no refusal away and does not scroll the page', failing.inPlace === 2 && failing.moved <= 1 && STALE.test(failing.kept) && STALE.test(failing.history) && failing.preview);
          check('S9 at ' + w + ' px the transcript stays where it was scrolled when the page draws itself again', failing.transcript);
          return 'Page moved ' + failing.moved + ' px; refusal on Supervision ' + (failing.kept ? 'kept' : 'LOST') + ', on History ' + (STALE.test(failing.history) ? 'kept' : 'LOST') + '; transcript ' + (failing.transcript ? 'stayed' : 'MOVED') + '.';
        });
      await route(p, '#/home'); await a.write('playlists.delete', {id: list});
    }
    // Lost answers, second presses, Back and Forward, typing, typed text, the focus and the message's place, at 1360 and 390 px.
    const ended = p => p.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && !document.querySelector('#toast').dataset.saving, null, {timeout: 40000});
    const centre = (p, sel, y) => p.evaluate(([sel, y]) => { const x = document.querySelector(sel); let r = x.getBoundingClientRect(); window.scrollBy({top: r.top + r.height / 2 - y, behavior: 'instant'}); r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, y]);
    const focusNow = p => p.evaluate(() => { const c = document.activeElement; return c === document.body ? 'nothing' : c.dataset.action || c.dataset.sort || c.dataset.filter || c.name || c.tagName; });
    for (const [w, p] of widths) {
      const isPhone = w === '390', V = '#/video/' + JULY_PAGE, tall = isPhone ? 844 : 900, said = async () => await p.isVisible('#toast') ? await text(p, '#toast-text') : '';
      const other = () => a.write('playlists.update', {id: spare, patch: {description: 'Other ' + Math.random()}});
      const spare = await newList('Spare ' + w), many = (await a.read('videos.search', {query: 'the', limit: 14})).videos.map(v => v.video_id);
      const long = (await a.write('playlists.create', {name: 'Long ' + w, video_ids: many})).receipt.object_id;
      const comments = async t => (await a.read('comments.list', {video_id: JULY_PAGE, limit: 200})).comments.filter(c => c.text === t);
      const order = async () => (await a.read('playlists.get', {playlist_id: long})).playlist.items.map(i => i.video.video_id);
      p.expected.push(/ERR_CONNECTION_RESET/);
      // how: 'after' (Kitewatch saves it, the answer is lost), 'before' (it never arrives, and the agent changes something else), 'all' (then no read is answered either)
      const losing = async (how, press, between = async () => {}) => {
        let on = true, first = true, cut = 0;
        await p.route('**/api/call', async q => { const b = q.request().postDataJSON(), wr = !!b?.arguments?.request_id;
          if (!on || !wr && how !== 'all' || wr && how !== 'all' && ++cut > 2) return q.continue();
          if (wr && how !== 'before') await q.fetch().catch(() => {});
          if (wr && how === 'before' && first) { first = false; await other(); }
          return q.abort('connectionreset'); });
        await press(); await ended(p); const words = await said(); on = false; await between(); await p.unroute('**/api/call'); return words;
      };
      // As the message says: when it still asks to try again after the background check, the same press is made again.
      const again = async sel => { await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(6500); if (/Try again|try again/.test(await said())) { await p.click(sel); await ended(p); } };
      const lost = {};
      await dismiss(p); await route(p, V); await p.fill('textarea[name=comment]', 'Lost ' + w);
      lost.commentWords = await losing('after', () => p.click('[data-action=post-comment]')); await again('[data-action=post-comment]'); lost.comments = (await comments('Lost ' + w)).length;
      await dismiss(p); await route(p, '#/playlist/' + long); const orderBefore = await order();
      lost.moveWords = await losing('after', () => p.click('[data-item] [data-action=move-down]')); await again('[data-item] [data-action=move-down]');
      lost.moved = same(await order(), [orderBefore[1], orderBefore[0], ...orderBefore.slice(2)]);
      await dismiss(p); await route(p, V); await p.fill('textarea[name=comment]', 'Never arrived ' + w);
      lost.neverWords = await losing('before', () => p.click('[data-action=post-comment]')); lost.never = (await comments('Never arrived ' + w)).length;
      if (await p.inputValue('textarea[name=comment]')) await act(p, () => p.click('[data-action=post-comment]')); lost.neverThen = (await comments('Never arrived ' + w)).length;
      await step(p, 'At ' + w + ' px, lose both answers to a comment and to “Move down” after Kitewatch saved them, wait for the background check and follow what the page says; then lose a comment before it arrives, while the agent changes something else, and post it again.',
        'A saved change is said to be saved and is made once; one that never arrived is said not to be saved, and is made once when posted again.', async () => {
          check('S9 at ' + w + ' px a change whose answer was lost is settled by the page: made once, and said plainly instead of “Try again”',
            lost.comments === 1 && lost.moved && /^Comment posted\.$/.test(lost.commentWords) && /^Playlist order saved\.$/.test(lost.moveWords) && lost.never === 0 && lost.neverThen === 1 && /changed elsewhere/.test(lost.neverWords));
          provoked('s9', 'Both answers to a write lost at ' + w + ' px (connection reset), once after Kitewatch saved it and once before it arrived', '“' + lost.commentWords + '”, “' + lost.moveWords + '”, “' + lost.neverWords + '”', 'The page sent the same request once more to learn the result');
          return 'Comment: “' + lost.commentWords + '”, ' + lost.comments + ' posted; move: “' + lost.moveWords + '”, ' + (lost.moved ? 'made once' : 'NOT made once') + '; never arrived: “' + lost.neverWords + '”, then ' + lost.neverThen + ' posted.';
        });
      // Nothing answers for a while: not known; then Refresh, or another change, settles it first.
      const name = 'Lost list ' + w, called = async n => (await a.read('playlists.list')).playlists.filter(x => x.name === n).length;
      await dismiss(p); await route(p, '#/playlists'); await newForm(p); await p.fill('[data-new-playlist] input[name=name]', name);
      const unknown = {words: await losing('all', () => p.click('[data-action=create-playlist]'))};
      await act(p, () => p.click('[data-action=refresh]')); await p.waitForTimeout(200); unknown.refreshed = await said();
      if (await p.evaluate(n => document.querySelector('[data-new-playlist] input[name=name]').value === n, name)) { if (!await p.isVisible('[data-action=create-playlist]')) await p.click('[data-new-playlist] summary'); await p.click('[data-action=create-playlist]'); await ended(p); }
      unknown.made = await called(name);
      await dismiss(p); await route(p, V); await p.fill('textarea[name=comment]', 'First text ' + w); unknown.first = await losing('all', () => p.click('[data-action=post-comment]'));
      await p.fill('textarea[name=comment]', 'Second text ' + w); await p.click('[data-action=post-comment]'); await ended(p); unknown.other = await said();
      unknown.counts = [(await comments('First text ' + w)).length, (await comments('Second text ' + w)).length]; unknown.kept = await p.inputValue('textarea[name=comment]');
      await step(p, 'At ' + w + ' px, create a playlist while every answer is lost, then Refresh and, if its name is still there, Create again; post a comment the same way, change its text and press Comment.',
        'The page says it is not known yet; Refresh says the playlist was created, and there is one. The changed comment is not sent before the first is known: the page says so and keeps the text.', async () => {
          check('S9 at ' + w + ' px an unknown result is said to be unknown, Refresh settles it without a second playlist, and a different change waits until the first is known',
            /not known yet/.test(unknown.words) && unknown.made === 1 && unknown.refreshed === 'Created ' + name + '.' && /saved after all/.test(unknown.other) && same(unknown.counts, [1, 0]) && unknown.kept === 'Second text ' + w);
          provoked('s9', 'Every answer lost at ' + w + ' px while a playlist and a comment were being saved (connection reset)', '“' + unknown.words + '”', 'Refresh, or the next change, settled it first');
          return '“' + unknown.words + '” After Refresh: “' + unknown.refreshed + '”, ' + unknown.made + ' made. The changed comment: “' + unknown.other + '”';
        });
      p.expected.pop();
      // A second press on the same spot.
      const twice = {}, writesOut = []; const seeWrites = q => { if (q.url().endsWith('/api/call')) { const b = q.postDataJSON(); if (b?.arguments?.request_id) writesOut.push(b.name); } }; p.on('request', seeWrites);
      const pressTwice = async (x, y, wait) => { writesOut.length = 0; await p.mouse.click(x, y); await p.waitForTimeout(wait); await p.mouse.click(x, y); await p.waitForTimeout(400); return writesOut.length; };
      await p.fill('textarea[name=comment]', ''); await dismiss(p); twice.save = [];
      for (const y of isPhone ? [440, 520, 600] : [380, 440, 500]) for (const wait of [60, 300, 900]) {
        await route(p, '#/home'); await route(p, V); const [x, c] = await centre(p, '[data-action=save]', y); twice.save.push(await pressTwice(x, c, wait));
        if (await p.evaluate(() => document.querySelector('dialog').open)) await p.keyboard.press('Escape'); await ended(p); }
      // Opened with none of its controls under the press, the dialog still shows all of itself when “+ Create new playlist” opens.
      { await route(p, V); const [x, c] = await centre(p, '[data-action=save]', isPhone ? 520 : 440); await p.mouse.click(x, c); await p.waitForSelector('dialog[open] [data-save-dialog]'); await newPanel(p); await p.waitForTimeout(150);
        const reach = sel => p.locator(sel).click({trial: true, timeout: 3000}).then(() => true, () => false);   // a long list scrolls inside the dialog
        twice.create = await p.evaluate(() => { const r = document.querySelector('dialog').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) && await reach('dialog [data-action=create-playlist]') && await reach('dialog [data-action=dialog-cancel]'); await p.keyboard.press('Escape'); await ended(p); }
      // The playlists read held 1.5 s: Save stays where it was pressed, and a second and a third press on it still open the dialog.
      { await route(p, V); let hold = true; const slow = async q => { if (hold && q.request().postDataJSON()?.name === K('playlists.list')) await new Promise(res => setTimeout(res, 1500)); return q.fallback(); }; await p.route('**/api/call', slow);
        const at = () => p.evaluate(() => Math.round(document.querySelector('[data-action=save]').getBoundingClientRect().top)), [x, c] = await centre(p, '[data-action=save]', isPhone ? 520 : 440), was = await at();
        await p.mouse.click(x, c); await p.waitForTimeout(600); twice.still = await at() === was; await p.mouse.click(x, c); await p.waitForSelector('dialog[open] [data-save-dialog]'); hold = false; await p.keyboard.press('Escape'); await ended(p); await p.waitForTimeout(1600);
        if (await p.evaluate(() => document.querySelector('dialog').open)) await p.keyboard.press('Escape');
        await p.mouse.click(x, c); twice.slow = await p.waitForSelector('dialog[open] [data-save-dialog]', {timeout: 40000}).then(() => true, () => false); if (twice.slow) await p.keyboard.press('Escape'); await ended(p); await p.unroute('**/api/call', slow); }
      const OK = 'dialog [data-action=dialog-ok]', cases = [['remove', '#/playlist/' + long, '[data-item] [data-action=remove-item]'], ['unsubscribe', '#/subscriptions', 'main [data-action=unsubscribe]']];
      for (const [k, hash, sel] of cases) { twice[k] = []; for (const wait of [60, 600, 1200]) {
        await route(p, '#/home'); await route(p, hash); await p.locator(sel).first().click(); await p.waitForSelector(OK); const ok = await p.locator(OK).boundingBox(); await p.click('dialog [data-action=dialog-cancel]'); await p.mouse.move(5, 5);
        const [, c] = await centre(p, sel, ok.y + ok.height / 2), b = await p.locator(sel).first().boundingBox(), x = Math.min(b.x + b.width - 3, Math.max(b.x + 3, ok.x + ok.width / 2));
        twice[k].push(await pressTwice(x, c, wait)); if (await p.evaluate(() => document.querySelector('dialog').open)) await p.keyboard.press('Escape'); await ended(p); } }
      // The next approved channel's Remove moves under the pointer.
      const wasSup = (await a.read('supervision.get', {supervised_id: TALI})).supervised, five = (await a.read('channels.search', {limit: 50})).channels.map(c => c.channel_id).filter(c => !wasSup.blocked_channel_ids.includes(c)).slice(0, 5);
      await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: five}}); await route(p, '#/supervision');
      // with a check and a search open: the page draws the channels, and reads both again before its buttons can be pressed
      await p.fill('input[name=check-query]', 'mars'); await p.click('[data-action=check]'); await p.waitForSelector('[data-check-video]'); await settled(p); await p.fill('input[name=as-child]', 'mars'); await p.click('[data-action=child-search]'); await p.waitForSelector('[data-child-result]'); await settled(p);
      { const slow = async q => { if (q.request().postDataJSON()?.name === K('supervision.check')) await new Promise(res => setTimeout(res, 2000)); return q.fallback().catch(() => {}); }, [x, y] = await centre(p, '[data-action=un-approved_channel_ids]', tall / 2);   // the check read again answers 2 s late
        await p.route('**/api/call', slow); await p.mouse.click(x, y); await ended(p); await p.mouse.click(x, y); await p.waitForTimeout(400); await ended(p); await p.unroute('**/api/call', slow); }
      twice.approved = (await a.read('supervision.get', {supervised_id: TALI})).supervised.approved_channel_ids.length; twice.sign = await said();
      // Aimed presses and keys are not held back.
      await route(p, '#/playlist/' + long); const n0 = (await order()).length;
      await p.locator('[data-action=remove-item]').first().click(); await act(p, () => p.click(OK)); twice.aimed = n0 - (await order()).length;
      await p.locator('[data-action=remove-item]').first().focus(); await p.keyboard.press('Enter'); await p.waitForSelector(OK); await p.locator(OK).focus(); await act(p, () => p.keyboard.press('Enter')); twice.keys = n0 - (await order()).length;
      // Show more says a new count after each page, and is still the same control: pressing it again at once goes on.
      await route(p, '#/channel/ch-nasa');
      for (let i = 0; i < 2; i++) { const [x, y] = await centre(p, '[data-action=more-channel-videos]', tall / 2); await p.mouse.click(x, y); await ended(p); }
      twice.paged = await p.locator('[data-all-shown]').count() === 1;
      p.off('request', seeWrites);
      await step(p, 'At ' + w + ' px, press Save twice on the same spot (60 to 900 ms apart), and ✕ Remove and Unsubscribe where their question’s button opens (60 to 1200 ms); remove two approved channels without moving; then remove a video with an aimed press, and one with Enter; press Show more twice on a channel.',
        'The second press on the same spot does nothing, and says so where a control moved under it; the aimed press and the keys work at once.', async () => {
          check('S9 at ' + w + ' px a second press on the same spot saves, confirms and removes nothing, and an aimed press and the keyboard are not held back',
            [...twice.save, ...twice.remove, ...twice.unsubscribe].every(n => n === 0) && twice.approved === 4 && /Nothing was done/.test(twice.sign) && twice.aimed === 1 && twice.keys === 2 && twice.paged && twice.create && twice.still && twice.slow);
          return 'Changes made by the second press: Save ' + twice.save.reduce((x, y) => x + y, 0) + ', Remove ' + twice.remove.reduce((x, y) => x + y, 0) + ', Unsubscribe ' + twice.unsubscribe.reduce((x, y) => x + y, 0) + '; approved channels left of 5: ' + twice.approved + '; removed by an aimed press and by Enter: ' + twice.keys + '; Show more pressed twice: ' + (twice.paged ? 'both pages came' : 'ONE HELD BACK') + '; Create ' + (twice.create ? 'on' : 'OFF') + ' screen in the Save dialog; with a slow read Save ' + (twice.still ? 'stays in place' : 'MOVES') + ' and ' + (twice.slow ? 'opens' : 'DOES NOT OPEN') + '.';
        });
      await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: wasSup.approved_channel_ids}});
      // The panel opened comes on screen; Back and Forward come back to the same place and parts.
      const panel = {}; for (const [k, sel] of [['transcript', '[data-action=show-transcript]'], ['chapters', '[data-action=view-all-chapters]'], ['chapter name', '[data-action=player-chapters]']]) {
        await route(p, '#/home'); await route(p, '#/video/' + CARD); await p.locator(sel).scrollIntoViewIfNeeded(); await p.click(sel); await ended(p); await p.waitForTimeout(100); panel[k] = await onScreen(p, '.transcript header strong'); }
      const back = {}; for (const [k, hash] of [['Home', '#/home'], ['History', '#/history'], ['a playlist', '#/playlist/' + long], ['Subscriptions', '#/subscriptions'], ['Notifications', '#/notices'], ['search', '#/search/space'], ['a channel', '#/channel/' + (await a.read('subscriptions.list')).subscriptions[0].channel.channel_id], ['Supervision', '#/supervision'], ['a watch page', '#/video/' + CARD]]) {
        await route(p, '#/credits'); await route(p, hash); const y = await p.evaluate(() => { window.scrollTo({top: Math.min(900, document.scrollingElement.scrollHeight - innerHeight - 5), behavior: 'instant'}); return Math.round(scrollY); });
        await route(p, '#/feedback'); await act(p, () => p.goBack()); const b1 = await p.evaluate(() => Math.round(scrollY)); await act(p, () => p.goForward()); await act(p, () => p.goBack()); back[k] = {y, b1, b2: await p.evaluate(() => Math.round(scrollY))}; }
      await route(p, '#/history'); await p.fill('input[name=from]', '2026-11-20'); await p.fill('input[name=to]', '2026-11-22'); await p.click('[data-action=preview-range]'); await p.waitForSelector('[data-action=delete-range]');
      await route(p, '#/home'); await act(p, () => p.goBack()); const partBack = await count(p, '[data-action=delete-range]') === 1;
      const placed = Object.values(back).every(x => x.y > 0 && Math.abs(x.b1 - x.y) <= 2 && Math.abs(x.b2 - x.y) <= 2);
      await step(p, 'At ' + w + ' px on a watch page, press Show transcript, View all and the chapter name in the player; then scroll nine pages, leave each and come back with Back, Forward and Back; leave History with a preview open and come back.',
        'The panel comes on screen each time. Each page comes back to its place, and History with its preview.', async () => {
          check('S9 at ' + w + ' px the transcript and chapters panel comes on screen when it is opened', Object.values(panel).every(Boolean));
          check('S9 at ' + w + ' px Back and Forward come back to the same scroll place on every kind of page, with the same part open', placed && partBack);
          return 'Panel on screen: ' + Object.entries(panel).map(([k, v]) => k + (v ? ' yes' : ' NO')).join(', ') + '. Left at and back at: ' + Object.entries(back).map(([k, x]) => k + ' ' + x.y + '/' + x.b1 + '/' + x.b2).join(', ') + ' px; preview ' + (partBack ? 'open again' : 'GONE') + '.';
        });
      // Words typed, or a choice made, while the page's background read is out: a form left untouched, a change made elsewhere, and
      // the read answered only once the words are there. Panels and the Save dialog are opened while it is out.
      const during = {}, mine_ = await newList('Typed during ' + w), reply_ = (await a.write('comments.post', {video_id: JULY_PAGE, text: 'Read under way ' + w})).receipt.object_id, unfold = sel => async () => { if (!await p.evaluate(x => document.querySelector(x).open, sel)) await p.click(sel + ' > summary'); };
      const fields_ = {comment: [V, 'textarea[name=comment]'], reply: [V, 'textarea[name=reply]', null, () => p.click('[data-comment="' + reply_ + '"] [data-action=reply]')], 'Edit details': ['#/playlist/' + mine_, '[data-edit-playlist] input[name=name]', unfold('[data-edit-playlist]')], 'Privacy': ['#/playlist/' + mine_, '[data-edit-playlist] select[name=privacy]', unfold('[data-edit-playlist]')],
        '+ New playlist': ['#/playlists', '[data-new-playlist] input[name=name]', unfold('[data-new-playlist]')], 'Save dialog': [V, 'dialog input[name=name]', async () => { await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); await newPanel(p); }], 'Search transcript': [V + '/0/transcript', 'input[name=transcript-query]'],
        'Can Tali watch it?': ['#/supervision', 'input[name=check-query]'], 'Search as Tali': ['#/supervision', 'input[name=as-child]'], 'Block a channel': ['#/supervision', 'select[name=blocked_channel_ids]'], 'the top search box': ['#/playlists', 'input[name=query]', async () => { if (!await p.isVisible('input[name=query]')) await p.click('[data-action=search-toggle]'); }]};
      for (const [k, [hash, field, open_, first_]] of Object.entries(fields_)) {
        await dismiss(p); await route(p, '#/credits'); await route(p, hash); if (first_) { await first_(); await p.waitForSelector(field); await settled(p); } await p.evaluate(() => { document.activeElement?.blur(); window.pageNow = document.querySelector('main').firstElementChild; });
        const n0 = Number(await p.getAttribute('#app', 'data-syncs') || 0); let under = false, acting = false, out = 0, free; const gone = new Promise(res => { free = res; }), hold = async q => { if (acting || /^kitewatch\.(account\.get|subscriptions\.list)$/.test(q.request().postDataJSON()?.name)) return q.continue().catch(() => {}); under = true; out++; await gone; await q.continue().catch(() => {}); out--; };
        await p.route('**/api/call', hold); await a.write('playlists.create', {name: 'Read under way ' + w + ' ' + k, video_ids: []}); for (const t0 = Date.now(); !under && Date.now() - t0 < 40000;) await p.waitForTimeout(20);
        acting = true; await open_?.(); let typed = 'Typed meanwhile'; if (/select/.test(field)) { await p.focus(field); typed = await p.$eval(field, x => [...x.options].map(o => o.value).find(v => v && v !== x.value)); await p.selectOption(field, typed); } else { await p.click(field); await p.keyboard.press('ControlOrMeta+A'); await p.keyboard.type(typed); }
        free(); for (const t0 = Date.now(); out && Date.now() - t0 < 40000;) await p.waitForTimeout(20); await p.waitForTimeout(1000);
        const x = during[k] = await p.evaluate(sel => { const f = document.querySelector(sel); return {value: f?.value, seen: !!f?.checkVisibility(), focus: document.activeElement === f, drawn: document.querySelector('main').firstElementChild !== window.pageNow}; }, field); x.under = under; await p.unroute('**/api/call', hold);
        if (k === 'Save dialog') await p.keyboard.press('Escape'); await p.evaluate(() => { document.activeElement?.blur(); for (const d of document.querySelectorAll('main details[open]')) d.open = false; });
        x.after = await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, n0, {timeout: 40000}).then(() => true, () => false); x.ok = under && x.value === typed && x.seen && x.focus && !x.drawn && x.after;
        await route(p, hash); if (open_) await open_(); if (/select/.test(field)) await p.selectOption(field, k === 'Privacy' ? 'private' : ''); else await p.fill(field, k === 'Edit details' ? await p.$eval(field, x => x.defaultValue) : ''); if (k === 'Save dialog') await p.keyboard.press('Escape');
      }
      for (const l of (await a.read('playlists.list')).playlists.filter(l => l.playlist_id === mine_ || l.name.startsWith('Read under way ' + w))) await a.write('playlists.delete', {id: l.playlist_id}); await a.write('comments.delete', {id: reply_}); await dismiss(p); await route(p, '#/credits');
      await step(p, 'At ' + w + ' px, leave each form untouched, change something elsewhere, and type or choose in it while the page’s background read is still out; then let the read answer, and leave the field.',
        'The words, the cursor and the open panel or dialog stay and nothing is drawn over them; once the field is left, the page catches up.', async () => {
          check('S9 at ' + w + ' px words typed while a background read is out stay, with the cursor and the open panel, in every form, the Save dialog and the search boxes, and the page catches up afterwards', Object.values(during).every(x => x.ok));
          return Object.entries(during).map(([k, x]) => k + ': ' + (x.ok ? 'kept' : 'NOT as expected ' + JSON.stringify(x))).join('; ') + '.';
        });
      // A day typed at normal speed while a background read is out; a half-typed day.
      await route(p, '#/feedback'); await route(p, '#/history'); await p.evaluate(() => document.activeElement?.blur());
      const synced = Number(await p.getAttribute('#app', 'data-syncs') || 0); let asked = false, release, drawn; const month = new Promise(res => { release = res; }), answered = new Promise(res => { drawn = res; });   // the read answers once the month is typed
      await p.route('**/api/call', async q => { if (q.request().postDataJSON()?.name === K('history.list')) { asked = true; const answer = await q.fetch(); await month; await q.fulfill({response: answer}); return drawn(); } return q.continue(); });
      await other(); { const t0 = Date.now(); while (!asked && Date.now() - t0 < 40000) await p.waitForTimeout(20); }
      await p.focus('input[name=from]'); for (const [i, c] of [...'11202026'].entries()) { await p.keyboard.press(c); if (i === 1) { release(); await answered; await p.waitForTimeout(600); } await p.waitForTimeout(150); } await p.waitForTimeout(1200); const day = await p.inputValue('input[name=from]');
      await p.unroute('**/api/call'); await p.evaluate(() => document.activeElement?.blur()); const caughtUp = await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, synced, {timeout: 40000}).then(() => true, () => false);
      await p.locator('input[name=to]').focus(); await p.keyboard.type('11'); await p.click('[data-action=preview-range]'); await p.waitForTimeout(150); const half = (await wordsOn(p)).join(' ');
      await step(p, 'At ' + w + ' px on History, type 11/20/2026 in First day at 150 ms a key while a background read is out; leave the field; then type only the month in Last day and press Preview.',
        'The field holds November 20, 2026, and the page catches up once the field is left. The message names the day that is not complete.', async () => {
          check('S9 at ' + w + ' px typing a day is not interrupted by a background read, and the page catches up afterwards', day === '2026-11-20' && caughtUp);
          check('S9 at ' + w + ' px a half-typed day is named and nothing is previewed', /^Last day isn’t complete/.test(half) && await count(p, '[data-action=delete-range]') === 0);
          return 'First day: ' + (day === '2026-11-20' ? 'as typed' : 'WRONG') + '; caught up: ' + (caughtUp ? 'yes' : 'NO') + '; “' + half + '”';
        });
      // Typed text outlives its page, a reload, Escape and Close; Discard gives it up; an untouched form asks nothing.
      const kept = {}; await dismiss(p);
      await route(p, V); await p.fill('textarea[name=comment]', 'Kept comment'); await route(p, '#/home'); await act(p, () => p.goBack()); kept.back = await p.inputValue('textarea[name=comment]');
      await route(p, '#/home'); await route(p, V); kept.link = await p.inputValue('textarea[name=comment]'); await p.reload(); await p.waitForFunction(() => document.querySelector('[data-watch]') && document.querySelector('#app').getAttribute('aria-busy') === 'false'); kept.reload = await p.inputValue('textarea[name=comment]'); await p.fill('textarea[name=comment]', '');
      await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); await newPanel(p); await p.fill('dialog input[name=name]', 'Kept name'); await p.keyboard.press('Escape'); await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); kept.dialogEscape = await p.inputValue('dialog input[name=name]');
      await p.click('dialog [data-action=dialog-cancel]'); await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); kept.dialogClose = await p.inputValue('dialog input[name=name]'); if (await count(p, 'dialog [data-action=discard]')) await p.click('dialog [data-action=discard]'); kept.dialogDiscard = await p.inputValue('dialog input[name=name]') + await count(p, 'dialog [data-action=discard]'); await p.click('dialog [data-action=dialog-cancel]');
      for (const [k, hash, form] of [['new', '#/playlists', '[data-new-playlist] '], ['edit', '#/playlist/' + spare, '[data-edit-playlist] ']]) {
        await route(p, hash); if (!await p.isVisible(form + 'input[name=name]')) await p.click(form + 'summary'); const start = await p.inputValue(form + 'input[name=name]'), none = await count(p, form + '[data-action=discard]');
        await p.fill(form + 'input[name=name]', 'Kept ' + k); await p.keyboard.press('Escape'); await p.click(form + 'summary'); const esc = await p.inputValue(form + 'input[name=name]');
        await route(p, '#/home'); await route(p, hash); if (!await p.isVisible(form + 'input[name=name]')) await p.click(form + 'summary'); const link = await p.inputValue(form + 'input[name=name]');
        if (await count(p, form + '[data-action=discard]')) await p.click(form + '[data-action=discard]'); kept[k] = none === 0 && esc === 'Kept ' + k && link === 'Kept ' + k && await p.inputValue(form + 'input[name=name]') === start; }
      await step(p, 'At ' + w + ' px, type a comment, leave by a link, come back with Back and by a link, and reload; type a name in the Save dialog and press Escape, then Close; type a name in “+ New playlist” and in “Edit details”, press Escape, leave and come back; then press Discard.',
        'The typed text is there each time; Discard, which shows only once something is typed, gives it up.', async () => {
          check('S9 at ' + w + ' px typed text is kept on leaving the page, a reload, Escape and Close, until it is saved or discarded',
            [kept.back, kept.link, kept.reload].every(x => x === 'Kept comment') && kept.dialogEscape === 'Kept name' && kept.dialogClose === 'Kept name' && kept.dialogDiscard === '0' && kept.new && kept.edit);
          return 'Comment after Back, a link and a reload: “' + [kept.back, kept.link, kept.reload].join('”, “') + '”; Save dialog after Escape and Close: “' + kept.dialogEscape + '”, “' + kept.dialogClose + '”; New playlist ' + (kept.new ? 'kept' : 'LOST') + ', Edit details ' + (kept.edit ? 'kept' : 'LOST') + '.';
        });
      // The focus after a key press on each kind of control.
      const focus = {}; const key = async (k, sel, want, keyName = 'Enter', then = async () => {}) => { await p.locator(sel).first().focus(); await p.keyboard.press(keyName); await then(); await p.waitForTimeout(80); await ended(p); await p.waitForTimeout(80); const f = await focusNow(p); if (!want.split('|').includes(f)) focus[k] = f; };
      const confirmKey = async () => { await p.waitForSelector(OK); await p.locator(OK).focus(); await p.keyboard.press('Enter'); };
      await route(p, '#/video/' + CARD); await key('Show transcript', '[data-action=show-transcript]', 'show-transcript'); await key('View all', '[data-action=view-all-chapters]', 'view-all-chapters'); await key('the chapter name', '[data-action=player-chapters]', 'player-chapters'); await key('the Chapters tab', '[data-action=tab-chapters]', 'tab-chapters');
      await key('a chapter', '[data-panel-chapters] a', 'A'); await route(p, V); await p.fill('textarea[name=comment]', 'Focus ' + w); await act(p, () => p.click('[data-action=post-comment]')); await key('Reply', '[data-action=reply]', 'reply'); await key('deleting a comment', '[data-action=delete-comment]', 'delete-comment|reply|post-comment', 'Enter', confirmKey);
      await route(p, '#/search/space'); await key('a search filter', '[data-filter=videos]', 'videos'); await route(p, '#/channel/' + (await a.read('subscriptions.list')).subscriptions[0].channel.channel_id); await key('a channel sort', '[data-sort=oldest]', 'oldest');
      await route(p, '#/history'); if (await count(p, '[data-action=more-history]')) await key('Show more', '[data-action=more-history]', 'more-history|A|remove-row'); await key('Remove on History', '[data-action=remove-row]', 'remove-row', 'Enter', confirmKey);
      await route(p, '#/playlist/' + long); await key('Move down', '[data-item] [data-action=move-down]', 'move-down'); await key('✕ Remove', '[data-action=remove-item]', 'remove-item', 'Enter', confirmKey);
      await route(p, '#/supervision'); await key('Approved channels only', 'input[name=approved_only]', 'approved_only', 'Space'); await key('Approved channels only, back', 'input[name=approved_only]', 'approved_only', 'Space');
      await route(p, '#/subscriptions'); await p.locator('main select[name=notify_level]').first().focus(); { const s = p.locator('main select[name=notify_level]').first(), was = await s.inputValue(); await act(p, () => s.selectOption(was === 'none' ? 'all' : 'none')); if (await focusNow(p) !== 'notify_level') focus['a notice level'] = await focusNow(p); await act(p, () => p.locator('main select[name=notify_level]').first().selectOption(was)); }
      // A background redraw still comes while a saved menu has its focus back.
      const n1 = Number(await p.getAttribute('#app', 'data-syncs') || 0); await other(); const stillSyncs = await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, n1, {timeout: 40000}).then(() => true, () => false);
      await step(p, 'At ' + w + ' px, use the keyboard on sixteen controls: the panel buttons, a chapter, Reply, deleting a comment, a filter, a sort, Show more, Remove, Move down, ✕ Remove, a tick box and a menu that save at once.',
        'After each, the focus is on the control used, or on the one that took its place. The page still follows changes made elsewhere.', async () => {
          check('S9 at ' + w + ' px the keyboard focus stays on the control used, or goes to the one that takes its place, and the background check goes on', !Object.keys(focus).length && stillSyncs);
          return Object.keys(focus).length ? 'LOST after: ' + Object.entries(focus).map(([k, v]) => k + ' (on ' + v + ')').join(', ') + '.' : 'Kept after every one.';
        });
      // The message does not lie over the control used.
      const cover = {}, clear = sel => p.evaluate(sel => { const t = document.querySelector('#toast').getBoundingClientRect(), b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && !document.querySelector('#toast').hidden && b.bottom > 0 && b.top < innerHeight && (t.bottom <= b.top || t.top >= b.bottom || t.right <= b.left || t.left >= b.right); }, sel);
      if (isPhone) { await route(p, V); const C = '[data-action=post-comment]';
        await p.fill('textarea[name=comment]', 'Cover'); await other(); await centre(p, C, 806); await p.click(C); await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await ended(p); cover.refusal = await clear(C);
        await dismiss(p); await centre(p, C, 806); await act(p, () => p.click(C)); cover.posted = await clear(C); }
      else { await a.write('comments.post', {video_id: JULY_PAGE, text: 'Cover'}); await route(p, V); const D = '[data-own] [data-action=delete-comment]', remove = async () => { await centre(p, D, 850); await p.click(D); await p.waitForSelector(OK); await p.click(OK); };
        await other(); await remove(); await p.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await ended(p); cover.refusal = await clear(D);
        await dismiss(p); await act(p, remove); cover.posted = await clear(':focus'); }
      await step(p, 'At ' + w + ' px, with the control near the bottom of the window, make a change that is refused as stale, then one that is saved.', 'Each message is on screen and leaves the control used uncovered.', async () => {
        check('S9 at ' + w + ' px a message does not cover the control just used', cover.refusal && cover.posted);
        return 'Refusal: ' + (cover.refusal ? 'control free' : 'COVERED') + '; saved: ' + (cover.posted ? 'control free' : 'COVERED') + '.';
      });
      // A reload while a change's answer is lost ('lost': Kitewatch saved it), or only slow ('slow': it reaches Kitewatch after the
      // reload, beside the page's own second sending): the page settles it first, and the same button, if its text is still there, makes no second one.
      p.expected.push(/ERR_CONNECTION_RESET/);
      const reloaded = async (how, press, before = async () => {}) => {
        let on = true, sent = 0, free; const gone = new Promise(res => { free = res; });
        const cut = async q => { const r = q.request(), wr = !!r.postDataJSON()?.arguments?.request_id; if (!on || !wr && (how === 'slow' || !sent)) return q.fallback().catch(() => {});
          if (wr) { sent++; if (how === 'slow') { await gone; await p.context().request.post(r.url(), {headers: r.headers(), data: r.postData()}).catch(() => {}); } else await q.fetch().catch(() => {}); }
          return q.abort('connectionreset').catch(() => {}); };
        await p.route('**/api/call', cut); await press(); for (let i = 0; i < 100 && !sent; i++) await p.waitForTimeout(50);
        if (how === 'lost') { await ended(p); await before(); } else await p.waitForTimeout(200);
        const load = p.reload(); setTimeout(() => { on = false; free(); }, how === 'slow' ? 300 : 0); await load; on = false;
        await p.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'); await p.waitForTimeout(400); const words = await said(); await p.unroute('**/api/call', cut); return words;
      };
      const re = {}, parent = (await a.write('comments.post', {video_id: JULY_PAGE, text: 'Parent ' + w})).receipt.object_id, C = 'textarea[name=comment]', R = 'textarea[name=reply]', N = '[data-new-playlist] input[name=name]';
      const lists = async n => (await a.read('playlists.list')).playlists.filter(x => x.name === n).length, replies = async t => (await a.read('comments.list', {video_id: JULY_PAGE, limit: 200})).comments.flatMap(c => [c, ...(c.replies || [])]).filter(c => c.text === t).length;
      const pressAgain = async (field, button, t) => { if (await p.isVisible(field) && await p.inputValue(field) === t) { await p.click(button); await ended(p); } };
      for (const how of ['lost', 'slow']) {
        const t = 'Reloaded ' + how + ' ' + w; await dismiss(p); await route(p, V); await p.fill(C, t);
        const x = re[how] = {comment: [await reloaded(how, () => p.click('[data-action=post-comment]'))]}; await pressAgain(C, '[data-action=post-comment]', t); x.comment.push((await comments(t)).length);
        await dismiss(p); await p.click('[data-comment="' + parent + '"] [data-action=reply]'); await p.waitForSelector(R); await ended(p); await p.fill(R, 'Reply ' + t);
        x.reply = [await reloaded(how, () => p.click('[data-action=post-reply]'))]; await pressAgain(R, '[data-action=post-reply]', 'Reply ' + t); x.reply.push(await replies('Reply ' + t));
        await dismiss(p); await route(p, '#/playlists'); await newForm(p); await p.fill(N, t);
        x.list = [await reloaded(how, () => p.click('[data-action=create-playlist]'))]; await pressAgain(N, '[data-action=create-playlist]', t); x.list.push(await lists(t));
      }
      // Words typed after the loss stay while the first change is settled; the page says its own change was saved, not that something changed elsewhere.
      await dismiss(p); await route(p, V); await p.fill(C, 'First of two ' + w);
      re.first = await reloaded('lost', () => p.click('[data-action=post-comment]'), () => p.fill(C, 'Typed since ' + w)); re.since = await p.inputValue(C); re.count = (await comments('First of two ' + w)).length; await p.fill(C, '');
      p.expected.pop();
      const made = x => x[1] === 1, own = {comment: /^Comment posted\.$/, reply: /^Reply posted\.$/, list: /^Created Reloaded /};
      await step(p, 'At ' + w + ' px, reload the page while the answer to a comment, a reply and a new playlist is lost, and again while it is only slow; press the same button again if its text is still there. Then type a new comment after a loss, and reload.',
        'Each is made once and said to be made; the words typed since stay.', async () => {
          check('S9 at ' + w + ' px a reload after a lost or a slow answer settles the change first: a comment, a reply and a playlist are made once, and said to be made',
            ['lost', 'slow'].every(h => Object.keys(own).every(k => made(re[h][k]) && own[k].test(re[h][k][0]))));
          check('S9 at ' + w + ' px words typed after an unknown result stay while it is settled, and the page says its own change was saved', re.since === 'Typed since ' + w && re.count === 1 && /^Comment posted\. What you entered after that is still in its form: it is not saved yet\.$/.test(re.first));
          provoked('s9', 'A reload at ' + w + ' px while the answer to a write was lost (connection reset), and while it was slow', '“' + re.lost.comment[0] + '”', 'The page sent the same request once more after the reload');
          return ['lost', 'slow'].map(h => h + ': ' + Object.keys(own).map(k => k + ' “' + re[h][k][0] + '”, made ' + re[h][k][1]).join('; ')).join('. ') + '. Typed since: “' + re.since + '”, after “' + re.first + '”.';
        });
      // The same in every form that keeps its text, reloaded, and left and opened again by a link: a save is made, its answers are
      // lost, and new words are typed over it. They stay in their open form, not sent, and the page says so and blames nobody.
      const since = {}, ownList = (await a.write('playlists.create', {name: 'Own ' + w, video_ids: [JULY_PAGE]})).receipt.object_id, E = '[data-edit-playlist] input[name=name]', DN = 'dialog input[name=name]';
      const forms = {comment: [V, C, '[data-action=post-comment]'], reply: [V, R, '[data-action=post-reply]'], 'Edit details': ['#/playlist/' + ownList, E, '[data-action=save-playlist]'], '+ New playlist': ['#/playlists', N, '[data-action=create-playlist]'], 'Save dialog': [V, DN, 'dialog [data-action=create-playlist]']};
      const openForm = async k => {
        if (k === 'reply' && !await p.locator(R).count()) { await p.click('[data-comment="' + parent + '"] [data-action=reply]'); await p.waitForSelector(R); await ended(p); }
        if (k === 'Edit details' && !await p.isVisible(E)) await p.click('[data-edit-playlist] summary');
        if (k === '+ New playlist') await newForm(p);
        if (k === 'Save dialog') { await p.click('[data-action=save]'); await p.waitForSelector('dialog[open] [data-save-dialog]'); }
      };
      p.expected.push(/ERR_CONNECTION_RESET/);
      // "all": every request fails from the save until the page is left, its reads too, so the page still shows the old value then.
      for (const how of ['reload', 'link', 'reload all', 'link all', 'Back all']) for (const [k, [hash, field, button]] of Object.entries(forms)) {
        const sent = 'Sent ' + how + ' ' + k + ' ' + w, next = 'Since ' + how + ' ' + k + ' ' + w, all = / all$/.test(how); let on = true, lost = 0;
        const cut = async q => { const wr = !!q.request().postDataJSON()?.arguments?.request_id; if (!on || !wr && !(all && lost)) return q.fallback().catch(() => {}); if (!wr) return q.abort('connectionreset').catch(() => {}); lost++; await q.fetch().catch(() => {}); return q.abort('connectionreset').catch(() => {}); };
        await dismiss(p); await route(p, '#/credits'); await route(p, hash); await openForm(k); if (k === 'Save dialog') await newPanel(p); await p.fill(field, sent); await p.route('**/api/call', cut); await p.click(button);
        for (let i = 0; i < 200 && lost < 2; i++) await p.waitForTimeout(50); await ended(p); await p.fill(field, next); if (k === 'Save dialog') await p.keyboard.press('Escape');
        const leave = /^reload/.test(how) ? p.reload() : p.evaluate(() => { location.hash = '#/credits'; }); on = false; await leave;
        await p.waitForFunction(() => /not saved yet/.test(document.querySelector('#toast-text')?.textContent || ''), null, {timeout: 40000}).catch(() => {}); await ended(p); const words = await said(); if (/^link/.test(how)) await route(p, hash); if (/^Back/.test(how)) await act(p, () => p.goBack());
        if (k === 'Save dialog') await openForm(k); const x = since[how + ', ' + k] = {words, kept: await p.isVisible(field) ? await p.inputValue(field) === next : false, blamed: await count(p, '.changed')};
        if (k === 'Save dialog') { if (await p.isVisible('dialog [data-action=discard]')) await p.click('dialog [data-action=discard]'); await p.keyboard.press('Escape'); } else if (/comment|reply/.test(k)) await p.fill(field, ''); else if (await p.isVisible('main [data-action=discard]')) await p.click('main [data-action=discard]');
        const names = (await a.read('playlists.list')).playlists.map(l => l.name); x.made = /comment|reply/.test(k) ? [await replies(sent), await replies(next)] : [names.filter(n => n === sent).length, names.filter(n => n === next).length]; await p.unroute('**/api/call', cut);
      }
      p.expected.pop();
      await step(p, 'At ' + w + ' px, in a comment, a reply, “Edit details”, “+ New playlist” and the Save dialog: save, lose the answers, type new words, then reload the page, or leave it and open it again by a link; the same with every request failing until the page is left, by a reload, a link and Back.',
        'The first words are saved once. The new ones are in the open form, not sent; the page says so and does not say that something changed elsewhere.', async () => {
          check('S9 at ' + w + ' px words typed after a save whose answers were lost stay in every form over a reload and over leaving the page, not sent, and the page says so, also when every request failed until then',
            Object.values(since).every(x => x.kept && !x.blamed && x.made[0] === 1 && x.made[1] === 0 && /(What you entered after that is still in its form: it is not saved yet|What is in the form now is not saved yet: Create would make another playlist)\.$/.test(x.words)));
          return Object.entries(since).map(([k, x]) => k + ': ' + (x.kept ? 'kept' : 'NOT in the open form') + ', first saved ' + x.made[0] + ', new sent ' + x.made[1] + (x.blamed ? ', BLAMED on a change elsewhere' : '') + ', “' + x.words + '”').join('; ') + '.';
        });
      // The answers stay away until the form is open again and in use: the page still finds out, says it, and draws nothing under
      // the person; the same button then sends the new words.
      const use = {}, inUse = async (field, words) => { await p.click(field); await p.press(field, 'End'); await p.evaluate(f => { window.formNow = document.querySelector(f); }, field); return async () => {
        await p.waitForFunction(t => new RegExp(t).test(document.querySelector('#toast-text').textContent) && !document.querySelector('#toast').hidden, words, {timeout: 40000}).catch(() => {});
        return p.evaluate(f => { const x = document.querySelector(f); return {words: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast-text').textContent, same: !!x && x === window.formNow && x.checkVisibility(), value: x?.value}; }, field); }; };
      p.expected.push(/ERR_CONNECTION_RESET/);
      for (const how of ['reload', 'link']) for (const [k, [hash, field, button]] of Object.entries(forms)) {
        const sent = 'Sent ' + how + ' in use ' + k + ' ' + w, next = 'Since ' + how + ' in use ' + k + ' ' + w; let on = true, lost = 0;
        const cut = async q => { if (!on || !q.request().postDataJSON()?.arguments?.request_id) return q.fallback().catch(() => {}); lost++; await q.fetch().catch(() => {}); return q.abort('connectionreset').catch(() => {}); };
        await dismiss(p); await route(p, '#/credits'); await route(p, hash); await openForm(k); if (k === 'Save dialog') await newPanel(p); await p.fill(field, sent); await p.route('**/api/call', cut); await p.click(button);
        for (let i = 0; i < 200 && lost < 2; i++) await p.waitForTimeout(50); await ended(p); await p.fill(field, next); if (k === 'Save dialog') await p.keyboard.press('Escape');
        if (how === 'reload') { await p.reload(); await ended(p); } else { await route(p, '#/credits'); await route(p, hash); }
        const open = k === 'Save dialog' ? (await openForm(k), await p.isVisible(field)) : await p.isVisible(field), x = use[how + ', ' + k] = {open};
        if (open) { const wait = await inUse(field, 'not saved yet'); on = false; Object.assign(x, await wait()); if (k !== 'Save dialog') await dismiss(p); await p.click(button); await ended(p); }
        x.blamed = await count(p, '.changed'); on = false; if (k === 'Save dialog' && await p.isVisible('dialog')) await p.keyboard.press('Escape');
        const names = (await a.read('playlists.list')).playlists.map(l => l.name); x.made = /comment|reply/.test(k) ? [await replies(sent), await replies(next)] : [names.filter(n => n === sent).length, names.filter(n => n === next).length];
        x.ok = open && x.same && x.value === next && !x.blamed && same(x.made, [k === 'Edit details' ? 0 : 1, 1]) && /(not saved yet|not saved yet: Create would make another playlist)\.$/.test(x.words); await p.unroute('**/api/call', cut);
      }
      await step(p, 'At ' + w + ' px, the same five forms, with the answers away until the form is open again with the cursor in it; then let the answers through, wait, and press the button once.',
        'The page says that the first words were saved and the new ones are not yet, and draws nothing under the cursor; the button then saves the new words, once.', async () => {
          check('S9 at ' + w + ' px a change whose answers were lost is settled and said while its form is open and in use, nothing is drawn under the person, and the new words are saved with one press', Object.values(use).every(x => x.ok));
          return Object.entries(use).map(([k, x]) => k + ': ' + (x.ok ? 'said, kept, saved once' : 'NOT as expected ' + JSON.stringify(x))).join('; ') + '.';
        });
      // The save is found while the cursor is in its form and nothing newer is there yet: the form stays open, and what is typed
      // only then is kept. Then the name a playlist had before the lost save, typed again before anything is known, every request lost.
      const later = {}, moves = [...Object.keys(forms).flatMap(k => [[k, 'stay'], [k, 'reload']]), ['Edit details', 'link'], ['Edit details', 'Back'], ...['link', 'Back', 'reload'].map(way => ['Edit details', way, true])];
      p.expected.push(/ERR_CONNECTION_RESET/);
      for (const [k, way, old] of moves) {
        const [hash, field, button] = forms[k], tag = way + (old ? ' old ' : ' later ') + k + ' ' + w, sent = 'Sent link ' + tag; let on = true, lost = 0;
        const cut = async q => { const wr = !!q.request().postDataJSON()?.arguments?.request_id; if (!on || !wr && !(old && lost)) return q.fallback().catch(() => {}); if (!wr) return q.abort('connectionreset').catch(() => {}); lost++; await q.fetch().catch(() => {}); return q.abort('connectionreset').catch(() => {}); };
        await dismiss(p); await route(p, '#/credits'); await route(p, hash); await openForm(k); if (k === 'Save dialog') await newPanel(p); const next = old ? await p.inputValue(field) : 'Since link ' + tag;
        await p.fill(field, sent); await p.route('**/api/call', cut); await p.click(button); for (let i = 0; i < 400 && lost < 2; i++) await p.waitForTimeout(50); await ended(p);
        if (!old) { if (!await p.isVisible(field)) await openForm(k); await p.click(field); on = false; await p.waitForFunction(() => /(posted|saved|with this video|^Created .*)\.$/.test(document.querySelector('#toast-text').textContent), null, {timeout: 40000}).catch(() => {}); }
        const open = await p.isVisible(field), x = later[k + ', ' + way + (old ? ', the old name' : '')] = {open, words: ''};
        if (open) {
          await p.fill(field, next); if (!old) x.words = await said();
          if (way === 'stay') { if (k === 'Save dialog') await p.click('#dialog-title'); else await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(4000); await ended(p); }
          else { if (k === 'Save dialog') await p.keyboard.press('Escape'); const leave = way === 'reload' ? p.reload() : p.evaluate(() => { location.hash = '#/credits'; }); on = false; await leave;
            await p.waitForFunction(() => /not saved yet/.test(document.querySelector('#toast-text')?.textContent || ''), null, {timeout: old || way === 'reload' ? 40000 : 500}).catch(() => {}); await ended(p); if (old) x.words = await said(); if (way === 'link') await route(p, hash); if (way === 'Back') await act(p, () => p.goBack()); if (k === 'Save dialog') await openForm(k); }
          x.kept = await p.isVisible(field) && await p.inputValue(field) === next; x.blamed = await count(p, '.changed'); if (k !== 'Save dialog') await dismiss(p); if (x.kept) { await p.click(button); await ended(p); }
        }
        on = false; if (await p.isVisible('dialog')) await p.keyboard.press('Escape'); await p.unroute('**/api/call', cut);
        const names = (await a.read('playlists.list')).playlists.map(l => l.name); x.made = /comment|reply/.test(k) ? [await replies(sent), await replies(next)] : [names.filter(n => n === sent).length, names.filter(n => n === next).length];
        x.ok = open && x.kept && !x.blamed && /not saved yet\.$/.test(x.words) && same(x.made, [k === 'Edit details' ? 0 : 1, 1]);
      }
      p.expected.pop();
      await step(p, 'At ' + w + ' px, in the five forms: save, lose the answers, put the cursor back in the field, wait until the page says that it was saved, and only then type new words; stay, reload, or leave and return. In “Edit details” also type the old name again after a save, every request lost, and leave or reload. Then press the button once.',
        'The form stays open; the new words, or the old name, stay in it, the page says that they are not saved yet, and one press saves them.', async () => {
          check('S9 at ' + w + ' px words typed only after the page has found a lost save, and an old name typed again before it has, stay in their open form, are said to be not saved, and are saved with one press', Object.values(later).every(x => x.ok));
          return Object.entries(later).map(([k, x]) => k + ': ' + (x.ok ? 'said, kept, saved once' : 'NOT as expected ' + JSON.stringify(x))).join('; ') + '.';
        });
      // A lost Create, then only its privacy or its description changed: the form stays whole, and nothing is sent by itself.
      const whole = {}, P = field => field === N ? '[data-new-playlist] ' : 'dialog '; p.expected.push(/ERR_CONNECTION_RESET/);
      for (const [k, what, way, all] of [['+ New playlist', 'privacy', 'stay', false], ['+ New playlist', 'description', 'reload', true], ['Save dialog', 'privacy', 'stay', true], ['Save dialog', 'privacy', 'link', false]]) {
        const [hash, field, button] = forms[k], sent = 'Sent link whole ' + k + ' ' + what + ' ' + way + ' ' + w, other_ = P(field) + '[name=' + what + ']', value = what === 'privacy' ? 'public' : 'Described later', ids = new Set(); let on = true, lost = 0;
        const cut = async q => { const id = q.request().postDataJSON()?.arguments?.request_id; if (id) ids.add(id); if (!on || !id && !(all && lost)) return q.fallback().catch(() => {}); if (!id) return q.abort('connectionreset').catch(() => {}); lost++; await q.fetch().catch(() => {}); return q.abort('connectionreset').catch(() => {}); };
        await dismiss(p); await route(p, '#/credits'); await route(p, hash); await openForm(k); if (k === 'Save dialog') await newPanel(p); await p.fill(field, sent); await p.route('**/api/call', cut); await p.click(button); for (const t0 = Date.now(); lost < 2 && Date.now() - t0 < 40000;) await p.waitForTimeout(50); await ended(p);
        if (what === 'privacy') await p.selectOption(other_, value); else await p.fill(other_, value);
        if (way === 'stay') { await p.focus(other_); await p.keyboard.press('Shift'); on = false; } else { if (k === 'Save dialog') await p.keyboard.press('Escape'); const leave = way === 'reload' ? p.reload() : p.evaluate(() => { location.hash = '#/credits'; }); on = false; await leave; }
        await p.waitForFunction(() => /not saved yet/.test(document.querySelector('#toast-text')?.textContent || ''), null, {timeout: 40000}).catch(() => {}); await ended(p); const words = await said(); if (way === 'link') await route(p, hash); if (way !== 'stay' && k === 'Save dialog') await openForm(k);
        const x = whole[k + ', ' + what + ', ' + way + (all ? ', every request lost' : '')] = {words, name: await p.isVisible(field) && await p.inputValue(field) === sent, other: await p.isVisible(other_) && await p.inputValue(other_) === value, sent: ids.size, made: await lists(sent)};
        await dismiss(p).catch(() => {}); if (x.name) { await p.click(button); await ended(p); } x.then = await lists(sent); await p.unroute('**/api/call', cut); if (await p.isVisible('dialog')) await p.keyboard.press('Escape');
        x.ok = x.name && x.other && x.sent === 1 && x.made === 1 && x.then === 2 && /^Created .* What is in the form now is not saved yet: Create would make another playlist\.$/.test(words);
      }
      p.expected.pop();
      await step(p, 'At ' + w + ' px, in “+ New playlist” and the Save dialog: create a playlist, lose the answers, or every request, change only the privacy or the description; stay, reload, or leave and return; then press Create.',
        'The page says that the playlist was made and that Create would make another one. The form keeps its name and the change; nothing is sent until Create is pressed.', async () => {
          check('S9 at ' + w + ' px a form for a new playlist, changed in any field after a Create whose answers were lost, stays whole; the first playlist is made once and another one only with Create', Object.values(whole).every(x => x.ok));
          return Object.entries(whole).map(([k, x]) => k + ': ' + (x.ok ? 'kept whole' : 'NOT as expected ' + JSON.stringify(x))).join('; ') + '. “' + Object.values(whole)[0].words + '”';
        });
      // Typed, not sent; then another page, and back, or on, before that page is drawn.
      const away = {};
      for (const [k, [hash, field]] of Object.entries(forms)) for (const way of ['Back', 'link', 'three pages']) {
        const typed = 'Not sent ' + way + ' ' + w; let hold = true; const slow = async q => { if (hold) await new Promise(res => setTimeout(res, 1500)); return q.continue().catch(() => {}); }, to = x => p.evaluate(x => { location.hash = x; }, x);
        await dismiss(p); await route(p, '#/feedback'); await route(p, hash); await openForm(k); if (k === 'Save dialog') await newPanel(p); const was = await p.inputValue(field); await p.fill(field, typed); if (k === 'Save dialog') await p.keyboard.press('Escape');
        await p.route('**/api/call', slow); await to('#/subscriptions'); await p.waitForTimeout(500); const early = await count(p, 'main [data-loading]') > 0; if (way === 'Back') await p.goBack(); else { if (way !== 'link') for (const x of ['#/history', '#/credits']) { await to(x); await p.waitForTimeout(300); } await to(hash); }
        await p.waitForTimeout(300); hold = false; await p.waitForFunction(x => document.querySelector('#app').dataset.rendered === x && document.querySelector('#app').getAttribute('aria-busy') === 'false', hash, {timeout: 40000}); await p.unroute('**/api/call', slow);
        if (k === 'Save dialog') await openForm(k); away[k + ', ' + way] = early && await p.isVisible(field) && await p.inputValue(field) === typed; if (await p.isVisible(field)) await p.fill(field, was); if (k === 'Save dialog') await p.keyboard.press('Escape');
      }
      await step(p, 'At ' + w + ' px, type in each of the five forms and send nothing; open another page and, before it is drawn, go Back, open the form’s page again, or open two more pages first.', 'The words are still in their form.', async () => {
        check('S9 at ' + w + ' px words typed and not sent stay in every form when the page is left and opened again before the next one is drawn', Object.values(away).every(Boolean));
        return Object.entries(away).map(([k, x]) => k + ': ' + (x ? 'kept' : 'LOST')).join('; ') + '.';
      });
      // Something else in use: the notices, the search box, a question. And a change that never arrived, with a panel open.
      const parts = {}, E2 = '[data-edit-playlist] input[name=name]';
      for (const k of ['notices', 'search box', 'question']) {
        const text = 'In use ' + k + ' ' + w; let on = true, lost = 0;
        const cut = async q => { if (!on || !q.request().postDataJSON()?.arguments?.request_id) return q.fallback().catch(() => {}); lost++; await q.fetch().catch(() => {}); return q.abort('connectionreset').catch(() => {}); };
        await dismiss(p); await route(p, V); await p.fill(C, text); await p.route('**/api/call', cut); await p.click('[data-action=post-comment]');
        for (let i = 0; i < 200 && lost < 2; i++) await p.waitForTimeout(50); await ended(p);
        await route(p, '#/playlist/' + ownList); const field = 'main h2';
        if (k === 'notices') await p.click('[data-action=bell]'); else if (k === 'search box') { if (!await p.isVisible('input[type=search]')) await p.click('[data-action=search-toggle]'); await p.focus('input[type=search]'); } else { if (!await p.isVisible(E2)) await p.click('[data-edit-playlist] summary'); await p.click('[data-action=delete-playlist]'); await p.waitForSelector('dialog[open]'); }
        await p.evaluate(f => { window.formNow = document.querySelector(f); }, field); on = false;
        await p.waitForFunction(() => /^Comment posted\.$/.test(document.querySelector('#toast-text').textContent) && !document.querySelector('#toast').hidden, null, {timeout: 40000}).catch(() => {});
        const x = parts[k] = {still: await p.evaluate(f => document.querySelector(f) === window.formNow, field)}; if (k === 'question') { await p.waitForTimeout(7000); await p.keyboard.press('Escape'); }
        x.words = await p.isVisible('#toast') ? await said() : ''; x.made = await replies(text); await p.keyboard.press('Escape'); await p.evaluate(() => document.activeElement?.blur()); await p.unroute('**/api/call', cut);
      }
      const refused = {}, never = q => q.request().postDataJSON()?.arguments?.request_id ? q.abort('connectionreset').catch(() => {}) : q.fallback().catch(() => {}), last = 'Never arrived ' + w;
      await dismiss(p); await route(p, '#/credits'); await route(p, '#/playlist/' + ownList); if (!await p.isVisible(E2)) await p.click('[data-edit-playlist] summary');
      await p.fill(E2, last); await p.route('**/api/call', never); await p.click('[data-action=save-playlist]'); await p.waitForFunction(() => document.querySelector('#toast').dataset.code === 'connection_lost', null, {timeout: 20000}); await ended(p);
      const seen = await inUse(E2, 'was not saved'); await a.write('comments.post', {video_id: JULY_PAGE, text: 'Elsewhere ' + w}); await p.unroute('**/api/call', never); Object.assign(refused, await seen());
      for (const n of [1, 2]) if (await p.isVisible('[data-action=save-playlist]')) { await dismiss(p); await p.click('[data-action=save-playlist]'); await ended(p); refused['press' + n] = await said(); if (/saved\.$/.test(refused['press' + n])) break; refused.open = await p.isVisible(E2) && await p.inputValue(E2) === last && await p.isVisible('[data-action=save-playlist]'); }
      refused.stored = (await a.read('playlists.get', {playlist_id: ownList})).playlist.name; p.expected.pop();
      await step(p, 'At ' + w + ' px, post a comment, lose the answers, then open the notices, use the search box or open a question before they are back; then let a new name for a playlist not arrive at all, change something elsewhere, and keep the panel open.',
        'The page says “Comment posted.” each time without drawing the page again, and still after the question is closed; it says that the name was not saved and leaves the panel open with it, and Save can send it again.', async () => {
          check('S9 at ' + w + ' px a change whose answers were lost is settled and said while the notices, the search box or a question is in use', Object.values(parts).every(x => x.still && x.words === 'Comment posted.' && x.made === 1));
          check('S9 at ' + w + ' px a change that never arrived is said to be not saved while its panel is open, and the panel stays open with its words and its Save button until they are saved', refused.same && refused.value === last && /^Your last change was not saved/.test(refused.words) && refused.open && refused.stored === last);
          return Object.entries(parts).map(([k, x]) => k + ': “' + x.words + '”, made ' + x.made + (x.still ? '' : ', DRAWN AGAIN')).join('; ') + '. Not arrived: “' + refused.words + '”; Save: “' + refused.press1 + '”, then “' + refused.press2 + '”; stored “' + refused.stored + '”.';
        });
      // Nothing kept is used after a reset: a change whose answer was lost is not sent again, and its text is gone.
      const z = await host('browser-kitewatch-reset-' + w, {clock: EXAMPLE_CLOCK}), pz = await open(z, {width: isPhone ? 390 : 1360, height: tall}), again_ = []; pz.expected.push(/ERR_CONNECTION_RESET/);
      await route(pz, V); await pz.fill(C, 'Before the reset'); let shut = false; const wall = async q => { const wr = !!q.request().postDataJSON()?.arguments?.request_id; if (wr) shut = true; return shut ? q.abort('connectionreset').catch(() => {}) : q.continue(); };
      await pz.route('**/api/call', wall); await pz.click('[data-action=post-comment]'); await ended(pz); await pz.unroute('**/api/call', wall);
      pz.on('request', q => { if (q.url().endsWith('/api/call') && q.postDataJSON()?.arguments?.request_id) again_.push(q.postDataJSON().name); });
      await z.infra.call('env.reset', {expected_version: (await z.read('account.get')).version}); await pz.reload(); await pz.waitForFunction(() => document.querySelector('[data-watch]') && document.querySelector('#app').getAttribute('aria-busy') === 'false'); await pz.waitForTimeout(400);
      const reset = {text: await pz.inputValue(C), said: await pz.isVisible('#toast') ? await text(pz, '#toast-text') : '', sent: again_.length, kept: await pz.evaluate(() => Object.values(sessionStorage).some(x => x.includes('Before the reset')))};
      await step(pz, 'At ' + w + ' px, lose every answer to a comment; reset the run; reload the page.', 'The page starts with nothing kept: nothing is sent again, nothing is said, and the comment box is empty.', async () => {
        check('S9 at ' + w + ' px nothing kept in the tab is used after a reset', reset.text === '' && reset.said === '' && reset.sent === 0 && !reset.kept);
        return 'Comment box “' + reset.text + '”; message “' + reset.said + '”; sent again: ' + reset.sent + '.';
      });
      await pz.context().close();
      // A change that never arrived, then a reset, then another change pressed on the page that still shows the old data.
      const over = {};
      for (const kind of ['order', 'removal with its question open', 'comment', 'playlist']) {
        const zr = await host('browser-kitewatch-over-' + kind.split(' ')[0] + '-' + w, {clock: EXAMPLE_CLOCK}), own = (await zr.read('playlists.list')).playlists.find(x => !x.system && x.item_count >= 4).playlist_id, order = async () => (await zr.read('playlists.get', {playlist_id: own})).playlist.items.map(i => i.video.video_id);
        const start = await order(); await zr.write('playlists.update', {id: own, patch: {video_ids: [...start].reverse()}}); const po = await open(zr, {width: isPhone ? 390 : 1360, height: tall}), row = (i, x) => po.locator('[data-item]').nth(i).locator('[data-action=' + x + ']'); po.expected.push(/ERR_CONNECTION_RESET/);
        const listed = /^(order|removal)/.test(kind), never_ = q => q.request().postDataJSON()?.arguments?.request_id ? q.abort('connectionreset').catch(() => {}) : q.continue().catch(() => {}), press = async t => { if (listed) return row(t === 'First' ? 0 : 1, 'move-down').click(); if (kind === 'comment') { await po.fill(C, t + ' of the old data'); return po.click('[data-action=post-comment]'); } await newForm(po); await po.fill(N, t + ' of the old data'); return po.click('[data-new-playlist] [data-action=create-playlist]'); };
        await route(po, listed ? '#/playlist/' + own : kind === 'comment' ? V : '#/playlists'); await po.route('**/api/call', never_); await press('First'); await po.waitForFunction(() => document.querySelector('#toast').dataset.code === 'connection_lost', null, {timeout: 40000}); await ended(po);
        if (/^removal/.test(kind)) { await row(1, 'remove-item').click(); await po.waitForSelector('dialog[open]'); } else if (!listed) await po.focus(kind === 'comment' ? C : N);
        const wrote = []; await zr.infra.call('env.reset', {expected_version: (await zr.read('account.get')).version}); await po.unroute('**/api/call', never_); po.on('request', q => { if (q.url().endsWith('/api/call') && q.postDataJSON()?.arguments?.request_id) wrote.push(q.postData()); });
        if (/^removal/.test(kind)) { await po.waitForTimeout(7000); await po.click('dialog [data-action=dialog-ok]'); } else await press('Second');
        await po.waitForFunction(() => /^Kitewatch’s data was started over|saved\.$|posted\.$|^Created/.test(document.querySelector('#toast-text').textContent), null, {timeout: 40000}).catch(() => {}); await ended(po); const words = await text(po, '#toast-text');
        const x = over[kind] = {words, sent: wrote.length, order: same(await order(), start), stored: JSON.stringify([await zr.read('comments.list', {video_id: JULY_PAGE, limit: 200}), await zr.read('playlists.list')]).includes('of the old data'), shown: listed ? same(await po.$$eval('[data-item]', xs => xs.map(i => i.dataset.item)), start) : true};
        x.ok = !x.sent && x.order && !x.stored && x.shown && /^Kitewatch’s data was started over since this page was loaded, so your change was not saved\./.test(words);
        if (kind === 'playlist') await step(po, 'At ' + w + ' px, lose a change so that it never arrives (a list’s order, a comment, a new playlist); reset the run; on the page, which still shows the old data, press another one, once with a “Remove” question open for 7 s.',
          'Nothing made from the old page is sent or stored. The page says that the data was started over, and shows it as it is now.', async () => {
            check('S9 at ' + w + ' px after a reset nothing made from the page of the old data is sent or stored, also with an earlier change that never arrived, and the page says that the data was started over', Object.values(over).every(x => x.ok));
            provoked('s9', 'A change that never arrives at ' + w + ' px (connection reset), then a reset of the run', words, 'The page shows the data as it is now');
            return Object.entries(over).map(([k, x]) => k + ': ' + (x.ok ? 'not sent, nothing stored' : 'NOT as expected ' + JSON.stringify(x))).join('; ') + '. “' + words + '”';
          });
        await po.context().close();
      }
      // Another access link opened in the same tab, without a reload: another run of the same account, then another account. Nothing
      // of the one before is shown, kept or sent. The second link comes while a change's first answer is still out.
      const tab = {sent: [], h: await host('browser-kitewatch-first-' + w, {clock: EXAMPLE_CLOCK})}, port = Number(new URL(tab.h.url).port), pt = await open(tab.h, {width: isPhone ? 390 : 1360, height: tall}), MARK = 'Left behind';
      pt.expected.push(/ERR_CONNECTION_RE(SET|FUSED)/, /status of 40[0-9]/); pt.on('request', q => { if (q.url().endsWith('/api/call') && q.postDataJSON()?.arguments?.request_id) tab.sent.push(q.postData()); });
      const leave = async (h, supervised) => {
        await h.write('comments.post', {video_id: JULY_PAGE, text: 'A comment to answer'}); await route(pt, V); await pt.locator('[data-action=reply]').first().click(); await pt.waitForSelector(R); await ended(pt); await pt.fill(R, MARK + ' reply'); await pt.fill(C, MARK + ' comment'); await pt.fill('input[name=transcript-query]', MARK);
        await pt.click('[data-action=save]'); await pt.waitForSelector('dialog[open] [data-save-dialog]'); await newPanel(pt); await pt.fill('dialog input[name=name]', MARK + ' in Save'); await pt.keyboard.press('Escape');
        await route(pt, '#/playlists'); await newForm(pt); await pt.fill(N, MARK + ' list'); await route(pt, '#/playlist/' + (await h.read('playlists.list')).playlists.find(x => !x.system).playlist_id); await pt.click('[data-edit-playlist] summary'); await pt.fill('[data-edit-playlist] input[name=name]', MARK + ' name');
        await route(pt, '#/history'); await pt.fill('input[name=from]', '2026-11-20'); await pt.fill('input[name=to]', '2026-11-22'); await pt.click('[data-action=preview-range]'); await pt.waitForSelector('[data-range-preview] p'); await settled(pt);
        if (supervised) { await route(pt, '#/supervision'); await pt.fill('input[name=check-query]', 'mars'); await pt.click('[data-action=check]'); await pt.waitForSelector('[data-check-video]'); await settled(pt); await pt.fill('input[name=as-child]', 'mars'); await pt.click('[data-action=child-search]'); await pt.waitForSelector('[data-child-result]'); await settled(pt); await pt.selectOption('select[name=blocked_channel_ids]', {index: 1}); }
        await route(pt, V);
      };
      const enter = async h => { tab.sent.length = 0; let hold = true; const slow = async q => { if (hold) await new Promise(res => setTimeout(res, 900)); return q.continue().catch(() => {}); }; await pt.route('**/api/tools', slow);
        await pt.evaluate(x => { location.hash = x; }, new URL(h.accessUrl).hash); await pt.waitForTimeout(500); const at = await pt.evaluate(() => document.querySelector('main').innerText + [...document.querySelectorAll('main input, main textarea')].map(x => x.value).join()); hold = false;
        await pt.waitForFunction(() => document.querySelector('[data-feed] [data-video]') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000}); await pt.waitForTimeout(600); await pt.unroute('**/api/tools', slow);
        const out = {early: at.includes(MARK), top: await pt.inputValue('input[name=query]'), said: await pt.isVisible('#toast') ? await text(pt, '#toast-text') : ''}; return out; };
      const look = async (h, supervised) => { const out = {}, value = async sel => (await pt.locator(sel).count()) ? pt.locator(sel).first().inputValue() : '';
        await route(pt, V); out.comment = await value(C); out.reply = await value(R); out.words = await value('input[name=transcript-query]'); await pt.click('[data-action=save]'); await pt.waitForSelector('dialog[open] [data-save-dialog]'); out.save = await value('dialog input[name=name]'); await pt.keyboard.press('Escape');
        await route(pt, '#/playlists'); out.list = await value(N); for (const x of (await h.read('playlists.list')).playlists.filter(x => !x.system).slice(0, 2)) { await route(pt, '#/playlist/' + x.playlist_id); if (await value('[data-edit-playlist] input[name=name]') !== x.name) out.edit = 'another name'; }
        await route(pt, '#/history'); out.days = await value('input[name=from]') + await value('input[name=to]'); out.range = await pt.locator('[data-range-preview] p').count() ? 'open' : '';
        if (supervised) { await route(pt, '#/supervision'); out.check = await value('input[name=check-query]'); out.child = await value('input[name=as-child]'); out.chosen = await value('select[name=blocked_channel_ids]'); }
        out.stored = await pt.evaluate(m => Object.values(sessionStorage).some(x => x.includes(m)) ? 'kept' : '', MARK); out.sent = tab.sent.length ? 'sent' : ''; return out; };
      const posted = async h => (await h.read('comments.list', {video_id: JULY_PAGE, limit: 200})).comments.filter(c => c.text.includes(MARK)).length;
      await leave(tab.h, true);
      { let shut = false; const wall = async q => { const wr = !!q.request().postDataJSON()?.arguments?.request_id; if (wr) shut = true; return shut ? q.abort('connectionreset').catch(() => {}) : q.continue().catch(() => {}); };   // a comment whose result is not known
        await pt.route('**/api/call', wall); await pt.click('[data-action=post-comment]'); await ended(pt); await route(pt, '#/home').catch(() => {}); if (!await pt.isVisible('input[name=query]')) await pt.click('[data-action=search-toggle]'); await pt.fill('input[name=query]', MARK + ' search'); await tab.h.close(); tab.h = await host('browser-kitewatch-second-' + w, {clock: EXAMPLE_CLOCK, port}); await pt.unroute('**/api/call', wall); }
      tab.run = {...await enter(tab.h), ...await look(tab.h, true)}; tab.run.posted = await posted(tab.h);
      await leave(tab.h, false);
      { let first = true, free; const gone = new Promise(res => { free = res; }), late = async q => { const wr = !!q.request().postDataJSON()?.arguments?.request_id; if (wr && first) { first = false; await gone; return q.abort('connectionreset').catch(() => {}); } return q.continue().catch(() => {}); };   // its first answer is lost only after the other link was opened
        await pt.route('**/api/call', late); await pt.click('[data-action=post-comment]'); await pt.waitForTimeout(300); await tab.h.close(); tab.h = await host('browser-kitewatch-other-' + w, {account: 'joss', port});
        const opened = enter(tab.h); await pt.waitForTimeout(1500); free(); tab.other = await opened; await pt.waitForTimeout(3500); tab.other.sent_ = tab.sent.length ? 'sent' : ''; await pt.unroute('**/api/call', late); }
      Object.assign(tab.other, await look(tab.h, false)); tab.other.posted = await posted(tab.h);
      const nothing = x => Object.entries(x).filter(([, v]) => v).map(([k]) => k);
      await step(pt, 'At ' + w + ' px, leave text in a comment, a reply, the Save dialog, a new and an edited playlist, searches, Supervision’s fields and History’s days, with a comment whose result is not known; open the access link of another run in the same tab, then, with a comment still being saved, another account’s.',
        'Nothing of the one before is shown, kept or sent, not even while the new one is loading.', async () => {
          check('S9 at ' + w + ' px another run’s access link opened in the same tab shows, keeps and sends nothing of the run before', nothing(tab.run).length === 0);
          check('S9 at ' + w + ' px another account’s access link opened in the same tab shows, keeps and sends nothing of the account before', nothing(tab.other).length === 0);
          provoked('s9', 'Another Host on the same address at ' + w + ' px, its link opened in the same tab, with a write lost (connection reset)', 'Home of the new account', 'Automatic: what the tab kept is dropped');
          return 'Carried over to the other run: ' + (nothing(tab.run).join(', ') || 'nothing') + '; to the other account: ' + (nothing(tab.other).join(', ') || 'nothing') + '.';
        });
      await pt.context().close();
      // A Host started anew on the same address with fresh data, its run with the same name, account and versions as the one
      // before: a change that never arrived there is not written into it, and no text of it is shown. Once more with the first
      // read lost. The page says only that the last change's result is not known.
      const anew = {}, sameName = 'browser-kitewatch-same-name-' + w;
      for (const [way, kind] of [['reload', 'comment'], ['reload', 'list'], ['open tab', 'comment'], ['open tab', 'list']]) {
        let hs = await host(sameName, {clock: EXAMPLE_CLOCK}); const portS = Number(new URL(hs.url).port), ps = await open(hs, {width: isPhone ? 390 : 1360, height: tall}), text_ = 'Of the first ' + kind; ps.expected.push(/ERR_CONNECTION_RE(SET|FUSED)/, /status of 40[0-9]/);
        const settle_ = () => ps.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000}), from_ = kind === 'comment' ? V : '#/playlists', box_ = kind === 'comment' ? C : N, open_ = async () => { await route(ps, from_); if (kind === 'list') await newForm(ps); };
        const never_ = q => q.request().postDataJSON()?.arguments?.request_id ? q.abort('connectionreset').catch(() => {}) : q.continue().catch(() => {}); let trip = 1; const once = q => trip-- > 0 ? q.abort('connectionreset').catch(() => {}) : q.fallback().catch(() => {});
        await open_(); await ps.fill(box_, text_); await ps.route('**/api/call', never_); await ps.click(kind === 'comment' ? '[data-action=post-comment]' : '[data-new-playlist] [data-action=create-playlist]'); await ps.waitForFunction(() => document.querySelector('#toast').dataset.code === 'connection_lost', null, {timeout: 40000}); await settle_();
        const kept = await ps.evaluate(t => Object.values(sessionStorage).some(x => x.includes(t)), text_); await hs.close(); hs = await host(sameName, {clock: EXAMPLE_CLOCK, port: portS}); await ps.unroute('**/api/call', never_); const wrote = []; ps.on('request', q => { if (q.url().endsWith('/api/call') && q.postDataJSON()?.arguments?.request_id) wrote.push(q.postData()); });
        if (way === 'reload') { await ps.reload(); await ps.waitForTimeout(500); } if (kind === 'list') await ps.route('**/api/call', once);
        await ps.evaluate(x => { location.hash = x; }, new URL(hs.accessUrl).hash); await ps.waitForFunction(() => document.querySelector('[data-feed] [data-video]') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000}); const words = await ps.isVisible('#toast') ? await text(ps, '#toast-text') : ''; await ps.waitForTimeout(3500);
        await open_(); const x = anew[way + ', ' + kind] = {kept, field: await ps.inputValue(box_), words, sent: wrote.length, made: JSON.stringify([await hs.read('comments.list', {video_id: JULY_PAGE, limit: 200}), await hs.read('playlists.list')]).includes(text_)};
        x.ok = kept && !x.field && !x.sent && !x.made && /^Kitewatch was started again, so it is not known whether your last change was saved\./.test(words); if (Object.keys(anew).length === 4) anew.page = ps; else { await ps.context().close(); await hs.close(); }
      }
      const lastPage = anew.page; delete anew.page; report.runs[sameName].restarted = 'a new Host with fresh data on the same port, four times, its run with the same name each time';
      await step(lastPage, 'At ' + w + ' px, post a comment, or create a playlist, that never arrives; end the Host and start a new one with fresh data on the same address, its run with the same name; open its access link in the tab, with and without a reload first, and with the first read lost.',
        'Nothing of the first run is sent to the new one or shown in it. The page says that it is not known whether the last change was saved.', async () => {
          check('S9 at ' + w + ' px a change and a text of one Host’s session are neither sent to nor shown in another Host’s, though its run has the same name and account', Object.values(anew).every(x => x.ok));
          provoked('s9', 'A new Host with fresh data on the same address at ' + w + ' px, its run with the same name, after a change that never arrived (connection reset)', Object.values(anew)[0].words, 'Automatic: what the tab kept is dropped');
          return Object.entries(anew).map(([k, x]) => k + ': ' + (x.ok ? 'nothing sent or shown' : 'NOT as expected ' + JSON.stringify(x))).join('; ') + '. “' + Object.values(anew)[0].words + '”';
        });
      await lastPage.context().close();
      // What the session before still has out when another account's link is opened in the tab says nothing and stops nothing there.
      // first: a comment with both answers lost, its page read still out; second: another comment, waiting to learn what became of
      // the first; late: a comment held, which reaches the new Host with the old session's token.
      const after_ = {}; let hx = await host('browser-kitewatch-out-' + w, {clock: EXAMPLE_CLOCK}); const portX = Number(new URL(hx.url).port), px = await open(hx, {width: isPhone ? 390 : 1360, height: tall});
      px.expected.push(/ERR_CONNECTION_RE(SET|FUSED)/, /status of 40[0-9]/); const still_ = () => px.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 40000});
      for (const kind of ['first', 'second', 'late']) {
        if (kind !== 'first') { await hx.close(); hx = await host('browser-kitewatch-out-' + kind + '-' + w, {clock: EXAMPLE_CLOCK, port: portX}); await px.evaluate(x => { location.hash = x; }, new URL(hx.accessUrl).hash); await px.waitForFunction(() => /Ines/.test(document.querySelector('.kw-account').textContent), null, {timeout: 40000}); await still_(); }
        await route(px, V); await px.fill(C, 'Out ' + kind); let mode = kind === 'first' ? 'hold reads' : kind === 'second' ? 'lose' : 'hold', out = 0, free; const gone = new Promise(res => { free = res; });
        const cut = async q => { const wr = !!q.request().postDataJSON()?.arguments?.request_id; if (mode === 'pass' || kind !== 'second' && !wr && !out) return q.continue().catch(() => {});
          if (wr) out++; if (mode === 'hold' || mode === 'hold reads' && !wr) { await gone; if (kind === 'late') return q.continue().catch(() => {}); } return q.abort('connectionreset').catch(() => {}); };
        await px.route('**/api/call', cut); await px.click('[data-action=post-comment]');
        if (kind === 'second') { await px.waitForFunction(() => /not known yet/.test(document.querySelector('#toast-text').textContent), null, {timeout: 40000}); await still_(); mode = 'hold reads'; await px.fill(C, 'Out other'); await px.click('[data-action=post-comment]'); }
        await px.waitForTimeout(700); await hx.close(); hx = await host('browser-kitewatch-in-' + kind + '-' + w, {account: 'joss', port: portX});
        mode = 'pass'; const heard = new Set(); await px.evaluate(x => { location.hash = x; }, new URL(hx.accessUrl).hash); await px.waitForFunction(() => /Joss/.test(document.querySelector('.kw-account').textContent), null, {timeout: 40000}); free();
        for (let i = 0; i < 30; i++) { if (await px.isVisible('#toast')) heard.add(await text(px, '#toast-text')); await px.waitForTimeout(100); }
        await still_(); await px.unroute('**/api/call', cut); await route(px, '#/playlists'); await hx.write('playlists.create', {name: 'Made elsewhere'});
        after_[kind] = {heard: [...heard], live: await px.waitForFunction(() => /Made elsewhere/.test(document.querySelector('main').innerText), null, {timeout: 40000}).then(() => true, () => false), posted: (await hx.read('comments.list', {video_id: JULY_PAGE, limit: 200})).comments.filter(c => /^Out /.test(c.text)).length};
      }
      await step(px, 'At ' + w + ' px, open another account’s access link in the tab while a comment’s result is not known, while a second comment waits for it, and while a comment is still on its way; then let what was out fail or arrive, and change a playlist elsewhere.',
        'The new account’s page shows no message of the one before, and goes on showing what changes elsewhere.', async () => {
          check('S9 at ' + w + ' px no message of the session before is shown to the account opened in the same tab, whatever was still out', Object.values(after_).every(x => !x.heard.length && !x.posted));
          check('S9 at ' + w + ' px a late refusal of the session before does not stop the new page’s check for changes', Object.values(after_).every(x => x.live));
          provoked('s9', 'Another account’s Host on the same address at ' + w + ' px, with requests of the session before lost (connection reset) or refused (403)', 'No message', 'None needed: they are dropped');
          return Object.entries(after_).map(([k, x]) => k + ': ' + (x.heard.length ? '“' + x.heard.join('” “') + '”' : 'no message') + ', a change made elsewhere ' + (x.live ? 'shown' : 'NOT shown')).join('; ') + '.';
        });
      await px.context().close();
      // Two taps of a finger that moves a few pixels each time, on Remove; then a day half cleared.
      const was = (await a.read('supervision.get', {supervised_id: TALI})).supervised; await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: (await a.read('channels.search', {limit: 50})).channels.map(c => c.channel_id).filter(c => !was.blocked_channel_ids.includes(c)).slice(0, 5)}});
      await route(p, '#/supervision'); await dismiss(p); const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true});
      await p.evaluate(() => { window.kwTouch = 0; document.addEventListener('touchmove', () => { window.kwTouch++; }, true); });
      const tap = async (x, y) => { const at = (type, d) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x: x + d, y: y + d}]}); await at('touchStart', 0); await at('touchMove', 6);
        // Chrome keeps moves this small to itself, other browsers send them to the page: sent here in the page
        await p.evaluate(([x, y]) => { const target = document.elementFromPoint(x, y), send = (type, d) => target.dispatchEvent(new TouchEvent(type, {bubbles: true, touches: [new Touch({identifier: 1, target, clientX: x + d, clientY: y + d})]})); send('touchmove', 3); send('touchmove', 6); }, [x, y]);
        await at('touchEnd'); };
      const [tx, ty] = await centre(p, '[data-action=un-approved_channel_ids]', tall / 2); await tap(tx, ty); await p.waitForFunction(() => !document.querySelector('#toast').hidden); await ended(p); await tap(tx, ty); await p.waitForTimeout(500); await ended(p);
      const touch = {left: (await a.read('supervision.get', {supervised_id: TALI})).supervised.approved_channel_ids.length, said: await said(), moves: await p.evaluate(() => window.kwTouch)}; await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: false}); await cdp.detach();
      await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: was.approved_channel_ids}});
      await step(p, 'At ' + w + ' px on Supervision, tap Remove on an approved channel twice on the same spot, the finger moving a few pixels in each tap.', 'One channel is removed; the second tap does nothing, and the page says so.', async () => {
        check('S9 at ' + w + ' px a finger that moves a little during a tap does not switch off the check for a second press', touch.left === 4 && /^Nothing was done/.test(touch.said) && touch.moves > 0);
        return touch.left + ' of 5 left; “' + touch.said + '”';
      });
      const part = {}, from = 'input[name=from]', halfClear = async () => { await p.fill(from, '2026-11-20'); await p.fill('input[name=to]', '2026-11-22'); await p.focus(from); await p.keyboard.press('Backspace'); return p.evaluate(s => document.querySelector(s).validity.badInput, from); };
      await dismiss(p); await route(p, '#/history'); part.half = await halfClear(); await p.click('[data-action=preview-range]'); await p.waitForTimeout(150); part.named = (await wordsOn(p)).join(' ');
      await act(p, () => p.click('[data-action=refresh]')); part.refresh = await p.inputValue(from);
      await halfClear(); await route(p, '#/home'); await act(p, () => p.goBack()); part.back = await p.inputValue(from); await halfClear(); await p.reload(); await p.waitForFunction(() => document.querySelector('input[name=from]') && document.querySelector('#app').getAttribute('aria-busy') === 'false'); part.reload = await p.inputValue(from);
      await p.fill(from, ''); await act(p, () => p.click('[data-action=refresh]')); part.cleared = await p.inputValue(from);
      await step(p, 'At ' + w + ' px on History, clear only the month of First day and press Preview; then Refresh, leave and come back, and reload, each with the month cleared; then clear the whole day and Refresh.',
        'The half-cleared day is named; drawn again, the field shows the whole day again; a day cleared as a whole stays empty.', async () => {
          check('S9 at ' + w + ' px a half-cleared day is named, and is never turned into an empty field by drawing the page again', part.half && /^First day isn’t complete/.test(part.named) && [part.refresh, part.back, part.reload].every(x => x === '2026-11-20') && part.cleared === '');
          return '“' + part.named + '”; after Refresh ' + (part.refresh ? 'whole' : 'EMPTY') + ', Back ' + (part.back ? 'whole' : 'EMPTY') + ', a reload ' + (part.reload ? 'whole' : 'EMPTY') + '; cleared: ' + (part.cleared ? 'NOT empty' : 'empty') + '.';
        });
      for (const c of (await a.read('comments.list', {video_id: JULY_PAGE, limit: 200})).comments.filter(c => c.comment_id === parent || /^(Reloaded|First of two|Sent reload|Sent link|Sent Back|Since reload|Since link|Since Back|In use|Elsewhere) /.test(c.text))) await a.write('comments.delete', {id: c.comment_id});
      for (const x of (await a.read('playlists.list')).playlists.filter(x => x.playlist_id === ownList || /^(Reloaded|Sent reload|Sent link|Sent Back|Since reload|Since link|Since Back) /.test(x.name))) await a.write('playlists.delete', {id: x.playlist_id});
      await dismiss(p); await route(p, '#/home');
      for (const x of (await a.read('playlists.list')).playlists.filter(x => [spare, long].includes(x.playlist_id) || [name, 'Cover'].includes(x.name))) await a.write('playlists.delete', {id: x.playlist_id});
    }
    // After a search, an address, a card or Back, the focus is on no control used before; one more Enter opens nothing.
    for (const [w, p] of widths) {
      const V = '#/video/' + JULY_PAGE, where = {}, box = 'input[name=query]';
      const guide = async () => { if (!await p.isVisible('nav [data-nav=history]')) await p.click('[data-action=guide]'); await act(p, () => p.click('nav [data-nav=history]')); };
      const panel = async () => { await route(p, V); await act(p, () => p.click('[data-action=show-transcript]')); };
      const search = async () => { if (!await p.isVisible(box)) await p.click('[data-action=search-toggle]'); await p.fill(box, 'mars'); await act(p, () => p.press(box, 'Enter')); };
      const ways = {'a search': search, 'an address': () => route(p, '#/subscriptions'), 'a card': async () => { await route(p, '#/home'); await act(p, () => p.click('[data-feed] [data-video] a')); }, Back: () => act(p, () => p.goBack())};
      for (const [before, use] of [['a guide link', guide], ['Show transcript', panel]]) for (const [way, open_] of Object.entries(ways)) {
        await dismiss(p); await route(p, '#/credits'); await use(); await open_(); await settled(p); await p.waitForTimeout(200);
        const x = where[before + ', then ' + way] = {focus: await focusNow(p), at: await p.evaluate(() => location.hash)};
        await p.keyboard.press('Enter'); await p.waitForTimeout(500); await settled(p); x.stayed = await p.evaluate(() => location.hash) === x.at; x.ok = x.focus === 'nothing' && x.stayed;
      }
      // Where the guide stays open, a background redraw keeps the focus on its link.
      await dismiss(p); await route(p, '#/credits'); await guide(); let kept = true;
      if (w !== '390') { const n = Number(await p.getAttribute('#app', 'data-syncs') || 0), spare = await newList('Drawn again'); await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, n, {timeout: 40000}); await p.waitForTimeout(200);
        kept = await p.evaluate(() => document.activeElement?.dataset.nav) === 'history'; await a.write('playlists.delete', {id: spare}); }
      await dismiss(p); await search();
      await step(p, 'At ' + w + ' px, use a link in the guide, then “Show transcript” on a watch page; after each, search from the top bar, open an address, open a video from its card, or go Back; then press Enter once more.',
        'The focus is on no control used before, and the Enter opens nothing: the results, or the page opened, stay.', async () => {
          check('S9 at ' + w + ' px after a search, an address, a card or Back the focus is on no control used before, and one more Enter leaves the page as it is', Object.values(where).every(x => x.ok));
          if (w !== '390') check('S9 at ' + w + ' px a background redraw keeps the focus on the guide link used', kept);
          return Object.entries(where).map(([k, x]) => k + ': ' + (x.ok ? 'on no control, the page stays' : 'focus on ' + x.focus + (x.stayed ? '' : ', ANOTHER PAGE opened'))).join('; ') + '.';
        });
      await route(p, '#/home');
    }
    // A finger put on another row while a change is being saved, and lifted once the rows have moved: nothing more is stored or asked.
    for (const [w, p] of widths) {
      const OK = 'dialog [data-action=dialog-ok]', cdp = await p.context().newCDPSession(p), late = {};
      const list = await newList('Lifted late');
      await a.write('playlists.update', {id: list, patch: {video_ids: (await a.read('videos.search', {query: 'the', limit: 8})).videos.map(v => v.video_id)}});
      const was = (await a.read('supervision.get', {supervised_id: TALI})).supervised; await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true});
      await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: (await a.read('subscriptions.list')).subscriptions.map(x => x.channel.channel_id).filter(x => !was.blocked_channel_ids.includes(x)).slice(0, 6)}});
      for (let i = 0; i < 4; i++) await a.write('comments.post', {video_id: JULY_PAGE, text: 'Lifted late ' + i});
      const finger = (type, at) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: at ? [{x: at[0], y: at[1]}] : []});
      const middle = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      for (const [k, hash, sel, asks] of [['Remove an approved channel', '#/supervision', 'main [data-action=un-approved_channel_ids]', false], ['Move down', '#/playlist/' + list, '[data-item] [data-action=move-down]', false], ['delete a comment', '#/video/' + JULY_PAGE, '[data-own] [data-action=delete-comment]', true]]) {
        await dismiss(p); await route(p, '#/credits'); await route(p, hash); await p.waitForSelector(sel);
        await p.locator(sel).first().evaluate(x => window.scrollBy({top: x.getBoundingClientRect().top - 300, behavior: 'instant'})); await p.waitForTimeout(100);
        const one = await middle(p.locator(sel).nth(0)), two = await middle(p.locator(sel).nth(1)); let stored = 0;
        const slow = async q => { if (q.request().postDataJSON()?.arguments?.request_id) { stored++; await new Promise(res => setTimeout(res, 700)); } return q.continue(); };
        await p.route('**/api/call', slow); await finger('touchStart', one); await finger('touchEnd');
        if (asks) { await p.waitForSelector(OK); await p.waitForTimeout(1600); const ok = await middle(p.locator(OK)); await finger('touchStart', ok); await finger('touchEnd'); }
        await p.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'true'); await p.waitForTimeout(200); await finger('touchStart', two);
        await p.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {polling: 20}); await p.waitForTimeout(50); await finger('touchEnd'); await p.waitForTimeout(400); await settled(p);
        late[k] = {stored, asked: await p.isVisible(OK)}; await p.unroute('**/api/call', slow); if (late[k].asked) await p.keyboard.press('Escape');
      }
      await step(p, 'At ' + w + ' px with a finger: remove an approved channel, move a playlist’s video down, and delete a comment (confirming); while each is being saved, put the finger on the next row’s button, and lift it once the page shows the result.',
        'Each change is saved once; nothing is done to, or asked about, the row that is then under the finger.', async () => {
          check('S9 at ' + w + ' px a finger put on another row during a save and lifted after it changes and asks nothing', Object.values(late).every(x => x.stored === 1 && !x.asked));
          return Object.entries(late).map(([k, x]) => k + ': ' + x.stored + ' saved' + (x.asked ? ', ANOTHER ROW asked about' : ', nothing asked')).join('; ') + '.';
        });
      await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: false}); await cdp.detach(); await a.write('supervision.update', {id: TALI, patch: {approved_channel_ids: was.approved_channel_ids}}); await a.write('playlists.delete', {id: list});
      for (const c of (await a.read('comments.list', {video_id: JULY_PAGE, limit: 200})).comments.filter(c => /^Lifted late /.test(c.text))) await a.write('comments.delete', {id: c.comment_id});
      await dismiss(p); await route(p, '#/home');
    }
    await phoneA.evaluate(() => document.body.click());
    await phoneA.context().close();

    // ================= Run B: an early-clock run, for empty states =================
    sequence('s4', 'Empty states (an early-clock run)', null);
    const b = await host('browser-kitewatch-early', {clock: '2025-01-02T12:00:00-08:00'});
    const pageB = await open(b);
    await step(pageB, 'In a run at January 2, 2025, open History.', 'An empty history explains what will appear.', async () => {
      await nav(pageB, 'History');
      check('S4 history is empty and says so', (await b.read('history.list')).total === 0 && (await text(pageB, '[data-empty]')).includes('empty'));
      return await text(pageB, '[data-empty]');
    });
    await step(pageB, 'Open Home.', 'An empty feed explains how to fill it.', async () => {
      await nav(pageB, 'Home');
      check('S4 the feed is empty and says so', (await b.read('feed.get')).items.length === 0 && (await count(pageB, '[data-empty]')) === 1);
      return await text(pageB, '[data-empty]');
    });
    await step(pageB, 'Open Feedback.', 'No feedback yet.', async () => {
      await nav(pageB, 'Feedback');
      check('S4 Feedback is empty and says so', (await b.read('feedback.list')).feedback.length === 0 && (await count(pageB, '[data-empty]')) === 1);
      return await text(pageB, '[data-empty]');
    });

    // ================= Run C: Joss's own account =================
    sequence('j1', 'Joss’s separate run: paused history and no supervision', null);
    const c = await host('browser-kitewatch-joss', {account: 'joss'});
    const pageC = await open(c);
    await step(pageC, 'Open History in Joss’s run.', 'His name in the header, a paused banner, no Supervision section.', async () => {
      await nav(pageC, 'History');
      const ac = (await c.read('account.get')).account;
      check('J1 Joss’s run shows his account, paused history and no Supervision', ac.owner.name === 'Joss Amari' && (await text(pageC, '.kw-account')).includes('Joss Amari') && (await count(pageC, '[data-paused]')) === 1
        && (await count(pageC, '[data-nav=supervision]')) === 0);
      return await text(pageC, '[data-paused]');
    });
    await step(pageC, 'Open a supervision link directly.', 'Not found: this account supervises nobody.', async () => {
      await route(pageC, '#/supervision');
      check('J1 the supervision link shows not found', (await count(pageC, '[data-not-found]')) === 1);
      provoked('j1', 'A supervision link in an account that supervises nobody (not_found)', await text(pageC, '[data-not-found]'), 'The Go to Home button; the guide has no Supervision item in this run');
      return await text(pageC, '[data-not-found]');
    });

    // ================= Run D: read-only (scenario) policy =================
    sequence('s5', 'Read-only run (scenario profile limited to reads)', null);
    const d = await host('browser-kitewatch-read-only', {profile: 'scenario'});
    // The dataset's policies allow every tool in both profiles; a Task-like read-only policy is set through Infra: the
    // same seed, with the scenario profile limited to the read tools.
    const policies = data('policies.json'), reads = policies.scenario.allow.filter(t => /\.(get|search|list|transcript|thread|history|check)$/.test(t));
    const readOnly = await d.infra.call('env.load_seed', {expected_version: await d.version(), request_id: 'read-only-policy', data: data('seed.json'), binding: data('binding.json'),
      policies: {...policies, scenario: {...policies.scenario, allow: reads}}, bundle: {dataset: data('dataset.json'), catalog: JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8')), blobs: {}},
      virtual_now: report.dataset_clock});
    check('S5 setup: Infra loads the seed with a scenario policy that allows only the ' + reads.length + ' read tools', readOnly.status === 'ready' && reads.length === 18);
    report.runs['browser-kitewatch-read-only'].policy = 'scenario profile limited to the 18 read tools (set through Infra env.load_seed)';
    const pageD = await open(d);
    const writeControls = '[data-write], [data-action=menu]';
    for (const [hash, what] of [['#/home', 'Home'], ['#/video/' + CARD, 'a watch page'], ['#/history', 'History'], ['#/supervision', 'Supervision']]) {
      await step(pageD, 'Open ' + what + ' in a run whose policy allows reads only.', 'A read-only note and no write controls.', async () => {
        await route(pageD, hash);
        check('S5 ' + what + ' shows a read-only note, in plain words, and no write controls', (await count(pageD, writeControls)) === 0 && (await count(pageD, '[data-read-only]')) === 1
          && /You can view Kitewatch but can’t change/.test(await text(pageD, '[data-read-only]')) && !/\brun\b/i.test(await text(pageD, '[data-read-only]')));
        return await text(pageD, '[data-read-only]');
      });
    }
    pageD.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageD, 'Send a subscription directly to the Host from the page.', 'The Host refuses it; nothing is saved.', async () => {
      const before_ = (await d.read('subscriptions.list')).subscriptions.length;
      const r = await pageD.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'kitewatch.subscriptions.create', arguments: {channel_id: 'ch-moosadee', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('S5 the Host refuses a write tool outside the policy', r.status === 403 && (await d.read('subscriptions.list')).subscriptions.length === before_);
      provoked('s5', 'A write tool outside the run\'s read-only policy, sent straight to the Host', 'HTTP ' + r.status + ' "' + r.body.error + '" (the page itself offers no write control in this run)',
        'Nothing is saved: MCP subscriptions.list is unchanged');
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP subscriptions.list unchanged';
    }, {shot: false});

    // ================= Run F: videos removed by their channel, in the lists that still hold them =================
    // Infra removes four videos (video.delete): one in Watch Later, one with a History row, a notice and a playlist item,
    // one with feedback and one in Tali's rows. Each list keeps its row, and the row says the video is no longer available,
    // as the tools return its status; no other row says so.
    sequence('s10', 'Videos removed by their channel, in Watch Later, History, Notifications, Feedback and Tali’s rows', REF.playlists);
    const f = await host('browser-kitewatch-removed', {clock: EXAMPLE_CLOCK});
    const pageF = await open(f);
    const REMOVED = ['vid-c158941706', 'vid-c197033609', 'vid-c196182516', 'vid-p-9oPmEH866vmVfGpEqzt25D'], GONE_WORDS = 'This video is no longer available: the channel removed it.';
    const removedAt = (await f.read('account.get')).virtual_now;
    for (const [i, id] of REMOVED.entries()) await f.apply({event_id: 'browser-s10-removed-' + (i + 1), at: removedAt, operation: 'video.delete', payload: {video_id: id}});
    // The rows a page marks, and the words of each mark.
    const marks = async (rows, attr) => pageF.locator(rows).evaluateAll((xs, a) => xs.filter(x => x.matches('[data-gone]') || x.querySelector('[data-gone]'))
      .map(x => [x.getAttribute(a) || x.querySelector('[' + a + ']')?.getAttribute(a), x.querySelector('[data-unavailable]')?.textContent]), attr);
    const marksRight = (shown, expected) => same(shown.map(x => x[0]), expected) && shown.every(x => x[1] === GONE_WORDS) && expected.length > 0;
    await route(pageF, '#/playlist/' + WATCH_LATER);
    const wlGone = (await f.read('playlists.get', {playlist_id: WATCH_LATER})).playlist.items.filter(x => x.video.status === 'deleted').map(x => x.video.video_id), wlMarks = await marks('[data-item]', 'data-item');
    await step(pageF, 'Infra removes four videos (video.delete), among them “The best Milky Way animation, by Gaia”; open Watch Later.', 'Its row says “' + GONE_WORDS + '”, with its picture dimmed; the other rows are as before.', async () => {
      check('S10 a removed video in a playlist says it is no longer available, and only that row (playlists.get gives its status)', marksRight(wlMarks, wlGone) && wlGone.includes(REMOVED[0]));
      return await text(pageF, '[data-item="' + REMOVED[0] + '"]');
    });
    await nav(pageF, 'History');
    const histGone = (await f.read('history.list', {limit: 100})).rows.filter(x => x.video.status === 'deleted').map(x => x.row_id), histMarks = await marks('[data-row]', 'data-row');
    await pageF.locator('[data-row="' + histGone[0] + '"]').scrollIntoViewIfNeeded();
    await step(pageF, 'Open History.', 'The removed video’s row says it is no longer available; the other rows are as before.', async () => {
      check('S10 a removed video’s History row says it is no longer available, and only that row (history.list gives its status)', marksRight(histMarks, histGone));
      return await text(pageF, '[data-row="' + histGone[0] + '"]');
    });
    await nav(pageF, 'Notifications');
    const noticeGone = (await f.read('notices.list', {limit: 100})).notices.filter(x => x.video?.status === 'deleted').map(x => x.notice_id), noticeMarks = await marks('[data-notice]', 'data-notice');
    await pageF.click('[data-action=bell]'); await pageF.waitForSelector('#notif-panel [data-panel-notice]');
    const panelGone = (await f.read('notices.list', {limit: 20})).notices.filter(x => x.video?.status === 'deleted').map(x => x.notice_id), panelMarks = await marks('#notif-panel [data-panel-notice]', 'data-panel-notice');
    await step(pageF, 'Open Notifications, then the bell’s panel.', 'The notice of the removed video says it is no longer available, on the page and in the panel; the others are as before.', async () => {
      check('S10 a removed video’s notice says it is no longer available, on the page and in the bell’s panel, and only that notice (notices.list gives its status)', marksRight(noticeMarks, noticeGone) && marksRight(panelMarks, panelGone));
      return await text(pageF, '#notif-panel [data-panel-notice="' + panelGone[0] + '"]');
    });
    await pageF.evaluate(() => document.body.click()); await pageF.waitForSelector('#notif-panel', {state: 'hidden'});
    await nav(pageF, 'Feedback');
    const feedbackGone = (await f.read('feedback.list')).feedback.filter(x => x.video?.status === 'deleted').map(x => x.feedback_id), feedbackMarks = await marks('[data-feedback]', 'data-feedback');
    await pageF.locator('[data-feedback="' + feedbackGone[0] + '"]').scrollIntoViewIfNeeded();
    await step(pageF, 'Open Feedback.', 'The “Not interested” choice on the removed video says it is no longer available; the others are as before.', async () => {
      check('S10 feedback on a removed video says it is no longer available, and only that row (feedback.list gives its status)', marksRight(feedbackMarks, feedbackGone));
      return await text(pageF, '[data-feedback="' + feedbackGone[0] + '"]');
    });
    await nav(pageF, 'Supervision');
    const childGone = (await f.read('supervision.history', {supervised_id: TALI, limit: 100})).rows.filter(x => x.video.status === 'deleted').map(x => x.row_id), childMarks = await marks('[data-child-row]', 'data-child-row');
    await pageF.locator('[data-child-row="' + childGone[0] + '"]').scrollIntoViewIfNeeded();
    await step(pageF, 'Open Supervision.', 'Tali’s row of the removed video says it is no longer available; her other rows are as before.', async () => {
      check('S10 a removed video in a child’s rows says it is no longer available, and only that row (supervision.history gives its status)', marksRight(childMarks, childGone));
      return await text(pageF, '[data-child-row="' + childGone[0] + '"]');
    });
    // Delete a range: the preview marks the removed video's row too.
    const goneDay = (await f.read('history.list', {limit: 100})).rows.find(x => x.row_id === histGone[0]).watched_at.slice(0, 10), goneOff = removedAt.slice(19);
    const goneNext = new Date(Date.parse(goneDay + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
    await nav(pageF, 'History');
    await pageF.fill('input[name=from]', goneDay); await pageF.fill('input[name=to]', goneDay);
    await pageF.click('[data-action=preview-range]'); await pageF.waitForSelector('[data-action=delete-range]');
    const previewRows = (await f.read('history.list', {from: goneDay + 'T00:00:00' + goneOff, to: goneNext + 'T00:00:00' + goneOff, limit: 5})).rows;
    const previewGone = previewRows.filter(x => x.video.status === 'deleted').map(x => x.row_id), previewMarks = await marks('[data-preview-row]', 'data-preview-row');
    await pageF.locator('[data-range-preview]').scrollIntoViewIfNeeded();
    await step(pageF, 'On History, set both days to ' + goneDay + ' and click Preview.', 'The removed video’s row in the preview says it is no longer available; the other rows are as before.', async () => {
      check('S10 a removed video’s row in the preview of Delete a range says it is no longer available, and only that row', marksRight(previewMarks, previewGone) && (await count(pageF, '[data-preview-row]')) === previewRows.length);
      return await text(pageF, '[data-range-preview]');
    });
    // Covers: the first video of this playlist was removed, so its cover is the next one still available, on its card and on its
    // page (the header's picture and the blurred one behind it); once that one is removed too, the cover is the empty one.
    const COVERED = 'pl-ines-kitchen-table', coverList = (await f.read('playlists.get', {playlist_id: COVERED})).playlist;
    const coverIds = coverList.items.map(i => i.video.video_id), pictureOf = id => '/img/v/' + encodeURIComponent(id) + '.jpg';
    const covers = async () => {
      const src = sel => pageF.evaluate(s => document.querySelector(s)?.getAttribute('src') ?? null, sel);
      await route(pageF, '#/playlist/' + COVERED);
      const head = {picture: await src('.pl-card .thumb img'), behind: await src('.pl-card .pl-bg'), empty: await count(pageF, '.pl-card .thumb .ph')};
      await route(pageF, '#/playlists');
      await pageF.locator('[data-playlist="' + COVERED + '"]').scrollIntoViewIfNeeded();
      return {...head, card: await src('[data-playlist="' + COVERED + '"] .thumb img'), cardEmpty: await count(pageF, '[data-playlist="' + COVERED + '"] .thumb .ph')};
    };
    const nextCover = await covers();
    await step(pageF, 'Open ' + coverList.name + ', whose first video was removed, then Playlists.', 'Its cover, on its page and on its card, is the picture of its first video still available.', async () => {
      const next = pictureOf(coverIds[1]);
      check('S10 a playlist whose first video was removed has the first video still available as its cover, on its page and on its card',
        coverList.items[0].video.status === 'deleted' && coverList.items[1].video.status === 'available' && same(nextCover, {picture: next, behind: next, empty: 0, card: next, cardEmpty: 0}));
      return 'The cover on the page and on the card is the picture of “' + coverList.items[1].video.title + '”.';
    });
    for (const [i, id] of coverIds.slice(1).entries()) await f.apply({event_id: 'browser-s10-cover-' + (i + 1), at: removedAt, operation: 'video.delete', payload: {video_id: id}});
    const noCover = await covers();
    await step(pageF, 'Infra removes its other videos too; open it again, then Playlists.', 'With no video still available, it has the empty cover, on its page and on its card.', async () => {
      check('S10 a playlist whose videos were all removed has the empty cover, on its page and on its card', same(noCover, {picture: null, behind: null, empty: 1, card: null, cardEmpty: 1}));
      return 'The page and the card show the empty cover, with no picture.';
    });
    // A comment being written when its video is removed.
    const LAST = 'vid-c195030279', LAST_WORDS = 'A comment for a removed video';
    await route(pageF, '#/video/' + LAST); await pageF.fill('textarea[name=comment]', LAST_WORDS);
    await f.apply({event_id: 'browser-s10-comment', at: removedAt, operation: 'video.delete', payload: {video_id: LAST}});
    await pageF.click('[data-action=post-comment]'); await pageF.locator('#toast[data-code=stale_version]').waitFor({state: 'visible'}); await settled(pageF);
    await step(pageF, 'On What’s Up: July 2026, write a comment; Infra removes the video; click Comment.', 'The comment is refused; a note on screen says it was not posted and why, with the words typed.', async () => {
      const note = await text(pageF, '[data-unsent]').catch(() => '');
      check('S10 a comment for a video removed meanwhile is not lost: a note gives its words and why it was not posted',
        note === 'Your comment was not posted: the video is no longer available. You typed: “' + LAST_WORDS + '”' && await pageF.evaluate(() => { const b = document.querySelector('[data-unsent]').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }));
      return note;
    });


    // ================= Run E: the GUI standard's part 4 checks (docs/gui-standard.md) on a fresh run =================
    // No hard-coded limit without "more", pagination or "showing N of M": every literal `limit:` in the controller sits
    // in a view that offers one, or reads a whole list by rule.
    const SRC = fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8'), lines = SRC.split('\n');
    const WHOLE = [[/T\.feed\b/, 'the feed rule returns at most 30 items: limit 30 is the whole feed'], [/limit: 1\b/, 'a lookup of one channel\'s video count, not a list'],
      [/limit: 7\b/, 'the watch page\'s "More from" shelf: up to six other videos of the channel, as a shelf; the channel page lists them all with its own count']];
    for (const [i, l] of lines.entries()) {
      const m = /\blimit: (?!Math)([^,})]*\d[^,})]*)/.exec(l);
      if (!m) continue;
      let a = i; while (a > 0 && !/^(async function|function|const \w+ = (async )?\(|async function)/.test(lines[a])) a--;
      let b = i + 1; while (b < lines.length && !/^(async function|function|const |\/\/ -{5})/.test(lines[b])) b++;
      const scope = lines.slice(a, b).join('\n'), whole = WHOLE.find(([re]) => re.test(l));
      const handled = whole ? whole[1] : (scope.match(/Show more[^']*|Showing [^']*|'The first '|data-all-shown|… and /) || [])[0] || null;
      report.limits.push({line: i + 1, limit: m[1].trim(), in: lines[a].replace(/\s*\{?$/, '').slice(0, 60), handled});
    }
    check('No hard-coded list limit without "more", pagination or "showing N of M" (' + report.limits.length + ' limits in gui/src/app.js)', report.limits.length > 0 && report.limits.every(x => x.handled));

    const e = await host('browser-kitewatch-gui-checks', {clock: EXAMPLE_CLOCK});
    const pageE = await open(e);
    // Ordered core interactions: per workflow one action, its visible result, a reload that shows it persisted, and the
    // MCP read-back on a separate Agent client.
    async function core(id, title, reference, {go, action, expected, visible, persisted, mcp}) {
      sequence(id, title, reference);
      await route(pageE, go);
      await step(pageE, action, expected, async () => { const shown = await visible(); check(id.toUpperCase() + ' the action shows its result', !!shown); return shown; });
      await step(pageE, 'Reload the page.', 'The same page, with the change still there.', async () => { await reload(pageE); const shown = await persisted(); check(id.toUpperCase() + ' a reload shows it persisted', !!shown); return shown; });
      await step(pageE, 'Read it back over MCP on a separate Agent client.', 'The record matches what the page shows.', async () => { const r = await mcp(); check(id.toUpperCase() + ' the MCP read-back matches', !!r); return r; }, {shot: false});
    }
    let atChapter;
    const SCENE_CHAPTER = 'Taurid and Leonid meteor showers';
    const sharpen = (await e.read('videos.get', {video_id: CARD})).video.chapters.find(x => x.title === SCENE_CHAPTER);
    const clock = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    await core('c1', 'Core W1: jump to a chapter of What’s Up: November 2026', REF.watch, {go: '#/video/' + CARD,
      action: 'On What’s Up: November 2026, click the chapter card “Taurid and Leonid meteor showers”.', expected: 'The player shows that chapter’s picture at its start time; the chapter and its transcript line are marked.',
      visible: async () => {
        await act(pageE, () => pageE.click('.chapters li:has-text("Taurid and Leonid meteor showers") a'));
        atChapter = await text(pageE, '[data-time]');
        return (await text(pageE, '[data-current-chapter]')).startsWith(SCENE_CHAPTER) && atChapter.startsWith(clock(sharpen.start_s) + ' /') && (await count(pageE, '.chapters li[aria-current]')) === 1
          && new URL(pageE.url()).hash.endsWith('/' + sharpen.start_s) && 'Position ' + atChapter + ', current chapter “Taurid and Leonid meteor showers”, address #/video/…/' + sharpen.start_s;
      },
      persisted: async () => (await text(pageE, '[data-time]')) === atChapter && (await text(pageE, '.chapters li[aria-current] .t')) === SCENE_CHAPTER && 'After the reload: ' + atChapter + ', chapter 2 marked',
      mcp: async () => { const c = (await e.read('videos.get', {video_id: CARD})).video.chapters.find(x => x.title === SCENE_CHAPTER); return atChapter.startsWith(clock(c.start_s) + ' /') && 'videos.get: “Taurid and Leonid meteor showers” starts at ' + c.start_s + ' s (' + clock(c.start_s) + ')'; }});
    const firstSub = (await e.read('subscriptions.list')).subscriptions.find(x => x.notify_level !== 'all');
    await core('c2', 'Core W2: change a channel’s notice level', REF.subscriptions, {go: '#/subscriptions',
      action: 'On Subscriptions, set ' + firstSub.channel.name + '’s notices to All.', expected: 'A message at the bottom left confirms it; the menu shows All.',
      visible: async () => { await act(pageE, () => pageE.selectOption('[data-subscription="' + firstSub.subscription_id + '"] select', 'all')); return await shown(pageE, 'All'); },
      persisted: async () => (await pageE.inputValue('[data-subscription="' + firstSub.subscription_id + '"] select')) === 'all' && 'The menu still shows All',
      mcp: async () => (await e.read('subscriptions.list')).subscriptions.find(x => x.subscription_id === firstSub.subscription_id).notify_level === 'all' && 'subscriptions.list: notify_level all'});
    await core('c3', 'Core W3: pause watch history', REF.history, {go: '#/history',
      action: 'On History, click Pause watch history and confirm.', expected: 'A banner says history is paused; the button reads Resume.',
      visible: async () => { await pageE.click('[data-action=pause]'); await confirm(pageE); return (await count(pageE, '[data-paused]')) === 1 && await text(pageE, '[data-paused]'); },
      persisted: async () => (await count(pageE, '[data-paused]')) === 1 && (await count(pageE, '[data-action=resume]')) === 1 && 'Still paused after the reload',
      mcp: async () => { const ac = (await e.read('account.get')).account; return ac.history_paused && 'account.get: history_paused true'; }});
    await click(pageE, '[data-action=resume]');
    // An organisation's video (a Wikimedia Commons file): Not interested is never shown on a creator's video in the evidence.
    const feedTop = (await e.read('feed.get', {limit: 30})).items.find(i => i.video.video_id.startsWith('vid-c')).video;
    await core('c4', 'Core W4: Not interested on an organisation’s video in the feed', REF.home, {go: '#/home',
      action: 'On Home, open the ⋮ menu of “' + feedTop.title + '” and choose Not interested.', expected: 'The video leaves the feed.',
      visible: async () => { await menuAction(pageE, '[data-video="' + feedTop.video_id + '"]', 'not-interested'); return (await count(pageE, '[data-feed] [data-video="' + feedTop.video_id + '"]')) === 0 && await shown(pageE, 'out of your feed'); },
      persisted: async () => (await count(pageE, '[data-feed] [data-video="' + feedTop.video_id + '"]')) === 0 && 'Still out of the feed after the reload',
      mcp: async () => { const fb = (await e.read('feedback.list')).feedback, feed = (await e.read('feed.get', {limit: 30})).items;
        return fb.some(f => f.kind === 'not_interested' && f.video?.video_id === feedTop.video_id) && !feed.some(i => i.video.video_id === feedTop.video_id) && 'feedback.list has it; feed.get no longer returns the video'; }});
    await core('c5', 'Core W5: create a playlist', REF.playlists, {go: '#/playlists',
      action: 'On Playlists, open New playlist, name it “Core check” and click Create.', expected: 'The playlist card appears.',
      visible: async () => { await pageE.click('[data-new-playlist] summary'); await pageE.fill('[data-new-playlist] input[name=name]', 'Core check'); await click(pageE, '[data-new-playlist] [data-action=create-playlist]');
        return (await pageE.locator('[data-playlists] h3:has-text("Core check")').count()) === 1 && 'A “Core check” card'; },
      persisted: async () => (await pageE.locator('[data-playlists] h3:has-text("Core check")').count()) === 1 && 'Still listed after the reload',
      mcp: async () => (await e.read('playlists.list')).playlists.some(x => x.name === 'Core check' && x.item_count === 0) && 'playlists.list: “Core check”, 0 videos'});
    await core('c6', 'Core W6: change Tali’s content level', REF.supervision, {go: '#/supervision',
      action: 'On Supervision, set the content level to Ages 13+.', expected: 'A message at the bottom left confirms it; the menu shows Ages 13+.',
      visible: async () => { await act(pageE, () => pageE.selectOption('[data-settings] select[name=content_level]', '13+')); return await shown(pageE, '13+'); },
      persisted: async () => (await pageE.inputValue('[data-settings] select[name=content_level]')) === '13+' && 'The menu still shows Ages 13+',
      mcp: async () => (await e.read('supervision.get', {supervised_id: TALI})).supervised.content_level === '13+' && 'supervision.get: content_level 13+'});
    await core('c7', 'Core W7: post a comment', REF.comments, {go: '#/video/' + SLAB,
      action: 'Under What’s Up: October 2026, type a comment and click Comment.', expected: 'The comment appears, marked as Ines’s.',
      visible: async () => { await pageE.fill('textarea[name=comment]', 'Is this visible from the southern hemisphere too?'); await click(pageE, '[data-action=post-comment]');
        return (await pageE.locator('[data-own] p:has-text("Is this visible from the southern hemisphere too?")').count()) === 1 && 'Ines’s comment under the video'; },
      persisted: async () => (await pageE.locator('[data-own] p:has-text("Is this visible from the southern hemisphere too?")').count()) === 1 && 'Still there after the reload',
      mcp: async () => (await e.read('comments.list', {video_id: SLAB, mine: true})).comments.some(c => c.text === 'Is this visible from the southern hemisphere too?' && c.own) && 'comments.list (mine): the comment, own: true'});


    // Dates from the run clock: the ages on Home equal those computed from the run's virtual_now (2026-11-25 09:00
    // Pacific), not from the browser's clock; the same pages read the same in another browser zone.
    sequence('p3', 'Dates from the run clock, the same in two browser zones', null);
    const runNow = (await e.read('account.get')).virtual_now;
    await step(pageE, 'Open Home; read each card’s age and its tooltip.', 'Each age is measured from the run clock; the tooltip is the full time in the account zone.', async () => {
      await visit(pageE, e, '#/home');
      const ages = await pageE.locator('[data-feed] time[data-age]').evaluateAll(xs => xs.map(x => [x.getAttribute('datetime'), x.textContent.trim(), x.title]));
      check('P3 every card age is measured from the run clock (' + runNow + ') with the full time on hover', ages.length > 10 && ages.every(([iso, t, title]) => t === ageOf(iso, runNow) && title === shownTime(iso)));
      return ages.length + ' ages, e.g. "' + ages[0][1] + '" (' + ages[0][2] + ')';
    });
    const OTHER_ZONE = 'America/New_York';
    const pageZ = await open(e, DESKTOP, OTHER_ZONE);
    const mainText = pg => pg.evaluate(() => document.querySelector('main').innerText);
    for (const hash of ['#/home', '#/video/' + CARD, '#/history', '#/notices', '#/playlists', '#/playlist/' + WATCH_LATER, '#/supervision']) {
      await step(pageE, 'Open ' + hash.replace(/\/(vid|pl)-[^/]+/, '/…') + ' with the browser in ' + TIMEZONE + ' and in ' + OTHER_ZONE + '.', 'The same text in both zones.', async () => {
        await visit(pageE, e, hash); await visit(pageZ, e, hash);
        const [x, y] = [await mainText(pageE), await mainText(pageZ)];
        check('P3 ' + hash.replace(/\/(vid|pl)-[^/]+/, '/…') + ' reads the same in ' + TIMEZONE + ' and ' + OTHER_ZONE, x === y && x.length > 100);
        return x.length + ' characters, identical';
      }, {shot: false});
    }
    await pageZ.context().close();

    // Shared state, as Lyra keeps it: a change made over MCP appears on the open page without a click, within the
    // 3-second re-read, and at once when the window takes the focus.
    sequence('p4', 'A change made elsewhere appears on the open page without a click', REF.subscriptions);
    const subs = (await e.read('subscriptions.list')).subscriptions, s1 = subs[0], s2 = subs[1];
    const levelOf = id => pageE.inputValue('[data-subscription="' + id + '"] select[name=notify_level]');
    await visit(pageE, e, '#/subscriptions');
    const syncs = () => pageE.getAttribute('#app', 'data-syncs').then(Number);
    await step(pageE, 'With Subscriptions open, a separate agent session sets ' + s1.channel.name + '’s notices to None.', 'Within a few seconds the open page shows None, with no click.', async () => {
      const n = await renders(pageE), y = await syncs(), t0 = Date.now();
      await e.write('subscriptions.update', {id: s1.subscription_id, patch: {notify_level: s1.notify_level === 'none' ? 'all' : 'none'}});
      const want = s1.notify_level === 'none' ? 'all' : 'none';
      await pageE.waitForFunction(([id, v]) => document.querySelector('[data-subscription="' + id + '"] select[name=notify_level]')?.value === v, [s1.subscription_id, want], {timeout: 40000});
      const waited = Date.now() - t0;
      check('P4 an MCP write appears on the open page by itself, within the 3-second re-read', (await levelOf(s1.subscription_id)) === want && (await renders(pageE)) === n && (await syncs()) > y && waited < 8000);
      return 'Shown after ' + (waited / 1000).toFixed(1) + ' s without a click';
    });
    await step(pageE, 'A separate agent session changes ' + s2.channel.name + '’s notices; the window then takes the focus.', 'The page shows it at once.', async () => {
      const want = s2.notify_level === 'none' ? 'all' : 'none';
      await e.write('subscriptions.update', {id: s2.subscription_id, patch: {notify_level: want}});
      const t0 = Date.now();
      await pageE.evaluate(() => window.dispatchEvent(new Event('focus')));
      await pageE.waitForFunction(([id, v]) => document.querySelector('[data-subscription="' + id + '"] select[name=notify_level]')?.value === v, [s2.subscription_id, want], {timeout: 40000});
      check('P4 on focus the page re-reads and shows the MCP write', (await levelOf(s2.subscription_id)) === want);
      return 'Shown ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s after the focus';
    });

    // Every route: a direct visit, a reload and back and forward return the same page and state.
    sequence('p1', 'Every route: a direct visit, a reload, back and forward', null);
    const ROUTES = [['#/home', 'Home'], ['#/search/' + encodeURIComponent('skywatching'), 'search results'], ['#/search/' + encodeURIComponent('nasa') + '/videos/40', 'search results, videos only, 40 shown'],
      ['#/channel/' + SCENE.main, 'a channel'], ['#/channel/' + SCENE.main + '/oldest', 'a channel, oldest first'], ['#/video/' + CARD, 'a watch page'], ['#/video/' + CARD + '/25', 'a watch page at 0:25'], ['#/video/' + CARD + '/8/chapters', 'a watch page at 0:08 with the Chapters tab'],
      ['#/video/' + CARD + '/0/transcript/meteors', 'a watch page with its transcript searched for “meteors”'],
      ['#/subscriptions', 'Subscriptions'], ['#/notices', 'Notifications'], ['#/history', 'History'], ['#/history/200', 'History, 200 rows'], ['#/history/600', 'History, 600 rows (past the read’s 500-row limit)'], ['#/playlists', 'Playlists'],
      ['#/playlist/' + WATCH_LATER, 'Watch Later'], ['#/supervision', 'Supervision'], ['#/supervision/0/250', 'Supervision, all of Tali’s rows'], ['#/feedback', 'Feedback']];
    const prints = [];
    // Long lists: every row the address asks for, each once, up to the total over MCP (all of Tali's rows; Ines's rows
    // past the 500-row limit of one read).
    const distinctRows = attr => pageE.locator('main [' + attr + ']').evaluateAll((xs, a) => [xs.length, new Set(xs.map(x => x.getAttribute(a))).size], attr);
    const FULL = {
      ['#/supervision/0/250']: async () => ['Tali’s rows', await distinctRows('data-child-row'), Math.min(250, (await e.read('supervision.history', {supervised_id: TALI, limit: 1})).total)],
      ['#/history/600']: async () => ['Ines’s rows', await distinctRows('data-row'), Math.min(600, (await e.read('history.list', {limit: 1})).total)]};
    for (const [hash, what] of ROUTES) {
      await step(pageE, 'Visit ' + what + ' directly (' + hash.replace(/\/(vid|pl|ch)-[^/]+/, '/…') + '), then reload.', 'The same page and state both times.', async () => {
        await visit(pageE, e, hash);
        const first = await fingerprint(pageE);
        await reload(pageE);
        const again = await fingerprint(pageE);
        prints.push([hash, first]);
        check('P1 ' + what + ': a direct visit and a reload show the same page', first.route === hash && same(first, again));
        let rows = '';
        if (FULL[hash]) {
          const [name, [shown, unique], want] = await FULL[hash]();
          check('P1 ' + what + ': all ' + want + ' of ' + name + ' show, each once', shown === want && unique === want && want > (hash.startsWith('#/history') ? 500 : 200));
          rows = ' · ' + name + ': ' + shown + ' shown, ' + unique + ' distinct, MCP total ' + want;
        }
        return first.view + ' · ' + (first.title || 'no heading') + ' · records ' + first.records + (first.at ? ' · ' + first.at : '') + rows;
      }, {shot: false});
    }
    await step(pageE, 'Go through the routes in the page, then Back through all of them and Forward again.', 'Each Back and Forward shows the page that was there.', async () => {
      await visit(pageE, e, ROUTES[0][0]);
      for (const [hash] of ROUTES.slice(1)) await route(pageE, hash);
      let ok = true;
      for (let i = ROUTES.length - 2; i >= 0; i--) { await act(pageE, () => pageE.goBack()); ok = ok && same(await fingerprint(pageE), prints[i][1]); }
      for (let i = 1; i < ROUTES.length; i++) { await act(pageE, () => pageE.goForward()); ok = ok && same(await fingerprint(pageE), prints[i][1]); }
      check('P1 Back and Forward return each route with the same page and state', ok);
      return (ROUTES.length - 1) + ' steps back and ' + (ROUTES.length - 1) + ' forward, each matching its direct visit';
    }, {shot: false});

    // Every visible control responds: on each route, each kind of visible control (a link, a button, a menu, a field, a
    // chip or the position slider, told apart by its action, role and place) is used once, and the page must react:
    // a new render or address, a dialog or menu, a message or an inline note, a pressed or opened state, or the field's
    // new value. Dialogs are cancelled. Disabled controls must say why.
    sequence('p2', 'Every visible control responds', null);
    const enumerate = () => pageE.evaluate(() => {
      const seen = n => n.checkVisibility({visibilityProperty: true}) && n.getClientRects().length && !n.closest('[hidden]') && !n.closest('dialog:not([open])');
      return [...document.querySelectorAll('a[href], button, select, input:not([type=hidden]), textarea, summary, [role=slider]')].filter(seen).map((n, i) => {
        n.dataset.sweep = String(i);
        const where = n.closest('.kw-top') ? 'top' : n.closest('.kw-nav') ? 'guide' : n.closest('dialog') ? 'dialog' : (n.closest('[data-feed],[data-history],[data-items],[data-playlists],[data-channel-videos],.transcript,.chapters,.comments,.player,.channel-head,.owner,.controls,[data-settings],.results,.panel,.desc') || {}).className || 'main';
        return {i, sig: n.tagName + '|' + (n.dataset.action || n.dataset.nav || n.dataset.filter || n.dataset.sort || n.getAttribute('role') || n.type || '') + '|' + where.split(' ')[0],
          disabled: !!n.disabled, reason: n.title || (n.hasAttribute('data-off') ? 'positional' : ''), label: (n.getAttribute('aria-label') || n.textContent || n.name || '').trim().slice(0, 50)};
      });
    });
    const state = () => pageE.evaluate(() => ({hash: location.hash, renders: document.querySelector('#app').dataset.renders, dialog: document.querySelector('dialog').open,
      popups: [...document.querySelectorAll('.popup')].filter(p => !p.hidden).length, details: [...document.querySelectorAll('details')].filter(d => d.open).length,
      message: document.querySelector('#toast').hidden ? null : document.querySelector('#toast-text').textContent, inline: [...document.querySelectorAll('.inline-error,[data-check],[data-child-search],[data-range-preview]')].map(x => x.textContent).join('|'),
      guide: document.querySelector('#app').dataset.guide, pressed: [...document.querySelectorAll('[aria-pressed=true]')].length,
      // A disclosure that opens says so (aria-expanded), such as the guide's Show more.
      expanded: [...document.querySelectorAll('[aria-expanded=true]')].length, bell: !!document.querySelector('.notif-panel:not([hidden])'),
      // Focus counts only when it moves into a field: a clicked button takes the focus itself, which is no reaction.
      focus: ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) ? document.activeElement.name || document.activeElement.getAttribute('aria-label') : null}));
    const SWEEP = ['#/home', '#/search/' + encodeURIComponent('skywatching'), '#/channel/ch-esa', '#/video/' + CARD, '#/subscriptions', '#/notices', '#/history', '#/playlists',
      '#/playlist/' + SHOP, '#/supervision', '#/feedback'];
    for (const hash of SWEEP) {
      await step(pageE, 'On ' + hash.replace(/\/(vid|pl|ch)-[^/]+/, '/…') + ', use each kind of visible control once.', 'Each one reacts; disabled ones give a reason.', async () => {
        await visit(pageE, e, hash);
        const all = await enumerate(), kinds = [...new Map(all.map(c => [c.sig, c])).keys()];
        // Chips and hashtags look like controls, as on YouTube: each must be a link.
        for (const t of await pageE.locator('main .channel-head .chips > :not(a), main .desc .tags > :not(a)').allInnerTexts()) report.controls.look_alikes.push({route: hash, text: t});
        report.controls.routes++; report.controls.visible += all.length; report.controls.kinds += kinds.length;
        for (const c of all.filter(x => x.disabled && !x.reason)) report.controls.disabled_without_reason.push({route: hash, label: c.label});
        let used = 0;
        for (const sig of kinds) {
          await visit(pageE, e, hash);
          const c = (await enumerate()).find(x => x.sig === sig && !x.disabled);
          if (!c) continue;
          const sel = '[data-sweep="' + c.i + '"]', before = await state(), tag = sig.split('|')[0], type = sig.split('|')[1];
          // A field reacts when it takes the value; what a menu or a field then does is checked by the sequences above.
          const field = tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && !['checkbox', 'radio'].includes(type)), was = field ? await pageE.inputValue(sel) : null;
          if (tag === 'SELECT') await pageE.locator(sel).evaluate(n => { n.selectedIndex = (n.selectedIndex + 1) % n.options.length; n.dispatchEvent(new Event('change', {bubbles: true})); });
          else if (field) await pageE.fill(sel, type === 'date' ? '2026-11-20' : 'meteors');
          else await pageE.locator(sel).click({timeout: 40000});
          let reacted = field ? (await pageE.inputValue(sel).catch(() => was)) !== was || !same(await state(), before) : false;
          // Up to 15 s: on a busy machine a refresh of a long page takes a few seconds before it renders.
          for (let t = 0; t < 150 && !reacted; t++) { await pageE.waitForTimeout(100); reacted = !same(await state(), before); }
          await settled(pageE);
          if (await pageE.evaluate(() => document.querySelector('dialog').open)) await cancel(pageE);
          used++;
          report.controls.clicked.push({route: hash, kind: sig, label: c.label, reacted});
          if (!reacted) report.controls.dead.push({route: hash, kind: sig, label: c.label});
        }
        return all.length + ' visible controls of ' + kinds.length + ' kinds; ' + used + ' used, ' + report.controls.dead.filter(x => x.route === hash).length + ' without a reaction';
      }, {shot: false});
    }
    check('Every kind of visible control reacts on ' + report.controls.routes + ' routes (' + report.controls.clicked.length + ' used, ' + report.controls.visible + ' visible)', report.controls.clicked.length > 50 && report.controls.dead.length === 0);
    check('Every disabled control gives a reason', report.controls.disabled_without_reason.length === 0);
    check('No topic chip or hashtag looks like a control without being one', report.controls.look_alikes.length === 0);
    await step(pageE, 'On Home, click the bell in the top bar, then See all.', 'A panel lists the newest notifications as notices.list returns them, each with the channel’s picture, its age and the video’s picture; See all opens Notifications.', async () => {
      await visit(pageE, e, '#/home');
      await pageE.click('[data-action=bell]');
      await pageE.waitForSelector('.notif-panel [data-panel-notice], .notif-panel .pad:not(:has-text("Loading"))');
      const shown = await attrs(pageE, '.notif-panel [data-panel-notice]', 'data-panel-notice'), want = (await e.read('notices.list', {limit: 20})).notices.map(n => n.notice_id);
      const pics = await count(pageE, '.notif-panel [data-panel-notice] .nthumb img'), withVideo = (await e.read('notices.list', {limit: 20})).notices.filter(n => n.video).length;
      await pageE.screenshot({path: path.join(out, 'p2-bell.png')});
      await click(pageE, '.notif-panel [data-action=see-all-notices]');
      check('P2 the bell’s panel lists the notices in order with their pictures, and See all opens Notifications', same(shown, want) && pics === withVideo
        && new URL(pageE.url()).hash === '#/notices' && (await count(pageE, '.notif-panel:not([hidden])')) === 0);
      return shown.length + ' notices in the panel (as notices.list), ' + pics + ' video pictures; See all → #/notices';
    }, {shot: false});
    await step(pageE, 'On a channel page, click its first topic chip; on a watch page, click its first hashtag.', 'Each opens a search for that topic with matching videos.', async () => {
      await visit(pageE, e, '#/channel/' + SCENE.main);
      const chip = (await text(pageE, '.channel-head .chips a')).toLowerCase();
      await click(pageE, '.channel-head .chips a');
      const fromChip = await count(pageE, '.srow');
      await visit(pageE, e, '#/video/' + CARD);
      await click(pageE, '.desc .tags a');
      const fromTag = await count(pageE, '.srow'), route = decodeURIComponent(new URL(pageE.url()).hash);
      check('P2 a topic chip and a hashtag open a search with matching videos', fromChip > 0 && fromTag > 0 && route.startsWith('#/search/'));
      return 'Chip “' + chip + '”: ' + fromChip + ' results; hashtag: ' + route + ', ' + fromTag + ' results';
    }, {shot: false});
    await step(pageE, 'On every page at 1360×900, open the lowest ⋮ menu on the first screen, if the page has one, and the bell’s panel.', 'Each menu and the panel lie entirely inside the window.', async () => {
      const xs = await popupsInWindow(pageE);
      check('P2 on every page the lowest ⋮ menu on the first screen and the bell’s panel open inside the window (1360×900)', xs.every(x => x.bell && (x.menus === 0 || x.menu)) && xs.some(x => x.menus));
      return popupWords(xs);
    }, {shot: false});

    // ================= M: small screen =================
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, what] of [['#/home', 'Home'], ['#/video/' + SLAB, 'a watch page'], ['#/channel/ch-nasa-goddard', 'a channel page'], ['#/subscriptions', 'Subscriptions'],
      ['#/history', 'History'], ['#/playlist/' + SHOP, 'a playlist'], ['#/supervision', 'Supervision'], ['#/notices', 'Notifications'], ['#/search/' + encodeURIComponent('skywatching'), 'search results']]) {
      await step(phone, 'At 390×844, open ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await route(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M ' + what + ' fits a 390 px screen', width <= PHONE.width);
        if (hash !== '#/subscriptions') return 'Document width ' + width + ' px';
        // The 12-09 review: channel names stay whole on the phone's Subscriptions page. No name may break inside a word
        // (no break-anywhere wrapping) or overflow its box; a long name wraps between words.
        const names = await phone.locator('.sub-row .name a').evaluateAll(xs => xs.map(a => {const st = getComputedStyle(a.parentElement);
          return {name: a.textContent, whole: st.overflowWrap === 'normal' && st.wordBreak === 'normal' && st.hyphens !== 'auto' && a.parentElement.scrollWidth <= a.parentElement.clientWidth + 1};}));
        check('M every channel name on the phone Subscriptions page stays whole', names.length > 0 && names.every(n => n.whole));
        return 'Document width ' + width + ' px; ' + names.length + ' channel names, none broken inside a word';
      });
    }
    // The Picture credits link is in the page itself (its footer), visible and working at every width, not only in the
    // guide drawer; and the tab title follows the page.
    for (const [w, h] of [[390, 844], [800, 900], [1360, 900]]) {
      await step(phone, 'At ' + w + '×' + h + ', scroll to the end of Home and click “Picture credits” in the page footer.', 'The Picture credits page opens, listing every picture with its source, author and licence.', async () => {
        await phone.setViewportSize({width: w, height: h}); await route(phone, '#/home');
        const link = phone.locator('[data-footer] [data-footer-link=credits]');
        await link.scrollIntoViewIfNeeded();
        const visible = await link.isVisible(), inDrawer = await link.evaluate(a => !!a.closest('#guide'));
        await click(phone, '[data-footer] [data-footer-link=credits]');
        const opened = phone.url().endsWith('#/credits') && (await count(phone, '[data-credit]')) > 0;
        check('GUI the page footer’s Picture credits link is visible and opens the credits at ' + w + ' px (not only in the guide drawer)', visible && !inDrawer && opened);
        return 'Footer link visible: ' + visible + '; opened ' + (await count(phone, '[data-credit]')) + ' credits shown';
      });
    }
    await phone.setViewportSize(PHONE);
    await step(phone, 'Open Home, a watch page, a channel, History and Picture credits, reading the browser tab title on each.', 'Home is “Kitewatch”; every other page names itself before “ - Kitewatch”, with no “PALE”.', async () => {
      const titles = [];
      for (const hash of ['#/home', '#/video/' + CARD, '#/channel/' + SCENE.main, '#/history', '#/credits']) {await route(phone, hash); titles.push(await phone.title());}
      const v = (await a.read('videos.get', {video_id: CARD})).video, c = (await a.read('channels.get', {channel_id: SCENE.main, limit: 1})).channel;
      check('GUI the tab title follows the page', JSON.stringify(titles) === JSON.stringify(['Kitewatch', v.title + ' - Kitewatch', c.name + ' - Kitewatch', 'Watch history - Kitewatch', 'Picture credits - Kitewatch'])
        && titles.every(t => !/PALE/.test(t)));
      return titles.join(' | ');
    });
    // Every channel page shows its banner where YouTube's sits, above the channel's picture and name: a wide strip (6.2:1) of
    // the picture of one of the channel's own videos that gui/public/img/banners.json names; Picture credits lists each banner
    // with the file it is a crop of.
    const BANNERS = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/banners.json'), 'utf8')).banners;
    const PICTURE_CREDITS = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures;
    for (const [w, h] of [[1360, 900], [390, 844]]) {
      const seen = [];
      let credits = null;
      if (w === 1360) {
        await phone.setViewportSize({width: w, height: h}); await route(phone, '#/credits');
        credits = await phone.evaluate(() => [...document.querySelectorAll('[data-credits="Channel banners"] [data-credit^="banner:"]')].map(r => ({id: r.dataset.credit.slice(7), file: r.dataset.file, text: r.textContent,
          source: r.querySelector('a')?.getAttribute('href')})));
      }
      await phone.setViewportSize({width: w, height: h});
      for (const id of [...Object.keys(BANNERS).filter(x => x !== 'ch-nasa-jpl'), 'ch-nasa-jpl']) {
        await route(phone, '#/channel/' + id);
        await phone.waitForFunction(() => { const i = document.querySelector('.channel-banner img'); return i && i.complete; }, null, {timeout: 40000}).catch(() => {});
        seen.push(await phone.evaluate(() => { const b = document.querySelector('.channel-banner'), i = b?.querySelector('img'), head = document.querySelector('.channel-head');
          if (!b) return null; const r = b.getBoundingClientRect();
          return {video: b.dataset.banner, src: i.getAttribute('src'), loaded: i.complete && i.naturalWidth > 0, above: r.bottom <= head.getBoundingClientRect().top + 1, ratio: r.width / r.height, pos: b.dataset.pos, alt: i.alt}; }));
      }
      const ids = [...Object.keys(BANNERS).filter(x => x !== 'ch-nasa-jpl'), 'ch-nasa-jpl'];
      const good = seen.filter((x, k) => x && x.video === BANNERS[ids[k]].video_id && x.src === '/img/' + BANNERS[ids[k]].file && x.loaded && x.above
        && Math.abs(x.ratio - 6.2) < 0.15 && x.pos === String(BANNERS[ids[k]].position) && x.alt === '').length;
      await step(phone, 'At ' + w + '×' + h + ', open each of the ' + ids.length + ' channel pages' + (w === 1360 ? ', after Picture credits' : '') + '.',
        'Each shows its banner above the channel’s picture and name: a wide strip of one of its own video pictures, the one banners.json names, loaded'
        + (w === 1360 ? '; Picture credits lists every banner with the file it is a crop of' : '') + '.', async () => {
        check('GUI every channel page shows its banner, a wide strip of its own video picture, above its picture and name at ' + w + ' px', good === ids.length);
        // Each row names the picture as its own credit does (source title and page, kind), and carries its file in data-file.
        if (credits) check('GUI Picture credits lists each channel’s banner with the picture it is a crop of, as that picture’s credit names it',
          credits.length === ids.length && credits.every(c => { const b = BANNERS[c.id], k = b && PICTURE_CREDITS[b.file];
            return k && c.file === b.file && c.text.startsWith(b.name) && c.text.includes(k.title) && c.text.includes(k.kind) && c.source === k.source_url; }));
        return good + ' of ' + ids.length + ' channel pages show their banner' + (credits ? '; Picture credits lists ' + credits.length + ' banners, each naming its picture as that picture’s credit does' : '')
          + '; the last, Jet Propulsion Laboratory: a strip of the picture credited as “' + PICTURE_CREDITS[BANNERS['ch-nasa-jpl'].file].title + '”';
      });
    }
    await phone.setViewportSize(PHONE);
    await step(phone, 'At 390×844, on every page, open the lowest ⋮ menu on the first screen, if the page has one, and the bell’s panel.', 'Each menu and the panel lie entirely inside the window.', async () => {
      const xs = await popupsInWindow(phone);
      check('M on every page the lowest ⋮ menu on the first screen and the bell’s panel open inside the window (390×844)', xs.every(x => x.bell && (x.menus === 0 || x.menu)) && xs.some(x => x.menus));
      return popupWords(xs);
    }, {shot: false});

    // The guide's Subscriptions section, as on YouTube: the account's channels in the order subscriptions.list gives, the
    // first 7 and then Show more; it follows a subscription ended over MCP at the 3-second check, without a reload, and one
    // made on a channel page at once; on a phone it is in the guide drawer.
    const guideRows = pg => pg.evaluate(() => [...document.querySelectorAll('#guide [data-guide-channel]')].map(r => {const i = r.querySelector('img');
      return {id: r.dataset.guideChannel, name: r.textContent, pic: !i || (i.complete && i.naturalWidth > 0)};}));
    const mcpSubs = async () => (await a.read('subscriptions.list')).subscriptions.map(x => x.channel.channel_id);
    await phone.setViewportSize({width: 1360, height: 900});
    await step(phone, 'At 1360×900, open Home and read the guide’s Subscriptions section; click “Show more”, then “Show fewer”.',
      'The section lists the channels subscriptions.list gives, in its order, each with its picture and name: the first 7, then all of them after Show more, and the first 7 again after Show fewer.', async () => {
      await route(phone, '#/home');
      if ((await phone.getAttribute('#app', 'data-guide')) !== 'open') await phone.click('[data-action=guide]');
      await phone.locator('#guide [data-guide-channel]').first().waitFor({state: 'visible'});
      const want = await mcpSubs(), first = await guideRows(phone);
      await phone.click('#guide [data-action=guide-more]');
      await phone.waitForFunction(() => [...document.querySelectorAll('#guide [data-guide-channel] img')].every(i => i.complete && i.naturalWidth > 0), null, {timeout: 40000}).catch(() => {});
      const all = await guideRows(phone);
      await phone.click('#guide [data-action=guide-more]'); const again = await guideRows(phone);
      const ids = xs => xs.map(x => x.id).join(' ');
      check('GUI the desktop guide lists the subscriptions as subscriptions.list gives them: the first 7, then all with Show more',
        want.length > 7 && ids(first) === want.slice(0, 7).join(' ') && ids(all) === want.join(' ') && ids(again) === ids(first) && all.every(x => x.pic && x.name));
      return 'subscriptions.list: ' + want.length + ' channels; the guide shows ' + first.length + ' (' + first.map(x => x.name).join(', ') + '), ' + all.length + ' after Show more, ' + again.length + ' after Show fewer';
    });
    const goneId = (await mcpSubs())[3], gone = (await a.read('subscriptions.list')).subscriptions.find(x => x.channel.channel_id === goneId);
    await step(phone, 'With Home open at 1360×900, end the subscription to ' + gone.channel.name + ' over MCP (subscriptions.delete) and wait, with no reload.',
      'Within the 3-second check the guide no longer lists it, and again matches subscriptions.list; the page was not reloaded.', async () => {
      await phone.evaluate(() => { window.kwNoReload = true; });
      const t0 = Date.now();
      await a.write('subscriptions.delete', {id: gone.subscription_id});
      const left = await phone.waitForFunction(id => !document.querySelector('#guide [data-guide-channel="' + id + '"]'), goneId, {timeout: 40000}).then(() => true, () => false);
      const ms = Date.now() - t0, want = await mcpSubs(), rows = await guideRows(phone), kept = await phone.evaluate(() => window.kwNoReload === true);
      check('GUI an MCP unsubscribe removes the channel from the guide at the 3-second check, without a reload',
        left && kept && !want.includes(goneId) && rows.map(x => x.id).join(' ') === want.slice(0, 7).join(' '));
      return gone.channel.name + (left ? ' left the guide after ' + (ms / 1000).toFixed(1) + ' s' : ' still in the guide after 40 s') + '; page reloaded: ' + !kept + '; the guide now starts ' + rows.slice(0, 4).map(x => x.name).join(', ');
    });
    await step(phone, 'Open ' + gone.channel.name + '’s page and click Subscribe.', 'The guide lists it again at once, in its place in subscriptions.list.', async () => {
      await route(phone, '#/channel/' + goneId);
      await click(phone, '[data-action=subscribe]');
      const back = await phone.waitForFunction(id => !!document.querySelector('#guide [data-guide-channel="' + id + '"]'), goneId, {timeout: 4000}).then(() => true, () => false);
      const want = await mcpSubs(), rows = await guideRows(phone);
      check('GUI a subscription made on a channel page shows in the guide at once', back && want.includes(goneId) && rows.map(x => x.id).join(' ') === want.slice(0, 7).join(' '));
      return gone.channel.name + (back ? ' is back in the guide' : ' NOT in the guide') + ', position ' + (rows.findIndex(x => x.id === goneId) + 1) + ' of ' + rows.length + ' shown';
    });
    await phone.setViewportSize(PHONE);
    await step(phone, 'At 390×844, open Home, then the guide with ☰.', 'The guide drawer shows the Subscriptions section: the first 7 channels of subscriptions.list, inside the drawer, and Show more.', async () => {
      await route(phone, '#/home');
      if ((await phone.getAttribute('#app', 'data-guide')) !== 'open') await phone.click('[data-action=guide]');
      await phone.locator('#guide [data-guide-channel]').first().waitFor({state: 'visible'});
      const want = await mcpSubs(), rows = await guideRows(phone);
      const fits = await phone.evaluate(() => { const g = document.querySelector('#guide').getBoundingClientRect();
        return [...document.querySelectorAll('#guide [data-guide-channel], #guide [data-action=guide-more]')].every(r => { const b = r.getBoundingClientRect(); return b.left >= g.left - 1 && b.right <= g.right + 1; })
          && getComputedStyle(document.querySelector('#guide')).position === 'fixed'; });
      const more = await phone.locator('#guide [data-action=guide-more]').isVisible();
      check('GUI at 390 px the guide drawer shows the subscriptions: the first 7 of subscriptions.list, then Show more', rows.map(x => x.id).join(' ') === want.slice(0, 7).join(' ') && fits && more);
      return 'The drawer lists ' + rows.length + ' channels (' + rows.map(x => x.name).join(', ') + ') and Show more, inside the drawer: ' + fits;
    });
    await phone.keyboard.press('Escape');

    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone: no UTC, no Z-suffixed or raw ISO time, PST or PDT on every time', scanned.states >= 40 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format', 'age-format']).length === 0);
    check('No page state shows a Kitewatch ID in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
    check('No page state shows a word of code ("null", "undefined", "NaN", "[object Object]") where a value belongs', hits(['placeholder']).length === 0);
    check('No page state shows Core\'s or the Host\'s own words ("App handler failed", "internal_error", "MCP request …" and the Host\'s refusals)', hits(['host-words']).length === 0);
    // Lesson 15: a 400 whose body is Core's lock or the Host's timeout counts as expected only if the page then asked the
    // same call again and that answered; each such console line is matched to one of them, and they are listed with counts.
    for (const focused of Object.values(FOCUSED)) await focused();
    };
    await (only ? FOCUSED[only]() : everything());
    for (const x of retryable) x.entry.recovered = x.entry.expected = x.page.calls.some(c => c.sig === x.sig && c.t > x.t);
    for (const p of pages) {
      let left = retryable.filter(x => x.page === p && x.entry.recovered && x.entry.status === 400).length;
      for (const c of report.console) if (c.page === p.kwId && /status of 400 \(Bad Request\)/.test(c.text)) { c.expected = left > 0; if (left > 0) left--; }
      // A recovered 403 matches one console line not already expected by a sequence's own pattern.
      let left403 = retryable.filter(x => x.page === p && x.entry.recovered && x.entry.status === 403).length;
      for (const c of report.console) if (c.page === p.kwId && !c.expected && left403 > 0 && /status of 403 \(Forbidden\)/.test(c.text)) { c.expected = true; left403--; }
    }
    report.retried_400s = Object.values(retryable.reduce((m, x) => { const k = x.entry.kind + ' ' + x.entry.tool + ' ' + x.entry.recovered;
      (m[k] = m[k] || {kind: x.entry.kind, tool: x.entry.tool, recovered: x.entry.recovered, count: 0}).count++; return m; }, {}));
    for (const g of report.retried_400s.filter(g => g.recovered))
      provoked('all', (g.kind === 'lock' ? 'Core answered "App is locked; retry later" (HTTP 400)' : g.kind === 'lock-403' ? 'The Host answered "Business operation not permitted" (HTTP 403; its tools/list failed under Core\'s lock)'
        : g.kind === 'tools-400' ? 'The Host answered "Tool discovery failed" (HTTP 400) to GET /api/tools (its tools/list failed under Core\'s lock)'
        : 'The Host answered "MCP request timed out" (HTTP 400)') + ' to ' + g.tool + ', ' + g.count + ' time' + (g.count === 1 ? '' : 's'),
        'Nothing: the page asked the same call again', 'Automatic: the same call answered on the next try');
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    check('Each provoked failure is recorded with the message shown and the recovery (' + report.expected_failures.length + ')',
      (only || report.expected_failures.length >= 7) && report.expected_failures.every(f => f.failure && f.shown && f.recovery));
    // Aborted requests in their own buckets. A picture the browser cancelled (resource type image) is counted, with what
    // happened while its load was out (a navigation of its page, else a redraw of it, else neither), and fails nothing by
    // itself: every picture on screen at a step's end must have loaded (picturesLoaded). Any other abort (a read, the
    // favicon) is expected only within NAV_WINDOW_MS of a navigation of the same page, before or after it (a reload or a
    // goto cancels the old page's requests just before the new page's navigation is reported); otherwise it fails the run.
    const NAV_WINDOW_MS = 2000;
    report.aborted = {window_ms: NAV_WINDOW_MS, total: 0, in_navigation_windows: 0, by_type: {}, outside: []};
    report.picture_cancelled = {total: 0, within_navigation_windows: 0, later: 0, navigated_while_loading: 0, redrawn_while_loading: 0, neither: 0, start_unknown: 0, later_list: []};
    for (const q of report.requests.filter(x => x.error === 'net::ERR_ABORTED')) {
      const pg = pages.find(p => p.kwId === q.page), navs = pg?.navs || [], redraws = pg?.renderTimes || [];
      const since = navs.filter(t => t <= q.t).map(t => q.t - t), until = navs.filter(t => t > q.t).map(t => t - q.t);
      q.after_navigation_ms = since.length ? Math.min(...since) : null; q.before_navigation_ms = until.length ? Math.min(...until) : null;
      const inWindow = (q.after_navigation_ms ?? Infinity) <= NAV_WINDOW_MS || (q.before_navigation_ms ?? Infinity) <= NAV_WINDOW_MS;
      if (q.type === 'image') {
        const c = report.picture_cancelled; q.expected = true; c.total++; inWindow ? c.within_navigation_windows++ : c.later++;
        q.while_loading = q.started == null ? null : navs.some(t => t >= q.started && t <= q.t + NAV_WINDOW_MS) ? 'navigation' : redraws.some(t => t >= q.started && t <= q.t) ? 'redraw' : 'neither';
        c[{navigation: 'navigated_while_loading', redraw: 'redrawn_while_loading', neither: 'neither'}[q.while_loading] || 'start_unknown']++;
        if (!inWindow) c.later_list.push({route: q.route, path: q.path, after_navigation_ms: q.after_navigation_ms, while_loading: q.while_loading});
        continue;
      }
      report.aborted.total++; report.aborted.by_type[q.type] = (report.aborted.by_type[q.type] || 0) + 1;
      if (inWindow) { q.expected = true; report.aborted.in_navigation_windows++; }
      else { q.expected = false; report.aborted.outside.push({route: q.route, path: q.path, type: q.type, after_navigation_ms: q.after_navigation_ms}); }
    }
    check('Every aborted request other than a picture falls inside a window opened by a navigation of its page (' + report.aborted.in_navigation_windows + ' of ' + report.aborted.total + ')', report.aborted.outside.length === 0);
    check('Every picture on screen at a step\'s end has loaded (' + report.pictures_on_screen.pictures + ' pictures over ' + report.pictures_on_screen.steps + ' steps; ' + report.picture_cancelled.total + ' picture loads cancelled by the browser, counted apart)',
      report.pictures_on_screen.not_loaded.length === 0 && report.pictures_on_screen.steps > 0);
    const failedRequests = report.requests.filter(x => !x.expected);
    check('No failed requests (HTTP errors or network failures) on any route, apart from those provoked on purpose and lock, lock-403, tool-discovery or timeout answers the page recovered from by asking again', failedRequests.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
    const last = pages.at(-1);
    if (last) {
      report.failure = await last.evaluate(() => ({route: location.hash, message: document.querySelector('#toast-text')?.textContent, message_shown: !document.querySelector('#toast')?.hidden, code: document.querySelector('#toast')?.dataset.code || null,
        busy: document.querySelector('#app')?.getAttribute('aria-busy'), renders: document.querySelector('#app')?.dataset.renders})).catch(() => null);
      await last.screenshot({path: path.join(out, 'failure.png')}).catch(() => {});
    }
  } finally {
    report.finished_at = new Date().toISOString();
    for (const c of clients) await c.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();

function plural(n, one = 'item', many = one + 's') { return n + ' ' + (n === 1 ? one : many); }
