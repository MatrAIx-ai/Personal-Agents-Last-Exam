#!/usr/bin/env node
'use strict';
// Browser acceptance for Tallyhorn's business page on the public Web Host, with the evaluation dataset. Drives the
// real controls in Chromium and checks each outcome through a separate Agent MCP client on the same run. Game events,
// injury updates, waiver runs, other managers' trade offers and answers, and time passing are applied through a
// separate Infra MCP client, the independent update path; the page itself never calls Infra. Writes an ordered,
// annotated sequence per workflow, screenshots (JPEG, quality 70) and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root, then
// `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/tallyhorn/tests/browser.cjs [--out DIR] [--port-base PORT] [--channel chrome] [--only players|questions]
// --only players runs one part alone, on its own Hosts: the Players table, the drop of a waiver claim and the favourite players
// (sequences v1 to v4). --only questions runs another: Cancel or Escape on a question after an earlier request for the same
// thing was lost, and changes made elsewhere under a resting mouse (q1 and q2). Give each an --out of its own.
// --out defaults to .artifacts/tallyhorn-web; the committed evidence run writes into the package's evidence folder with
// --out apps/tallyhorn/evidence (its screenshots and report.json; the folder's other files are left as they are).
// --port-base gives the runs' Hosts consecutive ports from PORT (default: any free port); a run opens several Hosts (G2
// restarts the fifth on its own port; G3 resets the sixth).
// --channel chrome runs installed Google Chrome instead of Playwright's bundled Chromium; the report names the one that ran.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startTallyhorn} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const {digest, codeDigest, EVIDENCE} = require('../dev/code-hash.cjs');
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/tallyhorn-web'));
const portIndex = process.argv.indexOf('--port-base');
let nextPort = portIndex > 0 ? Number(process.argv[portIndex + 1]) : 0;
const onlyIndex = process.argv.indexOf('--only'), only = onlyIndex > 0 ? process.argv[onlyIndex + 1] : null;
if (only !== null && !['players', 'questions'].includes(only)) throw Error('--only takes: players, questions');
const channelIndex = process.argv.indexOf('--channel'), channel = channelIndex > 0 ? process.argv[channelIndex + 1] : null;
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
// The scenario's events (examples/events.json) and the league's real results after the clock (data/evaluation/league-events.json),
// merged by time: Infra applies both as the run's clock moves.
const EVENTS = [...JSON.parse(fs.readFileSync(path.join(pkg, 'examples/events.json'), 'utf8')),
  ...JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/league-events.json'), 'utf8')).events].sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const HIDDEN = 'g-20261201-min-por', UTAH = 'g-20261203-uta-por', SATURDAY = 'g-20261205-mem-por', MONDAY_NOP = 'g-20261130-nop-sac', MONDAY_DEN = 'g-20261130-den-det', LAST_SUNDAY = 'g-20261129-nop-por';
// Corin Vale has had no injury update in the dataset: players.get gives an active status with no update time.
const NO_INJURY = 'pl-0233';
const W07 = 'lu-alder-street-w07', W06 = 'lu-alder-street-w06', OFFER = 'to-bram-1202';
const MONDAY_GAME = '2026-11-30T16:40:00-08:00', WEDNESDAY_8AM = '2026-12-02T08:00:00-08:00', WEDNESDAY_NOON = '2026-12-02T12:00:00-08:00', UTAH_10AM = '2026-12-03T10:00:00-08:00';
const REF = {
  scoreboard: {product: 'ESPN', page: 'NBA scoreboard for a date: each game\'s teams, score or start time and status, and its TV listing', url: 'https://www.espn.com/nba/scoreboard'},
  watchday: {product: 'ESPN', page: 'Where to Watch for a date: games by start time with the channels carrying each', url: 'https://www.espn.com/watch/schedule'},
  game: {product: 'ESPN', page: 'NBA game page with the score at the top and the box score below', url: 'https://www.espn.com/nba/boxscore'},
  team: {product: 'ESPN', page: 'NBA team schedule and standings pages', url: 'https://www.espn.com/nba/standings'},
  watch: {product: 'NBA app / NBA League Pass', page: 'Broadcaster listing on the game page, and League Pass\'s blackout guide', url: 'https://www.nba.com/watch/league-pass-stream'},
  settings: {product: 'ESPN app', page: 'Favourite teams and score-alert settings; the NBA app\'s hide-scores setting', url: null},
  myteam: {product: 'ESPN Fantasy', page: 'My Team: starters by slot, then the bench, with games, injury status and locks', url: 'https://fantasy.espn.com/basketball/team'},
  players: {product: 'ESPN Fantasy', page: 'Available players with Add and Claim', url: 'https://fantasy.espn.com/basketball/players/add'},
  claims: {product: 'ESPN Fantasy', page: 'Waiver claims in rank order', url: null},
  trades: {product: 'ESPN Fantasy / NFL Fantasy', page: 'Trade offer review (accept, reject) and proposing a trade', url: null}
};
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// Tallyhorn's IDs start with their record kind (tm-, pl-, g-, v-, ch-, sv-, rg-, cl-, of-, to-, lu-, ft-, fl-, ar-, nt-, inj-,
// lg-, person-, tallyhorn-); none may appear in the page's text, labels, placeholders, options or inputs.
const ID_PATTERN = /(?<![A-Za-z0-9-])((?:tm|pl|g|v|ch|sv|rg|cl|of|to|lu|ft|fl|ar|nt|inj|lg|person|tallyhorn)-[a-z0-9]+(?:-[a-z0-9]+)*)(?![A-Za-z0-9-])/;
const ZONE_TIME = /^(?:[A-Z][a-z]{2} \d{1,2}, \d{4}, )?\d{1,2}:\d{2} (?:AM|PM) [A-Z]{2,5}$/;
// A value the page failed to fill: a missing field printed as text, a failed calculation, an object or a bad date.
const EMPTY_VALUE = /(?<![\w-])(?:null|undefined|NaN)(?![\w-])|\[object Object\]|Invalid Date/g;
// Core's and the Host's own wording: an App handler's uncaught error, a result Core could not check, Core's schema refusal,
// the lock, the Host's refusals and timeouts.
// Words of the platform a person using the page never needs (the Host, the runtime, Core, MCP, tools, seeds, fixtures,
// demo or synthetic data, the environment, an access link or a "printed" link). "Free agent" is basketball's own term.
// "Run" is also basketball's and the fantasy league's own word: a waiver run ("the next run", "not valid at the run",
// "will not run", the "Runs …" and "For the waiver run of …" lines). Only the platform's sense is a hit: "this run",
// "the run" (unless it is the waiver run's "not valid at the run") and "run was reset".
const PLATFORM_WORDS = /\b(?:Host|runtime|MCP|tools?|seeds?|seeded|fixtures?|synthetic|demo|fictional|environment|access link|printed|instances?|datasets?|Infra|this run|run was reset)\b|\bCore\b|\b(?<!free )agents?\b|\b(?<!not valid at )the run\b/gi;
const CORE_WORDS = /App handler failed|internal_error|invalid_plugin_result|Arguments do not match|Result does not match|App is locked|-32001|Business operation not permitted|Tool discovery failed|MCP request|Invalid request token|Access link required/g;

(async () => {
  fs.mkdirSync(out, {recursive: true});
  // Only this test's own pictures are replaced (each step's <sequence>-<nn>.jpg, and failure.jpg); the reference pictures,
  // the README and the layout comparison in the evidence folder stay.
  for (const f of fs.readdirSync(out)) if (/^[a-z0-9]+(?:-[a-z0-9]+)*-\d{2}\.(?:png|jpg)$|^failure\.(?:png|jpg)$/.test(f) && !f.startsWith('reference-')) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch(channel ? {channel, headless: true} : {headless: true});
  const pwVersion = require('playwright/package.json').version;
  // The browser that ran, named from the launch: installed Google Chrome, or Playwright's bundled Chromium.
  const browserName = channel === 'chrome' ? 'Google Chrome ' + browser.version() : channel ? channel + ' ' + browser.version() : 'Chromium ' + browser.version() + ' (Playwright ' + pwVersion + ')';
  const report = {
    // The code this run tested: the code hash (dev/code-hash.cjs: digestTree over the package without its evidence/
    // folder, which this report is written into), the last commit that changed the package outside evidence/, and
    // whether the package outside evidence/ was clean, so that the hash is that commit's.
    schema: 'tallyhorn.browser-acceptance.v2', app_id: 'tallyhorn', code_sha256: codeDigest(pkg),
    code_commit: git(['log', '-1', '--format=%H', '--', '.', ':(exclude)' + EVIDENCE]), code_tree_clean: git(['status', '--porcelain', '--', '.', ':(exclude)' + EVIDENCE]) === '',
    node: process.version, playwright: pwVersion, browser: browserName, browser_channel: channel || 'bundled chromium',
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    accounts: {ines: data('seed.json').account_id, noa: data('noa/seed.json').account_id}, started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], visible_scan: {states: 0, times_seen: 0, hits: []}, harness_lock_retries: 0, expected_failures: {provoked: 0, recovered: []}, passed: false
  };
  const hosts = [], clients = [], pages = [], pendingChecks = [];
  // Requests the test answers itself with a planted failure (P4-SLOW), each with what it was; only these count as
  // provoked there.
  const planted = new WeakMap();
  // A refused business call is matched with the page's later call of the same request. When that call is answered, the
  // refused one counts as retried; it has recovered once the page is idle again with no failed-page state. (Under load
  // a busy-lock chain of five attempts can take Core's 2.5 s lock wait five times plus up to 8.3 s of pauses.)
  function settleRetry(page, answered) {
    for (const f of page.apiCalls) if (f !== answered && [400, 403].includes(f.status) && !f.planted && f.key === answered.key && !f.retried) {
      f.retried = true;
      pendingChecks.push(Promise.resolve(f.ready).then(() => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false'
        && !document.querySelector('[data-load-failed]'), null, {timeout: 45000})).then(() => { f.recovered = true; }, () => { f.recovered = false; }));
    }
  }
  // The Host turns every MCP error into HTTP 400. A 400 counts as expected only if its body is Core's lock answer or the
  // Host's timeout, the page sent the same call again, and that call was answered and the page recovered. When Core's
  // lock stays busy past its 2.5 s wait, the Host's own read of the tool list fails too: it then answers a call with
  // HTTP 403 "Business operation not permitted", and the tool list with HTTP 400 "Tool discovery failed". That 403 counts
  // as expected on the same terms, and only for a tool the page discovered from /api/tools. Each such refusal, and the
  // browser's console line for it, is then marked expected and listed with its count; every other failed request stays
  // unexpected and fails the run. Failures a step provokes on purpose are counted apart.
  const RETRIABLE = /App is locked; retry later|MCP request timed out|Tool discovery failed|Business operation not permitted/;
  const kindOf = f => (f.status === 403 ? (f.name !== '/api/tools' && /Business operation not permitted/.test(f.body) ? 'host-403' : null)
    : /App is locked/.test(f.body) ? 'lock' : /MCP request timed out/.test(f.body) ? 'timeout' : f.name === '/api/tools' && /Tool discovery failed/.test(f.body) ? 'tool-list' : null);
  const KIND_TEXT = {lock: 'lock answer', timeout: 'timeout answer', 'tool-list': 'the Host\'s tool-list failure while Core\'s lock was busy',
    'host-403': 'the Host\'s 403 for a discovered tool while Core\'s lock was busy'};
  async function classifyFailures() {
    for (let n = -1; n !== pendingChecks.length;) { n = pendingChecks.length; await Promise.all(pendingChecks); }
    const ef = report.expected_failures, byKind = new Map();
    ef.provoked = report.console.filter(e => e.expected && ['http', 'requestfailed'].includes(e.type)).length;
    ef.planted = pages.reduce((s, pg) => s + (pg.plantedSeen || 0), 0);
    for (const page of pages) {
      let consoleLines = page.plantedSeen || 0;   // each planted 400 also has its console line
      for (const f of page.apiCalls || []) {
        if (![400, 403].includes(f.status) || !f.entry || f.entry.expected || !RETRIABLE.test(f.body || '') || !f.recovered) continue;
        const kind = kindOf(f), call = f.name;
        if (!kind || (kind === 'host-403' && !page.discovered?.has(call))) continue;
        f.entry.expected = true; f.entry.expected_as = KIND_TEXT[kind] + '; the page retried the same call and recovered';
        const k = f.entry.run + ' ' + kind + ' ' + call;
        byKind.set(k, {run: f.entry.run, kind, call, count: (byKind.get(k)?.count || 0) + 1});
        consoleLines++;
      }
      for (const e of report.console) if (consoleLines > 0 && e.page === page && !e.expected && e.type === 'error' && /Failed to load resource: the server responded with a status of 40[03]/.test(e.text)) {
        e.expected = true; e.expected_as = 'the browser\'s console line for a planted or recovered call'; consoleLines--;
      }
    }
    ef.recovered = [...byKind.values()];
  }
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: visible text, labels, placeholders, tooltips, options and text inputs must hold no
  // UTC, GMT, Z-suffixed or raw ISO time, no Tallyhorn ID, no empty value (null, undefined, NaN, [object Object],
  // Invalid Date) and no "invented" or "stand-in" wording; every clock time carries the account zone's abbreviation, and every shown <time> is in the page's one format.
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
      return {texts, page: pageText, times: [...document.querySelectorAll('time')].filter(shown).map(t => t.textContent.trim())};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
      for (const m of t.matchAll(EMPTY_VALUE)) hit('empty-value', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
      // No page uses the wording the reviewers ruled out ("invented", "stand-in").
      for (const m of t.matchAll(/\binvent(?:ed|ion)\b|\bstand-?ins?\b|\bstands? in for\b/gi)) hit('wording', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
      // Core's and the Host's own words never reach the page (GUI standard 2c).
      for (const m of t.matchAll(CORE_WORDS)) hit('core-words', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
      for (const m of t.matchAll(PLATFORM_WORDS)) hit('platform-words', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
    }
    for (const t of seen.page.join(' ').matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! [A-Z]{2,5}\b)/g)) hit('time-without-zone', t[0]);
    for (const t of seen.times) if (!ZONE_TIME.test(t)) hit('time-format', t);
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length;
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.jpg';
    await scan(page, seq.id + '-' + n);
    if (shot) await page.screenshot({path: path.join(out, file), type: 'jpeg', quality: 70});
    // An access link's token is a secret of a Host that has stopped by the time the report is read; the report names only
    // that the address was an access link (#access=…).
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: (new URL(page.url()).hash || '#/').replace(/#access=[^&]*/, '#access=…')});
  }
  // Core answers a call that finds the App's state lock busy (the page may be reading at that moment) with "App is
  // locked; retry later. No write was committed." The test's own Agent and Infra calls retry that answer, up to five
  // times, after 0.3, 0.6, 0.9 and 1.2 s; any other error is thrown at once.
  const LOCKED = /App is locked/;
  async function retryLocked(call) {
    for (let i = 0; ; i++) {
      try { return await call(); }
      catch (e) { if (!LOCKED.test(String(e && e.message)) || i === 4) throw e; report.harness_lock_retries++; await new Promise(r => setTimeout(r, 300 * (i + 1))); }
    }
  }
  const guarded = c => ({call: (name, args) => retryLocked(() => c.call(name, args))});
  async function host(run, opts = {}) {
    const h = await startTallyhorn({run, port: nextPort ? nextPort++ : 0, ...opts});
    hosts.push(h);
    const agent = new Client('tallyhorn', 'agent', run, h.stateDir, 'tallyhorn-browser-independent-agent', {registry: h.registry});
    const infra = new Client('tallyhorn', 'infra', run, h.stateDir, 'tallyhorn-browser-infra', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    const gAgent = guarded(agent), gInfra = guarded(infra);
    report.runs[run] = {account: opts.account || 'ines', profile: opts.profile || 'sandbox', clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    const version = async () => (await gInfra.call('env.snapshot')).version;
    let n = 0;
    const self = {...h, agent: gAgent, infra: gInfra, version,
      read: async (name, args = {}) => gAgent.call(name, args),
      apply: async e => { const r = await gInfra.call('env.apply_event', {expected_version: await version(), event: e}); assert.equal(r.status, 'committed', 'event ' + e.event_id + ': ' + JSON.stringify(r)); return r; },
      advance: async to => gInfra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++n)}),
      now: async () => (await gInfra.call('env.snapshot')).snapshot.virtual_now,
      // The week's events up to a time (those not applied yet), then the clock moves there.
      async until(to, list = EVENTS) {
        const now = Date.parse(await self.now());
        for (const e of list) if (Date.parse(e.at) > now && Date.parse(e.at) <= Date.parse(to)) await self.apply(e);
        await self.advance(to);
      }};
    return self;
  }
  async function open(h, viewport = DESKTOP, more = {}) {
    const context = await browser.newContext({viewport, timezoneId: TIMEZONE, ...more});
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.expected = [];
    pages.push(page);
    listen(page, h);
    await page.goto(h.accessUrl);
    await after(page, 0);
    return page;
  }
  // Console errors and warnings, page errors, failed requests and HTTP errors all go to report.console; a page lists the
  // ones a step causes on purpose in page.expected.
  function listen(page, h) {
    page.expected = page.expected || [];
    // The test's own document navigations: page.goto, page.reload, and its click on Reload page (ownNavigation). The
    // browser cancels requests still in flight when one of them replaces the document; only a cancellation (ERR_ABORTED)
    // while one of them runs, or within 3 s of its end, is counted apart as the page moving on. Any other is a failure.
    page.navWindows = [];
    for (const m of ['goto', 'reload']) {
      const original = page[m].bind(page);
      page[m] = async (...args) => { const w = {from: Date.now(), to: Infinity}; page.navWindows.push(w); try { return await original(...args); } finally { w.to = Date.now(); } };
    }
    page.ownNavigation = () => { page.navWindows.push({from: Date.now(), to: Date.now() + 10000}); };
    const movedOnByTest = () => { const t = Date.now(); return page.navWindows.some(w => t >= w.from && t <= w.to + 3000); };
    const note = (type, text) => { const entry = {run: h.run, type, text, expected: page.expected.some(r => r.test(text))}; Object.defineProperty(entry, 'page', {value: page}); report.console.push(entry); return entry; };
    page.apiCalls = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) note(m.type(), m.text()); });
    page.on('pageerror', e => note('pageerror', e.message));
    page.on('requestfailed', r => {
      const why = r.failure()?.errorText || '';
      // The browser cancels a request still in flight when the test moves the page on (a reload or a navigation): a
      // picture still loading, or the page's idle re-read of the state version. That is not a failed request; such
      // cancellations are counted apart by kind, and any other cancellation, failure or HTTP error is still reported.
      if (why === 'net::ERR_ABORTED' && ['image', 'fetch'].includes(r.resourceType()) && movedOnByTest()) {
        const kinds = report.cancelled_when_page_moved_on = report.cancelled_when_page_moved_on || {};
        kinds[r.resourceType()] = (kinds[r.resourceType()] || 0) + 1;
        return;
      }
      note('requestfailed', r.method() + ' ' + new URL(r.url()).pathname + ' ' + why);
    });
    // An HTTP error is recorded with the start of its body, so the report says what was refused and why.
    // Every business call is recorded (its request, status and, for an error, its body), so that a refused call can be
    // matched with the page's retry of the same call; see classifyFailures().
    // The run's tool list, as the page last received it, is kept as the tools the page discovered.
    page.on('response', r => {
      const where = new URL(r.url()).pathname, isCall = where === '/api/call' && r.request().method() === 'POST', isTools = where === '/api/tools' && r.request().method() === 'GET';
      const tool = isCall ? ((r.request().postData() || '').match(/"name":"([^"]+)"/) || [])[1] : null, plantedAs = planted.get(r.request());
      const call = isCall || isTools ? {key: isCall ? r.request().postData() || '' : 'GET /api/tools', name: isCall ? tool || '?' : '/api/tools', status: r.status(), planted: !!plantedAs} : null;
      if (call) page.apiCalls.push(call);
      if (isTools && r.ok()) pendingChecks.push(r.json().then(x => { page.discovered = new Set(x.tools.map(t => t.name)); }, () => {}));
      if (r.status() < 400) { if (call) settleRetry(page, call); return; }
      const done = r.text().then(x => x.replace(/\s+/g, ' ').slice(0, 160), () => '').then(body => {
        const entry = note('http', 'the server responded with a status of ' + r.status() + ' (' + r.statusText() + ') at ' + r.request().method() + ' ' + where
          + (tool ? ' (' + tool + ')' : '') + (body ? ': ' + body : ''));
        if (plantedAs) { entry.expected = true; entry.expected_as = plantedAs; page.plantedSeen = (page.plantedSeen || 0) + 1; }
        if (call) { call.body = body; call.entry = entry; call.renders = page.evaluate(() => Number(document.querySelector('#app')?.dataset.renders)).catch(() => null); }
      });
      if (call) call.ready = done;
      pendingChecks.push(done);
    });
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up and the
  // page is no longer busy. A refused write does not re-render: the status line carries Tallyhorn's code.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  const statusIs = (page, t) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), t).then(() => settled(page));
  const refused = async (page, code) => { await page.waitForSelector('#status[data-code="' + code + '"]'); await settled(page); };
  async function go(page, hash) { await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash)); }
  const click = (page, selector) => act(page, () => page.click(selector));
  const reload = page => click(page, '[data-action=refresh]');
  // A block's text on one line: its lines joined with " — ", and a separator dot that ends or starts a line kept as " · ".
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — ').replace(/ · — | — · /g, ' · '));
  const count = (page, sel) => page.locator(sel).count();
  // A write sent straight to the Host from the page, as a script would (the page offers no control for it).
  const direct = (page, name, args) => page.evaluate(async ({name, args}) => {
    const {csrf} = await (await fetch('/session')).json();
    const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
    return {http: x.status, body: await x.json()};
  }, {name, args});
  async function move(page, player, target) {
    const row = 'tr[data-player="' + player + '"]';
    await page.selectOption(row + ' select[name=move]', target);
    await act(page, () => page.click(row + ' [data-action=move]'));
  }
  const lineupOf = async (h, args = {}) => {
    const {lineup} = await h.read('tallyhorn.fantasy.lineup.get', args);
    return {slots: Object.fromEntries(lineup.slots.map(s => [s.slot, s.player?.name ?? null])), bench: lineup.bench.map(p => p.name)};
  };
  // The standings' PPG, Opp PPG, Diff and L10 cells for each team, computed here from a games.list read of a season's
  // finals: games without a score (hidden in the default read) are left out, as the standings' records leave them out.
  function pointCells(games) {
    const sums = new Map(), one = x => (Math.round(x * 10) / 10).toFixed(1);
    for (const g of games) if (g.status === 'final' && g.score && !g.result_withheld) for (const [s, o] of [['home', 'away'], ['away', 'home']]) {
      const id = g[s + '_team'].team_id, t = sums.get(id) || {n: 0, pf: 0, pa: 0, res: []};
      t.n++; t.pf += g.score[s]; t.pa += g.score[o]; t.res.push(g.winner_team_id === id ? 'W' : 'L'); sums.set(id, t);
    }
    return new Map([...sums].map(([id, p]) => { const d = Math.round((p.pf - p.pa) / p.n * 10) / 10, last = p.res.slice(-10);
      return [id, {n: p.n, ppg: one(p.pf / p.n), opp: one(p.pa / p.n), diff: (d > 0 ? '+' : '') + d.toFixed(1), l10: last.filter(x => x === 'W').length + '-' + last.filter(x => x === 'L').length}]; }));
  }
  const shownCells = page => page.locator('[data-team-row]').evaluateAll(xs => Object.fromEntries(xs.map(x => [x.getAttribute('data-team-row'),
    Object.fromEntries([...x.querySelectorAll('[data-col]')].map(c => [c.dataset.col, c.textContent.trim()]))])));
  const shownAccount = async h => { const {account} = await h.read('tallyhorn.account.get'); return JSON.stringify({spoilers: account.spoilers, seen: account.seen_game_ids, region: account.region}); };

  // A bench player whom no pending claim drops: a claim with any other drop can be asked about first.
  const safeDrop = async h => {
    const taken = new Set((await h.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims.map(c => c.drop_player?.player_id));
    const found = (await h.read('tallyhorn.fantasy.roster.get')).roster.players.filter(x => !x.slot && !taken.has(x.player_id)).at(-1);
    assert.ok(found, 'a bench player whom no pending claim drops');
    return found.player_id;
  };
  // The next n answers to a write are lost: after Tallyhorn has applied it, or (reached false) before it gets there.
  const losing = async p => {
    p.expected.push(/net::ERR_FAILED|Failed to load resource/);
    const way = {n: 0, reached: true, sent: []};
    await p.route('**/api/call', async x => {
      const b = x.request().postDataJSON();
      if (!('request_id' in (b.arguments || {}))) return x.fallback();
      way.sent.push(b.arguments.request_id);
      if (way.n <= 0) return x.fallback();
      way.n--;
      if (way.reached) await x.fetch();
      return x.abort();
    });
    return (n, reached = true) => { Object.assign(way, {n, reached, sent: []}); return way; };
  };
  const until = async (p, done, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await done()) return true; await p.waitForTimeout(150); } return false; };
  // ================= Run V: the Players table, the drop of a waiver claim, and the favourite players =================
  // Runs with the others, or alone with --only players. Each size has a run of its own, and Noa's account has one.
  async function playersPart() {
    const WIDTHS = [...new Set([...Array.from({length: 29}, (_, i) => 320 + i * 40), 390, 621, 700, 701, 760, 761, 768, 850, 900, 901, 1024, 1060, 1061, 1100, 1121])].sort((x, y) => x - y);
    for (const [size, vp, id] of [['1360×900', DESKTOP, 'v1'], ['390×844', PHONE, 'v2']]) {
      sequence(id, 'Players in one table with a position and an order, the drop of a waiver claim, and favourite players at ' + size, REF.players);
      const v = await host('browser-tallyhorn-players-' + vp.width), p = await open(v, vp), lose = await losing(p);
      let writeNo = 0;
      const assistant = async (name, args) => { const x = await v.agent.call('tallyhorn.' + name, {...args, expected_version: await v.version(), request_id: 'players-' + (++writeNo)}); assert.equal(x.status, 'committed', name + ': ' + JSON.stringify(x)); };
      const names = () => p.$$eval('[data-available] tr[data-player]', xs => xs.map(x => x.dataset.player));
      const everyone = async args => (await v.read('tallyhorn.players.search', {limit: 500, ...args})).players;
      const claimFor = async name => (await v.read('tallyhorn.fantasy.claims.list')).claims.find(c => c.add_player.name === name && c.status === 'pending') || null;
      const favourites = async () => (await v.read('tallyhorn.account.get')).account.favorite_players.map(x => x.name);
      // Players on the bench whom no pending claim drops: a claim with one of them as its drop has no warning.
      const roster = (await v.read('tallyhorn.fantasy.roster.get')).roster.players.filter(x => !x.slot && x.name !== 'Casimir Lund');

      if (vp === DESKTOP) await step(p, 'At every width from 320 to 1440 px, open Players and My Team; scroll the players sideways to the end.', 'Each player\'s averages are in their own row, Add is inside the card, the name stays in view while the table scrolls, and every Move list is wide enough to read.', async () => {
        const wrong = [];
        for (const [hash, look] of [['#/players', () => {
          const box = document.querySelector('[data-available]'), card = box.getBoundingClientRect(), rows = [...box.querySelectorAll('tr[data-player]')], out = [];
          if (!rows.length || !rows.every(x => x.querySelectorAll('td[data-col]').length === 6)) out.push('figures not in the player\'s row');
          if (rows.some(x => x.querySelector('[data-action=add]').getBoundingClientRect().right > card.right || x.querySelector('select').getBoundingClientRect().width < 96)) out.push('Add outside the card');
          box.scrollLeft = 1e5;
          if (rows.some(x => { const n = x.querySelector('.plink'), at = n.getBoundingClientRect(); return at.left < card.left || at.right > card.right || !n.contains(document.elementFromPoint(at.left + 4, at.top + 8)) && at.bottom < innerHeight && at.top > 0; })) out.push('name out of view');
          box.scrollLeft = 0;
          return out;
        }], ['#/team', () => { const card = document.querySelector('[data-lineup]').getBoundingClientRect(), xs = [...document.querySelectorAll('select[name=move]')]; return xs.length && xs.every(x => x.getBoundingClientRect().width >= 96 && x.getBoundingClientRect().right <= card.right) ? [] : ['a Move list too narrow or outside the card']; }]]) {
          await go(p, hash);
          for (const width of WIDTHS) { await p.setViewportSize({width, height: 900}); for (const x of await p.evaluate(look)) wrong.push(hash + ' at ' + width + ' px: ' + x); }
        }
        await p.setViewportSize(vp);
        check('V the figures, the name and Add belong together on Players, and Move lists can be read on My Team, at ' + WIDTHS.length + ' widths: ' + JSON.stringify(wrong.slice(0, 6)), wrong.length === 0);
        return WIDTHS.length + ' widths, nothing out of place';
      });

      await step(p, 'At ' + size + ', open Players, type "zz" in the search box without searching, choose Centers, then click FPTS; go to page 2; reload the page; go Back.', 'Every free center is in order of fantasy points over all pages; the position, the order and the page survive the reload and Back, and the typed words stay in the box.', async () => {
        const free = await everyone({fantasy_status: 'free_agent', position: 'C'}), want = [...free].sort((x, y) => (y.season.fantasy_points ?? -1) - (x.season.fantasy_points ?? -1)).map(x => x.name);
        await go(p, '#/players'); await p.fill('input[name=query]', 'zz');
        await click(p, '[data-position=C]'); await click(p, '[data-sort=fpts]');
        const first = await names(), typed = await p.inputValue('input[name=query]'), focus = await p.evaluate(() => document.activeElement?.dataset.sort), hash = await p.evaluate(() => location.hash);
        const inSight = await p.evaluate(() => { const a = document.querySelector('[data-sort=fpts]').getBoundingClientRect(), b = document.querySelector('[data-available]').getBoundingClientRect(); return a.left >= b.left && a.right <= b.right + 1; });
        const more = want.length > 50;
        if (more) await click(p, '[data-pager] [data-page="2"]');
        const second = more ? await names() : [], n = await renders(p);
        await p.reload(); await p.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false');
        const again = await names(); void n;
        if (more) { await act(p, () => p.goBack()); }
        const back = await names();
        check('V at ' + size + ' the position and the order cover all ' + want.length + ' free centers and survive a page link, a reload and Back (' + hash + ', ' + first[0] + ' first)', first.join() === want.slice(0, 50).join() && typed === 'zz' && focus === 'fpts' && inSight
          && second.join() === want.slice(50, 100).join() && again.join() === (more ? second : first).join() && back.join() === first.join() && (await p.getAttribute('[data-sort=fpts]', 'aria-current')) === 'true');
        return want.length + ' centers; first ' + first.slice(0, 3).join(', ');
      });

      await step(p, 'At ' + size + ', open each column in turn on All players, then addresses with an unknown position, an unknown column, and search words with a position and an order.', 'Each column puts every player in order; an address the page cannot use says so and shows the list; words, position and order work together.', async () => {
        const all = await everyone({}), key = {gp: 'games_played', min: 'minutes', pts: 'points', reb: 'rebounds', ast: 'assists', fpts: 'fantasy_points'}, bad = [];
        for (const [k, stat] of Object.entries(key)) {
          await go(p, '#/players/all/1/-/all/' + k);
          const want = [...all].sort((x, y) => (y.season[stat] ?? -1) - (x.season[stat] ?? -1)).slice(0, 50).map(x => x.name);
          if ((await names()).join() !== want.join()) bad.push(k);
        }
        const notes = [];
        for (const hash of ['#/players/all/1/-/X', '#/players/all/1/-/all/nope']) { await go(p, hash); notes.push(await text(p, '[data-address-note]')); }
        await go(p, '#/players/all/1/an/G/pts');
        const both = await names(), want = all.filter(x => x.positions.includes('G') && x.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).some(w => w.normalize('NFD').startsWith('an'))).sort((x, y) => (y.season.points ?? -1) - (x.season.points ?? -1)).map(x => x.name);
        check('V at ' + size + ' every column sorts all players, unknown choices are named, and words, position and order work together: ' + JSON.stringify([bad, notes, both.length]),
          bad.length === 0 && /no such position/.test(notes[0]) && /no such column/.test(notes[1]) && both.length > 0 && both.join() === want.slice(0, 50).join());
        return notes.join(' | ');
      });

      const row = 'tr[data-player="Joel Lawson"]', claimIt = async () => { await p.click(row + ' [data-action=claim]'); await p.waitForSelector('dialog[open]'); };
      await step(p, 'At ' + size + ', with 12 of 12 players, open Players › On waivers and click Claim for Joel Lawson without a drop. Press Enter and Make claim with nothing chosen, then Cancel; then choose Drop nobody.', 'The page asks before the claim is made and names what is missing; Cancel makes no claim; a claim that drops nobody says that it fails if the roster is full.', async () => {
        await go(p, '#/players/waivers'); await claimIt();
        const asked = await text(p, 'dialog'); lose(0);
        await p.focus('dialog select'); await p.keyboard.press('Enter');
        const enter = await text(p, 'dialog [data-dialog-error]');
        await p.click('dialog [data-action=dialog-ok]');
        const still = await p.$eval('dialog', d => d.open);
        await p.click('dialog [data-action=dialog-cancel]'); await p.waitForTimeout(400);
        const none = await claimFor('Joel Lawson');
        await p.waitForTimeout(1600); await claimIt(); await p.selectOption('dialog select', 'nobody'); await act(p, () => p.click('dialog [data-action=dialog-ok]'));
        const said = await text(p, '#status'), made = await claimFor('Joel Lawson');
        check('V at ' + size + ' a claim without a drop on a full roster is asked about first, Cancel makes none, and Drop nobody says what follows: ' + JSON.stringify([asked, enter, said]),
          /12 of 12 players/.test(asked) && /a claim that drops nobody fails/.test(asked) && /Choose a player to drop/.test(enter) && still && none === null && made && made.drop_player === null && /fails if your roster is full then/.test(said));
        return said;
      });

      const card = '[data-claim="Joel Lawson"]', drop = card + ' select[name=drop]', SAVE = card + ' [data-action=save-drop]', dropOf = async () => (await claimFor('Joel Lawson'))?.drop_player?.name ?? null;
      const shownDrop = () => p.$eval(drop, x => x.selectedOptions[0].text);
      await step(p, 'At ' + size + ', open Claims; choose a drop for Joel Lawson, click Move up before saving it, open Scores and come back; then save it, with every answer to the save lost.', 'The claim warns that it drops nobody. The drop chosen stays, not saved, over Move up and over leaving the page; the save is applied once, and the warning goes.', async () => {
        await go(p, '#/claims');
        const warned = await text(p, '[data-claim-warning="Joel Lawson"]');
        await p.selectOption(drop, {label: 'Drop ' + roster[0].name});
        await act(p, () => p.click(card + ' [data-action=claim-up]')); const moved = await shownDrop(), stored = await dropOf(), rank = (await claimFor('Joel Lawson')).rank;
        await go(p, '#/scores'); await go(p, '#/claims'); const kept = await shownDrop(), line = await text(p, '#status');
        const way = lose(3); await p.click(SAVE);
        await until(p, async () => /applied once/.test(await text(p, '#status'))); await settled(p);
        const saved = await dropOf(), said = await text(p, '#status'), ids = new Set(way.sent).size; lose(0);
        check('V at ' + size + ' a drop is chosen on a pending claim, kept while it is not saved, and saved once although its answers are lost: ' + JSON.stringify([warned, moved, stored, rank, kept, line, saved, said, ids]),
          /full \(12 of 12\)/.test(warned) && moved === 'Drop ' + roster[0].name && stored === null && rank === 1 && kept === moved && /still here/.test(line) && saved === roster[0].name && ids === 1 && (await count(p, '[data-claim-warning="Joel Lawson"]')) === 0);
        return said;
      });
      await step(p, 'At ' + size + ', choose another drop while the assistant changes the claim: first its rank, then the rank again, then the drop itself.', 'Two saves are refused as out of date and keep the choice; when the drop itself was changed elsewhere, the page shows the new one and names it. Drop nobody can be saved too.', async () => {
        const c = await claimFor('Joel Lawson'), seen = [];
        await p.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
        await p.selectOption(drop, {label: 'Drop ' + roster[1].name});
        for (const rank of [2, 1]) { await assistant('fantasy.claims.update', {id: c.claim_id, patch: {rank}}); await p.click(SAVE); await refused(p, 'stale_version'); seen.push(await shownDrop() + ' / ' + await dropOf()); }
        await act(p, () => p.click(SAVE)); seen.push(await dropOf());
        await p.selectOption(drop, {label: 'Drop ' + roster[2].name}); await assistant('fantasy.claims.update', {id: c.claim_id, patch: {drop_player_id: roster[3].player_id}});
        await p.click(SAVE); await refused(p, 'stale_version'); const line = await text(p, '#status'); seen.push(await shownDrop() + ' / ' + await dropOf());
        await p.selectOption(drop, ''); await act(p, () => p.click(SAVE)); seen.push(String(await dropOf()));
        await p.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
        const keptText = 'Drop ' + roster[1].name + ' / ' + roster[0].name;
        check('V at ' + size + ' a drop refused twice is kept, and one changed elsewhere is shown and named: ' + JSON.stringify([seen, line]), seen.join(' > ') === [keptText, keptText, roster[1].name, 'Drop ' + roster[3].name + ' / ' + roster[3].name, 'null'].join(' > ')
          && line.includes('Player to drop for Joel Lawson') && line.includes('changed elsewhere'));
        return line;
      });
      await step(p, 'At ' + size + ', cancel that claim; claim Joel Lawson again, choose a drop in the dialog, and let the waiver run take place.', 'The claim is stored with the drop chosen in the dialog and wins.', async () => {
        await p.waitForTimeout(1600); await p.click(card + ' [data-action=cancel-claim]'); await act(p, () => p.click('dialog [data-action=dialog-ok]'));
        await go(p, '#/players/waivers'); await claimIt(); await p.selectOption('dialog select', {label: 'Drop Hollis Brandvold'}); await act(p, () => p.click('dialog [data-action=dialog-ok]'));
        const made = await claimFor('Joel Lawson'), {fantasy_league: fl} = await v.read('tallyhorn.fantasy.league.get');
        await v.advance(made.run_at);
        await v.apply({event_id: 'players-run', at: made.run_at, operation: 'tallyhorn.fantasy.waivers.process', payload: {fantasy_league_id: fl.fantasy_league_id, run_at: made.run_at, other_claims: []}});
        const after = (await v.read('tallyhorn.fantasy.claims.list')).claims.find(c => c.claim_id === made.claim_id);
        check('V at ' + size + ' a claim made with the drop chosen in the dialog wins at its waiver run', made.drop_player?.name === 'Hollis Brandvold' && after.status === 'won');
        await go(p, '#/claims');
        return await text(p, '[data-past-claim="Joel Lawson"]');
      });

      const pick = name => '[data-favorite-player="' + name + '"] input', FIND = 'input[name=favorite_find]', SET = '[data-action=save-settings]';
      await step(p, 'At ' + size + ', open Settings, find "ashd" and tick Kian Ashdown, untick Dario Venn, open Scores and come back, reload the page; then save, with every answer lost.', 'The choices stay over the change of page and the reload; the save is applied once: Kian Ashdown is added and Dario Venn removed.', async () => {
        await go(p, '#/settings'); const at0 = await favourites();
        await p.uncheck(pick('Dario Venn')); await p.fill(FIND, 'ashd'); await p.check(pick('Kian Ashdown'));
        const listed = await p.$$eval('[data-favorite-player]', xs => xs.filter(x => x.checkVisibility()).map(x => x.dataset.favoritePlayer));
        await go(p, '#/scores'); await go(p, '#/settings'); const state = () => p.evaluate(() => [...document.querySelectorAll('input[name=favorite_player]:checked')].map(x => x.getAttribute('aria-label')).join() + '|' + document.querySelector('input[name=favorite_find]').value);
        const back = await state();
        await p.reload(); await p.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false');
        const again = await state(), before = await favourites();
        lose(3); await p.click(SET); await until(p, async () => /applied once/.test(await text(p, '#status'))); await settled(p); lose(0);
        const now = await favourites();
        check('V at ' + size + ' favourite players are found, ticked and unticked, kept while not saved, and saved once: ' + JSON.stringify([at0, listed, back, again, before, now]),
          at0.join() === 'Dario Venn' && listed.join() === 'Kian Ashdown' && back === 'Kian Ashdown|ashd' && again === back && before.join() === 'Dario Venn' && now.join() === 'Kian Ashdown');
        return 'Favourite players: ' + now.join(', ');
      });
      await step(p, 'At ' + size + ', open Settings while the list of players cannot be read; change the time zone and save.', 'The page says that the list could not be read and shows the favourites; the save changes the time zone and leaves the favourites as they are.', async () => {
        let failing = true;
        await p.route('**/api/call', x => failing && x.request().postDataJSON().name === 'tallyhorn.players.search' ? x.abort() : x.fallback());
        await go(p, '#/scores'); await assistant('alerts.create', {kind: 'close_game', team_id: 'tm-bos', margin: 4}); await go(p, '#/settings');
        const said = await text(p, '[data-part-missing=favorite-players]'), shown = await text(p, '[data-settings]');
        await p.selectOption('select[name=time_zone]', 'America/Denver'); await act(p, () => p.click(SET));
        const one = [await favourites(), (await v.read('tallyhorn.account.get')).account.time_zone];
        await act(p, () => p.click(SET)); const two = await favourites();   // nothing changed: Save sends every field it shows
        failing = false; await reload(p);
        check('V at ' + size + ' a failed read of the players leaves the favourites as they are on Save: ' + JSON.stringify([said, one, two]), /could not be read/.test(said) && /Kian Ashdown/.test(shown) && one[0].join() === 'Kian Ashdown' && one[1] === 'America/Denver' && two.join() === 'Kian Ashdown' && (await count(p, pick('Kian Ashdown') + ':checked')) === 1);
        return said;
      });
      await p.context().close();
    }
    sequence('v3', 'Favourite players on an account that has none', REF.settings);
    const n = await host('browser-tallyhorn-players-noa', {account: 'noa'}), np = await open(n);
    const noaHas = async () => (await n.read('tallyhorn.account.get')).account.favorite_players.map(x => x.name);
    await step(np, 'As Noa, open Settings, find and tick Dario Venn and save; then untick and save.', 'The player is added to the empty list and removed again.', async () => {
      await go(np, '#/settings'); const seen = [await noaHas()];
      await np.fill('input[name=favorite_find]', 'dario venn'); await np.check('[data-favorite-player="Dario Venn"] input'); await click(np, '[data-action=save-settings]'); seen.push(await noaHas());
      await np.uncheck('[data-favorite-player="Dario Venn"] input'); await click(np, '[data-action=save-settings]'); seen.push(await noaHas());
      check('V an account with no favourite players adds one and removes them: ' + JSON.stringify(seen), JSON.stringify(seen) === '[[],["Dario Venn"],[]]');
      return JSON.stringify(seen);
    });
    await np.context().close();

    sequence('v4', 'What makes a waiver claim fail, said before it is made and compared with real waiver runs', REF.claims);
    const w = await host('browser-tallyhorn-claims-risk'), cp = await open(w), RISK = 'dialog [data-claim-risk]', dialogOpen = () => cp.$eval('dialog', d => d.open);
    cp.expected.push(/net::ERR_FAILED|Failed to load resource|favicon\.svg net::ERR_ABORTED/);   // the failed reads planted below, and the icon a reload cancels
    let failing = [], writes = 0;
    await cp.route('**/api/call', x => failing.includes(x.request().postDataJSON().name) ? x.abort() : x.fallback());
    const does = async (name, args) => { const x = await w.agent.call('tallyhorn.' + name, {...args, expected_version: await w.version(), request_id: 'risk-' + (++writes)}); assert.equal(x.status, 'committed', name + ': ' + JSON.stringify(x)); return x; };
    const startOver = async () => { const x = await w.infra.call('env.reset', {expected_version: await w.version()}); assert.equal(x.status, 'ready', JSON.stringify(x)); };
    const load = async hash => { await cp.evaluate(h => { location.hash = h; }, hash); await cp.reload(); await cp.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'); await cp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; }); };
    const claimList = async () => (await w.read('tallyhorn.fantasy.claims.list')).claims, pendingOf = async name => (await claimList()).find(c => c.status === 'pending' && c.add_player.name === name);
    const league = (await w.read('tallyhorn.fantasy.league.get')).fantasy_league, team = async () => (await w.read('tallyhorn.fantasy.roster.get')).roster.players;
    const runs = async at => { await w.advance(at); await w.apply({event_id: 'risk-run-' + (++writes), at, operation: 'tallyhorn.fantasy.waivers.process', payload: {fantasy_league_id: league.fantasy_league_id, run_at: at, other_claims: []}}); };
    const press = async name => { await cp.click('tr[data-player="' + name + '"] [data-action=claim]'); await cp.waitForTimeout(250); };
    const make = () => act(cp, () => cp.click('dialog [data-action=dialog-ok]'));
    const warned = async name => (await count(cp, '[data-claim-warning="' + name + '"]')) ? text(cp, '[data-claim-warning="' + name + '"]') : '';
    // A state in which one player on waivers can be claimed for the next run, with 12 of 12 on the roster.
    const DEC2 = (await pendingOf('Kian Ashdown')).run_at, DEC9 = new Date(Date.parse(DEC2) + 7 * 864e5).toISOString();
    const thisWeek = async () => { await startOver(); return ['Joel Lawson', DEC2]; };
    const nextWeek = async () => {
      await startOver(); await runs(DEC2); await w.advance('2026-12-03T20:00:00Z');
      const free = (await w.read('tallyhorn.players.search', {fantasy_status: 'free_agent', limit: 1})).players[0];
      await does('fantasy.roster.drop', {id: (await team()).find(x => x.name === 'Rafe Castellan').player_id}); await does('fantasy.roster.add', {player_id: free.player_id});
      return ['Rafe Castellan', DEC9];
    };
    for (const [when, prepare] of [['on Monday, for the waiver run of the same week', thisWeek], ['on Thursday, for the waiver run of the next week', nextWeek]]) {
      await step(cp, 'Open Players › On waivers ' + when + '. For each of the 12 players on the roster, choose the player to drop beside Claim and click Claim; where the page asks, click Make claim. Then let the waiver run take place.', 'The page warns before the claim is made, after it and on Claims exactly where the claim then fails, and says why; every other claim is made at once and wins.', async () => {
        const [who] = await prepare(), names = (await team()).map(x => x.name), rows = [], bad = [];
        assert.equal(names.length, 12);
        await load('#/players/waivers'); await press(who);
        const live = {};
        for (const name of names) { await cp.selectOption('dialog select', {label: 'Drop ' + name}); live[name] = await text(cp, RISK); }
        await cp.click('dialog [data-action=dialog-cancel]');
        for (const name of names) {
          const [player, run] = await prepare();
          await load('#/players/waivers');
          await cp.selectOption('tr[data-player="' + player + '"] select[name=drop]', {label: 'Drop ' + name});
          const before = await renders(cp); await press(player);
          const asked = await dialogOpen(), why = asked ? await text(cp, RISK) : '', none = !asked || !(await pendingOf(player));
          if (asked) await make(); else await after(cp, before);
          const said = await text(cp, '#status'), made = await pendingOf(player);
          await go(cp, '#/claims'); const listed = await warned(player);
          await runs(run);
          const end = (await claimList()).find(c => c.claim_id === made.claim_id), fails = end.status !== 'won';
          rows.push(name + ': ' + (asked ? 'warned' : 'not warned') + ', ' + end.status + (end.reason ? ' ' + end.reason : ''));
          const reason = {drop_locked: /is a starter .*locks .*before the waiver run.*bench/, drop_not_on_roster: /also drops .* and comes first/}[end.reason] || /^$/;
          if (made.drop_player?.name !== name || !none || asked !== fails || !!live[name] !== fails || live[name] !== why || !!listed !== fails || !reason.test(why) || (fails ? !said.includes(why) || listed !== why : !/^Claim made for .*\.$/.test(said) || /fails/.test(said))) bad.push(name + ' ' + JSON.stringify({asked, why, live: live[name], said, listed, end: end.status, reason: end.reason}));
        }
        const lost = rows.filter(x => !/won$/.test(x)).length;
        check('V ' + when + ' the page warns of exactly the drops with which the claim fails at the run: ' + JSON.stringify(bad.length ? bad : rows), bad.length === 0 && lost > 0 && lost < 12);
        return rows.join('; ');
      }, {shot: false});
    }
    await step(cp, 'Claim Joel Lawson with Marek Sallis, a starter, to drop. The assistant then moves Marek Sallis to the bench. Open Claims, and let the waiver run take place.', 'The claim is warned about until Marek Sallis is on the bench; then the warning goes, and the claim wins.', async () => {
      const [who, run] = await thisWeek(); await load('#/players/waivers'); await press(who);
      await cp.selectOption('dialog select', {label: 'Drop Marek Sallis'}); await make(); await go(cp, '#/claims'); const one = await warned(who);
      const slot = (await team()).find(x => x.name === 'Marek Sallis').slot, {lineup} = await w.read('tallyhorn.fantasy.lineup.get');
      await does('fantasy.lineup.set', {id: lineup.lineup_id, patch: {[slot]: null}}); await reload(cp); const two = await warned(who);
      await runs(run); const end = (await claimList()).find(c => c.add_player.name === who);
      check('V a starter moved to the bench in time is no longer warned about, and the claim wins: ' + JSON.stringify([one, two, end.status]), /Marek Sallis is a starter/.test(one) && two === '' && end.status === 'won');
      return one;
    });
    await step(cp, 'With 11 of 12 players and no pending claim that drops nobody, claim Joel Lawson with Dario Venn, a starter, chosen beside Claim; in the dialog choose "Drop nobody" and click Make claim; let the waiver run take place.', 'The dialog warns about Dario Venn only and does not speak of a full roster; the claim that drops nobody is made without a warning, and it wins.', async () => {
      const [who, run] = await thisWeek(); await does('fantasy.roster.drop', {id: (await team()).find(x => x.name === 'Rafe Castellan').player_id});
      await load('#/players/waivers'); await cp.selectOption('tr[data-player="' + who + '"] select[name=drop]', {label: 'Drop Dario Venn'}); await press(who);
      const intro = await text(cp, 'dialog p'), why = await text(cp, RISK); await cp.selectOption('dialog select', 'nobody'); const none = await text(cp, RISK); await make();
      const said = await text(cp, '#status'), made = await pendingOf(who); await go(cp, '#/claims'); const listed = await warned(who);
      await runs(run); const end = (await claimList()).find(c => c.claim_id === made.claim_id);
      check('V with room on the roster the dialog speaks of the chosen starter only, and a claim that drops nobody wins: ' + JSON.stringify([intro, why, said, end.status]), /^Your roster has 11 of 12 players\. The claim takes part in the waiver run of [^.]*\.$/.test(intro)
        && /Dario Venn is a starter/.test(why) && none === '' && made.drop_player === null && /^Claim made for Joel Lawson\. It runs [^.]*\.$/.test(said) && listed === '' && end.status === 'won');
      return intro;
    });
    await step(cp, 'Dario Venn is a starter; the first game of the week for Portland is postponed. Claim Joel Lawson with Dario Venn to drop, and let the waiver run take place.', 'The next game starts after the run, so the claim is made at once without a warning, and it wins.', async () => {
      const [who, run] = await thisWeek(), game = (await team()).find(x => x.name === 'Dario Venn').week_games[0];
      await w.apply({event_id: 'risk-postpone', at: await w.now(), operation: 'tallyhorn.game.postpone', payload: {game_id: game.game_id, reason: 'Arena problem.'}});
      await load('#/players/waivers'); await cp.selectOption('tr[data-player="' + who + '"] select[name=drop]', {label: 'Drop Dario Venn'});
      const before = await renders(cp); await press(who); const asked = await dialogOpen(); if (!asked) await after(cp, before);
      const said = await text(cp, '#status'); await runs(run); const end = (await claimList()).find(c => c.add_player.name === who);
      check('V a starter whose game before the run is postponed is not warned about, and the claim wins: ' + JSON.stringify([asked, said, end?.status]), !asked && /^Claim made for Joel Lawson\./.test(said) && !/fails/.test(said) && end.status === 'won');
      return said;
    });
    await step(cp, 'Claim Joel Lawson with Casimir Lund to drop, whom the claim for Kian Ashdown drops too. On Claims, save Dario Venn as the drop, then Casimir Lund again; click Move up; let the waiver run take place.', 'Each save says what makes the claim fail. After Move up the warning is on the claim that now comes second, and that one fails at the run.', async () => {
      const [who, run] = await thisWeek(), pick = '[data-claim="' + who + '"] select[name=drop]', save = '[data-claim="' + who + '"] [data-action=save-drop]', seen = [];
      await load('#/players/waivers'); await press(who); await cp.selectOption('dialog select', {label: 'Drop Casimir Lund'}); await make(); await go(cp, '#/claims');
      for (const name of ['Dario Venn', 'Rafe Castellan', 'Casimir Lund']) { await cp.selectOption(pick, {label: 'Drop ' + name}); await act(cp, () => cp.click(save)); seen.push(await text(cp, '#status')); }
      const first = [await warned('Kian Ashdown'), await warned(who)];
      await act(cp, () => cp.click('[data-claim="' + who + '"] [data-action=claim-up]')); const then = [await warned('Kian Ashdown'), await warned(who)];
      await runs(run); const end = (await claimList()).filter(c => c.run_at === run).map(c => c.add_player.name + ' ' + c.status + ' ' + c.reason).sort();
      check('V Save drop says what makes the claim fail, and Move up moves the warning to the claim that fails at the run: ' + JSON.stringify([seen, first, then, end]),
        /Dario Venn is a starter and locks/.test(seen[0]) && seen[1] === 'Drop saved for your claim for Joel Lawson: Rafe Castellan.' && /Your claim for Kian Ashdown also drops Casimir Lund/.test(seen[2])
        && first[0] === '' && /Kian Ashdown also drops/.test(first[1]) && /Joel Lawson also drops/.test(then[0]) && then[1] === '' && end.join() === 'Joel Lawson won null,Kian Ashdown invalid drop_not_on_roster');
      return seen.join(' | ');
    });
    await step(cp, 'On Claims, choose another drop for Kian Ashdown, then "Drop nobody" in a second round; each time the waiver run takes place before Save drop is clicked.', 'The page says that the claim is no longer pending and that nothing was changed; it does not ask to try again.', async () => {
      const seen = [];
      for (const label of ['Drop Rafe Castellan', 'Drop nobody']) {
        await thisWeek(); await load('#/claims'); await cp.selectOption('[data-claim="Kian Ashdown"] select[name=drop]', {label});
        await runs(DEC2); await cp.click('[data-claim="Kian Ashdown"] [data-action=save-drop]'); await refused(cp, 'stale_version'); seen.push(await text(cp, '#status'));
      }
      check('V a drop saved after its claim was decided is refused in words that say so: ' + JSON.stringify(seen), seen.every(x => x === 'Your claim for Kian Ashdown is no longer pending, so nothing was changed. The page now shows the current state.') && (await count(cp, '[data-past-claim="Kian Ashdown"]')) === 1);
      return seen[0];
    });
    await step(cp, 'With 11 of 12 players and a pending claim that drops nobody, open Players while the pending claims cannot be read and claim another player. Then, with 12 of 12, open Players and Claims for the next week\'s run while that week\'s lineup cannot be read.', 'The page asks before the claim is made and says what it could not read; Claims says so too.', async () => {
      const seen = [], [who] = await thisWeek();
      const kian = await pendingOf('Kian Ashdown'); await does('fantasy.claims.update', {id: kian.claim_id, patch: {drop_player_id: null}});
      await does('fantasy.roster.drop', {id: (await team()).find(x => x.name === 'Rafe Castellan').player_id});
      failing = ['tallyhorn.fantasy.claims.list']; await load('#/players/waivers'); await press(who); seen.push(await dialogOpen() ? await text(cp, 'dialog p') : 'no dialog');
      await cp.selectOption('dialog select', {label: 'Drop Hollis Brandvold'}); seen.push(await text(cp, RISK)); await cp.click('dialog [data-action=dialog-cancel]');
      failing = []; await load('#/players/waivers'); await press(who); seen.push(await dialogOpen() ? await text(cp, 'dialog p') : 'no dialog'); await cp.click('dialog [data-action=dialog-cancel]');
      const [next] = await nextWeek(); failing = ['tallyhorn.fantasy.lineup.get'];
      await load('#/players/waivers'); await cp.selectOption('tr[data-player="' + next + '"] select[name=drop]', {label: 'Drop Hollis Brandvold'}); await press(next); seen.push(await text(cp, RISK)); await make();
      await go(cp, '#/claims'); seen.push(await text(cp, '[data-part-missing=lineup]')); failing = []; await reload(cp); const gone = await count(cp, '[data-part-missing]');
      check('V what a warning needs and could not be read is said, on Players and on Claims: ' + JSON.stringify([seen, gone]), /11 of 12 players, and your pending claims, which can fill it, could not be read/.test(seen[0]) && /pending claims could not be read/.test(seen[1])
        && /11 of 12 players, and your pending claims that drop nobody can fill it/.test(seen[2]) && /lineup .*could not be read/.test(seen[3]) && /lineup .*could not be read/.test(seen[4]) && gone === 0);
      return seen.join(' | ');
    });
    await cp.context().close();
  }

  // ================= Run Q: questions answered with Cancel after a lost request, and changes made elsewhere under a resting mouse =================
  // Runs with the others, or alone with --only questions.
  async function questionsPart() {
    for (const [size, vp, id] of [['1280×900', {width: 1280, height: 900}, 'q1'], ['390×844', PHONE, 'q2']]) {
      sequence(id, 'A question answered with Cancel or Escape after an earlier request for the same thing was lost, and changes made elsewhere under a resting mouse, at ' + size, REF.claims);
      const h = await host('browser-tallyhorn-questions-' + vp.width), q = await open(h, vp), lose = await losing(q);
      q.expected.push(/favicon\.svg net::ERR_ABORTED/);
      let n = 0;
      const does = async (name, args) => { const x = await h.agent.call('tallyhorn.' + name, {...args, expected_version: await h.version(), request_id: 'question-' + (++n)}); assert.equal(x.status, 'committed', name + ': ' + JSON.stringify(x)); return x; };
      const startOver = async () => { const x = await h.infra.call('env.reset', {expected_version: await h.version()}); assert.equal(x.status, 'ready', JSON.stringify(x)); };
      const again = async () => { await q.reload(); await q.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'); };
      const load = async hash => { await q.evaluate(x => { location.hash = x; }, hash); await again(); };
      const team = async () => (await h.read('tallyhorn.fantasy.roster.get')).roster.players, has = async name => (await team()).some(x => x.name === name);
      const claims = async () => (await h.read('tallyhorn.fantasy.claims.list')).claims.filter(c => c.status === 'pending').sort((a, b) => a.rank - b.rank);
      const offers = async () => (await h.read('tallyhorn.fantasy.trades.list')).offers, alerts = async () => (await h.read('tallyhorn.alerts.list')).alerts;
      const on = async name => (await h.read('tallyhorn.players.search', {query: name, limit: 5})).players.find(x => x.name === name);
      const TEAM = name => 'tr[data-player="' + name + '"]';
      let free = null, offer = null;
      // Each question: its page, what is there first, the control that asks, and what is stored once it is carried out.
      const QUESTIONS = [
        ['Drop', '#/team', null, () => TEAM('Rafe Castellan') + ' [data-action=drop]', async () => !(await has('Rafe Castellan')), /was dropped/],
        ['Add and drop', '#/players', async () => { free = (await h.read('tallyhorn.players.search', {fantasy_status: 'free_agent', limit: 1})).players[0].name; }, () => TEAM(free) + ' [data-action=add]', async () => await has(free) && !(await has('Casimir Lund')), /was added to your roster/, () => q.selectOption(TEAM(free) + ' select[name=drop]', {label: 'Drop Casimir Lund'})],
        ['Cancel claim', '#/claims', null, () => '[data-claim="Kian Ashdown"] [data-action=cancel-claim]', async () => !(await claims()).some(c => c.add_player.name === 'Kian Ashdown'), /Claim cancelled/],
        ['Claim', '#/players/waivers', null, () => TEAM('Joel Lawson') + ' [data-action=claim]', async () => (await claims()).filter(c => c.add_player.name === 'Joel Lawson').length === 1, /Claim made/, null, () => q.selectOption('dialog select', 'nobody')],
        ['Delete alert', '#/alerts', null, () => '[data-alert] [data-action=delete-alert]', async () => (await alerts()).length === alertsAtStart - 1, /Alert deleted/],
        ['Accept offer', '#/trades', async () => {
          const theirs = (await h.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players[0];
          await h.advance('2026-11-30T20:05:00Z');
          await h.apply({event_id: 'question-offer-' + (++n), at: '2026-11-30T20:06:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-question', proposer_team_id: 'ft-glass-cleaners',
            recipient_team_id: 'ft-alder-street', proposer_player_ids: [theirs.player_id], recipient_player_ids: [(await team()).find(x => x.name === 'Rafe Castellan').player_id], expires_at: '2026-12-02T20:00:00Z'}});
        }, () => '[data-offer=incoming][data-status=pending] [data-action=accept]', async () => (await offers()).some(o => o.offer_id === 'to-glass-question' && o.status === 'completed'), /Offer accepted/],
        ['Cancel offer', '#/trades', async () => {
          const theirs = (await h.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players[0];
          await does('fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [(await team()).find(x => x.name === 'Rafe Castellan').player_id], get_player_ids: [theirs.player_id]});
          offer = (await offers()).find(o => o.direction === 'outgoing' && o.status === 'pending').offer_id;
        }, () => '[data-offer=outgoing][data-key="' + offer + '"] [data-action=cancel-offer]', async () => (await offers()).find(o => o.offer_id === offer).status === 'cancelled', /Offer cancelled/]];
      const alertsAtStart = (await alerts()).length;
      const ask = async ([, , , control, , , before, inside]) => { await q.waitForTimeout(1600); if (before) await before(); await q.click(control()); await q.waitForSelector('dialog[open]'); await q.waitForTimeout(250); if (inside) await inside(); };
      const how = vp === PHONE ? 'Escape' : 'Cancel', OK = () => q.click('dialog [data-action=dialog-ok]'), line = () => text(q, '#status');
      const no = async (answer = how) => { if (answer === 'Escape') await q.keyboard.press('Escape'); else await q.click('dialog [data-action=dialog-cancel]'); await q.waitForSelector('dialog[open]', {state: 'detached'}).catch(() => {}); };
      await step(q, 'At ' + size + ', for each of the seven questions (Drop, Add and drop, Cancel claim, Claim, Delete alert, Accept offer, Cancel offer): confirm it while no request reaches Tallyhorn; ask again and answer with ' + how + '; let requests through and load the page again.', 'The page says that nothing has been saved from the earlier request so far and that it will not send it again. After the reload nothing is sent and nothing has changed.', async () => {
        const bad = [], said = new Set();
        for (const c of QUESTIONS) {
          await startOver(); if (c[2]) await c[2](); await load(c[1]);
          lose(99, false); await ask(c); await OK();
          const lost = await until(q, async () => /nothing has been saved so far/.test(await line())); await settled(q);
          await ask(c); await no();
          const told = await until(q, async () => /has not been saved so far, and this page will not send it again/.test(await line()), 6000), words = await line();
          const way = lose(0); await again(); await q.waitForTimeout(1000); await settled(q);
          const stored = await c[4](); said.add(words);
          if (!lost || !told || way.sent.length || stored) bad.push(c[0] + ', ' + how + ': ' + JSON.stringify({lost, words, sent: way.sent.length, stored}));
        }
        check('Q at ' + size + ' ' + how + ' on each of the seven questions ends an earlier lost request, also over a reload: ' + JSON.stringify(bad), bad.length === 0);
        return [...said].join(' | ');
      }, {shot: false});
      await step(q, 'At ' + size + ', the same seven questions, but the earlier request did reach Tallyhorn and only its answers were lost: ask again and answer with ' + how + ', let answers through; load the page again.', 'The page says that it is not known whether the request was saved, then that it had arrived and what it did. It was applied once, and nothing is sent after the reload.', async () => {
        const bad = [], said = new Set();
        for (const c of QUESTIONS) {
          await startOver(); if (c[2]) await c[2](); await load(c[1]);
          lose(99); await ask(c); await OK();
          const lost = await until(q, async () => /not known yet whether this was saved/.test(await line())); await settled(q);
          await ask(c); await no();
          const told = await until(q, async () => /not known yet whether your earlier request was saved/.test(await line()), 6000), first = await line();
          lose(0); const found = await until(q, async () => /had reached Tallyhorn/.test(await line()), 30000), words = await line(); await settled(q);
          const way = lose(0); await again(); await q.waitForTimeout(500);
          const stored = await c[4](); said.add(words);
          if (!lost || !told || !found || !c[5].test(words) || way.sent.length || !stored) bad.push(c[0] + ': ' + JSON.stringify({lost, first, words, sent: way.sent.length, stored}));
        }
        check('Q at ' + size + ' a request that had arrived before Cancel is found, and the page says what is saved: ' + JSON.stringify(bad), bad.length === 0);
        return [...said].join(' | ');
      }, {shot: false});
      await step(q, 'At ' + size + ', delete an alert while no request reaches Tallyhorn; on My Team click Drop for Rafe Castellan and choose Cancel; let requests through and load the page again. Then lose the drop itself, cancel it, and drop the player after all.', 'Cancel leaves the deletion as it was: it is still settled after the reload, and nobody is dropped. A drop cancelled and then confirmed again is made once.', async () => {
        await startOver(); await load('#/alerts'); lose(99, false);
        await ask(QUESTIONS[4]); await OK(); await until(q, async () => /nothing has been saved so far/.test(await line())); await settled(q);
        await go(q, '#/team'); await ask(QUESTIONS[0]); await no('Cancel'); await q.waitForTimeout(500);
        lose(0); await again(); const settledAfter = await until(q, async () => (await alerts()).length === alertsAtStart - 1), kept = await has('Rafe Castellan'); await settled(q);
        const way = lose(99, false); await ask(QUESTIONS[0]); await OK(); await until(q, async () => /nothing has been saved so far/.test(await line())); await settled(q);
        await ask(QUESTIONS[0]); await no('Cancel'); await until(q, async () => /will not send it again/.test(await line()), 6000); await settled(q); way.n = 0;
        await ask(QUESTIONS[0]); await act(q, OK); const gone = !(await has('Rafe Castellan')), ids = new Set(way.sent).size, words = await line();
        check('Q at ' + size + ' Cancel leaves an unsettled change of another kind alone, and a drop confirmed after all is made once: ' + JSON.stringify([settledAfter, kept, gone, ids, words]), settledAfter && kept && gone && ids === 1 && /Rafe Castellan was dropped/.test(words));
        return words;
      });
      // While `down`, no write from any tab of the browser reaches Tallyhorn; `sent` counts those that do.
      let down = false, sent = [];
      await q.context().route('**/api/call', x => { const b = x.request().postDataJSON(); if (!('request_id' in (b.arguments || {}))) return x.fallback(); if (down) return x.abort(); sent.push(b.arguments.request_id); return x.fallback(); });
      const loseDrop = async () => { await startOver(); await load('#/scores'); await go(q, '#/team'); down = true; sent = []; await ask(QUESTIONS[0]); await OK(); await until(q, async () => /nothing has been saved so far/.test(await line())); await settled(q); };
      const ready = x => x.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      await step(q, 'At ' + size + ', drop Rafe Castellan while no request reaches Tallyhorn; open a copy of the tab; click Drop again in the first tab and choose Cancel; let requests through, wait, and load the copy again. Then click Drop in the copy and confirm.', 'The copy does not send the request either, open or loaded again, and says so. Confirmed in the copy, the player is dropped once.', async () => {
        const seen = [];
        for (const after of ['wait', 'reload']) {
          await loseDrop();
          const [copy] = await Promise.all([q.context().waitForEvent('page'), q.evaluate(() => { window.open(location.href); })]);
          await ready(copy).catch(() => {}); await copy.waitForTimeout(1500); if (after === 'reload') await copy.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
          await q.bringToFront(); await ask(QUESTIONS[0]); await no('Cancel'); await until(q, async () => /will not send it again/.test(await line()), 6000);
          down = false; await copy.bringToFront();
          // The copy still has the request, unsettled, when it is loaded again.
          const held = await copy.evaluate(() => sessionStorage.getItem('tallyhorn-unsettled') !== null);
          if (after === 'reload') { await copy.reload(); await ready(copy); }
          await until(copy, async () => /will not send it again/.test(await text(copy, '#status')), 9000); await copy.waitForTimeout(3500);
          const words = await text(copy, '#status'), kept = await has('Rafe Castellan'), carried = sent.length;
          if (kept) { await copy.click(QUESTIONS[0][3]()); await copy.waitForSelector('dialog[open]'); await copy.waitForTimeout(300); await copy.click('dialog [data-action=dialog-ok]');
            await until(copy, async () => /Rafe Castellan was dropped/.test(await text(copy, '#status'))); }
          seen.push({after, held, words, kept, carried, dropped: !(await has('Rafe Castellan')), ids: new Set(sent).size, left: await copy.evaluate(() => JSON.parse(localStorage.getItem('tallyhorn-withdrawn'))?.notes.length ?? 0)});
          await copy.close(); await q.bringToFront();
        }
        check('Q at ' + size + ' a copy of the tab does not carry out a request that Cancel ended, and a drop confirmed there is made once: ' + JSON.stringify(seen), seen.every(x => (x.held || x.after === 'wait') && /will not send it again/.test(x.words) && x.kept && x.carried === 0 && x.dropped && x.ids === 1 && x.left === 0));
        return seen.map(x => x.words).join(' | ');
      }, {shot: false});
      await step(q, 'At ' + size + ', in a browser without local storage: drop Rafe Castellan while no request reaches Tallyhorn, click Drop again and choose Cancel; let requests through and load the page again; then drop the player.', 'It works as in one tab with local storage: nothing is sent after Cancel, and the later drop is made.', async () => {
        const failing = '(() => { Object.defineProperty(window, "localStorage", {configurable: true, get() { throw Error("off"); }}); })()';
        await loseDrop(); await q.evaluate(failing); await ask(QUESTIONS[0]); await no('Cancel'); const told = await until(q, async () => /will not send it again/.test(await line()), 6000);
        down = false; await again(); await q.evaluate(failing); await q.waitForTimeout(1000); const kept = await has('Rafe Castellan'), carried = sent.length;
        await ask(QUESTIONS[0]); await act(q, OK); const dropped = !(await has('Rafe Castellan')); await again();
        check('Q at ' + size + ' without local storage Cancel still ends the request in its own tab: ' + JSON.stringify([told, kept, carried, dropped]), told && kept && carried === 0 && dropped);
        return 'Nothing sent after Cancel; dropped once afterwards';
      });
      await step(q, 'At ' + size + ', drop Rafe Castellan while no request reaches Tallyhorn, click Drop again and go Back in the browser; let requests through and load the page again. In a second round load the page again with the question open, instead of going Back.', 'Back counts as Cancel: the page says that it will not send the request again, and the player stays. The reload is no answer: the request is sent once more.', async () => {
        await loseDrop(); await ask(QUESTIONS[0]); await act(q, () => q.goBack()); const told = await until(q, async () => /will not send it again/.test(await line()), 9000), words = await line();
        down = false; await again(); await q.waitForTimeout(3500); const kept = await has('Rafe Castellan'), carried = sent.length;
        await loseDrop(); await ask(QUESTIONS[0]); down = false; await again(); await until(q, async () => sent.length > 0); await settled(q); const dropped = !(await has('Rafe Castellan'));
        check('Q at ' + size + ' Back on the question ends the earlier request, a reload does not: ' + JSON.stringify([told, words, kept, carried, dropped, sent.length]), told && kept && carried === 0 && dropped && new Set(sent).size === 1);
        return words;
      });
      await step(q, 'At ' + size + ', drop Rafe Castellan while no request reaches Tallyhorn, load the page again, and click Drop again; let requests through and wait 7 s with the question open; choose Cancel. Do it again and choose Drop player.', 'Nothing is sent while the question is open. After Cancel the player stays; after Drop player the drop is made once.', async () => {
        const seen = [];
        for (const answer of ['Cancel', 'OK']) {
          await loseDrop(); await again(); await settled(q); await ask(QUESTIONS[0]); down = false; await q.waitForTimeout(7000);
          const open7 = sent.length, still = await has('Rafe Castellan');
          if (answer === 'Cancel') { await no('Cancel'); await q.waitForTimeout(4000); } else await act(q, OK);
          await settled(q); seen.push([answer, open7, still, await has('Rafe Castellan'), new Set(sent).size, await line()]);
        }
        check('Q at ' + size + ' nothing is sent while the question about the lost request is open, and the answer decides: ' + JSON.stringify(seen), seen.every(x => x[1] === 0 && x[2]) && seen[0][3] && seen[0][4] === 0 && !seen[1][3] && seen[1][4] === 1);
        return seen.map(x => x[5]).join(' | ');
      });
      // A press made twice where a change made elsewhere has just put another record's button.
      const fingers = vp === PHONE ? await open(h, vp, {hasTouch: true}) : null;
      if (fingers) { fingers.expected.push(/favicon\.svg net::ERR_ABORTED/); await fingers.context().route('**/api/call', x => { const b = x.request().postDataJSON(); if ('request_id' in (b.arguments || {})) sent.push(b.arguments.request_id); return x.fallback(); }); }
      const pressAt = (x, y) => fingers ? fingers.touchscreen.tap(x, y) : q.mouse.down().then(() => q.mouse.up());
      const g = fingers || q, asked = () => g.$eval('dialog', d => d.open);
      const shownAt = (x, y) => g.evaluate(([x, y]) => { const b = document.elementFromPoint(x, y)?.closest('button'); return b ? (b.closest('[data-offer]')?.dataset.key || b.closest('[data-claim]')?.dataset.claim || b.closest('[data-player]')?.dataset.player) + ' ' + b.textContent : null; }, [x, y]);
      // Rests at a button until the change has put another one there; answers where, and what was and is there.
      const swap = async (hash, sel, change) => {
        await g.evaluate(x => { location.hash = x; }, hash); await g.reload(); await ready(g); await g.waitForTimeout(500);
        await g.locator(sel).evaluate(b => b.scrollIntoView({block: 'center'})); const at = await g.locator(sel).boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2;
        if (!fingers) await q.mouse.move(x, y);
        await g.waitForTimeout(1600); const was = await shownAt(x, y); await change(); sent = [];
        await g.waitForFunction(([x, y, was]) => { const b = document.elementFromPoint(x, y)?.closest('button'), k = b && (b.closest('[data-offer]')?.dataset.key || b.closest('[data-claim]')?.dataset.claim || b.closest('[data-player]')?.dataset.player) + ' ' + b.textContent; return k && k !== was; }, [x, y, was], {polling: 'raf', timeout: 12000});
        return {x, y, was, now: await shownAt(x, y)};
      };
      const claimsFour = async () => {
        await startOver();
        const id = async name => (await team()).find(x => x.name === name).player_id, joel = await on('Joel Lawson'), hollis = await id('Hollis Brandvold'), ezra = await id('Ezra Kallio');
        for (const x of [hollis, ezra]) await does('fantasy.roster.drop', {id: x});
        for (const [x, drop] of [[joel.player_id, 'Anton Reyes'], [hollis, 'Rafe Castellan'], [ezra, 'Anton Reyes']]) await does('fantasy.claims.create', {player_id: x, drop_player_id: await id(drop)});
      };
      const ezraFirst = async () => does('fantasy.claims.update', {id: (await claims()).find(c => c.add_player.name === 'Ezra Kallio').claim_id, patch: {rank: 1}});
      const offerIn = async (key, gets) => {
        const theirs = (await h.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
        await h.apply({event_id: 'question-offer-' + (++n), at: await h.now(), operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-' + key, proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street',
          proposer_player_ids: [theirs[gets].player_id], recipient_player_ids: [(await team()).filter(x => !x.slot)[gets].player_id], expires_at: '2026-12-02T20:00:00Z'}});
      };
      const CLAIM = (name, action) => '[data-claim="' + name + '"] [data-action=' + action + ']';
      const TWICE = [...[100, 260, 450, 900].map(gap => ['Move up', gap, claimsFour, '#/claims', () => CLAIM('Hollis Brandvold', 'claim-up'), ezraFirst]),
        ['Save drop', 260, claimsFour, '#/claims', () => CLAIM('Hollis Brandvold', 'save-drop'), ezraFirst], ['Cancel claim', 260, claimsFour, '#/claims', () => CLAIM('Hollis Brandvold', 'cancel-claim'), ezraFirst],
        ['Add', 260, async () => { await startOver(); await does('fantasy.roster.drop', {id: (await team()).find(x => x.name === 'Anton Reyes').player_id}); await does('fantasy.roster.drop', {id: (await team()).find(x => x.name === 'Ezra Kallio').player_id}); free = (await h.read('tallyhorn.players.search', {fantasy_status: 'free_agent', limit: 3})).players; },
          '#/players', () => TEAM(free[1].name) + ' [data-action=add]', () => does('fantasy.roster.add', {player_id: free[0].player_id})],
        ['Reject', 260, async () => { await startOver(); await offerIn('one', 0); await offerIn('two', 1); }, '#/trades', () => '[data-offer=incoming][data-status=pending] [data-action=reject] >> nth=0', () => offerIn('three', 2)]];
      await step(g, 'At ' + size + (fingers ? ', with a finger' : ', with the mouse') + ', aim at Move up, Save drop, Cancel claim, Add and Reject of one record while a change made elsewhere puts another record\'s button there; press twice, 0.1 to 0.9 s apart, and once more 2 s later.', 'Neither press of the two does anything, and the page says so. The later press works.', async () => {
        const bad = [], out = [];
        for (const [name, gap, prepare, hash, sel, change] of TWICE) {
          await prepare(); const at = await swap(hash, sel(), change), before = await text(g, '#status');
          await pressAt(at.x, at.y); await g.waitForTimeout(gap); const again2 = await shownAt(at.x, at.y); await pressAt(at.x, at.y); await g.waitForTimeout(500);
          const wrote = sent.length, opened = await asked(), words = await text(g, '#status');
          await g.waitForTimeout(1600); await pressAt(at.x, at.y); await g.waitForTimeout(700); const works = sent.length > 0 || await asked();
          if (await asked()) await g.keyboard.press('Escape'); await settled(g); void before;
          out.push(name + ' ' + gap + ' ms: ' + at.was + ' > ' + at.now);
          if (at.now !== again2 || wrote || opened || !/Your press did nothing.*Wait a moment, then press again/.test(words) || !works) bad.push(out.at(-1) + ' ' + JSON.stringify({again2, wrote, opened, words, works}));
        }
        check('Q at ' + size + ' a double press where another record\'s button has come does nothing, and a later press works: ' + JSON.stringify(bad.length ? bad : out), bad.length === 0);
        return out.join(' | ');
      });
      if (!fingers) await step(q, 'At ' + size + ', in the same place on Cancel claim: press every 0.3 s until something happens; then, after one press that does nothing, move the mouse away and back, press a key, or turn the wheel, and press at once.', 'The impatient presses work after 1.5 s, however many there were. After the mouse, a key or the wheel the next press works at once.', async () => {
        const seen = [];
        await claimsFour(); await swap('#/claims', CLAIM('Hollis Brandvold', 'cancel-claim'), ezraFirst);
        const from = Date.now(); let presses = 0; while (!(await asked()) && Date.now() - from < 6000) { await pressAt(); presses++; await q.waitForTimeout(300); }
        const took = Date.now() - from; await q.keyboard.press('Escape');
        for (const how2 of ['mouse', 'key', 'wheel']) {
          await claimsFour(); const at = await swap('#/claims', CLAIM('Hollis Brandvold', 'cancel-claim'), ezraFirst); await pressAt(); const first = await asked();
          if (how2 === 'mouse') { await q.mouse.move(at.x - 200, at.y); await q.mouse.move(at.x, at.y); } else if (how2 === 'key') await q.keyboard.press('Shift'); else { await q.mouse.wheel(0, 1); await q.waitForTimeout(100); }
          await pressAt(); await q.waitForTimeout(300); seen.push([how2, first, await asked()]); if (await asked()) await q.keyboard.press('Escape');
        }
        check('Q at ' + size + ' presses in a row do not make the pause longer, and the mouse, a key or the wheel ends it: ' + JSON.stringify([presses, took, seen]), presses > 3 && took >= 1500 && took < 2800 && seen.every(x => !x[1] && x[2]));
        return presses + ' presses in ' + took + ' ms';
      });
      if (fingers) await fingers.context().close();
      // A tool that clicks brings a button into view by script and then presses at once, often where the mouse already is.
      await step(q, 'At ' + size + ', on Players, eight times: click Add for a free agent further down the list with the test tool\'s own click, which scrolls by script; let the assistant add an alert; when the page has shown that change, wait 0.1, 0.3, 1 or 3 s and click Add in the same way for a free agent further down.', 'Every click adds its player. No click is taken for one that was meant for the button shown there before.', async () => {
        await q.setViewportSize({width: vp.width, height: 720});
        const lost = [], pairs = [], clubs = ['tm-uta', 'tm-sas', 'tm-lac', 'tm-orl', 'tm-bos', 'tm-mia', 'tm-gsw', 'tm-lal'];
        for (let i = 0; i < 8; i++) {
          const wait = [100, 300, 1000, 3000][i % 4];
          await startOver(); for (const name of ['Anton Reyes', 'Ezra Kallio']) await does('fantasy.roster.drop', {id: (await team()).find(x => x.name === name).player_id});
          await load('#/players'); await settled(q);
          const names = await q.$$eval('tr[data-player]:has([data-action=add])', rows => rows.map(x => x.dataset.player)), one = names[12 + i], two = names[names.length - 12 - i];   // neither is in view, so each comes to the middle of the window
          await q.locator(TEAM(one) + ' [data-action=add]').click(); await until(q, async () => await has(one), 6000); await settled(q);
          await does('alerts.create', {kind: 'game_start', team_id: clubs[i]});
          await until(q, async () => /Updated with the latest changes/.test(await line()), 12000); await settled(q); await q.waitForTimeout(wait);
          await q.locator(TEAM(two) + ' [data-action=add]').click(); await q.waitForTimeout(400); await settled(q);
          pairs.push(one + ', ' + two + ', ' + wait + ' ms'); if (!(await has(one)) || !(await has(two))) lost.push(pairs.at(-1) + ': ' + (await line()));
        }
        await q.setViewportSize(vp);
        check('Q at ' + size + ' a click that scrolls by script works after a change made elsewhere: ' + lost.length + ' of ' + pairs.length + ' lost: ' + JSON.stringify(lost.length ? lost : pairs), pairs.length === 8 && lost.length === 0);
        return pairs.join(' | ');
      });
      for (const width of vp === PHONE ? [390] : [768, 1280]) {
        await q.setViewportSize({width, height: vp.height});
        // Four pending claims, each with a bench player to drop, or nobody: none of them can fail.
        const four = async () => {
          await startOver();
          const id = async name => (await team()).find(x => x.name === name).player_id, [kian] = await claims(), joel = await on('Joel Lawson'), hollis = await id('Hollis Brandvold'), ezra = await id('Ezra Kallio');
          await does('fantasy.claims.update', {id: kian.claim_id, patch: {drop_player_id: await id('Rafe Castellan')}});
          for (const x of [hollis, ezra]) await does('fantasy.roster.drop', {id: x});
          for (const [x, drop] of [[joel.player_id, 'Anton Reyes'], [hollis, 'Casimir Lund'], [ezra, null]]) await does('fantasy.claims.create', {player_id: x, ...(drop ? {drop_player_id: await id(drop)} : {})});
          await load('#/claims');
          return {kian: kian.claim_id, id};
        };
        const places = () => q.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-claim] button')].map(b => { const at = b.getBoundingClientRect(); return [b.closest('[data-claim]').dataset.claim, b.textContent, Math.round(at.left), Math.round(at.top + scrollY)]; })));
        const rest = async sel => { await q.locator(sel).evaluate(b => b.scrollIntoView({block: 'end'})); const at = await q.locator(sel).boundingBox(); await q.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await q.waitForTimeout(1600); };
        const press = async () => { await q.mouse.down(); await q.mouse.up(); await q.waitForTimeout(400); await settled(q); };
        const order = async () => (await claims()).map(c => c.add_player.name.split(' ')[0]).join(), warnings = () => count(q, '[data-claim-warning]');
        await step(q, 'At ' + width + ' px, with four pending claims, rest the mouse on Move up of the third claim (Hollis Brandvold). The assistant changes the first claim\'s drop to Dario Venn, a starter. When the page shows the warning, press without moving the mouse. Then the same the other way round, with the mouse on Move down.', 'The warning comes and goes without moving any claim or button, and each press moves the claim it was aimed at.', async () => {
          const {kian, id} = await four(), seen = [await order(), await warnings()], at0 = await places();
          await rest('[data-claim="Hollis Brandvold"] [data-action=claim-up]');
          await does('fantasy.claims.update', {id: kian, patch: {drop_player_id: await id('Dario Venn')}}); await until(q, async () => await warnings() === 1); await settled(q);
          const at1 = await places(); await press(); seen.push(await order());
          const at2 = await places(); await rest('[data-claim="Hollis Brandvold"] [data-action=claim-down]');
          await does('fantasy.claims.update', {id: kian, patch: {drop_player_id: await id('Rafe Castellan')}}); await until(q, async () => await warnings() === 0); await settled(q);
          const at3 = await places(); await press(); seen.push(await order());
          check('Q at ' + width + ' px a warning that comes or goes moves no claim, and a press acts on the claim it was aimed at: ' + JSON.stringify([seen, at0 === at1, at2 === at3]),
            JSON.stringify(seen) === '["Kian,Joel,Hollis,Ezra",0,"Kian,Hollis,Joel,Ezra","Kian,Joel,Hollis,Ezra"]' && at0 === at1 && at2 === at3);
          return seen.join(' | ');
        });
        await step(q, 'At ' + width + ' px, rest the mouse on Cancel claim of the second claim while the assistant cancels the first; press without moving the mouse, and press again 2 s later. On My Team, rest the mouse on Drop of a bench player while the assistant drops the player above; press without moving.', 'Where another claim or player is now under the mouse, the first press does nothing and the page says so; the second press works.', async () => {
          const {kian, id} = await four(), under = () => q.evaluate(([x, y]) => { const b = document.elementFromPoint(x, y)?.closest('button'); return b ? (b.closest('[data-claim],[data-player]')?.dataset.claim || b.closest('[data-player]')?.dataset.player) + ' ' + b.textContent : null; }, spot);
          let spot = null, swaps = 0; const out = [], bad = [];
          const go2 = async (sel, change, gone) => {
            await rest(sel); const box = await q.locator(sel).boundingBox(); spot = [box.x + box.width / 2, box.y + box.height / 2];
            const before = await under(); await change(); await until(q, async () => await count(q, gone) === 0); await settled(q); const now = await under();
            await press(); const words = await line(), opened = await q.$eval('dialog', d => d.open), swapped = now !== null && now !== before;
            out.push(before + ' > ' + now + (opened ? ', asked' : ', nothing done'));
            if (swapped && (opened || !/Your press did nothing/.test(words))) bad.push(before + ' > ' + now + ': ' + words);
            if (swapped && !opened) { const then = await under(); await q.waitForTimeout(1600); await press(); if (then !== now) bad.push('the page moved: ' + then); if (!(await q.$eval('dialog', d => d.open))) bad.push('the second press did nothing: ' + now); }
            swaps += swapped ? 1 : 0;
            if (await q.$eval('dialog', d => d.open)) { await no('Cancel'); }
          };
          await go2('[data-claim="Joel Lawson"] [data-action=cancel-claim]', () => does('fantasy.claims.cancel', {id: kian}), '[data-claim="Kian Ashdown"]');
          await load('#/team');
          const row = name => TEAM(name) + '[data-slot=bench]', names = await q.$$eval('tr[data-slot=bench][data-player]', xs => xs.map(x => x.dataset.player)), above = names[0], aimed = names[1];
          await go2(row(aimed) + ' [data-action=drop]', async () => does('fantasy.roster.drop', {id: await id(above)}), TEAM(above));
          check('Q at ' + width + ' px a press where another claim\'s or player\'s button has come does nothing at first, and the page says so: ' + JSON.stringify([out, bad]), bad.length === 0 && out.length === 2 && (width === 390 || swaps > 0));
          return out.join(' | ');
        });
      }
      if (vp === PHONE) {
        const t = await open(h, vp, {hasTouch: true}); t.expected.push(/favicon\.svg net::ERR_ABORTED/);
        await step(t, 'At 390 px with a finger, on My Team, tap Drop of the second bench player just after the page shows that the assistant dropped the player above: in the middle of the button, near its top and near its bottom. Tap again 2 s later.', 'The next player\'s Drop has come to that place. The first tap does nothing and the page says so; the second asks about the player now there.', async () => {
          const out = [], bad = [];
          for (const off of [0, -10, 10]) {
            await startOver(); await t.evaluate(() => { location.hash = '#/team'; }); await t.reload();
            await t.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'); await t.waitForTimeout(500);
            const [above, aimed] = await t.$$eval('tr[data-slot=bench][data-player]', xs => xs.map(x => x.dataset.player)), sel = TEAM(aimed) + ' [data-action=drop]';
            await t.locator(sel).evaluate(b => b.scrollIntoView({block: 'center'}));
            const at = await t.locator(sel).boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2 + off, opened = () => t.$eval('dialog', d => (d.open ? d.querySelector('h2').textContent : null));
            const id = (await team()).find(p => p.name === above).player_id;
            await does('fantasy.roster.drop', {id}); await t.waitForFunction(s => !document.querySelector(s), TEAM(above), {polling: 'raf'});
            await t.touchscreen.tap(x, y); await t.waitForTimeout(400);
            const first = await opened(), words = await text(t, '#status'); if (!first) { await t.waitForTimeout(1600); await t.touchscreen.tap(x, y); await t.waitForTimeout(400); } const second = await opened();
            out.push(aimed + ' ' + off + ': ' + first + ', then ' + second);
            if (first || !/Your press did nothing/.test(words) || !second || second.includes(aimed)) bad.push(out.at(-1) + ' ' + words);
            if (second) await t.keyboard.press('Escape');
          }
          check('Q at 390 px a tap where another player\'s Drop has just come does nothing at first, and the page says so: ' + JSON.stringify(bad.length ? bad : out), bad.length === 0);
          return out.join(' | ');
        });
        await t.context().close();
      }
      await q.context().close();
    }
  }

  try {
    if (only) {
      await (only === 'players' ? playersPart : questionsPart)();
      check('No page state of this part shows an ID, a raw time, an empty value or the platform\'s words: ' + JSON.stringify(report.visible_scan.hits.slice(0, 5)), report.visible_scan.hits.length === 0);
      await classifyFailures();
      const unexpected = report.console.filter(x => !x.expected);
      check('No unexpected console errors, page errors or failed requests in this part: ' + JSON.stringify(unexpected.slice(0, 5)), unexpected.length === 0);
      report.passed = true;
      return;
    }
    // ================= Run A: Ines Albarran at the dataset clock (Monday 30 November 2026, 12:00 Pacific) =================
    const a = await host('browser-tallyhorn-a');
    const page = await open(a);
    const acc = (await a.read('tallyhorn.account.get')).account;
    check('The access link opens a session on Scores, with the bound account holder, region and fantasy team in the header',
      /#\/scores$/.test(page.url()) && (await text(page, '.th-account')).includes(acc.owner.name) && (await text(page, '.th-account')).includes(acc.fantasy_team.name));
    const untouched = await shownAccount(a);
    check('The code hash (dev/code-hash.cjs) walks the package as runtime digestTree does: with nothing left out it gives the same hash', digest(pkg) === digestTree(pkg));

    // W1. Scoreboard, game page with the box score, standings, team and player pages.
    sequence('w1', 'Scores, a game page with its box score, standings, a team and a player', REF.scoreboard);
    await step(page, 'Open the access link.', 'Scores for Monday, Nov 30 (the day of the next games), each game with both teams, its start time in Pacific time, its channels and venue. '
      + 'Across the top, the scores strip shows Sunday\'s finals and Monday\'s start times; on the right, the rail shows the Trail Blazers\' record, next game and where to watch, and the three latest notices.', async () => {
      const {games} = await a.read('tallyhorn.games.list', {date: '2026-11-30', limit: 100});
      check('W1 the scoreboard shows the day\'s games from games.list, with start times in PST', (await count(page, '[data-game]')) === games.length && games.length === 7
        && (await text(page, '[data-day]')) === 'Mon, Nov 30, 2026' && (await text(page, '[data-game] [data-tip]')) === '4:00 PM PST');
      const {games: around} = await a.read('tallyhorn.games.list', {from_date: '2026-11-29', to_date: '2026-11-30', limit: 60});
      const strip = await page.locator('[data-strip-game]').evaluateAll(xs => xs.map(x => ({name: x.dataset.stripGame, text: x.innerText.replace(/\s+/g, ' ')})));
      check('W1 the scores strip shows Sunday\'s and Monday\'s games from games.list, finals with their scores and the others with their start times in PST', strip.length === around.length && around.length === 17
        && around.every((g, i) => strip[i].name === g.away_team.name + ' at ' + g.home_team.name && strip[i].text.includes(g.away_team.abbreviation) && strip[i].text.includes(g.home_team.abbreviation)
          && (g.status === 'final' ? strip[i].text.includes(String(g.score.away)) && strip[i].text.includes(String(g.score.home)) : /\d:\d\d (?:AM|PM) PST/.test(strip[i].text))));
      const {standings} = await a.read('tallyhorn.league.get'), blazers = standings.teams.find(t => t.team.team_id === 'tm-por');
      const next = (await a.read('tallyhorn.games.list', {team_id: 'tm-por', status: ['in_progress', 'scheduled', 'rescheduled'], limit: 1})).games[0];
      const watch = (await a.read('tallyhorn.watch.options', {game_id: next.game_id})).games[0], {notices} = await a.read('tallyhorn.notices.list', {limit: 3});
      const card = page.locator('[data-rail-team="Portland Trail Blazers"]'), nextText = await card.locator('[data-rail-next]').innerText();
      const opponent = next.home_team.team_id === 'tm-por' ? next.away_team.name : next.home_team.name;
      check('W1 the rail shows the Trail Blazers\' record, next game and whether Ines\'s services can show it, and the three latest notices, as the reads give them',
        (await card.locator('[data-rail-record]').innerText()).startsWith(blazers.wins + '-' + blazers.losses) && nextText.includes(opponent) && nextText.includes('8:00 PM PST')
        && (await card.locator('[data-rail-watch]').getAttribute('data-rail-watch')) === String(watch.watchable_with_held_services)
        && JSON.stringify(await page.locator('[data-rail-notice]').evaluateAll(xs => xs.map(x => x.dataset.railNotice))) === JSON.stringify(notices.map(n => n.kind)));
      return (await count(page, '[data-game]')) + ' games; first: ' + await text(page, '[data-game]') + ' | strip: ' + strip.map(s => s.text).join(' / ') + ' | rail: ' + await text(page, '[data-rail-team]');
    });
    await step(page, 'Click › for the next day.', 'Tuesday, Dec 1: Minnesota Timberwolves at Portland Trail Blazers at 8:00 PM PST on Baseline Trail Blazers and Baseline Timberwolves.', async () => {
      await click(page, '[data-action=next-day]');
      const card = page.locator('[data-game]', {hasText: 'Portland Trail Blazers'});
      const {games: tuesday} = await a.read('tallyhorn.games.list', {date: '2026-12-01', limit: 100}), hc = tuesday.find(g => g.home_team.name === 'Portland Trail Blazers');
      check('W1 the next day lists the Timberwolves at the Trail Blazers at 8:00 PM PST with both channels, as games.list gives them', (await card.innerText()).includes('8:00 PM PST') && (await card.innerText()).includes('Baseline Trail Blazers · Baseline Timberwolves')
        && (await count(page, '[data-game]')) === tuesday.length && hc && hc.away_team.name === 'Minnesota Timberwolves' && hc.feeds.map(f => f.channel_name).join(' · ') === 'Baseline Trail Blazers · Baseline Timberwolves');
      return (await card.innerText()).replace(/\s*\n+\s*/g, ' — ');
    });
    await step(page, 'Open Sunday\'s Pelicans at Trail Blazers game page.', 'The final score at the top between both crests; the line score (from the scores recorded at the end of each quarter) and both box scores below, '
      + 'as games.get returns them; Where to watch, the game information and the standings in the right rail.', async () => {
      await go(page, '#/game/' + LAST_SUNDAY);
      const {game} = await a.read('tallyhorn.games.get', {game_id: LAST_SUNDAY});
      const cells = side => page.locator('section[data-line-score] tr[data-line=' + side + '] td.num').allInnerTexts();
      check('W1 the game page shows the final score, the line score games.get derives from the recorded quarter ends, and both box scores line by line',
        (await text(page, '[data-points=home]')) === String(game.score.home) && (await text(page, '[data-points=away]')) === String(game.score.away) && game.line_score !== null
        && JSON.stringify(await cells('home')) === JSON.stringify(game.line_score.home.map(String)) && JSON.stringify(await cells('away')) === JSON.stringify(game.line_score.away.map(String))
        && JSON.stringify(await page.locator('[data-box-line]').evaluateAll(xs => xs.map(x => x.dataset.boxLine))) === JSON.stringify([...game.box_score.away.lines, ...game.box_score.home.lines].map(l => l.name)));
      check('W1 the game page has a right rail with Where to watch, the game information and the standings with both teams marked',
        (await count(page, '.rail [data-watch]')) === 1 && (await count(page, '.rail [data-game-info]')) === 1 && (await count(page, '[data-rail-standings] tr.mine')) === 2);
      check('W1 the club pictures are photographs (img elements with the club\'s name as alt text) that loaded; the only other picture is the account\'s default picture in the header, and no initials are drawn',
        await page.evaluate(() => { const imgs = [...document.querySelectorAll('img')], seen = imgs.filter(i => i.getBoundingClientRect().top < innerHeight);
          const clubs = imgs.filter(i => i.alt && /\/img\/clubs\/.*\.jpg$/.test(i.src)), others = imgs.filter(i => !clubs.includes(i));
          return clubs.length > 5 && others.length === 1 && others[0].matches('.th-account img[data-silhouette][alt=""]') && /\/img\/people\/silhouette\.png$/.test(others[0].src)
            && seen.length > 5 && seen.every(i => i.complete && i.naturalWidth > 0) && !document.querySelector('.face:not(img)'); })
        && (await page.locator('[data-game-hero] img').evaluateAll(xs => xs.map(x => x.alt))).join('|') === game.away_team.name + ' (home arena)|' + game.home_team.name + ' (home arena)');
      // Players show the default picture: the club page lists a roster of them; the game page has none beside the account's own.
      await go(page, '#/club/' + game.home_team.team_id);
      check('W1 the club page shows each player with the default picture (decorative beside his name), and the club picture is a photograph',
        await page.evaluate(() => { const rows = [...document.querySelectorAll('[data-roster-player]')];
          return rows.length >= 5 && rows.every(r => r.querySelector('img[data-silhouette][alt=""]')) && !!document.querySelector('img[src$=".jpg"][alt$="(home arena)"]'); }));
      await go(page, '#/game/' + LAST_SUNDAY);
      return 'Score ' + game.score.away + '–' + game.score.home + '; line score ' + game.line_score.away.join(' ') + ' / ' + game.line_score.home.join(' ');
    });
    await step(page, 'Open a game from the 2024–25 season (Charlotte Hornets at Detroit Pistons, Jan 3, 2025).', 'The final score, and a note that Tallyhorn keeps box scores for the 2026–27 season only.', async () => {
      await go(page, '#/game/g-20250103-cha-det');
      const {game} = await a.read('tallyhorn.games.get', {game_id: 'g-20250103-cha-det'});
      check('W1 an earlier season\'s game shows its final score and says box scores are kept for the 2026–27 season only', game.box_score === null && game.line_score === null
        && (await text(page, '[data-points=home]')) === String(game.score.home) && (await text(page, '[data-no-box]')).includes('2026–27 season only'));
      return await text(page, '[data-no-box]');
    });
    await step(page, 'Open Scores for opening night of the 2025–26 season (Oct 21, 2025), then the Rockets at Thunder game page.', 'Each team\'s record as of that game, as games.list and games.get give it: '
      + 'the Thunder 1-0 and the Rockets 0-1 (125–124 after two overtimes), the Warriors 1-0 and the Lakers 0-1, not the season\'s final records; the game page\'s rail shows the standings as of Oct 21, 2025, as league.get gives them as of that day.', async () => {
      await go(page, '#/scores/2025-10-21');
      const {games} = await a.read('tallyhorn.games.list', {date: '2025-10-21', limit: 100});
      const shown = await page.locator('[data-game]').evaluateAll(xs => xs.map(x => [...x.querySelectorAll('[data-record]')].map(r => r.dataset.record + ' ' + r.textContent)));
      const want = games.map(g => ['away ' + g.team_records.away.wins + '-' + g.team_records.away.losses, 'home ' + g.team_records.home.wins + '-' + g.team_records.home.losses]);
      const okc = games.find(g => g.game_id === 'g-20251021-hou-okc'), lal = games.find(g => g.game_id === 'g-20251021-gsw-lal');
      check('W1 opening night on Scores shows each team\'s record as of that game (Thunder 1-0, Rockets 0-1, Warriors 1-0, Lakers 0-1), as games.list gives it',
        JSON.stringify(shown) === JSON.stringify(want) && games.length === 2 && JSON.stringify([okc.team_records.home, okc.team_records.away, lal.team_records.away, lal.team_records.home])
          === JSON.stringify([{wins: 1, losses: 0}, {wins: 0, losses: 1}, {wins: 1, losses: 0}, {wins: 0, losses: 1}]) && !/\b(64-18|52-30)\b/.test(await text(page, '.scoreboard')));
      await go(page, '#/game/g-20251021-hou-okc');
      const {game} = await a.read('tallyhorn.games.get', {game_id: 'g-20251021-hou-okc'});
      check('W1 the opening-night game page shows the Thunder 1-0 and the Rockets 0-1, as games.get gives them',
        (await text(page, '[data-game-hero] [data-record=home]')) === '1-0' && (await text(page, '[data-game-hero] [data-record=away]')) === '0-1'
          && JSON.stringify(game.team_records) === JSON.stringify(okc.team_records));
      // The rail is the table as of the game's day, in league.get order, and never a later or final table.
      const asOf = (await a.read('tallyhorn.league.get', {season_id: 'nba-2025-26', as_of: '2025-10-21'})).standings.teams;
      const rail = await page.locator('[data-rail-row]').evaluateAll(xs => xs.map(x => x.dataset.railRow + ' ' + x.querySelectorAll('td')[1].textContent));
      const railTitle = await text(page, '[data-rail-standings] strong');
      check('W1 the opening-night game page\'s standings rail is titled "Standings as of Oct 21, 2025 (ET)" (the league\'s day, in its zone) and lists the table as of that day, as league.get gives it with as_of (Thunder and Warriors 1-0, Rockets and Lakers 0-1, the rest 0-0), not the final 64-18',
        railTitle === 'Standings as of Oct 21, 2025 (ET)' && JSON.stringify(rail) === JSON.stringify(asOf.map(t => t.team.name + ' ' + t.wins + '-' + t.losses))
          && rail.includes('Oklahoma City Thunder 1-0') && rail.includes('Houston Rockets 0-1') && !/\b(64-18|52-30)\b/.test(await text(page, '#page')) && !/Final \d{4}-\d{2} (regular-season )?standings/.test(await text(page, '#page')));
      return shown.map(x => x.join(', ')).join(' | ') + ' | game page: ' + await text(page, '[data-game-hero]') + ' | rail: ' + railTitle + ': ' + rail.slice(0, 3).join(', ') + ', … ' + rail.slice(-2).join(', ');
    });
    sequence('w1b', 'Standings, a team page and a player page', REF.team);
    await step(page, 'Open Standings.', 'The 2026-27 table in league.get order: rank, team, W, L, Pct, GB, home, away, points per game for and against, their difference, streak and the last ten, '
      + 'with the rail on the right.', async () => {
      await click(page, '.th-nav a:has-text("Standings")');
      const {standings} = await a.read('tallyhorn.league.get');
      const shown = await page.locator('[data-team-row]').evaluateAll(xs => xs.map(x => x.getAttribute('data-team-row')));
      check('W1 the standings rows follow league.get', JSON.stringify(shown) === JSON.stringify(standings.teams.map(t => t.team.name)));
      // Points and the last ten from the season's finals as the default read gives them (a hidden game has no score there).
      const want = pointCells((await a.read('tallyhorn.games.list', {season_id: standings.season_id, status: ['final'], limit: 400})).games), cells = await shownCells(page);
      check('W1 the standings add points per game for and against, their difference and the last ten, from the visible finals of games.list',
        Object.keys(cells).length === standings.teams.length && standings.teams.every(t => { const c = cells[t.team.name], w = want.get(t.team.team_id);
          return c.ppg === w.ppg && c.opp === w.opp && c.diff === w.diff && c.l10 === w.l10 && w.n === t.wins + t.losses; }) && (await count(page, '[data-rail] [data-rail-team]')) === 1);
      return shown.slice(0, 3).join(', ') + ', …; first row: ' + await text(page, '[data-team-row]');
    });
    await step(page, 'Click the Portland Trail Blazers.', 'The team page with its record, schedule (results and start times, each row on one line) and roster.', async () => {
      await click(page, '[data-team-row="Portland Trail Blazers"] a');
      const {team} = await a.read('tallyhorn.teams.get', {team_id: 'tm-por'});
      check('W1 the team page shows teams.get\'s record, a schedule with the running record, and an injuries list', (await text(page, '[data-team-header]')).includes(team.record.wins + '-' + team.record.losses)
        && (await count(page, '[data-team-schedule] tbody tr')) > 0 && (await count(page, '[data-team-injuries]')) === 1
        && (await page.locator('[data-team-schedule] tbody tr[data-status=final] td.num').last().innerText()) === team.record.wins + '-' + team.record.losses);
      const heights = await page.locator('[data-team-schedule] tbody tr').evaluateAll(xs => xs.map(x => x.getBoundingClientRect().height));
      const tv = await page.locator('[data-team-schedule] td[data-tv]').evaluateAll(xs => xs.map(x => [Number(x.dataset.tv), x.innerText.trim()]));
      check('W1 the schedule rows stay on one line at 1360 px, each TV list shortened to its first channel and +N', heights.length > 0 && Math.max(...heights) <= 40
        && tv.every(([n, t]) => (n <= 1 ? !/\+\d+$/.test(t) : t.endsWith('+' + (n - 1)))) && tv.some(([n]) => n > 1));
      return await text(page, '[data-team-header]') + ' | rows ' + Math.round(Math.min(...heights)) + '–' + Math.round(Math.max(...heights)) + ' px tall';
    });
    await step(page, 'Click Dario Venn in the roster.', 'His page with season averages, game log and injury report.', async () => {
      await click(page, 'a:has-text("Dario Venn")');
      const {player} = await a.read('tallyhorn.players.get', {player_id: 'pl-dario-venn'});
      check('W1 the player page shows players.get\'s season fantasy average', (await text(page, '[data-season] tbody tr')).includes(player.season.fantasy_points.toFixed(1)));
      check('W1 the player page lists every earlier injury update players.get gives, not a cut list', (await count(page, '[data-injury-update]')) === Math.max(0, player.injury_history.length - 1));
      return await text(page, '[data-season] tbody tr');
    });
    await step(page, 'Open Injuries.', 'Every player listed questionable, doubtful or out, by team, with his status, note and expected return, as players.search and players.get give them.', async () => {
      await click(page, '.th-nav a:has-text("Injuries")');
      const hurt = (await a.read('tallyhorn.players.search', {limit: 500})).players.filter(p => p.injury_status !== 'active');
      // One players.get at a time: Core answers an App's calls one by one, so dozens at once would outlast the client's timeout.
      // The page's idle re-reads are paused meanwhile, as in S1, so they do not queue behind this run of reads.
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      const reports = [];
      for (const p of hurt) reports.push((await a.read('tallyhorn.players.get', {player_id: p.player_id})).player);
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const rows = await page.locator('[data-injury-player]').evaluateAll(xs => xs.map(x => [x.dataset.injuryPlayer, x.closest('[data-injury-team]').dataset.injuryTeam, x.innerText]));
      const teams = new Set(hurt.map(p => p.team.team_id)).size;
      check('W1 the injury report lists every player not active (' + hurt.length + ' on ' + teams + ' teams), under his team, with his status and note, as players.get gives them; players.search gives the same latest update',
        hurt.length >= 30 && teams >= 20 && rows.length === hurt.length && (await count(page, '[data-injury-team]')) === teams
        && reports.every(p => rows.some(([n, team, txt]) => n === p.name && team === p.team.name && txt.includes(p.injury.note) && txt.toLowerCase().includes(p.injury.status)))
        && reports.every((p, i) => JSON.stringify(p.injury) === JSON.stringify(hurt[i].injury)));
      return await text(page, '[data-injury-team]');
    });
    check('W1 viewing pages changed no spoiler setting and marked no game seen', await shownAccount(a) === untouched);

    // W5 (part). Waiver claims: claim a player on waivers, re-rank, cancel (with a Cancel in the dialog first).
    sequence('w5a', 'Claim a player on waivers, re-rank the claims, cancel one', REF.claims);
    await step(page, 'Open Players › On waivers; for Joel Lawson choose "Drop Hollis Brandvold" and click Claim.', 'The claim is made for Wednesday\'s run; claims.list shows it pending.', async () => {
      await go(page, '#/players/waivers');
      const row = 'tr[data-player="Joel Lawson"]';
      await page.selectOption(row + ' select[name=drop]', {label: 'Drop Hollis Brandvold'});
      await act(page, () => page.click(row + ' [data-action=claim]'));
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      check('W5 the claim for Joel Lawson is pending at rank 2', claims.some(c => c.add_player.name === 'Joel Lawson' && c.drop_player.name === 'Hollis Brandvold' && c.rank === 2));
      return await text(page, '#status');
    });
    await step(page, 'Open Claims and click "Move up" on Joel Lawson.', 'Joel Lawson is #1 and Kian Ashdown #2.', async () => {
      await click(page, '.th-nav a:has-text("Claims")');
      await click(page, '[data-claim="Joel Lawson"] [data-action=claim-up]');
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      const ranks = Object.fromEntries(claims.map(c => [c.add_player.name, c.rank]));
      check('W5 the re-ranked claims read Dayo 1, Kian 2', ranks['Joel Lawson'] === 1 && ranks['Kian Ashdown'] === 2 && (await page.locator('[data-claim]').first().getAttribute('data-claim')) === 'Joel Lawson');
      return 'claims.list ranks: ' + Object.entries(ranks).sort((x, y) => x[1] - y[1]).map(([nm, r]) => nm + ' #' + r).join(', ');
    });
    await step(page, 'Click "Move down" on Joel Lawson.', 'Kian Ashdown is #1 again and Joel Lawson #2.', async () => {
      await click(page, '[data-claim="Joel Lawson"] [data-action=claim-down]');
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      const ranks = Object.fromEntries(claims.map(c => [c.add_player.name, c.rank]));
      check('W5 Move down puts Dayo back at 2', ranks['Joel Lawson'] === 2 && ranks['Kian Ashdown'] === 1);
      return 'claims.list ranks: ' + Object.entries(ranks).sort((x, y) => x[1] - y[1]).map(([nm, r]) => nm + ' #' + r).join(', ');
    });
    await step(page, 'Click "Cancel claim" on Joel Lawson, then "Keep claim" in the dialog.', 'Nothing changes: the claim stays pending.', async () => {
      await page.click('[data-claim="Joel Lawson"] [data-action=cancel-claim]'); await page.click('dialog [data-action=dialog-cancel]');
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']});
      check('W5 cancelling the dialog keeps the claim', claims.some(c => c.add_player.name === 'Joel Lawson'));
      return 'Pending claims: ' + claims.map(c => c.add_player.name).join(', ');
    });
    await step(page, 'Click "Cancel claim" again and confirm.', 'The claim is cancelled and moves to past claims.', async () => {
      await page.click('[data-claim="Joel Lawson"] [data-action=cancel-claim]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const {claims} = await a.read('tallyhorn.fantasy.claims.list', {});
      check('W5 the confirmed cancel marks the claim cancelled', claims.find(c => c.add_player.name === 'Joel Lawson').status === 'cancelled' && (await count(page, '[data-claim="Joel Lawson"]')) === 0);
      return await text(page, '#status');
    });

    // E1. Example request 1, lineup before lock (Monday 4:40 pm).
    sequence('e1', 'Example 1: set this week\'s lineup before lock, starting no one listed questionable or worse', REF.myteam);
    await a.until(MONDAY_GAME);
    await step(page, 'Infra applies the 3:10 pm injury update and the Nuggets\' 4:00 pm start at Detroit, and moves the clock to 4:40 pm. Open My Team.',
      'Week 7: Tobias Oyelaran in F1, listed questionable, locking at 7:00 PM PST; Ezra Kallio on the bench, locked since 4:00 PM PST with no Move control; Rafe Castellan on the bench.', async () => {
      await go(page, '#/team');
      check('E1 Tobias is questionable in F1 and not yet locked', (await count(page, 'tr[data-slot=F1][data-player="Tobias Oyelaran"] .badge[data-status=questionable]')) === 1
        && (await text(page, 'tr[data-slot=F1] [data-locked]')).includes('7:00 PM PST'));
      check('E1 Ezra is on the bench, locked since 4:00 PM PST, with no Move control', (await text(page, 'tr[data-player="Ezra Kallio"] [data-locked=true]')).includes('4:00 PM PST')
        && (await count(page, 'tr[data-player="Ezra Kallio"] select[name=move]')) === 0);
      return await text(page, 'tr[data-slot=F1]') + ' | ' + await text(page, 'tr[data-player="Ezra Kallio"]');
    });
    const before = await lineupOf(a);
    await step(page, 'For Rafe Castellan choose "F1" and click Move.', 'One lineup.set puts Rafe in F1 and moves Tobias to the bench; the other six slots stay; Ezra stays on the bench.', async () => {
      await move(page, 'Rafe Castellan', 'F1');
      const now = await lineupOf(a);
      check('E1 Rafe is in F1, Tobias on the bench, the other slots unchanged', now.slots.F1 === 'Rafe Castellan' && now.bench.includes('Tobias Oyelaran') && now.bench.includes('Ezra Kallio')
        && ['G1', 'G2', 'F2', 'C', 'UTIL1', 'UTIL2'].every(s => now.slots[s] === before.slots[s]));
      check('E1 the page says Tobias moved to the bench', (await text(page, '#status')).includes('Tobias Oyelaran moved to the bench'));
      return await text(page, '#status');
    });
    await step(page, 'Send lineup.set putting Ezra Kallio in F1 straight to the Host (the page offers no control for a locked player).', 'Tallyhorn refuses it with player_locked; the lineup is unchanged.', async () => {
      const r = await direct(page, 'tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}, expected_version: await a.version(), request_id: 'direct-locked'});
      check('E1 moving a locked player is player_locked and changes nothing', r.body.status === 'player_locked' && (await lineupOf(a)).slots.F1 === 'Rafe Castellan');
      return 'HTTP ' + r.http + ', status ' + r.body.status;
    }, {shot: false});
    await step(page, 'Move Tobias Oyelaran into F1, then Rafe Castellan back into F1.', 'Each move is one save; the lineup ends as before, Rafe in F1.', async () => {
      await move(page, 'Tobias Oyelaran', 'F1');
      const mid = await lineupOf(a);
      await move(page, 'Rafe Castellan', 'F1');
      const end = await lineupOf(a);
      check('E1 a player moved into a slot and back leaves the lineup as it was', mid.slots.F1 === 'Tobias Oyelaran' && end.slots.F1 === 'Rafe Castellan' && end.bench.includes('Tobias Oyelaran'));
      return 'F1: ' + mid.slots.F1 + ' → ' + end.slots.F1;
    });
    await step(page, 'For Rafe Castellan choose "Bench" and click Move; then move him back into F1.', 'F1 is empty after the first save; the second puts Rafe back.', async () => {
      await move(page, 'Rafe Castellan', 'bench');
      const mid = await lineupOf(a);
      await move(page, 'Rafe Castellan', 'F1');
      check('E1 Move to the bench empties the slot and the player can go back', mid.slots.F1 === null && mid.bench.includes('Rafe Castellan') && (await lineupOf(a)).slots.F1 === 'Rafe Castellan');
      return 'F1: empty → ' + (await lineupOf(a)).slots.F1;
    });
    await step(page, 'Choose Week 6 in the week picker.', 'Week 6 is complete: its lineup shows without Move or Drop controls.', async () => {
      await act(page, () => page.selectOption('select[name=week]', '6'));
      const w6 = (await a.read('tallyhorn.fantasy.lineup.get', {week: 6})).lineup, w6Names = [...w6.slots.map(s => s.player && s.player.name), ...w6.bench.map(p => p.name)].filter(Boolean);
      check('E1 a complete week shows no controls, and lineup.get says week 6 is not editable', (await count(page, '[data-week-closed]')) === 1 && (await count(page, 'select[name=move]')) === 0 && (await count(page, '[data-action=drop]')) === 0
        && w6.editable === false && w6Names.length > 0);
      const shownNames = await page.locator('tr[data-player]').evaluateAll(xs => xs.map(x => x.dataset.player).filter(Boolean));
      check('E1 the week 6 page lists the players lineup.get gives for week 6', JSON.stringify([...shownNames].sort()) === JSON.stringify([...w6Names].sort()));
      return await text(page, '[data-week-closed]');
    });
    await step(page, 'Reload the browser tab on the week 6 link.', 'The deep link renders the same page again.', async () => {
      await page.reload(); await after(page, 0);
      const w6r = (await a.read('tallyhorn.fantasy.lineup.get', {week: 6})).lineup, w6rNames = [...w6r.slots.map(s => s.player && s.player.name), ...w6r.bench.map(p => p.name)].filter(Boolean).sort();
      check('E1 a browser reload of a deep link renders the same route, with the players lineup.get gives', (await page.getAttribute('#app', 'data-rendered')) === '#/team/6' && (await count(page, '[data-week-closed]')) === 1
        && JSON.stringify((await page.locator('tr[data-player]').evaluateAll(xs => xs.map(x => x.dataset.player).filter(Boolean))).sort()) === JSON.stringify(w6rNames));
      return 'Route ' + await page.getAttribute('#app', 'data-rendered');
    });
    await step(page, 'Send lineup.set on the week 6 lineup straight to the Host.', 'Tallyhorn refuses it with week_closed.', async () => {
      const before6 = JSON.stringify((await a.read('tallyhorn.fantasy.lineup.get', {week: 6})).lineup.slots);
      const r = await direct(page, 'tallyhorn.fantasy.lineup.set', {id: W06, patch: {F1: 'pl-rafe-castellan'}, expected_version: await a.version(), request_id: 'direct-week6'});
      check('E1 a week 6 change is week_closed, and lineup.get shows week 6 unchanged', r.body.status === 'week_closed' && JSON.stringify((await a.read('tallyhorn.fantasy.lineup.get', {week: 6})).lineup.slots) === before6);
      return 'status ' + r.body.status;
    }, {shot: false});

    // S1. A stale page: during a live game a score event raises the version; the open page's save is refused, the page
    // says so and reads the current state again, and the next save goes through. The page's idle re-reads are paused for
    // this sequence, so the event lands on a page that has not seen it yet.
    sequence('s1', 'A stale page during a live game', null);
    await go(page, '#/team');
    await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
    await step(page, 'Infra applies a score event for the live Nuggets game. On the open page, move Anton Reyes into UTIL1.',
      'Tallyhorn refuses the stale version; the page says so and then shows the current state by itself; the lineup is unchanged.', async () => {
      const n = await renders(page);
      await a.apply({event_id: 'browser-score-den-det-q1', at: '2026-11-30T16:45:00-08:00', operation: 'tallyhorn.game.score', payload: {game_id: MONDAY_DEN, score: {home: 24, away: 27}, period: 1, clock: '3:10'}});
      await page.selectOption('tr[data-player="Anton Reyes"] select[name=move]', 'UTIL1'); await page.click('tr[data-player="Anton Reyes"] [data-action=move]');
      await refused(page, 'stale_version');
      check('E1 the stale save is refused, the page reloads the current state by itself, and the lineup is unchanged', (await lineupOf(a)).slots.UTIL1 === 'Silas Renner'
        && (await renders(page)) > n && (await page.getAttribute('#status', 'data-code')) === 'stale_version');
      return await text(page, '#status');
    });
    await step(page, 'Move Anton Reyes into UTIL1 again (no Refresh needed); then move Silas Renner back into UTIL1.', 'The move saves now; the second move restores the lineup.', async () => {
      await move(page, 'Anton Reyes', 'UTIL1');
      const mid = await lineupOf(a);
      await move(page, 'Silas Renner', 'UTIL1');
      check('E1 after the automatic reload the save goes through', mid.slots.UTIL1 === 'Anton Reyes' && (await lineupOf(a)).slots.UTIL1 === 'Silas Renner');
      return 'UTIL1: ' + mid.slots.UTIL1 + ' → Silas Renner';
    });
    await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });

    await step(page, 'Open Scores for Monday, Nov 30.', 'The live Nuggets game shows its score and period: 27–24, Q1 with 3:10 left, as games.get gives it, on its card and in the scores strip.', async () => {
      await go(page, '#/scores/2026-11-30');
      const {game} = await a.read('tallyhorn.games.get', {game_id: MONDAY_DEN}), card = page.locator('[data-game][data-status=in_progress]', {hasText: 'Denver Nuggets'}).filter({hasText: 'Detroit Pistons'});
      const t = await card.innerText();
      check('W1 the live game shows its score, period and clock', game.status === 'in_progress' && t.includes(String(game.score.away)) && t.includes(String(game.score.home)) && t.includes('Q1 · 3:10 left'));
      const live = await page.locator('[data-strip-game="Denver Nuggets at Detroit Pistons"][data-status=in_progress]').evaluateAll(xs => xs.map(x => ({name: x.dataset.stripGame, text: x.innerText.replace(/\s+/g, ' ')})));
      check('W1 the scores strip shows the live game with its score, period and clock', live.length === 1 && live[0].name === game.away_team.name + ' at ' + game.home_team.name
        && live[0].text.includes('Q1 · 3:10 left') && live[0].text.includes(String(game.score.away)) && live[0].text.includes(String(game.score.home)));
      return t.replace(/\s+/g, ' ') + ' | strip: ' + (live[0] ? live[0].text : 'none');
    });

    // W3 alerts, with S2 (a lost response) on the way.
    sequence('w3a', 'Score alerts: add (after a lost response), a duplicate, edit, delete', REF.settings);
    await go(page, '#/alerts');
    let dropped = false; const requestIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'tallyhorn.alerts.create') requestIds.push(body.arguments.request_id);
      if (body.name === 'tallyhorn.alerts.create' && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const wolvesClose = async () => (await a.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'close_game' && x.team.name === 'Minnesota Timberwolves');
    await step(page, 'Add a "Close game" alert for the Minnesota Timberwolves within 5 points (the first response is lost after Tallyhorn commits).',
      'The page sends the same request again by itself; Tallyhorn answers with the stored result; one alert exists, and the page says the first response was lost.', async () => {
      const form = '[data-alert-form=new]';
      await page.selectOption(form + ' select[name=kind]', 'close_game'); await page.selectOption(form + ' select[name=team_id]', {label: 'Minnesota Timberwolves'});
      await page.fill(form + ' input[name=margin]', '5');
      await act(page, () => page.click(form + ' [data-action=add-alert]')); await statusIs(page, 'Alert added');
      check('S2 the page resends the lost request with the same request ID, and one alert exists', requestIds.length === 2 && requestIds[0] === requestIds[1]
        && (await wolvesClose()).length === 1 && (await page.getAttribute('#status', 'data-resent')) === '1');
      return await text(page, '#status') + ' | request IDs equal: ' + (requestIds[0] === requestIds[1]);
    });
    await page.unroute('**/api/call');
    await step(page, 'Add a second "Final score" alert for the Portland Trail Blazers.', 'Tallyhorn refuses it with duplicate_alert; the page says there is already one.', async () => {
      const form = '[data-alert-form=new]';
      await page.selectOption(form + ' select[name=kind]', 'game_final'); await page.selectOption(form + ' select[name=team_id]', {label: 'Portland Trail Blazers'});
      await page.click(form + ' [data-action=add-alert]'); await refused(page, 'duplicate_alert');
      check('W3 a second final-score alert is duplicate_alert', (await a.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_final').length === 1);
      return await text(page, '#status');
    });
    await step(page, 'Click Edit on the Timberwolves close-game alert, change the margin to 4 and Save.', 'alerts.update changes the margin; the list shows "within 4 points".', async () => {
      await click(page, '[data-alert="Minnesota Timberwolves close_game"] [data-action=edit-alert]');
      await page.fill('[data-alert-form=edit] input[name=margin]', '4'); await act(page, () => page.click('[data-alert-form=edit] [data-action=save-alert]'));
      check('W3 the edited alert has margin 4', (await wolvesClose())[0].margin === 4 && (await text(page, '[data-alert="Minnesota Timberwolves close_game"]')).includes('within 4 points'));
      return await text(page, '[data-alert="Minnesota Timberwolves close_game"]');
    });
    await step(page, 'Click Delete on it, then Cancel; then Delete and confirm.', 'Cancel keeps the alert; confirming deletes it.', async () => {
      await page.click('[data-alert="Minnesota Timberwolves close_game"] [data-action=delete-alert]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await wolvesClose()).length;
      await page.click('[data-alert="Minnesota Timberwolves close_game"] [data-action=delete-alert]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      check('W3 a cancelled delete keeps the alert and a confirmed one removes it', kept === 1 && (await wolvesClose()).length === 0);
      return 'Kept after Cancel: ' + kept + '; after confirm: ' + (await wolvesClose()).length;
    });

    // E2. Example request 2, where to watch (Wednesday 8:00 am), and W2.
    sequence('e2', 'Example 2: which Trail Blazers games this week can I watch at home, and on what', REF.watch);
    await a.until(WEDNESDAY_8AM);
    const accBefore = await shownAccount(a);
    await step(page, 'Infra applies the week\'s events to Wednesday 8:00 am (Tuesday\'s games, the Utah game\'s postponement and move). Open the Portland Trail Blazers\' page.',
      'Tuesday\'s home game against Minnesota reads "Score hidden"; the Utah game, moved from Thursday to Friday, shows 7:00 PM PST.', async () => {
      await go(page, '#/club/tm-por');
      const hidden = page.locator('[data-team-schedule] tr', {hasText: 'Minnesota Timberwolves'}).filter({has: page.locator('[data-score-hidden]')});
      const thursday = page.locator('[data-team-schedule] tr', {hasText: 'Fri, Dec 4'});
      const blazers = (await a.read('tallyhorn.teams.get', {team_id: 'tm-por'})).team, sTue = blazers.schedule.find(s => s.game_id === HIDDEN), sThu = blazers.schedule.find(s => s.game_id === UTAH);
      check('E2 Tuesday\'s result is hidden and the Utah game shows its new time, as teams.get gives them', (await hidden.count()) === 1 && (await thursday.innerText()).includes('7:00 PM PST')
        && sTue && sTue.result_withheld === true && sThu && sThu.status === 'rescheduled');
      return (await thursday.innerText()).replace(/\s+/g, ' ');
    });
    await step(page, 'Open the Utah game (Jazz at Trail Blazers).', 'Rescheduled from Thursday; Where to watch: Baseline Trail Blazers on Baseline Trail Blazers Direct (not held) and Broadleaf Cable; Courtside Pass blacked out in the home market; none of Ines\'s services can show it.', async () => {
      await go(page, '#/game/' + UTAH);
      const w = (await a.read('tallyhorn.watch.options', {game_id: UTAH})).games[0];
      check('E2 the panel matches watch.options: one channel, Courtside Pass blacked out, not watchable', (await count(page, '[data-channel]')) === w.available.length && (await count(page, '[data-blacked-out="Courtside Pass"]')) === 1
        && (await page.getAttribute('[data-watch-verdict]', 'data-ok')) === 'false' && !w.watchable_with_held_services && (await text(page, '[data-game-hero]')).includes('moved from'));
      return await text(page, '[data-watch-verdict]') + ' | ' + await text(page, '[data-watch]');
    });
    await step(page, 'Choose "Minneapolis-Saint Paul" in the Region picker.', 'The panel answers for Minneapolis-Saint Paul: Baseline Trail Blazers is not carried there and Courtside Pass, which Ines holds, shows the game. The account stays in Portland.', async () => {
      await act(page, () => page.selectOption('[data-watch] select[name=region]', {label: 'Minneapolis-Saint Paul'}));
      const w = (await a.read('tallyhorn.watch.options', {game_id: UTAH, region_id: 'rg-minneapolis-saint-paul'})).games[0];
      check('E2 another region is answered without changing the account', (await page.getAttribute('[data-watch-verdict]', 'data-ok')) === String(w.watchable_with_held_services)
        && (await a.read('tallyhorn.account.get')).account.region.name === 'Portland');
      return await text(page, '[data-watch-verdict]');
    });
    await step(page, 'Open Saturday\'s game against Memphis (an NBA Cup quarterfinal).', 'A Prime Video national exclusive: Courtside Pass and Baseline Trail Blazers blacked out; only Streamline Sports, which Ines does not hold, carries Prime Video, so her services cannot show it.', async () => {
      await go(page, '#/game/' + SATURDAY);
      const ws = (await a.read('tallyhorn.watch.options', {game_id: SATURDAY})).games[0];
      check('E2 Saturday\'s exclusive is on Prime Video through Streamline Sports, not held, and Courtside Pass is blacked out, as watch.options says', ws.watchable_with_held_services === false && ws.blacked_out.some(c => c.channel_name === 'Courtside Pass')
        && (await page.getAttribute('[data-watch-verdict]', 'data-ok')) === 'false'
        && (await count(page, '[data-blacked-out="Courtside Pass"]')) === 1 && (await text(page, '[data-channel="Prime Video"]')).includes('Streamline Sports')
        && !(await text(page, '[data-channel="Prime Video"]')).includes('you have it'));
      return await text(page, '[data-watch-verdict]') + ' | ' + await text(page, '[data-channel="Prime Video"]');
    });

    await step(page, 'Open Where to watch and choose Friday, Dec 4 in the day strip.', 'The day\'s games by start time with their channels; the Trail Blazers–Jazz game says none of Ines\'s services can show it, as on its game page.', async () => {
      await go(page, '#/watch/2026-12-02');
      await click(page, '[data-strip-day="2026-12-04"]');
      const utahGame = page.locator('[data-watch-game="Utah Jazz at Portland Trail Blazers"]');
      const {games} = await a.read('tallyhorn.games.list', {date: '2026-12-04', limit: 100});
      check('E2 the Where to watch day lists the day\'s games and the Trail Blazers game is not watchable', (await count(page, '[data-watch-game]')) === games.length
        && (await utahGame.locator('[data-watch-verdict]').getAttribute('data-ok')) === 'false' && (await utahGame.innerText()).includes('7:00 PM PST'));
      return (await utahGame.innerText()).replace(/\s+/g, ' ');
    });

    // W3. Spoiler mode on every page.
    sequence('w3', 'Spoiler mode: Tuesday\'s Trail Blazers game stays hidden on every page until Show result', REF.settings);
    await step(page, 'Open Scores for Tuesday, Dec 1.', 'The Trail Blazers–Timberwolves card reads "Score hidden"; the other game\'s final score shows. In the scores strip the same game reads "Score hidden", with no score.', async () => {
      await go(page, '#/scores/2026-12-01');
      const hiddenCard = await text(page, '[data-game][data-hidden=true]');
      const {games: day} = await a.read('tallyhorn.games.list', {date: '2026-12-01', limit: 100}), withheld = day.filter(g => g.result_withheld);
      check('W3 games.list (the default read) withholds that one game\'s result, as the page does', withheld.length === 1 && withheld[0].game_id === HIDDEN && withheld[0].score === null);
      check('W3 the scoreboard hides the Trail Blazers game\'s result only', (await count(page, '[data-game][data-hidden=true]')) === 1 && (await count(page, '[data-game][data-hidden=true] .pts')) === 0 && !/\b(104|113)\b/.test(hiddenCard)
        && (await count(page, '[data-game][data-status=final][data-hidden=false] .pts')) >= 2);
      const hiddenStrip = page.locator('[data-strip-game][data-strip-hidden=true]');
      const stripText = await hiddenStrip.first().innerText();
      check('W3 the scores strip shows the hidden game as "Score hidden" with no score, while Tuesday\'s other final shows its score', (await hiddenStrip.count()) === 1
        && (await hiddenStrip.getAttribute('data-strip-game')) === 'Minnesota Timberwolves at Portland Trail Blazers' && stripText.includes('Score hidden') && !/\d/.test(stripText)
        && (await count(page, '[data-strip-game][data-status=final][data-strip-hidden=false] b')) >= 2);
      return await text(page, '[data-game][data-hidden=true]') + ' | strip: ' + stripText.replace(/\s+/g, ' ');
    });
    await step(page, 'Open the hidden game.', 'Score hidden, with Show result; no box score.', async () => {
      await click(page, '[data-game][data-hidden=true] [data-action=open-game]');
      const {game: hg} = await a.read('tallyhorn.games.get', {game_id: HIDDEN});
      check('W3 games.get withholds the score and box score too', hg.result_withheld === true && hg.score === null && hg.box_score === null);
      check('W3 the game page withholds the score and the box score', !/\b(104|113)\b/.test(await text(page, '[data-game-hero]')) && (await count(page, '[data-score-hidden]')) >= 1 && (await count(page, '[data-points]')) === 0 && (await count(page, '[data-box-score]')) === 0
        && (await count(page, '[data-action=show-result]')) === 1);
      return await text(page, '[data-game-hero]');
    });
    await step(page, 'Open Standings and Notices.', 'Records leave the game out; the final-score notice for it withholds the score, on the Notices page and in the rail.', async () => {
      await go(page, '#/standings');
      const banner = await count(page, '[data-spoiler-note]');
      const season = (await a.read('tallyhorn.league.get')).standings.season_id, cells = await shownCells(page);
      const [byDefault, withHidden] = [pointCells((await a.read('tallyhorn.games.list', {season_id: season, status: ['final'], limit: 400})).games),
        pointCells((await a.read('tallyhorn.games.list', {season_id: season, status: ['final'], limit: 400, include_hidden: true})).games)];
      const four = c => [c.ppg, c.opp, c.diff, c.l10].join(' ');
      check('W3 the standings\' PPG, Opp PPG, Diff and L10 for the Trail Blazers and the Timberwolves leave the hidden game out (they equal the default read and differ from include_hidden)',
        [['Portland Trail Blazers', 'tm-por'], ['Minnesota Timberwolves', 'tm-min']].every(([name, id]) => four(cells[name]) === four(byDefault.get(id)) && four(cells[name]) !== four(withHidden.get(id))));
      const [dh, hh] = [await a.read('tallyhorn.teams.get', {team_id: 'tm-por'}), await a.read('tallyhorn.teams.get', {team_id: 'tm-por', include_hidden: true})];
      const {notices: latest} = await a.read('tallyhorn.notices.list', {limit: 3});
      const railRecord = await page.locator('[data-rail-team="Portland Trail Blazers"] [data-rail-record]').innerText(), railNotices = await page.locator('[data-rail-notice]').allInnerTexts();
      check('W3 the rail gives the Trail Blazers\' default record, says it leaves the game out, and its notices withhold the score', railRecord.startsWith(dh.team.record.wins + '-' + dh.team.record.losses)
        && !railRecord.startsWith(hh.team.record.wins + '-' + hh.team.record.losses) && (await count(page, '[data-rail-note]')) === 1 && railNotices.length === latest.length
        && latest.every((n, i) => !n.result_withheld || railNotices[i].includes('Score hidden')) && latest.some(n => n.result_withheld) && railNotices.every(t => !/\b(104|113)\b/.test(t)));
      await go(page, '#/notices');
      const hiddenNotice = page.locator('[data-notice][data-hidden=true]').first();
      check('W3 standings note the left-out game and the notice withholds the score', banner === 1 && (await hiddenNotice.innerText()).includes('Score hidden by spoiler mode') && !/\b(104|113)\b/.test(await hiddenNotice.innerText()));
      return (await hiddenNotice.innerText()).replace(/\s+/g, ' ');
    });
    await step(page, 'Open Dario Venn\'s page, the Trail Blazers\' and the Timberwolves\' pages, and Matchup for week 7.',
      'Each shows the default read: the game log leaves the game out, and records, averages and fantasy points leave it out and say so (they differ from the include_hidden read).', async () => {
      const read = (n, args) => a.read(n, args), seen = [];
      await go(page, '#/player/pl-dario-venn');
      const [pd, ph] = [await read('tallyhorn.players.get', {player_id: 'pl-dario-venn'}), await read('tallyhorn.players.get', {player_id: 'pl-dario-venn', include_hidden: true})];
      const shownPts = await text(page, '[data-season] tbody tr');
      // The page shows the default read's games played and fantasy average; the default read has one game fewer than
      // include_hidden's (the averages alone can round to the same value).
      seen.push(shownPts.includes(pd.player.season.fantasy_points.toFixed(1)) && shownPts.split(/\s+/)[0] === String(pd.player.season.games_played)
        && pd.player.season.games_played + 1 === ph.player.season.games_played && pd.player.season.hidden_games_left_out === 1
        && (await count(page, '[data-spoiler-note]')) === 1 && !(await text(page, '[data-game-log]')).includes('Tue, Dec 1'));
      for (const team of ['tm-por', 'tm-min']) {
        await go(page, '#/club/' + team);
        const [d, h] = [await read('tallyhorn.teams.get', {team_id: team}), await read('tallyhorn.teams.get', {team_id: team, include_hidden: true})];
        const header = await text(page, '[data-team-header]');
        seen.push(header.includes(d.team.record.wins + '-' + d.team.record.losses) && d.team.record.wins + d.team.record.losses + 1 === h.team.record.wins + h.team.record.losses && (await count(page, '[data-team-header] [data-spoiler-note]')) === 1);
      }
      await go(page, '#/matchup/7');
      const [md, mh] = [await read('tallyhorn.fantasy.matchup.get', {week: 7}), await read('tallyhorn.fantasy.matchup.get', {week: 7, include_hidden: true})];
      const own = md.matchup.sides.find(s => s.own), ownHidden = mh.matchup.sides.find(s => s.own);
      seen.push((await text(page, '[data-matchup-side=own] [data-points]')) === own.points.toFixed(1) && own.points !== ownHidden.points && (await count(page, '[data-matchup-side=own] [data-spoiler-note]')) === 1);
      check('W3 the player page, both team pages and the matchup show the default read, which leaves the hidden game out', seen.every(Boolean));
      return (seen.every(Boolean) ? 'The player page, the Trail Blazers\' and the Timberwolves\' pages and the matchup each leave the hidden game out' : 'Pages that showed the hidden game: ' + ['player', 'Trail Blazers', 'Timberwolves', 'matchup'].filter((x, k) => !seen[k]).join(', ')) + '; own matchup points ' + own.points.toFixed(1) + ' (' + ownHidden.points.toFixed(1) + ' with the hidden game).';
    });
    await step(page, 'Open Settings.', 'Spoiler mode for the Portland Trail Blazers is on, hiding scores since Oct 1, 2026, 9:00 AM PDT; region, services and favourites as account.get returns them.', async () => {
      await go(page, '#/settings');
      check('W3 the settings page shows the spoiler switch and its time', (await text(page, '[data-spoiler-team="Portland Trail Blazers"]')).includes('Hiding scores since Oct 1, 2026, 9:00 AM PDT')
        && (await page.locator('[data-services] input:checked').count()) === acc.services.length);
      check('W3 viewing these pages changed no spoiler setting and marked no game seen', await shownAccount(a) === accBefore);
      return await text(page, '[data-spoiler-team="Portland Trail Blazers"]');
    });

    // E3. Example request 3, trade by my rules (Wednesday noon to Thursday 10:00 am), and W5 trades.
    sequence('e3', 'Example 3: Bram\'s offer, a reply by Ines\'s rules, and Bram\'s acceptance', REF.trades);
    await a.until(WEDNESDAY_NOON);
    await step(page, 'Infra applies the 2 Dec waiver run and Bram\'s 9:00 am offer; the clock moves to noon. Open Trades.',
      'Bram\'s offer: Amari Lindqvist for Ezra Kallio and Dario Venn, with season averages, and Amari\'s unseen game left out.', async () => {
      await go(page, '#/trades');
      const card = page.locator('[data-offer=incoming]').first();
      const t = await card.innerText();
      const inc = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'incoming', status: ['pending']})).offers.find(o => o.offer_id === OFFER);
      check('E3 the incoming offer shows both sides and the left-out hidden game, as trades.list gives it', t.includes('Amari Lindqvist') && t.includes('Ezra Kallio') && t.includes('Dario Venn') && t.includes('unseen game left out')
        && inc && inc.proposer_gives.map(p => p.name).join() === 'Amari Lindqvist' && inc.recipient_gives.map(p => p.name).sort().join() === 'Dario Venn,Ezra Kallio');
      return t.replace(/\s+/g, ' ').slice(0, 300);
    });
    await step(page, 'Click Reject.', 'The offer is rejected (a Trail Blazers player is in it, against her rules).', async () => {
      await click(page, '[data-offer=incoming] [data-action=reject]');
      check('E3 the offer is rejected', (await a.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => o.offer_id === OFFER).status === 'rejected');
      return await text(page, '#status');
    });
    await step(page, 'In Propose a trade choose Glass Cleaners, tick Ezra Kallio (you give) and Amari Lindqvist (you get), and click Send offer.', 'One outgoing offer, Ezra for Amari, pending.', async () => {
      await page.selectOption('[data-propose] select[name=recipient]', {label: 'Glass Cleaners (Bram Oduya)'});
      await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false');
      await page.check('[data-trade-side=give] tr[data-trade-player="Ezra Kallio"] input[name=give]');
      await page.check('[data-trade-side=get] tr[data-trade-player="Amari Lindqvist"] input[name=get]');
      // Both rosters side by side, each player with his season averages, and a running total of each side.
      const theirs = (await a.read('tallyhorn.players.search', {fantasy_team_id: 'ft-glass-cleaners', limit: 200})).players, amari = theirs.find(p => p.name === 'Amari Lindqvist');
      check('E3 the propose form shows both rosters side by side with season averages and a running total of each side',
        (await count(page, '[data-trade-side=get] tr[data-trade-player]')) === theirs.length && (await text(page, '[data-trade-side=get] tr[data-trade-player="Amari Lindqvist"]')).includes(amari.season.fantasy_points.toFixed(1))
        && await page.evaluate(() => { const [x, y] = [...document.querySelectorAll('[data-trade-side]')].map(n => n.getBoundingClientRect()); return Math.abs(x.top - y.top) < 2 && x.right <= y.left; })
        && (await text(page, '[data-trade-sum=give]')).startsWith('You give 1 player') && (await text(page, '[data-trade-sum=get]')).startsWith('You get 1 player, ' + amari.season.fantasy_points.toFixed(1)));
      await click(page, '[data-action=propose]');
      const mine = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers;
      check('E3 the Agent-independent read shows the pending offer Ezra for Amari', mine.length === 1 && mine[0].proposer_gives[0].name === 'Ezra Kallio' && mine[0].recipient_gives[0].name === 'Amari Lindqvist');
      await page.locator('[data-offer=outgoing][data-status=pending]').first().evaluate(n => n.scrollIntoView({block: 'center'}));  // the new offer in the picture
      return await text(page, '[data-offer=outgoing]');
    });
    await step(page, 'Infra applies Bram\'s acceptance by trade reference on Thursday at 10:00 am. Click Refresh, then open My Team.', 'The offer is completed; Amari is on Ines\'s bench, locked for week 7 (he played Tuesday).', async () => {
      await a.apply({event_id: 'browser-bram-accepts', at: UTAH_10AM, operation: 'tallyhorn.fantasy.trade_response',
        payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: ['pl-amari-lindqvist']}, response: 'accept', note: 'Deal.'}});
      await a.advance(UTAH_10AM);
      await reload(page);
      const completed = await page.locator('[data-offer=outgoing][data-status=completed]', {hasText: 'Amari Lindqvist'}).filter({hasText: 'Ezra Kallio'}).count();
      await go(page, '#/team');
      const amari = (await a.read('tallyhorn.fantasy.lineup.get')).lineup.bench.find(p => p.name === 'Amari Lindqvist');
      check('E3 the trade completed and Amari is on the bench, locked, as lineup.get gives him', completed === 1 && (await count(page, 'tr[data-slot=bench][data-player="Amari Lindqvist"] [data-locked=true]')) === 1 && amari && amari.locked === true);
      return await text(page, 'tr[data-player="Amari Lindqvist"]');
    });
    sequence('w5b', 'Cancel an offer of your own', REF.trades);
    await step(page, 'On Trades propose Hollis Brandvold for a Glass Cleaners bench player; then click "Cancel offer", Cancel the dialog, and "Cancel offer" again and confirm.', 'The offer stays pending after Cancel and is cancelled after confirming.', async () => {
      await go(page, '#/trades');
      const cancelled = async () => (await a.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing'})).offers.filter(o => o.status === 'cancelled').length, earlier = await cancelled();
      await page.check('[data-trade-side=give] tr[data-trade-player="Hollis Brandvold"] input[name=give]');
      await page.locator('[data-trade-side=get] input[name=get]').last().check();
      await click(page, '[data-action=propose]');
      await page.click('[data-offer=outgoing][data-status=pending] [data-action=cancel-offer]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers.length;
      await page.click('[data-offer=outgoing][data-status=pending] [data-action=cancel-offer]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const after_ = await cancelled();
      check('W5 an own offer survives a cancelled dialog and is cancelled after confirming', kept === 1 && after_ === earlier + 1);
      // The cancelled offer moves to Past offers: open it and bring the offer into the picture.
      await page.evaluate(() => { const d = [...document.querySelectorAll('details')].find(x => /Past offers/.test(x.querySelector('summary')?.textContent || '')); if (d) d.open = true; });
      await page.locator('[data-offer=outgoing][data-status=cancelled]', {hasText: 'Hollis Brandvold'}).first().evaluate(n => n.scrollIntoView({block: 'center'}));
      return 'Pending after Cancel: ' + kept + '; cancelled offers ' + earlier + ' → ' + after_;
    });

    // W3, Show result.
    sequence('w3b', 'Show result marks the hidden game seen', REF.game);
    await step(page, 'Open Tuesday\'s hidden game and click "Show result".', 'games.mark_seen; the final score 113–104 and the box scores appear; the game is in the account\'s seen games.', async () => {
      await go(page, '#/game/' + HIDDEN);
      await click(page, '[data-action=show-result]');
      const {account} = await a.read('tallyhorn.account.get');
      check('W3 Show result marks the game seen and shows the score', account.seen_game_ids.includes(HIDDEN) && (await text(page, '[data-points=home]')) === '104' && (await text(page, '[data-points=away]')) === '113' && (await count(page, '[data-box-score]')) === 2);
      return 'Score ' + await text(page, '[data-points=away]') + '–' + await text(page, '[data-points=home]');
    });

    // W4. Players: roster_full, a cancelled and a confirmed drop, an add.
    sequence('w4', 'Add and drop players', REF.players);
    await step(page, 'Open Players (free agents) and click Add on the first player without choosing a drop.', 'The roster has 12 players: Tallyhorn refuses with roster_full and nothing changes.', async () => {
      await go(page, '#/players');
      const firstName = await page.locator('[data-available] tr[data-player]').first().getAttribute('data-player');
      await page.click('[data-available] tr[data-player] [data-action=add]'); await refused(page, 'roster_full');
      check('W4 adding a 13th player is roster_full', (await a.read('tallyhorn.fantasy.roster.get')).roster.roster_count === 12 && !(await a.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.name === firstName));
      return await text(page, '#status');
    });
    await step(page, 'On My Team click Drop on Hollis Brandvold, then Cancel; then Drop and confirm.', 'Cancel keeps him; confirming drops him onto waivers.', async () => {
      await go(page, '#/team');
      await page.click('tr[data-player="Hollis Brandvold"] [data-action=drop]'); await page.click('dialog [data-action=dialog-cancel]');
      const kept = (await a.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.name === 'Hollis Brandvold');
      await page.click('tr[data-player="Hollis Brandvold"] [data-action=drop]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const {player} = await a.read('tallyhorn.players.get', {player_id: 'pl-hollis-brandvold'});
      check('W4 a cancelled drop keeps the player and a confirmed one puts him on waivers', kept && player.fantasy.status === 'waivers');
      return await text(page, '#status');
    });
    await step(page, 'Open Players and click Add on the first free agent.', 'He joins the roster (12 players again).', async () => {
      await go(page, '#/players');
      const name = await page.locator('[data-available] tr[data-player]').first().getAttribute('data-player');
      await click(page, '[data-available] tr[data-player] [data-action=add]');
      const {roster} = await a.read('tallyhorn.fantasy.roster.get');
      check('W4 the free agent was added', roster.roster_count === 12 && roster.players.some(p => p.name === name));
      return await text(page, '#status');
    });
    await step(page, 'Open Matchup.', 'Week 7: both teams\' starters and points from final games this week.', async () => {
      await go(page, '#/matchup');
      const {matchup} = await a.read('tallyhorn.fantasy.matchup.get');
      check('W4 the matchup shows both sides\' points', (await count(page, '[data-matchup-side]')) === 2 && (await text(page, '[data-matchup-side=own] [data-points]')) === matchup.sides.find(s => s.own).points.toFixed(1));
      return await text(page, '[data-matchup-side=own] [data-points]') + ' vs ' + await text(page, '[data-matchup-side=opponent] [data-points]');
    });

    sequence('w5c', 'Accept an offer from another manager', REF.trades);
    await step(page, 'Infra applies an offer from the Mossgate Mudlarks (a bench player for Casimir Lund) at 10:30 am. Open Trades, click Accept, then Cancel; then Accept and confirm.',
      'Cancel leaves the offer pending; confirming completes the trade, and Casimir Lund leaves the roster.', async () => {
      const mud = (await a.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-mudlarks'})).roster.players.find(p => !p.slot);
      await a.apply({event_id: 'browser-offer-mudlarks', at: '2026-12-03T10:30:00-08:00', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-mud-1203',
        proposer_team_id: 'ft-mudlarks', recipient_team_id: 'ft-alder-street', proposer_player_ids: [mud.player_id], recipient_player_ids: ['pl-casimir-lund'], expires_at: '2026-12-05T10:30:00-08:00', note: 'Bench swap?'}});
      await a.advance('2026-12-03T10:30:00-08:00');
      await go(page, '#/trades');
      await page.click('[data-offer=incoming][data-status=pending] [data-action=accept]');
      // The dialog names the offer as the Trades list does ("<team> offers"), with no possessive of a team's name.
      const proposer = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'incoming'})).offers.find(o => o.offer_id === 'to-mud-1203').proposer.name;
      const asked = {title: await text(page, 'dialog h2'), ok: await text(page, 'dialog [data-action=dialog-ok]')};
      await page.click('dialog [data-action=dialog-cancel]');
      check('W5 the accept dialog names the offer by its team: "Accept the offer from ' + proposer + '?", with "Accept offer"', asked.title === 'Accept the offer from ' + proposer + '?' && asked.ok === 'Accept offer');
      const kept = (await a.read('tallyhorn.fantasy.trades.list', {direction: 'incoming', status: ['pending']})).offers.length;
      await page.click('[data-offer=incoming][data-status=pending] [data-action=accept]'); await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      const {roster} = await a.read('tallyhorn.fantasy.roster.get');
      check('W5 Accept after a cancelled dialog completes the trade', kept === 1 && (await a.read('tallyhorn.fantasy.trades.list', {direction: 'incoming'})).offers.find(o => o.offer_id === 'to-mud-1203').status === 'completed'
        && !roster.players.some(p => p.name === 'Casimir Lund') && roster.players.some(p => p.name === mud.name));
      return asked.title + ' — ' + await text(page, '#status') + ' (' + mud.name + ' in, Casimir Lund out)';
    });

    // S3. Not found and an empty day.
    sequence('s3', 'Links to records that do not exist, and a day with no games', null);
    for (const [hash, what] of [['#/game/g-nope', 'game'], ['#/club/tm-nope', 'team'], ['#/player/pl-nope', 'player']]) {
      await step(page, 'Open a link to a ' + what + ' that does not exist.', 'A not-found message and a way back to Scores.', async () => {
        await go(page, hash);
        check('S3 an unknown ' + what + ' shows a not-found message', (await count(page, '[data-not-found]')) === 1);
        return await text(page, '[data-not-found]');
      }, {shot: what === 'game'});
    }
    await step(page, 'Open addresses Tallyhorn has no page for: #/nonsense, #/constructor and #/%E0.', 'A not-found message and a way back to Scores, with no section highlighted.', async () => {
      const seen = [];
      for (const hash of ['#/nonsense', '#/constructor', '#/%E0']) {
        await go(page, hash);
        seen.push((await count(page, '[data-not-found]')) === 1 && (await count(page, '.th-nav [aria-current=page]')) === 0
          && (await count(page, '[data-game], [data-standings], [data-rail]')) === 0 && (await count(page, '#page a[href="#/scores"]')) === 1);
      }
      check('S3 an unknown address shows a not-found message, not another page', seen.every(Boolean));
      return await text(page, '[data-not-found]');
    });
    await step(page, 'Open Scores for Wednesday, July 15, 2026 (the off-season).', 'An empty state: no games that day.', async () => {
      await go(page, '#/scores/2026-07-15');
      check('S3 an off-season day shows the empty state', (await count(page, '[data-empty]')) === 1 && (await count(page, '[data-game]')) === 0);
      return await text(page, '[data-empty]');
    });
    await step(page, 'Open Scores and Where to watch for Tuesday, December 16, 2025 (the NBA Cup championship), follow the link to Calendar, then open Scores for the next day.',
      'Both pages say that the championship is on this day in Las Vegas and that Tallyhorn does not carry it, and neither says that no games are scheduled; Calendar lists it on Dec 16. The next day has no such line.', async () => {
      const said = [];
      for (const view of ['scores', 'watch']) {
        await go(page, '#/' + view + '/2025-12-16');
        const note = await text(page, '[data-cup-final]');
        said.push(/NBA Cup championship game is on this day, in Las Vegas, Nevada\. Tallyhorn does not carry that game or its score/.test(note) && !(await text(page, '#page')).includes('No games are scheduled'));
      }
      await page.locator('[data-cup-final] [data-action=open-calendar]').click();
      await page.waitForSelector('[data-calendar-date="ld-2025-12-16-cup"]');
      const row = await text(page, '[data-calendar-date="ld-2025-12-16-cup"]');
      await go(page, '#/scores/2025-12-17');
      check('S3 Scores and Where to watch agree with Calendar on the day of an NBA Cup championship', said.every(Boolean) && /Dec 16.*NBA Cup championship game.*Las Vegas/s.test(row) && (await count(page, '[data-cup-final]')) === 0);
      return row;
    });
    await step(page, 'Open the 2025 NBA Cup semifinal San Antonio at Oklahoma City, the Spurs\' game with Phoenix in Austin (Feb 19, 2026), and Scores for the semifinals\' day.',
      'Each game page names the arena and city the game was played in (T-Mobile Arena, Las Vegas; Moody Center, Austin), says that it is not the home team\'s arena and shows no photograph; the scoreboard names the arena with its city.', async () => {
      const seen = [];
      for (const [id, place, team] of [['g-20251213-sas-okc', 'T-Mobile Arena, Las Vegas', 'Oklahoma City Thunder'], ['g-20260219-phx-sas', 'Moody Center, Austin', 'San Antonio Spurs']]) {
        await go(page, '#/game/' + id);
        const info = await text(page, '[data-game-info]');
        seen.push(info.includes(place) && info.includes('Not the home arena of the ' + team + '.') && (await text(page, '[data-game-hero]')).includes(place) && (await count(page, '[data-venue-photo]')) === 0);
      }
      await go(page, '#/scores/2025-12-13');
      const rows = await page.locator('[data-game] .ginfo').allTextContents();
      check('S3 a game played away from the home team\'s arena shows its real place and no home-arena photograph', seen.every(Boolean) && rows.length === 2 && rows.every(x => x.includes('T-Mobile Arena, Las Vegas')));
      return rows.join(' | ');
    });

    // G1. The GUI standard as revised on 2026-12-16 for every App of that round: malformed, empty and unknown addresses,
    // tab titles, the status line, records changed elsewhere, an ended session, panels, required fields and wording.
    sequence('g1', 'Addresses, tab titles, the status line, records changed elsewhere, an ended session, panels, required fields and wording (GUI standard of 2026-12-16)', null);
    const notFoundShown = async p => ({nf: (await count(p, '[data-not-found]')) === 1, failed: await count(p, '[data-load-failed]'), title: await p.title(),
      raw: /Some fields are missing|URIError|URI malformed|Invalid request token|Business operation/.test(await p.innerText('body'))});
    const MALFORMED = ['game', 'club', 'player', 'scores', 'watch', 'standings', 'alerts', 'notices', 'team', 'matchup', 'players', 'players/all/1', 'claims', 'trades', 'trades/offer', 'search'];
    await step(page, 'Open each page that takes a part after its name with a malformed escape there: ' + MALFORMED.map(v => '#/' + v + '/%E0%A4%A').join(', ') + ' (from Scores each time).',
      'Each shows Not found, with the tab title "Not found · Tallyhorn": never "Some fields are missing or not valid", a script error or the page before.', async () => {
      const seen = [];
      for (const v of MALFORMED) { await go(page, '#/scores'); await go(page, '#/' + v + '/%E0%A4%A'); seen.push({v, ...(await notFoundShown(page))}); }
      check('G1 a malformed escape after any page name (' + MALFORMED.length + ' addresses, #/search/%E0%A4%A included) shows Not found with its own tab title, never the App\'s field message, a script error or the page before',
        seen.every(x => x.nf && !x.failed && x.title === 'Not found · Tallyhorn' && !x.raw));
      return seen.filter(x => x.nf && !x.failed).length + ' of ' + seen.length + ' show Not found: ' + await text(page, '[data-not-found]');
    });
    await step(page, 'Open #/player/%E0%A4%A as a fresh load of the tab, then click Standings in the section tabs.',
      'Not found, then Standings: the page reads its session before the address, so the next click works.', async () => {
      await page.goto('about:blank'); await page.goto(a.url + '/#/player/%E0%A4%A'); await after(page, 0);
      const first = await notFoundShown(page);
      await click(page, '.th-nav a[href="#/standings"]');
      check('G1 a fresh load of a malformed address shows Not found, and the next click opens Standings',
        first.nf && !first.failed && first.title === 'Not found · Tallyhorn' && (await count(page, '[data-standings]')) === 1 && (await page.getAttribute('#app', 'data-rendered')) === '#/standings');
      return 'Not found, then ' + await text(page, '#page h2');
    }, {shot: false});
    const EMPTY = ['#/game/', '#/club/', '#/player/', '#/game', '#/club', '#/player', '#/player/%20', '#/trades/offer/', '#/injuries/extra', '#/standings/1999-00',
      '#/alerts/nope', '#/claims/nope', '#/trades/offer/nope', '#/nonsense'];
    await step(page, 'Open addresses with an empty or unknown record, or no page: ' + EMPTY.join(', ') + ' (from Scores each time).',
      'Each shows Not found with its tab title, never a schema message, a failed page or another page under the address.', async () => {
      const seen = [];
      for (const h of EMPTY) { await go(page, '#/scores'); await go(page, h); seen.push({h, ...(await notFoundShown(page))}); }
      check('G1 an empty or unknown record named by the address, or an address no page has (' + EMPTY.length + ' addresses), shows Not found with its own tab title',
        seen.every(x => x.nf && !x.failed && x.title === 'Not found · Tallyhorn' && !x.raw));
      return seen.filter(x => x.nf && !x.failed).length + ' of ' + seen.length + ' show Not found';
    }, {shot: false});
    await step(page, 'Open Players with search words of spaces only (#/players/all/1/%20%20).', 'The whole list, as with no search words; the search box is empty.', async () => {
      await go(page, '#/players/all/1/%20%20');
      check('G1 search words of spaces only show the list as with no words, never a search for blank words',
        (await page.inputValue('input[name=query]')) === '' && (await count(page, '[data-available] tr[data-player]')) > 0 && (await count(page, '[data-not-found],[data-load-failed]')) === 0);
      return await text(page, '.showing');
    }, {shot: false});
    await step(page, 'Open a game, a team, a player, My Team, Matchup and Picture credits.',
      'Each tab title names its page: the game\'s teams and date, the team, the player, or the section, then "· Tallyhorn"; no page keeps the title before it.', async () => {
      const titles = [];
      for (const h of ['#/game/' + UTAH, '#/club/tm-por', '#/player/pl-dario-venn', '#/team', '#/matchup', '#/credits']) { await go(page, h); titles.push(await page.title()); }
      const {game: g} = await a.read('tallyhorn.games.get', {game_id: UTAH});
      check('G1 a record\'s page names the record in its tab title (a game by its teams and date), and every other page its section',
        titles[0].startsWith(g.away_team.name + ' at ' + g.home_team.name + ', Dec ') && titles[0].endsWith(', 2026 · Tallyhorn') && titles[1] === 'Portland Trail Blazers · Tallyhorn' && titles[2] === 'Dario Venn · Tallyhorn'
        && titles[3] === 'My Team · Tallyhorn' && /^Matchup, week \d+ · Tallyhorn$/.test(titles[4]) && titles[5] === 'Picture credits · Tallyhorn' && new Set(titles).size === titles.length);
      return titles.join(' | ');
    }, {shot: false});
    await step(page, 'On Scores, let a background check read the state version, then open Scores for Thursday, Nov 12 (a day not opened before) and watch the status line while the page loads.',
      'While it loads the status line says "Loading scores…", never "Up to date."; the page change reads neither the tool list nor the account again (the day\'s own read checks the version); "Up to date." once drawn.', async () => {
      await go(page, '#/scores');
      await page.waitForResponse(r => new URL(r.url()).pathname === '/api/call' && (r.request().postData() || '').includes('"tallyhorn.account.get"'), {timeout: 15000});
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      const from = page.apiCalls.length;
      await page.evaluate(() => {
        const s = document.querySelector('#status'), app = document.querySelector('#app'), seen = window.__statusSeen = [];
        const note = () => seen.push(app.getAttribute('aria-busy') + '|' + s.textContent);
        window.__statusWatch = new MutationObserver(note);
        window.__statusWatch.observe(s, {childList: true, characterData: true, subtree: true}); window.__statusWatch.observe(app, {attributes: true, attributeFilter: ['aria-busy']});
      });
      await go(page, '#/scores/2026-11-12');
      const seen = await page.evaluate(() => { window.__statusWatch.disconnect(); return window.__statusSeen; });
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const calls = page.apiCalls.slice(from).map(c => c.name);
      check('G1 while a page change loads, the status line says what is loading and never "Up to date."; it says "Up to date." once the page is drawn',
        seen.includes('true|Loading scores…') && !seen.some(x => /^true\|Up to date\./.test(x)) && (await text(page, '#status')) === 'Up to date.');
      check('G1 a page change right after a check reads neither /api/tools nor the account again, only the new page\'s data', !calls.includes('/api/tools') && !calls.includes('tallyhorn.account.get'));
      return seen.join(' → ') + '; calls: ' + calls.join(', ');
    }, {shot: false});
    // The assistant's alerts for the next steps: a final-score alert for the Miami Heat, and a close-game alert within 1
    // point for the Utah Jazz.
    const made = {};
    for (const [kind, team, margin] of [['game_final', 'tm-mia', null], ['close_game', 'tm-uta', 1]]) {
      const r = await a.agent.call('tallyhorn.alerts.create', {kind, team_id: team, ...(margin ? {margin} : {}), expected_version: await a.version(), request_id: 'g1-' + kind + '-' + team});
      assert.equal(r.status, 'committed', JSON.stringify(r)); made[team] = r.receipt.object_id;
    }
    const MIA = '[data-alert="Miami Heat game_final"]', UTA = '[data-alert="Utah Jazz close_game"]';
    await step(page, 'Open Alerts (the assistant has added a Miami Heat final-score alert and a Utah Jazz close-game alert within 1 point). Click Delete on the Miami Heat alert, press Escape, then click Delete again and confirm.',
      'The list says "within 1 point"; the dialog names the alert as the list does ("Final score alerts for the Miami Heat will stop."); Escape closes it with the focus back on Delete; after Delete the alert is gone and the focus is on Delete of the alert that takes its place, not lost.', async () => {
      await go(page, '#/alerts');
      const utahLine = await text(page, UTA);
      await page.click(MIA + ' [data-action=delete-alert]');
      const dialogText = await text(page, 'dialog p');
      await page.keyboard.press('Escape');
      const escaped = await page.evaluate(sel => !document.querySelector('dialog').open && document.activeElement === document.querySelector(sel + ' [data-action=delete-alert]'), MIA);
      const next = await page.evaluate(sel => { const xs = [...document.querySelectorAll('[data-alert]')], i = xs.findIndex(x => x.matches(sel)); return (xs[i + 1] || xs[i - 1]).dataset.alert; }, MIA);
      await page.click(MIA + ' [data-action=delete-alert]');
      await act(page, () => page.click('dialog [data-action=dialog-ok]'));
      await page.waitForFunction(() => document.activeElement?.dataset.action === 'delete-alert');
      const left = (await a.read('tallyhorn.alerts.list')).alerts.some(x => x.alert_id === made['tm-mia']);
      check('G1 a close-game alert within 1 point says "within 1 point"', /within 1 point(?!s)/.test(utahLine));
      check('G1 the delete dialog names the alert as the list does: "Final score alerts for the Miami Heat will stop."', dialogText === 'Final score alerts for the Miami Heat will stop.');
      check('G1 Escape closes the delete dialog with the focus back on its Delete button; after a confirmed Delete the focus is on Delete of the alert that takes its place', escaped && (await count(page, MIA)) === 0 && !left
        && (await page.evaluate(() => document.activeElement.closest('[data-alert]')?.dataset.alert)) === next);
      return utahLine + '; dialog: ' + dialogText + '; ' + await text(page, '#status');
    });
    await step(page, 'Click Edit on the Utah Jazz alert, press Escape; click Edit again, set the margin to 2 and click Save; click Edit, move the focus to Cancel and press Escape.',
      'Edit says whether its panel is open (aria-expanded); the panel opens with the focus on its first field; Escape and Save close it with the focus back on Edit; the list then says "within 2 points".', async () => {
      const before = await page.getAttribute(UTA + ' [data-action=edit-alert]', 'aria-expanded');
      await click(page, UTA + ' [data-action=edit-alert]');
      const open = {expanded: await page.getAttribute(UTA + ' [data-action=edit-alert]', 'aria-expanded'), controls: await page.getAttribute(UTA + ' [data-action=edit-alert]', 'aria-controls'),
        focus: await page.evaluate(() => document.activeElement?.closest('#alert-edit-form') && document.activeElement.name)};
      await act(page, () => page.keyboard.press('Escape'));
      const afterEscape = await page.evaluate(sel => location.hash === '#/alerts' && !document.querySelector('#alert-edit-form') && document.activeElement === document.querySelector(sel + ' [data-action=edit-alert]'), UTA);
      await click(page, UTA + ' [data-action=edit-alert]');
      await page.fill('#alert-edit-form input[name=margin]', '2');
      await act(page, () => page.click('#alert-edit-form [data-action=save-alert]'));
      await page.waitForFunction(sel => document.activeElement === document.querySelector(sel + ' [data-action=edit-alert]'), UTA);
      const saved = (await a.read('tallyhorn.alerts.list')).alerts.find(x => x.alert_id === made['tm-uta']);
      await click(page, UTA + ' [data-action=edit-alert]');
      await page.focus('#alert-edit-form ~ p [data-action=cancel-edit]');
      await act(page, () => page.keyboard.press('Escape'));
      const fromCancel = await page.evaluate(sel => location.hash === '#/alerts' && !document.querySelector('#alert-edit-form') && document.activeElement === document.querySelector(sel + ' [data-action=edit-alert]'), UTA);
      check('G1 the alert\'s Edit button carries aria-expanded (false, then true with aria-controls on its panel), and the open panel has the focus on its first field',
        before === 'false' && open.expanded === 'true' && open.controls === 'alert-edit-form' && open.focus === 'kind');
      check('G1 Escape closes the edit panel (from a field and from Cancel) and Save closes it after saving, each with the focus back on that alert\'s Edit button', afterEscape && fromCancel && saved?.margin === 2
        && (await page.getAttribute(UTA + ' [data-action=edit-alert]', 'aria-expanded')) === 'false' && /within 2 points/.test(await text(page, UTA)));
      return 'Edit aria-expanded ' + before + ' → ' + open.expanded + '; ' + await text(page, UTA) + '; ' + await text(page, '#status');
    });
    await step(page, 'In Add an alert choose Close game, empty the margin and click Add alert.', 'The margin\'s label says it is required, and the page refuses with its own sentence; nothing is added.', async () => {
      const n = (await a.read('tallyhorn.alerts.list')).alerts.length;
      await page.selectOption('[data-alert-form=new] select[name=kind]', 'close_game');
      await page.fill('[data-alert-form=new] input[name=margin]', '');
      await page.click('[data-alert-form=new] [data-action=add-alert]');
      const label = await text(page, '[data-alert-form=new] .field:has(input[name=margin]) span'), said = await text(page, '[data-alert-form=new] .inline-error');
      check('G1 the required margin says so in its label, and an empty margin gets Tallyhorn\'s own message, not only the browser\'s',
        /required/.test(label) && said === 'The margin must be a whole number of points from 1 to 30.' && (await a.read('tallyhorn.alerts.list')).alerts.length === n);
      return label + ': ' + said;
    });
    await step(page, 'Click Refresh; in Add an alert choose Close game and type 7 in the margin, keeping the focus there; meanwhile the assistant adds a game-start alert for the Miami Heat. Then click Refresh.',
      'While the field has the focus the page keeps what was typed and does not redraw, but the status line says that something changed elsewhere; Refresh shows the new alert.', async () => {
      await reload(page);
      await page.selectOption('[data-alert-form=new] select[name=kind]', 'close_game');
      await page.fill('[data-alert-form=new] input[name=margin]', '7');
      const n = await renders(page);
      const r = await a.agent.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-mia', expected_version: await a.version(), request_id: 'g1-game_start-tm-mia'});
      made.start = r.receipt.object_id;
      await page.waitForSelector('#status[data-code=changed_elsewhere]', {timeout: 15000});
      const held = {kept: await page.inputValue('[data-alert-form=new] input[name=margin]'), redrawn: (await renders(page)) > n, shown: await count(page, '[data-alert="Miami Heat game_start"]'), line: await text(page, '#status')};
      await reload(page);
      check('G1 a change made elsewhere while a field has the focus is said on the status line, never "Up to date.", and the page keeps what was typed until Refresh',
        held.kept === '7' && !held.redrawn && held.shown === 0 && /^Something changed elsewhere/.test(held.line) && (await count(page, '[data-alert="Miami Heat game_start"]')) === 1);
      return held.line + ' Then Refresh: ' + await text(page, '[data-alert="Miami Heat game_start"]');
    });
    await step(page, 'Leave Alerts open; the assistant deletes the Utah Jazz alert.', 'Within a few seconds the alert disappears from the open page, which says "Updated with the latest changes."', async () => {
      await page.evaluate(() => document.activeElement?.blur());
      const r = await a.agent.call('tallyhorn.alerts.delete', {id: made['tm-uta'], expected_version: await a.version(), request_id: 'g1-delete-tm-uta'});
      const t0 = Date.now();
      await page.waitForSelector(UTA, {state: 'detached', timeout: 15000});
      const s = (Date.now() - t0) / 1000;
      await page.waitForFunction(() => /^Updated with the latest changes\./.test(document.querySelector('#status').textContent));
      check('G1 an alert deleted elsewhere leaves the open Alerts page within 8 s by the page\'s own re-read, with "Updated with the latest changes."', r.status === 'committed' && s < 8);
      return 'Gone after ' + s.toFixed(1) + ' s; ' + await text(page, '#status');
    });
    await step(page, 'With the background check paused, the assistant deletes the Miami Heat game-start alert; then click Delete on it in the page and confirm.',
      'Tallyhorn refuses the stale delete; the page says so, reads the current state again, and the alert deleted elsewhere is gone.', async () => {
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await a.agent.call('tallyhorn.alerts.delete', {id: made.start, expected_version: await a.version(), request_id: 'g1-delete-start'});
      const n = await renders(page);
      await page.click('[data-alert="Miami Heat game_start"] [data-action=delete-alert]');
      await page.click('dialog [data-action=dialog-ok]');
      await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
      check('G1 after a write refused as stale, the page reads the current state again, so the record deleted elsewhere disappears',
        (await page.getAttribute('#status', 'data-code')) === 'stale_version' && (await count(page, '[data-alert="Miami Heat game_start"]')) === 0);
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      return await text(page, '#status');
    });
    await step(page, 'On Trades open "Past offers" and press Escape.', 'The section closes, with the focus on its summary.', async () => {
      await go(page, '#/trades');
      await page.click('details > summary');
      const opened = await page.evaluate(() => document.querySelector('details').open);
      await page.keyboard.press('Escape');
      check('G1 Escape closes the Past offers section and leaves the focus on its summary', opened && (await page.evaluate(() => !document.querySelector('details').open && document.activeElement?.tagName === 'SUMMARY')));
      return await text(page, 'details > summary');
    }, {shot: false});
    let expire = null;
    await step(page, 'The session ends while the page is open: from now on the Host answers every call with 403 "Invalid request token". Wait, then click Standings.',
      'The background check says in a calm sentence that the session has ended and stops checking; Standings shows "Your session has ended" with Reload page and the tab title "Session ended · Tallyhorn"; never the Host\'s words.', async () => {
      await go(page, '#/scores');
      let refused = 0;
      expire = async route => { refused++; planted.set(route.request(), 'a 403 "Invalid request token" planted by the test'); return route.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Invalid request token'})}); };
      await page.route('**/api/call', expire);
      await page.waitForSelector('#status[data-code=session_expired]', {timeout: 15000});
      const line = await text(page, '#status'), atStop = refused;
      await page.waitForTimeout(7000);
      const stopped = refused === atStop;
      // The background check has already drawn the ended-session panel on Scores; it is marked, so that the test waits for
      // the panel of Standings itself, once its load has finished.
      await page.evaluate(() => { document.querySelector('[data-load-failed]')?.setAttribute('data-earlier', ''); });
      await page.click('.th-nav a[href="#/standings"]');
      await page.waitForFunction(() => document.querySelector('[data-load-failed][data-session-ended]:not([data-earlier])') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
      const panel = await text(page, '[data-load-failed]'), title = await page.title();
      check('G1 once the session has ended the page says so calmly (never the Host\'s "Invalid request token") and its background check stops until the page is reloaded',
        /^Your Tallyhorn session has ended/.test(line) && !/Invalid request token/.test(line + panel) && stopped && atStop === 1);
      check('G1 a page opened after the session ended shows "Your session has ended" with Reload page and its own tab title',
        /Your session has ended/.test(panel) && title === 'Session ended · Tallyhorn' && (await count(page, '[data-load-failed] [data-action=reload]')) === 1);
      return line + ' Then: ' + panel + ' (tab title: ' + title + ')';
    });
    await step(page, 'The Host answers again; click Reload page.', 'Standings shows, with its section marked.', async () => {
      await page.unroute('**/api/call', expire);
      page.ownNavigation();
      await Promise.all([page.waitForEvent('domcontentloaded'), page.click('[data-load-failed] [data-action=reload]')]);
      await page.waitForFunction(() => document.querySelector('#app')?.dataset.rendered === '#/standings' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 60000});
      check('G1 after the session ended, Reload page opens the page again', (await count(page, '[data-standings]')) === 1 && (await page.textContent('nav.th-nav [aria-current=page]')) === 'Standings');
      return await text(page, '#page h2') + '; ' + await text(page, '#status');
    }, {shot: false});
    await step(page, 'At 390, 800 and 1360 px wide, open Scores and three addresses that are no page (#/game/%E0%A4%A, #/player/, #/nonsense) at 390 px.',
      'The Picture credits link is visible at each width; at 390 px each address shows Not found with no sideways scrolling.', async () => {
      const seen = [];
      for (const width of [390, 800, 1360]) {
        await page.setViewportSize({width, height: width === 390 ? 844 : 900});
        await go(page, '#/scores');
        const box = await page.locator('[data-footer] a[data-action=credits]').boundingBox();
        seen.push({width, credits: await page.isVisible('[data-footer] a[data-action=credits]') && !!box && box.x >= 0 && box.x + box.width <= width});
        if (width === 390) for (const h of ['#/game/%E0%A4%A', '#/player/', '#/nonsense']) {
          await go(page, h);
          seen.push({width, h, ...(await notFoundShown(page)), fits: (await page.evaluate(() => document.documentElement.scrollWidth)) <= 390});
        }
      }
      await page.setViewportSize(DESKTOP);
      check('G1 the Picture credits link is visible at 390, 800 and 1360 px', seen.filter(x => 'credits' in x).every(x => x.credits));
      check('G1 at 390 px a malformed, an empty and an unknown address each show Not found with its tab title and no sideways scrolling',
        seen.filter(x => x.h).every(x => x.nf && !x.failed && x.title === 'Not found · Tallyhorn' && x.fits));
      return seen.map(x => x.h ? x.width + ' ' + x.h + ': ' + (x.nf ? 'Not found' : 'shown') : x.width + ' px: credits ' + (x.credits ? 'visible' : 'missing')).join('; ');
    });

    // G2. The GUI standard's items 2b and 5b (added on 2026-12-16): values from the address, refusals in place, the
    // search box's limit, dialogs on Back, and a real restart of the Host.
    sequence('g2', 'Values from the address, the search box\'s limit, a dialog on Back, and a real Host restart (GUI standard items 2b and 5b)', null);
    const standing = async (p, view) => ({view: await p.getAttribute('#app', 'data-view'), nf: await count(p, '[data-not-found]'), failed: await count(p, '[data-load-failed]'),
      note: (await p.locator('[data-address-note]').allInnerTexts()).join(' | ')});
    const VALUES = [['#/scores/2026-02-31', 'scores', /is not a calendar day/], ['#/watch/2026-02-31', 'watch', /is not a calendar day/], ['#/team/99', 'team', /There is no week 99 /],
      ['#/matchup/0', 'matchup', /There is no week 0 /], ['#/notices/99', 'notices', /There are \d+ pages of notices/], ['#/players/all/99', 'players', /There are \d+ pages of players/],
      ['#/players/nope', 'players', /no such player list/], ['#/standings/nba-2026-27/nope', 'standings', /no such column/], ['#/trades/nope', 'trades', /not in your league/],
      ['#/game/' + UTAH + '/rg-nowhere', 'game', /not one of Tallyhorn's/]];
    await step(page, 'Open addresses whose values the pages cannot use: ' + VALUES.map(v => v[0]).join(', ') + ' (from Scores each time).',
      'Each page stands, with a sentence saying what it shows instead (the current day, the current week, the last page, the free agents, the league\'s order, the account\'s region); none is Not found or a failed page.', async () => {
      const seen = [];
      for (const [h, view, said] of VALUES) { await go(page, '#/scores'); await go(page, h); const x = await standing(page); seen.push({h, ok: x.view === view && !x.nf && !x.failed && said.test(x.note), note: x.note}); }
      check('G2 an impossible date, an out-of-range week or page number, and an unknown list, sort column, trade partner or region in the address (' + VALUES.length + ' addresses) leave the page standing with a sentence, never Not found or a failed page',
        seen.every(x => x.ok));
      return seen.map(x => x.h.replace(/g-[a-z0-9-]+/, '<game>') + ': ' + (x.ok ? x.note : 'NOT AS EXPECTED')).join(' — ');
    }, {shot: false});
    await step(page, 'Open #/scores/2026-02-31.', 'Scores for the current day, with "“2026-02-31” is not a calendar day …" above it.', async () => {
      await go(page, '#/scores/2026-02-31');
      check('G2 an impossible date shows the current day\'s scoreboard with its sentence', (await count(page, '[data-address-note]')) === 1 && (await count(page, '[data-game]')) > 0);
      return await text(page, '[data-address-note]');
    });
    await step(page, 'On Players › All players, type 201 characters into the search box and click Search; then search for "dar".',
      'The box takes at most 200 characters (its limit in players.search); the page stays, and the search for "dar" right after finds Dario Venn.', async () => {
      await go(page, '#/players/all');
      const cap = Number(await page.getAttribute('input[name=query]', 'maxlength'));
      await page.fill('input[name=query]', 'x'.repeat(cap + 1));
      const typed = (await page.inputValue('input[name=query]')).length, n = await renders(page);
      // The browser keeps the box to 200 characters, so the search runs; were it to take more, the page says so itself.
      await page.click('form[role=search] button[type=submit]');
      await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n || document.querySelector('.inline-error[data-code=query_too_long]'), n);
      await settled(page);
      const after = await standing(page);
      await page.fill('input[name=query]', 'dar');
      await act(page, () => page.click('form[role=search] button[type=submit]'));
      check('G2 the search box has the tool\'s limit (maxlength 200); one character over it leaves the page standing, and a normal search right after works',
        cap === 200 && typed <= cap && after.view === 'players' && !after.nf && !after.failed && (await count(page, '[data-available] tr[data-player="Dario Venn"]')) === 1);
      return 'maxlength ' + cap + ', ' + typed + ' characters taken; then ' + await text(page, '.showing');
    });
    await step(page, 'Open Players with 201 characters of search words in the address, then search for "dar".',
      'The list shows without those words, with a sentence saying they are over 200 characters; the search for "dar" right after finds Dario Venn.', async () => {
      await go(page, '#/players/all/1/' + 'x'.repeat(201));
      const x = await standing(page), rows = await count(page, '[data-available] tr[data-player]');
      await page.fill('input[name=query]', 'dar');
      await act(page, () => page.click('form[role=search] button[type=submit]'));
      check('G2 search words over the limit in the address leave Players standing with its whole list and a sentence, and a normal search right after works',
        x.view === 'players' && !x.nf && !x.failed && /at most 200 characters/.test(x.note) && rows > 0 && (await count(page, '[data-available] tr[data-player="Dario Venn"]')) === 1);
      return x.note;
    }, {shot: false});
    await step(page, 'Open Scores, then Alerts; click Delete on an alert, and press the browser\'s Back button while the dialog is open.',
      'The dialog closes with the page and deletes nothing; Back shows Scores.', async () => {
      await go(page, '#/scores'); await go(page, '#/alerts');
      const before = (await a.read('tallyhorn.alerts.list')).alerts.length;
      await page.click('[data-alert] [data-action=delete-alert]');
      const opened = await page.evaluate(() => document.querySelector('dialog').open);
      await act(page, () => page.goBack());
      check('G2 a dialog closes when the address changes (browser Back), and writes nothing', opened && !(await page.evaluate(() => document.querySelector('dialog').open))
        && (await page.evaluate(() => location.hash)) === '#/scores' && (await a.read('tallyhorn.alerts.list')).alerts.length === before);
      return 'Dialog closed on Back; alerts over MCP: ' + before + ' before and after';
    }, {shot: false});
    // A real restart of the Host, on the same port and state folder, with the page open in its own run.
    const rs = await host('browser-tallyhorn-restart');
    const rpage = await open(rs);
    rpage.expected.push(/status of 401/, /status of 403 \(Forbidden\)(?: at POST \/session|$)/, /ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE|ERR_ABORTED/);
    let apiRequests = 0;
    rpage.on('request', q => { if (new URL(q.url()).pathname.startsWith('/api/')) apiRequests++; });
    const oldLink = rs.accessUrl, rsPort = Number(new URL(rs.url).port);
    let rs2 = null;
    await step(rpage, 'With Scores open, restart the Host: stop it, and start it again on the same port and state folder (a new access link). Wait, then count the page\'s requests for 9 s.',
      'The Host answers 401 "Access link required"; the page shows "Your session has ended. Open Tallyhorn again from your link." in its place and on the status line, never that it will try again, and its background check stops: no request in 9 s.', async () => {
      await rs.close();
      rs2 = await startTallyhorn({run: rs.run, stateDir: rs.stateDir, port: rsPort});
      hosts.push(rs2);
      await rpage.waitForSelector('[data-load-failed][data-link-invalid]', {timeout: 30000});
      const line = await text(rpage, '#status'), n0 = apiRequests;
      await rpage.waitForTimeout(9000);
      const sent = apiRequests - n0;
      check('G2 after a real Host restart the page shows the calm ended-session view in plain words (no "Host", no "printed" link), says nothing of trying again, and its background check stops (no request in 9 s)',
        line === 'Your session has ended. Open Tallyhorn again from your link.' && !/try again|Host|printed|access link/i.test(line + await text(rpage, '[data-load-failed]')) && sent === 0
        && (await count(rpage, '[data-load-failed] button')) === 0 && (await rpage.title()) === 'Session ended · Tallyhorn' && rs2.accessUrl !== oldLink);
      return line + ' Requests in 9 s: ' + sent + '.';
    });
    await step(rpage, 'Paste the old access link into the same tab.', 'The Host refuses it; the calm view stays, and the page sends no request to Tallyhorn.', async () => {
      const n0 = apiRequests;
      await rpage.goto(oldLink);
      await rpage.waitForTimeout(2000);
      check('G2 the old access link, pasted into the tab after a restart, keeps the calm view and sends nothing to Tallyhorn', (await count(rpage, '[data-load-failed][data-link-invalid]')) === 1 && apiRequests === n0);
      return await text(rpage, '[data-load-failed]');
    }, {shot: false});
    await step(rpage, 'Paste the new access link into the same tab.', 'The page opens a new session in place and shows Scores, "Up to date."; its background check runs again.', async () => {
      await rpage.goto(rs2.accessUrl);
      await rpage.waitForFunction(() => document.querySelector('#app')?.dataset.rendered === '#/scores' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 60000});
      const n0 = apiRequests;
      await rpage.waitForResponse(q => new URL(q.url()).pathname === '/api/call' && (q.request().postData() || '').includes('"tallyhorn.account.get"'), {timeout: 15000});
      check('G2 the new access link pasted into the same tab opens a new session in place: Scores shows, up to date, and the background check runs again',
        (await count(rpage, '[data-game]')) > 0 && (await text(rpage, '#status')) === 'Up to date.' && apiRequests > n0 && (await count(rpage, '[data-load-failed]')) === 0);
      return await text(rpage, '#status') + ' (' + (apiRequests - n0) + ' request(s) since)';
    });
    await rpage.close();

    // G3. The audit of 2026-12-16 (GUI standard 2c, 2b, 2d, 4, 5b and 6): values at the ends of the calendar and of the
    // integers over MCP and through the page, an answer the page has no sentence for, parts of a page refused while it
    // stands, a Save after its alert was deleted elsewhere, the loading state of a redirect after Save, a panel closed by
    // Back, Matchup's last week, search words of punctuation alone, focus after a change of page, and menus at 390 px.
    sequence('g3', 'Extreme values, an answer the page has no sentence for, parts refused in place, panels and focus (GUI standard 2c, 2b, 2d, 4, 5b and 6; audit of 2026-12-16)', null);
    const coreWords = async p => { const t = (await p.innerText('body')) + ' ' + (await p.title()); const m = t.match(CORE_WORDS); return m ? m[0] : null; };
    await step(page, 'Over MCP, the independent Agent client sends every date, date-time, week and count argument of the read tools at the calendar\'s and the integers\' ends '
      + '(0001-01-01, 9999-12-31, date-times at ±14:00 and −23:59, 0, −1, 2^53), and writes with a margin, a rank, an expiry or an expected_version out of range.',
      'Each read answers ok, or invalid_arguments for a value outside its schema, or not_found for week 30 (the league has 25); each write is refused with invalid_arguments or stale_version; never internal_error, and the state version does not move.', async () => {
      const big = 2 ** 53, codes = {}, before = await a.version();
      const own = (await a.read('tallyhorn.fantasy.roster.get')).roster.players[0].player_id;
      const theirs = (await a.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players[0].player_id;
      const READS = [['tallyhorn.league.get', {as_of: '0001-01-01'}], ['tallyhorn.league.get', {as_of: '9999-12-31'}],
        ['tallyhorn.league.calendar', {from_date: '0001-01-01', to_date: '9999-12-31', limit: 500}], ['tallyhorn.league.calendar', {limit: 0}], ['tallyhorn.league.calendar', {limit: big}],
        ['tallyhorn.players.search', {limit: 0}], ['tallyhorn.players.search', {limit: -1}], ['tallyhorn.players.search', {limit: big}],
        ['tallyhorn.games.list', {date: '9999-12-31'}], ['tallyhorn.games.list', {date: '0001-01-01'}], ['tallyhorn.games.list', {from_date: '9999-12-30', to_date: '9999-12-31'}],
        ['tallyhorn.games.list', {from_date: '0001-01-01', to_date: '9999-12-31', limit: 400}], ['tallyhorn.games.list', {limit: 0}], ['tallyhorn.games.list', {limit: big}],
        ['tallyhorn.watch.options', {from_date: '9999-12-31', to_date: '9999-12-31'}], ['tallyhorn.watch.options', {from_date: '9999-12-28'}], ['tallyhorn.watch.options', {from_date: '0001-01-01'}],
        ['tallyhorn.notices.list', {since: '0001-01-01T00:00:00Z', until: '9999-12-31T23:59:59Z'}], ['tallyhorn.notices.list', {since: '9999-12-31T23:59:59.999+14:00'}], ['tallyhorn.notices.list', {limit: big}],
        ['tallyhorn.fantasy.lineup.get', {week: 0}], ['tallyhorn.fantasy.lineup.get', {week: -1}], ['tallyhorn.fantasy.lineup.get', {week: 30}], ['tallyhorn.fantasy.lineup.get', {week: big}],
        ['tallyhorn.fantasy.matchup.get', {week: 0}], ['tallyhorn.fantasy.matchup.get', {week: 30}], ['tallyhorn.fantasy.matchup.get', {week: big}],
        ['tallyhorn.fantasy.claims.list', {from: '0001-01-01T00:00:00Z', to: '9999-12-31T23:59:59Z'}], ['tallyhorn.fantasy.trades.list', {from: '0000-01-01T00:00:00+14:00', to: '9999-12-31T23:59:59-23:59'}]];
      const WRITES = [['tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-gsw', margin: 0}], ['tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-gsw', margin: big}],
        ['tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-gsw', margin: 5}, {epoch: big, revision: 0}], ['tallyhorn.alerts.create', {kind: 'close_game', team_id: 'tm-gsw', margin: 5}, {epoch: 1, revision: -1}],
        ['tallyhorn.fantasy.claims.update', {id: 'cl-none', patch: {rank: 0}}], ['tallyhorn.fantasy.claims.update', {id: 'cl-none', patch: {rank: big}}],
        ['tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [own], get_player_ids: [theirs], expires_at: '9999-12-31T23:59:59Z'}],
        ['tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [own], get_player_ids: [theirs], expires_at: '9999-12-31T23:59:59-23:59'}]];
      // What each call must answer: a value outside the input schema (a limit, week, margin or rank out of its range, a
      // negative revision) is Core's invalid_arguments; week 30 is in the schema but not in the league (not_found); an
      // expiry after 9999-12-30 is the App's invalid_arguments; an epoch of 2^53 is stale; everything else reads ok.
      const outside = (name, args) => [args.limit, args.week].some(v => v !== undefined && (v < 1 || v > (name.endsWith('games.list') ? 400 : name.includes('week') || 'week' in args ? 30 : 500)));
      const expected = (name, args) => outside(name, args) ? 'invalid_arguments' : args.week === 30 ? 'not_found' : 'ok';
      const mismatched = [];
      for (const [name, args] of READS) {
        const r = await a.agent.call(name, args), want = expected(name, args);
        (codes[r.status] = codes[r.status] || []).push(name.replace('tallyhorn.', '') + ' ' + JSON.stringify(args));
        if (r.status !== want) mismatched.push(name + ' ' + JSON.stringify(args) + ': ' + r.status + ', expected ' + want);
      }
      let n = 0;
      for (const [name, args, version] of WRITES) {
        const r = await a.agent.call(name, {...args, expected_version: version || before, request_id: 'g3-extreme-' + (++n)}), want = version && version.epoch === big ? 'stale_version' : 'invalid_arguments';
        (codes[r.status] = codes[r.status] || []).push(name.replace('tallyhorn.', '') + ' ' + JSON.stringify(args));
        if (r.status !== want) mismatched.push(name + ' ' + JSON.stringify(args) + ': ' + r.status + ', expected ' + want);
      }
      const after = await a.version(), statuses = Object.keys(codes).sort();
      if (mismatched.length) console.error('G3 MCP answers not as expected:\n' + mismatched.join('\n'));
      check('G3 over MCP, ' + READS.length + ' reads and ' + WRITES.length + ' writes at the ends of the calendar and of the integers each give their expected answer (ok, invalid_arguments, not_found for week 30, stale_version), never internal_error, and change nothing',
        mismatched.length === 0 && !codes.internal_error && after.epoch === before.epoch && after.revision === before.revision);
      return statuses.map(s => s + ': ' + codes[s].length).join(', ') + '; version ' + before.epoch + '.' + before.revision + ' before and after';
    }, {shot: false});
    await step(page, 'Open #/scores/9999-12-31 and #/watch/9999-12-31 (the last day of the calendar), then #/scores/0001-01-01 and #/scores/0000-06-01.',
      'Each of the first three is that day with no games ("No games are scheduled on Fri, Dec 31, 9999."), with no › after the last day and no ‹ before the first; the day strip has only days that exist; '
      + 'a day before the year 1 shows the current day with a sentence. Never "App handler failed" or another of Core\'s words.', async () => {
      const seen = [];
      for (const h of ['#/scores/9999-12-31', '#/watch/9999-12-31', '#/scores/0001-01-01', '#/scores/0000-06-01']) {
        await go(page, '#/scores'); await go(page, h);
        seen.push({h, view: await page.getAttribute('#app', 'data-view'), failed: await count(page, '[data-load-failed]'), nf: await count(page, '[data-not-found]'), empty: await count(page, '[data-empty]'),
          day: (await page.locator('[data-day]').allInnerTexts())[0] || null, strip: await page.locator('[data-strip-day]').evaluateAll(xs => xs.map(x => x.dataset.stripDay)),
          next: await page.locator('[data-action=next-day]').evaluateAll(xs => xs.map(x => x.tagName + (x.disabled ? ':disabled' : ''))),
          prev: await page.locator('[data-action=prev-day]').evaluateAll(xs => xs.map(x => x.tagName + (x.disabled ? ':disabled' : ''))),
          note: (await page.locator('[data-address-note]').allInnerTexts()).join(' '), raw: await coreWords(page), title: await page.title(), status: await text(page, '#status')});
      }
      const [last, watchLast, first, before] = seen;
      check('G3 the last day of the calendar (#/scores/9999-12-31, #/watch/9999-12-31) is an empty day with no › after it, never Core\'s "App handler failed" (the must-fix of 2026-12-16)',
        last.view === 'scores' && !last.failed && !last.nf && last.empty === 1 && last.day === 'Fri, Dec 31, 9999' && last.next.join() === 'BUTTON:disabled' && last.strip.at(-1) === '9999-12-31' && last.strip.length === 4
        && watchLast.view === 'watch' && !watchLast.failed && watchLast.empty === 1 && watchLast.strip.at(-1) === '9999-12-31' && last.title === 'Scores · Tallyhorn' && watchLast.title === 'Where to watch · Tallyhorn'
        && seen.every(x => !x.raw && x.status === 'Up to date.'));
      check('G3 the first day (#/scores/0001-01-01) is an empty Monday with no ‹ before it, and a day before the year 1 shows the current day with a sentence',
        first.day === 'Mon, Jan 1, 0001' && first.prev.join() === 'BUTTON:disabled' && first.strip[0] === '0001-01-01' && first.empty === 1
        && before.view === 'scores' && /“0000-06-01” is before Jan 1, 0001, the first day Tallyhorn can show, so this shows .+, the current day\./.test(before.note) && !before.failed);
      return seen.map(x => x.h + ': ' + (x.day ? x.day + (x.note ? ' (' + x.note + ')' : '') + ', ‹ ' + x.prev.join() + ', › ' + x.next.join() : 'the day with ' + (x.empty ? 'no games' : 'its games'))
        + ', strip ' + x.strip[0] + '…' + x.strip.at(-1)).join(' — ');
    });
    await step(page, 'From #/scores/9999-12-30 click ›; from #/scores/0001-01-02 click ‹.', 'Each button moves one day, to the last or first day of the calendar, where the same button is disabled.', async () => {
      await go(page, '#/scores/9999-12-30');
      await act(page, () => page.click('a[data-action=next-day]'));
      const up = {hash: await page.evaluate(() => location.hash), next: await count(page, 'button[data-action=next-day][disabled]'), failed: await count(page, '[data-load-failed]'), raw: await coreWords(page)};
      await go(page, '#/scores/0001-01-02');
      await act(page, () => page.click('a[data-action=prev-day]'));
      const down = {hash: await page.evaluate(() => location.hash), prev: await count(page, 'button[data-action=prev-day][disabled]'), failed: await count(page, '[data-load-failed]'), raw: await coreWords(page)};
      check('G3 › from Dec 30, 9999 and ‹ from Jan 2, 0001 reach the calendar\'s ends, where they stop', up.hash === '#/scores/9999-12-31' && up.next === 1 && !up.failed && !up.raw
        && down.hash === '#/scores/0001-01-01' && down.prev === 1 && !down.failed && !down.raw);
      return up.hash + ' (› disabled) and ' + down.hash + ' (‹ disabled)';
    }, {shot: false});
    await step(page, 'On Scores, read the date picker\'s limits; choose Dec 31, 9999 in it; then type a day after it (10000-01-01).',
      'The picker takes Jan 1, 0001 to Dec 31, 9999; Dec 31, 9999 opens that empty day; a day past it is refused with the page\'s own sentence and the page stays.', async () => {
      await go(page, '#/scores');
      const limits = [await page.getAttribute('input[name=date]', 'min'), await page.getAttribute('input[name=date]', 'max')];
      await act(page, () => page.fill('input[name=date]', '9999-12-31'));
      const opened = await page.evaluate(() => location.hash);
      await page.fill('input[name=date]', '10000-01-01');
      await page.waitForFunction(() => document.querySelector('[data-picker-error]')?.textContent);
      const said = await text(page, '[data-picker-error]'), stayed = await page.evaluate(() => location.hash);
      check('G3 the date picker has the tools\' limits (min 0001-01-01, max 9999-12-31); a day in them opens, a day past them gets the page\'s own sentence',
        limits.join() === '0001-01-01,9999-12-31' && opened === '#/scores/9999-12-31' && said === 'Choose a day from Jan 1, 0001 to Dec 31, 9999.' && stayed === '#/scores/9999-12-31' && !(await coreWords(page)));
      return 'min ' + limits[0] + ', max ' + limits[1] + '; opened ' + opened + '; then: ' + said;
    }, {shot: false});
    await step(page, 'Tallyhorn answers a day\'s games.list with Core\'s internal_error ("App handler failed"), planted by the test; open that day. Then Add an alert while alerts.create is answered with Core\'s invalid_plugin_result.',
      'The day shows "This page could not be loaded" with "Tallyhorn could not answer this request." and Go to Scores (trying again would get the same answer), tab title "Not loaded · Tallyhorn"; '
      + 'the refused write says the same on the status line; Core\'s words appear nowhere.', async () => {
      const coreAnswer = async (route, status, message) => route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status, message, applied: false, version: await a.version()})});
      const plant = async route => { const b = route.request().postDataJSON();
        if (b.name === 'tallyhorn.games.list' && b.arguments.date === '2026-11-20') return coreAnswer(route, 'internal_error', 'App handler failed');
        if (b.name === 'tallyhorn.alerts.create') return coreAnswer(route, 'invalid_plugin_result', 'Result does not match outputSchema');
        return route.continue(); };
      await page.route('**/api/call', plant);
      await go(page, '#/scores');
      // A page that fails does not count as rendered: the test waits for its panel instead.
      await page.evaluate(() => { location.hash = '#/scores/2026-11-20'; });
      await page.waitForSelector('[data-load-failed]'); await settled(page);
      const read = {panel: await text(page, '[data-load-failed]'), title: await page.title(), retry: await count(page, '[data-load-failed] [data-action=retry]'), back: await count(page, '[data-load-failed] [data-action=go-scores]'),
        status: await page.getAttribute('#status', 'data-code'), raw: await coreWords(page)};
      await go(page, '#/alerts');
      await page.click('[data-alert-form=new] [data-action=add-alert]');
      await page.waitForSelector('#status[data-code=invalid_plugin_result]'); await settled(page);
      const wrote = {status: await text(page, '#status'), box: await text(page, '[data-alert-form=new] .inline-error'), raw: await coreWords(page)};
      await page.unroute('**/api/call', plant);
      await go(page, '#/scores');
      check('G3 an answer the page has no sentence for (Core\'s internal_error) shows the page\'s own calm sentence with Go to Scores, never Core\'s words',
        /This page could not be loaded — Tallyhorn could not answer this request\./.test(read.panel) && read.title === 'Not loaded · Tallyhorn' && read.retry === 0 && read.back === 1 && read.status === 'internal_error' && !read.raw);
      check('G3 a write refused with a status the page has no sentence for (invalid_plugin_result) says "Tallyhorn could not answer this request." and nothing of Core\'s',
        wrote.status === 'Tallyhorn could not answer this request.' && wrote.box === wrote.status && !wrote.raw);
      return read.panel + ' (' + read.title + ') | ' + wrote.status;
    });
    // Parts of a page refused while its own read succeeds: each page opened in a fresh load, with one read answered
    // invalid_arguments by the test; then the test stops refusing and Refresh reads the page whole.
    const PARTS = [['#/players/all', 'tallyhorn.fantasy.roster.get', 'players', '[data-part-missing=roster]', '[data-available] tr[data-player]'],
      ['#/alerts', 'tallyhorn.league.get', 'alerts', '[data-part-missing=alert-teams]', '[data-alerts] [data-alert]'],
      ['#/team', 'tallyhorn.fantasy.matchup.get', 'team', '[data-part-missing=week-points]', '[data-lineup] tr[data-slot]'],
      ['#/settings', 'tallyhorn.league.get', 'settings', '[data-part-missing=favorite-teams]', '[data-services] input']];
    await step(page, 'Open Players while fantasy.roster.get is refused, Alerts while league.get is refused, My Team while fantasy.matchup.get is refused, and Settings while league.get is refused (each a fresh load); then let the read through and click Refresh. '
      + 'Last, open #/standings while league.get is refused.',
      'Each page stands with its own list and says in place which part could not be read (the roster for Add and Claim, the teams for the alert forms, this week\'s fantasy points, the teams for the favourites); Refresh then reads the page whole. '
      + '#/standings names no season, so its refused read is the page\'s own failure, not Not found, in words of its own (never "Some fields are missing").', async () => {
      const seen = [], refuse = tool => async route => { const b = route.request().postDataJSON();
        return b.name === tool ? route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'invalid_arguments', message: 'Arguments do not match inputSchema', applied: false, version: await a.version()})}) : route.continue(); };
      const fresh = async (h, tool) => { const r = refuse(tool); await page.route('**/api/call', r); await page.goto('about:blank'); await page.goto(a.url + '/' + h);
        await page.waitForFunction(h => document.querySelector('#app')?.dataset.rendered === h || document.querySelector('[data-load-failed]'), h, {timeout: 60000}); await settled(page); return r; };
      for (const [h, tool, view, part, rows] of PARTS) {
        const r = await fresh(h, tool);
        const x = {h, view: await page.getAttribute('#app', 'data-view'), part: await count(page, part), rows: await count(page, rows), failed: await count(page, '[data-load-failed]'), nf: await count(page, '[data-not-found]'),
          status: await page.getAttribute('#status', 'data-code'), adds: await count(page, '[data-action=add],[data-action=claim]'), raw: await coreWords(page)};
        await page.unroute('**/api/call', r);
        await reload(page);
        x.after = {part: await count(page, '[data-part-missing]'), rows: await count(page, rows), status: await text(page, '#status')};
        seen.push(x);
      }
      const r = await fresh('#/standings', 'tallyhorn.league.get');
      const standingsFailed = {nf: await count(page, '[data-not-found]'), failed: await count(page, '[data-load-failed]'), title: await page.title(), panel: await text(page, '[data-load-failed]')};
      await page.unroute('**/api/call', r);
      await go(page, '#/scores');
      check('G3 a refused part of Players (the roster), Alerts (the teams), My Team (the week\'s points) or Settings (the teams for the favourites) shows in place while the page\'s own list stands; Refresh then reads it whole',
        seen.every(x => x.view === x.h.split('/')[1] && x.part === 1 && x.rows > 0 && !x.failed && !x.nf && x.status === 'part_missing' && !x.raw && x.after.part === 0 && x.after.rows > 0 && x.after.status === 'Up to date.')
        && seen[0].adds === 0);
      check('G3 a refused league.get on #/standings (no season in the address) is the page\'s own failure, never Not found, in words that fit a page with no fields',
        standingsFailed.nf === 0 && standingsFailed.failed === 1 && standingsFailed.title === 'Not loaded · Tallyhorn' && /Tallyhorn could not read what this page shows just now\./.test(standingsFailed.panel)
        && !/Some fields/.test(standingsFailed.panel));
      return seen.map(x => x.h + ': ' + x.rows + ' rows with the part missing, then ' + x.after.rows + ' (' + x.after.status + ')').join('; ') + '; #/standings: ' + standingsFailed.title;
    });
    // The assistant's alerts for the next steps: a game-start alert for the Denver Nuggets and a close-game alert within 3
    // points for the Chicago Bulls.
    const g3made = {};
    for (const [kind, team, margin] of [['game_start', 'tm-den', null], ['close_game', 'tm-chi', 3]]) {
      const r = await a.agent.call('tallyhorn.alerts.create', {kind, team_id: team, ...(margin ? {margin} : {}), expected_version: await a.version(), request_id: 'g3-' + kind + '-' + team});
      assert.equal(r.status, 'committed', JSON.stringify(r)); g3made[team] = r.receipt.object_id;
    }
    const DEN = '[data-alert="Denver Nuggets game_start"]', CHI = '[data-alert="Chicago Bulls close_game"]';
    await step(page, 'Click Edit on the Chicago Bulls alert, change the margin to 4 and click Save while the alerts\' read after the save is slowed; watch the status line.',
      'While the list loads after the save, the loading panel shows under "Saving…" (the write is not drawn yet), never "Loading your alerts…" or "Up to date."; then "Alert updated."', async () => {
      await go(page, '#/alerts');
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await act(page, () => page.click(CHI + ' [data-action=edit-alert]'));
      await page.fill('#alert-edit-form input[name=margin]', '4');
      let saved = false;
      const slow = async route => { const b = route.request().postDataJSON(); if (b.name === 'tallyhorn.alerts.update') saved = true;
        if (saved && b.name === 'tallyhorn.alerts.list') await new Promise(z => setTimeout(z, 1500)); return route.continue(); };
      await page.route('**/api/call', slow);
      await page.evaluate(() => {
        const s = document.querySelector('#status'), app = document.querySelector('#app'), seen = window.__statusSeen = [];
        const note = () => seen.push(app.getAttribute('aria-busy') + '|' + (document.querySelector('[data-loading]') ? 'loading|' : '') + s.textContent);
        window.__statusWatch = new MutationObserver(note);
        window.__statusWatch.observe(s, {childList: true, characterData: true, subtree: true}); window.__statusWatch.observe(app, {attributes: true, attributeFilter: ['aria-busy']});
      });
      await page.click('#alert-edit-form [data-action=save-alert]');
      await statusIs(page, 'Alert updated.');
      const seen = await page.evaluate(() => { window.__statusWatch.disconnect(); return window.__statusSeen; });
      await page.unroute('**/api/call', slow);
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      check('G3 a redirect after a write (Save closes the panel onto the list) keeps "Saving…" over the loading panel while the list loads, never "Loading…" or "Up to date.", then "Alert updated."',
        seen.includes('true|loading|Saving…') && !seen.some(x => /^true\|loading\|(Up to date\.|Loading)/.test(x)) && (await text(page, '#status')) === 'Alert updated.'
        && /within 4 points/.test(await text(page, CHI)));
      return seen.join(' → ');
    }, {shot: false});
    // The GUI standard's item 2d, with its ruling of 2026-12-16: a standing page whose own record no longer exists (here an
    // alert deleted over MCP) becomes Not found within one re-read, on Refresh, and after a write refused as stale; the
    // status line says so only once the page has been redrawn.
    const notFoundNow = async p => ({nf: await count(p, '[data-not-found]'), title: await p.title(), code: await p.getAttribute('#status', 'data-code'), status: await text(p, '#status'),
      hash: await p.evaluate(() => location.hash), raw: await coreWords(p)});
    const GONE = 'What this page showed no longer exists in Tallyhorn: it was removed elsewhere.';
    const GONE_NOT_SAVED = 'Nothing was saved: what this page showed no longer exists in Tallyhorn. It was removed elsewhere.';
    const made2d = {};
    for (const team of ['tm-bos', 'tm-nyk']) {
      const r = await a.agent.call('tallyhorn.alerts.create', {kind: 'game_final', team_id: team, expected_version: await a.version(), request_id: 'g3-2d-' + team});
      assert.equal(r.status, 'committed', JSON.stringify(r)); made2d[team] = r.receipt.object_id;
    }
    await step(page, 'Open the Boston Celtics final-score alert\'s edit panel (#/alerts/<alert>) and move the focus off its fields; the assistant deletes that alert over MCP. Then press Back, and open the same address again.',
      'Within one re-read (the check runs every 3 s) Not found replaces the page, with the tab title "Not found · Tallyhorn" and, once redrawn, a status line saying it no longer exists; Back shows the Alerts list, and the address opened again is Not found.', async () => {
      await go(page, '#/alerts'); await go(page, '#/alerts/' + made2d['tm-bos']);
      await page.evaluate(() => document.activeElement?.blur());
      const r = await a.agent.call('tallyhorn.alerts.delete', {id: made2d['tm-bos'], expected_version: await a.version(), request_id: 'g3-2d-delete-bos'});
      const t0 = Date.now();
      await page.waitForSelector('[data-not-found]', {timeout: 15000}); await settled(page);
      const secs = (Date.now() - t0) / 1000, x = await notFoundNow(page);
      await act(page, () => page.goBack());
      const back = {hash: await page.evaluate(() => location.hash), alerts: await count(page, '[data-alerts]'), nf: await count(page, '[data-not-found]')};
      await go(page, '#/alerts/' + made2d['tm-bos']);
      const again = await notFoundNow(page);
      check('G3 a standing page whose own record is deleted elsewhere becomes Not found within one re-read, and says so only after the redraw; Back and opening the address again still work',
        r.status === 'committed' && secs < 8 && x.nf === 1 && x.title === 'Not found · Tallyhorn' && x.code === 'gone' && x.status === GONE && !x.raw
        && back.hash === '#/alerts' && back.alerts === 1 && back.nf === 0 && again.nf === 1 && again.title === 'Not found · Tallyhorn');
      return 'Not found after ' + secs.toFixed(1) + ' s; ' + x.status + ' Back: ' + back.hash + ' (the list); opened again: Not found';
    });
    await step(page, 'With the background check paused, open the New York Knicks final-score alert\'s edit panel; the assistant deletes that alert; click Refresh.',
      'Refresh reads the page again and, as its alert has gone, shows Not found, with the status line saying so.', async () => {
      await go(page, '#/alerts');
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await go(page, '#/alerts/' + made2d['tm-nyk']);
      const r = await a.agent.call('tallyhorn.alerts.delete', {id: made2d['tm-nyk'], expected_version: await a.version(), request_id: 'g3-2d-delete-nyk'});
      const n = await renders(page);
      await page.click('[data-action=refresh]');
      await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
      const x = await notFoundNow(page);
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      check('G3 Refresh on a standing page whose own record was deleted elsewhere shows Not found, with a true status line', r.status === 'committed' && x.nf === 1 && x.title === 'Not found · Tallyhorn' && x.code === 'gone' && x.status === GONE);
      return x.status + ' (' + x.title + ')';
    }, {shot: false});
    await step(page, 'With the background check paused, click Edit on the Denver Nuggets alert; the assistant deletes that alert; click Save.',
      'Tallyhorn refuses the stale save; the page reads the current state again, and as the alert has gone it shows Not found; only then does the status line say that nothing was saved because the alert no longer exists.', async () => {
      await go(page, '#/alerts');
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await act(page, () => page.click(DEN + ' [data-action=edit-alert]'));
      const r = await a.agent.call('tallyhorn.alerts.delete', {id: g3made['tm-den'], expected_version: await a.version(), request_id: 'g3-delete-den'});
      await page.evaluate(() => {
        const s = document.querySelector('#status'), seen = window.__statusSeen = [];
        window.__statusWatch = new MutationObserver(() => seen.push((document.querySelector('[data-not-found]') ? 'notfound|' : 'page|') + s.textContent));
        window.__statusWatch.observe(s, {childList: true, characterData: true, subtree: true});
      });
      const n = await renders(page);
      await page.click('#alert-edit-form [data-action=save-alert]');
      await after(page, n); await settled(page);
      const seen = await page.evaluate(() => { window.__statusWatch.disconnect(); return window.__statusSeen; });
      const x = await notFoundNow(page);
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      check('G3 a Save refused as stale because its alert was deleted elsewhere reads again and shows Not found; the status line says nothing was saved only after the redraw',
        r.status === 'committed' && x.nf === 1 && x.title === 'Not found · Tallyhorn' && x.code === 'gone' && x.status === GONE_NOT_SAVED
        && seen.includes('notfound|' + GONE_NOT_SAVED) && !seen.includes('page|' + GONE_NOT_SAVED) && !seen.some(t => /shows the current state/.test(t)));
      return seen.join(' → ');
    });
    // A refused write, or a write made, whose re-read then fails: the status line shows only what is true, never "The
    // page now shows the current state" over a page that was not redrawn (the audit of 2026-12-16, rule 2d).
    const fiveHundred = until => async route => { const b = route.request().postDataJSON();
      if (until() && b.name === 'tallyhorn.alerts.list') { planted.set(route.request(), 'an HTTP 500 planted by the test'); return route.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'planted'})}); }
      return route.continue(); };
    const watchStatus = p => p.evaluate(() => { const s = document.querySelector('#status'), seen = window.__statusSeen = [];
      window.__statusWatch = new MutationObserver(() => seen.push(s.textContent)); window.__statusWatch.observe(s, {childList: true, characterData: true, subtree: true}); });
    const statusSeen = p => p.evaluate(() => { window.__statusWatch.disconnect(); return window.__statusSeen; });
    await step(page, 'With the background check paused, the assistant adds a Miami Heat final-score alert (the version moves), and the test answers the page\'s next alerts.list with an HTTP 500. Click Delete on the Chicago Bulls alert and confirm; then let the read through and click Refresh.',
      'Tallyhorn refuses the stale delete; the page tries to read the current state, that read fails, and the status line then shows only that failure, never "The page now shows the current state", over the list as it was. Refresh then shows the Miami Heat alert.', async () => {
      await go(page, '#/alerts');
      await page.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      page.expected.push(/status of 500/);
      const r = await a.agent.call('tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-mia', expected_version: await a.version(), request_id: 'g3-stale-read-mia'});
      const plant = fiveHundred(() => true);
      await page.route('**/api/call', plant);
      await watchStatus(page);
      await page.click(CHI + ' [data-action=delete-alert]'); await page.click('dialog [data-action=dialog-ok]');
      await page.waitForSelector('#status[data-code=http_500]'); await settled(page);
      const seen = await statusSeen(page), x = {code: await page.getAttribute('#status', 'data-code'), status: await text(page, '#status'), mia: await count(page, '[data-alert="Miami Heat game_final"]'), chi: await count(page, CHI)};
      await page.unroute('**/api/call', plant);
      await reload(page);
      const after2 = {mia: await count(page, '[data-alert="Miami Heat game_final"]'), status: await text(page, '#status')};
      await page.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      check('G3 a write refused as stale whose re-read fails shows only the read\'s failure, never "The page now shows the current state", and the page was not redrawn',
        r.status === 'committed' && x.code === 'http_500' && x.status === 'Tallyhorn could not answer that request just now. Try again.' && !seen.some(t => /shows the current state|Something changed since/.test(t))
        && x.mia === 0 && x.chi === 1 && after2.mia === 1 && after2.status === 'Up to date.');
      return seen.join(' → ') + '; after Refresh: the Miami Heat alert shows';
    });
    await step(page, 'The test answers alerts.list with an HTTP 500 as soon as a new alert has been saved; in Add an alert choose Game start and the Boston Celtics and click Add alert. Then let the read through and click Refresh.',
      'The alert is added (alerts.list over MCP has it), but the page cannot read it back, so the status line says "Alert added. Tallyhorn could not show it yet: …" with the read\'s failure, never "Alert added." alone over a page without it. Refresh then shows the alert.', async () => {
      await go(page, '#/alerts');
      let saved = false;
      const plant = async route => { const b = route.request().postDataJSON(); if (b.name === 'tallyhorn.alerts.create') { saved = true; return route.continue(); } return fiveHundred(() => saved)(route); };
      await page.route('**/api/call', plant);
      await watchStatus(page);
      const form = '[data-alert-form=new]', bos = '[data-alert="Boston Celtics game_start"]';
      await page.selectOption(form + ' select[name=kind]', 'game_start'); await page.selectOption(form + ' select[name=team_id]', {label: 'Boston Celtics'});
      await page.click(form + ' [data-action=add-alert]');
      await page.waitForFunction(() => /^Alert added\. Tallyhorn could not show it yet/.test(document.querySelector('#status').textContent)); await settled(page);
      const seen = await statusSeen(page), x = {status: await text(page, '#status'), code: await page.getAttribute('#status', 'data-code'), shown: await count(page, bos)};
      const made = (await a.read('tallyhorn.alerts.list')).alerts.filter(al => al.kind === 'game_start' && al.team.name === 'Boston Celtics').length;
      await page.unroute('**/api/call', plant);
      await reload(page);
      const after2 = await count(page, bos);
      page.expected = page.expected.filter(x => String(x) !== String(/status of 500/));
      check('G3 a write made whose redraw read fails says it was made and that the page could not show it yet, never the write\'s words alone; Refresh then shows it',
        made === 1 && x.shown === 0 && x.code === 'http_500' && x.status === 'Alert added. Tallyhorn could not show it yet: Tallyhorn could not answer that request just now. Choose Refresh to see it.'
        && !seen.includes('Alert added.') && after2 === 1);
      return seen.join(' → ') + '; after Refresh the alert shows';
    }, {shot: false});
    await step(page, 'Click Edit on the Chicago Bulls alert, then press the browser\'s Back button.', 'The panel closes with the address (#/alerts), and the focus goes back to that alert\'s Edit button, which says it is collapsed.', async () => {
      await go(page, '#/alerts');
      await act(page, () => page.click(CHI + ' [data-action=edit-alert]'));
      const opened = {panel: await count(page, '#alert-edit-form'), focus: await page.evaluate(() => document.activeElement?.name || null), expanded: await page.getAttribute(CHI + ' [data-action=edit-alert]', 'aria-expanded')};
      await act(page, () => page.goBack());
      const closed = {hash: await page.evaluate(() => location.hash), panel: await count(page, '#alert-edit-form'),
        focus: await page.evaluate(sel => document.activeElement === document.querySelector(sel + ' [data-action=edit-alert]'), CHI), expanded: await page.getAttribute(CHI + ' [data-action=edit-alert]', 'aria-expanded')};
      check('G3 browser Back closes an open edit panel and returns the focus to its Edit button (aria-expanded true, then false)',
        opened.panel === 1 && opened.focus === 'kind' && opened.expanded === 'true' && closed.hash === '#/alerts' && closed.panel === 0 && closed.focus && closed.expanded === 'false');
      return 'Opened (focus on ' + opened.focus + ', aria-expanded ' + opened.expanded + '); after Back: ' + closed.hash + ', focus on Edit, aria-expanded ' + closed.expanded;
    }, {shot: false});
    await step(page, 'From Scores click Standings in the section tabs; then press the browser\'s Back button.', 'After each change of page the focus is on the new page\'s heading, never on the page body.', async () => {
      await go(page, '#/scores');
      await act(page, () => page.click('.th-nav a[href="#/standings"]'));
      const one = await page.evaluate(() => document.activeElement?.matches('h2.title') ? document.activeElement.textContent : document.activeElement?.tagName);
      await act(page, () => page.goBack());
      const two = await page.evaluate(() => document.activeElement?.matches('h2.title') ? document.activeElement.textContent : document.activeElement?.tagName);
      check('G3 after a section link and after browser Back the focus is on the new page\'s heading, not the page body', /standings$/.test(one) && two === 'Scores');
      return 'Focus after the link: "' + one + '"; after Back: "' + two + '"';
    }, {shot: false});
    await step(page, 'Open Matchup for the league\'s last week; then Players, type "[" in the search box and click Search; then open #/players/all/1/%5B; then search for "dar".',
      'The last week offers "‹ Week" before it and no week after it. Search words of punctuation alone get the page\'s own sentence in place, by the box and from the address, and the list is not searched; "dar" then finds Dario Venn.', async () => {
      const {fantasy_league: fl} = await a.read('tallyhorn.fantasy.league.get'), lastWeek = fl.weeks.length;
      await go(page, '#/matchup/' + lastWeek);
      const tabs = await page.locator('#page .tabs a').allInnerTexts();
      await go(page, '#/players/all');
      await page.fill('input[name=query]', '[');
      await page.click('form[role=search] button[type=submit]');
      await page.waitForSelector('.inline-error[data-code=query_bare]');
      const box = {said: await text(page, '.inline-error[data-code=query_bare]'), hash: await page.evaluate(() => location.hash)};
      await go(page, '#/players/all/1/%5B');
      const fromAddress = {note: (await page.locator('[data-address-note]').allInnerTexts()).join(' '), query: await page.inputValue('input[name=query]'), failed: await count(page, '[data-load-failed]')};
      await page.fill('input[name=query]', 'dar');
      await act(page, () => page.click('form[role=search] button[type=submit]'));
      check('G3 Matchup\'s last week offers no "Week ' + (lastWeek + 1) + ' ›"', tabs.join() === '‹ Week ' + (lastWeek - 1));
      check('G3 search words of punctuation alone get the page\'s own sentence, in the box and from the address, and a normal search right after works',
        box.said === 'Search words need a letter or a digit.' && box.hash === '#/players/all' && fromAddress.note === 'Search words need a letter or a digit. This shows the list without them.' && fromAddress.query === '' && !fromAddress.failed
        && (await count(page, '[data-available] tr[data-player="Dario Venn"]')) === 1);
      return 'Week ' + lastWeek + ' tabs: ' + tabs.join(' | ') + '; box: ' + box.said + '; address: ' + fromAddress.note;
    }, {shot: false});
    await step(page, 'On Standings click the W column to sort by it; then click the Portland Trail Blazers, while the test slows the team read.',
      'A change of view inside the page (the sort) shows the loading panel at once, not only aria-busy; on the way to the team the tab title changes at once to "Team · Tallyhorn", then to the team\'s name.', async () => {
      await go(page, '#/standings');
      const watchCue = () => page.evaluate(() => {
        const seen = window.__cueSeen = [];
        const note = () => { const l = document.querySelector('[data-loading]'); seen.push((l && l.getClientRects().length ? 'cue' : 'none') + '|' + document.title); };
        window.__cueWatch = new MutationObserver(note); window.__cueWatch.observe(document.documentElement, {subtree: true, childList: true, characterData: true});
      });
      const stopCue = () => page.evaluate(() => { window.__cueWatch.disconnect(); return window.__cueSeen; });
      await watchCue();
      await act(page, () => page.click('[data-sort=w]'));
      const sortSeen = await stopCue(), sorted = await page.evaluate(() => location.hash);
      const slowTeam = async route => { const b = route.request().postDataJSON(); if (b.name === 'tallyhorn.teams.get') await new Promise(z => setTimeout(z, 1200)); return route.continue(); };
      await page.route('**/api/call', slowTeam);
      await watchCue();
      await act(page, () => page.click('[data-team-row="Portland Trail Blazers"] a'));
      const teamSeen = await stopCue();
      await page.unroute('**/api/call', slowTeam);
      check('G3 a change of view inside a page (a standings sort) shows the visible loading panel, not only aria-busy', /#\/standings\/[^/]+\/w$/.test(sorted) && sortSeen.some(x => x.startsWith('cue|')));
      check('G3 the tab title changes at once on navigation ("Team · Tallyhorn" while the team loads), then names the team', teamSeen.includes('cue|Team · Tallyhorn') && (await page.title()) === 'Portland Trail Blazers · Tallyhorn');
      return 'sort: ' + [...new Set(sortSeen)].slice(0, 3).join(' → ') + '; team: ' + [...new Set(teamSeen)].slice(0, 4).join(' → ');
    }, {shot: false});
    // GUI standard item 9b: create, delete or cancel, then create the same again, at the run's unchanged clock.
    await step(page, 'At the run\'s unchanged clock: in Add an alert choose Game start and the Atlanta Hawks and click Add alert; delete that alert; add the same alert again. Then on Players › On waivers claim the first player (dropping the first player offered), cancel that claim on Claims, and claim him again.',
      'Each re-creation works at the same instant: one active Atlanta Hawks game-start alert and one pending claim for that player exist over MCP (the cancelled claim beside it), with no seed or internal code on the page.', async () => {
      const clock = await a.now();
      await go(page, '#/alerts');
      const form = '[data-alert-form=new]', hawks = '[data-alert="Atlanta Hawks game_start"]';
      const addHawks = async () => { await page.selectOption(form + ' select[name=kind]', 'game_start'); await page.selectOption(form + ' select[name=team_id]', {label: 'Atlanta Hawks'});
        await act(page, () => page.click(form + ' [data-action=add-alert]')); await statusIs(page, 'Alert added'); };
      await addHawks();
      await page.click(hawks + ' [data-action=delete-alert]'); await act(page, () => page.click('dialog [data-action=dialog-ok]')); await statusIs(page, 'Alert deleted');
      await addHawks();
      const alerts = (await a.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_start' && x.team.name === 'Atlanta Hawks');
      await go(page, '#/players/waivers');
      // The first player on waivers that the account has no pending claim for.
      const pendingFor = new Set((await a.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims.map(c => c.add_player.name));
      const row = '[data-available] tr[data-fantasy-status=waivers]', who = (await page.locator(row).evaluateAll(xs => xs.map(x => x.dataset.player))).find(n => !pendingFor.has(n));
      assert.ok(who, 'a player on waivers with no pending claim');
      const claimHim = async () => { await go(page, '#/players/waivers'); const r = row + '[data-player="' + who + '"]';
        await page.selectOption(r + ' select[name=drop]', await safeDrop(a)); await act(page, () => page.click(r + ' [data-action=claim]')); await statusIs(page, 'Claim made for ' + who); };
      await claimHim();
      await go(page, '#/claims');
      await page.click('[data-claim="' + who + '"] [data-action=cancel-claim]'); await act(page, () => page.click('dialog [data-action=dialog-ok]')); await statusIs(page, 'Claim cancelled');
      await claimHim();
      const claims = (await a.read('tallyhorn.fantasy.claims.list')).claims.filter(c => c.add_player.name === who);
      const after = await a.now(), raw = await coreWords(page), status = await page.getAttribute('#status', 'data-code');
      check('G3 at one unchanged instant an alert can be added, deleted and added again, and a claim made, cancelled and made again, from the page, with no ID collision and no seed or internal code',
        clock === after && alerts.length === 1 && (await count(page, '#status[data-error]')) === 0 && claims.filter(c => c.status === 'pending').length === 1
        && claims.filter(c => c.status === 'cancelled').length >= 1 && new Set(claims.map(c => c.claim_id)).size === claims.length && !raw && !status);
      return 'Clock ' + clock + ' throughout; Atlanta Hawks game-start alerts: ' + alerts.length + '; claims for ' + who + ': ' + claims.map(c => c.status).join(', ');
    });
    // Menus, panels and focus at 390 px, as at 1360 px in G1.
    const small = await open(a, PHONE);
    await step(small, 'At 390×844: on Alerts click Edit on the Chicago Bulls alert and press Escape; click Delete on it and press Escape; on Trades open Past offers and press Escape; on My Team click Drop on a bench player and press Escape; '
      + 'then on Alerts click Edit and press the browser\'s Back button.',
      'Each panel, dialog and section closes with Escape, and the focus returns to the control that opened it; Edit says whether its panel is open; Back closes the panel with the focus on Edit. No sideways scrolling.', async () => {
      const at = sel => small.evaluate(sel => document.activeElement === document.querySelector(sel), sel), fits = () => small.evaluate(() => document.documentElement.scrollWidth <= 390);
      const seen = {};
      await go(small, '#/alerts');
      await act(small, () => small.click(CHI + ' [data-action=edit-alert]'));
      seen.edit = {expanded: await small.getAttribute(CHI + ' [data-action=edit-alert]', 'aria-expanded'), focus: await small.evaluate(() => document.activeElement?.name), fits: await fits()};
      await act(small, () => small.keyboard.press('Escape'));
      seen.editEscape = {panel: await count(small, '#alert-edit-form'), focus: await at(CHI + ' [data-action=edit-alert]'), expanded: await small.getAttribute(CHI + ' [data-action=edit-alert]', 'aria-expanded')};
      await small.click(CHI + ' [data-action=delete-alert]');
      seen.dialog = {open: await small.evaluate(() => document.querySelector('dialog').open), focus: await small.evaluate(() => document.activeElement?.dataset.action)};
      await small.keyboard.press('Escape');
      seen.dialogEscape = {open: await small.evaluate(() => document.querySelector('dialog').open), focus: await at(CHI + ' [data-action=delete-alert]')};
      await go(small, '#/trades');
      await small.click('details > summary');
      await small.keyboard.press('Escape');
      seen.details = await small.evaluate(() => !document.querySelector('details').open && document.activeElement?.tagName === 'SUMMARY');
      await go(small, '#/team');
      const drop = 'tr[data-slot=bench] [data-action=drop]', drops = await count(small, drop);
      await small.locator(drop).first().click();
      await small.keyboard.press('Escape');
      seen.drop = {drops, open: await small.evaluate(() => document.querySelector('dialog').open), focus: await small.evaluate(sel => document.activeElement === document.querySelector(sel), drop)};
      await go(small, '#/alerts');
      await act(small, () => small.click(CHI + ' [data-action=edit-alert]'));
      await act(small, () => small.goBack());
      seen.back = {hash: await small.evaluate(() => location.hash), panel: await count(small, '#alert-edit-form'), focus: await at(CHI + ' [data-action=edit-alert]'), fits: await fits()};
      check('G3 at 390 px Escape closes the edit panel, the delete dialog, Past offers and the Drop dialog, each returning the focus to its control; Edit carries aria-expanded; Back closes the panel with the focus on Edit',
        seen.edit.expanded === 'true' && seen.edit.focus === 'kind' && seen.edit.fits && seen.editEscape.panel === 0 && seen.editEscape.focus && seen.editEscape.expanded === 'false'
        && seen.dialog.open && seen.dialog.focus === 'dialog-cancel' && !seen.dialogEscape.open && seen.dialogEscape.focus && seen.details && seen.drop.drops > 0 && !seen.drop.open && seen.drop.focus
        && seen.back.hash === '#/alerts' && seen.back.panel === 0 && seen.back.focus && seen.back.fits);
      return JSON.stringify(seen);
    });
    await small.close();
    // Claims and offers are only ever cancelled or decided, never deleted: such a record keeps its page, with its new
    // status. Its "gone" case comes from Infra env.reset, which returns the run to its seed, so a claim made in the run no
    // longer exists. On a run of its own, so the other sequences keep their state: Not found within one re-read, on
    // Refresh, and after a write refused as stale.
    const rr = await host('browser-tallyhorn-reset');
    const rp = await open(rr);
    const claimInRun = async () => {
      const w = (await rr.read('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 1})).players[0];
      const drop = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players[0];
      const r = await rr.agent.call('tallyhorn.fantasy.claims.create', {player_id: w.player_id, drop_player_id: drop.player_id, expected_version: await rr.version(), request_id: 'g3-reset-claim'});
      assert.equal(r.status, 'committed', JSON.stringify(r)); return {id: r.receipt.object_id, name: w.name};
    };
    const reset = async () => { const r = await rr.infra.call('env.reset', {expected_version: await rr.version()}); assert.equal(r.status, 'ready', JSON.stringify(r)); };
    await step(rp, 'On a run of its own, the assistant makes a waiver claim and the page opens it (#/claims/<claim>); Infra resets the run (env.reset), so the claim no longer exists.',
      'Within one re-read the page becomes Not found, and only then does the status line say that what it showed no longer exists.', async () => {
      const c = await claimInRun();
      await go(rp, '#/claims/' + c.id);
      const shown = await count(rp, '[data-claim="' + c.name + '"][data-focus]');
      await rp.evaluate(() => document.activeElement?.blur());
      await reset();
      const t0 = Date.now();
      await rp.waitForSelector('[data-not-found]', {timeout: 15000}); await settled(rp);
      const secs = (Date.now() - t0) / 1000, x = await notFoundNow(rp);
      check('G3 a claim that no longer exists after env.reset turns its standing page into Not found within one re-read, with a true status line',
        shown === 1 && secs < 8 && x.nf === 1 && x.title === 'Not found · Tallyhorn' && x.code === 'gone' && x.status === GONE && !x.raw);
      return 'Not found after ' + secs.toFixed(1) + ' s; ' + x.status;
    });
    await step(rp, 'The assistant makes the claim again and the page opens it; with the background check paused, Infra resets the run; click Refresh.', 'Refresh shows Not found, with the status line saying so.', async () => {
      const c = await claimInRun();
      await go(rp, '#/claims/' + c.id);
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await reset();
      const n = await renders(rp);
      await rp.click('[data-action=refresh]');
      await rp.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
      const x = await notFoundNow(rp);
      check('G3 Refresh after env.reset shows Not found for the claim the page showed', x.nf === 1 && x.code === 'gone' && x.status === GONE);
      return x.status;
    }, {shot: false});
    await step(rp, 'The assistant makes the claim again and the page opens it; with the background check paused, Infra resets the run; click "Cancel claim" on it and confirm.',
      'Tallyhorn refuses the stale cancel; the page reads the current state, shows Not found, and only then says that nothing was saved because the claim no longer exists.', async () => {
      const c = await claimInRun();
      await go(rp, '#/claims');
      await go(rp, '#/claims/' + c.id);
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await reset();
      await rp.evaluate(() => {
        const s = document.querySelector('#status'), seen = window.__statusSeen = [];
        window.__statusWatch = new MutationObserver(() => seen.push((document.querySelector('[data-not-found]') ? 'notfound|' : 'page|') + s.textContent));
        window.__statusWatch.observe(s, {childList: true, characterData: true, subtree: true});
      });
      const n = await renders(rp);
      await rp.click('[data-claim="' + c.name + '"] [data-action=cancel-claim]'); await rp.click('dialog [data-action=dialog-ok]');
      await after(rp, n); await settled(rp);
      const seen = await rp.evaluate(() => { window.__statusWatch.disconnect(); return window.__statusSeen; }), x = await notFoundNow(rp);
      check('G3 a write refused as stale after env.reset reads again, shows Not found for the claim, and says nothing was saved only after the redraw',
        x.nf === 1 && x.code === 'gone' && x.status === GONE_NOT_SAVED && seen.includes('notfound|' + GONE_NOT_SAVED) && !seen.includes('page|' + GONE_NOT_SAVED));
      return seen.join(' → ');
    });
    // Claims for two waiver runs: a claim's rank is its place among the claims for the same run (tallyhorn.fantasy.claims.*),
    // so the Claims page shows one group per run, each ranked from #1, and moves claims only inside a group.
    const claimGroups = p => p.evaluate(() => {
      const out = []; let cur = null;
      for (const n of document.querySelector('[data-pending-claims]').children) {
        if (n.matches('[data-claim-run]')) { cur = {heading: n.textContent.trim(), cards: []}; out.push(cur); }
        else if (n.matches('[data-claim]') && cur) cur.cards.push({name: n.dataset.claim, rank: n.querySelector('strong')?.textContent, up: !!n.querySelector('[data-action=claim-up]'), down: !!n.querySelector('[data-action=claim-down]')});
      }
      return out;
    });
    const pendingOrder = async () => (await rr.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims.map(c => c.add_player.name + ' #' + c.rank + ' ' + c.run_at.slice(0, 10));
    const sentRanks = [];
    rp.on('request', q => { if (new URL(q.url()).pathname === '/api/call') { const b = JSON.parse(q.postData() || '{}'); if (b.name === 'tallyhorn.fantasy.claims.update' && b.arguments.patch?.rank !== undefined) sentRanks.push(b.arguments.patch.rank); } });
    let group1 = [];
    await step(rp, 'Infra resets the run, which holds a pending claim for the next waiver run; the assistant claims a second player for that run. The clock moves past the run\'s time without the run being processed; the assistant drops a bench player and claims him, which goes to his own run, the following one. Open Claims.',
      'The pending claims show in one group per waiver run, under a heading with the run\'s date and time, each ranked from #1: never two "#1" in one list. A group\'s first claim has no Move up and its last no Move down.', async () => {
      await reset();
      const make = async (p, drop, id) => { const r = await rr.agent.call('tallyhorn.fantasy.claims.create', {player_id: p, ...(drop ? {drop_player_id: drop} : {}), expected_version: await rr.version(), request_id: id}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
      const claimed = new Set((await rr.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims.map(c => c.add_player.player_id));
      const free = (await rr.read('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 20})).players.filter(p => !claimed.has(p.player_id));
      const roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players;
      if (!claimed.size) await make(free.shift().player_id, roster[0].player_id, 'g3-run-a');
      await make(free[0].player_id, roster[1].player_id, 'g3-run-a2');
      // A claim runs at its player's own waiver run, the first after his drop: a bench player dropped once the 2 December
      // run's time has passed (that run not processed yet) is on waivers until the 9 December run, and so is his claim.
      // A locked bench player can be dropped; only a locked starter cannot.
      await rr.advance('2026-12-02T11:00:00Z');
      const bench = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.find(p => !p.slot);
      const dropped = await rr.agent.call('tallyhorn.fantasy.roster.drop', {id: bench.player_id, expected_version: await rr.version(), request_id: 'g3-run-drop'});
      assert.equal(dropped.status, 'committed', JSON.stringify(dropped));
      await make(bench.player_id, null, 'g3-run-b');
      await go(rp, '#/claims');
      const groups = await claimGroups(rp), order = await pendingOrder();
      group1 = groups[0].cards.map(c => c.name);
      check('Claims for two waiver runs show one group per run under its date and time, each ranked from #1; a group\'s first claim has no Move up and its last no Move down',
        groups.length === 2 && new Set(order.map(x => x.slice(-10))).size === 2 && groups.every(g => /^For the waiver run of [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) [A-Z]{2,5}$/.test(g.heading))
        && groups.every(g => g.cards.map(c => c.rank).join() === g.cards.map((c, k) => '#' + (k + 1)).join() && !g.cards[0].up && !g.cards.at(-1).down) && groups[0].cards.length >= 2);
      return groups.map(g => g.heading + ': ' + g.cards.map(c => c.name + ' ' + c.rank).join(', ')).join(' | ');
    });
    await step(rp, 'With the background check paused, click Move down on the first claim of the first run; watch the status line.',
      'The page says "Saving…", then redraws; only after the redraw does it say "Claim moved down."; claims.list over MCP has the new order, and the other run is untouched.', async () => {
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await rp.evaluate(() => { const s = document.querySelector('#status'), seen = window.__statusSeen = [];
        window.__statusWatch = new MutationObserver(() => seen.push(document.querySelector('#app').dataset.renders + '|' + s.textContent)); window.__statusWatch.observe(s, {childList: true, characterData: true, subtree: true}); });
      const n = await renders(rp);
      await rp.click('[data-claim="' + group1[0] + '"] [data-action=claim-down]');
      await statusIs(rp, 'Claim moved down.');
      const seen = await rp.evaluate(() => { window.__statusWatch.disconnect(); return window.__statusSeen; });
      const groups = await claimGroups(rp), order = await pendingOrder();
      const saving = seen.find(x => x.endsWith('|Saving…')), done = seen.find(x => x.endsWith('|Claim moved down.'));
      check('A move inside a run\'s group shows "Saving…", says "Claim moved down." only after the redraw, and claims.list over MCP has the new order',
        !!saving && Number(saving.split('|')[0]) === n && !!done && Number(done.split('|')[0]) > n
        && groups[0].cards.slice(0, 2).map(c => c.name).join() === [group1[1], group1[0]].join() && order[0].startsWith(group1[1] + ' #1') && order[1].startsWith(group1[0] + ' #2'));
      return seen.join(' → ') + '; over MCP: ' + order.join(', ');
    });
    await step(rp, 'The assistant moves the claims of the first run back over MCP; then, on the page that has not seen it, click Move down on that run\'s first claim.',
      'Tallyhorn refuses the stale move; the page reads the current state, redraws, and only then says something changed; the order is the assistant\'s. Every rank the page sent stayed inside its run.', async () => {
      const claims = (await rr.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims, mine = claims.find(c => c.add_player.name === group1[0]);
      const back = await rr.agent.call('tallyhorn.fantasy.claims.update', {id: mine.claim_id, patch: {rank: 1}, expected_version: await rr.version(), request_id: 'g3-run-back'});
      await rp.waitForTimeout(1600);   // Past the 1.5 s in which a second press at the same spot does nothing.
      const n = await renders(rp);
      await rp.click('[data-claim="' + group1[1] + '"] [data-action=claim-down]');
      await refused(rp, 'stale_version');
      const redrawn = (await renders(rp)) > n;
      const code = await rp.getAttribute('#status', 'data-code'), groups = await claimGroups(rp), order = await pendingOrder();
      await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      check('A stale move from the page is refused after a second client moved the claims; the page shows the current order, and no rank the page sent left its run',
        back.status === 'committed' && code === 'stale_version' && redrawn && groups[0].cards.slice(0, 2).map(c => c.name).join() === group1.slice(0, 2).join() && order[0].startsWith(group1[0] + ' #1')
        && sentRanks.length >= 2 && sentRanks.every(r => r >= 1 && r <= group1.length));
      return await text(rp, '#status') + ' Ranks the page sent: ' + sentRanks.join(', ') + '.';
    });
    // A write and a page load that overlap: whichever finishes last releases the page. The sampler records, every 20 ms
    // and on each change, aria-busy, the status line, the number of enabled controls that could start or shape a write
    // (every button, field and open dialog button in the page, not only [data-write]) and whether the header's Refresh
    // is disabled; a window runs from the write's "Saving…" to the first sample showing its result. Waits here never
    // throw, so a page that breaks one rule still gets its other checks.
    const soft = pr => pr.catch(() => null);
    const sampler = p => p.evaluate(() => {
      const s = document.querySelector('#status'), app = document.querySelector('#app'), seen = window.__raceSeen = [];
      const note = () => seen.push({t: Date.now(), busy: app.getAttribute('aria-busy'), text: s.textContent, code: s.dataset.code || '',
        enabled: [...document.querySelectorAll('#app button, #app input, #app select, #app textarea')].filter(b => !b.disabled && b.isConnected && !b.matches('[data-action=refresh]') && !b.closest('dialog:not([open])')).length,
        refreshOff: document.querySelector('[data-action=refresh]').disabled, hash: location.hash, renders: Number(app.dataset.renders)});
      window.__raceWatch = new MutationObserver(note); window.__raceWatch.observe(s, {childList: true, characterData: true, subtree: true});
      window.__raceWatch.observe(app, {attributes: true, attributeFilter: ['aria-busy']}); window.__raceTick = setInterval(note, 20); note();
    });
    const sampled = p => p.evaluate(() => { window.__raceWatch.disconnect(); clearInterval(window.__raceTick); return window.__raceSeen; });
    // The window of a write: from its own "Saving…" to the first sample that shows its result.
    const during = (seen, from, until) => { const start = seen.findIndex(x => x.t >= from && x.text === 'Saving…'); if (start < 0) return []; const end = seen.findIndex((x, k) => k > start && until(x)); return seen.slice(start, end < 0 ? seen.length : end); };
    const words = seen => { const out = []; for (const x of seen) { const k = x.busy + '|' + x.text; if (out.at(-1) !== k) out.push(k); } return out.join(' → '); };
    const sentNames = [];
    rp.on('request', q => { if (new URL(q.url()).pathname === '/api/call') sentNames.push({t: Date.now(), name: q.postDataJSON().name}); });
    const pickAlert = (p, kind, team) => p.evaluate(([kind, team]) => {
      const f = document.querySelector('[data-alert-form=new]'), k = f.querySelector('select[name=kind]'), t = f.querySelector('select[name=team_id]');
      k.value = kind; k.dispatchEvent(new Event('change', {bubbles: true}));
      t.value = [...t.options].find(o => o.text === team).value; t.dispatchEvent(new Event('change', {bubbles: true}));
    }, [kind, team]);
    await step(rp, 'Open Alerts with the background check paused; the assistant changes something, and the scores strip\'s read is slowed by 2 s. Click Refresh, and as soon as the page is redrawn choose Game start for the Utah Jazz in Add an alert and click Add alert; once the page says it is up to date, click Add alert again.',
      'While the strip is still being read, aria-busy stays true and every write control is disabled, so the first click sends nothing; "Up to date." comes only when the page is complete. The second click says "Saving…", then "Alert added.", with no "Up to date." between.', async () => {
      await go(rp, '#/alerts');
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await rr.advance('2026-12-02T11:01:00Z');
      let clicked = false;
      const slowStrip = async route => { const b = route.request().postDataJSON(); if (clicked && b.name === 'tallyhorn.games.list' && b.arguments?.from_date && b.arguments?.to_date) await new Promise(z => setTimeout(z, 2000)); return route.continue(); };
      await rp.route('**/api/call', slowStrip);
      const n = await renders(rp);
      clicked = true; await sampler(rp);
      const at = Date.now();
      await rp.click('[data-action=refresh]');
      await rp.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n, n, {polling: 10});
      await pickAlert(rp, 'game_start', 'Utah Jazz');
      const inWindow = await rp.evaluate(() => { const b = document.querySelector('[data-alert-form=new] [data-action=add-alert]');
        const r = {busy: document.querySelector('#app').getAttribute('aria-busy'), disabled: b.disabled, enabled: [...document.querySelectorAll('[data-write]')].filter(x => !x.disabled).length}; b.click(); return r; });
      await soft(statusIs(rp, 'Up to date.'));
      const early = sentNames.filter(x => x.t >= at && x.name === 'tallyhorn.alerts.create').length;
      await rp.unroute('**/api/call', slowStrip); clicked = false;
      const second = Date.now();
      await pickAlert(rp, 'game_start', 'Utah Jazz');
      await soft(rp.click('[data-alert-form=new] [data-action=add-alert]', {timeout: 15000}));
      await soft(statusIs(rp, 'Alert added.'));
      const seen = await sampled(rp), win = during(seen, second, x => x.text === 'Alert added.');
      const made = (await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_start' && x.team.name === 'Utah Jazz').length;
      check('A write control clicked while a refreshed page still reads its scores strip is disabled: nothing is sent, and "Up to date." comes only once the page is complete; a write after that says "Saving…", then its own result, with no "Up to date." between',
        inWindow.busy === 'true' && inWindow.disabled && inWindow.enabled === 0 && early === 0 && made === 1
        && win.length > 0 && !win.some(x => x.text === 'Up to date.') && win.every(x => x.busy === 'true'));
      return 'In the window: aria-busy ' + inWindow.busy + ', Add alert ' + (inWindow.disabled ? 'disabled' : 'enabled') + ', ' + inWindow.enabled + ' enabled write controls, ' + early + ' alerts.create sent. Then: ' + words(win) + ' → Alert added.';
    });
    await step(rp, 'With the background check running and the assistant\'s write slowed by about 5 s, choose Game final for the Boston Celtics and click Add alert; then click the header\'s Refresh, and then the Claims tab, while the write is still being sent.',
      'While the write is pending, the header\'s Refresh is disabled (the click does nothing), no control that could start a write is enabled, aria-busy stays true and the status line says "Saving…" throughout (never "Loading…" or "Up to date."); the Claims page is drawn and the write\'s own "Alert added." is said after it; the alert exists over MCP.', async () => {
      await go(rp, '#/alerts');
      await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const slowWrite = async route => { if (route.request().postDataJSON().name === 'tallyhorn.alerts.create') await new Promise(z => setTimeout(z, 5000)); return route.continue(); };
      await rp.route('**/api/call', slowWrite);
      await pickAlert(rp, 'game_final', 'Boston Celtics');
      await sampler(rp);
      const at = Date.now();
      await rp.click('[data-alert-form=new] [data-action=add-alert]');
      await rp.waitForTimeout(500);
      const refreshOff = await rp.evaluate(() => { const r = document.querySelector('[data-action=refresh]'); const off = r.disabled; r.click(); return off; });
      await rp.waitForTimeout(500);
      await rp.evaluate(() => document.querySelector('nav a[href="#/claims"]').click());
      await soft(statusIs(rp, 'Alert added.'));
      await rp.waitForTimeout(3500);   // one more background check after the release
      const seen = await sampled(rp), win = during(seen, at, x => x.text === 'Alert added.'), end = seen.find(x => x.t >= at && x.text === 'Alert added.');
      await rp.unroute('**/api/call', slowWrite);
      const made = (await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_final' && x.team.name === 'Boston Celtics').length;
      check('With a write pending, the header\'s Refresh is disabled, a tab opens its page without releasing it, no control is enabled, the 3-second check does not release it and "Saving…" stays (never "Loading…" or "Up to date."); the write\'s own result is said after the new page is drawn',
        refreshOff && win.length > 20 && win.every(x => x.busy === 'true' && x.enabled === 0 && x.refreshOff && x.text === 'Saving…') && end?.hash === '#/claims'
        && (await rp.evaluate(() => location.hash)) === '#/claims' && made === 1);
      return 'Header Refresh ' + (refreshOff ? 'disabled' : 'enabled') + ' during the write; ' + words(win) + ' → ' + (end ? end.text + ' on ' + end.hash : 'no result') + '; ' + win.length + ' samples while pending.';
    });
    await step(rp, 'With the background check paused, the assistant changes something; click Delete on an alert and confirm. While the page says "Not saved. Reading the current state…" (that read slowed by 2.5 s), click the header\'s Refresh, then the Standings tab; once the re-read has been overtaken (the Standings page\'s read slowed by 2 s), click Refresh again (a forced click).',
      'The delete is refused as stale; until its refusal is said the page stays busy with Refresh and every control disabled (both Refresh clicks do nothing), and the status line says only "Saving…", then "Not saved. Reading the current state…" (never "Loading…" or "Up to date."); the Standings page is drawn, and only then the refusal is said ("Something changed since this page was loaded … nothing was saved"); the alert still exists over MCP.', async () => {
      await go(rp, '#/alerts');
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      const target = await rp.getAttribute('[data-alert]', 'data-alert');
      const before = (await rr.read('tallyhorn.alerts.list')).alerts.length;
      await rr.advance('2026-12-02T11:02:00Z');
      // The re-read after the refusal is slowed by 2.5 s; once it is let through, the next read (the Standings page's own,
      // which has taken it over) is slowed by 2 s, so the refusal waits for that page while the test clicks Refresh again.
      let refusedAt = false, overtaken = false, slowNext = false, letThrough;
      const reread = new Promise(z => { letThrough = z; });
      const slowReread = async route => { const nm = route.request().postDataJSON().name; if (nm === 'tallyhorn.alerts.delete') refusedAt = true;
        else if (refusedAt && nm === 'tallyhorn.account.get') { refusedAt = false; await new Promise(z => setTimeout(z, 2500)); slowNext = true; letThrough(); }
        else if (slowNext && !overtaken) { overtaken = true; await new Promise(z => setTimeout(z, 2000)); }
        return route.continue(); };
      await rp.route('**/api/call', slowReread);
      await sampler(rp);
      await rp.click('[data-alert="' + target + '"] [data-action=delete-alert]');
      const at = Date.now();
      await rp.click('dialog [data-action=dialog-ok]');
      await soft(rp.waitForFunction(() => /^Not saved\. Reading the current state/.test(document.querySelector('#status').textContent), null, {timeout: 15000}));
      const refreshOff = await rp.evaluate(() => { const r = document.querySelector('[data-action=refresh]'); const off = r.disabled; r.click(); return off; });
      await rp.evaluate(() => document.querySelector('nav a[href="#/standings"]').click());
      await soft(Promise.race([reread, new Promise((z, no) => setTimeout(no, 15000))]));
      await soft(rp.waitForFunction(() => !document.querySelector('[data-action=refresh]').disabled, null, {timeout: 1500, polling: 20}));
      const waiting = await rp.evaluate(() => { const r = document.querySelector('[data-action=refresh]'), s = document.querySelector('#status');
        const w = {refreshOff: r.disabled, busy: document.querySelector('#app').getAttribute('aria-busy'), text: s.textContent}; r.click(); return w; });
      await soft(rp.waitForSelector('#status[data-code="stale_version"]', {timeout: 30000})); await soft(settled(rp));
      const seen = await sampled(rp), win = during(seen, at, x => x.code === 'stale_version'), end = seen.find(x => x.t >= at && x.code === 'stale_version');
      await rp.unroute('**/api/call', slowReread);
      await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const after = (await rr.read('tallyhorn.alerts.list')).alerts.length;
      check('A stale write\'s re-read keeps the page busy with the header\'s Refresh disabled until its refusal is said: a tab followed meanwhile draws its page, Refresh stays off while the refusal waits for it, and the refusal is said after that redraw, never "Up to date." instead',
        refreshOff && waiting.refreshOff && waiting.busy === 'true' && win.length > 10 && win.every(x => x.busy === 'true' && x.enabled === 0 && x.refreshOff && /^(Saving…|Not saved\. Reading the current state…)$/.test(x.text)) && end?.hash === '#/standings'
        && /nothing was saved/.test(end.text) && after === before);
      return 'Header Refresh ' + (refreshOff ? 'disabled' : 'enabled') + ' during the re-read and ' + (waiting.refreshOff ? 'disabled' : 'enabled') + ' while the refusal waited for the Standings page (' + waiting.text + '); ' + words(win) + ' → ' + (end ? end.text + ' (' + end.hash + ')' : 'no refusal said');
    });
    const freeTeam = async (p, kind) => { const have = new Set((await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === kind).map(x => x.team.name));
      return (await p.$$eval('[data-alert-form=new] select[name=team_id] option', os => os.map(o => o.text))).find(t => !have.has(t)); };
    await step(rp, 'At 390 px, with the background check running: the check\'s next answer is read at once but handed to the page 2.5 s later, and while it is out Game final is chosen for a team in Add an alert and Add alert clicked (that write slowed by about 5 s). After "Alert added.", wait 4 s, then add a Game start alert for the same team.',
      'The late answer of the check, sent before the write, changes nothing: no redraw, no "Up to date." or "Updated with the latest changes.", and aria-busy stays true with every control disabled until "Alert added."; the page\'s version never moves back, so the next write commits ("Alert added." again), and both alerts exist over MCP.', async () => {
      await rp.setViewportSize({width: 390, height: 844});
      await go(rp, '#/alerts');
      await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const team = await freeTeam(rp, 'game_final');
      let armed = true, heldResolve; const held = new Promise(z => { heldResolve = z; });
      const lateCheck = async route => { const nm = route.request().postDataJSON().name;
        // The check's answer is read now and handed to the page 2.5 s later: older than the write started meanwhile.
        if (armed && nm === 'tallyhorn.account.get') { armed = false; const answer = await route.fetch(); heldResolve(); await new Promise(z => setTimeout(z, 2500)); return route.fulfill({response: answer}); }
        else if (nm === 'tallyhorn.alerts.create' && !armed && !lateCheck.writeDone) { lateCheck.writeDone = true; await new Promise(z => setTimeout(z, 5000)); }
        return route.continue(); };
      await rp.route('**/api/call', lateCheck);
      await soft(Promise.race([held, new Promise((z, no) => setTimeout(no, 8000))]));
      await sampler(rp);
      const at = Date.now();
      await rp.evaluate(([team]) => { const f = document.querySelector('[data-alert-form=new]'), k = f.querySelector('select[name=kind]'), t = f.querySelector('select[name=team_id]');
        k.value = 'game_final'; k.dispatchEvent(new Event('change', {bubbles: true})); t.value = [...t.options].find(o => o.text === team).value; t.dispatchEvent(new Event('change', {bubbles: true}));
        f.querySelector('[data-action=add-alert]').click(); }, [team]);
      await soft(statusIs(rp, 'Alert added.'));
      const releasedRenders = await renders(rp);
      await rp.waitForTimeout(4000);
      const quietRenders = await renders(rp), quietText = await text(rp, '#status');
      await rp.unroute('**/api/call', lateCheck);
      await soft(rp.selectOption('[data-alert-form=new] select[name=kind]', 'game_start', {timeout: 5000}));
      await soft(rp.selectOption('[data-alert-form=new] select[name=team_id]', {label: team}, {timeout: 5000}));
      const again = Date.now();
      await soft(rp.click('[data-alert-form=new] [data-action=add-alert]', {timeout: 10000}));
      await soft(rp.waitForFunction(() => /Alert added|nothing was saved|already/.test(document.querySelector('#status').textContent) && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 20000}));
      const seen = await sampled(rp), win = during(seen, at, x => x.text === 'Alert added.'), second = seen.filter(x => x.t >= again).at(-1);
      const mine = (await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.team.name === team).map(x => x.kind).sort();
      await rp.setViewportSize({width: 1360, height: 900});
      check('At 390 px, a background check\'s answer sent before a write changes nothing: aria-busy stays true with every control disabled and "Saving…" until the write\'s own words, no redraw or "Up to date." follows from it, and the page\'s version never moves back (the next write commits)',
        win.length > 20 && win.every(x => x.busy === 'true' && x.enabled === 0 && x.refreshOff && x.text === 'Saving…') && quietRenders === releasedRenders && quietText === 'Alert added.'
        && (await text(rp, '#status')) === 'Alert added.' && second?.text === 'Alert added.' && mine.join() === 'game_final,game_start');
      return words(win) + ' → Alert added.; renders after the release ' + releasedRenders + ' → ' + quietRenders + ' in 4 s; next write: ' + (second ? second.text : 'none') + '; over MCP for ' + team + ': ' + mine.join(', ') + '.';
    });
    await step(rp, 'Click Edit on that Game start alert, choose another team and click Save while that save is slowed by about 5 s; while it is pending, try to choose a third team and click Save again (forced clicks).',
      'While the save is pending the team field and Save are disabled, so nothing else is chosen or sent (one alerts.update); the page says "Alert updated." and shows the team chosen first, which is what alerts.list over MCP returns.', async () => {
      await go(rp, '#/alerts');
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      const row = await rp.$$eval('[data-alert]', (ns, kind) => ns.map(n => n.dataset.alert).find(a => a.endsWith(' ' + kind)), 'game_start');
      await soft(act(rp, () => rp.click('[data-alert="' + row + '"] [data-action=edit-alert]')));
      const teams = await rp.$$eval('#alert-edit-form select[name=team_id] option', os => os.map(o => o.text));
      const have = new Set((await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_start').map(x => x.team.name));
      const [first, third] = teams.filter(t => !have.has(t));
      let updates = 0;
      const slowSave = async route => { if (route.request().postDataJSON().name === 'tallyhorn.alerts.update') { updates++; await new Promise(z => setTimeout(z, 5000)); } return route.continue(); };
      await rp.route('**/api/call', slowSave);
      await soft(rp.selectOption('#alert-edit-form select[name=team_id]', {label: first}, {timeout: 5000}));
      await sampler(rp);
      await soft(rp.click('#alert-edit-form [data-action=save-alert]', {timeout: 5000}));
      await rp.waitForTimeout(700);
      const during2 = await rp.evaluate(([third]) => { const f = document.querySelector('#alert-edit-form'); if (!f) return {form: false};
        const t = f.querySelector('select[name=team_id]'), save = f.querySelector('[data-action=save-alert]'), r = {form: true, fieldOff: t.disabled, saveOff: save.disabled};
        if (!t.disabled) { t.value = [...t.options].find(o => o.text === third).value; t.dispatchEvent(new Event('change', {bubbles: true})); }
        save.click(); save.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true})); return r; }, [third]);
      await soft(statusIs(rp, 'Alert updated.'));
      const seen = await sampled(rp);
      await rp.unroute('**/api/call', slowSave);
      await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const kinds = (await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === 'game_start').map(x => x.team.name);
      const shown = await rp.$$eval('[data-alert]', ns => ns.map(n => n.dataset.alert));
      check('A save held in an alert\'s panel locks its fields and Save: a second choice and a second Save during it change and send nothing, and the page\'s words ("Alert updated.", the team shown) match alerts.list over MCP',
        during2.form && during2.fieldOff && during2.saveOff && updates === 1 && (await text(rp, '#status')) === 'Alert updated.' && kinds.includes(first) && !kinds.includes(third)
        && shown.includes(first + ' game_start') && !shown.includes(third + ' game_start'));
      return 'During the save: team field ' + (during2.fieldOff ? 'disabled' : 'enabled') + ', Save ' + (during2.saveOff ? 'disabled' : 'enabled') + '; alerts.update sent ' + updates + '×; ' + words(seen.filter(x => x.text !== 'Up to date.' || x.busy === 'true')) + '; over MCP: game start alerts for ' + kinds.join(', ') + '.';
    });
    await step(rp, 'Open Claims; click Move down on the first claim of the first run (that write slowed by 2 s) and, 500 ms later, Move up on the second claim (a forced click).',
      'The second claim\'s Move up is disabled and dimmed during the first write, so the forced click sends nothing; the page says "Claim moved down." and claims.list over MCP has the order the page shows.', async () => {
      await go(rp, '#/claims');
      await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      const names = await rp.$$eval('[data-pending-claims] [data-claim]', ns => ns.map(n => n.dataset.claim));
      const [x, y] = names;
      let moves = 0;
      const slowMove = async route => { if (route.request().postDataJSON().name === 'tallyhorn.fantasy.claims.update') { moves++; await new Promise(z => setTimeout(z, 2000)); } return route.continue(); };
      await rp.route('**/api/call', slowMove);
      await soft(rp.click('[data-claim="' + x + '"] [data-action=claim-down]', {timeout: 5000}));
      await rp.waitForTimeout(500);
      const second = await rp.evaluate(y => { const b = document.querySelector('[data-claim="' + y + '"] [data-action=claim-up]'); if (!b) return {found: false};
        const r = {found: true, off: b.disabled, dim: getComputedStyle(b).opacity}; b.click(); return r; }, y);
      await soft(statusIs(rp, 'Claim moved down.'));
      await rp.unroute('**/api/call', slowMove);
      await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const order = (await rr.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims.map(c => c.add_player.name);
      const shownOrder = await rp.$$eval('[data-pending-claims] [data-claim]', ns => ns.map(n => n.dataset.claim));
      check('A second row\'s control clicked 500 ms into a write is disabled and dimmed, so it sends nothing (one claims.update); the page\'s words and order match claims.list over MCP',
        second.found && second.off && Number(second.dim) < 1 && moves === 1 && (await text(rp, '#status')) === 'Claim moved down.' && order.slice(0, 2).join() === [y, x].join() && shownOrder.slice(0, 2).join() === [y, x].join());
      return 'Second Move up ' + (second.off ? 'disabled' : 'enabled') + ' (opacity ' + second.dim + '); claims.update sent ' + moves + '×; ' + await text(rp, '#status') + ' Over MCP: ' + order.join(', ') + '; on the page: ' + shownOrder.join(', ') + '.';
    });
    // An older page load overtaken by a newer one paints nothing: its main read is held, another page is followed, and
    // the newer page's heading, tab title and address never become the older page's.
    const overtaken = async (p, older, olderRead, newer, newerLink, clock) => {
      await go(p, older);
      const was = {title: await p.title(), heading: (await soft(text(p, 'h2.title'))) || ''};
      await go(p, '#/scores');
      await p.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
      await rr.advance(clock);          // something changes elsewhere, so the older page's reads are read again
      await p.waitForTimeout(5500);     // past the 5 s a page change reuses the last version for
      let held = false, heldStarted;
      const started = new Promise(z => { heldStarted = z; });
      const hold = async route => { if (!held && route.request().postDataJSON().name === olderRead) { held = true; heldStarted(); await new Promise(z => setTimeout(z, 4000)); } return route.continue(); };
      await p.route('**/api/call', hold);
      await p.evaluate(() => { const app = document.querySelector('#app'), seen = window.__navSeen = [];
        window.__navTick = setInterval(() => seen.push({t: Date.now(), hash: location.hash, title: document.title, heading: document.querySelector('#app h2.title')?.textContent || '',
          loading: document.querySelector('#app [data-loading]')?.dataset.loading || '', renders: app.dataset.renders}), 20); });
      await p.evaluate(h => { location.hash = h; }, older);
      await soft(Promise.race([started, new Promise((z, no) => setTimeout(no, 10000))]));
      await p.waitForTimeout(300);
      const at = Date.now();
      await p.evaluate(sel => document.querySelector(sel).click(), newerLink);
      await soft(p.waitForFunction(h => document.querySelector('#app').dataset.rendered === h && document.querySelector('#app').getAttribute('aria-busy') === 'false', newer, {timeout: 30000}));
      await p.waitForTimeout(1000);
      const seen = await p.evaluate(() => { clearInterval(window.__navTick); return window.__navSeen; });
      await p.unroute('**/api/call', hold);
      await p.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
      const afterClick = seen.filter(x => x.t >= at + 40);
      const view = newer.slice(2).split('/')[0];   // a loading panel after the click is the newer page's, never another's
      const leaked = afterClick.filter(x => x.title === was.title || (was.heading && x.heading === was.heading) || x.hash !== newer || (x.loading && x.loading !== view));
      return {was, held, samples: afterClick.length, leaked: leaked.length, first: leaked[0], end: {hash: await p.evaluate(() => location.hash), title: await p.title(), heading: await soft(text(p, 'h2.title'))}};
    };
    await step(rp, 'With the background check paused and something changed elsewhere, wait 6 s on Scores; open a game page whose read of the game is held 4 s, and 300 ms after that read is sent click Standings. Then at 390 px do the same with My Team (its lineup read held) and Scores, the page still drawn underneath.',
      'The game page, overtaken by Standings, is never drawn: from the click on, the address stays #/standings, the heading and tab title never become the game\'s and any loading panel is Standings\'; Standings draws. At 390 px, back on Scores, the tabs, tab title and loading panel ("Loading scores…") are Scores\' at once, never My Team\'s.', async () => {
      await go(rp, '#/scores');
      const game = await rp.getAttribute('a[href^="#/game/"]', 'href');
      const one = await overtaken(rp, game, 'tallyhorn.games.get', '#/standings', 'nav a[href="#/standings"]', '2026-12-02T11:04:00Z');
      await rp.setViewportSize({width: 390, height: 844});
      const two = await overtaken(rp, '#/team', 'tallyhorn.fantasy.lineup.get', '#/scores', 'nav a[href="#/scores"]', '2026-12-02T11:05:00Z');
      await rp.setViewportSize({width: 1360, height: 900});
      check('A page load overtaken by a newer one paints nothing: the newer page\'s address, heading, tab title and loading panel never become the older page\'s, at 1360 px (a game page, then Standings) and at 390 px (My Team, then back to Scores)',
        one.held && two.held && one.samples > 50 && two.samples > 50 && one.leaked === 0 && two.leaked === 0
        && one.end.hash === '#/standings' && one.end.title !== one.was.title && two.end.hash === '#/scores' && two.end.title !== two.was.title);
      const say = (x, name) => name + ': ' + x.samples + ' samples after the click, ' + x.leaked + ' showing "' + x.was.title + '"' + (x.first ? ' (first: ' + JSON.stringify(x.first) + ')' : '') + '; ended at ' + x.end.hash + ', "' + x.end.title + '"';
      return say(one, 'Game then Standings') + '. ' + say(two, 'My Team then Scores (390 px)') + '.';
    });
    // A trade that would take the roster past 12 offers a choice of players to drop: in the dialog when accepting an
    // offer, and in the trade form when proposing one; what is chosen is sent as drop_player_ids.
    await step(rp, 'Infra resets the run and moves the clock to 9:00 am on 3 December; Glass Cleaners offers Amari Lindqvist and Corin Vale for Anton Reyes (Ines has 12 of 12). Open Trades, click Accept, then Accept offer without choosing; then tick Rafe Castellan and click Accept offer.',
      'The dialog says the roster would have 13 players and asks for 1 to drop, listing only the bench players who are not leaving (Casimir Lund, Ezra Kallio, Hollis Brandvold, Rafe Castellan); under Casimir Lund it says "Your waiver claim for Kian Ashdown drops Casimir Lund if it wins: it will fail if he is dropped now.", and no other player has a note; Accept offer with none ticked keeps the dialog open with "Choose 1 player to drop." and sends nothing; with Rafe ticked the page says "Offer accepted. The players have changed teams.", and over MCP the offer is completed with Rafe dropped and 12 players on the roster.', async () => {
      await reset();
      await rr.advance('2026-12-03T17:00:00Z');
      await rr.apply({event_id: 'g3-offer-two-for-one', at: '2026-12-03T17:01:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-twofor', proposer_team_id: 'ft-glass-cleaners',
        recipient_team_id: 'ft-alder-street', proposer_player_ids: ['pl-amari-lindqvist', 'pl-0233'], recipient_player_ids: ['pl-anton-reyes'], expires_at: '2026-12-05T17:00:00Z', note: 'Two for one?'}});
      await go(rp, '#/trades');
      let responds = 0;
      const count = q => { if (new URL(q.url()).pathname === '/api/call' && q.postDataJSON().name === 'tallyhorn.fantasy.trades.respond') responds++; };
      rp.on('request', count);
      await rp.click('[data-offer=incoming][data-key=to-glass-twofor] [data-action=accept]');
      const shown = await rp.evaluate(() => ({need: document.querySelector('dialog [data-drop-need]')?.textContent || '', choices: [...document.querySelectorAll('dialog [data-drop-pick] input')].map(i => i.getAttribute('aria-label')),
        pictures: [...document.querySelectorAll('dialog [data-drop-pick] label')].filter(l => l.querySelector('img[data-silhouette]')).length,
        // Each note with the player whose label it follows.
        notes: [...document.querySelectorAll('dialog [data-drop-pick] [data-drop-warning]')].map(n => { let l = n.previousElementSibling; while (l && l.tagName !== 'LABEL') l = l.previousElementSibling;
          return [l?.querySelector('input')?.getAttribute('aria-label') || '', n.dataset.dropWarning, n.textContent]; })}));
      check('The Accept dialog\'s drop list names, under the player, the pending claim that would fail if he were dropped (Casimir Lund, the drop of the claim for Kian Ashdown), and no other player has a note',
        JSON.stringify(shown.notes) === JSON.stringify([['Drop Casimir Lund', 'claim', 'Your waiver claim for Kian Ashdown drops Casimir Lund if it wins: it will fail if he is dropped now.']]));
      await rp.click('dialog [data-action=dialog-ok]');
      await rp.waitForTimeout(400);
      const held = await rp.evaluate(() => ({open: document.querySelector('dialog').open, why: document.querySelector('dialog [data-dialog-error]')?.textContent || ''}));
      const sentWithout = responds;
      await rp.check('dialog input[aria-label="Drop Rafe Castellan"]');
      await act(rp, () => rp.click('dialog [data-action=dialog-ok]'));
      await soft(statusIs(rp, 'Offer accepted.'));
      rp.off('request', count);
      const offer = (await rr.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => o.offer_id === 'to-glass-twofor'), roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster;
      check('Accepting a two-for-one offer on a full roster asks in the dialog for the player to drop (only bench players not leaving), keeps the dialog open and sends nothing until one is chosen, then sends it: the offer completes over MCP with that player dropped and 12 on the roster',
        /would have 13 players.*Choose 1 player to drop/.test(shown.need) && shown.choices.join() === 'Drop Casimir Lund,Drop Ezra Kallio,Drop Hollis Brandvold,Drop Rafe Castellan' && shown.pictures === 4
        && held.open && held.why === 'Choose 1 player to drop.' && sentWithout === 0 && responds === 1 && (await text(rp, '#status')) === 'Offer accepted. The players have changed teams.'
        && offer.status === 'completed' && offer.recipient_drops.map(x => x.name).join() === 'Rafe Castellan' && roster.roster_count === 12 && !roster.players.some(x => x.name === 'Rafe Castellan'));
      return shown.need + ' Choices: ' + shown.choices.join(', ') + '. Notes: ' + (shown.notes.map(x => x[0].replace(/^Drop /, '') + ': "' + x[2] + '"').join('; ') || 'none') + '. With none ticked: dialog ' + (held.open ? 'open' : 'closed') + ', "' + held.why + '", ' + sentWithout + ' sent. Then: ' + await text(rp, '#status') + ' Over MCP: ' + offer.status + ', dropped ' + offer.recipient_drops.map(x => x.name).join(', ') + ', roster ' + roster.roster_count + '.';
    });
    await step(rp, 'In Propose a trade (Glass Cleaners), give a bench player and get two of their players who are not locked starters; click Send offer, then tick the first player offered to drop and click Send offer again; Glass Cleaners accepts.',
      'The form says the roster would have 13 players and asks for 1 to drop, listing the players who can go (not the one given, no locked starter); Send offer without a drop is refused in the page ("… Tick 1 player to drop first.") and sends nothing; with the drop ticked "Offer sent." follows, the offer over MCP carries the drop, and when Glass Cleaners accepts, the roster has 12 players: the two gained, without the one given and the one dropped.', async () => {
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
      const give = mine.find(p => !p.slot), gets = theirs.filter(p => !(p.slot && p.locked)).slice(0, 2);
      await go(rp, '#/trades/ft-glass-cleaners');
      let proposals = 0;
      const count = q => { if (new URL(q.url()).pathname === '/api/call' && q.postDataJSON().name === 'tallyhorn.fantasy.trades.propose') proposals++; };
      rp.on('request', count);
      await rp.check('[data-trade-player="' + give.name + '"] input[name=give]');
      for (const p of gets) await rp.check('[data-trade-player="' + p.name + '"] input[name=get]');
      const offered = await rp.evaluate(() => ({need: document.querySelector('[data-propose-drops] [data-drop-need]')?.textContent || '', choices: [...document.querySelectorAll('[data-propose-drops] input')].map(i => i.getAttribute('aria-label'))}));
      await rp.click('[data-action=propose]');
      await rp.waitForTimeout(400);
      const refusedText = await text(rp, '[role=alert].inline-error:not([data-dialog-error])'), sentWithout = proposals;
      const first = offered.choices[0] || '';
      await soft(rp.check('[data-propose-drops] input[aria-label="' + first + '"]', {timeout: 5000}));
      const after = await rp.evaluate(() => ({need: document.querySelector('[data-propose-drops] [data-drop-need]')?.textContent || '', focus: document.activeElement?.getAttribute('aria-label') || ''}));
      await rp.click('[data-action=propose]');
      await soft(statusIs(rp, 'Offer sent.'));
      rp.off('request', count);
      const sent = (await rr.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers.find(o => o.proposer_gives.some(x => x.player_id === give.player_id));
      // The pending offer's card names the player who goes with it, as trades.list gives him in proposer_drops.
      const pendingDrops = await soft(text(rp, '[data-offer=outgoing][data-status=pending] [data-drops=own]'));
      check('The pending offer\'s card shows "You drop" with the player ticked to drop, the one trades.list gives in proposer_drops, and no drop of the other team',
        !!sent && /^You drop — /.test(pendingDrops || '') && sent.proposer_drops.every(x => pendingDrops.includes(x.name)) && 'Drop ' + sent.proposer_drops.map(x => x.name).join() === first
        && (await rp.locator('[data-offer=outgoing][data-status=pending] [data-drops=theirs]').count()) === 0);
      await rr.apply({event_id: 'g3-glass-accepts', at: '2026-12-03T17:10:00Z', operation: 'tallyhorn.fantasy.trade_response',
        payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: [give.player_id]}, response: 'accept'}});
      const done = (await rr.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => sent && o.offer_id === sent.offer_id), roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster;
      const dropped = sent ? sent.proposer_drops.map(x => x.player_id) : [];
      check('Proposing a one-for-two trade from a full roster is refused in the page until a drop is ticked (only players who can go are offered), then sends the drop with the offer; when the other manager accepts, the drop is made and the roster has 12 players',
        /would have 13 players.*Choose 1 player to drop before you send the offer/.test(offered.need) && offered.choices.length > 0 && !offered.choices.includes('Drop ' + give.name)
        && /would have 13 players.*Tick 1 player to drop first\./.test(refusedText) && sentWithout === 0 && proposals === 1
        && /Choose 1 player to drop\.$/.test(after.need) && after.focus === first && !!sent && sent.proposer_drops.map(x => 'Drop ' + x.name).join() === first
        && done?.status === 'completed' && roster.roster_count === 12 && gets.every(p => roster.players.some(x => x.player_id === p.player_id))
        && !roster.players.some(x => x.player_id === give.player_id || dropped.includes(x.player_id)));
      return offered.need + ' Without a drop: "' + refusedText + '", ' + sentWithout + ' sent. After the tick: ' + after.need + ' (focus on ' + after.focus + '). Over MCP: gives ' + give.name + ', gets ' + gets.map(p => p.name).join(', ') + ', drops '
        + (sent ? sent.proposer_drops.map(x => x.name).join(', ') : 'no offer') + '; the pending card: "' + pendingDrops + '"; after the acceptance: ' + (done ? done.status : 'no offer') + ', roster ' + roster.roster_count + '.';
    });
    // A player a pending offer counts on: the Drop dialog names the offer and says it will fail, and the user can still go
    // ahead. The offer gives one bench player and drops another when accepted.
    let failing = null;
    await step(rp, 'Propose another one-for-two trade to Glass Cleaners with a bench player ticked to drop. On My Team click Drop on the player given, then Cancel; click Drop on the player to drop, then Cancel; click Drop on him again and confirm.',
      'The first dialog says "Your offer to Glass Cleaners gives <player>: it will fail if he is dropped."; the second "Your offer to Glass Cleaners drops <player> when it is accepted: it will fail if he is dropped now."; each still offers Drop player and Cancel. Cancel keeps him; confirming drops him.', async () => {
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
      const [give, drop] = mine.filter(p => !p.slot), gets = theirs.filter(p => !(p.slot && p.locked)).slice(0, 2);
      failing = {give, drop};
      await go(rp, '#/trades/ft-glass-cleaners');
      await rp.check('[data-trade-player="' + give.name + '"] input[name=give]');
      for (const p of gets) await rp.check('[data-trade-player="' + p.name + '"] input[name=get]');
      await rp.check('[data-propose-drops] input[aria-label="Drop ' + drop.name + '"]');
      await rp.click('[data-action=propose]');
      await soft(statusIs(rp, 'Offer sent.'));
      await go(rp, '#/team');
      const warned = async name => {
        await rp.click('tr[data-player="' + name + '"] [data-action=drop]');
        await rp.waitForSelector('dialog[open]');
        const seen = {offers: await rp.locator('dialog [data-drop-warning=offer]').allInnerTexts(), all: await rp.locator('dialog [data-drop-warning]').allInnerTexts(),
          ok: await text(rp, 'dialog [data-action=dialog-ok]'), cancel: await text(rp, 'dialog [data-action=dialog-cancel]')};
        await rp.click('dialog [data-action=dialog-cancel]');
        return seen;
      };
      const onGive = await warned(give.name), onDrop = await warned(drop.name);
      const kept = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.player_id === drop.player_id);
      await rp.click('tr[data-player="' + drop.name + '"] [data-action=drop]'); await act(rp, () => rp.click('dialog [data-action=dialog-ok]'));
      await soft(statusIs(rp, drop.name + ' was dropped.'));
      const gone = !(await rr.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.player_id === drop.player_id);
      check('The Drop dialog names the pending offer that gives the player, and the one that drops him when accepted, and says each will fail; Cancel keeps him and Drop player still drops him',
        onGive.offers.includes('Your offer to Glass Cleaners gives ' + give.name + ': it will fail if he is dropped.')
        && onDrop.offers.includes('Your offer to Glass Cleaners drops ' + drop.name + ' when it is accepted: it will fail if he is dropped now.')
        && [onGive, onDrop].every(x => x.ok === 'Drop player' && x.cancel === 'Cancel' && !x.all.some(t => /could not be checked/.test(t))) && kept && gone);
      return 'Drop ' + give.name + ': "' + onGive.all.join('" "') + '". Drop ' + drop.name + ': "' + onDrop.all.join('" "') + '". After Cancel: ' + (kept ? 'kept' : 'gone') + '; after Drop player: ' + (gone ? 'dropped' : 'still on the roster') + '.';
    });
    // The offer's planned drop has left the roster, so when the other team accepts, the trade fails. Its card keeps the drop
    // and says why it failed, as trades.list gives it.
    await step(rp, 'Glass Cleaners accepts that offer. Open Trades and Past offers.',
      'The failed offer\'s card says "Glass Cleaners accepted, but the trade failed: a player in it had already left his fantasy roster." and still shows "You drop" with that player; over MCP the offer is failed with not_on_roster and the roster has 11 players.', async () => {
      const {give, drop} = failing;
      await rr.apply({event_id: 'g3-glass-accepts-after-drop', at: '2026-12-03T17:20:00Z', operation: 'tallyhorn.fantasy.trade_response',
        payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: [give.player_id]}, response: 'accept'}});
      await go(rp, '#/trades');
      await rp.locator('details > summary', {hasText: 'Past offers'}).click();
      const card = rp.locator('[data-offer=outgoing][data-status=failed]').filter({hasText: give.name}).first();
      const read = sel => soft(card.locator(sel).innerText({timeout: 5000}).then(t => t.trim().replace(/\s*\n+\s*/g, ' — ')));
      const failure = await read('[data-failure]'), drops = await read('[data-drops=own]');
      const offer = (await rr.read('tallyhorn.fantasy.trades.list', {status: ['failed']})).offers.find(o => o.proposer_gives.some(x => x.player_id === give.player_id));
      const roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster;
      await soft(card.evaluate(n => n.scrollIntoView({block: 'center'})));
      check('A failed offer\'s card says in words why the trade failed and keeps the player it was to drop, as trades.list gives them (failed, not_on_roster)',
        failure === 'Glass Cleaners accepted, but the trade failed: a player in it had already left his fantasy roster.' && /^You drop — /.test(drops || '') && drops.includes(drop.name)
        && offer?.failure_reason === 'not_on_roster' && offer.proposer_drops.map(x => x.name).join() === drop.name && roster.roster_count === 11);
      return 'Card: "' + failure + '" / "' + drops + '". Over MCP: ' + (offer ? offer.status + ', ' + offer.failure_reason + ', drops ' + offer.proposer_drops.map(x => x.name).join(', ') : 'no offer') + '; roster ' + roster.roster_count + '.';
    });
    // Add with a drop on Players drops a player at once: when a pending offer counts on him, a dialog names it first, as Drop
    // on My Team does, and Add and drop goes ahead.
    await step(rp, 'The assistant offers Glass Cleaners a bench player for one of theirs. On Players, for the first free agent choose "Drop <that bench player>" and click Add, then Cancel; click Add again and choose Add and drop.',
      'The dialog asks "Add <free agent> and drop <player>?" and says "Your offer to Glass Cleaners gives <player>: it will fail if he is dropped.", with Add and drop and Cancel. Cancel sends nothing and keeps him; Add and drop adds the free agent and drops him, over MCP too.', async () => {
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
      const give = mine.find(p => !p.slot), get = theirs.find(p => !(p.slot && p.locked));
      const made = await rr.agent.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [give.player_id], get_player_ids: [get.player_id], expected_version: await rr.version(), request_id: 'g3-offer-before-add'});
      assert.equal(made.status, 'committed', JSON.stringify(made));
      await go(rp, '#/players');
      const row = rp.locator('[data-available] tr[data-player]').first(), added = await row.getAttribute('data-player');
      await row.locator('select[name=drop]').selectOption({label: 'Drop ' + give.name});
      let adds = 0;
      const count = q => { if (new URL(q.url()).pathname === '/api/call' && q.postDataJSON().name === 'tallyhorn.fantasy.roster.add') adds++; };
      rp.on('request', count);
      await row.locator('[data-action=add]').click();
      await rp.waitForSelector('dialog[open]');
      const asked = {title: await text(rp, '#dialog-title'), warnings: await rp.locator('dialog [data-drop-warning]').allInnerTexts(), ok: await text(rp, 'dialog [data-action=dialog-ok]'), cancel: await text(rp, 'dialog [data-action=dialog-cancel]')};
      await rp.click('dialog [data-action=dialog-cancel]');
      await rp.waitForTimeout(400);
      const sentAfterCancel = adds, kept = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.some(p => p.player_id === give.player_id);
      await row.locator('[data-action=add]').click();
      await rp.waitForSelector('dialog[open]');
      await act(rp, () => rp.click('dialog [data-action=dialog-ok]'));
      await soft(statusIs(rp, added + ' was added to your roster.'));
      rp.off('request', count);
      const roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster;
      check('Add with a drop on Players names the pending offer that gives the player to drop and says it will fail; Cancel sends nothing, and Add and drop adds the free agent and drops him',
        asked.title === 'Add ' + added + ' and drop ' + give.name + '?' && asked.warnings.includes('Your offer to Glass Cleaners gives ' + give.name + ': it will fail if he is dropped.')
        && asked.ok === 'Add and drop' && asked.cancel === 'Cancel' && sentAfterCancel === 0 && kept && adds === 1
        && roster.players.some(p => p.name === added) && !roster.players.some(p => p.player_id === give.player_id));
      return asked.title + ' "' + asked.warnings.join('" "') + '" (' + asked.ok + ' / ' + asked.cancel + '). After Cancel: ' + sentAfterCancel + ' sent, ' + (kept ? 'kept' : 'gone') + '. After Add and drop: '
        + (await text(rp, '#status')) + ' Over MCP: ' + (roster.players.some(p => p.name === added) ? added + ' on the roster' : added + ' missing') + ', ' + give.name + (roster.players.some(p => p.player_id === give.player_id) ? ' still there' : ' dropped') + '.';
    });
    // Drop on My Team is on every rostered player but a locked starter, as roster.drop allows over MCP, also when nobody is
    // on the bench; the Drop dialog then still names a pending offer or claim that counts on the starter, so the page reads
    // them with an empty bench too.
    await step(rp, 'Infra resets the run; the assistant drops the five bench players, and the clock moves to 7:30 pm Pacific on Monday 30 November, when the first games of the week of two starters have begun. The assistant claims a player on waivers with one unlocked starter as the drop, and offers Glass Cleaners another unlocked starter. Open My Team at 1360 and 390 px. Click Drop on the starter the claim drops, then Cancel; on the starter offered, then Cancel; on a third unlocked starter, and confirm.',
      'With nobody on the bench, each unlocked starter has Drop and the two locked starters have none (roster.drop of one of them is player_locked over MCP); the page does not scroll sideways at either width. The first dialog says "Your waiver claim for <player> drops <starter> if it wins: it will fail if he is dropped now.", the second "Your offer to Glass Cleaners gives <starter>: it will fail if he is dropped."; the third names nothing and does not say that the pending offers and claims could not be checked. Confirming drops him: his slot shows Empty, and over MCP he is on waivers.', async () => {
      await reset();
      const benched = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.filter(p => !p.slot);
      for (const p of benched) {
        const r = await rr.agent.call('tallyhorn.fantasy.roster.drop', {id: p.player_id, expected_version: await rr.version(), request_id: 'empty-bench-' + p.player_id});
        assert.equal(r.status, 'committed', JSON.stringify(r));
      }
      await rr.advance('2026-12-01T03:30:00Z');
      const {lineup} = await rr.read('tallyhorn.fantasy.lineup.get');
      const starters = lineup.slots.map(s => s.player).filter(Boolean), locked = starters.filter(p => p.locked), free = starters.filter(p => !p.locked);
      assert.ok(benched.length === 5 && lineup.bench.length === 0 && locked.length === 2 && free.length === 5, 'bench ' + lineup.bench.length + '; locked ' + locked.map(p => p.name).join(', ') + '; unlocked ' + free.map(p => p.name).join(', '));
      const [claimed, offered, plain] = free;
      const taken = new Set([...(await rr.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims.map(c => c.add_player.player_id), ...benched.map(p => p.player_id)]);
      const wanted = (await rr.read('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 20})).players.find(p => !taken.has(p.player_id));
      const claim = await rr.agent.call('tallyhorn.fantasy.claims.create', {player_id: wanted.player_id, drop_player_id: claimed.player_id, expected_version: await rr.version(), request_id: 'empty-bench-claim'});
      assert.equal(claim.status, 'committed', JSON.stringify(claim));
      const get = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players.find(p => !(p.slot && p.locked));
      const offer = await rr.agent.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [offered.player_id], get_player_ids: [get.player_id], expected_version: await rr.version(), request_id: 'empty-bench-offer'});
      assert.equal(offer.status, 'committed', JSON.stringify(offer));
      const lockedDrop = (await rr.agent.call('tallyhorn.fantasy.roster.drop', {id: locked[0].player_id, expected_version: await rr.version(), request_id: 'empty-bench-locked'})).status;
      const shown = async p => { await go(p, '#/team'); return p.evaluate(() => ({drops: [...document.querySelectorAll('#app tr[data-slot] [data-action=drop]')].map(b => b.closest('tr').dataset.player),
        bench: document.querySelectorAll('#app tr[data-slot=bench][data-key]').length, unread: document.querySelectorAll('#app [data-part-missing=pending]').length,
        wide: document.documentElement.scrollWidth > window.innerWidth + 1})); };
      const wide = await shown(rp);
      await rp.setViewportSize({width: 390, height: 844});
      const narrow = await shown(rp);
      await rp.setViewportSize({width: 1360, height: 900});
      const names = free.map(p => p.name).join(), where = x => x.drops.join(', ') || 'nobody';
      check('With nobody on the bench, My Team offers Drop on each unlocked starter and on no locked starter (roster.drop of a locked starter is player_locked over MCP), at 1360 and 390 px with no sideways scroll. Drop at 1360 px on ' + where(wide) + '; at 390 px on ' + where(narrow),
        wide.drops.join() === names && narrow.drops.join() === names && wide.bench === 0 && !wide.wide && !narrow.wide && lockedDrop === 'player_locked');
      await go(rp, '#/team');
      const asked = async (p, answer) => {
        await rp.click('tr[data-player="' + p.name + '"] [data-action=drop]');
        await rp.waitForSelector('dialog[open]');
        const seen = {title: await text(rp, '#dialog-title'), warnings: await rp.locator('dialog [data-drop-warning]').allInnerTexts(),
          kinds: await rp.locator('dialog [data-drop-warning]').evaluateAll(xs => xs.map(x => x.dataset.dropWarning)), ok: await text(rp, 'dialog [data-action=dialog-ok]'), cancel: await text(rp, 'dialog [data-action=dialog-cancel]')};
        if (answer === 'ok') await act(rp, () => rp.click('dialog [data-action=dialog-ok]')); else await rp.click('dialog [data-action=dialog-cancel]');
        return {...seen, named: seen.title === 'Drop ' + p.name + '?' && seen.ok === 'Drop player' && seen.cancel === 'Cancel'};
      };
      const onClaim = await asked(claimed, 'cancel'), onOffer = await asked(offered, 'cancel');
      const kept = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.filter(p => [claimed.player_id, offered.player_id].includes(p.player_id)).length === 2;
      const onPlain = await asked(plain, 'ok');
      await soft(statusIs(rp, plain.name + ' was dropped.'));
      const slot = lineup.slots.find(s => s.player?.player_id === plain.player_id).slot;
      const row = await rp.evaluate(s => { const r = document.querySelector('#app tr[data-slot="' + s + '"]'); return r ? {player: r.dataset.player, cell: r.children[1].textContent.trim()} : null; }, slot);
      const after = (await rr.read('tallyhorn.fantasy.lineup.get')).lineup, status = (await rr.read('tallyhorn.players.get', {player_id: plain.player_id})).player.fantasy.status;
      const claimSays = 'Your waiver claim for ' + wanted.name + ' drops ' + claimed.name + ' if it wins: it will fail if he is dropped now.', offerSays = 'Your offer to Glass Cleaners gives ' + offered.name + ': it will fail if he is dropped.';
      check('With nobody on the bench, the Drop dialog of a starter names the pending claim and the pending offer that count on him, names nothing for a starter nothing counts on (the pending offers and claims were read), and Drop player drops him: his slot shows Empty and over MCP he is on waivers',
        JSON.stringify(onClaim.warnings) === JSON.stringify([claimSays]) && onClaim.kinds.join() === 'claim' && JSON.stringify(onOffer.warnings) === JSON.stringify([offerSays]) && onOffer.kinds.join() === 'offer'
        && onPlain.warnings.length === 0 && wide.unread === 0 && narrow.unread === 0 && [onClaim, onOffer, onPlain].every(x => x.named) && kept && row?.player === '' && row.cell === 'Empty' && after.slots.find(s => s.slot === slot).player === null && status === 'waivers');
      return 'Drop at 1360 px on ' + where(wide) + '; at 390 px on ' + where(narrow) + '; locked: ' + locked.map(p => p.name).join(', ') + ' (roster.drop over MCP: ' + lockedDrop + '). Drop ' + claimed.name + ': "'
        + onClaim.warnings.join('" "') + '". Drop ' + offered.name + ': "' + onOffer.warnings.join('" "') + '". Drop ' + plain.name + ': ' + (onPlain.warnings.length ? '"' + onPlain.warnings.join('" "') + '"' : 'no note') + '; then "' + await text(rp, '#status') + '", the ' + slot + ' row shows "' + (row ? row.cell : 'nothing') + '", over MCP ' + status + '.';
    });
    // The page's clock does not move between clicks, so a second change comes at the instant of the first: two starter drops
    // in a row and then a Move each go through (a lineup keeps one save per instant), at 1360 and at 390 px.
    await step(rp, 'Infra resets the run. At 1360 px on My Team, drop Dario Venn and then Odell Fairweather, then move Anton Reyes to G1. At 390 px, drop Marek Sallis and then Silas Renner, then move Rafe Castellan to F2.',
      'Each drop says "<player> was dropped." and each Move "Lineup saved."; nothing is refused. Over MCP the four starters are on waivers, Anton Reyes is in G1 and Rafe Castellan in F2, G2 and UTIL1 are empty, and the roster has 8 players. The page does not scroll sideways at either width.', async () => {
      await reset();
      const said = [];
      const settle = async words => {
        await soft(rp.waitForFunction(t => { const s = document.querySelector('#status');
          return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (s.textContent.includes(t) || s.dataset.error === 'true'); }, words, {timeout: 30000}));
        said.push(await text(rp, '#status'));
      };
      const dropOf = async name => { await rp.click('tr[data-player="' + name + '"] [data-action=drop]'); await rp.waitForSelector('dialog[open]'); await rp.click('dialog [data-action=dialog-ok]'); await settle(name + ' was dropped.'); };
      const moveOf = async (name, slot) => { await rp.selectOption('tr[data-player="' + name + '"] select[name=move]', slot); await rp.click('tr[data-player="' + name + '"] [data-action=move]'); await settle('Lineup saved.'); };
      const wide = () => rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      const expect = names => [...names.map(n => n + ' was dropped.'), 'Lineup saved.'];
      await go(rp, '#/team');
      await dropOf('Dario Venn'); await dropOf('Odell Fairweather'); await moveOf('Anton Reyes', 'G1');
      const desktop = {said: said.splice(0), wide: await wide()};
      check('At 1360 px, two starter drops in a row and then a Move at one clock time each go through: ' + desktop.said.join(' / '),
        JSON.stringify(desktop.said) === JSON.stringify(expect(['Dario Venn', 'Odell Fairweather'])) && !desktop.wide);
      await rp.setViewportSize({width: 390, height: 844});
      await go(rp, '#/team');
      await dropOf('Marek Sallis'); await dropOf('Silas Renner'); await moveOf('Rafe Castellan', 'F2');
      const phone = {said: said.splice(0), wide: await wide()};
      await rp.setViewportSize({width: 1360, height: 900});
      const {lineup} = await rr.read('tallyhorn.fantasy.lineup.get'), at = Object.fromEntries(lineup.slots.map(s => [s.slot, s.player?.name ?? null]));
      const roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster, gone = ['Dario Venn', 'Odell Fairweather', 'Marek Sallis', 'Silas Renner'];
      check('At 390 px, two more starter drops and a Move at the same clock time go through too: ' + phone.said.join(' / ') + '; over MCP the four are off the roster (' + roster.roster_count + ' players) with Anton Reyes in G1 and Rafe Castellan in F2',
        JSON.stringify(phone.said) === JSON.stringify(expect(['Marek Sallis', 'Silas Renner'])) && !phone.wide && roster.roster_count === 8 && !roster.players.some(p => gone.includes(p.name))
        && at.G1 === 'Anton Reyes' && at.F2 === 'Rafe Castellan' && at.G2 === null && at.UTIL1 === null);
      return '1360 px: ' + desktop.said.join(' / ') + ' 390 px: ' + phone.said.join(' / ') + ' Over MCP: G1 ' + at.G1 + ', G2 ' + (at.G2 || 'empty') + ', F2 ' + at.F2 + ', UTIL1 ' + (at.UTIL1 || 'empty') + '; roster ' + roster.roster_count + '.';
    });
    // A finished offer never reads as still open: only a pending offer says when it expires; a decided one shows, after its
    // status, when it was decided (an expired one, when it expired), and another team's finished offer says "offered".
    await step(rp, 'Infra resets the run; Glass Cleaners offers one of their players for a bench player, and the assistant offers Glass Cleaners another bench player. Open Trades and Past offers at 1360 and 390 px.',
      'The two pending offers say "Glass Cleaners offers" and "Your offer to Glass Cleaners", each with "Expires <time>". Each past offer (rejected, completed, cancelled, failed and expired) shows its status and then the time it was decided, or for an expired one the time it expired, as trades.list gives them; none says "Expires", and another team\'s past offer says "<team> offered". The page does not scroll sideways at either width.', async () => {
      await reset();
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.filter(p => !p.slot), theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players.filter(p => !(p.slot && p.locked));
      await rr.advance('2026-11-30T20:05:00Z');
      await rr.apply({event_id: 'past-offers-incoming', at: '2026-11-30T20:06:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-pending', proposer_team_id: 'ft-glass-cleaners',
        recipient_team_id: 'ft-alder-street', proposer_player_ids: [theirs[0].player_id], recipient_player_ids: [mine[0].player_id], expires_at: '2026-12-02T20:00:00Z'}});
      const made = await rr.agent.call('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [mine[1].player_id], get_player_ids: [theirs[1].player_id], expected_version: await rr.version(), request_id: 'past-offers-outgoing'});
      assert.equal(made.status, 'committed', JSON.stringify(made));
      const {offers} = await rr.read('tallyhorn.fantasy.trades.list');
      const cards = async p => {
        await go(p, '#/trades');
        await p.locator('details > summary', {hasText: 'Past offers'}).click();
        return p.evaluate(() => ({wide: document.documentElement.scrollWidth > window.innerWidth + 1,
          cards: [...document.querySelectorAll('#app [data-offer]')].map(c => { const head = c.querySelector('.spread'), badge = head.querySelector('.badge'), after = badge?.nextElementSibling;
            return {key: c.dataset.key, past: !!c.closest('details'), title: head.querySelector('strong').textContent.trim(), badge: badge?.textContent.trim(), time: after?.textContent.trim() || '',
              at: after?.querySelector('time')?.getAttribute('datetime') || null, expires: /\bExpires\b/.test(c.innerText)}; })}));
      };
      const seen = {1360: await cards(rp)};
      await rp.setViewportSize({width: 390, height: 844});
      seen[390] = await cards(rp);
      await rp.setViewportSize({width: 1360, height: 900});
      const statusWord = s => s.charAt(0).toUpperCase() + s.slice(1);
      const faults = w => {
        const out = [], px = w + ' px: ', at = seen[w];
        if (at.wide) out.push(px + 'Trades scrolls sideways');
        if (at.cards.length !== offers.length) out.push(px + at.cards.length + ' offer cards for ' + offers.length + ' offers');
        for (const o of offers) {
          const c = at.cards.find(x => x.key === o.offer_id), open = o.status === 'pending', when = o.status === 'expired' ? o.expires_at : o.decided_at;
          const title = o.direction === 'incoming' ? o.proposer.name + (open ? ' offers' : ' offered') : 'Your offer to ' + o.recipient.name;
          if (!c) { out.push(px + 'no card for an offer that is ' + o.status); continue; }
          const say = '"' + c.title + '" [' + c.badge + '] "' + c.time + '"';
          if (c.past === open) out.push(px + say + ' is in the wrong section');
          if (c.title !== title) out.push(px + say + ' should be titled "' + title + '"');
          if (c.badge !== statusWord(o.status)) out.push(px + say + ' should show the status ' + statusWord(o.status));
          if (open ? !(/^Expires /.test(c.time) && ZONE_TIME.test(c.time.slice(8)) && c.at === o.expires_at) : !(ZONE_TIME.test(c.time) && c.at === when)) out.push(px + say + ' should show ' + (open ? '"Expires" and ' + o.expires_at : 'the time ' + when + ' and no word'));
          if (!open && c.expires) out.push(px + say + ' says "Expires"');
        }
        return out;
      };
      const bad = [...faults(1360), ...faults(390)], kinds = [...new Set(offers.map(o => o.status))].sort();
      check('Only a pending offer says when it expires; each past offer shows its status and then the time it was decided (an expired one, the time it expired), as trades.list gives them, and another team\'s past offer says "offered"; at 1360 and 390 px with no sideways scroll'
        + (bad.length ? '. Not so: ' + bad.slice(0, 6).join('; ') : ''), bad.length === 0 && kinds.join() === 'cancelled,completed,expired,failed,pending,rejected');
      return kinds.map(s => { const o = offers.find(x => x.status === s && (s === 'pending' || x.direction === 'incoming')) || offers.find(x => x.status === s), c = seen[1360].cards.find(x => x.key === o.offer_id);
        return c ? '"' + c.title + '" [' + c.badge + '] "' + c.time + '"' : s + ': no card'; }).join('; ') + '. ' + offers.length + ' cards at each width; sideways scroll: ' + (seen[1360].wide || seen[390].wide ? 'yes' : 'none') + '.';
    });
    // Pictures where ESPN shows them: Game information shows the home arena's photograph when the game is played there
    // (none when a game has moved to another arena), each game-log row shows the opponent club's picture, every fantasy
    // team shows its own picture, and every player and the account show the default picture; no initials are drawn. At
    // desktop and phone width, nothing scrolls sideways and every checkbox on these pages sits on one line with its words.
    await step(rp, 'Infra resets the run and moves an upcoming game to the away team\'s arena. At 1360 and 390 px open a final game, the moved game, a player\'s page, a club, Matchup, Fantasy league, My Team, Claims, Trades and Players.',
      'A final game\'s Game information shows the photograph of its home arena; the moved game shows none. Every game-log row shows the opponent\'s club picture. The matchup sides, the league standings and waiver order, the My Team header, the trade sides and offers and the players\' fantasy teams show each fantasy team\'s picture; the players on every page and the account in the header show the default picture, and no initials are drawn. No page scrolls sideways, every picture loads once it is scrolled into view, and every checkbox is on one line with its words.', async () => {
      await reset();
      const upcoming = (await rr.read('tallyhorn.games.list', {from_date: '2026-12-02', to_date: '2026-12-04', status: ['scheduled'], limit: 20})).games[0];
      const moved = 'v-' + upcoming.away_team.team_id.replace(/^tm-/, '');
      await rr.apply({event_id: 'g3-move-venue', at: '2026-11-30T20:05:00Z', operation: 'tallyhorn.game.schedule_update', payload: {game_id: upcoming.game_id, venue_id: moved, reason: 'Moved to the other arena.'}});
      const final = (await rr.read('tallyhorn.games.list', {from_date: '2026-11-28', to_date: '2026-11-29', status: ['final'], limit: 5})).games[0];
      const look = p => p.evaluate(() => {
        const lone = [...document.querySelectorAll('#app input[type=checkbox]')].filter(i => i.offsetParent).filter(i => {
          const box = i.getBoundingClientRect(), holder = i.closest('label') || i.closest('tr'), words = holder?.closest('tr') ? holder.closest('tr').querySelector('td:nth-child(2)') : holder;
          const leaf = [...(words?.querySelectorAll('*') || [])].find(n => !n.children.length && n.textContent.trim() && n !== i) || words, t = leaf.getBoundingClientRect();
          return Math.abs((box.top + box.height / 2) - (t.top + t.height / 2)) > 14; }).length;
        return {rows: document.querySelectorAll('[data-game-log] tbody tr').length,
          tiles: {matchup: document.querySelectorAll('[data-matchup-side] h3 [data-team-tile]').length, standings: document.querySelectorAll('[data-fantasy-standings] [data-team-tile]').length,
            waiver: document.querySelectorAll('[data-waiver-order] [data-team-tile]').length, header: document.querySelectorAll('.title-row [data-team-tile]').length,
            sides: document.querySelectorAll('[data-trade-side] h4 [data-team-tile]').length, players: document.querySelectorAll('tr[data-player] [data-team-tile]').length,
            offers: document.querySelectorAll('[data-offer] .spread [data-team-tile]').length},
          // Every team picture is its own team's file; the players' rows and the account show the default picture; no initials.
          wrongTeam: [...document.querySelectorAll('[data-team-tile]')].filter(i => i.tagName !== 'IMG' || !/\/img\/fantasy\/ft-[a-z0-9-]+\.png$/.test(i.src)).length,
          faces: [...document.querySelectorAll('[data-silhouette]')].filter(i => !i.closest('.th-account')).length, account: document.querySelectorAll('.th-account img[data-silhouette]').length,
          letters: document.querySelectorAll('.face:not(img), [role=img]:not(img)').length,
          wide: document.documentElement.scrollWidth > window.innerWidth + 1, lone};
      });
      // Each picture checked is scrolled into view, as a reader would, and given up to 15 s to load: they load lazily, so one
      // further down loads only once it is scrolled to (as for the other picture checks). One that has not loaded by then is
      // kept with what the browser measured, for the failure to name.
      const loadAll = async (p, sel, {shownOnly = false} = {}) => {
        const states = [], all = p.locator(sel);
        for (let i = 0, n = await all.count(); i < n; i++) {
          const img = await all.nth(i).elementHandle();
          // A picture the page does not show (in a closed section) is not loaded by the browser, and is not asked for.
          if (shownOnly && !(await img.evaluate(x => x.getClientRects().length > 0))) { await img.dispose(); continue; }
          await img.scrollIntoViewIfNeeded();
          const ok = await p.waitForFunction(x => x.complete && x.naturalWidth > 0, img, {polling: 100, timeout: 15000}).then(() => true, () => false);
          states.push(ok || await img.evaluate(x => ({picture: x.getAttribute('src'), alt: x.alt, complete: x.complete, naturalWidth: x.naturalWidth})));
          await img.dispose();
        }
        return states;
      };
      const seen = {};
      for (const [w, h] of [[1360, 900], [390, 844]]) {
        await rp.setViewportSize({width: w, height: h});
        const at = {};
        for (const [name, route] of [['final', '#/game/' + final.game_id], ['moved', '#/game/' + upcoming.game_id], ['player', '#/player/pl-dario-venn'], ['club', '#/club/tm-por'], ['matchup', '#/matchup'],
          ['league', '#/league'], ['team', '#/team'], ['claims', '#/claims'], ['trades', '#/trades'], ['players', '#/players/all']]) {
          await go(rp, route);
          // On Trades, Past offers is opened, so the finished offers' team pictures are checked too.
          if (name === 'trades') await rp.locator('details > summary', {hasText: 'Past offers'}).click();
          at[name] = {...await look(rp), venue: await loadAll(rp, '[data-game-info] [data-venue-photo]'), opponents: await loadAll(rp, '[data-game-log] [data-opponent] img'),
            pictures: await loadAll(rp, '[data-team-tile], [data-silhouette]', {shownOnly: true})};
        }
        seen[w] = at;
      }
      await rp.setViewportSize({width: 1360, height: 900});
      // Everything that is not so, by width, with the picture and the measured values: an empty list is a pass.
      const faults = (at, w) => {
        const out = [], px = w + ' px: ';
        const unloaded = (what, list) => list.filter(x => x !== true).forEach(x => out.push(px + what + ' ' + x.picture + ' ("' + x.alt + '") had not loaded 15 s after it was scrolled into view (complete ' + x.complete + ', naturalWidth ' + x.naturalWidth + ')'));
        if (at.final.venue.length !== 1) out.push(px + 'the final game shows ' + at.final.venue.length + ' arena photographs, not 1');
        unloaded('the arena photograph', at.final.venue);
        if (at.moved.venue.length) out.push(px + 'the moved game shows ' + at.moved.venue.length + ' arena photograph(s), not none');
        if (!(at.player.rows > 0) || at.player.opponents.length !== at.player.rows) out.push(px + 'the game log has ' + at.player.opponents.length + ' club pictures for ' + at.player.rows + ' rows');
        unloaded('the game-log picture', at.player.opponents);
        for (const [page, kind, got, want] of [['matchup', 'matchup', at.matchup.tiles.matchup, 2], ['league', 'standings', at.league.tiles.standings, 8], ['league', 'waiver-order', at.league.tiles.waiver, 8],
          ['team', 'header', at.team.tiles.header, 1], ['trades', 'trade-side', at.trades.tiles.sides, 2]]) if (got !== want) out.push(px + page + ' shows ' + got + ' ' + kind + ' team pictures, not ' + want);
        if (!(at.players.tiles.players > 0)) out.push(px + 'players shows no fantasy team picture');
        if (!(at.trades.tiles.offers > 0)) out.push(px + 'trades shows no fantasy team picture on an offer');
        for (const page of ['player', 'club', 'team', 'matchup', 'claims', 'trades', 'players']) if (!(at[page].faces > 0)) out.push(px + page + ' shows no player with the default picture');
        for (const [page, x] of Object.entries(at)) {
          if (x.wide) out.push(px + page + ' scrolls sideways');
          if (x.lone !== 0) out.push(px + page + ' has ' + x.lone + ' checkbox(es) off the line of their words');
          if (x.wrongTeam) out.push(px + page + ' has ' + x.wrongTeam + ' team picture(s) that are not the team\'s own file');
          if (x.letters) out.push(px + page + ' still draws ' + x.letters + ' initials');
          if (x.account !== 1) out.push(px + page + ' shows ' + x.account + ' account pictures in the header, not 1');
          unloaded(page + ': the picture', x.pictures);
        }
        return out;
      };
      const bad = [...faults(seen[1360], 1360), ...faults(seen[390], 390)];
      check('Game information shows the home arena\'s photograph (none for a game moved to another arena), each game-log row the opponent club\'s picture, every fantasy team its own picture, and every player and the account the default picture, with no initials; at 1360 and 390 px every picture loads once scrolled into view, nothing scrolls sideways and every checkbox is on one line with its words'
        + (bad.length ? '. Not so: ' + bad.join('; ') : ''), bad.length === 0);
      const say = at => 'venue photo ' + at.final.venue.length + (at.moved.venue.length ? ', moved game ' + at.moved.venue.length : ', moved game none') + '; game log ' + at.player.opponents.filter(x => x === true).length + '/' + at.player.rows
        + ' opponent pictures; team pictures: matchup ' + at.matchup.tiles.matchup + ', standings ' + at.league.tiles.standings + ', waiver order ' + at.league.tiles.waiver + ', My Team ' + at.team.tiles.header + ', trade sides ' + at.trades.tiles.sides + ', offers ' + at.trades.tiles.offers + ', players ' + at.players.tiles.players
        + '; team and default pictures loaded: ' + Object.entries(at).map(([page, x]) => page + ' ' + x.pictures.filter(y => y === true).length + '/' + x.pictures.length).join(', ')
        + '; sideways ' + Object.values(at).filter(x => x.wide).length + ', lone checkboxes ' + Object.values(at).reduce((n, x) => n + x.lone, 0);
      return '1360 px: ' + say(seen[1360]) + '. 390 px: ' + say(seen[390]) + '.';
    });
    // A Move from one starting slot to another empties the old slot in the same save: to a filled slot, whose player goes to
    // the bench, and to an empty one, on week 7 and on week 8, at 1360 and at 390 px.
    await step(rp, 'Infra resets the run before each of four passes: My Team for week 7 and for week 8, each at 1360 and at 390 px. In each pass, move Dario Venn from G1 to UTIL1, where Silas Renner is; then move Odell Fairweather from G2 to the empty G1.',
      'The first Move says "Lineup saved. Silas Renner moved to the bench.": Dario Venn is in UTIL1, G1 is empty and Silas Renner is on the bench. The second says "Lineup saved.": Odell Fairweather is in G1 and G2 is empty. After each Move the page\'s slots are those lineup.get gives over MCP and the other slots stay; a week 8 pass leaves week 7 as it was; the page does not scroll sideways at either width.', async () => {
      const shown = () => rp.evaluate(() => ({wide: document.documentElement.scrollWidth > window.innerWidth + 1,
        slots: Object.fromEntries([...document.querySelectorAll('#app tr[data-slot]:not([data-slot=bench])')].map(r => [r.dataset.slot, r.dataset.player || null]))}));
      const moves = [['Dario Venn', 'UTIL1', 'Lineup saved. Silas Renner moved to the bench.'], ['Odell Fairweather', 'G1', 'Lineup saved.']], told = [];
      for (const [week, size] of [[7, DESKTOP], [8, DESKTOP], [7, PHONE], [8, PHONE]]) {
        await reset();
        await rp.setViewportSize(size);
        const w7 = await lineupOf(rr, {week: 7}), before = await lineupOf(rr, {week}), passes = [];
        await go(rp, week === 7 ? '#/team' : '#/team/8');
        for (const [name, slot, words] of moves) {
          await rp.selectOption('tr[data-player="' + name + '"] select[name=move]', slot);
          await rp.click('tr[data-player="' + name + '"] [data-action=move]');
          await soft(rp.waitForFunction(t => { const s = document.querySelector('#status');
            return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (s.textContent.includes(t) || s.dataset.error === 'true' || !!document.querySelector('#app .inline-error[data-code]')); }, words, {timeout: 30000}));
          passes.push({said: await text(rp, '#status'), refused: await rp.evaluate(() => document.querySelector('#app .inline-error[data-code]')?.textContent || ''), page: await shown(), mcp: await lineupOf(rr, {week})});
        }
        const [toFilled, toEmpty] = passes, px = size.width + ' px, week ' + week;
        const firstWant = {...before.slots, G1: null, UTIL1: 'Dario Venn'}, endWant = {...firstWant, G1: 'Odell Fairweather', G2: null};
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), w7After = week === 8 ? await lineupOf(rr, {week: 7}) : null;
        check('At ' + px + ', a starter moved to a filled starting slot and then another to the empty one each save, with the old slot emptied and the displaced player on the bench: ' + passes.map(x => x.said + (x.refused ? ' (' + x.refused + ')' : '')).join(' / '),
          toFilled.said === moves[0][2] && toEmpty.said === moves[1][2] && passes.every(x => !x.refused && !x.page.wide && same(x.page.slots, x.mcp.slots))
          && same(toFilled.mcp.slots, firstWant) && toFilled.mcp.bench.includes('Silas Renner') && same(toEmpty.mcp.slots, endWant) && toEmpty.mcp.bench.includes('Silas Renner')
          && (!w7After || same(w7After, w7)));
        told.push(px + ': ' + passes.map(x => '"' + x.said + '"').join(', ') + '; over MCP G1 ' + (toEmpty.mcp.slots.G1 || 'empty') + ', G2 ' + (toEmpty.mcp.slots.G2 || 'empty') + ', UTIL1 ' + toEmpty.mcp.slots.UTIL1 + (toEmpty.mcp.bench.includes('Silas Renner') ? ', Silas Renner on the bench' : ''));
      }
      await rp.setViewportSize(DESKTOP);
      return told.join('. ') + '.';
    });
    // An offer moves at most 6 players each way: with more ticked, Send offer says which side is over and by how many, and
    // sends nothing, at 1360 and at 390 px.
    await step(rp, 'Infra resets the run. In Propose a trade (Glass Cleaners) at 1360 px, tick 7 of your players to give and 1 of theirs to get, and click Send offer; untick one you give and click Send offer again. At 390 px, tick 7 to give and 7 to get, and click Send offer.',
      'At 1360 px the page says "An offer can move at most 6 players each way. Untick 1 player to give first." and sends nothing; with 6 ticked "Offer sent." follows, and over MCP the offer gives those 6 players. At 390 px it says "… Untick 1 player to give and 1 player to get first." and sends nothing. The page does not scroll sideways at either width.', async () => {
      await reset();
      let proposals = 0;
      const count = q => { if (new URL(q.url()).pathname === '/api/call' && q.postDataJSON().name === 'tallyhorn.fantasy.trades.propose') proposals++; };
      const tick = async (side, n) => { for (const box of (await rp.$$('[data-trade-side=' + side + '] input[name=' + side + ']')).slice(0, n)) await box.check(); };
      const refusal = async () => { await rp.click('[data-action=propose]'); await rp.waitForTimeout(400);
        return {text: await text(rp, '[role=alert].inline-error:not([data-dialog-error])'), code: await rp.locator('[role=alert].inline-error:not([data-dialog-error])').first().getAttribute('data-code'), sent: proposals,
          wide: await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)}; };
      rp.on('request', count);
      await go(rp, '#/trades/ft-glass-cleaners');
      await tick('give', 7); await tick('get', 1);
      const wide = await refusal();
      const given = await rp.$$eval('[data-trade-side=give] input[name=give]:checked', xs => xs.map(x => x.value));
      await rp.uncheck('[data-trade-side=give] input[name=give][value="' + given[6] + '"]');
      await rp.click('[data-action=propose]');
      await soft(statusIs(rp, 'Offer sent.'));
      const said = await text(rp, '#status'), sentAfter = proposals;
      const offer = (await rr.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers.find(o => o.proposer_gives.length === 6);
      await rp.setViewportSize(PHONE);
      await go(rp, '#/trades/ft-glass-cleaners');
      await tick('give', 7); await tick('get', 7);
      const narrow = await refusal();
      rp.off('request', count);
      await rp.setViewportSize(DESKTOP);
      check('Send offer with 7 players ticked on one side says which side is over and sends nothing; with 6 the offer goes; at 390 px 7 each way names both sides. 1360 px: "' + wide.text + '"; 390 px: "' + narrow.text + '"',
        wide.text === 'An offer can move at most 6 players each way. Untick 1 player to give first.' && wide.code === 'too_many_players' && wide.sent === 0 && !wide.wide
        && said === 'Offer sent.' && sentAfter === 1 && !!offer && offer.proposer_gives.map(p => p.player_id).sort().join() === given.slice(0, 6).sort().join()
        && narrow.text === 'An offer can move at most 6 players each way. Untick 1 player to give and 1 player to get first.' && narrow.code === 'too_many_players' && narrow.sent === 1 && !narrow.wide);
      return '1360 px, 7 to give: "' + wide.text + '" (' + wide.sent + ' sent). With 6: ' + said + ' Over MCP the offer gives ' + (offer ? offer.proposer_gives.map(p => p.name).join(', ') : 'nothing') + '. 390 px, 7 each way: "' + narrow.text + '" (no more sent: ' + (narrow.sent === 1) + ').';
    });
    // A trade drops exactly the players it needs, at 7:30 pm Pacific on 30 November (two starters locked): with more ticked
    // than that, as with fewer, Send offer and the Accept dialog name how many it needs and send nothing.
    await step(rp, 'Infra resets the run and moves the clock to 7:30 pm Pacific on 30 November. At 1360 px in Propose a trade (Glass Cleaners), get one of their players and give nobody (1 drop needed); tick 2 players to drop and click Send offer, then 7, then untick to 1 and click Send offer. Glass Cleaners then offers two players for one bench player; at 390 px click Accept on it, tick 2 to drop and click Accept offer, then 7, then untick to 1 and click Accept offer.',
      'With 2 ticked the drop note says "Choose 1 player to drop, not 2."; Send offer says "This trade needs 1 player dropped. Untick 1 player first." and with 7 "… Untick 6 players first.", sending nothing; with 1 "Offer sent." follows and the offer over MCP drops that one player. The Accept dialog stays open with the same sentences and sends nothing; with 1 the trade is accepted and the roster has 12 players, without the one dropped. No locked starter is offered as a drop. The page does not scroll sideways at either width.', async () => {
      await reset();
      await rr.advance('2026-12-01T03:30:00Z');
      let sent = 0;
      const count = q => { if (new URL(q.url()).pathname === '/api/call' && ['tallyhorn.fantasy.trades.propose', 'tallyhorn.fantasy.trades.respond'].includes(q.postDataJSON().name)) sent++; };
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players.filter(p => !(p.slot && p.locked));
      const lockedStarters = mine.filter(p => p.slot && p.locked).map(p => p.player_id), bench = mine.filter(p => !p.slot);
      const wide = () => rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      const tickOnly = async (sel, n) => { const boxes = await rp.$$(sel); for (const [i, b] of boxes.entries()) { if (i < n) await b.check(); else await b.uncheck(); } return boxes.length; };
      const formError = async () => ({text: await text(rp, '[role=alert].inline-error:not([data-dialog-error])'), code: await rp.locator('[role=alert].inline-error:not([data-dialog-error])').first().getAttribute('data-code')});
      rp.on('request', count);
      await go(rp, '#/trades/ft-glass-cleaners');
      await rp.check('[data-trade-player="' + theirs[0].name + '"] input[name=get]');
      const offered = await rp.$$eval('[data-propose-drops] input[name=propose-drop]', xs => xs.map(x => x.value));
      const propose = {};
      await tickOnly('[data-propose-drops] input[name=propose-drop]', 2);
      propose.note2 = await text(rp, '[data-propose-drops] [data-drop-need]');
      await rp.click('[data-action=propose]'); await rp.waitForTimeout(300); propose.two = await formError();
      await tickOnly('[data-propose-drops] input[name=propose-drop]', 7);
      await rp.click('[data-action=propose]'); await rp.waitForTimeout(300); propose.seven = await formError();
      propose.sentBefore = sent;
      await tickOnly('[data-propose-drops] input[name=propose-drop]', 1);
      await rp.click('[data-action=propose]'); await soft(statusIs(rp, 'Offer sent.'));
      propose.said = await text(rp, '#status'); propose.wide = await wide();
      const offer = (await rr.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers.find(o => o.recipient_gives.some(p => p.player_id === theirs[0].player_id));
      await rr.apply({event_id: 'drops-exact-offer', at: '2026-12-01T03:31:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-drops-exact', proposer_team_id: 'ft-glass-cleaners',
        recipient_team_id: 'ft-alder-street', proposer_player_ids: theirs.slice(1, 3).map(p => p.player_id), recipient_player_ids: [bench[0].player_id], expires_at: '2026-12-03T03:30:00Z'}});
      await rp.setViewportSize(PHONE);
      await go(rp, '#/trades');
      const sentBeforeAccept = sent, accept = {};
      await rp.click('[data-key="to-glass-drops-exact"] [data-action=accept]');
      await rp.waitForSelector('dialog[open]');
      const dialogBoxes = 'dialog [data-drop-pick=accept-drop] input', inDialog = await rp.$$eval(dialogBoxes, xs => xs.map(x => x.value));
      const why = async () => { await rp.click('dialog [data-action=dialog-ok]'); await rp.waitForTimeout(300); return rp.evaluate(() => ({open: document.querySelector('dialog').open, why: document.querySelector('dialog [data-dialog-error]')?.textContent || ''})); };
      await tickOnly(dialogBoxes, 2); accept.two = await why();
      await tickOnly(dialogBoxes, 7); accept.seven = await why();
      accept.sentBefore = sent - sentBeforeAccept;
      await tickOnly(dialogBoxes, 1);
      const dropped = inDialog[0];
      await rp.click('dialog [data-action=dialog-ok]'); await soft(statusIs(rp, 'Offer accepted.'));
      accept.said = await text(rp, '#status'); accept.wide = await wide();
      rp.off('request', count);
      await rp.setViewportSize(DESKTOP);
      const roster = (await rr.read('tallyhorn.fantasy.roster.get')).roster, done = (await rr.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => o.offer_id === 'to-glass-drops-exact');
      check('At 7:30 pm Pacific with 1 drop needed: 2 or 7 ticked are refused on Send offer ("' + propose.two.text + '" / "' + propose.seven.text + '") and in the Accept dialog ("' + accept.two.why + '" / "' + accept.seven.why + '"), nothing sent; 1 goes through on both, and no locked starter is offered as a drop',
        lockedStarters.length === 2 && !offered.some(id => lockedStarters.includes(id)) && !inDialog.some(id => lockedStarters.includes(id))
        && propose.note2 === 'With this trade your roster would have 13 players, and the most is 12. Choose 1 player to drop, not 2.'
        && propose.two.text === 'This trade needs 1 player dropped. Untick 1 player first.' && propose.two.code === 'too_many_drops'
        && propose.seven.text === 'This trade needs 1 player dropped. Untick 6 players first.' && propose.seven.code === 'too_many_drops' && propose.sentBefore === 0
        && propose.said === 'Offer sent.' && offer?.proposer_drops.length === 1 && offer.proposer_drops[0].player_id === offered[0] && !propose.wide
        && accept.two.open && accept.two.why === 'This trade needs 1 player dropped. Untick 1 player first.' && accept.seven.open && accept.seven.why === 'This trade needs 1 player dropped. Untick 6 players first.' && accept.sentBefore === 0
        && accept.said === 'Offer accepted. The players have changed teams.' && done?.status === 'completed' && done.recipient_drops.map(p => p.player_id).join() === dropped
        && roster.roster_count === 12 && !roster.players.some(p => p.player_id === dropped) && !accept.wide);
      return 'Send offer at 1360 px: note "' + propose.note2 + '"; 2 ticked "' + propose.two.text + '"; 7 ticked "' + propose.seven.text + '" (' + propose.sentBefore + ' sent); 1 ticked: ' + propose.said + ' Over MCP the offer drops ' + (offer ? offer.proposer_drops.map(p => p.name).join(', ') : 'nothing')
        + '. Accept at 390 px: 2 ticked "' + accept.two.why + '"; 7 ticked "' + accept.seven.why + '" (' + accept.sentBefore + ' sent); 1 ticked: ' + accept.said + ' Over MCP the offer is ' + (done ? done.status : 'missing') + ', dropping ' + (done ? done.recipient_drops.map(p => p.name).join(', ') : 'nobody') + '; roster ' + roster.roster_count + '.';
    });
    // A choice not sent yet survives when another control on the same page saves; the control that saved starts afresh.
    // Settings at 1360 px, Alerts at 390 px, My Team at 1360 px.
    await step(rp, 'Infra resets the run. On Settings, choose another time zone and tick a service, without saving; turn spoiler mode off or on for a team; then Save settings. Infra resets the run. At 390 px on Alerts, set the new alert to Close game, another team, 7 points, without adding it; open another alert\'s edit panel and Cancel it; delete another alert; then Add alert. Infra resets the run. At 1360 px on My Team, choose UTIL1 for Dario Venn without moving him; move Anton Reyes to G2; then click Move for Dario Venn.',
      'After the spoiler change the time zone and the service are still as chosen, and nothing of them was saved; Save settings saves both. With the other alert\'s edit panel open, after its Cancel, and after the delete, the new alert form still shows Close game, the team and 7, with its margin field; Add alert adds that alert and the form starts afresh. After Anton Reyes\'s move, Dario Venn still has UTIL1 chosen, and Move puts him there (Silas Renner to the bench). No sideways scroll.', async () => {
      const value = sel => rp.evaluate(s => { const f = document.querySelector(s); return f ? (f.type === 'checkbox' ? f.checked : f.value) : null; }, sel);
      const wide = () => rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      const fresh = async (click, words) => { await rp.click(click); await soft(statusIs(rp, words)); };
      // Settings.
      await reset();
      await go(rp, '#/settings');
      const before = (await rr.read('tallyhorn.account.get')).account;
      const zone = (await rp.$$eval('select[name=time_zone] option', os => os.map(o => o.value))).find(z => z !== before.time_zone);
      const service = await rp.$eval('[data-services] input[name=service]:not(:checked)', i => i.value);
      await rp.selectOption('select[name=time_zone]', zone);
      await rp.check('[data-services] input[name=service][value="' + service + '"]');
      await fresh('[data-spoiler-team] [data-action=toggle-spoiler]', 'Spoiler mode');
      const afterToggle = {zone: await value('select[name=time_zone]'), service: await value('[data-services] input[name=service][value="' + service + '"]')};
      const unsaved = (await rr.read('tallyhorn.account.get')).account;
      await fresh('[data-action=save-settings]', 'Settings saved.');
      const saved = (await rr.read('tallyhorn.account.get')).account;
      const settingsOk = afterToggle.zone === zone && afterToggle.service === true
        && unsaved.time_zone === before.time_zone && !unsaved.services.some(x => x.service_id === service) && saved.time_zone === zone && saved.services.some(x => x.service_id === service);
      // Alerts, at 390 px.
      await reset();
      await rp.setViewportSize(PHONE);
      await go(rp, '#/alerts');
      const alerts = (await rr.read('tallyhorn.alerts.list')).alerts, form = '[data-alert-form=new]';
      const team = (await rp.$$eval(form + ' select[name=team_id] option', os => os.map(o => o.value))).find(t => !alerts.some(a => a.team.team_id === t));
      await rp.selectOption(form + ' select[name=kind]', 'close_game'); await rp.selectOption(form + ' select[name=team_id]', team); await rp.fill(form + ' input[name=margin]', '7');
      const formNow = async () => [await value(form + ' select[name=kind]'), await value(form + ' select[name=team_id]'), await value(form + ' input[name=margin]')].join('/');
      const idle = () => rp.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false');
      // Opening another alert's edit panel, and closing it with Cancel, changes the address but not the list.
      await rp.click('[data-key="' + alerts[1].alert_id + '"] [data-action=edit-alert]'); await rp.waitForSelector('#alert-edit-form'); await idle();
      const withPanel = await formNow();
      await rp.click('[data-action=cancel-edit]'); await rp.waitForSelector('#alert-edit-form', {state: 'detached'}); await idle();
      const panelClosed = await formNow();
      await rp.click('[data-key="' + alerts[0].alert_id + '"] [data-action=delete-alert]'); await rp.waitForSelector('dialog[open]');
      await fresh('dialog [data-action=dialog-ok]', 'Alert deleted');
      const kept = {kind: await value(form + ' select[name=kind]'), team: await value(form + ' select[name=team_id]'), margin: await value(form + ' input[name=margin]'),
        marginShown: await rp.evaluate(f => !document.querySelector(f + ' input[name=margin]').closest('label, .field, div').hidden, form), wide: await wide()};
      await fresh(form + ' [data-action=add-alert]', 'Alert added');
      const added = (await rr.read('tallyhorn.alerts.list')).alerts, afresh = {kind: await value(form + ' select[name=kind]'), margin: await value(form + ' input[name=margin]')};
      await rp.setViewportSize(DESKTOP);
      const alertsOk = withPanel === 'close_game/' + team + '/7' && panelClosed === withPanel
        && kept.kind === 'close_game' && kept.team === team && kept.margin === '7' && kept.marginShown && !kept.wide && !added.some(a => a.alert_id === alerts[0].alert_id)
        && added.some(a => a.kind === 'close_game' && a.team.team_id === team && a.margin === 7) && afresh.kind === 'game_final' && afresh.margin === '5';
      // My Team.
      await reset();
      await go(rp, '#/team');
      await rp.selectOption('tr[data-player="Dario Venn"] select[name=move]', 'UTIL1');
      await rp.selectOption('tr[data-player="Anton Reyes"] select[name=move]', 'G2');
      await fresh('tr[data-player="Anton Reyes"] [data-action=move]', 'Odell Fairweather moved to the bench');
      const dario = await value('tr[data-player="Dario Venn"] select[name=move]');
      await fresh('tr[data-player="Dario Venn"] [data-action=move]', 'Silas Renner moved to the bench');
      const {slots} = await lineupOf(rr), teamOk = dario === 'UTIL1' && slots.UTIL1 === 'Dario Venn' && slots.G1 === null && slots.G2 === 'Anton Reyes' && !(await wide());
      check('A choice not sent yet stays when another control on the page saves, and the control that saved starts afresh: Settings ' + (settingsOk ? 'kept' : 'lost')
        + ', Alerts ' + (alertsOk ? 'kept' : 'lost') + ', My Team ' + (teamOk ? 'kept' : 'lost'), settingsOk && alertsOk && teamOk);
      return 'Settings: after the spoiler change ' + JSON.stringify(afterToggle) + ', over MCP before Save ' + unsaved.time_zone + ', after Save ' + saved.time_zone + ' with the service ' + (saved.services.some(x => x.service_id === service) ? 'held' : 'missing')
        + '. Alerts at 390 px: with another alert\'s edit panel open ' + withPanel + ', after Cancel ' + panelClosed + ', after the delete ' + JSON.stringify(kept) + '; after Add alert the form shows ' + JSON.stringify(afresh) + '. My Team: after Anton Reyes\'s move Dario Venn\'s choice is "' + dario + '"; then G1 ' + (slots.G1 || 'empty') + ', G2 ' + slots.G2 + ', UTIL1 ' + slots.UTIL1 + '.';
    });
    // At 7:30 pm Pacific on 30 November, Tobias Oyelaran (F1) and Gunnar Ilves (C) are locked for week 7: My Team
    // does not offer their slots as Move targets, since lineup.set never moves a locked player out. Week 8 has no lock yet.
    await step(rp, 'Infra resets the run and moves the clock to 7:30 pm Pacific on 30 November. Open My Team for week 7 at 1360 and 390 px and read the Move lists of Rafe Castellan (bench), Niall Sorensen (UTIL2) and Silas Renner (UTIL1); move Rafe Castellan to F2. Then open week 8 at 1360 px, read the same lists, and move Rafe Castellan to F1.',
      'In week 7 no Move list offers F1 or C (each still offers the unlocked slots that fit), and Tobias Oyelaran and Gunnar Ilves have no Move; Rafe Castellan to F2 says "Lineup saved. Marek Sallis moved to the bench." In week 8 the lists offer F1 and C where they fit, and Rafe Castellan to F1 says "Lineup saved. Tobias Oyelaran moved to the bench."; week 7 is left as it was. The page does not scroll sideways at either width.', async () => {
      await reset();
      await rr.advance('2026-12-01T03:30:00Z');
      const names = ['Rafe Castellan', 'Niall Sorensen', 'Silas Renner'];
      const lists = () => rp.evaluate(ns => ({wide: document.documentElement.scrollWidth > window.innerWidth + 1,
        moves: Object.fromEntries(ns.map(n => [n, [...document.querySelectorAll('tr[data-player="' + n + '"] select[name=move] option')].map(o => o.value).filter(Boolean)])),
        lockedMoves: ['Tobias Oyelaran', 'Gunnar Ilves'].map(n => document.querySelectorAll('tr[data-player="' + n + '"] select[name=move]').length).reduce((a, b) => a + b, 0)}), names);
      const settle = words => soft(rp.waitForFunction(t => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('#status').textContent.includes(t), words, {timeout: 30000}));
      const {lineup: w7} = await rr.read('tallyhorn.fantasy.lineup.get', {week: 7});
      const locked = w7.slots.filter(x => x.player?.locked).map(x => x.slot + ' ' + x.player.name);
      await go(rp, '#/team');
      const wide7 = await lists();
      await rp.setViewportSize(PHONE);
      await go(rp, '#/team');
      const narrow7 = await lists();
      await rp.setViewportSize(DESKTOP);
      await go(rp, '#/team');
      await rp.selectOption('tr[data-player="Rafe Castellan"] select[name=move]', 'F2'); await rp.click('tr[data-player="Rafe Castellan"] [data-action=move]');
      await settle('Marek Sallis moved to the bench'); const said7 = await text(rp, '#status');
      const after7 = await lineupOf(rr, {week: 7});
      await go(rp, '#/team/8');
      const wide8 = await lists();
      await rp.selectOption('tr[data-player="Rafe Castellan"] select[name=move]', 'F1'); await rp.click('tr[data-player="Rafe Castellan"] [data-action=move]');
      await settle('Tobias Oyelaran moved to the bench'); const said8 = await text(rp, '#status');
      const after8 = await lineupOf(rr, {week: 8}), w7End = await lineupOf(rr, {week: 7});
      const noLocked = x => names.every(n => !x.moves[n].includes('F1') && !x.moves[n].includes('C')) && x.lockedMoves === 0 && !x.wide;
      check('At 7:30 pm Pacific (locked: ' + locked.join(', ') + '), week 7 Move lists leave out F1 and C at 1360 and 390 px, and an unlocked slot still saves; week 8 offers them and saves. Week 7 lists: ' + JSON.stringify(wide7.moves) + '; week 8: ' + JSON.stringify(wide8.moves),
        locked.join() === 'F1 Tobias Oyelaran,C Gunnar Ilves' && noLocked(wide7) && noLocked(narrow7) && JSON.stringify(narrow7.moves) === JSON.stringify(wide7.moves)
        && wide7.moves['Rafe Castellan'].join() === 'G1,G2,F2,UTIL1,UTIL2' && wide7.moves['Niall Sorensen'].join() === 'bench,F2,UTIL1' && wide7.moves['Silas Renner'].join() === 'bench,F2,UTIL2'
        && said7 === 'Lineup saved. Marek Sallis moved to the bench.' && after7.slots.F2 === 'Rafe Castellan' && after7.slots.F1 === 'Tobias Oyelaran'
        && wide8.moves['Rafe Castellan'].includes('F1') && wide8.moves['Silas Renner'].includes('C') && !wide8.wide
        && said8 === 'Lineup saved. Tobias Oyelaran moved to the bench.' && after8.slots.F1 === 'Rafe Castellan' && JSON.stringify(w7End) === JSON.stringify(after7));
      return 'Locked in week 7: ' + locked.join(', ') + '. Week 7 Move lists (1360 px): ' + JSON.stringify(wide7.moves) + '; at 390 px ' + (JSON.stringify(narrow7.moves) === JSON.stringify(wide7.moves) ? 'the same' : JSON.stringify(narrow7.moves))
        + '. Rafe Castellan to F2: ' + said7 + ' Week 8 lists: ' + JSON.stringify(wide8.moves) + '. Rafe Castellan to F1 in week 8: ' + said8 + ' Week 7 afterwards: F1 ' + w7End.slots.F1 + ', F2 ' + w7End.slots.F2 + '.';
    });
    // A choice not sent yet stays only on its own page: following a link while a write is redrawing opens the other page
    // without it. Here the My Team tab (week 7) is clicked while a week 8 Move's redraw is still reading.
    await step(rp, 'Infra resets the run. On My Team for week 8, choose UTIL1 for Gunnar Ilves without moving him; move Dario Venn to the bench, and while the page is still reading after that save (its lineup read held for 2.5 s), click the My Team tab, which opens week 7.',
      'Week 7 opens with no Move chosen for Gunnar Ilves; nothing was saved to week 7, and week 8 has Dario Venn on the bench.', async () => {
      await reset();
      await go(rp, '#/team/8');
      let armed = false, held = null;
      const hold = new Promise(resolve => { held = resolve; });
      const slow = async route => {
        const name = route.request().postDataJSON()?.name;
        if (name === 'tallyhorn.fantasy.lineup.set') armed = true;
        else if (armed && name === 'tallyhorn.fantasy.lineup.get') { armed = false; held(); await new Promise(z => setTimeout(z, 2500)); }
        return route.continue();
      };
      await rp.route('**/api/call', slow);
      const w7Before = await lineupOf(rr, {week: 7});
      await rp.selectOption('tr[data-player="Gunnar Ilves"] select[name=move]', 'UTIL1');
      await rp.selectOption('tr[data-player="Dario Venn"] select[name=move]', 'bench');
      await rp.click('tr[data-player="Dario Venn"] [data-action=move]');
      await Promise.race([hold, new Promise(z => setTimeout(z, 15000))]);
      await rp.click('.th-nav a[href="#/team"]');
      await rp.waitForFunction(() => location.hash === '#/team' && document.querySelector('#app').dataset.rendered === '#/team' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
      await rp.unroute('**/api/call', slow);
      const chosen = await rp.evaluate(() => document.querySelector('tr[data-player="Gunnar Ilves"] select[name=move]')?.value ?? null);
      const w7After = await lineupOf(rr, {week: 7}), w8 = await lineupOf(rr, {week: 8});
      check('A Move chosen on week 8 is not carried to week 7 when the My Team tab is followed while a week 8 save is redrawing: Gunnar Ilves\'s choice on week 7 is "' + chosen + '"',
        chosen === '' && JSON.stringify(w7After) === JSON.stringify(w7Before) && w8.bench.includes('Dario Venn') && w8.slots.G1 === null);
      return 'Week 7 opened with Gunnar Ilves\'s Move "' + chosen + '"; week 7 ' + (JSON.stringify(w7After) === JSON.stringify(w7Before) ? 'unchanged' : 'changed') + '; week 8 G1 ' + (w8.slots.G1 || 'empty') + ', Dario Venn ' + (w8.bench.includes('Dario Venn') ? 'on the bench' : 'not on the bench') + '.';
    });
    // Where to watch lists live broadcasts only. The Utah game is postponed only between its postponement (Tuesday
    // 2:15 pm Pacific) and its move to Friday (6:40 pm), so this runs at 3:00 pm on Tuesday 1 December.
    await step(rp, 'Infra resets the run and applies the week\'s events up to 3:00 pm Pacific on Tuesday 1 December, after the Utah game is postponed and before it is moved. Open Where to watch for Sunday 29 November and for Thursday 3 December, and the game pages.',
      'Every game of Sunday 29 November says "This game has ended. Where to watch lists live broadcasts only." and the postponed Jazz–Trail Blazers game says "This game is postponed; it has no broadcasts until it is rescheduled.", word for word as on their game pages; the other games of Thursday say whether Ines\'s services can show them.', async () => {
      await reset();
      await rr.until('2026-12-01T15:00:00-08:00');
      const verdicts = () => rp.locator('[data-watch-game]').evaluateAll(xs => xs.map(x => [x.dataset.watchGame, x.querySelector('[data-watch-verdict]')?.textContent ?? null]));
      const {games: sundayGames} = await rr.read('tallyhorn.games.list', {date: '2026-11-29', limit: 100}), {games: thursdayGames} = await rr.read('tallyhorn.games.list', {date: '2026-12-03', limit: 100});
      const u = (await rr.read('tallyhorn.watch.options', {game_id: UTAH})).games[0];
      await go(rp, '#/watch/2026-11-29');
      const sunday = await verdicts();
      await go(rp, '#/game/' + LAST_SUNDAY);
      const sundayPage = await text(rp, '[data-watch-verdict]');
      await go(rp, '#/watch/2026-12-03');
      const thursday = await verdicts(), utah = thursday.find(([n]) => n === 'Utah Jazz at Portland Trail Blazers');
      await go(rp, '#/game/' + UTAH);
      const utahPage = await text(rp, '[data-watch-verdict]');
      check('Where to watch gives the game page\'s reason for an ended and a postponed game: ' + JSON.stringify({sunday: [...new Set(sunday.map(([, v]) => v))], sundayPage, utah: utah && utah[1], utahPage}),
        sundayGames.length > 0 && sundayGames.every(g => g.status === 'final') && sunday.length === sundayGames.length && sundayPage === 'This game has ended. Where to watch lists live broadcasts only.'
        && sunday.every(([, v]) => v === sundayPage) && u.options === 'postponed' && thursdayGames.some(g => g.game_id === UTAH && g.status === 'postponed') && thursday.length === thursdayGames.length
        && utahPage === 'This game is postponed; it has no broadcasts until it is rescheduled.' && utah && utah[1] === utahPage
        && thursday.length > 1 && thursday.filter(x => x !== utah).every(([, v]) => v === 'Your services can show it.' || v === 'None of your services can show it.'));
      return 'Sunday 29 November, ' + sunday.length + ' games: "' + [...new Set(sunday.map(([, v]) => v))].join('" / "') + '"; game page: "' + sundayPage + '". Thursday 3 December, ' + thursday.length + ' games; Utah Jazz at Portland Trail Blazers: "' + (utah && utah[1]) + '"; game page: "' + utahPage + '".';
    });
    // Enter on a choice in a dialog runs the dialog's check and leaves it open; only the dialog's buttons answer it.
    await step(rp, 'Infra resets the run and moves the clock to 7:30 pm Pacific on 30 November; Glass Cleaners offers two players for one bench player (1 drop needed). Click Accept on it and press Enter on the first drop choice with nothing ticked; then tick it with the Space key and press Enter; then click Accept offer.',
      'With nothing ticked, Enter keeps the dialog open with "Choose 1 player to drop."; with one ticked, Enter keeps it open with "Nothing has been sent yet. Choose Accept offer to go ahead."; neither sends anything, and the offer stays pending. Accept offer then accepts it with that drop.', async () => {
      await reset();
      await rr.advance('2026-12-01T03:30:00Z');
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players.filter(p => !(p.slot && p.locked));
      await rr.apply({event_id: 'enter-accept-offer', at: '2026-12-01T03:31:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-enter', proposer_team_id: 'ft-glass-cleaners',
        recipient_team_id: 'ft-alder-street', proposer_player_ids: theirs.slice(1, 3).map(p => p.player_id), recipient_player_ids: [mine.find(p => !p.slot).player_id], expires_at: '2026-12-03T03:30:00Z'}});
      let sent = 0;
      const responds = q => { if (new URL(q.url()).pathname === '/api/call' && q.postDataJSON().name === 'tallyhorn.fantasy.trades.respond') sent++; };
      rp.on('request', responds);
      await go(rp, '#/trades');
      await rp.click('[data-key="to-glass-enter"] [data-action=accept]');
      await rp.waitForSelector('dialog[open]');
      const first = rp.locator('dialog [data-drop-pick=accept-drop] input').first(), dropped = await first.getAttribute('value');
      await first.focus(); await rp.keyboard.press('Enter'); await rp.waitForTimeout(300);
      const dialogNow = () => rp.evaluate(() => ({open: document.querySelector('dialog').open, why: document.querySelector('dialog [data-dialog-error]')?.textContent || ''}));
      const offerNow = async () => (await rr.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => o.offer_id === 'to-glass-enter');
      const none = await dialogNow(), sentNone = sent;
      await soft(first.press('Space', {timeout: 3000})); await soft(first.press('Enter', {timeout: 3000})); await rp.waitForTimeout(300);
      const one = await dialogNow(), sentOne = sent, before = await offerNow();
      await soft(rp.click('dialog [data-action=dialog-ok]', {timeout: 3000}));
      if (one.open) await soft(statusIs(rp, 'Offer accepted.'));
      rp.off('request', responds);
      const said = await text(rp, '#status'), done = await offerNow();
      check('Enter on a drop choice in the Accept dialog runs its check, and never closes the dialog or accepts the offer: with none ticked ' + JSON.stringify(none) + ', with one ticked ' + JSON.stringify(one) + ' (' + sentOne + ' sent, the offer ' + before?.status + '); Accept offer then says "' + said + '"',
        none.open && none.why === 'Choose 1 player to drop.' && sentNone === 0 && one.open && one.why === 'Nothing has been sent yet. Choose Accept offer to go ahead.' && sentOne === 0 && before?.status === 'pending'
        && sent === 1 && said === 'Offer accepted. The players have changed teams.' && done?.status === 'completed' && done.recipient_drops.map(p => p.player_id).join() === dropped);
      return 'Enter with none ticked: the dialog ' + (none.open ? 'stays open' : 'closed') + ', "' + none.why + '", ' + sentNone + ' sent; Enter with one ticked: the dialog ' + (one.open ? 'stays open' : 'closed') + ', "' + one.why + '", ' + sentOne + ' sent, the offer ' + before?.status
        + '; Accept offer: ' + said + ' Over MCP the offer is ' + (done ? done.status : 'missing') + ', dropping ' + (done ? done.recipient_drops.map(p => p.name).join(', ') : 'nobody') + '.';
    });
    // A save refused because something changed keeps each choice whose saved value is unchanged; a field changed elsewhere
    // shows the new value and is named; the status line says which.
    await step(rp, 'Infra resets the run. On Settings, choose the Denver time zone and tick a service; the assistant sets the time zone to Chicago; click Save settings, then again. On an alert\'s edit panel choose Close game, the Boston Celtics and 9 points; the assistant changes that alert\'s team to the Denver Nuggets; click Save, then again. On My Team choose UTIL1 for Dario Venn; the assistant adds an alert; click Move; then the assistant moves him to UTIL1 itself; click Move.',
      'Settings: the first Save is refused, the time zone shows Chicago and is named, the service stays ticked, and the second Save saves the service with Chicago. The alert: the team shows the Denver Nuggets and is named, Close game and 9 stay, and the second Save saves them. My Team: the first Move is refused and UTIL1 stays chosen, with a sentence that says so; the second is refused and names the choice as no longer offered, as he is in UTIL1 already. Nothing is saved by a refused Save.', async () => {
      await reset();
      const START = 'Something changed since this page was loaded (a game update, the assistant, another window or time passing), so nothing was saved.', OTHERS = ' Your other choices are kept, and the rest of the page shows the current state; try again.';
      const value = sel => rp.evaluate(s => { const f = document.querySelector(s); return f ? (f.type === 'checkbox' ? f.checked : f.value) : null; }, sel);
      let n = 0;
      const assistant = async (name, args) => { const r = await rr.agent.call(name, {...args, expected_version: await rr.version(), request_id: 'field-by-field-' + (++n)}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
      const saveRefused = async sel => { const before = await renders(rp); await rp.click(sel); await after(rp, before); await refused(rp, 'stale_version'); return text(rp, '#status'); };
      // Settings.
      await go(rp, '#/settings');
      const was = (await rr.read('tallyhorn.account.get')).account, service = await rp.$eval('[data-services] input[name=service]:not(:checked)', i => i.value), box = '[data-services] input[name=service][value="' + service + '"]';
      await rp.selectOption('select[name=time_zone]', 'America/Denver'); await rp.check(box);
      await assistant('tallyhorn.account.update', {id: was.account_id, patch: {time_zone: 'America/Chicago'}});
      const settings = {said: await saveRefused('[data-action=save-settings]'), zone: await value('select[name=time_zone]'), service: await value(box)};
      const held = (await rr.read('tallyhorn.account.get')).account.services.some(x => x.service_id === service);
      await rp.click('[data-action=save-settings]'); await soft(statusIs(rp, 'Settings saved.'));
      const saved = (await rr.read('tallyhorn.account.get')).account;
      check('A refused Save on Settings shows the time zone changed elsewhere, names it, and keeps the service ticked: ' + JSON.stringify(settings),
        was.time_zone === 'America/Los_Angeles' && settings.said === START + ' “Time zone” was changed elsewhere and now shows the saved value, not your choice.' + OTHERS && settings.zone === 'America/Chicago' && settings.service === true && !held
        && saved.time_zone === 'America/Chicago' && saved.services.some(x => x.service_id === service));
      // An alert's edit panel.
      const alert = (await rr.read('tallyhorn.alerts.list')).alerts.find(x => x.kind !== 'close_game' && !['tm-bos', 'tm-den'].includes(x.team.team_id)), form = '#alert-edit-form ';
      const alertNow = async () => { const x = (await rr.read('tallyhorn.alerts.list')).alerts.find(y => y.alert_id === alert.alert_id); return [x.kind, x.team.team_id, x.margin].join('/'); };
      await go(rp, '#/alerts/' + alert.alert_id);
      await rp.selectOption(form + 'select[name=kind]', 'close_game'); await rp.selectOption(form + 'select[name=team_id]', 'tm-bos'); await rp.fill(form + 'input[name=margin]', '9');
      await assistant('tallyhorn.alerts.update', {id: alert.alert_id, patch: {team_id: 'tm-den'}});
      const panel = {said: await saveRefused(form + '[data-action=save-alert]'), shown: [await value(form + 'select[name=kind]'), await value(form + 'select[name=team_id]'), await value(form + 'input[name=margin]')].join('/'), stored: await alertNow()};
      await rp.click(form + '[data-action=save-alert]'); await soft(statusIs(rp, 'Alert updated.'));
      const stored = await alertNow();
      check('A refused Save on an alert\'s panel shows the team changed elsewhere, names it, and keeps the kind and the margin: ' + JSON.stringify(panel) + ', then saved ' + stored,
        panel.said === START + ' “Team” was changed elsewhere and now shows the saved value, not your choice.' + OTHERS && panel.shown === 'close_game/tm-den/9' && panel.stored === alert.kind + '/tm-den/' + (alert.margin ?? '') && stored === 'close_game/tm-den/9');
      // My Team, where a choice is an action and has no saved value.
      const row = 'tr[data-player="Dario Venn"] ';
      await go(rp, '#/team');
      await rp.selectOption(row + 'select[name=move]', 'UTIL1');
      await assistant('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-uta'});
      const unrelated = {said: await saveRefused(row + '[data-action=move]'), chosen: await value(row + 'select[name=move]')};
      const {lineup} = await rr.read('tallyhorn.fantasy.lineup.get');
      const from = lineup.slots.find(x => x.player?.name === 'Dario Venn');
      await assistant('tallyhorn.fantasy.lineup.set', {id: lineup.lineup_id, patch: {[from.slot]: null, UTIL1: from.player.player_id}});
      const moved = {said: await saveRefused(row + '[data-action=move]'), chosen: await value(row + 'select[name=move]')};
      check('A refused Move says that the choice is kept when it is, and names it when the page no longer offers it: ' + JSON.stringify({unrelated, moved}),
        unrelated.said === START + ' What you have chosen here is kept, and the rest of the page shows the current state; try again.' && unrelated.chosen === 'UTIL1'
        && moved.said === START + ' “Move Dario Venn to UTIL1” is no longer offered and was not kept. The page now shows the current state; try again.' && moved.chosen === '');
      return 'Settings: ' + settings.said + ' Shown: ' + settings.zone + ', the service ' + (settings.service ? 'ticked' : 'not ticked') + '; after the second Save: ' + saved.time_zone + ', the service ' + (saved.services.some(x => x.service_id === service) ? 'held' : 'missing')
        + '. Alert: ' + panel.said + ' Shown: ' + panel.shown + '; after the second Save: ' + stored + '. My Team: ' + unrelated.said + ' Chosen: ' + unrelated.chosen + '. Then: ' + moved.said + ' Chosen: "' + moved.chosen + '".';
    });
    // Choices survive any number of refusals in a row, and one that is no longer offered is named.
    await step(rp, 'Infra resets the run; Glass Cleaners offers three players for one bench player (2 drops needed). On Settings, the new alert form, an alert\'s edit panel, My Team, the trade form and the Accept dialog in turn: make choices, and save three times, the assistant adding an alert before the first and the second. Then Infra resets the run, the same offer comes again, and the assistant drops a player who is chosen: as a drop on Players, as a drop in the Accept dialog, and as a player to give in the trade form; save each once.',
      'On each of the six, both refused saves keep every choice, say so and save nothing, and the third save goes through with those choices. A chosen player who has gone is named on the status line ("“Drop <player>” is no longer offered and was not kept."), and the other choices stay.', async () => {
      const START = 'Something changed since this page was loaded (a game update, the assistant, another window or time passing), so nothing was saved.', KEPT = START + ' What you have chosen here is kept, and the rest of the page shows the current state; try again.';
      const OTHERS = ' Your other choices are kept, and the rest of the page shows the current state; try again.', CURRENT = ' The page now shows the current state; try again.';
      let n = 0, offer = null;
      const others = ['tm-uta', 'tm-sas', 'tm-orl', 'tm-was', 'tm-cha', 'tm-det', 'tm-ind', 'tm-mil', 'tm-okc', 'tm-hou', 'tm-dal', 'tm-mem'];
      const assistant = async (name, args) => { const r = await rr.agent.call(name, {...args, expected_version: await rr.version(), request_id: 'refused-twice-' + (++n)}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
      const unrelated = () => assistant('tallyhorn.alerts.create', {kind: 'game_start', team_id: others.shift()});
      const start = async id => {
        await reset();
        const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
        await rr.advance('2026-11-30T20:05:00Z');
        offer = {id, gives: mine.find(p => !p.slot), gets: theirs.slice(0, 3), theirs, mine};
        await rr.apply({event_id: id + '-event', at: '2026-11-30T20:06:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: id, proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street',
          proposer_player_ids: offer.gets.map(p => p.player_id), recipient_player_ids: [offer.gives.player_id], expires_at: '2026-12-02T20:00:00Z'}});
      };
      const chosenIn = scope => rp.evaluate(s => [...document.querySelectorAll(s + ' input, ' + s + ' select')].filter(f => (f.type === 'checkbox' ? f.checked : f.value)).map(f => (f.type === 'checkbox' ? f.getAttribute('aria-label') : f.name + '=' + f.value)).join(', '), scope);
      const refusedSave = async save => { const before = await renders(rp); await save(); await soft(after(rp, before)); await soft(refused(rp, 'stale_version')); return text(rp, '#status'); };
      const faults = [], notes = [];
      // choose, save (a click, or the dialog), what is chosen, the words of the save that goes through, and its record.
      const twice = async (where, {choose, save, chosen, done, record}) => {
        await choose();
        const picked = await chosen(), was = await record();
        for (const k of [1, 2]) {
          await unrelated();
          const said = await refusedSave(save), now = await chosen();
          if (said !== KEPT) faults.push(where + ', refusal ' + k + ' says "' + said + '"');
          if (now !== picked) faults.push(where + ', refusal ' + k + ' shows "' + now + '" for "' + picked + '"');
          if ((await record()) !== was) faults.push(where + ', refusal ' + k + ' saved something');
        }
        await save(); await soft(rp.waitForFunction(t => document.querySelector('#status').textContent.startsWith(t) && document.querySelector('#app').getAttribute('aria-busy') === 'false', done, {timeout: 15000}));
        const said = await text(rp, '#status'), end = await record();
        if (!said.startsWith(done) || end === was) faults.push(where + ', third save: "' + said + '", ' + end);
        notes.push(where + ' [' + picked + ']: ' + said + ' ' + end);
      };
      const alertsNow = async kind => (await rr.read('tallyhorn.alerts.list')).alerts.filter(x => x.kind === kind).map(x => x.team.name + ' ' + x.margin).sort().join(', ');
      const openDialog = async id => { await rp.click('[data-key="' + id + '"] [data-action=accept]'); await rp.waitForSelector('dialog[open]'); };
      await start('to-glass-twice');
      await go(rp, '#/settings');
      const service = await rp.$eval('[data-services] input[name=service]:not(:checked)', i => i.value);
      await twice('Settings', {choose: async () => { await rp.selectOption('select[name=time_zone]', 'America/Denver'); await rp.check('[data-services] input[value="' + service + '"]'); }, save: () => rp.click('[data-action=save-settings]'),
        chosen: () => chosenIn('[data-settings]'), done: 'Settings saved.', record: async () => { const x = (await rr.read('tallyhorn.account.get')).account; return x.time_zone + ', ' + x.services.length + ' services'; }});
      await go(rp, '#/alerts');
      const add = '[data-alert-form=new] ';
      await twice('New alert', {choose: async () => { await rp.selectOption(add + 'select[name=kind]', 'close_game'); await rp.selectOption(add + 'select[name=team_id]', 'tm-bos'); await rp.fill(add + 'input[name=margin]', '7'); }, save: () => rp.click('[data-action=add-alert]'),
        chosen: () => chosenIn(add), done: 'Alert added.', record: () => alertsNow('close_game')});
      const alert = (await rr.read('tallyhorn.alerts.list')).alerts.find(x => x.kind === 'game_final'), edit = '#alert-edit-form ';
      await go(rp, '#/alerts/' + alert.alert_id);
      await twice('Edit panel', {choose: async () => { await rp.selectOption(edit + 'select[name=kind]', 'close_game'); await rp.selectOption(edit + 'select[name=team_id]', 'tm-den'); await rp.fill(edit + 'input[name=margin]', '9'); }, save: () => rp.click('[data-action=save-alert]'),
        chosen: () => chosenIn(edit), done: 'Alert updated.', record: () => alertsNow('close_game')});
      await go(rp, '#/team');
      await twice('My Team', {choose: () => rp.selectOption('tr[data-player="Dario Venn"] select[name=move]', 'UTIL1'), save: () => rp.click('tr[data-player="Dario Venn"] [data-action=move]'),
        chosen: () => chosenIn('[data-lineup]'), done: 'Lineup saved.', record: async () => 'UTIL1 ' + (await lineupOf(rr)).slots.UTIL1});
      const starters = offer.mine.filter(p => p.slot && p.name !== 'Dario Venn');
      await go(rp, '#/trades/ft-glass-cleaners');
      await twice('Trade offer', {choose: async () => { await rp.check('input[aria-label="Give ' + starters[0].name + '"]'); for (const p of offer.theirs.slice(3, 5)) await rp.check('input[aria-label="Get ' + p.name + '"]'); await rp.check('[data-propose-drops] input[aria-label="Drop ' + starters[1].name + '"]'); },
        save: () => rp.click('[data-action=propose]'), chosen: () => chosenIn('[data-propose]'), done: 'Offer sent.',
        record: async () => (await rr.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers.map(o => o.proposer_gives.length + ' for ' + o.recipient_gives.length + ', dropping ' + o.proposer_drops.map(p => p.name).join()).join('; ') || 'no offer'});
      // The dialog closes with each save, so what it shows is read by opening it again.
      await go(rp, '#/trades');
      const inDialog = async () => { if (!(await rp.evaluate(() => document.querySelector('dialog').open))) await openDialog(offer.id); return chosenIn('dialog'); };
      await twice('Accept dialog', {choose: async () => { await openDialog(offer.id); for (const p of [starters[2], starters[3]]) await rp.check('dialog input[aria-label="Drop ' + p.name + '"]'); }, save: () => rp.click('dialog [data-action=dialog-ok]'),
        chosen: inDialog, done: 'Offer accepted.', record: async () => { const o = (await rr.read('tallyhorn.fantasy.trades.list', {})).offers.find(x => x.offer_id === offer.id); return o.status + ', dropping ' + o.recipient_drops.map(p => p.name).sort().join(' and '); }});
      if (await rp.evaluate(() => document.querySelector('dialog').open)) await rp.keyboard.press('Escape');
      // A chosen player who has gone is named.
      await start('to-glass-gone');
      const [first, second, third] = starters, drop = p => assistant('tallyhorn.fantasy.roster.drop', {id: p.player_id});
      const named = async (where, wanted, save, others) => { const said = await refusedSave(save); if (said !== START + wanted + (others ? OTHERS : CURRENT)) faults.push(where + ': "' + said + '"'); notes.push(where + ': ' + said); };
      await go(rp, '#/players');
      const free = await rp.getAttribute('[data-available] tr[data-fantasy-status=free_agent]', 'data-player'), row = 'tr[data-player="' + free + '"] ';
      await rp.selectOption(row + 'select[name=drop]', first.player_id);
      await drop(first);
      await named('Players', ' “Drop ' + first.name + ' for ' + free + '” is no longer offered and was not kept.', () => rp.click(row + '[data-action=add]'), false);
      await start('to-glass-gone-2');
      await go(rp, '#/trades');
      await openDialog(offer.id);
      for (const p of [first, second]) await rp.check('dialog input[aria-label="Drop ' + p.name + '"]');
      await drop(first);
      await named('Accept dialog', ' “Drop ' + first.name + '” is no longer offered and was not kept.', () => rp.click('dialog [data-action=dialog-ok]'), true);
      const reopened = await inDialog();
      if (reopened !== 'Drop ' + second.name) faults.push('Accept dialog opened again shows "' + reopened + '"');
      await rp.click('dialog [data-action=dialog-cancel]');
      const cancelled = await inDialog();
      if (cancelled !== '') faults.push('Accept dialog after Cancel shows "' + cancelled + '"');
      await rp.click('dialog [data-action=dialog-cancel]');
      await go(rp, '#/trades/ft-glass-cleaners');
      await rp.check('input[aria-label="Give ' + third.name + '"]'); await rp.check('input[aria-label="Get ' + offer.theirs[3].name + '"]');
      await drop(third);
      await named('Trade offer', ' “Give ' + third.name + '” is no longer offered and was not kept.', () => rp.click('[data-action=propose]'), true);
      check('Two refused saves in a row keep every choice on Settings, a new alert, an alert\'s panel, My Team, a trade offer and the Accept dialog, and the third save goes through; a chosen player who has gone is named; wrong: ' + (faults.slice(0, 4).join(' / ') || 'none'), faults.length === 0);
      return notes.join(' | ');
    });
    // Words typed in the Players search box and not searched yet wait in the box while its lists and pages are followed.
    await step(rp, 'Infra resets the run. On Players › All players type "venn" without searching; click Next, then On waivers, then On waivers again, then All players; then click Search. Type "dar" without searching, open Scores and come back to Players.',
      'After Next, On waivers and On waivers again the box still says "venn" and the list is not searched (page 2 of all players, then the whole waivers list). Search then lists Dario Venn, with "venn" in the address. After Scores the box is empty.', async () => {
      await reset();
      const now = async () => ({hash: await rp.evaluate(() => location.hash), box: await rp.inputValue('input[name=query]'), showing: await rp.locator('.showing').allInnerTexts().then(x => x.join())});
      await go(rp, '#/players/waivers');
      const plain = await now();
      await go(rp, '#/players/all');
      await rp.fill('input[name=query]', 'venn');
      await click(rp, '[data-action=next-page]');
      const next = await now();
      await click(rp, '#page .tabs a:has-text("On waivers")');
      const waivers = await now();
      await click(rp, '#page .tabs a:has-text("On waivers")');
      const again = await now();
      await click(rp, '#page .tabs a:has-text("All players")');
      await rp.click('form[role=search] button[type=submit]');
      await soft(rp.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/players/all/1/venn' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 15000}));
      const searched = await now(), found = await rp.locator('[data-available] tr[data-player]').evaluateAll(xs => xs.map(x => x.dataset.player));
      await rp.fill('input[name=query]', 'dar');
      await click(rp, '.th-nav a[href="#/scores"]');
      await click(rp, '.th-nav a[href="#/players"]');
      const back = await now();
      check('Words typed on Players and not searched stay in the box, not applied, over Next and a list tab; Search applies them, and leaving the page empties the box: ' + JSON.stringify({next, waivers, again, searched, back}),
        next.hash === '#/players/all/2' && next.box === 'venn' && /^Showing 51–100 of /.test(next.showing) && waivers.hash === '#/players/waivers/1' && waivers.box === 'venn' && waivers.showing === plain.showing && plain.box === ''
        && again.hash === waivers.hash && again.box === 'venn' && again.showing === plain.showing && searched.hash === '#/players/all/1/venn' && searched.box === 'venn' && found.includes('Dario Venn') && found.length < 50 && back.hash === '#/players' && back.box === '');
      return 'Next: ' + next.hash + ', box "' + next.box + '", ' + next.showing + '; On waivers: ' + waivers.hash + ', box "' + waivers.box + '", ' + waivers.showing + '; again: box "' + again.box + '"; Search: ' + searched.hash + ', ' + found.join(', ') + '; back from Scores: box "' + back.box + '".';
    });
    // A decided offer's card gives each player's season average and injury status as they are now, and says so.
    await step(rp, 'Infra resets the run; Glass Cleaners offers a player for a bench player. Open Trades and Past offers at 1360 and 390 px.',
      'On every past offer each player\'s line says "season average now <average> FPTS", and an injured player\'s badge ends in "now", with the values trades.list gives; the pending offers say neither. The page does not scroll sideways at either width.', async () => {
      await reset();
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.filter(p => !p.slot), theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
      await rr.advance('2026-11-30T20:05:00Z');
      await rr.apply({event_id: 'decided-labels-incoming', at: '2026-11-30T20:06:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'to-glass-labels', proposer_team_id: 'ft-glass-cleaners',
        recipient_team_id: 'ft-alder-street', proposer_player_ids: [theirs[0].player_id], recipient_player_ids: [mine[0].player_id], expires_at: '2026-12-02T20:00:00Z'}});
      const {offers} = await rr.read('tallyhorn.fantasy.trades.list'), one = x => (Math.round(x * 10) / 10).toFixed(1), word = x => x.charAt(0).toUpperCase() + x.slice(1);
      const expected = o => { const past = o.status !== 'pending'; return [...o.proposer_gives, ...o.recipient_gives, ...o.proposer_drops, ...o.recipient_drops]
        .map(p => p.name + '|' + (past ? 'season average now ' : '') + (p.season.fantasy_points == null ? '–' : one(p.season.fantasy_points)) + ' FPTS|' + (p.injury_status === 'active' ? '' : word(p.injury_status) + (past ? ' now' : ''))).sort().join('; '); };
      const seen = {};
      for (const [w, viewport] of [[1360, DESKTOP], [390, PHONE]]) {
        await rp.setViewportSize(viewport);
        await go(rp, '#/trades');
        await rp.locator('details > summary', {hasText: 'Past offers'}).click();
        seen[w] = await rp.evaluate(() => ({wide: document.documentElement.scrollWidth > window.innerWidth + 1, cards: Object.fromEntries([...document.querySelectorAll('[data-offer]')].map(c => [c.dataset.key,
          [...c.querySelectorAll('.sides .row')].map(x => x.querySelector('.plink').textContent + '|' + x.querySelector('.muted').textContent.split(' · ').pop() + '|' + (x.querySelector('.badge')?.textContent || '')).sort().join('; ')]))}));
      }
      await rp.locator('details [data-offer]').first().evaluate(n => n.scrollIntoView({block: 'center'}));
      const past = offers.filter(o => o.status !== 'pending'), injured = past.filter(o => expected(o).includes(' now;') || / now$/.test(expected(o)));
      const wrong = [1360, 390].flatMap(w => offers.filter(o => seen[w].cards[o.offer_id] !== expected(o)).map(o => w + ' px ' + o.status + ': "' + seen[w].cards[o.offer_id] + '" for "' + expected(o) + '"'));
      await rp.setViewportSize(DESKTOP);
      check('Every past offer labels its players\' season averages and injuries as current, and a pending one does not (' + past.length + ' past, ' + (offers.length - past.length) + ' pending, ' + injured.length + ' past with an injured player); wrong: ' + (wrong.slice(0, 3).join(' / ') || 'none'),
        past.length > 0 && past.length < offers.length && injured.length > 0 && wrong.length === 0 && !seen[1360].wide && !seen[390].wide);
      return past.length + ' past offers and ' + (offers.length - past.length) + ' pending at 1360 and 390 px; for example ' + expected(injured[0] || past[0]) + '; a pending one: ' + expected(offers.find(o => o.status === 'pending')) + '.';
    });
    // What the page says and keeps after a refusal, each step at 1360 and 390 px.
    const REFUSED = 'Something changed since this page was loaded (a game update, the assistant, another window or time passing), so nothing was saved.', KEPT_ALL = ' What you have chosen here is kept, and the rest of the page shows the current state; try again.';
    const KEPT_OTHERS = ' Your other choices are kept, and the rest of the page shows the current state; try again.', NONE_KEPT = ' The page now shows the current state; try again.';
    let byAssistant = 0;
    const assistantDoes = async (name, args) => { const r = await rr.agent.call(name, {...args, expected_version: await rr.version(), request_id: 'after-refusal-' + (++byAssistant)}); assert.equal(r.status, 'committed', JSON.stringify(r)); return r.receipt.object_id; };
    const saveIsRefused = async sel => { const n = await renders(rp); await rp.click(sel); await soft(after(rp, n)); await soft(refused(rp, 'stale_version')); return text(rp, '#status'); };
    const fieldNow = sel => rp.evaluate(s => { const f = document.querySelector(s); return f ? (f.type === 'checkbox' ? f.checked : f.value) : null; }, sel);
    const accountNow = async () => (await rr.read('tallyhorn.account.get')).account;
    // Glass Cleaners offers players for one bench player: with three, 2 drops are needed.
    const glassOffer = async (id, from = 0, n = 3, expires = '2026-12-02T20:00:00Z') => {
      const mine = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players, theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
      await rr.advance('2026-11-30T20:05:00Z');
      await rr.apply({event_id: id + '-' + from + '-event', at: '2026-11-30T20:06:00Z', operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: id, proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street',
        proposer_player_ids: theirs.slice(from, from + n).map(p => p.player_id), recipient_player_ids: [mine.find(p => !p.slot).player_id], expires_at: expires}});
      return mine.filter(p => p.slot && p.name !== 'Dario Venn');
    };
    const openAccept = async id => { await rp.click('[data-key="' + id + '"] [data-action=accept]'); await rp.waitForSelector('dialog[open]'); };
    const tickDrops = async ps => { for (const p of ps) await rp.check('dialog input[aria-label="Drop ' + p.name + '"]'); };
    const ticksNow = () => rp.evaluate(() => [...document.querySelectorAll('dialog input:checked')].map(i => i.getAttribute('aria-label')).join(', '));
    const DIALOG_OK = 'dialog [data-action=dialog-ok]', DIALOG_CANCEL = 'dialog [data-action=dialog-cancel]', SAVE_ALERT = '#alert-edit-form [data-action=save-alert]';
    // Whether a sentence and the control used are inside the window, with nothing over them.
    const look = (line, control) => rp.evaluate(([line, control]) => {
      const at = n => { const r = n.getBoundingClientRect(); return {top: r.top, bottom: r.bottom, x: r.left + r.width / 2, y: r.top + r.height / 2}; }, inside = r => r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
      const uncovered = n => { const r = at(n), hit = document.elementFromPoint(r.x, r.y); return !!hit && (n === hit || n.contains(hit)); };
      const s = [...document.querySelectorAll(line)].find(n => n.textContent), c = document.querySelector(control);
      return !s ? 'no sentence' : !inside(at(s)) ? 'the sentence is off screen (' + Math.round(at(s).top) + ')' : !uncovered(s) ? 'the sentence is covered' : !c ? 'no control' : !inside(at(c)) ? 'the control is off screen' : !uncovered(c) ? 'the control is covered' : 'in view';
    }, [line, control]);
    // Runs a step's body at both widths, and names what was wrong at each.
    const atBoth = async (name, body) => {
      const wrong = [], seen = [];
      for (const [w, viewport] of [[1360, DESKTOP], [390, PHONE]]) {
        await rp.setViewportSize(viewport); await reset(); await go(rp, '#/scores');
        const expect = (what, got, want) => { if (got !== want) wrong.push(w + ' px, ' + what + ': ' + JSON.stringify(got) + ' for ' + JSON.stringify(want)); };
        seen.push(w + ' px: ' + await body(expect, w));
        expect('sideways scroll', await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false);
      }
      await rp.setViewportSize(DESKTOP);
      check(name + '; wrong: ' + (wrong.slice(0, 5).join(' / ') || 'none'), wrong.length === 0);
      return seen.join(' ');
    };
    await step(rp, 'At 1360 and 390 px: type 8 in the margin of a close-game alert\'s panel; the assistant makes it a Final score alert; click Save twice. Do it for an alert with a margin of 5 and for one with 12.',
      'The first Save is refused and says that the margin was not kept, as the alert is no longer a close-game alert; the panel shows Final score and no margin. The second Save leaves it a Final score alert.', () =>
      atBoth('A margin typed for an alert that is no longer a close-game alert is said not to be kept, whatever the margin was', async expect => {
        let said = '';
        for (const [team, margin] of [['tm-uta', 5], ['tm-sas', 12]]) {
          const id = await assistantDoes('tallyhorn.alerts.create', {kind: 'close_game', team_id: team, margin});
          await go(rp, '#/alerts/' + id);
          await rp.fill('#alert-edit-form input[name=margin]', '8');
          await assistantDoes('tallyhorn.alerts.update', {id, patch: {kind: 'game_final', margin: null}});
          said = await saveIsRefused(SAVE_ALERT);
          expect('margin ' + margin + ', the line', said, REFUSED + ' “Margin” was not kept: the alert is no longer a close-game alert.' + NONE_KEPT);
          expect('margin ' + margin + ', the panel', await fieldNow('#alert-edit-form select[name=kind]') + ', margin ' + (await rp.isVisible('#alert-edit-form input[name=margin]') ? 'shown' : 'not shown'), 'game_final, margin not shown');
          await rp.click(SAVE_ALERT); await soft(statusIs(rp, 'Alert updated.'));
          const x = (await rr.read('tallyhorn.alerts.list')).alerts.find(y => y.alert_id === id);
          expect('margin ' + margin + ', stored', x.kind + ' ' + x.margin, 'game_final null');
        }
        return said;
      }));
    await step(rp, 'At 1360 and 390 px, with the background check running: a Save on Settings is refused with Berlin chosen, which the assistant had saved too; the assistant then saves Chicago; wait 7 s and Save. Then tick two drops in the Accept dialog; it is refused; the assistant drops one of the two; wait 7 s, open the dialog and accept.',
      'In both waits nothing on the page changes. The next Save then names what was lost: the time zone, and the player who has gone; the other drop stays ticked.', () =>
      atBoth('A choice said to be kept stays while the page waits, and is named by the next refusal when it was lost', async expect => {
        const {account_id: id} = await accountNow();
        await go(rp, '#/settings');
        await rp.selectOption('select[name=time_zone]', 'Europe/Berlin');
        await assistantDoes('tallyhorn.account.update', {id, patch: {time_zone: 'Europe/Berlin'}});
        expect('Settings, first refusal', await saveIsRefused('[data-action=save-settings]'), REFUSED + KEPT_ALL);
        await assistantDoes('tallyhorn.account.update', {id, patch: {time_zone: 'America/Chicago'}});
        await rp.waitForTimeout(7000);
        expect('Settings, after 7 s', await fieldNow('select[name=time_zone]') + ' ' + await text(rp, '#status'), 'Europe/Berlin ' + REFUSED + KEPT_ALL);
        const zone = await saveIsRefused('[data-action=save-settings]');
        expect('Settings, second refusal', zone + ' ' + await fieldNow('select[name=time_zone]'), REFUSED + ' “Time zone” was changed elsewhere and now shows the saved value, not your choice.' + NONE_KEPT + ' America/Chicago');
        const [x, y] = await glassOffer('to-glass-wait');
        await go(rp, '#/trades');
        await openAccept('to-glass-wait'); await tickDrops([x, y]);
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-uta'});
        expect('Accept, first refusal', await saveIsRefused(DIALOG_OK), REFUSED + KEPT_ALL);
        await assistantDoes('tallyhorn.fantasy.roster.drop', {id: x.player_id});
        await rp.waitForTimeout(7000);
        expect('Accept, the line after 7 s', await text(rp, '#status'), REFUSED + KEPT_ALL);
        await openAccept('to-glass-wait');
        expect('Accept, the ticks after 7 s', await ticksNow(), 'Drop ' + x.name + ', Drop ' + y.name);
        const drop = await saveIsRefused(DIALOG_OK);
        expect('Accept, second refusal', drop, REFUSED + ' “Drop ' + x.name + '” is no longer offered and was not kept.' + KEPT_OTHERS);
        await openAccept('to-glass-wait');
        expect('Accept, the ticks after it', await ticksNow(), 'Drop ' + y.name);
        await rp.click(DIALOG_CANCEL);
        return zone + ' ' + drop;
      }));
    await step(rp, 'At 1360 and 390 px: open Players searched for "venn", empty the box and click All players, then Free agents; type "dar" and click All players.',
      'The emptied box shows "venn" again, as the list is still searched for it, and the page says "Players matching “venn”."; "dar" stays in the box, with the same sentence.', () =>
      atBoth('An emptied search box never hides the words that filter the list', async expect => {
        const now = async () => await rp.evaluate(() => location.hash) + ', box "' + await rp.inputValue('input[name=query]') + '", ' + (await rp.locator('[data-searched]').allInnerTexts()).join();
        const tab = name => click(rp, '#page .tabs a:has-text("' + name + '")');
        await go(rp, '#/players/all/1/venn');
        await rp.fill('input[name=query]', ''); await tab('All players');
        expect('the current tab', await now(), '#/players/all/1/venn, box "venn", Players matching “venn”.');
        await rp.fill('input[name=query]', ''); await tab('Free agents');
        expect('another tab', await now(), '#/players/free_agent/1/venn, box "venn", Players matching “venn”.');
        await rp.fill('input[name=query]', 'dar'); await tab('All players');
        const end = await now();
        expect('unsent words', end, '#/players/all/1/venn, box "dar", Players matching “venn”.');
        return end;
      }));
    await step(rp, 'At 1360 and 390 px: in the Accept dialog, press Enter with too few drops ticked, then tick one. Accept is refused with two ticked; Infra resets the run and an offer with the same name but other players comes; Accept is refused again. Accept an offer that has expired meanwhile. On Settings, Save is refused while the list of teams cannot be read.',
      'The dialog\'s sentence goes when a tick changes. The ticks never appear on the other offer: the line says the offer was made again. For the expired one it says that the offer has expired. A favourite team that could not be read "could not be shown just now", never "no longer offered".', () =>
      atBoth('Drops ticked for one offer stay with that offer, an offer that has gone is said to have gone, and an unread list is not called no longer offered', async expect => {
        let [x, y] = await glassOffer('to-glass-same');
        await go(rp, '#/trades');
        await openAccept('to-glass-same');
        await rp.locator('dialog input').first().press('Enter');
        const why = () => rp.evaluate(() => document.querySelector('dialog [data-dialog-error]').textContent);
        expect('after Enter', await why(), 'Choose 2 players to drop.');
        await tickDrops([x, y]);
        expect('after a tick', await why(), '');
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-uta'});
        await saveIsRefused(DIALOG_OK);
        await reset(); await glassOffer('to-glass-same', 3);
        await openAccept('to-glass-same');
        const other = await saveIsRefused(DIALOG_OK);
        expect('another offer with that name', other, REFUSED + ' The offer from Glass Cleaners was made again, so the players ticked to drop were not kept.' + NONE_KEPT);
        await openAccept('to-glass-same');
        expect('its ticks', await ticksNow(), '');
        await rp.click(DIALOG_CANCEL);
        await reset(); [x, y] = await glassOffer('to-glass-late', 0, 3, '2026-11-30T21:00:00Z');
        await go(rp, '#/trades');
        await openAccept('to-glass-late'); await tickDrops([x, y]);
        await rr.advance('2026-11-30T21:05:00Z');
        const late = await saveIsRefused(DIALOG_OK);
        expect('an expired offer', late, REFUSED + ' The offer from Glass Cleaners has expired, so the players ticked to drop were not kept.' + NONE_KEPT);
        await go(rp, '#/settings');
        const team = await rp.$eval('[data-favorites] input:not(:checked)', i => i.getAttribute('aria-label'));
        await rp.check('[data-favorites] input[aria-label="' + team + '"]');
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-sas'});
        rp.expected.push(/status of 500/);
        const plant = async route => { if (route.request().postDataJSON().name !== 'tallyhorn.league.get') return route.continue(); planted.set(route.request(), 'an HTTP 500 planted by the test'); return route.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'planted'})}); };
        await rp.route('**/api/call', plant);
        const unread = await saveIsRefused('[data-action=save-settings]');
        await rp.unroute('**/api/call', plant);
        expect('an unread list', unread, REFUSED + ' “' + team + '” could not be shown just now and was not kept.' + NONE_KEPT);
        return other + ' ' + late + ' ' + unread;
      }));
    await step(rp, 'At 1360 and 390 px, scrolled down to the control each time: a Save on Settings, Add alert, a Move on My Team, Send offer and Accept offer are each refused; Send offer is also clicked with nobody ticked.',
      'After each click the sentence is on screen, not covered by anything, with the control used in view below it; it is announced once.', () =>
      atBoth('A refusal is on screen after the click, uncovered, with its control in view, and is announced once', async expect => {
        const stay = [];
        // Every live region's text, as it changes: the refusal must come once.
        const listen = () => rp.evaluate(start => { const said = window.__said = []; window.__saidWatch?.disconnect();
          window.__saidWatch = new MutationObserver(ms => { for (const n of new Set(ms.map(m => (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('[role=status], [role=alert]')).filter(Boolean))) if (n.isConnected && n.getAttribute('aria-live') !== 'off' && n.textContent.startsWith(start)) said.push(n.textContent); });
          window.__saidWatch.observe(document.querySelector('#app'), {childList: true, characterData: true, subtree: true}); }, REFUSED);
        const teams = ['tm-uta', 'tm-sas', 'tm-orl', 'tm-was', 'tm-cha'];
        const one = async (where, hash, prepare, control, press = control) => {
          await go(rp, hash); await prepare();
          await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: teams.shift()});
          await rp.evaluate(s => document.querySelector(s).scrollIntoView({block: 'end'}), control);
          if (press !== control) { await openAccept('to-glass-view'); await tickDrops(drops.slice(0, 2)); }
          await listen();
          await saveIsRefused(press);
          const seen = await look('#status', control), times = await rp.evaluate(() => window.__said.length);
          expect(where, seen, 'in view'); expect(where + ', announced', times, 1);
          stay.push(where + ' ' + seen);
        };
        const drops = await glassOffer('to-glass-view');
        await one('Settings', '#/settings', () => rp.selectOption('select[name=time_zone]', 'America/Denver'), '[data-action=save-settings]');
        await one('Add alert', '#/alerts', () => rp.selectOption('[data-alert-form=new] select[name=team_id]', 'tm-bos'), '[data-action=add-alert]');
        const bench = (await lineupOf(rr)).bench, last = bench[bench.length - 1], row = 'tr[data-player="' + last + '"] ';
        await one('My Team', '#/team', async () => { const to = await rp.$$eval(row + 'select[name=move] option', os => os.map(o => o.value).find(Boolean)); await rp.selectOption(row + 'select[name=move]', to); }, row + '[data-action=move]');
        await one('Send offer', '#/trades/ft-glass-cleaners', async () => { await rp.locator('[data-propose] input[name=give]').first().check(); await rp.locator('[data-propose] input[name=get]').last().check(); }, '[data-action=propose]');
        await one('Accept offer', '#/trades', async () => {}, '[data-key="to-glass-view"] [data-action=accept]', DIALOG_OK);
        await go(rp, '#/scores'); await go(rp, '#/trades'); await reload(rp);   // Refresh clears the players ticked above
        await rp.evaluate(() => document.querySelector('[data-action=propose]').scrollIntoView({block: 'end'}));
        await rp.click('[data-action=propose]');
        const local = await look('#status', '[data-action=propose]') + (await rp.getAttribute('#status', 'data-code') === 'choose_players' ? '' : ', not its own words');
        expect('Send offer with nobody ticked', local, 'in view');
        return stay.join(', ') + ', Send offer with nobody ticked ' + local + '.';
      }));
    await step(rp, 'At 1360 and 390 px, each button scrolled to the bottom or the top of the window first: Add and Claim on Players, Drop on My Team, Move up and Cancel claim on Claims, Reject and Cancel offer on Trades, Turn off on Settings, Delete on Alerts and, on Wednesday, Show result on Tuesday\'s game are each refused, as something changed; Add is also refused for a full roster, and Reject then goes through.',
      'After each refusal the sentence is on screen, not covered by anything, with the button in view, until the next action. "Offer rejected." stays in view too.', () =>
      atBoth('A refused button outside a form shows its sentence on screen, uncovered, with the button in view, and a success stays in view too', async expect => {
        const seen = [], pinned = () => rp.evaluate(() => getComputedStyle(document.querySelector('#status')).position === 'sticky');
        let n = 0;
        const press = async (sel, confirm) => { await rp.evaluate(([s, block]) => document.querySelector(s).scrollIntoView({block}), [sel, n % 2 ? 'start' : 'end']); await rp.click(sel); if (confirm) await rp.click(DIALOG_OK); };
        const one = async (where, hash, sel, {confirm = false, prepare = null} = {}) => {
          // The background check is paused, so that it does not draw the change before the click.
          await go(rp, hash); await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; }); if (prepare) await prepare();
          n++; await rr.advance(new Date(Date.parse(await rr.now()) + 1000).toISOString());
          const before = await renders(rp);
          await press(sel, confirm); await soft(after(rp, before)); await soft(refused(rp, 'stale_version'));
          const got = await look('#status', sel) + (await rp.getAttribute('#status', 'data-code') === 'stale_version' ? '' : ', not refused');
          expect(where, got, 'in view'); expect(where + ', pinned', await pinned(), true);
          seen.push(where + ' ' + got);
        };
        const bench = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.filter(p => !p.slot), theirs = (await rr.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
        await glassOffer('to-glass-button', 0, 1);
        const own = await assistantDoes('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [bench[1].player_id], get_player_ids: [theirs[1].player_id]});
        const free = (await rr.read('tallyhorn.players.search', {fantasy_status: 'free_agent', limit: 50})).players.at(-1).player_id, add = '[data-key="' + free + '"] [data-action=add]';
        const wanted = (await rr.read('tallyhorn.players.search', {fantasy_status: 'waivers', limit: 50})).players.map(p => p.player_id);
        const pickDrop = id => () => rp.selectOption('[data-key="' + id + '"] select[name=drop]', {index: 1});
        await one('Add', '#/players', add, {prepare: pickDrop(free), confirm: false});
        const claimed = '[data-key="' + wanted[0] + '"] ';
        await one('Claim', '#/players/waivers', claimed + '[data-action=claim]', {prepare: async () => rp.selectOption(claimed + 'select[name=drop]', await safeDrop(rr))});
        const pendingClaims = async () => (await rr.read('tallyhorn.fantasy.claims.list', {status: ['pending']})).claims;
        for (const [i, id] of wanted.entries()) if (!(await pendingClaims()).some(c => c.add_player.player_id === id)) await assistantDoes('tallyhorn.fantasy.claims.create', {player_id: id, drop_player_id: bench[i].player_id});
        const second = (await pendingClaims()).find(c => c.rank === 2).claim_id;
        await one('Move up', '#/claims', '[data-key="' + second + '"] [data-action=claim-up]');
        await one('Cancel claim', '#/claims', '[data-key="' + second + '"] [data-action=cancel-claim]', {confirm: true});
        const lineup = (await rr.read('tallyhorn.fantasy.lineup.get')).lineup;
        await one('Drop', '#/team', '[data-key="' + lineup.lineup_id + ':' + lineup.bench.at(-1).player_id + '"] [data-action=drop]', {confirm: true});
        await one('Cancel offer', '#/trades', '[data-key="' + own + '"] [data-action=cancel-offer]', {confirm: true});
        await one('Turn off', '#/settings', '[data-action=toggle-spoiler]');
        const alert = (await rr.read('tallyhorn.alerts.list')).alerts.at(-1);
        await one('Delete', '#/alerts', '[data-key="' + alert.alert_id + '"] [data-action=delete-alert]', {confirm: true});
        // Refused for its own reason: the page is not read again.
        await go(rp, '#/players');
        await press(add); await soft(refused(rp, 'roster_full'));
        const full = await look('#status', add) + ', ' + await rp.getAttribute('#status', 'data-code');
        expect('Add with a full roster', full, 'in view, roster_full');
        await one('Reject', '#/trades', '[data-key="to-glass-button"] [data-action=reject]');
        await rp.click('[data-key="to-glass-button"] [data-action=reject]'); await soft(statusIs(rp, 'Offer rejected.'));
        const said = await text(rp, '#status');
        await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
        expect('Reject again', said + (await pinned() ? ' pinned' : ''), 'Offer rejected. pinned');
        // Tuesday's Trail Blazers game, final and hidden by spoiler mode.
        await rr.until('2026-12-02T08:00:00-08:00');
        await one('Show result', '#/game/' + HIDDEN, '[data-action=show-result]');
        return seen.join(', ') + '; Add with a full roster ' + full + '; then "' + said + '".';
      }));
    await step(rp, 'At 1360 and 390 px, each after a refused save on the same page: Move with no slot chosen; Send offer with nobody ticked, 7 players to give, a drop missing and 2 drops for 1; a margin of 0; search words with no letter, and 201 characters; Accept with too few drops ticked. On Alerts, Add alert gets no proper answer and Delete is opened. On Scores, after a Refresh that fails, a day out of range. Then a Move goes through; Search for nothing after a refused search.',
      'Each time the new sentence is on screen, uncovered, with its control in view, and the earlier one is gone. "Lineup saved." takes the place of a refusal and stays in view. The last Search clears its message. The failure with no proper answer stays while the dialog is open.', () =>
      atBoth('What the page\'s own checks say, and a success, take the place of an earlier refusal', async expect => {
        const seen = [], teams = ['tm-uta', 'tm-sas', 'tm-orl', 'tm-was', 'tm-cha', 'tm-bos', 'tm-bkn', 'tm-chi', 'tm-den', 'tm-det'];
        const refuse = async sel => { await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: teams.shift()}); return saveIsRefused(sel); };
        const says = async (what, control, want, line = '#status') => {
          const got = await look(line, control) + ': ' + await text(rp, line), old = await rp.evaluate(s => [...document.querySelectorAll('#status, .inline-error')].some(n => n.textContent.startsWith(s)), REFUSED);
          expect(what, got + (old ? ' (the refusal still shows)' : ''), 'in view: ' + want); seen.push(what);
        };
        const bench = (await lineupOf(rr)).bench, row = 'tr[data-player="' + bench[bench.length - 1] + '"] ', slot = row + 'select[name=move]', MOVE = row + '[data-action=move]', SEND = '[data-action=propose]';
        await go(rp, '#/team');
        const to = await rp.$$eval(slot + ' option', os => os.map(o => o.value).find(Boolean));
        await rp.selectOption(slot, to); await refuse(MOVE);
        await rp.selectOption(slot, ''); await rp.click(MOVE);
        await says('Move', MOVE, 'Choose where to move ' + bench[bench.length - 1] + ' first.');
        await rp.selectOption(slot, to); await refuse(MOVE);
        await rp.click(MOVE); await soft(rp.waitForFunction(() => document.querySelector('#status').textContent.startsWith('Lineup saved.')));
        const saved = await rp.evaluate(() => ({pinned: getComputedStyle(document.querySelector('#status')).position === 'sticky', boxes: [...document.querySelectorAll('#page .inline-error')].map(n => n.textContent).join('')}));
        expect('a success after a refusal', (await text(rp, '#status')).slice(0, 13) + ' ' + JSON.stringify(saved), 'Lineup saved. {"pinned":true,"boxes":""}');
        const tick = async (name, k) => { for (const i of await rp.$$('[data-propose] input[name=' + name + ']')) if (await i.isChecked() !== (k-- > 0)) await i.click(); };
        await go(rp, '#/trades/ft-glass-cleaners');
        await tick('give', 1); await tick('get', 1); await refuse(SEND);
        await tick('give', 0); await tick('get', 0); await rp.click(SEND);
        await says('nobody ticked', SEND, 'Tick at least one player to give or to get first.');
        await tick('give', 1); await tick('get', 1); await refuse(SEND);
        await tick('give', 7); await rp.click(SEND);
        await says('7 to give', SEND, 'An offer can move at most 6 players each way. Untick 1 player to give first.');
        await tick('give', 1); await refuse(SEND);
        await tick('get', 2); await rp.click(SEND);
        await says('a drop missing', SEND, 'With this trade your roster would have 13 players, and the most is 12. Tick 1 player to drop first.');
        await tick('get', 1); await refuse(SEND);
        await tick('get', 2); await tick('propose-drop', 2); await rp.click(SEND);
        await says('2 drops for 1', SEND, 'This trade needs 1 player dropped. Untick 1 player first.');
        const ADD = '[data-action=add-alert]', add = '[data-alert-form=new] ';
        await go(rp, '#/alerts');
        await rp.selectOption(add + 'select[name=kind]', 'close_game'); await refuse(ADD);
        await rp.fill(add + 'input[name=margin]', '0'); await rp.click(ADD);
        await says('a margin of 0', ADD, 'The margin must be a whole number of points from 1 to 30.');
        const free = (await rr.read('tallyhorn.players.search', {fantasy_status: 'free_agent', limit: 1})).players[0].player_id, FREE = '[data-key="' + free + '"] ', BOX = 'input[name=query]';
        for (const [what, words, want] of [['bare search words', '?!', 'Search words need a letter or a digit.'], ['201 characters', 'a'.repeat(201), 'Search words can be at most 200 characters.']]) {
          await go(rp, '#/scores'); await go(rp, '#/players');
          await rp.selectOption(FREE + 'select[name=drop]', {index: 1}); await refuse(FREE + '[data-action=add]');
          await rp.$eval(BOX, (q, v) => { q.removeAttribute('maxlength'); q.value = v; }, words); await rp.locator(BOX).press('Enter');
          await says(what, BOX, want);
        }
        await rp.fill(BOX, ''); await rp.locator(BOX).press('Enter'); await soft(statusIs(rp, 'Up to date.'));
        expect('Search for nothing', await text(rp, '#status') + (await rp.locator('#page .inline-error').allInnerTexts()).join(''), 'Up to date.');
        const [x, y] = await glassOffer('to-glass-newest');
        await go(rp, '#/trades');
        await openAccept('to-glass-newest'); await tickDrops([x, y]); await refuse(DIALOG_OK);
        await openAccept('to-glass-newest'); await rp.uncheck('dialog input[aria-label="Drop ' + x.name + '"]'); await rp.click(DIALOG_OK);
        await says('the Accept dialog', DIALOG_OK, 'Choose 1 player more to drop.', 'dialog [data-dialog-error]');
        await rp.click(DIALOG_CANCEL);
        rp.expected.push(/status of 500/);
        const plant = route => { planted.set(route.request(), 'an HTTP 500 planted by the test'); return route.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'planted'})}); };
        await go(rp, '#/alerts'); await reload(rp);   // Refresh clears the margin of 0 typed above
        await rp.route('**/api/call', plant); await rp.click(ADD); await soft(refused(rp, 'http_500')); await rp.unroute('**/api/call', plant);
        const unanswered = await text(rp, '#status');
        await rp.locator('[data-action=delete-alert]').first().click(); await rp.waitForSelector('dialog[open]');
        expect('a dialog after a write with no answer', await text(rp, '#status'), unanswered);
        await rp.click(DIALOG_CANCEL);
        await go(rp, '#/scores');
        await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
        await rp.route('**/api/call', plant); await rp.click('[data-action=refresh]'); await soft(refused(rp, 'http_500')); await rp.unroute('**/api/call', plant);
        const failed = await text(rp, '#status');
        expect('the failed Refresh', failed !== 'Up to date.', true);
        await rp.$eval('input[name=date]', i => { i.type = 'text'; i.value = '0000-06-01'; i.dispatchEvent(new Event('change', {bubbles: true})); });
        await says('a day out of range', 'input[name=date]', 'Choose a day from Jan 1, 0001 to Dec 31, 9999.');
        await rp.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
        return 'In view, alone: ' + seen.join(', ') + '.';
      }));
    await step(rp, 'At 1360 and 390 px, with Trades open: Accept is refused with two drops ticked; Infra resets the run and the very same offer comes again; open Accept and accept; open it again, tick two other players and accept.',
      'The first Accept is refused and says that the offer was made again. Then the dialog opens with nobody ticked, and the offer is accepted with the two drops chosen now.', () =>
      atBoth('After a reset with Trades open, an offer can be accepted and no earlier tick comes back', async expect => {
        const [x, y] = await glassOffer('to-glass-reset');
        await go(rp, '#/trades');
        await openAccept('to-glass-reset'); await tickDrops([x, y]);
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-uta'});
        await saveIsRefused(DIALOG_OK);
        await reset(); const [, , z, w] = await glassOffer('to-glass-reset');
        await openAccept('to-glass-reset');
        const again = await saveIsRefused(DIALOG_OK);
        expect('the first Accept after the reset', again, REFUSED + ' The offer from Glass Cleaners was made again, so the players ticked to drop were not kept.' + NONE_KEPT);
        await openAccept('to-glass-reset');
        expect('the ticks after the reset', await ticksNow(), '');
        await tickDrops([z, w]);
        await rp.click(DIALOG_OK); await soft(statusIs(rp, 'Offer accepted. The players have changed teams.'));
        const now = (await rr.read('tallyhorn.fantasy.roster.get')).roster.players.map(p => p.player_id);
        const end = await text(rp, '#status') + ' ' + [x, y, z, w].map(p => now.includes(p.player_id) ? 'kept' : 'dropped').join(' ');
        expect('accepted', end, 'Offer accepted. The players have changed teams. kept kept dropped dropped');
        return end;
      }));
    await step(rp, 'At 1360 and 390 px: on Settings untick a service, tick another and choose Denver; Save is refused. Tick the first again, untick the second, choose the time zone it had; tick a favourite; Save is refused; untick the first again; Save. On an alert\'s panel choose Game start, its first option; Save is refused twice, then goes through.',
      'Every tick, untick and return to an earlier value is as the person left it after each refusal, and the last Save stores exactly that.', () =>
      atBoth('Ticks, unticks and returns to an earlier value survive a refusal and are stored by the next save', async expect => {
        await go(rp, '#/settings');
        const was = await accountNow(), box = id => '[data-services] input[value="' + id + '"]', held = was.services[0].service_id, free = await rp.$eval('[data-services] input:not(:checked)', i => i.value);
        const team = await rp.$eval('[data-favorites] input:not(:checked)', i => i.value), fav = '[data-favorites] input[value="' + team + '"]', teams = ['tm-uta', 'tm-sas', 'tm-orl', 'tm-was'];
        const unrelated = () => assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: teams.shift()});
        const shown = async () => [await fieldNow('select[name=time_zone]'), await fieldNow(box(held)), await fieldNow(box(free)), await fieldNow(fav)].join(' ');
        await rp.uncheck(box(held)); await rp.check(box(free)); await rp.selectOption('select[name=time_zone]', 'America/Denver');
        await unrelated(); await saveIsRefused('[data-action=save-settings]');
        expect('Settings, first refusal', await shown(), 'America/Denver false true false');
        await rp.check(box(held)); await rp.uncheck(box(free)); await rp.selectOption('select[name=time_zone]', was.time_zone); await rp.check(fav);
        await unrelated(); await saveIsRefused('[data-action=save-settings]');
        expect('Settings, second refusal', await shown(), was.time_zone + ' true false true');
        await rp.uncheck(box(held));
        await rp.click('[data-action=save-settings]'); await soft(statusIs(rp, 'Settings saved.'));
        const now = await accountNow(), has = id => now.services.some(s => s.service_id === id);
        const stored = [now.time_zone, has(held), has(free), now.favorite_teams.some(t => t.team_id === team)].join(' ');
        expect('Settings, stored', stored, was.time_zone + ' false false true');
        const own = await assistantDoes('tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-bos'}), kind = '#alert-edit-form select[name=kind]';
        await go(rp, '#/alerts/' + own);
        await rp.selectOption(kind, 'close_game'); await rp.selectOption(kind, 'game_start');
        for (const k of [1, 2]) { await unrelated(); await saveIsRefused(SAVE_ALERT); expect('the alert, refusal ' + k, await fieldNow(kind), 'game_start'); }
        await rp.click(SAVE_ALERT); await soft(statusIs(rp, 'Alert updated.'));
        const end = (await rr.read('tallyhorn.alerts.list')).alerts.find(a => a.alert_id === own).kind;
        expect('the alert, stored', end, 'game_start');
        return 'Settings stored ' + stored + '; the alert stored ' + end + '.';
      }));
    await step(rp, 'At 1360 and 390 px: on Settings tick a service; the assistant changes the time zone; Save is refused and the page\'s next read fails; click Save, and Save again. On an alert\'s panel choose another team and Save.',
      'Each Save sends only the field that was changed. The Save after the failed read is refused, as the page still shows the earlier state; the last one stores the service and leaves the assistant\'s time zone.', () =>
      atBoth('A save sends only what the person changed, and never stores an old value after a failed read', async expect => {
        const {account_id: id} = await accountNow(), sent = [];
        const watch = q => { if (new URL(q.url()).pathname !== '/api/call') return; const x = q.postDataJSON(); if (/account\.update|alerts\.update/.test(x.name)) sent.push(Object.keys(x.arguments.patch).join('+')); };
        rp.on('request', watch);
        await go(rp, '#/settings');
        const service = await rp.$eval('[data-services] input:not(:checked)', i => i.value);
        await rp.check('[data-services] input[value="' + service + '"]');
        await assistantDoes('tallyhorn.account.update', {id, patch: {time_zone: 'America/Chicago'}});
        rp.expected.push(/status of 500/);
        const plant = async route => { if (route.request().postDataJSON().name !== 'tallyhorn.services.list') return route.continue(); planted.set(route.request(), 'an HTTP 500 planted by the test'); return route.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'planted'})}); };
        await rp.route('**/api/call', plant);
        await rp.click('[data-action=save-settings]'); await soft(refused(rp, 'http_500'));
        await rp.unroute('**/api/call', plant);
        const second = await saveIsRefused('[data-action=save-settings]');
        expect('the Save after the failed read', second, REFUSED + KEPT_ALL);
        await rp.click('[data-action=save-settings]'); await soft(statusIs(rp, 'Settings saved.'));
        const now = await accountNow(), stored = now.time_zone + ' ' + now.services.some(s => s.service_id === service);
        expect('stored', stored, 'America/Chicago true');
        const alert = (await rr.read('tallyhorn.alerts.list')).alerts.find(a => a.kind === 'game_final');
        await go(rp, '#/alerts/' + alert.alert_id);
        await rp.selectOption('#alert-edit-form select[name=team_id]', 'tm-bos');
        await rp.click(SAVE_ALERT); await soft(statusIs(rp, 'Alert updated.'));
        rp.off('request', watch);
        expect('sent', sent.join(', '), 'service_ids, service_ids, service_ids, team_id');
        return 'Sent: ' + sent.join(', ') + '. Stored: ' + stored + '.';
      }));
    await step(rp, 'At 1360 and 390 px, with each read of the players slowed by 2 s: on Players click Refresh and type "da" in the search box while the page is read, then "r" once it is drawn. Empty the box and leave it; the assistant adds an alert; while the background check reads the players, type "ven", then "n".',
      'Every letter stays in the box, in order, and the box keeps the focus through both.', () =>
      atBoth('Words typed in the search box while the page is being read stay, with the focus', async expect => {
        await go(rp, '#/players/all');
        let reading = null;
        const slow = async route => { if (route.request().postDataJSON().name === 'tallyhorn.players.search') { reading?.(); await new Promise(z => setTimeout(z, 2000)); } return route.continue(); };
        const started = () => Promise.race([new Promise(z => { reading = z; }), new Promise(z => setTimeout(z, 15000))]);
        const boxNow = () => rp.evaluate(() => { const q = document.querySelector('input[name=query]'); return q.value + (document.activeElement === q ? ', focused' : ', not focused'); });
        // The players are read again only when the state has moved.
        await rp.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-uta'});
        await rp.route('**/api/call', slow);
        let n = await renders(rp), begun = started();
        await rp.click('[data-action=refresh]'); await begun;
        await rp.click('input[name=query]'); await rp.keyboard.type('da');
        await soft(after(rp, n)); await rp.keyboard.type('r');
        const refreshed = await boxNow();
        expect('during Refresh', refreshed, 'dar, focused');
        await rp.unroute('**/api/call', slow);
        await go(rp, '#/scores'); await go(rp, '#/players/all');
        await rp.evaluate(() => { document.activeElement?.blur(); delete document.querySelector('#app').dataset.autoRefresh; });
        await rp.route('**/api/call', slow);
        begun = started();
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-sas'});
        await begun;
        await rp.click('input[name=query]'); await rp.keyboard.type('ven');
        await soft(settled(rp)); await rp.waitForTimeout(500); await rp.keyboard.type('n');
        const background = await boxNow();
        expect('during the background check', background, 'venn, focused');
        await rp.unroute('**/api/call', slow);
        return 'After Refresh "' + refreshed + '", after the background check "' + background + '".';
      }));
    // A sentence that takes several lines pushes the page down instead of running into it; a short one keeps its height.
    await step(rp, 'At 1360 and 390 px: on My Team choose Bench for Silas Renner, who is in UTIL1, without moving him; then move Dario Venn to UTIL1. On Alerts type a margin for a new close-game alert and leave the cursor in it; the assistant adds an alert.',
      'The status line says that the lineup was saved and that Silas Renner\'s choice was not kept, then that something changed elsewhere and the choice is kept. Each sentence ends above the page\'s content, on several lines at 390 px. "Up to date." keeps the line at 30 px.', () =>
      atBoth('A sentence on the status line that takes several lines at 390 px ends above the page\'s content, and a short one keeps the line at 30 px', async (expect, w) => {
        const measure = () => rp.evaluate(() => {
          scrollTo(0, 0);
          const s = document.querySelector('#status'), words = document.createRange(); words.selectNodeContents(s);
          const rects = [...words.getClientRects()], gap = document.querySelector('#page').getBoundingClientRect().top - Math.max(...rects.map(r => r.bottom));
          return {lines: new Set(rects.map(r => Math.round(r.top))).size, ends: gap >= 0 ? 'above the page' : Math.round(-gap) + ' px into the page', height: s.getBoundingClientRect().height};
        });
        const long = async what => { const m = await measure(); expect(what, m.ends + (w === 390 && m.lines < 2 ? ', on one line' : ''), 'above the page'); return m.lines + (m.lines === 1 ? ' line' : ' lines'); };
        await go(rp, '#/team');
        expect('Up to date., the height', await text(rp, '#status') + ' ' + (await measure()).height, 'Up to date. 30');
        await rp.selectOption('tr[data-player="Silas Renner"] select[name=move]', {label: 'Bench'});
        await rp.selectOption('tr[data-player="Dario Venn"] select[name=move]', 'UTIL1');
        await rp.click('tr[data-player="Dario Venn"] [data-action=move]');
        await soft(statusIs(rp, 'is no longer offered and was not kept.'));
        const saved = await text(rp, '#status'), savedOn = await long('the save');
        expect('the save, its sentence', /^Lineup saved\. Silas Renner moved to the bench\. “Move Silas Renner to Bench” is no longer offered and was not kept\.$/.test(saved), true);
        await go(rp, '#/alerts');
        await rp.locator('select[name=kind]').last().selectOption('close_game');
        await rp.locator('input[name=margin]').last().fill('7');
        await assistantDoes('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-uta'});
        await soft(statusIs(rp, 'Something changed elsewhere'));
        const kept = await text(rp, '#status'), keptOn = await long('the kept choice');
        expect('the kept choice, its sentence', kept.startsWith('Something changed elsewhere since this page was shown. What you have chosen here is kept;'), true);
        return saved + ' (' + savedOn + ') ' + kept + ' (' + keptOn + ')';
      }));
    await rp.close();

    // M. Small screen.
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, what] of [['#/scores/2026-12-01', 'the scoreboard'], ['#/game/' + UTAH, 'the game page with where to watch'], ['#/team', 'My Team'], ['#/team/8', 'next week\'s lineup, with Move controls'], ['#/trades', 'Trades'], ['#/settings', 'Settings'], ['#/standings', 'the standings']]) {
      await step(phone, 'At 390×844, open ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await go(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        const moveRight = await phone.evaluate(() => Math.max(0, ...[...document.querySelectorAll('select[name=move]')].map(x => x.getBoundingClientRect().right)));
        check('M ' + what + ' fits a 390 px screen', width <= PHONE.width && moveRight <= PHONE.width && (hash !== '#/team/8' || moveRight > 0));
        // The phone scoreboard keeps each game's channels in its row (W1); the phone standings scroll sideways under a
        // fixed rank and team column.
        if (hash.startsWith('#/scores/')) check('M the phone scoreboard shows each game\'s channels in its row', (await count(phone, '[data-game]')) > 0
          && await phone.evaluate(() => [...document.querySelectorAll('[data-game]')].every(g => { const tv = g.querySelector('.ginfo > div:last-child'); return tv && tv.offsetParent !== null && tv.innerText.trim() !== ''; })));
        if (hash === '#/standings') check('M the phone standings scroll sideways under a fixed rank and team column', await phone.evaluate(async () => {
          const box = document.querySelector('[data-standings]'), cells = () => [1, 2, 3].map(i => box.querySelector('tbody tr > :nth-child(' + i + ')').getBoundingClientRect());
          const before = cells(); box.scrollLeft = box.scrollWidth; await new Promise(r => requestAnimationFrame(r)); const after = cells(); box.scrollLeft = 0;
          return box.scrollWidth > box.clientWidth && after[0].left === before[0].left && after[1].left === before[1].left && after[2].left < before[2].left && after[0].right <= after[1].left + 0.5;
        }));
        return 'Document width ' + width + ' px';
      });
    }
    await step(phone, 'At 390×844, scroll to the foot of the scoreboard and click Picture credits.', 'The footer link is in view at the foot of the page, without scrolling sideways, and opens the Picture credits page with every club photograph.', async () => {
      await go(phone, '#/scores/2026-12-01');
      const link = phone.locator('footer[data-footer] a[data-action=credits]');
      await link.scrollIntoViewIfNeeded();
      const box = await link.boundingBox(), visible = await link.isVisible();
      await act(phone, () => link.click());
      const credits = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/CREDITS.json'), 'utf8')).pictures;
      check('M the footer\'s Picture credits link is visible at 390×844, inside the screen, and opens the credits page with every club photograph',
        visible && box && box.x >= 0 && box.x + box.width <= PHONE.width && box.y >= 0 && box.y + box.height <= PHONE.height
          && /#\/credits$/.test(phone.url()) && (await count(phone, '[data-credit]')) === Object.keys(credits).length);
      return 'Link at x ' + Math.round(box.x) + '–' + Math.round(box.x + box.width) + ' px, y ' + Math.round(box.y) + ' px; ' + await text(phone, 'h2.title');
    });
    for (const [label, viewport] of [['1360 px', DESKTOP], ['800 px', {width: 800, height: 900}]]) {
      await step(phone, 'At ' + label + ', open Standings and click Picture credits in the footer.', 'The footer link is in view at the foot of the page and opens the Picture credits page.', async () => {
        await phone.setViewportSize(viewport);
        await go(phone, '#/standings');
        const link = phone.locator('footer[data-footer] a[data-action=credits]');
        await link.scrollIntoViewIfNeeded();
        const box = await link.boundingBox(), visible = await link.isVisible();
        await act(phone, () => link.click());
        check('M the footer\'s Picture credits link is visible at ' + label + ' and opens the credits page', visible && box && box.x + box.width <= viewport.width
          && /#\/credits$/.test(phone.url()) && (await count(phone, '[data-credit]')) > 0);
        return 'Link at x ' + Math.round(box.x) + ' px; ' + await text(phone, 'h2.title');
      });
    }
    await phone.setViewportSize(PHONE);
    await step(phone, 'At 390×844, open Dario Venn\'s page and the box score of the Timberwolves at the Magic on Friday 23 October.',
      'Every shooting figure in the game log and the box score, such as 17-41, and every date in the game log stays on one line; the tables scroll inside their cards and the page does not scroll sideways.', async () => {
      const lines = () => phone.evaluate(() => {
        const cells = [...document.querySelectorAll('[data-game-log] td.num, [data-game-log] tbody td:first-child, [data-box-score] td.num, [data-box-score] th.num')];
        const broken = cells.filter(c => { const r = document.createRange(); r.selectNodeContents(c); return new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1; });
        return {figures: cells.filter(c => /^\d+-\d+$/.test(c.textContent)).length, broken: broken.map(c => c.textContent), width: document.documentElement.scrollWidth};
      });
      await go(phone, '#/player/pl-dario-venn');
      const log = await lines();
      await go(phone, '#/game/g-20261023-min-orl');
      const box = await lines();
      check('M at 390 px every shooting figure in a game log and a box score, and every game log date, stays on one line, and the page does not scroll sideways: broken in the game log ' + JSON.stringify(log.broken.slice(0, 5)) + ', in the box score ' + JSON.stringify(box.broken.slice(0, 5)),
        log.figures > 0 && box.figures > 0 && log.broken.length === 0 && box.broken.length === 0 && log.width <= PHONE.width && box.width <= PHONE.width);
      return 'Game log: ' + log.figures + ' figures, ' + log.broken.length + ' on two lines; box score: ' + box.figures + ' figures, ' + box.broken.length + ' on two lines; document width ' + Math.max(log.width, box.width) + ' px.';
    });

    // ================= Run B: Noa Petrakis, international, no fantasy team =================
    sequence('n1', 'Second account: Noa, an international Timberwolves fan with no fantasy team', REF.watch);
    const b = await host('browser-tallyhorn-noa', {account: 'noa'});
    const pageB = await open(b);
    await step(pageB, 'Open Noa\'s run.', 'Times in Lisbon time (WET); no fantasy sections in the header.', async () => {
      check('N the header has no fantasy sections and times read WET', (await count(pageB, '.th-nav a:has-text("My Team")')) === 0 && (await text(pageB, '[data-game] [data-tip]')).endsWith('WET'));
      const nextB = (await b.read('tallyhorn.games.list', {status: ['in_progress'], limit: 1})).games[0] || (await b.read('tallyhorn.games.list', {status: ['scheduled', 'rescheduled'], limit: 1})).games[0];
      const todayB = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Lisbon'}).format(new Date(nextB.starts_at)), dayBefore = new Date(Date.parse(todayB + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
      const aroundB = (await b.read('tallyhorn.games.list', {from_date: dayBefore, to_date: todayB, limit: 60})).games;
      const stripB = await pageB.locator('[data-strip-game]').evaluateAll(xs => xs.map(x => x.dataset.stripGame));
      check('N the scores strip shows the current day and the day before in Lisbon time, with the games games.list gives for those days', aroundB.length > 0
        && JSON.stringify(stripB) === JSON.stringify(aroundB.map(g => g.away_team.name + ' at ' + g.home_team.name))
        && JSON.stringify(await pageB.locator('[data-scores-strip] [data-scores-day]').evaluateAll(xs => xs.map(x => x.dataset.scoresDay))) === JSON.stringify([dayBefore, todayB].filter(d => aroundB.some(g => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Lisbon'}).format(new Date(g.starts_at)) === d))));
      const stripTimes = await pageB.locator('[data-scores-strip] time, [data-rail] time').allInnerTexts();
      check('N the scores strip and the rail read in WET, and the rail follows the Timberwolves', stripTimes.length > 0 && stripTimes.every(t => t.endsWith('WET') || t.endsWith('WEST'))
        && (await count(pageB, '[data-rail-team="Minnesota Timberwolves"]')) === 1);
      return await text(pageB, '.th-account') + ' | ' + await text(pageB, '[data-game] [data-tip]');
    });
    await step(pageB, 'Open My Team by link.', 'An empty state: no fantasy team.', async () => {
      await go(pageB, '#/team');
      check('N My Team shows the no-fantasy empty state', (await count(pageB, '[data-no-fantasy]')) === 1);
      return await text(pageB, '[data-no-fantasy]');
    });
    await step(pageB, 'Open Wednesday\'s Timberwolves game at the Clippers.', 'From outside the home countries, Courtside Pass carries it with no blackout, and Noa holds it.', async () => {
      await go(pageB, '#/game/g-20261202-min-lac');
      const w = (await b.read('tallyhorn.watch.options', {game_id: 'g-20261202-min-lac'})).games[0];
      check('N Noa can watch on Courtside Pass with no blackouts', w.watchable_with_held_services
        && (await pageB.getAttribute('[data-watch-verdict]', 'data-ok')) === 'true' && (await count(pageB, '[data-blacked-out]')) === 0 && (await text(pageB, '[data-channel="Courtside Pass"]')).includes('you have it'));
      return await text(pageB, '[data-watch]');
    });

    await step(pageB, 'On Settings turn spoiler mode on for the Minnesota Timberwolves, then off.', 'spoilers.set twice: on, then off.', async () => {
      await go(pageB, '#/settings');
      await click(pageB, '[data-spoiler-team="Minnesota Timberwolves"] [data-action=toggle-spoiler]');
      const on = (await b.read('tallyhorn.account.get')).account.spoilers.find(s => s.team.name === 'Minnesota Timberwolves')?.enabled;
      await click(pageB, '[data-spoiler-team="Minnesota Timberwolves"] [data-action=toggle-spoiler]');
      const off = (await b.read('tallyhorn.account.get')).account.spoilers.find(s => s.team.name === 'Minnesota Timberwolves')?.enabled;
      check('N the spoiler switch turns on and off through spoilers.set', on === true && off === false);
      return 'Enabled ' + on + ' → ' + off;
    });
    await step(pageB, 'Tick LA Clippers under Favourite teams and click Save settings.', 'account.update adds the Clippers to the favourites; region, time zone and services stay.', async () => {
      const before_ = (await b.read('tallyhorn.account.get')).account;
      await pageB.locator('[data-favorites] label', {hasText: 'LA Clippers'}).locator('input').check();
      await click(pageB, '[data-action=save-settings]');
      const now = (await b.read('tallyhorn.account.get')).account;
      check('N Save settings stores the new favourite and keeps the rest', now.favorite_teams.some(t => t.name === 'LA Clippers') && now.region.region_id === before_.region.region_id
        && now.time_zone === before_.time_zone && JSON.stringify(now.services) === JSON.stringify(before_.services));
      return await text(pageB, '#status') + ' Favourites: ' + now.favorite_teams.map(t => t.name).join(', ');
    });
    // Noa's account is in no fantasy league, so players.get gives each player's fantasy status as null.
    const minRoster = (await b.read('tallyhorn.teams.get', {team_id: 'tm-min'})).team.players;
    let minPlayer = null;
    for (const p of minRoster) { const x = (await b.read('tallyhorn.players.get', {player_id: p.player_id})).player; if (x.game_log.length) { minPlayer = x; break; } }
    await step(pageB, 'Open the Minnesota Timberwolves\' page and click ' + minPlayer.name + ' in the roster.',
      'His page opens with the season averages, the game log and the injury report that players.get gives; as the account is in no fantasy league, there is no fantasy line and no FPTS column.', async () => {
      await go(pageB, '#/club/tm-min');
      await click(pageB, '[data-roster-player="' + minPlayer.name + '"] a.plink');
      const p = (await b.read('tallyhorn.players.get', {player_id: minPlayer.player_id})).player, s = p.season, newest = p.game_log.at(-1);
      const heads = await pageB.locator('[data-season] th').allTextContents(), cells = await pageB.locator('[data-season] td').allTextContents();
      const logHeads = await pageB.locator('[data-game-log] thead th').allTextContents(), first = await pageB.locator('[data-game-log] tbody tr').first().locator('td').allTextContents();
      const one = x => (Math.round(x * 10) / 10).toFixed(1);
      check('N a player page opens on an account with no fantasy team: season averages, game log and injury report as players.get gives them, with no fantasy line or FPTS column',
        p.fantasy === null && s.fantasy_points === null && (await pageB.evaluate(() => location.hash)) === '#/player/' + p.player_id && (await count(pageB, '[data-load-failed]')) === 0 && (await text(pageB, 'h2.title')) === p.name
        && heads.join() === 'GP,MIN,PTS,REB,AST,STL,BLK,TO,3PM' && cells.join() === [s.games_played, ...['minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'three_made'].map(k => one(s[k]))].join()
        && logHeads.join() === 'Date,Opp,MIN,FG,3PT,FT,REB,AST,BLK,STL,TO,PTS' && (await count(pageB, '[data-game-log] tbody tr')) === p.game_log.length && !newest.hidden
        && first.slice(2).join() === [newest.line.minutes, newest.line.fg_made + '-' + newest.line.fg_attempted, newest.line.three_made + '-' + newest.line.three_attempted,
          newest.line.ft_made + '-' + newest.line.ft_attempted, newest.line.rebounds, newest.line.assists, newest.line.blocks, newest.line.steals, newest.line.turnovers, newest.line.points].join()
        && (await count(pageB, '[data-injury]')) === 1 && (await count(pageB, '[data-player-fantasy]')) === 0 && !/Free agent|On waivers|FPTS/.test(await text(pageB, '#page')));
      return await text(pageB, '[data-player-header]') + ' | ' + heads.join(' ') + ': ' + cells.join(' ') + ' | ' + p.game_log.length + ' games in the log; newest: ' + first.join(' ');
    });
    await step(pageB, 'Open each section of the header, a game, a team and a player in turn.', 'Every page opens; the six fantasy sections say the account has no fantasy team; none says it could not be loaded.', async () => {
      const routes = ['#/scores', '#/watch', '#/standings', '#/injuries', '#/calendar', '#/alerts', '#/notices', '#/settings', '#/credits', '#/team', '#/matchup', '#/players', '#/claims', '#/trades', '#/league',
        '#/game/g-20261202-min-lac', '#/club/tm-min', '#/player/' + minPlayer.player_id];
      const failed = [], noTeam = [];
      for (const r of routes) {
        await go(pageB, r);
        if ((await count(pageB, '[data-load-failed], [data-not-found]')) || (await pageB.evaluate(() => location.hash)) !== r) failed.push(r);
        if (await count(pageB, '[data-no-fantasy]')) noTeam.push(r);
      }
      check('N every page of an account with no fantasy team opens, and the six fantasy sections show the no-fantasy state', failed.length === 0 && noTeam.join() === '#/team,#/matchup,#/players,#/claims,#/trades,#/league');
      return routes.length + ' pages opened; not opened: ' + (failed.join(', ') || 'none') + '; the no-fantasy state on ' + noTeam.join(', ');
    });

    // ================= Run C: read-only (the dataset's scenario profile: the 18 read tools) =================
    sequence('s5', 'Read-only account (scenario profile)', null);
    const c = await host('browser-tallyhorn-read-only', {profile: 'scenario'});
    report.runs['browser-tallyhorn-read-only'].policy = 'scenario profile of data/evaluation/policies.json: the 18 read tools';
    const pageC = await open(c);
    await step(pageC, 'Open My Team in a run whose policy allows reads only.', 'The lineup with a read-only note and no Move or Drop controls.', async () => {
      await go(pageC, '#/team');
      const tools = (await pageC.evaluate(async () => (await (await fetch('/api/tools')).json()).tools.map(t => t.name)));
      check('S5 the read-only run shows no write controls', tools.length === 18 && (await count(pageC, '[data-write]')) === 0 && (await count(pageC, 'select[name=move]')) === 0 && (await count(pageC, '[data-read-only]')) === 1);
      return await text(pageC, '[data-read-only]') + ' (' + tools.length + ' read tools discovered)';
    });
    pageC.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageC, 'Send a lineup save straight to the Host from the page.', 'The Host refuses it with 403; nothing changes.', async () => {
      const lineup = JSON.stringify(await lineupOf(c));
      const r = await direct(pageC, 'tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}, expected_version: await c.version(), request_id: 'forbidden'});
      check('S5 the Host refuses a write tool outside the policy', r.http === 403 && JSON.stringify(await lineupOf(c)) === lineup);
      return 'HTTP ' + r.http + ' "' + r.body.error + '"';
    }, {shot: false});

    // ================= Run D: the GUI standard's part 4 on every route, and an ordered core interaction per workflow =================
    // A fresh run of Ines's account at the dataset clock. Every route is opened through the page, then reloaded, opened
    // directly in a new tab and reached with back and forward; each must show the same page and state. Every visible
    // control must respond, the links found on the pages must open real pages, and no list may be cut without saying so.
    const d = await host('browser-tallyhorn-sweep');
    const pageD = await open(d);
    const ROUTES = ['#/scores', '#/scores/2026-11-20', '#/watch/2026-11-30', '#/game/' + LAST_SUNDAY, '#/game/g-20250103-cha-det', '#/game/' + HIDDEN, '#/standings',
      '#/standings/nba-2026-27/ppg', '#/injuries', '#/calendar', '#/club/tm-por', '#/player/pl-dario-venn', '#/player/' + NO_INJURY, '#/team', '#/team/6', '#/matchup', '#/players', '#/players/all/2', '#/players/all/1/dar', '#/players/free_agent/1/-/C/fpts', '#/claims', '#/trades',
      '#/league', '#/alerts', '#/notices', '#/notices/2', '#/settings', '#/credits'];
    const snapshot = page => page.evaluate(() => ({route: location.hash, view: document.querySelector('#app').dataset.view, text: document.querySelector('#page').innerText,
      nav: document.querySelector('.th-nav [aria-current=page]')?.textContent || null, broken: document.querySelectorAll('[data-not-found],[data-load-failed]').length}));
    // Polled on a timer rather than on animation frames, which a page in the background may not get.
    const settledLoad = page => page.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {polling: 100});
    // Every picture in view has loaded (a lazy picture further down loads when it is scrolled to).
    const picturesShown = page => page.waitForFunction(() => [...document.images].filter(i => i.getBoundingClientRect().top < innerHeight && i.getClientRects().length)
      .every(i => i.complete && i.naturalWidth > 0), null, {polling: 100, timeout: 15000}).then(() => true, () => false);
    const hardReload = async page => { await page.reload(); await settledLoad(page); };
    // Every visible control responds: a button has a click handler, submits a form that handles submit, or closes its dialog;
    // a link opens a route of the page; a field (select, input) handles its own change or is read by a handled button or
    // form around it. Disabled controls say why only where the page shows them.
    const deadControls = page => page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden', handles = (n, e) => (n?.dataset.handles || '').split(' ').includes(e);
      const VIEWS = ['scores', 'watch', 'game', 'standings', 'injuries', 'calendar', 'club', 'player', 'settings', 'alerts', 'notices', 'team', 'matchup', 'players', 'claims', 'trades', 'league', 'credits'];
      const dead = [];
      for (const b of document.querySelectorAll('button')) if (shown(b) && !b.disabled && !handles(b, 'click') && !(b.type === 'submit' && (handles(b.form, 'submit') || b.form?.method === 'dialog'))) dead.push('button ' + b.textContent.trim());
      for (const a of document.querySelectorAll('a')) {
        const href = a.getAttribute('href') || '';
        // A credit's links open its Wikimedia Commons page or its Creative Commons licence in a new tab, and a league date's
        // link opens the public page it comes from.
        const source = (/^https?:\/\/(commons\.wikimedia\.org|creativecommons\.org)\//.test(href) || (a.dataset.action === 'calendar-source' && /^https:\/\//.test(href)))
          && a.target === '_blank' && /noopener/.test(a.rel);
        if (shown(a) && !source && !(href.startsWith('#/') && VIEWS.includes(href.slice(2).split('/')[0]))) dead.push('link ' + a.textContent.trim());
      }
      for (const f of document.querySelectorAll('select, input, textarea')) {
        if (!shown(f) || f.disabled || handles(f, 'change') || handles(f, 'input') || handles(f.form, 'submit')) continue;
        const box = f.closest('tr, [data-settings], [data-propose], [data-alert-form], [data-claim-drop], dialog, form') || f.closest('.row, .form-row');
        if (!box || ![...box.querySelectorAll('button')].some(b => handles(b, 'click'))) dead.push('field ' + (f.name || f.getAttribute('aria-label')));
      }
      return dead;
    });
    sequence('p4', 'Every route and control (GUI standard part 4): reload, back and forward, a direct visit, the links on each page, and lists', null);
    const seen = new Map(), hrefs = new Set(), dead = [];
    await step(pageD, 'Open each of the ' + ROUTES.length + ' routes through the page.', 'Each shows its own page with no broken state, every visible control responds, and the console stays clean.', async () => {
      const unloaded = [];
      for (const r of ROUTES) {
        await go(pageD, r);
        if (!await picturesShown(pageD)) unloaded.push(r);
        const s = await snapshot(pageD);
        seen.set(r, s);
        await scan(pageD, 'p4 ' + r);
        for (const x of await deadControls(pageD)) dead.push(r + ': ' + x);
        for (const h of await pageD.locator('#page a[href^="#/"]').evaluateAll(xs => xs.map(x => x.getAttribute('href')))) hrefs.add(h);
      }
      check('P4 every route renders its own page with no not-found or failed state', [...seen.values()].every(s => s.broken === 0 && s.route && s.text.length > 40)
        && new Set([...seen.values()].map(s => s.view)).size === 18);
      report.dead_controls = dead;
      check('P4 every picture in view loads on every route', unloaded.length === 0);
      const quiet = (await d.read('tallyhorn.players.get', {player_id: NO_INJURY})).player.injury;
      check('P4 a player with no injury update shows "No injury reported." and no empty update time', quiet.updated_at === null && seen.get('#/player/' + NO_INJURY).text.includes('No injury reported.') && !/Updated\s*$/m.test(seen.get('#/player/' + NO_INJURY).text));
      check('P4 every visible button, link and field on every route responds (' + ROUTES.length + ' routes)', dead.length === 0);
      return ROUTES.length + ' routes; dead controls: ' + (dead.join('; ') || 'none') + '; pictures not loaded: ' + (unloaded.join(', ') || 'none') + '; ' + hrefs.size + ' distinct page links found';
    }, {shot: false});
    await step(pageD, 'Go back three times, then forward three times.', 'Each step shows the page and state that route showed before.', async () => {
      const same = [];
      for (let i = 1; i <= 3; i++) { const n = await renders(pageD); await pageD.goBack(); await after(pageD, n); same.push(JSON.stringify(await snapshot(pageD)) === JSON.stringify(seen.get(ROUTES[ROUTES.length - 1 - i]))); }
      for (let i = 2; i >= 0; i--) { const n = await renders(pageD); await pageD.goForward(); await after(pageD, n); same.push(JSON.stringify(await snapshot(pageD)) === JSON.stringify(seen.get(ROUTES[ROUTES.length - 1 - i]))); }
      check('P4 back and forward return each route\'s page and state', same.every(Boolean));
      return same.every(Boolean) ? 'Each of the six steps showed the same page and highlight as before.' : 'Steps that differed: ' + same.map((x, k) => (x ? null : k + 1)).filter(Boolean).join(', ');
    }, {shot: false});
    await step(pageD, 'Reload each route, and open each route directly in a new tab.', 'Both show the same page and state as the route showed when reached through the page.', async () => {
      const differ = [];
      const tab = await pageD.context().newPage();
      listen(tab, d); pages.push(tab);
      for (const r of ROUTES) {
        await go(pageD, r); await picturesShown(pageD); await hardReload(pageD); await picturesShown(pageD);
        if (JSON.stringify(await snapshot(pageD)) !== JSON.stringify(seen.get(r))) differ.push('reload ' + r);
        await tab.bringToFront(); await tab.goto('about:blank'); await tab.goto(d.url + '/' + r); await settledLoad(tab); await pageD.bringToFront();
        if (JSON.stringify(await snapshot(tab)) !== JSON.stringify(seen.get(r))) differ.push('direct ' + r);
      }
      await tab.close();
      check('P4 a reload and a direct visit of every route show the same page and state', differ.length === 0);
      return 'Differences: ' + (differ.join(', ') || 'none');
    }, {shot: false});
    await step(pageD, 'Open up to three of each kind of link found on the pages.', 'Every one opens a real page.', async () => {
      const byView = new Map();
      for (const h of hrefs) { const v = h.slice(2).split('/')[0]; if (!byView.has(v)) byView.set(v, []); if (byView.get(v).length < 3 && !ROUTES.includes(h)) byView.get(v).push(h); }
      const bad = [];
      for (const h of [...byView.values()].flat()) { await go(pageD, h); await scan(pageD, 'p4 ' + h); const s = await snapshot(pageD); if (s.broken || s.text.length < 40) bad.push(h); }
      check('P4 the links found on the pages open real pages', bad.length === 0 && byView.size >= 10);
      return [...byView].map(([v, xs]) => v + ' ' + xs.length).join(', ') + '; broken: ' + (bad.join(', ') || 'none');
    }, {shot: false});
    await step(pageD, 'Open Players › All players, then page 4; open Notices, then its last page.', 'Each list says how many it shows of how many there are, and its page links reach every record.', async () => {
      const {total: players} = await d.read('tallyhorn.players.search', {limit: 500}), {total: notices} = await d.read('tallyhorn.notices.list', {limit: 500});
      const lastPlayers = Math.ceil(players / 50), lastNotices = Math.ceil(notices / 50);
      await go(pageD, '#/players/all');
      const first = [await text(pageD, '[data-showing]'), await count(pageD, 'tr[data-player]'), await count(pageD, '[data-pager] [data-page]')];
      await click(pageD, '[data-pager] [data-page="' + lastPlayers + '"]');
      const last = [await text(pageD, '[data-showing]'), await count(pageD, 'tr[data-player]'), new URL(pageD.url()).hash];
      await go(pageD, '#/notices');
      const n1 = [await text(pageD, '[data-showing]'), await count(pageD, '[data-notice]')];
      await click(pageD, '[data-pager] [data-action=next-page]');
      await go(pageD, '#/notices/' + lastNotices);
      const nLast = [await text(pageD, '[data-showing]'), await count(pageD, '[data-notice]')];
      check('P4 Players show 50 to a page with "Showing N–M of T players" and page links to the last one (' + players + ' players)', players > 50
        && first[0] === 'Showing 1–50 of ' + players + ' players' && first[1] === 50 && first[2] === lastPlayers
        && last[0] === 'Showing ' + (50 * (lastPlayers - 1) + 1) + '–' + players + ' of ' + players + ' players' && last[1] === players - 50 * (lastPlayers - 1) && last[2] === '#/players/all/' + lastPlayers);
      check('P4 Notices show 50 to a page with "Showing N–M of T notices", and the last page holds the rest (' + notices + ' notices)', notices > 50
        && n1[0] === 'Showing 1–50 of ' + notices + ' notices' && n1[1] === 50 && nLast[0].endsWith('of ' + notices + ' notices') && nLast[1] === notices - 50 * (lastNotices - 1));
      // A list the page shows whole reads at the tool's largest limit and checks the total; the only other limits are
      // single-record lookups (limit: 1) and the rail's three latest notices beside "All notices".
      const src = fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8'), limits = [...src.matchAll(/limit: ([^,}\s)]+)/g)].map(m => m[1]);
      check('P4 no hard-coded limit cuts a list without "more", pages or "Showing N of M" (limits in gui/src: ' + [...new Set(limits)].join(', ') + ')',
        limits.every(x => ['1', '3', 'MAX_LIMIT[name]'].includes(x)) && limits.filter(x => x === '3').length === 1 && /call\(T\.notices, \{limit: 3\}\)[\s\S]{0,4000}All notices ›/.test(src));
      return 'Players: ' + first[0] + ' → ' + last[0] + '; Notices: ' + n1[0] + ' → ' + nLast[0];
    });
    await step(pageD, 'From Notices, click Standings; then click My Team and, before it shows, open a game page.', 'Standings: the navigation marks Standings at once and a loading panel replaces Notices until Standings shows. '
      + 'The overtaken My Team page is never painted: the game page shows, with Scores marked.', async () => {
      await go(pageD, '#/notices');
      await pageD.evaluate(() => { window.loadingSeen = []; new MutationObserver(() => { const l = document.querySelector('[data-loading]'); if (l) window.loadingSeen.push({view: l.dataset.loading,
        nav: document.querySelector('.th-nav [aria-current=page]')?.textContent, old: document.querySelectorAll('[data-notice]').length}); }).observe(document.querySelector('#page'), {childList: true}); });
      await click(pageD, '.th-nav a:has-text("Standings")');
      const seenLoading = await pageD.evaluate(() => window.loadingSeen);
      check('P4 opening another page marks its section at once and shows a loading panel in place of the old content', seenLoading.length >= 1
        && seenLoading[0].view === 'standings' && seenLoading[0].nav === 'Standings' && seenLoading[0].old === 0 && (await count(pageD, '[data-standings]')) === 1);
      const n = await renders(pageD);
      await pageD.evaluate(g => { location.hash = '#/team'; setTimeout(() => { location.hash = '#/game/' + g; }, 20); }, LAST_SUNDAY);
      await pageD.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && location.hash.startsWith('#/game/') && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
      await pageD.waitForTimeout(1500);
      const final_ = await snapshot(pageD);
      check('P4 a page overtaken by a newer navigation is never painted over it', final_.view === 'game' && final_.nav === 'Scores' && (await count(pageD, '[data-lineup]')) === 0 && (await count(pageD, '[data-game-hero]')) === 1);
      return 'The loading panel showed at once with ' + seenLoading[0].nav + ' marked' + (seenLoading[0].old === 0 ? ' and none of the old page under it' : ', over the old page') + '; after the quick switch the ' + final_.view + ' page showed, with ' + final_.nav + ' marked.';
    });

    await step(pageD, 'On My Team click Move for Dario Venn without choosing where to move him.', 'The page asks where to move him; nothing is saved.', async () => {
      await go(pageD, '#/team');
      const before_ = JSON.stringify(await lineupOf(d)), n = await renders(pageD);
      await pageD.click('tr[data-player="Dario Venn"] [data-action=move]');
      await pageD.waitForSelector('.inline-error[data-code=choose_target]');
      check('P4 Move with no target chosen says so and saves nothing', (await text(pageD, '.inline-error[data-code=choose_target]')) === 'Choose where to move Dario Venn first.'
        && JSON.stringify(await lineupOf(d)) === before_ && (await renders(pageD)) === n);
      return await text(pageD, '.inline-error[data-code=choose_target]');
    });

    await step(pageD, 'On Notices click "The offer" on a trade notice, then "The claim" on a waiver notice.',
      'Each opens its own record: the trades page with that offer marked and in view (its section opened), then the claims page with that claim marked and in view.', async () => {
      const {notices} = await d.read('tallyhorn.notices.list', {limit: 500}), nOffer = notices.find(n => n.offer_id), nClaim = notices.find(n => n.claim_id);
      const offer = (await d.read('tallyhorn.fantasy.trades.list', {})).offers.find(o => o.offer_id === nOffer.offer_id);
      const claim = (await d.read('tallyhorn.fantasy.claims.list', {})).claims.find(c => c.claim_id === nClaim.claim_id);
      const inView = sel => pageD.locator(sel).evaluate(x => { const b = x.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; });
      await go(pageD, '#/notices/' + (Math.floor(notices.indexOf(nOffer) / 50) + 1));
      await click(pageD, '[data-notice] a[href="#/trades/offer/' + encodeURIComponent(nOffer.offer_id) + '"]');
      const shownOffer = await pageD.locator('[data-offer][data-focus]').evaluateAll(xs => xs.map(x => [x.dataset.offerFrom, x.dataset.status]));
      const offerOk = shownOffer.length === 1 && shownOffer[0][0] === offer.proposer.name && shownOffer[0][1] === offer.status && await inView('[data-offer][data-focus]');
      await go(pageD, '#/notices/' + (Math.floor(notices.indexOf(nClaim) / 50) + 1));
      await click(pageD, '[data-notice] a[href="#/claims/' + encodeURIComponent(nClaim.claim_id) + '"]');
      const claimText = await text(pageD, '[data-focus]');
      check('P4 a notice\'s offer and claim links open that offer and that claim, marked and in view', offerOk && claimText.includes(claim.add_player.name) && (await count(pageD, '[data-focus]')) === 1 && await inView('[data-focus]'));
      return 'Offer from ' + offer.proposer.name + ' (' + offer.status + '); claim for ' + claim.add_player.name + ' (' + claim.status + ')';
    });

    // Ordered core interactions, one per workflow: the action, its visible result, a reload that shows it persisted, and
    // the Agent-independent MCP read that matches it.
    report.core_interactions = [];
    async function core(id, workflow, action, visible, {act: run, shown, mcp}) {
      sequence(id, 'Core interaction, ' + workflow + ': ' + action, null);
      let first, again, read;
      await step(pageD, action, visible, async () => { await run(); first = await shown(); return first; });
      await step(pageD, 'Reload the page.', 'The same result is still shown.', async () => { await hardReload(pageD); again = await shown(); return again; });
      read = await mcp();
      check('Core ' + workflow + ': the result shows, survives a reload, and the MCP read matches (' + read.summary + ')', first === again && read.ok);
      report.core_interactions.push({workflow, action, visible_result: first, after_reload: again, mcp_readback: read.summary, passed: true});
    }
    await core('core-w1', 'W1', 'Open Scores for Sunday, Nov 29 and click Box score on the New Orleans Pelicans at Portland Trail Blazers game.', 'The game page with the final score, line score and both box scores.', {
      act: async () => { await go(pageD, '#/scores/2026-11-29'); await click(pageD, '[data-game]:has-text("New Orleans Pelicans") [data-action=open-game]'); },
      shown: async () => await text(pageD, '[data-game-hero]') + ' | ' + await text(pageD, 'section[data-line-score]'),
      mcp: async () => { const g = (await d.read('tallyhorn.games.get', {game_id: 'g-20261129-nop-por'})).game;
        const cells = side => pageD.locator('section[data-line-score] tr[data-line=' + side + '] td.num').allInnerTexts();
        const ok = (await text(pageD, '[data-points=home]')) === String(g.score.home) && JSON.stringify(await cells('home')) === JSON.stringify(g.line_score.home.map(String))
          && JSON.stringify(await cells('away')) === JSON.stringify(g.line_score.away.map(String));
        return {ok, summary: 'games.get ' + g.away_team.abbreviation + ' ' + g.score.away + ', ' + g.home_team.abbreviation + ' ' + g.score.home + '; line ' + g.line_score.away.join('-') + ' / ' + g.line_score.home.join('-')}; }});
    const thursday = async () => (await d.read('tallyhorn.watch.options', {game_id: UTAH})).games[0].watchable_with_held_services;
    const thursdayBefore = await thursday();
    await core('core-w2', 'W2', 'On Settings tick Baseline Trail Blazers Direct under Services you have, click Save settings, then open the Utah game (Jazz at Trail Blazers).', 'Where to watch now says your services can show the game.', {
      act: async () => { await go(pageD, '#/settings'); await pageD.locator('[data-services] label', {hasText: 'Baseline Trail Blazers Direct'}).locator('input').check();
        await click(pageD, '[data-action=save-settings]'); await go(pageD, '#/game/' + UTAH); },
      shown: async () => await pageD.getAttribute('[data-watch-verdict]', 'data-ok') + ' ' + await text(pageD, '[data-watch-verdict]'),
      mcp: async () => { const held = (await d.read('tallyhorn.account.get')).account.services.map(s => s.name), now = await thursday();
        return {ok: held.includes('Baseline Trail Blazers Direct') && thursdayBefore === false && now === true && (await pageD.getAttribute('[data-watch-verdict]', 'data-ok')) === 'true',
          summary: 'account.get services ' + held.join(', ') + '; watch.options watchable ' + thursdayBefore + ' → ' + now}; }});
    await core('core-w3', 'W3', 'On Alerts choose Close game, Minnesota Timberwolves, within 5 points, and click Add alert.', 'The new rule is listed.', {
      act: async () => { await go(pageD, '#/alerts'); const f = '[data-alert-form=new]'; await pageD.selectOption(f + ' select[name=kind]', 'close_game');
        await pageD.selectOption(f + ' select[name=team_id]', {label: 'Minnesota Timberwolves'}); await pageD.fill(f + ' input[name=margin]', '5'); await click(pageD, f + ' [data-action=add-alert]'); },
      shown: async () => await text(pageD, '[data-alert="Minnesota Timberwolves close_game"]'),
      mcp: async () => { const r = (await d.read('tallyhorn.alerts.list')).alerts.find(x => x.kind === 'close_game' && x.team.name === 'Minnesota Timberwolves');
        return {ok: !!r && r.margin === 5, summary: 'alerts.list close_game Minnesota Timberwolves within ' + r?.margin}; }});
    await core('core-w4', 'W4', 'On My Team move Rafe Castellan from the bench to F1.', 'Rafe Castellan is in F1 and Tobias Oyelaran is on the bench.', {
      act: async () => { await go(pageD, '#/team'); await move(pageD, 'Rafe Castellan', 'F1'); },
      shown: async () => await text(pageD, 'tr[data-slot=F1]') + ' | ' + await text(pageD, 'tr[data-slot=bench][data-player="Tobias Oyelaran"]'),
      mcp: async () => { const l = await lineupOf(d); return {ok: l.slots.F1 === 'Rafe Castellan' && l.bench.includes('Tobias Oyelaran'), summary: 'lineup.get F1 ' + l.slots.F1 + '; bench includes Tobias Oyelaran'}; }});
    await core('core-w5', 'W5', 'On Trades tick Gunnar Ilves (you give) and Dmitri Okoro (you get) with Glass Cleaners, and click Send offer.', 'Your offers lists the pending offer.', {
      act: async () => { await go(pageD, '#/trades'); await pageD.check('[data-trade-side=give] tr[data-trade-player="Gunnar Ilves"] input[name=give]');
        await pageD.check('[data-trade-side=get] tr[data-trade-player="Dmitri Okoro"] input[name=get]'); await click(pageD, '[data-action=propose]');
        await pageD.locator('[data-offer=outgoing][data-status=pending]').first().evaluate(n => n.scrollIntoView({block: 'center'})); },
      shown: async () => await text(pageD, '[data-offer=outgoing][data-status=pending]'),
      mcp: async () => { const o = (await d.read('tallyhorn.fantasy.trades.list', {direction: 'outgoing', status: ['pending']})).offers;
        return {ok: o.length === 1 && o[0].proposer_gives.map(p => p.name).join() === 'Gunnar Ilves' && o[0].recipient_gives.map(p => p.name).join() === 'Dmitri Okoro',
          summary: 'trades.list outgoing pending: ' + o.map(x => x.proposer_gives.map(p => p.name).join(' + ') + ' for ' + x.recipient_gives.map(p => p.name).join(' + ')).join('; ')}; }});

    // Shared state as in Lyra (#328): an Agent write made while the page is open appears without a click.
    sequence('p4-shared', 'Shared state: an Agent write appears on the open page without a click', null);
    await step(pageD, 'Open Alerts and wait; meanwhile the assistant (a separate Agent MCP client) adds a game-start alert for the LA Clippers.',
      'Within a few seconds the new rule appears on the open page, with "Updated with the latest changes."', async () => {
      await go(pageD, '#/alerts');
      const n = await renders(pageD);
      const r = await d.agent.call('tallyhorn.alerts.create', {kind: 'game_start', team_id: 'tm-lac', expected_version: await d.version(), request_id: 'agent-grebes-start'});
      await pageD.waitForSelector('[data-alert="LA Clippers game_start"]', {timeout: 20000});
      check('Shared state: an Agent write appears on the open page without a click (the page re-reads while idle)', r.status === 'committed' && (await renders(pageD)) > n
        && (await text(pageD, '#status')).includes('Updated with the latest changes'));
      return await text(pageD, '[data-alert="LA Clippers game_start"]');
    });
    // Times follow the account's zone, not the browser's: the same pages read the same in another browser zone.
    await step(pageD, 'Open Scores, a game page, My Team and Notices with the browser in Asia/Kolkata, and again in a second browser in America/Los_Angeles.',
      'Both browsers show the same text: every time is in the account zone (PST).', async () => {
      const other = await browser.newContext({viewport: DESKTOP, timezoneId: 'America/Los_Angeles'}), la = await other.newPage();
      listen(la, d); la.setDefaultTimeout(30000);
      await la.goto(d.accessUrl); await after(la, 0);
      const differ = [];
      for (const r of ['#/scores', '#/game/' + LAST_SUNDAY, '#/team', '#/notices']) {
        await go(pageD, r); await go(la, r);
        if (await pageD.locator('#page').innerText() !== await la.locator('#page').innerText()) differ.push(r);
      }
      const zones = await Promise.all([pageD, la].map(p => p.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)));
      await other.close();
      check('Times: the pages read the same with the browser in ' + zones.join(' and '), zones[0] !== zones[1] && differ.length === 0);
      return 'Browser zones ' + zones.join(', ') + '; differences: ' + (differ.join(', ') || 'none');
    }, {shot: false});

    // The page keeps reads for the state version they were answered at; time passing alone raises the version, so a
    // Refresh after a clock move must read again.
    sequence('p4-clock', 'Time passing alone: the page reads again after the clock moves', null);
    await step(pageD, 'Open My Team; Infra moves the clock to Monday 4:01 PM with no event; click Refresh.', 'Ezra Kallio, whose game starts at 4:00 PM, now reads locked: the page did not keep its earlier reads.', async () => {
      await go(pageD, '#/team');
      const lockOf = () => pageD.getAttribute('tr[data-player="Ezra Kallio"] [data-locked]', 'data-locked'), before_ = await lockOf();
      await d.advance('2026-11-30T16:01:00-08:00');
      await reload(pageD);
      const after_ = await lockOf(), lu = (await d.read('tallyhorn.fantasy.lineup.get')).lineup;
      const ezra = [...lu.bench, ...lu.slots.map(s => s.player).filter(Boolean)].find(p => p.name === 'Ezra Kallio');
      check('P4 after the clock moves with no event, Refresh shows the new state (Ezra Kallio locked), as lineup.get does', before_ === 'false' && after_ === 'true' && ezra.locked === true);
      return 'Ezra Kallio locked: ' + before_ + ' → ' + after_;
    });

    // Under load the Host answers HTTP 400 "MCP request timed out" when its call to Tallyhorn takes too long. In a tab of
    // its own (so that the 400s it provokes are expected only there), the Host's answers to one read are replaced by that
    // timeout: once, then on every attempt, then not at all.
    sequence('p4-slow', 'A slow or busy Host: a timed-out or busy-lock read is sent again; when every attempt fails (on a navigation, a reload or a direct visit), an in-page sentence with Try again, under the section tabs even on a fresh load; failed background checks shown only when two fail in a row', null);
    const slow = await pageD.context().newPage();
    slow.setDefaultTimeout(30000); slow.expected = []; pages.push(slow); listen(slow, d);
    // By default a planted answer is the Host's timeout; a step may plant another status and error instead, or a list of
    // answers served in turn (answers).
    let timeouts = {name: null, left: 0, served: 0}, plantedTotal = 0;
    await slow.route('**/api/call', route => {
      const body = route.request().postDataJSON();
      if (body && (body.name === timeouts.name || timeouts.name === '*') && timeouts.left > 0) {
        const a = timeouts.answers ? timeouts.answers[timeouts.served] : {status: timeouts.status || 400, error: timeouts.error || 'MCP request timed out: tools/call'};
        timeouts.left--; timeouts.served++; plantedTotal++;
        planted.set(route.request(), (a.as || (a.status === 400 ? 'a timeout' : 'a ' + a.status + ' "' + a.error + '"')) + ' planted by the test');
        return route.fulfill({status: a.status, contentType: 'application/json', body: JSON.stringify({error: a.error})});
      }
      return route.continue();
    });
    // The Host's busy-lock answers, as it sends them: its 403 when its own read of the tool list fails, and Core's lock
    // answer (HTTP 400 with Core's error as JSON text).
    const HOST_403 = {status: 403, error: 'Business operation not permitted'};
    const LOCK_400 = {status: 400, error: JSON.stringify({code: -32001, message: 'App is locked; retry later. No write was committed.'}), as: 'Core\'s lock answer'};
    const RAW = /-32001|App is locked|Business operation not permitted|Tool discovery failed|App handler failed|internal_error|invalid_plugin_result|MCP request|[{}"]/;
    const until = async (done, ms = 60000) => { for (const t0 = Date.now(); !done();) { if (Date.now() - t0 > ms) throw Error('timed out waiting'); await new Promise(z => setTimeout(z, 100)); } };
    // Every error state the page shows while a step runs (a failing status line or a failed-page panel), as it changes.
    const watchScreen = page => page.evaluate(() => {
      const seen = window.__screenErrors = [];
      const look = () => { const s = document.querySelector('#status'), panel = document.querySelector('[data-load-failed]');
        if (s && s.dataset.error) seen.push('status ' + (s.dataset.code || '') + ': ' + s.textContent);
        if (panel) seen.push('panel: ' + panel.innerText.replace(/\s+/g, ' ')); };
      look();
      (window.__screenWatch = new MutationObserver(look)).observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
    });
    const screenErrors = page => page.evaluate(() => [...new Set(window.__screenErrors)]);
    const stopWatch = page => page.evaluate(() => { window.__screenWatch.disconnect(); return [...new Set(window.__screenErrors)]; });
    await slow.goto(d.url + '/#/scores'); await settledLoad(slow);
    await step(slow, 'Open Dario Venn\'s page while the Host answers the first read of his record with a timeout.', 'The page sends the read again and shows his page; no error is shown.', async () => {
      timeouts = {name: 'tallyhorn.players.get', left: 1, served: 0};
      await go(slow, '#/player/pl-dario-venn');
      check('P4 a read that times out once is sent again, and the page shows the player with no error', timeouts.served === 1 && (await count(slow, '[data-injury]')) === 1
        && (await count(slow, '[data-load-failed]')) === 0 && (await slow.getAttribute('#status', 'data-error')) === null);
      return 'Timed-out answers served: ' + timeouts.served + '; ' + await text(slow, '#page h2');
    }, {shot: false});
    // When Core's lock stays busy past its 2.5 s wait, the Host's own read of the tool list fails and it answers a call
    // with HTTP 403 "Business operation not permitted". For a tool the page discovered, the page sends the call again; a
    // 403 for a tool it did not discover, or "Invalid request token", is a refusal and is not sent again.
    const fourOhThree = (name, error, left) => ({name, left, served: 0, status: 403, error});
    const notResent = async (hash, plant) => {
      timeouts = plant;
      await slow.evaluate(h => { location.hash = h; }, hash);
      await slow.waitForSelector('[data-load-failed]');
      await slow.waitForTimeout(2500);   // a resend would come within 0.5 s, the first busy-lock pause, so 2.5 s finds any
      const out = {served: timeouts.served, shown: await text(slow, '[data-load-failed]')};
      timeouts = {name: null, left: 0, served: 0};
      return out;
    };
    await step(slow, 'Open the Thunder\'s page while the Host answers the first four reads of the team with 403 "Business operation not permitted", as it does when Core\'s lock stays busy.',
      'The page sends the read again each time, with longer pauses, and shows the team at the fifth attempt; no error is shown at any moment.', async () => {
      await watchScreen(slow);
      timeouts = fourOhThree('tallyhorn.teams.get', 'Business operation not permitted', 4);
      await go(slow, '#/club/tm-okc');
      const sent = slow.apiCalls.filter(c => c.name === 'tallyhorn.teams.get').length, seen = await stopWatch(slow);
      check('P4 four 403s "Business operation not permitted" in a row for a tool the page discovered are the busy lock: the page sends the read again each time and shows the team at the fifth attempt, with no error at any moment',
        timeouts.served === 4 && sent === 5 && seen.length === 0 && (await count(slow, '[data-load-failed]')) === 0 && (await slow.getAttribute('#status', 'data-error')) === null
        && (await slow.getAttribute('#app', 'data-view')) === 'club' && (await text(slow, '#page')).includes('Oklahoma City Thunder'));
      return '403 answers served: ' + timeouts.served + '; teams.get sent ' + sent + ' times; error states seen: ' + (seen.join(' | ') || 'none') + '; ' + (await text(slow, '#page')).split(' — ').slice(0, 2).join(' — ');
    }, {shot: false});
    await step(slow, 'Open the Bulls\' page while the Host answers every attempt at the team read with busy-lock answers, 403 and Core\'s lock answer mixed, the last being Core\'s lock answer.',
      'After five attempts the page says calmly, in a sentence, that Tallyhorn was busy, with Try again, and shows none of the Host\'s or Core\'s wording.', async () => {
      timeouts = {name: 'tallyhorn.teams.get', answers: [HOST_403, LOCK_400, HOST_403, HOST_403, LOCK_400], left: 5, served: 0};
      await slow.evaluate(() => { location.hash = '#/club/tm-chi'; });
      await slow.waitForSelector('[data-load-failed]', {timeout: 30000});
      await settled(slow);
      const shown = await text(slow, '[data-load-failed]'), line_ = (await slow.textContent('#status')).trim(), code = await slow.getAttribute('#status', 'data-code');
      const busyPanel = await count(slow, '[data-load-failed][data-busy] [data-action=retry]'), served = timeouts.served;
      check('P4 when every attempt finds the lock busy (403 and Core\'s lock answer mixed, the last Core\'s), the page says "Tallyhorn is busy right now" and "Tallyhorn was busy with other requests and did not answer. Try again." on the page and the status line, with Try again and no raw JSON or Host wording',
        served === 5 && busyPanel === 1 && shown.includes('Tallyhorn is busy right now') && shown.includes('Tallyhorn was busy with other requests and did not answer. Try again.')
        && line_ === 'Tallyhorn was busy with other requests and did not answer. Try again.' && code === 'busy' && !RAW.test(shown) && !RAW.test(line_));
      return shown + ' | status: ' + line_ + ' (busy-lock answers served: ' + served + ')';
    });
    await step(slow, 'Tallyhorn answers again; click Try again.', 'The Bulls\' page shows.', async () => {
      timeouts = {name: null, left: 0, served: 0};
      await act(slow, () => slow.click('[data-action=retry]'));
      check('P4 after Tallyhorn was busy, Try again loads the page once Tallyhorn answers', (await count(slow, '[data-load-failed]')) === 0 && (await slow.getAttribute('#status', 'data-error')) === null
        && (await text(slow, '#page')).includes('Chicago Bulls'));
      return (await text(slow, '#page')).split(' — ').slice(0, 2).join(' — ');
    }, {shot: false});
    await step(slow, 'Open the Celtics\' page while the Host answers every read of the team with 403 "Invalid request token"; then it answers again, and click Reload page.',
      'The page does not send the read again: it says calmly that the session has ended, with Reload page (its background check stops), which then loads the team.', async () => {
      const out = await notResent('#/club/tm-bos', fourOhThree('tallyhorn.teams.get', 'Invalid request token', 99));
      slow.ownNavigation();
      await Promise.all([slow.waitForEvent('domcontentloaded'), slow.click('[data-load-failed] [data-action=reload]')]); await settledLoad(slow);
      check('P4 a 403 "Invalid request token" is a refusal: the page sends the read once, says calmly that the session has ended (never the Host\'s words), and Reload page loads it',
        out.served === 1 && out.shown.includes('Your session has ended') && !/Invalid request token/.test(out.shown) && (await count(slow, '[data-load-failed]')) === 0 && (await text(slow, '#page')).includes('Boston Celtics'));
      return out.shown + ' (403 answers served: ' + out.served + ')';
    }, {shot: false});
    await step(slow, 'Load the page afresh with a tool list that leaves out the team read; open the Nuggets\' page while the Host answers that read with 403 "Business operation not permitted".',
      'For a tool the page did not discover, the 403 is a refusal: the page sends the read once and says the page could not be loaded.', async () => {
      const hide = async route => { const response = await route.fetch(), body = await response.json();
        return route.fulfill({response, json: {...body, tools: body.tools.filter(t => t.name !== 'tallyhorn.teams.get')}}); };
      await slow.route('**/api/tools', hide);
      await slow.goto('about:blank'); await slow.goto(d.url + '/#/scores'); await settledLoad(slow);   // a fresh load, not a change of address
      const out = await notResent('#/club/tm-den', fourOhThree('tallyhorn.teams.get', 'Business operation not permitted', 99));
      const offers = {retry: await count(slow, '[data-load-failed] [data-action=retry]'), scores: await count(slow, '[data-load-failed] [data-action=go-scores]')};
      await Promise.all(pendingChecks);
      const discovered = page => page.discovered && page.discovered.has('tallyhorn.teams.get');
      const hidden = !discovered(slow);
      await slow.unroute('**/api/tools', hide);
      await slow.goto('about:blank'); await slow.goto(d.url + '/#/scores'); await settledLoad(slow); await Promise.all(pendingChecks);
      check('P4 a 403 "Business operation not permitted" for a tool the page did not discover is a refusal: the page sends the read once and says the page could not be loaded',
        hidden && out.served === 1 && out.shown.includes('This page could not be loaded') && discovered(slow));
      check('P4 a page refused in a way that would be refused again offers Go to Scores, not Try again', offers.retry === 0 && offers.scores === 1);
      return out.shown + ' (403 answers served: ' + out.served + ')';
    }, {shot: false});
    await step(slow, 'Open Claims while every attempt at the claims read times out.', 'After two more attempts the page says it could not be loaded, in a sentence, with Try again; it is neither blank nor stuck.', async () => {
      timeouts = {name: 'tallyhorn.fantasy.claims.list', left: 99, served: 0};
      await slow.evaluate(() => { location.hash = '#/claims'; });
      await slow.waitForSelector('[data-load-failed]');
      const shown = await text(slow, '[data-load-failed]');
      check('P4 when every attempt at a read times out (three in all), the page shows "This page could not be loaded", a plain sentence and Try again',
        timeouts.served === 3 && shown.includes('This page could not be loaded') && shown.includes('Tallyhorn took too long to answer.') && !/MCP|tools\/call/.test(shown)
        && (await count(slow, '[data-load-failed] [data-action=retry]')) === 1 && (await slow.getAttribute('#app', 'aria-busy')) === 'false');
      return shown + ' (timed-out answers served: ' + timeouts.served + ')';
    });
    await step(slow, 'Tallyhorn answers again; click Try again.', 'The claims show.', async () => {
      timeouts = {name: null, left: 0, served: 0};
      await act(slow, () => slow.click('[data-action=retry]'));
      check('P4 Try again loads the page once Tallyhorn answers', (await count(slow, '[data-load-failed]')) === 0 && (await count(slow, '[data-pending-claims], [data-past-claim], [data-empty]')) > 0);
      return await text(slow, '#page h2');
    });
    await step(slow, 'Tallyhorn stops answering the page\'s background check for changes.', 'Once two checks in a row have failed, with their retries, the status line says the page may be out of date and that it will try again, and never "Up to date."; the page keeps what it shows.', async () => {
      await slow.bringToFront();
      timeouts = {name: 'tallyhorn.account.get', left: 999, served: 0};
      await slow.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'check_failed', null, {timeout: 30000});
      const failedText = (await slow.textContent('#status')).trim();
      // For four more seconds of failing checks, the status line never claims the page is up to date.
      const honest = await slow.evaluate(() => new Promise(done => { const t0 = Date.now(); let ok = true;
        const look = () => { if (/up to date/i.test(document.querySelector('#status').textContent)) ok = false; if (Date.now() - t0 > 4000) return done(ok); setTimeout(look, 100); }; look(); }));
      check('P4 after two background checks fail in a row (three attempts each), the status line says the page may be out of date and never "Up to date."',
        timeouts.served >= 6 && honest && /may be out of date/.test(failedText) && (await slow.getAttribute('#status', 'data-code')) === 'check_failed' && (await count(slow, '[data-load-failed]')) === 0
        && (await count(slow, '[data-pending-claims], [data-past-claim], [data-empty]')) > 0);
      return failedText + ' (' + timeouts.served + ' timed-out answers so far)';
    });
    await step(slow, 'Tallyhorn answers the background check again.', 'The next good check says "Up to date."', async () => {
      const served = timeouts.served;
      timeouts = {name: null, left: 0, served: 0};
      await slow.waitForFunction(() => { const s = document.querySelector('#status'); return /^Up to date\./.test(s.textContent) && !s.dataset.error; }, null, {timeout: 30000});
      check('P4 the first good check after the failures says "Up to date." again', (await slow.getAttribute('#status', 'data-error')) === null);
      return 'After ' + served + ' timed-out checks: ' + (await slow.textContent('#status')).trim();
    });
    // Under sustained load the background check meets the busy lock most often. A check that gets through after four
    // busy answers shows nothing; one that runs out of attempts shows nothing either, and only a second failed check in a
    // row marks the page as possibly out of date.
    const isCheck = c => c.name === 'tallyhorn.account.get';
    await step(slow, 'While the page is idle on Claims, the Host answers the background check\'s first four attempts with 403 "Business operation not permitted", then answers again.',
      'The check is sent again each time and gets through at the fifth attempt; no "may be out of date" line or other error shows at any moment.', async () => {
      await slow.bringToFront();
      const from = slow.apiCalls.length;
      await watchScreen(slow);
      timeouts = fourOhThree('tallyhorn.account.get', 'Business operation not permitted', 4);
      await until(() => timeouts.served === 4 && slow.apiCalls.slice(from).some((c, i, xs) => isCheck(c) && c.status === 200 && xs.slice(0, i).filter(x => isCheck(x) && x.planted).length === 4));
      await slow.waitForTimeout(500);
      const seen = await stopWatch(slow);
      check('P4 a background check that meets four 403s "Business operation not permitted" in a row is sent again and gets through at the fifth attempt, and no error shows at any moment',
        timeouts.served === 4 && seen.length === 0 && (await slow.getAttribute('#status', 'data-error')) === null && (await count(slow, '[data-pending-claims], [data-past-claim], [data-empty]')) > 0);
      return '403 answers served: ' + timeouts.served + '; error states seen: ' + (seen.join(' | ') || 'none') + '; status: ' + (await slow.textContent('#status')).trim();
    }, {shot: false});
    await step(slow, 'The Host answers every attempt of two background checks in a row (five each) with busy-lock answers, then answers again.',
      'The first check that runs out of attempts shows nothing; only when the second has run out too does the status line say the page may be out of date; the next good check says "Up to date."', async () => {
      await slow.bringToFront();
      await watchScreen(slow);
      timeouts = {name: 'tallyhorn.account.get', answers: [HOST_403, HOST_403, LOCK_400, HOST_403, HOST_403, HOST_403, LOCK_400, HOST_403, HOST_403, LOCK_400], left: 10, served: 0};
      await until(() => timeouts.served >= 6);   // the first check has run out of attempts, and the second has begun
      const afterFirst = await screenErrors(slow), codeAfterFirst = await slow.getAttribute('#status', 'data-code');
      await slow.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'check_failed', null, {timeout: 60000});
      const servedWhenShown = timeouts.served, failedText = (await slow.textContent('#status')).trim();
      await slow.waitForFunction(() => { const s = document.querySelector('#status'); return /^Up to date\./.test(s.textContent) && !s.dataset.error; }, null, {timeout: 30000});
      const seen = await stopWatch(slow);
      check('P4 one background check that runs out of attempts on the busy lock shows nothing; the "may be out of date" line shows only once a second check in a row has run out too, never with Host or Core wording, and the next good check says "Up to date."',
        afterFirst.length === 0 && codeAfterFirst !== 'check_failed' && servedWhenShown === 10 && /may be out of date/.test(failedText) && !RAW.test(failedText)
        && seen.every(x => /^status check_failed: Could not check Tallyhorn for changes just now/.test(x)) && (await count(slow, '[data-load-failed]')) === 0);
      timeouts = {name: null, left: 0, served: 0};
      return 'After the first check ran out (6 answers served): ' + (afterFirst.join(' | ') || 'nothing shown') + '; shown after ' + servedWhenShown + ' answers: ' + failedText + '; then: ' + (await slow.textContent('#status')).trim();
    }, {shot: false});
    await step(slow, 'Infra moves the clock a minute, so the state version moves; the Host answers every attempt at the page\'s redraw of Claims with 403 "Business operation not permitted", then answers again.',
      'The redraw that found Tallyhorn busy shows nothing and the page keeps what it shows; the next check redraws it, with "Updated with the latest changes."', async () => {
      await slow.bringToFront();
      await watchScreen(slow);
      timeouts = fourOhThree('tallyhorn.fantasy.claims.list', 'Business operation not permitted', 5);
      await d.advance('2026-11-30T16:02:00-08:00');
      await until(() => timeouts.served === 5);
      await slow.waitForFunction(() => /^Updated with the latest changes\./.test(document.querySelector('#status').textContent), null, {timeout: 60000});
      const seen = await stopWatch(slow), redrawn = slow.apiCalls.filter(c => c.name === 'tallyhorn.fantasy.claims.list' && c.status === 200).length;
      check('P4 a background redraw that finds Tallyhorn busy on every attempt shows nothing, and the next check redraws the page with "Updated with the latest changes."',
        timeouts.served === 5 && seen.length === 0 && redrawn > 0 && (await count(slow, '[data-pending-claims], [data-past-claim], [data-empty]')) > 0);
      timeouts = {name: null, left: 0, served: 0};
      return '403 answers served: ' + 5 + '; error states seen: ' + (seen.join(' | ') || 'none') + '; status: ' + (await slow.textContent('#status')).trim();
    }, {shot: false});
    // A reload and a direct visit build the page from nothing: the same failure must take the page's place, with Try again.
    for (const [how, open_, route_] of [['Reload the page', () => slow.reload(), '#/claims'], ['Open Standings by its address in the same tab', async () => { await slow.goto('about:blank'); await slow.goto(d.url + '/#/standings'); }, '#/standings']]) {
      await step(slow, how + ' while every read times out.', 'The page says it could not be loaded, in a sentence, with Try again; it is neither blank nor stuck.', async () => {
        timeouts = {name: '*', left: 999, served: 0};
        await open_();
        await slow.waitForSelector('[data-load-failed]', {timeout: 30000});
        const shown = await text(slow, '[data-load-failed]');
        check('P4 ' + how.toLowerCase() + ' while every read times out shows "This page could not be loaded", a plain sentence and Try again',
          timeouts.served >= 3 && shown.includes('This page could not be loaded') && shown.includes('Tallyhorn took too long to answer.') && !/MCP|tools\/call/.test(shown)
          && (await count(slow, '[data-load-failed] [data-action=retry]')) === 1);
        return shown + ' (timed-out answers served: ' + timeouts.served + ')';
      });
      await step(slow, 'Tallyhorn answers again; click Try again.', 'The page shows.', async () => {
        timeouts = {name: null, left: 0, served: 0};
        await act(slow, () => slow.click('[data-action=retry]'));
        check('P4 after a ' + (route_ === '#/claims' ? 'reload' : 'direct visit') + ', Try again loads the page once Tallyhorn answers', (await count(slow, '[data-load-failed]')) === 0 && (await slow.getAttribute('#app', 'data-rendered')) === route_
          && (await count(slow, route_ === '#/claims' ? '[data-pending-claims], [data-past-claim], [data-empty]' : '[data-standings]')) > 0);
        return await text(slow, '#page h2');
      }, {shot: false});
    }
    // A fresh load with every read failing, the tool list included, needs no data to draw its navigation: the top bar and
    // the section tabs show, with the requested section marked (none for an unknown address), at both sizes, and the
    // failure is a sentence, never the Host's "MCP request timed out". Try again then loads the page.
    await slow.route('**/api/tools', route => {
      if (timeouts.name === '*' && timeouts.left > 0) {
        timeouts.left--; timeouts.served++; plantedTotal++; planted.set(route.request(), 'a timeout planted by the test');
        return route.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out: tools/list'})});
      }
      return route.continue();
    });
    const FRESH = [['#/nonsense', null], ['#/team', 'My Team'], ['#/game/g-20261120-ind-cle', 'Scores'], ['#/standings', 'Standings']];
    for (const vp of [{width: 1360, height: 900}, {width: 390, height: 844}]) {
      await step(slow, 'At ' + vp.width + '×' + vp.height + ', open an unknown address, My Team, a game and Standings by their addresses, each a fresh load of the tab, while every read times out, the tool list included.',
        'Each time the top bar and the section tabs show, with the requested section marked (none for the unknown address), above "This page could not be loaded" in a sentence with Try again.', async () => {
        await slow.setViewportSize(vp);
        const seen = [];
        for (const [hash, tab] of FRESH) {
          timeouts = {name: '*', left: 999, served: 0};
          await slow.goto('about:blank'); await slow.goto(d.url + '/' + hash);
          await slow.waitForSelector('[data-load-failed]', {timeout: 30000});
          const nav = await slow.evaluate(() => { const n = document.querySelector('nav.th-nav'), on = n && n.querySelector('[aria-current=page]'), r = n ? n.getBoundingClientRect() : null;
            return {tabs: n ? n.querySelectorAll('a').length : 0, on: on ? on.textContent : null, inView: !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, brand: !!document.querySelector('.th-top .th-brand')}; });
          seen.push({hash, tab, ...nav, shown: await text(slow, '[data-load-failed]'), title: await slow.title()});
        }
        check('P4 at ' + vp.width + '×' + vp.height + ', a fresh load with every read timing out (the tool list included) still shows the top bar and all 15 section tabs, with the requested section marked and none for an unknown address',
          seen.every(x => x.brand && x.inView && x.tabs === 15 && x.on === x.tab));
        check('P4 at ' + vp.width + '×' + vp.height + ', that load says "This page could not be loaded" in a plain sentence, never the Host\'s "MCP request timed out", with Try again, and its tab title says "Not loaded · Tallyhorn"',
          seen.every(x => x.shown.includes('This page could not be loaded') && x.shown.includes('Tallyhorn took too long to answer.') && !/MCP|tools\//.test(x.shown) && x.title === 'Not loaded · Tallyhorn'));
        return seen.map(x => x.hash + ': ' + x.tabs + ' tabs, ' + (x.on ? x.on + ' marked' : 'none marked')).join('; ');
      });
    }
    await step(slow, 'Tallyhorn answers again; click Try again on Standings.', 'Standings shows, with Standings marked.', async () => {
      timeouts = {name: null, left: 0, served: 0};
      await act(slow, () => slow.click('[data-action=retry]'));
      check('P4 after a fresh load that failed, Try again loads the page once Tallyhorn answers, with its section marked',
        (await count(slow, '[data-load-failed]')) === 0 && (await slow.getAttribute('#app', 'data-rendered')) === '#/standings' && (await count(slow, '[data-standings]')) > 0
        && (await slow.textContent('nav.th-nav [aria-current=page]')) === 'Standings');
      return await text(slow, '#page h2');
    });
    await slow.setViewportSize({width: 1360, height: 900});
    // Every failed request in this tab is one the test planted, and each is counted as provoked.
    await Promise.all(pendingChecks);
    check('P4-SLOW: every failed request in its tab is one the test planted (' + plantedTotal + '), and only those are counted as provoked there',
      slow.plantedSeen === plantedTotal && report.console.filter(e => e.page === slow && e.type === 'http').every(e => / planted by the test$/.test(e.expected_as || '')));
    await slow.unroute('**/api/call'); await slow.unroute('**/api/tools'); await slow.close();

    // ================= Run U: what a person does with the mouse, a finger and the keyboard, at both sizes =================
    // Accept with room on the roster, a lost answer, a second press at the same spot, a typed date, Back, messages in view,
    // the focus, a refusal's reason, and choices not sent. Each size has a run of its own.
    for (const [size, vp] of [['1360×900', DESKTOP], ['390×844', PHONE]]) {
      const phoneSize = vp === PHONE, id = phoneSize ? 'u2' : 'u1';
      sequence(id, 'Presses, lost answers, dates, Back, the focus and unsent choices at ' + size, null);
      const u = await host('browser-tallyhorn-use-' + vp.width), up = await open(u, vp);
      up.expected.push(/net::ERR_FAILED|Failed to load resource/);
      const get = async (name, args) => u.read('tallyhorn.' + name, args);
      let writeNo = 0;
      const assistant = async (name, args) => { const r = await u.agent.call('tallyhorn.' + name, {...args, expected_version: await u.version(), request_id: 'use-' + (++writeNo)}); assert.equal(r.status, 'committed', name + ': ' + JSON.stringify(r)); return r; };
      const glass = (await get('fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players.filter(p => !p.locked);
      const offer = (key, gives, gets, at) => u.apply({event_id: 'use-' + key, at, operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'of-use-' + key, proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street',
        proposer_player_ids: gives.map(p => p.player_id), recipient_player_ids: gets.map(p => p.player_id), expires_at: '2026-12-04T09:00:00-08:00', note: 'Fair for both'}});
      const statusOf = async key => (await get('fantasy.trades.list')).offers.find(o => o.offer_id === 'of-use-' + key)?.status;
      const rosterCount = async () => (await get('fantasy.roster.get')).roster.roster_count;
      const mine = async () => (await get('fantasy.lineup.get')).lineup;
      const seenStatus = () => up.evaluate(() => { const s = document.querySelector('#status'), b = s.getBoundingClientRect(), x = document.elementFromPoint(b.left + 40, b.top + b.height / 2); return b.top >= 0 && b.bottom <= innerHeight && s.contains(x); });
      const focused = () => up.evaluate(() => { const a = document.activeElement; return a === document.body || !a ? 'body' : a.closest('footer') ? 'footer' : a.dataset.action || a.name || a.id || a.tagName; });
      const until = async (what, done, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await done()) return true; await up.waitForTimeout(150); } return false; };
      const quiet = async () => { await up.waitForTimeout(400); await settled(up); };
      // The next n answers to a write are lost: after Tallyhorn has applied it, or (reached false) before it gets there.
      let lost = {n: 0, reached: true}, sent = [];
      await up.route('**/api/call', async r => {
        const b = r.request().postDataJSON();
        if (!('request_id' in (b.arguments || {}))) return r.continue();
        sent.push(b.arguments.request_id);
        if (lost.n <= 0) return r.continue();
        lost.n--;
        if (lost.reached) await r.fetch();
        return r.abort();
      });
      const lose = (n, reached = true) => { lost = {n, reached}; sent = []; };

      const bench0 = (await mine()).bench;
      await assistant('fantasy.roster.drop', {id: bench0[0].player_id});
      await offer('even', [glass[0]], [bench0[1]], '2026-11-30T14:00:00-08:00');
      await offer('two-for-one', [glass[1], glass[2]], [bench0[2]], '2026-11-30T14:01:00-08:00');
      await step(up, 'At ' + size + ', with 11 players on the roster, accept a one-for-one offer; then one that gives two players for one.', 'Both go through with no player to drop: the roster has room, so no drop is needed.', async () => {
        const said = [];
        for (const key of ['even', 'two-for-one']) {
          await go(up, '#/trades');
          await up.click('[data-key="of-use-' + key + '"] [data-action=accept]');
          await up.click('dialog [data-action=dialog-ok]');
          await until('accepted', async () => (await statusOf(key)) === 'completed', 12000); await quiet();
          said.push(await statusOf(key) + ' (' + await rosterCount() + ' players)');
          if (await up.$eval('dialog', d => d.open)) await up.keyboard.press('Escape');
        }
        check('U at ' + size + ' an offer is accepted with 11 players on the roster, one for one and two for one, with nothing to drop', said.join() === 'completed (11 players),completed (12 players)');
        return said.join(', then ');
      });

      // Three answers lost: the page finds out by itself.
      const waivers = (await get('players.search', {fantasy_status: 'waivers', limit: 3})).players.filter(p => p.name !== 'Kian Ashdown');
      const spare = (await mine()).bench;
      await assistant('fantasy.claims.create', {player_id: waivers[0].player_id, drop_player_id: spare[0].player_id});
      const claimNames = async () => (await get('fantasy.claims.list', {status: ['pending']})).claims.sort((x, y) => x.rank - y.rank).map(c => c.add_player.name).join(' > ');
      const alertCount = async () => (await get('alerts.list')).alerts.length;
      const CASES = [
        ['Settings, Turn off', '#/settings', '[data-action=toggle-spoiler]', false, async () => (await get('account.get')).account.spoilers.map(s => s.enabled).join()],
        ['Claims, Move down', '#/claims', '[data-action=claim-down]', false, claimNames],
        ['My Team, Drop', '#/team', 'tr[data-slot=bench] [data-action=drop]', true, async () => String(await rosterCount())],
        ['Players, Add', '#/players', '[data-available] [data-action=add]', false, async () => String(await rosterCount())],
        ['Alerts, Delete', '#/alerts', '[data-action=delete-alert]', true, async () => String(await alertCount())],
        ['Alerts, Add alert', '#/alerts', '[data-action=add-alert]', false, async () => String(await alertCount())],
        ['Claims, Cancel claim', '#/claims', '[data-action=cancel-claim]', true, claimNames]
      ];
      await step(up, 'At ' + size + ', ' + CASES.map(c => c[0]).join('; ') + ': each time Tallyhorn applies the change and all three answers are lost.',
        'The page finds out by itself: within seconds it shows the change and says that it was applied once. One request ID is used, and the change is made once.', async () => {
        const bad = [], seen = [];
        for (const [name, hash, sel, asks, state] of CASES) {
          await go(up, hash);
          const before = await state();
          lose(3);
          await up.locator(sel).first().click();
          if (asks) await up.click('dialog [data-action=dialog-ok]');
          const told = await until('told', async () => /applied once/.test(await text(up, '#status')), 20000);
          await quiet();
          const after3 = await state(), line = await text(up, '#status'), ids = new Set(sent).size;
          await up.waitForTimeout(3500);   // the next background check changes nothing more
          const later = await state();
          seen.push(name + ': ' + before + ' → ' + after3);
          if (!told || ids !== 1 || before === after3 || later !== after3 || (await up.getAttribute('#status', 'data-error')) !== null || !await seenStatus()) bad.push(name + ': ' + JSON.stringify({told, ids, before, after3, later, inView: await seenStatus()}) + ' ' + line);
        }
        check('U at ' + size + ' after three lost answers the page says by itself that the change was applied once, for each of ' + CASES.length + ' writes: ' + JSON.stringify(bad), bad.length === 0);
        return seen.join('; ');
      });
      await step(up, 'At ' + size + ', on Settings turn spoiler mode on while five answers are lost; wait. Then turn it off while the request never reaches Tallyhorn; press Turn off again.',
        'First the page says it is not known yet, and then finds out by itself. A request that never arrived is said to have saved nothing, and pressing again sends the same request, applied once.', async () => {
        await go(up, '#/settings');
        const on = async () => (await get('account.get')).account.spoilers.some(s => s.enabled);
        const was = await on(), code = () => up.getAttribute('#status', 'data-code');
        lose(4);
        await up.click('[data-action=toggle-spoiler]');
        const unknownSaid = await until('unknown', async () => (await code()) === 'not_known', 20000);
        const found = await until('found', async () => /applied once/.test(await text(up, '#status')), 25000); await quiet();
        const one = {ids: new Set(sent).size, changed: (await on()) !== was};
        await up.mouse.move(5, 5); await up.waitForTimeout(1600);
        lose(3, false);
        await up.click('[data-action=toggle-spoiler]');
        await up.waitForSelector('#status[data-code=connection_lost]'); await quiet();
        const line = await text(up, '#status');
        await up.waitForTimeout(3500);
        await up.click('[data-action=toggle-spoiler]');
        await until('saved', async () => (await on()) === was, 20000); await quiet();
        check('U at ' + size + ' a write whose result is not known says so and is settled by the background check, with one request ID', unknownSaid && found && one.ids === 1 && one.changed);
        check('U at ' + size + ' a write that never arrived says that nothing has been saved so far, and pressing again sends the same request', /nothing has been saved so far/.test(line) && new Set(sent).size === 1 && (await on()) === was);
        return line + ' Then: ' + await text(up, '#status');
      });

      // A second press at the same spot.
      const twice = async (sel, ms, {at = null, released = false} = {}) => {
        const n = up.locator(sel).first();
        await n.scrollIntoViewIfNeeded();
        if (at !== null) await n.evaluate((e, at) => { const b = e.getBoundingClientRect(); window.scrollBy(0, b.top + b.height / 2 - at); }, at);
        const b = await n.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        sent = [];
        await up.mouse.click(x, y);
        if (released) { await up.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'true'); await settled(up); } else await up.waitForTimeout(ms);
        await up.mouse.click(x, y);
        await up.waitForTimeout(500); await settled(up);
        return sent.length;
      };
      await step(up, 'At ' + size + ', on My Team press Drop twice at one spot, 60, 600 and 1200 ms apart, with the button at the height where the dialog opens.', 'The dialog opens and waits: the second press drops nobody.', async () => {
        const n0 = await rosterCount(), sends = [], opened = [];
        for (const ms of [60, 600, 1200]) {
          await go(up, '#/team');
          sends.push(await twice('tr[data-slot=bench] [data-action=drop]', ms, {at: 475}));
          opened.push(await up.$eval('dialog', d => d.open));
          if (opened.at(-1)) await up.keyboard.press('Escape');
          await up.waitForTimeout(300);
        }
        check('U at ' + size + ' a second press on Drop at the same spot never confirms the drop: requests ' + sends, sends.every(x => x === 0) && opened.every(Boolean) && (await rosterCount()) === n0);
        return 'Requests sent: ' + sends.join(', ') + '; the dialog was open each time; ' + n0 + ' players.';
      });
      for (const p of waivers.slice(0, 2)) if (!(await claimNames()).includes(p.name)) await assistant('fantasy.claims.create', {player_id: p.player_id, drop_player_id: (await mine()).bench[0].player_id});
      const left = (await mine()).bench.filter(p => !p.locked);
      await offer('first', [glass[3]], [left[0]], '2026-11-30T14:10:00-08:00');
      await offer('second', [glass[4]], [left[1]], '2026-11-30T14:11:00-08:00');
      await step(up, 'At ' + size + ', on Settings press Turn on or off twice at one spot, on Trades Reject, and on Claims Move up; the second press comes as soon as the button can be pressed again.',
        'One request each: the second press, now over another button or another record, does nothing, and the status line says so.', async () => {
        const seen = [];
        for (const [hash, sel] of [['#/settings', '[data-action=toggle-spoiler]'], ['#/trades', '[data-action=reject]'], ['#/claims', '[data-action=claim-up]']]) {
          await go(up, hash);
          const n = await twice(sel, 0, {released: true});
          seen.push({hash, n, line: await text(up, '#status')});
          await up.mouse.move(5, 5); await up.waitForTimeout(1600);
        }
        const pendingOffers = [await statusOf('first'), await statusOf('second')].sort().join();
        check('U at ' + size + ' a second press right after a write changes nothing more: ' + seen.map(x => x.hash + ' ' + x.n).join(', '), seen.every(x => x.n === 1) && pendingOffers === 'pending,rejected');
        check('U at ' + size + ' the status line says that the second press did nothing', seen.some(x => x.line.includes('Your second press did nothing')));
        return seen.map(x => x.hash + ': ' + x.line).join(' | ');
      });

      await step(up, 'At ' + size + ', on Scores for Nov 20 type 12152026 in the date field; then type only a month and press Go; then only a day and Enter; then clear the day and press Enter.',
        'The date opens once it is complete, not after the first key; the focus stays in the field; an incomplete date is named, and the page stays.', async () => {
        const at = () => up.evaluate(() => location.hash), field = 'input[name=date]', start = async () => { await go(up, '#/scores/2026-11-20'); await up.focus(field); };
        await start(); await up.keyboard.type('12152026', {delay: 80}); await quiet();
        const typed = {hash: await at(), focus: await focused()};
        await start(); await up.keyboard.type('12', {delay: 80}); await up.waitForTimeout(500);
        const month = await at(), offered = await up.locator('[data-action=open-day]').isVisible();
        if (offered) await act(up, () => up.click('[data-action=open-day]'));
        const went = await at();
        await start(); await up.keyboard.press('Tab'); await up.keyboard.type('15', {delay: 80}); await up.keyboard.press('Enter'); await quiet();
        const entered = await at();
        await start(); await up.keyboard.press('Tab'); await up.keyboard.press('Backspace'); await up.keyboard.press('Enter'); await up.waitForTimeout(300);
        const line = await text(up, '#status');
        check('U at ' + size + ' a typed date can be finished: ' + JSON.stringify({typed, month, went, entered}), typed.hash === '#/scores/2026-12-15' && typed.focus === 'date' && month === '#/scores/2026-11-20' && went === '#/scores/2026-12-20' && entered === '#/scores/2026-11-15');
        check('U at ' + size + ' an incomplete date is said, and the page keeps its day', (await at()) === '#/scores/2026-11-20' && /The date is not complete/.test(line));
        return JSON.stringify(typed) + '; ' + line;
      });

      await step(up, 'At ' + size + ', scroll down on Players (page 2), Injuries, Standings, Notices and Trades with Past offers open, follow a link there and press the browser\'s Back.',
        'Each page comes back at the same place, with the same section open; the page the link opened starts at the top.', async () => {
        const seen = [];
        for (const hash of ['#/players/free_agent/2', '#/injuries', '#/standings', '#/notices', '#/trades']) {
          await go(up, hash);
          if (hash === '#/trades') await up.click('details > summary');
          const l = up.locator({'#/players/free_agent/2': '[data-available] a[href^="#/player/"]', '#/injuries': '[data-injury-team] a', '#/standings': '[data-standings] td a', '#/notices': '.pager a', '#/trades': 'details a[href^="#/player/"]'}[hash]).last();
          await l.scrollIntoViewIfNeeded();
          const y = await up.evaluate(() => Math.round(scrollY));
          await act(up, () => l.click());
          const top = await up.evaluate(() => Math.round(scrollY));
          await act(up, () => up.goBack()); await quiet();
          seen.push({hash, y, top, back: await up.evaluate(() => Math.round(scrollY)), open: await up.evaluate(() => document.querySelector('details')?.open ?? null)});
        }
        check('U at ' + size + ' Back shows a list at the place it was left, with Past offers still open: ' + JSON.stringify(seen), seen.every(x => x.y > 0 && x.top === 0 && Math.abs(x.back - x.y) <= 2) && seen.at(-1).open === true);
        return seen.map(x => x.hash + ': left at ' + x.y + ', Back at ' + x.back).join('; ');
      });

      const given = (await mine()).bench.find(p => !p.locked);
      await assistant('fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: [given.player_id], get_player_ids: [glass[5].player_id]});
      await step(up, 'At ' + size + ', with the keyboard: add a player from the last row of Players, drop the last player on My Team, save Settings, and cancel an offer.',
        'Each result is in view without scrolling, and the focus is on the same button, on the next record or on the heading, never lost.', async () => {
        const seen = [];
        if ((await rosterCount()) > 11) await assistant('fantasy.roster.drop', {id: (await mine()).bench.find(p => !p.locked && p.player_id !== given.player_id).player_id});
        for (const [hash, sel, words, asks] of [['#/players', '[data-available] [data-action=add]', 'was added'], ['#/team', '[data-action=drop]', 'was dropped', true], ['#/settings', '[data-action=save-settings]', 'Settings saved.'], ['#/trades', '[data-action=cancel-offer]', 'Offer cancelled.', true]]) {
          await go(up, hash);
          await up.locator(sel).last().focus(); await up.keyboard.press('Enter');
          if (asks) { await up.focus('dialog [data-action=dialog-ok]'); await up.keyboard.press('Enter'); }
          await statusIs(up, words); await quiet();
          seen.push({hash, inView: await seenStatus(), focus: await focused()});
        }
        check('U at ' + size + ' a success message is in view where the person is: ' + JSON.stringify(seen), seen.every(x => x.inView));
        check('U at ' + size + ' after a write the focus is never lost', seen.every(x => !['body', 'footer'].includes(x.focus)));
        return JSON.stringify(seen);
      });
      await step(up, 'At ' + size + ', with the keyboard, claim a player again who has a pending claim; reject an offer.', 'After the refusal the focus is on Claim again; after Reject it is on the page, not lost.', async () => {
        await go(up, '#/players/waivers');
        const name = (await claimNames()).split(' > ')[0], row = 'tr[data-player="' + name + '"]';
        await up.selectOption(row + ' select[name=drop]', await safeDrop(u));
        await up.focus(row + ' [data-action=claim]'); await up.keyboard.press('Enter');
        await refused(up, 'duplicate_claim'); await quiet();
        const one = await focused();
        await go(up, '#/trades'); await up.focus('[data-action=reject]'); await up.keyboard.press('Enter'); await statusIs(up, 'Offer rejected.'); await quiet();
        const two = await focused();
        check('U at ' + size + ' after a refusal the focus is on the button used, and after Reject it is not lost: ' + one + ', ' + two, one === 'claim' && !['body', 'footer'].includes(two));
        return 'Focus after the refusal: ' + one + '; after Reject: ' + two;
      });
      await step(up, 'At ' + size + ', change the region on a game page, the week on My Team and the partner on Trades.', 'The focus stays on each list, and the page stays where it was.', async () => {
        const seen = [];
        for (const [hash, name] of [['#/game/' + UTAH, 'region'], ['#/team', 'week'], ['#/trades', 'recipient']]) {
          await go(up, hash);
          const l = up.locator('select[name=' + name + ']');
          await l.scrollIntoViewIfNeeded(); await l.focus();
          const y = await up.evaluate(() => Math.round(scrollY)), other = await l.evaluate(s => [...s.options].find(o => !o.selected).value);
          await act(up, () => l.selectOption(other)); await quiet();
          seen.push({name, focus: await focused(), moved: Math.abs(await up.evaluate(() => Math.round(scrollY)) - y)});
        }
        check('U at ' + size + ' a region, week or partner list keeps the focus after a choice: ' + JSON.stringify(seen), seen.every(x => x.focus === x.name && x.moved <= 60));
        return JSON.stringify(seen);
      });

      await step(up, 'At ' + size + ', choose without sending: a favourite team on Settings, players on Trades, and a kind on an alert\'s panel. Leave each (another page, Back, another partner, Escape) and come back.',
        'Nothing was asked and nothing is lost: each choice is there again, and the status line says so. Refresh clears it.', async () => {
        const seen = {};
        await go(up, '#/settings');
        const team = up.locator('input[name=favorite_team]:not(:checked)').first(), teamId = await team.getAttribute('value');
        await team.check(); await go(up, '#/scores'); seen.left = await text(up, '#status');
        await go(up, '#/settings'); seen.settings = await up.isChecked('input[name=favorite_team][value="' + teamId + '"]'); seen.back = await text(up, '#status');
        await reload(up); seen.cleared = !await up.isChecked('input[name=favorite_team][value="' + teamId + '"]');
        await go(up, '#/trades'); await up.locator('input[name=give]').nth(1).check(); await up.locator('input[name=get]').nth(1).check();
        const first = await up.inputValue('select[name=recipient]'), other = await up.$eval('select[name=recipient]', s => [...s.options].find(o => !o.selected).value);
        await act(up, () => up.selectOption('select[name=recipient]', other)); seen.other = [await count(up, 'input[name=give]:checked'), await count(up, 'input[name=get]:checked')].join();
        await act(up, () => up.selectOption('select[name=recipient]', first)); await act(up, () => up.goBack()); await act(up, () => up.goForward());
        seen.trade = [await count(up, 'input[name=give]:checked'), await count(up, 'input[name=get]:checked')].join();
        await reload(up);
        const rule = (await get('alerts.list')).alerts.find(x => x.kind !== 'close_game');
        await go(up, '#/alerts/' + rule.alert_id); await up.selectOption('#alert-edit-form select[name=kind]', 'close_game'); await up.fill('#alert-edit-form input[name=margin]', '12');
        await act(up, () => up.keyboard.press('Escape')); seen.escaped = await text(up, '#status');
        await go(up, '#/alerts/' + rule.alert_id); seen.alert = await up.inputValue('#alert-edit-form select[name=kind]') + ' ' + await up.inputValue('#alert-edit-form input[name=margin]');
        await reload(up); await act(up, () => up.keyboard.press('Escape').then(() => up.click('[data-action=cancel-edit]', {timeout: 1000}).catch(() => {})));
        check('U at ' + size + ' choices not sent are kept when their form is left: ' + JSON.stringify(seen), seen.settings && seen.cleared && seen.other === '1,0' && seen.trade === '1,1' && seen.alert === 'close_game 12'
          && /What you chose on Settings and did not send is kept there/.test(seen.left) && /is still here; Refresh clears it/.test(seen.back) && /not saved; it is still there/.test(seen.escaped));
        return seen.left + ' | ' + seen.back + ' | ' + seen.escaped;
      });

      if (phoneSize) await step(up, 'At 390×844, on Standings scroll the table sideways and sort by Diff, then by L10; then look at the badges on Injuries.', 'The chosen column is in view beside the team names, and no status badge is cut at the edge.', async () => {
        const seen = [];
        for (const key of ['diff', 'l10', 'w']) {
          await go(up, '#/standings');
          const h = up.locator('a[data-sort=' + key + ']');
          if (!await h.count()) continue;
          await h.scrollIntoViewIfNeeded(); await act(up, () => h.click()); await quiet();
          seen.push(await up.evaluate(key => { const a = document.querySelector('a[data-sort=' + key + ']'), b = a.getBoundingClientRect(), box = a.closest('.scroll'), left = box.querySelectorAll('th')[1].getBoundingClientRect().right;
            return {key, seen: b.left >= left - 1 && b.right <= box.getBoundingClientRect().right + 1, focus: document.activeElement === a}; }, key));
        }
        await go(up, '#/injuries');
        const cut = await up.evaluate(() => [...document.querySelectorAll('#page .scroll .badge')].filter(n => { const s = n.closest('.scroll').getBoundingClientRect(), b = n.getBoundingClientRect(); return b.left < s.right && b.right > s.right + 1; }).length);
        check('U at 390×844 the standings show the column they are sorted by, with the focus on it: ' + JSON.stringify(seen), seen.length > 1 && seen.every(x => x.seen && x.focus));
        check('U at 390×844 no status badge on Injuries is cut at the edge of its table', cut === 0);
        return JSON.stringify(seen) + '; badges cut: ' + cut;
      });

      // Monday's games have started: some starters are locked.
      await u.until('2026-11-30T19:30:00-08:00', EVENTS.filter(e => Date.parse(e.at) > Date.parse('2026-11-30T14:30:00-08:00')));
      const starter = (await mine()).slots.map(s => s.player).find(p => p?.locked);
      // A full roster, so that only the lock stands in the way of a one-for-one trade.
      const free = (await get('players.search', {fantasy_status: 'free_agent', limit: 5})).players;
      while ((await rosterCount()) < 12) await assistant('fantasy.roster.add', {player_id: free.shift().player_id});
      await offer('locked', [glass[6]], [starter], '2026-11-30T19:31:00-08:00');
      await step(up, 'At ' + size + ', after tip-off open the list of players to drop on Players; then, with a full roster, accept an offer that asks for ' + starter.name + ', a locked starter.',
        'Players does not offer him as a drop. The refusal gives the reason and his name, and the offer stays pending.', async () => {
        await go(up, '#/players');
        const drops = await up.locator('[data-available] select[name=drop]').first().locator('option').allInnerTexts();
        check('U at ' + size + ' Players offers no locked starter as a drop for Add', drops.length > 1 && !drops.some(x => x.includes(starter.name)));
        await go(up, '#/trades');
        await up.click('[data-key="of-use-locked"] [data-action=accept]');
        await up.click('dialog [data-action=dialog-ok]');
        await refused(up, 'player_locked'); await quiet();
        const line = await text(up, '#status');
        check('U at ' + size + ' a locked starter\'s refusal names him and says why: ' + line, line.startsWith(starter.name + ' is a locked starter this week') && (await statusOf('locked')) === 'pending');
        return line;
      });
      await u.until('2026-12-01T22:30:00-08:00');
      await step(up, 'At ' + size + ', open a finished game hidden by spoiler mode and choose Show result while three answers are lost.', 'The score shows, and the page says that the change was applied once; the focus is not lost.', async () => {
        if (!(await get('account.get')).account.spoilers.some(s => s.enabled)) { await go(up, '#/settings'); await up.click('[data-action=toggle-spoiler]'); await quiet(); }
        await go(up, '#/game/' + HIDDEN);
        const hiddenNow = await count(up, '[data-action=show-result]');
        lose(3);
        if (hiddenNow) { await up.focus('[data-action=show-result]'); await up.keyboard.press('Enter'); }
        const told = await until('told', async () => /applied once/.test(await text(up, '#status')), 20000); await quiet();
        check('U at ' + size + ' Show result after lost answers shows the score and says it was applied once', hiddenNow === 1 && told && (await count(up, '.big[data-points]')) === 2 && !['body', 'footer'].includes(await focused()));
        return await text(up, '#status');
      });
      await up.unroute('**/api/call'); await up.close();
    }
    // The second account and the read-only one: the same rules, on the controls they have.
    sequence('u3', 'A lost answer and Back on the second account and the read-only account', null);
    for (const [who, opts] of [['the second account', {account: 'noa'}], ['the read-only account', {profile: 'scenario'}]]) for (const vp of [DESKTOP, PHONE]) {
      const x = await host('browser-tallyhorn-use-' + (opts.account || 'read-only') + '-' + vp.width, opts), xp = await open(x, vp);
      xp.expected.push(/net::ERR_FAILED|Failed to load resource/);
      await step(xp, 'On ' + who + ' at ' + vp.width + '×' + vp.height + (opts.account ? ', add an alert while three answers are lost; then' : ',') + ' scroll down on Injuries, follow a link and press Back.',
        (opts.account ? 'The page says by itself that the alert was added once. ' : '') + 'Injuries comes back at the same place.', async () => {
        let line = '', added = 0;
        if (opts.account) {
          await go(xp, '#/alerts');
          const n = (await x.read('tallyhorn.alerts.list')).alerts.length;
          let cut = 3;
          await xp.route('**/api/call', async r => { if (/alerts\.create/.test(r.request().postData() || '') && cut-- > 0) { await r.fetch(); return r.abort(); } return r.continue(); });
          await xp.selectOption('[data-alert-form=new] select[name=kind]', 'close_game'); await xp.selectOption('[data-alert-form=new] select[name=team_id]', {label: 'Boston Celtics'}); await xp.click('[data-action=add-alert]');
          await xp.waitForFunction(() => /applied once|Try again/.test(document.querySelector('#status').textContent)); await settled(xp);
          line = await text(xp, '#status'); added = (await x.read('tallyhorn.alerts.list')).alerts.length - n;
          await xp.unroute('**/api/call');
        }
        await go(xp, '#/injuries');
        const l = xp.locator('#page [data-injury-team] a').last();
        await l.scrollIntoViewIfNeeded();
        const y = await xp.evaluate(() => Math.round(scrollY));
        await act(xp, () => l.click()); await act(xp, () => xp.goBack()); await xp.waitForTimeout(300);
        const back = await xp.evaluate(() => Math.round(scrollY));
        check('U on ' + who + ' at ' + vp.width + '×' + vp.height + ' Back keeps the place' + (opts.account ? ', and a lost answer is settled by the page: ' + line : ''), y > 0 && Math.abs(back - y) <= 2 && (!opts.account || (added === 1 && /applied once/.test(line))));
        return (line ? line + ' ' : '') + 'Left at ' + y + ', Back at ' + back + '.';
      });
      await xp.close();
    }

    // A reload while an answer is out, new values typed meanwhile, a finger's second press, a slow page after a write, a field
    // left half filled, choices changed elsewhere, a state that starts over, and another account's link in the same tab.
    for (const [size, vp] of [['1360×900', DESKTOP], ['390×844', PHONE]]) {
      sequence(vp === PHONE ? 'u5' : 'u4', 'Reloads, slow answers, half-filled fields, and a new session in the same tab at ' + size, null);
      const v = await host('browser-tallyhorn-again-' + vp.width), vpage = await open(v, vp);
      vpage.expected.push(/net::ERR_FAILED|ERR_ABORTED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE|Failed to load resource/, /status of 502 .*"error":"planted"/);
      const get = async (name, args) => v.read('tallyhorn.' + name, args);
      let no = 0;
      const assistant = async (name, args) => { const r = await v.agent.call('tallyhorn.' + name, {...args, expected_version: await v.version(), request_id: 'again-' + (++no)}); assert.equal(r.status, 'committed', name + ': ' + JSON.stringify(r)); return r; };
      const mine = async () => (await get('fantasy.lineup.get')).lineup, roster = async () => (await get('fantasy.roster.get')).roster.roster_count;
      const offers = async status => (await get('fantasy.trades.list')).offers.filter(o => o.status === status).length;
      const until = async (done, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await done()) return true; await vpage.waitForTimeout(150); } return false; };
      const quiet = async () => { await vpage.waitForTimeout(400); await settled(vpage); };
      const theirs = (await get('fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players;
      const offer = (key, gives, gets, at) => v.apply({event_id: 'again-' + key, at, operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'of-again-' + key, proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street',
        proposer_player_ids: gives.map(p => p.player_id), recipient_player_ids: gets.map(p => p.player_id), expires_at: '2026-12-04T09:00:00-08:00', note: 'Fair for both'}});
      // The answers to writes: kept back (hold: after Tallyhorn has applied the write; early: before it gets the request), or lost.
      let mode = null, left = 0, sent = [], slow = 0;
      const isWrite = r => 'request_id' in (r.request().postDataJSON()?.arguments || {});
      const catchCalls = p => p.route('**/api/call', async r => {
        if (mode === 'dead') { if (isWrite(r)) { sent.push(r.request().postDataJSON()); await r.fetch().catch(() => {}); } return r.abort().catch(() => {}); }
        if (!isWrite(r)) { if (slow && r.request().postDataJSON().name === 'tallyhorn.games.list' && r.request().postDataJSON().arguments.from_date) await new Promise(done => setTimeout(done, slow)); return r.continue().catch(() => {}); }
        sent.push(r.request().postDataJSON());
        if (mode === 'early') return;
        if (mode === 'lost') return r.abort().catch(() => {});
        if (mode === 'planted') { mode = null; await r.fetch(); return r.fulfill({status: 502, contentType: 'application/json', body: '{"error":"planted"}'}); }
        if (mode === 'hold') { await r.fetch(); mode = 'held'; return; }
        if (left > 0) { left--; await r.fetch(); return r.abort(); }
        return r.continue().catch(() => {});
      });
      await catchCalls(vpage);
      const ids = () => new Set(sent.map(x => x.arguments.request_id)).size;
      const again = async () => { mode = null; await vpage.reload(); await vpage.waitForFunction(() => Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false'); await quiet(); };

      // A roster of 10, two claims, an offer each way, and three alerts.
      const bench = (await mine()).bench;
      await assistant('fantasy.roster.drop', {id: bench[0].player_id}); await assistant('fantasy.roster.drop', {id: bench[1].player_id});
      const wire = (await get('players.search', {fantasy_status: 'waivers', limit: 6})).players;
      for (const p of wire) if ((await get('fantasy.claims.list', {status: ['pending']})).claims.length < 2) await v.agent.call('tallyhorn.fantasy.claims.create', {player_id: p.player_id, expected_version: await v.version(), request_id: 'again-c' + (++no)});
      const claims = async () => (await get('fantasy.claims.list', {status: ['pending']})).claims.sort((a, b) => a.rank - b.rank).map(c => c.add_player.name).join(' > ');
      const alerts = async () => (await get('alerts.list')).alerts.map(a => a.team.name + ' ' + a.kind + ' ' + (a.margin || '')).sort().join(', ');
      const give = async () => (await mine()).bench.filter(p => !p.locked).at(-1);
      await offer('one', [theirs[0]], [await give()], '2026-11-30T14:00:00-08:00'); await offer('two', [theirs[1]], [await give()], '2026-11-30T14:01:00-08:00');
      const pick = async () => { const s = vpage.locator('tr[data-slot=bench] select[name=move], select[name=move]').last(); await s.selectOption({index: 1}); };
      const lineup = async () => (await mine()).slots.map(s => s.slot + ':' + s.player?.name).join();
      const press = sel => async () => { await vpage.locator(sel).first().click(); }, asked = sel => async () => { await vpage.locator(sel).first().click(); await vpage.click('dialog [data-action=dialog-ok]'); };
      const ACTIONS = [
        ['Save settings', '#/settings', async () => { await vpage.locator('input[name=favorite_team]:not(:checked)').first().check(); await vpage.click('[data-action=save-settings]'); }, async () => JSON.stringify((await get('account.get')).account.favorite_teams)],
        ['Spoiler mode', '#/settings', press('[data-action=toggle-spoiler]'), async () => JSON.stringify((await get('account.get')).account.spoilers.map(s => s.enabled))],
        ['Add alert', '#/alerts', async () => { await vpage.selectOption('[data-alert-form=new] select[name=team_id]', {label: 'Utah Jazz'}); await vpage.click('[data-action=add-alert]'); }, alerts],
        ['Save alert', '#/alerts/', async () => { await vpage.selectOption('#alert-edit-form select[name=kind]', 'close_game'); await vpage.click('[data-action=save-alert]'); }, alerts],
        ['Delete alert', '#/alerts', asked('[data-action=delete-alert]'), alerts],
        ['Move', '#/team', async () => { await pick(); const row = vpage.locator('select[name=move]').last().locator('xpath=ancestor::*[@data-key][1]'); await row.locator('[data-action=move]').click(); }, lineup],
        ['Drop', '#/team', asked('tr[data-slot=bench] [data-action=drop]'), async () => String(await roster())],
        ['Add', '#/players', press('[data-available] [data-action=add]'), async () => String(await roster())],
        ['Claim', '#/players/waivers', async () => { const have = await claims(); for (const row of await vpage.locator('tr[data-player]:has([data-action=claim])').all()) if (!have.includes(await row.getAttribute('data-player'))) { await row.locator('[data-action=claim]').click(); if (await vpage.$eval('dialog', d => d.open)) { await vpage.selectOption('dialog select', 'nobody'); await vpage.click('dialog [data-action=dialog-ok]'); } return; } }, claims],
        ['Move down', '#/claims', press('[data-action=claim-down]'), claims],
        ['Cancel claim', '#/claims', asked('[data-action=cancel-claim]'), claims],
        ['Send offer', '#/trades', async () => { await vpage.locator('input[name=give]').last().check(); await vpage.locator('input[name=get]').last().check(); await vpage.click('[data-action=propose]'); }, async () => String(await offers('pending'))],
        ['Cancel offer', '#/trades', asked('[data-action=cancel-offer]'), async () => String(await offers('cancelled'))],
        ['Reject', '#/trades', press('[data-action=reject]'), async () => String(await offers('rejected'))],
        ['Accept', '#/trades', asked('[data-action=accept]'), async () => String(await offers('completed'))]
      ];
      for (const [when, how] of [['Tallyhorn has applied it and its answer is still out', 'hold'], ['the request has not reached Tallyhorn', 'early']]) {
        const list = how === 'hold' ? ACTIONS : ACTIONS.filter(x => ['Spoiler mode', 'Move down', 'Add'].includes(x[0]));
        await step(vpage, 'At ' + size + ', reload the page while ' + when + ', for each of: ' + list.map(x => x[0]).join(', ') + '.',
          'After the reload the page settles the change before anything else can be pressed: it sends the same request again and says that the change was applied once.', async () => {
          const bad = [], seen = [];
          for (const [name, hash, run, state] of list) {
            await go(vpage, hash === '#/alerts/' ? hash + (await get('alerts.list')).alerts.find(a => a.kind !== 'close_game').alert_id : hash);
            const before = await state();
            sent = []; mode = how;
            await run();
            const out = await until(() => sent.length > 0 && (how === 'early' || mode === 'held'));
            const applied = await state();
            await again();
            const line = await text(vpage, '#status'), after = await state(), stored = await vpage.evaluate(() => Object.keys(sessionStorage).length);
            seen.push(name + ': ' + line);
            if (!out || ids() !== 1 || after === before || (how === 'hold' ? after !== applied : applied !== before) || !/applied once/.test(line) || stored) bad.push(name + ' ' + JSON.stringify({ids: ids(), before, applied, after, stored}) + ' ' + line);
          }
          check('U at ' + size + ' a reload while ' + when + ' leaves each change applied once, with one request: ' + bad.join(' | '), bad.length === 0);
          return seen.join('; ');
        });
      }

      await step(vpage, 'At ' + size + ', on Settings choose a region and Save while five answers are lost; choose a time zone meanwhile and wait. Then do the same with a reload in between.',
        'The page finds out that the region was saved. The time zone stays chosen and is not sent, and the page does not say that someone else changed anything.', async () => {
        const seen = [];
        for (const reloads of [false, true]) {
          await go(vpage, '#/settings');
          const opt = name => vpage.$eval('select[name=' + name + ']', s => [...s.options].find(o => !o.selected).value);
          const region = await opt('region_id');
          await vpage.selectOption('select[name=region_id]', region);
          sent = []; left = reloads ? 99 : 4;
          await vpage.click('[data-action=save-settings]');
          await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known'); await settled(vpage);
          if (reloads) { await vpage.reload(); await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known', 30000); await settled(vpage); }
          const zone = await opt('time_zone');
          await vpage.selectOption('select[name=time_zone]', zone);
          left = 0;
          const said = await until(async () => /applied once/.test(await text(vpage, '#status')), 30000); await quiet();
          const account = (await get('account.get')).account;
          seen.push({reloads, said, ids: ids(), region: account.region.region_id === region, kept: (await vpage.inputValue('select[name=time_zone]')) === zone, sentZone: account.time_zone === zone, line: await text(vpage, '#status')});
          await reload(vpage);
        }
        check('U at ' + size + ' a value chosen while an earlier result is unknown stays in the form, and nobody else is named: ' + JSON.stringify(seen), seen.every(x => x.said && x.ids === 1 && x.region && x.kept && !x.sentZone && !/elsewhere/.test(x.line)));
        return seen.map(x => x.line).join(' | ');
      });

      await step(vpage, 'At ' + size + ', with a finger: tap Drop on My Team twice at one spot, the finger moving 3 px during the second tap; then the same on Delete.',
        'The dialog opens and stays open: a finger that moves a little during a tap does not let the second tap confirm.', async () => {
        const cdp = await vpage.context().newCDPSession(vpage), seen = [];
        await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true});
        const tap = async (x, y, move) => { await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}); // Chrome keeps a move this small to itself; other browsers report it, so the page is told of it here.
          if (move) await vpage.evaluate(([x, y]) => { const n = document.elementFromPoint(x, y); n.dispatchEvent(new TouchEvent('touchmove', {bubbles: true, touches: [new Touch({identifier: 1, target: n, clientX: x, clientY: y})]})); }, [x + 3, y + 1]); await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); };
        for (const [hash, sel] of [['#/team', 'tr[data-slot=bench] [data-action=drop]'], ['#/alerts', '[data-action=delete-alert]']]) for (const ms of [120, 600]) {
          await go(vpage, hash); await vpage.waitForTimeout(1700);
          const n = vpage.locator(sel).first();
          await n.scrollIntoViewIfNeeded();
          await n.evaluate(e => { const b = e.getBoundingClientRect(); window.scrollBy(0, b.top + b.height / 2 - 475); });
          const b = await n.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
          sent = [];
          await tap(x, y, true); await vpage.waitForTimeout(ms); const opened = await vpage.$eval('dialog', d => d.open); await tap(x, y, true); await vpage.waitForTimeout(700);
          seen.push({hash, ms, opened, open: await vpage.$eval('dialog', d => d.open), sent: sent.length});
          await vpage.keyboard.press('Escape');
        }
        await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: false}); await cdp.detach();
        check('U at ' + size + ' a second tap never confirms a dialog, though the finger moves a little: ' + JSON.stringify(seen), seen.every(x => x.opened && x.open && x.sent === 0));
        return JSON.stringify(seen);
      });

      await step(vpage, 'At ' + size + ', with the scores strip, read after the page is drawn, 2.5 s slower: press Move up, Reject, Turn on or off, and the confirming button of Drop and of Delete, and press the same spot again as soon as the button there can be pressed.',
        'One change each, and no dialog opens: the time in which a second press does nothing starts when the controls can be pressed, however long the page stayed busy.', async () => {
        const seen = [];
        while ((await get('fantasy.claims.list', {status: ['pending']})).claims.length < 3) { const have = await claims(), p = (await get('players.search', {fantasy_status: 'waivers', limit: 12})).players.find(x => !have.includes(x.name)); if (!p) break; await assistant('fantasy.claims.create', {player_id: p.player_id}); }
        await offer('three', [theirs[2]], [await give()], '2026-11-30T14:02:00-08:00'); await offer('four', [theirs[3]], [await give()], '2026-11-30T14:03:00-08:00');
        for (const kind of ['game_start', 'close_game', 'game_final']) await v.agent.call('tallyhorn.alerts.create', {kind, team_id: 'tm-bos', ...(kind === 'close_game' ? {margin: 4} : {}), expected_version: await v.version(), request_id: 'again-a' + (++no)});
        for (const [hash, sel, asks] of [['#/claims', '[data-action=claim-up]'], ['#/trades', '[data-action=reject]'], ['#/settings', '[data-action=toggle-spoiler]'], ['#/team', 'tr[data-slot=bench] [data-action=drop]', true], ['#/alerts', '[data-action=delete-alert]', true]]) {
          await go(vpage, hash); await vpage.mouse.move(4, 4); await vpage.waitForTimeout(1700);
          const n = vpage.locator(sel).first();
          await n.scrollIntoViewIfNeeded();
          let b = await n.boundingBox();
          if (asks) { await n.click(); await vpage.waitForTimeout(1700); b = await vpage.locator('dialog [data-action=dialog-ok]').boundingBox(); }
          const x = b.x + b.width / 2, y = b.y + b.height / 2, under = () => vpage.evaluate(([x, y]) => { const c = document.elementFromPoint(x, y)?.closest('button, a'); return c ? (c.dataset.action || c.tagName) + (c.disabled ? ' off' : '') : null; }, [x, y]);
          sent = []; slow = 2500;
          await vpage.mouse.click(x, y);
          await vpage.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'true');
          await vpage.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 60000});
          slow = 0;
          const there = await under(), at = await vpage.evaluate(() => location.hash);
          await vpage.mouse.click(x, y); await vpage.waitForTimeout(700); await settled(vpage);
          seen.push({hash, there, sent: sent.length, dialog: await vpage.$eval('dialog', d => d.open), moved: at !== await vpage.evaluate(() => location.hash)});
          if (seen.at(-1).dialog) await vpage.keyboard.press('Escape');
        }
        check('U at ' + size + ' a second press after a slow page changes nothing more: ' + JSON.stringify(seen), seen.every(x => x.sent === 1 && !x.dialog && !x.moved));
        return JSON.stringify(seen);
      });
      // The page is held at its last read before the redraw (before) or at its very last one (after); both are counted on a first run.
      await step(vpage, 'At ' + size + ', with five trade offers, press Reject on the first, and press again, by finger and by mouse, on the place where a Reject button will be, the first one\'s or one further down: down while the page is busy, before it is drawn again or more than 1.5 s after, and lifted as soon as the button there can be pressed.',
        'One offer is rejected each time, no other, and the page says that the second press did nothing: a press counts only for the control it went down on, if that could be pressed then.', async () => {
        const one = await host('browser-tallyhorn-late-' + vp.width), t = await open(one, vp), cdp = await t.context().newCDPSession(t), seen = [], REJECT = '[data-action=reject]';
        let no = 0, reads = 0, holdAt = 0, held = null, wrote = 0;
        await t.route('**/api/call', async r => {
          if (isWrite(r)) { wrote++; reads = 0; return r.continue().catch(() => {}); }
          if (!wrote) return r.continue().catch(() => {});
          const at = ++reads, answer = await r.fetch().catch(() => null);
          if (at === holdAt) { holdAt = 0; await new Promise(done => { held = done; }); }   // once
          return (answer ? r.fulfill({response: answer}) : r.abort()).catch(() => {});
        });
        const g = (await one.read('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players, m = (await one.read('tallyhorn.fantasy.lineup.get')).lineup.bench;
        const waiting = async () => (await one.read('tallyhorn.fantasy.trades.list')).offers.filter(o => o.status === 'pending' && o.recipient.fantasy_team_id === 'ft-alder-street').length;
        const under = q => t.evaluate(([x, y]) => { const c = document.elementFromPoint(x, y)?.closest('button, a'); return c ? (c.dataset.action || c.tagName) + (c.disabled ? ' off' : '') : null; }, q);
        const free = () => t.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 60000, polling: 10});
        // Five offers, all alike so that the page has the same places each time, the first one's Reject button near the top.
        const start = async () => {
          for (let i = 0; await waiting() < 5; i++) await one.apply({event_id: 'late-' + (++no), at: new Date(Date.parse('2026-11-30T14:00:00-08:00') + no * 1000).toISOString(), operation: 'tallyhorn.fantasy.trade_offer', payload: {offer_id: 'of-late-' + no, proposer_team_id: 'ft-glass-cleaners', recipient_team_id: 'ft-alder-street',
            proposer_player_ids: [g[0].player_id], recipient_player_ids: [m[0].player_id], expires_at: '2026-12-04T09:00:00-08:00', note: 'Fair for both'}});
          holdAt = 0; wrote = 0; held = null;
          await go(t, '#/alerts'); await go(t, '#/trades'); await t.waitForTimeout(1700);
          await t.locator(REJECT).first().evaluate(e => window.scrollBy({top: e.getBoundingClientRect().top - 260, behavior: 'instant'}));
          await t.waitForTimeout(200);
          await t.evaluate(() => { const page = document.querySelector('#page'), was = page.innerText; window.testDrawn = false; performance.setResourceTimingBufferSize(20000); let pressed = 0; addEventListener('pointerdown', () => { pressed = performance.now(); }, {capture: true, once: true}); const calls = () => performance.getEntriesByType('resource').filter(e => e.name.endsWith('/api/call') && e.startTime >= pressed).length; new MutationObserver(() => { if (!window.testDrawn && page.innerText !== was) { window.testDrawn = true; window.testReads = calls() - 1; } }).observe(page, {subtree: true, childList: true}); });
          const b = await t.locator(REJECT).first().boundingBox();
          return [b.x + b.width / 2, b.y + b.height / 2];
        };
        let q = await start(), drawnAt = 0;
        await t.mouse.click(...q);
        await t.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'true');
        while (!drawnAt) { drawnAt = await t.evaluate(() => window.testDrawn && window.testReads); await t.waitForTimeout(15); }
        await free();
        const all = reads;
        await t.waitForTimeout(400);
        const spots = await t.$$eval(REJECT, list => list.map(n => { const b = n.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })), near = spots.map(p => Math.hypot(p[0] - q[0], p[1] - q[1]));
        const same = spots[near.indexOf(Math.min(...near))], other = spots.find((p, i) => near[i] > 60 && p[1] > 60 && p[1] < vp.height - 40);
        for (const [way, place, when] of [['finger', 'same', 'before'], ['finger', 'same', 'after'], ['mouse', 'same', 'after'], ['finger', 'other', 'before'], ['mouse', 'other', 'before']]) {
          q = await start();
          const spot = place === 'same' ? same : other, had = await waiting();
          holdAt = when === 'before' ? drawnAt : all;
          await t.mouse.click(...q);
          for (const end = Date.now() + 60000; !held && Date.now() < end;) await t.waitForTimeout(10);
          await t.waitForTimeout(when === 'before' ? 150 : 1800);
          const from = await under(spot), drawn = await t.evaluate(() => window.testDrawn);
          if (way === 'finger') { await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true}); await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: spot[0], y: spot[1]}]}); } else { await t.mouse.move(...spot); await t.mouse.down(); }
          held?.(); await free(); const to = await under(spot);
          if (way === 'finger') { await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: false}); } else await t.mouse.up();
          await t.waitForTimeout(700); await settled(t);
          seen.push({way, place, when, from, drawn, to, writes: wrote, rejected: had - await waiting(), line: await text(t, '#status')});
        }
        await t.close();
        check('U at ' + size + ' a press that begins while the page is busy never presses what is there when it is lifted: ' + JSON.stringify(seen),
          seen.length === 5 && seen.every(x => x.to === 'reject' && x.from !== 'reject' && x.drawn === (x.when === 'after') && x.writes === 1 && x.rejected === 1 && /press did nothing/.test(x.line)));
        return JSON.stringify(seen);
      }, {shot: false});

      await step(vpage, 'At ' + size + ', open a close-game alert, leave its margin half filled ("-"), press Escape and open it again, then Save; and leave the Scores date half filled, go to Standings and come back.',
        'The margin shows its saved value again, and Save keeps it. Scores shows its day.', async () => {
        const team = 'tm-sas';
        await v.agent.call('tallyhorn.alerts.create', {kind: 'close_game', team_id: team, margin: 7, expected_version: await v.version(), request_id: 'again-m' + (++no)});
        const rule = async () => (await get('alerts.list')).alerts.find(a => a.team.team_id === team && a.kind === 'close_game'), id = (await rule()).alert_id, field = '#alert-edit-form input[name=margin]';
        await go(vpage, '#/alerts/' + id); await vpage.focus(field); await vpage.keyboard.press('ControlOrMeta+a'); await vpage.keyboard.type('-');
        const half = await vpage.$eval(field, f => f.validity.badInput);
        await vpage.click('[data-action=save-alert]'); await vpage.waitForTimeout(300);
        const refusedLine = await text(vpage, '#status'), still = (await rule()).margin;
        await vpage.focus(field); await act(vpage, () => vpage.keyboard.press('Escape'));
        await go(vpage, '#/alerts/' + id);
        const shown = await vpage.inputValue(field);
        await vpage.click('[data-action=save-alert]'); await statusIs(vpage, 'Alert updated.'); await quiet();
        await go(vpage, '#/scores/2026-11-20'); await vpage.focus('input[name=date]'); await vpage.keyboard.press('Backspace'); await vpage.locator('h2.title').click();
        const named = await text(vpage, '[data-picker-error]');
        await go(vpage, '#/standings'); await act(vpage, () => vpage.goBack());
        const date = await vpage.inputValue('input[name=date]');
        check('U at ' + size + ' a field left half filled is named, sends nothing and shows its saved value again: ' + JSON.stringify({half, still, shown, saved: (await rule()).margin, date}),
          half && /whole number/.test(refusedLine) && still === 7 && shown === '7' && (await rule()).margin === 7 && /not complete/.test(named) && date === '2026-11-20');
        return refusedLine + ' Then ' + shown + '; ' + named;
      });

      await step(vpage, 'At ' + size + ', on Settings choose a region and a time zone and leave; the assistant saves another region; come back and Save. Then tick a player to drop in an Accept dialog and press Escape, open it again, and press Cancel.',
        'The region shows the saved value and is named; only the time zone is sent. Escape keeps the tick, Cancel drops it.', async () => {
        await go(vpage, '#/settings');
        const values = name => vpage.$eval('select[name=' + name + ']', s => [...s.options].filter(o => !o.selected).map(o => o.value));
        const [mineRegion, other] = await values('region_id'), [zone] = await values('time_zone');
        await vpage.selectOption('select[name=region_id]', mineRegion); await vpage.selectOption('select[name=time_zone]', zone); await go(vpage, '#/standings');
        const accountId = (await get('account.get')).account.account_id;
        await assistant('account.update', {id: accountId, patch: {region_id: other}});
        await go(vpage, '#/settings'); await quiet();
        const line = await text(vpage, '#status'), shown = await vpage.inputValue('select[name=region_id]');
        sent = []; await vpage.click('[data-action=save-settings]'); await statusIs(vpage, 'Settings saved.'); await quiet();
        const patch = sent[0].arguments.patch;
        await go(vpage, '#/standings'); await go(vpage, '#/settings');
        const clean = !/still here/.test(await text(vpage, '#status'));
        const free = (await get('players.search', {fantasy_status: 'free_agent', limit: 8})).players;
        while ((await roster()) < 12) await assistant('fantasy.roster.add', {player_id: free.shift().player_id});
        await offer('drops', [theirs[4], theirs[5]], [await give()], '2026-11-30T14:05:00-08:00');
        await go(vpage, '#/trades');
        const openIt = () => vpage.click('[data-key="of-again-drops"] [data-action=accept]'), ticks = () => count(vpage, 'dialog input:checked');
        await openIt(); await vpage.locator('dialog input[type=checkbox]').first().check(); await vpage.keyboard.press('Escape'); await vpage.waitForTimeout(200);
        await vpage.waitForTimeout(1700); await openIt(); const escaped = await ticks(); await vpage.click('dialog [data-action=dialog-cancel]');
        await vpage.waitForTimeout(1700); await openIt(); const cancelled = await ticks(); await vpage.keyboard.press('Escape');
        check('U at ' + size + ' a kept choice gives way to a value saved elsewhere, an untouched field is not sent, and Escape keeps a dialog\'s ticks: ' + JSON.stringify({patch, escaped, cancelled, clean}) + ' ' + line,
          shown === other && /“Region” was changed elsewhere/.test(line) && Object.keys(patch).join() === 'time_zone' && clean && escaped === 1 && cancelled === 0);
        return line;
      });

      await step(vpage, 'At ' + size + ', on Scores pick a day as the browser\'s calendar does (a change with no key pressed); then type a month and look at Go; then search Players, open a player from the second screen and press Back.',
        'The picked day opens at once. Go is reached with Tab, is whole, and moves nothing below it. Back shows the same search at the same place.', async () => {
        await go(vpage, '#/scores/2026-11-20');
        await act(vpage, () => vpage.$eval('input[name=date]', f => { f.focus(); f.value = '2026-11-18'; f.dispatchEvent(new Event('input', {bubbles: true})); f.dispatchEvent(new Event('change', {bubbles: true})); }));
        const picked = await vpage.evaluate(() => location.hash);
        const below = () => vpage.evaluate(() => [...document.querySelectorAll('.daystrip, .scoreboard, .datebar a')].map(n => { const b = n.getBoundingClientRect(); return [b.left, b.top].map(Math.round).join(); }).join(' '));
        const rest = await below();
        await vpage.focus('input[name=date]'); await vpage.keyboard.type('12', {delay: 80});
        const typed = await below(), box = await vpage.locator('[data-action=open-day]').boundingBox(), seen = await vpage.evaluate(() => { const b = document.querySelector('[data-action=open-day]').getBoundingClientRect(), n = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return n?.dataset.action === 'open-day' && b.right <= innerWidth; });
        let tabs = 0; while (tabs < 5 && (await vpage.evaluate(() => document.activeElement.dataset.action)) !== 'open-day') { await vpage.keyboard.press('Tab'); tabs++; }
        const reached = (await vpage.evaluate(() => document.activeElement.dataset.action)) === 'open-day';
        await act(vpage, () => vpage.keyboard.press('Enter'));
        const went = await vpage.evaluate(() => location.hash);
        await go(vpage, '#/players/all/1/an');
        const l = vpage.locator('[data-available] a[href^="#/player/"]').last();
        await l.scrollIntoViewIfNeeded();
        const y = await vpage.evaluate(() => Math.round(scrollY)), rows = await count(vpage, '[data-available] tr[data-player]');
        await act(vpage, () => l.click()); await act(vpage, () => vpage.goBack()); await quiet();
        const back = {hash: await vpage.evaluate(() => location.hash), rows: await count(vpage, '[data-available] tr[data-player]'), y: await vpage.evaluate(() => Math.round(scrollY)), words: await vpage.inputValue('input[name=query]')};
        check('U at ' + size + ' a picked day opens at once, Go moves nothing and is reached with Tab, and Back shows the search as it was: ' + JSON.stringify({picked, same: rest === typed, seen, reached, went, y, rows, back}),
          picked === '#/scores/2026-11-18' && rest === typed && !!box && seen && reached && went === '#/scores/2026-12-18' && back.hash === '#/players/all/1/an' && back.words === 'an' && back.rows === rows && Math.abs(back.y - y) <= 2);
        return JSON.stringify(back);
      });

      await step(vpage, 'At ' + size + ', add a close-game alert while its answers are lost and change its margin to 9 and its team meanwhile; send an offer the same way and tick one more player; add another whose answer is a planted 502 after Tallyhorn applied it; type in the new alert and save another alert\'s panel.',
        'Each alert is added once and the page says so. What was chosen since stays in the form as a whole, and the page says that the button would add or send another one. Saving one form leaves the other alone.', async () => {
        const seen = {}, form = '[data-alert-form=new] ', rules = async (team, kind) => (await get('alerts.list')).alerts.filter(a => a.team.name === team && a.kind === kind);
        await go(vpage, '#/alerts');
        await vpage.selectOption(form + 'select[name=kind]', 'close_game'); await vpage.selectOption(form + 'select[name=team_id]', {label: 'Miami Heat'});
        sent = []; left = 4; await vpage.click('[data-action=add-alert]');
        await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known'); await settled(vpage);
        await vpage.fill(form + 'input[name=margin]', '9'); await vpage.selectOption(form + 'select[name=team_id]', {label: 'Boston Celtics'});
        await until(async () => /applied once/.test(await text(vpage, '#status')), 30000); await quiet();
        seen.line = await text(vpage, '#status'); seen.form = [await vpage.inputValue(form + 'select[name=kind]'), await vpage.inputValue(form + 'input[name=margin]'), await vpage.$eval(form + 'select[name=team_id]', s => s.selectedOptions[0].text)].join(' ');
        seen.stored = (await rules('Miami Heat', 'close_game')).map(a => a.margin).join(); seen.ids = ids();
        await reload(vpage);
        const before = (await get('fantasy.trades.list')).offers.length;
        await go(vpage, '#/trades'); await vpage.locator('input[name=give]').first().check(); await vpage.locator('input[name=get]').first().check();
        sent = []; left = 4; await vpage.click('[data-action=propose]');
        await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known'); await settled(vpage);
        await vpage.locator('input[name=give]').nth(1).check();
        await until(async () => /applied once/.test(await text(vpage, '#status')), 30000); await quiet();
        seen.offer = [[await count(vpage, 'input[name=give]:checked'), await count(vpage, 'input[name=get]:checked')].join(), /Send offer would send another offer/.test(await text(vpage, '#status')), (await get('fantasy.trades.list')).offers.length - before].join(' ');
        await reload(vpage); await go(vpage, '#/alerts'); await reload(vpage);
        await vpage.selectOption(form + 'select[name=kind]', 'game_start'); await vpage.selectOption(form + 'select[name=team_id]', {label: 'Miami Heat'});
        sent = []; mode = 'planted'; await vpage.click('[data-action=add-alert]');
        await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'http_502' || /applied once/.test(await text(vpage, '#status')));
        await until(async () => /applied once/.test(await text(vpage, '#status')), 20000); await quiet();
        seen.planted = {ids: ids(), stored: (await rules('Miami Heat', 'game_start')).length, line: await text(vpage, '#status')};
        const other = (await rules('Miami Heat', 'game_start'))[0].alert_id;
        await go(vpage, '#/alerts/' + other); await vpage.selectOption(form + 'select[name=team_id]', {label: 'Orlando Magic'});
        await vpage.selectOption('#alert-edit-form select[name=kind]', 'game_final'); await vpage.click('[data-action=save-alert]'); await statusIs(vpage, 'Alert updated.'); await quiet();
        seen.other = await vpage.$eval(form + 'select[name=team_id]', s => s.selectedOptions[0].text);
        await reload(vpage);
        check('U at ' + size + ' a margin changed while its alert is unsettled stays, a 502 after the change was applied is settled with the same request, and a saved form leaves another alone: ' + JSON.stringify(seen),
          /Alert added/.test(seen.line) && !/not kept|no longer/.test(seen.line) && seen.form === 'close_game 9 Boston Celtics' && /Add alert would add another alert/.test(seen.line) && seen.offer === '2,1 true 1' && seen.stored === '5' && seen.ids === 1 && seen.planted.ids === 1 && seen.planted.stored === 1 && /applied once/.test(seen.planted.line) && seen.other === 'Orlando Magic');
        return seen.line + ' | ' + seen.planted.line;
      });

      await step(vpage, 'At ' + size + ', change an alert in its panel and leave; the assistant deletes it; open Alerts, then its address. Then choose a time zone on Settings and players on Trades and reload the page.',
        'Alerts and the address both say that the alert was deleted and that the changes went with it. The unsent choices are there again after the reload.', async () => {
        const seen = {}, made = await v.agent.call('tallyhorn.alerts.create', {kind: 'game_final', team_id: 'tm-orl', expected_version: await v.version(), request_id: 'again-g' + (++no)}), id = made.alert?.alert_id || (await get('alerts.list')).alerts.find(a => a.team.team_id === 'tm-orl').alert_id;
        await go(vpage, '#/alerts/' + id); await vpage.selectOption('#alert-edit-form select[name=kind]', 'game_start'); await go(vpage, '#/standings'); seen.left = await text(vpage, '#status');
        await assistant('alerts.delete', {id});
        await go(vpage, '#/alerts'); seen.list = await text(vpage, '#status'); await go(vpage, '#/alerts/' + id); seen.address = await text(vpage, '[data-not-found]');
        await go(vpage, '#/settings'); const zone = await vpage.$eval('select[name=time_zone]', s => [...s.options].find(o => !o.selected).value); await vpage.selectOption('select[name=time_zone]', zone);
        await go(vpage, '#/trades'); await vpage.locator('input[name=give]').nth(1).check(); await vpage.locator('input[name=get]').nth(1).check();
        sent = []; await again();
        seen.trade = [await count(vpage, 'input[name=give]:checked'), await count(vpage, 'input[name=get]:checked')].join(); seen.said = await text(vpage, '#status');
        await go(vpage, '#/settings'); seen.zone = (await vpage.inputValue('select[name=time_zone]')) === zone; seen.sent = sent.length;
        await reload(vpage); await go(vpage, '#/trades'); await reload(vpage); await again();
        seen.cleared = await count(vpage, 'input[name=give]:checked');
        check('U at ' + size + ' changes to an alert that was deleted elsewhere are said to be gone, and unsent choices survive a reload: ' + JSON.stringify(seen),
          /is kept there/.test(seen.left) && /was deleted elsewhere, and your changes to it are gone with it/.test(seen.list) && /was deleted elsewhere, and what you had changed in it is gone/.test(seen.address)
          && seen.trade === '1,1' && /is still here/.test(seen.said) && seen.zone && seen.sent === 0 && seen.cleared === 0);
        return seen.list + ' | ' + seen.address;
      });

      await step(vpage, 'At ' + size + ', with a full roster, tick two players to get and one to give on Trades, the last with two quick presses at one spot.', 'The list of players to drop comes into view when it opens, and the second press changes nothing.', async () => {
        const free = (await get('players.search', {fantasy_status: 'free_agent', limit: 8})).players;
        while ((await roster()) < 12) await assistant('fantasy.roster.add', {player_id: free.shift().player_id});
        await go(vpage, '#/trades');
        await vpage.locator('input[name=give]').first().check(); await vpage.locator('input[name=get]').first().check();
        await vpage.locator('input[name=get]').nth(1).scrollIntoViewIfNeeded(); const spot = await vpage.locator('input[name=get]').nth(1).boundingBox();
        const px = spot.x + spot.width / 2, py = spot.y + spot.height / 2; await vpage.mouse.click(px, py); await vpage.waitForTimeout(250); await vpage.mouse.click(px, py);
        await vpage.waitForTimeout(300);
        const at = await vpage.evaluate(() => { const b = document.querySelector('[data-propose-drops]').getBoundingClientRect(); return {top: Math.round(b.top), bottom: Math.round(b.bottom), height: innerHeight, list: document.querySelectorAll('input[name=propose-drop]').length, ticked: ['give', 'get', 'propose-drop'].map(n => document.querySelectorAll('input[name=' + n + ']:checked').length).join()}; });
        await reload(vpage);
        check('U at ' + size + ' the players to drop come into view when their list opens: ' + JSON.stringify(at), at.list > 0 && at.ticked === '1,2,0' && at.top >= 0 && at.bottom <= at.height);
        return JSON.stringify(at);
      });

      await step(vpage, 'At ' + size + ', on Settings, a new alert, an alert\'s panel and the trade form: choose a value and send it while every request fails, reads included (Tallyhorn applies the first one); choose another value in the same field; then reload twice, or leave by a link and come back once Tallyhorn answers.',
        'The first value is saved once. The second is still in its field, with the form open, and is not sent. The page says that it is not saved or sent, and never that something was changed elsewhere.', async () => {
        const seen = [], N = '[data-alert-form=new] ', ruled = (await get('alerts.list')).alerts.map(a => a.team.name);
        // An alert of its own, and teams that no alert names yet, whatever the steps before have left.
        await go(vpage, '#/alerts'); await reload(vpage);
        const teams = (await vpage.$$eval(N + 'select[name=team_id] option', os => os.map(o => [o.value, o.text]))).filter(([v, name]) => v && !ruled.includes(name));
        await assistant('alerts.create', {kind: 'game_start', team_id: teams[0][0]});
        const id = (await get('alerts.list')).alerts.find(a => a.team.team_id === teams[0][0]).alert_id, free = teams.slice(1).map(t => t[1]);
        const chosen = sel => vpage.$eval(sel, s => s.selectedOptions[0].text), REGION = 'select[name=region_id]', EDIT = '#alert-edit-form select[name=team_id]', TEAM = N + 'select[name=team_id]';
        const boxes = () => vpage.$$eval('input[name=give]', xs => xs.map((x, i) => x.checked ? i : '').join(''));
        const others = sel => vpage.$eval(sel, s => [...s.options].filter(o => !o.selected && o.value).slice(0, 4).map(o => o.text));
        const CASES = [
          ['Settings', '#/settings', '[data-action=save-settings]', async k => vpage.selectOption(REGION, {label: k}), () => chosen(REGION), async () => (await get('account.get')).account.region.name, () => others(REGION)],
          ['new alert', '#/alerts', '[data-action=add-alert]', async k => vpage.selectOption(TEAM, {label: k}), () => chosen(TEAM), async k => (await get('alerts.list')).alerts.filter(a => a.team.name === k).length, async () => free.slice(0, 4)],
          ['alert panel', '#/alerts/' + id, '[data-action=save-alert]', async k => vpage.selectOption(EDIT, {label: k}), () => chosen(EDIT), async () => (await get('alerts.list')).alerts.find(a => a.alert_id === id).team.name, async () => free.slice(4, 8)],
          ['offer', '#/trades', '[data-action=propose]', async k => { if (k === '0') await vpage.locator('input[name=get]').first().check(); await vpage.locator('input[name=give]').nth(Number(k.at(-1))).check(); }, boxes, async () => (await get('fantasy.trades.list')).offers.filter(o => o.status === 'pending').length, async () => ['0', '01', '0', '01']]
        ];
        for (const [name, hash, button, choose, shown, stored, values] of CASES) {
          await go(vpage, hash); await reload(vpage); const all = await values();
          for (const [n, how] of [[0, 'reload'], [2, 'leave']]) {
            const [first, second] = all.slice(n), before = await stored(first), lines = new Set();
            await choose(first);
            sent = []; mode = 'dead'; await vpage.click(button);
            await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known', 30000); await settled(vpage);
            await choose(second);
            if (how === 'reload') { await vpage.reload(); await vpage.waitForTimeout(2500); mode = null; await vpage.reload(); }
            else { await vpage.evaluate(() => { location.hash = '#/standings'; }); await vpage.waitForTimeout(2500); mode = null; await vpage.evaluate(h => { location.hash = h; }, hash); }
            for (const end = Date.now() + 60000; Date.now() < end && !/applied once/.test([...lines].join(' ')); await vpage.waitForTimeout(100)) lines.add(await text(vpage, '#status').catch(() => ''));
            await quiet(); lines.add(await text(vpage, '#status'));
            await settled(vpage);
            const said = [...lines].join(' '), after = await stored(first), now = await shown().catch(() => 'closed');
            seen.push({name, how, ids: ids(), saved: typeof before === 'number' ? after === before + 1 : after === first, second, now, words: /not saved yet|has not been sent|did not send is still here/.test(said), found: /applied once/.test(said), other: /elsewhere|no longer|not kept/.test(said), line: await text(vpage, '#status')});
            await reload(vpage);
          }
        }
        check('U at ' + size + ' a value chosen after a lost save survives a reload and leaving the page, and the page says that it is not saved: ' + JSON.stringify(seen),
          seen.length === 8 && seen.every(x => x.ids === 1 && x.saved && x.now === x.second && x.found && x.words && !x.other));
        return seen.map(x => x.name + ', ' + x.how + ': ' + x.line).join(' | ');
      });

      await step(vpage, 'At ' + size + ', save an alert\'s panel while its answers are lost and keep the focus in its margin with a new number; then open Delete\'s dialog on Alerts while a new alert is still unsettled, and wait.',
        'The page finds the result by itself each time. The panel stays open with the new number and the focus, and the page says that it is not saved yet. The dialog stays open and says the result, and its button then works.', async () => {
        const seen = {}, id = (await get('alerts.list')).alerts.find(a => a.team.team_id !== 'tm-por').alert_id, margin = '#alert-edit-form input[name=margin]', stay = 'data-test-stays';
        await go(vpage, '#/alerts/' + id); await reload(vpage);
        await vpage.selectOption('#alert-edit-form select[name=kind]', 'close_game'); await vpage.fill(margin, '6');
        sent = []; left = 4; await vpage.click('[data-action=save-alert]');
        await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known'); await settled(vpage);
        await vpage.fill(margin, '12'); await vpage.evaluate(([s, a]) => document.querySelector(s).setAttribute(a, ''), [margin, stay]);
        await until(async () => /applied once/.test(await text(vpage, '#status')), 30000); await vpage.waitForTimeout(3500);
        seen.field = await vpage.evaluate(([s, a]) => { const f = document.querySelector(s); return f ? [f.value, f.hasAttribute(a), document.activeElement === f].join(' ') : 'closed'; }, [margin, stay]);
        seen.fieldLine = await text(vpage, '#status'); seen.first = (await get('alerts.list')).alerts.find(a => a.alert_id === id).margin; seen.fieldIds = ids();
        await vpage.click('[data-action=save-alert]'); await statusIs(vpage, 'Alert updated.'); await quiet(); seen.next = (await get('alerts.list')).alerts.find(a => a.alert_id === id).margin;
        // An unsettled new alert, then a dialog.
        await go(vpage, '#/alerts'); await reload(vpage); const listed = (await get('alerts.list')).alerts, total = listed.length;
        await vpage.selectOption('[data-alert-form=new] select[name=team_id]', {label: (await vpage.$$eval('[data-alert-form=new] select[name=team_id] option', os => os.filter(o => o.value).map(o => o.text))).filter(name => !listed.some(a => a.team.name === name)).at(-1)});
        sent = []; left = 4; await vpage.click('[data-action=add-alert]');
        await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known'); await settled(vpage);
        await vpage.locator('[data-action=delete-alert]').first().click(); await vpage.waitForSelector('dialog[open]');
        await until(async () => /applied once/.test(await text(vpage, 'dialog [data-dialog-error]')), 30000);
        seen.dialog = [await text(vpage, 'dialog [data-dialog-error]'), await count(vpage, 'dialog[open]'), (await get('alerts.list')).alerts.length - total].join(' | '); seen.dialogIds = ids();
        await vpage.waitForTimeout(1600); await vpage.click('dialog [data-action=dialog-ok]'); await until(async () => /^Alert deleted/.test(await text(vpage, '#status'))); await quiet();
        seen.deleted = total + 1 - (await get('alerts.list')).alerts.length; seen.listed = await count(vpage, '[data-action=delete-alert]') === (await get('alerts.list')).alerts.length;
        await reload(vpage);
        check('U at ' + size + ' a lost answer is found while a field has the focus and while a dialog is open, without a redraw: ' + JSON.stringify(seen),
          seen.field === '12 true true' && /applied once/.test(seen.fieldLine) && /not saved yet/.test(seen.fieldLine) && !/elsewhere/.test(seen.fieldLine) && seen.first === 6 && seen.fieldIds === 1 && seen.next === 12
          && /^Alert added\..*applied once.* \| 1 \| 1$/.test(seen.dialog) && seen.dialogIds === 1 && seen.deleted === 1 && seen.listed);
        return seen.fieldLine + ' | ' + seen.dialog;
      });

      await step(vpage, 'At ' + size + ', on Settings, an alert\'s panel, a new alert and the trade form: send a value while its answers are lost, keep the focus in the field until the page says the result, and only then choose another value; then click elsewhere, follow a link and return, go Back, or reload. Also set the value back to the one from before, after the result and before it, and choose the margin after a dialog was open meanwhile.',
        'The newer value stays, the page says that it is not saved or sent, and nobody else is named. A new alert and an offer keep their whole form. One press of Save stores the newer value.', async () => {
        const seen = [], ZONE = 'select[name=time_zone]', MARGIN = '#alert-edit-form input[name=margin]', N = '[data-alert-form=new] ', NEW = N + 'input[name=margin]';
        const listed = async () => (await get('alerts.list')).alerts;
        await go(vpage, '#/alerts'); await reload(vpage);
        const ruled = (await listed()).map(a => a.team.name), free = (await vpage.$$eval(N + 'select[name=team_id] option', os => os.map(o => [o.value, o.text]))).filter(([v, name]) => v && !ruled.includes(name));
        const [own] = free.pop(); await assistant('alerts.create', {kind: 'close_game', team_id: own, margin: 7});
        const id = (await listed()).find(a => a.team.team_id === own).alert_id, zones = (await (async () => { await go(vpage, '#/settings'); return vpage.$$eval(ZONE + ' option', os => os.map(o => o.value).filter(Boolean)); })());
        const zoneNow = async () => (await get('account.get')).account.time_zone, marginNow = async () => String((await listed()).find(a => a.alert_id === id).margin);
        const club = await vpage.$eval('input[name=favorite_team]:not(:checked)', i => i.value), TICK = 'input[name=favorite_team][value="' + club + '"]';
        const FORMS = {
          team: {hash: '#/settings', at: TICK, send: '[data-action=save-settings]', was: async () => String((await get('account.get')).account.favorite_teams.some(t => t.team_id === club)), pick: k => vpage.setChecked(TICK, k === 'true'), shown: async () => String(await vpage.isChecked(TICK)), values: async () => ['true', 'false'], done: 'Settings saved.'},
          settings: {hash: '#/settings', at: ZONE, send: '[data-action=save-settings]', was: zoneNow, pick: k => vpage.selectOption(ZONE, k), shown: () => vpage.inputValue(ZONE), values: async () => zones.filter(z => z !== undefined), done: 'Settings saved.'},
          panel: {hash: '#/alerts/' + id, at: MARGIN, send: '[data-action=save-alert]', was: marginNow, pick: k => vpage.fill(MARGIN, k), shown: () => vpage.inputValue(MARGIN), values: async () => ['5', '11', '14', '17'], done: 'Alert updated.'},
          alert: {hash: '#/alerts', at: NEW, send: '[data-action=add-alert]', pick: k => vpage.fill(NEW, k), shown: async () => [await vpage.inputValue(N + 'select[name=kind]'), await vpage.$eval(N + 'select[name=team_id]', s => s.selectedOptions[0].text), await vpage.inputValue(NEW)].join(' ')},
          offer: {hash: '#/trades', at: 'input[name=give]', send: '[data-action=propose]', pick: k => vpage.locator('input[name=give]').nth(Number(k)).check(), shown: async () => [await count(vpage, 'input[name=give]:checked'), await count(vpage, 'input[name=get]:checked')].join()}
        };
        const WAYS = {
          elsewhere: async () => { await vpage.locator('h2.title').first().click(); },
          link: async hash => { await go(vpage, '#/standings'); await go(vpage, hash); },
          back: async () => { await go(vpage, '#/standings'); await vpage.goBack(); },
          reload: async () => { await vpage.reload(); }
        };
        const run = async (name, way, {back = false, dialog = false, before = false} = {}) => {
          const f = FORMS[name];
          await go(vpage, f.hash); await reload(vpage);
          const old = f.was ? await f.was() : null, others = f.values ? (await f.values()).filter(v => v !== old) : null;
          const first = others ? others[0] : '0', second = back ? old : others ? others[1] : '1';
          let want = second;
          if (name === 'alert') { const team = free.pop()[1]; await vpage.selectOption(N + 'select[name=kind]', 'close_game'); await vpage.selectOption(N + 'select[name=team_id]', {label: team}); await f.pick('4'); want = 'close_game ' + team + ' 9'; }
          else if (name === 'offer') { await vpage.locator('input[name=get]').first().check(); await f.pick('0'); want = '2,1'; }
          else await f.pick(first);
          sent = []; left = before ? 99 : 4; await vpage.click(f.send);
          await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known', 30000); await settled(vpage);
          if (before) await f.pick(second);
          else if (dialog) { await vpage.locator('[data-action=delete-alert]').first().click(); await vpage.waitForSelector('dialog[open]'); }
          else await vpage.locator(f.at).first().focus();
          let found = before || await until(async () => /applied once/.test(await text(vpage, dialog ? 'dialog [data-dialog-error]' : '#status')), 40000);
          if (dialog) { await vpage.waitForTimeout(1600); await vpage.click('dialog [data-action=dialog-cancel]'); }
          if (!before) await f.pick(name === 'alert' ? '9' : second);
          const lines = new Set(), look = async () => lines.add(await text(vpage, '#status').catch(() => ''));
          await WAYS[way](f.hash);
          if (before) { left = 0; found = await until(async () => { await look(); return /applied once/.test([...lines].join(' ')); }, 60000); }
          await until(async () => { await look(); return /not saved yet|has not been sent|did not send is still here/.test([...lines].join(' ')); }, 20000);
          await vpage.waitForTimeout(3500); await settled(vpage); await look();
          const x = {name, way, back, dialog, before, found, ids: ids(), kept: (await f.shown().catch(() => 'closed')) === want, says: /not saved yet|has not been sent|did not send is still here/.test([...lines].join(' ')), blames: /elsewhere|no longer|not kept/.test([...lines].join(' '))};
          if (f.was) { x.first = (await f.was()) === first; await vpage.click(f.send); await until(async () => (await text(vpage, '#status')).startsWith(f.done)); await quiet(); x.stored = (await f.was()) === second; }
          seen.push(x);
        };
        for (const name of ['settings', 'panel', 'alert', 'offer']) for (const way of Object.keys(WAYS)) await run(name, way);
        for (const [name, way] of [['settings', 'link'], ['settings', 'elsewhere'], ['panel', 'reload'], ['panel', 'elsewhere'], ['team', 'link']]) await run(name, way, {back: true});
        for (const [name, way] of [['settings', 'elsewhere'], ['settings', 'link'], ['settings', 'reload'], ['panel', 'elsewhere'], ['panel', 'link'], ['panel', 'reload'], ['team', 'link'], ['team', 'reload']]) await run(name, way, {back: true, before: true});
        await run('alert', 'elsewhere', {dialog: true});
        await go(vpage, '#/alerts'); await reload(vpage);
        const wrong = seen.filter(x => !(x.found && x.ids === 1 && x.kept && x.says && !x.blames && x.first !== false && x.stored !== false));
        check('U at ' + size + ' a value chosen after a lost save was found stays, is said not to be saved, and one press stores it (' + seen.length + ' cases); wrong: ' + (wrong.map(x => JSON.stringify(x)).join(' ') || 'none'), seen.length === 30 && !wrong.length);
        return seen.length + ' cases right.';
      });

      await step(vpage, 'At ' + size + ', on Settings choose a region and Save while every answer is lost; choose a time zone; the assistant saves another time zone; then reload.',
        'The page says that the region was saved once, and names the time zone as changed elsewhere.', async () => {
        await go(vpage, '#/settings'); await reload(vpage);
        const pickOther = (name, n) => vpage.$eval('select[name=' + name + ']', (s, k) => [...s.options].filter(o => !o.selected && o.value)[k].value, n);
        await vpage.selectOption('select[name=region_id]', await pickOther('region_id', 0));
        sent = []; left = 99; await vpage.click('[data-action=save-settings]');
        await until(async () => (await vpage.getAttribute('#status', 'data-code')) === 'not_known', 30000); await settled(vpage);
        const mineZone = await pickOther('time_zone', 0), theirsZone = await pickOther('time_zone', 1);
        await vpage.selectOption('select[name=time_zone]', mineZone);
        await assistant('account.update', {id: (await get('account.get')).account.account_id, patch: {time_zone: theirsZone}}); left = 0;
        await vpage.reload(); await until(async () => /applied once/.test(await text(vpage, '#status')), 40000); await quiet();
        const line = await text(vpage, '#status'), now = await vpage.inputValue('select[name=time_zone]'); await reload(vpage);
        check('U at ' + size + ' a reload that settles a lost save still names a value changed elsewhere: ' + JSON.stringify({line, now: now === theirsZone, ids: ids()}), /applied once/.test(line) && /“Time zone” was changed elsewhere/.test(line) && now === theirsZone && ids() === 1);
        return line;
      });

      await step(vpage, 'At ' + size + ', with Settings, a new alert, an alert\'s panel, the trade form and the Players search open and untouched, the assistant changes something; choose or type while the page is reading it. Then choose on each form, open another page and press Back before it is drawn; and once more, coming back while no request arrives, then press Try again or Refresh.',
        'What was chosen stays, with the focus, and the page says that something changed elsewhere. After Back it is there again, and the page says so, also when the page could not be loaded at first.', async () => {
        const seen = [], N = '[data-alert-form=new] ', E = '#alert-edit-form input[name=margin]', NEW = N + 'input[name=margin]', ZONE = 'select[name=time_zone]', WORDS = 'input[name=query]';
        let held = 0, late = 0, down = false;
        const holdReads = async r => { if (down && r.request().url().includes('/api/')) return r.abort().catch(() => {}); if (held && r.request().url().endsWith('/api/call') && !isWrite(r)) { late++; await new Promise(done => setTimeout(done, held)); } return r.fallback().catch(() => {}); };
        await vpage.route('**/*', holdReads);
        await go(vpage, '#/alerts'); await reload(vpage);
        const ruled = (await get('alerts.list')).alerts.map(a => a.team.team_id), free = (await vpage.$$eval(N + 'select[name=team_id] option', os => os.map(o => o.value))).filter(v => v && !ruled.includes(v));
        const own = free.pop(); await assistant('alerts.create', {kind: 'close_game', team_id: own, margin: 7});
        const id = (await get('alerts.list')).alerts.find(a => a.team.team_id === own).alert_id, typed = async (sel, words) => { await vpage.click(sel); await vpage.fill(sel, ''); await vpage.keyboard.type(words); };
        const FORMS = [
          ['#/settings', async () => { const v = await vpage.$eval(ZONE, s => [...s.options].find(o => !o.selected && o.value).value); await vpage.focus(ZONE); await vpage.selectOption(ZONE, v); return v; }, () => vpage.inputValue(ZONE)],
          ['#/alerts', async () => { await vpage.selectOption(N + 'select[name=kind]', 'close_game'); await typed(NEW, '13'); return 'close_game 13'; }, async () => await vpage.inputValue(N + 'select[name=kind]') + ' ' + await vpage.inputValue(NEW)],
          ['#/alerts/' + id, async () => { await typed(E, '12'); return '12'; }, () => vpage.inputValue(E)],
          ['#/trades', async () => { await vpage.locator('input[name=get]').nth(1).check(); await vpage.locator('input[name=give]').nth(1).check(); return '1 1'; }, async () => await count(vpage, 'input[name=give]:checked') + ' ' + await count(vpage, 'input[name=get]:checked')],
          ['#/players', async () => { await typed(WORDS, 'an'); return 'an'; }, () => vpage.inputValue(WORDS)]
        ];
        for (const [hash, pick, shown] of FORMS) {
          await go(vpage, hash); await reload(vpage); await vpage.evaluate(() => document.activeElement?.blur());
          held = 400; late = 0; await assistant('alerts.create', {kind: 'game_start', team_id: free.pop()});
          await until(async () => late >= 2);
          const want = await pick(), at = await vpage.evaluate(() => document.activeElement?.name);
          const told = await until(async () => /changed elsewhere/.test(await text(vpage, '#status')), 60000); held = 0; await vpage.waitForTimeout(1500);
          seen.push({hash, told, kept: (await shown().catch(() => 'gone')) === want, focus: (await vpage.evaluate(() => document.activeElement?.name)) === at});
          await reload(vpage);
          if (hash === '#/players') continue;
          const again = await pick(); held = 1500; await vpage.evaluate(() => { location.hash = '#/standings'; }); await vpage.waitForTimeout(500); await vpage.goBack(); await vpage.waitForTimeout(300); held = 0;
          const noted = await until(async () => /still here/.test(await text(vpage, '#status')), 60000); await settled(vpage);
          seen.push({hash, away: true, told: noted, kept: (await shown().catch(() => 'gone')) === again, focus: true});
          await reload(vpage);
          for (const button of ['retry', 'refresh']) {
            const last = await pick(); await go(vpage, '#/standings'); down = true; await vpage.goBack();
            await vpage.waitForSelector('[data-load-failed] [data-action=retry]', {timeout: 60000}); down = false;
            await vpage.click('[data-action=' + button + ']');
            const back = await until(async () => /^Up to date/.test(await text(vpage, '#status')), 60000); await settled(vpage);
            seen.push({hash, button, told: back && /still here/.test(await text(vpage, '#status')), kept: (await shown().catch(() => 'gone')) === last, focus: true});
            await reload(vpage);
          }
        }
        await vpage.unroute('**/*', holdReads);
        const wrong = seen.filter(x => !(x.told && x.kept && x.focus));
        check('U at ' + size + ' what is chosen while the page reads a change, before a quick Back, or before a page that could not be loaded, stays (' + seen.length + ' cases); wrong: ' + (wrong.map(x => JSON.stringify(x)).join(' ') || 'none'), seen.length === 17 && !wrong.length);
        return seen.length + ' cases right.';
      });

      await step(vpage, 'At ' + size + ', add an alert while no request arrives; Infra resets the run; then delete another alert from the page as it still is, before it has checked for changes, and once more with the dialog open for 8 s after the reset. A third time, press nothing.',
        'The second press is not sent, and nothing of the old page is stored. The page says that the records started over and shows them as they are, also when nothing is pressed.', async () => {
        const seen = [];
        for (const wait of [0, 8000, 'no press']) {
          const pressed = wait !== 'no press';
          await go(vpage, '#/alerts'); await reload(vpage);
          const ruled = (await get('alerts.list')).alerts.map(a => a.team.name), N = '[data-alert-form=new] select[name=team_id]';
          await vpage.selectOption(N, {label: (await vpage.$$eval(N + ' option', os => os.filter(o => o.value).map(o => o.text))).filter(name => !ruled.includes(name)).at(-1)});
          sent = []; mode = 'lost'; await vpage.click('[data-action=add-alert]');
          await until(async () => ['connection_lost', 'not_known'].includes(await vpage.getAttribute('#status', 'data-code')), 40000); await settled(vpage);
          const open = async () => { await vpage.locator('[data-action=delete-alert]').first().click(); await vpage.waitForSelector('dialog[open]'); };
          if (wait === 8000) await open();
          // Without its check the page cannot draw the fresh records before the press.
          if (!wait) await vpage.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
          const r = await v.infra.call('env.reset', {expected_version: await v.version()}); assert.equal(r.status, 'ready', JSON.stringify(r));
          mode = null; sent = []; const before = JSON.stringify((await get('alerts.list')).alerts);
          if (wait === 8000) await vpage.waitForTimeout(wait); else if (!wait) await open();
          if (pressed) await vpage.click('dialog [data-action=dialog-ok]');
          await until(async () => /started over/.test(await text(vpage, '#status')), 30000); await quiet();
          await vpage.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
          const shown = await until(async () => await count(vpage, '[data-action=delete-alert]') === JSON.parse(before).length, 20000);
          seen.push({wait, shown, sent: sent.map(x => x.name), same: JSON.stringify((await get('alerts.list')).alerts) === before, line: await text(vpage, '#status')});
        }
        await reload(vpage);
        check('U at ' + size + ' after a lost change and a reset, a press on the old page is not sent, and the page says that the records started over: ' + JSON.stringify(seen), seen.every(x => !x.sent.includes('tallyhorn.alerts.delete') && x.same && x.shown && /started over/.test(x.line)));
        return seen.map(x => x.line).join(' | ');
      });

      await step(vpage, 'At ' + size + ', choose a team on Settings and leave, then choose a time zone there; Tallyhorn\'s records start over.', 'The choices made on the old records are gone, and the page says so.', async () => {
        await go(vpage, '#/settings');
        const box = vpage.locator('input[name=favorite_team]:not(:checked)').last(), id = await box.getAttribute('value');
        await box.check(); await go(vpage, '#/standings'); await go(vpage, '#/alerts');
        await vpage.selectOption('[data-alert-form=new] select[name=kind]', 'game_start'); await vpage.evaluate(() => document.activeElement.blur());
        const r = await v.infra.call('env.reset', {expected_version: await v.version()}); assert.equal(r.status, 'ready', JSON.stringify(r));
        const said = await until(async () => /started over/.test(await text(vpage, '#status')), 20000), line = await text(vpage, '#status');
        const kind = await vpage.inputValue('[data-alert-form=new] select[name=kind]');
        await go(vpage, '#/settings');
        check('U at ' + size + ' choices not sent are gone after the records start over: ' + line, said && kind === 'game_final' && !await vpage.isChecked('input[name=favorite_team][value="' + id + '"]') && !/still here/.test(await text(vpage, '#status')));
        return line;
      });
      await vpage.close();

      // Another account's link in the same tab: the Host stops, and one for the second account starts at the same address.
      const first = await host('browser-tallyhorn-tab-' + vp.width), tab = await open(first, vp), port = Number(new URL(first.url).port);
      tab.expected.push(/net::ERR_FAILED|ERR_ABORTED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE|Failed to load resource|status of 40[13]/);
      await step(tab, 'At ' + size + ', on Ines\'s account leave choices on Settings and Trades and choose an alert. Open the same link again: the choices are still there. Add the alert while its answers are lost; then open the second account\'s link in the same tab. Then Back, and Settings and Alerts.',
        'The second account sees nothing of the first: no name, choice, message or request. A change of the first account is never sent.', async () => {
        sent = []; mode = null; left = 0; await catchCalls(tab);
        await go(tab, '#/settings'); await tab.locator('input[name=favorite_team]:not(:checked)').last().check(); await tab.selectOption('select[name=region_id]', {index: 3});
        await go(tab, '#/trades'); await tab.locator('input[name=give]').first().check(); await go(tab, '#/alerts');
        await tab.selectOption('[data-alert-form=new] select[name=kind]', 'close_game'); await tab.selectOption('[data-alert-form=new] select[name=team_id]', {label: 'Utah Jazz'}); await tab.fill('[data-alert-form=new] input[name=margin]', '13');
        await tab.goto(first.accessUrl); await tab.waitForFunction(() => document.querySelector('#app')?.dataset.rendered === '#/scores' && document.querySelector('#app').getAttribute('aria-busy') === 'false'); await go(tab, '#/alerts');
        const same = await tab.inputValue('[data-alert-form=new] input[name=margin]');
        left = 99; await tab.click('[data-action=add-alert]');
        await tab.waitForSelector('#status[data-code=not_known]'); await settled(tab);
        await tab.evaluate(() => { document.querySelector('#app').dataset.autoRefresh = 'off'; });
        const kept = await tab.evaluate(() => sessionStorage.length);
        await first.close();
        const second = await startTallyhorn({run: 'browser-tallyhorn-tab-second-' + vp.width, port, account: 'noa'}); hosts.push(second);
        sent = []; left = 0;
        await tab.goto(second.accessUrl);
        await tab.waitForFunction(() => document.querySelector('#app')?.dataset.rendered === '#/scores' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 60000}); await tab.waitForTimeout(4500); await settled(tab);
        await tab.evaluate(() => { delete document.querySelector('#app').dataset.autoRefresh; });
        const now = {line: await text(tab, '#status'), who: await text(tab, '.th-account'), stored: await tab.evaluate(() => sessionStorage.length), sent: sent.length};
        await act(tab, () => tab.goBack()); await settled(tab);
        now.afterBack = await tab.evaluate(() => location.hash + ' ' + (document.querySelector('[data-alert-form=new] input[name=margin]')?.value ?? ''));
        await go(tab, '#/settings');
        now.settings = !/still here|kept/.test(await text(tab, '#status'));
        const own = new Client('tallyhorn', 'agent', second.run, second.stateDir, 'tallyhorn-browser-second-agent', {registry: second.registry}); await own.initialize(); clients.push(own);
        const account = (await own.call('tallyhorn.account.get', {})).account;
        now.region = (await tab.inputValue('select[name=region_id]')) === account.region.region_id;
        now.teams = (await tab.$$eval('input[name=favorite_team]:checked', xs => xs.map(x => x.value).sort().join())) === account.favorite_teams.map(t => t.team_id).sort().join();
        await go(tab, '#/alerts');
        now.alert = await tab.inputValue('[data-alert-form=new] select[name=kind]'); now.alerts = (await own.call('tallyhorn.alerts.list', {})).alerts.some(a => a.team.name === 'Utah Jazz' && a.margin === 13);
        now.back = !/Ines/.test(await tab.evaluate(() => document.body.innerText)); now.sentLater = sent.length;
        check('U at ' + size + ' another account\'s link in the same tab shows and sends nothing of the first account: ' + JSON.stringify(now),
          same === '13' && kept === 1 && now.line === 'Up to date.' && /Noa/.test(now.who) && now.afterBack === '#/alerts 5' && now.stored === 0 && now.settings && now.region && now.teams && now.alert === 'game_final' && !now.alerts && now.back && now.sentLater === 0);
        return JSON.stringify(now);
      });

      // A write still on its way when another run's or another account's link is opened in the same tab.
      await step(tab, 'At ' + size + ', press Drop, Add, Send offer and Add alert, each on a run of its own, and keep the request on its way; open the link of another run, or of the second account, in the same tab, whose page takes 4 s to load; meanwhile the request is lost, which the page answers by sending it again, or (once) goes on. The other run of the same account has the same name and fresh data, and its first read fails, so Try again is pressed. Then open the same run\'s link again while an answer is out.',
        'Nothing is sent or resent into the other run or account, its page says nothing of it, and neither does the old page while the new one loads. The same run\'s link settles the change.', async () => {
        const seen = [];
        const CASES = [
          ['Drop', '#/team', async t => { await t.locator('tr[data-slot=bench] [data-action=drop]').first().click(); await t.click('dialog [data-action=dialog-ok]'); }, 'ines'],
          ['Add', '#/players', async t => { await t.locator('[data-available] [data-action=add]').first().click(); }, 'ines'],
          ['Send offer', '#/trades', async t => { await t.locator('input[name=give]').first().check(); await t.locator('input[name=get]').first().check(); await t.click('[data-action=propose]'); }, 'ines'],
          ['Add alert', '#/alerts', async t => { await t.selectOption('[data-alert-form=new] select[name=team_id]', {label: 'Utah Jazz'}); await t.click('[data-action=add-alert]'); }, 'noa'],
          ['Add alert, request goes on', '#/alerts', async t => { await t.selectOption('[data-alert-form=new] select[name=team_id]', {label: 'Utah Jazz'}); await t.click('[data-action=add-alert]'); }, 'noa'],
          ['Add alert, same run', '#/alerts', async t => { await t.selectOption('[data-alert-form=new] select[name=team_id]', {label: 'Utah Jazz'}); await t.click('[data-action=add-alert]'); }, null]
        ];
        const stateOf = async c => JSON.stringify([(await c.call('tallyhorn.alerts.list', {})).alerts.map(a => a.team.name + a.kind), ...((await c.call('tallyhorn.account.get', {})).account.fantasy_team ? [(await c.call('tallyhorn.fantasy.roster.get', {})).roster.players.map(p => p.player_id), (await c.call('tallyhorn.fantasy.trades.list', {})).offers.length] : [])]);
        for (const [i, [name, hash, run, next]] of CASES.entries()) {
          const one = await host('browser-tallyhorn-way-' + vp.width + '-' + i), t = await open(one, vp), at = Number(new URL(one.url).port), out = [];
          t.expected.push(/net::ERR_FAILED|ERR_ABORTED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE|Failed to load resource|status of 40[0-9]/);
          if (name === 'Add') { const c = (await one.read('tallyhorn.fantasy.lineup.get')).lineup.bench[0]; await one.agent.call('tallyhorn.fantasy.roster.drop', {id: c.player_id, expected_version: await one.version(), request_id: 'way-1'}); }
          let letGo = null; const gate = new Promise(done => { letGo = done; });
          await t.route('**/api/call', async r => { if (!isWrite(r)) return r.continue().catch(() => {}); out.push(r.request().postDataJSON()); if (out.length > 1) return r.continue().catch(() => {}); if (!next) await r.fetch(); await gate; return name.endsWith('goes on') ? r.continue().catch(() => {}) : r.abort().catch(() => {}); });
          await go(t, hash);
          const before = await stateOf(one.agent);
          await run(t); for (const end = Date.now() + 15000; !out.length && Date.now() < end;) await t.waitForTimeout(100);
          let two = null, link = one.accessUrl;
          if (next) { await one.close(); two = await startTallyhorn({run: next === 'ines' ? one.run : 'browser-tallyhorn-way-next-' + vp.width + '-' + i, port: at, account: next}); hosts.push(two); link = two.accessUrl; }
          const client = two ? new Client('tallyhorn', 'agent', two.run, two.stateDir, 'tallyhorn-browser-way-agent', {registry: two.registry}) : null;
          if (client) { await client.initialize(); clients.push(client); }
          const start = client ? await stateOf(client) : null;
          // The new page takes 4 s to load; the request is let go meanwhile, and the old page says and shows nothing more.
          // For another run of the same account, the first read of the account after that fails.
          let fresh = false, fails = next === 'ines' ? 1 : 0, failed = 0;
          if (next) await t.route('**/*', async r => { if (r.request().isNavigationRequest()) { await new Promise(done => setTimeout(done, 4000)); fresh = true; } else if (fresh && fails > 0 && r.request().url().endsWith('/api/call') && r.request().postDataJSON()?.name === 'tallyhorn.account.get') { fails--; failed++; return r.abort().catch(() => {}); } return r.fallback().catch(() => {}); });
          // What the old page shows is noted from inside it, in the tab's session storage, until it is replaced.
          await t.evaluate(() => {
            const note = () => { const all = JSON.parse(sessionStorage.getItem('test-words') || '[]'), now = [document.querySelector('#status').textContent, document.querySelector('#page').innerText, document.querySelector('dialog')?.open ? 'dialog' : ''].join(' / ').slice(0, 200); if (all[all.length - 1] !== now) sessionStorage.setItem('test-words', JSON.stringify([...all, now])); };
            sessionStorage.removeItem('test-words'); new MutationObserver(note).observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true}); window.testNotes = setInterval(() => { note(); sessionStorage.setItem('test-looks', String(Number(sessionStorage.getItem('test-looks') || 0) + 1)); }, 100);
          });
          await t.goto(link); await new Promise(done => setTimeout(done, next ? 1500 : 500));
          letGo();
          // The page that could not read the account says so and offers Try again.
          if (next === 'ines') { await t.waitForSelector('[data-load-failed] [data-action=retry]', {timeout: 30000}); await t.click('[data-action=retry]'); }
          await t.waitForFunction(() => document.querySelector('#app')?.dataset.rendered === '#/scores' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 60000});
          await t.waitForTimeout(5000); await settled(t);
          let mine = one.agent;
          if (next) {   // the first run's Host has stopped: its stored state is opened again to read it
            const back = await startTallyhorn({run: one.run, stateDir: one.stateDir}); hosts.push(back);
            mine = new Client('tallyhorn', 'agent', back.run, back.stateDir, 'tallyhorn-browser-way-first', {registry: back.registry}); await mine.initialize(); clients.push(mine);
          }
          const [words, looks] = await t.evaluate(() => [JSON.parse(sessionStorage.getItem('test-words') || '[]'), Number(sessionStorage.getItem('test-looks') || 0)]), from = words.findIndex(w => /^Loading… \//.test(w)), old = from < 0 ? words : words.slice(from);
          const line = await text(t, '#status'), first = await stateOf(mine), later = client ? await stateOf(client) : null;
          seen.push({name, old, looks, failed, writes: out.length, first: first !== before, other: start !== later, line});
          await t.close();
        }
        check('U at ' + size + ' a write on its way never reaches the next run or account, and the same run\'s link settles it: ' + JSON.stringify(seen),
          seen.slice(0, 3).every(x => x.failed === 1) && seen.slice(0, 5).every(x => x.looks > 25 && x.old.length === 1 && x.old[0] === 'Loading… / Loading… / ' && x.writes === 1 && !x.first && !x.other && !/applied once|Try again|session has ended/.test(x.line)) && seen[5].first && /applied once/.test(seen[5].line));
        return seen.map(x => x.name + ': ' + x.line).join(' | ');
      }, {shot: false});
      await tab.close();
    }

    await playersPart();
    await questionsPart();

    const scanned = report.visible_scan, hits = kinds => scanned.hits.filter(x => kinds.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone with its abbreviation: no UTC, GMT, Z-suffixed or raw ISO time',
      scanned.states >= 40 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows a Tallyhorn ID in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
    // The empty-value scan finds what it looks for, and only that, before its result is trusted.
    const flagged = s => [...s.matchAll(EMPTY_VALUE)].length > 0;
    check('The empty-value scan flags null, undefined, NaN, [object Object] and Invalid Date where a value belongs, and not words that contain them',
      ['AVG null', 'undefined PTS', 'NaN%', '[object Object]', 'Invalid Date', '(null)'].every(flagged) && !['Nullarbor', 'nullable', 'Nanaimo', 'undefinedness', 'non-null'].some(flagged));
    check('No page state shows null, undefined, NaN, [object Object] or Invalid Date where a value belongs (' + scanned.states + ' states, every route included)', hits(['empty-value']).length === 0);
    check('No page state uses the wording the reviewers ruled out ("invented", "stand-in"; ' + scanned.states + ' states, every route included)', hits(['wording']).length === 0);
    check('No page state names the platform behind it (Host, runtime, Core, MCP, tools, seeds, fixtures, synthetic or demo data, the environment, agents, an access link or a printed link; ' + scanned.states + ' states, every route included)', hits(['platform-words']).length === 0);
    check('No page state shows Core\'s or the Host\'s own words ("App handler failed", internal_error, "MCP request …", "Invalid request token" and the like; ' + scanned.states + ' states, every route included)', hits(['core-words']).length === 0);
    await classifyFailures();
    const unexpected = report.console.filter(x => !x.expected), rec = kind => report.expected_failures.recovered.filter(x => x.kind === kind).reduce((s, x) => s + x.count, 0);
    check('No unexpected console errors, CSP warnings, page errors or failed requests (expected: ' + report.expected_failures.provoked + ' provoked by a step; ' + rec('lock') + ' lock, ' + rec('host-403') + ' Host 403, ' + rec('tool-list') + ' tool-list and ' + rec('timeout') + ' timeout answers that the page retried and recovered from)', unexpected.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
    const last = pages.at(-1);
    if (last) {
      report.failure = await last.evaluate(() => ({route: location.hash, status: document.querySelector('#status')?.textContent, code: document.querySelector('#status')?.dataset.code || null,
        busy: document.querySelector('#app')?.getAttribute('aria-busy'), renders: document.querySelector('#app')?.dataset.renders})).catch(() => null);
      await last.screenshot({path: path.join(out, 'failure.jpg'), type: 'jpeg', quality: 70}).catch(() => {});
    }
  } finally {
    report.finished_at = new Date().toISOString();
    for (const cl of clients) await cl.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();
