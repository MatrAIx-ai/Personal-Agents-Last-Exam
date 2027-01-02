#!/usr/bin/env node
'use strict';
// Browser acceptance for Turnrow's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on the same run;
// incoming events and clock moves go through a separate Infra client, as the outside world would send them. Writes an
// ordered, annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root, then
// `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/turnrow/tests/browser.cjs [--out DIR]
// (the committed evidence: --out apps/turnrow/evidence; the default is .artifacts/turnrow-web/)
// TURNROW_BROWSER_CHANNEL=chrome drives the installed Google Chrome instead of Playwright's own Chromium;
// TURNROW_TEST_PORT_BASE=<port> puts the Web Hosts on that port and the next nine.
// The report names the code hash (dev/code-hash.cjs: the package without its evidence/ folder, which this run writes
// into) and the commit of that code; the runs' state is kept in a temporary folder and removed at the end.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startTurnrow} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {codeDigest} = require('../dev/code-hash.cjs');
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/turnrow-web'));
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const data = file => load('data/evaluation/' + file);
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const git = args => {try {return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim();} catch {return null;}};
// The code: the package without its top-level evidence/ folder.
const CODE = ['--', '.', ':(exclude)evidence'];
// The account's zone comes from turnrow.account.get; the page shows every time there, formatted as below. The browser
// runs in another zone (TIMEZONE) to prove it is unused.
const ACCOUNT_ZONE = data('seed.json').time_zone;
const zoned = options => new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, ...options});
const partsOf = (options, iso) => Object.fromEntries(zoned(options).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
// The zone's abbreviation as the page writes it: CET or CEST (British English names European zones; American English
// gives only an offset).
const zoneAbbr = iso => new Intl.DateTimeFormat('en-GB', {timeZone: ACCOUNT_ZONE, timeZoneName: 'short'}).formatToParts(new Date(iso)).find(x => x.type === 'timeZoneName').value;
const shownTime = iso => {const p = partsOf({year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true}, iso); return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + zoneAbbr(iso);};
// An instant as a datetime-local picker holds it in the account's zone: "2026-12-11T19:00".
const wallIn = iso => {const p = partsOf({year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}, iso); return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;};
const shownHour = iso => {const p = partsOf({hour: 'numeric', minute: '2-digit', hour12: true}, iso); return p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + zoneAbbr(iso);};
const ZONE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) (CET|CEST)$/;
const wallDay = iso => {const p = partsOf({year: 'numeric', month: '2-digit', day: '2-digit'}, iso); return p.year + '-' + p.month + '-' + p.day;};
const money = c => '€' + (c / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
// A count with its noun in the singular or plural, for the observed texts ("1 price entry", "2 price entries").
const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
// Every Turnrow record ID carries one of these prefixes; the seeds' own IDs are counted to show the pattern covers
// them. Seat codes ("PR-6-9", "25-10-5") of every seeded section, and the Volksoper's two-letter section codes, are
// watched as well: the page names seats and sections as a fan reads them ("Parkett rechts · Row 6 · Seats 9–10").
const PREFIX = /(?<![A-Za-z0-9-])((?:show|venue|mkt|lst|sale|pur|clm|alt|led|tk|ntc|acct|person|payout|penalty)-[a-z0-9][a-z0-9-]*)/;
const SECTION_IDS = [...new Set([data('seed.json'), load('examples/task-data/seed.json')].flatMap(x => x.venues.flatMap(v => v.sections.map(c => c.section_id))))];
const SECTION_NAME = new Map([data('seed.json'), load('examples/task-data/seed.json')].flatMap(x => x.venues.flatMap(v => v.sections.map(c => [c.section_id, c.name]))));
const SEAT_CODE = new RegExp('(?<![A-Za-z0-9-])((?:' + [...SECTION_IDS].sort((x, y) => y.length - x.length).join('|') + ')-[A-Z0-9]{1,3}-[1-9]\\d{0,3}|PR|PL|LR|LL|BR|BL|GR|GL)(?![A-Za-z0-9-])');
// Seats as the page writes them: "Parkett rechts · Row 6 · Seats 9–10".
const fanSeats = ids => {
  const [section, row] = ids[0].split('-'), nums = ids.map(x => Number(x.split('-')[2])).sort((x, y) => x - y), runs = [];
  for (const k of nums) {const last = runs.at(-1); if (last && k === last[1] + 1) last[1] = k; else runs.push([k, k]);}
  return SECTION_NAME.get(section) + ' · Row ' + row + ' · ' + (nums.length === 1 ? 'Seat ' : 'Seats ') + runs.map(([x, y]) => x === y ? String(x) : x + '–' + y).join(', ');
};
const IDS = (() => {
  const ids = new Set();
  for (const seed of [data('seed.json'), load('examples/task-data/seed.json')]) {
    ids.add(seed.account_id);
    for (const [kind, key] of [['shows', 'show_id'], ['venues', 'venue_id'], ['market_listings', 'listing_id'], ['wallet', 'ticket_id'], ['listings', 'listing_id'], ['sales', 'sale_id'],
      ['purchases', 'purchase_id'], ['claims', 'claim_id'], ['alerts', 'alert_id'], ['ledger', 'entry_id'], ['notices', 'notice_id']]) for (const r of seed[kind] || []) ids.add(r[key]);
  }
  for (const b of [data('binding.json'), load('examples/task-data/binding.json')]) {for (const p of b.people || []) ids.add(p.person_id); for (const a of b.accounts || []) ids.add(a.account_id);}
  return [...ids];
})();

const SC = 'show-haensel-und-gretel-1212', SJ = 'show-hertha-darmstadt-1212', GO = 'show-chicago-1204', WP = 'show-ronja-raeubertochter-1218';
const event = id => load('examples/events.json').find(e => e.event_id === id);

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/^[a-z]+\d.*\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const channel = process.env.TURNROW_BROWSER_CHANNEL, browser = await chromium.launch({headless: true, ...(channel ? {channel} : {})});
  const report = {
    schema: 'turnrow.browser-acceptance.v1', app_id: 'turnrow', code_sha256: codeDigest(pkg),
    code_commit: git(['log', '-1', '--format=%H', ...CODE]), code_tree_clean: git(['status', '--porcelain', ...CODE]) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: (channel === 'chrome' ? 'Google Chrome ' : channel ? channel + ' ' : 'Chromium ') + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, account_time_zone: ACCOUNT_ZONE, dataset_clock: data('clock.json').initial_time,
    account: data('seed.json').account_id, started_at: new Date().toISOString(), runs: {}, checks: [], sequences: [], console: [], mcp_confirmations: 0,
    visible_scan: {states: 0, ids_watched: IDS.length, ids_matching_pattern: IDS.filter(id => PREFIX.test(id)).length, times_seen: 0, hits: []}, icon_requests: {}, passed: false,
  };
  const hosts = [], clients = [], pages = [], planted = new WeakSet(), stateRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'turnrow-browser-'));
  // A failed check names what was seen, when the caller says.
  const check = (name, value, seen) => {assert.ok(value, name + (seen === undefined ? '' : ' — seen: ' + JSON.stringify(seen))); report.checks.push(name);};
  let seq;
  const sequence = (id, title, reference) => {seq = {id, title, reference, steps: []}; report.sequences.push(seq);};
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and the values of
  // text inputs must hold no UTC, GMT, Z-suffixed or raw ISO time, no clock time without CET or CEST, no Turnrow record
  // ID and no seat or section code; every shown <time> must be in the account zone's format.
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      // The Picture credits page names each Commons file by its own title (a photographer's file name, such as
      // "... Brussels 8-1-17.jpg"); those link texts are third-party names, not Turnrow's, and are left out of the scan.
      let body = document.body.innerText;
      for (const a of document.querySelectorAll('a[href^="https://commons.wikimedia.org/"]')) if (a.textContent.trim()) body = body.split(a.textContent.trim()).join(' ');
      const texts = [body];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(n.getAttribute(a));
      // datetime-local inputs hold an ISO wall time that the browser shows in its own date format; their labels name
      // the account's zone. Checkbox and radio values are never shown.
      for (const n of document.querySelectorAll('input,textarea')) if (!['datetime-local', 'checkbox', 'radio', 'hidden'].includes(n.type)) texts.push(n.value);
      const ids = [...document.querySelectorAll('input[type=checkbox],input[type=radio]')].map(n => n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent, n.value);
      return {texts, ids, times: [...document.querySelectorAll('time')].filter(shown).map(t => t.textContent.trim())};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    const near = (t, m) => '"' + t.slice(Math.max(0, m.index - 30), m.index + m[1].length + 30).replace(/\s+/g, ' ') + '"';
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\bIST\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:CET|CEST)\b)/g)) hit('time-without-zone', m[0]);
      for (const m of t.matchAll(new RegExp(PREFIX.source, 'g'))) hit('id', m[1] + ' in ' + near(t, m));
      for (const m of t.matchAll(new RegExp(SEAT_CODE.source, 'g'))) hit('seat-or-section-code', m[1] + ' in ' + near(t, m));
      // Words of the test setup, never Turnrow's: the Host, the runtime, the tools, the data's origin, an access link.
      for (const m of t.matchAll(/\b(Host|runtime|Core|MCP|tools?|seed|fixtures?|synthetic|demo|fictional|invented|stand[ -]in|environment|agents?|access link|printed)\b|#access=/gi)) hit('setup-word', (m[1] || m[0]) + ' in ' + near(t, {index: m.index, 1: m[0]}));
    }
    for (const v of seen.ids) if (PREFIX.test(v)) hit('id-in-input-value', v);
    for (const t of seen.times) if (!ZONE_TIME.test(t)) hit('time-format', t);
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length;
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const before = report.mcp_confirmations; let observed, failure = null;
    try {observed = await observe();} catch (e) {failure = e;}
    const refusedByHost = unheard.splice(0);
    if (refusedByHost.length) throw Error('A request this step counted as applied was refused by the Host: ' + refusedByHost.join('; ') + (failure ? ' (then: ' + failure.message + ')' : ''));
    if (failure) throw failure;
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    await scan(page, seq.id + '-' + n);
    if (shot) await page.screenshot({path: path.join(out, file)});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/', mcp_calls: report.mcp_confirmations - before});
  }
  // One run: the Host, an independent Agent MCP client and an Infra client, all on the same run state.
  async function host(run, opts = {}) {
    // Each run keeps its state in a temporary folder, fresh for every test run and removed at the end.
    const stateDir = path.join(stateRoot, run);
    fs.rmSync(stateDir, {recursive: true, force: true}); fs.mkdirSync(stateDir, {recursive: true});
    // TURNROW_TEST_PORT_BASE=8810 keeps each Host on its own fixed port from there (the default is a free port).
    const h = await startTurnrow({run, stateDir, ...(process.env.TURNROW_TEST_PORT_BASE ? {port: Number(process.env.TURNROW_TEST_PORT_BASE) + hosts.length} : {}), ...opts});
    hosts.push(h);
    const agent = new Client('turnrow', 'agent', run, h.stateDir, 'turnrow-browser-independent', {registry: h.registry});
    const infra = new Client('turnrow', 'infra', run, h.stateDir, 'turnrow-browser-world', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    const counted = client => ({call: async (name, args) => {report.mcp_confirmations++; return client.call(name, args);}});
    const version = async () => (await agent.call('turnrow.account.get')).version;
    let n = 0;
    const world = {
      apply: async e => {const r = await infra.call('env.apply_event', {expected_version: await version(), event: e}); assert.equal(r.status, 'committed', 'event ' + e.event_id + ': ' + r.status + ' ' + (r.message || '')); return r;},
      advance: async to => {const r = await infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++n)}); assert.equal(r.status, 'committed', 'advance: ' + r.status + ' ' + (r.message || '')); return r;},
      // Core's env.reset: the run goes back to the loaded account (records made since are gone) and the epoch moves on.
      reset: async () => {const r = await infra.call('env.reset', {expected_version: await version()}); assert.equal(r.status, 'ready', 'reset: ' + r.status + ' ' + (r.message || '')); return r;},
      // Core's env.load_seed: Ines's dataset loaded again, as the launcher loads it at the dataset clock, with the given
      // access policies (records made since are gone); `seed` and `dataset` replace the dataset's own when given.
      load: async (policies, {seed = data('seed.json'), dataset = data('dataset.json')} = {}) => {
        const r = await infra.call('env.load_seed', {expected_version: await version(), request_id: run + '-load-' + (++n), data: seed, binding: data('binding.json'), policies,
          bundle: {dataset, catalog: load('contribution/assets.catalog.json'), blobs: {}}, virtual_now: data('clock.json').initial_time});
        assert.equal(r.status, 'ready', 'load: ' + r.status + ' ' + (r.message || '')); return r;
      },
    };
    const write = async (name, args) => {report.mcp_confirmations++; return agent.call(name, {...args, expected_version: await version(), request_id: run + '-independent-' + (++n)});};
    report.runs[run] = {account: opts.account || 'ines', profile: opts.profile || 'sandbox', clock: opts.clock || null};
    return {...h, agent: counted(agent), world, write};
  }
  // A picture that does not load is a failure: every /img/ request must answer 200. The test's own loads and reloads
  // (pg.navigating) abort what the page still had in flight (net::ERR_ABORTED): those are counted apart, in
  // report.aborted_by_navigation, and never as a failed picture; any other failed picture fails the run.
  // Every other file the page loads (the page, its scripts and styles, its icon) must answer 200 too: a 4xx or 5xx is a
  // failure, /favicon.ico included (the page names its icon, /favicon.svg, so the browser asks for nothing else). The
  // business calls and the session exchange are classified apart (classify(), below; r1).
  function watchPictures(pg, run) {
    pg.on('response', r => {
      const where = new URL(r.url()).pathname;
      if (/^\/favicon\./.test(where)) report.icon_requests[where + ' ' + r.status()] = (report.icon_requests[where + ' ' + r.status()] || 0) + 1;
      if (r.status() >= 400 && !/\/img\//.test(where) && !['/api/call', '/api/tools', '/session'].includes(where)) report.console.push({run, page: pg.trId, type: 'resource', text: where + ' answered ' + r.status(), expected: false});
    });
    pg.on('response', r => {if (/\/img\//.test(new URL(r.url()).pathname)) {report.image_requests = (report.image_requests || 0) + 1; if (r.status() !== 200) report.console.push({run, type: 'image', text: 'image request ' + r.url() + ' answered ' + r.status(), expected: false});}});
    pg.on('requestfailed', r => {
      if (!/\/img\//.test(new URL(r.url()).pathname)) return;
      if (pg.navigating && /ERR_ABORTED/.test(r.failure()?.errorText || '')) {report.aborted_by_navigation = (report.aborted_by_navigation || 0) + 1; return;}
      report.console.push({run, type: 'image', text: 'image request failed ' + r.url(), expected: false});
    });
  }
  async function open(h, viewport = DESKTOP) {
    const context = await browser.newContext({viewport, timezoneId: TIMEZONE});
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    // A request still held back when its page closes ends with the page; any other error of a route is an error.
    const {route, unroute} = page, ends = new Map();
    page.route = (url, handler, options) => {
      const quiet = async (...args) => {try {return await handler(...args);} catch (e) {if (!page.isClosed() && !/has been closed/.test(e.message)) throw e;}};
      ends.set(handler, quiet); return route.call(page, url, quiet, options);
    };
    page.unroute = (url, handler) => unroute.call(page, url, handler && (ends.get(handler) || handler));
    page.expected = [];
    pages.push(page); page.trId = pages.length;
    page.on('console', m => {if (['error', 'warning'].includes(m.type())) report.console.push({run: h.run, page: page.trId, type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))});});
    page.on('pageerror', e => report.console.push({run: h.run, page: page.trId, type: 'pageerror', text: e.message, expected: false}));
    // Every business call and tool-list read is recorded with its answer, so that a refusal can be matched with the
    // page's later retry of the same call (classify(), at the end). The tools of the last /api/tools answer are the
    // tools the page discovered.
    page.calls = []; page.discovered = new Set();
    page.on('response', r => {
      const where = new URL(r.url()).pathname;
      if (!['/api/call', '/api/tools'].includes(where)) return;
      let sent = null; try {sent = where === '/api/call' ? r.request().postDataJSON() : null;} catch {/* not JSON */}
      const c = {run: h.run, path: where, tool: sent?.name || null, key: sent ? JSON.stringify(sent) : 'GET ' + where, status: r.status(), planted: planted.has(r.request()),
        discovered: !!sent && page.discovered.has(sent.name), provoked: page.expected.some(x => x.test('status of ' + r.status() + ' (' + r.statusText() + ')'))};
      page.calls.push(c);
      if (where === '/api/tools' && r.ok()) c.done = r.json().then(x => {page.discovered = new Set(x.tools.map(t => t.name));}, () => {});
      else if (!r.ok()) c.done = r.json().then(x => {c.error = String(x.error || '');}, () => {c.error = '';});
    });
    watchPictures(page, h.run);
    page.navigating = true;
    try {await page.goto(h.accessUrl); await after(page, 0);} finally {page.navigating = false;}
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up and
  // the page is no longer busy.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) {const n = await renders(page); await action(); await after(page, n);}
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  const statusIs = (page, text) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), text).then(() => settled(page));
  const refused = (page, code) => page.waitForSelector('#status[data-code=' + code + ']').then(() => settled(page));
  const write = async (page, selector, done) => {await act(page, () => page.click(selector)); await statusIs(page, done);};
  const click = (page, selector) => act(page, () => page.click(selector));
  const nav = (page, hash) => act(page, () => page.evaluate(h => {if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h;}, hash));
  const tab = (page, name) => click(page, '.tr-nav [data-tab=' + name + ']');
  // A new access link put in the address of an open tab: done when the page has loaded afresh, or drawn itself anew, and shows Explore.
  // `meanwhile` runs a second after the link was opened.
  async function openLink(page, url, meanwhile) {
    page.navigating = true;
    try {
      await page.evaluate(u => {const a = document.querySelector('#app'); a.dataset.before = a.dataset.renders; location.href = u;}, url);
      if (meanwhile) {await page.waitForTimeout(1000); meanwhile();}
      await page.waitForFunction(() => {const a = document.querySelector('#app'); return a && a.dataset.renders && a.dataset.before !== a.dataset.renders && a.dataset.view === 'explore' && a.getAttribute('aria-busy') === 'false';});
    } finally {page.navigating = false;}
  }
  // A request that Turnrow is to apply while the page gets no answer. An answer of the Host other than 200 means that it
  // may not have been applied: the step that asked for it fails with that answer's text, never with a later symptom.
  const unheard = [];
  async function applies(route) {
    const answer = await route.fetch();
    if (answer.status() !== 200) unheard.push(route.request().postDataJSON().name + ': the Host answered ' + answer.status() + ' ' + (await answer.text()).slice(0, 300));
    return answer;
  }
  const dialog = page => page.waitForSelector('dialog[open]');
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  // The header's account picture: the default silhouette for every account, shown at 32 px once loaded, its alt text
  // naming what it shows and the account.
  const avatarOf = async pg => {
    await pg.waitForFunction(() => {const i = document.querySelector('.tr-top img.tr-avatar'); return i && !i.hidden && i.complete && i.naturalWidth > 0;}, null, {timeout: 5000}).catch(() => {});
    return pg.locator('.tr-top img.tr-avatar').evaluate(i => ({shown: !i.hidden, size: [i.getBoundingClientRect().width, i.getBoundingClientRect().height], loaded: i.complete && i.naturalWidth > 0,
      src: new URL(i.src, location.href).pathname, alt: i.alt}));
  };
  const avatarOk = (x, name) => x.shown && x.loaded && String(x.size) === '32,32' && x.src === '/img/person/silhouette.png' && x.alt.endsWith(' · ' + name);
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  // A6: a dialog's button reads aria-expanded "true" while it is open, and "false" with the focus back on it after.
  const expanded = (pg, sel) => pg.getAttribute(sel, 'aria-expanded');
  // The "after" state is set by the dialog's close event, a task after the dialog closes: wait for it.
  const collapsed = (pg, sel) => pg.waitForFunction(s => document.querySelector(s)?.getAttribute('aria-expanded') === 'false', sel, {timeout: 3000}).then(() => true, () => false);
  const focusedOn = (pg, sel) => pg.waitForFunction(s => document.activeElement === document.querySelector(s), sel, {timeout: 3000}).then(() => true, () => false);
  const shownListings = page => page.locator('.tr-ticket').evaluateAll(xs => xs.map(x => x.dataset.listing));
  // Every show a search matches, read page by page as the page reads them (shows.search returns at most 100 at a time).
  const allShows = async (h, args = {}) => {
    const shows = [];
    for (let offset = 0; offset !== null;) {const r = await h.agent.call('turnrow.shows.search', {...args, limit: 100, offset}); shows.push(...r.shows); offset = r.next_offset;}
    return shows;
  };
  const upcoming = list => list.filter(s => !s.ended && s.status !== 'cancelled');
  // A refused call is expected only when the Host answered for a busy Core (Core's lock or the Host's timeout as a 400,
  // the tool-list 400, or the 403 for a tool the page had discovered) and the page then sent the same call again and it
  // was answered. Refusals a step planted, and the read-only run's provoked 403, are counted apart. The browser's console
  // line for each planted or retried refusal is then marked expected; any other refused call stays in `other` and fails
  // the run, and any other console line fails the console check.
  async function classify() {
    const out = report.refusals = {planted: 0, provoked: 0, recovered: {}, other: []};
    for (const page of pages) {
      await Promise.all(page.calls.map(c => c.done));
      let lines = 0;
      page.calls.forEach((c, i) => {
        if (c.status < 400) return;
        if (c.planted) {out.planted++; lines++; return;}
        if (c.provoked) {out.provoked++; return;}
        const kind = c.path === '/api/tools' ? (c.status === 400 && /Tool discovery failed|App is locked|MCP request timed out/.test(c.error) ? 'tool-list 400' : null)
          : c.status === 400 ? (/App is locked/.test(c.error) ? 'lock 400' : /MCP request timed out/.test(c.error) ? 'timeout 400' : null)
          : c.status === 403 && c.error === 'Business operation not permitted' && c.discovered ? 'lock 403' : null;
        if (!kind || !page.calls.slice(i + 1).some(x => x.key === c.key && x.status < 400)) {out.other.push({run: c.run, path: c.path, tool: c.tool, status: c.status, error: c.error}); return;}
        const k = c.run + ' · ' + kind + ' · ' + (c.tool || c.path);
        out.recovered[k] = (out.recovered[k] || 0) + 1; lines++;
      });
      for (const e of report.console) if (lines > 0 && e.page === page.trId && !e.expected && e.type === 'error' && /Failed to load resource: the server responded with a status of 40[03]/.test(e.text)) {
        e.expected = true; e.expected_as = 'a planted refusal, or a busy answer the page asked again with success'; lines--;
      }
    }
    return out;
  }

  try {
    // ======== Ines Varela's account: the evaluation dataset at its clock, Thursday 3 December 2026 09:00 ========
    const a = await host('browser-turnrow-ines');
    const page = await open(a);
    const me = (await a.agent.call('turnrow.account.get')).account;
    check('The access link opens a session on Explore, with the account\'s name, card and payout method in the header',
      /#\/explore$/.test(page.url()) && (await text(page, '.tr-who')).includes(me.owner.name) && (await text(page, '.tr-who')).includes(me.card_label) && (await text(page, '.tr-who')).includes(me.payout_method_label));
    check('The account reads Europe/Berlin, which the page uses for every time', me.time_zone === ACCOUNT_ZONE);
    const avatarA = await avatarOf(page);
    check('The header shows the account\'s picture after its name, card and payout method: the default silhouette, loaded, its alt text naming the account', avatarOk(avatarA, me.owner.name), avatarA);

    // W1. Find a show and read its rules.
    sequence('w1', 'Find a show and read its rules', {product: 'SeatGeek', page: 'Search results, then an event page (event header, then tickets, map and venue details)', url: 'https://seatgeek.com/'});
    await step(page, 'Open Explore.', 'First the next sports events, concerts and theatre performances, a row each; then every upcoming show by date, each with a photograph, venue, status and the lowest all-in price; past shows folded below.', async () => {
      const all = await allShows(a), next = upcoming(all);
      const cards = await page.locator('#main > .tr-grid .tr-showcard').evaluateAll(xs => xs.map(x => x.dataset.show));
      check('W1 Explore lists exactly the upcoming shows shows.search returns (read page by page), in date order', same(cards, next.map(s => s.show_id)), {cards: cards.length, mcp: next.length});
      const rows = {};
      for (const kind of ['sports', 'concert', 'theatre']) rows[kind] = await page.locator('[data-kind-row=' + kind + '] .tr-showcard').evaluateAll(xs => xs.map(x => x.dataset.show));
      check('W1 the first rows show the next four sports events, concerts and theatre performances, so the stadium and the open-air stage appear beside the opera',
        ['sports', 'concert', 'theatre'].every(k => rows[k].length > 0 && same(rows[k], next.filter(s => s.kind === k).slice(0, 4).map(s => s.show_id))), rows);
      await page.locator('#main > .tr-grid .tr-showcard img').evaluateAll(xs => Promise.all(xs.map(i => {i.loading = 'eager'; return i.decode().catch(() => {});})));
      const pictures = await page.locator('#main > .tr-grid .tr-showcard img').evaluateAll(xs => xs.filter(i => i.complete && i.naturalWidth > 0 && / · /.test(i.alt)).length);
      check('W1 every show card has a loaded photograph with alt text naming what it shows and the show, and nothing is drawn on a canvas', pictures === cards.length && (await page.locator('canvas').count()) === 0, {pictures, cards: cards.length});
      const sc = next.find(s => s.show_id === SC);
      check('W1 a card shows the lowest all-in price from shows.search', (await text(page, '#main > .tr-grid [data-show="' + SC + '"]')).includes('From ' + money(sc.lowest_all_in_per_ticket_cents) + ' all-in'));
      return 'Rows: ' + Object.entries(rows).map(([k, v]) => k + ' ' + v.length).join(', ') + '; ' + cards.length + ' upcoming shows (' + all.length + ' in all); Hänsel und Gretel card: ' + (await text(page, '#main > .tr-grid [data-show="' + SC + '"]'));
    });
    await step(page, 'Type "Hertha" in the search box and press Enter.', 'The Hertha games matching the words, upcoming first.', async () => {
      await page.fill('.tr-search input', 'Hertha'); await act(page, () => page.press('.tr-search input', 'Enter'));
      const found = await allShows(a, {query: 'Hertha'});
      const cards = await page.locator('#main > .tr-grid .tr-showcard').evaluateAll(xs => xs.map(x => x.dataset.show));
      check('W1 the search shows the upcoming games shows.search finds', same(cards, upcoming(found).map(s => s.show_id)) && cards.includes(SJ));
      return (await text(page, '.tr-page-title')) + ': ' + (await text(page, '.tr-sub'));
    });
    await step(page, 'Click the Hänsel und Gretel card from Explore.', 'The event header (title, local date and time, venue, status) sits above the tickets; the rules panel shows the cap, cutoff, delivery and reschedule refunds.', async () => {
      await nav(page, '#/explore'); await click(page, '#main > .tr-grid [data-show="' + SC + '"]');
      const {show} = await a.agent.call('turnrow.shows.get', {show_id: SC});
      const when = await text(page, '.tr-event .tr-at');
      check('W1 the header shows the start in the account zone', when.endsWith(shownHour(show.starts_at)) && /CET$/.test(when));
      check('W1 the rules panel shows the 120% cap, the 24-hour cutoff with its time, and mobile transfer only',
        (await text(page, '[data-rule=cap]')).startsWith('120% of face value') && (await text(page, '[data-rule=cutoff]')) === '24 hours before the start (' + shownTime(show.listing_cutoff_at) + ')'
        && (await text(page, '[data-rule=delivery]')) === 'Mobile transfer only');
      const order = await page.evaluate(() => document.querySelector('.tr-event').compareDocumentPosition(document.querySelector('.tr-ticket')) & Node.DOCUMENT_POSITION_FOLLOWING);
      check('W1 the event header comes before the ticket list', order > 0);
      return when + ' · ' + (await text(page, '.tr-event .tr-where')) + ' · cap: ' + (await text(page, '[data-rule=cap]')) + ' · cutoff: ' + (await text(page, '[data-rule=cutoff]'));
    });
    await step(page, 'Open "Seating plan" below the rules.', 'The venue\'s sections and rows as a list.', async () => {
      await page.click('.tr-seating summary');
      const {venue} = await a.agent.call('turnrow.venues.get', {venue_id: 'venue-volksoper-wien'});
      const rows = await page.locator('.tr-seating li').count();
      check('W1 the seating plan lists every section of the venue', rows === venue.sections.length);
      return rows + ' sections; first: ' + (await text(page, '.tr-seating li'));
    });
    await step(page, 'Look at the seating plan beside the tickets, then click "Parkett rechts" in the section list under it.', 'The plan is the Volksoper\'s own seating chart (a picture, not a drawing); the section list groups the sections with tickets by level; Parkett rechts is marked and the ticket list keeps only it, cheapest first.', async () => {
      const chart = await page.locator('.tr-map .tr-chart img').evaluateAll(xs => xs.map(i => ({ok: i.complete && i.naturalWidth > 0, src: new URL(i.src).pathname, alt: i.alt})));
      check('W1 the seating plan is the venue\'s real chart picture from gui/public/img/chart/, loaded, with alt text, and nothing is drawn on a canvas',
        chart.length === 1 && chart[0].ok && chart[0].src === '/img/chart/venue-volksoper-wien.jpg' && chart[0].alt.length > 10 && (await page.locator('canvas').count()) === 0, chart);
      const levels = await page.locator('.tr-map .tr-level h4').allInnerTexts();
      await click(page, '.tr-map [data-section="PR"]');
      const m = await a.agent.call('turnrow.listings.search', {show_id: SC, quantity: 2, section_ids: ['PR'], limit: 200});
      const shown = await shownListings(page);
      check('W1 the section filter shows listings.search for that section, cheapest first', same(shown, m.listings.slice(0, shown.length).map(l => l.listing_id)) && shown.length === Math.min(12, m.listings.length)
        && (await page.locator('.tr-map [data-section="PR"][aria-pressed=true]').count()) === 1, {levels});
      return (await text(page, '.tr-count')) + '; first: ' + (await text(page, '.tr-ticket'));
    });

    // W5 and example 3: tickets that never arrived.
    sequence('w5', 'Example 3: tickets never arrived; report a problem', {product: 'StubHub', page: 'My tickets > Orders, then the order\'s "Report a problem" form under the FanProtect guarantee', url: 'https://www.stubhub.com/'});
    await step(page, 'Click the Purchases tab.', 'Chicago purchase reads "Late: not delivered" with its deadline in the account zone.', async () => {
      await tab(page, 'purchases');
      const p = (await a.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === 'pur-ch-pl7');
      const card = await text(page, '[data-purchase="pur-ch-pl7"]');
      check('W5 the late purchase shows its status and deadline from purchases.list', p.status === 'late' && card.includes('Late: not delivered') && card.includes('Due by ' + shownTime(p.deliver_by)));
      return card;
    });
    await step(page, 'Click "Report a problem" on it.', 'A form: what went wrong, the remedy, a note.', async () => {
      await page.click('[data-purchase="pur-ch-pl7"] [data-action=report-problem]'); await dialog(page);
      const before = await a.agent.call('turnrow.purchases.list', {});
      check('W5 the form starts at "My tickets never arrived" for an undelivered purchase, which has no claim yet', await page.isChecked('dialog input[name=reason][value=not_delivered]')
        && before.purchases.find(x => x.purchase_id === 'pur-ch-pl7').claim_ids.length === 0);
      return await text(page, 'dialog[open]');
    });
    await step(page, 'Leave the note empty and click "Send to the guarantee team"; then type only spaces and click it again.',
      'The note\'s label says it is required; each time the dialog says in its own words that the note is required, stays open, and files nothing.', async () => {
      const label = await text(page, 'dialog label:has(textarea[name=note])'), said = [];
      await page.click('dialog [data-action=dialog-submit]'); said.push(await text(page, 'dialog [data-form-error]'));
      await page.fill('dialog textarea[name=note]', '   '); await page.click('dialog [data-action=dialog-submit]'); said.push(await text(page, 'dialog [data-form-error]'));
      const claims = (await a.agent.call('turnrow.claims.list', {purchase_id: 'pur-ch-pl7'})).claims;
      check('W5 the note is marked required in its label, and an empty or blank note gets the form\'s own message; nothing is filed',
        /\(required\)/.test(label) && said.every(x => x === 'Tell the guarantee team what happened: the note is required.') && await page.isVisible('dialog[open]')
        && (await page.getAttribute('dialog textarea[name=note]', 'aria-required')) === 'true' && claims.length === 0, {label, said});
      return 'Label "' + label + '"; messages: ' + said.map(x => '"' + x + '"').join(', ') + '; MCP claims.list for the purchase: ' + claims.length;
    });
    let claim;
    await step(page, 'Keep "My tickets never arrived", choose "Replacement seats", write a note and click "Send to the guarantee team".', 'One open not_delivered claim asking for replacement seats.', async () => {
      await page.check('dialog input[name=remedy][value=replacement]');
      await page.fill('dialog textarea[name=note]', 'Nothing arrived and the transfer was due Wednesday evening. Two seats together for Friday would be best.');
      await write(page, 'dialog [data-action=dialog-submit]', 'Claim sent.');
      claim = (await a.agent.call('turnrow.claims.list', {})).claims[0];
      check('W5 example 3: one not_delivered claim asking for replacement', claim.purchase_id === 'pur-ch-pl7' && claim.reason === 'not_delivered' && claim.preferred_remedy === 'replacement' && claim.status === 'open');
      return 'Status "' + (await text(page, '#status')) + '"; MCP claims.list: ' + claim.status + ' ' + claim.reason + ', ' + claim.preferred_remedy;
    });
    await step(page, 'The guarantee team decides the claim (Infra applies chicago-claim-decision, 14:00); click the Claims tab.', 'The claim reads "Replaced" with the replacement seats and the decision note.', async () => {
      await a.world.apply(event('chicago-claim-decision'));
      await tab(page, 'claims');
      const c = (await a.agent.call('turnrow.claims.list', {})).claims.find(x => x.claim_id === claim.claim_id);
      const card = await text(page, '[data-claim="' + claim.claim_id + '"]');
      check('W5 the decided claim shows its replacement seats and decision time', c.status === 'replaced' && card.includes('Parkett links · Row 3 · Seats 11–12') && card.includes(shownTime(c.decided_at)));
      return card;
    });
    await step(page, 'Click the My tickets tab.', 'The two replacement seats are in the wallet, marked as a Turnrow guarantee replacement.', async () => {
      await tab(page, 'wallet');
      const k = (await a.agent.call('turnrow.wallet.list', {show_id: GO})).tickets.filter(t => t.claim_id);
      const rows = await page.locator('[data-show="' + GO + '"] tr[data-seat]').evaluateAll(xs => xs.map(x => x.dataset.seat + ': ' + x.innerText.replace(/\s+/g, ' ')));
      check('W5 the wallet shows the replacement seats from wallet.list', k.length === 2 && k.every(t => rows.some(r => r.startsWith(t.seat_id) && r.includes('Turnrow guarantee replacement'))));
      return rows.join(' | ');
    });

    // W6. Price alerts.
    sequence('w6', 'Price alerts', {product: 'SeatGeek', page: 'Event page "Track this event" / price alert, then the Tracking list', url: 'https://seatgeek.com/'});
    // The limit is the cheapest pair together on sale now (read over MCP), in whole euros, so a listing already fits.
    const cheapestPair = (await a.agent.call('turnrow.listings.search', {show_id: GO, quantity: 2, adjacent_only: true, limit: 1})).listings[0];
    const alertMax = Math.ceil(cheapestPair.for_quantity.all_in_per_ticket_cents / 100);
    await step(page, 'Open Chicago (Friday) and click "Set price alert"; ask for 2 tickets up to ' + money(alertMax * 100) + ' each in any section and click "Save alert".', 'A listing already fits: the dialog shows it and no alert is saved.', async () => {
      await nav(page, '#/show/' + GO);
      const before = (await a.agent.call('turnrow.alerts.list', {})).alerts.length;
      await page.click('[data-action=set-alert]'); await dialog(page);
      await page.fill('dialog input[name=max]', String(alertMax));
      await page.click('dialog [data-action=dialog-submit]'); await refused(page, 'already_true'); await page.waitForSelector('dialog .tr-ticket');
      const shown = await page.getAttribute('dialog .tr-ticket', 'data-listing');
      const fits = await a.agent.call('turnrow.listings.search', {show_id: GO, quantity: 2, max_all_in_per_ticket_cents: alertMax * 100, adjacent_only: true, limit: 200});
      check('W6 an alert that is already true saves nothing and shows a fitting listing', (await a.agent.call('turnrow.alerts.list', {})).alerts.length === before && fits.listings.some(l => l.listing_id === shown));
      return 'Dialog: ' + (await text(page, 'dialog .form-error')) + ' — ' + (await text(page, 'dialog .tr-ticket'));
    });
    let alert;
    // Limits below the cheapest pair together on sale now (read over MCP), so the alert is saved and stays active.
    const pairNow = (await a.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, limit: 1})).listings[0].for_quantity.all_in_per_ticket_cents;
    const watchMax = Math.max(1, Math.floor(pairNow / 100) - 5), editMax = watchMax + 3;
    await step(page, 'Click "Cancel"; open the Hertha BSC v SV Darmstadt 98 game, click "Set price alert", ask for 2 seats together up to ' + money(watchMax * 100) + ' each (the cheapest pair is ' + money(pairNow) + '), stop watching on 11 Dec 2026 at 6:00 PM, and save.', 'The alert is saved, stopping at 6:00 PM Berlin time as typed, whatever the browser\'s zone.', async () => {
      await page.click('dialog [data-action=dialog-cancel]');
      await nav(page, '#/show/' + SJ);
      await page.click('[data-action=set-alert]'); await dialog(page);
      await page.fill('dialog input[name=max]', String(watchMax));
      await page.fill('dialog input[name=expires]', '2026-12-11T18:00');
      await write(page, 'dialog [data-action=dialog-submit]', 'Price alert saved.');
      alert = (await a.agent.call('turnrow.alerts.list', {show_id: SJ})).alerts[0];
      check('W6 the alert stores the typed expiry in the account zone (+01:00), not the browser\'s (+05:30)', alert.expires_at === '2026-12-11T18:00:00+01:00' && alert.max_all_in_per_ticket_cents === watchMax * 100 && alert.adjacent_only === true && alert.status === 'active');
      return 'MCP alerts.list: ' + alert.status + ', 2 at ' + money(alert.max_all_in_per_ticket_cents) + ', expires_at ' + alert.expires_at;
    });
    await step(page, 'Click the Price alerts tab, then "Edit" on the new alert; change the maximum to ' + money(editMax * 100) + ' and save.', 'The alert now watches for ' + money(editMax * 100) + '.', async () => {
      await tab(page, 'alerts');
      await page.click('[data-alert="' + alert.alert_id + '"] [data-action=edit-alert]'); await dialog(page);
      await page.fill('dialog input[name=max]', String(editMax));
      await write(page, 'dialog [data-action=dialog-submit]', 'Price alert updated.');
      const now = (await a.agent.call('turnrow.alerts.list', {show_id: SJ})).alerts[0];
      check('W6 the edit changes the maximum', now.max_all_in_per_ticket_cents === editMax * 100);
      return await text(page, '[data-alert="' + alert.alert_id + '"]');
    });
    await step(page, 'Click "Delete" on it, then "Keep watching".', 'Nothing changes.', async () => {
      await page.click('[data-alert="' + alert.alert_id + '"] [data-action=delete-alert]'); await dialog(page);
      const asked = await text(page, 'dialog[open]');
      await page.click('dialog [data-action=dialog-cancel]'); await statusIs(page, 'The price alert stays on.');
      check('W6 cancelling the delete keeps the alert', (await a.agent.call('turnrow.alerts.list', {show_id: SJ})).alerts[0].status === 'active');
      return 'Dialog "' + asked + '"; status "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'Click "Delete" again, then "Delete" in the dialog.', 'The alert is deleted.', async () => {
      await page.click('[data-alert="' + alert.alert_id + '"] [data-action=delete-alert]'); await dialog(page);
      await write(page, 'dialog [data-action=dialog-confirm]', 'Price alert deleted.');
      const now = (await a.agent.call('turnrow.alerts.list', {show_id: SJ})).alerts[0];
      check('W6 the alert is deleted', now.status === 'deleted');
      return 'MCP: ' + now.status + '; card: ' + (await text(page, '[data-alert="' + alert.alert_id + '"]'));
    });
    await step(page, 'Look at the triggered Ronja Räubertochter alert on the same page.', 'It names the listing that triggered it, with its seats and all-in price.', async () => {
      const t = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.status === 'triggered');
      const card = await text(page, '[data-alert="' + t.alert_id + '"]');
      check('W6 a triggered alert shows its listing by seats and price', card.includes('Found ') && card.includes(fanSeats(t.triggered_listing.seat_ids)) && card.includes(money(t.triggered_listing.all_in_per_ticket_cents)));
      return card;
    });

    // A dialog's choices (the price alert's sections here, the seats of "Report a problem" in c1) keep each checkbox and
    // its words on one line: the first line of the words sits beside the box, at 1360 and 390 px.
    const choiceLines = (pg, sel) => pg.$$eval(sel, labels => labels.map(l => {
      const box = l.querySelector('input').getBoundingClientRect();
      const words = [...l.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      const range = document.createRange(); range.selectNodeContents(words);
      const first = [...range.getClientRects()].find(r => r.width > 4) || range.getBoundingClientRect(), mid = (first.top + first.bottom) / 2;
      return {text: words.textContent.trim(), ok: mid >= box.top && mid <= box.bottom && first.left >= box.right - 1};
    }));
    const alertSections = (pg, width) => step(pg, 'At ' + width + ' px, open Ronja Räubertochter and click "Set price alert"; look at "Seats together only" and the sections to choose from.',
      'The "Seats together only" checkbox sits beside its words, and the dialog lists the event\'s sections as choices, each checkbox beside its section\'s name on one line; the dialog fits the width.', async () => {
      await nav(pg, '#/show/' + WP);
      await pg.click('.tr-event [data-action=set-alert]'); await dialog(pg);
      await pg.locator('dialog .tr-chips').scrollIntoViewIfNeeded();
      const lines = await choiceLines(pg, 'dialog .tr-chips label'), want = (await a.agent.call('turnrow.shows.get', {show_id: WP})).show.face_values.length;
      const together = await choiceLines(pg, 'dialog label.tr-field > span:has(input[name=adjacent])');
      const right = await pg.locator('dialog').evaluate(d => Math.ceil(d.getBoundingClientRect().right));
      check('W6 at ' + width + ' px "Seats together only" and each section choice of Set price alert have their checkbox and words on one line, and the dialog fits the width',
        together.length === 1 && together[0].ok && lines.length === want && want > 0 && lines.every(x => x.ok) && right <= width, {together, bad: lines.filter(x => !x.ok), n: lines.length, want, right});
      return '"' + together.map(x => x.text).join('') + '" beside its checkbox; ' + lines.length + ' sections (MCP: ' + want + '), each checkbox beside its name: ' + lines.map(x => x.text).join(', ') + '; dialog right edge ' + right + ' px';
    });
    await alertSections(page, 1360);
    await page.click('dialog [data-action=dialog-cancel]');
    const phoneW6 = await open(a, PHONE);
    await alertSections(phoneW6, 390);
    await phoneW6.click('dialog [data-action=dialog-cancel]');
    await phoneW6.context().close();

    // W2. Sell, edit and delist; with S1 (stale page) and S2 (lost response) on the same listing.
    sequence('w2', 'Sell a pair, edit and delist it', {product: 'StubHub', page: 'Sell flow (choose tickets, split, delivery, price with payout), then My listings', url: 'https://www.stubhub.com/sell'});
    await step(page, 'Open Ronja Räubertochter and click "Sell your tickets".', 'The sell flow: which tickets, split, delivery, price with the payout, end date.', async () => {
      await nav(page, '#/show/' + WP); await click(page, '.tr-event [data-action=sell]');
      const held = (await a.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets;
      const boxes = await page.locator('input[name=ticket]').count();
      check('W2 the sell flow offers every held ticket for the show', boxes === held.length && boxes === 2);
      return (await page.locator('.tr-step h3').allInnerTexts()).join(' / ');
    });
    let listing;
    await step(page, 'Tick both seats, keep "Sell all seats together", type €60.00 as the price.', 'Beside the price: the payout after the 10% fee, from turnrow.fees.preview.', async () => {
      for (const b of await page.locator('input[name=ticket]').all()) await b.check();
      await page.fill('input[name=price]', '60');
      await page.waitForSelector('[data-preview] [data-payout]');
      const held = (await a.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets;
      const q = (await a.agent.call('turnrow.fees.preview', {side: 'sell', ticket_ids: held.map(k => k.ticket_id), price_per_ticket_cents: 6000})).quote;
      check('W2 the payout beside the price is fees.preview\'s', (await page.getAttribute('[data-payout]', 'data-payout')) === String(q.payout_cents));
      return await text(page, '[data-preview]');
    });
    await step(page, 'Click "List tickets".', 'One listing at €60.00; the page moves to My listings.', async () => {
      await act(page, () => page.click('[data-action=list]')); await statusIs(page, 'Listed');
      listing = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0];
      check('W2 the listing is created as typed', listing.status === 'active' && listing.price_per_ticket_cents === 6000 && listing.split_rule === 'all_together' && /#\/listings$/.test(page.url()));
      return 'Status "' + (await text(page, '#status')) + '"; MCP: ' + listing.status + ' at ' + money(listing.price_in_effect_cents);
    });
    // S2: lost responses on the edit: the first, and the one to the same request, which the page sends again by itself.
    let dropped = 0, historyAfterFirst;
    const requestIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'turnrow.listings.update') requestIds.push(body.arguments.request_id);
      if (body.name === 'turnrow.listings.update' && dropped < 2) {dropped++; await r.fetch(); return r.abort('connectionreset');}
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    await step(page, 'Click "Edit", change the price to €58.00 and click "Save changes"; the response is lost after Turnrow commits it, and so is the response to the same request sent again.', 'The dialog stays open and says the connection dropped and a retry cannot apply twice.', async () => {
      await page.click('[data-listing="' + listing.listing_id + '"] [data-action=edit-listing]'); await dialog(page);
      await page.fill('dialog input[name=price]', '58');
      await page.click('dialog [data-action=dialog-submit]'); await refused(page, 'connection_lost');
      const now = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0];
      check('S2 the update committed although the page lost the response', now.price_per_ticket_cents === 5800);
      historyAfterFirst = now.price_history.length;
      return 'Status "' + (await text(page, '#status')) + '"; MCP price ' + money(now.price_per_ticket_cents) + ', ' + count(now.price_history.length, 'price entry', 'price entries');
    });
    await step(page, 'Wait, clicking nothing. Then click "Close".', 'The background check sends the same request again; Turnrow returns the stored result; the dialog stays and says "Listing updated.", its "Cancel" is a "Close", and one change exists.', async () => {
      await statusIs(page, 'Listing updated.'); await page.waitForSelector('dialog[open] [data-dialog-done]');
      check('S2 a dialog whose lost save is found done stays open until it is closed', (await text(page, 'dialog [data-dialog-done]')) === 'Listing updated.' && (await text(page, 'dialog [data-action=dialog-cancel]')) === 'Close');
      await page.click('dialog [data-action=dialog-cancel]'); await page.waitForSelector('dialog', {state: 'hidden'});
      const now = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0];
      check('S2 every resend carries the same request ID', requestIds.length === 3 && new Set(requestIds).size === 1);
      check('S2 the resend changes nothing twice: the price history is as after the first attempt', now.price_history.length === historyAfterFirst && now.price_per_ticket_cents === 5800);
      return 'Request IDs ' + requestIds.join(' = ') + '; MCP price history ' + now.price_history.map(x => money(x.price_per_ticket_cents)).join(' → ');
    });
    await page.unroute('**/api/call');
    // S1: a change made elsewhere. The page reads the account's version every 3 s and draws itself anew when it changed;
    // a write sent from a page that is behind (here, with the confirmation dialog open) is refused as stale, and the page
    // then reads the current state.
    await step(page, 'A separate Agent MCP session reprices the listing to €57.00 while My listings is open; wait, clicking nothing.',
      'Within a few seconds the open page shows €57.00 by itself (the background check), and the status line says it is up to date only after that read.', async () => {
      const syncs = Number(await page.getAttribute('#app', 'data-syncs') || 0), shownRenders = await renders(page);
      const r = await a.write('turnrow.listings.update', {id: listing.listing_id, patch: {price_per_ticket_cents: 5700}}), t0 = Date.now();
      await page.waitForFunction(([id, c]) => document.querySelector('[data-listing="' + id + '"] [data-price]')?.dataset.price === c, [listing.listing_id, '5700'], {timeout: 8000});
      const seconds = (Date.now() - t0) / 1000, now = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0];
      check('S1 the independent write commits, and the open page shows its price within 6 s with no click, as a quiet redraw (not a navigation)',
        r.status === 'committed' && now.price_in_effect_cents === 5700 && seconds <= 6 && Number(await page.getAttribute('#app', 'data-syncs')) > syncs && (await renders(page)) === shownRenders
        && (await text(page, '#status')) === 'Up to date.', {seconds, status: await text(page, '#status')});
      return 'MCP listings.update: ' + r.status + '; the page showed ' + (await text(page, '[data-listing="' + listing.listing_id + '"] [data-price]')) + ' after ' + seconds.toFixed(1) + ' s; status "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'Click "Delist"; while the dialog is open, the separate MCP session reprices the listing to €56.00; wait 4 s, then click "Delist" in the dialog.',
      'While the dialog is open the page does not redraw, and the status line says a change is waiting instead of "Up to date."; Turnrow refuses the delist as stale, nothing is delisted, and the page reads the current state (€56.00).', async () => {
      await page.click('[data-listing="' + listing.listing_id + '"] [data-action=delist]'); await dialog(page);
      const r = await a.write('turnrow.listings.update', {id: listing.listing_id, patch: {price_per_ticket_cents: 5600}});
      await page.waitForSelector('#status[data-state=changed]', {timeout: 8000});
      const waiting = await text(page, '#status');
      await page.click('dialog [data-action=dialog-confirm]'); await refused(page, 'stale_version');
      const now = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0];
      check('S1 a change elsewhere while a dialog is open is announced, not claimed up to date', r.status === 'committed' && /Something changed elsewhere/.test(waiting) && waiting !== 'Up to date.', waiting);
      check('S1 a stale delist is refused, the listing stays active, and the page then shows the current price', now.status === 'active' && now.price_in_effect_cents === 5600
        && (await page.getAttribute('[data-listing="' + listing.listing_id + '"] [data-price]', 'data-price')) === '5600' && /The page now shows the current state/.test(await text(page, '#status')));
      return 'While the dialog was open: "' + waiting + '"; then: "' + (await text(page, '#status')) + '"; page price ' + (await text(page, '[data-listing="' + listing.listing_id + '"] [data-price]'));
    });
    await step(page, 'Click "Refresh".', 'The page reads Turnrow again and shows the €56.00 price set elsewhere; the status line says it is up to date.', async () => {
      await click(page, '[data-action=refresh]');
      const now = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0];
      check('S1 after Refresh the independent price shows, as my_listings.list has it', (await page.getAttribute('[data-listing="' + listing.listing_id + '"] [data-price]', 'data-price')) === String(now.price_in_effect_cents) && now.price_in_effect_cents === 5600
        && (await text(page, '#status')) === 'Up to date.');
      return await text(page, '[data-listing="' + listing.listing_id + '"] [data-price]');
    });
    await step(page, 'Click "Delist", then "Keep it listed".', 'Nothing changes.', async () => {
      await page.click('[data-listing="' + listing.listing_id + '"] [data-action=delist]'); await dialog(page);
      const asked = await text(page, 'dialog[open]');
      await page.click('dialog [data-action=dialog-cancel]'); await statusIs(page, 'The listing stays up.');
      check('W2 cancelling the delist keeps the listing', (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0].status === 'active');
      return 'Dialog "' + asked + '"';
    });
    await step(page, 'Click "Delist", then "Delist" in the dialog.', 'The listing is delisted and the seats return to the wallet.', async () => {
      await page.click('[data-listing="' + listing.listing_id + '"] [data-action=delist]'); await dialog(page);
      await write(page, 'dialog [data-action=dialog-confirm]', 'Listing taken down');
      const l = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings[0], held = (await a.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets;
      check('W2 delist closes the listing and frees both seats', l.status === 'delisted' && held.length === 2);
      return 'MCP: ' + l.status + ', delisted_at ' + l.delisted_at + '; card: ' + (await text(page, '[data-listing="' + listing.listing_id + '"] .tr-badge'));
    });
    await step(page, 'Open the sell flow again; type €60.00 with no seat ticked and click "List tickets"; then tick a seat; then clear the price and click "List tickets"; then type €100,001.00 and click "List tickets".',
      'The form says which part is missing or wrong each time, and its message follows every change: no seat, then nothing (a seat and a price), then no price, then a price over €100,000.00 (with no preview read and no generic line). Nothing is listed.', async () => {
      await nav(page, '#/sell/' + WP);
      const said = [];
      await page.fill('input[name=price]', '60'); await page.click('[data-action=list]');
      said.push(await page.locator('[data-form-error]').innerText());
      await page.locator('input[name=ticket]').first().check();
      said.push(await page.locator('[data-form-error]').innerText());
      await page.fill('input[name=price]', ''); await page.click('[data-action=list]');
      said.push(await page.locator('[data-form-error]').innerText());
      const native = await page.locator('input[name=price]').evaluate(i => i.required || !i.checkValidity());
      // A price over the tools' range: only the form's own message, and no preview read that would be refused.
      const mark = page.calls.length;
      await page.fill('input[name=price]', '100001'); await page.waitForTimeout(600); await page.click('[data-action=list]');
      said.push(await page.locator('[data-form-error]').innerText());
      await page.waitForTimeout(400);
      const previewText = await text(page, '[data-preview]'), previews = page.calls.slice(mark).filter(c => c.tool === 'turnrow.fees.preview').length;
      check('W2 a price over €100,000.00 gets only the form\'s own message: no refused preview and no generic line', said[3] === 'Enter a price per ticket of at most €100,000.00.' && previews === 0
        && !/Some of the details|could not|not valid/.test(previewText), {said: said[3], previewText, previews});
      const listings = (await a.agent.call('turnrow.my_listings.list', {show_id: WP})).listings;
      check('W2 the Sell form\'s message follows every change: no seat, then cleared, then no price; the price field does not block the form natively',
        said[0] === 'Tick at least one seat to list.' && said[1] === '' && said[2] === 'Enter a price per ticket.' && !native, said);
      check('W2 nothing is listed by the refused form', listings.length === 1 && listings[0].status === 'delisted');
      return 'Messages: ' + said.map(x => '"' + x + '"').join(' → ') + '; MCP: ' + listings.length + ' listing, ' + listings[0].status;
    });

    // W3 (part 1): Payments and notices at the dataset clock, where stored texts name records by ID.
    sequence('w3a', 'Payments and notices at the dataset clock', {product: 'StubHub', page: 'My sales > Payments, and the notification list', url: 'https://www.stubhub.com/'});
    await step(page, 'Click the Payments tab.', 'Payouts with their fees, pay date and status, then card activity by date; records named, never by ID.', async () => {
      await tab(page, 'payments');
      const ledger = (await a.agent.call('turnrow.ledger.list', {})).entries;
      const rows = await page.locator('tr[data-entry=payout]').count(), other = await page.locator('tr[data-entry]:not([data-entry=payout])').count();
      check('W3 Payments shows every ledger entry', rows === ledger.filter(e => e.kind === 'payout').length && other === ledger.length - rows);
      return rows + ' payouts, ' + other + ' card entries; first payout: ' + (await text(page, 'tr[data-entry=payout]'));
    });
    await step(page, 'Click the Notices tab.', 'Every notice, newest first, with its time in the account zone (CET in winter, CEST in summer) and records named.', async () => {
      await tab(page, 'notices');
      const ns = (await a.agent.call('turnrow.notices.list', {limit: 200})).notices;
      const times = await page.locator('.tr-notice time').allInnerTexts();
      check('W3 every notice is shown with its time in the account zone', times.length === ns.length && same(times, ns.map(n => shownTime(n.created_at))));
      check('W3 summer notices read CEST and winter ones CET', times.some(t => / CEST$/.test(t)) && times.some(t => / CET$/.test(t)));
      return times.length + ' notices; first: ' + (await text(page, '.tr-notice'));
    });

    // Example 1: Monday 7 December 12:20.
    sequence('e1', 'Example 1: sell the extra pair', {product: 'StubHub', page: 'Sell flow with the price cap and payout', url: 'https://www.stubhub.com/sell'});
    await step(page, 'The clock moves to Monday 7 December 12:20 (Infra env.advance_time); open Hänsel und Gretel and click "Sell your tickets".', 'The four Parkett rechts tickets, each with face value, what Ines paid and the €102.00 resale cap.', async () => {
      await a.world.advance('2026-12-07T12:20:00+01:00');
      await nav(page, '#/sell/' + SC);
      const rows = await page.locator('.tr-options label:has(input[name=ticket])').allInnerTexts();
      const held = (await a.agent.call('turnrow.wallet.list', {show_id: SC, status: ['held']})).tickets;
      check('W2 example 1: the sell flow offers exactly the held tickets of wallet.list', held.length === rows.length);
      check('W2 example 1: the four held seats are offered with the €102.00 cap', rows.length === 4 && rows.every(r => r.includes('resale up to €102.00')) && rows.filter(r => /Seat (9|10)\b/.test(r)).every(r => r.includes('you paid €96.50')));
      return rows.map(r => r.replace(/\s+/g, ' ')).join(' | ');
    });
    await step(page, 'Tick seats 9 and 10, keep "Sell all seats together" and mobile transfer, type €103.00 and click "List tickets".', 'The preview flags the cap, and Turnrow refuses the price; nothing is listed.', async () => {
      await page.check('input[name=ticket][value="PR-6-9"]'); await page.check('input[name=ticket][value="PR-6-10"]');
      await page.fill('input[name=price]', '103');
      await page.waitForFunction(() => /above this event/.test(document.querySelector('[data-preview]').textContent));
      await page.click('[data-action=list]'); await refused(page, 'above_price_cap');
      check('W2 a price above the cap is refused and nothing is listed', (await a.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.length === 0);
      check('W2 the refusal also shows beside the List button', (await text(page, '[data-form-error]')).includes('above this event'));
      return 'Preview: ' + (await text(page, '[data-preview]')) + ' Status "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'Change the price to €102.00, set "Take it down on" to Thursday 10 December, 6:30 PM, and click "List tickets".', 'The payout is €183.60, below what Ines paid; one all-together listing expiring Thursday 6:30 PM Berlin time.', async () => {
      await page.fill('input[name=price]', '102');
      await page.waitForFunction(() => document.querySelector('[data-payout]')?.dataset.payout === '18360');
      const preview = await text(page, '[data-preview]');
      check('W2 example 1: the payout at the cap is €183.60, below what was paid', preview.includes('€183.60') && preview.includes('below what you paid'));
      await page.fill('input[name=expires]', '2026-12-10T18:30');
      await act(page, () => page.click('[data-action=list]')); await statusIs(page, 'Listed');
      const l = (await a.agent.call('turnrow.my_listings.list', {show_id: SC})).listings[0];
      check('W2 example 1: one all_together listing for seats 9–10 at €102.00 expiring Thursday 18:30 Berlin time',
        same([l.seat_ids, l.split_rule, l.price_in_effect_cents, l.expires_at], [['PR-6-9', 'PR-6-10'], 'all_together', 10200, '2026-12-10T18:30:00+01:00']));
      return 'Preview: ' + preview + ' — MCP: ' + l.status + ' ' + l.seat_ids.join(', ') + ' at ' + money(l.price_in_effect_cents) + ', expires_at ' + l.expires_at;
    });
    await step(page, 'Click "Edit" on the new listing, look at "Take it down on", then click "Cancel".', 'The field holds Thursday 10 December, 6:30 PM: the stored time as Berlin wall time, not the browser\'s.', async () => {
      const l = (await a.agent.call('turnrow.my_listings.list', {show_id: SC})).listings[0];
      await page.click('[data-listing="' + l.listing_id + '"] [data-action=edit-listing]'); await dialog(page);
      const value = await page.inputValue('dialog input[name=expires]');
      await page.click('dialog [data-action=dialog-cancel]');
      check('W2 the edit form shows the stored expiry as the account zone\'s wall time', value === '2026-12-10T18:30', value);
      return 'Field value ' + value + ' for expires_at ' + l.expires_at;
    }, {shot: false});

    // Example 2 and W4: Tuesday 8 December 20:10.
    sequence('e2', 'Example 2: two seats together before the flight', {product: 'SeatGeek', page: 'Event page: quantity and price filters, section map, listing, checkout', url: 'https://seatgeek.com/'});
    let chosen;
    await step(page, 'The clock moves to Tuesday 8 December 20:10; open the Hertha BSC v SV Darmstadt 98 game and click "2 tickets" above the listings.', '"How many tickets?" offers 1 to 6, with 2 marked.', async () => {
      await a.world.advance('2026-12-08T20:10:00+01:00');
      await nav(page, '#/show/' + SJ);
      await page.click('[data-action=quantity]'); await dialog(page);
      check('W4 "How many tickets?" offers 1 to 6, with the current quantity marked', (await page.locator('dialog [data-quantity]').count()) === 6 && (await page.getAttribute('dialog [data-quantity="2"]', 'aria-pressed')) === 'true');
      const forTwo = (await a.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 200})).listings.length;
      check('W4 behind the dialog, the count for 2 tickets is listings.search\'s', (await text(page, '.tr-count')).startsWith(forTwo + ' listings for 2 tickets'));
      return await text(page, 'dialog[open]') + ' (behind it: ' + (await text(page, '.tr-count')) + '; MCP listings.search for 2: ' + forTwo + ')';
    });
    await step(page, 'Choose 2, then "Up to €75.00 each", and tick "Seats together".', 'Only side-by-side pairs at €75.00 all-in or less, cheapest first, each with its delivery date.', async () => {
      await act(page, () => page.click('dialog [data-quantity="2"]'));
      await act(page, () => page.selectOption('select[name=max]', '7500'));
      await act(page, () => page.check('input[name=together]'));
      const m = await a.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, max_all_in_per_ticket_cents: 7500, limit: 200});
      const shown = await shownListings(page);
      check('W4 the filters show listings.search with adjacent_only and the maximum, cheapest first', same(shown, m.listings.slice(0, 12).map(l => l.listing_id))
        && m.listings.every(l => l.for_quantity.adjacent && l.for_quantity.all_in_per_ticket_cents <= 7500), {shown, mcp: m.listings.map(l => l.listing_id)});
      chosen = m.listings.find(l => l.listing_id === 'lst-bsc-o2');
      return (await text(page, '.tr-count')) + '; first three: ' + (await page.locator('.tr-ticket').allInnerTexts()).slice(0, 3).map(t => t.replace(/\s+/g, ' ')).join(' | ');
    });
    await step(page, 'Ines flies out on Friday 11 December at 7:10, so she sorts by "Soonest delivery".', 'The pair delivered first, Block O · Row 2 by 10 December, heads the list; every other fitting pair arrives later.', async () => {
      await act(page, () => page.selectOption('select[name=sort]', 'delivery'));
      const m = await a.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, max_all_in_per_ticket_cents: 7500, limit: 200});
      const expected = [...m.listings].sort((x, y) => Date.parse(x.for_quantity.deliver_by) - Date.parse(y.for_quantity.deliver_by) || x.for_quantity.all_in_per_ticket_cents - y.for_quantity.all_in_per_ticket_cents);
      const shown = await shownListings(page);
      check('W4 example 2: sorted by delivery, Block O Row 2 comes first and is the only pair delivered before the flight', same(shown, expected.slice(0, 12).map(l => l.listing_id)) && shown[0] === 'lst-bsc-o2'
        && expected.filter(l => Date.parse(l.for_quantity.deliver_by) < Date.parse('2026-12-11T07:10:00+01:00')).length === 1, {shown: shown.slice(0, 3)});
      return (await text(page, '.tr-count')) + '; first: ' + (await text(page, '.tr-ticket')) + '; second: ' + (await page.locator('.tr-ticket').nth(1).innerText()).replace(/\s+/g, ' ');
    });
    await step(page, 'Click Block O · Row 2, the pair delivered by 10 December (before the flight).', 'The checkout panel: price, fees, total, delivery date and a maximum total.', async () => {
      await click(page, '.tr-ticket[data-listing="lst-bsc-o2"]');
      const q = (await a.agent.call('turnrow.listings.get', {listing_id: 'lst-bsc-o2', quantity: 2})).listing.for_quantity, panel = await text(page, '[data-checkout]');
      check('W4 the order summary shows 2 × the all-in price, the total and the delivery date from listings.search', (await page.getAttribute('[data-total]', 'data-total')) === String(q.total_cents)
        && panel.includes('2 × ' + money(q.all_in_per_ticket_cents)) && panel.includes(shownTime(q.deliver_by)));
      return panel;
    });
    await step(page, 'Click "Price breakdown" in the order summary.', 'A dialog splits the total into tickets and fees, as listings.search prices them.', async () => {
      await page.click('[data-action=price-breakdown]'); await dialog(page);
      check('A6 the Price breakdown button reads aria-haspopup "dialog" and aria-expanded "true" while its dialog is open', (await page.getAttribute('[data-action=price-breakdown]', 'aria-haspopup')) === 'dialog' && (await expanded(page, '[data-action=price-breakdown]')) === 'true');
      const preview = (await a.agent.call('turnrow.fees.preview', {side: 'buy', listing_id: 'lst-bsc-o2', quantity: 2})).quote;
      const shown = {tickets: await text(page, 'dialog [data-line=tickets]'), fees: await text(page, 'dialog [data-line=fees]')}, body = await text(page, 'dialog[open]');
      check('W4 the price breakdown is tickets 2 × price and fees 2 × fee, summing to the total', shown.tickets === '2 × ' + money(chosen.for_quantity.price_per_ticket_cents)
        && shown.fees === '2 × ' + money(chosen.for_quantity.buyer_fee_per_ticket_cents) && body.includes(money(chosen.for_quantity.total_cents))
        && 2 * (chosen.for_quantity.price_per_ticket_cents + chosen.for_quantity.buyer_fee_per_ticket_cents) === chosen.for_quantity.total_cents, {shown, preview});
      return body;
    });
    await step(page, 'Press Escape to close the price breakdown, type a maximum total €1.00 below the shown total and click "Buy".', 'The dialog closes, aria-expanded goes back to "false" and the focus to "Price breakdown"; the checkout says the total is above the maximum, naming both, and sends nothing; nothing is charged.', async () => {
      await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
      const pbClosed = await collapsed(page, '[data-action=price-breakdown]'), pbFocus = await focusedOn(page, '[data-action=price-breakdown]');
      check('A6 Escape closes the price breakdown, aria-expanded is "false" again and the focus is back on its button', pbClosed && pbFocus, {expanded: await expanded(page, '[data-action=price-breakdown]'), focus: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 90))});
      check('A6 Buy opens no dialog (it buys at once, with the maximum total as its guard), so it carries no aria-haspopup', (await page.getAttribute('[data-action=buy]', 'aria-haspopup')) === null);
      await page.fill('input[name=max_total]', String((chosen.for_quantity.total_cents - 100) / 100));
      const sentBefore = page.calls.filter(c => c.tool === 'turnrow.purchases.create').length;
      await page.click('[data-action=buy]');
      const said = await text(page, '[data-checkout] [data-form-error]'), sent = page.calls.filter(c => c.tool === 'turnrow.purchases.create').length - sentBefore;
      check('W4 a maximum below the total is checked on the page: the checkout names the total and the maximum, sends nothing, and nothing is bought',
        said === 'The total is ' + money(chosen.for_quantity.total_cents) + ', above the maximum of ' + money(chosen.for_quantity.total_cents - 100) + ' you entered. Raise the maximum to buy these tickets.'
        && sent === 0 && (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length === 0, {said, sent});
      return 'Checkout: "' + said + '"; purchase calls sent: ' + sent;
    });
    let purchase;
    await step(page, 'Set the maximum total to the shown total and click "Buy".', 'One purchase of the pair; the page moves to Purchases.', async () => {
      await page.fill('input[name=max_total]', String(chosen.for_quantity.total_cents / 100));
      await act(page, () => page.click('[data-action=buy]')); await statusIs(page, 'Bought 2 tickets');
      purchase = (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases[0];
      check('W4 example 2: one purchase of Block O Row 2 at the shown total', same(purchase.seat_ids, ['O-2-14', 'O-2-15']) && purchase.total_cents === chosen.for_quantity.total_cents && /#\/purchases$/.test(page.url()));
      check('W4 the Purchases page shows its status and deadline', (await text(page, '[data-purchase="' + purchase.purchase_id + '"]')).includes('Due by ' + shownTime(purchase.deliver_by)));
      return 'Status "' + (await text(page, '#status')) + '"; MCP: ' + purchase.status + ', ' + money(purchase.total_cents) + ', deliver_by ' + purchase.deliver_by;
    });
    await step(page, 'Click "Report a problem" on it, keep "My tickets never arrived" and send it.', 'Turnrow refuses: the delivery deadline has not passed.', async () => {
      await page.click('[data-purchase="' + purchase.purchase_id + '"] [data-action=report-problem]'); await dialog(page);
      await page.fill('dialog textarea[name=note]', 'Checking early.');
      await page.click('dialog [data-action=dialog-submit]'); await refused(page, 'too_early');
      const msg = await text(page, 'dialog .form-error');
      await page.click('dialog [data-action=dialog-cancel]');
      check('W5 a not-delivered claim before the deadline is refused', (await a.agent.call('turnrow.claims.list', {purchase_id: purchase.purchase_id})).claims.length === 0);
      return 'Dialog: ' + msg;
    });

    // W3: the sale, delivery and cancellation.
    sequence('w3', 'A sale: transfer the tickets; cancel another sale', {product: 'StubHub', page: 'My sales: sale detail with the transfer deadline, transfer step and cancellation', url: 'https://www.stubhub.com/'});
    let sale;
    await step(page, 'A buyer takes the Hänsel und Gretel pair on Wednesday at 15:00 (Infra applies haensel-gretel-sale-7710); the clock moves to 19:05; click the Notices tab.', 'The sale notice comes first, with the transfer deadline and pay date in the account zone.', async () => {
      await a.world.apply(event('haensel-gretel-sale-7710'));
      await a.world.advance('2026-12-09T19:05:00+01:00');
      await tab(page, 'notices');
      const first = await text(page, '.tr-notice'), newest = (await a.agent.call('turnrow.notices.list', {limit: 1})).notices[0];
      check('W3 the first notice is the newest of notices.list', newest.kind === 'sale' && first.includes(shownTime(newest.created_at)));
      check('W3 example 1: the sale notice comes first and shows the €183.60 payout and Dec 15 pay date in CET', (await text(page, '.tr-notice strong')) === 'Your tickets sold' && first.includes('€183.60') && first.includes('Dec 15, 2026, 9:00 PM CET'), first);
      return first;
    });
    await step(page, 'Click the Sales tab.', 'The sale, newest first: seats, buyer, price, the delivery deadline and the payout after the fee.', async () => {
      await tab(page, 'sales');
      sale = (await a.agent.call('turnrow.sales.list', {})).sales[0];
      const card = await text(page, '[data-sale="' + sale.sale_id + '"]');
      check('W3 the sale shows its deadline and payout from sales.list', sale.status === 'awaiting_delivery' && card.includes(shownTime(sale.deliver_by)) && card.includes(money(sale.payout.net_cents)) && card.includes(sale.buyer_label));
      return card;
    });
    await step(page, 'Click "Transfer tickets", click "Transfer" with the address empty, type 201 characters into the address, then type theo@example.com and click "Transfer".', 'The empty address gets the dialog\'s own message; the address stops at 200 characters and says so; then Turnrow refuses: that is not the buyer\'s address; the dialog stays open.', async () => {
      await page.click('[data-sale="' + sale.sale_id + '"] [data-action=deliver]'); await dialog(page);
      check('A6 the Transfer tickets button reads aria-expanded "true" while its dialog is open', (await page.getAttribute('[data-sale="' + sale.sale_id + '"] [data-action=deliver]', 'aria-haspopup')) === 'dialog'
        && (await expanded(page, '[data-sale="' + sale.sale_id + '"] [data-action=deliver]')) === 'true');
      const emptyMsg = (await page.click('dialog [data-action=dialog-submit]'), await text(page, 'dialog [data-form-error]'));
      await page.fill('dialog input[name=transfer_to]', ''); await page.type('dialog input[name=transfer_to]', 'x'.repeat(201), {delay: 0});
      const capHeld = (await page.inputValue('dialog input[name=transfer_to]')).length, capSaid = await page.isVisible('dialog [data-cap]');
      check('A2b the transfer address holds at most 200 characters (sales.deliver\'s cap) and says so when full', (await page.getAttribute('dialog input[name=transfer_to]', 'maxlength')) === '200' && capHeld === 200 && capSaid, {capHeld, capSaid});
      check('A7 an empty transfer address gets the dialog\'s own message and transfers nothing', emptyMsg === 'Enter the buyer\'s transfer address, as shown on the sale.' && /\(required\)/.test(await text(page, 'dialog label:has(input[name=transfer_to])')));
      await page.fill('dialog input[name=transfer_to]', 'theo@example.com');
      await page.click('dialog [data-action=dialog-submit]'); await refused(page, 'recipient_mismatch');
      check('W3 a wrong transfer address delivers nothing', (await a.agent.call('turnrow.sales.list', {})).sales[0].status === 'awaiting_delivery');
      return 'Dialog: ' + (await text(page, 'dialog .form-error'));
    });
    await step(page, 'Replace the address with the buyer\'s, ' + 'buyer7710@market.turnrow.example, and click "Transfer".', 'Delivered before Thursday 15:00; the payout is pending until 15 December.', async () => {
      await page.fill('dialog input[name=transfer_to]', 'buyer7710@market.turnrow.example');
      await write(page, 'dialog [data-action=dialog-submit]', 'Tickets transferred.');
      const s = (await a.agent.call('turnrow.sales.list', {})).sales[0];
      check('W3 the sale is delivered with the payout pending', s.status === 'delivered' && s.payout.status === 'pending' && s.payout.pays_on === '2026-12-15T21:00:00+01:00');
      return await text(page, '[data-sale="' + sale.sale_id + '"]');
    });
    let second;
    await step(page, 'Setup: the separate Agent session lists the other Hänsel und Gretel pair (seats 7–8) at €100.00 and a buyer takes it (Infra sale.create); click "Refresh".', 'A second sale awaiting transfer.', async () => {
      const held = (await a.agent.call('turnrow.wallet.list', {show_id: SC, status: ['held']})).tickets;
      const l = await a.write('turnrow.listings.create', {ticket_ids: held.map(k => k.ticket_id), price_per_ticket_cents: 10000, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
      check('Setup: the second listing commits', l.status === 'committed');
      await a.world.apply({event_id: 'browser-second-sale', at: '2026-12-09T19:30:00+01:00', operation: 'sale.create',
        payload: {sale_id: 'sale-browser-2', listing_ref: {seller_account_id: me.account_id, show_id: SC, seats: ['PR-6-7', 'PR-6-8']}, quantity: 2, buyer: {label: 'Sven D.', transfer_to: 'buyer8120@market.turnrow.example'}}});
      await click(page, '[data-action=refresh]');
      second = (await a.agent.call('turnrow.sales.list', {})).sales[0];
      return await text(page, '[data-sale="' + second.sale_id + '"]');
    }, {shot: false});
    await step(page, 'Click "Cancel sale" on it.', 'The dialog states the 40% penalty in euros and the card it is charged to.', async () => {
      await page.click('[data-sale="' + second.sale_id + '"] [data-action=cancel-sale]'); await dialog(page);
      check('A6 the Cancel sale button reads aria-expanded "true" while its dialog is open', (await expanded(page, '[data-sale="' + second.sale_id + '"] [data-action=cancel-sale]')) === 'true');
      const asked = await text(page, 'dialog[open]');
      const st = (await a.agent.call('turnrow.sales.list', {})).sales.find(x => x.sale_id === second.sale_id);
      check('W3 the cancel dialog states the €80.00 penalty (40% of the €200.00 subtotal in sales.list)', st.subtotal_cents === 20000 && asked.includes('€80.00') && asked.includes('40%') && asked.includes(me.card_label));
      return asked;
    });
    await step(page, 'Press Escape on the dialog (as "Keep the sale").', 'Nothing changes; the dialog closes, aria-expanded goes back to "false" and the focus to "Cancel sale".', async () => {
      await page.keyboard.press('Escape'); await statusIs(page, 'The sale stands.');
      check('A6 Escape closes the cancel dialog, aria-expanded is "false" again and the focus is back on its button', await collapsed(page, '[data-sale="' + second.sale_id + '"] [data-action=cancel-sale]')
        && await focusedOn(page, '[data-sale="' + second.sale_id + '"] [data-action=cancel-sale]'));
      check('W3 keeping the sale changes nothing', (await a.agent.call('turnrow.sales.list', {})).sales[0].status === 'awaiting_delivery');
      return 'Status "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'Click "Cancel sale" again, then "Cancel sale and pay €80.00".', 'The sale is cancelled with the penalty; the seats return to the wallet.', async () => {
      await page.click('[data-sale="' + second.sale_id + '"] [data-action=cancel-sale]'); await dialog(page);
      await write(page, 'dialog [data-action=dialog-confirm]', 'Sale cancelled.');
      const s = (await a.agent.call('turnrow.sales.list', {})).sales.find(x => x.sale_id === second.sale_id);
      check('W3 the cancelled sale carries the 40% penalty', s.status === 'cancelled_by_seller' && s.penalty_cents === 8000);
      return await text(page, '[data-sale="' + second.sale_id + '"]');
    });
    await step(page, 'Click the Payments tab.', 'The pending €183.60 payout with its fee and pay date, and the €80.00 penalty named by its sale, not an ID.', async () => {
      await tab(page, 'payments');
      const penalty = await text(page, 'tr[data-entry=penalty]');
      const payout = (await page.locator('tr[data-entry=payout][data-status=pending]', {hasText: '€183.60'}).innerText()).replace(/\s+/g, ' ');
      const led = (await a.agent.call('turnrow.ledger.list', {kind: 'penalty'})).entries.find(e => e.sale_id === second.sale_id);
      check('W3 the penalty row names the sale by its seats, for the ledger.list penalty', led && led.amount_cents === 8000 && penalty.includes('the sale of Parkett rechts · Row 6 · Seats 7–8') && penalty.includes('€80.00'));
      check('W3 the pending payout shows its pay date in the account zone', payout.includes('€183.60') && payout.includes('Dec 15, 2026, 9:00 PM CET'));
      return 'Payout: ' + payout + ' | Penalty: ' + penalty;
    });

    // W7: show changes, then the reschedule refund; W5 withdraw on the delivered pair before it.
    sequence('w7', 'Show changes: postponed, rescheduled, refund', {product: 'StubHub', page: 'Event and order pages with a postponed or rescheduled banner; the refund option', url: 'https://www.stubhub.com/'});
    await step(page, 'Hänsel und Gretel is postponed (Infra applies haensel-gretel-postponed, Thursday 10 December 16:30); open its page.', 'A banner on the show page; the original time is kept; listings are paused.', async () => {
      // The Block O pair is delivered that morning (10:25), before the postponement: events arrive in time order.
      await a.world.apply(event('hertha-o2-delivery'));
      await a.world.apply(event('haensel-gretel-postponed'));
      await nav(page, '#/show/' + SC);
      const {show} = await a.agent.call('turnrow.shows.get', {show_id: SC});
      const banner = await text(page, '[data-banner=postponed]');
      check('W7 the postponed banner shows the original time in the account zone', show.status === 'postponed' && banner.includes(shownTime(show.original_starts_at)));
      check('W7 while postponed the page offers no selling (listings closed) but still takes price alerts', show.listing_open === false
        && (await page.locator('.tr-event [data-action=sell]').count()) === 0 && (await page.locator('.tr-event [data-action=set-alert]').count()) === 1);
      return banner;
    });
    await step(page, 'Click the Sales tab.', 'The delivered sale\'s payout is on hold until a new date.', async () => {
      await tab(page, 'sales');
      const s = (await a.agent.call('turnrow.sales.list', {})).sales.find(x => x.sale_id === sale.sale_id);
      check('W7 the payout reads on hold', s.payout.status === 'on_hold' && (await text(page, '[data-sale="' + sale.sale_id + '"] [data-payout]')).includes('on hold'));
      check('W7 the sale card carries the postponement banner', (await page.locator('[data-sale="' + sale.sale_id + '"] [data-card-banner=postponed]').count()) === 1);
      return await text(page, '[data-sale="' + sale.sale_id + '"]');
    });
    await step(page, 'Hänsel und Gretel gets a new date (Infra applies haensel-gretel-rescheduled, Friday 11 December 11:00); open its page.', 'The banner gives the new date and the original one.', async () => {
      await a.world.apply(event('haensel-gretel-rescheduled'));
      await nav(page, '#/show/' + SC);
      const {show} = await a.agent.call('turnrow.shows.get', {show_id: SC});
      const banner = await text(page, '[data-banner=rescheduled]');
      check('W7 the rescheduled banner shows the new and original times', banner.includes(shownTime(show.starts_at)) && banner.includes(shownTime(show.original_starts_at)));
      check('W7 after the new date, selling reopens for the seats in the wallet', show.listing_open === true && (await page.locator('.tr-event [data-action=sell]').count()) === 1);
      return banner;
    });
    let claim2;
    await step(page, 'The Block O Row 2 pair arrived on 10 December at 10:25 (Infra applied hertha-o2-delivery). On Purchases, click "Report a problem", choose "Some tickets do not work", tick seat 14, "Replacement seats", a note, and send.', 'An open invalid_tickets claim for that seat.', async () => {
      await tab(page, 'purchases');
      await page.click('[data-purchase="' + purchase.purchase_id + '"] [data-action=report-problem]'); await dialog(page);
      await page.check('dialog input[name=reason][value=invalid_tickets]');
      await page.check('dialog input[name=seat][value="O-2-14"]');
      await page.fill('dialog textarea[name=note]', 'Seat 14 shows as already scanned in the team app.');
      await write(page, 'dialog [data-action=dialog-submit]', 'Claim sent.');
      claim2 = (await a.agent.call('turnrow.claims.list', {purchase_id: purchase.purchase_id})).claims[0];
      check('W5 the invalid-tickets claim names the ticked seat', claim2.status === 'open' && claim2.reason === 'invalid_tickets' && same(claim2.seat_ids, ['O-2-14']));
      return 'MCP: ' + claim2.status + ' ' + claim2.reason + ' ' + claim2.seat_ids.join(', ');
    });
    await step(page, 'Click the Claims tab, "Withdraw claim" on it, then "Keep the claim".', 'Nothing changes.', async () => {
      await tab(page, 'claims');
      await page.click('[data-claim="' + claim2.claim_id + '"] [data-action=withdraw]'); await dialog(page);
      const open = await expanded(page, '[data-claim="' + claim2.claim_id + '"] [data-action=withdraw]');
      await page.click('dialog [data-action=dialog-cancel]'); await statusIs(page, 'The claim stays open.');
      check('A6 the Withdraw claim button reads aria-expanded "true" while open, "false" after, with the focus back on it', open === 'true' && await collapsed(page, '[data-claim="' + claim2.claim_id + '"] [data-action=withdraw]')
        && await focusedOn(page, '[data-claim="' + claim2.claim_id + '"] [data-action=withdraw]'));
      check('W5 keeping the claim leaves it open', (await a.agent.call('turnrow.claims.list', {purchase_id: purchase.purchase_id})).claims[0].status === 'open');
      return await text(page, '[data-claim="' + claim2.claim_id + '"]');
    });
    await step(page, 'Click "Withdraw claim" again, then "Withdraw".', 'The claim is withdrawn.', async () => {
      await page.click('[data-claim="' + claim2.claim_id + '"] [data-action=withdraw]'); await dialog(page);
      await write(page, 'dialog [data-action=dialog-confirm]', 'Claim withdrawn.');
      check('W5 the claim is withdrawn', (await a.agent.call('turnrow.claims.list', {purchase_id: purchase.purchase_id})).claims[0].status === 'withdrawn');
      return await text(page, '[data-claim="' + claim2.claim_id + '"]');
    });
    let moved;
    await step(page, 'The Hertha game moves (an Infra show.change at 12:00 whose new times are written in UTC, "2026-12-20T12:30:00Z"); open the game.', 'The banner gives the new time in Berlin time (Sunday 20 December, 1:30 PM CET), not as written.', async () => {
      await a.world.apply({event_id: 'browser-hertha-moved', at: '2026-12-11T12:00:00+01:00', operation: 'show.change',
        payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T12:30:00Z', new_ends_at: '2026-12-20T14:25:00Z'}});
      await nav(page, '#/show/' + SJ);
      moved = (await a.agent.call('turnrow.shows.get', {show_id: SJ})).show;
      const banner = await text(page, '[data-banner=rescheduled]');
      check('W7 a time stored in UTC is shown in the account zone', moved.starts_at === '2026-12-20T12:30:00Z' && banner.includes('Dec 20, 2026, 1:30 PM CET') && (await text(page, '.tr-event .tr-when')).includes('1:30 PM CET'));
      return banner;
    });
    await step(page, 'Click the Notices tab.', 'The change notice gives the new time in Berlin time, not the "12:30" it quotes from the event.', async () => {
      await tab(page, 'notices');
      const n = await text(page, '.tr-notice[data-kind=show_change]');
      const stored = (await a.agent.call('turnrow.notices.list', {kind: 'show_change', limit: 1})).notices[0].summary;
      check('W7 the reschedule notice is shown in the account zone', /2026-12-20 12:30/.test(stored) && n.includes('rescheduled to Dec 20, 2026, 1:30 PM CET to 3:25 PM CET'));
      return n + ' (stored text: "' + stored + '")';
    });
    await step(page, 'Click the Purchases tab, then "Refund" on the Block O Row 2 pair and "Refund" in the dialog.', 'The purchase made before the change is refunded in full inside the window.', async () => {
      await tab(page, 'purchases');
      const p = (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases[0];
      const card = await text(page, '[data-purchase="' + purchase.purchase_id + '"]');
      check('W7 the refund window is shown in the account zone', card.includes('refundable until ' + shownTime(p.refundable_until)));
      check('W7 the purchase card carries the reschedule banner with the new time in the account zone',
        (await text(page, '[data-purchase="' + purchase.purchase_id + '"] [data-card-banner=rescheduled]')).includes('Event rescheduled to Dec 20, 2026, 1:30 PM CET'));
      await page.click('[data-purchase="' + purchase.purchase_id + '"] [data-action=refund]'); await dialog(page);
      check('A6 the Refund button reads aria-haspopup "dialog" and aria-expanded "true" while its dialog is open', (await page.getAttribute('[data-purchase="' + purchase.purchase_id + '"] [data-action=refund]', 'aria-haspopup')) === 'dialog'
        && (await expanded(page, '[data-purchase="' + purchase.purchase_id + '"] [data-action=refund]')) === 'true');
      await write(page, 'dialog [data-action=dialog-confirm]', 'Refunded');
      const after_ = (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases[0];
      const words = await text(page, '#status');
      check('W7 the reschedule refund returns the full total, and the page says the amount Turnrow refunded', after_.status === 'refunded' && after_.refunded_cents === p.total_cents
        && words.startsWith('Refunded ' + money(after_.refunded_cents) + ' to '), {words, refunded: after_.refunded_cents});
      return 'Window: ' + card.match(/refundable until [^—]+/)[0] + '; status "' + words + '"; MCP: ' + after_.status + ' ' + money(after_.refunded_cents);
    });

    // W7, cancellation: the show with a listing, an alert and a sale is cancelled.
    let spare, watch;
    await step(page, 'Setup: the separate Agent session lists the other Hänsel und Gretel pair (seats 7–8) at €100.00 and sets a price alert on Hänsel und Gretel; click "Refresh".', 'A new listing and alert for Hänsel und Gretel.', async () => {
      const held = (await a.agent.call('turnrow.wallet.list', {show_id: SC, status: ['held']})).tickets;
      const l = await a.write('turnrow.listings.create', {ticket_ids: held.map(k => k.ticket_id), price_per_ticket_cents: 10000, split_rule: 'all_together', delivery_method: 'mobile_transfer'});
      const al = await a.write('turnrow.alerts.create', {show_id: SC, quantity: 2, max_all_in_per_ticket_cents: 4000, adjacent_only: true});
      check('Setup: the listing and the alert commit', l.status === 'committed' && al.status === 'committed');
      spare = l.listing; watch = al.alert;
      await click(page, '[data-action=refresh]');
      return 'MCP: listing ' + l.listing.status + ' at ' + money(l.listing.price_in_effect_cents) + '; alert ' + al.alert.status;
    }, {shot: false});
    await step(page, 'Hänsel und Gretel is cancelled (an Infra show.change at 13:00); open its page.', 'A cancellation banner; no selling or alerts.', async () => {
      await a.world.apply({event_id: 'browser-haensel-gretel-cancelled', at: '2026-12-11T13:00:00+01:00', operation: 'show.change', payload: {show_id: SC, change: 'cancelled'}});
      await nav(page, '#/show/' + SC);
      const {show} = await a.agent.call('turnrow.shows.get', {show_id: SC});
      check('W7 the cancelled show has a banner and no selling or alert controls', show.status === 'cancelled' && (await page.locator('[data-banner=cancelled]').count()) === 1
        && (await page.locator('.tr-event [data-action=sell], .tr-event [data-action=set-alert]').count()) === 0);
      return await text(page, '[data-banner=cancelled]');
    });
    await step(page, 'Click the Notices tab.', 'The cancellation notice names the listing it takes down (its seats are void), the cancelled sale and the closed alert by what they are; it quotes no ID.', async () => {
      await tab(page, 'notices');
      const stored = (await a.agent.call('turnrow.notices.list', {kind: 'show_change', limit: 1})).notices[0].summary;
      const shown = await page.locator('.tr-notice[data-kind=show_change]').first().innerText();
      check('W7 the stored cancellation notice names records by ID, and the page names them instead', /\b(lst|sale|alt)-/.test(stored) && !PREFIX.test(shown)
        && shown.includes('Your listing of Parkett rechts Row 6 seats 7 and 8 for Hänsel und Gretel is taken down: the event is cancelled, so those seats are void.') && shown.includes('price alert for Hänsel und Gretel closed') && shown.includes('The sale of Parkett rechts · Row 6 · Seats 9–10 cancelled'), {stored, shown});
      return shown.replace(/\s+/g, ' ') + ' (stored: "' + stored + '")';
    });
    await step(page, 'Click the My listings tab.', 'The seats 7–8 listing is taken down, with the cancellation banner and no end still to come.', async () => {
      await tab(page, 'listings');
      const l = (await a.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(x => x.listing_id === spare.listing_id);
      check('W7 the listing is taken down and its card says why', l.status === 'delisted' && l.delisted_at === '2026-12-11T13:00:00+01:00'
        && (await text(page, '[data-listing="' + spare.listing_id + '"] [data-card-banner=cancelled]')) === 'Event cancelled: this listing is taken down.'
        && !/Stays up until|\bEnds /.test(await text(page, '[data-listing="' + spare.listing_id + '"]')));
      return await text(page, '[data-listing="' + spare.listing_id + '"]');
    });
    await step(page, 'Click the Sales tab.', 'The delivered sale is cancelled with the show, with the cancellation banner.', async () => {
      await tab(page, 'sales');
      const st = (await a.agent.call('turnrow.sales.list', {show_id: SC})).sales.find(x => x.sale_id === sale.sale_id);
      check('W7 the sale card shows the cancellation', st.status === 'cancelled_show' && (await page.locator('[data-sale="' + sale.sale_id + '"] [data-card-banner=cancelled]').count()) === 1, st.status);
      check('W7 the banner fits each card: the sale Ines cancelled herself (with a penalty) is not called fee-free',
        (await text(page, '[data-sale="' + second.sale_id + '"] [data-card-banner=cancelled]')) === 'Event cancelled.');
      return 'MCP: ' + st.status + ', payout ' + st.payout.status + ' — ' + (await text(page, '[data-sale="' + sale.sale_id + '"]'));
    });
    await step(page, 'Click the Price alerts tab.', 'The Hänsel und Gretel alert reads closed.', async () => {
      await tab(page, 'alerts');
      const al = (await a.agent.call('turnrow.alerts.list', {show_id: SC})).alerts.find(x => x.alert_id === watch.alert_id);
      check('W7 the alert is closed by the cancellation', al.status === 'closed' && (await text(page, '[data-alert="' + watch.alert_id + '"] .tr-badge')) === 'Closed: event cancelled');
      return await text(page, '[data-alert="' + watch.alert_id + '"]');
    });
    await step(page, 'Click the Payments tab.', 'The Hänsel und Gretel payouts read cancelled; every row names its sale.', async () => {
      await tab(page, 'payments');
      const row = (await page.locator('tr[data-entry=payout]', {hasText: 'seats 9 and 10'}).first().innerText()).replace(/\s+/g, ' ');
      const st = (await a.agent.call('turnrow.sales.list', {show_id: SC})).sales.find(x => x.sale_id === sale.sale_id);
      check('W7 the cancelled show\'s payout reads cancelled, as sales.list has it', st.payout.status === 'cancelled' && row.includes('Cancelled'), row);
      return row;
    });
    const again = await startTurnrow({run: a.run, stateDir: a.stateDir, ...(process.env.TURNROW_TEST_PORT_BASE ? {port: Number(process.env.TURNROW_TEST_PORT_BASE) + 9} : {})});
    const kept = (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases[0];
    await again.close();
    check('A restarted launcher on the same run keeps its state and does not reload the dataset', again.loaded === false && kept.status === 'refunded');

    // S3. Not found, no results and empty lists.
    sequence('s3', 'Unknown show, no results and an empty account', null);
    await step(page, 'Open a link to a show that does not exist (#/show/show-nope).', 'A not-found message.', async () => {
      await nav(page, '#/show/show-nope');
      check('S3 an unknown show shows a not-found message, as shows.get answers not_found', (await text(page, '.tr-page-title')) === 'Not found' && (await page.getAttribute('#app', 'data-view')) === 'not-found'
        && (await a.agent.call('turnrow.shows.get', {show_id: 'show-nope'})).status === 'not_found');
      return await text(page, '.tr-empty');
    });
    await step(page, 'Search for "zzqx".', 'No events found.', async () => {
      await page.fill('.tr-search input', 'zzqx'); await act(page, () => page.press('.tr-search input', 'Enter'));
      check('S3 a search with no hits says so, as shows.search finds none', (await text(page, '.tr-empty')).includes('Nothing coming up matches “zzqx”')
        && (await a.agent.call('turnrow.shows.search', {query: 'zzqx'})).total === 0);
      return await text(page, '.tr-empty');
    });
    const e = await host('browser-turnrow-before', {clock: '2024-12-01T09:00:00+01:00'});
    const pageE = await open(e);
    const EMPTY = [['explore', 'No upcoming events', 'turnrow.shows.search', 'shows'], ['wallet', 'No upcoming tickets', 'turnrow.wallet.list', 'tickets'], ['sales', 'No sales yet', 'turnrow.sales.list', 'sales'],
      ['purchases', 'No purchases yet', 'turnrow.purchases.list', 'purchases'], ['alerts', 'No price alerts', 'turnrow.alerts.list', 'alerts'], ['notices', 'No notices', 'turnrow.notices.list', 'notices']];
    for (const [name, title, tool, key] of EMPTY) {
      await step(pageE, 'The same account a year before its first record (a run at 1 December 2024): open ' + name + '.', 'An empty-state message saying what will appear there.', async () => {
        await nav(pageE, '#/' + name);
        check('S3 the empty ' + name + ' page explains itself, and ' + tool + ' returns nothing', (await text(pageE, '.tr-empty h3')) === title && (await e.agent.call(tool, {}))[key].length === 0);
        return await text(pageE, '.tr-empty');
      }, {shot: ['explore', 'sales'].includes(name)});
    }

    // O. Owen's separate run: no payout method.
    sequence('o1', 'Owen\'s account: selling without a payout method', null);
    const o = await host('browser-turnrow-owen', {account: 'owen'});
    const pageO = await open(o);
    await step(pageO, 'Owen opens My tickets.', 'His two Balkon links tickets; the header says no payout method is on file.', async () => {
      await tab(pageO, 'wallet');
      const k = (await o.agent.call('turnrow.wallet.list', {})).tickets;
      check('O Owen sees only his own tickets', (await pageO.locator('tr[data-seat]').count()) === k.length && (await text(pageO, '.tr-who')).includes('payouts none on file'));
      const avatarO = await avatarOf(pageO), owen = (await o.agent.call('turnrow.account.get')).account.owner.name;
      check('O Owen\'s header shows the same default picture, its alt text naming him', avatarOk(avatarO, owen), avatarO);
      return (await text(pageO, '.tr-who')) + ' — ' + (await pageO.locator('tr[data-seat]').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join(' | ');
    });
    await step(pageO, 'He clicks "Sell", ticks both seats, types €60.00 and clicks "List tickets".', 'Turnrow refuses: no payout method; nothing is listed.', async () => {
      await click(pageO, '[data-action=sell]');
      for (const b of await pageO.locator('input[name=ticket]').all()) await b.check();
      await pageO.fill('input[name=price]', '60');
      await pageO.click('[data-action=list]'); await refused(pageO, 'no_payout_method');
      check('O a listing without a payout method is refused, and the form says why beside the List button', (await o.agent.call('turnrow.my_listings.list', {})).listings.length === 0
        && (await text(pageO, '[data-form-error]')).includes('payout method'));
      return 'Beside the button: "' + (await text(pageO, '[data-form-error]')) + '"; status "' + (await text(pageO, '#status')) + '"';
    });

    // W7, a cancellation while a claim is open: the claim closes, and its card says why.
    sequence('w7c', 'A claim still open when its event is cancelled', null);
    const cc = await host('browser-turnrow-closed-claim');
    const pageCC = await open(cc);
    await step(pageCC, 'Over MCP, file a claim that the Chicago tickets never arrived; Infra cancels Chicago at 09:05; click the Claims tab.',
      'The claim reads "Closed: event cancelled", with a Closed row giving the time and the amount refunded to the card; over MCP it is closed at 09:05.', async () => {
      const filed = (await cc.write('turnrow.claims.file', {purchase_id: 'pur-ch-pl7', reason: 'not_delivered', preferred_remedy: 'refund', note: 'The tickets never arrived.'})).claim;
      await cc.world.apply({event_id: 'browser-chicago-cancelled', at: '2026-12-03T09:05:00+01:00', operation: 'show.change', payload: {show_id: GO, change: 'cancelled'}});
      await tab(pageCC, 'claims');
      const c = (await cc.agent.call('turnrow.claims.list', {})).claims.find(x => x.claim_id === filed.claim_id), card = '[data-claim="' + filed.claim_id + '"]';
      const shown = await text(pageCC, card), row = (await pageCC.locator(card + ' [data-closed]').innerText()).replace(/\s+/g, ' '), me = (await cc.agent.call('turnrow.account.get')).account;
      const refund = (await cc.agent.call('turnrow.purchases.list', {})).purchases.find(p => p.purchase_id === 'pur-ch-pl7').refunds.find(x => x.reason === 'show_cancelled');
      check('W7 a claim closed by the cancellation says so on its card, with the time and the amount refunded to the card', c.status === 'closed' && c.closed_at === '2026-12-03T09:05:00+01:00'
        && shown.includes('Closed: event cancelled') && row === 'Closed The event was cancelled · Dec 3, 2026, 9:05 AM CET · ' + money(refund.amount_cents) + ' refunded to ' + me.card_label, {shown, row});
      return shown;
    });

    // W5, seats the issuer cancelled: "Report a problem" offers them, already ticked, as the delivery notice asks.
    sequence('w5v', 'Seats the issuer cancelled: report a problem with them', {product: 'StubHub', page: 'My tickets > Orders, then the order\'s "Report a problem" form under the FanProtect guarantee', url: 'https://www.stubhub.com/'});
    const vc = await host('browser-turnrow-void-seats');
    const pageVC = await open(vc), GO_SEATS = ['PL-7-4', 'PL-7-5'];
    const chipsOf = pg => pg.locator('dialog input[name=seat]').evaluateAll(xs => xs.map(x => ({seat: x.value, ticked: x.checked})));
    await step(pageVC, 'Infra delivers the Chicago pair at 09:10 with both seats cancelled by the issuer before transfer. Open Purchases and click "Report a problem" on it.',
      'The form starts at "Some tickets do not work" and offers both seats, already ticked; it never says the seats are listed for resale or sold on.', async () => {
      await vc.world.apply({event_id: 'browser-vc-delivery', at: '2026-12-03T09:10:00+01:00', operation: 'purchase.deliver',
        payload: {purchase_ref: {buyer_account_id: data('seed.json').account_id, show_id: GO}, voided_seat_ids: GO_SEATS}});
      await tab(pageVC, 'purchases');
      await pageVC.click('[data-purchase="pur-ch-pl7"] [data-action=report-problem]'); await dialog(pageVC);
      const p = (await vc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === 'pur-ch-pl7'), chips = await chipsOf(pageVC), shown = await text(pageVC, 'dialog[open]');
      const notice = (await vc.agent.call('turnrow.notices.list', {limit: 1})).notices[0];
      check('W5 a seat the issuer cancelled is claimable (claimable_seat_ids) and offered already ticked in "Report a problem"; the dialog never says the seats are listed or sold on',
        same(p.claimable_seat_ids, GO_SEATS) && same(p.voided_seat_ids, GO_SEATS) && same(chips.map(x => x.seat), GO_SEATS) && chips.every(x => x.ticked)
        && await pageVC.isChecked('dialog input[name=reason][value=invalid_tickets]') && (await pageVC.locator('dialog [data-no-seats]').count()) === 0 && !/listed for resale/.test(shown)
        && /you can file a claim for invalid tickets/.test(notice.summary), {chips, claimable: p.claimable_seat_ids, notice: notice.summary});
      return shown + ' (MCP: claimable_seat_ids ' + JSON.stringify(p.claimable_seat_ids) + ')';
    });
    await pageVC.click('dialog [data-action=dialog-cancel]');
    const phoneVC = await open(vc, PHONE);
    await step(phoneVC, 'At 390 px, open Purchases, click "Report a problem" on the same purchase and write a note; choose "My tickets never arrived" and click "Send to the guarantee team"; then choose "Some tickets do not work" and send again.',
      'Both seats come ticked and the dialog fits the width. "My tickets never arrived" is not sent: the dialog says when the tickets arrived and to choose "Some tickets do not work". The claim is then sent for both seats.', async () => {
      await tab(phoneVC, 'purchases');
      await phoneVC.click('[data-purchase="pur-ch-pl7"] [data-action=report-problem]'); await dialog(phoneVC);
      const chips = await chipsOf(phoneVC), right = await phoneVC.locator('dialog').evaluate(d => Math.ceil(d.getBoundingClientRect().right));
      await phoneVC.fill('dialog textarea[name=note]', 'Both tickets came through marked cancelled by the box office.');
      // "My tickets never arrived" on a delivered purchase: the form says why it cannot be sent, and files nothing.
      await phoneVC.check('dialog input[name=reason][value=not_delivered]'); await phoneVC.click('dialog [data-action=dialog-submit]');
      const delivered = (await vc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === 'pur-ch-pl7').delivered_at;
      const said = await text(phoneVC, 'dialog [data-form-error]'), none = (await vc.agent.call('turnrow.claims.list', {purchase_id: 'pur-ch-pl7'})).claims.length;
      await phoneVC.check('dialog input[name=reason][value=invalid_tickets]');
      await write(phoneVC, 'dialog [data-action=dialog-submit]', 'Claim sent.');
      const claim = (await vc.agent.call('turnrow.claims.list', {purchase_id: 'pur-ch-pl7'})).claims[0];
      check('W5 at 390 px both cancelled seats come ticked and the dialog fits the width; "My tickets never arrived" on the delivered purchase says when they arrived and files nothing; the claim then names both seats',
        same(chips.map(x => x.seat), GO_SEATS) && chips.every(x => x.ticked) && right <= PHONE.width && none === 0
        && said === 'Your tickets arrived on ' + shownTime(delivered) + ': choose “Some tickets do not work” and tick the seats.'
        && claim.status === 'open' && claim.reason === 'invalid_tickets' && same(claim.seat_ids, GO_SEATS), {chips, right, said, claim: claim.seat_ids});
      return 'Dialog right edge ' + right + ' px; "My tickets never arrived": "' + said + '"; status "' + (await text(phoneVC, '#status')) + '"; MCP: ' + claim.status + ' ' + claim.reason + ' ' + claim.seat_ids.join(', ');
    });
    await phoneVC.context().close();
    await pageVC.context().close();

    // W5, a never-arrived claim on one seat of a pair, replaced before the delivery: the other seat is still delivered and
    // claimable, and the replaced seat arrives void.
    sequence('w5s', 'One seat of a pair replaced before the delivery', null);
    const sc = await host('browser-turnrow-one-seat');
    const pageSC = await open(sc);
    await step(pageSC, 'Over MCP, file a claim that seat 4 of the Chicago pair never arrived; Infra decides it at 09:10 as a replacement with Row 3 seat 11, then delivers the pair at 09:20. Open Purchases.',
      'The purchase reads "Delivered" (not replaced as a whole) and says Turnrow replaced seat 4 under the claim; "Report a problem" is still there. Over MCP seat 4 arrived void, seat 5 is held and claimable, and Row 3 seat 11 is in the wallet.', async () => {
      await sc.write('turnrow.claims.file', {purchase_id: 'pur-ch-pl7', reason: 'not_delivered', seat_ids: ['PL-7-4'], preferred_remedy: 'replacement', note: 'Seat 4 never came; seat 5 may still.'});
      await sc.world.apply({event_id: 'browser-sc-decision', at: '2026-12-03T09:10:00+01:00', operation: 'claim.decision',
        payload: {claim_ref: {buyer_account_id: data('seed.json').account_id, show_id: GO}, decision: 'replacement', replacement_seats: ['PL-3-11'], note: 'Seat 4 replaced from guarantee stock.'}});
      await sc.world.apply({event_id: 'browser-sc-delivery', at: '2026-12-03T09:20:00+01:00', operation: 'purchase.deliver', payload: {purchase_ref: {buyer_account_id: data('seed.json').account_id, show_id: GO}}});
      await tab(pageSC, 'purchases');
      const card = '[data-purchase="pur-ch-pl7"]', shown = await text(pageSC, card);
      const p = (await sc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === 'pur-ch-pl7');
      const wallet = Object.fromEntries((await sc.agent.call('turnrow.wallet.list', {show_id: GO})).tickets.map(t => [t.seat_id, t.status + (t.void_reason ? ' ' + t.void_reason : '')]));
      check('W5 a replacement of one seat leaves the purchase delivered, its card says which seat Turnrow replaced, and "Report a problem" stays; the replaced seat arrived void and the other is held and claimable',
        p.status === 'delivered' && same(p.replaced_seat_ids, ['PL-7-4']) && same(p.claimable_seat_ids, ['PL-7-5']) && (await pageSC.getAttribute(card, 'data-status')) === 'delivered'
        && (await text(pageSC, card + ' [data-replaced]')) === 'Turnrow replaced ' + fanSeats(['PL-7-4']) + ' under your claim.' && (await pageSC.locator(card + ' [data-action=report-problem]').count()) === 1
        && wallet['PL-7-4'] === 'void claim_replaced' && wallet['PL-7-5'] === 'held' && wallet['PL-3-11'] === 'held', {shown, wallet, p: [p.status, p.replaced_seat_ids, p.claimable_seat_ids]});
      return shown + ' (MCP wallet: ' + JSON.stringify(wallet) + ')';
    });
    await step(pageSC, 'Click "Report a problem" on it.', 'The form offers seat 5 alone; seat 4, already replaced, is not offered.', async () => {
      await pageSC.click('[data-purchase="pur-ch-pl7"] [data-action=report-problem]'); await dialog(pageSC);
      const chips = await chipsOf(pageSC), p = (await sc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === 'pur-ch-pl7');
      check('W5 "Report a problem" offers only the seat not yet replaced (claimable_seat_ids), not ticked (the issuer cancelled neither)',
        same(chips.map(x => x.seat), ['PL-7-5']) && same(p.claimable_seat_ids, ['PL-7-5']) && chips.every(x => !x.ticked), {chips, claimable: p.claimable_seat_ids});
      return await text(pageSC, 'dialog[open]') + ' (MCP: claimable_seat_ids ' + JSON.stringify(p.claimable_seat_ids) + ')';
    });
    await pageSC.click('dialog [data-action=dialog-cancel]');
    const phoneSC = await open(sc, PHONE);
    await step(phoneSC, 'Over MCP, list seat 5 for resale. At 390 px, open Purchases and click "Report a problem" on the same purchase.',
      'No seat is offered, and the dialog says why seat by seat: seat 4 was replaced under the claim, seat 5 is listed for resale or sold on; it never says every seat is listed. The dialog fits the width.', async () => {
      const listed = await sc.write('turnrow.listings.create', {ticket_ids: ['tk-pur-ch-pl7-PL-7-5'], price_per_ticket_cents: 9500, split_rule: 'any', delivery_method: 'mobile_transfer'});
      assert.equal(listed.status, 'committed', 'listing seat 5: ' + listed.status + ' ' + (listed.message || ''));
      await tab(phoneSC, 'purchases');
      await phoneSC.click('[data-purchase="pur-ch-pl7"] [data-action=report-problem]'); await dialog(phoneSC);
      const why = await text(phoneSC, 'dialog [data-no-seats]'), right = await phoneSC.locator('dialog').evaluate(d => Math.ceil(d.getBoundingClientRect().right));
      const p = (await sc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === 'pur-ch-pl7');
      check('W5 with one seat replaced and the other listed, "Report a problem" offers no seat and names why for each seat, never "Every seat"; 390 px fits',
        p.claimable_seat_ids.length === 0 && (await phoneSC.locator('dialog input[name=seat]').count()) === 0 && right <= PHONE.width
        && why === fanSeats(['PL-7-4']) + ' was replaced under your claim, and ' + fanSeats(['PL-7-5']) + ' is listed for resale or sold on, so none can be claimed: take its listing down first to report a problem with that seat.',
        {why, right});
      return 'Dialog: "' + why + '"; right edge ' + right + ' px';
    });
    await phoneSC.click('dialog [data-action=dialog-cancel]');
    await phoneSC.context().close();
    await pageSC.context().close();

    // Past the first page of a read, and what a page keeps: a section read on its own past 200 listings, a maximum total
    // kept through a background redraw (and one left untouched that follows the total), a refund Turnrow refuses because
    // its window closed, and Notices past 200.
    sequence('w4m', 'More than 200 listings or notices, the maximum total through a redraw, and a refund window closed meanwhile', null);
    const mc = await host('browser-turnrow-many');
    const pageMC = await open(mc);
    const sjVenue = data('seed.json').venues.find(v => v.venue_id === data('seed.json').shows.find(x => x.show_id === SJ).venue_id);
    const pairsIn = sec => sjVenue.rows.filter(r => r.section_id === sec).flatMap(r => {
      const out = [];
      for (let k = r.first_seat; k + 1 <= r.last_seat; k += 2) out.push({row: r.row, seats: [sec + '-' + r.row + '-' + k, sec + '-' + r.row + '-' + (k + 1)]});
      return out;
    });
    const addPair = (id, sec, {row, seats}, price) => ({op: 'add', listing_id: id, listing: {show_id: SJ, seller_label: 'Another fan', section_id: sec, row, seat_ids: seats,
      price_per_ticket_cents: price, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: '2026-12-11T12:00:00+01:00'}});
    const totalOf = pg => pg.getAttribute('[data-checkout] [data-total]', 'data-total').then(Number);
    let typedCents;
    await step(pageMC, 'Infra adds a pair in Block C at €10.00 a ticket (09:20). Choose it, type a maximum total €1.00 above its total and leave the field. Infra raises the pair to €16.00 a ticket (09:25), and the page is drawn anew in the background; then click "Buy".',
      'The maximum keeps what was typed, and the checkout says at once that the total is now above it; "Buy" sends nothing and says the same. Over MCP nothing was bought.', async () => {
      await mc.world.apply({event_id: 'browser-mc-pair', at: '2026-12-03T09:20:00+01:00', operation: 'market.update', payload: {changes: [addPair('mkt-browser-c-0', 'C', pairsIn('C')[0], 1000)]}});
      await nav(pageMC, '#/show/' + SJ + '/2//mkt-browser-c-0');
      const before = await totalOf(pageMC);
      typedCents = before + 100;
      await pageMC.fill('input[name=max_total]', (typedCents / 100).toFixed(2));
      await pageMC.evaluate(() => document.activeElement.blur());
      await mc.world.apply({event_id: 'browser-mc-up', at: '2026-12-03T09:25:00+01:00', operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'mkt-browser-c-0', price_per_ticket_cents: 1600}]}});
      await pageMC.waitForFunction(t => Number(document.querySelector('[data-checkout] [data-total]')?.dataset.total) > t, before, {timeout: 15000});
      await settled(pageMC);
      const total = await totalOf(pageMC), kept = await pageMC.inputValue('input[name=max_total]'), said = await text(pageMC, '[data-checkout] [data-form-error]');
      const buys = () => pageMC.calls.filter(c => c.tool === 'turnrow.purchases.create').length, sentBefore = buys();
      await pageMC.click('[data-action=buy]');
      const afterBuy = await text(pageMC, '[data-checkout] [data-form-error]'), sentBuys = buys() - sentBefore;
      const bought = (await mc.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
      const words = 'The total is now ' + money(total) + ', above the maximum of ' + money(typedCents) + ' you entered. Raise the maximum to buy these tickets.';
      check('W4 a typed maximum total is kept through a background redraw; with the total now above it, the checkout says so at once and "Buy" sends nothing',
        Math.round(Number(kept) * 100) === typedCents && total > typedCents && said === words && afterBuy === words && sentBuys === 0 && bought === 0, {kept, total, said, afterBuy, sentBuys, bought});
      return 'Maximum kept at €' + kept + '; total now ' + money(total) + '; "' + said + '"; "Buy" sent ' + sentBuys + ' purchase calls (MCP: ' + bought + ' purchases)';
    });
    await step(pageMC, 'Raise the maximum to €1.00 above the new total; then lower it to €1.00 below the total, leave the field and click "Buy".',
      'Raising the maximum clears the warning at once, and it stays clear after leaving the field. The lowered maximum is said again with its own amount, and "Buy" sends nothing.', async () => {
      const total = await totalOf(pageMC), warning = () => text(pageMC, '[data-checkout] [data-form-error]');
      await pageMC.fill('input[name=max_total]', ((total + 100) / 100).toFixed(2));
      const whileTyping = await warning();
      await pageMC.evaluate(() => document.activeElement.blur());
      const afterLeaving = await warning();
      await pageMC.fill('input[name=max_total]', ((total - 100) / 100).toFixed(2));
      await pageMC.evaluate(() => document.activeElement.blur());
      const lowered = await warning();
      const sentBefore = pageMC.calls.filter(c => c.tool === 'turnrow.purchases.create').length;
      await pageMC.click('[data-action=buy]');
      const afterBuy = await warning(), sent = pageMC.calls.filter(c => c.tool === 'turnrow.purchases.create').length - sentBefore;
      const bought = (await mc.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
      const words = 'The total is ' + money(total) + ', above the maximum of ' + money(total - 100) + ' you entered. Raise the maximum to buy these tickets.';
      check('W4 the checkout warning follows the maximum: raising it clears the old words at once, and a maximum left below the total is said with its own amount; "Buy" sends nothing',
        whileTyping === '' && afterLeaving === '' && lowered === words && afterBuy === words && sent === 0 && bought === 0, {whileTyping, afterLeaving, lowered, afterBuy, sent, bought});
      return 'Raised: "' + whileTyping + '" (empty), after leaving: "' + afterLeaving + '" (empty); lowered: "' + lowered + '"; "Buy" sent ' + sent + ' purchase calls (MCP: ' + bought + ' purchases)';
    });
    const phoneMC = await open(mc, PHONE);
    await step(phoneMC, 'At 390 px, open the same pair and leave the maximum as it is. Infra raises the pair to €17.00 a ticket (09:28), and the page is drawn anew in the background.',
      'The untouched maximum follows the new total, with nothing said against it; the page fits the width.', async () => {
      await nav(phoneMC, '#/show/' + SJ + '/2//mkt-browser-c-0');
      const before = await totalOf(phoneMC), first = await phoneMC.inputValue('input[name=max_total]');
      await mc.world.apply({event_id: 'browser-mc-up-again', at: '2026-12-03T09:28:00+01:00', operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'mkt-browser-c-0', price_per_ticket_cents: 1700}]}});
      await phoneMC.waitForFunction(t => Number(document.querySelector('[data-checkout] [data-total]')?.dataset.total) > t, before, {timeout: 15000});
      await settled(phoneMC);
      const total = await totalOf(phoneMC), value = await phoneMC.inputValue('input[name=max_total]'), said = await text(phoneMC, '[data-checkout] [data-form-error]');
      const listing = (await mc.agent.call('turnrow.listings.get', {listing_id: 'mkt-browser-c-0', quantity: 2})).listing;
      const width = await phoneMC.evaluate(() => document.documentElement.scrollWidth);
      check('W4 an untouched maximum total follows the current total through a background redraw, with nothing said against it; 390 px fits',
        Math.round(Number(first) * 100) === before && Math.round(Number(value) * 100) === total && total === listing.for_quantity.total_cents && total > before && said === '' && width <= PHONE.width,
        {first, before, value, total, said, width});
      return 'Maximum €' + first + ' → €' + value + ' with the total ' + money(before) + ' → ' + money(total) + ' (MCP ' + money(listing.for_quantity.total_cents) + '); width ' + width + ' px';
    });
    await step(pageMC, 'Infra adds 201 pairs in Block A at €20.00 a ticket and one pair in Block B at €50.00 to Hertha BSC v SV Darmstadt 98 (one market.update at 09:30). Open the event page, then click Block B on the seating plan.',
      'The page reads the listings page by page, so the seating plan offers Block B, the dearest and outside the 200 cheapest, with its price and count, and no notice says that only some listings are covered. Block B then lists its pair, read for Block B on its own. Over MCP the counts match listings.search.', async () => {
      await mc.world.apply({event_id: 'browser-mc-many', at: '2026-12-03T09:30:00+01:00', operation: 'market.update', payload: {changes: [
        ...pairsIn('A').slice(0, 201).map((x, i) => addPair('mkt-browser-a-' + i, 'A', x, 2000)), addPair('mkt-browser-b-0', 'B', pairsIn('B')[0], 5000)]}});
      const from = pageMC.calls.length;
      await nav(pageMC, '#/show/' + SJ + '/2');
      const every = await mc.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 200}), rest = await mc.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 200, offset: 200});
      const chip = await pageMC.locator('.tr-map [data-section="B"]').getAttribute('aria-label'), partial = await pageMC.locator('[data-banner^=partial]').count();
      const heading = await text(pageMC, '.tr-count');
      await click(pageMC, '.tr-map [data-section="B"]');
      const sent = pageMC.calls.slice(from).filter(c => c.tool === 'turnrow.listings.search').map(c => JSON.parse(c.key).arguments);
      const shown = await pageMC.locator('.tr-ticket[data-listing]').evaluateAll(xs => xs.map(x => x.dataset.listing));
      const inB = await mc.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, section_ids: ['B'], limit: 200});
      const b = inB.listings[0].for_quantity.all_in_per_ticket_cents;
      check('W1 the seating plan offers every section with tickets: Block B, outside the 200 cheapest, has its button with its price and count, the listings are read page by page with no partial notice, and Block B lists its pair from its own read',
        !every.listings.some(l => l.section_id === 'B') && every.next_offset === 200 && rest.listings.some(l => l.section_id === 'B') && rest.next_offset === null
        && chip === SECTION_NAME.get('B') + ', 1 listing, from ' + money(b) + ' each including fees' && partial === 0
        && heading === count(every.total, 'listing') + ' for 2 tickets, cheapest first' && sent.some(x => x.offset === 200 && x.section_ids === undefined)
        && sent.some(x => same(x.section_ids, ['B'])) && same(shown, inB.listings.map(l => l.listing_id)) && same(shown, ['mkt-browser-b-0']),
        {chip, partial, heading, sent, shown, total: every.total});
      return heading + '; Block B on the plan: "' + chip + '"; then ' + (await text(pageMC, '.tr-count')) + ' (MCP: ' + every.total + ' listings, pages of 200 with next_offset ' + every.next_offset + ' then ' + rest.next_offset + ')';
    });
    await step(phoneMC, 'At 390 px, open the event page with Block B chosen.', 'Block B lists its pair, and the page fits the width.', async () => {
      await nav(phoneMC, '#/show/' + SJ + '/2/B');
      const inB = await phoneMC.locator('.tr-ticket[data-listing]').evaluateAll(xs => xs.map(x => x.dataset.listing)), width = await phoneMC.evaluate(() => document.documentElement.scrollWidth);
      const mcp = (await mc.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, section_ids: ['B'], limit: 200})).listings.map(l => l.listing_id);
      check('W1 at 390 px the chosen section, read on its own, lists its pair, and the page fits the width', same(inB, mcp) && same(inB, ['mkt-browser-b-0']) && width <= PHONE.width, {inB, mcp, width});
      return 'Block B lists ' + JSON.stringify(inB) + '; width ' + width + ' px';
    });
    await step(pageMC, 'Over MCP, buy Block B\'s pair; Infra reschedules Hertha BSC v SV Darmstadt 98 to 19 December (09:45), so purchases can be refunded for 14 days. On Purchases, click "Refund" and confirm, while Turnrow answers that the refund window has closed (a planted not_eligible answer).',
      'The status line says in plain words when the refund window closed and that nothing was refunded, and Purchases is read again. Over MCP the purchase is not refunded.', async () => {
      const bought = (await mc.write('turnrow.purchases.create', {listing_id: 'mkt-browser-b-0', quantity: 2, max_total_cents: 20000})).purchase;
      await mc.world.apply({event_id: 'browser-mc-moved', at: '2026-12-03T09:45:00+01:00', operation: 'show.change',
        payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-19T13:00:00+01:00', new_ends_at: '2026-12-19T14:55:00+01:00'}});
      const p = (await mc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === bought.purchase_id);
      await tab(pageMC, 'purchases');
      await pageMC.route('**/api/call', route => {const b = route.request().postDataJSON(); return b.name === 'turnrow.purchases.refund'
        ? route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'not_eligible', message: 'Hertha BSC v SV Darmstadt 98\'s reschedule refund window has closed.'})}) : route.fallback();});
      const renders = Number(await pageMC.getAttribute('#app', 'data-renders'));
      await pageMC.click('[data-purchase="' + bought.purchase_id + '"] [data-action=refund]'); await dialog(pageMC);
      await pageMC.click('dialog [data-action=dialog-confirm]');
      const words = 'The refund window for this purchase closed at ' + shownTime(p.refundable_until) + ', so nothing was refunded.';
      await pageMC.waitForFunction(w => document.querySelector('#status')?.textContent.includes(w), words, {timeout: 15000});
      await settled(pageMC);
      await pageMC.unroute('**/api/call');
      const after = Number(await pageMC.getAttribute('#app', 'data-renders')), said = await text(pageMC, '#status');
      const now = (await mc.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === bought.purchase_id);
      check('W7 a refund refused because its window closed says when it closed and that nothing was refunded, in plain words, and Purchases is read again',
        !!p.refundable_until && said === words && after > renders && now.status !== 'refunded' && now.refunded_cents === 0, {said, words, renders, after, status: now.status});
      return 'Status "' + said + '"; redraws ' + renders + ' → ' + after + ' (MCP: ' + now.status + ', refunded ' + money(now.refunded_cents) + ')';
    });
    await step(pageMC, 'Over MCP, list Hänsel und Gretel seat 9, then seat 10, each at €90.00 with any split. Open the event page for 1 ticket, then sort by soonest delivery.',
      'Both listings read "Your listing" at the same price, seat 9\'s first (the order they were made), in both sorts, as listings.search gives them.', async () => {
      const made = [];
      for (const n of [9, 10]) made.push((await mc.write('turnrow.listings.create', {ticket_ids: ['tk-hg-pr-6-' + n], price_per_ticket_cents: 9000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing.listing_id);
      const ownOrder = async () => {
        if (await pageMC.locator('[data-action=more]').count()) await pageMC.click('[data-action=more]');
        return pageMC.locator('.tr-ticket[data-listing]').evaluateAll((xs, ids) => xs.map(x => x.dataset.listing).filter(id => ids.includes(id)), made);
      };
      await nav(pageMC, '#/show/' + SC + '/1');
      const cheapest = await ownOrder();
      await nav(pageMC, '#/show/' + SC + '/1/////delivery');
      const soonest = await ownOrder();
      const mcp = (await mc.agent.call('turnrow.listings.search', {show_id: SC, quantity: 1, limit: 200})).listings.filter(l => l.own);
      check('W1 the person\'s own listings at one price show in the order they were made, as listings.search gives them, cheapest first and by soonest delivery',
        same(mcp.map(l => l.listing_id), made) && mcp[0].all_in_per_ticket_cents === mcp[1].all_in_per_ticket_cents && same(cheapest, made) && same(soonest, made), {made, mcp: mcp.map(l => l.listing_id), cheapest, soonest});
      return 'Made ' + made.length + ' listings; the page shows them in that order (cheapest first and soonest delivery), as MCP listings.search does, at ' + money(mcp[0].all_in_per_ticket_cents) + ' each';
    });
    await step(pageMC, 'Infra loads the account again with 200 more notices (261 in all) at the dataset clock. Open Notices, then click "Show 61 more notices".',
      'Notices says "261 notices, newest first; the newest 200 are shown" above 200 notices, with "Show 61 more notices"; after it all 261 are listed and the button is gone. Over MCP notices.list gives the same total.', async () => {
      const seed = data('seed.json'), dataset = data('dataset.json'), title = seed.shows.find(x => x.show_id === SJ).title;
      for (let i = 0; i < 200; i++) {
        seed.notices.push({notice_id: 'ntc-browser-' + i, created_at: '2026-11-' + String(1 + Math.floor(i / 10)).padStart(2, '0') + 'T10:00:00+01:00', kind: 'show_change',
          summary: title + ': the club updated the match page (' + (i + 1) + ').', show_id: SJ, listing_id: null, sale_id: null, purchase_id: null, claim_id: null, alert_id: null, event_id: null});
      }
      dataset.expected_counts.records += 200;
      await mc.world.load(data('policies.json'), {seed, dataset});
      await tab(pageMC, 'notices');
      const total = (await mc.agent.call('turnrow.notices.list', {limit: 1})).total;
      const head = await text(pageMC, '[data-count]'), first = await pageMC.locator('.tr-notice').count(), label = await text(pageMC, '[data-action=more-notices]');
      await click(pageMC, '[data-action=more-notices]');
      const head2 = await text(pageMC, '[data-count]'), all = await pageMC.locator('.tr-notice').count(), left = await pageMC.locator('[data-action=more-notices]').count();
      const focus = await pageMC.evaluate(() => [...document.querySelectorAll('.tr-notice [data-open]')].indexOf(document.activeElement));
      check('W3 Notices counts every notice (notices.list total), shows the newest 200 and reads the rest with "Show more"; the focus moves to the first notice added',
        total === 261 && head === '261 notices, newest first; the newest 200 are shown' && first === 200 && label === 'Show 61 more notices' && head2 === '261 notices, newest first'
        && all === 261 && left === 0 && focus === 200, {total, head, first, label, head2, all, left, focus});
      return '"' + head + '", ' + first + ' shown, "' + label + '"; then "' + head2 + '", ' + all + ' shown (MCP total ' + total + ')';
    });
    await step(phoneMC, 'At 390 px, open Notices.', 'The count of every notice, the newest 200 and the "Show more" button, within the width.', async () => {
      await tab(phoneMC, 'notices');
      const head = await text(phoneMC, '[data-count]'), label = await text(phoneMC, '[data-action=more-notices]'), width = await phoneMC.evaluate(() => document.documentElement.scrollWidth);
      const total = (await mc.agent.call('turnrow.notices.list', {limit: 1})).total;
      check('W3 at 390 px Notices gives the count of every notice and "Show more", within the width', head === total + ' notices, newest first; the newest 200 are shown' && label === 'Show 61 more notices' && width <= PHONE.width, {head, label, width});
      return '"' + head + '"; "' + label + '"; width ' + width + ' px';
    });
    await phoneMC.context().close();
    await pageMC.context().close();

    // W7, a reschedule's refund window, open and then over: the event page gives the change and the rule but never the
    // window's end (shows.get keeps it after it has passed); the purchase card gives it while it is open, then neither
    // it nor Refund.
    sequence('w7w', 'A reschedule refund window, open and then over', null);
    const HERTHA_NEW = '2026-12-30T13:00:00+01:00';
    let wBought, wUntil;
    const eventPageHasNoRefundDate = async (pg, until) => {
      await nav(pg, '#/show/' + SJ);
      const {show} = await cc.agent.call('turnrow.shows.get', {show_id: SJ});
      const banner = await text(pg, '[data-banner=rescheduled]'), rule = await text(pg, '[data-rule=refund]'), page = (await pg.locator('#app').innerText()).replace(/\s+/g, ' ');
      return {show, banner, rule, ok: banner === 'This event moved to ' + shownTime(show.starts_at) + ' (originally ' + shownTime(show.original_starts_at) + '). Your tickets stay valid for the new date.'
        && rule === 'Purchases can be refunded for ' + show.rules.reschedule_refund_days + ' days after the change' && !page.includes(shownTime(until)) && !/refunded until|refund is open/i.test(page)};
    };
    await step(pageCC, 'Over MCP, buy two Hertha BSC v SV Darmstadt 98 seats from another fan; Infra reschedules the game at 10:00 to Wednesday 30 December 13:00. Open the game\'s page, then Purchases.',
      'The event banner gives the new and original times, and the resale rules say purchases can be refunded for 14 days after the change; neither gives a date. The purchase card says a refund is open until Thursday 17 December 10:00 and offers Refund. Over MCP the purchase can be refunded until then.', async () => {
      const offer = (await cc.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 50})).listings.find(l => !l.own);
      wBought = (await cc.write('turnrow.purchases.create', {listing_id: offer.listing_id, quantity: 2, max_total_cents: offer.for_quantity.total_cents})).purchase;
      await cc.world.apply({event_id: 'browser-hertha-window', at: '2026-12-03T10:00:00+01:00', operation: 'show.change',
        payload: {show_id: SJ, change: 'rescheduled', new_starts_at: HERTHA_NEW, new_ends_at: '2026-12-30T14:55:00+01:00'}});
      const p = (await cc.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.find(x => x.purchase_id === wBought.purchase_id);
      wUntil = p.refundable_until;
      const ev = await eventPageHasNoRefundDate(pageCC, wUntil);
      await tab(pageCC, 'purchases');
      const card = (await pageCC.locator('[data-purchase="' + wBought.purchase_id + '"]').innerText()).replace(/\s+/g, ' ');
      const refund = await pageCC.locator('[data-purchase="' + wBought.purchase_id + '"] [data-action=refund]').count();
      check('W7 while a reschedule refund window is open, the event page gives the change and the rule but no date, and the purchase card gives the date with Refund',
        wUntil === '2026-12-17T10:00:00+01:00' && ev.show.rules.reschedule_refund_until === wUntil && ev.ok && card.includes('A refund is open until ' + shownTime(wUntil) + '.') && refund === 1,
        {until: wUntil, banner: ev.banner, rule: ev.rule, card, refund});
      return 'Banner: "' + ev.banner + '"; rule: "' + ev.rule + '"; purchase card: "' + card + '" (MCP: refundable_until ' + wUntil + ')';
    });
    const phoneCC = await open(cc, PHONE);
    await step(phoneCC, 'Infra moves the clock past the window (Friday 18 December 09:00). At 390 px, open the game\'s page, then Purchases.',
      'The event page still gives the change and the rule and no date: nothing says a refund is open. The purchase card gives no refund date and no Refund. Over MCP the purchase can no longer be refunded, while the event still names the window\'s end.', async () => {
      await cc.world.advance('2026-12-18T09:00:00+01:00');
      const ev = await eventPageHasNoRefundDate(phoneCC, wUntil);
      await tab(phoneCC, 'purchases');
      const card = (await phoneCC.locator('[data-purchase="' + wBought.purchase_id + '"]').innerText()).replace(/\s+/g, ' ');
      const refund = await phoneCC.locator('[data-purchase="' + wBought.purchase_id + '"] [data-action=refund]').count();
      const p = (await cc.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.find(x => x.purchase_id === wBought.purchase_id);
      const width = await phoneCC.evaluate(() => document.documentElement.scrollWidth);
      check('W7 after a reschedule refund window has passed, the event page shows no refund date (shows.get still names it), and the purchase card neither the date nor Refund; 390 px fits',
        ev.show.rules.reschedule_refund_until === wUntil && p.refundable_until === null && ev.ok && !card.includes(shownTime(wUntil)) && !/refund is open/i.test(card) && refund === 0 && width <= PHONE.width,
        {banner: ev.banner, rule: ev.rule, card, refund, width, refundable_until: p.refundable_until});
      return 'Banner: "' + ev.banner + '"; rule: "' + ev.rule + '"; purchase card: "' + card + '" (MCP: refundable_until ' + p.refundable_until + ', the event\'s reschedule_refund_until ' + ev.show.rules.reschedule_refund_until + ')';
    });
    await phoneCC.context().close();

    // W7, a seat in an open claim, a postponement, then a cancellation: the listing the postponement took down keeps
    // that one cause on its card; the banner says only that the event is cancelled.
    sequence('w7p', 'A listing taken down by a postponement, then its event cancelled', null);
    const pc = await host('browser-turnrow-postponed-claim');
    const phonePC = await open(pc, PHONE);
    await step(phonePC, 'Over MCP, buy two Ronja Räubertochter seats from another fan; Infra delivers them; list both. Infra moves the clock past the listing cutoff (Friday 18 December 15:00); file a claim on one seat. Infra postpones Ronja Räubertochter at 16:00, then cancels it at 17:00. At 390 px, open My listings.',
      'The listing reads "Taken down" with one cause, "Taken down: the event was postponed and … was in an open claim at the time."; the banner says only "Event cancelled."; the page fits the width. Over MCP the postponement took it down, and the cancellation closed the claim.', async () => {
      const offer = (await pc.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 50})).listings.find(l => !l.own);
      const bought = (await pc.write('turnrow.purchases.create', {listing_id: offer.listing_id, quantity: 2, max_total_cents: offer.for_quantity.total_cents})).purchase;
      await pc.world.apply({event_id: 'browser-pc-delivery', at: data('clock.json').initial_time, operation: 'purchase.deliver',
        payload: {purchase_ref: {buyer_account_id: data('seed.json').account_id, show_id: WP, listing_id: offer.listing_id}}});
      const tickets = (await pc.agent.call('turnrow.wallet.list', {show_id: WP})).tickets.filter(t => t.purchase_id === bought.purchase_id);
      const listed = (await pc.write('turnrow.listings.create', {ticket_ids: tickets.map(t => t.ticket_id), price_per_ticket_cents: bought.price_per_ticket_cents, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      await pc.world.advance('2026-12-18T15:00:00+01:00');
      const claim = (await pc.write('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: [bought.seat_ids[0]], preferred_remedy: 'refund', note: 'The barcode does not scan.'})).claim;
      await pc.world.apply({event_id: 'browser-pc-postponed', at: '2026-12-18T16:00:00+01:00', operation: 'show.change', payload: {show_id: WP, change: 'postponed'}});
      await pc.world.apply({event_id: 'browser-pc-cancelled', at: '2026-12-18T17:00:00+01:00', operation: 'show.change', payload: {show_id: WP, change: 'cancelled'}});
      await tab(phonePC, 'listings');
      const card = phonePC.locator('[data-listing="' + listed.listing_id + '"]');
      await card.scrollIntoViewIfNeeded();
      const shown = (await card.innerText()).replace(/\s+/g, ' '), banner = await card.locator('[data-card-banner]').innerText(), why = await card.locator('[data-taken-down]').innerText();
      const l = (await pc.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(x => x.listing_id === listed.listing_id);
      const c = (await pc.agent.call('turnrow.claims.list', {})).claims.find(x => x.claim_id === claim.claim_id);
      const width = await phonePC.evaluate(() => document.documentElement.scrollWidth);
      check('W7 a listing taken down by a postponement keeps that one cause on its card after the event is cancelled, saying the seat was in an open claim at the time (the cancellation closed it), and the banner says only that the event is cancelled; 390 px fits',
        l.taken_down?.reason === 'event_postponed' && l.taken_down.claim_id === claim.claim_id && c.status === 'closed' && banner === 'Event cancelled.'
        && why === 'Taken down: the event was postponed and ' + fanSeats([bought.seat_ids[0]]) + ' was in an open claim at the time.'
        && /Taken down/.test(shown) && !shown.includes('this listing is taken down') && !/in your open claim/.test(shown) && width <= PHONE.width, {banner, why, width, claim: c.status, taken_down: l.taken_down});
      return shown + ' (MCP: claim ' + c.status + ', taken_down ' + JSON.stringify(l.taken_down) + ')';
    });
    await phonePC.context().close();

    // W7, a seat in an open claim and a reschedule, then the claim withdrawn: the listing the reschedule took down says
    // how the seat stood then, in the same words while the claim is open and after it is withdrawn.
    sequence('w7r', 'A listing taken down by a reschedule, then its claim withdrawn', null);
    const rc = await host('browser-turnrow-rescheduled-claim');
    const pageRC = await open(rc);
    const NEW_START = '2026-12-20T18:00:00+01:00';
    let rcListing, rcClaim, rcWhy;
    await step(pageRC, 'Over MCP, buy two Ronja Räubertochter seats from another fan; Infra delivers them; list both. Infra moves the clock past the listing cutoff (Friday 18 December 15:00); file a claim on one seat. Infra reschedules Ronja Räubertochter to Sunday 20 December 18:00 at 16:00. Open My listings.',
      'The listing reads "Taken down" and "Taken down: the event was rescheduled to Dec 20, 2026, 6:00 PM CET and … was in an open claim at the time."; the page fits the width. Over MCP the reschedule took it down, naming the claim, which is still open.', async () => {
      const offer = (await rc.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 50})).listings.find(l => !l.own);
      const bought = (await rc.write('turnrow.purchases.create', {listing_id: offer.listing_id, quantity: 2, max_total_cents: offer.for_quantity.total_cents})).purchase;
      await rc.world.apply({event_id: 'browser-rc-delivery', at: data('clock.json').initial_time, operation: 'purchase.deliver',
        payload: {purchase_ref: {buyer_account_id: data('seed.json').account_id, show_id: WP, listing_id: offer.listing_id}}});
      const tickets = (await rc.agent.call('turnrow.wallet.list', {show_id: WP})).tickets.filter(t => t.purchase_id === bought.purchase_id);
      rcListing = (await rc.write('turnrow.listings.create', {ticket_ids: tickets.map(t => t.ticket_id), price_per_ticket_cents: bought.price_per_ticket_cents, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      await rc.world.advance('2026-12-18T15:00:00+01:00');
      rcClaim = (await rc.write('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: [bought.seat_ids[0]], preferred_remedy: 'refund', note: 'The barcode does not scan.'})).claim;
      await rc.world.apply({event_id: 'browser-rc-rescheduled', at: '2026-12-18T16:00:00+01:00', operation: 'show.change',
        payload: {show_id: WP, change: 'rescheduled', new_starts_at: NEW_START, new_ends_at: '2026-12-20T19:45:00+01:00'}});
      await tab(pageRC, 'listings');
      const card = pageRC.locator('[data-listing="' + rcListing.listing_id + '"]');
      await card.scrollIntoViewIfNeeded();
      const shown = (await card.innerText()).replace(/\s+/g, ' ');
      rcWhy = await card.locator('[data-taken-down]').innerText();
      const l = (await rc.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(x => x.listing_id === rcListing.listing_id);
      const c = (await rc.agent.call('turnrow.claims.list', {})).claims.find(x => x.claim_id === rcClaim.claim_id);
      const width = await pageRC.evaluate(() => document.documentElement.scrollWidth);
      check('W7 a listing taken down by a reschedule while a seat was in an open claim says so in plain words, with the new time; 1360 px fits',
        l.taken_down?.reason === 'event_rescheduled' && l.taken_down.claim_id === rcClaim.claim_id && l.taken_down.new_starts_at === NEW_START && c.status === 'open'
        && rcWhy === 'Taken down: the event was rescheduled to ' + shownTime(NEW_START) + ' and ' + fanSeats([bought.seat_ids[0]]) + ' was in an open claim at the time.'
        && /Taken down/.test(shown) && !/in your open claim/.test(shown) && width <= DESKTOP.width, {why: rcWhy, width, claim: c.status, taken_down: l.taken_down});
      return shown + ' (MCP: claim ' + c.status + ', taken_down ' + JSON.stringify(l.taken_down) + ')';
    });
    const phoneRC = await open(rc, PHONE);
    await step(phoneRC, 'At 390 px, open Claims, click "Withdraw claim" on that claim, then "Withdraw"; then open My listings.',
      'The claim is withdrawn. The listing still reads "Taken down" with the same words, that the seat was in an open claim at the time; it never says the seat is in an open claim; the page fits the width. Over MCP the claim reads withdrawn and taken_down still names it.', async () => {
      await tab(phoneRC, 'claims');
      await phoneRC.click('[data-claim="' + rcClaim.claim_id + '"] [data-action=withdraw]'); await dialog(phoneRC);
      await write(phoneRC, 'dialog [data-action=dialog-confirm]', 'Claim withdrawn.');
      await tab(phoneRC, 'listings');
      const card = phoneRC.locator('[data-listing="' + rcListing.listing_id + '"]');
      await card.scrollIntoViewIfNeeded();
      const shown = (await card.innerText()).replace(/\s+/g, ' '), why = await card.locator('[data-taken-down]').innerText();
      const l = (await rc.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(x => x.listing_id === rcListing.listing_id);
      const c = (await rc.agent.call('turnrow.claims.list', {})).claims.find(x => x.claim_id === rcClaim.claim_id);
      const width = await phoneRC.evaluate(() => document.documentElement.scrollWidth);
      check('W7 after the claim is withdrawn, the listing the reschedule took down keeps the same words: the seat was in an open claim at the time, never that it is in one; 390 px fits',
        c.status === 'withdrawn' && l.taken_down?.reason === 'event_rescheduled' && l.taken_down.claim_id === rcClaim.claim_id && why === rcWhy
        && /Taken down/.test(shown) && !/in your open claim/.test(shown) && width <= PHONE.width, {why, before: rcWhy, width, claim: c.status, taken_down: l.taken_down});
      return shown + ' (MCP: claim ' + c.status + ', taken_down ' + JSON.stringify(l.taken_down) + ')';
    });
    await phoneRC.context().close();
    await pageRC.context().close();

    // Access that allows one of a card's two actions: each button shows by its own tool. The same run, loaded again with
    // access that allows taking a listing down but not editing it.
    sequence('a3', 'Access that allows taking a listing down but not editing it', null);
    const split = data('policies.json');
    split.sandbox = {...split.sandbox, allow: split.sandbox.allow.filter(t => t !== 'turnrow.listings.update')};
    await rc.world.load(split);
    const pageA3 = await open(rc);
    await step(pageA3, 'Infra loads Ines\'s dataset again with access that allows taking a listing down (turnrow.listings.delist) but not editing it (turnrow.listings.update). Over MCP, list one Hänsel und Gretel seat. Open My listings, then click "Delist" on that listing and "Delist" in the dialog.',
      'Every active or paused listing shows "Delist" and no "Edit"; the listing is taken down and back in the wallet. Over MCP an edit is refused (permission_denied) and the listing reads delisted.', async () => {
      const held = (await rc.agent.call('turnrow.wallet.list', {show_id: SC, status: ['held']})).tickets.map(k => k.ticket_id);
      const mine = (await rc.write('turnrow.listings.create', {ticket_ids: held.slice(0, 1), price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      await tab(pageA3, 'listings');
      const up = (await rc.agent.call('turnrow.my_listings.list', {})).listings.filter(l => ['active', 'paused'].includes(l.status));
      const buttons = await Promise.all(up.map(async l => ({id: l.listing_id, delist: await pageA3.locator('[data-listing="' + l.listing_id + '"] [data-action=delist]').count(),
        edit: await pageA3.locator('[data-listing="' + l.listing_id + '"] [data-action=edit-listing]').count()})));
      const edits = await pageA3.locator('[data-action=edit-listing]').count();
      const refused = await rc.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 5100}});
      await pageA3.click('[data-listing="' + mine.listing_id + '"] [data-action=delist]'); await dialog(pageA3);
      await write(pageA3, 'dialog [data-action=dialog-confirm]', 'Listing taken down; the seats are back in your wallet.');
      const after = (await rc.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === mine.listing_id);
      const tools = [...pageA3.discovered];
      check('A listing\'s Delist shows by its own tool: with delist allowed and update not, every listing still up offers Delist and none Edit, and Delist takes it down',
        up.some(l => l.listing_id === mine.listing_id) && buttons.every(b => b.delist === 1 && b.edit === 0) && edits === 0 && tools.includes('turnrow.listings.delist') && !tools.includes('turnrow.listings.update')
        && refused.status === 'permission_denied' && after.status === 'delisted' && after.taken_down === null, {buttons, edits, refused: refused.status, after: [after.status, after.taken_down]});
      return count(up.length, 'listing') + ' still up, each with Delist and no Edit; status "' + (await text(pageA3, '#status')) + '"; MCP: an edit ' + refused.status + ', the listing ' + after.status;
    });
    await pageA3.context().close();

    // S4. Read-only (scenario) run.
    sequence('s4', 'Read-only account (scenario profile)', null);
    const d = await host('browser-turnrow-read-only', {profile: 'scenario'});
    const pageD = await open(d);
    const writeControls = '[data-action=sell],[data-action=set-alert],[data-action=buy],[data-action=edit-listing],[data-action=delist],[data-action=deliver],[data-action=cancel-sale],[data-action=report-problem],[data-action=refund],[data-action=withdraw],[data-action=edit-alert],[data-action=delete-alert],[data-action=list]';
    const readOnly = [['#/show/' + WP + '/2///', 'Ronja Räubertochter, with tickets in the wallet', '.tr-ticket', async () => Math.min(12, (await d.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 200})).listings.length)],
      ['#/purchases', 'Purchases', '[data-purchase]', async () => (await d.agent.call('turnrow.purchases.list', {})).purchases.length],
      ['#/alerts', 'Price alerts', '[data-alert]', async () => (await d.agent.call('turnrow.alerts.list', {})).alerts.length]];
    for (const [hash, what, cards, expected] of readOnly) {
      await step(pageD, 'In a run whose policy allows reads only, open ' + what + '.', 'The read-only note shows and no write control does.', async () => {
        await nav(pageD, hash);
        const n = await pageD.locator(writeControls).count();
        check('S4 ' + what + ' shows its records and no write controls in a read-only run', n === 0 && await pageD.isVisible('.tr-readonly') && (await pageD.locator(cards).count()) === await expected());
        return (await text(pageD, '.tr-readonly')) + ' (' + n + ' write controls)';
      });
    }
    const avatarD = await avatarOf(pageD), nameD = (await d.agent.call('turnrow.account.get')).account.owner.name;
    check('S4 the read-only header shows the account\'s picture as well', avatarOk(avatarD, nameD), avatarD);
    await step(pageD, 'Go back to Ronja Räubertochter and pick the first listing.', 'The checkout panel shows the price and total without a Buy button.', async () => {
      await nav(pageD, '#/show/' + WP);
      await click(pageD, '.tr-ticket');
      check('S4 the read-only checkout has no Buy button', (await pageD.locator('[data-action=buy]').count()) === 0 && (await pageD.locator('[data-checkout]').count()) === 1);
      const cheapest = (await d.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 1})).listings[0];
      check('S4 the read-only order summary shows the cheapest listing\'s total from listings.search', (await pageD.getAttribute('[data-total]', 'data-total')) === String(cheapest.for_quantity.total_cents));
      return await text(pageD, '[data-checkout]');
    });
    pageD.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageD, 'Send an alert directly to the Host from the page.', 'The Host refuses it; nothing is saved.', async () => {
      const before = (await d.agent.call('turnrow.alerts.list', {})).alerts.length;
      const r = await pageD.evaluate(async show => {const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'turnrow.alerts.create', arguments: {show_id: show, quantity: 2, max_all_in_per_ticket_cents: 5000, adjacent_only: true, expected_version: {epoch: 1, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()};}, WP);
      check('S4 the Host refuses a write tool outside the policy', r.status === 403 && (await d.agent.call('turnrow.alerts.list', {})).alerts.length === before);
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP alerts.list unchanged';
    }, {shot: false});

    // P. Pictures, filters, order cards, record links, the credits page and the address of each.
    sequence('p1', 'Pictures, filters, order cards, record links and picture credits', {product: 'StubHub', page: 'Event page, listing rows with seat views, checkout, search filters, order cards', url: 'https://www.stubhub.com/'});
    const reload = async pg => {pg.navigating = true; try {await pg.reload(); await after(pg, 0);} finally {pg.navigating = false;}};
    // Pictures below the fold load lazily: each is asked to load now, and counted once it has decoded.
    const loaded = (pg, sel) => pg.locator(sel).evaluateAll(async xs => {
      await Promise.all(xs.map(i => {i.loading = 'eager'; return i.decode().catch(() => {});}));
      return xs.filter(i => i.complete && i.naturalWidth > 0 && i.alt.length > 10).length;
    });
    const cardsOf = pg => pg.locator('#main > .tr-grid .tr-showcard').evaluateAll(xs => xs.map(x => x.dataset.show));
    const upcomingOf = async args => upcoming(await allShows(a, args)).map(s => s.show_id);
    await step(page, 'Open the Ronja Räubertochter event page at 1360×900 and read the top row, the seating plan and the listing rows.', 'The thumbnail, title, time and venue are in one row at the top; the seating plan starts under it; every listing row has a loaded seat-view photograph.', async () => {
      await nav(page, '#/show/' + WP);
      const row = await page.evaluate(() => {
        const r = document.querySelector('.tr-event').getBoundingClientRect(), m = document.querySelector('.tr-map').getBoundingClientRect();
        return {rowHeight: Math.round(r.height), mapTop: Math.round(m.top + scrollY), thumb: !!document.querySelector('.tr-event img'), title: document.querySelector('.tr-event h2').textContent, when: document.querySelector('.tr-event .tr-when').textContent};
      });
      check('P the event top row is one compact row and the seating plan starts under it', row.rowHeight <= 110 && row.mapTop <= 320 && row.thumb && /Ronja Räubertochter/.test(row.title) && /CET/.test(row.when) && /Volksoper Wien/.test(row.when), row);
      const rows = await page.locator('.tr-ticket').count();
      check('P every listing row has a loaded seat-view photograph with alt text', rows > 0 && (await loaded(page, '.tr-ticket img')) === rows, {rows});
      check('P the venue photograph and the real seating chart are on the page, and nothing is drawn on a canvas', (await loaded(page, '.tr-venuepic img')) === 1 && (await loaded(page, '.tr-chart img')) === 1 && (await page.locator('canvas').count()) === 0);
      const listings = (await a.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 200})).listings;
      return 'Top row ' + row.rowHeight + ' px high, seating plan at y=' + row.mapTop + ' px; ' + rows + ' of ' + listings.length + ' listing rows, each with a photograph';
    });
    await step(page, 'Click the first listing.', 'The checkout panel opens with the event\'s large picture and the view from the chosen section.', async () => {
      await click(page, '.tr-ticket');
      check('P the order summary shows two loaded photographs: the event and the view from the section', (await loaded(page, '[data-checkout-pictures] img')) === 2);
      const first = (await a.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 1})).listings[0];
      return text(page, '[data-checkout]').then(x => x + ' (cheapest: ' + first.section_name + ')');
    });
    await step(page, 'Open Explore and choose the category Concerts.', 'Only concerts are listed; the address holds the filter.', async () => {
      await nav(page, '#/explore');
      await act(page, () => page.selectOption('select[name=kind]', 'concert'));
      const want = await upcomingOf({kind: 'concert'}), shown = await cardsOf(page);
      check('P the Concerts filter shows the upcoming concerts shows.search returns for kind concert', want.length > 0 && same(shown, want) && /#\/explore\/\/concert$/.test(page.url()), {shown, want});
      return shown.length + ' concerts; ' + page.url().split('#')[1];
    });
    const concerts = upcoming(await allShows(a, {kind: 'concert'}));
    const city = concerts[0].city;
    await step(page, 'Choose a city, then a first and last day.', 'The list narrows each time and matches shows.search with the same city and dates.', async () => {
      await act(page, () => page.selectOption('select[name=city]', city));
      const byCity = await upcomingOf({kind: 'concert', city});
      check('P the city filter matches shows.search for ' + city, same(await cardsOf(page), byCity) && /#\/explore\/\/concert\//.test(page.url()));
      const from = wallDay(concerts[0].starts_at), to = from;
      await act(page, () => page.fill('input[name=from]', from)); await act(page, () => page.fill('input[name=to]', to));
      const byDay = await upcomingOf({kind: 'concert', city, from, to});
      check('P the date filter matches shows.search for ' + from + ' to ' + to, byDay.length > 0 && same(await cardsOf(page), byDay) && new RegExp('/' + from + '/' + to + '$').test(page.url()), {shown: await cardsOf(page), byDay});
      await act(page, () => page.fill('input[name=to]', '2000-01-01'));
      check('P a last day before the first day says so and lists nothing', (await text(page, '.tr-empty')).includes('Check the dates'));
      return 'city ' + city + ', ' + from + ' to ' + to + ': ' + byDay.length + ' show(s)';
    });
    await step(page, 'Click "Clear filters", then reload, go back and go forward.', 'The full list returns; a reload, back and forward show the same list as the address says.', async () => {
      await click(page, '[data-action=clear-filters]');
      check('P clearing the filters shows every upcoming show again', same(await cardsOf(page), await upcomingOf({})));
      const hash = '#/explore//concert/' + encodeURIComponent(city);
      await nav(page, hash); const first = await cardsOf(page);
      await reload(page); check('P a reload keeps the filtered list', same(await cardsOf(page), first) && page.url().endsWith(hash));
      await nav(page, '#/sales'); await act(page, () => page.goBack()); check('P back returns to the filtered list', same(await cardsOf(page), first) && page.url().endsWith(hash));
      await act(page, () => page.goForward()); check('P forward returns to Sales', page.url().endsWith('#/sales'));
      const direct = await page.context().newPage(); direct.setDefaultTimeout(20000); watchPictures(direct, a.run);
      direct.navigating = true;
      try {await direct.goto(a.url + '/' + hash.replace(/^#/, '#')); await after(direct, 0).catch(() => {});} finally {direct.navigating = false;}
      check('P a direct visit to the filtered address shows the same list (with the session cookie)', same(await cardsOf(direct), first)); await direct.close();
      return 'The address ' + hash + ' shows ' + first.length + ' shows after reload, back/forward and a direct visit';
    });
    await step(page, 'Open Sales, Purchases and My listings.', 'Each record is an order card with the event\'s picture, not rows of labels.', async () => {
      const counts = {};
      for (const [view, sel, tool, key] of [['sales', '[data-sale]', 'turnrow.sales.list', 'sales'], ['purchases', '[data-purchase]', 'turnrow.purchases.list', 'purchases'], ['listings', '#main > [data-listing]', 'turnrow.my_listings.list', 'listings']]) {
        await tab(page, view);
        const n = await page.locator(sel).count(), want = (await a.agent.call(tool, {}))[key].length;
        check('P ' + view + ' shows ' + want + ' order cards, each with a photograph, and no table of label rows', n === want && (await loaded(page, sel + ' .tr-order-head img')) === n && (await page.locator('#main .tr-table').count()) === 0, {n, want});
        counts[view] = n;
      }
      return JSON.stringify(counts);
    });
    await step(page, 'Open Notices and click "Open" on a sale notice.', 'The sale\'s own card opens, alone, with a way back to all sales; a reload and a direct link show the same card.', async () => {
      await tab(page, 'notices');
      const sale = (await a.agent.call('turnrow.notices.list', {limit: 200})).notices.find(n => n.kind === 'sale' && n.sale_id);
      const link = page.locator('.tr-notice[data-kind=sale] [data-open=sale]').first();
      await act(page, () => link.click());
      const cards = await page.locator('[data-sale]').evaluateAll(xs => xs.map(x => x.dataset.sale));
      check('P the sale notice opens that sale only', cards.length === 1 && cards[0] === sale.sale_id && /#\/sales\/[^/]+$/.test(page.url()), {cards, sale: sale.sale_id});
      const url = page.url();
      await reload(page); check('P a reload keeps the single sale', (await page.locator('[data-sale]').count()) === 1 && page.url() === url);
      await click(page, '[data-action=all]'); check('P "All sales" lists every sale again', (await page.locator('[data-sale]').count()) === (await a.agent.call('turnrow.sales.list', {})).sales.length);
      await nav(page, '#/sales/sale-nope'); check('P a sale address with an unknown record is Not found', (await text(page, '.tr-page-title')) === 'Not found' && (await page.getAttribute('#app', 'data-view')) === 'not-found');
      for (const [kind, view] of [['delivery', 'purchases'], ['claim_decision', 'claims'], ['alert_triggered', 'alerts']]) {
        await tab(page, 'notices');
        const first = page.locator('.tr-notice[data-kind=' + kind + '] [data-open]').first();
        if (!(await first.count())) continue;
        await act(page, () => first.click());
        check('P the ' + kind + ' notice opens one record on ' + view, new RegExp('#/' + view + '/[^/]+$').test(page.url()) && (await page.locator('#main > section[data-' + {purchases: 'purchase', claims: 'claim', alerts: 'alert'}[view] + ']').count()) === 1);
      }
      return 'The notice opened ' + url.split('#')[1];
    });
    await step(page, 'Open an event\'s listings with the response claiming more listings than were returned.', 'A notice says how many of how many are shown and that the section prices cover only those.', async () => {
      await page.route('**/api/call', async route => {
        const body = JSON.parse(route.request().postData() || '{}');
        if (body.name !== 'turnrow.listings.search') return route.continue();
        const response = await route.fetch(), json = await response.json();
        json.total = json.listings.length + 40; return route.fulfill({response, json});
      });
      await nav(page, '#/show/' + WP + '/2///');
      const banner = await text(page, '[data-banner=partial]');
      await page.unroute('**/api/call');
      await nav(page, '#/show/' + WP + '/2///');
      check('P when total exceeds the listings returned, a notice says so (the response was altered by this test, as no show has more than 200 listings)', /^Showing \d+ of \d+ listings for 2 tickets: the section prices and counts cover only these/.test(banner));
      check('P with the real response there is no such notice', (await page.locator('[data-banner=partial]').count()) === 0 && (await a.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 200})).total > 0);
      return banner;
    });
    await step(page, 'Click "Picture credits" under the page.', 'Every photograph is listed with its Commons page, author and licence; its links open in a new tab.', async () => {
      await click(page, '[data-action=credits]');
      const credits = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures;
      const rows = await page.locator('[data-credit]').count();
      check('P the credits page lists all ' + Object.keys(credits).length + ' photographs, each with a loaded picture', rows === Object.keys(credits).length && (await loaded(page, '[data-credit] img')) === rows, {rows});
      const links = await page.locator('[data-credit] a').evaluateAll(xs => xs.map(x => [x.href, x.target, x.rel]));
      check('P every credit links to its Commons page and licence in a new tab with rel=noopener', links.length >= rows * 2 - rows && links.every(([h, t, r]) => /^https:\/\//.test(h) && t === '_blank' && /noopener/.test(r)));
      await reload(page); check('P a reload keeps the credits page', page.url().endsWith('#/credits') && (await page.locator('[data-credit]').count()) === rows);
      const person = await text(page, '[data-credits="Account picture"]');
      check('P the account picture has its own section, with its Commons file, author and licence', /^Account picture \(1\)/.test(person) && person.includes('Twemoji 1f464.svg · Twemoji by Twitter · CC BY 4.0'), person);
      const me = (await a.agent.call('turnrow.account.get')).account;
      return rows + ' credits, the page still reading ' + me.owner.name + '\'s account over MCP; ' + (await text(page, '.tr-sub'));
    });

    // B. A busy Host. While another MCP client holds Core's file lock, the Host answers for Core with a 400 or a 403
    // (runtime/web/server.cjs). Those answers are planted here in the Host's own words and shape, on the first read of the
    // page opened, on /api/tools (read again by Refresh) or on a write, so that each step is exact. The page must ask a read
    // again with backoff and jitter, show a calm busy page when its retries run out, and send a write once, keeping its
    // request ID for the next try.
    sequence('b1', 'A busy Host: reads asked again, the busy page, and a write sent once', null);
    const RAW = /Business operation not permitted|App is locked|Tool discovery failed|MCP request timed out|-32001|Invalid request token|"code"/;
    const FORBID = [403, 'Business operation not permitted'], TIMEOUT = [400, 'MCP request timed out: tools/call'], TIMEOUT_LIST = [400, 'MCP request timed out: tools/list'],
      LOCK = [400, JSON.stringify({code: -32001, message: 'App is locked; retry later. No write was committed.'})], NODISC = [400, 'Tool discovery failed'];
    // Answers the next calls of `tool`, and the next /api/tools reads, with the planted refusals in order, then lets the
    // Host answer. Counts every call of each, and keeps the request IDs of a write.
    async function plant(pg, {tool = 'turnrow.account.get', call = [], list = []} = {}) {
      const used = {call: 0, list: 0, ids: []};
      const answer = (route, x) => {planted.add(route.request()); return route.fulfill({status: x[0], contentType: 'application/json', body: JSON.stringify({error: x[1]})});};
      await pg.route('**/api/tools', route => {const x = list[used.list++]; return x ? answer(route, x) : route.fallback();});
      await pg.route('**/api/call', route => {
        const body = route.request().postDataJSON();
        if (body.name !== tool) return route.fallback();
        if (body.arguments.request_id) used.ids.push(body.arguments.request_id);
        const x = call[used.call++]; return x ? answer(route, x) : route.fallback();
      });
      return used;
    }
    const unplant = async pg => {await pg.unroute('**/api/tools'); await pg.unroute('**/api/call');};
    const onScreen = async pg => (await text(pg, '#main')) + ' ' + (await text(pg, '#status'));
    const noError = async pg => (await pg.locator('#status[data-error=true], [data-busy]').count()) === 0;
    await step(page, 'Open My tickets while the Host answers turnrow.wallet.list (the page\'s first read) four times with 403 "Business operation not permitted" (its answer when its own tool list fails under Core\'s lock), then answers.',
      'The page asks again after about 0.4, 0.9, 1.8 and 3.5 s and shows My tickets; nothing about the refusals reaches the screen.', async () => {
      const used = await plant(page, {tool: 'turnrow.wallet.list', call: [FORBID, FORBID, FORBID, FORBID]}), t0 = Date.now();
      await tab(page, 'wallet'); await unplant(page);
      const seconds = (Date.now() - t0) / 1000, shown = await onScreen(page), tickets = (await a.agent.call('turnrow.wallet.list', {})).tickets;
      check('B four 403s for a discovered tool, then an answer: My tickets shows after the backoff (6.6 s or more), with no error, no busy page and no Host text',
        used.call >= 5 && seconds >= 6.6 && await noError(page) && !RAW.test(shown) && (await page.locator('tr[data-seat]').count()) > 0 && tickets.length > 0, {calls: used.call, seconds, shown: shown.slice(0, 200)});
      return used.call + ' wallet.list calls (4 refused) in ' + seconds.toFixed(1) + ' s; status "' + (await text(page, '#status')) + '"; ' + (await page.locator('tr[data-seat]').count()) + ' seats shown; MCP wallet.list: ' + tickets.length + ' tickets';
    });
    await step(page, 'Open Sales, then click "Refresh" (which reads the tool list again) while the Host answers /api/tools once with 400 "Tool discovery failed" (its own tool list failed under Core\'s lock), then answers.',
      'The page asks for the tool list again and shows Sales, with no error.', async () => {
      await tab(page, 'sales');
      const used = await plant(page, {list: [NODISC]});
      await click(page, '[data-action=refresh]'); await unplant(page);
      const shown = await onScreen(page), sales = (await a.agent.call('turnrow.sales.list', {})).sales;
      check('B a 400 "Tool discovery failed" on /api/tools is asked again: Sales shows the sales sales.list returns, with no error and no Host text',
        used.list === 2 && await noError(page) && !RAW.test(shown) && (await page.locator('[data-sale]').count()) === sales.length, {list: used.list, shown: shown.slice(0, 200)});
      return used.list + ' /api/tools reads (1 refused); status "' + (await text(page, '#status')) + '"; ' + sales.length + ' sales, as MCP returns';
    });
    await step(page, 'Open Purchases while the Host refuses turnrow.purchases.list (the page\'s first read) five times in a row: 403, 400 "MCP request timed out", 403, 400 "MCP request timed out" (tool list), then Core\'s own lock answer, 400 {"code":-32001,"message":"App is locked; …"}.',
      'After its four retries the page shows a calm "Turnrow is busy right now" page with Try again, and the tab title says so; no Host or Core text reaches the screen.', async () => {
      const used = await plant(page, {tool: 'turnrow.purchases.list', call: [FORBID, TIMEOUT, FORBID, TIMEOUT_LIST, LOCK]});
      await tab(page, 'purchases');
      const shown = await onScreen(page);
      await unplant(page);
      const me = (await a.agent.call('turnrow.account.get')).account;
      check('B out of retries the page shows the busy page with Try again, no error and no Host or Core text',
        used.call === 5 && (await page.locator('[data-busy] [data-action=try-again]').count()) === 1 && (await page.locator('#status[data-error=true]').count()) === 0
        && /Turnrow is busy right now/.test(shown) && !RAW.test(shown) && (await page.title()) === 'Turnrow is busy · Turnrow', {calls: used.call, shown: shown.slice(0, 200)});
      return 'Page: "' + (await text(page, '[data-busy]')) + '"; status "' + (await text(page, '#status')) + '"; tab "' + (await page.title()) + '"; ' + used.call + ' purchases.list calls, all refused; MCP account.get answers for ' + me.owner.name;
    });
    await step(page, 'Click "Try again" now that the Host answers.', 'Purchases shows, as purchases.list returns, and the page is up to date.', async () => {
      await click(page, '[data-busy] [data-action=try-again]');
      const purchases = (await a.agent.call('turnrow.purchases.list', {})).purchases;
      check('B Try again shows Purchases once Turnrow answers', (await page.locator('[data-busy]').count()) === 0 && (await page.locator('[data-purchase]').count()) === purchases.length
        && (await text(page, '#status')) === 'Up to date.');
      return 'Status "' + (await text(page, '#status')) + '"; ' + purchases.length + ' purchases, as MCP returns';
    });
    const pairWP = (await a.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, adjacent_only: true, limit: 1})).listings[0].for_quantity.all_in_per_ticket_cents;
    const busyMax = Math.max(1, Math.floor(pairWP / 100) - 5);
    let busyWrite;
    await step(page, 'Open Ronja Räubertochter, click "Set price alert", ask for 2 seats together up to ' + money(busyMax * 100) + ' each (the cheapest pair is ' + money(pairWP) + ') and click "Save alert" while the Host answers the write with Core\'s lock, 400 {"code":-32001,…}.',
      'The page sends the write once and does not repeat it by itself; the dialog says in plain words that Turnrow is busy and that trying again resends the same request; no alert is saved.', async () => {
      await nav(page, '#/show/' + WP);
      const before = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.length;
      await page.click('[data-action=set-alert]'); await dialog(page);
      await page.fill('dialog input[name=max]', String(busyMax));
      busyWrite = await plant(page, {tool: 'turnrow.alerts.create', call: [LOCK]});
      await page.click('dialog [data-action=dialog-submit]'); await refused(page, 'busy');
      await page.waitForTimeout(1500); // a page that resent the write by itself would have done so by now
      const box = await text(page, 'dialog .form-error'), status = await text(page, '#status'), after = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.length;
      check('B a write that meets a busy Host is sent once, says Turnrow is busy in plain words, and saves nothing', busyWrite.call === 1 && /Turnrow is busy right now/.test(box)
        && !RAW.test(box + ' ' + status) && after === before, {calls: busyWrite.call, box, status});
      return 'Dialog: "' + box + '"; ' + busyWrite.call + ' alerts.create ' + (busyWrite.call === 1 ? 'call' : 'calls') + ' sent; MCP alerts.list: ' + after + (after === 1 ? ' alert' : ' alerts') + ' for the show, as before';
    });
    await step(page, 'Click "Save alert" again.', 'The page resends the same request, with the same request ID, and the alert is saved once.', async () => {
      await write(page, 'dialog [data-action=dialog-submit]', 'Price alert saved.');
      await unplant(page);
      const saved = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.filter(x => x.status === 'active' && x.max_all_in_per_ticket_cents === busyMax * 100);
      check('B the second click resends the write with the same request ID, and exactly one alert is saved', busyWrite.ids.length === 2 && busyWrite.ids[0] === busyWrite.ids[1] && saved.length === 1);
      return 'Request IDs ' + busyWrite.ids.join(' = ') + '; MCP alerts.list: one active alert at ' + money(saved[0].max_all_in_per_ticket_cents);
    });

    // G. The GUI standard of 2026-12-16: malformed, empty and unknown addresses; tab titles; the loading state; reads that
    // are not repeated; the background check (a record deleted elsewhere, a stale refusal, two failed checks, an expired
    // session); dialogs and panels (Escape, aria-expanded, focus); required fields; wording.
    sequence('g1', 'Addresses, tab titles, loading, the background check, dialogs and panels', null);
    const notFoundShown = async pg => (await pg.getAttribute('#app', 'data-view')) === 'not-found' && (await text(pg, '.tr-page-title')) === 'Not found' && (await pg.title()) === 'Not found · Turnrow'
      && (await pg.locator('#status[data-error=true]').count()) === 0 && !/URI|malformed|Some of the details/i.test(await onScreen(pg))
      && (await pg.locator('.tr-nav [aria-current=page]').count()) === 0 && (await text(pg, '#status')) === '';
    const MALFORMED = [...['show', 'sell', 'listings', 'sales', 'purchases', 'claims', 'alerts', 'explore', 'wallet', 'payments', 'notices', 'credits'].map(v => '#/' + v + '/%E0%A4%A'), '#/%E0%A4%A'];
    await step(page, 'From the open page, follow, one after another, an address with a malformed escape for every view, and one in place of the view: ' + MALFORMED.join(', ') + '.',
      'Each shows Turnrow\'s Not found page with the tab title "Not found · Turnrow", no tab marked and nothing on the status line: no script error, no refusal and never the page before.', async () => {
      const seen = {};
      for (const h of MALFORMED) {await nav(page, h); seen[h] = await notFoundShown(page);}
      const mcp = await a.agent.call('turnrow.shows.get', {show_id: '%E0%A4%A'});
      check('G every malformed address shows Not found, never a raw error or the previous page', Object.values(seen).every(Boolean) && mcp.status !== 'ok', seen);
      return Object.values(seen).filter(Boolean).length + ' of ' + MALFORMED.length + ' addresses show Not found; MCP shows.get with that text: ' + mcp.status;
    });
    await step(page, 'Open the same ' + MALFORMED.length + ' addresses directly: each as a new load of the page in this tab.',
      'Each shows the same calm Not found page, with the tab title "Not found · Turnrow": no script error, no refusal, no raw "URI malformed".', async () => {
      const seen = {}, origin = new URL(a.accessUrl).origin, errors = () => report.console.filter(x => x.page === page.trId && x.type === 'pageerror').length, before = errors();
      for (const h of MALFORMED) {
        page.navigating = true;
        try {
          await page.goto('about:blank');
          await page.goto(origin + '/' + h);
          await page.waitForFunction(() => document.querySelector('#app')?.dataset.view === 'not-found' && document.querySelector('#app').getAttribute('aria-busy') === 'false').catch(() => {});
        } finally {page.navigating = false;}
        seen[h] = await notFoundShown(page) && new URL(page.url()).hash === h;
      }
      const me = (await a.agent.call('turnrow.account.get')).account;
      check('G every malformed address opened directly shows Not found, with no script error', Object.values(seen).every(Boolean) && errors() === before && me.owner.name === 'Ines Varela', {seen, errors: errors() - before});
      return Object.values(seen).filter(Boolean).length + ' of ' + MALFORMED.length + ' direct loads show Not found; ' + (errors() - before) + ' script errors; MCP account.get: ' + me.owner.name;
    });
    await step(page, 'Click the Sales tab.', 'The next click works: Sales shows the sales sales.list returns.', async () => {
      await tab(page, 'sales');
      const sales = (await a.agent.call('turnrow.sales.list', {})).sales;
      check('G after a malformed address the next click shows its page', (await page.getAttribute('#app', 'data-view')) === 'sales' && (await page.locator('[data-sale]').count()) === sales.length && (await page.title()) === 'Sales · Turnrow');
      return 'Tab "' + (await page.title()) + '"; ' + sales.length + ' sales, as MCP returns';
    });
    const NOPAGE = ['#/show/', '#/sell', '#/sell/', '#/nonsense', '#/constructor', '#/wallet/extra', '#/show/a%20b', '#/claims/'+ '%20'];
    await step(page, 'Open addresses that name no page: ' + NOPAGE.join(', ') + '.', 'Each shows Not found: an empty event, a Sell page without its event, an unknown view, a view with parts it does not take, a malformed record ID. (A filter value the event page cannot use keeps the page with a note: sequence a2.)', async () => {
      const seen = {};
      for (const h of NOPAGE) {await nav(page, h); seen[h] = await notFoundShown(page);}
      const mcp = await a.agent.call('turnrow.shows.get', {show_id: ''});
      check('G empty, unknown and malformed parts show Not found', Object.values(seen).every(Boolean) && mcp.status === 'invalid_arguments', seen);
      return Object.values(seen).filter(Boolean).length + ' of ' + NOPAGE.length + ' show Not found; MCP shows.get with an empty ID: ' + mcp.status;
    });
    await step(page, 'Type only spaces in the search box and press Enter; then open #/explore/%20%20.', 'An empty search is Explore, never "Results for “”" with everything.', async () => {
      await page.fill('.tr-search input', '   '); await act(page, () => page.press('.tr-search input', 'Enter'));
      const first = {url: new URL(page.url()).hash, heading: await text(page, '.tr-page-title')};
      await nav(page, '#/explore/%20%20');
      const second = {heading: await text(page, '.tr-page-title'), title: await page.title(), cards: await page.locator('#main > .tr-grid .tr-showcard').count()};
      const next = upcoming(await allShows(a));
      check('G an empty search shows Explore', first.url === '#/explore' && first.heading === 'Explore events' && second.heading === 'Explore events' && second.title === 'Explore events · Turnrow' && second.cards === next.length, {first, second});
      return 'Enter on spaces: ' + first.url + ' "' + first.heading + '"; #/explore/%20%20: "' + second.heading + '", ' + second.cards + ' upcoming events (MCP: ' + next.length + ')';
    });
    const showSJ = (await a.agent.call('turnrow.shows.get', {show_id: SJ})).show, oneSale = (await a.agent.call('turnrow.sales.list', {})).sales[0];
    const TITLES = [['#/explore', 'Explore events · Turnrow'], ['#/explore/Hertha', 'Results for “Hertha” · Turnrow'], ['#/show/' + SJ, showSJ.title + ' · Turnrow'],
      ['#/sell/' + WP, 'Sell tickets for Ronja Räubertochter · Turnrow'], ['#/wallet', 'My tickets · Turnrow'], ['#/listings', 'My listings · Turnrow'], ['#/sales', 'Sales · Turnrow'],
      ['#/sales/' + oneSale.sale_id, 'Sales · Turnrow'], ['#/payments', 'Payments · Turnrow'], ['#/purchases', 'Purchases · Turnrow'], ['#/claims', 'Guarantee claims · Turnrow'],
      ['#/alerts', 'Price alerts · Turnrow'], ['#/notices', 'Notices · Turnrow'], ['#/credits', 'Picture credits · Turnrow'], ['#/nonsense', 'Not found · Turnrow']];
    await step(page, 'Open every page in turn and read the tab title.', 'Each page sets its own title, "<page or event> · Turnrow"; none keeps the title of the page before.', async () => {
      const seen = [];
      for (const [h, want] of TITLES) {await nav(page, h); seen.push([h, await page.title(), want]);}
      const mcpTitle = (await a.agent.call('turnrow.shows.get', {show_id: SJ})).show.title;
      check('G every page has its own tab title; the event\'s is its title from shows.get', seen.every(([, got, want]) => got === want) && mcpTitle === showSJ.title, seen.filter(([, got, want]) => got !== want));
      return seen.map(([h, got]) => h.replace(/show-[a-z0-9-]+|sale-[a-z0-9-]+/, '…') + ' → "' + got + '"').join('; ');
    }, {shot: false});
    await nav(page, '#/purchases');
    let slowRelease;
    await step(page, 'From Purchases, open Notices while Turnrow is slow to answer its read (held back until the next step).', 'While it loads, a loading panel replaces Purchases, the status line says "Loading…" (not "Up to date.") and the tab title says it is loading.', async () => {
      const gate = new Promise(done => {slowRelease = done;});
      await page.route('**/api/call', async route => {if (route.request().postDataJSON().name === 'turnrow.notices.list') await Promise.race([gate, new Promise(d => setTimeout(d, 8000))]); return route.fallback();});
      await page.evaluate(() => {location.hash = '#/notices';});
      await page.waitForSelector('#main [data-loading]');
      const during = {status: await text(page, '#status'), state: await page.getAttribute('#status', 'data-state'), title: await page.title(), purchases: await page.locator('[data-purchase]').count(), busy: await page.getAttribute('#app', 'aria-busy')};
      const n = (await a.agent.call('turnrow.notices.list', {limit: 200})).notices.length;
      check('G a page change shows a visible loading state, never the old page with "Up to date."', during.status === 'Loading…' && during.state === 'loading' && during.title === 'Loading… · Turnrow' && during.purchases === 0 && during.busy === 'true' && n > 0, during);
      return 'While loading: status "' + during.status + '", tab "' + during.title + '", ' + during.purchases + ' purchase cards on screen; MCP notices.list: ' + n + ' notices';
    });
    await step(page, 'Let the read finish.', 'Notices shows, and only now does the status line say "Up to date.".', async () => {
      slowRelease();
      await page.waitForFunction(() => document.querySelector('#app').dataset.view === 'notices' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      await page.unroute('**/api/call');
      const n = (await a.agent.call('turnrow.notices.list', {limit: 200})).notices.length;
      check('G after the read, the page and "Up to date."', (await page.locator('.tr-notice').count()) === n && (await text(page, '#status')) === 'Up to date.' && (await page.title()) === 'Notices · Turnrow');
      return n + ' notices, as MCP returns; status "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'Move between My tickets, My listings, Sales, Purchases, My tickets and Sales again, nothing having changed, and count what the page asks the Host.',
      'No page change reads the tool list or the account again (only the background check reads the account, every 3 s), and the shows list is read at most once.', async () => {
      const asked = [];
      const listen = req => {const u = new URL(req.url()).pathname; if (u === '/api/tools') asked.push('tools'); else if (u === '/api/call') asked.push(req.postDataJSON().name);};
      page.on('request', listen);
      const t0 = Date.now();
      for (const v of ['wallet', 'listings', 'sales', 'purchases', 'wallet', 'sales']) await tab(page, v);
      page.off('request', listen);
      const seconds = (Date.now() - t0) / 1000, count = name => asked.filter(x => x === name).length;
      const me = (await a.agent.call('turnrow.account.get')).account;
      check('G page changes read neither the tool list nor the account; the shows list at most once', count('tools') === 0 && count('turnrow.account.get') <= Math.ceil(seconds / 3) + 1 && count('turnrow.shows.search') <= 8 && me.owner.name === 'Ines Varela',
        {seconds, tools: count('tools'), account: count('turnrow.account.get'), search: count('turnrow.shows.search')});
      return '6 page changes in ' + seconds.toFixed(1) + ' s: /api/tools ' + count('tools') + ', account.get ' + count('turnrow.account.get') + ' (the background check), shows.search ' + count('turnrow.shows.search') + ', ' + asked.length + ' calls in all';
    }, {shot: false});
    await step(page, 'Reload the page on My tickets, then on Explore; then open My tickets and go back to Explore with the tab; count the calls before each page is drawn.',
      'A load reads the tool list, the account and, where the page needs them, the list of every event once (shows.search, page by page) and the venues once: My tickets the tickets as well, Explore nothing more. Back on Explore with nothing changed, one read of the account confirms the list is current: no shows.search.', async () => {
      const total = (await a.agent.call('turnrow.shows.search', {limit: 1})).total, pages = Math.max(1, Math.ceil(total / 100));
      const venues = new Set((await allShows({agent: a.agent})).map(x => x.venue_id)).size;
      const counted = async load => {
        const mark = page.calls.length;
        await load();
        const calls = page.calls.slice(mark), by = tool => calls.filter(c => (c.tool || c.path) === tool).length;
        return {all: calls.length, tools: by('/api/tools'), account: by('turnrow.account.get'), search: by('turnrow.shows.search'), venues: by('turnrow.venues.get'), wallet: by('turnrow.wallet.list')};
      };
      const reload = view => counted(async () => {
        page.navigating = true;
        try {await page.reload(); await page.waitForFunction(v => document.querySelector('#app')?.dataset.view === v && document.querySelector('#app').getAttribute('aria-busy') === 'false' && Number(document.querySelector('#app').dataset.renders) > 0, view);}
        finally {page.navigating = false;}
      });
      await tab(page, 'wallet');
      const wallet = await reload('wallet');
      await nav(page, '#/explore');
      const explore = await reload('explore');
      await tab(page, 'wallet');
      const back = await counted(() => tab(page, 'explore'));
      check('G a reload of My tickets reads the tool list, the account, every event once, the venues once and the tickets',
        wallet.tools === 1 && wallet.search === pages && wallet.venues === venues && wallet.wallet === 1 && wallet.all <= 2 + pages + venues + 1 + 1, {wallet, pages, venues});
      check('G a reload of Explore reads the tool list, the account and every event once, and no venue',
        explore.tools === 1 && explore.search === pages && explore.venues === 0 && explore.all <= 2 + pages + 1, {explore, pages});
      check('G back on Explore with nothing changed, one read of the account and no shows.search', back.search === 0 && back.account >= 1 && back.account <= 2 && back.all === back.account, back);
      return 'My tickets reload: ' + wallet.all + ' calls (shows.search ' + wallet.search + ', venues.get ' + wallet.venues + '); Explore reload: ' + explore.all + ' calls (shows.search ' + explore.search + '); back to Explore: ' + back.all + ' (account.get ' + back.account + ')';
    }, {shot: false});
    // The reviewer's steps (review of 2026-12-16, problem 3), with two alerts set over MCP for this purpose.
    const pairG = (await a.agent.call('turnrow.listings.search', {show_id: WP, quantity: 3, limit: 1})).listings[0].for_quantity.all_in_per_ticket_cents;
    const lowMax = Math.max(100, (Math.floor(pairG / 100) - 12) * 100);
    const made = [];
    for (const quantity of [3, 4]) made.push((await a.write('turnrow.alerts.create', {show_id: WP, quantity, max_all_in_per_ticket_cents: lowMax, adjacent_only: false})).alert);
    await step(page, 'Two price alerts for Ronja Räubertochter are set over MCP; open Price alerts. Then the separate MCP session deletes the first (turnrow.alerts.delete); wait, clicking nothing.',
      'Within a few seconds the page shows that alert as Deleted with no Delete button, by itself; the status line says "Up to date." only after that read.', async () => {
      await tab(page, 'alerts');
      const before = await page.getAttribute('[data-alert="' + made[0].alert_id + '"]', 'data-status'), shownRenders = await renders(page);
      const r = await a.write('turnrow.alerts.delete', {id: made[0].alert_id}), t0 = Date.now();
      await page.waitForFunction(id => document.querySelector('[data-alert="' + id + '"]')?.dataset.status === 'deleted', made[0].alert_id, {timeout: 8000});
      const seconds = (Date.now() - t0) / 1000, mcp = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === made[0].alert_id);
      check('G an alert deleted elsewhere shows as deleted within 6 s with no click (review of 2026-12-16, problem 3)', before === 'active' && r.status === 'committed' && mcp.status === 'deleted' && seconds <= 6
        && (await page.locator('[data-alert="' + made[0].alert_id + '"] [data-action=delete-alert]').count()) === 0 && (await renders(page)) === shownRenders && (await text(page, '#status')) === 'Up to date.', {before, seconds});
      return 'Before: ' + before + '; MCP alerts.delete ' + r.status + '; the card read "' + (await text(page, '[data-alert="' + made[0].alert_id + '"] .tr-badge')) + '" after ' + seconds.toFixed(1) + ' s; status "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'Click "Delete" on the second alert; while the dialog is open, the MCP session deletes that alert; then click "Delete" in the dialog.',
      'The Delete button reads aria-expanded="true" while its dialog is open; the status line says a change is waiting; Turnrow refuses the stale delete, the dialog closes and the page reads again: the alert shows as Deleted, and the focus is on the next alert\'s "Delete", or on the page when there is none.', async () => {
      const button = '[data-alert="' + made[1].alert_id + '"] [data-action=delete-alert]';
      await page.click(button); await dialog(page);
      const expanded = await page.getAttribute(button, 'aria-expanded'), asked = await text(page, 'dialog[open] h2');
      const r = await a.write('turnrow.alerts.delete', {id: made[1].alert_id});
      await page.waitForSelector('#status[data-state=changed]', {timeout: 8000});
      const waiting = await text(page, '#status');
      await page.click('dialog [data-action=dialog-confirm]'); await refused(page, 'stale_version');
      const card = await page.getAttribute('[data-alert="' + made[1].alert_id + '"]', 'data-status'), focus = await page.evaluate(() => document.activeElement?.dataset.action || document.activeElement?.id || document.activeElement?.tagName),
        next = (await page.locator('[data-action=delete-alert]').count()) ? 'delete-alert' : 'main';
      check('G a stale delete is refused and the page then shows the current state', expanded === 'true' && asked === 'Delete this price alert?' && r.status === 'committed' && /Something changed elsewhere/.test(waiting)
        && card === 'deleted' && !(await page.isVisible('dialog[open]')) && /The page now shows the current state/.test(await text(page, '#status')) && focus === next, {expanded, waiting, card, focus, next});
      return 'Dialog "' + asked + '" (aria-expanded ' + expanded + '); waiting: "' + waiting + '"; after the refusal: card ' + card + ', status "' + (await text(page, '#status')) + '", focus on ' + focus;
    });
    await step(page, 'The Host answers the next two background checks (turnrow.account.get) with Core\'s lock, 400 {"code":-32001,…}, then answers again.',
      'After the first failed check nothing changes on screen; after the second the status line says, calmly, that Turnrow could not check for changes; the next good check says "Up to date." again. No Host or Core text reaches the screen.', async () => {
      await nav(page, '#/alerts');
      const used = await plant(page, {call: [LOCK, LOCK]}), t0 = Date.now();
      while (used.call < 1 && Date.now() - t0 < 8000) await page.waitForTimeout(100);
      await page.waitForTimeout(300);
      const afterOne = await text(page, '#status');
      while (used.call < 2 && Date.now() - t0 < 12000) await page.waitForTimeout(100);
      await page.waitForSelector('#status[data-state=sync]', {timeout: 3000});
      const afterTwo = await text(page, '#status'), error = await page.getAttribute('#status', 'data-error');
      await page.waitForSelector('#status[data-state=fresh]', {timeout: 8000});
      await unplant(page);
      const me = (await a.agent.call('turnrow.account.get')).account;
      check('G the background warning shows only after two failed checks in a row, in the page\'s own words, and goes after a good one',
        used.call >= 3 && afterOne === 'Up to date.' && afterTwo === 'Turnrow could not check this page for changes. It tries again every few seconds.' && error === null && !RAW.test(afterOne + afterTwo) && me.time_zone === ACCOUNT_ZONE, {afterOne, afterTwo, calls: used.call});
      return 'After one failed check: "' + afterOne + '"; after two: "' + afterTwo + '"; then "' + (await text(page, '#status')) + '"';
    });
    await step(page, 'On the Hertha BSC v SV Darmstadt 98 event page, open "How many tickets?" and press Escape; open "Seating plan" below the rules and press Escape; pick the cheapest listing and press Escape.',
      'Escape closes the dialog (its button reads aria-expanded "true" while it is open and "false" after, and gets the focus back), the Seating plan panel (its summary gets the focus back) and the order summary (the listing\'s row gets the focus back).', async () => {
      await nav(page, '#/show/' + SJ);
      await page.click('[data-action=quantity]'); await dialog(page);
      const open = await page.getAttribute('[data-action=quantity]', 'aria-expanded');
      await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
      await page.waitForTimeout(50);
      const q = {open, after: await page.getAttribute('[data-action=quantity]', 'aria-expanded'), focus: await page.evaluate(() => document.activeElement?.dataset.action)};
      await page.click('.tr-seating summary');
      await page.keyboard.press('Escape');
      const d = {open: await page.evaluate(() => document.querySelector('.tr-seating').open), focus: await page.evaluate(() => document.activeElement?.tagName)};
      const cheapest = (await a.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 1})).listings[0];
      await click(page, '.tr-ticket[data-listing="' + cheapest.listing_id + '"]');
      await page.focus('[data-action=buy]');
      await act(page, () => page.keyboard.press('Escape'));
      const c = {panel: await page.locator('[data-checkout]').count(), focus: await page.evaluate(() => document.activeElement?.dataset.listing), url: new URL(page.url()).hash};
      check('G Escape closes the quantity dialog, the Seating plan panel and the order summary, and the focus returns to what opened each',
        q.open === 'true' && q.after === 'false' && q.focus === 'quantity' && d.open === false && d.focus === 'SUMMARY' && c.panel === 0 && c.focus === cheapest.listing_id && !c.url.includes(cheapest.listing_id), {q, d, c});
      return 'Quantity: aria-expanded ' + q.open + ' → ' + q.after + ', focus on ' + q.focus + '; Seating plan open ' + d.open + ', focus on ' + d.focus + '; order summary panels ' + c.panel + ', focus on the listing row; MCP cheapest: ' + money(cheapest.for_quantity.all_in_per_ticket_cents);
    });
    await step(page, 'On Ronja Räubertochter, click "Set price alert"; leave the maximum empty and click "Save alert"; then type ' + money(lowMax) + ' for 5 tickets and click "Save alert".',
      'The maximum\'s label says it is required, and the empty field gets the form\'s own message with nothing saved; the second Save saves the alert, closes the dialog and gives the focus back to "Set price alert".', async () => {
      await nav(page, '#/show/' + WP);
      const before = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.length;
      await page.click('[data-action=set-alert]'); await dialog(page);
      const label = await text(page, 'dialog label:has(input[name=max])');
      await page.click('dialog [data-action=dialog-submit]');
      const said = await text(page, 'dialog [data-form-error]'), mid = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.length;
      await page.selectOption('dialog select[name=quantity]', '5');
      await page.fill('dialog input[name=max]', String(lowMax / 100));
      await write(page, 'dialog [data-action=dialog-submit]', 'Price alert saved.');
      await page.waitForFunction(() => !document.querySelector('dialog[open]'));
      await page.waitForFunction(() => document.activeElement?.dataset.action === 'set-alert', null, {timeout: 3000}).catch(() => {});
      const focus = await page.evaluate(() => ({action: document.activeElement?.dataset.action, expanded: document.activeElement?.getAttribute('aria-expanded')}));
      const after = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts;
      check('G a required maximum says so and gets the form\'s own message; after Save the focus is back on "Set price alert"', /\(required\)/.test(label) && said === 'Enter the most you will pay per ticket, fees included, in euros.'
        && mid === before && after.length === before + 1 && after.some(x => x.quantity === 5 && x.max_all_in_per_ticket_cents === lowMax) && focus.action === 'set-alert' && focus.expanded === 'false', {label, said, focus});
      return 'Label "' + label + '"; empty: "' + said + '"; MCP alerts.list ' + before + ' → ' + mid + ' → ' + after.length + '; focus on ' + focus.action + ' (aria-expanded ' + focus.expanded + ')';
    });
    await step(page, 'On the Price alerts page, click "Edit" on that alert, change the maximum to ' + money(lowMax + 100) + ' and click "Save changes".', 'The alert is updated and the focus is back on that alert\'s "Edit" button, drawn anew.', async () => {
      await tab(page, 'alerts');
      const mine5 = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.quantity === 5 && x.status === 'active');
      await page.click('[data-alert="' + mine5.alert_id + '"] [data-action=edit-alert]'); await dialog(page);
      await page.fill('dialog input[name=max]', String(lowMax / 100 + 1));
      await write(page, 'dialog [data-action=dialog-submit]', 'Price alert updated.');
      await page.waitForFunction(id => document.activeElement?.closest('[data-alert]')?.dataset.alert === id && document.activeElement?.dataset.action === 'edit-alert', mine5.alert_id, {timeout: 3000}).catch(() => {});
      const focus = await page.evaluate(() => ({alert: document.activeElement?.closest('[data-alert]')?.dataset.alert, action: document.activeElement?.dataset.action}));
      const now = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === mine5.alert_id);
      check('G after "Save changes" the focus returns to the Edit button that opened the dialog', now.max_all_in_per_ticket_cents === lowMax + 100 && focus.alert === mine5.alert_id && focus.action === 'edit-alert', focus);
      return 'MCP: ' + money(now.max_all_in_per_ticket_cents) + '; focus on ' + focus.action + ' of that alert';
    });
    await step(page, 'On Hertha BSC v SV Darmstadt 98, choose 1 ticket, pick the cheapest listing, clear "Maximum total I will pay" and click "Buy".',
      'Singular words for one ticket ("1 ticket", never "1 ticket together"; "1 listing" when one); the maximum\'s label says it is required, and the empty field gets the page\'s own message; nothing is bought.', async () => {
      await nav(page, '#/show/' + SJ + '/1');
      const one = (await a.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 200})), had = (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
      const head = await text(page, '.tr-count'), qty = await text(page, '[data-action=quantity]'), oneRow = await text(page, '.tr-ticket');
      await click(page, '.tr-ticket[data-listing="' + one.listings[0].listing_id + '"]');
      const label = await text(page, 'label:has(input[name=max_total])');
      await page.fill('input[name=max_total]', '');
      await page.click('[data-action=buy]');
      const said = await text(page, '[data-checkout] [data-form-error]');
      const bought = (await a.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
      check('G one ticket reads in the singular (never "1 ticket together"), and an empty maximum total gets the page\'s own message and buys nothing', qty === '1 ticket ▾' && head.startsWith(one.listings.length === 1 ? '1 listing for 1 ticket' : one.listings.length + ' listings for 1 ticket')
        && /1 ticket/.test(oneRow) && !/1 ticket together|Seated together/.test(oneRow + ' ' + (await text(page, '[data-checkout]')))
        && /\(required\)/.test(label) && /^Enter the most you will pay in all, in euros/.test(said) && bought === had, {qty, head, label, said, bought});
      return 'Button "' + qty + '"; "' + head + '"; empty maximum: "' + said + '"; MCP purchases for the game: ' + bought;
    });
    await step(page, 'In a second window on the same run, the Host answers the next background check with 403 "Invalid request token" (the session no longer matches).',
      'The page says, calmly, that the session has expired, with a Reload button; it stops checking (no further reads in the next 7 s); no Host text reaches the screen.', async () => {
      const other = await open(a);
      const used = await plant(other, {call: [[403, 'Invalid request token']]});
      await other.waitForSelector('#status[data-state=expired]', {timeout: 8000});
      const said = await text(other, '#status'), n = used.call;
      await other.waitForTimeout(7000);
      const later = used.call, me = (await a.agent.call('turnrow.account.get')).account;
      await unplant(other);
      check('G an expired session is said in the page\'s words, with Reload, and stops the background check', /^Your session has expired\. Reload the page to continue\./.test(said)
        && (await other.locator('#status [data-action=reload]').count()) === 1 && n === 1 && later === 1 && !RAW.test(said) && me.owner.name === 'Ines Varela', {said, n, later});
      await other.context().close();
      return 'Status "' + said + '"; background reads: ' + n + ' when refused, ' + later + ' after 7 s more';
    }, {shot: false});
    await step(page, 'On Price alerts, click "Edit" on the 5-ticket Ronja Räubertochter alert, type a new maximum, then press the browser\'s Back button with the dialog open.',
      'The route change closes the dialog: the page before (the event page) shows, the alert is not changed, and no confirmation or "kept" message appears.', async () => {
      await tab(page, 'alerts');
      const five = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.quantity === 5 && x.status === 'active');
      await page.click('[data-alert="' + five.alert_id + '"] [data-action=edit-alert]'); await dialog(page);
      await page.fill('dialog input[name=max]', String(five.max_all_in_per_ticket_cents / 100 + 7));
      await act(page, () => page.goBack());
      const now = (await a.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === five.alert_id), status = await text(page, '#status');
      check('G a route change closes an open dialog, and the dialog writes nothing from the new page', !(await page.isVisible('dialog[open]')) && (await page.getAttribute('#app', 'data-view')) === 'show'
        && now.max_all_in_per_ticket_cents === five.max_all_in_per_ticket_cents && !/updated|stays on|Nothing was changed/.test(status), {status, max: now.max_all_in_per_ticket_cents});
      return 'After Back: ' + new URL(page.url()).hash.replace(/show-[a-z0-9-]+/, '…') + ', dialogs open ' + (await page.locator('dialog[open]').count()) + ', status "' + status + '"; MCP max still ' + money(now.max_all_in_per_ticket_cents);
    });
    // R. A real Host restart. Every Host start makes a new access link and session cookie (runtime/web/server.cjs), so a
    // page left open meets 401 "Access link required": it must stop its background check and say calmly that only the
    // new link helps; the old link pasted into the same tab keeps that page; the new link pasted into the same tab opens
    // the page again, with the token gone from the address.
    sequence('r1', 'A real Host restart: the access link', null);
    const rr = await host('browser-turnrow-restart'), pageR = await open(rr), portR = new URL(rr.url).port;
    // A real restart leaves a gap with no Host on the port: a background check that falls in it is refused by the
    // network (the page counts it as one failed check), and the browser logs that line too.
    pageR.expected.push(/status of 401 \(Unauthorized\)/, /status of 403 \(Forbidden\)/, /net::ERR_CONNECTION_REFUSED/);
    const callsTo = (pg, tool, since) => pg.calls.filter((c, i) => i >= since && c.tool === tool).length;
    let restarted, ra;
    await step(pageR, 'Open Purchases; stop this run\'s Host and start it again on the same port (' + portR + ') and state folder, with the page left open; wait.',
      'Within a few seconds the page replaces Purchases with a calm page, "Your session has ended. Open Turnrow again from your link.", tab title "Session ended", without Try again or Reload, never naming the Host or the link\'s form, and never saying it tries again; its background check stops (no further reads in the next 7 s). The run keeps its state.', async () => {
      await nav(pageR, '#/purchases');
      const oldLink = rr.accessUrl;
      await rr.close(); hosts.splice(hosts.findIndex(x => x.run === rr.run), 1);
      restarted = await startTurnrow({run: rr.run, stateDir: rr.stateDir, port: Number(portR)}); hosts.push(restarted);
      // A separate Agent MCP client on the restarted Host's registry confirms the steps from here on.
      const raw = new Client('turnrow', 'agent', rr.run, rr.stateDir, 'turnrow-browser-after-restart', {registry: restarted.registry});
      await raw.initialize(); clients.push(raw);
      ra = {call: async (name, args) => {report.mcp_confirmations++; return raw.call(name, args);}};
      await pageR.waitForSelector('[data-access]', {timeout: 10000});
      const shown = await onScreen(pageR), mark = pageR.calls.length;
      await pageR.waitForTimeout(7000);
      const later = pageR.calls.length - mark, purchases = (await ra.call('turnrow.purchases.list', {})).purchases.length;
      check('R after a real Host restart the page says calmly that the session has ended, stops its checks and keeps no old page', restarted.loaded === false && restarted.accessUrl !== oldLink
        && /Your session has ended\. Open Turnrow again from your link\./.test(shown) && !/Host|access link|#access|printed|tries again|Try again|Reload|Access link required/i.test(shown)
        && (await pageR.locator('[data-purchase]').count()) === 0 && (await pageR.title()) === 'Session ended · Turnrow' && later === 0 && purchases > 0, {shown: shown.slice(0, 200), later});
      return 'Page: "' + (await text(pageR, '[data-access]')) + '"; status "' + (await text(pageR, '#status')) + '"; tab "' + (await pageR.title()) + '"; requests in the next 7 s: ' + later + '; MCP purchases.list on the same run: ' + purchases;
    });
    await step(pageR, 'Paste the old access link into the same tab\'s address bar.', 'The Host refuses the old link; the calm page stays, and the token leaves the address.', async () => {
      const mark = pageR.calls.length, n = await renders(pageR);
      const answer = pageR.waitForResponse(r => new URL(r.url()).pathname === '/session' && r.request().method() === 'POST');
      await pageR.evaluate(u => {location.href = u;}, rr.accessUrl);
      const res = await answer;
      await pageR.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n, n);
      const me = (await ra.call('turnrow.account.get')).account;
      check('R the old link is refused and the calm page stays', res.status() === 403 && (await pageR.locator('[data-access]').count()) === 1 && !/access=/.test(pageR.url()) && me.owner.name === 'Ines Varela', {status: res.status(), url: pageR.url()});
      return 'POST /session answered ' + res.status() + '; page "' + (await text(pageR, '[data-access] h3')) + '"; address ' + new URL(pageR.url()).hash + '; ' + (pageR.calls.length - mark) + ' business calls';
    });
    await step(pageR, 'Paste the new access link the restarted Host printed into the same tab\'s address bar.', 'The page opens a session with it and shows Explore, up to date, with the token gone from the address; the background check runs again.', async () => {
      // The page loads afresh for a new session, so its count of renders starts again.
      await openLink(pageR, restarted.accessUrl);
      const mark = pageR.calls.length;
      await pageR.waitForTimeout(7000);
      const checks = callsTo(pageR, 'turnrow.account.get', mark), next = upcoming(await allShows({agent: ra}));
      check('R the new link pasted into the same tab opens the page again, without the token in the address, and the checks run again', /#\/explore$/.test(pageR.url()) && !/access=/.test(pageR.url())
        && (await text(pageR, '#status')) === 'Up to date.' && (await pageR.title()) === 'Explore events · Turnrow' && (await pageR.locator('#main > .tr-grid .tr-showcard').count()) === next.length && checks >= 1, {url: pageR.url(), checks});
      return 'Address ' + new URL(pageR.url()).hash + '; status "' + (await text(pageR, '#status')) + '"; ' + next.length + ' upcoming events, as MCP returns; ' + checks + ' background checks in the next 7 s';
    });
    await pageR.context().close();

    // A. STANDARD A2b: values from the address are checked against the tools' schemas before the read; a refused
    // sub-read keeps its page with a note; text inputs carry their schema's maxlength. At 1360 and at 390 px.
    sequence('a2', 'Address values the tools refuse, refused sub-reads, and length caps', null);
    const LONG = 'b'.repeat(101), SEARCH201 = 'Hertha '.repeat(29).slice(0, 201);
    const BAD = [['#/explore/' + encodeURIComponent(SEARCH201), 'explore', 'a search of 201 characters'], ['#/explore///' + LONG, 'explore', 'a city of 101 characters'],
      ['#/explore///%20%20', 'explore', 'a city of spaces'], ['#/explore////2026-02-31', 'explore', 'the day 2026-02-31'], ['#/explore/////2026-13-01', 'explore', 'the day 2026-13-01'],
      ['#/show/' + SJ + '/2////10000001', 'show', 'a price limit of 10,000,001 cents'], ['#/show/' + SJ + '/2////99999999', 'show', 'a price limit of 99,999,999 cents'],
      ['#/show/' + SJ + '/9', 'show', 'a quantity of 9'], ['#/show/' + SJ + '/2/NOSUCH', 'show', 'a section the venue does not have']];
    const refusedSince = (pg, mark) => pg.calls.slice(mark).filter(c => c.status >= 400).length;
    const addressStep = (pg, width) => step(pg, 'At ' + width + ' px, open addresses whose values the tools would refuse: ' + BAD.map(b => b[2]).join(', ') + '.',
      'Each keeps its page (Explore or the event page) with a note saying which value was left out, and the page shows what the rest of the address asks for; no read is refused, so there is no error page and nothing to try again.', async () => {
      const seen = [], mark = pg.calls.length;
      for (const [hash, view, what] of BAD) {
        await nav(pg, hash);
        seen.push({what, view: await pg.getAttribute('#app', 'data-view'), note: await pg.locator('[data-filter-note]').count(), cards: await pg.locator(view === 'explore' ? '#main .tr-showcard' : '.tr-event').count(),
          error: await pg.locator('[data-load-error], [data-busy]').count(), width: await pg.evaluate(() => document.documentElement.scrollWidth)});
      }
      const all = upcoming(await allShows(a)).length, show = (await a.agent.call('turnrow.shows.get', {show_id: SJ})).status;
      check('A2b at ' + width + ' px every refused address value keeps its page with a note, no read is refused and nothing overflows', seen.every(x => x.view === (BAD.find(b => b[2] === x.what)[1]) && x.note === 1 && x.cards > 0 && x.error === 0 && x.width <= width)
        && refusedSince(pg, mark) === 0 && all > 0 && show === 'ok', seen.filter(x => !(x.note === 1 && x.cards > 0 && x.error === 0 && x.width <= width)));
      return seen.map(x => x.what + ': ' + x.view + ' with a note').join('; ') + '; refused reads ' + refusedSince(pg, mark) + '; MCP: shows.search ' + all + ' upcoming, shows.get ' + show;
    });
    const searchStep = (pg, width) => step(pg, 'At ' + width + ' px, type 201 characters into the search box and press Enter; then search for "Hertha".',
      'The box stops at 200 characters (the schema\'s cap) and says so; the 200-character search keeps the page (no match), and the next search shows its results.', async () => {
      await pg.fill('.tr-search input', ''); await pg.type('.tr-search input', SEARCH201, {delay: 0});
      const held = await pg.inputValue('.tr-search input'), said = await text(pg, '#status'), max = await pg.getAttribute('.tr-search input', 'maxlength');
      await act(pg, () => pg.press('.tr-search input', 'Enter'));
      const after = {view: await pg.getAttribute('#app', 'data-view'), error: await pg.locator('[data-load-error]').count(), width: await pg.evaluate(() => document.documentElement.scrollWidth)};
      await pg.fill('.tr-search input', 'Hertha'); await act(pg, () => pg.press('.tr-search input', 'Enter'));
      const found = await allShows(a, {query: 'Hertha'}), cards = await pg.locator('#main > .tr-grid .tr-showcard').count();
      check('A2b at ' + width + ' px the search box holds 200 characters and says so; the long search keeps the page; the next search works', max === '200' && held.length === 200 && said === 'A search is at most 200 characters.'
        && after.view === 'explore' && after.error === 0 && after.width <= width && cards === upcoming(found).length && cards > 0, {held: held.length, said, after, cards});
      return 'The box held ' + held.length + ' characters ("' + said + '"); after Enter: ' + after.view + ', no error page; "Hertha": ' + cards + ' upcoming events, as MCP returns';
    });
    await addressStep(page, 1360);
    await searchStep(page, 1360);
    await step(page, 'Turnrow refuses the event page\'s ticket read (a planted invalid_arguments answer on turnrow.listings.search), and then Explore\'s search (the same on turnrow.shows.search).',
      'Each page stays: the event header, chart and rules with a note in place of the tickets; Explore with its filters and a note; no error page, no Try again that would send the same read again.', async () => {
      await page.route('**/api/call', route => {const b = route.request().postDataJSON(); return b.name === 'turnrow.listings.search' ? route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'invalid_arguments', message: 'planted'})}) : route.fallback();});
      await nav(page, '#/show/' + SJ);
      const ev = {note: await text(page, '[data-filter-note]'), header: await page.locator('.tr-event').count(), chart: await page.locator('.tr-chart img').count(), error: await page.locator('[data-load-error], [data-action=try-again]').count()};
      await page.unroute('**/api/call');
      await page.route('**/api/call', route => {const b = route.request().postDataJSON(); return b.name === 'turnrow.shows.search' && b.arguments.query === 'Hertha' ? route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'invalid_arguments', message: 'planted'})}) : route.fallback();});
      await nav(page, '#/explore/Hertha');
      const ex = {note: await text(page, '[data-filter-note]'), filters: await page.locator('.tr-filters').count(), error: await page.locator('[data-load-error], [data-action=try-again]').count()};
      await page.unroute('**/api/call');
      const show = (await a.agent.call('turnrow.shows.get', {show_id: SJ})).show.title;
      check('A2b a refused sub-read keeps the page with a note and offers no Try again', /could not read the tickets/.test(ev.note) && ev.header === 1 && ev.chart === 1 && ev.error === 0
        && /could not search/.test(ex.note) && ex.filters === 1 && ex.error === 0 && show === 'Hertha BSC v SV Darmstadt 98', {ev, ex});
      return 'Event page: "' + ev.note + '", header and chart shown; Explore: "' + ex.note + '"; MCP shows.get: ' + show;
    });
    const phoneA = await open(a, PHONE);
    await addressStep(phoneA, 390);
    await searchStep(phoneA, 390);
    await phoneA.context().close();

    // X. STANDARD 2c: days, times, numbers and offsets at the ends of their range, over MCP and in the page. On a run of
    // its own, so its writes (and the reset in d1) stay there.
    sequence('x1', 'Extreme values: days, times, numbers and offsets over MCP and in the page', null);
    const x = await host('browser-turnrow-extreme'), pageX = await open(x);
    // Core's and the Host's own words, and a script error's, which no page may show.
    const CORE_WORDS = /App handler failed|internal_error|invalid_seed|invalid_event|MCP request|-32001|"code"|RangeError|Invalid time value/;
    const TURNROW_CODES = new Set(['not_found', 'ticket_unavailable', 'listing_closed', 'above_price_cap', 'delivery_method_not_allowed', 'invalid_split', 'invalid_floor', 'invalid_deadline',
      'no_payout_method', 'invalid_state', 'recipient_mismatch', 'price_above_max', 'split_not_allowed', 'insufficient_quantity', 'own_listing', 'not_eligible', 'too_early', 'claim_exists',
      'claim_window_closed', 'already_true', 'duplicate_alert']);
    // LAST is the last second of 9999 in Berlin, the latest time the tools accept; the two 9999 times before it are already
    // in the year 10000 there.
    const BIG = 2 ** 53, X_DAYS = ['0001-01-01', '9999-12-31'], X_NUMS = [0, -1, BIG], LAST = '9999-12-31T23:59:59+01:00';
    // One second before Hänsel und Gretel's listing cutoff (Dec 11, 2026, 7:00 PM CET), the latest expiry with seconds its listing takes.
    const NEAR = '2026-12-11T18:59:59+01:00';
    const X_TIMES = ['0001-01-01T00:00:00Z', '0001-01-01T00:00:00+14:00', '9999-12-31T23:59:59Z', '9999-12-31T23:59:59-12:00', LAST];
    const CORE = {status: 'internal_error', message: 'App handler failed', applied: false};
    // Answers the next `n` calls of `tool` with `body` (a 200 answer, as Core's refusals come), then lets the Host answer.
    async function answerWith(pg, tool, body, n = 1) {
      const used = {n: 0};
      await pg.route('**/api/call', route => {if (route.request().postDataJSON().name !== tool || used.n >= n) return route.fallback(); used.n++; return route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(body)});});
      return used;
    }
    // Holds back every call of `tool` until release() (or 15 s).
    async function holdBack(pg, tool) {
      let release; const gate = new Promise(done => {release = done;}), held = {n: 0};
      await pg.route('**/api/call', async route => {if (route.request().postDataJSON().name === tool) {held.n++; await Promise.race([gate, new Promise(d => setTimeout(d, 15000))]);} return route.fallback();});
      return {held, release: () => release()};
    }
    // Every text the status line takes from now on (each change, also two within one task).
    const watchStatus = pg => pg.evaluate(() => {
      window.trSaid = []; window.trObs?.disconnect();
      window.trObs = new MutationObserver(list => {for (const m of list) for (const n of m.addedNodes) window.trSaid.push(n.textContent);});
      window.trObs.observe(document.querySelector('#status'), {childList: true});
    });
    const saidSince = pg => pg.evaluate(() => {window.trObs?.disconnect(); return window.trSaid;});
    const sentTools = pg => {const sent = []; const listen = req => {if (new URL(req.url()).pathname === '/api/call') sent.push(req.postDataJSON());}; pg.on('request', listen); return {sent, stop: () => pg.off('request', listen)};};
    let mineX, watchX;
    await step(pageX, 'Over MCP (a separate Agent session), call every Turnrow tool that takes a day, a date-time, a number or an offset (16 tools) with the days 0001-01-01 and 9999-12-31 as first and last day, the date-times '
      + X_TIMES.join(', ') + ', and 0, -1 and 2^53 as every number and offset.',
      'Every answer is invalid_arguments, a valid result (empty where nothing matches) or one of Turnrow\'s own refusals (invalid_deadline for a time outside 2025-01-01 to 9999-12-31 in Berlin); none is internal_error or another code Turnrow does not document. The last second of 9999 in Berlin is kept as given.', async () => {
      const held = (await x.agent.call('turnrow.wallet.list', {show_id: SC, status: ['held']})).tickets.map(k => k.ticket_id);
      const market = (await x.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 1})).listings[0];
      mineX = (await x.write('turnrow.listings.create', {ticket_ids: held.slice(0, 1), price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      watchX = (await x.write('turnrow.alerts.create', {show_id: SC, quantity: 5, max_all_in_per_ticket_cents: 100, adjacent_only: false})).alert;
      const counts = {}, odd = [], used = new Set();
      const note = (name, args, r) => {used.add(name); counts[r.status] = (counts[r.status] || 0) + 1; if (!['ok', 'committed', 'invalid_arguments'].includes(r.status) && !TURNROW_CODES.has(r.status)) odd.push({name, args, status: r.status, message: r.message});};
      const read = async (name, args) => note(name, args, await x.agent.call(name, args));
      const send = async (name, args) => note(name, args, await x.write(name, args));
      for (const name of ['turnrow.shows.search', 'turnrow.my_listings.list', 'turnrow.sales.list', 'turnrow.purchases.list', 'turnrow.ledger.list', 'turnrow.claims.list', 'turnrow.alerts.list', 'turnrow.notices.list'])
        for (const from of X_DAYS) for (const to of X_DAYS) await read(name, {from, to});
      const sell = {ticket_ids: held.slice(1, 2), split_rule: 'any', delivery_method: 'mobile_transfer'};
      for (const v of X_NUMS) {
        await read('turnrow.shows.search', {offset: v}); await read('turnrow.shows.search', {limit: v}); await read('turnrow.notices.list', {limit: v});
        for (const args of [{quantity: v}, {max_all_in_per_ticket_cents: v}, {limit: v}]) await read('turnrow.listings.search', {show_id: SJ, ...args});
        await read('turnrow.listings.get', {listing_id: market.listing_id, quantity: v});
        await read('turnrow.fees.preview', {side: 'sell', ticket_ids: sell.ticket_ids, price_per_ticket_cents: v});
        await read('turnrow.fees.preview', {side: 'buy', listing_id: market.listing_id, quantity: v});
        await send('turnrow.purchases.create', {listing_id: market.listing_id, quantity: v, max_total_cents: 100});
        await send('turnrow.purchases.create', {listing_id: market.listing_id, quantity: 1, max_total_cents: v});
        await send('turnrow.alerts.create', {show_id: SC, quantity: v, max_all_in_per_ticket_cents: 100, adjacent_only: false});
        await send('turnrow.alerts.create', {show_id: SC, quantity: 6, max_all_in_per_ticket_cents: v, adjacent_only: false});
        await send('turnrow.listings.create', {...sell, price_per_ticket_cents: v});
        await send('turnrow.listings.create', {...sell, price_per_ticket_cents: 5000, pricing: 'match_lowest', floor_cents: v});
        await send('turnrow.listings.update', {id: mineX.listing_id, patch: {price_per_ticket_cents: v}});
        await send('turnrow.listings.update', {id: mineX.listing_id, patch: {pricing: 'match_lowest', floor_cents: v}});
        await send('turnrow.alerts.update', {id: watchX.alert_id, patch: {quantity: v}});
        await send('turnrow.alerts.update', {id: watchX.alert_id, patch: {max_all_in_per_ticket_cents: v}});
      }
      for (const [i, at] of X_TIMES.entries()) {
        await send('turnrow.listings.create', {...sell, price_per_ticket_cents: 5000, in_hand_at: at});
        await send('turnrow.listings.update', {id: mineX.listing_id, patch: {in_hand_at: at}});
        await send('turnrow.alerts.update', {id: watchX.alert_id, patch: {expires_at: at}});
        await send('turnrow.alerts.create', {show_id: SC, quantity: 4, max_all_in_per_ticket_cents: 100 + i, adjacent_only: false, expires_at: at});
      }
      // The expiries last. A listing ends at the listing cutoff at the latest, so LAST is refused for a listing (invalid_deadline);
      // the listing below keeps NEAR, one second before its cutoff, for the steps that follow.
      for (const at of X_TIMES) await send('turnrow.listings.create', {...sell, price_per_ticket_cents: 5000, expires_at: at});
      for (const at of X_TIMES) await send('turnrow.listings.update', {id: mineX.listing_id, patch: {expires_at: at}});
      await send('turnrow.listings.update', {id: mineX.listing_id, patch: {expires_at: NEAR}});
      const far = (await x.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === mineX.listing_id);
      const calls = Object.values(counts).reduce((s, k) => s + k, 0);
      check('X every tool with a day, date-time, number or offset (16 tools) answers the extremes over MCP with invalid_arguments, a valid result or one of Turnrow\'s own refusals, never internal_error',
        used.size === 16 && odd.length === 0 && !counts.internal_error && (counts.invalid_deadline || 0) > 0 && far.expires_at === NEAR, {odd, counts, tools: used.size});
      return calls + ' calls to ' + used.size + ' tools: ' + Object.entries(counts).sort((p, q) => q[1] - p[1]).map(([k, v]) => k + ' ' + v).join(', ') + '; internal_error 0; the listing keeps the expiry ' + far.expires_at;
    }, {shot: false});
    const X_ADDRESSES = [['#/explore////0001-01-01', {from: '0001-01-01'}], ['#/explore/////9999-12-31', {to: '9999-12-31'}], ['#/explore////9999-12-31', {from: '9999-12-31'}],
      ['#/explore/////0001-01-01', {to: '0001-01-01'}], ['#/explore////0001-01-01/9999-12-31', {from: '0001-01-01', to: '9999-12-31'}],
      ['#/show/' + SJ + '/0'], ['#/show/' + SJ + '/-1'], ['#/show/' + SJ + '/' + BIG], ['#/show/' + SJ + '/2////0'], ['#/show/' + SJ + '/2////-1'], ['#/show/' + SJ + '/2////' + BIG]];
    const extremeStep = (pg, width) => step(pg, 'At ' + width + ' px, open addresses with values at the ends of the range: 0001-01-01 and 9999-12-31 as Explore\'s first and last day, and 0, -1 and 2^53 as the event page\'s quantity and price limit.',
      'Explore lists what shows.search returns for those days (every upcoming event, or none with "No upcoming events"); the event page keeps its page with a note for a quantity or price limit the tools refuse. No read is refused, there is no error page, no Core text and no Next or Previous button, and nothing overflows.', async () => {
      const seen = [], mark = pg.calls.length;
      for (const [hash, days] of X_ADDRESSES) {
        await nav(pg, hash);
        const o = {hash: hash.replace(SJ, '…'), view: await pg.getAttribute('#app', 'data-view'), error: await pg.locator('[data-load-error], [data-busy]').count(), core: CORE_WORDS.test(await onScreen(pg)),
          width: await pg.evaluate(() => document.documentElement.scrollWidth), paging: await pg.locator('#main button, #main a').filter({hasText: /^\s*(Next|Previous)\b/}).count()};
        if (days) {o.cards = await pg.locator('#main > .tr-grid .tr-showcard').count(); o.want = upcoming(await allShows(x, days)).length; o.empty = o.want ? '' : await text(pg, '#main .tr-empty h3');}
        else {o.note = await pg.locator('[data-filter-note]').count(); o.event = await pg.locator('.tr-event').count();}
        seen.push(o);
      }
      const good = o => o.error === 0 && !o.core && o.width <= width && o.paging === 0 && (o.view === 'explore' ? o.cards === o.want && (o.want > 0 || o.empty === 'No upcoming events') : o.view === 'show' && o.note === 1 && o.event === 1);
      check('X at ' + width + ' px days, quantities and price limits at the ends of their range give a valid page (Explore\'s list as MCP returns it, or the event page with a note), no refused read, no Core text, no paging button',
        seen.every(good) && refusedSince(pg, mark) === 0 && seen.some(o => o.want > 0) && seen.some(o => o.want === 0), seen.filter(o => !good(o)));
      return seen.map(o => o.hash + ': ' + (o.view === 'explore' ? o.cards + ' events' + (o.want ? '' : ' ("' + o.empty + '")') : 'event page with a note')).join('; ') + '; refused reads ' + refusedSince(pg, mark);
    });
    await extremeStep(pageX, 1360);
    const phoneX = await open(x, PHONE);
    await extremeStep(phoneX, 390);
    await phoneX.context().close();
    await step(pageX, 'Read the bounds of every date picker (Explore\'s From and To; the Sell form\'s "Tickets in hand from" and "Take it down on"; the price alert\'s "Stop watching on"). On Explore, type 0001-01-01 as the first day, then 9999-12-31. On the Sell form for Ronja Räubertochter, tick a seat and enter €50, type 0001-01-01 00:00 and then 10000-01-01 00:00 as "Tickets in hand from", clicking "List tickets" each time, then 10000-01-01 00:00 as "Take it down on". In the price alert, enter €1, type 0001-01-01 00:00 as "Stop watching on" and click "Save alert"; then 9999-12-31 23:59.',
      'Each picker offers Jan 1, 2025 to Dec 31, 9999 (its min and max, values the tools accept), except "Take it down on", which ends when listings close for the event. Explore lists every upcoming event from 0001-01-01 and none from 9999-12-31. A time outside the bounds gets the form\'s own message naming its field, and nothing is sent; the alert ending in the last minute of 9999 is saved.', async () => {
      await nav(pageX, '#/explore');
      const bounds = {};
      for (const n of ['from', 'to']) bounds[n] = [await pageX.getAttribute('input[name=' + n + ']', 'min'), await pageX.getAttribute('input[name=' + n + ']', 'max')];
      await act(pageX, () => pageX.fill('input[name=from]', '0001-01-01'));
      const early = {hash: new URL(pageX.url()).hash, cards: await pageX.locator('#main > .tr-grid .tr-showcard').count(), want: upcoming(await allShows(x, {from: '0001-01-01'})).length};
      await act(pageX, () => pageX.fill('input[name=from]', '9999-12-31'));
      const late = {hash: new URL(pageX.url()).hash, cards: await pageX.locator('#main > .tr-grid .tr-showcard').count(), empty: await text(pageX, '#main .tr-empty h3'), want: upcoming(await allShows(x, {from: '9999-12-31'})).length};
      const watch = sentTools(pageX);
      await nav(pageX, '#/sell/' + WP);
      for (const n of ['in_hand', 'expires']) bounds[n] = [await pageX.getAttribute('input[name=' + n + ']', 'min'), await pageX.getAttribute('input[name=' + n + ']', 'max')];
      await pageX.check('input[name=ticket] >> nth=0'); await pageX.fill('input[name=price]', '50');
      const said = [];
      for (const [name, value] of [['in_hand', '0001-01-01T00:00'], ['in_hand', '10000-01-01T00:00'], ['expires', '10000-01-01T00:00']]) {
        if (name === 'expires') await pageX.fill('input[name=in_hand]', '');
        await pageX.fill('input[name=' + name + ']', value); await pageX.click('[data-action=list]');
        said.push(await text(pageX, '#main [data-form-error]'));
      }
      await nav(pageX, '#/show/' + WP);
      await pageX.click('[data-action=set-alert]'); await dialog(pageX);
      bounds.alert = [await pageX.getAttribute('dialog input[name=expires]', 'min'), await pageX.getAttribute('dialog input[name=expires]', 'max')];
      await pageX.fill('dialog input[name=max]', '1'); await pageX.fill('dialog input[name=expires]', '0001-01-01T00:00');
      await pageX.click('dialog [data-action=dialog-submit]');
      said.push(await text(pageX, 'dialog [data-form-error]'));
      await pageX.fill('dialog input[name=expires]', '9999-12-31T23:59');
      await write(pageX, 'dialog [data-action=dialog-submit]', 'Price alert saved.');
      watch.stop();
      const saved = (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.filter(a => a.status === 'active' && a.max_all_in_per_ticket_cents === 100 && JSON.stringify(a).includes('9999-12-31T23:59:00+01:00'));
      const DAYB = ['2025-01-01', '9999-12-31'], WALLB = ['2025-01-01T00:00', '9999-12-31T23:59'], names = watch.sent.map(b => b.name);
      const wpCutoff = (await x.agent.call('turnrow.shows.get', {show_id: WP})).show.listing_cutoff_at, EXPB = [WALLB[0], wallIn(wpCutoff)];
      const WANT = ['Check “Tickets in hand from”: choose a time from Jan 1, 2025 to Dec 31, 9999.', 'Check “Tickets in hand from”: choose a time from Jan 1, 2025 to Dec 31, 9999.',
        'Check “Take it down on”: choose a time from Jan 1, 2025 to Dec 31, 9999.', 'Check “Stop watching on”: choose a time from Jan 1, 2025 to Dec 31, 9999.'];
      check('X every date picker has bounds the tools accept; days at either end give Explore\'s valid lists; a time outside the bounds gets the form\'s own message and sends nothing; the far alert is saved',
        same(bounds.from, DAYB) && same(bounds.to, DAYB) && ['in_hand', 'alert'].every(k => same(bounds[k], WALLB)) && same(bounds.expires, EXPB) && early.hash === '#/explore////0001-01-01' && early.cards === early.want && early.want > 0
        && late.cards === 0 && late.want === 0 && late.empty === 'No upcoming events' && same(said, WANT) && !names.includes('turnrow.listings.create') && names.filter(n => n === 'turnrow.alerts.create').length === 1 && saved.length === 1,
        {bounds, early, late, said, names: names.filter(n => /create/.test(n)), saved: saved.length});
      return 'Bounds ' + JSON.stringify(bounds) + '; from 0001-01-01: ' + early.cards + ' events (MCP ' + early.want + '); from 9999-12-31: "' + late.empty + '"; messages: ' + said.map(s => '"' + s + '"').join(', ') + '; listings.create sent 0 times; the alert to Dec 31, 9999 saved (MCP: ' + saved.length + ')';
    });
    await step(pageX, 'Open My listings: the Hänsel und Gretel listing whose expiry was set over MCP to ' + NEAR + ' (one second before its listing cutoff; the picker shows minutes). Click "Edit", change only the price to €51 and click "Save changes".',
      'The card shows that expiry in the account\'s zone (CET); the dialog shows it to the minute, its picker ends at the listing cutoff, and, left as it was, Save sends only the new price: the listing is updated and keeps its expiry to the second.', async () => {
      await tab(pageX, 'listings');
      const card = await text(pageX, '[data-listing="' + mineX.listing_id + '"]');
      await pageX.click('[data-listing="' + mineX.listing_id + '"] [data-action=edit-listing]'); await dialog(pageX);
      const wall = await pageX.inputValue('dialog input[name=expires]'), pickerMax = await pageX.getAttribute('dialog input[name=expires]', 'max');
      await pageX.fill('dialog input[name=price]', '51');
      const watch = sentTools(pageX);
      await write(pageX, 'dialog [data-action=dialog-submit]', 'Listing updated.');
      watch.stop();
      const patch = watch.sent.find(b => b.name === 'turnrow.listings.update')?.arguments.patch, now = (await x.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === mineX.listing_id);
      check('X an expiry with seconds, set over MCP, shows in the account\'s zone, the picker ends at the listing cutoff, and an edit of the price alone keeps the expiry to the second', card.includes('Ends ' + shownTime(NEAR)) && wall === '2026-12-11T18:59' && pickerMax === '2026-12-11T19:00'
        && same(patch, {price_per_ticket_cents: 5100}) && now.price_per_ticket_cents === 5100 && now.expires_at === NEAR, {card, wall, pickerMax, patch, now: [now.price_per_ticket_cents, now.expires_at]});
      return 'Card: "…Ends ' + shownTime(NEAR) + '…"; the dialog held ' + wall + ', its picker ending ' + pickerMax + '; patch sent ' + JSON.stringify(patch) + '; MCP: ' + money(now.price_per_ticket_cents) + ', expiry ' + now.expires_at;
    });
    await step(pageX, 'On the Sell form for Ronja Räubertochter, tick one seat, enter €20 and type Dec 30, 2026, 10:00 as "Take it down on" (after the event); click "List tickets". Then set it to the time listings close and list. On My listings, click "Edit" and type an hour after that time; click "Save changes".',
      'The picker ends when listings close for the event. Dec 30 gets the form\'s own message naming that time, and nothing is sent; listed at that time, the listing is accepted and My listings says it ends then. The edit to a later time is refused with the same message, and nothing is sent; over MCP the listing ends at the cutoff, and a later expiry is refused with invalid_deadline naming the cutoff.', async () => {
      const ronja = (await x.agent.call('turnrow.shows.get', {show_id: WP})).show, cutoff = ronja.listing_cutoff_at;
      const says = 'Check “Take it down on”: a listing ends when listings close at the latest, ' + shownTime(cutoff) + '. Choose that time or an earlier one.';
      const watch = sentTools(pageX);
      await nav(pageX, '#/sell/' + WP);
      const sellMax = await pageX.getAttribute('input[name=expires]', 'max');
      await pageX.check('input[name=ticket] >> nth=0'); await pageX.fill('input[name=price]', '20');
      await pageX.fill('input[name=expires]', '2026-12-30T10:00');
      await pageX.click('[data-action=list]');
      const refusedSell = await text(pageX, '[data-form-error]'), sentAfterRefusal = watch.sent.filter(b => b.name === 'turnrow.listings.create').length;
      await pageX.fill('input[name=expires]', wallIn(cutoff));
      await act(pageX, () => pageX.click('[data-action=list]')); await statusIs(pageX, 'Listed');
      const made = (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.status === 'active');
      const card = await text(pageX, '[data-listing="' + made.listing_id + '"]');
      await pageX.click('[data-listing="' + made.listing_id + '"] [data-action=edit-listing]'); await dialog(pageX);
      const editMax = await pageX.getAttribute('dialog input[name=expires]', 'max');
      await pageX.fill('dialog input[name=expires]', wallIn(new Date(Date.parse(cutoff) + 3600000).toISOString()));
      await pageX.click('dialog [data-action=dialog-submit]');
      const refusedEdit = await text(pageX, 'dialog [data-form-error]');
      await pageX.click('dialog [data-action=dialog-cancel]');
      watch.stop();
      const updates = watch.sent.filter(b => b.name === 'turnrow.listings.update').length;
      const mcpLater = await x.write('turnrow.listings.update', {id: made.listing_id, patch: {expires_at: '2026-12-30T10:00:00+01:00'}});
      const now = (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.listing_id === made.listing_id);
      // The seat goes back to the wallet for the steps that follow.
      await x.write('turnrow.listings.delist', {id: made.listing_id});
      check('X "Take it down on" ends when listings close: the picker\'s maximum, the form\'s message naming that time in create and edit, nothing sent; My listings says when the listing ends',
        sellMax === wallIn(cutoff) && editMax === wallIn(cutoff) && refusedSell === says && sentAfterRefusal === 0 && refusedEdit === says && updates === 0
        && card.includes('Ends ' + shownTime(cutoff)) && now.expires_at === cutoff && now.expires_effective_at === cutoff && now.listing_cutoff_at === cutoff
        && mcpLater.status === 'invalid_deadline' && /after the listing cutoff of Ronja Räubertochter/.test(mcpLater.message || ''), {sellMax, editMax, refusedSell, refusedEdit, card: card.slice(0, 300), sentAfterRefusal, updates, mcp: [now.expires_at, now.expires_effective_at, mcpLater.status]});
      return 'Picker max ' + sellMax + '; Dec 30: "' + refusedSell + '"; listed at ' + shownTime(cutoff) + ': card "…Ends ' + shownTime(cutoff) + '…"; edit an hour later: "' + refusedEdit + '"; listings.create sent ' + (watch.sent.filter(b => b.name === 'turnrow.listings.create').length) + ' time, listings.update ' + updates + ' times; MCP: ends ' + now.expires_effective_at + ', a later expiry ' + mcpLater.status;
    });
    await step(pageX, 'Open, by its address, the Sell page of an event that is past its listing cutoff but has not started (found over MCP: shows.search for the day, listing_open false). Then open its event page.',
      'The Sell page shows the event page\'s closed state, "Resale closed", with when listings closed, and a way back to the event: no seats, no price and no "List tickets", since Turnrow would refuse every listing. The event page shows the same "Resale closed" and no "Sell your tickets".', async () => {
      const day = (await x.agent.call('turnrow.shows.search', {from: '2026-12-03', to: '2026-12-03', limit: 100})).shows;
      const closed = day.find(sh => !sh.listing_open && !sh.started && !sh.ended && !['cancelled', 'postponed'].includes(sh.status));
      const full = (await x.agent.call('turnrow.shows.get', {show_id: closed.show_id})).show;
      const watch = sentTools(pageX);
      await nav(pageX, '#/sell/' + closed.show_id);
      watch.stop();
      const sell = {box: await text(pageX, '[data-closed]'), title: await pageX.title(), form: await pageX.locator('#main form, #main input[name=ticket], #main [data-action=list], #main input[name=price]').count(),
        back: await pageX.locator('[data-closed] a[href="#/show/' + encodeURIComponent(closed.show_id) + '"]').count(), wallet: watch.sent.filter(b => b.name === 'turnrow.wallet.list').length};
      await nav(pageX, '#/show/' + closed.show_id);
      const event = {badge: await text(pageX, '.tr-event h2'), sell: await pageX.locator('.tr-event [data-action=sell]').count()};
      const want = 'Listings close ' + full.rules.listing_cutoff_hours + ' hours before the start (' + shownTime(full.listing_cutoff_at) + '), so tickets for ' + full.title + ' can no longer be listed.';
      check('X the Sell page of an event past its listing cutoff shows the event page\'s closed state with the cutoff and no form',
        full.listing_open === false && sell.box.startsWith('Resale closed') && sell.box.includes(want) && sell.form === 0 && sell.back === 1 && sell.wallet === 0
        && sell.title === 'Sell tickets for ' + full.title + ' · Turnrow' && event.badge.includes('Resale closed') && event.sell === 0, {sell, event, want});
      return closed.title + ': Sell page "' + sell.box + '" (' + sell.form + ' form controls); event page "' + event.badge + '"; MCP listing_open ' + full.listing_open + ', cutoff ' + full.listing_cutoff_at;
    });
    await step(pageX, 'Turnrow answers, one at a time, with Core\'s own failure ({"status":"internal_error","message":"App handler failed"}): the Payments page\'s first read; then, on Payments as drawn, the read after "Refresh"; then the Sell form\'s payout preview; then "Save changes" on a price alert.',
      'Each is said in the page\'s own words, never Core\'s: Payments opens to a calm "This page could not load" with a way to Explore (no Try again, which would be refused the same way); after Refresh, Payments stays as drawn and the status line says why; the payout box says Turnrow could not read it; the dialog says nothing was changed. No page shows "App handler failed" or "internal_error".', async () => {
      await tab(pageX, 'wallet');
      let used = await answerWith(pageX, 'turnrow.ledger.list', CORE);
      await tab(pageX, 'payments');
      const opened = {view: await pageX.getAttribute('#app', 'data-view'), title: await pageX.title(), status: await text(pageX, '#status'), explore: await pageX.locator('[data-load-error] [data-action=go-explore]').count(),
        again: await pageX.locator('[data-action=try-again]').count(), core: CORE_WORDS.test(await onScreen(pageX)), n: used.n};
      await unplant(pageX);
      await tab(pageX, 'payments');
      const rows = await pageX.locator('tr[data-entry]').count();
      used = await answerWith(pageX, 'turnrow.ledger.list', CORE);
      await click(pageX, '[data-action=refresh]');
      const kept = {view: await pageX.getAttribute('#app', 'data-view'), rows: await pageX.locator('tr[data-entry]').count(), status: await text(pageX, '#status'), core: CORE_WORDS.test(await onScreen(pageX)), n: used.n};
      await unplant(pageX);
      await nav(pageX, '#/sell/' + WP);
      used = await answerWith(pageX, 'turnrow.fees.preview', CORE);
      await pageX.check('input[name=ticket] >> nth=0'); await pageX.fill('input[name=price]', '40');
      await pageX.waitForFunction(() => /could not/.test(document.querySelector('[data-preview]')?.textContent || ''), null, {timeout: 5000});
      const preview = {text: await text(pageX, '[data-preview]'), core: CORE_WORDS.test(await onScreen(pageX)), n: used.n};
      await unplant(pageX);
      await tab(pageX, 'alerts');
      await pageX.click('[data-alert="' + watchX.alert_id + '"] [data-action=edit-alert]'); await dialog(pageX);
      await pageX.fill('dialog input[name=max]', '2');
      used = await answerWith(pageX, 'turnrow.alerts.update', CORE);
      await pageX.click('dialog [data-action=dialog-submit]'); await refused(pageX, 'internal_error');
      const saving = {box: await text(pageX, 'dialog [data-form-error]'), status: await text(pageX, '#status'), n: used.n};
      saving.core = CORE_WORDS.test(saving.box + ' ' + saving.status + ' ' + await onScreen(pageX));
      await pageX.click('dialog [data-action=dialog-cancel]');
      await unplant(pageX);
      const still = (await x.agent.call('turnrow.alerts.list', {show_id: SC})).alerts.find(a => a.alert_id === watchX.alert_id);
      check('X Core\'s internal_error is said in the page\'s own words on an opening read, a Refresh, a preview and a write, never Core\'s',
        opened.view === 'error' && opened.title === 'Page could not load · Turnrow' && opened.status === 'Turnrow could not read that.' && opened.explore === 1 && opened.again === 0 && !opened.core
        && kept.view === 'payments' && kept.rows === rows && rows > 0 && kept.status === 'Turnrow could not read that. The page shows what was read before.' && !kept.core
        && preview.text === 'Turnrow could not read that.' && !preview.core && saving.box === 'Turnrow could not do that. Nothing was changed.' && !saving.core && still.max_all_in_per_ticket_cents === 100
        && [opened.n, kept.n, preview.n, saving.n].every(k => k === 1), {opened, kept, preview, saving});
      return 'Opening Payments: "' + opened.status + '" with Explore events, no Try again; Refresh: Payments kept (' + kept.rows + ' rows), "' + kept.status + '"; preview: "' + preview.text + '"; alert dialog: "' + saving.box + '"; MCP: the alert\'s maximum is still ' + money(still.max_all_in_per_ticket_cents);
    });

    // The listing end limit and the Sell page after resale closes, each ending on the screen it is about, at 1360 and 390 px.
    const ronjaCutoff = (await x.agent.call('turnrow.shows.get', {show_id: WP})).show.listing_cutoff_at;
    const endSays = cutoff => 'Check “Take it down on”: a listing ends when listings close at the latest, ' + shownTime(cutoff) + '. Choose that time or an earlier one.';
    const fits = pg => pg.evaluate(() => document.documentElement.scrollWidth);
    const sellRefusal = async (pg, width) => step(pg, 'At ' + width + ' px, on the Sell form for Ronja Räubertochter, tick one seat, enter €20, type Dec 30, 2026, 10:00 as "Take it down on" (after the event) and click "List tickets".',
      'The form\'s own message under the button names the time listings close, and nothing is sent; the picker ends at that time; the page fits the width.', async () => {
      const listingsOf = async () => (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.length, before = await listingsOf();
      const watch = sentTools(pg);
      await nav(pg, '#/sell/' + WP);
      await pg.check('input[name=ticket] >> nth=0'); await pg.fill('input[name=price]', '20');
      await pg.fill('input[name=expires]', '2026-12-30T10:00');
      await pg.click('[data-action=list]');
      const said = await text(pg, '#main [data-form-error]'), max = await pg.getAttribute('input[name=expires]', 'max');
      await pg.locator('#main [data-form-error]').scrollIntoViewIfNeeded();
      watch.stop();
      const sent = watch.sent.filter(b => b.name === 'turnrow.listings.create').length, w = await fits(pg), now = await listingsOf();
      check('X at ' + width + ' px the Sell form refuses an end after the cutoff in its own words, sends nothing, and fits the width',
        said === endSays(ronjaCutoff) && max === wallIn(ronjaCutoff) && sent === 0 && now === before && w <= width, {said, max, sent, before, now, w});
      return '"' + said + '"; picker max ' + max + '; listings.create sent ' + sent + ' times; MCP: ' + now + ' listings for the event, as before; page width ' + w + ' px';
    });
    const editRefusal = async (pg, width) => step(pg, 'At ' + width + ' px, on My listings, click "Edit" on the Hänsel und Gretel listing that ends one second before its cutoff, type an hour after the cutoff as "Take it down on" and click "Save changes".',
      'The dialog stays open with its own message naming the time listings close, and nothing is sent; its picker ends at that time; the dialog fits the width.', async () => {
      const cutoff = (await x.agent.call('turnrow.shows.get', {show_id: SC})).show.listing_cutoff_at;
      await tab(pg, 'listings');
      await pg.click('[data-listing="' + mineX.listing_id + '"] [data-action=edit-listing]'); await dialog(pg);
      const watch = sentTools(pg);
      await pg.fill('dialog input[name=expires]', wallIn(new Date(Date.parse(cutoff) + 3600000).toISOString()));
      await pg.click('dialog [data-action=dialog-submit]');
      const said = await text(pg, 'dialog [data-form-error]'), max = await pg.getAttribute('dialog input[name=expires]', 'max');
      await pg.locator('dialog [data-form-error]').scrollIntoViewIfNeeded();
      watch.stop();
      const sent = watch.sent.filter(b => b.name === 'turnrow.listings.update').length, w = await fits(pg);
      const box = await pg.locator('dialog').evaluate(d => Math.ceil(d.getBoundingClientRect().right));
      const kept = (await x.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(l => l.listing_id === mineX.listing_id).expires_at;
      check('X at ' + width + ' px the Edit listing dialog refuses an end after the cutoff in its own words, sends nothing, and fits the width',
        said === endSays(cutoff) && max === wallIn(cutoff) && sent === 0 && kept === NEAR && w <= width && box <= width, {said, max, sent, kept, w, box});
      return '"' + said + '"; picker max ' + max + '; listings.update sent ' + sent + ' times; MCP: the listing still ends ' + kept + '; page width ' + w + ' px, dialog right edge ' + box + ' px';
    });
    await sellRefusal(pageX, 1360);
    await editRefusal(pageX, 1360);
    await pageX.click('dialog [data-action=dialog-cancel]');
    const phoneX2 = await open(x, PHONE);
    await sellRefusal(phoneX2, 390);
    await editRefusal(phoneX2, 390);
    await phoneX2.click('dialog [data-action=dialog-cancel]');
    await step(phoneX2, 'At 390 px, open by its address the Sell page of an event that is past its listing cutoff but has not started.',
      'The event page\'s closed state, "Resale closed", with when listings closed and a way back to the event; no form; the page fits the width.', async () => {
      const day = (await x.agent.call('turnrow.shows.search', {from: '2026-12-03', to: '2026-12-03', limit: 100})).shows;
      const closed = day.find(sh => !sh.listing_open && !sh.started && !sh.ended && !['cancelled', 'postponed'].includes(sh.status));
      await nav(phoneX2, '#/sell/' + closed.show_id);
      const box = await text(phoneX2, '[data-closed]'), form = await phoneX2.locator('#main form, #main input[name=ticket], #main [data-action=list]').count(), w = await fits(phoneX2);
      check('X at 390 px the Sell page of an event past its cutoff shows the closed state and no form, and fits the width', box.startsWith('Resale closed') && form === 0 && w <= PHONE.width, {box, form, w});
      return closed.title + ': "' + box.replace(/\s+/g, ' ') + '"; ' + form + ' form controls; page width ' + w + ' px';
    });
    await phoneX2.context().close();

    // D. STANDARD 2d (a refused read on a page already standing stays in place) and A4 (the page a write moves to says
    // "Loading…"), on the same run.
    sequence('d1', 'Standing pages: a refused read keeps the page, its own record gone shows Not found; the page after a write says "Loading…"', null);
    // The page's words for STANDARD 2d's exception: a standing page whose own record no longer exists becomes Not found.
    const GONE = 'What this page showed is no longer on Turnrow.';
    const STALE_GONE = 'Something changed since this page was loaded (in another window, by your assistant or by the market): what this page showed is no longer on Turnrow. Nothing was changed.';
    // A real removal: a price alert or a listing is made over MCP, its page is opened alone (#/alerts/<alert> or
    // #/listings/<listing>, as a notice's "Open" does), and the run is reset over Infra MCP (env.reset), so the record no
    // longer exists. `how` names the read that finds it gone, each proven to be that read: the background check ('check',
    // clicking nothing: the page is redrawn quietly, no render counted), Refresh ('refresh': the search box holds the
    // focus, so the background check only says a change is waiting, then Refresh is clicked), or the read after a stale
    // write ('stale': Delete or Delist was clicked before the reset, and its dialog, which holds the background check
    // too, is confirmed after it). With `back`, the browser's Back and opening the address again are tried after.
    async function goneCase(pg, kind, how, {back = false} = {}) {
      let id, hash, card, button;
      if (kind === 'alert') {
        id = (await x.write('turnrow.alerts.create', {show_id: WP, quantity: 6, max_all_in_per_ticket_cents: 150, adjacent_only: false})).alert.alert_id;
        hash = '#/alerts/' + id; card = '[data-alert="' + id + '"]'; button = card + ' [data-action=delete-alert]';
      } else {
        const held = (await x.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets[0];
        id = (await x.write('turnrow.listings.create', {ticket_ids: [held.ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing.listing_id;
        hash = '#/listings/' + id; card = '[data-listing="' + id + '"]'; button = card + ' [data-action=delist]';
      }
      const exists = async () => kind === 'alert' ? (await x.agent.call('turnrow.alerts.list', {})).alerts.some(a => a.alert_id === id)
        : (await x.agent.call('turnrow.my_listings.list', {})).listings.some(l => l.listing_id === id);
      // With `back`, the list of all such records is opened first, so Back has a known page to return to.
      const list = '#/' + (kind === 'alert' ? 'alerts' : 'listings');
      if (back) await nav(pg, list);
      await nav(pg, hash);
      const before = {card: await pg.locator(card).count(), buttons: await pg.locator(card + ' .tr-actions button').count(), status: await text(pg, '#status'), title: await pg.title()};
      const r0 = await renders(pg), s0 = Number(await pg.getAttribute('#app', 'data-syncs') || 0);
      let waiting = null;
      if (how === 'refresh') await pg.focus('input[name=query]');
      if (how === 'stale') {await pg.click(button); await dialog(pg);}
      const t0 = Date.now();
      await x.world.reset();
      if (how === 'check') await pg.waitForSelector('#app[data-view=not-found]', {timeout: 8000});
      else {
        await pg.waitForSelector('#status[data-state=changed]', {timeout: 8000});
        waiting = {status: await text(pg, '#status'), card: await pg.locator(card).count(), view: await pg.getAttribute('#app', 'data-view')};
        if (how === 'refresh') await click(pg, '[data-action=refresh]');
        else {await pg.click('dialog [data-action=dialog-confirm]'); await refused(pg, 'stale_version');}
      }
      const seconds = (Date.now() - t0) / 1000;
      await settled(pg);
      const o = {kind, how, seconds, waiting, before, view: await pg.getAttribute('#app', 'data-view'), heading: await text(pg, '.tr-page-title'), title: await pg.title(),
        status: await text(pg, '#status'), state: await pg.getAttribute('#status', 'data-state'), code: await pg.getAttribute('#status', 'data-code'), card: await pg.locator(card).count(),
        buttons: await pg.locator('#main .tr-actions button').count(), marked: await pg.locator('.tr-nav [aria-current=page]').count(), dialog: await pg.isVisible('dialog[open]'),
        width: await pg.evaluate(() => document.documentElement.scrollWidth), renders: (await renders(pg)) - r0, syncs: Number(await pg.getAttribute('#app', 'data-syncs') || 0) - s0, exists: await exists()};
      if (back) {
        await act(pg, () => pg.evaluate(() => history.back()));
        o.back = {hash: new URL(pg.url()).hash, view: await pg.getAttribute('#app', 'data-view')};
        await nav(pg, hash);
        o.again = {view: await pg.getAttribute('#app', 'data-view'), title: await pg.title(), status: await text(pg, '#status')};
      }
      const view = kind === 'alert' ? 'alerts' : 'listings', width = pg.viewportSize().width;
      o.ok = before.card === 1 && before.buttons === 2 && before.status === 'Up to date.' && o.view === 'not-found' && o.heading === 'Not found' && o.title === 'Not found · Turnrow' && o.card === 0
        && o.buttons === 0 && o.marked === 0 && !o.dialog && o.width <= width && !o.exists
        && (how === 'check' ? o.status === GONE && o.state === 'gone' && o.renders === 0 && o.syncs >= 1 && o.seconds <= 6.5
          && (!back || o.back.hash === list && o.back.view === view && o.again.view === 'not-found' && o.again.title === 'Not found · Turnrow')
          : waiting.card === 1 && waiting.view === view && /^Something changed elsewhere/.test(waiting.status) && o.syncs === 0 && o.renders >= 1
            && (how === 'refresh' ? o.status === GONE && o.state === 'gone' : o.status === STALE_GONE && o.code === 'stale_version'));
      return o;
    }
    const goneSaid = o => o.kind + ' page, ' + {check: 'the background check', refresh: 'Refresh', stale: 'a stale ' + (o.kind === 'alert' ? 'Delete' : 'Delist')}[o.how] + ': '
      + (o.waiting ? 'waiting "' + o.waiting.status.slice(0, 40) + '…" with the card shown; then ' : '') + o.view + ' after ' + o.seconds.toFixed(1) + ' s, tab "' + o.title + '", status "' + o.status + '"'
      + (o.back ? '; Back to ' + o.back.view + ', opened again: ' + o.again.view : '') + '; MCP: ' + (o.exists ? 'still there' : 'gone');
    await step(pageX, 'On the Hertha BSC v SV Darmstadt 98 event page, click "Refresh" while Turnrow answers the tickets read (turnrow.listings.search, another record\'s read) with not_found; then click "Refresh" while it answers the event\'s own read (turnrow.shows.get) with not_found.',
      'The first Refresh keeps the event page as drawn (header, chart and tickets) with its tab title, and the status line says Turnrow has no such record and that the page shows what was read before: another record\'s not_found never makes the page Not found. The second shows Turnrow\'s Not found page, tab "Not found · Turnrow", no tab marked, and the status line says what the page showed is no longer on Turnrow.', async () => {
      await nav(pageX, '#/show/' + SJ);
      const before = {tickets: await pageX.locator('.tr-ticket').count(), title: await pageX.title()};
      let used = await answerWith(pageX, 'turnrow.listings.search', {status: 'not_found', message: 'No such listing.', applied: false});
      await click(pageX, '[data-action=refresh]');
      const other = {view: await pageX.getAttribute('#app', 'data-view'), event: await pageX.locator('.tr-event').count(), chart: await pageX.locator('.tr-chart img').count(), tickets: await pageX.locator('.tr-ticket').count(),
        title: await pageX.title(), status: await text(pageX, '#status'), kept: await pageX.getAttribute('#status', 'data-kept'), n: used.n};
      await unplant(pageX);
      used = await answerWith(pageX, 'turnrow.shows.get', {status: 'not_found', message: 'No such show.', applied: false});
      await click(pageX, '[data-action=refresh]');
      const during = {view: await pageX.getAttribute('#app', 'data-view'), heading: await text(pageX, '.tr-page-title'), event: await pageX.locator('.tr-event').count(), title: await pageX.title(),
        status: await text(pageX, '#status'), state: await pageX.getAttribute('#status', 'data-state'), marked: await pageX.locator('.tr-nav [aria-current=page]').count(), n: used.n};
      await unplant(pageX);
      const show = (await x.agent.call('turnrow.shows.get', {show_id: SJ})).show.title;
      check('D another record\'s not_found on a standing page\'s Refresh keeps the page as drawn', other.view === 'show' && other.event === 1 && other.chart === 1 && other.tickets === before.tickets && before.tickets > 0
        && other.title === before.title && other.status === 'Turnrow has no such record. The page shows what was read before.' && other.kept === 'true' && other.n === 1 && before.title === show + ' · Turnrow', {before, other});
      check('D a Refresh whose read of the page\'s own record answers not_found shows Not found, with its tab title and a status line that says so (STANDARD 2d)', during.view === 'not-found' && during.heading === 'Not found'
        && during.event === 0 && during.title === 'Not found · Turnrow' && during.status === GONE && during.state === 'gone' && during.marked === 0 && during.n === 1, {during});
      return 'Tickets read refused: view ' + other.view + ', ' + other.tickets + ' tickets, tab "' + other.title + '", status "' + other.status + '"; event read refused: ' + during.view + ', tab "' + during.title + '", status "' + during.status + '"; MCP shows.get: ' + show;
    });
    await step(pageX, 'Click "Refresh" again, now that Turnrow answers. Then, on Explore, click the first "See all …" link while Turnrow refuses its read (the list of every event is already read, so the page reads the account to confirm it is current: turnrow.account.get answers internal_error); then, on the event page, choose "Soonest delivery" while Turnrow refuses the event\'s read the same way; then choose it again.',
      'This Refresh reads the event again: the event page replaces Not found, "Up to date.". Each refused page stays as drawn, its address and controls back to what it shows (Explore with its rows at #/explore; the sort back to "Lowest price"), and the status line says Turnrow could not read it and that the page shows what was read before; the second choice works.', async () => {
      await click(pageX, '[data-action=refresh]');
      const again = {status: await text(pageX, '#status'), kept: await pageX.getAttribute('#status', 'data-kept'), view: await pageX.getAttribute('#app', 'data-view')};
      await nav(pageX, '#/explore');
      const rows = await pageX.locator('[data-kind-row]').count(), kind = await pageX.getAttribute('[data-kind-row]', 'data-kind-row');
      // Two answers: the background check reads the account too, and may take one first.
      await answerWith(pageX, 'turnrow.account.get', CORE, 2);
      await click(pageX, '[data-action=see-all-' + kind + ']');
      const ex = {hash: new URL(pageX.url()).hash, view: await pageX.getAttribute('#app', 'data-view'), rows: await pageX.locator('[data-kind-row]').count(), status: await text(pageX, '#status')};
      await unplant(pageX);
      await nav(pageX, '#/show/' + SJ);
      await answerWith(pageX, 'turnrow.shows.get', CORE);
      await act(pageX, () => pageX.selectOption('select[name=sort]', 'delivery'));
      const ev = {hash: new URL(pageX.url()).hash, sort: await pageX.inputValue('select[name=sort]'), head: await text(pageX, '.tr-count'), status: await text(pageX, '#status')};
      await unplant(pageX);
      await act(pageX, () => pageX.selectOption('select[name=sort]', 'delivery'));
      const ok = {hash: new URL(pageX.url()).hash, head: await text(pageX, '.tr-count'), status: await text(pageX, '#status')};
      const n = (await x.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 200})).listings.length;
      const KEPT = 'Turnrow could not read that. The page shows what was read before.';
      check('D the next Refresh reads the page again; a refused change of choice on a standing page keeps it, with its address and controls as drawn; the next change works', again.status === 'Up to date.' && again.kept === null && again.view === 'show' && ex.hash === '#/explore' && ex.view === 'explore' && ex.rows === rows && rows > 0 && ex.status === KEPT
        && ev.hash === '#/show/' + SJ && ev.sort === 'price' && /cheapest first$/.test(ev.head) && ev.status === KEPT && /^#\/show\/.+delivery$/.test(ok.hash) && /soonest delivery first$/.test(ok.head) && ok.status === 'Up to date.'
        && ok.head.startsWith(n + ' listings'), {again, ex, ev, ok, n});
      return 'Refresh: "' + again.status + '"; Explore: ' + ex.hash + ', ' + ex.rows + ' rows, "' + ex.status + '"; event page: sort ' + ev.sort + ' at ' + ev.hash.replace(SJ, '…') + '; then "' + ok.head + '", "' + ok.status + '"';
    });
    await step(pageX, 'A price alert is set over MCP; open it alone (#/alerts/<alert>, as a notice\'s "Open" does). Then the run is reset over Infra MCP (env.reset), so the alert no longer exists; wait, clicking nothing, then 7 s more.',
      'Within one background check the page\'s re-read finds no such alert and Turnrow\'s Not found page replaces the alert card and its Edit and Delete buttons: tab "Not found · Turnrow", no tab marked, and the status line says what the page showed is no longer on Turnrow, never "Up to date." or "The page shows what was read before.". While nothing else changes it does not read the alerts again.', async () => {
      const mark0 = pageX.calls.length;
      const o = await goneCase(pageX, 'alert', 'check');
      const mark = pageX.calls.length;
      await pageX.waitForTimeout(7000);
      const later = {alerts: pageX.calls.slice(mark).filter(c => c.tool === 'turnrow.alerts.list').length, checks: pageX.calls.slice(mark).filter(c => c.tool === 'turnrow.account.get').length, status: await text(pageX, '#status')};
      check('D a record removed elsewhere (a real reset) makes its standing page Not found within one background check, with its tab title and a true status line, and it is not read again while nothing changes (STANDARD 2d)', o.ok
        && later.alerts === 0 && later.checks >= 1 && later.status === GONE && mark > mark0, {o, later});
      return goneSaid(o) + '; in the next 7 s: ' + later.checks + ' background checks, ' + later.alerts + ' alert reads';
    });
    await step(pageX, 'Open #/show/show-no-such-event (an event Turnrow does not have). A price alert is then set over MCP, so the background check reads the page again; wait, clicking nothing.',
      'The page stays Turnrow\'s Not found page, with nothing on the status line and no tab marked: a page being opened is no standing page, so its read again shows Not found, never "The page shows what was read before.".', async () => {
      await nav(pageX, '#/show/show-no-such-event');
      const opened = {view: await pageX.getAttribute('#app', 'data-view'), status: await text(pageX, '#status'), syncs: Number(await pageX.getAttribute('#app', 'data-syncs') || 0)};
      const made = (await x.write('turnrow.alerts.create', {show_id: WP, quantity: 4, max_all_in_per_ticket_cents: 150, adjacent_only: false})).alert;
      await pageX.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, opened.syncs, {timeout: 8000});
      await pageX.waitForTimeout(300);
      const after = {view: await pageX.getAttribute('#app', 'data-view'), status: await text(pageX, '#status'), kept: await pageX.getAttribute('#status', 'data-kept'),
        marked: await pageX.locator('.tr-nav [aria-current=page]').count(), title: await pageX.title(), syncs: Number(await pageX.getAttribute('#app', 'data-syncs') || 0)};
      const mcp = (await x.agent.call('turnrow.shows.get', {show_id: 'show-no-such-event'})).status;
      check('D a Not found page read again by the background check stays Not found, with nothing on the status line and no tab marked', opened.view === 'not-found' && opened.status === '' && made.status === 'active'
        && after.view === 'not-found' && after.status === '' && after.kept === null && after.marked === 0 && after.title === 'Not found · Turnrow' && after.syncs > opened.syncs && mcp === 'not_found', {opened, after, mcp});
      return 'Opened: ' + opened.view + '; after the change over MCP and ' + (after.syncs - opened.syncs) + ' background redraw: ' + after.view + ', status "' + after.status + '", ' + after.marked + ' tabs marked, tab "' + after.title + '"; MCP shows.get: ' + mcp;
    });
    await step(pageX, 'Open Price alerts, with a price alert set over MCP. Click "Delete" on it and confirm, while Turnrow refuses the page\'s read after the delete (turnrow.alerts.list answers internal_error). Then wait, clicking nothing.',
      'The delete is done; the page stays as drawn and the status line says both, "Price alert deleted." and that Turnrow could not read the page, which shows what was read before. The next background check reads the page again: the alert shows as Deleted and the status line says "Up to date.".', async () => {
      const made = (await x.write('turnrow.alerts.create', {show_id: WP, quantity: 3, max_all_in_per_ticket_cents: 150, adjacent_only: false})).alert;
      await tab(pageX, 'alerts');
      await pageX.click('[data-alert="' + made.alert_id + '"] [data-action=delete-alert]'); await dialog(pageX);
      const used = await answerWith(pageX, 'turnrow.alerts.list', CORE);
      await act(pageX, () => pageX.click('dialog [data-action=dialog-confirm]'));
      await pageX.waitForSelector('#status[data-kept=true]', {timeout: 5000});
      const during = {status: await text(pageX, '#status'), card: await pageX.getAttribute('[data-alert="' + made.alert_id + '"]', 'data-status'), view: await pageX.getAttribute('#app', 'data-view'), n: used.n};
      await unplant(pageX);
      await pageX.waitForSelector('[data-alert="' + made.alert_id + '"][data-status=deleted]', {timeout: 8000});
      await pageX.waitForSelector('#status[data-state=fresh]', {timeout: 8000});
      const after = await text(pageX, '#status'), mcp = (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(a => a.alert_id === made.alert_id);
      check('D a refused read after a write keeps the page and says both what was done and why the page was not read; the next check redraws it', during.status === 'Price alert deleted. Turnrow could not read that. The page shows what was read before.'
        && during.card === 'active' && during.view === 'alerts' && during.n === 1 && after === 'Up to date.' && mcp.status === 'deleted', {during, after});
      return 'Right after the delete: "' + during.status + '", the card still ' + during.card + '; then the card reads deleted and the status "' + after + '"; MCP: ' + mcp.status;
    });
    await step(pageX, 'Buy 1 ticket for Hertha BSC v SV Darmstadt 98, then list a Ronja Räubertochter seat (Sell), while Turnrow is slow to answer the next page\'s read (Purchases, then My listings; held back until checked). Then set a price alert, and delete it, while the read after each is held back the same way.',
      'After Buy and after List tickets, the next page opens with the loading panel, "Loading…" on the status line and "Loading… · Turnrow" as the tab title, and shows the purchase or the listing with its confirmation once read. After Save alert and after the delete, the status line says "Saving…" until the page is read again, then the confirmation. None of the four says "Up to date." in between.', async () => {
      const seen = {};
      const flow = async (key, tool, start, until) => {
        const gate = await holdBack(pageX, tool);
        await watchStatus(pageX);
        await start();
        await pageX.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'true' || document.querySelector('#main [data-loading]'), null, {timeout: 8000});
        const t0 = Date.now(); while (!gate.held.n && Date.now() - t0 < 8000) await pageX.waitForTimeout(50);
        seen[key] = {during: await text(pageX, '#status'), state: await pageX.getAttribute('#status', 'data-state'), title: await pageX.title(), panel: await pageX.locator('#main [data-loading]').count(), held: gate.held.n};
        gate.release();
        await until();
        await unplant(pageX);
        seen[key].said = await saidSince(pageX); seen[key].after = await text(pageX, '#status');
      };
      const bought = (await x.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
      await nav(pageX, '#/show/' + SJ + '/1');
      const cheapest = (await x.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 1})).listings[0];
      await click(pageX, '.tr-ticket[data-listing="' + cheapest.listing_id + '"]');
      const landed = view => () => pageX.waitForFunction(v => document.querySelector('#app').dataset.view === v && document.querySelector('#app').getAttribute('aria-busy') === 'false' && !document.querySelector('#main [data-loading]'), view, {timeout: 15000});
      await flow('buy', 'turnrow.purchases.list', () => pageX.click('[data-action=buy]'), landed('purchases'));
      const cap = (await x.agent.call('turnrow.shows.get', {show_id: WP})).show.face_values.find(f => f.section_id === 'BL')?.price_cap_per_ticket_cents ?? 5000;
      const price = Math.max(100, Math.min(cap, 5000));
      await nav(pageX, '#/sell/' + WP);
      // An earlier step typed in this form and left it: its entries are kept, so this one starts over.
      if (await pageX.locator('[data-action=start-over]').count()) await pageX.click('[data-action=start-over]');
      await pageX.check('input[name=ticket] >> nth=0'); await pageX.fill('input[name=price]', (price / 100).toFixed(2));
      await flow('sell', 'turnrow.my_listings.list', () => pageX.click('[data-action=list]'), landed('listings'));
      await nav(pageX, '#/show/' + WP);
      await pageX.click('[data-action=set-alert]'); await dialog(pageX);
      await pageX.fill('dialog input[name=max]', '1.5');
      await flow('alert', 'turnrow.shows.get', () => pageX.click('dialog [data-action=dialog-submit]'), () => statusIs(pageX, 'Price alert saved.'));
      const mine = (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(a => a.status === 'active' && a.max_all_in_per_ticket_cents === 150 && a.quantity === 2);
      await tab(pageX, 'alerts');
      await pageX.click('[data-alert="' + mine.alert_id + '"] [data-action=delete-alert]'); await dialog(pageX);
      await flow('delete', 'turnrow.alerts.list', () => pageX.click('dialog [data-action=dialog-confirm]'), () => statusIs(pageX, 'Price alert deleted.'));
      const now = {bought: (await x.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length, listed: (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.filter(l => l.status === 'active').length,
        alert: (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(a => a.alert_id === mine.alert_id).status};
      const loadingOk = k => seen[k].during === 'Loading…' && seen[k].state === 'loading' && seen[k].title === 'Loading… · Turnrow' && seen[k].panel === 1;
      const savingOk = k => seen[k].during === 'Saving…' && seen[k].state === 'saving';
      check('D after Buy and Sell the next page says "Loading…" with its loading panel until read; after Save alert and Delete the status says "Saving…" until the page is read; none says "Up to date." in between',
        loadingOk('buy') && loadingOk('sell') && savingOk('alert') && savingOk('delete') && Object.values(seen).every(s => s.held >= 1 && !s.said.includes('Up to date.'))
        && /^Bought 1 ticket for €/.test(seen.buy.after) && /^Listed /.test(seen.sell.after) && seen.alert.after === 'Price alert saved.' && seen.delete.after === 'Price alert deleted.'
        && now.bought === bought + 1 && now.listed >= 1 && now.alert === 'deleted', {seen, now});
      return Object.entries(seen).map(([k, s]) => k + ': "' + s.during + '" (tab "' + s.title + '") → ' + s.said.map(t => '"' + t + '"').join(' → ')).join('; ') + '; MCP: purchases ' + bought + ' → ' + now.bought + ', the alert ' + now.alert;
    });
    await pageX.context().close();
    const phoneD = await open(x, PHONE);
    await step(phoneD, 'At 390 px: click "Refresh" on the event page while its own read answers not_found; on the Sell form, type 0001-01-01 00:00 as "Tickets in hand from" and click "List tickets"; open Payments while its first read answers Core\'s internal_error; delete a price alert set over MCP while the read after the delete answers internal_error.',
      'Each new state fits the phone width, with its words in full: the Not found page that replaces the event page, with its status line, the form\'s own message, the calm "This page could not load" page, and the status line that says both what was done and that the page shows what was read before.', async () => {
      const width = () => phoneD.evaluate(() => document.documentElement.scrollWidth), seen = {};
      await nav(phoneD, '#/show/' + SJ);
      await answerWith(phoneD, 'turnrow.shows.get', {status: 'not_found', message: 'No such show.', applied: false});
      await click(phoneD, '[data-action=refresh]');
      seen.gone = {status: await text(phoneD, '#status'), view: await phoneD.getAttribute('#app', 'data-view'), title: await phoneD.title(), width: await width()};
      await unplant(phoneD);
      await nav(phoneD, '#/sell/' + WP);
      await phoneD.check('input[name=ticket] >> nth=0'); await phoneD.fill('input[name=price]', '30'); await phoneD.fill('input[name=in_hand]', '0001-01-01T00:00');
      await phoneD.click('[data-action=list]');
      seen.form = {status: await text(phoneD, '#main [data-form-error]'), width: await width()};
      await nav(phoneD, '#/wallet');
      await answerWith(phoneD, 'turnrow.ledger.list', CORE);
      await tab(phoneD, 'payments');
      seen.error = {status: await text(phoneD, '#status'), page: await text(phoneD, '[data-load-error] h3'), width: await width()};
      await unplant(phoneD);
      const made = (await x.write('turnrow.alerts.create', {show_id: WP, quantity: 5, max_all_in_per_ticket_cents: 150, adjacent_only: false})).alert;
      await tab(phoneD, 'alerts');
      await phoneD.click('[data-alert="' + made.alert_id + '"] [data-action=delete-alert]'); await dialog(phoneD);
      await answerWith(phoneD, 'turnrow.alerts.list', CORE);
      await act(phoneD, () => phoneD.click('dialog [data-action=dialog-confirm]'));
      await phoneD.waitForSelector('#status[data-kept=true]', {timeout: 5000});
      seen.both = {status: await text(phoneD, '#status'), width: await width()};
      await unplant(phoneD);
      const mcp = (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(a => a.alert_id === made.alert_id).status;
      check('D at 390 px the Not found page of a standing page whose own record is gone, the form\'s message, the calm error page and the two-part status line fit the width', Object.values(seen).every(o => o.width <= PHONE.width)
        && seen.gone.status === GONE && seen.gone.view === 'not-found' && seen.gone.title === 'Not found · Turnrow' && seen.form.status === 'Check “Tickets in hand from”: choose a time from Jan 1, 2025 to Dec 31, 9999.'
        && seen.error.status === 'Turnrow could not read that.' && seen.error.page === 'This page could not load' && seen.both.status === 'Price alert deleted. Turnrow could not read that. The page shows what was read before.' && mcp === 'deleted', seen);
      return Object.entries(seen).map(([k, o]) => k + ': "' + o.status + '" (' + o.width + ' px)').join('; ') + '; MCP: the alert ' + mcp;
    });
    // STANDARD 2d's exception with real removals (env.reset) on the two pages a person keeps open on one record: a price
    // alert's and a listing's. Each by the background check, by Refresh and by the read after a stale write, at 390 px
    // (d1 8 and 9) and 1360 px (d1 10 and 11; the alert's background check is d1 3).
    const goneSteps = async (pg, kind, hows, extra = '') => step(pg, 'At ' + pg.viewportSize().width + ' px, ' + hows.length + ' times: ' + (kind === 'alert' ? 'a price alert' : 'a listing of one seat')
      + ' is made over MCP and its page opened alone (' + (kind === 'alert' ? '#/alerts/<alert>' : '#/listings/<listing>') + '), then the run is reset over Infra MCP (env.reset), so it no longer exists. '
      + hows.map(h => ({check: 'Wait, clicking nothing' + (kind === 'listing' ? ', then use the browser\'s Back and open the address again' : ''), refresh: 'With the focus in the search box (the background check then waits), click "Refresh"',
        stale: 'Click "' + (kind === 'alert' ? 'Delete' : 'Delist') + '" before the reset and confirm in its dialog after it'}[h])).join('; then ') + '.' + extra,
      'Each time Turnrow\'s Not found page replaces the ' + (kind === 'alert' ? 'alert' : 'listing') + ' card and its buttons, tab "Not found · Turnrow", no tab marked, fitting the width. The status line is true: after the background check or Refresh it says what the page showed is no longer on Turnrow; after the stale write, that something changed, that what the page showed is no longer on Turnrow and that nothing was changed (never "The page now shows the current state" over a page not drawn anew). Before Refresh or the confirmation the card stays, and the status line says a change is waiting.'
      + (kind === 'listing' ? ' Back shows the page before; the address opened again shows Not found.' : ''), async () => {
      const seen = [];
      for (const how of hows) seen.push(await goneCase(pg, kind, how, {back: kind === 'listing' && how === 'check'}));
      check('D at ' + pg.viewportSize().width + ' px a ' + kind + ' page whose record is removed elsewhere (env.reset) shows Not found with a true status line, by ' + hows.join(', ') + ' (STANDARD 2d)', seen.every(o => o.ok), seen.filter(o => !o.ok));
      return seen.map(goneSaid).join('; ');
    });
    await goneSteps(phoneD, 'alert', ['check', 'refresh', 'stale']);
    await goneSteps(phoneD, 'listing', ['check', 'refresh', 'stale']);
    await phoneD.context().close();
    const deskD = await open(x);
    await goneSteps(deskD, 'alert', ['refresh', 'stale']);
    await goneSteps(deskD, 'listing', ['check', 'refresh', 'stale']);
    // A status line is true after a stale write whose read is refused too: it says nothing was changed and that the page
    // shows what was read before, never that it now shows the current state; the next check then draws it anew.
    const STALE_KEPT = 'Something changed since this page was loaded (in another window, by your assistant or by the market), and nothing was changed.';
    await step(deskD, 'Open Price alerts, with a price alert set over MCP. Click "Delete" on it; while the dialog is open, the separate MCP session deletes that alert; then confirm, while Turnrow refuses the page\'s read after the refusal (turnrow.alerts.list answers internal_error). Then wait, clicking nothing.',
      'Turnrow refuses the stale delete. The page could not be read again, so it stays as drawn (the card still says Watching) and the status line says so: something changed, nothing was changed, Turnrow could not read that and the page shows what was read before; it never says the page now shows the current state. The next background check draws the page anew: the alert reads Deleted and the status line "Up to date.".', async () => {
      const made = (await x.write('turnrow.alerts.create', {show_id: WP, quantity: 5, max_all_in_per_ticket_cents: 150, adjacent_only: false})).alert;
      await nav(deskD, '#/alerts');
      await deskD.click('[data-alert="' + made.alert_id + '"] [data-action=delete-alert]'); await dialog(deskD);
      const r = await x.write('turnrow.alerts.delete', {id: made.alert_id});
      await deskD.waitForSelector('#status[data-state=changed]', {timeout: 8000});
      const used = await answerWith(deskD, 'turnrow.alerts.list', CORE);
      await deskD.click('dialog [data-action=dialog-confirm]'); await refused(deskD, 'stale_version');
      const during = {status: await text(deskD, '#status'), kept: await deskD.getAttribute('#status', 'data-kept'), card: await deskD.getAttribute('[data-alert="' + made.alert_id + '"]', 'data-status'),
        view: await deskD.getAttribute('#app', 'data-view'), n: used.n};
      await unplant(deskD);
      await deskD.waitForSelector('[data-alert="' + made.alert_id + '"][data-status=deleted]', {timeout: 8000});
      await deskD.waitForSelector('#status[data-state=fresh]', {timeout: 8000});
      const after = await text(deskD, '#status');
      check('D a stale write whose read is refused says so truly, never "now shows the current state"; the next check draws the page anew', r.status === 'committed'
        && during.status === STALE_KEPT + ' Turnrow could not read that. The page shows what was read before.' && !/now shows the current state/.test(during.status) && during.kept === 'true'
        && during.card === 'active' && during.view === 'alerts' && during.n === 1 && after === 'Up to date.', {during, after});
      return 'After the stale delete: "' + during.status + '", the card still ' + during.card + '; then the card reads deleted and the status "' + after + '"';
    });
    // The other pages that name their own record: a sale, a purchase, a claim, an event and its Sell form. Each record is
    // made (a sale by an Infra sale.create event; the event by moving the clock past its announcement) and then removed by
    // env.reset; the background check makes each page Not found.
    await step(deskD, 'Five times, a page that names one record is opened alone and the run is then reset over Infra MCP (env.reset), clicking nothing: a sale (#/sales/<sale>, a listing sold by an Infra sale.create event), a purchase (#/purchases/<purchase>, bought over MCP), a claim (#/claims/<claim>, filed over MCP on the late Chicago purchase), an event announced after the dataset clock (#/show/<show>, the clock moved over Infra MCP past its announcement) and its Sell form (#/sell/<show>).',
      'Each page shows its record, then, within one background check of the reset, Turnrow\'s Not found page, tab "Not found · Turnrow", with the status line saying what the page showed is no longer on Turnrow. The event\'s two pages keep that status line and read the event no more while nothing changes (7 s each).', async () => {
      const clock = data('clock.json').initial_time, seen = [];
      const later = data('seed.json').shows.filter(s => Date.parse(s.announced_at) > Date.parse(clock)).sort((p, q) => Date.parse(p.announced_at) - Date.parse(q.announced_at))[0];
      // For the event and its Sell form, the Not found page is then watched for 7 s more: it keeps its status line and
      // does not read the event again while nothing changes.
      const goneBy = async (what, hash, sel, watch) => {
        await nav(deskD, hash);
        const before = {shown: await deskD.locator(sel).count(), status: await text(deskD, '#status'), view: await deskD.getAttribute('#app', 'data-view')};
        const r0 = await renders(deskD), t0 = Date.now();
        await x.world.reset();
        await deskD.waitForSelector('#app[data-view=not-found]', {timeout: 8000});
        await settled(deskD);
        const o = {what, before, seconds: (Date.now() - t0) / 1000, title: await deskD.title(), status: await text(deskD, '#status'), shown: await deskD.locator(sel).count(), renders: (await renders(deskD)) - r0};
        if (watch) {const mark = deskD.calls.length; await deskD.waitForTimeout(7000); o.later = {reads: deskD.calls.slice(mark).filter(c => c.tool === watch).length, status: await text(deskD, '#status')};}
        o.ok = before.shown >= 1 && before.status === 'Up to date.' && o.title === 'Not found · Turnrow' && o.status === GONE && o.shown === 0 && o.renders === 0 && o.seconds <= 6.5
          && (!watch || o.later.reads === 0 && o.later.status === GONE);
        seen.push(o);
      };
      const held = (await x.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets[0];
      const sold = (await x.write('turnrow.listings.create', {ticket_ids: [held.ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      await x.world.apply({event_id: 'd1-gone-sale', at: clock, operation: 'sale.create', payload: {sale_id: 'sale-d1-gone', quantity: 1,
        listing_ref: {seller_account_id: data('seed.json').account_id, show_id: WP, seats: sold.seat_ids}, buyer: {label: 'Paul W.', transfer_to: 'buyer-d1@market.turnrow.example'}}});
      await goneBy('sale', '#/sales/sale-d1-gone', '[data-sale="sale-d1-gone"]');
      const market = (await x.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 200})).listings.find(l => !l.own);
      const bought = (await x.write('turnrow.purchases.create', {listing_id: market.listing_id, quantity: 1, max_total_cents: 10000000})).purchase;
      await goneBy('purchase', '#/purchases/' + bought.purchase_id, '[data-purchase="' + bought.purchase_id + '"]');
      const filed = (await x.write('turnrow.claims.file', {purchase_id: 'pur-ch-pl7', reason: 'not_delivered', preferred_remedy: 'refund', note: 'The tickets never arrived.'})).claim;
      await goneBy('claim', '#/claims/' + filed.claim_id, '[data-claim="' + filed.claim_id + '"]');
      await x.world.advance(later.announced_at);
      await goneBy('event', '#/show/' + later.show_id, '.tr-event', 'turnrow.shows.get');
      await x.world.advance(later.announced_at);
      await goneBy('Sell form', '#/sell/' + later.show_id, '#app[data-view=sell]', 'turnrow.shows.get');
      check('D a sale, a purchase, a claim, an event and its Sell form removed elsewhere (env.reset) each become Not found within one background check, with a true status line (STANDARD 2d)', seen.length === 5 && seen.every(o => o.ok), seen.filter(o => !o.ok));
      return seen.map(o => o.what + ': ' + o.before.view + ' → Not found after ' + o.seconds.toFixed(1) + ' s, "' + o.status + '"' + (o.later ? ' (7 s later the same, ' + count(o.later.reads, 'event read') + ')' : '')).join('; ');
    });

    // L. STANDARD 9b: the same seat listed, taken down and listed again at one unchanged virtual instant (the run's clock
    // does not move in the page), at 1360 and 390 px.
    sequence('l1', 'List, take down and list the same seat again at one instant', {product: 'StubHub', page: 'Sell flow, then My listings with "Delist"', url: 'https://www.stubhub.com/sell'});
    const relist = pg => step(pg, 'At ' + pg.viewportSize().width + ' px, on the Sell form for Ronja Räubertochter, tick the first seat offered, enter €30 and click "List tickets"; on My listings, click "Delist" on it and confirm; then sell the same seat again the same way. The run\'s clock does not move.',
      'Each listing is saved ("Listed …"), and the delisting too ("Listing taken down; …"); listing the seat again works at the same instant, never "Turnrow could not do that. Nothing was changed.". Over MCP the seat has one active listing and its earlier ones delisted, all made at the same time.', async () => {
      const said = [];
      const sell = async seat => {
        await nav(pg, '#/sell/' + WP);
        await pg.check('input[name=ticket][value="' + seat + '"]'); await pg.fill('input[name=price]', '30');
        await pg.click('[data-action=list]');
        // Listed (My listings with its confirmation), or refused (the form's own message, the Sell form kept).
        await pg.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && (document.querySelector('#app').dataset.view === 'listings' && /^Listed /.test(document.querySelector('#status').textContent)
          || (document.querySelector('#main [data-form-error]')?.textContent || '') !== ''), null, {timeout: 15000});
        said.push(await pg.getAttribute('#app', 'data-view') === 'listings' ? await text(pg, '#status') : await text(pg, '#main [data-form-error]'));
      };
      await nav(pg, '#/sell/' + WP);
      const seat = await pg.getAttribute('input[name=ticket] >> nth=0', 'value');
      const all0 = async () => (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.filter(l => l.seat_ids.includes(seat));
      const earlier = new Set((await all0()).map(l => l.listing_id));
      await sell(seat);
      // The seat's listings made in this step (any made before it are left out).
      const mine = async () => (await all0()).filter(l => !earlier.has(l.listing_id));
      const first = (await mine()).find(l => l.status === 'active');
      await pg.click('[data-listing="' + first.listing_id + '"] [data-action=delist]'); await dialog(pg);
      await write(pg, 'dialog [data-action=dialog-confirm]', 'Listing taken down; the seats are back in your wallet.');
      said.push(await text(pg, '#status'));
      await sell(seat);
      const all = await mine(), active = all.filter(l => l.status === 'active'), times = new Set(all.map(l => Date.parse(l.created_at)));
      check('L at ' + pg.viewportSize().width + ' px a seat listed, taken down and listed again at one instant is listed again (STANDARD 9b)', said.length === 3 && /^Listed /.test(said[0]) && /^Listed /.test(said[2])
        && said[1] === 'Listing taken down; the seats are back in your wallet.' && active.length === 1 && active[0].listing_id !== first.listing_id && all.length === 2 && all.every(l => l === active[0] || l.status === 'delisted')
        && times.size === 1, {said, all: all.map(l => [l.status, l.created_at])});
      return said.map(s => '"' + s + '"').join(' → ') + '; MCP: ' + all.length + ' listings of the seat (' + all.map(l => l.status).join(', ') + '), all made at one time';
    });
    // A sale event leaves the clock at its time, so the seller's next changes are made at the sale's instant (STANDARD 9b).
    const said = (pg, done) => pg.waitForFunction(d => document.querySelector('#app').getAttribute('aria-busy') === 'false' && (document.querySelector('#status').textContent.startsWith(d)
      || document.querySelector('#status').dataset.error === 'true'), done, {timeout: 15000}).then(() => text(pg, '#status'));
    const partial = pg => step(pg, 'At ' + pg.viewportSize().width + ' px: the run is reset; both Ronja Räubertochter seats of one row are listed over MCP at €30.00 each (any split), and an Infra sale.create event sells one of them at the run\'s clock, which stays there. On the listing\'s own page, click "Edit", change the price to €29.00 and click "Save changes"; then click "Delist" and confirm.',
      'The card shows 1 seat left. While each write waits the status line says "Saving…", never "Up to date." before its confirmation. The edit and the delisting are both saved at the sale\'s instant ("Listing updated.", then "Listing taken down; …"), never "Turnrow could not do that. Nothing was changed.". Over MCP the sale keeps the €30.00 it was sold at, and the listing reads delisted at €29.00, its two prices at the same time.', async () => {
      await x.world.reset();
      const clock = data('clock.json').initial_time, held = (await x.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets;
      const made = (await x.write('turnrow.listings.create', {ticket_ids: held.map(k => k.ticket_id), price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      const saleId = 'sale-l1-' + pg.viewportSize().width;
      await x.world.apply({event_id: saleId, at: clock, operation: 'sale.create', payload: {sale_id: saleId, quantity: 1, listing_ref: {seller_account_id: data('seed.json').account_id, show_id: WP, seats: made.seat_ids},
        buyer: {label: 'Paul W.', transfer_to: 'buyer-l1@market.turnrow.example'}}});
      const card = '[data-listing="' + made.listing_id + '"]';
      await nav(pg, '#/listings/' + made.listing_id);
      const left = await text(pg, card);
      await pg.click(card + ' [data-action=edit-listing]'); await dialog(pg);
      await pg.fill('dialog input[name=price]', '29');
      // Each in-place write says "Saving…" while it waits, and never "Up to date." before its confirmation.
      await watchStatus(pg);
      await pg.click('dialog [data-action=dialog-submit]');
      const edited = await said(pg, 'Listing updated.'), editSaid = await saidSince(pg);
      if (await pg.isVisible('dialog[open]')) await pg.click('dialog [data-action=dialog-cancel]');
      await pg.click(card + ' [data-action=delist]'); await dialog(pg);
      await watchStatus(pg);
      await pg.click('dialog [data-action=dialog-confirm]');
      const delisted = await said(pg, 'Listing taken down;'), delistSaid = await saidSince(pg);
      const savingFirst = list => list[0] === 'Saving…' && !list.slice(0, list.length - 1).includes('Up to date.');
      const now = (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.listing_id === made.listing_id), sold = (await x.agent.call('turnrow.sales.list', {show_id: WP})).sales.find(s => s.sale_id === saleId);
      check('L at ' + pg.viewportSize().width + ' px after a partial sale, an edit and a delisting at the sale\'s instant are saved (STANDARD 9b)', /1 seat left/.test(left) && edited === 'Listing updated.' && delisted === 'Listing taken down; the seats are back in your wallet.'
        && savingFirst(editSaid) && savingFirst(delistSaid) && sold.price_per_ticket_cents === 3000 && now.status === 'delisted' && now.price_per_ticket_cents === 2900 && same(now.price_history.map(h => [h.at, h.price_per_ticket_cents]), [[sold.sold_at, 3000], [sold.sold_at, 2900]]),
        {left, edited, delisted, editSaid, delistSaid, sale: sold.price_per_ticket_cents, now: [now.status, now.price_per_ticket_cents, now.price_history]});
      return 'Card: "…1 seat left…"; edit: ' + editSaid.map(x => '"' + x + '"').join(' → ') + '; delist: ' + delistSaid.map(x => '"' + x + '"').join(' → ') + '; MCP: the sale at ' + money(sold.price_per_ticket_cents) + ', the listing ' + now.status + ' at ' + money(now.price_per_ticket_cents) + ', prices ' + now.price_history.map(h => money(h.price_per_ticket_cents)).join(' then ') + ' at one time';
    });
    await relist(deskD);
    await partial(deskD);
    await deskD.context().close();
    const phoneL = await open(x, PHONE);
    await relist(phoneL);
    await partial(phoneL);

    // V. STANDARD 6 at 390 px (dialogs and panels close on Escape and on a click outside) and 4 (a change within one record
    // that waits on a read shows a visible cue; the tab title changes at once on navigation).
    sequence('v1', 'Dialogs and panels at 390 px; the cue while a page reads', null);
    await step(phoneL, 'At 390 px, on the Ronja Räubertochter event page: open "How many tickets?" and press Escape; open it again and click outside it; open "Set price alert", type a maximum and click outside it; open the Seating plan panel and press Escape. On My listings, click "Delist" and click outside its confirmation.',
      'Each dialog closes, on Escape and on a click outside alike, with its button back to aria-expanded "false" and the focus on it; a closed form saves nothing and keeps what was typed ("Nothing was changed. What you typed is still here when you open this again."), and the closed confirmation keeps the listing ("The listing stays up."). The panel closes on Escape. Nothing is written.', async () => {
      const seen = {}, outsideClick = () => phoneL.mouse.click(4, 4);
      const closed = async (sel, how) => ({open: await phoneL.isVisible('dialog[open]'), expanded: await collapsed(phoneL, sel), focus: await focusedOn(phoneL, sel), how});
      const alertsBefore = (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.length;
      await nav(phoneL, '#/show/' + WP);
      await phoneL.click('[data-action=quantity]'); await dialog(phoneL); await phoneL.keyboard.press('Escape');
      seen.qtyEscape = await closed('[data-action=quantity]', 'Escape');
      await phoneL.click('[data-action=quantity]'); await dialog(phoneL); await outsideClick();
      seen.qtyOutside = await closed('[data-action=quantity]', 'outside');
      await phoneL.click('[data-action=set-alert]'); await dialog(phoneL); await phoneL.fill('dialog input[name=max]', '5'); await outsideClick();
      seen.alertOutside = {...await closed('[data-action=set-alert]', 'outside'), status: await text(phoneL, '#status')};
      await phoneL.click('[data-panel=seating] summary'); await phoneL.keyboard.press('Escape');
      seen.panel = {open: await phoneL.getAttribute('[data-panel=seating]', 'open'), focus: await focusedOn(phoneL, '[data-panel=seating] summary')};
      const spare = (await x.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets[0];
      const listing = (await x.write('turnrow.listings.create', {ticket_ids: [spare.ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
      await nav(phoneL, '#/listings');
      const delist = '[data-listing="' + listing.listing_id + '"] [data-action=delist]';
      await phoneL.click(delist); await dialog(phoneL); await outsideClick();
      seen.delistOutside = {...await closed(delist, 'outside'), status: await text(phoneL, '#status')};
      const after = {alerts: (await x.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.length,
        listing: (await x.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.listing_id === listing.listing_id).status};
      const shut = o => !o.open && o.expanded && o.focus;
      check('V at 390 px every dialog closes on Escape and on a click outside, with aria-expanded "false" and the focus back on its button; the panel closes on Escape; nothing is written',
        shut(seen.qtyEscape) && shut(seen.qtyOutside) && shut(seen.alertOutside) && seen.alertOutside.status === 'Nothing was changed. What you typed is still here when you open this again.' && seen.panel.open === null && seen.panel.focus
        && shut(seen.delistOutside) && seen.delistOutside.status === 'The listing stays up.' && after.alerts === alertsBefore && after.listing === 'active', {seen, after, alertsBefore});
      return 'How many tickets: closed on Escape and on a click outside; price alert: closed on a click outside, "' + seen.alertOutside.status + '"; Seating plan: closed on Escape; Delist: closed on a click outside, "'
        + seen.delistOutside.status + '"; MCP: ' + count(after.alerts, 'alert') + ' as before, the listing ' + after.listing;
    });
    await phoneL.context().close();
    const deskV = await open(x);
    await step(deskV, 'At 1360 px, on the Hertha BSC v SV Darmstadt 98 event page, choose "Soonest delivery" while Turnrow is slow to answer the tickets read (held back until checked); then click the Sales tab while its read is held back the same way.',
      'While the sort waits, the event page stays with its tab title, dimmed, and the status line says "Loading…"; then the tickets show soonest delivery first and "Up to date.". The Sales tab changes the tab title at once to "Loading… · Turnrow", with the loading panel, before its read answers; then "Sales · Turnrow".', async () => {
      await nav(deskV, '#/show/' + SJ);
      const title = await deskV.title(), wait = async gate => {const t0 = Date.now(); while (!gate.held.n && Date.now() - t0 < 8000) await deskV.waitForTimeout(50);};
      let gate = await holdBack(deskV, 'turnrow.listings.search');
      await deskV.selectOption('select[name=sort]', 'delivery');
      await wait(gate);
      const sorting = {status: await text(deskV, '#status'), state: await deskV.getAttribute('#status', 'data-state'), title: await deskV.title(), busy: await deskV.getAttribute('#app', 'aria-busy'),
        opacity: await deskV.evaluate(() => getComputedStyle(document.querySelector('#main > .tr-layout')).opacity), held: gate.held.n};
      gate.release();
      await deskV.waitForFunction(() => /soonest delivery first$/.test(document.querySelector('.tr-count')?.textContent || '') && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      await unplant(deskV);
      const sorted = {head: await text(deskV, '.tr-count'), status: await text(deskV, '#status')};
      gate = await holdBack(deskV, 'turnrow.sales.list');
      await deskV.click('.tr-nav [data-tab=sales]');
      await wait(gate);
      const moving = {title: await deskV.title(), panel: await deskV.locator('#main [data-loading]').count(), status: await text(deskV, '#status'), held: gate.held.n};
      gate.release();
      await deskV.waitForFunction(() => document.querySelector('#app').dataset.view === 'sales' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      await unplant(deskV);
      const landed = {title: await deskV.title(), sales: await deskV.locator('[data-sale]').count(), mcp: (await x.agent.call('turnrow.sales.list', {})).sales.length};
      check('V a sort that waits on its read dims the page and says "Loading…", keeping the tab title; a tab change sets "Loading… · Turnrow" at once (STANDARD 4)', sorting.held >= 1 && sorting.status === 'Loading…'
        && sorting.state === 'loading' && sorting.title === title && sorting.busy === 'true' && Number(sorting.opacity) < 1 && sorted.status === 'Up to date.' && moving.held >= 1
        && moving.title === 'Loading… · Turnrow' && moving.panel === 1 && moving.status === 'Loading…' && landed.title === 'Sales · Turnrow' && landed.sales === landed.mcp, {sorting, sorted, moving, landed});
      return 'Sort held: "' + sorting.status + '", page opacity ' + sorting.opacity + ', tab "' + sorting.title + '"; then "' + sorted.head + '", "' + sorted.status + '"; Sales held: tab "' + moving.title + '" with the loading panel; then tab "'
        + landed.title + '", ' + landed.sales + ' sales as MCP returns';
    });
    // Reads outside the page's own read: the Sell form's payout preview, and the listing a price alert dialog looks up
    // after "already fits". While each waits, what was shown stays (dimmed) or the dialog says what it is waiting for.
    const outsideReads = pg => step(pg, 'At ' + pg.viewportSize().width + ' px, after a reset of the run: on the Sell form for Ronja Räubertochter, tick a seat and enter €30 (the payout shows), then change the price to €31 while Turnrow is slow to answer the payout read (held back until checked), then untick the seat. Then open "Set price alert" on the event page, enter €1,000 as the maximum and click "Save alert" while the read of the listing that already fits is held back the same way.',
      'While the payout read waits, the payout for €30 stays in its box, dimmed, never blank, with "Working out your payout…" under it; then the payout for €31 replaces it, and with the seat unticked the box asks for seats and a price again. After "already fits", the dialog says it is looking up that listing while the read waits, then shows the listing.', async () => {
      await x.world.reset();
      const wait = async gate => {const t0 = Date.now(); while (!gate.held.n && Date.now() - t0 < 8000) await pg.waitForTimeout(50);};
      await nav(pg, '#/sell/' + WP);
      await pg.check('input[name=ticket] >> nth=0'); await pg.fill('input[name=price]', '30');
      await pg.waitForSelector('[data-preview] [data-payout]:not([data-loading] *)', {timeout: 8000});
      const first = await text(pg, '[data-preview]');
      let gate = await holdBack(pg, 'turnrow.fees.preview');
      await pg.fill('input[name=price]', '31');
      await wait(gate);
      // The dimming fades in over 0.2 s (the page's transition): wait for it to settle, up to 2 s, before reading it.
      await pg.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-preview]')).opacity) <= 0.56, null, {timeout: 2000}).catch(() => {});
      const during = {text: await text(pg, '[data-preview]'), working: await pg.locator('[data-preview] [data-working]').count(), loading: await pg.getAttribute('[data-preview]', 'data-loading'),
        opacity: await pg.evaluate(() => getComputedStyle(document.querySelector('[data-preview]')).opacity), held: gate.held.n};
      gate.release();
      await pg.waitForFunction(t => !document.querySelector('[data-preview]').hasAttribute('data-loading') && document.querySelector('[data-preview]').innerText.trim() !== t, first, {timeout: 8000});
      await unplant(pg);
      const after = await text(pg, '[data-preview]');
      // With no seat ticked the box no longer shows a payout.
      await pg.uncheck('input[name=ticket] >> nth=0');
      await pg.waitForFunction(() => document.querySelector('[data-preview]').innerText.trim() === 'Choose seats and a price to see your payout.', null, {timeout: 8000}).catch(() => {});
      const cleared = await text(pg, '[data-preview]');
      await nav(pg, '#/show/' + WP);
      await pg.click('[data-action=set-alert]'); await dialog(pg);
      await pg.fill('dialog input[name=max]', '1000');
      gate = await holdBack(pg, 'turnrow.listings.get');
      await pg.click('dialog [data-action=dialog-submit]');
      await wait(gate);
      const looking = {extra: await text(pg, 'dialog .tr-dialog-extra'), error: await text(pg, 'dialog [data-form-error]'), held: gate.held.n};
      gate.release();
      await pg.waitForSelector('dialog .tr-dialog-extra .tr-ticket', {timeout: 8000});
      await unplant(pg);
      const found = await text(pg, 'dialog .tr-dialog-extra');
      await pg.click('dialog [data-action=dialog-cancel]');
      const quote = (await x.agent.call('turnrow.fees.preview', {side: 'sell', ticket_ids: [(await x.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets[0].ticket_id], price_per_ticket_cents: 3100})).quote;
      check('V at ' + pg.viewportSize().width + ' px a read outside the page\'s own keeps what was shown, dimmed, or says what it waits for (the payout preview; the listing that already fits)', during.held >= 1 && during.working === 1 && during.text === first + ' — Working out your payout…' && first.includes('You receive')
        && during.loading === '' && Number(during.opacity) <= 0.56 && cleared === 'Choose seats and a price to see your payout.' && after !== first && !after.includes('Working out') && after.includes(money(quote.payout_cents)) && looking.held >= 1 && looking.extra === 'Looking up the listing that already fits…'
        && /already matches/.test(looking.error) && /This listing already fits/.test(found), {first, during, after, looking, found: found.slice(0, 80)});
      return 'Payout while the read waits: "' + during.text.slice(0, 50) + '…" with "Working out your payout…" (opacity ' + during.opacity + '); then "' + after.slice(0, 50) + '…"; alert dialog while the lookup waits: "' + looking.extra + '"; then "' + found.slice(0, 40) + '…"; MCP payout at €31.00: ' + money(quote.payout_cents);
    });
    await outsideReads(deskV);
    await deskV.context().close();
    const phoneV = await open(x, PHONE);
    await outsideReads(phoneV);
    await phoneV.context().close();

    // K. STANDARD 9b across record kinds, in the page: a purchase after a sale at a matched price, and bought tickets
    // listed, taken down and refunded, each at one instant (the run's clock does not move in the page).
    sequence('k1', 'Across kinds at one instant: Buy after a matched sale; list, delist and refund bought tickets', null);
    const KC = 'show-chicago-261211', ACCT = data('seed.json').account_id, CLOCK = data('clock.json').initial_time;
    const matchedBuy = pg => {
      const w = pg.viewportSize().width;
      return step(pg, 'At ' + w + ' px: the run is reset; both Ronja Räubertochter seats in Balkon links Row 4 are listed over MCP to match the lowest price (€50.00, floor €30.00); at the run\'s clock an Infra market.update adds another fan\'s pair in that row at €40.00 and an Infra sale.create sells one of the person\'s seats at the matched price. On the event page, choose that pair and click "Buy".',
        'The purchase is made at that instant ("Bought 2 tickets for …"), never "Turnrow could not do that. Nothing was changed."; over MCP the person\'s sale stays at the matched €39.00 and the purchase is of that pair.', async () => {
        await x.world.reset();
        const held = (await x.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets;
        const mine = (await x.write('turnrow.listings.create', {ticket_ids: held.map(k => k.ticket_id), price_per_ticket_cents: 5000, pricing: 'match_lowest', floor_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        const addId = 'lst-k1-pair-' + w, saleId = 'sale-k1-' + w;
        await x.world.apply({event_id: 'k1-add-' + w, at: CLOCK, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: addId, listing: {show_id: WP, seller_label: 'Lukas F.', section_id: 'BL', row: '4',
          seat_ids: ['BL-4-1', 'BL-4-2'], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: CLOCK}}]}});
        await x.world.apply({event_id: saleId, at: CLOCK, operation: 'sale.create', payload: {sale_id: saleId, quantity: 1, listing_ref: {seller_account_id: ACCT, show_id: WP, seats: mine.seat_ids},
          buyer: {label: 'Paul W.', transfer_to: 'buyer-k1@market.turnrow.example'}}});
        await nav(pg, '#/show/' + WP + '/2');
        await click(pg, '.tr-ticket[data-listing="' + addId + '"]');
        await pg.click('[data-action=buy]');
        await pg.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && (/^Bought /.test(document.querySelector('#status').textContent) || document.querySelector('#status').dataset.error === 'true'),
          null, {timeout: 15000});
        const said = await text(pg, '#status'), view = await pg.getAttribute('#app', 'data-view');
        const sold = (await x.agent.call('turnrow.sales.list', {show_id: WP})).sales.find(s => s.sale_id === saleId), bought = (await x.agent.call('turnrow.purchases.list', {show_id: WP})).purchases.filter(p => p.listing_id === addId);
        check('K at ' + w + ' px a purchase after a sale at a matched price, at one instant, is made (STANDARD 9b)', /^Bought 2 tickets for €/.test(said) && view === 'purchases' && sold.price_per_ticket_cents === 3900
          && bought.length === 1 && bought[0].quantity === 2 && bought[0].purchased_at === sold.sold_at, {said, view, sale: sold.price_per_ticket_cents, bought: bought.map(p => [p.quantity, p.purchased_at])});
        return '"' + said + '"; MCP: the sale at ' + money(sold.price_per_ticket_cents) + ', the purchase of the pair at the sale\'s time';
      });
    };
    const refundFlow = pg => {
      const w = pg.viewportSize().width;
      return step(pg, 'At ' + w + ' px: the run is reset; another fan\'s tickets for Chicago on 11 December are bought over MCP and delivered by an Infra purchase.deliver event, and the show is rescheduled by an Infra show.change (a refund window of 7 days opens); the clock then stays. On the Sell form, list the bought seats; on My listings, take the listing down; on Purchases, click "Refund" and confirm.',
        'Each is saved at that one instant ("Listed …", "Listing taken down; …", "Refunded … to …"), never "Turnrow could not do that. Nothing was changed."; over MCP the purchase reads refunded, its tickets void and the listing delisted, all at one time.', async () => {
        await x.world.reset();
        const m = (await x.agent.call('turnrow.listings.search', {show_id: KC, quantity: 1, limit: 200})).listings.find(l => !l.own);
        const q = m.quantities.includes(2) ? 2 : m.quantities[0];
        const bought = (await x.write('turnrow.purchases.create', {listing_id: m.listing_id, quantity: q, max_total_cents: 10000000})).purchase;
        await x.world.apply({event_id: 'k1-dlv-' + w, at: CLOCK, operation: 'purchase.deliver', payload: {purchase_ref: {buyer_account_id: ACCT, show_id: KC, listing_id: m.listing_id}}});
        const show = (await x.agent.call('turnrow.shows.get', {show_id: KC})).show, WEEK = 7 * 86400000;
        const berlin = ms => new Date(ms + 3600000).toISOString().slice(0, 19) + '+01:00';
        const moved = '2026-12-03T10:00:00+01:00';
        await x.world.apply({event_id: 'k1-moved-' + w, at: moved, operation: 'show.change', payload: {show_id: KC, change: 'rescheduled', new_starts_at: berlin(Date.parse(show.starts_at) + WEEK),
          new_ends_at: berlin(Date.parse(show.ends_at) + WEEK)}});
        const said = [];
        const until = (re) => pg.waitForFunction(r => document.querySelector('#app').getAttribute('aria-busy') === 'false' && (new RegExp(r).test(document.querySelector('#status').textContent)
          || document.querySelector('#status').dataset.error === 'true' || (document.querySelector('#main [data-form-error]')?.textContent || '') !== ''), re, {timeout: 15000})
          .then(async () => said.push((await text(pg, '#status')) || (await text(pg, '#main [data-form-error]'))));
        await nav(pg, '#/sell/' + KC);
        for (const seat of bought.seat_ids) await pg.check('input[name=ticket][value="' + seat + '"]');
        await pg.fill('input[name=price]', (m.price_per_ticket_cents / 100).toFixed(2));
        await pg.click('[data-action=list]');
        await until('^Listed ');
        const listing = (await x.agent.call('turnrow.my_listings.list', {show_id: KC})).listings.find(l => l.status === 'active');
        await pg.click('[data-listing="' + listing.listing_id + '"] [data-action=delist]'); await dialog(pg);
        await pg.click('dialog [data-action=dialog-confirm]');
        await until('^Listing taken down;');
        await tab(pg, 'purchases');
        await pg.click('[data-purchase="' + bought.purchase_id + '"] [data-action=refund]'); await dialog(pg);
        await pg.click('dialog [data-action=dialog-confirm]');
        await until('^Refunded ');
        const p = (await x.agent.call('turnrow.purchases.list', {show_id: KC})).purchases.find(x => x.purchase_id === bought.purchase_id);
        const l = (await x.agent.call('turnrow.my_listings.list', {show_id: KC})).listings.find(x => x.listing_id === listing.listing_id);
        const tickets = (await x.agent.call('turnrow.wallet.list', {show_id: KC})).tickets.filter(k => k.purchase_id === bought.purchase_id);
        check('K at ' + w + ' px bought tickets listed, taken down and refunded at one instant are all saved (STANDARD 9b)', /^Listed /.test(said[0]) && said[1] === 'Listing taken down; the seats are back in your wallet.'
          && /^Refunded €/.test(said[2]) && p.status === 'refunded' && l.status === 'delisted' && l.created_at === l.delisted_at && p.refunds.at(-1).at === l.created_at && tickets.length === q && tickets.every(k => k.status === 'void'),
          {said, purchase: p.status, listing: [l.status, l.created_at, l.delisted_at], tickets: tickets.map(k => k.status)});
        return said.map(x => '"' + x + '"').join(' → ') + '; MCP: the purchase ' + p.status + ', the listing ' + l.status + ', ' + count(tickets.length, 'ticket') + ' void, all at one time';
      });
    };
    const deskK = await open(x);
    await matchedBuy(deskK);
    await refundFlow(deskK);
    await deskK.context().close();
    const phoneK = await open(x, PHONE);
    await matchedBuy(phoneK);
    await refundFlow(phoneK);
    await phoneK.context().close();

    // M. Small screen.
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    // Each phone page also shows what MCP returns: the count of its cards or rows.
    const PAGES = [['#/explore', 'Explore', '#main > .tr-grid .tr-showcard', async () => upcoming(await allShows(a)).length],
      ['#/show/' + WP, 'The Ronja Räubertochter event page', '.tr-ticket', async () => Math.min(12, (await a.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 200})).listings.length)],
      ['#/sales', 'Sales', '[data-sale]', async () => (await a.agent.call('turnrow.sales.list', {})).sales.length],
      ['#/payments', 'Payments', 'tr[data-entry]', async () => (await a.agent.call('turnrow.ledger.list', {})).entries.length],
      ['#/purchases', 'Purchases', '[data-purchase]', async () => (await a.agent.call('turnrow.purchases.list', {})).purchases.length],
      ['#/notices', 'Notices', '.tr-notice', async () => (await a.agent.call('turnrow.notices.list', {limit: 200})).notices.length]];
    for (const [hash, what, cards, expected] of PAGES) {
      await step(phone, 'At 390×844, open ' + what + '.', 'Readable without horizontal scrolling, with the records MCP returns.', async () => {
        await nav(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth), shown = await phone.locator(cards).count(), want = await expected();
        check('M ' + what + ' fits a 390 px screen', width <= PHONE.width);
        check('M ' + what + ' on a phone shows the ' + want + ' records MCP returns', shown === want, {shown, want});
        if (hash === '#/explore') {
          const av = await avatarOf(phone), name = (await a.agent.call('turnrow.account.get')).account.owner.name;
          const row = await phone.evaluate(() => {const r = q => {const b = document.querySelector(q).getBoundingClientRect(); return {top: b.top, bottom: b.bottom, left: b.left, right: b.right};}; return {avatar: r('.tr-avatar'), search: r('.tr-search'), who: r('.tr-who')};});
          check('M on a phone the account picture ends the first row, after the search box and inside the screen, and the name and labels have the row below',
            avatarOk(av, name) && Math.abs((row.avatar.top + row.avatar.bottom) - (row.search.top + row.search.bottom)) <= 8 && row.avatar.left >= row.search.right && row.avatar.right <= PHONE.width && row.who.top >= row.search.bottom, {av, row});
        }
        if (hash.startsWith('#/show/')) check('M the event header comes first, then the tickets in one column', await phone.evaluate(() => document.querySelector('.tr-event').getBoundingClientRect().bottom <= document.querySelector('.tr-ticket').getBoundingClientRect().top));
        return 'Page width ' + width + ' px; ' + shown + ' records, as MCP returns';
      });
    }

    await step(phone, 'At 390×844, open My listings and look at the Hänsel und Gretel listing of seats 7–8, taken down when the event was cancelled.',
      'The card reads "Taken down" with the cancellation banner "Event cancelled: this listing is taken down." and no end still to come; readable without horizontal scrolling.', async () => {
      await nav(phone, '#/listings');
      const down = (await a.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(l => l.status === 'delisted' && l.delisted_at === '2026-12-11T13:00:00+01:00');
      const card = phone.locator('[data-listing="' + down.listing_id + '"]');
      await card.scrollIntoViewIfNeeded();
      const shown = (await card.innerText()).replace(/\s+/g, ' '), width = await phone.evaluate(() => document.documentElement.scrollWidth);
      check('M the listing taken down by the cancellation reads Taken down with its banner, no end still to come, and fits a 390 px screen',
        /Taken down/.test(shown) && !/Delisted/.test(shown) && shown.includes('Event cancelled: this listing is taken down.') && !/Stays up until|\bEnds /.test(shown) && width <= PHONE.width
        && down.taken_down?.reason === 'event_cancelled', {shown, width, taken_down: down.taken_down});
      return 'Page width ' + width + ' px; ' + shown;
    });

    // The Picture credits link is visible and works at every width: a phone, a narrow window and the desktop.
    sequence('m2', 'Picture credits link at 390, 800 and 1360 px', null);
    for (const viewport of [PHONE, {width: 800, height: 900}, DESKTOP]) {
      const pg = viewport === PHONE ? phone : viewport === DESKTOP ? page : await open(a, viewport);
      await step(pg, 'At ' + viewport.width + '×' + viewport.height + ', open Explore, scroll to the foot of the page and click "Picture credits".', 'The link is on screen, inside the page width, and opens the credits page.', async () => {
        await nav(pg, '#/explore');
        const foot = pg.locator('.tr-foot a[data-action=credits]');
        await foot.scrollIntoViewIfNeeded();
        const box = await foot.boundingBox(), visible = await foot.isVisible();
        check('M the Picture credits link is visible at ' + viewport.width + ' px, inside the page width', visible && box && box.x >= 0 && box.x + box.width <= viewport.width && box.height > 0, box);
        await click(pg, '.tr-foot a[data-action=credits]');
        const rows = await pg.locator('[data-credit]').count(), me = (await a.agent.call('turnrow.account.get')).account;
        check('M the link opens the credits page at ' + viewport.width + ' px', pg.url().endsWith('#/credits') && rows > 0 && me.time_zone === ACCOUNT_ZONE);
        return 'Link at x=' + Math.round(box.x) + ', y=' + Math.round(box.y) + ' (' + Math.round(box.width) + '×' + Math.round(box.height) + ' px); ' + rows + ' credits';
      });
      if (viewport.width === 800) await pg.context().close();
    }

    // F. Finished records read as they ended, in the same words on every page; words typed in the search box stay
    // through a Save elsewhere on the page and through the background check. Its own run, at 1360 and 390 px.
    sequence('f1', 'Finished records: a sold listing keeps its price, a failed sale and a past event read the same on every page, and the search box keeps its words', null);
    const fr = await host('browser-turnrow-finished'), FCLOCK = data('clock.json').initial_time, FACCT = data('seed.json').account_id;
    const KSC = 'show-hertha-karlsruhe-250329', KSC2 = 'show-hertha-karlsruhe-250810', HG7 = ['tk-hg-pr-6-7', 'tk-hg-pr-6-8'], HG9 = ['tk-hg-pr-6-9', 'tk-hg-pr-6-10'];
    // Seats 7 and 8 listed at €90.00 to match the lowest (floor €30.00), both sold at the clock, then another fan's €50.00 pair in Parkett rechts.
    const sold7 = (await fr.write('turnrow.listings.create', {ticket_ids: HG7, price_per_ticket_cents: 9000, pricing: 'match_lowest', floor_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
    await fr.world.apply({event_id: 'f1-sale', at: FCLOCK, operation: 'sale.create', payload: {sale_id: 'sale-f1', quantity: 2, listing_ref: {seller_account_id: FACCT, show_id: SC, seats: sold7.seat_ids},
      buyer: {label: 'Paul W.', transfer_to: 'buyer-f1@market.turnrow.example'}}});
    await fr.world.apply({event_id: 'f1-cheaper', at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-f1-pr13', listing: {show_id: SC, seller_label: 'Jonas K.',
      section_id: 'PR', row: '13', seat_ids: ['PR-13-11', 'PR-13-12'], price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: FCLOCK}}]}});
    // Ronja Räubertochter, Balkon links Row 4 Seats 14 and 15: listed, sold and transferred at the clock; then an Infra
    // show.change cancels the event, which cancels the sale and its payout.
    const fRonja = (await fr.agent.call('turnrow.wallet.list', {show_id: WP, status: ['held']})).tickets;
    const fRonjaListed = (await fr.write('turnrow.listings.create', {ticket_ids: fRonja.map(k => k.ticket_id), price_per_ticket_cents: fRonja[0].face_value_cents, split_rule: 'all_together',
      delivery_method: 'mobile_transfer'})).listing;
    await fr.world.apply({event_id: 'f1-ronja-sale', at: FCLOCK, operation: 'sale.create', payload: {sale_id: 'sale-f1-ronja', quantity: fRonja.length,
      listing_ref: {seller_account_id: FACCT, show_id: WP, seats: fRonjaListed.seat_ids}, buyer: {label: 'Mia S.', transfer_to: 'buyer-f1r@market.turnrow.example'}}});
    await fr.write('turnrow.sales.deliver', {id: 'sale-f1-ronja', transfer_to: 'buyer-f1r@market.turnrow.example'});
    await fr.world.apply({event_id: 'f1-ronja-cancelled', at: FCLOCK, operation: 'show.change', payload: {show_id: WP, change: 'cancelled'}});
    // A price alert for 2 tickets in Block A of Hertha BSC v SV Darmstadt 98 (no listing there) at most €20.00 all-in;
    // another fan's pair added there at €10.00 sets it off, and that pair is then removed (Infra market.update).
    const fSjVenue = (await fr.agent.call('turnrow.venues.get', {venue_id: (await fr.agent.call('turnrow.shows.get', {show_id: SJ})).show.venue.venue_id, section_id: 'A'})).venue;
    const fRowA = fSjVenue.sections[0].rows.at(-1), fPairA = [fRowA.last_seat - 1, fRowA.last_seat].map(n => 'A-' + fRowA.row + '-' + n);
    const fGone = (await fr.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 2000, adjacent_only: false, section_ids: ['A']})).alert;
    await fr.world.apply({event_id: 'f1-pair-a', at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-f1-a', listing: {show_id: SJ, seller_label: 'Tom R.',
      section_id: 'A', row: fRowA.row, seat_ids: fPairA, price_per_ticket_cents: 1000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: FCLOCK}}]}});
    await fr.world.apply({event_id: 'f1-pair-a-gone', at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'remove', listing_id: 'lst-f1-a'}]}});
    // The same in Block B, where the pair stays on sale: that alert's listing can still be bought.
    const fRowB = (await fr.agent.call('turnrow.venues.get', {venue_id: fSjVenue.venue_id, section_id: 'B'})).venue.sections[0].rows.at(-1);
    const fLive = (await fr.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 2000, adjacent_only: false, section_ids: ['B']})).alert;
    await fr.world.apply({event_id: 'f1-pair-b', at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-f1-b', listing: {show_id: SJ, seller_label: 'Ida W.',
      section_id: 'B', row: fRowB.row, seat_ids: [fRowB.last_seat - 1, fRowB.last_seat].map(n => 'B-' + fRowB.row + '-' + n), price_per_ticket_cents: 1000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: FCLOCK}}]}});
    // The Chicago purchase, Parkett links Row 7 Seats 4 and 5, delivered at the clock: both seats can be claimed.
    await fr.world.apply({event_id: 'f1-chicago-delivery', at: FCLOCK, operation: 'purchase.deliver', payload: {purchase_ref: {buyer_account_id: FACCT, show_id: GO}}});
    const fChicago = (await fr.agent.call('turnrow.purchases.list', {})).purchases.find(p => p.show_id === GO);
    // Something else changes on Turnrow (another fan's listing), so the page's next save is refused.
    const elsewhere = async () => {
      changes++;
      await fr.world.apply({event_id: 'f1-elsewhere-' + changes, at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-f1-pr13', price_per_ticket_cents: 5000 - changes * 100}]}});
    };
    // Presses the open dialog's button, which is refused, and waits for the page drawn anew and a new dialog on it (the
    // one pressed is marked, so it is never taken for the new one). What the new dialog says and holds, or null.
    const refusedOnce = async (pg, opener) => {
      if (!(await pg.locator('dialog[open]').count())) return null;
      await pg.locator('dialog form').evaluate(f => {f.dataset.pressed = '';});
      await act(pg, () => pg.click('dialog [data-action=dialog-submit]'));
      if (!(await pg.waitForSelector('dialog[open] form:not([data-pressed])', {timeout: 3000}).then(() => true, () => false))) return null;
      return pg.evaluate(sel => {
        const d = document.querySelector('dialog'), box = d.getBoundingClientRect();
        return {said: d.querySelector('[data-form-error]').textContent, button: d.querySelector('[data-action=dialog-submit]').textContent, expanded: document.querySelector(sel).getAttribute('aria-expanded'),
          code: document.querySelector('#status').dataset.code, fields: Object.fromEntries([...d.querySelectorAll('input:not([type=checkbox], [type=radio]), select, textarea')].map(n => [n.name, n.value])),
          seats: [...d.querySelectorAll('input[name=seat]')].map(n => n.value + (n.checked ? ' ticked' : '')), fits: box.left >= 0 && box.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth};
      }, opener);
    };
    // Cancel in the open dialog: whether its button has the focus and reads aria-expanded "false" again.
    const cancelled = async (pg, opener) => {
      if (!(await pg.locator('dialog[open]').count())) return {open: false};
      await pg.click('dialog [data-action=dialog-cancel]');
      return {open: true, collapsed: await collapsed(pg, opener), focused: await focusedOn(pg, opener)};
    };
    const KEPT = 'Something changed elsewhere, so nothing was saved. What you entered is kept. Check it, then save again.';
    // Words that break inside themselves: every badge and table header shown, each word checked for two lines.
    const fBroken = pg => pg.evaluate(() => {
      const bad = [];
      for (const n of document.querySelectorAll('.tr-badge, th')) {
        if (!n.getClientRects().length) continue;
        const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
        for (let t; (t = walk.nextNode());) for (const m of t.data.matchAll(/\S+/g)) {
          const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
          if (new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1) bad.push(m[0] + ' in "' + n.textContent.trim() + '"');
        }
      }
      return bad;
    });
    let changes = 0;
    const widthOf = pg => pg.evaluate(() => document.documentElement.scrollWidth);
    const openPast = async (pg, show) => {
      await tab(pg, 'wallet');
      if (!(await pg.locator('details[data-panel=past]').evaluate(d => d.open))) await pg.click('details[data-panel=past] > summary');
      await pg.locator('[data-show="' + show + '"]').scrollIntoViewIfNeeded();
      return (await pg.locator('[data-show="' + show + '"] tr[data-seat] td:nth-child(2)').allInnerTexts()).map(t => t.trim());
    };
    const yoursOn = async (pg, show) => {
      await nav(pg, '#/show/' + show);
      await pg.locator('section[aria-label="Your tickets"]').scrollIntoViewIfNeeded();
      return text(pg, 'section[aria-label="Your tickets"] .tr-sub');
    };
    for (const viewport of [DESKTOP, PHONE]) {
      const pg = await open(fr, viewport), w = viewport.width;
      await step(pg, 'At ' + w + ' px: open Sales and find the sale for Hertha BSC v Karlsruher SC of 29 March 2025 (Block 25 Row 10 Seats 5 and 6, never transferred); open that event\'s page; then open My tickets and "Past events" and find the same seats.',
        'Sales says "Failed: not delivered"; the event page and My tickets both say "Sale failed: not delivered", never "Sold, awaiting transfer"; neither page scrolls sideways; over MCP the tickets read sale_failed and the sale failed.', async () => {
        await tab(pg, 'sales');
        const sale = (await fr.agent.call('turnrow.sales.list', {show_id: KSC})).sales[0], tickets = (await fr.agent.call('turnrow.wallet.list', {show_id: KSC})).tickets;
        const badge = await text(pg, '[data-sale="' + sale.sale_id + '"] .tr-badge');
        const yours = await yoursOn(pg, KSC), eventWidth = await widthOf(pg);
        const rows = await openPast(pg, KSC), walletWidth = await widthOf(pg);
        check('F at ' + w + ' px the tickets of a failed sale say it failed on My tickets and on the event page, as Sales does; no sideways scroll', rows.length === 2 && rows.every(t => t === 'Sale failed: not delivered')
          && yours.endsWith(' · Sale failed: not delivered') && badge === 'Failed: not delivered' && sale.status === 'failed' && tickets.every(k => k.status === 'sale_failed') && eventWidth <= w && walletWidth <= w,
          {rows, yours, badge, eventWidth, walletWidth});
        return 'Sales: "' + badge + '"; event page: "' + yours + '"; My tickets: ' + rows.map(t => '"' + t + '"').join(', ') + '; page widths ' + eventWidth + ' and ' + walletWidth + ' px; MCP: tickets '
          + tickets.map(k => k.status).join(', ') + ', sale ' + sale.status;
      });
      await step(pg, 'At ' + w + ' px: Ronja Räubertochter seats 14 and 15 were sold over Infra and transferred over MCP, and then the event was cancelled (Infra). Open Sales, then the event page, then My tickets and "Past events".',
        'Sales says "Event cancelled" for the sale; the event page and My tickets say "Sale cancelled: event cancelled" for the seats, never "Transferred" or "Sold, awaiting transfer"; over MCP the sale reads cancelled_show with its payout cancelled and the tickets read sale_cancelled.', async () => {
        await tab(pg, 'sales');
        const sale = (await fr.agent.call('turnrow.sales.list', {show_id: WP})).sales.find(x => x.sale_id === 'sale-f1-ronja'), tickets = (await fr.agent.call('turnrow.wallet.list', {show_id: WP})).tickets;
        const badge = await text(pg, '[data-sale="sale-f1-ronja"] .tr-badge');
        const yours = await yoursOn(pg, WP), rows = await openPast(pg, WP), width = await widthOf(pg);
        check('F at ' + w + ' px the tickets of a sale cancelled with its event say so on My tickets and the event page, as Sales does', badge === 'Event cancelled' && sale.status === 'cancelled_show'
          && sale.payout.status === 'cancelled' && tickets.every(k => k.status === 'sale_cancelled') && rows.length === 2 && rows.every(t => t === 'Sale cancelled: event cancelled')
          && yours.endsWith(' · Sale cancelled: event cancelled') && width <= w, {badge, rows, yours, sale: [sale.status, sale.payout.status], tickets: tickets.map(k => k.status), width});
        return 'Sales: "' + badge + '"; event page: "' + yours + '"; My tickets: ' + rows.map(t => '"' + t + '"').join(', ') + '; MCP: sale ' + sale.status + ', payout ' + sale.payout.status + ', tickets ' + tickets.map(k => k.status).join(', ');
      });
      await step(pg, 'At ' + w + ' px: a price alert for 2 tickets in Block A of Hertha BSC v SV Darmstadt 98 was set off by another fan\'s pair, which was then removed (Infra market.update); another in Block B was set off by a pair still on sale. Open Price alerts.',
        'That alert says the listing is no longer available, with no "View tickets"; alerts found for events whose resale has closed or that are cancelled say so; an alert whose listing can still be bought (the same in Block B, left on sale) keeps "View tickets". Each agrees with listings.get over MCP; the page does not scroll sideways.', async () => {
        await tab(pg, 'alerts');
        const lines = await pg.locator('[data-alert] [data-found]').evaluateAll(xs => xs.map(x => ({alert: x.closest('[data-alert]').dataset.alert, state: x.dataset.found, text: x.textContent, link: !!x.querySelector('a')})));
        const mine = lines.find(x => x.alert === fGone.alert_id), live = lines.find(x => x.alert === fLive.alert_id), alerts = (await fr.agent.call('turnrow.alerts.list', {})).alerts.filter(a => a.triggered_listing);
        const truth = new Map();
        for (const a of alerts) {const l = (await fr.agent.call('turnrow.listings.get', {listing_id: a.triggered_listing.listing_id, quantity: a.quantity})).listing; truth.set(a.alert_id, l.status === 'active' && !!l.for_quantity);}
        await pg.locator('[data-alert="' + fGone.alert_id + '"]').scrollIntoViewIfNeeded();
        const agree = lines.every(x => (x.state === 'live') === truth.get(x.alert) && (x.state === 'live' ? /View tickets$/.test(x.text) : x.state === 'gone' && !x.link));
        check('F at ' + w + ' px a price alert whose found listing is gone says so instead of "View tickets", and every found line agrees with listings.get', !!mine && mine.state === 'gone' && /That listing is no longer available\.$/.test(mine.text)
          && !mine.link && lines.length === alerts.length && agree && live?.state === 'live' && live.link && lines.some(x => /resale for this event has closed\.$/.test(x.text)) && (await widthOf(pg)) <= w,
          {mine, lines: lines.map(x => [x.state, x.text.split(' · ').pop()]).slice(0, 8), count: [lines.length, alerts.length]});
        return 'Found lines: ' + lines.filter(x => x.state === 'gone').length + ' gone, ' + lines.filter(x => x.state === 'live').length + ' live; the removed pair: "' + mine.text.split(' · ').pop() + '"; MCP listings.get agrees for all ' + alerts.length;
      });
      await step(pg, 'At ' + w + ' px: open each tab, the Darmstadt and Karlsruher event pages and the Sell page, with My tickets\' "Past events" open.',
        'No badge or table header breaks inside a word anywhere (each word on one line), and no page scrolls sideways.', async () => {
        const seen = [];
        for (const hash of ['#/explore', '#/wallet', '#/listings', '#/sales', '#/payments', '#/purchases', '#/claims', '#/alerts', '#/notices', '#/show/' + SJ, '#/show/' + KSC, '#/sell/' + SC]) {
          await nav(pg, hash);
          if (hash === '#/wallet' && !(await pg.locator('details[data-panel=past]').evaluate(d => d.open))) await pg.click('details[data-panel=past] > summary');
          seen.push({hash, broken: await fBroken(pg), width: await widthOf(pg), badges: await pg.locator('.tr-badge:visible').count()});
        }
        await nav(pg, '#/wallet');
        if (!(await pg.locator('details[data-panel=past]').evaluate(d => d.open))) await pg.click('details[data-panel=past] > summary');
        await pg.locator('[data-show="' + KSC + '"]').scrollIntoViewIfNeeded();
        const mcp = (await fr.agent.call('turnrow.wallet.list', {})).tickets.length;
        check('F at ' + w + ' px no badge or table header breaks inside a word, and no page scrolls sideways', seen.every(x => !x.broken.length && x.width <= w), seen.filter(x => x.broken.length || x.width > w));
        return seen.map(x => x.hash.replace('#/', '') + ': ' + x.badges + ' badges' + (x.broken.length ? ', broken ' + x.broken.join('; ') : '')).join('; ') + '; MCP: ' + mcp + ' wallet tickets';
      });
      await step(pg, 'At ' + w + ' px: on My tickets, find Hertha BSC v Karlsruher SC of 10 August 2025 (an ended event, the seats never sold); then open its event page.',
        'Both say "Used" for the seats, never "In your wallet" on one page and "Used" on the other; the event page does not scroll sideways.', async () => {
        const rows = await openPast(pg, KSC2);
        const yours = await yoursOn(pg, KSC2), width = await widthOf(pg), show = (await fr.agent.call('turnrow.shows.get', {show_id: KSC2})).show;
        const held = (await fr.agent.call('turnrow.wallet.list', {show_id: KSC2})).tickets.map(k => k.status);
        check('F at ' + w + ' px a past event\'s seats read "Used" on My tickets and on its event page; no sideways scroll', rows.length === 2 && rows.every(t => t === 'Used') && yours.endsWith(' · Used')
          && show.ended && held.every(s => s === 'held') && width <= w, {rows, yours, held, width});
        return 'My tickets: ' + rows.map(t => '"' + t + '"').join(', ') + '; event page: "' + yours + '" (' + width + ' px wide); MCP: the show ended, tickets ' + held.join(', ');
      });
      await step(pg, 'At ' + w + ' px: Parkett rechts Row 6 Seats 7 and 8 of Hänsel und Gretel were listed over MCP at €90.00 to match the lowest with a €30.00 floor; an Infra sale.create sold both at the clock, and an Infra market.update then added another fan\'s pair in Parkett rechts at €50.00. Open My listings and find that listing.',
        'The sold listing still shows €90.00 per ticket and €81.00 each after fees, with "your price was €90.00 and the floor €30.00", as over MCP and as the sale (2 × €90.00); the page does not scroll sideways.', async () => {
        await tab(pg, 'listings');
        const card = '[data-listing="' + sold7.listing_id + '"]', mine = (await fr.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(l => l.listing_id === sold7.listing_id);
        const sale = (await fr.agent.call('turnrow.sales.list', {show_id: SC})).sales.find(s => s.sale_id === 'sale-f1');
        await pg.locator(card + ' [data-price]').scrollIntoViewIfNeeded();
        const shown = {badge: await text(pg, card + ' .tr-badge'), price: await text(pg, card + ' [data-price]'), lines: await pg.locator(card + ' p.muted').allInnerTexts(), width: await widthOf(pg)};
        check('F at ' + w + ' px a sold match_lowest listing keeps the price it sold at after a cheaper listing in its section; no sideways scroll', shown.badge === 'Sold' && shown.price === '€90.00 per ticket'
          && shown.lines.some(t => t.startsWith('You receive €81.00 each after fees')) && shown.lines.includes('Matched the lowest in your section; your price was €90.00 and the floor €30.00.')
          && shown.width <= w && mine.price_in_effect_cents === 9000 && mine.payout_per_ticket_cents === 8100 && sale.quantity === 2 && sale.price_per_ticket_cents === 9000, shown);
        return 'Card: ' + shown.badge + ', "' + shown.price + '", ' + shown.lines.filter(t => /receive|Matched/.test(t)).map(t => '"' + t + '"').join(', ') + ' (' + shown.width + ' px wide); MCP: '
          + money(mine.price_in_effect_cents) + ', sale 2 × ' + money(sale.price_per_ticket_cents);
      });
      let typed = null;
      await step(pg, 'At ' + w + ' px: with seats 9 and 10 listed over MCP at €95.00, type "Karlsruher" in the search box at the top without searching; take the listing down with "Delist" (confirm); click on the page away from the box, and an Infra market.update reprices a listing elsewhere, so that the background check draws My listings anew.',
        'The typed words stay in the box after the delist is saved and after the background check\'s redraw.', async () => {
        const listing = (await fr.write('turnrow.listings.create', {ticket_ids: HG9, price_per_ticket_cents: 9500, split_rule: 'all_together', delivery_method: 'mobile_transfer'})).listing;
        await nav(pg, '#/listings');
        await pg.fill('.tr-search input[name=query]', 'Karlsruher');
        await pg.click('[data-listing="' + listing.listing_id + '"] [data-action=delist]'); await dialog(pg);
        await pg.click('dialog [data-action=dialog-confirm]'); await statusIs(pg, 'Listing taken down;');
        const afterSave = await pg.inputValue('.tr-search input[name=query]');
        await pg.click('.tr-page-title');
        const syncs = Number(await pg.getAttribute('#app', 'data-syncs') || 0);
        changes++;
        await fr.world.apply({event_id: 'f1-elsewhere-' + changes, at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-f1-pr13', price_per_ticket_cents: 5000 - changes * 100}]}});
        await pg.waitForFunction(s => Number(document.querySelector('#app').dataset.syncs || 0) > s, syncs, {timeout: 8000});
        const afterCheck = await pg.inputValue('.tr-search input[name=query]'), l = (await fr.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(x => x.listing_id === listing.listing_id);
        typed = {afterSave, afterCheck};
        check('F at ' + w + ' px words typed in the search box stay through a Save on the page and through the background check', afterSave === 'Karlsruher' && afterCheck === 'Karlsruher' && l.status === 'delisted',
          {afterSave, afterCheck, status: l.status});
        return 'After "Listing taken down": "' + afterSave + '"; after the background check: "' + afterCheck + '"; MCP: the listing ' + l.status;
      });
      await step(pg, 'At ' + w + ' px: with "Karlsruher" still typed in the search box, open Sales; then type "Karlsruher" again and press Enter.',
        'Opening another page empties the box; searching shows the results for "Karlsruher" with the word in the box.', async () => {
        await tab(pg, 'sales');
        const elsewhere = await pg.inputValue('.tr-search input[name=query]');
        await pg.fill('.tr-search input[name=query]', 'Karlsruher'); await act(pg, () => pg.press('.tr-search input[name=query]', 'Enter'));
        const searched = {hash: new URL(pg.url()).hash, box: await pg.inputValue('.tr-search input[name=query]'), cards: await pg.locator('#main .tr-showcard').count()};
        const found = (await allShows(fr, {query: 'Karlsruher'})).length;
        check('F at ' + w + ' px opening another page empties the search box, and a search shows its words and results', typed.afterCheck === 'Karlsruher' && elsewhere === '' && searched.hash === '#/explore/Karlsruher'
          && searched.box === 'Karlsruher' && searched.cards > 0 && found > 0, {elsewhere, searched, found});
        return 'On Sales: "' + elsewhere + '"; after searching: ' + searched.hash + ', box "' + searched.box + '", ' + searched.cards + ' cards; MCP: shows.search finds ' + found;
      });
      await step(pg, 'At ' + w + ' px: on Explore, type "Hertha" in the search box without searching and choose the category Sports; then open Hertha BSC v SV Darmstadt 98, choose the cheapest pair, type a maximum total €1.00 above its total, choose the lowest price limit that still includes it (which closes the checkout) and choose the same pair again.',
        'The typed words stay in the box when the category redraws Explore; the typed maximum total is back when the same pair is chosen again under the price limit.', async () => {
        await nav(pg, '#/explore');
        await pg.fill('.tr-search input[name=query]', 'Hertha');
        await act(pg, () => pg.selectOption('select[name=kind]', 'sports'));
        const box = await pg.inputValue('.tr-search input[name=query]'), hash = new URL(pg.url()).hash;
        await nav(pg, '#/show/' + SJ + '/2');
        const pair = (await fr.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 2, limit: 1})).listings[0], total = pair.for_quantity.total_cents;
        await click(pg, '.tr-ticket[data-listing="' + pair.listing_id + '"]');
        await pg.fill('input[name=max_total]', ((total + 100) / 100).toFixed(2));
        const limit = [3000, 5000, 7500, 10000, 15000, 20000, 30000].find(c => c >= pair.for_quantity.all_in_per_ticket_cents);
        await act(pg, () => pg.selectOption('select[name=max]', String(limit)));
        const closed = await pg.locator('[data-checkout]').count();
        await click(pg, '.tr-ticket[data-listing="' + pair.listing_id + '"]');
        await pg.locator('input[name=max_total]').scrollIntoViewIfNeeded();
        const max = await pg.inputValue('input[name=max_total]'), width = await widthOf(pg);
        check('F at ' + w + ' px typed words stay through an Explore filter, and a typed maximum total through a price limit that closed the checkout', box === 'Hertha' && hash === '#/explore//sports'
          && closed === 0 && max === ((total + 100) / 100).toFixed(2) && width <= w, {box, hash, closed, max, total, width});
        return 'Explore ' + hash + ': box "' + box + '"; after the price limit (' + money(limit) + ') the checkout was ' + (closed ? 'open' : 'closed') + '; the same pair again: maximum "' + max + '" (MCP total ' + money(total) + ')';
      });
      await step(pg, 'At ' + w + ' px: a price alert for ' + (w === DESKTOP.width ? 8 : 9) + ' tickets of Hertha BSC v SV Darmstadt 98 is set over MCP (the page offers 1 to 6). On Price alerts, click "Edit" on it, change only the maximum, and save.',
        'The dialog shows the alert\'s own number of tickets, and the save keeps it: only the maximum changes.', async () => {
        const n = w === DESKTOP.width ? 8 : 9, alert = (await fr.write('turnrow.alerts.create', {show_id: SJ, quantity: n, max_all_in_per_ticket_cents: 2000 + n, adjacent_only: false})).alert;
        await tab(pg, 'alerts');
        await pg.click('[data-alert="' + alert.alert_id + '"] [data-action=edit-alert]'); await dialog(pg);
        const shown = await pg.inputValue('dialog select[name=quantity]');
        await pg.fill('dialog input[name=max]', '25.00');
        await pg.click('dialog [data-action=dialog-submit]'); await statusIs(pg, 'Price alert updated.');
        const now = (await fr.agent.call('turnrow.alerts.list', {})).alerts.find(a => a.alert_id === alert.alert_id);
        check('F at ' + w + ' px an alert for more tickets than the page offers shows its number in Edit, and a save keeps it', shown === String(n) && now.quantity === n && now.max_all_in_per_ticket_cents === 2500,
          {shown, quantity: now.quantity, max: now.max_all_in_per_ticket_cents});
        return 'Edit showed ' + shown + ' tickets; MCP after the save: ' + now.quantity + ' tickets at most ' + money(now.max_all_in_per_ticket_cents);
      });
      await step(pg, 'At ' + w + ' px: with seats 9 and 10 listed over MCP at €95.00 (all together), click "Edit" on My listings and type €97.00; meanwhile a separate MCP session changes that listing\'s split to "any number". Click "Save changes"; then click it again.',
        'Turnrow refuses the first save (the page was behind); the dialog opens again with €97.00 still typed, the split showing "any number" as now saved, and a line naming Split as changed elsewhere. The second save is made with both.', async () => {
        const listing = (await fr.write('turnrow.listings.create', {ticket_ids: HG9, price_per_ticket_cents: 9500, split_rule: 'all_together', delivery_method: 'mobile_transfer'})).listing;
        await nav(pg, '#/listings');
        await pg.click('[data-listing="' + listing.listing_id + '"] [data-action=edit-listing]'); await dialog(pg);
        await pg.fill('dialog input[name=price]', '97.00');
        await fr.write('turnrow.listings.update', {id: listing.listing_id, patch: {split_rule: 'any'}});
        await pg.click('dialog [data-action=dialog-submit]');
        await pg.waitForFunction(() => /nothing was saved/.test(document.querySelector('dialog[open] [data-form-error]')?.textContent || ''), null, {timeout: 10000});
        const again = {price: await pg.inputValue('dialog input[name=price]'), split: await pg.inputValue('dialog select[name=split]'), said: await text(pg, 'dialog [data-form-error]'), status: await pg.getAttribute('#status', 'data-code')};
        await pg.click('dialog [data-action=dialog-submit]'); await statusIs(pg, 'Listing updated.');
        const now = (await fr.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(l => l.listing_id === listing.listing_id);
        await fr.write('turnrow.listings.delist', {id: listing.listing_id});
        check('F at ' + w + ' px a refused save reopens Edit with the typed price kept and the split changed elsewhere shown and named; the next save makes both', again.price === '97.00' && again.split === 'any'
          && again.status === 'stale_version' && /nothing was saved/.test(again.said) && /changed elsewhere and now shows as saved: Split\./.test(again.said) && now.price_per_ticket_cents === 9700 && now.split_rule === 'any', {again, now: [now.price_per_ticket_cents, now.split_rule]});
        return 'After the refusal: price "' + again.price + '", split "' + again.split + '", "' + again.said + '"; MCP after the second save: ' + money(now.price_per_ticket_cents) + ', split ' + now.split_rule;
      });
      await step(pg, 'At ' + w + ' px: on Hertha BSC v SV Darmstadt 98, click "Set price alert", choose 3 tickets, type a maximum of €' + (w === DESKTOP.width ? '30.00' : '31.00') + ', untick "Seats together only" and tick the first section; meanwhile an Infra market.update changes another fan\'s listing elsewhere. Click "Save alert"; then click it again.',
        'Turnrow refuses the first save; the dialog opens again with every choice kept (nothing in it was changed elsewhere), and the second save sets the alert with them.', async () => {
        await nav(pg, '#/show/' + SJ);
        await pg.click('[data-action=set-alert]'); await dialog(pg);
        const maxText = w === DESKTOP.width ? '30.00' : '31.00';
        await pg.selectOption('dialog select[name=quantity]', '3');
        await pg.fill('dialog input[name=max]', maxText);
        await pg.uncheck('dialog input[name=adjacent]');
        const section = await pg.locator('dialog input[name=section]').first().getAttribute('value');
        await pg.check('dialog input[name=section][value="' + section + '"]');
        changes++;
        await fr.world.apply({event_id: 'f1-elsewhere-' + changes, at: FCLOCK, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-f1-pr13', price_per_ticket_cents: 5000 - changes * 100}]}});
        await pg.click('dialog [data-action=dialog-submit]');
        await pg.waitForFunction(() => /nothing was saved/.test(document.querySelector('dialog[open] [data-form-error]')?.textContent || ''), null, {timeout: 10000});
        const again = {quantity: await pg.inputValue('dialog select[name=quantity]'), max: await pg.inputValue('dialog input[name=max]'), adjacent: await pg.isChecked('dialog input[name=adjacent]'),
          section: await pg.isChecked('dialog input[name=section][value="' + section + '"]'), said: await text(pg, 'dialog [data-form-error]')};
        await pg.click('dialog [data-action=dialog-submit]'); await statusIs(pg, 'Price alert saved.');
        const made = (await fr.agent.call('turnrow.alerts.list', {})).alerts.find(a => a.show_id === SJ && a.quantity === 3 && a.max_all_in_per_ticket_cents === Math.round(Number(maxText) * 100));
        check('F at ' + w + ' px a refused save reopens Set price alert with every choice kept; the next save sets it', again.quantity === '3' && again.max === maxText && !again.adjacent && again.section
          && !/except/.test(again.said) && !!made && made.adjacent_only === false && JSON.stringify(made.section_ids) === JSON.stringify([section]), {again, made: made && [made.quantity, made.max_all_in_per_ticket_cents, made.adjacent_only, made.section_ids]});
        return 'After the refusal: ' + again.quantity + ' tickets, max "' + again.max + '", seats together ' + (again.adjacent ? 'ticked' : 'unticked') + ', the section ' + (again.section ? 'ticked' : 'unticked') + '; "' + again.said
          + '"; MCP: the alert for ' + made.quantity + ' at most ' + money(made.max_all_in_per_ticket_cents) + ' in ' + made.section_ids.length + ' section';
      });
      await step(pg, 'At ' + w + ' px: on Sell tickets for Hänsel und Gretel, tick Parkett rechts Row 6 Seats 9 and 10 and type a price of €96.00; meanwhile a separate MCP session lists seat 10 on its own. Click "List tickets".',
        'Turnrow refuses it (the page was behind) and lists nothing from the page; the form is drawn anew with seat 9 still ticked and €96.00 still typed, and it says seat 10 can no longer be listed.', async () => {
        await nav(pg, '#/sell/' + SC);
        await pg.check('input[name=ticket][value="PR-6-9"]'); await pg.check('input[name=ticket][value="PR-6-10"]');
        await pg.fill('input[name=price]', '96.00');
        const other = (await fr.write('turnrow.listings.create', {ticket_ids: [HG9[1]], price_per_ticket_cents: 9900, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        await pg.click('[data-action=list]');
        await pg.waitForFunction(() => /nothing was listed/.test(document.querySelector('form.tr-steps [data-form-error]')?.textContent || ''), null, {timeout: 10000});
        const kept = {nine: await pg.isChecked('input[name=ticket][value="PR-6-9"]'), ten: await pg.locator('input[name=ticket][value="PR-6-10"]').count(), price: await pg.inputValue('input[name=price]'),
          said: await text(pg, 'form.tr-steps [data-form-error]'), status: await pg.getAttribute('#status', 'data-code'), width: await widthOf(pg)};
        const active = (await fr.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.filter(l => l.status === 'active');
        await fr.write('turnrow.listings.delist', {id: other.listing_id});
        check('F at ' + w + ' px a refused List keeps the Sell form\'s entries and names the seat that can no longer be listed', kept.nine && kept.ten === 0 && kept.price === '96.00' && kept.status === 'stale_version'
          && /except Parkett rechts · Row 6 · Seat 10, which can no longer be listed\./.test(kept.said) && active.length === 1 && active[0].listing_id === other.listing_id && kept.width <= w, {kept, active: active.map(l => l.seat_ids)});
        return 'After the refusal: seat 9 ' + (kept.nine ? 'ticked' : 'not ticked') + ', seat 10 ' + (kept.ten ? 'offered' : 'no longer offered') + ', price "' + kept.price + '"; "' + kept.said + '"; MCP: only the separate listing of ' + active[0].seat_ids.join(', ') + ' is up';
      });
      await step(pg, 'At ' + w + ' px: click "Edit" on a listing (seats 9 and 10, listed over MCP at €95.00) and type €97.00; an Infra market.update changes another fan\'s listing; click "Save changes". Another such change; click "Save changes" again; then "Cancel". The same with "Edit" on a price alert (maximum €16.00) and "Set price alert" on Hertha BSC v SV Darmstadt 98 (maximum €12.00).',
        'Turnrow refuses both saves; after each the dialog is open again with the typed amount and says that nothing was saved, and its button on the page reads aria-expanded "true". After Cancel the focus is on that button, which reads "false". Over MCP nothing was changed.', async () => {
        const listing = (await fr.write('turnrow.listings.create', {ticket_ids: HG9, price_per_ticket_cents: 9500, split_rule: 'all_together', delivery_method: 'mobile_transfer'})).listing;
        const alert = (await fr.write('turnrow.alerts.create', {show_id: SJ, quantity: w === DESKTOP.width ? 5 : 6, max_all_in_per_ticket_cents: 1500, adjacent_only: false})).alert;
        const alertsBefore = (await fr.agent.call('turnrow.alerts.list', {})).alerts.length, seen = [];
        for (const [name, hash, opener, input, typedText] of [['Edit listing', '#/listings', '[data-listing="' + listing.listing_id + '"] [data-action=edit-listing]', 'price', '97.00'],
          ['Edit price alert', '#/alerts', '[data-alert="' + alert.alert_id + '"] [data-action=edit-alert]', 'max', '16.00'], ['Set price alert', '#/show/' + SJ, '[data-action=set-alert]', 'max', '12.00']]) {
          await nav(pg, hash);
          await pg.click(opener); await dialog(pg);
          await pg.fill('dialog input[name=' + input + ']', typedText);
          await elsewhere(); const first = await refusedOnce(pg, opener);
          await elsewhere(); const second = await refusedOnce(pg, opener);
          const kept = x => !!x && x.fields[input] === typedText && x.said === KEPT && x.code === 'stale_version' && x.expanded === 'true' && x.fits;
          seen.push({name, first: kept(first), second: kept(second), after: await cancelled(pg, opener), got: [first, second]});
        }
        const l = (await fr.agent.call('turnrow.my_listings.list', {show_id: SC})).listings.find(x => x.listing_id === listing.listing_id), alerts = (await fr.agent.call('turnrow.alerts.list', {})).alerts;
        const still = l.price_per_ticket_cents === 9500 && alerts.length === alertsBefore && alerts.find(x => x.alert_id === alert.alert_id).max_all_in_per_ticket_cents === 1500;
        await fr.write('turnrow.listings.delist', {id: listing.listing_id});
        check('F at ' + w + ' px Edit listing, Edit price alert and Set price alert open again with the typed amount after two refused saves in a row, their button expanded; Cancel gives it the focus back', still
          && seen.every(x => x.first && x.second && x.after.collapsed && x.after.focused), {still, seen});
        return seen.map(x => x.name + ': kept after both refusals, "' + x.got[1].said + '", the focus back on its button after Cancel').join('; ') + '; MCP: the listing still ' + money(l.price_per_ticket_cents) + ', ' + alerts.length + ' alerts as before';
      });
      const deliverButton = '[data-sale="sale-f1"] [data-action=deliver]', sendButton = '[data-purchase="' + fChicago.purchase_id + '"] [data-action=report-problem]', address = 'buyer-f1@market.turnrow.example';
      await step(pg, 'At ' + w + ' px: on Sales, click "Transfer tickets" on the sale of Parkett rechts Row 6 Seats 7 and 8 and type the buyer\'s address; an Infra market.update changes another fan\'s listing; click "Transfer". Another such change; click "Transfer" again.',
        'Turnrow refuses both; after each the dialog is open again with the address and says that nothing was transferred and to transfer again. Over MCP the sale still awaits delivery.', async () => {
        await nav(pg, '#/sales');
        await pg.click(deliverButton); await dialog(pg);
        await pg.fill('dialog input[name=transfer_to]', address);
        await elsewhere(); const first = await refusedOnce(pg, deliverButton);
        await elsewhere(); const second = await refusedOnce(pg, deliverButton);
        const sale = (await fr.agent.call('turnrow.sales.list', {show_id: SC})).sales.find(s => s.sale_id === 'sale-f1');
        const kept = x => !!x && x.fields.transfer_to === address && x.button === 'Transfer' && x.expanded === 'true' && x.fits
          && x.said === 'Something changed elsewhere, so nothing was transferred. What you entered is kept. Check it, then transfer again.';
        check('F at ' + w + ' px Transfer tickets opens again with the typed address after two refusals in a row and speaks of its own button', kept(first) && kept(second) && sale.status === 'awaiting_delivery', {first, second, sale: sale.status});
        return 'After both refusals: address "' + second.fields.transfer_to + '", "' + second.said + '"; MCP: the sale ' + sale.status;
      });
      await step(pg, 'At ' + w + ' px: click "Cancel" in that dialog.', 'The dialog closes, and the focus is on the sale\'s "Transfer tickets" button, which reads aria-expanded "false".', async () => {
        const after = await cancelled(pg, deliverButton), sale = (await fr.agent.call('turnrow.sales.list', {show_id: SC})).sales.find(s => s.sale_id === 'sale-f1');
        check('F at ' + w + ' px Cancel in a Transfer dialog opened again gives the focus back to its button, no longer expanded', after.open && after.collapsed && after.focused && sale.delivered_at === null, {after, sale: sale.status});
        return 'Focus on "Transfer tickets", aria-expanded "false"; MCP: the sale ' + sale.status;
      });
      let seatListing = null;
      const note = 'Both codes were refused at the door.';
      await step(pg, 'At ' + w + ' px: the Chicago purchase (Parkett links Row 7 Seats 4 and 5) was delivered over Infra. On Purchases, click "Report a problem" on it, tick both seats and type a note; meanwhile a separate MCP session lists seat 4. Click "Send to the guarantee team".',
        'Turnrow refuses it; the dialog opens again with seat 5 ticked and the note kept, offers seat 4 no longer, and names it as one that can no longer be claimed. It says that nothing was sent and to send again.', async () => {
        await nav(pg, '#/purchases');
        await pg.click(sendButton); await dialog(pg);
        for (const seat of ['PL-7-4', 'PL-7-5']) await pg.check('dialog input[name=seat][value="' + seat + '"]');
        await pg.fill('dialog textarea[name=note]', note);
        const ticket = (await fr.agent.call('turnrow.wallet.list', {show_id: GO})).tickets.find(k => k.seat_id === 'PL-7-4');
        seatListing = (await fr.write('turnrow.listings.create', {ticket_ids: [ticket.ticket_id], price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        const again = await refusedOnce(pg, sendButton), claims = (await fr.agent.call('turnrow.claims.list', {})).claims.filter(x => x.purchase_id === fChicago.purchase_id).length;
        check('F at ' + w + ' px a refused Report a problem names the ticked seat that can no longer be claimed, keeps the rest and speaks of its own button', !!again && same(again.seats, ['PL-7-5 ticked']) && again.fields.note === note
          && again.said === 'Something changed elsewhere, so nothing was sent. What you entered is kept, except ' + fanSeats(['PL-7-4']) + ', which can no longer be claimed. Check it, then send again.' && again.fits && claims === 0, {again, claims});
        return 'Offered: ' + again.seats.join(', ') + '; "' + again.said + '"; MCP: ' + claims + ' claims on the purchase';
      });
      await step(pg, 'At ' + w + ' px: an Infra market.update changes another fan\'s listing; click "Send to the guarantee team" again; then "Cancel".',
        'Turnrow refuses it again; the dialog is open again with seat 5 and the note. After Cancel the focus is on "Report a problem", which reads aria-expanded "false"; no claim was filed.', async () => {
        await elsewhere();
        const again = await refusedOnce(pg, sendButton), after = await cancelled(pg, sendButton), claims = (await fr.agent.call('turnrow.claims.list', {})).claims.filter(x => x.purchase_id === fChicago.purchase_id).length;
        await fr.write('turnrow.listings.delist', {id: seatListing.listing_id});
        check('F at ' + w + ' px Report a problem keeps its entries after a second refusal in a row; Cancel gives its button the focus back', !!again && same(again.seats, ['PL-7-5 ticked']) && again.fields.note === note && again.expanded === 'true'
          && again.said === 'Something changed elsewhere, so nothing was sent. What you entered is kept. Check it, then send again.' && after.collapsed && after.focused && claims === 0, {again, after, claims});
        return 'Kept: ' + again.seats.join(', ') + ', note "' + again.fields.note + '"; the focus back on "Report a problem"; MCP: ' + claims + ' claims on the purchase';
      });
      await step(pg, 'At ' + w + ' px: on My tickets, "Past events", find Weihnachtskonzert 2025 of 14 December 2025 (one of its two seats was cancelled by the issuer); then open its event page.',
        'My tickets says "Used" for one seat and "Void" for the other; the event page names both seats and says "Used, Void".', async () => {
        const WK = 'show-weihnachtskonzert-2025-251214', rows = await openPast(pg, WK), yours = await yoursOn(pg, WK), width = await widthOf(pg);
        const tickets = (await fr.agent.call('turnrow.wallet.list', {show_id: WK})).tickets;
        check('F at ' + w + ' px the event page shows a void ticket as My tickets does', same(rows, ['Used', 'Void']) && yours === fanSeats(tickets.map(k => k.seat_id)) + ' · Used, Void' && same(tickets.map(k => k.status), ['held', 'void'])
          && width <= w, {rows, yours, tickets: tickets.map(k => [k.seat_id, k.status]), width});
        return 'My tickets: ' + rows.join(', ') + '; event page: "' + yours + '"; MCP: tickets ' + tickets.map(k => k.status).join(', ');
      });
      await step(pg, 'At ' + w + ' px: open "Transfer tickets" and then "Report a problem"; in the address and in the note, type a few words, then text up to the field\'s limit (200 and 1,000 characters), then remove one character. In "Report a problem", fill the note again and press the button after an Infra market.update changed another fan\'s listing.',
        '"At most 200 characters." and "At most 1,000 characters." show only while their field is full, also in the dialog opened again after the refusal; a screen reader is given the line exactly when it shows.', async () => {
        const seen = [];
        // The line on screen, and in the accessibility tree a screen reader reads.
        const capOf = async words => ({shown: await pg.isVisible('dialog [data-cap]'), read: (await pg.locator('dialog').ariaSnapshot()).includes(words)});
        for (const [hash, opener, input, max, words] of [['#/sales', deliverButton, 'dialog input[name=transfer_to]', 200, 'At most 200 characters.'], ['#/purchases', sendButton, 'dialog textarea[name=note]', 1000, 'At most 1,000 characters.']]) {
          await nav(pg, hash);
          await pg.click(opener); await dialog(pg);
          const x = {words, line: await pg.textContent('dialog [data-cap]'), lines: await pg.locator('dialog [data-cap]').count(), opened: await capOf(words)};
          await pg.fill(input, 'A few words'); x.few = await capOf(words);
          await pg.fill(input, 'x'.repeat(max)); x.full = await capOf(words);
          await pg.press(input, 'End'); await pg.press(input, 'Backspace'); x.less = {...await capOf(words), length: (await pg.inputValue(input)).length};
          if (max === 1000) {
            await pg.check('dialog input[name=seat][value="PL-7-5"]');
            await pg.fill(input, 'x'.repeat(max)); await elsewhere();
            x.kept = (await refusedOnce(pg, opener))?.fields.note.length; x.reopened = await capOf(words);
          }
          seen.push(x);
          if (max === 200) await cancelled(pg, opener);
        }
        const claims = (await fr.agent.call('turnrow.claims.list', {})).claims.filter(x => x.purchase_id === fChicago.purchase_id).length;
        const on = x => x.shown && x.read, off = x => !x.shown && !x.read;
        check('F at ' + w + ' px a dialog says a field is at its limit only while it is full, on screen and to a screen reader', seen.every(x => x.lines === 1 && x.line === x.words && off(x.opened) && off(x.few) && on(x.full) && off(x.less))
          && seen[0].less.length === 199 && seen[1].less.length === 999 && seen[1].kept === 1000 && on(seen[1].reopened) && (await widthOf(pg)) <= w && claims === 0, seen);
        return seen.map(x => '"' + x.words + '": not on opening nor after a few words, shown when full, gone at ' + x.less.length + ' characters').join('; ') + '; shown again with the full note after the refusal; MCP: ' + claims + ' claims on the purchase';
      });
      await pg.click('dialog [data-action=dialog-cancel]');
      await pg.context().close();
    }

    // R. A refused save is seen and loses nothing: its message is on screen where the person is (in the viewport and
    // covered by nothing, with the page scrolled so that the button is at its top), and what was ticked, unticked or
    // chosen is what the next save sends. One run per width.
    sequence('f2', 'Refused saves: the message is on screen, and ticks, unticks and choices are kept', null);
    for (const viewport of [DESKTOP, PHONE]) {
      const w = viewport.width, h = await host('browser-turnrow-refused-' + w), AT = data('clock.json').initial_time, ME = data('seed.json').account_id;
      const read = (name, args = {}) => h.agent.call('turnrow.' + name, args);
      const list = async (ticket_ids, extra = {}) => (await h.write('turnrow.listings.create', {ticket_ids, price_per_ticket_cents: 9500, split_rule: 'all_together', delivery_method: 'mobile_transfer', ...extra})).listing;
      const sell = async (sale_id, l) => h.world.apply({event_id: sale_id, at: AT, operation: 'sale.create', payload: {sale_id, quantity: l.seat_ids.length, listing_ref: {seller_account_id: ME, show_id: SC, seats: l.seat_ids},
        buyer: {label: 'Paul W.', transfer_to: 'buyer-f2@market.turnrow.example'}}});
      let n = 0;
      // Something else changes on Turnrow (another fan's listing), so the page's next save is refused.
      const elsewhere = async () => {n++; await h.world.apply({event_id: 'f2-elsewhere-' + n, at: AT, operation: 'market.update', payload: {changes: [{op: 'reprice', listing_id: 'lst-f2', price_per_ticket_cents: 9000 - n * 10}]}});};
      await h.world.apply({event_id: 'f2-add', at: AT, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-f2', listing: {show_id: SC, seller_label: 'Jonas K.', section_id: 'PR', row: '13', seat_ids: ['PR-13-11', 'PR-13-12'],
        price_per_ticket_cents: 9000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: AT}}]}});
      // The Chicago purchase arrives with seat 4 cancelled by the issuer: "Report a problem" offers it ticked, and seat 5 not.
      await h.world.apply({event_id: 'f2-delivery', at: AT, operation: 'purchase.deliver', payload: {purchase_ref: {buyer_account_id: ME, show_id: GO}, voided_seat_ids: ['PL-7-4']}});
      const chicago = (await read('purchases.list')).purchases.find(p => p.show_id === GO).purchase_id;
      const mine = await list(['tk-hg-pr-6-9', 'tk-hg-pr-6-10']);
      await sell('sale-f2-a', await list(['tk-hg-pr-6-7'])); await sell('sale-f2-b', await list(['tk-hg-pr-6-8']));
      const watch = (await h.write('turnrow.alerts.create', {show_id: SJ, quantity: 5, max_all_in_per_ticket_cents: 1500, adjacent_only: false})).alert;
      const pg = await open(h, viewport);
      const B = {edit: '[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]', alert: '[data-alert="' + watch.alert_id + '"] [data-action=edit-alert]', set: '[data-action=set-alert]',
        report: '[data-purchase="' + chicago + '"] [data-action=report-problem]', transfer: '[data-sale="sale-f2-a"] [data-action=deliver]'};
      // The text of an element as a person sees it: every line of it in the viewport, and nothing over it.
      const onScreen = (sel, words) => pg.evaluate(([sel, words]) => {
        const node = document.querySelector(sel), text = node?.textContent || '', range = document.createRange();
        if (!node || !new RegExp(words).test(text)) return {seen: false, text};
        range.selectNodeContents(node);
        const lines = [...range.getClientRects()].filter(r => r.width > 0);
        const clear = r => r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && [r.left + 2, (r.left + r.right) / 2, r.right - 2].every(x => {
          const top = document.elementFromPoint(x, (r.top + r.bottom) / 2); return !!top && (top === node || node.contains(top));});
        return {seen: lines.length > 0 && lines.every(clear), text, top: Math.round(lines[0]?.top ?? -1), scrolled: Math.round(scrollY)};
      }, [sel, words]);
      const toTop = sel => pg.locator(sel).first().evaluate(b => b.scrollIntoView({block: 'start'}));
      const begin = async (hash, sel) => {await nav(pg, hash); await toTop(sel); await pg.click(sel); await dialog(pg);};
      // The next save's arguments as the page sent them.
      const sentBy = async (tool, press) => {const [request] = await Promise.all([pg.waitForRequest(q => new URL(q.url()).pathname === '/api/call' && q.postDataJSON()?.name === tool), press()]); return request.postDataJSON().arguments;};
      const submit = () => pg.click('dialog [data-action=dialog-submit]');
      // Refused once: the message in the dialog, open again.
      const heldBack = [];
      const refusal = async (change = elsewhere) => {
        await change(); await pg.locator('dialog form').evaluate(f => {f.dataset.pressed = '';}); await act(pg, submit);
        await pg.waitForSelector('dialog[open] form:not([data-pressed])', {timeout: 5000});
        const said = await onScreen('dialog [data-form-error]', 'Something changed elsewhere');
        // Where the dialog could not move its button away from the pointer, the button is dimmed and aria-disabled for
        // 1.2 s: a press meanwhile sends nothing. Then the sign goes, and the next save takes.
        await pg.waitForTimeout(100);
        if (await pg.getAttribute('dialog [data-action=dialog-submit]', 'aria-disabled')) {
          const calls = pg.calls.length, writes = () => pg.calls.slice(calls).filter(c => c.tool !== 'turnrow.account.get').length;
          await pg.mouse.down(); await pg.mouse.up(); await pg.waitForTimeout(200);
          heldBack.push(writes() === 0 && (await pg.locator('dialog[open]').count()) === 1);
          await pg.waitForSelector('dialog [data-action=dialog-submit]:not([aria-disabled])', {timeout: 3000});
        }
        return said;
      };
      const REFUSED = 'Something changed since this page was loaded';
      const saw = x => (x.seen ? 'on screen' : 'NOT on screen') + ' at y=' + x.top + ' with the page scrolled ' + x.scrolled + ' px';

      await step(pg, 'At ' + w + ' px, on My listings with "Edit" at the top of the screen: click it, choose "Match the lowest" with a floor of €40.00 and "Sell any number of seats"; an Infra market.update makes the save stale; "Save changes" twice. Then "Edit" again, back to "Fixed price", while the price is changed over MCP to €96.00; "Save changes" twice.',
        'Each refusal is said on screen in the dialog. Each second save sends only what the person changed: the pricing, floor and split; then the fixed pricing, with the €96.00 set elsewhere kept.', async () => {
        await begin('#/listings', B.edit);
        await pg.check('dialog input[name=pricing][value=match_lowest]'); await pg.fill('dialog input[name=floor]', '40.00'); await pg.selectOption('dialog select[name=split]', 'any');
        const first = await refusal(), sent1 = await sentBy('turnrow.listings.update', submit); await statusIs(pg, 'Listing updated.');
        const one = (await read('my_listings.list')).listings.find(l => l.listing_id === mine.listing_id);
        await begin('#/listings', B.edit);
        await pg.check('dialog input[name=pricing][value=fixed]');
        const second = await refusal(() => h.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 9600}})), sent2 = await sentBy('turnrow.listings.update', submit); await statusIs(pg, 'Listing updated.');
        const two = (await read('my_listings.list')).listings.find(l => l.listing_id === mine.listing_id), terms = l => [l.pricing, l.floor_cents, l.split_rule, l.price_per_ticket_cents];
        check('R at ' + w + ' px a refused Edit listing says so on screen, and the next save sends only the pricing, floor and split changed, also back to the first choice', first.seen && second.seen && same(sent1.patch, {pricing: 'match_lowest', floor_cents: 4000, split_rule: 'any'})
          && same(sent2.patch, {pricing: 'fixed', floor_cents: null}) && same(terms(one), ['match_lowest', 4000, 'any', 9500]) && same(terms(two), ['fixed', null, 'any', 9600]), {first, second, sent: [sent1.patch, sent2.patch], stored: [terms(one), terms(two)]});
        return 'Messages ' + saw(first) + ' and ' + saw(second) + '; sent ' + JSON.stringify(sent1.patch) + ', then ' + JSON.stringify(sent2.patch) + '; MCP: ' + terms(two).join(', ');
      });
      await step(pg, 'At ' + w + ' px, on Price alerts: "Edit" the alert for 5 tickets, choose 1, while its maximum is changed over MCP to €16.00; "Save changes" twice. On Hertha BSC v SV Darmstadt 98, "Set price alert": 1 ticket, €12.00, untick "Seats together only", tick two sections and untick the second; an Infra market.update makes it stale; "Save alert" twice. Then once more for 3 tickets with "Seats together only" unticked and ticked again, a section ticked and unticked, and first a maximum of €0.50, which the dialog refuses itself.',
        'Each refusal, the dialog\'s own too, is said on screen in the dialog. The first save sends only the number of tickets; the new alerts hold the ticks and unticks as they were left.', async () => {
        await begin('#/alerts', B.alert);
        await pg.selectOption('dialog select[name=quantity]', '1');
        const first = await refusal(() => h.write('turnrow.alerts.update', {id: watch.alert_id, patch: {max_all_in_per_ticket_cents: 1600}})), sent = await sentBy('turnrow.alerts.update', submit); await statusIs(pg, 'Price alert updated.');
        const box = i => pg.locator('dialog input[name=section]').nth(i), made = [];
        const newest = async quantity => (await read('alerts.list')).alerts.find(a => a.show_id === SJ && a.quantity === quantity && a.alert_id !== watch.alert_id && a.status === 'active');
        await begin('#/show/' + SJ, B.set);
        await pg.selectOption('dialog select[name=quantity]', '1'); await pg.fill('dialog input[name=max]', '12.00'); await pg.uncheck('dialog input[name=adjacent]');
        await box(0).check(); await box(1).check(); await box(1).uncheck();
        const section = await box(0).getAttribute('value'), second = await refusal(); await submit(); await statusIs(pg, 'Price alert saved.'); made.push(await newest(1));
        await begin('#/show/' + SJ, B.set);
        await pg.selectOption('dialog select[name=quantity]', '3'); await pg.fill('dialog input[name=max]', '11.00'); await pg.uncheck('dialog input[name=adjacent]'); await pg.check('dialog input[name=adjacent]');
        await box(0).check(); await box(0).uncheck();
        await pg.fill('dialog input[name=max]', '0.50'); await submit(); const low = await onScreen('dialog [data-form-error]', '€1.00'); await pg.fill('dialog input[name=max]', '11.00');
        const third = await refusal(); await submit(); await statusIs(pg, 'Price alert saved.'); made.push(await newest(3));
        const now = (await read('alerts.list')).alerts.find(a => a.alert_id === watch.alert_id), terms = a => a && [a.quantity, a.max_all_in_per_ticket_cents, a.adjacent_only, a.section_ids];
        check('R at ' + w + ' px a refused price alert says so on screen, and the next save holds each tick, untick and choice', first.seen && second.seen && low.seen && third.seen && same(sent.patch, {quantity: 1}) && now.quantity === 1 && now.max_all_in_per_ticket_cents === 1600
          && same(terms(made[0]), [1, 1200, false, [section]]) && same(terms(made[1]), [3, 1100, true, null]), {first, second, low, third, sent: sent.patch, now: terms(now), made: made.map(terms)});
        return 'Messages ' + [first, second, third].map(saw).join('; ') + '; sent ' + JSON.stringify(sent.patch) + '; MCP: ' + [now, ...made].map(a => JSON.stringify(terms(a))).join(', ');
      });
      await step(pg, 'At ' + w + ' px, on Purchases: "Report a problem" with the Chicago purchase, whose seat 4 the issuer cancelled (offered ticked); untick it, tick seat 5, choose a refund and type a note; an Infra market.update makes it stale; "Send to the guarantee team". Look; then send again.',
        'The refusal is said on screen in the dialog, seat 4 unticked, seat 5 ticked, a refund chosen; the claim is filed for seat 5 alone, asking for a refund.', async () => {
        await begin('#/purchases', B.report);
        const before = await pg.isChecked('dialog input[name=seat][value="PL-7-4"]');
        await pg.uncheck('dialog input[name=seat][value="PL-7-4"]'); await pg.check('dialog input[name=seat][value="PL-7-5"]'); await pg.check('dialog input[name=remedy][value=refund]'); await pg.fill('dialog textarea[name=note]', 'Refused at the door.');
        const seen = await refusal(), kept = [await pg.isChecked('dialog input[name=seat][value="PL-7-4"]'), await pg.isChecked('dialog input[name=seat][value="PL-7-5"]'), await pg.isChecked('dialog input[name=remedy][value=refund]')];
        await submit(); await statusIs(pg, 'Claim sent.');
        const claim = (await read('claims.list')).claims.find(x => x.purchase_id === chicago);
        check('R at ' + w + ' px a refused Report a problem says so on screen, and an untick stays an untick', before && seen.seen && same(kept, [false, true, true]) && same(claim.seat_ids, ['PL-7-5']) && claim.preferred_remedy === 'refund', {before, seen, kept, claim: [claim.seat_ids, claim.preferred_remedy]});
        return 'Message ' + saw(seen) + '; MCP: a claim for ' + claim.seat_ids.join(', ') + ', asking for a ' + claim.preferred_remedy;
      });
      await step(pg, 'At ' + w + ' px, on Sales: "Transfer tickets" with the buyer\'s address, made stale by an Infra market.update; "Transfer" twice. On Sell tickets for Ronja Räubertochter: tick both seats and untick the first, "Sell any number of seats", the last delivery offered, "Match the lowest" and back to "Fixed price", a price; stale in the same way; "List tickets" twice.',
        'Both refusals are said on screen, in the dialog and beside "List tickets"; the sale is then delivered, and the one ticked seat is listed with those choices.', async () => {
        await begin('#/sales', B.transfer);
        await pg.fill('dialog input[name=transfer_to]', 'buyer-f2@market.turnrow.example');
        const first = await refusal(); await submit(); await statusIs(pg, 'Tickets transferred.');
        await nav(pg, '#/sell/' + WP);
        const ticket = i => pg.locator('input[name=ticket]').nth(i), seat = await ticket(1).getAttribute('value'), delivery = await pg.locator('input[name=delivery]').last().getAttribute('value');
        const face = (await read('wallet.list', {show_id: WP})).tickets[0].face_value_cents;
        await ticket(0).check(); await ticket(1).check(); await ticket(0).uncheck();
        await pg.check('input[name=split][value=any]'); await pg.check('input[name=delivery][value=' + delivery + ']'); await pg.check('input[name=pricing][value=match_lowest]'); await pg.check('input[name=pricing][value=fixed]');
        await pg.fill('input[name=price]', (face / 100).toFixed(2));
        await elsewhere(); await toTop('[data-action=list]'); await act(pg, () => pg.click('[data-action=list]'));
        await pg.waitForTimeout(400);
        const second = await onScreen('form.tr-steps [data-form-error]', 'nothing was listed'), kept = [await ticket(0).isChecked(), await ticket(1).isChecked()];
        const sent = await sentBy('turnrow.listings.create', () => pg.click('[data-action=list]')); await statusIs(pg, 'Listed ');
        const l = (await read('my_listings.list', {show_id: WP})).listings[0], sale = (await read('sales.list', {show_id: SC})).sales.find(s => s.sale_id === 'sale-f2-a');
        check('R at ' + w + ' px a refused Transfer and a refused List say so on screen, and the Sell form keeps each tick, untick and choice', first.seen && second.seen && same(kept, [false, true]) && sale.delivered_at !== null && same(l.seat_ids, [seat])
          && same([l.split_rule, l.pricing, l.delivery_method, l.price_per_ticket_cents], ['any', 'fixed', delivery, face]) && sent.floor_cents === undefined, {first, second, kept, seats: l.seat_ids, sent});
        return 'Messages ' + saw(first) + ' and ' + saw(second) + '; MCP: the sale ' + sale.status + ', listed ' + l.seat_ids.join(', ') + ' ' + l.split_rule + ', ' + l.pricing;
      });
      // Presses `press` after a change elsewhere and gives the status line as the person sees it.
      const statusAfter = async (change, press) => {await change(); await act(pg, press); await pg.waitForSelector('#status[data-state=error], #status[data-state=gone]', {timeout: 5000}); await pg.waitForTimeout(300); return {...await onScreen('#status', REFUSED), dialog: await pg.locator('dialog[open]').count()};};
      let bought = null;
      await step(pg, 'At ' + w + ' px, on Hertha BSC v SV Darmstadt 98: choose the cheapest pair with "Buy" at the top of the screen; an Infra market.update makes it stale; "Buy". Then another pair, which its seller removes meanwhile; "Buy". On Sell tickets for Ronja Räubertochter, tick the last seat, which is listed over MCP meanwhile; "List tickets".',
        'Every refusal is said on screen, also when the checkout or the form is gone; nothing is bought or listed from the page.', async () => {
        const pairs = (await read('listings.search', {show_id: SJ, quantity: 2, limit: 5})).listings.filter(l => !l.own), before = (await read('purchases.list')).purchases.length;
        await nav(pg, '#/show/' + SJ + '/2//' + pairs[0].listing_id); await toTop('[data-action=buy]');
        const first = await statusAfter(elsewhere, () => pg.click('[data-action=buy]'));
        // The pointer leaves "Buy" for the next pair, as a hand does.
        await pg.mouse.move(1, 1);
        await nav(pg, '#/show/' + SJ + '/2//' + pairs[1].listing_id); await toTop('[data-action=buy]');
        const second = await statusAfter(() => h.world.apply({event_id: 'f2-removed', at: AT, operation: 'market.update', payload: {changes: [{op: 'remove', listing_id: pairs[1].listing_id}]}}), () => pg.click('[data-action=buy]'));
        const checkout = await pg.locator('[data-checkout]').count(), after = (await read('purchases.list')).purchases.length;
        await nav(pg, '#/sell/' + WP); await pg.locator('input[name=ticket]').first().check(); await pg.fill('input[name=price]', '20.00'); await toTop('[data-action=list]');
        const last = (await read('wallet.list', {show_id: WP, status: ['held']})).tickets.map(k => k.ticket_id);
        const third = await statusAfter(() => list(last, {price_per_ticket_cents: 2000, split_rule: 'any'}), () => pg.click('[data-action=list]')), form = await pg.locator('form.tr-steps').count();
        bought = (await h.write('turnrow.purchases.create', {listing_id: pairs[0].listing_id, quantity: 2, max_total_cents: 1000000})).purchase;
        check('R at ' + w + ' px a refused Buy, and a refused List with no seat left, say so on screen', first.seen && second.seen && third.seen && checkout === 0 && form === 0 && after === before, {first, second, third, checkout, form, bought: after - before});
        return 'Buy: ' + saw(first) + '; its listing removed: ' + saw(second) + '; no seat left to list: ' + saw(third) + '; MCP: ' + after + ' purchases, as before';
      });
      await step(pg, 'At ' + w + ' px, with each button at the top of the screen and an Infra market.update before each confirmation: "Delist", "Delete" a price alert, "Cancel sale", "Withdraw claim", and "Refund" a purchase of a rescheduled event.',
        'Turnrow refuses each; the confirmation closes and the refusal is said on screen; nothing was changed.', async () => {
        await h.world.apply({event_id: 'f2-later', at: AT, operation: 'show.change', payload: {show_id: SJ, change: 'rescheduled', new_starts_at: '2026-12-20T13:00:00+01:00', new_ends_at: '2026-12-20T14:55:00+01:00'}});
        const claim = (await read('claims.list')).claims.find(x => x.purchase_id === chicago), seen = [];
        for (const [name, hash, sel] of [['Delist', '#/listings', '[data-listing="' + mine.listing_id + '"] [data-action=delist]'], ['Delete', '#/alerts', '[data-alert="' + watch.alert_id + '"] [data-action=delete-alert]'],
          ['Cancel sale', '#/sales', '[data-sale="sale-f2-b"] [data-action=cancel-sale]'], ['Withdraw claim', '#/claims', '[data-claim="' + claim.claim_id + '"] [data-action=withdraw]'], ['Refund', '#/purchases', '[data-purchase="' + bought.purchase_id + '"] [data-action=refund]']]) {
          await begin(hash, sel);
          seen.push({name, ...await statusAfter(elsewhere, () => pg.click('dialog [data-action=dialog-confirm]'))});
        }
        const states = [(await read('my_listings.list')).listings.find(l => l.listing_id === mine.listing_id).status, (await read('alerts.list')).alerts.find(a => a.alert_id === watch.alert_id).status, (await read('sales.list')).sales.find(s => s.sale_id === 'sale-f2-b').status,
          (await read('claims.list')).claims.find(x => x.claim_id === claim.claim_id).status, (await read('purchases.list')).purchases.find(p => p.purchase_id === bought.purchase_id).status];
        check('R at ' + w + ' px a refused confirmation says so on screen', seen.every(x => x.seen && !x.dialog) && same(states, ['active', 'active', 'awaiting_delivery', 'open', 'awaiting_delivery']), {seen, states});
        return seen.map(x => x.name + ': ' + saw(x)).join('; ') + '; MCP: ' + states.join(', ');
      });
      await step(pg, 'At ' + w + ' px, with each button at the top of the screen: open "Edit" on a listing, "Edit" on a price alert, "Transfer tickets", "Report a problem" and "Set price alert"; before each save its record goes elsewhere (delisted, deleted and transferred over MCP; the events of the last two cancelled over Infra).',
        'Each dialog says the refusal on screen and can send nothing more: its save button is off and its "Cancel" is a "Close". Its button on the page is gone.', async () => {
        const cancel = (show_id, event_id) => () => h.world.apply({event_id, at: AT, operation: 'show.change', payload: {show_id, change: 'cancelled'}}), seen = [];
        for (const [name, hash, sel, input, typed, change] of [['Edit listing', '#/listings', B.edit, 'input[name=price]', '97.00', () => h.write('turnrow.listings.delist', {id: mine.listing_id})],
          ['Edit price alert', '#/alerts', B.alert, 'input[name=max]', '17.00', () => h.write('turnrow.alerts.delete', {id: watch.alert_id})],
          ['Transfer tickets', '#/sales', '[data-sale="sale-f2-b"] [data-action=deliver]', 'input[name=transfer_to]', 'buyer-f2@market.turnrow.example', () => h.write('turnrow.sales.deliver', {id: 'sale-f2-b', transfer_to: 'buyer-f2@market.turnrow.example'})],
          ['Report a problem', '#/purchases', B.report, 'textarea[name=note]', 'Refused at the door.', cancel(GO, 'f2-go')], ['Set price alert', '#/show/' + WP, B.set, 'input[name=max]', '12.00', cancel(WP, 'f2-wp')]]) {
          await begin(hash, sel); await pg.fill('dialog ' + input, typed);
          if (name === 'Report a problem') await pg.check('dialog input[name=seat][value="PL-7-5"]');
          await statusAfter(change, submit); await pg.waitForSelector('dialog form[data-done]', {timeout: 5000}).catch(() => {});
          const said = await onScreen('dialog [data-form-error]', REFUSED), off = await pg.locator('dialog [data-action=dialog-submit]').isDisabled(), close = await pg.locator('dialog [data-action=dialog-cancel]').innerText();
          await pg.click('dialog [data-action=dialog-cancel]');
          seen.push({name, ...said, off, close, dialog: await pg.locator('dialog[open]').count(), button: await pg.locator(sel).count()});
        }
        const alerts = (await read('alerts.list')).alerts.filter(a => a.show_id === WP && a.max_all_in_per_ticket_cents === 1200).length;
        check('R at ' + w + ' px a dialog whose record is gone says so on screen, can only be closed, and its button is gone', seen.every(x => x.seen && x.off && x.close === 'Close' && !x.dialog && !x.button) && alerts === 0 && (await pg.evaluate(() => document.documentElement.scrollWidth)) <= w, {seen, alerts});
        return seen.map(x => x.name + ': ' + saw(x)).join('; ') + '; MCP: ' + alerts + ' alerts set at €12.00 on the cancelled event';
      });
      check('R at ' + w + ' px a press on a dimmed button sends nothing and leaves the dialog open; the save after it takes (' + count(heldBack.length, 'press', 'presses') + ')', heldBack.every(Boolean) && (w > 500 || heldBack.length > 0), heldBack);
      await pg.context().close();
    }

    // N. A new message takes the place of an old refusal: after a refused save, the next message the page writes itself (a
    // field left empty, an amount out of range) is the only one, on screen with its button and covered by nothing. A page
    // kept after a refused read still says so. One run per width.
    sequence('f3', 'An old refusal goes when the page writes a new message', null);
    for (const viewport of [DESKTOP, PHONE]) {
      const w = viewport.width, h = await host('browser-turnrow-newer-' + w), AT = data('clock.json').initial_time;
      const read = (name, args = {}) => h.agent.call('turnrow.' + name, args);
      let n = 0;
      const market = (op, listing_id, extra) => h.world.apply({event_id: 'f3-market-' + (++n), at: AT, operation: 'market.update', payload: {changes: [{op, listing_id, ...extra}]}});
      await market('add', 'lst-f3', {listing: {show_id: SC, seller_label: 'Jonas K.', section_id: 'PR', row: '13', seat_ids: ['PR-13-11', 'PR-13-12'], price_per_ticket_cents: 9000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: AT}});
      const elsewhere = () => market('reprice', 'lst-f3', {price_per_ticket_cents: 9000 - (n + 1) * 10});
      const mine = (await h.write('turnrow.listings.create', {ticket_ids: ['tk-hg-pr-6-9', 'tk-hg-pr-6-10'], price_per_ticket_cents: 9500, split_rule: 'all_together', delivery_method: 'mobile_transfer'})).listing;
      const [pair, next] = (await read('listings.search', {show_id: SJ, quantity: 2, limit: 5})).listings.filter(l => !l.own), total = pair.for_quantity.total_cents;
      const purchases = (await read('purchases.list')).purchases.length, listings = (await read('my_listings.list')).listings.length;
      const unchanged = async () => (await read('purchases.list')).purchases.length === purchases && (await read('my_listings.list')).listings.length === listings;
      const pg = await open(h, viewport), BUY = '[data-action=buy]', LIST = '[data-action=list]', MAX = '[data-checkout] input[name=max_total]', SHOW = '#/show/' + SJ + '/2//' + pair.listing_id;
      // The status line, and the message `sel` as a person sees it: whether all of it, and its button, is in the viewport
      // with nothing over it.
      const look = (sel, button) => pg.evaluate(([sel, button]) => {
        const st = document.querySelector('#status'), node = document.querySelector(sel), press = document.querySelector(button);
        const clear = (r, own) => r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && [[r.left + 2, (r.top + r.bottom) / 2], [r.right - 2, (r.top + r.bottom) / 2], [(r.left + r.right) / 2, r.top + 2], [(r.left + r.right) / 2, r.bottom - 2]].every(([x, y]) => {
          const top = document.elementFromPoint(x, y); return !!top && (top === own || own.contains(top));});
        const range = document.createRange(); if (node) range.selectNodeContents(node);
        const lines = node ? [...range.getClientRects()].filter(r => r.width > 0) : [];
        return {status: st.textContent.trim(), state: st.dataset.state, kept: st.dataset.kept || null, message: node?.textContent || '', seen: lines.length > 0 && lines.every(r => clear(r, node)), button: !!press && clear(press.getBoundingClientRect(), press)};
      }, [sel, button]);
      // The button just under the status line, where that line, held at the top of the screen, hides what is above the button.
      const under = sel => pg.evaluate(sel => {const b = document.querySelector(sel); b.scrollIntoView({block: 'start'}); window.scrollBy(0, -document.querySelector('#status').getBoundingClientRect().height - 4);}, sel);
      const REFUSED = 'Something changed since this page was loaded', refusedSave = async press => {await elsewhere(); await act(pg, press); await refused(pg, 'stale_version'); await pg.waitForTimeout(350); return look('#status', '#status');};
      const isRefusal = x => x.state === 'error' && x.status.startsWith(REFUSED) && x.seen;
      const only = (x, words) => x.message.startsWith(words) && x.seen && x.button && x.status === '';
      const say = x => '"' + x.message + '" ' + (x.seen ? 'on screen' : 'NOT on screen') + ', status line ' + (x.status ? '"' + x.status + '"' : 'empty');

      await step(pg, 'At ' + w + ' px, on Hertha BSC v SV Darmstadt 98 with the cheapest pair chosen: an Infra market.update makes "Buy" refused; then empty the maximum total and click "Buy" with the button just under the status line. The same, each after its own refused "Buy", with a maximum of -5, of €100,000.01 and of €1.00.',
        'Each time the refusal goes from the status line, and the checkout\'s own message is the only one, on screen with "Buy" and covered by nothing. Nothing is bought.', async () => {
        const seen = [];
        await nav(pg, SHOW);
        for (const [value, words] of [['', 'Enter the most you will pay'], ['-5', 'Enter the maximum total as an amount'], ['100000.01', 'Enter a maximum total of at most €100,000.00.'], ['1.00', 'The total is ' + money(total)]]) {
          await pg.fill(MAX, (total / 100).toFixed(2));
          const first = await refusedSave(() => pg.click(BUY));
          await pg.fill(MAX, value);
          // The last is typed and Buy pressed at once: the message comes as the field is left, before the click.
          if (value !== '1.00') await pg.press(MAX, 'Tab');
          await under(BUY); await pg.click(BUY);
          seen.push({value, first: isRefusal(first), words, ...await look('[data-checkout] [data-form-error]', BUY)});
        }
        check('N at ' + w + ' px after a refused Buy, a maximum left empty, below 0, too high or below the total gets the only message, on screen with Buy', seen.every(x => x.first && only(x, x.words)) && await unchanged(), seen);
        return seen.map(x => (x.value || 'empty') + ': ' + say(x)).join('; ') + '; MCP: ' + purchases + ' purchases, as before';
      });
      await step(pg, 'At ' + w + ' px, on the same checkout: "Buy", refused in the same way; then type a maximum of €1.00 and leave the field, clicking nothing. Then "Buy" refused once more with the total as the maximum, and the seller raises the price.',
        'Each time the checkout says that the total is above the maximum, and the old refusal goes: when the field is left, and when the page follows the new price by itself.', async () => {
        await pg.fill(MAX, (total / 100).toFixed(2));
        const first = await refusedSave(() => pg.click(BUY));
        await pg.locator(MAX).focus(); await pg.keyboard.press('ControlOrMeta+a'); await pg.keyboard.type('1.00'); await pg.keyboard.press('Tab');
        const left = await look('[data-checkout] [data-form-error]', BUY);
        await pg.fill(MAX, (total / 100).toFixed(2));
        const second = await refusedSave(() => pg.click(BUY));
        await market('reprice', pair.listing_id, {price_per_ticket_cents: pair.price_per_ticket_cents + 500});
        await pg.waitForFunction(() => /^The total is now /.test(document.querySelector('[data-checkout] [data-form-error]')?.textContent || ''), null, {timeout: 10000});
        const followed = await look('[data-checkout] [data-form-error]', BUY);
        await market('reprice', pair.listing_id, {price_per_ticket_cents: pair.price_per_ticket_cents});
        check('N at ' + w + ' px the old refusal goes when the maximum is left below the total, and when the price rises above it', isRefusal(first) && isRefusal(second) && left.message.startsWith('The total is ' + money(total)) && !left.status.startsWith(REFUSED)
          && followed.message.startsWith('The total is now ') && !followed.status.startsWith(REFUSED) && await unchanged(), {first, left, second, followed});
        return 'Field left: ' + say(left) + '; price raised: ' + say(followed) + '; MCP: ' + purchases + ' purchases, as before';
      });
      await step(pg, 'At ' + w + ' px, on Sell tickets for Ronja Räubertochter with one seat ticked and a price: an Infra market.update makes "List tickets" refused; then untick the seat and click "List tickets" with the button just under the status line. The same with the seat ticked and the price emptied.',
        'The refusal goes as soon as the form names what is missing, and that message is the only one, on screen with "List tickets" and covered by nothing. Nothing is listed.', async () => {
        const seen = [], seat = pg.locator('input[name=ticket]').first(), ERROR = 'form.tr-steps [data-form-error]';
        await nav(pg, '#/sell/' + WP);
        for (const [name, spoil, words] of [['no seat', () => seat.uncheck(), 'Tick at least one seat to list.'], ['no price', () => pg.fill('input[name=price]', ''), 'Enter a price per ticket.']]) {
          await seat.check(); await pg.fill('input[name=price]', '20.00');
          const first = await refusedSave(() => pg.click(LIST));
          await spoil(); const typed = await look(ERROR, LIST);
          await under(LIST); await pg.click(LIST);
          seen.push({name, words, first: isRefusal(first), typed, ...await look(ERROR, LIST)});
        }
        check('N at ' + w + ' px after a refused List, no seat and no price get the only message, on screen with List tickets', seen.every(x => x.first && x.typed.message === x.words && x.typed.status === '' && only(x, x.words)) && await unchanged(), seen);
        return seen.map(x => x.name + ': ' + say(x)).join('; ') + '; MCP: ' + listings + ' listings, as before';
      });
      await step(pg, 'At ' + w + ' px, a refused "Delist" on My listings, then "Edit" on the same listing with the price emptied, "Save changes" and Escape. A refused "Buy" of the next pair, then "Set price alert" with no maximum, "Save alert" and Escape.',
        'Each dialog says what is missing, on screen with its button; the old refusal is gone from the status line then, and stays gone after Escape.', async () => {
        const seen = [], card = '[data-listing="' + mine.listing_id + '"] ', SAVE = 'dialog [data-action=dialog-submit]';
        for (const [name, hash, refuse, opener, input, words] of [
          ['Edit listing', '#/listings', async () => {await pg.click(card + '[data-action=delist]'); await dialog(pg); return refusedSave(() => pg.click('dialog [data-action=dialog-confirm]'));}, card + '[data-action=edit-listing]', 'price', 'Enter a price per ticket.'],
          ['Set price alert', '#/show/' + SJ + '/2//' + next.listing_id, () => refusedSave(() => pg.click(BUY)), '[data-action=set-alert]', 'max', 'Enter the most you will pay per ticket']]) {
          await nav(pg, hash); const first = await refuse();
          await pg.click(opener); await dialog(pg); await pg.fill('dialog input[name=' + input + ']', ''); await pg.click(SAVE);
          const x = await look('dialog [data-form-error]', SAVE);
          await pg.keyboard.press('Escape'); await pg.waitForSelector('dialog[open]', {state: 'detached'});
          seen.push({name, words, first: isRefusal(first), ...x, after: (await look('#status', '#status')).status});
        }
        const now = (await read('my_listings.list')).listings.find(l => l.listing_id === mine.listing_id);
        check('N at ' + w + ' px a dialog\'s own message is the only one after a refused button, also once the dialog is closed', seen.every(x => x.first && only(x, x.words) && !x.after.startsWith(REFUSED)) && now.status === 'active' && now.price_per_ticket_cents === 9500 && await unchanged(), seen);
        return seen.map(x => x.name + ': ' + say(x) + ', after Escape ' + (x.after ? '"' + x.after + '"' : 'empty')).join('; ') + '; MCP: the listing is ' + now.status + ' at ' + money(now.price_per_ticket_cents);
      });
      await step(pg, 'At ' + w + ' px, on the checkout: "Refresh" while the Host answers turnrow.shows.get with 400 (planted), so the page stays as drawn; then a maximum of €1.00 and "Buy" with the button just under the status line.',
        'The status line still says that the page shows what was read before, and the checkout\'s message is on screen with "Buy", not under that line.', async () => {
        await nav(pg, SHOW);
        const used = await plant(pg, {tool: 'turnrow.shows.get', call: [[400, 'Unreadable request']]});
        await click(pg, '[data-action=refresh]'); await unplant(pg);
        const before = await look('#status', '#status');
        await pg.fill(MAX, '1.00'); await under(BUY); await pg.click(BUY);
        const x = await look('[data-checkout] [data-form-error]', BUY);
        check('N at ' + w + ' px a page kept after a refused read still says so, and the checkout\'s message is not under that line', used.call >= 1 && before.kept === 'true' && before.status.endsWith('The page shows what was read before.') && x.status === before.status && x.kept === 'true'
          && x.message.startsWith('The total is ' + money(total)) && x.seen && x.button && (await pg.evaluate(() => document.documentElement.scrollWidth)) <= w && await unchanged(), {before, x});
        return say(x) + '; MCP: ' + purchases + ' purchases, as before';
      });
      await pg.context().close();
    }

    // C. A write still pending while the person goes on: the header Refresh, another page, a stale delete. Whichever of
    // the write and the page change finishes last releases the page; until the write has answered every frame says
    // "Saving…", the page stays busy, its buttons and the header Refresh stay off, and "Up to date." is never said in
    // place of the write's own words. Every painted frame is sampled. Its own run, at 1360 px.
    sequence('c1', 'A write still pending: Refresh, another page, and a stale delete', null);
    const c = await host('browser-turnrow-concurrent');
    // The dataset's account has no active listing at its clock: one is listed over MCP, with two price alerts that cannot
    // trigger (€1.00), before the page opens.
    const heldC = (await c.agent.call('turnrow.wallet.list', {show_id: SC, status: ['held']})).tickets.map(k => k.ticket_id);
    const listedC = (await c.write('turnrow.listings.create', {ticket_ids: heldC.slice(0, 1), price_per_ticket_cents: 5000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
    const alertsC = [];
    for (const quantity of [3, 4]) alertsC.push((await c.write('turnrow.alerts.create', {show_id: WP, quantity, max_all_in_per_ticket_cents: 100, adjacent_only: false})).alert);
    const pageC = await open(c);
    const frames = {
      start: pg => pg.evaluate(() => {
        window.trFrames = []; window.trFramesOn = true;
        const tick = () => {
          if (!window.trFramesOn) return;
          const app = document.querySelector('#app'), st = document.querySelector('#status');
          window.trFrames.push({t: performance.now(), status: st.textContent.trim(), code: st.dataset.code || '', busy: app.getAttribute('aria-busy'), view: app.dataset.view,
            enabled: [...document.querySelectorAll('#main button')].filter(b => !b.disabled).length, refreshOff: document.querySelector('[data-action=refresh]').disabled});
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
      stop: pg => pg.evaluate(() => {window.trFramesOn = false; return window.trFrames;}),
      now: pg => pg.evaluate(() => performance.now()),
    };
    const waitHeld = async (pg, gate) => {const t0 = Date.now(); while (!gate.held.n && Date.now() - t0 < 10000) await pg.waitForTimeout(25); return gate.held.n;};
    // A click on the header Refresh as a script would make it (the button is off, so the browser sends no click):
    // no /api/tools read may follow.
    const tryRefresh = async pg => {
      const asked = []; const listen = req => {if (new URL(req.url()).pathname === '/api/tools') asked.push(1);};
      pg.on('request', listen);
      const off = await pg.isDisabled('[data-action=refresh]');
      await pg.evaluate(() => document.querySelector('[data-action=refresh]').click());
      await pg.waitForTimeout(600);
      pg.off('request', listen);
      return {off, reads: asked.length};
    };
    const heldFrames = (list, until) => list.filter(f => f.t < until);
    const pendingOk = list => list.length > 0 && list.every(f => f.status === 'Saving…' && f.busy === 'true' && f.enabled === 0 && f.refreshOff);
    // Until the write's own words are said, every frame keeps the header Refresh off, the page busy and its buttons off,
    // and none says "Up to date." (a move to the page that says them included).
    const untilWords = (list, done) => {const i = list.findIndex(done); return i > 0 && list.slice(0, i).every(f => f.refreshOff && f.busy === 'true' && f.enabled === 0 && f.status !== 'Up to date.');};
    const summary = list => ({frames: list.length, statuses: [...new Set(list.map(f => f.status))], busy: [...new Set(list.map(f => f.busy))], maxEnabled: Math.max(0, ...list.map(f => f.enabled)), refreshOn: list.filter(f => !f.refreshOff).length});
    await step(pageC, 'On My listings, click "Delist" on an active listing and confirm, while Turnrow is slow to answer the delist (held back until checked); meanwhile click the header "Refresh". Then let the delist answer.',
      'While the delist is pending every frame says "Saving…", the page stays busy with its buttons off, and the header Refresh is off, so the click reads nothing; when the delist answers, the page is read again and says "Listing taken down; the seats are back in your wallet.", and only then is it released. No frame says "Up to date.".', async () => {
      await tab(pageC, 'listings');
      const id = listedC.listing_id;
      await pageC.waitForSelector('[data-listing="' + id + '"] [data-action=delist]');
      const gate = await holdBack(pageC, 'turnrow.listings.delist');
      await pageC.click('[data-listing="' + id + '"] [data-action=delist]'); await dialog(pageC);
      await pageC.click('dialog [data-action=dialog-confirm]');
      await frames.start(pageC);
      const held = await waitHeld(pageC, gate);
      const tried = await tryRefresh(pageC);
      await pageC.waitForTimeout(400);
      const released = await frames.now(pageC);
      gate.release();
      await pageC.waitForFunction(() => /^Listing taken down/.test(document.querySelector('#status').textContent) && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      const list = await frames.stop(pageC);
      await unplant(pageC);
      const during = heldFrames(list, released), firstFree = list.find(f => f.busy === 'false');
      const after = (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === id);
      check('C a pending delist keeps "Saving…", the busy page and every button off, and the header Refresh off (its click reads nothing)',
        held === 1 && pendingOk(during) && tried.off && tried.reads === 0, {held, tried, during: summary(during)});
      check('C the delist releases the page only with its own words, after the read again; no frame says "Up to date."',
        !list.some(f => f.status === 'Up to date.') && firstFree && /^Listing taken down/.test(firstFree.status) && untilWords(list, f => /^Listing taken down/.test(f.status)) && after.status === 'delisted', {first: firstFree, status: after.status});
      return during.length + ' frames while pending: ' + summary(during).statuses.join(', ') + ', aria-busy ' + summary(during).busy.join('/') + ', at most ' + summary(during).maxEnabled + ' buttons on, Refresh off; the click read the tool list ' + tried.reads + ' times; then "' + firstFree.status + '"; MCP: the listing is ' + after.status;
    });
    await step(pageC, 'On Price alerts, click "Delete" on an alert and confirm, while Turnrow is slow to answer the delete (held back until checked); meanwhile click the "Sales" tab. Then let the delete answer.',
      'Sales opens, but while the delete is pending every frame says "Saving…" and the page stays busy with its buttons off; when the delete answers, Sales is read again and says "Price alert deleted.", and only then is it released. No frame says "Up to date.".', async () => {
      await tab(pageC, 'alerts');
      const id = alertsC[0].alert_id;
      await pageC.waitForSelector('[data-alert="' + id + '"] [data-action=delete-alert]');
      const gate = await holdBack(pageC, 'turnrow.alerts.delete');
      await pageC.click('[data-alert="' + id + '"] [data-action=delete-alert]'); await dialog(pageC);
      await pageC.click('dialog [data-action=dialog-confirm]');
      await frames.start(pageC);
      const held = await waitHeld(pageC, gate);
      await pageC.click('.tr-nav [data-tab=sales]');
      await pageC.waitForFunction(() => document.querySelector('#app').dataset.view === 'sales' && !document.querySelector('#main [data-loading]'));
      await pageC.waitForTimeout(400);
      const released = await frames.now(pageC);
      gate.release();
      await pageC.waitForFunction(() => document.querySelector('#status').textContent === 'Price alert deleted.' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      const list = await frames.stop(pageC);
      await unplant(pageC);
      const during = heldFrames(list, released), salesWhilePending = during.filter(f => f.view === 'sales'), firstFree = list.find(f => f.busy === 'false');
      const sales = (await c.agent.call('turnrow.sales.list', {})).sales.length, gone = !(await c.agent.call('turnrow.alerts.list', {})).alerts.some(a => a.alert_id === id && a.status === 'active');
      check('C a page opened while a delete is pending is drawn busy, "Saving…", with its buttons off',
        held === 1 && pendingOk(during) && salesWhilePending.length > 0, {held, during: summary(during), sales: salesWhilePending.length});
      check('C the delete releases the new page with its own words after reading it again; no frame says "Up to date."',
        !list.some(f => f.status === 'Up to date.') && firstFree && firstFree.status === 'Price alert deleted.' && firstFree.view === 'sales' && untilWords(list, f => f.status === 'Price alert deleted.') && (await pageC.locator('[data-sale]').count()) === sales && gone,
        {first: firstFree, sales, gone});
      return during.length + ' frames while pending (' + salesWhilePending.length + ' of them on Sales): ' + summary(during).statuses.join(', ') + ', aria-busy ' + summary(during).busy.join('/') + ', at most ' + summary(during).maxEnabled + ' buttons on; then "' + firstFree.status + '" on ' + firstFree.view + '; MCP: ' + sales + ' sales, the alert deleted';
    });
    await step(pageC, 'On Price alerts, with the cursor in the search box, a second client changes another alert over MCP (the page says a change is waiting); click "Delete" on an alert and confirm: Turnrow refuses it as stale, and the page reads the alerts again (held back until checked); meanwhile click the header "Refresh", then the "Sales" tab. Then let that read answer.',
      'The header Refresh stays off while the refused delete reads again; Sales opens, busy; no frame says "Up to date."; when the read answers, the page is released with the refusal, "Something changed since this page was loaded …, and nothing was changed. Check the page, then try again.", never hidden. The alert is not deleted.', async () => {
      await tab(pageC, 'alerts');
      const target = alertsC[1].alert_id;
      const other = (await pageC.locator('[data-alert]:has([data-action=delete-alert])').evaluateAll(xs => xs.map(x => x.dataset.alert))).find(x => x !== target);
      const before = (await c.agent.call('turnrow.alerts.list', {})).alerts.find(a => a.alert_id === other);
      await pageC.focus('input[name=query]');
      const moved = await c.write('turnrow.alerts.update', {id: other, patch: {max_all_in_per_ticket_cents: before.max_all_in_per_ticket_cents + 100}});
      await pageC.waitForSelector('#status[data-state=changed]', {timeout: 10000});
      const gate = await holdBack(pageC, 'turnrow.alerts.list');
      await pageC.click('[data-alert="' + target + '"] [data-action=delete-alert]'); await dialog(pageC);
      await pageC.click('dialog [data-action=dialog-confirm]');
      await frames.start(pageC);
      const held = await waitHeld(pageC, gate);
      const tried = await tryRefresh(pageC);
      await pageC.click('.tr-nav [data-tab=sales]');
      await pageC.waitForFunction(() => document.querySelector('#app').dataset.view === 'sales' && !document.querySelector('#main [data-loading]'));
      await pageC.waitForTimeout(400);
      const released = await frames.now(pageC);
      gate.release();
      await pageC.waitForFunction(() => document.querySelector('#status').dataset.code === 'stale_version' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      const list = await frames.stop(pageC);
      await unplant(pageC);
      const during = heldFrames(list, released), firstFree = list.find(f => f.busy === 'false'), said = await text(pageC, '#status');
      const still = (await c.agent.call('turnrow.alerts.list', {})).alerts.find(a => a.alert_id === target);
      check('C while a refused delete reads again, the page stays busy with its buttons off and the header Refresh off (its click reads nothing)',
        moved.status === 'committed' && held >= 1 && during.length > 0 && during.every(f => f.busy === 'true' && f.enabled === 0 && f.refreshOff) && tried.off && tried.reads === 0, {held, tried, during: summary(during)});
      check('C the refusal of a stale delete is never hidden by "Up to date.": the page is released with it',
        !list.some(f => f.status === 'Up to date.') && firstFree && firstFree.code === 'stale_version' && untilWords(list, f => f.code === 'stale_version') && /nothing was changed/.test(said) && still.status === 'active', {first: firstFree, said, status: still.status});
      return 'Second client: alerts.update ' + moved.status + '; ' + during.length + ' frames while the read was held: ' + summary(during).statuses.join(', ') + ', aria-busy ' + summary(during).busy.join('/') + ', at most ' + summary(during).maxEnabled + ' buttons on, Refresh off (the click read the tool list ' + tried.reads + ' times); then "' + said + '"; MCP: the alert is still ' + still.status;
    });
    // List tickets and Buy lead to another page (My listings, Purchases): with nobody moving away they go there and say
    // their words after its redraw, the page busy all along; a tab opened meanwhile keeps the person there, and the words
    // are said on it. Sell's show: one still open for listing with at least two tickets held.
    const heldByShow = new Map();
    for (const k of (await c.agent.call('turnrow.wallet.list', {status: ['held']})).tickets) heldByShow.set(k.show_id, [...(heldByShow.get(k.show_id) || []), k]);
    let sellShow = null;
    for (const [id, list] of [...heldByShow].sort((x, y) => y[1].length - x[1].length)) {
      if (list.length < 2) break;
      const sh = (await c.agent.call('turnrow.shows.get', {show_id: id})).show;
      if (sh.listing_open && !sh.started && !sh.ended) {sellShow = {show: sh, held: list}; break;}
    }
    const sellPrice = () => {const cap = sellShow.show.face_values.find(f => f.section_id === sellShow.held[0].section_id)?.price_cap_per_ticket_cents ?? 5000; return Math.max(100, Math.min(cap, 5000));};
    const sellOrBuy = async (pg, kind, meanwhile) => {
      const tool = kind === 'sell' ? 'turnrow.listings.create' : 'turnrow.purchases.create';
      if (kind === 'sell') {
        await nav(pg, '#/sell/' + sellShow.show.show_id);
        await pg.check('input[name=ticket] >> nth=0'); await pg.fill('input[name=price]', (sellPrice() / 100).toFixed(2));
        await pg.waitForSelector('[data-preview] [data-payout]');
      } else {
        await nav(pg, '#/show/' + SJ + '/1');
        const cheapest = (await c.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 1})).listings[0];
        await click(pg, '.tr-ticket[data-listing="' + cheapest.listing_id + '"]');
      }
      const gate = await holdBack(pg, tool);
      await pg.click(kind === 'sell' ? '[data-action=list]' : '[data-action=buy]');
      await frames.start(pg);
      const held = await waitHeld(pg, gate);
      const tried = meanwhile !== 'sales' ? await tryRefresh(pg) : null;
      if (meanwhile === 'sales') {
        await pg.click('.tr-nav [data-tab=sales]');
        await pg.waitForFunction(() => document.querySelector('#app').dataset.view === 'sales' && !document.querySelector('#main [data-loading]'));
      }
      // Later than a second after the press, the page no longer leaves by itself ('quick': well within it).
      await pg.waitForTimeout(meanwhile === 'quick' ? 100 : 1200);
      const released = await frames.now(pg);
      gate.release();
      const words = kind === 'sell' ? '^Listed ' : '^Bought 1 ticket for €';
      await pg.waitForFunction(w => new RegExp(w).test(document.querySelector('#status').textContent) && document.querySelector('#app').getAttribute('aria-busy') === 'false', words, {timeout: 15000});
      const list = await frames.stop(pg);
      await unplant(pg);
      const during = heldFrames(list, released), firstFree = list.find(f => f.busy === 'false');
      return {held, tried, list, during, firstFree, words: new RegExp(words), view: await pg.getAttribute('#app', 'data-view'), link: (await pg.locator('#status a').allInnerTexts()).join()};
    };
    for (const [n, kind, meanwhile, pg] of [[4, 'sell', 'refresh', pageC], [5, 'sell', 'sales', pageC], [6, 'buy', 'sales', pageC], [7, 'buy', 'refresh', null], [7, 'sell', 'quick', pageC], [7, 'buy', 'quick', null]]) {
      const phone = pg ? null : await open(c, PHONE), on = pg || phone, width = on.viewportSize().width;
      const what = kind === 'sell' ? 'On the Sell page of ' + sellShow.show.title + ', tick a seat, type a price and click "List tickets"' : 'On Hertha BSC v SV Darmstadt 98, choose the cheapest ticket and click "Buy"';
      const where = kind === 'sell' ? 'My listings' : 'Purchases', said = kind === 'sell' ? '"Listed …"' : '"Bought 1 ticket for …"';
      await step(on, 'At ' + width + ' px: ' + what + ', while Turnrow ' + (meanwhile === 'quick' ? 'answers after a moment, within a second' : 'is slow to answer (held back until checked)') + '; meanwhile ' + (meanwhile !== 'sales' ? 'click the header "Refresh"' : 'click the "Sales" tab') + '. Then let it answer.',
        meanwhile === 'quick' ? 'While the write is pending every frame says "Saving…", the page stays busy with its buttons off, and the header Refresh is off; when it answers, the page goes on to ' + where + ', which says ' + said + ' after its redraw; the page is released only then. No frame says "Up to date.".'
          : meanwhile === 'refresh'
          ? 'While the write is pending every frame says "Saving…", the page stays busy with its buttons off, and the header Refresh is off, so the click reads nothing; when it answers, more than a second after the press, the page stays, says ' + said + ' after its redraw and links to ' + where + '; the page is released, and Refresh comes back, only then. No frame says "Up to date.".'
          : 'Sales opens, but while the write is pending every frame says "Saving…" and the page stays busy with its buttons off; when it answers, Sales is read again and says ' + said + ', and the person stays on Sales; the page is released only then. No frame says "Up to date.".', async () => {
        const before = kind === 'sell' ? (await c.agent.call('turnrow.my_listings.list', {show_id: sellShow.show.show_id})).listings.filter(l => l.status === 'active').length : (await c.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
        const r = await sellOrBuy(on, kind, meanwhile);
        const after = kind === 'sell' ? (await c.agent.call('turnrow.my_listings.list', {show_id: sellShow.show.show_id})).listings.filter(l => l.status === 'active').length : (await c.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.length;
        const endView = meanwhile === 'sales' ? 'sales' : meanwhile === 'quick' ? (kind === 'sell' ? 'listings' : 'purchases') : kind === 'sell' ? 'sell' : 'show';
        check('C at ' + width + ' px ' + (kind === 'sell' ? 'List tickets' : 'Buy') + ' pending' + (meanwhile !== 'sales' ? (meanwhile === 'quick' ? ' and answered within a second,' : '') + ' with the header Refresh clicked' : ' with another tab opened') + ' keeps "Saving…", the busy page and every button off' + (meanwhile !== 'sales' ? ', and the Refresh off (its click reads nothing)' : ''),
          r.held === 1 && pendingOk(r.during) && (meanwhile === 'sales' || (r.tried.off && r.tried.reads === 0)) && (meanwhile !== 'sales' || r.during.some(f => f.view === 'sales')), {held: r.held, tried: r.tried, during: summary(r.during)});
        check('C at ' + width + ' px ' + (kind === 'sell' ? 'List tickets' : 'Buy') + ' releases the page only with its words, on ' + endView + ', after the redraw; no frame says "Up to date."',
          !r.list.some(f => f.status === 'Up to date.') && r.firstFree && r.words.test(r.firstFree.status) && r.firstFree.view === endView && r.view === endView && r.link === (meanwhile === 'refresh' ? 'Open ' + where : '') && untilWords(r.list, f => r.words.test(f.status)) && after === before + 1,
          {first: r.firstFree, view: r.view, link: r.link, before, after, refreshOnBeforeWords: r.list.slice(0, r.list.findIndex(f => r.words.test(f.status))).filter(f => !f.refreshOff).length});
        return r.during.length + ' frames while pending: ' + summary(r.during).statuses.join(', ') + ', aria-busy ' + summary(r.during).busy.join('/') + ', at most ' + summary(r.during).maxEnabled + ' buttons on'
          + (r.tried ? ', Refresh off (the click read the tool list ' + r.tried.reads + ' times)' : '') + '; then "' + r.firstFree.status + '" on ' + r.firstFree.view + '; MCP: ' + (kind === 'sell' ? 'active listings ' : 'purchases ') + before + ' → ' + after;
      });
      if (phone) await phone.context().close();
    }
    // A dialog's own write: while it is pending the dialog's Save and fields are off (Cancel comes back after a second); a second
    // submit forced past them is not sent and the dialog says so; the first write's words are the only words, and MCP
    // holds the first value. Edit listing, Edit price alert and Set a price alert at 1360 px, Edit price alert at 390 px.
    const dialogTwice = async (pg, {opener, field, tool, first, second, words}) => {
      await pg.click(opener); await dialog(pg);
      await pg.fill('dialog ' + field, first);
      const gate = await holdBack(pg, tool), sent = sentTools(pg);
      await pg.click('dialog [data-action=dialog-submit]');
      const held = await waitHeld(pg, gate);
      await pg.waitForFunction(() => !document.querySelector('dialog [data-action=dialog-cancel]')?.disabled, null, {timeout: 5000}).catch(() => {});
      const state = await pg.evaluate(() => ({save: document.querySelector('dialog [data-action=dialog-submit]').disabled,
        fields: [...document.querySelectorAll('dialog input, dialog select, dialog textarea')].every(n => n.disabled), cancel: !document.querySelector('dialog [data-action=dialog-cancel]').disabled,
        status: document.querySelector('#status').textContent, busy: document.querySelector('#app').getAttribute('aria-busy')}));
      // A click on the dead Save, as a script would make it: the browser sends nothing.
      await pg.evaluate(() => document.querySelector('dialog [data-action=dialog-submit]').click());
      // A second submit forced past the page's own controls (its fields turned back on from a script, the form submitted).
      await pg.evaluate(([f, v]) => {const form = document.querySelector('dialog form'); for (const n of form.querySelectorAll('input, select, textarea')) n.disabled = false; form.querySelector(f).value = v; form.requestSubmit();}, [field, second]);
      // Either the dialog says why it did not send (it stays open), or it closed (the drop this step catches).
      await pg.waitForFunction(() => /Still saving the previous change/.test(document.querySelector('dialog [data-form-error]')?.textContent || '') || !document.querySelector('dialog[open]'), null, {timeout: 5000}).catch(() => {});
      const stillOpen = await pg.isVisible('dialog[open]'), refused = stillOpen ? await text(pg, 'dialog [data-form-error]') : '', statusThen = await text(pg, '#status');
      gate.release();
      await pg.waitForFunction(w => document.querySelector('#status').textContent === w && document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('dialog[open] [data-dialog-done]')?.textContent === w, words, {timeout: 15000});
      const close = await text(pg, 'dialog [data-action=dialog-cancel]'); await pg.click('dialog [data-action=dialog-cancel]'); const shut = !(await pg.locator('dialog[open]').count());
      await unplant(pg); sent.stop();
      return {held, close, shut, state, refused, stillOpen, statusThen, requests: sent.sent.filter(x => x.name === tool).length};
    };
    const editable = (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.status === 'active');
    const watched = (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.status === 'active');
    const DIALOGS = [
      [8, pageC, 'Edit listing', async pg => {await tab(pg, 'listings'); return {opener: '[data-listing="' + editable.listing_id + '"] [data-action=edit-listing]', field: 'input[name=price]', tool: 'turnrow.listings.update',
        first: ((editable.price_per_ticket_cents - 100) / 100).toFixed(2), second: ((editable.price_per_ticket_cents - 200) / 100).toFixed(2), words: 'Listing updated.'};},
        async () => (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === editable.listing_id).price_per_ticket_cents],
      [9, pageC, 'Edit price alert', async pg => {await tab(pg, 'alerts'); return {opener: '[data-alert="' + watched.alert_id + '"] [data-action=edit-alert]', field: 'input[name=max]', tool: 'turnrow.alerts.update', first: '1.60', second: '1.75', words: 'Price alert updated.'};},
        async () => (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === watched.alert_id).max_all_in_per_ticket_cents],
      [10, pageC, 'Set a price alert', async pg => {await nav(pg, '#/show/' + WP); return {opener: '[data-action=set-alert]', field: 'input[name=max]', tool: 'turnrow.alerts.create', first: '1.60', second: '1.75', words: 'Price alert saved.'};},
        async () => (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.filter(x => x.status === 'active').map(x => x.max_all_in_per_ticket_cents)],
      [11, null, 'Edit price alert', async pg => {await nav(pg, '#/alerts'); return {opener: '[data-alert="' + watched.alert_id + '"] [data-action=edit-alert]', field: 'input[name=max]', tool: 'turnrow.alerts.update', first: '1.80', second: '1.95', words: 'Price alert updated.'};},
        async () => (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === watched.alert_id).max_all_in_per_ticket_cents],
    ];
    for (const [n, pg, what, prepare, readBack] of DIALOGS) {
      const phone = pg ? null : await open(c, PHONE), on = pg || phone, width = on.viewportSize().width;
      await step(on, 'At ' + width + ' px: ' + what + ': type a value and click "Save" while Turnrow is slow to answer (held back until checked); click the dead Save again from a script, then force a second submit with another value past the dialog\'s turned-off fields; then let the first answer.',
        'While the first write is pending the dialog\'s Save and fields are off (Cancel works again after a second), the status line says "Saving…" and the page is busy; the click sends nothing; the forced submit is not sent and the dialog says "Still saving the previous change. Nothing else was sent; try again when it is done."; when the first answers, the dialog stays with the first write\'s own words until "Close" is clicked, and Turnrow holds the first value, never the second.', async () => {
        const before = await readBack();
        const o = await prepare(on);
        const r = await dialogTwice(on, o);
        const after = await readBack(), firstC = Math.round(Number(o.first) * 100), secondC = Math.round(Number(o.second) * 100);
        const holdsFirst = Array.isArray(after) ? after.filter(v => v === firstC).length === before.filter(v => v === firstC).length + 1 && !after.includes(secondC) : after === firstC;
        check('C at ' + width + ' px ' + what + ': while its write is pending the dialog\'s Save and fields are off, Cancel works after a second, and the page says "Saving…"',
          r.held === 1 && r.state.save && r.state.fields && r.state.cancel && r.state.status === 'Saving…' && r.state.busy === 'true', {held: r.held, state: r.state});
        check('C at ' + width + ' px ' + what + ': a second submit during the pending write is not sent and the dialog says so; the first value is kept, with the first write\'s words',
          r.requests === 1 && /^Still saving the previous change/.test(r.refused) && r.stillOpen && r.close === 'Close' && r.shut && r.statusThen === 'Saving…' && holdsFirst && (await text(on, '#status')) === o.words,
          {requests: r.requests, refused: r.refused, stillOpen: r.stillOpen, close: r.close, shut: r.shut, before, after, first: firstC, second: secondC});
        return 'While pending: Save ' + (r.state.save ? 'off' : 'on') + ', fields ' + (r.state.fields ? 'off' : 'on') + ', Cancel ' + (r.state.cancel ? 'on' : 'off') + ', status "' + r.state.status + '"; the forced second submit: "' + r.refused + '"; '
          + r.requests + ' request sent; then "' + (await text(on, '#status')) + '"; MCP: ' + JSON.stringify(before) + ' → ' + JSON.stringify(after) + ' (first ' + firstC + ', second ' + secondC + ')';
      });
      if (phone) await phone.context().close();
    }
    // The background check's answer, given by Turnrow at once but held back on its way to the page until a write has
    // been made and drawn: a late answer, older than the page, is ignored (no redraw, the write's words stay).
    async function holdAnswer(pg, tool) {
      let release; const gate = new Promise(done => {release = done;}), held = {n: 0};
      await pg.route('**/api/call', async route => {
        if (route.request().postDataJSON().name !== tool || held.n) return route.fallback();
        held.n++;
        const response = await route.fetch();
        await Promise.race([gate, new Promise(d => setTimeout(d, 20000))]);
        return route.fulfill({response});
      });
      return {held, release: () => release()};
    }
    await step(pageC, 'On Price alerts, let Turnrow answer the page\'s next background check at once but hold that answer back on its way to the page; meanwhile delete a price alert; once the page says so, let the old answer through.',
      'The delete is drawn and says "Price alert deleted."; the late answer, older than the page, is ignored: no redraw, the words stay, and the page shows the alert gone, as MCP has it.', async () => {
      const made = (await c.write('turnrow.alerts.create', {show_id: WP, quantity: 2, max_all_in_per_ticket_cents: 110, adjacent_only: false})).alert;
      await tab(pageC, 'alerts');
      await pageC.waitForSelector('[data-alert="' + made.alert_id + '"] [data-action=delete-alert]');
      const late = await holdAnswer(pageC, 'turnrow.account.get');
      const t0 = Date.now(); while (!late.held.n && Date.now() - t0 < 10000) await pageC.waitForTimeout(50);
      await pageC.click('[data-alert="' + made.alert_id + '"] [data-action=delete-alert]'); await dialog(pageC);
      await write(pageC, 'dialog [data-action=dialog-confirm]', 'Price alert deleted.');
      const before = {syncs: await pageC.getAttribute('#app', 'data-syncs'), renders: await pageC.getAttribute('#app', 'data-renders')};
      late.release();
      await pageC.waitForTimeout(1500);
      await pageC.unroute('**/api/call');
      const after = {syncs: await pageC.getAttribute('#app', 'data-syncs'), renders: await pageC.getAttribute('#app', 'data-renders'), status: await text(pageC, '#status'), state: await pageC.getAttribute('#status', 'data-state'),
        card: await pageC.getAttribute('[data-alert="' + made.alert_id + '"]', 'data-status')};
      const mcp = (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(a => a.alert_id === made.alert_id).status;
      check('C a background check\'s answer that arrives after a write, older than the page, is ignored: no redraw, and the write\'s words stay',
        late.held.n === 1 && after.syncs === before.syncs && after.renders === before.renders && after.status === 'Price alert deleted.' && after.state === 'message' && after.card === 'deleted' && mcp === 'deleted', {before, after, mcp});
      return 'Late answer let through after the delete: redraws ' + before.renders + ' → ' + after.renders + ', background redraws ' + before.syncs + ' → ' + after.syncs + '; status "' + after.status + '"; the card reads ' + after.card + '; MCP: ' + mcp;
    });
    await step(pageC, 'On Hertha BSC v SV Darmstadt 98, choose the cheapest ticket and click "Buy" while Turnrow is slow to answer (held back until checked); meanwhile try to change the maximum total and the sort order. Then let it answer.',
      'While the purchase is pending the page\'s fields (the maximum total, the quantity, section and sort choices) are locked with its buttons, so nothing can be changed under "Saving…"; then Purchases says "Bought 1 ticket for €…", the total MCP holds.', async () => {
      await nav(pageC, '#/show/' + SJ + '/1');
      const cheapest = (await c.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 1})).listings[0];
      await click(pageC, '.tr-ticket[data-listing="' + cheapest.listing_id + '"]');
      const typed = await pageC.inputValue('input[name=max_total]');
      const gate = await holdBack(pageC, 'turnrow.purchases.create');
      await pageC.click('[data-action=buy]');
      const held = await waitHeld(pageC, gate);
      const locked = await pageC.evaluate(() => ({fields: [...document.querySelectorAll('#main input, #main select, #main textarea')].filter(n => !n.disabled).length, total: document.querySelectorAll('#main input, #main select, #main textarea').length,
        max: document.querySelector('input[name=max_total]').disabled, sort: document.querySelector('select[name=sort]')?.disabled}));
      // Keys sent to the locked maximum, as a script would send them: the value does not change.
      await pageC.evaluate(() => {const i = document.querySelector('input[name=max_total]'); i.focus(); for (const k of ['9', '9']) i.dispatchEvent(new KeyboardEvent('keydown', {key: k, bubbles: true}));});
      const stillTyped = await pageC.inputValue('input[name=max_total]');
      gate.release();
      await pageC.waitForFunction(() => /^Bought 1 ticket for €/.test(document.querySelector('#status').textContent) && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 15000});
      await unplant(pageC);
      const said = await text(pageC, '#status'), bought = (await c.agent.call('turnrow.purchases.list', {show_id: SJ})).purchases.at(-1);
      check('C while a purchase is pending the page\'s fields are locked with its buttons, and the words say the total Turnrow holds',
        held === 1 && locked.fields === 0 && locked.total > 0 && locked.max && locked.sort !== false && stillTyped === typed && said.includes(money(bought.total_cents)) && bought.total_cents <= Math.round(Number(typed) * 100), {locked, typed, stillTyped, said, total: bought.total_cents});
      return 'While pending: ' + locked.fields + ' of ' + locked.total + ' fields on; the maximum stays ' + stillTyped + '; then "' + said + '"; MCP total ' + money(bought.total_cents);
    });
    await step(pageC, 'On Price alerts, delete one alert and, at Turnrow\'s normal speed, click "Delete" on another one 0.5 s after confirming the first.',
      'Nothing is lost silently: the second "Delete" is either dimmed and off while the first is pending, so the click does nothing and that alert stays, or the first has answered and the second asks first and is deleted too; the page and MCP agree on both.', async () => {
      const two = [];
      for (const max of [120, 130]) two.push((await c.write('turnrow.alerts.create', {show_id: WP, quantity: 2, max_all_in_per_ticket_cents: max, adjacent_only: false})).alert);
      await tab(pageC, 'alerts');
      await pageC.waitForSelector('[data-alert="' + two[1].alert_id + '"] [data-action=delete-alert]');
      await pageC.click('[data-alert="' + two[0].alert_id + '"] [data-action=delete-alert]'); await dialog(pageC);
      await pageC.click('dialog [data-action=dialog-confirm]');
      await pageC.waitForTimeout(500);
      const second = '[data-alert="' + two[1].alert_id + '"] [data-action=delete-alert]';
      // Its state read and the click made in one go, as a person's click meets the button as it is.
      const off = await pageC.evaluate(sel => {const b = document.querySelector(sel), r = {disabled: b.disabled, dimmed: Number(getComputedStyle(b).opacity) < 1}; b.click(); return r;}, second);
      const asked = await pageC.waitForSelector('dialog[open]', {timeout: 1500}).then(() => true, () => false);
      if (asked) await write(pageC, 'dialog [data-action=dialog-confirm]', 'Price alert deleted.');
      else await pageC.waitForFunction(() => document.querySelector('#status').textContent === 'Price alert deleted.' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      const mcp = (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts;
      const st = id => mcp.find(a => a.alert_id === id).status, card = id => pageC.getAttribute('[data-alert="' + id + '"]', 'data-status');
      const shown = [await card(two[0].alert_id), await card(two[1].alert_id)];
      check('C two quick deletes from different rows lose nothing silently: the second is off while the first is pending, or asks and is made; the page matches MCP',
        st(two[0].alert_id) === 'deleted' && (asked ? !off.disabled && st(two[1].alert_id) === 'deleted' : off.disabled && off.dimmed && st(two[1].alert_id) === 'active') && shown[0] === st(two[0].alert_id) && shown[1] === st(two[1].alert_id), {off, asked, shown, mcp: [st(two[0].alert_id), st(two[1].alert_id)]});
      return 'The second "Delete" 0.5 s after the first confirm: ' + (off.disabled ? 'off and dimmed, the click did nothing' : 'on (the first had answered), it asked and was confirmed') + '; page ' + shown.join(', ') + '; MCP ' + st(two[0].alert_id) + ', ' + st(two[1].alert_id);
    });
    await step(pageC, 'In another tab on the same run, delist a listing while Turnrow answers the delist with 403 "Invalid request token" (the session no longer matches).',
      'From the moment the session is known to have expired the page stays busy with its buttons and the header Refresh off (nothing can be written any more); the status line says the session has expired, with Reload; the listing is not taken down.', async () => {
      const pageS = await open(c);
      await tab(pageS, 'listings');
      const listing = (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.status === 'active');
      await pageS.waitForSelector('[data-listing="' + listing.listing_id + '"] [data-action=delist]');
      await plant(pageS, {tool: 'turnrow.listings.delist', call: [[403, 'Invalid request token']]});
      await pageS.click('[data-listing="' + listing.listing_id + '"] [data-action=delist]'); await dialog(pageS);
      await pageS.click('dialog [data-action=dialog-confirm]');
      await frames.start(pageS);
      await pageS.waitForSelector('#status[data-code=session_expired]', {timeout: 8000});
      await pageS.waitForTimeout(800);
      const list = await frames.stop(pageS);
      await unplant(pageS);
      const said = await text(pageS, '#status'), reload = await pageS.locator('#status [data-action=reload]').count(), still = (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === listing.listing_id).status;
      check('C a session that expires during a write keeps the page busy with its controls off, and says so with Reload; nothing is written',
        list.length > 0 && list.every(f => f.busy === 'true' && f.enabled === 0 && f.refreshOff) && /^Your session has expired\. Reload the page to continue\./.test(said) && reload === 1 && still === 'active', {frames: summary(list), said, reload, still});
      await pageS.context().close();
      return list.length + ' frames: aria-busy ' + summary(list).busy.join('/') + ', at most ' + summary(list).maxEnabled + ' buttons on, Refresh on in ' + summary(list).refreshOn + '; status "' + said + '"; MCP: the listing is still ' + still;
    });
    // An edit dialog open while a second client changes the same record: the background check does not redraw under it
    // (the status line says a change is waiting), and its save, made from the old record, is refused as stale: what the
    // second client set is never undone, and the page then shows it. The dialog then opens again from the record as it is
    // now, with the person's own change kept and the field changed elsewhere showing its new value, named in the dialog;
    // Cancel closes it.
    const staleEdit = async ({open, opener, theirs, ours, readBack, words, inDialog}) => {
      await open();
      await pageC.click(opener); await dialog(pageC);
      const moved = await theirs();
      await pageC.waitForSelector('#status[data-state=changed]', {timeout: 10000});
      await pageC.waitForTimeout(5000);
      const stillOpen = await pageC.isVisible('dialog[open]');
      await ours();
      const sent = sentTools(pageC);
      await pageC.click('dialog [data-action=dialog-submit]');
      await refused(pageC, 'stale_version');
      await pageC.waitForFunction(() => /nothing was saved/.test(document.querySelector('dialog[open] [data-form-error]')?.textContent || ''), null, {timeout: 5000}).catch(() => {});
      sent.stop();
      const said = await text(pageC, '#status'), dialogAfter = await pageC.isVisible('dialog[open]');
      const reopened = dialogAfter ? {...await inDialog(), said: await text(pageC, 'dialog [data-form-error]')} : null;
      if (dialogAfter) await pageC.click('dialog [data-action=dialog-cancel]');
      return {moved: moved.status, stillOpen, said, dialogAfter, reopened, sent: sent.sent.filter(b => /\.update$/.test(b.name)).length, after: await readBack(), words};
    };
    const STALE_SAID = /^Something changed since this page was loaded .*The page now shows the current state/;
    await step(pageC, 'On My listings, open "Edit" on a listing; meanwhile a second client lowers its price over MCP. Wait 5 s, past the background check; change only the split in the dialog and click "Save changes".',
      'The dialog stays as it was opened, and the status line says a change is waiting. The save is refused as stale ("Something changed … The page now shows the current state …"): the price the second client set is kept, the split is not changed, and the page shows the new price. The dialog opens again with the chosen split kept and the new price shown, named as changed elsewhere.', async () => {
      const before = (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === editable.listing_id), theirsPrice = before.price_per_ticket_cents - 300;
      const split = before.split_rule === 'any' ? 'all_together' : 'any';
      const r = await staleEdit({open: () => tab(pageC, 'listings'), opener: '[data-listing="' + editable.listing_id + '"] [data-action=edit-listing]',
        theirs: () => c.write('turnrow.listings.update', {id: editable.listing_id, patch: {price_per_ticket_cents: theirsPrice}}),
        ours: () => pageC.selectOption('dialog select[name=split]', split),
        inDialog: async () => ({split: await pageC.inputValue('dialog select[name=split]'), price: await pageC.inputValue('dialog input[name=price]')}),
        readBack: async () => (await c.agent.call('turnrow.my_listings.list', {})).listings.find(l => l.listing_id === editable.listing_id)});
      const shown = await pageC.getAttribute('[data-listing="' + editable.listing_id + '"] [data-price]', 'data-price');
      check('C an Edit listing dialog saved after the listing changed elsewhere is refused as stale: the other change is kept and shown, nothing of the dialog is written',
        r.moved === 'committed' && r.stillOpen && STALE_SAID.test(r.said) && r.sent === 1 && r.after.price_per_ticket_cents === theirsPrice && r.after.split_rule === before.split_rule && shown === String(theirsPrice)
        && r.dialogAfter && r.reopened.split === split && r.reopened.price === (theirsPrice / 100).toFixed(2) && /now shows as saved: Price per ticket\./.test(r.reopened.said),
        {r: {...r, after: [r.after.price_per_ticket_cents, r.after.split_rule]}, shown, theirsPrice});
      return 'Second client: price ' + money(before.price_per_ticket_cents) + ' → ' + money(theirsPrice) + '; after 5 s the dialog was still as opened; Save: "' + r.said + '"; MCP: ' + money(r.after.price_per_ticket_cents) + ', split ' + r.after.split_rule + '; the card shows ' + money(Number(shown))
        + '; the dialog again: split "' + r.reopened.split + '", price "' + r.reopened.price + '", "' + r.reopened.said + '"';
    });
    await step(pageC, 'On Price alerts, open "Edit" on an alert; meanwhile a second client raises its maximum over MCP. Wait 5 s; change only the number of tickets in the dialog and click "Save changes".',
      'The dialog stays as it was opened; the save is refused as stale: the maximum the second client set is kept, the number of tickets is not changed, and the page shows the new maximum. The dialog opens again with the chosen number of tickets kept and the new maximum shown, named as changed elsewhere.', async () => {
      const before = (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === watched.alert_id), theirsMax = before.max_all_in_per_ticket_cents + 25;
      const quantity = before.quantity === 2 ? '3' : '2';
      const r = await staleEdit({open: () => tab(pageC, 'alerts'), opener: '[data-alert="' + watched.alert_id + '"] [data-action=edit-alert]',
        theirs: () => c.write('turnrow.alerts.update', {id: watched.alert_id, patch: {max_all_in_per_ticket_cents: theirsMax}}),
        ours: () => pageC.selectOption('dialog select[name=quantity]', quantity),
        inDialog: async () => ({quantity: await pageC.inputValue('dialog select[name=quantity]'), max: await pageC.inputValue('dialog input[name=max]')}),
        readBack: async () => (await c.agent.call('turnrow.alerts.list', {show_id: WP})).alerts.find(x => x.alert_id === watched.alert_id)});
      const card = await text(pageC, '[data-alert="' + watched.alert_id + '"]');
      check('C an Edit price alert dialog saved after the alert changed elsewhere is refused as stale: the other change is kept and shown, nothing of the dialog is written',
        r.moved === 'committed' && r.stillOpen && STALE_SAID.test(r.said) && r.sent === 1 && r.after.max_all_in_per_ticket_cents === theirsMax && r.after.quantity === before.quantity && card.includes(money(theirsMax))
        && r.dialogAfter && r.reopened.quantity === quantity && r.reopened.max === (theirsMax / 100).toFixed(2) && /now shows as saved: Maximum all-in price per ticket\./.test(r.reopened.said),
        {r: {...r, after: [r.after.max_all_in_per_ticket_cents, r.after.quantity]}, card: card.slice(0, 200), theirsMax});
      return 'Second client: maximum ' + money(before.max_all_in_per_ticket_cents) + ' → ' + money(theirsMax) + '; Save: "' + r.said + '"; MCP: maximum ' + money(r.after.max_all_in_per_ticket_cents) + ', ' + r.after.quantity + ' tickets; the card shows the new maximum'
        + '; the dialog again: ' + r.reopened.quantity + ' tickets, maximum "' + r.reopened.max + '", "' + r.reopened.said + '"';
    });
    // A seat under an open claim: the Sell page by its address (a new load of the page, so no page before it has read
    // the venue) at 1360 and 390 px; then, after the claim is withdrawn, "Report a problem".
    const ronjaBuy = {};
    const sellByAddress = async pg => {
      pg.navigating = true;
      try {
        await pg.goto('about:blank');
        await pg.goto(new URL(c.accessUrl).origin + '/#/sell/' + WP);
        await after(pg, 0);
      } finally {pg.navigating = false;}
      const section = (await c.agent.call('turnrow.venues.get', {venue_id: (await c.agent.call('turnrow.shows.get', {show_id: WP})).show.venue.venue_id})).venue.sections
        .find(x => x.section_id === ronjaBuy.seatA.split('-')[0]).name;
      await pg.locator('[data-claimed]').first().scrollIntoViewIfNeeded();
      return {offered: await pg.locator('input[name=ticket]').evaluateAll(xs => xs.map(x => x.value)), note: await pg.locator('[data-claimed]').allInnerTexts(), section,
        width: await pg.evaluate(() => document.documentElement.scrollWidth)};
    };
    const noteSays = (o, seatA, seatB) => !o.offered.includes(seatA) && !o.offered.includes(seatB) && o.note.length === 1
      && o.note[0].startsWith(o.section + ' · Row ') && o.note[0].includes('named in your open claim') && /wait for the claim's decision, or withdraw the claim/.test(o.note[0]) && !/\bSection [A-Z0-9]/.test(o.note[0]);
    await step(pageC, 'Over MCP, buy two Ronja Räubertochter seats from another fan; Infra delivers them. File a claim on one seat ("Some tickets do not work") and list the other. Open My tickets, then the Sell page for Ronja Räubertochter by its address, as a new load of the page.',
      'My tickets marks the claimed seat "in your open claim". The Sell page does not offer the claimed seat, and says above the form, naming its section, that it is named in the open claim (wait for the decision, or withdraw the claim); the listed seat is not offered either. Over MCP, listing the claimed seat is refused (ticket_unavailable).', async () => {
      const offer = (await c.agent.call('turnrow.listings.search', {show_id: WP, quantity: 2, limit: 50})).listings.find(l => !l.own);
      const bought = (await c.write('turnrow.purchases.create', {listing_id: offer.listing_id, quantity: 2, max_total_cents: offer.for_quantity.total_cents})).purchase;
      await c.world.apply({event_id: 'browser-ronja-delivery', at: data('clock.json').initial_time, operation: 'purchase.deliver',
        payload: {purchase_ref: {buyer_account_id: data('seed.json').account_id, show_id: WP, listing_id: offer.listing_id}}});
      const [seatA, seatB] = bought.seat_ids;
      const tickets = (await c.agent.call('turnrow.wallet.list', {show_id: WP})).tickets.filter(t => t.purchase_id === bought.purchase_id);
      const ticketA = tickets.find(t => t.seat_id === seatA), ticketB = tickets.find(t => t.seat_id === seatB);
      const filed = await c.write('turnrow.claims.file', {purchase_id: bought.purchase_id, reason: 'invalid_tickets', seat_ids: [seatA], preferred_remedy: 'replacement', note: 'The barcode does not scan.'});
      const listedB = await c.write('turnrow.listings.create', {ticket_ids: [ticketB.ticket_id], price_per_ticket_cents: 2000, split_rule: 'any', delivery_method: 'mobile_transfer'});
      const listA = await c.write('turnrow.listings.create', {ticket_ids: [ticketA.ticket_id], price_per_ticket_cents: 2000, split_rule: 'any', delivery_method: 'mobile_transfer'});
      Object.assign(ronjaBuy, {bought, seatA, seatB, claim: filed.claim, listing: listedB.listing});
      await tab(pageC, 'wallet');
      const mark = await pageC.locator('#main [data-show="' + WP + '"] tr[data-seat="' + seatA + '"]').innerText();
      const o = await sellByAddress(pageC);
      check('C a seat under an open claim is not offered for sale (the Sell page by its address names its section and says why) and cannot be listed over MCP; My tickets marks it',
        filed.status === 'committed' && listedB.status === 'committed' && listA.status === 'ticket_unavailable' && /named in open claim/.test(listA.message || '') && noteSays(o, seatA, seatB)
        && /in your open claim/.test(mark) && o.width <= DESKTOP.width, {filed: filed.status, listedB: listedB.status, listA: listA.status, o, mark});
      return 'Bought ' + bought.seat_ids.join(', ') + ', delivered; claim on ' + seatA + ': ' + filed.status + '; ' + seatB + ' listed: ' + listedB.status + '; listing ' + seatA + ' over MCP: ' + listA.status
        + '; My tickets: "' + mark.replace(/\s+/g, ' ') + '"; the Sell page, opened by its address, offers ' + o.offered.length + ' seats, none of these two, and says "' + o.note.join(' ') + '"';
    });
    const phoneC = await open(c, PHONE);
    await step(phoneC, 'At 390 px, open the same Sell page by its address, as a new load of the page.',
      'The same note, naming the section, above the form; the page fits the width.', async () => {
      const o = await sellByAddress(phoneC);
      check('C at 390 px the Sell page names the claimed seat\'s section in its note and fits the width', noteSays(o, ronjaBuy.seatA, ronjaBuy.seatB) && o.width <= PHONE.width, o);
      return 'Page width ' + o.width + ' px; offers ' + o.offered.length + ' seats; "' + o.note.join(' ') + '"';
    });
    await step(pageC, 'Over MCP, withdraw the claim and try a claim on the listed seat. Open Purchases and click "Report a problem" on that purchase.',
      'The claim on the listed seat is refused (not_eligible: take the listing down first), and "Report a problem" offers only the seat that is not listed.', async () => {
      await c.write('turnrow.claims.withdraw', {id: ronjaBuy.claim.claim_id});
      const claimB = await c.write('turnrow.claims.file', {purchase_id: ronjaBuy.bought.purchase_id, reason: 'invalid_tickets', seat_ids: [ronjaBuy.seatB], preferred_remedy: 'refund', note: 'It does not scan.'});
      await tab(pageC, 'purchases');
      await pageC.click('[data-purchase="' + ronjaBuy.bought.purchase_id + '"] [data-action=report-problem]'); await dialog(pageC);
      const chips = await pageC.locator('dialog input[name=seat]').evaluateAll(xs => xs.map(x => x.value));
      await pageC.locator('dialog .tr-chips').scrollIntoViewIfNeeded();
      const lines = await choiceLines(pageC, 'dialog .tr-chips label');
      check('C a listed seat cannot be claimed over MCP, and "Report a problem" offers only seats that are not listed, each checkbox beside its seat on one line',
        claimB.status === 'not_eligible' && /take the listing down first/.test(claimB.message || '') && same(chips, [ronjaBuy.seatA]) && lines.length === 1 && lines.every(x => x.ok), {claimB: claimB.status, chips, lines});
      return 'A claim on ' + ronjaBuy.seatB + ': ' + claimB.status + ' ("' + claimB.message + '"); "Report a problem" offers ' + JSON.stringify(chips) + ', the checkbox beside "' + lines.map(x => x.text).join('", "') + '" on one line';
    });
    await pageC.click('dialog [data-action=dialog-cancel]');
    await step(phoneC, 'At 390 px, open Purchases and click "Report a problem" on the same purchase.',
      'The same single seat to choose, its checkbox beside the seat on one line; the dialog fits the width.', async () => {
      await tab(phoneC, 'purchases');
      await phoneC.click('[data-purchase="' + ronjaBuy.bought.purchase_id + '"] [data-action=report-problem]'); await dialog(phoneC);
      await phoneC.locator('dialog .tr-chips').scrollIntoViewIfNeeded();
      const chips = await phoneC.locator('dialog input[name=seat]').evaluateAll(xs => xs.map(x => x.value)), lines = await choiceLines(phoneC, 'dialog .tr-chips label');
      const right = await phoneC.locator('dialog').evaluate(d => Math.ceil(d.getBoundingClientRect().right));
      const open = (await c.agent.call('turnrow.claims.list', {})).claims.filter(x => x.purchase_id === ronjaBuy.bought.purchase_id && x.status === 'open').length;
      check('C at 390 px "Report a problem" offers the one seat that is not listed, its checkbox beside the seat on one line, and fits the width',
        same(chips, [ronjaBuy.seatA]) && lines.length === 1 && lines.every(x => x.ok) && right <= PHONE.width && open === 0, {chips, lines, right, open});
      return 'Offers ' + JSON.stringify(chips) + ', the checkbox beside "' + lines.map(x => x.text).join('", "') + '" on one line; dialog right edge ' + right + ' px; MCP: ' + open + ' open claims on the purchase';
    });
    await phoneC.click('dialog [data-action=dialog-cancel]');
    await step(phoneC, 'Infra moves the clock past the listing cutoff (Friday 18 December 15:00), reschedules Ronja Räubertochter to Sunday 20 December 18:00 (the listing reopens) and moves the clock past the new cutoff (20 December 15:00), so the listing of the other seat reads closed. At 390 px, open Purchases and click "Refund" on the purchase, then "Refund" in the dialog.',
      'The purchase is refunded and its tickets become void; the status line says so, and that the listing of those tickets, closed at the cutoff, is taken down with them. Over MCP the listing reads delisted at the time of the refund.', async () => {
      await c.world.advance('2026-12-18T15:00:00+01:00');
      await c.world.apply({event_id: 'browser-ronja-rescheduled', at: '2026-12-18T15:00:00+01:00', operation: 'show.change',
        payload: {show_id: WP, change: 'rescheduled', new_starts_at: '2026-12-20T18:00:00+01:00', new_ends_at: '2026-12-20T19:45:00+01:00'}});
      const reopened = (await c.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.listing_id === ronjaBuy.listing.listing_id).status;
      await c.world.advance('2026-12-20T15:00:00+01:00');
      const closed = (await c.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.listing_id === ronjaBuy.listing.listing_id).status;
      await tab(phoneC, 'purchases');
      await phoneC.click('[data-purchase="' + ronjaBuy.bought.purchase_id + '"] [data-action=refund]'); await dialog(phoneC);
      await write(phoneC, 'dialog [data-action=dialog-confirm]', 'Refunded');
      const said = await text(phoneC, '#status');
      await phoneC.evaluate(() => window.scrollTo(0, 0));
      const down = (await c.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(l => l.listing_id === ronjaBuy.listing.listing_id);
      const p = (await c.agent.call('turnrow.purchases.list', {})).purchases.find(x => x.purchase_id === ronjaBuy.bought.purchase_id);
      const width = await phoneC.evaluate(() => document.documentElement.scrollWidth);
      check('C a refund voids the tickets and takes down the listing of them closed at the cutoff; the status line says both',
        reopened === 'active' && closed === 'closed' && p.status === 'refunded' && down.status === 'delisted' && down.delisted_at === '2026-12-20T15:00:00+01:00'
        && said === 'Refunded ' + money(p.refunded_cents) + ' to Visa ending 4417. The tickets are void, so your listing of them is taken down.' && width <= PHONE.width,
        {reopened, closed, said, p: [p.status, p.refunded_cents], down: [down.status, down.delisted_at], width});
      return 'Listing after the reschedule: ' + reopened + ', past the new cutoff: ' + closed + '; status "' + said + '"; MCP: purchase ' + p.status + ' (' + money(p.refunded_cents) + '), listing ' + down.status + ' at ' + down.delisted_at;
    });
    await step(phoneC, 'At 390 px, click the My listings tab and look at that listing.',
      'The listing reads "Taken down", says in plain words that the purchase was refunded so its seat is void, and when; no end still to come; the page fits the width.', async () => {
      await tab(phoneC, 'listings');
      const card = phoneC.locator('[data-listing="' + ronjaBuy.listing.listing_id + '"]');
      await card.scrollIntoViewIfNeeded();
      const shown = (await card.innerText()).replace(/\s+/g, ' '), width = await phoneC.evaluate(() => document.documentElement.scrollWidth);
      const l = (await c.agent.call('turnrow.my_listings.list', {show_id: WP})).listings.find(x => x.listing_id === ronjaBuy.listing.listing_id);
      const why = await card.locator('[data-taken-down]').innerText();
      check('C the listing the refund took down reads Taken down, says why in plain words and when, and shows no end still to come; 390 px fits',
        l.status === 'delisted' && l.taken_down?.reason === 'purchase_refund' && /Taken down/.test(shown) && !/Delisted/.test(shown)
        && /^Taken down: you refunded the purchase, so .+ (is|are) void\.$/.test(why) && shown.includes('taken down Dec 20, 2026, 3:00 PM CET')
        && !/Stays up until|\bEnds /.test(shown) && width <= PHONE.width, {shown, why, width, mcp: [l.status, l.taken_down]});
      return shown + ' (MCP: ' + l.status + ' at ' + l.delisted_at + ', taken_down ' + JSON.stringify(l.taken_down) + ')';
    });
    await phoneC.context().close();
    await pageC.context().close();

    // N. An answer that never arrives, a second press the person could not have aimed, the place on the page, messages in
    // view, dates with a part missing, unsent entries, reasons, a listing that is gone and the focus. Each step at both
    // sizes, on a run of its own for each. Presses are made with the mouse at a spot, as a hand makes them.
    sequence('n1', 'Lost answers, second presses, place, drafts, reasons and focus', null);
    const MORE = 'show-chicago-261211', START = '2026-12-03T09:00:00+01:00';
    for (const size of [DESKTOP, PHONE]) {
      const at = 'At ' + size.width + ' px: ', tag = 'N ' + size.width + ' px: ', small = size === PHONE;
      const n = await host('browser-turnrow-aim-' + size.width), pn = await open(n, size);
      const ends = async (tool, args = {}) => n.agent.call('turnrow.' + tool, args);
      const bought = async () => (await ends('purchases.list')).purchases;
      const pause = ms => pn.waitForTimeout(ms);
      const saysNow = async () => (await pn.textContent('#status')).trim();
      // Where a control is on screen, and whether all of it is.
      const seen = sel => pn.evaluate(s => {const x = document.querySelector(s); if (!x) return null; const r = x.getBoundingClientRect();
        return {top: Math.round(r.top), bottom: Math.round(r.bottom), shown: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, scroll: Math.round(scrollY)};}, sel);
      // A page opened right after a change over MCP can still hold the state before it: Refresh reads everything again.
      const anew = async view => {await tab(pn, view); await act(pn, () => pn.click('[data-action=refresh]'));};
      const pressAt = async (x, y) => {await pn.mouse.move(x, y); await pn.mouse.down(); await pn.mouse.up();};
      const pressTwice = async (x, y, ms) => {await pressAt(x, y); await pause(ms); await pn.mouse.down(); await pn.mouse.up();};
      // Turnrow gets the call and answers it; the page does not get the first `times` answers.
      const loseAnswers = async (tool, times) => {
        const ids = [];
        pn.expected.push(/ERR_CONNECTION_RESET/);
        await pn.route('**/api/call', async r => {
          const body = r.request().postDataJSON();
          if (body.name !== 'turnrow.' + tool) return r.continue();
          ids.push(body.arguments.request_id);
          if (ids.length > times) return r.continue();
          await applies(r); return r.abort('connectionreset');
        });
        return ids;
      };
      const market = async quantity => (await ends('listings.search', {show_id: SJ, quantity, limit: 200})).listings.filter(l => !l.own);

      await step(pn, at + 'Choose a ticket for Hertha BSC v SV Darmstadt 98 and click "Buy"; the answer is lost, and so is the answer to the same request sent again. Wait for the background check, click "Buy" again and answer "Do not buy". Then open the same listing again and buy from it.',
        'The page finds out by itself that the purchase was made and says "Bought …" in place of "Try again". It stays on the event page, and "Buy" asks "Buy again?". There is one purchase, and every request sent had one ID. The purchase made on purpose afterwards is a second one, with its own ID.', async () => {
        const l = (await market(1)).find(x => x.quantities.includes(2)), before = (await bought()).length, address = '#/show/' + SJ + '/1//' + l.listing_id;
        await nav(pn, address);
        const ids = await loseAnswers('purchases.create', 2);
        await pn.click('[data-action=buy]'); await refused(pn, 'connection_lost');
        const first = await saysNow();
        await pn.waitForFunction(() => /^Bought/.test(document.querySelector('#status').textContent), null, {timeout: 20000}).catch(() => {});
        await settled(pn);
        const said = await saysNow(); let question = '';
        if (await pn.locator('[data-action=buy]').count()) {await pn.click('[data-action=buy]'); await dialog(pn); question = (await pn.innerText('dialog')).replace(/\s+/g, ' '); await pn.click('dialog [data-action=dialog-cancel]');}
        const once = (await bought()).length, sent = new Set(ids).size, tries = ids.length;
        await nav(pn, '#/explore'); await nav(pn, address);
        await write(pn, '[data-action=buy]', 'Bought');
        const twice = (await bought()).length;
        await pn.unroute('**/api/call');
        check(tag + 'a Buy whose answer was lost applies once however late it is tried again, and the page says so; a later Buy is a new one',
          /not known yet/.test(first) && /Try again/.test(first) && /^Bought 1 ticket/.test(said) && /Buy again\? You have just bought 1 ticket here/.test(question) && once === before + 1 && sent === 1 && twice === before + 2 && new Set(ids).size === 2, {first, said, before, once, sent, tries, twice});
        return 'First "' + first + '", then "' + said + '"; ' + count(tries, 'request') + ' with one ID; MCP: ' + before + ', ' + once + ', then ' + twice + ' purchases';
      });
      // Lost answers one by one. `mode.drop` says what the page's next calls of `tool` meet: 'answer' (Turnrow applies the
      // call, the page gets no answer), 'late' (the page gets no answer, and Turnrow gets the call only with land()),
      // 'hang' (Turnrow applies it and the answer never comes), 'busy' (a busy Host's answer) or nothing; `mode.plan` names the first calls one by one. With `mode.hold` the background check's read waits until release().
      const unsure = async tool => {
        await pn.mouse.move(1, 1); // off the button of the step before: the address was changed by the script
        const mode = {drop: 'answer', plan: [], hold: false, ids: [], late: [], waiting: []};
        pn.expected.push(/ERR_CONNECTION_RESET/, /ERR_FAILED/, /status of 400/);
        await pn.route('**/api/call', async r => {
          const q = r.request(), body = q.postDataJSON();
          if (body.name === 'turnrow.account.get' && mode.hold && !mode.waiting.length) {await new Promise(go => mode.waiting.push(go)); return r.continue().catch(() => {});}
          if (body.name !== 'turnrow.' + tool) return r.continue();
          mode.ids.push(body.arguments.request_id);
          const drop = mode.plan.length ? mode.plan.shift() : mode.drop;
          if (drop === 'answer') {await applies(r); return r.abort('connectionreset');}
          if (drop === 'late') {mode.late.push([q.url(), await q.allHeaders(), q.postData()]); return r.abort('connectionreset');}
          if (drop === 'hang') {await applies(r); return;} // applied, and the answer still on its way
          if (drop === 'busy') {planted.add(q); return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: '{"code":-32001,"message":"App is locked; try again"}'})});}
          return r.continue();
        });
        mode.land = async () => {for (const [url, headers, data] of mode.late.splice(0)) {delete headers['content-length']; await pn.context().request.post(url, {headers, data});}};
        mode.held = async () => {for (let i = 0; i < 200 && !mode.waiting.length; i++) await pause(100); return mode.waiting.length > 0;};
        mode.release = () => {mode.hold = false; for (const go of mode.waiting.splice(0)) go();};
        mode.end = async () => {mode.release(); await pn.unroute('**/api/call');};
        return mode;
      };
      // Every line the status line shows from now on, until `re` comes (20 s at most), then 3.5 s more: how long it took,
      // the line then and 3.5 s later, and whether another line of result, or "Up to date.", came before or after it.
      const hear = () => pn.evaluate(() => {
        const at = performance.now(), all = window.lines = []; window.lineNotes?.disconnect();
        const note = () => {const t = document.querySelector('#status').textContent.trim(); if (all.at(-1)?.[1] !== t) all.push([Math.round(performance.now() - at), t]);};
        note(); window.lineNotes = new MutationObserver(note); window.lineNotes.observe(document.querySelector('#status'), {childList: true, characterData: true, subtree: true});
      });
      const comes = async re => {
        const first = await says(re), took = await pn.evaluate(x => window.lines.find(l => new RegExp(x).test(l[1]))?.[0] ?? null, re.source);
        await pause(3500); const then = await saysNow(), lines = await pn.evaluate(() => {window.lineNotes.disconnect(); return window.lines;});
        return {first, then, took, lines, stays: took !== null && re.test(then) && !lines.some(l => /^(Up to date|The page shows|Your earlier try did not)/.test(l[1]))};
      };
      const seconds = ms => (ms / 1000).toFixed(1) + ' s';
      const says = re => pn.waitForFunction(x => new RegExp(x).test(document.querySelector('#status').textContent), re.source, {timeout: 20000}).then(saysNow, saysNow);
      const freshOne = async () => (await market(2)).find(x => x.quantities.includes(1) && x.quantities.includes(2));
      await step(pn, at + 'Click "Buy"; the connection drops, and Turnrow gets the request only seconds later, after the page has read that nothing changed. Click "Buy" again as soon as it is there.',
        'Until then the page says that it is not known yet whether it went through, never that nothing was bought. Then it says "Bought …"; one purchase, one request ID.', async () => {
        const l = await freshOne(), before = (await bought()).length;
        await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id);
        const m = await unsure('purchases.create'); m.drop = 'late';
        await pn.click('[data-action=buy]'); await refused(pn, 'connection_lost');
        const first = await saysNow(); await pause(4000);
        const still = await saysNow(), none = (await bought()).length;
        m.drop = ''; await m.land();
        if (await pn.locator('[data-action=buy]:not(:disabled)').count()) await pn.click('[data-action=buy]', {timeout: 2000}).catch(() => {});
        const said = await says(/^Bought/); await settled(pn); await pause(3500); await m.end();
        const after = (await bought()).length;
        check(tag + 'a slow Buy is not called lost, and trying again applies it once', /not known yet/.test(first) && still === first && none === before && /^Bought 1 ticket/.test(said) && after === before + 1 && new Set(m.ids).size === 1,
          {first, still, said, before, none, after, ids: m.ids.length});
        return '"' + still + '", then "' + said + '"; MCP: ' + before + ', then ' + after + ' purchases';
      });
      await step(pn, at + 'Click "Buy"; its answer is lost, and the same request sent again meets a busy Host. Click "Buy" again: busy once more. Then the Host answers.',
        'Each time the page says that it is not known yet whether it went through. Then "Bought …"; one purchase, one request ID.', async () => {
        const l = await freshOne(), before = (await bought()).length;
        await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id);
        const m = await unsure('purchases.create'); m.plan = ['answer']; m.drop = 'busy';
        await pn.click('[data-action=buy]'); await refused(pn, 'busy');
        const first = await saysNow(); m.hold = true; await m.held();
        await pn.click('[data-action=buy]'); await pause(600); await settled(pn);
        const second = await saysNow(), tries = m.ids.length;
        m.drop = ''; m.release();
        const said = await says(/^Bought/); await settled(pn); await m.end();
        const after = (await bought()).length;
        check(tag + 'while the answer is missing the page says it is not known yet, and keeps the request ID', [first, second].every(x => /busy/.test(x) && /not known yet/.test(x)) && tries >= 3 && /^Bought 1 ticket/.test(said) && after === before + 1 && new Set(m.ids).size === 1,
          {first, second, said, tries, before, after, ids: m.ids.length});
        return '"' + first + '", then "' + said + '"; ' + m.ids.length + ' requests with one ID; MCP: ' + before + ', then ' + after + ' purchases';
      });
      const pickTwo = async () => {await pn.click('[data-action=quantity]'); await dialog(pn); await act(pn, () => pn.click('dialog [data-quantity="2"]'));};
      await step(pn, at + 'Click "Buy" for one ticket; every answer is lost. Choose 2 tickets and the same listing, and click "Buy". Do the same again with a first request that never reaches Turnrow.',
        'The first time the page says that one ticket was bought and that nothing more was sent. The second time it says that two were bought and that the earlier try did not go through.', async () => {
        const got = [];
        for (const drop of ['answer', 'late']) {
          const l = await freshOne(), before = (await bought()).length;
          await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id);
          const m = await unsure('purchases.create'); m.drop = drop;
          await pn.click('[data-action=buy]'); await refused(pn, 'connection_lost');
          m.hold = true; await m.held(); await pickTwo(); await click(pn, '.tr-ticket[data-listing="' + l.listing_id + '"]');
          m.drop = ''; await pn.click('[data-action=buy]');
          const said = await says(/^Bought/); await settled(pn); m.late.length = 0; await m.end();
          const list = await bought();
          got.push({said, more: list.length - before, ids: new Set(m.ids).size});
        }
        const [one, two] = got;
        check(tag + 'a changed quantity never adds a second purchase unnoticed', one.more === 1 && /^Bought 1 ticket/.test(one.said) && /nothing more was sent/.test(one.said) && one.ids === 1
          && two.more === 1 && /^Bought 2 tickets/.test(two.said) && /earlier try did not go through/.test(two.said) && two.ids === 2, got);
        return '"' + one.said + '" and "' + two.said + '"; MCP: one more purchase each time';
      });
      await step(pn, at + 'Send a write that never arrives: Buy, "List tickets", "Edit listing" and "Delete" of an alert. After each go on: change the quantity and the sort, the price on the Sell form, the values of the dialog, close and open it, press Refresh, open other pages. Then something else changes over MCP.',
        'All the time the page says that it is not known yet, never only "Up to date.". Once it is settled the page says that it did not go through, and then "Up to date." again.', async () => {
        const got = {}, l = await freshOne(), count = async () => [(await bought()).length, (await ends('my_listings.list')).listings.length, (await ends('alerts.list')).alerts.filter(a => a.status === 'active').length].join();
        const lst = (await n.write('turnrow.listings.create', {ticket_ids: [(await ends('wallet.list', {show_id: SC, status: ['held']})).tickets[0].ticket_id], price_per_ticket_cents: 3100, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        const alarm = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 114, adjacent_only: true})).alert, before = await count();
        const esc = async () => {await pn.keyboard.press('Escape'); await pn.waitForSelector('dialog', {state: 'hidden'}); await pause(100);}, edit = '[data-listing="' + lst.listing_id + '"] [data-action=edit-listing]';
        const kinds = {
          buy: ['purchases.create', async () => {await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id); await pn.click('[data-action=buy]');}, [
            async () => {await nav(pn, '#/show/' + SJ + '/2');}, async () => {await nav(pn, '#/show/' + SJ + '/2/////soonest_delivery');}]],
          sell: ['listings.create', async () => {await nav(pn, '#/sell/' + SC); await pn.check('input[name=ticket] >> nth=0'); await pn.fill('input[name=price]', '25'); await pn.click('[data-action=list]');}, [
            async () => {await pn.fill('input[name=price]', '26'); await pause(1200);}, async () => {await pn.fill('input[name=price]', ''); await pn.click('[data-action=list]'); await pause(200);}]],
          edit: ['listings.update', async () => {await nav(pn, '#/listings'); await pn.click(edit); await dialog(pn); await pn.fill('dialog input[name=price]', '32'); await pn.click('dialog [data-action=dialog-submit]');}, [
            async () => {await pn.fill('dialog input[name=price]', '33');}, async () => {await esc();}, async () => {await pn.mouse.move(1, 1); await pn.click(edit); await dialog(pn); await pn.fill('dialog input[name=price]', '');}, async () => {await pn.click('dialog [data-action=dialog-submit]'); await pause(200);}, async () => {await esc();}]],
          remove: ['alerts.delete', async () => {await nav(pn, '#/alerts'); await pn.click('[data-alert="' + alarm.alert_id + '"] [data-action=delete-alert]'); await dialog(pn); await pn.click('dialog [data-action=dialog-confirm]');}, [
            async () => {await pn.mouse.move(1, 1); await pn.click('[data-alert="' + alarm.alert_id + '"] [data-action=edit-alert]'); await dialog(pn);}, async () => {await esc();}]],
        };
        for (const [k, [tool, send, then]] of Object.entries(kinds)) {
          await nav(pn, '#/explore'); await anew('wallet'); const m = await unsure(tool); m.drop = 'late'; await send(); await refused(pn, 'connection_lost');
          const lines = [await saysNow()], more = [...then, async () => {await nav(pn, '#/notices');}, async () => {await pn.mouse.move(1, 1); await act(pn, () => pn.click('[data-action=refresh]'));}, async () => {await nav(pn, '#/explore');}, async () => {await pause(3500);}];
          for (const f of more) {await f(); lines.push(await saysNow());}
          m.drop = ''; await n.write('turnrow.alerts.update', {id: alarm.alert_id, patch: {max_all_in_per_ticket_cents: 115 + Object.keys(got).length}});
          const end = await says(/did not go through/).catch(() => saysNow()); await m.end(); await nav(pn, '#/notices'); const last = await saysNow();
          got[k] = {silent: lines.filter(x => !/not known yet/.test(x)), points: lines.length, end, last};
        }
        // What was typed on the Sell form was never sent, so it is kept; the next step starts from an empty form.
        await nav(pn, '#/sell/' + SC); await pn.click('[data-action=start-over]');
        const after = await count(); await n.write('turnrow.alerts.delete', {id: alarm.alert_id}); await n.write('turnrow.listings.delist', {id: lst.listing_id}); await nav(pn, '#/explore');
        check(tag + 'while a write is open the page says so, whatever is done meanwhile', Object.values(got).every(x => !x.silent.length && /did not go through/.test(x.end) && x.last === 'Up to date.') && after === before, {got, before, after});
        return Object.entries(got).map(([k, x]) => k + ': said at all ' + x.points + ' points').join('; ') + '; MCP: nothing bought, listed, changed or deleted';
      });
      await step(pn, at + 'Click "Buy" for one listing; the connection drops. Choose another listing; now Turnrow gets the first request, and before the page knows, click "Buy" there: once with answers that arrive, once with the answer about the first Buy lost again. Then set a price alert instead of the second Buy.',
        'The page says that the first Buy went through and this one did not, or that this is not known yet and that it is checking. It never names another window, the assistant or the market.', async () => {
        const got = [];
        for (const how of ['back', 'lost', 'alert']) {
          const first = await freshOne(), before = (await bought()).length; await nav(pn, '#/explore'); await anew('explore'); await nav(pn, '#/show/' + SJ + '/1//' + first.listing_id);
          const m = await unsure('purchases.create'); m.plan = how === 'lost' ? ['late', ''] : ['late']; m.drop = how === 'lost' ? 'answer' : '';
          await pn.click('[data-action=buy]'); await refused(pn, 'connection_lost');
          const other = (await market(1)).find(x => x.listing_id !== first.listing_id);
          await nav(pn, '#/show/' + SJ + '/1//' + other.listing_id); await pn.mouse.move(1, 1);
          if (how === 'alert') {await pn.click('[data-action=set-alert]'); await dialog(pn); await pn.fill('dialog input[name=max]', '1.16');}
          // The background check is held, so the page does not hear of the first purchase before the press.
          m.hold = true; const held = await m.held(); m.hold = false; await m.land(); const landed = (await bought()).length - before;
          await pn.evaluate(() => {
            window.heard = []; const note = () => {const t = ['#status', 'dialog[open] [data-form-error]', '#main [data-form-error]'].map(q => document.querySelector(q)?.textContent || '').join(' ').trim(); if (t && window.heard.at(-1) !== t) window.heard.push(t);};
            window.hearing = new MutationObserver(note); window.hearing.observe(document.body, {subtree: true, childList: true, characterData: true});
          });
          await pn.click(how === 'alert' ? 'dialog [data-action=dialog-submit]' : '[data-action=buy]'); await pause(1500);
          m.drop = ''; m.release(); await says(/Bought/); await pause(300);
          const kept = how === 'alert' ? await pn.inputValue('dialog input[name=max]').catch(() => null) : '', heard = await pn.evaluate(() => {window.hearing.disconnect(); return window.heard;});
          await m.end(); if (await pn.locator('dialog[open]').count()) await pn.keyboard.press('Escape');
          got.push({how, held, landed, heard, kept, more: (await bought()).length - before});
        }
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ); await pn.click('[data-action=set-alert]'); await dialog(pn);
        if (await pn.locator('dialog [data-action=start-over]').count()) await pn.click('dialog [data-action=start-over]');
        await pn.keyboard.press('Escape'); await pn.click('[data-action=set-alert]'); await dialog(pn); await pn.keyboard.press('Escape');
        const blames = got.flatMap(x => x.heard.filter(t => /another window|assistant|by the market|elsewhere/.test(t)));
        check(tag + 'a second Buy that loses to the first one names the first one', !blames.length && got.every(x => x.held && x.landed === 1 && x.more === 1 && x.heard.some(t => /Bought 1 ticket/.test(t))) && /this one did not go through/.test(got[0].heard.join()) && /The page is checking/.test(got[1].heard.join()) && Number(got[2].kept) === 1.16, got);
        return got.map(x => x.how + ': "' + x.heard.at(-1) + '"').join('; ') + '; MCP: one purchase each time';
      });
      await step(pn, at + 'Save another price in "Edit listing"; both answers are lost. Close the dialog. The background check finds that it was saved and reads the page again; click on an empty part of the page while it reads. The same on the Sell form, with another price typed meanwhile. Once more with "Edit listing", with the "Delist" question open while the check finds the result; then close the question.',
        'The page says "Listing updated." or "Listed …" all the same, and goes on saying it.', async () => {
        const lst = (await n.write('turnrow.listings.create', {ticket_ids: [(await ends('wallet.list', {show_id: SC, status: ['held']})).tickets[0].ticket_id], price_per_ticket_cents: 3100, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        let to = 31;
        const got = {}, kinds = {
          edit: ['listings.update', 'my_listings.list', async () => {
            await nav(pn, '#/explore'); await anew('listings'); await pn.click('[data-listing="' + lst.listing_id + '"] [data-action=edit-listing]'); await dialog(pn); await pn.fill('dialog input[name=price]', String(++to)); await pn.click('dialog [data-action=dialog-submit]');
            await refused(pn, 'connection_lost'); await pn.keyboard.press('Escape'); await pn.waitForSelector('dialog', {state: 'hidden'});}],
          sell: ['listings.create', 'wallet.list', async () => {
            await nav(pn, '#/explore'); await anew('wallet'); await nav(pn, '#/sell/' + SC); await pn.check('input[name=ticket] >> nth=0'); await pn.fill('input[name=price]', '25'); await pn.click('[data-action=list]');
            await refused(pn, 'connection_lost'); await pn.fill('main input[name=price]', '26'); await pn.locator('main input[name=price]').blur();}],
        };
        for (const [k, [tool, read, send]] of Object.entries(kinds)) {
          const m = await unsure(tool); await send();
          let reading, go; const seen = new Promise(done => {reading = done;}), gate = new Promise(done => {go = done;});
          const slow = async q => {if (q.request().postDataJSON()?.name !== 'turnrow.' + read) return q.fallback(); reading(true); await gate; return q.fallback();};
          await pn.route('**/api/call', slow); m.drop = '';
          const met = await Promise.race([seen, pause(20000).then(() => false)]);
          await hear(); await pn.mouse.click(3, Math.round(size.height * .6)); go();
          got[k] = {met, ...await comes(k === 'edit' ? /^Listing updated\./ : /^Listed /)}; await pn.unroute('**/api/call', slow); await m.end();
        }
        const m = await unsure('listings.update'); await kinds.edit[2](); await pn.mouse.move(1, 1); await pn.click('[data-listing="' + lst.listing_id + '"] [data-action=delist]'); await dialog(pn); m.drop = '';
        const under = await says(/^Listing updated/); await pn.keyboard.press('Escape'); await pause(7000); const after = await saysNow(); await m.end();
        const mineNow = (await ends('my_listings.list')).listings.filter(l => l.show_id === SC && l.status === 'active'), edited = mineNow.find(l => l.listing_id === lst.listing_id);
        await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]'); await reload(pn); await settled(pn); if (await pn.locator('main [data-action=start-over]').count()) await pn.click('main [data-action=start-over]');
        for (const l of mineNow) await n.write('turnrow.listings.delist', {id: l.listing_id});
        check(tag + 'a click while the page is read again does not take the result away', got.edit.met && got.sell.met && got.edit.stays && got.sell.stays && /^Listing updated/.test(under) && /^Listing updated/.test(after) && mineNow.length === 2 && edited?.price_per_ticket_cents === 3300, {got, under, after, listings: mineNow.length, price: edited?.price_per_ticket_cents});
        return '"' + got.edit.then + '" (' + seconds(got.edit.took) + ' after the click); "' + got.sell.then + '" (' + seconds(got.sell.took) + '); MCP: ' + money(edited.price_per_ticket_cents) + ', and one new listing';
      });
      await step(pn, at + 'Save in "Edit listing", "Edit price alert" and "Set a price alert", and list a seat on the Sell form; the answers are lost. Type another price in the open form and stay in the field. Then reload, before the page has found that the first one went through or after it, or leave the page and come back, before that or after it; open the form again. Once every request fails until the reload. Also change the quantity after such a Buy, type a maximum and reload.',
        'The page finds out while the form is open and the field has the focus. The new price is still there each time, and the page says that it is not sent yet, not that it was changed elsewhere.', async () => {
        const lst = (await n.write('turnrow.listings.create', {ticket_ids: [(await ends('wallet.list', {show_id: SC, status: ['held']})).tickets[0].ticket_id], price_per_ticket_cents: 3100, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        const alarm = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 114, adjacent_only: true})).alert, had = (await ends('alerts.list')).alerts.map(a => a.alert_id), up = (await ends('my_listings.list')).listings.map(l => l.listing_id);
        const forms = {
          edit: ['listings.update', '#/listings', '[data-listing="' + lst.listing_id + '"] [data-action=edit-listing]', 'dialog input[name=price]', 'dialog [data-action=dialog-submit]'],
          alert: ['alerts.update', '#/alerts', '[data-alert="' + alarm.alert_id + '"] [data-action=edit-alert]', 'dialog input[name=max]', 'dialog [data-action=dialog-submit]'],
          fresh: ['alerts.create', '#/show/' + SJ, '[data-action=set-alert]', 'dialog input[name=max]', 'dialog [data-action=dialog-submit]'],
          sell: ['listings.create', '#/sell/' + SC, '', 'main input[name=price]', 'main [data-action=list]'],
        };
        const got = []; let price = 40;
        for (const [k, how] of [['edit', 'before'], ['edit', 'after'], ['edit', 'leave'], ['edit', 'back'], ['edit', 'cut'], ['alert', 'after'], ['alert', 'back'], ['fresh', 'after'], ['sell', 'after']]) {
          const [tool, page, open, field, go] = forms[k], next = () => {price++; return ['alert', 'fresh'].includes(k) ? (price / 40).toFixed(2) : String(price);}, first = next(), then = next(), show = async () => {await pn.mouse.move(1, 1); if (open) {await pn.click(open); await dialog(pn);}};
          if (k === 'sell') await n.write('turnrow.listings.delist', {id: lst.listing_id}); // a seat is left when one is listed
          await nav(pn, '#/explore'); await anew('wallet'); await nav(pn, page); await show(); if (!open) await pn.check('input[name=ticket] >> nth=0');
          const m = await unsure(tool); await pn.fill(field, first); await pn.click(go); await refused(pn, 'connection_lost'); await pn.fill(field, then);
          let found = ''; m.drop = how === 'after' ? '' : 'answer';
          if (how === 'after') {found = await says(/^(Listing updated|Price alert|Listed)/); found += (await pn.isVisible(field)) && await pn.evaluate(f => document.activeElement === document.querySelector(f), field) ? ' (still in the field)' : ' (moved)';}
          const none = q => q.abort('connectionreset');
          if (how === 'cut') {await pn.route('**/api/**', none); await pause(4000); await pn.unroute('**/api/**', none);}
          if (how === 'back') {await pn.keyboard.press('Escape'); await nav(pn, '#/notices');}
          else if (how === 'leave') {await pn.keyboard.press('Escape'); await nav(pn, '#/notices'); m.drop = ''; found = await says(/^Listing updated/);} else {m.drop = ''; await reload(pn); await settled(pn);}
          const said = await saysNow(); if (open) {await nav(pn, page); await show();}
          const line = (await pn.locator(open ? 'dialog [data-draft]' : 'main [data-draft]').allTextContents()).join(), back = await pn.inputValue(field);
          got.push({k, how, found, said, line, ok: Number(back) === Number(then) && (how === 'back' ? /not known yet/ : /not sent yet/).test(said) && /not sent yet/.test(line) && !/elsewhere/.test(line) && (how !== 'after' || /still in the field/.test(found))});
          await pn.click((open ? 'dialog' : 'main') + ' [data-action=start-over]'); if (open) await pn.keyboard.press('Escape');
          m.drop = ''; if (how === 'back') await says(/^(Listing updated|Price alert updated)/); await m.end();
        }
        const l = (await ends('listings.search', {show_id: GO, quantity: 2, limit: 200})).listings.find(x => !x.own && [1, 2, 3].every(k => x.quantities.includes(k))), before = (await bought()).length; await nav(pn, '#/explore'); await nav(pn, '#/show/' + GO + '/1//' + l.listing_id);
        const m = await unsure('purchases.create'); await pn.click('[data-action=buy]'); await refused(pn, 'connection_lost'); await nav(pn, '#/show/' + GO + '/2//' + l.listing_id);
        await pn.fill('[data-checkout] input[type=number]', '999.5'); m.drop = ''; const buy = await says(/^Bought 1 ticket/), typed = await pn.inputValue('[data-checkout] input[type=number]'); await m.end();
        await reload(pn); await settled(pn); const stayed = await pn.inputValue('[data-checkout] input[type=number]');
        const more = (await bought()).length - before, ends2 = (await ends('my_listings.list')).listings.find(x => x.listing_id === lst.listing_id).price_per_ticket_cents;
        for (const a of (await ends('alerts.list')).alerts) if (a.status === 'active' && (a.alert_id === alarm.alert_id || !had.includes(a.alert_id))) await n.write('turnrow.alerts.delete', {id: a.alert_id});
        for (const x of (await ends('my_listings.list')).listings) if (x.status === 'active' && (x.listing_id === lst.listing_id || !up.includes(x.listing_id))) await n.write('turnrow.listings.delist', {id: x.listing_id});
        await nav(pn, '#/explore'); await reload(pn); await settled(pn);
        check(tag + 'a newer value outlives the reload, the first save is found while its form is open', got.every(x => x.ok) && /^Bought 1 ticket/.test(buy) && Number(typed) === 999.5 && Number(stayed) === 999.5 && more === 1 && ends2 === 4900, {got, buy, typed, stayed, more, ends2});
        return got.map(x => x.k + ', ' + x.how + ': "' + x.said + '"').join('; ') + '; "' + buy + '" with €' + typed + ' typed; MCP: one purchase, the listing at ' + money(ends2);
      });
      await step(pn, at + 'In "Edit listing" and "Edit price alert" save a new price; the answers are lost. Type the price from before the save again. Leave the page and come back after the page has found that the save went through, or wait for that in the form and then reload; open the form again and save. Once more, pressing "Save changes" at once.',
        'The price typed last is still there each time, the page says that it is not sent yet and blames nobody else, and one press of "Save changes" stores it.', async () => {
        const lst = (await n.write('turnrow.listings.create', {ticket_ids: [(await ends('wallet.list', {show_id: SC, status: ['held']})).tickets[0].ticket_id], price_per_ticket_cents: 3100, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        const alarm = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 114, adjacent_only: true})).alert;
        const forms = {
          edit: ['listings.update', '#/listings', '[data-listing="' + lst.listing_id + '"] [data-action=edit-listing]', 'dialog input[name=price]', '31.00', '45.00', async () => (await ends('my_listings.list')).listings.find(l => l.listing_id === lst.listing_id).price_per_ticket_cents],
          alert: ['alerts.update', '#/alerts', '[data-alert="' + alarm.alert_id + '"] [data-action=edit-alert]', 'dialog input[name=max]', '1.14', '1.09', async () => (await ends('alerts.list')).alerts.find(a => a.alert_id === alarm.alert_id).max_all_in_per_ticket_cents],
        };
        const got = [], go = 'dialog [data-action=dialog-submit]', error = 'dialog [data-form-error]', done = /^(Listing updated|Price alert updated)\./;
        for (const [k, how] of [['edit', 'leave'], ['edit', 'reload'], ['edit', 'at once'], ['alert', 'leave'], ['alert', 'reload'], ['alert', 'at once']]) {
          const [tool, page, open, field, old, other, stored] = forms[k], show = async () => {await pn.mouse.move(1, 1); await pn.click(open); await dialog(pn);};
          await nav(pn, '#/explore'); await anew('wallet'); await nav(pn, page); await show();
          const m = await unsure(tool), was = await pn.inputValue(field);
          if (Number(was) !== Number(old)) {got.push({k, how, was, ok: false}); await m.end(); await pn.keyboard.press('Escape'); break;} // the case before lost the price
          await pn.fill(field, other); await pn.click(go); await refused(pn, 'connection_lost');
          await pn.fill(field, old); const heard = [];
          if (how === 'leave') {await pn.keyboard.press('Escape'); await nav(pn, '#/notices'); m.drop = ''; heard.push(await says(done)); await nav(pn, page); await show();}
          if (how === 'reload') {m.drop = ''; heard.push(await says(done)); await reload(pn); await settled(pn); heard.push(await saysNow()); await nav(pn, page); await show();}
          m.drop = '';
          const between = await stored(), line = (await pn.locator('dialog [data-draft]').allTextContents()).join(), back = await pn.inputValue(field);
          await pause(1300); await pn.click(go);
          if (how === 'at once') {
            // The first save went through: the page says so, keeps the price typed since and waits for another press.
            await pn.waitForFunction(q => /earlier try/.test(document.querySelector(q)?.textContent || ''), error, {timeout: 20000}).catch(() => {}); await settled(pn);
            heard.push((await pn.locator(error).allTextContents()).join()); await pause(1300); await pn.click(go).catch(() => {});
          }
          await pn.waitForSelector('dialog', {state: 'hidden', timeout: 20000}).catch(() => {}); const said = await says(done), after = await stored(); await m.end();
          got.push({k, how, was, between, heard, line, back, said, after, ok: Number(was) === Number(old) && between === Math.round(other * 100) && Number(back) === Number(old) && (how === 'at once' || /not sent yet/.test(line)) && !/elsewhere/.test(line + heard.join()) && done.test(said) && after === Math.round(old * 100)});
          if (await pn.locator('dialog[open]').count()) await pn.keyboard.press('Escape');
        }
        await n.write('turnrow.listings.delist', {id: lst.listing_id}); await n.write('turnrow.alerts.delete', {id: alarm.alert_id}); await nav(pn, '#/explore');
        check(tag + 'the saved price typed again after a save whose answer was lost is kept and can be saved', got.every(x => x.ok), got);
        return got.map(x => x.k + ', ' + x.how + ': ' + money(x.between) + ', then ' + money(x.after)).join('; ') + ' over MCP';
      });
      await step(pn, at + 'On the Sell form list a seat; the answers are lost. Put the focus back in the price and wait until the page says that the seat is listed; type another price and press "List tickets" at once. Then the same with "Buy", typing another maximum total.',
        'The page says that the earlier try went through and this one did not; it names no other window, assistant or market. The new price is kept.', async () => {
        const got = {}, l = (await ends('listings.search', {show_id: GO, quantity: 1, limit: 200})).listings.find(x => !x.own && !x.quantities.includes(2)), before = (await bought()).length, up = async () => (await ends('my_listings.list')).listings.filter(x => x.show_id === SC && x.status === 'active'), had = (await up()).map(x => x.listing_id);
        for (const [k, tool, page, field, first, then, go, re] of [['sell', 'listings.create', '#/sell/' + SC, 'main input[name=price]', '35', '36', '[data-action=list]', /^Listed /], ['buy', 'purchases.create', '#/show/' + GO + '/1//' + l.listing_id, 'input[name=max_total]', '800', '900', '[data-action=buy]', /^Bought 1 ticket/]]) {
          await nav(pn, '#/explore'); await anew('wallet'); await nav(pn, page); if (k === 'sell') await pn.check('input[name=ticket] >> nth=0');
          const m = await unsure(tool); await pn.fill(field, first); await pn.click(go); await refused(pn, 'connection_lost'); await pn.focus(field); m.drop = '';
          const found = await says(re); await pn.fill(field, then); await hear(); await pn.click(go);
          await pn.waitForFunction(() => /earlier try|another window/.test(document.querySelector('#status').textContent), null, {timeout: 20000}).catch(() => {}); await settled(pn);
          const said = await saysNow(), notes = (await pn.locator('main [data-form-error]').allTextContents()).join(' '); await m.end();
          got[k] = {found, said, notes, price: k === 'sell' ? await pn.inputValue(field) : null};
        }
        const made = (await up()).filter(x => !had.includes(x.listing_id)), more = (await bought()).length - before;
        await nav(pn, '#/sell/' + SC); if (await pn.locator('main [data-action=start-over]').count()) await pn.click('main [data-action=start-over]');
        for (const x of made) await n.write('turnrow.listings.delist', {id: x.listing_id}); await nav(pn, '#/explore');
        check(tag + 'a change made after the page found the lost one, without a redraw, blames nobody else', Object.values(got).every(x => /That was your earlier try, so this one did not go through/.test(x.said) && !/another window|elsewhere/.test(x.said + x.notes)) && Number(got.sell.price) === 36 && made.length === 1 && more === 1, {got, made: made.length, more});
        return '"' + got.sell.said + '"; "' + got.buy.said + '"; MCP: one listing and one purchase';
      });
      await step(pn, at + 'Open the Sell form and leave it untouched. An alert changes over MCP; while the page reads that change, which takes 1.5 seconds, go to the price with the keyboard and type €35. Once more after pressing "Refresh".',
        'The price and the focus stay, and the page says that a change is waiting. After "Refresh" the price stays as well.', async () => {
        const got = {}, field = 'main input[name=price]', alarm = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 112, adjacent_only: true})).alert;
        for (const how of ['check', 'refresh']) {
          await nav(pn, '#/explore'); await anew('wallet'); await nav(pn, '#/sell/' + SC); await pn.mouse.move(1, 1); await pn.evaluate(() => document.activeElement.blur());
          let reading; const seen = new Promise(done => {reading = done;});
          const slow = async q => {if (q.request().postDataJSON()?.name !== 'turnrow.wallet.list') return q.fallback(); reading(true); await pause(1500); return q.fallback();};
          await pn.route('**/api/call', slow);
          if (how === 'check') await n.write('turnrow.alerts.update', {id: alarm.alert_id, patch: {max_all_in_per_ticket_cents: 113}}); else await pn.click('[data-action=refresh]');
          const met = await Promise.race([seen, pause(20000).then(() => false)]);
          await pn.focus(field); await pn.keyboard.type('35'); await pause(5500); await pn.unroute('**/api/call', slow); await settled(pn);
          got[how] = {met, price: await pn.inputValue(field), focus: await pn.evaluate(f => document.activeElement === document.querySelector(f), field), said: await saysNow()};
          await reload(pn); await settled(pn); if (await pn.locator('main [data-action=start-over]').count()) await pn.click('main [data-action=start-over]');
        }
        const left = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets.length;
        await n.write('turnrow.alerts.delete', {id: alarm.alert_id}); await nav(pn, '#/explore');
        check(tag + 'what is typed while the page is read again stays', Object.values(got).every(x => x.met && Number(x.price) === 35 && x.focus) && /^Something changed elsewhere/.test(got.check.said) && left > 0, got);
        return '"' + got.check.said + '"; the price is ' + got.check.price + ', after "Refresh" ' + got.refresh.price + '; MCP: ' + left + ' seats still to list';
      });
      await step(pn, at + 'Click "Buy" and reload the page: once after every answer was lost, once while the answer is still on its way, and once before Turnrow has got the request, clicking "Buy" again after that.',
        'After the reload the page says "Bought …" by itself. The last time it says that it is not known yet, and "Buy" sends the same request again. One purchase each time.', async () => {
        const got = {};
        for (const how of ['answer', 'hang', 'late']) {
          const l = await freshOne(), before = (await bought()).length;
          await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id);
          const m = await unsure('purchases.create'); m.drop = how;
          await pn.click('[data-action=buy]');
          if (how === 'hang') await pause(1500); else await refused(pn, 'connection_lost');
          m.drop = ''; await reload(pn); await settled(pn);
          let first = await saysNow();
          if (how === 'late') {await pn.click('[data-action=buy]'); await says(/^Bought/); await settled(pn); await m.land();}
          const said = how === 'late' ? await saysNow() : first, ids = new Set(m.ids).size; await m.end();
          const left = await pn.evaluate(() => sessionStorage.getItem('turnrow.unsettled'));
          got[how] = {first, said, more: (await bought()).length - before, ids, left};
        }
        check(tag + 'a reload never makes a second purchase, and the page says what became of the first', Object.values(got).every(x => /^Bought 1 ticket/.test(x.said) && x.more === 1 && x.ids === 1 && x.left === null) && /not known yet/.test(got.late.first), got);
        return '"' + got.answer.said + '" after both reloads; "' + got.late.first + '", then "' + got.late.said + '"; MCP: one more purchase each time';
      });
      await step(pn, at + 'On the Sell form list a seat; every answer is lost. Reload.', 'The page says "Listed …", and the form does not say that the seat is not sent yet.', async () => {
        const free = async () => (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets.length, before = await free();
        await nav(pn, '#/sell/' + SC); await pn.check('input[name=ticket] >> nth=0'); await pn.fill('input[name=price]', '25');
        const m = await unsure('listings.create'); await pn.click('[data-action=list]'); await refused(pn, 'connection_lost');
        await m.end(); await reload(pn); await settled(pn);
        const said = await saysNow(), line = await pn.locator('[data-draft]').count(), after = await free();
        const mineNow = (await ends('my_listings.list')).listings.find(l => l.show_id === SC && l.status === 'active');
        await n.write('turnrow.listings.delist', {id: mineNow.listing_id});
        check(tag + 'after a reload a listing that was made is said to be made', /^Listed /.test(said) && line === 0 && after === before - 1, {said, line, before, after});
        return '"' + said + '"; MCP: ' + before + ', then ' + after + ' seats in the wallet';
      });
      const seat = (await ends('wallet.list', {show_id: WP, status: ['held']})).tickets[0];
      await n.write('turnrow.listings.create', {ticket_ids: [seat.ticket_id], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer'});
      await n.world.apply({event_id: 'n1-sale', at: START, operation: 'sale.create', payload: {sale_id: 'sale-n1', quantity: 1, listing_ref: {seller_account_id: data('seed.json').account_id, show_id: WP},
        buyer: {label: 'Mara T.', transfer_to: 'mara@market.turnrow.example'}}});
      const saleNow = async () => (await ends('sales.list')).sales.find(s => s.sale_id === 'sale-n1').status;
      await step(pn, at + 'On Sales, press "Cancel sale" twice at one spot, 60, 150, 300, 600 and 900 ms apart, with the button scrolled to where the dialog\'s own "Cancel sale" would open. On an event page do the same on "2 tickets", and on a ticket whose spot "Buy" can take once the order summary opens.',
        'The second press does nothing: the dialog stays open and the sale stands, no quantity is chosen, nothing is bought.', async () => {
        await tab(pn, 'sales');
        const got = [];
        for (const ms of [60, 150, 300, 600, 900]) for (const y of [400, 450, 500, 550]) {
          if (await saleNow() !== 'awaiting_delivery') break;
          const spot = await pn.evaluate(y => {
            const b = document.querySelector('[data-action=cancel-sale]'); document.querySelector('.tr-foot').style.paddingBottom = '900px';
            scrollBy(0, b.getBoundingClientRect().top + b.offsetHeight / 2 - y); const r = b.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2};
          }, y);
          await pressTwice(spot.x, spot.y, ms); await pause(150);
          const sale = await saleNow(), open = await pn.locator('dialog[open]').count();
          if (sale !== 'awaiting_delivery' || !open) got.push([ms, y, sale, open]);
          await pn.keyboard.press('Escape'); await pause(100);
        }
        const chosen = [];
        for (const ms of [60, 200, 500]) for (const dx of [-20, 0, 20]) {
          await nav(pn, '#/show/' + SJ + '/2');
          await pn.evaluate(() => document.querySelector('[data-action=quantity]').scrollIntoView({block: 'center'}));
          const b = await pn.locator('[data-action=quantity]').boundingBox();
          await pressTwice(b.x + b.width / 2 + dx, b.y + b.height / 2, ms); await pause(150);
          chosen.push((await pn.locator('dialog[open]').count()) + ' ' + new URL(pn.url()).hash.split('/')[3]);
          await pn.keyboard.press('Escape');
        }
        const before = (await bought()).length;
        // "Buy" opens at the spot of a ticket at the bottom of a 1280 px window; the window is put back after.
        if (!small) await pn.setViewportSize({width: 1280, height: 900});
        for (const ms of [120, 650, 900, 1200]) {
          await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ);
          if (small) await pn.evaluate(() => document.querySelector('.tr-ticket').scrollIntoView({block: 'center'}));
          const spot = await pn.evaluate(() => {
            for (let y = innerHeight - 58; y > innerHeight - 120; y -= 3) {const t = document.elementFromPoint(innerWidth > 900 ? 660 : 60, y)?.closest('.tr-ticket'); if (t) return {x: Math.round(t.getBoundingClientRect().left + 20), y};}
            const r = document.querySelector('.tr-ticket').getBoundingClientRect(); return {x: Math.round(r.left + 20), y: Math.round(r.top + 20)};
          });
          await pressTwice(spot.x, spot.y, ms); await pause(700); await settled(pn);
        }
        if (!small) await pn.setViewportSize(size);
        const after = (await bought()).length;
        check(tag + 'a second press at the same spot confirms, chooses and buys nothing', !got.length && await saleNow() === 'awaiting_delivery' && chosen.every(x => x === '1 2') && after === before, {got, chosen, before, after});
        return 'Sale ' + await saleNow() + ' after 20 double presses; the quantity dialog stayed open at 2 in ' + chosen.length + '; purchases ' + before + ' and ' + after;
      });
      await step(pn, at + 'On Sales, click "Cancel sale" and confirm it at once, in the ordinary way; the answer is lost.', 'The sale is cancelled, and the page says so instead of "Try again".', async () => {
        await tab(pn, 'sales');
        const ids = await loseAnswers('sales.cancel', 1);
        await pn.click('[data-action=cancel-sale]'); await pn.click('dialog [data-action=dialog-confirm]');
        await pn.waitForFunction(() => ['message', 'error'].includes(document.querySelector('#status').dataset.state)); await settled(pn);
        const said = await saysNow(); await pn.unroute('**/api/call');
        check(tag + 'a cancelled sale whose answer was lost is said to be cancelled', await saleNow() === 'cancelled_by_seller' && /cancelled/i.test(said) && !/Try again/.test(said) && new Set(ids).size === 1, {said, ids: ids.length});
        return '"' + said + '"; MCP: ' + await saleNow();
      });
      await step(pn, at + 'On the event page, click a ticket; then, on a fresh page, choose "Soonest delivery"; then, on a fresh page, a section.',
        'After the ticket, the order summary is on screen down to its total. After the sort and the section, the line that counts the tickets is on screen.', async () => {
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ);
        await pn.locator('.tr-ticket').nth(3).scrollIntoViewIfNeeded(); await click(pn, '.tr-ticket >> nth=3');
        const total = await seen('[data-checkout] [data-total]');
        await nav(pn, '#/show/' + SJ);
        await pn.evaluate(() => document.querySelector('.tr-listhead').scrollIntoView({block: 'center'}));
        await act(pn, () => pn.selectOption('select[name=sort]', 'delivery'));
        const sorted = await seen('.tr-count');
        await nav(pn, '#/show/' + SJ);
        await click(pn, '.tr-chips [data-section] >> nth=3');
        const section = await seen('.tr-count'), all = await market(2);
        check(tag + 'a choice keeps what it changed on screen', total?.shown && sorted?.shown && section?.shown && all.length > 3, {total, sorted, section});
        return 'Total at ' + total.top + ' px, ticket count at ' + sorted.top + ' px after the sort and ' + section.top + ' px after the section, of ' + size.height + '; MCP: ' + all.length + ' listings';
      });
      await step(pn, at + 'On Explore, Notices and My tickets ("Past events" open), scroll down, open an entry and go Back.', 'Each page is where it was, and "Past events" is still open.', async () => {
        const got = {};
        for (const [view, sel, nth] of [['explore', '.tr-showcard', 20], ['notices', '[data-open]', 20], ['wallet', 'details .tr-group a', 6]]) {
          await nav(pn, '#/credits'); await nav(pn, '#/' + view);
          if (view === 'wallet') await pn.click('#main details > summary');
          await pn.locator(sel).nth(nth).scrollIntoViewIfNeeded();
          const y = await pn.evaluate(() => Math.round(scrollY));
          await click(pn, sel + ' >> nth=' + nth); await act(pn, () => pn.goBack()); await pause(100);
          got[view] = [y, await pn.evaluate(() => Math.round(scrollY)), view !== 'wallet' || await pn.evaluate(() => document.querySelector('#main details').open)];
        }
        const notices = (await ends('notices.list')).notices.length;
        check(tag + 'Back comes to the place the page had', Object.values(got).every(([a, b, open]) => a > 0 && Math.abs(a - b) < 4 && open), got);
        return Object.entries(got).map(([v, [a, b]]) => v + ' ' + a + ' and ' + b + ' px').join('; ') + '; MCP: ' + notices + ' notices';
      });
      await step(pn, at + 'Scroll Price alerts down until a card\'s "Delete" is near the top, click it and confirm.', 'The confirmation is on screen without scrolling.', async () => {
        const made = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 101, adjacent_only: true})).alert;
        await anew('alerts');
        const button = '[data-alert="' + made.alert_id + '"] [data-action=delete-alert]';
        await pn.evaluate(s => {document.querySelector('.tr-foot').style.paddingBottom = '900px'; scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 60);}, button);
        await pn.click(button); await write(pn, 'dialog [data-action=dialog-confirm]', 'Price alert deleted.');
        const s = await seen('#status'), status = (await ends('alerts.list')).alerts.find(a => a.alert_id === made.alert_id).status;
        check(tag + 'a success is said on screen wherever its button is', s.shown && s.scroll > 0 && status === 'deleted', s);
        return 'Status line at ' + s.top + ' px, page scrolled ' + s.scroll + ' px; MCP: ' + status;
      });
      const seat2 = (await ends('wallet.list', {show_id: WP, status: ['held']})).tickets[0];
      const mine = (await n.write('turnrow.listings.create', {ticket_ids: [seat2.ticket_id], price_per_ticket_cents: 4100, split_rule: 'any', delivery_method: 'mobile_transfer', expires_at: '2026-12-10T12:00:00+01:00'})).listing;
      const listingNow = async () => (await ends('my_listings.list')).listings.find(l => l.listing_id === mine.listing_id);
      const editOpen = async price => {await pn.click('[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]'); await dialog(pn); await pn.fill('dialog input[name=price]', price);};
      await step(pn, at + 'In "Edit listing" save €42.00; its answer is lost once. Then save €43.00; every answer is lost; type €44.00 and save, and save again.',
        'The first is settled without a click: "Listing updated.". Then the dialog says that the earlier try was saved and that €44.00 was not yet, and keeps it; the next save saves it.', async () => {
        await anew('listings'); await editOpen('42');
        const m = await unsure('listings.update'); m.plan = ['answer']; m.drop = '';
        await pn.click('dialog [data-action=dialog-submit]');
        const once = await says(/^Listing updated/); await pn.waitForSelector('dialog', {state: 'hidden'}); await settled(pn);
        const one = await listingNow(), ids = m.ids.splice(0);
        m.drop = 'answer'; await editOpen('43'); await pn.click('dialog [data-action=dialog-submit]'); await refused(pn, 'connection_lost');
        m.hold = true; await m.held(); m.drop = ''; await pn.fill('dialog input[name=price]', '44');
        await pn.click('dialog [data-action=dialog-submit]');
        await pn.waitForFunction(() => /earlier try/.test(document.querySelector('dialog[open] [data-form-error]')?.textContent || ''), null, {timeout: 20000}).catch(() => {});
        await settled(pn);
        const words = await pn.locator('dialog[open] [data-form-error]').allInnerTexts(), field = await pn.inputValue('dialog input[name=price]').catch(() => null), two = await listingNow();
        await pause(1300); await pn.click('dialog [data-action=dialog-submit]'); await says(/^Listing updated/); await settled(pn); await m.end();
        const laterIds = new Set(m.ids).size, three = await listingNow(); await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 4100}}); await nav(pn, '#/explore');
        check(tag + 'an edit whose answer was lost is settled; a later value waits until that is said, and is kept', once === 'Listing updated.' && one.price_per_ticket_cents === 4200 && ids.length === 2 && new Set(ids).size === 1
          && /^Listing updated\. That was your earlier try/.test(words[0]) && field === '44' && two.price_per_ticket_cents === 4300 && three.price_per_ticket_cents === 4400 && laterIds === 2, {laterIds, once, one: one.price_per_ticket_cents, ids, words, field, two: two.price_per_ticket_cents, three: three.price_per_ticket_cents});
        return '"' + words[0] + '"; MCP: €42.00, €43.00, then €44.00';
      });
      await step(pn, at + 'In "Edit listing" type €45.00; the listing changes over MCP, so "Save changes" is refused and the dialog opens again. Press at the same spot 300 ms later, and again once the button is ready. Then the same with €46.00, pressing Enter in the field at once.',
        'The early press sends nothing, and a button that would not take it is dimmed. The later press saves, and so does Enter at once.', async () => {
        const sent = []; const listen = q => {if (/listings\.update/.test(q.postData() || '')) sent.push(1);};
        const other = async split => n.write('turnrow.listings.update', {id: mine.listing_id, patch: {split_rule: split}});
        const submit = 'dialog [data-action=dialog-submit]', again = () => pn.waitForFunction(() => /Something changed elsewhere/.test(document.querySelector('dialog[open] [data-form-error]')?.textContent || ''), null, {timeout: 20000});
        const split = (await listingNow()).split_rule;
        await anew('listings'); await editOpen('45'); await other(split === 'any' ? 'all_together' : 'any');
        const b = await pn.locator(submit).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        pn.on('request', listen); await pressAt(x, y); await again(); await pause(300);
        const under = await pn.evaluate(([x, y, s]) => {const t = document.elementFromPoint(x, y)?.closest('button'), n = document.querySelector(s); return {same: t === n, off: n.getAttribute('aria-disabled'), opacity: getComputedStyle(n).opacity};}, [x, y, submit]);
        await pn.mouse.down(); await pn.mouse.up(); await pause(200);
        const early = sent.length, stands = await pn.locator('dialog[open]').count(), before = (await listingNow()).price_per_ticket_cents;
        await pause(1000);
        const ready = await pn.getAttribute(submit, 'aria-disabled'), now = await pn.locator(submit).boundingBox();
        if (under.same) {await pn.mouse.down(); await pn.mouse.up();} else await pressAt(now.x + now.width / 2, now.y + now.height / 2);
        await says(/^Listing updated/); await settled(pn);
        const saved = (await listingNow()).price_per_ticket_cents;
        await editOpen('46'); await other(split);
        const c = await pn.locator(submit).boundingBox(); await pressAt(c.x + c.width / 2, c.y + c.height / 2); await again();
        await pn.focus('dialog input[name=price]'); await pn.keyboard.press('Enter'); await says(/^Listing updated/); await settled(pn); pn.off('request', listen);
        const entered = (await listingNow()).price_per_ticket_cents; await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 4100}}); await nav(pn, '#/explore');
        check(tag + 'a press too early after a refused save sends nothing and is not silent; a later one and Enter save', early === 1 && stands === 1 && before === 4100 && (!under.same || under.off === 'true' && under.opacity === '0.5') && ready === null && saved === 4500 && entered === 4600,
          {under, early, stands, before, ready, saved, entered});
        return (under.same ? 'The button is dimmed, aria-disabled' : 'The button opened beside the spot') + '; MCP: ' + money(before) + ' after the early press, ' + money(saved) + ' after the later one, ' + money(entered) + ' after Enter';
      });
      await step(pn, at + 'With a finger: another fan raises a price just before "Buy" is tapped, so it is refused. Tap the same spot again: down while "Buy" is off, up just after it is back. Hold "Buy" while the page draws the next price, and hold the text below it while "Buy" moves there. The same on "Save changes" of "Edit listing", when the listing has changed over MCP; then tap it once more a moment later.',
        'The tap that began before the page was ready buys and saves nothing. The later tap saves.', async () => {
        const id = 'mkt-n1-finger-' + size.width, now = (await n.agent.call('turnrow.account.get')).version.virtual_now || START, touch = await pn.context().newCDPSession(pn);
        const change = async (name, c) => n.world.apply({event_id: 'n1-finger-' + name, at: now, operation: 'market.update', payload: {changes: [c]}});
        const down = (x, y) => touch.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}), lift = () => touch.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
        const middle = async s => {await pn.locator(s).evaluate(b => b.scrollIntoView({block: 'center'})); await pause(100); const b = await pn.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2];};
        const over = ([x, y], s) => pn.evaluate(([x, y, s]) => {const b = document.elementFromPoint(x, y)?.closest('button'); return !!b && b === document.querySelector(s) && !b.disabled;}, [x, y, s]);
        // Taps `s`; the second tap goes down while the page is busy and lifts once `s`, moved to that spot, is on again.
        const twice = async (s, on) => {
          const spot = await middle(s); let wrote = false;
          const slow = async r => {if (/\.(create|update)$/.test(r.request().postDataJSON()?.name)) wrote = true; else if (wrote) await pause(400); return r.fallback();};
          await pn.route('**/api/call', slow); await down(...spot); await pause(40); await lift(); await pause(500);
          const busy = await pn.getAttribute('#app', 'aria-busy'); await down(...spot);
          await pn.waitForFunction(([s, on]) => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector(s)?.disabled === false && new RegExp(on).test(document.body.innerText), [s, on], {polling: 5, timeout: 20000});
          await pn.evaluate(([x, y, s]) => {const b = document.querySelector(s), m = b.closest('dialog') || document.querySelector('#main'), r = b.getBoundingClientRect(); document.documentElement.style.overflowX = 'hidden'; m.style.translate = (x - r.left - r.width / 2) + 'px ' + (y - r.top - r.height / 2) + 'px';}, [...spot, s]);
          const under = await over(spot, s); await lift(); await pause(600); await settled(pn); await pn.unroute('**/api/call', slow);
          await pn.evaluate(() => {document.documentElement.style.overflowX = ''; for (const m of document.querySelectorAll('#main, dialog')) m.style.translate = '';});
          return {busy, under};
        };
        await touch.send('Emulation.setTouchEmulationEnabled', {enabled: true});
        await change('add-' + size.width, {op: 'add', listing_id: id, listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '20', seat_ids: ['A-20-1', 'A-20-2'], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        const had = (await bought()).length; await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await pause(1300);
        await change('up-' + size.width, {op: 'reprice', listing_id: id, price_per_ticket_cents: 5000});
        const buy = await twice('[data-action=buy]', 'Something changed since');
        // A finger on Buy while the page itself draws the next price, and one on plain text that Buy then moves under.
        let onNew = false, moved = false;
        if (await pn.locator('[data-action=buy]').count()) {
          await pause(1300); const held = await middle('[data-action=buy]'), dear = await pn.innerText('[data-action=buy]'); await down(...held);
          await change('up-again-' + size.width, {op: 'reprice', listing_id: id, price_per_ticket_cents: 5100});
          await pn.waitForFunction(t => {const b = document.querySelector('[data-action=buy]'); return b && !b.disabled && b.innerText !== t;}, dear, {polling: 20, timeout: 20000}); await settled(pn);
          onNew = await over(held, '[data-action=buy]'); await lift(); await pause(600); await settled(pn); await pause(1300);
          const text = await middle('.tr-guarantee'), onText = await pn.evaluate(([x, y]) => !document.elementFromPoint(x, y).closest('button, a, label, input'), text); await down(...text);
          await pn.evaluate(([x, y]) => {const b = document.querySelector('[data-action=buy]'), r = b.getBoundingClientRect(); document.querySelector('#main').style.translate = (x - r.left - r.width / 2) + 'px ' + (y - r.top - r.height / 2) + 'px';}, text);
          moved = onText && await over(text, '[data-action=buy]'); await lift(); await pause(600); await settled(pn); await pn.evaluate(() => {document.querySelector('#main').style.translate = '';});
        }
        const has = (await bought()).length, asked = (await pn.locator('[data-action=buy]').allInnerTexts()).join().trim() || 'nothing: Buy is gone';
        const submit = 'dialog [data-action=dialog-submit]', was = await listingNow(); await anew('listings'); await editOpen('49'); await pause(1300);
        await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {split_rule: was.split_rule === 'any' ? 'all_together' : 'any'}});
        const save = await twice(submit, 'Something changed elsewhere'), early = (await listingNow()).price_per_ticket_cents; await pause(1300);
        if (await pn.locator('dialog[open]').count()) {await down(...await middle(submit)); await pause(40); await lift(); await says(/^Listing updated/); await settled(pn);}
        const later = (await listingNow()).price_per_ticket_cents;
        await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: was.price_per_ticket_cents, split_rule: was.split_rule}});
        await touch.send('Emulation.setTouchEmulationEnabled', {enabled: false}); await touch.detach();
        await nav(pn, '#/explore'); await change('gone-' + size.width, {op: 'remove', listing_id: id});
        check(tag + 'a tap that began before the page was ready does nothing', [buy, save].every(t => t.busy === 'true' && t.under) && onNew && moved && has === had && early === was.price_per_ticket_cents && later === 4900, {buy, save, onNew, moved, had, has, asked, early, later});
        return 'The page asks "' + asked + '"; MCP: ' + has + ' purchases, as before; the listing at ' + money(early) + ', then ' + money(later);
      });
      await step(pn, at + 'In "Edit listing" save €47.00; two answers are lost. Wait until the dialog says that it was saved after all, having typed €48.00 meanwhile, and click "Save changes" once.',
        'The dialog keeps €48.00 and says that it is not saved yet; one click saves it. Nobody else is named for the change.', async () => {
        await anew('listings'); await editOpen('47');
        const m = await unsure('listings.update'); m.plan = ['answer', 'answer']; m.drop = '';
        await pn.click('dialog [data-action=dialog-submit]'); await refused(pn, 'connection_lost');
        await pn.fill('dialog input[name=price]', '48');
        await pn.waitForFunction(() => /not saved yet/.test(document.querySelector('dialog[open] [data-form-error]')?.textContent || ''), null, {timeout: 20000}).catch(() => {});
        const words = await pn.locator('dialog[open] [data-form-error]').allInnerTexts(), one = (await listingNow()).price_per_ticket_cents, heard = [];
        await pn.exposeFunction('heardSay', x => {heard.push(x);});
        await pn.evaluate(() => new MutationObserver(() => window.heardSay(document.body.innerText.match(/another window|changed elsewhere/)?.[0] || '')).observe(document.body, {subtree: true, childList: true, characterData: true}));
        await pn.click('dialog [data-action=dialog-submit]'); await pn.waitForSelector('dialog', {state: 'hidden', timeout: 20000}).catch(() => {}); await settled(pn); await pause(300); await m.end();
        const said = await saysNow(), two = (await listingNow()).price_per_ticket_cents;
        await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 4100}}); await nav(pn, '#/explore');
        check(tag + 'a value typed after two lost answers is kept and saved with one click', /not saved yet/.test(words[0]) && one === 4700 && said === 'Listing updated.' && two === 4800 && !heard.some(Boolean), {words, one, said, two, heard: heard.filter(Boolean)});
        return '"' + words[0] + '"; then "' + said + '"; MCP: ' + money(one) + ', then ' + money(two);
      });
      await step(pn, at + 'In "Edit listing" type a price and clear only the day of "Take it down on"; press Escape, click "Edit" again and save.', 'The end shows as saved again and the line names it; the listing keeps its end.', async () => {
        await anew('listings'); const at0 = (await listingNow()).expires_at; await editOpen('42');
        const saved = await pn.inputValue('dialog input[name=expires]');
        await pn.focus('dialog input[name=expires]'); await pn.keyboard.press('ArrowRight'); await pn.keyboard.press('Backspace'); await pn.keyboard.press('Escape');
        await pn.waitForSelector('dialog', {state: 'hidden'}); await pause(100);
        await pn.click('[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]'); await dialog(pn);
        const shows = await pn.inputValue('dialog input[name=expires]'), line = await text(pn, 'dialog [data-draft]');
        await pn.click('dialog [data-action=dialog-submit]'); await says(/^Listing updated/); await settled(pn);
        const now = await listingNow(); await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 4100}}); await nav(pn, '#/explore');
        check(tag + 'a half-cleared date shows the saved one again and is never removed', !!at0 && shows === saved && /“Take it down on”, which was not complete/.test(line) && now.expires_at === at0 && now.price_per_ticket_cents === 4200, {shows, saved, line, now: now.expires_at});
        return '"' + line + '"; MCP: ends ' + now.expires_at;
      });
      await step(pn, at + 'Scroll My listings until "Edit" is 2 px from the top of the screen, click it and save a price.', '"Listing updated." is on screen and does not cover "Edit".', async () => {
        await anew('listings'); const edit = '[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]';
        await pn.evaluate(s => {document.querySelector('.tr-foot').style.paddingBottom = '900px'; scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 2);}, edit);
        await pn.click(edit); await dialog(pn); await pn.fill('dialog input[name=price]', '41.50'); await pn.click('dialog [data-action=dialog-submit]');
        const said = await says(/^Listing updated/); await settled(pn); await pause(300);
        const line = await seen('#status'), button = await seen(edit), price = (await listingNow()).price_per_ticket_cents;
        await n.write('turnrow.listings.update', {id: mine.listing_id, patch: {price_per_ticket_cents: 4100}}); await nav(pn, '#/explore');
        check(tag + 'a confirmation does not cover the button just used', said === 'Listing updated.' && line.shown && button.shown && button.top >= line.bottom && price === 4150, {said, line, button, price});
        return 'The line ends at ' + line.bottom + ' px, the button starts at ' + button.top + ' px; MCP: ' + money(price);
      });
      if (small) await step(pn, at + 'Press "My listings" in the tab bar, scroll the bar sideways by script, as a tool does before it presses, so that another tab is at that spot, and press again within a third of a second.', 'That tab opens: the bar was moved on purpose.', async () => {
        const spot = view => pn.evaluate(v => {const b = document.querySelector('.tr-nav [data-tab=' + v + ']').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2];}, view), got = [];
        for (const ms of [0, 150, 300]) {
          await nav(pn, '#/explore'); await pn.evaluate(() => {document.querySelector('.tr-nav').scrollLeft = 0; scrollTo(0, 0);});
          await pn.evaluate(() => {const b = document.querySelector('.tr-nav [data-tab=listings]').getBoundingClientRect(); document.querySelector('.tr-nav').scrollLeft += b.left - 40;});
          const [x, y] = await spot('listings'); await pn.mouse.move(1, 1); const drawn = await renders(pn);
          await pressAt(x, y); await after(pn, drawn); await pause(ms);
          await pn.evaluate(() => {document.querySelector('.tr-nav').scrollLeft += 150;});
          const there = await pn.evaluate(([x, y]) => document.elementFromPoint(x, y)?.dataset.tab, [x, y]); await pn.mouse.down(); await pn.mouse.up(); await pause(100); await settled(pn);
          got.push([there, new URL(pn.url()).hash]);
        }
        const active = (await ends('alerts.list')).alerts.filter(a => a.status === 'active').length;
        await nav(pn, '#/explore');
        check(tag + 'a tab brought under the finger by scrolling the bar can be pressed at once', got.every(([there, hash]) => there && there !== 'listings' && hash === '#/' + there), got);
        return got.map(x => x[1]).join(', ') + ' opened; MCP: ' + active + ' active alerts';
      });
      await step(pn, at + 'On an event page press "2 tickets" twice at one spot; the page is told of a finger moving 2 px in between.', 'The dialog stays open and no quantity is chosen.', async () => {
        const got = [];
        for (const ms of [100, 400, 800]) {
          await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/2'); await pn.evaluate(() => document.querySelector('[data-action=quantity]').scrollIntoView({block: 'center'}));
          const b = await pn.locator('[data-action=quantity]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
          await pressAt(x, y); await pause(ms);
          await pn.evaluate(([x, y]) => {const target = document.elementFromPoint(x, y); target.dispatchEvent(new TouchEvent('touchmove', {bubbles: true, touches: [new Touch({identifier: 1, target, clientX: x + 1, clientY: y + 2})]}));}, [x, y]);
          await pn.mouse.down(); await pn.mouse.up(); await pause(150);
          got.push((await pn.locator('dialog[open]').count()) + ' ' + new URL(pn.url()).hash.split('/')[3]); await pn.keyboard.press('Escape');
        }
        const left = (await market(2)).length;
        check(tag + 'a small finger movement does not let a second press choose', got.every(x => x === '1 2'), got);
        return got.length + ' double presses left the dialog open at 2; MCP: ' + left + ' listings for 2';
      });
      await step(pn, at + 'On Price alerts delete the first of three alerts; on My listings take down the first of two listings.', 'The focus is on the same button of the next row.', async () => {
        for (const c of [103, 104, 105]) await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: c, adjacent_only: true});
        const k = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets[0];
        await n.write('turnrow.listings.create', {ticket_ids: [k.ticket_id], price_per_ticket_cents: 2600, split_rule: 'any', delivery_method: 'mobile_transfer'});
        const got = [];
        for (const [view, action, words] of [['alerts', 'delete-alert', 'Price alert deleted.'], ['listings', 'delist', 'Listing taken down; the seats are back in your wallet.']]) {
          await anew(view);
          const buttons = await pn.locator('[data-action=' + action + ']').evaluateAll(xs => xs.map(x => x.getAttribute('aria-label') + '|' + (x.closest('[data-alert]')?.dataset.alert || x.closest('[data-listing]')?.dataset.listing)));
          await pn.click('[data-action=' + action + '] >> nth=0'); await dialog(pn); await write(pn, 'dialog [data-action=dialog-confirm]', words); await pause(100);
          const on = await pn.evaluate(() => {const x = document.activeElement; return x.getAttribute('aria-label') + '|' + (x.closest('[data-alert]')?.dataset.alert || x.closest('[data-listing]')?.dataset.listing);});
          got.push({view, rows: buttons.length, ok: buttons.length > 1 && on === buttons[1], on});
        }
        const left = (await ends('alerts.list')).alerts.filter(a => a.status === 'active').length;
        check(tag + 'after a row is done the focus is on the next one', got.every(x => x.ok), got);
        return got.map(x => x.view + ': the second of ' + x.rows + ' rows').join('; ') + '; MCP: ' + left + ' active alerts';
      });
      await step(pn, at + 'In "Edit listing", clear only the day of "Take it down on" and save. In "Set a price alert", type only the month and day of "Stop watching on" and save.',
        'Each dialog stays open and names the field; the listing keeps its end and no price alert is made.', async () => {
        await anew('listings');
        await pn.click('[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]'); await dialog(pn);
        await pn.focus('dialog input[name=expires]'); await pn.keyboard.press('ArrowRight'); await pn.keyboard.press('Backspace');
        await pn.click('dialog [data-action=dialog-submit]'); await pause(800); await settled(pn);
        const edit = await pn.locator('dialog[open] [data-form-error]').allInnerTexts(), kept = (await listingNow()).expires_at;
        await pn.keyboard.press('Escape');
        const before = (await ends('alerts.list')).alerts.length;
        await nav(pn, '#/show/' + SJ); await pn.click('[data-action=set-alert]'); await dialog(pn);
        await pn.fill('dialog input[name=max]', '1.50'); await pn.focus('dialog input[name=expires]'); await pn.keyboard.type('1012');
        await pn.click('dialog [data-action=dialog-submit]'); await pause(800); await settled(pn);
        const alert = await pn.locator('dialog[open] [data-form-error]').allInnerTexts(), after = (await ends('alerts.list')).alerts.length;
        if (await pn.locator('dialog[open]').count()) await pn.keyboard.press('Escape');
        check(tag + 'a date with a part missing is named and nothing is saved', /“Take it down on”: part of the date/.test(edit[0]) && kept === '2026-12-10T12:00:00+01:00' && /“Stop watching on”: part of the date/.test(alert[0]) && after === before,
          {edit, kept, alert, before, after});
        return '"' + edit[0] + '" and "' + alert[0] + '"; MCP: the listing ends ' + kept + ', ' + after + ' price alerts as before';
      });
      await step(pn, at + 'Open Explore from Dec 10, 2026. Tab to the day in "From", type 2, then 0 a quarter of a second later, and leave the field.', 'The date is Dec 20, 2026, and the events listed are from then on.', async () => {
        await nav(pn, '#/explore////2026-12-10');
        await pn.focus('input[name=from]'); await pn.keyboard.press('Tab'); await pn.keyboard.type('20', {delay: 260});
        await pause(500); await act(pn, async () => {await pn.keyboard.press('Tab'); await pn.keyboard.press('Tab');}).catch(() => {});
        const value = await pn.inputValue('input[name=from]'), hash = new URL(pn.url()).hash, shows = (await ends('shows.search', {from: '2026-12-20', limit: 1})).total;
        check(tag + 'typing a day is not interrupted', value === '2026-12-20' && hash === '#/explore////2026-12-20', {value, hash});
        return value + ', ' + hash + '; MCP: ' + shows + ' events from then on';
      });
      await step(pn, at + 'On the Sell form tick a seat, type a price, click "Back to the event" and go Back. In "Report a problem" and "Edit listing" type something and close the dialog with Escape, with Cancel and with a click beside it, opening it again each time. Then "Start over".',
        'What was typed is there each time, with a line saying that it is not sent yet. After "Start over" the field is as at first, and the next time the dialog opens without the line.', async () => {
        await nav(pn, '#/show/' + WP); await nav(pn, '#/sell/' + WP);
        await pn.check('input[name=ticket] >> nth=0'); await pn.fill('input[name=price]', '20');
        await click(pn, '#main .tr-actions a'); await act(pn, () => pn.goBack());
        const sell = [await pn.inputValue('input[name=price]'), await pn.isChecked('input[name=ticket] >> nth=0'), await pn.locator('[data-draft]').count()];
        const got = [];
        for (const [view, open, field, typed] of [['purchases', '[data-action=report-problem] >> nth=0', 'dialog textarea', 'Gate said no'], ['listings', '[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]', 'dialog input[name=price]', '35']]) {
          await tab(pn, view);
          for (const how of ['Escape', 'Cancel', 'beside']) {
            await pn.click(open); await dialog(pn); const first = await pn.inputValue(field); await pn.fill(field, typed);
            if (how === 'Escape') await pn.keyboard.press('Escape'); else if (how === 'Cancel') await pn.click('dialog [data-action=dialog-cancel]'); else await pn.mouse.click(3, 3);
            await pn.waitForSelector('dialog', {state: 'hidden'}); await pause(100);
            await pn.click(open); await dialog(pn);
            const back = await pn.inputValue(field), line = await pn.locator('dialog [data-draft]').count();
            if (line) await pn.click('dialog [data-action=start-over]');
            const over = await pn.inputValue(field); await pn.keyboard.press('Escape');
            await pn.click(open); await dialog(pn); const clean = await pn.locator('dialog [data-draft]').count(); await pn.keyboard.press('Escape');
            got.push({view, how, ok: back === typed && line === 1 && over === first && clean === 0});
          }
        }
        const price = (await listingNow()).price_per_ticket_cents;
        check(tag + 'what was typed and not sent is kept, says so, and can be dropped', same(sell, ['20', true, 1]) && got.every(x => x.ok) && price === 4100, {sell, got, price});
        return 'Sell: €' + sell[0] + ', seat ticked; ' + got.length + ' dialogs opened again with their entries; MCP: the listing is still ' + money(price);
      });
      await step(pn, at + 'Press "List tickets" on an untouched Sell form; a price alert is then deleted over MCP, so the background check draws the page anew.', 'The message that a seat must be ticked stays.', async () => {
        await nav(pn, '#/sell/' + SC); await pn.click('[data-action=list]');
        const first = await text(pn, '#main [data-form-error]'), syncs = Number(await pn.getAttribute('#app', 'data-syncs') || 0);
        const alert = (await n.write('turnrow.alerts.create', {show_id: WP, quantity: 3, max_all_in_per_ticket_cents: 100, adjacent_only: false})).alert;
        await n.write('turnrow.alerts.delete', {id: alert.alert_id});
        await pn.waitForFunction(k => Number(document.querySelector('#app').dataset.syncs || 0) > k, syncs, {timeout: 20000});
        const then = (await pn.textContent('#main [data-form-error]')).trim();
        check(tag + 'the Sell form\'s own message stays through a background redraw', first === then && /seat/.test(first), {first, then});
        return '"' + then + '"';
      });
      await step(pn, at + 'Two tickets for Chicago are bought over MCP and delivered, and the event is rescheduled, so they can be refunded; one is listed for resale. On Purchases, click "Refund" and confirm. The listing is then taken down over MCP; click "Refund" again, and its answer is lost.',
        'The refusal says that some of the tickets are listed, and to take the listing down in My listings first. The second time the page says "Refunded …".', async () => {
        const m = (await ends('listings.search', {show_id: MORE, quantity: 2, limit: 200})).listings.find(l => !l.own);
        const p = (await n.write('turnrow.purchases.create', {listing_id: m.listing_id, quantity: 2, max_total_cents: 10000000})).purchase;
        await n.world.apply({event_id: 'n1-delivery', at: START, operation: 'purchase.deliver', payload: {purchase_ref: {buyer_account_id: data('seed.json').account_id, show_id: MORE, listing_id: m.listing_id}}});
        const show = (await ends('shows.get', {show_id: MORE})).show, later = t => new Date(Date.parse(t) + 7 * 86400000 + 3600000).toISOString().slice(0, 19) + '+01:00';
        await n.world.apply({event_id: 'n1-moved', at: '2026-12-03T10:00:00+01:00', operation: 'show.change', payload: {show_id: MORE, change: 'rescheduled', new_starts_at: later(show.starts_at), new_ends_at: later(show.ends_at)}});
        const k = (await ends('wallet.list', {show_id: MORE, status: ['held']})).tickets.find(x => x.purchase_id === p.purchase_id);
        const l = (await n.write('turnrow.listings.create', {ticket_ids: [k.ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing;
        const refund = '[data-purchase="' + p.purchase_id + '"] [data-action=refund]', state = async () => (await bought()).find(x => x.purchase_id === p.purchase_id).status;
        await tab(pn, 'purchases'); await pn.click(refund); await dialog(pn); await pn.click('dialog [data-action=dialog-confirm]'); await refused(pn, 'invalid_state');
        const why = await saysNow(), still = await state();
        await n.write('turnrow.listings.delist', {id: l.listing_id});
        await nav(pn, '#/purchases'); const ids = await loseAnswers('purchases.refund', 1);
        await pn.click(refund); await dialog(pn); await pn.click('dialog [data-action=dialog-confirm]');
        await pn.waitForFunction(() => /^(Refunded|The connection)/.test(document.querySelector('#status').textContent)); await settled(pn);
        const done = await saysNow(), line = await seen('#status'), end = await state();
        await pn.unroute('**/api/call');
        check(tag + 'a refund of listed tickets says what to do first; one whose answer was lost says it was made', /listed for resale/.test(why) && /My listings/.test(why) && still !== 'refunded' && /^Refunded/.test(done) && line.shown && end === 'refunded' && ids.length === 2,
          {why, still, done, line, end});
        return '"' + why + '"; then "' + done + '"; MCP: ' + still + ', then ' + end;
      });
      await step(pn, at + 'Choose a listing that another fan has just added; it is then taken off the market. Open its address again later, and the address of a listing still offered.', 'Both times one line says that the listing is no longer available, on screen: where the order summary was, and at the top of the page. An address opens its page at the top.', async () => {
        const T = '2026-12-03T10:00:00+01:00', id = 'mkt-n1-gone';
        await n.world.apply({event_id: 'n1-added', at: T, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: id, listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '20', seat_ids: ['A-20-1', 'A-20-2'],
          price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: T}}]}});
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/2');
        await click(pn, '.tr-ticket[data-listing="' + id + '"]');
        const open = await pn.locator('[data-checkout]').count();
        await n.world.apply({event_id: 'n1-removed', at: T, operation: 'market.update', payload: {changes: [{op: 'remove', listing_id: id}]}});
        await pn.waitForSelector('[data-checkout]', {state: 'detached', timeout: 20000}); await settled(pn); await pause(200);
        const lines = () => pn.locator('[data-listing-gone]').allInnerTexts();
        const now = await lines(), where = await seen('[data-listing-gone]');
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/2//' + id);
        const later = await lines(), whereLater = await seen('[data-listing-gone]'), left = await market(2), offered = left.some(l => l.listing_id === id);
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/2//' + left[0].listing_id);
        const top = await pn.evaluate(() => [scrollY, !!document.querySelector('[data-checkout]')]);
        check(tag + 'a chosen listing that is gone says so, at once and later', open === 1 && same(now, ['That listing is no longer available.']) && same(later, now) && where.shown && whereLater.shown && whereLater.scroll === 0 && same(top, [0, true]) && !offered, {top, open, now, where, later, whereLater});
        return '"' + now[0] + '" at ' + where.top + ' px, and later at ' + whereLater.top + ' px; MCP: not on the market';
      });
      await step(pn, at + 'On Price alerts, close "Delete" with its Cancel button and open it again in the same moment, as a script or an assistive tool can; then confirm. Do the same with "Edit" on My listings after typing a price.',
        'The confirmation still works: the alert is deleted. The dialog holds the price typed before, and the listing is unchanged.', async () => {
        const made = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 102, adjacent_only: true})).alert, card = '[data-alert="' + made.alert_id + '"] [data-action=delete-alert]';
        const reopen = open => pn.evaluate(s => {document.querySelector('dialog [data-action=dialog-cancel]').click(); document.querySelector(s).click();}, open);
        await anew('alerts'); await pn.click(card); await dialog(pn); await reopen(card); await pause(200);
        await pn.focus('dialog [data-action=dialog-confirm]'); await pn.keyboard.press('Enter'); const said = await says(/^Price alert deleted/); await settled(pn);
        const status = (await ends('alerts.list')).alerts.find(a => a.alert_id === made.alert_id).status;
        const edit = '[data-listing="' + mine.listing_id + '"] [data-action=edit-listing]';
        await anew('listings'); await editOpen('37'); await reopen(edit); await pause(200);
        const price = await pn.inputValue('dialog input[name=price]'); await pn.keyboard.press('Escape'); await pause(200);
        const stands = (await listingNow()).price_per_ticket_cents;
        check(tag + 'a dialog opened again at once still works', said === 'Price alert deleted.' && status === 'deleted' && price === '37' && stands === 4100, {said, status, price, stands});
        return '"' + said + '"; MCP: ' + status + '; the dialog holds €' + price + ', the listing is still ' + money(stands);
      });
      await step(pn, at + 'On Price alerts press the mouse button down on "Refresh" and hold it for 5 seconds; an alert is set over MCP meanwhile. Let go.', 'The click counts: the page reads everything again and shows the new alert.', async () => {
        await nav(pn, '#/explore'); await tab(pn, 'alerts'); await pause(3500); await settled(pn);
        await pn.locator('[data-action=refresh]').scrollIntoViewIfNeeded();
        const b = await pn.locator('[data-action=refresh]').boundingBox();
        await pn.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pn.mouse.down();
        const made = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 106, adjacent_only: true})).alert;
        await pause(5000); const before = await renders(pn), node = await pn.evaluate(() => document.activeElement.dataset.action);
        await pn.mouse.up(); await pause(300); await settled(pn);
        const drawn = await renders(pn) - before, card = await pn.locator('[data-alert="' + made.alert_id + '"]').count();
        check(tag + 'a click on Refresh is not lost to a background redraw', drawn === 1 && card === 1 && node === 'refresh', {drawn, card, node});
        return 'One redraw by the click; MCP: ' + made.alert_id + ' is on the page';
      });
      await step(pn, at + 'With the focus on another control, press the mouse button down on "Set price alert", then on an event card on Explore; something changes over MCP; let go after 4.5 seconds. Then press "Set price alert" while the page is already reading a change, and let go when that is done.',
        'Each click counts: the dialog opens, the event opens, the dialog opens. The page shows the changes afterwards.', async () => {
        const got = {}, set = '[data-action=set-alert]', card = '#main .tr-showcard a, #main a.tr-showcard', change = c => n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: c, adjacent_only: true}), made = [];
        const down = async sel => {const x = pn.locator(sel).first(); await x.scrollIntoViewIfNeeded(); const b = await x.boundingBox(); await pn.mouse.move(b.x + b.width / 2, b.y + Math.min(20, b.height / 2)); await pn.mouse.down();};
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/2'); await pause(3500); await settled(pn);
        await pn.focus('.tr-nav [data-tab=wallet]'); await down(set); made.push((await change(111)).alert); await pause(4500); await pn.mouse.up(); await pause(200);
        got.alert = await pn.locator('dialog[open]').count(); await pn.keyboard.press('Escape'); await pause(100);
        await nav(pn, '#/explore'); await pause(3500); await settled(pn);
        await pn.focus('.tr-nav [data-tab=wallet]'); await down(card); made.push((await change(112)).alert); await pause(4500); await pn.mouse.up(); await pause(300); await settled(pn);
        got.card = new URL(pn.url()).hash.startsWith('#/show/');
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/2'); await pause(3500); await settled(pn);
        let reads = 0; const slow = async r => {if (r.request().postDataJSON()?.name === 'turnrow.shows.get') {reads++; await pause(1500);} return r.fallback();};
        await pn.route('**/api/call', slow); made.push((await change(113)).alert); for (let i = 0; i < 200 && !reads; i++) await pause(100);
        const drawn = await renders(pn); await down(set);
        // 6 seconds: the button is held no longer than the page waits for its release (8 seconds).
        await pn.waitForFunction(k => Number(document.querySelector('#app').dataset.renders) > k, drawn, {timeout: 6000}).catch(() => {}); await pn.mouse.up(); await pause(200); got.reading = [reads > 0, await pn.locator('dialog[open]').count()];
        await pn.keyboard.press('Escape'); await pn.unroute('**/api/call', slow); await tab(pn, 'alerts'); await pn.click('[data-action=refresh]'); await pause(300); await settled(pn);
        got.shown = await pn.evaluate(ids => ids.filter(id => document.querySelector('[data-alert="' + id + '"]')).length, made.map(a => a.alert_id));
        for (const a of made) await n.write('turnrow.alerts.delete', {id: a.alert_id}); await nav(pn, '#/explore');
        check(tag + 'a click held through a change is not lost', got.alert === 1 && got.card && got.reading[0] && got.reading[1] === 1 && got.shown === 3, got);
        return 'Dialog, event and dialog opened; MCP: ' + got.shown + ' alerts set meanwhile, all on the page';
      });
      await step(pn, at + 'On Price alerts press the mouse button down beside the list and never let go; an alert is set over MCP. Do the same with the button let go outside the page\'s knowledge (the window loses the focus).', 'The page shows the new alert all the same: after about 8 seconds at most, and within a check or two once the window has lost the focus.', async () => {
        const took = [];
        for (const how of ['held', 'blur']) {
          await nav(pn, '#/explore'); await tab(pn, 'alerts'); await settled(pn); await pn.evaluate(() => scrollTo(0, 0));
          const b = await pn.locator('.tr-page-title').boundingBox(); await pn.mouse.move(b.x + 2, b.y + 2); await pn.mouse.down();
          if (how === 'blur') await pn.evaluate(() => window.dispatchEvent(new Event('blur')));
          const made = (await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: how === 'held' ? 108 : 109, adjacent_only: true})).alert, since = Date.now();
          await pn.waitForSelector('[data-alert="' + made.alert_id + '"]', {timeout: 15000}).catch(() => {}); took.push(Date.now() - since); await pn.mouse.up();
          await n.write('turnrow.alerts.delete', {id: made.alert_id});
        }
        check(tag + 'a press that never ends does not stop the page from being kept current', took[0] < 13000 && took[1] < 7500, took);
        return 'The new alert showed after ' + took.map(t => (t / 1000).toFixed(1) + ' s').join(' and ') + '; MCP: both alerts set, then deleted';
      });
      await step(pn, at + 'Tab to "Seats together" and press Space, twice.', 'The box is ticked, then not, and keeps the focus both times.', async () => {
        await nav(pn, '#/show/' + SJ + '/2');
        const got = [];
        for (let i = 0; i < 2; i++) {
          if (!i) await pn.focus('input[name=together]');
          await act(pn, () => pn.keyboard.press('Space')); await pause(100);
          got.push(await pn.evaluate(() => [document.activeElement.name || document.activeElement.tagName, document.querySelector('input[name=together]').checked]));
        }
        const together = (await ends('listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, limit: 200})).total;
        check(tag + '"Seats together" keeps the focus', same(got, [['together', true], ['together', false]]), got);
        return JSON.stringify(got) + '; MCP: ' + together + ' listings with seats together';
      });
      await step(pn, at + 'Type a price in "Edit listing" of two listings, in "Set a price alert" and on the Sell form, and send none. Open them again one by one and press "Start over": first the first listing, then the alert, then the Sell form.',
        '"Start over" empties only its own form; what was typed in the others is still there.', async () => {
        const free = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets, made = [];
        for (const [i, c] of [[0, 2700], [1, 2800]]) made.push((await n.write('turnrow.listings.create', {ticket_ids: [free[i].ticket_id], price_per_ticket_cents: c, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing);
        await anew('listings');
        const forms = {
          one: ['dialog input[name=price]', '31', async () => {await tab(pn, 'listings'); await pn.click('[data-listing="' + made[0].listing_id + '"] [data-action=edit-listing]'); await dialog(pn);}],
          two: ['dialog input[name=price]', '32', async () => {await tab(pn, 'listings'); await pn.click('[data-listing="' + made[1].listing_id + '"] [data-action=edit-listing]'); await dialog(pn);}],
          alert: ['dialog input[name=max]', '21', async () => {await nav(pn, '#/show/' + SJ + '/2'); await pn.click('[data-action=set-alert]'); await dialog(pn);}],
          sell: ['input[name=price]', '33', async () => {await nav(pn, '#/sell/' + SC);}],
        };
        const shut = async () => {if (await pn.locator('dialog[open]').count()) {await pn.keyboard.press('Escape'); await pn.waitForSelector('dialog', {state: 'hidden'});} await nav(pn, '#/explore');};
        const look = async () => {const out = {}; for (const [k, [field, , open]] of Object.entries(forms)) {await nav(pn, '#/explore'); await open(); out[k] = await pn.inputValue(field); await shut();} return out;};
        for (const [field, value, open] of Object.values(forms)) {await nav(pn, '#/explore'); await open(); await pn.fill(field, value); await shut();}
        const seenAll = [await look()];
        for (const k of ['one', 'alert', 'sell']) {await forms[k][2](); await pn.click('[data-action=start-over]'); await shut(); seenAll.push(await look());}
        const prices = (await ends('my_listings.list')).listings.filter(l => made.some(m => m.listing_id === l.listing_id)).map(l => l.price_per_ticket_cents).sort();
        for (const m of made) await n.write('turnrow.listings.delist', {id: m.listing_id});
        const want = [{one: '31', two: '32', alert: '21', sell: '33'}, {one: '27', two: '32', alert: '21', sell: '33'}, {one: '27', two: '32', alert: '', sell: '33'}, {one: '27', two: '32', alert: '', sell: ''}];
        check(tag + '"Start over" empties only its own form', seenAll.every((x, i) => Object.keys(want[i]).every(k => want[i][k] === '' ? x[k] === '' : Number(x[k]) === Number(want[i][k]) && x[k] !== '')) && prices.join() === '2700,2800', {seenAll, prices});
        return 'After each "Start over": ' + seenAll.slice(1).map(x => Object.values(x).map(v => v || 'empty').join(' / ')).join('; ') + '; MCP: both listings unchanged';
      });
      await step(pn, at + 'Two seats of one listing are sold to two buyers. On Sales transfer the first of the two.', 'The focus is on "Transfer tickets" of the other sale.', async () => {
        const free = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets, pair = free.filter(t => t.section_id === free[0].section_id && t.row === free[0].row).slice(0, 2);
        await n.write('turnrow.listings.create', {ticket_ids: pair.map(t => t.ticket_id), price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'});
        const to = 'mara@market.turnrow.example', seller = (await ends('account.get')).account.account_id;
        for (const i of [1, 2]) await n.world.apply({event_id: 'n1-sale-' + i, at: '2026-12-03T12:00:00+01:00', operation: 'sale.create', payload: {sale_id: 'sale-n1-' + i, quantity: 1, listing_ref: {seller_account_id: seller, show_id: SC}, buyer: {label: 'Mara T.', transfer_to: to}}});
        await anew('sales'); const button = '[data-action=deliver]', rows = await pn.locator(button).evaluateAll(xs => xs.map(x => x.closest('[data-sale]').dataset.sale));
        await pn.click(button + ' >> nth=0'); await dialog(pn); await pn.fill('dialog [name=transfer_to]', to); await write(pn, 'dialog [data-action=dialog-submit]', 'Tickets transferred.'); await pause(200);
        const on = await pn.evaluate(() => [document.activeElement.dataset.action, document.activeElement.closest('[data-sale]')?.dataset.sale]);
        const waiting = (await ends('sales.list')).sales.filter(s => rows.includes(s.sale_id) && !s.delivered_at).length;
        check(tag + 'after a transfer the focus is on the next one', rows.length > 1 && on[0] === 'deliver' && on[1] === rows[1] && waiting === rows.length - 1, {rows, on, waiting});
        return 'Focus: the second of ' + rows.length + ' sales; MCP: ' + waiting + ' still to transfer';
      });
      await step(pn, at + 'Type a price in "Set a price alert" and a maximum total beside "Buy", and close the dialog; the run is then reset over Infra MCP. Open both again.', 'Both are as at first.', async () => {
        const l = (await market(2))[0], address = '#/show/' + SJ + '/2//' + l.listing_id;
        await nav(pn, address); const total = await pn.inputValue('input[name=max_total]'); await pn.fill('input[name=max_total]', '999');
        await pn.click('[data-action=set-alert]'); await dialog(pn); await pn.fill('dialog input[name=max]', '21'); await pn.keyboard.press('Escape'); await pause(200);
        await n.world.reset(); await pause(4500); await settled(pn);
        await nav(pn, '#/explore');
        const again = (await market(2))[0]; await nav(pn, '#/show/' + SJ + '/2//' + again.listing_id);
        const max = await pn.inputValue('input[name=max_total]'), due = Number(await pn.getAttribute('[data-checkout] [data-total]', 'data-total'));
        await pn.click('[data-action=set-alert]'); await dialog(pn); const field = await pn.inputValue('dialog input[name=max]'), line = await pn.locator('dialog [data-draft]').count(); await pn.keyboard.press('Escape');
        check(tag + 'nothing typed before a reset is left after it', max === (due / 100).toFixed(2) && field === '' && line === 0, {total, max, due, field, line});
        return 'The maximum is €' + max + ', the total; the alert field reads "' + field + '"; MCP: ' + again.listing_id + ' at ' + money(due);
      });
      await step(pn, at + 'Set a price alert; the request never reaches Turnrow. The run is reset over Infra MCP. On the page that still shows the old data click "Buy": at once, and again after 8 seconds with the price breakdown open.',
        'Nothing is bought and no alert is set; the page says that something changed and then shows the data as it is now.', async () => {
        const got = [];
        for (const wait of [0, 8000]) {
          const l = (await market(2))[0]; await nav(pn, '#/explore'); await anew('wallet'); await nav(pn, '#/show/' + SJ + '/2//' + l.listing_id);
          const m = await unsure('alerts.create'); m.drop = 'late'; await pn.click('[data-action=set-alert]'); await dialog(pn); await pn.fill('dialog input[name=max]', '1.21'); await pn.click('dialog [data-action=dialog-submit]');
          await refused(pn, 'connection_lost'); await pn.keyboard.press('Escape'); await pause(1300); if (wait) await pn.click('[data-action=price-breakdown]');
          await n.world.reset(); m.drop = ''; const before = (await bought()).length, alerts = (await ends('alerts.list')).alerts.length;
          if (wait) {await pause(wait); await pn.keyboard.press('Escape');}
          await pn.click('[data-action=buy]'); const said = await says(/^Something changed since/); await settled(pn); await pause(3500); await m.end();
          got.push({wait, said, bought: (await bought()).length - before, alerts: (await ends('alerts.list')).alerts.length - alerts});
        }
        await nav(pn, '#/explore');
        check(tag + 'after a reset nothing is stored from the old page', got.every(x => /^Something changed since/.test(x.said) && x.bought === 0 && x.alerts === 0), got);
        return '"' + got[0].said + '"; MCP: no purchase and no alert, both times';
      });
      // The page of `view` moved so that the first button `sel` on it is at the spot (x, y), as chance could have it.
      const bring = (sel, x, y) => pn.evaluate(([sel, x, y]) => {
        const m = document.querySelector('#main'), f = document.querySelector('.tr-foot'), at = () => document.querySelector(sel).getBoundingClientRect();
        document.documentElement.style.overflowX = 'hidden'; m.style.position = 'relative'; m.style.left = m.style.top = '0px'; f.style.paddingBottom = '1200px';
        m.style.left = Math.round(x - at().left - at().width / 2) + 'px'; m.style.top = Math.round(y - at().top - at().height / 2) + 'px';
      }, [sel, x, y]);
      const still = () => pn.evaluate(() => {document.documentElement.style.overflowX = ''; document.querySelector('.tr-foot').style.paddingBottom = ''; for (const k of ['position', 'left', 'top']) document.querySelector('#main').style[k] = '';});
      await step(pn, at + 'From Price alerts open a listing, press "Buy" and go Back at once; the answer, a busy one, takes 3 seconds. Press at the same spot as soon as the "Delete" that is there now can be pressed; then again after 1.3 seconds.',
        'The first press does nothing and the button is dimmed; the later one opens the question. Nothing is deleted.', async () => {
        await n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: 107, adjacent_only: true});
        const l = await freshOne(), del = '[data-action=delete-alert]', live = async () => (await ends('alerts.list')).alerts.filter(a => a.status === 'active').length, had = await live();
        await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id); await anew('alerts'); await nav(pn, '#/show/' + SJ + '/1//' + l.listing_id);
        let go; const gate = new Promise(done => {go = done;}), hit = r => r.request().postDataJSON()?.name === 'turnrow.purchases.create';
        pn.expected.push(/status of 400 \(Bad Request\)/);
        const slow = async r => {if (!hit(r)) return r.fallback(); planted.add(r.request()); await gate; await r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: '{"code":-32001,"message":"App is locked; retry later"}'})});};
        await pn.route('**/api/call', slow);
        await pn.locator('[data-action=buy]').scrollIntoViewIfNeeded();
        const b = await pn.locator('[data-action=buy]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        await pressAt(x, y); await pn.evaluate(() => history.back()); await pn.waitForSelector(del); await pause(3000); await bring(del, x, y);
        const off = await pn.locator(del).first().isDisabled(); go();
        await pn.waitForFunction(s => !document.querySelector(s).disabled, del, {polling: 10}); await bring(del, x, y); await pn.mouse.down(); await pn.mouse.up(); await pause(100);
        const early = await pn.locator('dialog[open]').count(), sign = await pn.locator(del).first().getAttribute('aria-disabled');
        await pause(1300); await pn.mouse.down(); await pn.mouse.up(); await pause(150);
        const later = await pn.locator('dialog[open]').count(); await pn.keyboard.press('Escape'); await pn.unroute('**/api/call', slow); await still(); await nav(pn, '#/explore');
        const has = await live();
        check(tag + 'the guard counts from when a control can be pressed', off && early === 0 && sign === 'true' && later === 1 && has === had, {off, early, sign, later, had, has});
        return 'Early press: nothing, dimmed; later press: the question; MCP: ' + has + ' alerts, as before';
      });
      await step(pn, at + 'Delete the first alert; every read after it takes 1.5 seconds. Press at the same spot as soon as the "Delete" of the next alert, now there, can be pressed.', 'Nothing opens and one alert is deleted.', async () => {
        const del = '[data-action=delete-alert]', live = async () => (await ends('alerts.list')).alerts.filter(a => a.status === 'active').length, had = await live();
        await anew('alerts'); await pn.focus(del); await pn.keyboard.press('Enter'); await dialog(pn);
        const b = await pn.locator('dialog [data-action=dialog-confirm]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        const slow = async r => {if (r.request().postDataJSON()?.name !== 'turnrow.alerts.delete') await pause(1500); return r.fallback();};
        await pn.route('**/api/call', slow); const drawn = await renders(pn);
        await pressAt(x, y); await pn.waitForFunction(([s, k]) => Number(document.querySelector('#app').dataset.renders) > k && !document.querySelector(s).disabled, [del, drawn], {polling: 10}); await bring(del, x, y);
        const under = await pn.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.dataset.action, [x, y]);
        await pn.mouse.down(); await pn.mouse.up(); await pause(150);
        const open = await pn.locator('dialog[open]').count(); await pn.unroute('**/api/call', slow); await still(); await nav(pn, '#/explore');
        const has = await live();
        check(tag + 'slow reads after a write do not use up the guard', under === 'delete-alert' && open === 0 && has === had - 1, {under, open, had, has});
        return 'Under the pointer: the next "Delete"; nothing opened; MCP: ' + had + ', then ' + has + ' alerts';
      });
      const clock = async () => (await n.agent.call('turnrow.account.get')).version.virtual_now || START;
      // The middle of `sel`, with the mouse resting there; a press at that spot that does not move the mouse.
      const rest = async sel => {await pn.locator(sel).first().evaluate(b => b.scrollIntoView({block: 'center'})); await pause(100); const b = await pn.locator(sel).first().boundingBox(), spot = [b.x + b.width / 2, b.y + b.height / 2]; await pn.mouse.move(...spot); return spot;};
      const tap = async () => {await pn.mouse.down(); await pn.mouse.up(); await pause(500); await settled(pn);};
      const asks = async () => (await pn.locator('dialog[open]').allInnerTexts()).join().replace(/\s+/g, ' ');
      await step(pn, at + 'Rest the mouse on "Buy"; another fan raises the price and the page draws it. Press as soon as "Buy" says the new price, and answer "Do not buy". On another listing the price rises just before a press on "Buy", which is refused: press the same spot as soon as "Buy" is back, and again a second later. Then press "Buy" and answer "Buy for" the new price. Open that listing anew and press "Buy" at once.',
        'No press buys at a price that came under it: the order summary says the new total and the one before, and "Buy" asks, naming both. The answer buys. At an unchanged price "Buy" buys at once.', async () => {
        let id = 'mkt-n1-read-' + size.width; const now = await clock(), BUY = '[data-action=buy]', words = () => pn.innerText(BUY);
        const change = (name, c) => n.world.apply({event_id: 'n1-read-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        const back = was => pn.waitForFunction(t => {const b = document.querySelector('[data-action=buy]'); return b && !b.disabled && b.innerText !== t;}, was, {polling: 10, timeout: 20000});
        const add = (name, row, c) => change(name, {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row, seat_ids: [1, 2, 3, 4].map(x => 'A-' + row + '-' + x), price_per_ticket_cents: c, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        await add('add', '20', 4000);
        const had = (await bought()).length; await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await rest(BUY);
        const first = await words(); await change('up-1', {op: 'reprice', price_per_ticket_cents: 4500}); await back(first); await tap();
        const asked = await asks(), one = (await bought()).length - had; check(tag + 'a press on Buy just after the page drew a new price buys nothing', one === 0, {asked, one});
        if (asked) await pn.click('dialog [data-action=dialog-cancel]'); await pause(300);
        const kept = await saysNow(), line = (await pn.locator('[data-changed]').allInnerTexts()).join(); await pause(1300);
        // Another listing, whose next price the page does not see before the press.
        await nav(pn, '#/explore'); await change('gone-1', {op: 'remove'}); id += '-b'; await add('add-2', '15', 4500); await nav(pn, '#/show/' + SJ + '/1//' + id); await rest(BUY); let sent = false;
        const blind = r => {const name = r.request().postDataJSON()?.name; if (/purchases\.create/.test(name)) sent = true; return name === 'turnrow.account.get' && !sent ? r.abort() : r.fallback();};
        pn.expected.push(/ERR_FAILED/); await pn.route('**/api/call', blind);
        const second = await words(), before = (await bought()).length; await change('up-2', {op: 'reprice', price_per_ticket_cents: 5000}); await pn.mouse.down(); await pn.mouse.up();
        await back(second); const third = await words(), refusal = await saysNow(); await tap(); await pause(500); await tap();
        const two = (await bought()).length - before; await pn.unroute('**/api/call', blind); if (await pn.locator('dialog[open]').count()) await pn.keyboard.press('Escape'); await pause(1300);
        const priced = third.split(' for ')[1];
        await pn.click(BUY); const question = await asks(); if (question) await pn.click('dialog [data-action=dialog-confirm]'); await says(/^Bought 1 ticket/); await settled(pn);
        const three = (await bought()).length - before;
        await nav(pn, '#/show/' + SJ + '/1'); await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await pn.click(BUY); const plain = await asks(); await says(/^Bought 1 ticket/); await settled(pn);
        const four = (await bought()).length - before; await nav(pn, '#/explore'); await change('gone', {op: 'remove'});
        const told = [first, second].map(t => t.split(' for ')[1]);
        check(tag + 'Buy never buys at a price that came with a redraw before the person has answered for it, and buys at once at an unchanged one', asked.includes(told[0]) && asked.includes(told[1]) && kept === 'Nothing was bought.' && line.includes(told[0]) && line.includes(told[1])
          && /^Something changed since/.test(refusal) && two === 0 && question.includes(told[1]) && question.includes(priced) && three === 1 && plain === '' && four === 2, {told, priced, asked, one, kept, line, refusal, two, question, three, plain, four});
        return '"' + line + '"; the question: "' + question + '"; MCP: no purchase before the answer, then ' + three + ', then ' + four;
      });
      await step(pn, at + 'On Price alerts rest the mouse on the first "Delete"; an alert set over MCP moves another card\'s "Delete" there. Press 0.7 seconds after the redraw, and again a second later. Then scroll the next "Delete" to the resting mouse just after another change, and press.',
        'The first press does nothing; the later one opens the question, which names the event. A button that a scroll brought there takes the press at once. Nothing is deleted.', async () => {
        const del = '[data-action=delete-alert]', set = c => n.write('turnrow.alerts.create', {show_id: SJ, quantity: 2, max_all_in_per_ticket_cents: c, adjacent_only: true}), live = async () => (await ends('alerts.list')).alerts.filter(a => a.status === 'active').length;
        const syncs = () => pn.getAttribute('#app', 'data-syncs').then(Number), drawn = k => pn.waitForFunction(k => Number(document.querySelector('#app').dataset.syncs || 0) > k, k, {polling: 10, timeout: 20000});
        for (const c of [111, 112, 113]) await set(c);
        await nav(pn, '#/explore'); await anew('alerts'); await pn.evaluate(() => scrollTo(0, 0)); await pause(1300);
        const b = await pn.locator(del).first().boundingBox(), spot = [b.x + b.width / 2, b.y + b.height / 2], at0 = () => pn.evaluate(([x, y]) => {const c = document.elementFromPoint(x, y)?.closest('button'); return c?.dataset.action === 'delete-alert' ? c.closest('[data-alert]').dataset.alert : null;}, spot);
        await pn.mouse.move(...spot); const aimed = await at0(); let k = await syncs(); await set(114); await drawn(k); await pause(700);
        const under = await at0(); await pn.mouse.down(); await pn.mouse.up(); await pause(150); const early = await asks(); if (early) await pn.keyboard.press('Escape');
        await pause(1200); await pn.mouse.down(); await pn.mouse.up(); await pause(150); const later = await asks(); await pn.keyboard.press('Escape'); await pause(1300);
        await pn.evaluate(() => {document.querySelector('.tr-foot').style.paddingBottom = '900px';}); k = await syncs(); await set(115); await drawn(k);
        await pn.evaluate(([s, y]) => {const r = document.querySelectorAll(s)[3].getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - y);}, [del, spot[1]]); await pn.mouse.down(); await pn.mouse.up(); await pause(150);
        const brought = await asks(); await pn.keyboard.press('Escape'); await pn.evaluate(() => {document.querySelector('.tr-foot').style.paddingBottom = '';});
        const has = await live(); await nav(pn, '#/explore');
        check(tag + 'a "Delete" of another alert that a redraw put under the resting mouse does not open its question at once; one brought there by a scroll does', !!under && under !== aimed && early === '' && /Hertha/.test(later) && /Hertha/.test(brought) && has >= 5, {aimed, under, early, later, brought, has});
        return 'First press: nothing; later: "' + later + '"; after a scroll: the question at once; MCP: ' + has + ' alerts watching';
      });
      await step(pn, at + 'On Sell tickets tick two seats and type a price; one of the two is listed over MCP. Press "List tickets", which is refused, and press it again; answer "Do not list", then press it again and answer "List 1 ticket".',
        'The page asks before it lists fewer seats than were ticked, and names both. Only the last answer lists.', async () => {
        const free = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets, pair = free.filter(t => t.section_id === free[0].section_id && t.row === free[0].row).slice(0, 2), LIST = '[data-action=list]', mine = async () => (await ends('my_listings.list')).listings.length;
        await nav(pn, '#/sell/' + SC); for (const t of pair) await pn.check('input[name=ticket][value="' + t.seat_id + '"]'); await pn.fill('input[name=price]', '30');
        await n.write('turnrow.listings.create', {ticket_ids: [pair[0].ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'}); const had = await mine();
        await pn.click(LIST); await refused(pn, 'stale_version'); await pn.click(LIST); await pause(500); await settled(pn);
        const question = await asks(), one = await mine() - had; if (question) await pn.click('dialog [data-action=dialog-cancel]'); await pause(300);
        const kept = await saysNow(), two = await mine() - had;
        if (question) {await pn.click(LIST); await dialog(pn); await pn.click('dialog [data-action=dialog-confirm]'); await says(/^Listed /); await settled(pn);}
        const three = await mine() - had; await nav(pn, '#/explore');
        check(tag + 'List tickets asks before it lists fewer seats than were ticked', pair.length === 2 && one === 0 && /can no longer be listed/.test(question) && /List 1 ticket/.test(question) && kept === 'Nothing was listed.' && two === 0 && three === 1, {question, one, kept, two, three});
        return '"' + question + '"; MCP: no listing before the answer, then ' + three;
      });
      await step(pn, at + 'Press "Buy"; the request never reaches Turnrow. The assistant buys that seat, so the page shows the next seat at the same total. With the connection back, press "Buy" at once and answer "Do not buy"; then press it again and answer "Buy for".',
        'The press only settles the earlier try: the page says that it did not go through and asks before it buys the other seat. Nothing is bought until the answer, then one ticket.', async () => {
        const id = 'mkt-n1-lost-' + size.width, now = await clock(), BUY = '[data-action=buy]', head = () => pn.innerText('.tr-checkout h3');
        const change = (name, c) => n.world.apply({event_id: 'n1-lost-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        await change('add', {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '19', seat_ids: ['A-19-1', 'A-19-2', 'A-19-3', 'A-19-4'], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); let off = true;
        const cut = r => off && r.request().postDataJSON()?.name === 'turnrow.purchases.create' ? r.abort('connectionreset') : r.fallback();
        pn.expected.push(/ERR_CONNECTION_RESET/); await pn.route('**/api/call', cut); const first = await head();
        await pn.click(BUY); await refused(pn, 'connection_lost');
        await n.write('turnrow.purchases.create', {listing_id: id, quantity: 1, max_total_cents: 900000}); const had = (await bought()).length;
        await pn.waitForFunction(t => {const h = document.querySelector('.tr-checkout h3'), b = document.querySelector('[data-action=buy]'); return h && h.innerText !== t && b && !b.disabled;}, first, {polling: 10, timeout: 20000});
        off = false; const second = await head(); await pn.click(BUY); await pause(700); await settled(pn);
        const question = await asks(), one = (await bought()).length - had; if (question) await pn.click('dialog [data-action=dialog-cancel]'); await pause(300);
        const kept = await saysNow(), two = (await bought()).length - had;
        if (question) {await pn.click(BUY); await dialog(pn); await pn.click('dialog [data-action=dialog-confirm]'); await says(/^Bought 1 ticket/); await settled(pn);}
        const three = (await bought()).length - had; await pn.unroute('**/api/call', cut); await nav(pn, '#/explore'); await change('gone', {op: 'remove'});
        check(tag + 'after a lost Buy the next press buys no other seat before the person has answered', first !== second && one === 0 && /did not go through/.test(question) && question.includes('Seat 2') && question.includes('Seat 1') && kept === 'Nothing was bought.' && two === 0 && three === 1, {first, second, question, one, kept, two, three});
        return '"' + question + '"; MCP: no purchase before the answer, then ' + three;
      });
      await step(pn, at + 'Choose "Up to €50.00 each" and open a listing. Its price rises above that, so the order summary goes, and falls again to another price than before: press "Buy". Answer "Do not buy", close the order summary, choose the listing again and press "Buy"; then reload the page and press "Buy" once more.',
        'The order summary says the total now and the one before, and "Buy" asks each time. Nothing is bought.', async () => {
        const id = 'mkt-n1-limit-' + size.width, now = await clock(), BUY = '[data-action=buy]', had = (await bought()).length, got = [];
        const change = (name, c) => n.world.apply({event_id: 'n1-limit-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        await change('add', {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '18', seat_ids: ['A-18-1', 'A-18-2'], price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id + '//5000'); const total = async () => (await pn.innerText(BUY)).split(' for ')[1], first = await total();
        const ask = async () => {
          const line = (await pn.locator('[data-changed]').allInnerTexts()).join(); await pn.click(BUY); await pause(500); await settled(pn);
          const question = await asks(); got.push({line, question, more: (await bought()).length - had}); if (question) await pn.click('dialog [data-action=dialog-cancel]'); await pause(300);
        };
        await change('up', {op: 'reprice', price_per_ticket_cents: 4600}); await pn.waitForFunction(() => !document.querySelector('[data-action=buy]') && document.querySelector('[data-listing-gone]'), null, {polling: 10, timeout: 20000});
        await change('down', {op: 'reprice', price_per_ticket_cents: 4200}); await pn.waitForSelector(BUY); await settled(pn); const second = await total(); await ask();
        if (await pn.locator(BUY).count()) {
          await pn.focus('h3.tr-count'); await pn.keyboard.press('Escape'); await pn.waitForSelector('[data-checkout]', {state: 'detached'}); await settled(pn);
          await click(pn, '.tr-ticket[data-listing="' + id + '"]'); await pn.waitForSelector(BUY); await settled(pn); await ask();
          await reload(pn); await pn.waitForSelector(BUY); await settled(pn); await ask();
        }
        await nav(pn, '#/explore'); await change('gone', {op: 'remove'});
        check(tag + 'Buy asks at a price that came while the listing was off the page, and again after the order summary was closed or the page reloaded', first !== second && got.length === 3 && got.every(x => x.more === 0 && [x.line, x.question].every(t => t.includes(first) && t.includes(second))), {first, second, got});
        return '"' + got[0].line + '"; asked ' + got.length + ' times; MCP: no purchase';
      });
      await step(pn, at + 'On Sell tickets tick two seats and type a price; one of the two is listed over MCP. Then, without a refusal, press "Refresh"; or go to another page and come back; or reload the tab; or be on another page when the seat goes. Each time press "List tickets" and answer "Do not list".',
        'Each time the page names the seat that can no longer be listed, and asks before it lists the other. Nothing is listed.', async () => {
        const LIST = '[data-action=list]', got = {}, all = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets.filter(t => !t.open_claim_id), pair = all.filter(t => t.section_id === all[0].section_id && t.row === all[0].row).slice(0, 2);
        const mine = async () => (await ends('my_listings.list')).listings.filter(l => l.status === 'active');
        for (const how of ['refresh', 'back', 'reload', 'draft']) {
          await nav(pn, '#/explore'); await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]');
          for (const t of pair) await pn.check('input[name=ticket][value="' + t.seat_id + '"]'); await pn.fill('input[name=price]', '30');
          if (how === 'draft') await nav(pn, '#/explore');
          const {listing} = await n.write('turnrow.listings.create', {ticket_ids: [pair[0].ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'}), had = (await mine()).map(l => l.listing_id);
          if (how === 'refresh') await act(pn, () => pn.click('[data-action=refresh]')); else if (how === 'reload') await reload(pn); else {if (how === 'back') await nav(pn, '#/explore'); await nav(pn, '#/sell/' + SC);}
          await pn.waitForSelector(LIST); await settled(pn);
          const named = /can no longer be listed/.test(await pn.innerText('#main')), ticked = await pn.locator('input[name=ticket]:checked').count(); await pn.click(LIST); await pause(500); await settled(pn);
          const question = await asks(); if (question) await pn.click('dialog [data-action=dialog-cancel]'); await pause(200);
          const more = (await mine()).filter(l => !had.includes(l.listing_id)); got[how] = {named, ticked, question, more: more.length};
          for (const l of [listing, ...more]) await n.write('turnrow.listings.delist', {id: l.listing_id});
        }
        await nav(pn, '#/explore'); await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]'); await nav(pn, '#/explore');
        check(tag + 'List tickets asks before it lists fewer seats than were ticked, also after Refresh, another page, a reload or a form opened again', pair.length === 2 && Object.values(got).every(x => x.named && x.ticked === 1 && /can no longer be listed/.test(x.question) && /List 1 ticket/.test(x.question) && x.more === 0), got);
        return Object.keys(got).join(', ') + ': asked each time; "' + got.refresh.question + '"; MCP: nothing listed by the page';
      });
      await step(pn, at + 'Press "Buy" on a listing. Four seconds later open another listing by its address, with its "Buy" under the resting mouse, and press at once without moving the mouse. Then the same with no wait before the other listing is opened.',
        'Both presses buy: one ticket of each listing. (A second press straight after the first is held as before: the steps above.)', async () => {
        const now = await clock(), BUY = '[data-action=buy]', got = [], event = (name, changes) => n.world.apply({event_id: 'n1-spot-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes}});
        const made = (id, row) => ({op: 'add', listing_id: id, listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row, seat_ids: [1, 2, 3, 4].map(x => 'A-' + row + '-' + x), price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        const [a, b] = ['a', 'b'].map(x => 'mkt-n1-spot-' + x + '-' + size.width); await event('add', [made(a, '17'), made(b, '16')]);
        for (const wait of [4000, 0]) {
          await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + a); const spot = await rest(BUY), had = (await bought()).length;
          await pn.mouse.down(); await pn.mouse.up(); await says(/^Bought 1 ticket/); await settled(pn); await pause(wait);
          await nav(pn, '#/show/' + SJ + '/1//' + b); await pn.evaluate(([s, y]) => {const r = document.querySelector(s).getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - y);}, [BUY, spot[1]]);
          const under = await pn.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-checkout] button')?.dataset.action, spot);
          await pn.mouse.down(); await pn.mouse.up(); await pause(1000); await settled(pn); got.push({wait, under, more: (await bought()).length - had});
        }
        await nav(pn, '#/explore'); await event('gone', [a, b].map(id => ({op: 'remove', listing_id: id})));
        check(tag + 'a press at the spot of an old press counts as soon as another page is there', got.every(x => x.under === 'buy' && x.more === 2), got);
        return got.map(x => x.wait + ' ms between: ' + x.more + ' purchases').join('; ') + ' (MCP)';
      });
      await step(pn, at + 'Look at a listing for 1 ticket, for 2 and for 1 again; its price rises. Press "Buy" and answer "Buy for"; the request does not reach Turnrow. With the connection back, choose 2 tickets and press "Buy": answer "Do not buy", reload the page, press "Buy" again and answer "Buy for". Then the first request arrives after all.',
        'Each press asks, and says that it is not known yet whether the earlier try went through. The answer buys the 2 tickets; the late request buys nothing.', async () => {
        const id = 'mkt-n1-open-' + size.width, now = await clock(), BUY = '[data-action=buy]', got = [];
        const change = (name, c) => n.world.apply({event_id: 'n1-open-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        const choose = async count => {
          await pn.click('[data-action=quantity]'); await pn.click('dialog [data-quantity="' + count + '"]');
          await pn.waitForFunction(c => document.querySelector('[data-action=quantity]')?.innerText.startsWith(c + ' ') && !document.querySelector('[data-action=buy]'), count); await settled(pn);
          await click(pn, '.tr-ticket[data-listing="' + id + '"]'); await pn.waitForSelector(BUY); await settled(pn);
        };
        await change('add', {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '14', seat_ids: [1, 2, 3, 4].map(x => 'A-14-' + x), price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await choose(2); await choose(1); const first = await pn.innerText(BUY);
        await change('up', {op: 'reprice', price_per_ticket_cents: 4600}); await pn.waitForFunction(t => {const b = document.querySelector('[data-action=buy]'); return b && !b.disabled && b.innerText !== t;}, first, {polling: 10, timeout: 20000});
        const had = (await bought()).length, m = await unsure('purchases.create'); m.drop = 'late';
        await pn.click(BUY); await pause(300); if (await asks()) await pn.click('dialog [data-action=dialog-confirm]'); await refused(pn, 'connection_lost'); m.drop = ''; await choose(2);
        const press = async () => {await pn.click(BUY); await pause(700); await settled(pn); const question = await asks(); got.push({question, said: await saysNow(), more: (await bought()).length - had}); return question;};
        if (await press()) await pn.click('dialog [data-action=dialog-cancel]'); await pause(300); const kept = await saysNow();
        if (await pn.locator(BUY).count()) {await reload(pn); await pn.waitForSelector(BUY); await settled(pn); if (await press()) {await pn.click('dialog [data-action=dialog-confirm]'); await says(/^Bought/); await settled(pn);}}
        const said = await saysNow(), before = (await bought()).length - had; await m.land(); await m.end(); await pause(300); const list = await bought(), after = list.length - had;
        await nav(pn, '#/explore'); await change('gone', {op: 'remove'});
        check(tag + 'after a lost Buy at the current state, Buy for another number of tickets asks instead of staying blocked, and only one of the two buys', got.length === 2 && got.every(x => /not known yet whether your earlier try went through/.test(x.question) && x.more === 0) && /^Nothing more was sent/.test(kept) && /^Bought 2 tickets/.test(said) && before === 1 && after === 1, {got, kept, said, before, after});
        return '"' + got[0].question + '"; MCP: one purchase, also after the late request';
      });
      await step(pn, at + 'On Sell tickets tick two seats and type a price; one of the two is listed over MCP; press "Refresh". It is taken down again over MCP; press "Refresh" again, then "List tickets".',
        'The form first says that the seat can no longer be listed. When it is back it is ticked again, and the form says that instead. One press lists both.', async () => {
        const LIST = '[data-action=list]', all = (await ends('wallet.list', {show_id: SC, status: ['held']})).tickets.filter(t => !t.open_claim_id), pair = all.filter(t => t.section_id === all[0].section_id && t.row === all[0].row).slice(0, 2);
        const mine = async () => (await ends('my_listings.list')).listings.filter(l => l.status === 'active'), form = () => pn.innerText('form.tr-steps [data-form-error]'), ticked = () => pn.locator('input[name=ticket]:checked').count();
        await nav(pn, '#/explore'); await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]');
        for (const t of pair) await pn.check('input[name=ticket][value="' + t.seat_id + '"]'); await pn.fill('input[name=price]', '30');
        const {listing} = await n.write('turnrow.listings.create', {ticket_ids: [pair[0].ticket_id], price_per_ticket_cents: 3000, split_rule: 'any', delivery_method: 'mobile_transfer'});
        await act(pn, () => pn.click('[data-action=refresh]')); const gone = await form(), one = await ticked();
        await n.write('turnrow.listings.delist', {id: listing.listing_id}); const had = (await mine()).map(l => l.listing_id);
        await act(pn, () => pn.click('[data-action=refresh]')); const back = await form(), two = await ticked();
        await pn.click(LIST); await pause(500); await settled(pn); const question = await asks(); if (question) await pn.keyboard.press('Escape');
        const more = (await mine()).filter(l => !had.includes(l.listing_id)); for (const l of more) await n.write('turnrow.listings.delist', {id: l.listing_id}); await nav(pn, '#/explore');
        check(tag + 'a ticked seat that can be listed again is ticked again, and the form no longer says that it cannot be listed', pair.length === 2 && /can no longer be listed/.test(gone) && one === 1 && two === 2 && !/can no longer/.test(back) && /can be listed again and is ticked/.test(back) && !question && more.length === 1 && more[0].seat_ids.length === 2, {gone, one, back, two, question, more: more.map(l => l.seat_ids)});
        return '"' + gone + '"; then "' + back + '"; MCP: one listing of 2 seats';
      });
      await step(pn, at + 'On Explore another fan changes a price twice; while the page still reads the first change, open that listing by its address. The late read comes back while the listing opens. Press "Buy". Then its price changes again and "Buy" is pressed at once.',
        'The listing shows the newest price, and the first press buys: nothing changed since the page opened. After the later change nothing is bought unasked.', async () => {
        const id = 'mkt-n1-late-' + size.width, now = await clock(), BUY = '[data-action=buy]';
        const change = (name, c) => n.world.apply({event_id: 'n1-late-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        await change('add', {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '13', seat_ids: [1, 2, 3, 4].map(x => 'A-13-' + x), price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        await nav(pn, '#/explore'); await pause(3500); await settled(pn);
        let go = null, held = false, slow = false;
        await pn.route('**/api/call', async r => {
          const {name} = r.request().postDataJSON();
          if (name === 'turnrow.shows.search' && !held) {
            const a = await r.fetch(); if ((await a.json()).next_offset) return r.fulfill({response: a});
            held = true; await new Promise(f => {go = f;}); return r.fulfill({response: a}).catch(() => {});
          }
          if (name === 'turnrow.shows.get' && slow) {slow = false; const a = await r.fetch(); go(); await pause(400); return r.fulfill({response: a});}
          return r.continue();
        });
        await change('one', {op: 'reprice', price_per_ticket_cents: 4100}); for (let i = 0; i < 150 && !go; i++) await pause(50);
        await change('two', {op: 'reprice', price_per_ticket_cents: 4200}); slow = true; const had = (await bought()).length;
        await nav(pn, '#/show/' + SJ + '/1//' + id); await pn.waitForSelector(BUY); await settled(pn); await pn.unroute('**/api/call');
        const shown = await pn.innerText(BUY); await pn.click(BUY); await pause(1200); await settled(pn);
        const first = (await bought()).length - had, said = await saysNow();
        await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await pn.waitForSelector(BUY); await settled(pn);
        await change('three', {op: 'reprice', price_per_ticket_cents: 4300}); await pn.click(BUY); await pause(1200); await settled(pn);
        const more = (await bought()).length - had - first, then = await asks() || await saysNow(); if (await asks()) await pn.keyboard.press('Escape');
        await nav(pn, '#/explore'); await change('gone', {op: 'remove'});
        check(tag + 'a late read of the page left behind does not date the page being opened, so its first Buy is not refused; a page that is really old is', held && first === 1 && /^Bought 1 ticket/.test(said) && more === 0 && /Something changed|new price/.test(then), {held, shown, first, said, more, then});
        return '"' + said.slice(0, 40) + '…"; after a later change: "' + then.slice(0, 60) + '…"';
      });
      await step(pn, at + 'Delete a price alert, list a seat, and set another alert, each with its answer lost; only the last one reached Turnrow. The connection comes back. Then lose two that never arrive, a delete and a listing.',
        'The status line says that the alert was saved, and names the two changes that did not go through. The second time it names both. The words stay.', async () => {
        const got = [], cutting = {on: false, kept: []}, WRITES = /\.(create|update|delete|delist)$/;
        const alerts = async () => (await ends('alerts.list')).alerts;
        await pn.mouse.move(1, 1); pn.expected.push(/ERR_CONNECTION_RESET/, /ERR_FAILED/, /status of 400/);
        await pn.route('**/api/call', async r => {
          const q = r.request(), b = q.postDataJSON(); if (!cutting.on || !WRITES.test(b.name)) return r.continue();
          cutting.kept.push([b.name, q.url(), await q.allHeaders(), q.postData()]); return r.abort('connectionreset');
        });
        const lost = async () => {await refused(pn, 'connection_lost'); await settled(pn);};
        for (const three of [true, false]) {
          const {alert} = await n.write('turnrow.alerts.create', {show_id: SC, quantity: 2, max_all_in_per_ticket_cents: three ? 1111 : 1112, adjacent_only: true}), euro = '12.34';
          await nav(pn, '#/explore'); await nav(pn, '#/alerts'); cutting.on = true; cutting.kept = [];
          await pn.click('[data-alert="' + alert.alert_id + '"] [data-action=delete-alert]'); await pn.click('dialog [data-action=dialog-confirm]'); await lost();
          await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]');
          const seats = pn.locator('input[name=ticket]'); for (const i of [0, 1]) if (await seats.nth(i).isChecked()) await seats.nth(i).uncheck();
          await seats.first().check(); await pn.fill('input[name=price]', '30'); await pn.click('[data-action=list]'); await lost();
          if (three) {
            await nav(pn, '#/show/' + SJ + '/1'); await pn.click('[data-action=set-alert]'); await pn.fill('dialog input[name=max]', euro); await pn.click('dialog [data-action=dialog-submit]');
            await pn.waitForFunction(() => /not known yet/.test(document.querySelector('dialog [data-form-error]')?.textContent || ''), null, {timeout: 20000}); await pn.keyboard.press('Escape'); await pause(200);
            const [, url, headers, data] = cutting.kept.findLast(x => x[0] === 'turnrow.alerts.create'); delete headers['content-length']; await pn.context().request.post(url, {headers, data});
          } else await n.write('turnrow.alerts.create', {show_id: SC, quantity: 1, max_all_in_per_ticket_cents: 1113, adjacent_only: false});
          cutting.on = false; await says(/did not go through: .*deleting.*; .*listing|did not go through: .*listing.*; .*deleting/).catch(() => {}); await pause(6000);
          const now = await alerts(); got.push({said: await saysNow(), still: now.some(a => a.alert_id === alert.alert_id && a.status === 'active'), set: now.some(a => a.max_all_in_per_ticket_cents === 1234 && a.status === 'active')});
          for (const a of now) if ([1111, 1112, 1113, 1234].includes(a.max_all_in_per_ticket_cents) && a.status === 'active') await n.write('turnrow.alerts.delete', {id: a.alert_id});
          await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]'); await nav(pn, '#/explore');
        }
        await pn.unroute('**/api/call');
        const names = x => /Your earlier tries did not go through: /.test(x.said) && /deleting the price alert for .+ \(2 tickets, up to €11\.1[12] each\)/.test(x.said) && /listing .*Seat \d+ for /.test(x.said) && x.still;
        check(tag + 'of several lost changes each one that did not go through is named, and the result of the next one does not take that away', got.length === 2 && got.every(names) && /^Price alert saved\. /.test(got[0].said) && got[0].set && !/saved/.test(got[1].said), got);
        return got.map(x => '"' + x.said + '"').join('; ');
      });
      await step(pn, at + 'At 320 px, delete a price alert whose answer is lost, and reload. Bring each button and link of the page to the top of the screen with a script.',
        'The status line is three or more lines high; none of the buttons and links lies under it.', async () => {
        const made = []; for (const c of [1121, 1122, 1123]) made.push((await n.write('turnrow.alerts.create', {show_id: SC, quantity: 2, max_all_in_per_ticket_cents: c, adjacent_only: true})).alert.alert_id);
        await pn.setViewportSize({width: 320, height: size.height}); await nav(pn, '#/explore'); await nav(pn, '#/alerts');
        const m = await unsure('alerts.delete'); m.drop = 'late';
        await pn.click('[data-alert="' + made[0] + '"] [data-action=delete-alert]'); await pn.click('dialog [data-action=dialog-confirm]'); await refused(pn, 'connection_lost'); await settled(pn); await reload(pn); await settled(pn);
        const seen = await pn.evaluate(async () => {
          const s = document.querySelector('#status'), out = {high: Math.round(s.getBoundingClientRect().height), all: 0, under: []};
          for (const x of [...document.querySelectorAll('#main button, #main a[href]')].filter(x => x.getClientRects().length)) {
            out.all++; x.scrollIntoView({block: 'start'}); await new Promise(f => requestAnimationFrame(f));
            const r = x.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t && s.contains(t)) out.under.push(x.innerText);
          }
          return out;
        });
        await m.end(); for (const id of made) await n.write('turnrow.alerts.delete', {id}); await pn.setViewportSize({width: size.width, height: size.height}); await nav(pn, '#/explore');
        check(tag + 'a control that a script brings to the top lies below a high status line', seen.high > 72 && seen.all > 5 && !seen.under.length, seen);
        return seen.all + ' controls, the line ' + seen.high + ' px high, none under it';
      });
      await step(pn, at + 'Press "Buy"; the request never reaches Turnrow. Something else changes, the page asks about the lost request, and that answer is slow. Meanwhile open the listing again and press "Buy". Then the slow answer comes. Do it once more, but only open another page meanwhile.',
        'The first time the page goes on saying "Bought 1 ticket …", never that buying did not go through. The second time it says that the earlier try did not go through.', async () => {
        const id = 'mkt-n1-slow-' + size.width, now = await clock(), BUY = '[data-action=buy]', got = [];
        const change = (name, c) => n.world.apply({event_id: 'n1-slow-' + name + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        await change('add', {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: '12', seat_ids: [1, 2, 3, 4].map(x => 'A-12-' + x), price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        await pn.mouse.move(1, 1); pn.expected.push(/ERR_CONNECTION_RESET/, /ERR_FAILED/, /status of 400/);
        for (const again of [true, false]) {
          await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await pn.waitForSelector(BUY); await settled(pn);
          let cut = true, free = null; const had = (await bought()).length;
          await pn.route('**/api/call', async r => {
            if (r.request().postDataJSON().name !== 'turnrow.purchases.create') return r.continue();
            if (cut) return r.abort('connectionreset');
            const a = await r.fetch(); if (!free) await new Promise(f => {free = f;}); return r.fulfill({response: a}).catch(() => {});
          });
          await pn.click(BUY); await refused(pn, 'connection_lost'); await settled(pn); cut = false;
          const {alert} = await n.write('turnrow.alerts.create', {show_id: SC, quantity: 1, max_all_in_per_ticket_cents: 1131, adjacent_only: false}); for (let i = 0; i < 200 && !free; i++) await pause(50);
          await nav(pn, '#/explore');
          if (again) {await nav(pn, '#/show/' + SJ + '/1//' + id); await pn.waitForSelector(BUY); await settled(pn); await pn.click(BUY); await says(/^Bought 1 ticket/); await settled(pn);}
          const before = await saysNow(), held = !!free; free?.(); await pause(7500); got.push({held, before, after: await saysNow(), more: (await bought()).length - had});
          await pn.unroute('**/api/call'); await n.write('turnrow.alerts.delete', {id: alert.alert_id});
        }
        await nav(pn, '#/explore'); await change('gone', {op: 'remove'});
        check(tag + 'a slow answer about a lost Buy never names it once a newer press has bought, and names it when nothing else was pressed', got.every(x => x.held) && /^Bought 1 ticket/.test(got[0].before) && !/did not go through/.test(got[0].after) && got[0].more === 1 && /did not go through: buying 1 ticket/.test(got[1].after) && got[1].more === 0, got);
        return '"' + got[0].after.slice(0, 60) + '"; then "' + got[1].after.slice(0, 70) + '…"';
      });
      // A dialog and a page never give way under a press: "Buy" is laid exactly behind the dialog's Cancel, where it also
      // stands by chance at some window heights and scroll positions.
      const CANCEL = 'dialog [data-action=dialog-cancel]', SAVE = 'dialog [data-action=dialog-submit]', DONE = 'dialog[open] [data-dialog-done]', BUYS = '[data-action=buy]';
      const boxOf = sel => pn.evaluate(s => {const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round);}, sel);
      const centreOf = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const offer = async (name, row) => {
        const id = 'mkt-n1-' + name + '-' + size.width, now = await clock();
        const change = (what, c) => n.world.apply({event_id: 'n1-' + name + '-' + what + '-' + size.width, at: now, operation: 'market.update', payload: {changes: [{listing_id: id, ...c}]}});
        await change('add', {op: 'add', listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row, seat_ids: [1, 2, 3, 4].map(x => 'A-' + row + '-' + x), price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: now}});
        return {id, open: async () => {await pn.mouse.move(1, 1); await nav(pn, '#/explore'); await nav(pn, '#/show/' + SJ + '/1//' + id); await pn.waitForSelector(BUYS); await settled(pn);}, gone: async () => {await nav(pn, '#/explore'); await change('gone', {op: 'remove'});}};
      };
      const openAlert = async max => {await pn.click('[data-action=set-alert]'); await dialog(pn); await pn.fill('dialog input[name=max]', max); await pn.locator('dialog .form-actions').scrollIntoViewIfNeeded();};
      const buyBehind = async () => {
        await pn.evaluate(s => {
          const at = n => {const r = document.querySelector(n).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];}, [x, y] = at(s[0]), [a, b] = at(s[1]), e = new CSSStyleSheet();
          e.replaceSync('#main ' + s[1] + '{position:relative;z-index:9;translate:' + (x - a) + 'px ' + (y - b) + 'px}'); window.behind = e; document.adoptedStyleSheets = [...document.adoptedStyleSheets, e];
        }, [CANCEL, BUYS]);
      };
      const buyBack = () => pn.evaluate(() => {document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter(s => s !== window.behind);});
      const watching = async () => (await ends('alerts.list')).alerts.filter(a => a.status === 'active' && [911, 912, 913, 914].includes(a.max_all_in_per_ticket_cents));
      const clear = async () => {await pn.unroute('**/api/call').catch(() => {}); await buyBack(); if (await pn.locator('dialog[open]').count()) await pn.keyboard.press('Escape'); await pause(200); for (const a of await watching()) await n.write('turnrow.alerts.delete', {id: a.alert_id});};
      await step(pn, at + 'Set a price alert with a listing open; the answer to "Save alert" is lost, and the page finds the alert saved by itself. Press where "Cancel" stood a second later. Once more, and press Enter in a field and the place of "Save alert" first.',
        'The dialog does not close by itself: it says "Price alert saved.", its save button is off, and its "Cancel" is a "Close" at the same place. The press closes it and reaches nothing behind it. One alert each time, nothing bought.', async () => {
        const market = await offer('stay', '11'), had = (await bought()).length, got = [];
        for (const more of [false, true]) {
          await market.open(); await openAlert('9.11'); const m = await unsure('alerts.create'); m.drop = 'late';
          await pn.click(SAVE); await refused(pn, 'connection_lost'); await pause(1300); await buyBehind(); const was = await boxOf(CANCEL); m.drop = ''; await m.land();
          await says(/^Price alert saved/); await pause(1000); const open = await pn.locator('dialog[open]').count(), words = open ? await pn.locator(DONE).innerText() : '', now = open ? await boxOf(CANCEL) : null, close = open ? await pn.innerText(CANCEL) : '';
          if (more && open) {const s = await boxOf(SAVE); await pn.mouse.click(...centreOf(s), {clickCount: 2}); await pn.evaluate(() => document.querySelector('dialog form').requestSubmit()).catch(() => {}); await pause(700);}
          await pn.mouse.click(...centreOf(was)); await pause(900); await settled(pn);
          got.push({open, words, close, moved: now && now.map((v, i) => Math.abs(v - was[i])).reduce((a, b) => Math.max(a, b)), after: await pn.locator('dialog[open]').count(), alerts: (await watching()).length, bought: (await bought()).length - had}); await clear();
        }
        await market.gone();
        check(tag + 'a dialog whose lost save the page finds done stays open with a Close at the place of Cancel, sends nothing more, and a press there reaches nothing behind it', got.every(x => x.open === 1 && x.words === 'Price alert saved.' && x.close === 'Close' && x.moved <= 1 && x.after === 0 && x.alerts === 1 && x.bought === 0), got);
        return got.map(x => '"' + x.words + '" with "' + x.close + '", ' + x.moved + ' px from "Cancel"; after the press no dialog').join('; ') + '; MCP: one alert each time, no purchase';
      });
      await step(pn, at + 'Set a price alert whose save never reaches Turnrow; something else changes. Then press "Save alert" again.',
        'The dialog stays, says that the earlier try did not go through, and its save button works: one alert.', async () => {
        const market = await offer('again', '10'); await market.open(); await openAlert('9.12'); const m = await unsure('alerts.create'); m.drop = 'late'; await pn.click(SAVE); await refused(pn, 'connection_lost'); m.late.length = 0; m.drop = '';
        const {alert} = await n.write('turnrow.alerts.create', {show_id: SC, quantity: 1, max_all_in_per_ticket_cents: 914, adjacent_only: false}); await says(/did not go through/); await pause(300);
        const words = await pn.locator('dialog[open] [data-form-error]').allInnerTexts(), on = await pn.locator(SAVE).isEnabled(), none = (await watching()).length - 1;
        await pn.click(SAVE); await says(/^Price alert saved/); await settled(pn); await n.write('turnrow.alerts.delete', {id: alert.alert_id}); const one = (await watching()).length; await clear(); await market.gone();
        check(tag + 'a dialog whose lost save did not go through says so, and its save button sends it again', /^Your earlier try did not go through: the new price alert/.test(words.join()) && on && none === 0 && one === 1, {words, on, none, one});
        return '"' + words.join() + '"; MCP: no alert, then one';
      });
      await step(pn, at + 'Set a price alert; its answer comes at once. Press where "Cancel" stood 0.3 s after the dialog has closed, with "Buy" there; then click "Buy" by its name. Set another, answered after 1.6 s: look at "Cancel" and press Escape after 0.4 s, and press where "Cancel" stood at the end.',
        'The first dialog closes. The press does nothing, and "Buy" shows that it is not ready; the click on it waits and buys one ticket. In the second dialog "Cancel" and Escape are off for a second, then "Cancel" works; the dialog stays and says "Price alert saved.".', async () => {
        const market = await offer('quick', '9'), had = (await bought()).length, got = {}; let wait = 0;
        await market.open(); await openAlert('9.13'); await buyBehind(); await pause(1300); const spot = centreOf(await boxOf(CANCEL));
        await pn.route('**/api/call', async r => {if (r.request().postDataJSON().name !== 'turnrow.alerts.create') return r.continue(); const a = await r.fetch(); await pause(wait); return r.fulfill({response: a}).catch(() => {});});
        await pn.click(SAVE); await pn.waitForSelector('dialog', {state: 'hidden'}); await pause(300); got.off = await pn.getAttribute(BUYS, 'aria-disabled'); await pn.mouse.click(...spot); await pause(200); got.none = (await bought()).length - had;
        await buyBack(); await pn.click(BUYS); await says(/^Bought 1 ticket/); await settled(pn); got.one = (await bought()).length - had;
        await pause(1300); await market.open(); await openAlert('9.14'); await buyBehind(); await pause(1300); const was = await boxOf(CANCEL); wait = 1600; await pn.click(SAVE); await pause(300);
        got.early = [await pn.locator(CANCEL).isDisabled(), await pn.innerText(SAVE)]; await pn.keyboard.press('Escape'); await pause(100); got.escape = await pn.locator('dialog[open]').count(); await pause(900); got.later = await pn.locator(CANCEL).isEnabled().catch(() => null);
        await says(/^Price alert saved/); await pause(500); got.words = await pn.locator(DONE).allInnerTexts(); await pn.mouse.click(...centreOf(was)); await pause(900); await settled(pn); got.closed = await pn.locator('dialog[open]').count(); got.end = (await bought()).length - had; await clear(); await market.gone();
        check(tag + 'a dialog closes by itself only within a second of the press on its save, holds what stood behind it for a moment, and loses no click by name', got.off === 'true' && got.none === 0 && got.one === 1 && got.early[0] === true && got.early[1] === 'Saving…' && got.escape === 1 && got.later === true && got.words.join() === 'Price alert saved.' && got.closed === 0 && got.end === 1, got);
        return 'The press bought nothing, the click by name bought one ticket; in the slow dialog "Cancel" was off, then on: "' + got.words.join() + '"; MCP: one purchase';
      });
      await step(pn, at + 'Press "Buy"; its answer is lost. Open the choice of tickets ("1 ticket"); the page finds the purchase. Press where its "Cancel" stood, then "Buy" again and answer "Do not buy". Then the same with "List tickets": its answer is lost and the page finds the listing. Each time click the link on the status line.',
        'Neither the dialog nor the page goes away by itself. The status line says what was done and links to the page that shows it. "Buy" asks "Buy again?". One purchase, one listing.', async () => {
        const market = await offer('place', '8'), had = (await bought()).length, got = {}, hash = () => pn.evaluate(() => location.hash);
        await market.open(); let m = await unsure('purchases.create'); m.drop = 'late'; await pn.click(BUYS); await refused(pn, 'connection_lost'); await pn.click('[data-action=quantity]'); await dialog(pn); const spot = centreOf(await boxOf(CANCEL)); m.drop = ''; await m.land();
        await says(/^Bought 1 ticket/); await pause(1000); got.open = await pn.locator('dialog[open]').count(); await pn.mouse.click(...spot); await pause(300); got.shut = await pn.locator('dialog[open]').count();
        await pn.waitForSelector('[data-changed]', {timeout: 9000}).catch(() => {}); await settled(pn); got.at = (await hash()).startsWith('#/show/'); got.one = (await bought()).length - had; await m.end();
        await market.open(); m = await unsure('purchases.create'); m.drop = 'late'; await pn.click(BUYS); await refused(pn, 'connection_lost'); await settled(pn); m.drop = ''; await m.land(); await says(/^Bought 1 ticket/); await pause(1500); await settled(pn); got.stays = (await hash()).startsWith('#/show/');
        if (got.stays) {await pn.click(BUYS); await dialog(pn); got.asked = await asks(); await pn.click(CANCEL); got.two = (await bought()).length - had;} await m.end();
        const before = (await ends('my_listings.list')).listings.length; await nav(pn, '#/sell/' + SC); if (await pn.locator('[data-action=start-over]').count()) await pn.click('[data-action=start-over]');
        await pn.locator('input[name=ticket]').first().check(); await pn.fill('input[name=price]', '30'); m = await unsure('listings.create'); m.drop = 'late'; await pn.click('[data-action=list]'); await refused(pn, 'connection_lost'); await settled(pn); m.drop = ''; await m.land();
        await says(/^Listed /); await pause(1500); await settled(pn); got.sell = (await hash()).startsWith('#/sell/'); got.link = (await pn.locator('#status a').allInnerTexts()).join(); if (got.link) {await pn.click('#status a'); await pause(300); await settled(pn);}
        got.end = await hash(); got.listed = (await ends('my_listings.list')).listings.length - before; await m.end(); await nav(pn, '#/explore'); await market.gone();
        check(tag + 'a purchase or a listing that the page finds by itself leaves the person where they are, with a link, and Buy asks before it buys again', got.open === 1 && got.shut === 0 && got.at && got.one === 1 && got.stays && /Buy again\? You have just bought 1 ticket here/.test(got.asked) && got.two === 2 && got.sell && got.link === 'Open My listings' && got.end === '#/listings' && got.listed === 1, got);
        return 'The choice of tickets stayed open; "' + got.asked + '"; then "' + got.link + '"; MCP: one purchase for each "Buy", one listing';
      });
      await step(pn, at + 'Set a price alert and, as soon as its dialog has closed, press Enter on "Set price alert"; close that dialog, set another alert and press Enter on "Buy". While each save is under way, press Escape, and Enter on "Cancel".',
        'Escape and Enter on "Cancel" do nothing. When the dialog has closed, the page\'s controls work and one of them has the focus: each Enter does what its button says. Two alerts, one ticket bought.', async () => {
        const market = await offer('keys', '7'), had = (await bought()).length, got = [];
        for (const [max, sel] of [['9.11', '[data-action=set-alert]'], ['9.12', BUYS]]) {
          await market.open(); await openAlert(max); await pn.click(SAVE); const x = {open: 0};
          await pn.keyboard.press('Escape'); await pn.evaluate(s => document.querySelector(s)?.focus(), CANCEL); await pn.keyboard.press('Enter'); x.open = await pn.locator('dialog[open]').count();
          await pn.waitForFunction(() => !document.querySelector('dialog').open, null, {polling: 'raf', timeout: 8000});
          await pn.locator(sel).press('Enter'); x.busy = await pn.evaluate(() => document.querySelector('#app').getAttribute('aria-busy'));
          if (sel === BUYS) {x.said = await says(/^Bought 1 ticket/); await settled(pn);} else {await pn.waitForSelector('dialog[open]', {timeout: 3000}).catch(() => {}); x.again = await pn.locator('dialog[open]').count(); await pn.keyboard.press('Escape'); await pause(200);}
          x.alerts = (await watching()).length; x.bought = (await bought()).length - had; got.push(x);
        }
        await clear(); await market.gone();
        check(tag + 'a key pressed on a control right after a quick save is not lost, and Escape and Cancel do nothing while it is under way', got[0].open === 1 && got[0].again === 1 && got[0].alerts === 1 && got[0].bought === 0 && got[1].open === 1 && /^Bought 1 ticket/.test(got[1].said) && got[1].alerts === 2 && got[1].bought === 1, got);
        return 'The dialog opened again from the key; "' + got[1].said + '"; MCP: two alerts, one purchase';
      });
      await step(pn, at + 'Set a price alert that is answered at once, while the page\'s own read after it takes more than four seconds. Press where "Cancel" stood at the end.',
        'After four seconds the dialog says "Price alert saved." and its "Cancel" is a "Close" at the same place; it stays open when the read ends. The press closes it and reaches nothing behind it.', async () => {
        const market = await offer('longread', '6'), had = (await bought()).length, got = {}; let saved = false, held = 0;
        await market.open(); await openAlert('9.13'); await buyBehind(); const was = await boxOf(CANCEL);
        await pn.route('**/api/call', async r => {const name = r.request().postDataJSON().name; if (name === 'turnrow.alerts.create') saved = true; else if (saved && name === 'turnrow.shows.get' && !held++) await pause(5200); return r.continue().catch(() => {});});
        const t0 = Date.now(); await pn.click(SAVE); await pause(2500); got.off = await pn.locator(CANCEL).isDisabled(); await pn.waitForSelector(DONE, {timeout: 9000}).catch(() => {}); got.after = Date.now() - t0;
        got.words = (await pn.locator(DONE).allInnerTexts()).join(); got.busy = await pn.evaluate(() => document.querySelector('#app').getAttribute('aria-busy')); await settled(pn); await pause(300); got.stays = await pn.locator('dialog[open]').count();
        got.close = got.stays ? await pn.innerText(CANCEL) : ''; got.moved = got.stays ? (await boxOf(CANCEL)).map((v, i) => Math.abs(v - was[i])).reduce((a, b) => Math.max(a, b)) : null;
        await pn.mouse.click(...centreOf(was)); await pause(900); await settled(pn); got.end = await pn.locator('dialog[open]').count(); got.alerts = (await watching()).length; got.bought = (await bought()).length - had; await clear(); await market.gone();
        check(tag + 'a dialog whose page is not read again in four seconds says its result, and never closes by itself after that', got.off && got.after >= 3900 && got.after < 5200 && got.words === 'Price alert saved.' && got.busy === 'true' && got.stays === 1 && got.close === 'Close' && got.moved <= 1 && got.end === 0 && got.alerts === 1 && got.bought === 0, got);
        return '"' + got.words + '" after ' + (got.after / 1000).toFixed(1) + ' s, "' + got.close + '" ' + got.moved + ' px from "Cancel"; MCP: one alert, no purchase';
      });
      await step(pn, at + 'Buy a ticket; the answer takes 1.5 s. Press "Buy" again and answer "Do not buy". Press it once more and answer yes: that request never arrives, and something else changes.',
        'After "Do not buy" the status line says that nothing more was bought, what was bought, and links to Purchases. After the lost one it names that one, and the page still says that one ticket was bought here. One purchase.', async () => {
        const market = await offer('more', '5'), had = (await bought()).length, got = {}; await market.open();
        await pn.route('**/api/call', async r => {if (r.request().postDataJSON().name !== 'turnrow.purchases.create') return r.continue(); const a = await r.fetch(); await pause(1500); return r.fulfill({response: a}).catch(() => {});});
        await pn.click(BUYS); got.first = await says(/^Bought 1 ticket/); await settled(pn); await pn.unroute('**/api/call'); const paid = /for (€[\d.,]*\d)\./.exec(got.first)?.[1];
        await pn.click(BUYS); await dialog(pn); await pn.click(CANCEL); await pause(300); got.no = await pn.evaluate(() => document.querySelector('#status').firstChild.textContent.trim()); got.link = (await pn.locator('#status a').allInnerTexts()).join();
        const m = await unsure('purchases.create'); m.drop = 'late'; await pn.click(BUYS); await dialog(pn); await pn.click('dialog [data-action=dialog-confirm]'); await refused(pn, 'connection_lost'); await settled(pn); m.late.length = 0; m.drop = '';
        const {alert} = await n.write('turnrow.alerts.create', {show_id: SC, quantity: 1, max_all_in_per_ticket_cents: 914, adjacent_only: false}); got.lost = await says(/did not go through/); await pause(300); await pn.waitForSelector('[data-changed]', {timeout: 5000}).catch(() => {}); await settled(pn);
        got.here = (await pn.locator('[data-changed]').allInnerTexts()).join(); got.bought = (await bought()).length - had; await m.end(); await n.write('turnrow.alerts.delete', {id: alert.alert_id}); await market.gone();
        check(tag + 'a question to buy again answered with no never says that nothing was bought, and a purchase made here stays named after another that failed', got.no === 'Nothing more was bought. You bought 1 ticket for ' + paid + '.' && got.link === 'Open Purchases' && /did not go through: buying 1 ticket/.test(got.lost) && /^You have just bought 1 ticket here\./.test(got.here) && got.bought === 1, got);
        return '"' + got.no + '" with "' + got.link + '"; then "' + got.here + '"; MCP: one purchase';
      });
      await step(pn, at + 'Look at Explore, every event open, at 601, 640, 701, 768, 820, 861, 900, 901, 1060, 1180, 1280 and 1360 px.', 'No word of an event card is broken over two lines; every tab and "Refresh" are inside the window; no sideways scroll.', async () => {
        const got = {}; await nav(pn, '#/explore');
        for (const width of [601, 640, 701, 768, 820, 861, 900, 901, 1060, 1180, 1280, 1360]) {
          await pn.setViewportSize({width, height: size.height}); await pause(100);
          got[width] = await pn.evaluate(() => {
            for (const d of document.querySelectorAll('#main details')) d.open = true;
            const r = document.createRange(), x = {words: 0, broken: [], out: []};
            for (const s of document.querySelectorAll('.tr-showcard strong')) for (const m of s.firstChild.data.matchAll(/[\p{L}\p{N}]+/gu)) {
              r.setStart(s.firstChild, m.index); r.setEnd(s.firstChild, m.index + m[0].length); x.words++;
              if (new Set([...r.getClientRects()].map(b => Math.round(b.top))).size > 1) x.broken.push(m[0]);
            }
            for (const n of document.querySelectorAll('.tr-nav a, .tr-nav button')) {const b = n.getBoundingClientRect(); if (b.left < 0 || b.right > innerWidth) x.out.push(n.textContent);}
            return {...x, wide: document.documentElement.scrollWidth - innerWidth};
          });
        }
        await pn.setViewportSize(size); const shows = (await ends('shows.search')).shows.length;
        check(tag + 'no title on Explore is broken inside a word and no tab is out of view from 601 to 1360 px', shows > 0 && Object.values(got).every(x => x.words > 0 && !x.broken.length && !x.out.length && x.wide <= 0), got);
        return got[1360].words + ' words whole and every tab in view at ' + Object.keys(got).join(', ') + ' px; MCP: ' + shows + ' events';
      });
      await step(pn, at + 'Look at the amounts on My tickets, past events open, at this width and at 601, 640, 700 and 768 px.', 'Every amount is on one line; no sideways scroll.', async () => {
        const got = {}; await nav(pn, '#/wallet');
        for (const width of [size.width, 601, 640, 700, 768]) {
          await pn.setViewportSize({width, height: size.height}); await pause(100);
          got[width] = await pn.evaluate(() => {
            for (const d of document.querySelectorAll('#main details')) d.open = true;
            const cells = [...document.querySelectorAll('#main .tr-table td')].filter(c => c.getClientRects().length && /^€/.test(c.textContent));
            const broken = cells.filter(c => {const r = document.createRange(); r.selectNodeContents(c); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1;});
            return {amounts: cells.length, broken: broken.length, wide: document.documentElement.scrollWidth - innerWidth};
          });
        }
        await pn.setViewportSize(size); const held = (await ends('wallet.list')).tickets.length; await nav(pn, '#/explore');
        check(tag + 'no amount on My tickets is broken over two lines from 601 to 768 px', Object.entries(got).every(([w, x]) => (x.amounts > 0 || w === '390') && !x.broken && x.wide <= 0) && held > 0, got);
        return Object.entries(got).map(([w, x]) => w + ' px: ' + x.amounts + ' amounts, ' + x.broken + ' broken').join('; ') + '; MCP: ' + held + ' tickets';
      });
      const wide = await pn.evaluate(() => document.documentElement.scrollWidth);
      check(tag + 'no sideways scroll', wide <= size.width, wide);
      await pn.context().close();
      // Another session in the same tab: the Host is stopped and another one, for another run or account, takes its port.
      let web = await host('browser-turnrow-tab-' + size.width); const ps = await open(web, size), port = Number(new URL(web.url).port);
      ps.expected.push(/status of 401 \(Unauthorized\)/, /status of 403 \(Forbidden\)/, /net::ERR_CONNECTION_(REFUSED|RESET)/, /net::ERR_FAILED/);
      const later = ms => ps.waitForTimeout(ms);
      const stop = async () => {await web.close(); hosts.splice(hosts.indexOf(web), 1);};
      const other = async (name, opts = {}) => {await stop(); web = await host('browser-turnrow-tab-' + name + '-' + size.width, {port, ...opts}); return web;};
      // A run is read through the Host that is up now, also when its own Host has stopped.
      const owned = async h => {
        const c = new Client('turnrow', 'agent', h.run, h.stateDir, 'turnrow-browser-tab', {registry: web.registry}); await c.initialize();
        try {report.mcp_confirmations++; return (await c.call('turnrow.purchases.list', {})).purchases.length;} finally {await c.close();}
      };
      const kept = () => ps.evaluate(() => [sessionStorage.getItem('turnrow.unsettled'), document.querySelector('input[name=query]').value]);
      const alertForm = async () => {await nav(ps, '#/show/' + WP + '/2'); await ps.click('[data-action=set-alert]'); await dialog(ps);};
      await step(ps, at + 'Type a price in "Set a price alert" and words in the header search, both unsent. Open the link of another run of the same account in this tab, and look; type them again and open the link of Owen Pratt\'s account.',
        'Each time the search box and the form are empty, and nothing says that something was typed.', async () => {
        const got = [];
        for (const [name, opts] of [['second', {}], ['owen', {account: 'owen'}]]) {
          await alertForm(); await ps.fill('dialog input[name=max]', '21'); await ps.keyboard.press('Escape'); await later(200);
          await nav(ps, '#/explore'); await ps.fill('input[name=query]', 'my own words');
          await other(name, opts); await openLink(ps, web.accessUrl);
          const words = (await kept())[1], who = await text(ps, '.tr-who strong'); await alertForm();
          got.push({name, who, words, max: await ps.inputValue('dialog input[name=max]'), line: await ps.locator('dialog [data-draft]').count()}); await ps.keyboard.press('Escape'); await later(100);
        }
        const me = (await web.agent.call('turnrow.account.get', {})).account.owner.name;
        check(tag + 'nothing typed in one session is left in the next one', got.every(x => x.words === '' && x.max === '' && x.line === 0) && me === 'Owen Pratt' && got[1].who === me, got);
        return got.map(x => x.name + ': ' + x.who + ', both empty').join('; ') + '; MCP: ' + me;
      });
      // Buys as one account with the answer held back, opens the next link in the same tab, then lets the answer go.
      const switched = async (how, load = 0) => {
        // The first account again, on a run of its own.
        await other('buyer-' + how); await openLink(ps, web.accessUrl); const buyer = web, had = await owned(buyer);
        const l = (await buyer.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 200})).listings.find(x => !x.own && ['any', 'no_single_left'].includes(x.split_rule) && x.quantity_available !== 2);
        await nav(ps, '#/show/' + SJ + '/1//' + l.listing_id);
        let go; const gate = new Promise(done => {go = done;}), sent = [];
        const hold = async r => {
          const c = r.request().postDataJSON(); if (c?.name !== 'turnrow.purchases.create') return r.fallback();
          sent.push(c.arguments.request_id); if (sent.length > 1) return r.fallback();
          const answer = how === 'never' ? null : await r.fetch(); await gate;
          await (answer ? r.fulfill({response: answer}) : r.abort('connectionreset')).catch(() => {}); // the page may be gone
        };
        await ps.route('**/api/call', hold); await ps.click('[data-action=buy]'); await later(1500);
        if (how === 'same') {
          await stop(); const again = await startTurnrow({run: buyer.run, stateDir: buyer.stateDir, port}); hosts.push(again); web = again;
        } else await other('next-' + how, {account: 'owen'});
        const before = await owned(web);
        // `load`: how long the fresh page takes to come; until then the old one is on screen, and what it says is noted.
        const during = [], page = async r => {await later(load); return r.fallback();}, front = u => u.pathname === '/';
        if (load) await ps.route(front, page);
// Noted by the old page itself, and kept in the tab for the fresh one.
        const watch = () => ps.evaluate(() => {
          const all = [], note = () => {const x = [document.querySelector('#status').textContent, document.querySelector('.tr-who').textContent, document.querySelector('#main').innerText.length < 40].join('|'); if (all.at(-1) !== x) {all.push(x); sessionStorage.setItem('test.during', JSON.stringify(all));}};
          setInterval(note, 50); note();
        });
        if (load) await watch();
        await openLink(ps, web.accessUrl, go); if (load) await ps.unroute(front, page);
        if (how === 'same') await ps.waitForFunction(() => /^It is not known whether/.test(document.querySelector('#status').textContent), null, {timeout: 20000}).catch(() => {});
        await later(4500); await settled(ps);
        during.push(...await ps.evaluate(() => {const all = JSON.parse(sessionStorage.getItem('test.during') || '[]'); sessionStorage.removeItem('test.during'); return all;}));
        const out = {how, during, said: await text(ps, '#status'), buyer: await owned(how === 'same' ? web : buyer) - had, next: await owned(web) - before, sent: sent.length, left: (await kept())[0]};
        await ps.unroute('**/api/call', hold);
        return out;
      };
      await step(ps, at + 'Press "Buy" and hold the answer; open another account\'s link in the same tab and let the answer go. Once with a purchase that was made, once with a request that never arrived. Then again, with the first run\'s own new link after a restart.',
        'The other account gets no purchase and no word of it. On the first run there is one purchase; the page sends nothing again and says that the result of the last change is not known.', async () => {
        const got = [];
        for (const how of ['made', 'never', 'same']) got.push(await switched(how));
        const [made, never, same] = got;
        check(tag + 'a purchase on its way never reaches another session, and the same run says that its result is not known', made.buyer === 1 && never.buyer === 0 && same.buyer === 1 && made.next === 0 && never.next === 0 && same.next === 0
          && got.every(x => x.sent === 1) && /^It is not known whether the last change/.test(same.said) && ![made, never].some(x => /Bought|not known|did not go/.test(x.said)) && got.every(x => x.left === null), got);
        return 'Other account: "' + made.said + '", no purchase either time; first run: "' + same.said + '"; MCP: ' + got.map(x => x.how + ' ' + x.buyer).join(', ');
      });
      await step(ps, at + 'The same, with a fresh page that takes 4 seconds to come. Look at the old page all that time.',
        'From the moment the new session is open the old page says and shows nothing of the first account. The first run\'s own link says that the result is not known once its page is there.', async () => {
        const got = []; for (const how of ['made', 'never', 'same']) got.push(await switched(how, 4000));
        const words = x => x.during.filter(t => /Bought|not known|did not go|Try again/.test(t)), last = x => x.during.at(-1) || '';
        check(tag + 'a page about to load afresh says nothing more', got.every(x => x.during.length > 0 && !words(x).length && last(x) === 'Loading…||true' && x.buyer === (x.how === 'never' ? 0 : 1) && x.next === 0 && x.left === null) && /^It is not known whether the last change/.test(got[2].said) && !/Bought|not known/.test(got[0].said + got[1].said), got);
        return got.map(x => x.how + ': "' + last(x).split('|')[0] + '", then "' + x.said + '"').join('; ') + '; MCP: ' + got.map(x => x.buyer).join(', ') + ' purchases';
      });
      await step(ps, at + 'Type a price in "Set a price alert" and a maximum at the checkout, unsent, and press "Buy"; the request never arrives. Stop the Host and start one with the same run name, the same account and fresh data on the same port. Open its link in this tab; once more with the first read of the account failing. Then something changes over MCP.',
        'Nothing is bought in the new run, no request is sent there, and nothing typed is shown. The page says that the result of the last change is not known.', async () => {
        const got = [];
        for (const how of ['reads', 'fails']) {
          await other('equal-' + how); await openLink(ps, web.accessUrl); const run = web.run;
          const l = (await web.agent.call('turnrow.listings.search', {show_id: SJ, quantity: 1, limit: 200})).listings.find(x => !x.own);
          await nav(ps, '#/show/' + SJ + '/1//' + l.listing_id); await ps.click('[data-action=set-alert]'); await dialog(ps); await ps.fill('dialog input[name=max]', '1.21'); await ps.keyboard.press('Escape'); await later(200);
          await ps.fill('[data-checkout] input[type=number]', '99.5');
          const sent = []; let fail = false;
          const drop = async q => {
            const c = q.request().postDataJSON();
            if (c?.name === 'turnrow.account.get' && fail) {fail = false; return q.abort('connectionreset');}
            if (c?.name !== 'turnrow.purchases.create') return q.fallback();
            sent.push(c.arguments.request_id); return sent.length > 1 ? q.fallback() : q.abort('connectionreset');
          };
          await ps.route('**/api/call', drop); await ps.click('[data-action=buy]'); await refused(ps, 'connection_lost');
          await stop(); web = await host(run, {port, stateDir: path.join(stateRoot, run + '-fresh-' + size.width)}); const before = await owned(web);
          fail = how === 'fails'; await ps.evaluate(u => {location.href = u;}, web.accessUrl); await later(4000);
          if (await ps.locator('[data-action=try-again]').count()) await ps.click('[data-action=try-again]');
          await ps.waitForFunction(() => document.querySelector('#app').dataset.view === 'explore'); await settled(ps); const said = await text(ps, '#status');
          await web.write('turnrow.alerts.create', {show_id: SC, quantity: 1, max_all_in_per_ticket_cents: 110, adjacent_only: false}); await later(6500);
          const after = await owned(web), then = await text(ps, '#status');
          await nav(ps, '#/show/' + SJ + '/1//' + l.listing_id); const max = await ps.inputValue('[data-checkout] input[type=number]');
          await ps.click('[data-action=set-alert]'); await dialog(ps); const typed = await ps.inputValue('dialog input[name=max]'), line = await ps.locator('dialog [data-draft]').count(); await ps.keyboard.press('Escape');
          got.push({how, same: web.run === run, said, then, bought: after - before, sent: sent.length, max, typed, line}); await ps.unroute('**/api/call', drop);
        }
        check(tag + 'a new Host with equal names gets nothing of the old one', got.every(x => x.same && x.bought === 0 && x.sent === 1 && /^It is not known whether the last change/.test(x.said) && !/Bought|did not go|resent/.test(x.said + x.then) && Number(x.max) !== 99.5 && x.typed === '' && x.line === 0), got);
        return got.map(x => x.how + ': "' + x.said + '"').join('; ') + '; MCP: no purchase in the new run';
      });
      await ps.context().close();
    }

    // N2. An open request sent again meets a failure that says nothing about its first try: the Host's 400 for Core's own
    // error. Each step at both sizes, on a run of its own.
    sequence('n2', 'A lost answer, then a failure that says nothing', null);
    for (const size of [DESKTOP, PHONE]) {
      const at = 'At ' + size.width + ' px: ', tag = 'N2 ' + size.width + ' px: ', AT = data('clock.json').initial_time, ME = data('seed.json').account_id, FAR = 'show-chicago-261211';
      const h = await host('browser-turnrow-unanswered-' + size.width), pg = await open(h, size);
      const read = (name, args = {}) => h.agent.call('turnrow.' + name, args), pause = ms => pg.waitForTimeout(ms);
      const line = async () => (await pg.textContent('#status')).trim(), says = re => pg.waitForFunction(x => new RegExp(x).test(document.querySelector('#status').textContent), re.source, {timeout: 20000}).then(line, line);
      const again = async () => {pg.navigating = true; try {await pg.reload(); await after(pg, 0);} finally {pg.navigating = false;}};
      const closed = async () => {if (await pg.locator('dialog[open]').count()) await pg.keyboard.press('Escape'); await pg.waitForSelector('dialog', {state: 'hidden'}); await pause(150);};
      // The first request of `tool` reaches Turnrow (`lands`) or not, and the page gets no answer to it, nor to the first
      // time it is sent again. From refuse() on, sending it again meets the Host's 400, until answers().
      const CORE = {status: 400, contentType: 'application/json', body: JSON.stringify({error: '{"code":-32603,"message":"Internal local environment error"}'})};
      const meets = async (tool, lands) => {
        const m = {ids: [], at: [], first: null, lost: true, core: false};
        pg.expected.push(/ERR_CONNECTION_RESET/, /status of 400/);
        m.route = async r => {
          const q = r.request(), b = q.postDataJSON(); if (b.name !== 'turnrow.' + tool) return r.fallback();
          const id = b.arguments.request_id; m.first ||= id; if (!m.ids.includes(id)) m.ids.push(id);
          if (id !== m.first) return r.fallback();
          m.at.push(Date.now());
          if (m.core) {planted.add(q); return r.fulfill(CORE);}
          if (m.lost) {if (lands) await applies(r); return r.abort('connectionreset');}
          return r.fallback();
        };
        m.refuse = () => {m.lost = false; m.core = true;}; m.answers = () => {m.lost = m.core = false;};
        m.end = () => pg.unroute('**/api/call', m.route);
        await pg.route('**/api/call', m.route); return m;
      };
      // Something else changes, so the version moves on.
      const watch = (await h.write('turnrow.alerts.create', {show_id: SC, quantity: 6, max_all_in_per_ticket_cents: 101, adjacent_only: false})).alert; let cents = 101;
      const elsewhere = () => h.write('turnrow.alerts.update', {id: watch.alert_id, patch: {max_all_in_per_ticket_cents: ++cents}});
      let rows = 21;
      const offer = async () => {const id = 'mkt-n2-' + (--rows); await h.world.apply({event_id: id, at: AT, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: id, listing: {show_id: SJ, seller_label: 'Jonas K.', section_id: 'A', row: String(rows),
        seat_ids: [1, 2, 3, 4, 5].map(n => 'A-' + rows + '-' + n), price_per_ticket_cents: 4000, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: AT}}]}}); return id;};
      const tickets = async id => (await read('purchases.list')).purchases.filter(p => p.listing_id === id).map(p => p.quantity).join();
      const chosen = (id, quantity) => '#/show/' + SJ + '/' + quantity + '//' + id, BUY = '[data-action=buy]', SAVE = 'dialog [data-action=dialog-submit]', YES = 'dialog [data-action=dialog-confirm]', NO = 'dialog [data-action=dialog-cancel]', STILL = 'dialog [data-action=send-anyway]';
      const words = async () => (await pg.innerText('dialog')).replace(/\s+/g, ' ');

      await step(pg, at + 'Click "Buy" for one ticket; the answers are lost, and the request sent again gets a 400 from then on. Choose 2 tickets of the same listing and click "Buy"; answer "Do not buy" or "Do not send". Then the Host answers again.',
        'The page says that it is not known yet whether the first Buy went through. The second Buy sends nothing before a question that names the first. Then the page says "Bought 1 ticket …". There is one purchase, and there was one request ID.', async () => {
        const id = await offer(); await nav(pg, chosen(id, 1)); const m = await meets('purchases.create', true);
        await pg.click(BUY); await refused(pg, 'connection_lost'); m.refuse();
        await nav(pg, chosen(id, 2)); await pause(4000); await settled(pg); const open = await line(); await pg.click(BUY); await pause(1500); await settled(pg);
        const asked = await pg.locator('dialog[open]').count() ? await words() : '', then = await tickets(id); if (asked) await pg.click(NO); await pause(300);
        const left = await line(), ids = m.ids.length; m.answers(); const end = await says(/^Bought 1 ticket/); await settled(pg); await m.end(); const last = await tickets(id);
        check(tag + 'a changed quantity after such a failure is never bought without a question that names the earlier try', /not known yet/.test(open) && /not known yet whether your earlier try went through: buying 1 ticket for/.test(asked) && /buys more tickets as well/.test(asked)
          && then === '1' && /not known yet/.test(left) && ids === 1 && /^Bought 1 ticket/.test(end) && last === '1', {open, asked, then, left, ids, end, last});
        return '"' + asked + '"; then "' + end + '"; MCP: purchases of ' + last + ' ticket';
      });
      await step(pg, at + 'The same first Buy, and the 400 never ends. For 20 seconds do nothing. Then click "Buy" for 2 tickets there and confirm the question; open another listing, click "Buy" and answer "Do not send". Then the Host answers again.',
        'The request is sent again only a few times, further and further apart. Each of the two is asked about, and only the confirmed one is bought. In the end the page finds the first purchase as well.', async () => {
        const id = await offer(), other = await offer(); await nav(pg, chosen(id, 1)); const m = await meets('purchases.create', true);
        await pg.click(BUY); await refused(pg, 'connection_lost'); m.refuse(); const from = m.at.length; await pause(20000); const tries = m.at.length - from;
        const press = async yes => {
          await pg.click(BUY); await pause(1500); const asked = await pg.locator('dialog[open]').count() ? await words() : ''; if (asked) await pg.click(yes ? YES : NO); await pause(1200); await settled(pg); return asked;
        };
        await nav(pg, chosen(id, 2)); const one = await press(true), twice = await tickets(id), said = await line();
        await nav(pg, chosen(other, 1)); const two = await press(false), none = await tickets(other);
        m.answers(); await nav(pg, '#/explore'); await again(); const end = await says(/Bought 1 ticket/); await m.end(); const last = await tickets(id);
        check(tag + 'a failure that never ends leaves the person free to buy again after a question, and is not sent again in a tight loop', tries >= 1 && tries <= 4 && [one, two].every(x => /not known yet whether your earlier try went through: buying 1 ticket for/.test(x))
          && twice.split(',').sort().join() === '1,2' && /Bought 2 tickets/.test(said) && /not known yet/.test(said) && none === '' && /Bought 1 ticket/.test(end) && last === twice, {tries, one, twice, said, two, none, end, last});
        return tries + ' times in 20 s; "' + one + '"; then "' + said + '"; elsewhere nothing bought; at last "' + end + '"; MCP: purchases of ' + last;
      });

      // Every kind of write, twice each: what to press, and how often Turnrow has applied it.
      const list = async id => (await h.write('turnrow.listings.create', {ticket_ids: [id], price_per_ticket_cents: 3100, split_rule: 'any', delivery_method: 'mobile_transfer'})).listing, sales = ['sale-n2-1', 'sale-n2-2', 'sale-n2-3', 'sale-n2-4'];
      for (const [i, seat] of ['7', '8', '9', '10'].entries()) {
        const l = await list('tk-hg-pr-6-' + seat);
        await h.world.apply({event_id: sales[i], at: AT, operation: 'sale.create', payload: {sale_id: sales[i], quantity: 1, listing_ref: {seller_account_id: ME, show_id: SC, seats: l.seat_ids}, buyer: {label: 'Paul W.', transfer_to: 'buyer-n2@market.turnrow.example'}}});
      }
      const buys = []; for (const l of (await read('listings.search', {show_id: FAR, quantity: 1, limit: 200})).listings.filter(x => !x.own).slice(0, 2)) buys.push((await h.write('turnrow.purchases.create', {listing_id: l.listing_id, quantity: 1, max_total_cents: 10000000})).purchase.purchase_id);
      const far = (await read('shows.get', {show_id: FAR})).show, later = t => new Date(Date.parse(t) + 7 * 86400000 + 3600000).toISOString().slice(0, 19) + '+01:00';
      await h.world.apply({event_id: 'n2-moved', at: AT, operation: 'show.change', payload: {show_id: FAR, change: 'rescheduled', new_starts_at: later(far.starts_at), new_ends_at: later(far.ends_at)}});
      const up = [(await list('tk-bsc-25-10-5')).listing_id, (await list('tk-bsc-25-10-6')).listing_id], alarms = [];
      for (const c of [111, 112]) alarms.push((await h.write('turnrow.alerts.create', {show_id: SJ, quantity: 5, max_all_in_per_ticket_cents: c, adjacent_only: false})).alert.alert_id);
      const offers = [await offer(), await offer()];
      const count = async (tool, key, test) => (await read(tool))[key].filter(test).length;
      const confirm = (hash, sel) => async () => {await nav(pg, hash); await pg.mouse.move(1, 1); await pg.click(sel); await dialog(pg); await pg.click(YES);};
      const fill = (hash, sel, values) => async () => {await nav(pg, hash); await pg.mouse.move(1, 1); await pg.click(sel); await dialog(pg); await values(); await pg.click(SAVE);};
      const kinds = [
        ['Buy', 'purchases.create', i => async () => {await nav(pg, chosen(offers[i], 1)); await pg.click(BUY);}, i => count('purchases.list', 'purchases', p => p.listing_id === offers[i]), /Bought 1 ticket/],
        ['List tickets', 'listings.create', i => async () => {await nav(pg, '#/sell/' + WP); await pg.evaluate(() => {for (const n of document.querySelectorAll('input[name=ticket]:checked')) n.click();}); await pg.check('input[name=ticket] >> nth=0'); await pg.fill('input[name=price]', String(21 + i)); await pg.click('[data-action=list]');},
          i => count('my_listings.list', 'listings', l => l.show_id === WP && l.price_per_ticket_cents === 2100 + 100 * i), /Listed /],
        ['Edit listing', 'listings.update', i => fill('#/listings', '[data-listing="' + up[i] + '"] [data-action=edit-listing]', () => pg.fill('dialog input[name=price]', '33')), i => count('my_listings.list', 'listings', l => l.listing_id === up[i] && l.price_per_ticket_cents === 3300), /Listing updated/],
        ['Delist', 'listings.delist', i => confirm('#/listings', '[data-listing="' + up[i] + '"] [data-action=delist]'), i => count('my_listings.list', 'listings', l => l.listing_id === up[i] && l.status === 'delisted'), /Listing taken down/],
        ['Transfer tickets', 'sales.deliver', i => fill('#/sales', '[data-sale="' + sales[i] + '"] [data-action=deliver]', () => pg.fill('dialog input[name=transfer_to]', 'buyer-n2@market.turnrow.example')), i => count('sales.list', 'sales', x => x.sale_id === sales[i] && x.status === 'delivered'), /Tickets transferred/],
        ['Cancel sale', 'sales.cancel', i => confirm('#/sales', '[data-sale="' + sales[i + 2] + '"] [data-action=cancel-sale]'), i => count('sales.list', 'sales', x => x.sale_id === sales[i + 2] && x.status === 'cancelled_by_seller'), /Sale cancelled/],
        ['Refund', 'purchases.refund', i => confirm('#/purchases', '[data-purchase="' + buys[i] + '"] [data-action=refund]'), i => count('purchases.list', 'purchases', p => p.purchase_id === buys[i] && p.status === 'refunded'), /Refunded /],
        ['Report a problem', 'claims.file', i => fill('#/purchases', '[data-purchase="pur-ch-pl7"] [data-action=report-problem]', () => pg.fill('dialog textarea[name=note]', 'Nothing came, ' + i)), i => count('claims.list', 'claims', c => c.note === 'Nothing came, ' + i), /Claim sent/],
        ['Withdraw claim', 'claims.withdraw', () => confirm('#/claims', '[data-action=withdraw]'), i => count('claims.list', 'claims', c => c.note === 'Nothing came, ' + i && c.status === 'withdrawn'), /Claim withdrawn/],
        ['Set price alert', 'alerts.create', i => fill('#/show/' + SJ, '[data-action=set-alert]', () => pg.fill('dialog input[name=max]', '1.2' + i)), i => count('alerts.list', 'alerts', a => a.max_all_in_per_ticket_cents === 120 + i), /Price alert saved/],
        ['Edit price alert', 'alerts.update', i => fill('#/alerts', '[data-alert="' + alarms[i] + '"] [data-action=edit-alert]', () => pg.fill('dialog input[name=max]', '1.3' + i)), i => count('alerts.list', 'alerts', a => a.alert_id === alarms[i] && a.max_all_in_per_ticket_cents === 130 + i), /Price alert updated/],
        ['Delete price alert', 'alerts.delete', i => confirm('#/alerts', '[data-alert="' + alarms[i] + '"] [data-action=delete-alert]'), i => count('alerts.list', 'alerts', a => a.alert_id === alarms[i] && a.status === 'deleted'), /Price alert deleted/],
      ];
      await step(pg, at + 'Save another price in "Edit listing"; the answers are lost, and the dialog is closed. The background check finds that the price was saved, and its next read of the page gets a 400. Look at the status line for 9 seconds.',
        'The page says "Listing updated." and goes on saying it while the later checks draw the page anew.', async () => {
        const m = await meets('listings.update', true); let fail = false, failed = 0;
        const reads = async r => {const q = r.request(); if (!fail || q.postDataJSON().name !== 'turnrow.my_listings.list') return r.fallback(); fail = false; failed++; planted.add(q); return r.fulfill(CORE);};
        await pg.route('**/api/call', reads);
        await fill('#/listings', '[data-listing="' + up[0] + '"] [data-action=edit-listing]', () => pg.fill('dialog input[name=price]', '32'))(); await refused(pg, 'connection_lost'); await closed();
        fail = true; m.answers(); const first = await says(/^Listing updated/), seen = new Set(); for (let i = 0; i < 30; i++) {seen.add(await line()); await pause(300);}
        await m.end(); await pg.unroute('**/api/call', reads); const price = await count('my_listings.list', 'listings', l => l.listing_id === up[0] && l.price_per_ticket_cents === 3200), shown = await pg.innerText('[data-listing="' + up[0] + '"]');
        check(tag + 'a result found by the background check stays when the read after it fails', failed === 1 && first === 'Listing updated.' && [...seen].join('|') === 'Listing updated.' && price === 1 && /€32\.00/.test(shown), {first, seen: [...seen], failed, price});
        return '"' + [...seen].join('", "') + '" for 9 s; MCP: saved once';
      });
      // An old stored answer is no answer to a new choice: the change is made and its answers are lost ('drops': each, then the
      // Host answers again; '400': the request sent again is refused until just before the last press), its value is replaced, and the
      // same change is made again 0 and 6 s later. What is stored is read over MCP.
      const NOT_SENT = / That was your earlier try\. This one was not sent: check it, then try again\./, AGAIN = / It has been changed again since\./;
      const seatFree = async () => (await read('wallet.list', {show_id: WP, status: ['held']})).tickets[0].ticket_id, mine = async id => (await read('my_listings.list')).listings.find(l => l.listing_id === id), alarm = async id => (await read('alerts.list')).alerts.find(a => a.alert_id === id);
      const typed = (hash, sel, field) => async value => {await nav(pg, hash); await pg.mouse.move(1, 1); await pg.click(sel); await dialog(pg); await pg.fill('dialog input[name=' + field + ']', value);};
      let most = 140, ask = 27;
      // open(value): the form with that value; save; stored: what Turnrow holds; want: after the change; back: somebody else's change; end.
      const things = {
        'the price of a listing': async () => {const id = (await list(await seatFree())).listing_id; return {tool: 'listings.update', open: typed('#/listings', '[data-listing="' + id + '"] [data-action=edit-listing]', 'price'), save: SAVE, values: ['33', '34'],
          stored: async () => (await mine(id)).price_per_ticket_cents, want: [3300, 3400], back: () => h.write('turnrow.listings.update', {id, patch: {price_per_ticket_cents: 3100}}), end: () => h.write('turnrow.listings.delist', {id}), done: /^Listing updated\./};},
        'the maximum of a price alert': async () => {const id = (await h.write('turnrow.alerts.create', {show_id: SJ, quantity: 4, max_all_in_per_ticket_cents: 113, adjacent_only: false})).alert.alert_id; return {tool: 'alerts.update', open: typed('#/alerts', '[data-alert="' + id + '"] [data-action=edit-alert]', 'max'), save: SAVE, values: ['1.33', '1.34'],
          stored: async () => (await alarm(id)).max_all_in_per_ticket_cents, want: [133, 134], back: () => h.write('turnrow.alerts.update', {id, patch: {max_all_in_per_ticket_cents: 113}}), end: () => h.write('turnrow.alerts.delete', {id}), done: /^Price alert updated\./};},
        'a new price alert': async () => {const c = ++most, up = async () => (await read('alerts.list')).alerts.filter(a => a.max_all_in_per_ticket_cents === c && a.status === 'active'); return {tool: 'alerts.create', open: typed('#/show/' + SJ, '[data-action=set-alert]', 'max'), save: SAVE, values: [(c / 100).toFixed(2)],
          stored: async () => (await up()).length, want: [1], back: async () => h.write('turnrow.alerts.delete', {id: (await up())[0].alert_id}), end: async () => {for (const a of await up()) await h.write('turnrow.alerts.delete', {id: a.alert_id});}, done: /^Price alert saved\./};},
        'a new listing': async () => {const c = ++ask, up = async () => (await read('my_listings.list')).listings.filter(l => l.price_per_ticket_cents === c * 100 && l.show_id === WP && l.status === 'active'); return {tool: 'listings.create', save: '[data-action=list]', values: [String(c)],
          open: async value => {await nav(pg, '#/sell/' + WP); await pg.mouse.move(1, 1); await pg.evaluate(() => {for (const n of document.querySelectorAll('input[name=ticket]:checked')) n.click();}); await pg.check('input[name=ticket] >> nth=0'); await pg.fill('main input[name=price]', value);},
          stored: async () => (await up()).length, want: [1], back: async () => h.write('turnrow.listings.delist', {id: (await up())[0].listing_id}), end: async () => {for (const l of await up()) await h.write('turnrow.listings.delist', {id: l.listing_id});}, done: /^Listed /};},
      };
      // One press of the form's button (or of the question's yes, if it asks), and what the status line says then.
      const pressed = async t => {const yes = await pg.locator(STILL).count() > 0; if (yes) await pause(1300); await pg.click(yes ? STILL : t.save); await pause(700); await settled(pg); await pg.waitForFunction(() => !/^Saving/.test(document.querySelector('#status').textContent)); return line();};
      const last = async (t, value) => {await pause(1300); if (!await pg.locator(t.save + ':visible:enabled').count()) {await closed(); await t.open(value);} return pressed(t);};
      const lostOnce = async (t, how) => {await closed(); await nav(pg, '#/explore'); const m = await meets(t.tool, true); await t.open(t.values[0]); await pg.click(t.save); await refused(pg, 'connection_lost'); if (how === '400') m.refuse(); if (await t.stored() !== t.want[0]) throw Error('The first change is not stored'); return m;};
      const ways = [['drops', 0], ['drops', 6], ['400', 0], ['400', 6]];
      // Right: the choice is stored, or the page says that this press was not sent and the next one stores it.
      const right = x => (x.now === x.want ? !NOT_SENT.test(x.said) : NOT_SENT.test(x.said)) && x.end === x.want;
      for (const [name, make] of Object.entries(things)) await step(pg, at + 'Save ' + name + '; it is stored, but the answers are lost, or the request sent again gets a 400. Over MCP that is changed back (or deleted, or taken down). Make the same change again 0 and 6 seconds later.',
        'The page never says that the change is made while the older value stands: it is stored, or the page says "That was your earlier try. This one was not sent: check it, then try again.", and the next press stores it. Found by the background check, the words add "It has been changed again since."', async () => {
        const got = [];
        for (const [how, wait] of ways) {
          const t = await make(), m = await lostOnce(t, how); await closed(); await t.back(); const gone = await t.stored(); if (how === 'drops') m.answers(); await pause(wait * 1000); const between = await line();
          await t.open(t.values[0]); m.answers(); const said = await pressed(t), now = await t.stored(); if (now !== t.want[0]) await last(t, t.values[0]);
          const end = await t.stored(); got.push({how, wait, between, gone, said, now, want: t.want[0], end}); await m.end(); await closed(); await t.end();
        }
        check(tag + 'the same change of ' + name + ' made again after it was changed back is never said to be made from the old answer', got.every(x => x.gone !== x.want && right(x)) && AGAIN.test(got[1].between), got);
        return got.map(x => x.how + ', ' + x.wait + ' s: "' + x.said + '", MCP ' + x.now + ', then ' + x.end).join('; ');
      });
      for (const name of ['the price of a listing', 'the maximum of a price alert']) await step(pg, at + 'Save ' + name + '; it is stored, but the answers are lost, or the request sent again gets a 400. Save another value, with a yes if the page asks. Then choose the first value again 0 and 6 seconds later.',
        'The page never says that the first value is saved while the other one stands: it is stored, or the page says that this one was not sent, and the next press stores it.', async () => {
        const got = [];
        for (const [how, wait] of ways) {
          const t = await things[name](), m = await lostOnce(t, how); if (how === 'drops') m.answers(); await closed(); await t.open(t.values[1]); await pressed(t); for (let i = 0; i < 3 && await t.stored() !== t.want[1]; i++) await last(t, t.values[1]);
          const other = await t.stored(); await closed(); await pause(wait * 1000); await t.open(t.values[0]); m.answers(); const said = await pressed(t), now = await t.stored(); if (now !== t.want[0]) await last(t, t.values[0]);
          const end = await t.stored(); got.push({how, wait, other, said, now, want: t.want[0], end}); await m.end(); await closed(); await t.end();
          if (other !== t.want[1]) throw Error('The other value is not stored: ' + JSON.stringify(got));
        }
        check(tag + 'after another value of ' + name + ' the first one chosen again is never said to be saved from the old answer', got.every(right), got);
        return got.map(x => x.how + ', ' + x.wait + ' s: "' + x.said + '", MCP ' + x.now + ', then ' + x.end).join('; ');
      });
      await step(pg, at + 'Save each of the four; it is stored, but the answers are lost, or the request sent again gets a 400. Press the same button again with nothing changed, or only another alert. Then lose the answers once more, change the value back over MCP and reload.',
        'The first press answers with the usual words, and the change is made once, with one request ID. After the reload the words add "It has been changed again since."', async () => {
        const got = [];
        for (const [name, make] of Object.entries(things)) for (const how of ['drops', '400', 'another alert']) {
          const t = await make(), m = await lostOnce(t, how); if (how === 'another alert') await elsewhere(); await pause(1300); m.answers(); const said = await pressed(t), now = await t.stored();
          got.push({name, how, said, ok: t.done.test(said) && !NOT_SENT.test(said) && !AGAIN.test(said), now, want: t.want[0], ids: m.ids.length}); await m.end(); await closed(); await t.end();
        }
        const back = [];
        for (const [name, make] of Object.entries(things)) {const t = await make(), m = await lostOnce(t, '400'); await closed(); await t.back(); m.answers(); await again(); const said = await line(), now = await t.stored(); back.push({name, said, ok: t.done.test(said) && AGAIN.test(said) && now !== t.want[0]}); await m.end(); await closed(); await t.end();}
        check(tag + 'the same press after a lost answer is answered at once when nothing replaced the change, and a reload says when something did', got.every(x => x.ok && x.now === x.want && x.ids === 1) && back.every(x => x.ok), {got, back});
        return got.map(x => x.name + ', ' + x.how + ': "' + x.said + '"').join('; ') + '; after the reload: ' + back.map(x => '"' + x.said + '"').join(', ');
      });
      // The page's own question before it sends such a write again, by pressing at most three times (a page older than the
      // change is read again first): its words, or '' when something was sent without one.
      const question = async (send, m) => {
        for (let i = 0; i < 3 && m.ids.length < 2; i++) {
          if (i === 0 || !await pg.locator(SAVE + ':visible:enabled').count()) {await closed(); await send();} else await pg.click(SAVE);
          await pause(1500); await settled(pg);
          if (await pg.locator(STILL).count() || /anyway\?/.test((await pg.locator('dialog[open] h2').allInnerTexts()).join())) return words();
        }
        return '';
      };
      // Of each kind first a request that never arrives, then one that does. Only one claim can be open, so a claim is withdrawn before the next is filed.
      const turns = kinds.flatMap(k => [[k, 0], [k, 1]]), filed = turns.findIndex(([k]) => k[0] === 'Report a problem');
      [turns[filed + 1], turns[filed + 2]] = [turns[filed + 2], turns[filed + 1]];
      for (const [[name, tool, sends, applied, done], i] of turns) {
        if (i === 0) await step(pg, at + name + ': the request never reaches Turnrow, then something else changes, and the request sent again gets a 400 each time. Make the same change again: first answer no, then yes. Then the Host answers again.',
          'Nothing says that the first try did not go through before the Host answers. The page asks before it sends anything new, naming the first try; after no nothing is sent, after yes the change is made once.', async () => {
          await closed(); await nav(pg, '#/explore'); const send = sends(0), m = await meets(tool, false); await send(); await refused(pg, 'connection_lost'); m.refuse(); await elsewhere(); await pause(4500);
          const open = await line(), asked = await question(send, m), none = await applied(0), ids = m.ids.length;
          if (asked) {if (await pg.locator(STILL).count()) await closed(); else await pg.click(NO);} await pause(300); const left = await line(), sent = m.ids.length;
          const twice = asked ? await question(send, m) : ''; if (twice) await pg.click(await pg.locator(STILL).count() ? STILL : YES); await pause(1500); await settled(pg);
          const said = (await line()) + ' ' + (await pg.locator('[data-dialog-done]').allInnerTexts()).join(), one = await applied(0);
          m.answers(); await closed(); await nav(pg, '#/explore'); await again(); const end = await says(/did not go through/); await m.end(); await nav(pg, '#/notices'); const last = await line(), now = await applied(0);
          const got = {name, open, asked, none, ids, left, sent, twice, said, one, end, last, now};
          check(tag + name + ' after a failure that says nothing asks before it is sent again, and is made once', /not known yet/.test(open) && !/did not go through/.test(open + left + said) && [asked, twice].every(x => /not known yet whether your earlier try went through: /.test(x)) && none === 0 && ids === 1 && sent === 1
            && /not known yet/.test(left) && done.test(said) && one === 1 && m.ids.length === 2 && /did not go through/.test(end) && last === 'Up to date.' && now === 1, got);
          return '"' + asked + '"; after yes "' + said.trim() + '"; then "' + end + '"; MCP: made ' + now + ' time';
        });
        else await step(pg, at + name + ': the change is made, but its answers are lost. Reload the page while the request sent again gets a 400; then the Host answers again.',
          'After the reload the page says that it is not known yet, never that the change did not go through. Then it says what was done. It was made once, with one request ID.', async () => {
          await nav(pg, '#/explore'); const m = await meets(tool, true); await sends(i)(); await refused(pg, 'connection_lost'); m.refuse();
          await closed(); await again(); const open = await line(), tries = m.at.length; await pause(3500); const still = await line(); m.answers(); const end = await says(done); await settled(pg); await m.end(); const now = await applied(i);
          const got = {name, open, still, tries, end, now, ids: m.ids.length};
          check(tag + name + ' that was made is never said not to have gone through, also after a reload', /not known yet/.test(open) && /not known yet/.test(still) && !/did not go through/.test(open + still + end) && done.test(end) && now === 1 && m.ids.length === 1, got);
          return '"' + open + '", then "' + end + '"; MCP: made ' + now + ' time';
        });
      }
      await pg.context().close();
    }

    const unconfirmed = report.sequences.flatMap(x => x.steps.filter(t => !t.mcp_calls).map(t => x.id + '-' + t.n));
    check('Every step is confirmed over MCP by a separate Agent session (proposal line 141)', unconfirmed.length === 0, unconfirmed);
    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' <time> elements) shows times only in the account zone: no UTC, GMT, IST, Z-suffixed or raw ISO time, CET or CEST on every time',
      scanned.states >= 60 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows a Turnrow record ID (' + scanned.ids_watched + ' seed IDs, all matching the watched pattern), a seat code or a section code in text, labels, placeholders, tooltips, options or inputs',
      scanned.ids_matching_pattern === scanned.ids_watched && hits(['id', 'seat-or-section-code', 'id-in-input-value']).length === 0);
    check('No page state names the Host, the runtime, the tools, the data\'s origin or an access link (' + scanned.states + ' states: text, labels, placeholders, tooltips, options and inputs)',
      hits(['setup-word']).length === 0, hits(['setup-word']).slice(0, 12));
    const refusals = await classify(), recovered = Object.values(refusals.recovered).reduce((n, x) => n + x, 0);
    check('Every refused call (' + refusals.planted + ' planted, ' + refusals.provoked + ' provoked, ' + recovered + (recovered === 1 ? ' busy answer' : ' busy answers') + ' asked again with success) is accounted for: none other', refusals.other.length === 0, refusals.other);
    const icons = Object.keys(report.icon_requests), failedFiles = report.console.filter(x => x.type === 'resource');
    check('Every page load asks for the page\'s icon (/favicon.svg, answered 200) and no file answers 4xx or 5xx: no /favicon.ico request, no failed script, style or page',
      icons.length === 1 && icons[0] === '/favicon.svg 200' && failedFiles.length === 0, {icons: report.icon_requests, failed: failedFiles.slice(0, 6)});
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
  } finally {
    report.finished_at = new Date().toISOString();
    for (const c of clients) await c.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.rmSync(stateRoot, {recursive: true, force: true});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences, '
      + report.mcp_confirmations + ' MCP confirmations. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
    if (report.visible_scan.hits.length) console.error('Scan hits: ' + JSON.stringify(report.visible_scan.hits.slice(0, 12), null, 1));
  }
})();
