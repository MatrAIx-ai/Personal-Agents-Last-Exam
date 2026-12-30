#!/usr/bin/env node
'use strict';
require('./no-network.cjs'); // refuses any connection that is not to this machine (see the file)
// Browser acceptance for Dayline's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on
// the same run. Writes an ordered, annotated sequence per workflow, screenshots and report.json, with
// the ordered core interaction of each required workflow (action, visible result, the result after a
// reload, the matching MCP readback), every console message and failed request, and the control sweep.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the
// repository root, then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/dayline/tests/browser.cjs [--out DIR] [--channel chrome] [--real-news-only]
// --real-news-only runs R1, R2, R4, R5 and the real-news half of R6, for a change that touches only the real-news
// snapshot. Its report says partial: true and lists the sequences not run; it is not a run of the whole test.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startDayline} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const outIndex = process.argv.indexOf('--out');
// --channel chrome runs installed Google Chrome; without it, the Chromium that Playwright bundles. The report names
// the browser that ran.
const channelIndex = process.argv.indexOf('--channel'), CHANNEL = channelIndex > 0 ? process.argv[channelIndex + 1] : null;
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/dayline-web'));
const REAL_ONLY = process.argv.includes('--real-news-only');
const NOT_RUN = ['w1', 'w2', 'w3', 'w4', 's1', 's2', 's3', 'w8', 's4', 's5', 's6', 's7', 'm1', 's8', 'r3', 'r6 step 1 (evaluation run)'];
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
// The real-news snapshot (data/real-news/, written by dev/refresh-real-news.cjs), loaded by the R sequences' run.
const realData = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/real-news', file), 'utf8'));
const REAL = realData('seed.json');
// A hand-written test snapshot whose one item its source revised (R1 shows the page's revision display with it).
const REVISION = file => JSON.parse(fs.readFileSync(path.join(pkg, 'tests/fixtures/real-news/revision', file), 'utf8'));
// One check for every outside link, shared with the model and the refresh (src/model.cjs).
const {httpsLink} = require('../src/model.cjs');
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// Dayline's reads carry no time zone; the evaluation dataset declares its reader's, and the page shows
// every time there, formatted as below. The browser runs in another zone (TIMEZONE) to prove it is unused.
const ACCOUNT_ZONE = data('dataset.json').sources.map(x => x.generation?.parameters?.time_zone).find(Boolean);
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const shownTime = iso => { const p = Object.fromEntries(zoned.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName; };
const ZONE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) (PST|PDT)$/;
// Cards write publication times as Google News does, measured from Dayline's clock (the as_of its reads
// return), with the full account-zone time as the tooltip. The expected label for a time at a given clock:
const RELATIVE = /^(Just now|\d+ minutes? ago|\d+ hours? ago|Yesterday|[A-Z][a-z]{2} \d{1,2}(, \d{4})?)$/;
const zoneDay = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'numeric', day: 'numeric'});
const dayNumber = t => { const p = Object.fromEntries(zoneDay.formatToParts(t).map(x => [x.type, x.value])); return {n: Date.UTC(+p.year, p.month - 1, +p.day) / 86400000, year: p.year}; };
function relativeTime(iso, clock) {
  const t = Date.parse(iso), now = Date.parse(clock), minutes = Math.floor((now - t) / 60000), plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  if (t > now) return shownTime(iso);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return plural(minutes, 'minute') + ' ago';
  if (minutes < 1440) return plural(Math.floor(minutes / 60), 'hour') + ' ago';
  if (dayNumber(now).n - dayNumber(t).n === 1) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, month: 'short', day: 'numeric', ...(dayNumber(t).year === dayNumber(now).year ? {} : {year: 'numeric'})}).format(t);
}
// Every ID in the run's data that could not pass for a word: edition, story, outlet, front page, account and
// person IDs with a hyphen or digit. (The others are "local", "state", "national", "world", "sports" and
// "tallywire", which the page shows only as ordinary words or as the outlet name "Tallywire".)
const IDS = (() => {
  const binding = data('binding.json');
  return [...new Set([...[data('seed.json'), REAL, REVISION('seed.json')].flatMap(seed => [seed.account_id, seed.owner_person_id, ...seed.outlets.map(o => o.outlet_id),
    ...seed.stories.map(x => x.story_id), ...seed.editions.map(e => e.edition_id), ...seed.front_pages.map(f => f.front_page_id)]),
    ...binding.people.map(x => x.person_id), ...binding.accounts.map(x => x.account_id)])].filter(id => /[-0-9]/.test(id));
})();
const ID_PATTERN = new RegExp('(?<![A-Za-z0-9-])(' + IDS.map(id => id.replace(/[.]/g, '\\.')).sort((x, y) => y.length - x.length).join('|') + ')(?![A-Za-z0-9-])');

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/^(w|s|m)\d.*\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch({headless: true, ...(CHANNEL ? {channel: CHANNEL} : {})});
  const PW = require('playwright/package.json').version;
  // Network boundary: in every browser context, a request to anything but the loopback Host is recorded and answered
  // here by a stub page, so nothing leaves the machine. The final checks allow only top-level navigations to outside
  // links the test clicked (the original items, their licences and sources, and picture credits' Commons and licence pages).
  const LOOPBACK = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//;
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const context = await newContext(...args);
    await context.route(url => /^https?:$/.test(url.protocol) && !LOOPBACK.test(url.href), route => {
      const r = route.request();
      report.external_requests.push({url: r.url(), resource_type: r.resourceType(), navigation: r.isNavigationRequest()});
      return route.fulfill({status: 200, contentType: 'text/html', body: '<!doctype html><title>Outside link</title><p>Outside link, not followed by the test.</p>'});
    });
    return context;
  };
  const browserName = CHANNEL === 'chrome' ? 'Google Chrome ' + browser.version() : CHANNEL ? CHANNEL + ' ' + browser.version() : 'Chromium ' + browser.version() + ' (Playwright ' + PW + ')';
  const report = {
    schema: 'dayline.browser-acceptance.v1', app_id: 'dayline', partial: REAL_ONLY, sequences_not_run: REAL_ONLY ? NOT_RUN : [], package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: PW, browser: browserName, browser_channel: CHANNEL || 'bundled',
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, account_time_zone: ACCOUNT_ZONE, dataset_clock: data('clock.json').initial_time,
    reader_account: data('seed.json').account_id, started_at: new Date().toISOString(), runs: {}, checks: [], sequences: [], core_interactions: [], expected_failures: [],
    console: [], network: [], test_client_lock_retries: 0, routes: [], controls: {routes: [], clicked: 0, seen: 0, disabled: [], lookalikes: []},
    visible_scan: {states: 0, ids_watched: IDS.length, times_seen: 0, verbatim_exempt: 0, hits: []}, external_requests: [], passed: false
  };
  const hosts = [], clients = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and
  // input values must hold no UTC or Z-suffixed or raw ISO time, no clock time without PST or PDT, and no
  // Dayline ID; every shown <time> must be in the account zone's format. No text, attribute, link or picture
  // address may show "null", "undefined", "NaN" or "[object Object]" where a value belongs.
  const EMPTY_VALUE = /\b(?:null|undefined|NaN)\b|\[object Object\]/g;
  // A real edition's own words ([data-verbatim]) are exempt from the time rules only: an agency may write "2 p.m. EST"
  // or "UTC". They are still scanned for Dayline IDs and empty values, and the exemptions are counted.
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      const verbatim = [...document.querySelectorAll('[data-verbatim]')].filter(shown).map(n => n.innerText);
      // The source's words are taken out wherever they appear: in the text, and quoted in labels and alt text.
      const without = t => verbatim.reduce((x, v) => x.split(v).join(' '), t);
      const texts = [without(document.body.innerText)];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(without(n.getAttribute(a)));
      for (const n of document.querySelectorAll('input,textarea')) texts.push(n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent);
      const addresses = [...document.querySelectorAll('a[href],img[src]')].map(n => n.getAttribute('href') ?? n.getAttribute('src'));
      return {texts, verbatim, addresses, times: [...document.querySelectorAll('time')].filter(shown).map(t => ({text: t.textContent.trim(), title: t.getAttribute('title'), precision: t.getAttribute('data-precision')}))};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)/g)) hit('time-without-zone', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
    for (const t of seen.verbatim) {
      if (/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}|\d{4}-\d{2}-\d{2}T/.test(t)) report.visible_scan.verbatim_exempt++;
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in source text');
    }
    for (const t of [...seen.texts, ...seen.verbatim, ...seen.addresses])
      for (const m of t.matchAll(EMPTY_VALUE)) hit('empty-value', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
    // Every shown time is the full account-zone time, or a card's relative time whose tooltip is the full time.
    // A Wikipedia item is dated by a calendar day, shown as that date with no time ("Dec 1, 2026").
    for (const t of seen.times) if (!(t.precision === 'day' ? /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(t.text)
      : ZONE_TIME.test(t.text) || (RELATIVE.test(t.text) && ZONE_TIME.test(t.title || '')))) hit('time-format', t.text + (t.title ? ' [' + t.title + ']' : ''));
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length;
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    await scan(page, seq.id + '-' + n);
    if (shot) await page.screenshot({path: path.join(out, file)});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
    return observed;
  }
  // The ordered core interaction of a required workflow: the action, its visible result, the same result
  // after a reload, and the MCP readback that matches it, each pointing at its step.
  const core = (workflow, parts) => report.core_interactions.push({workflow, sequence: seq.id, ...parts});
  // Each failure a sequence provokes on purpose, with what the page showed and how it recovered.
  const expectedFailure = parts => report.expected_failures.push({sequence: seq.id, ...parts});
  const stepRef = n => seq.id + ' step ' + n;
  // The test's own Agent and Infra clients repeat Core's lock answer ("App is locked; retry later"), which commits
  // nothing, up to five times with a doubling wait from 0.2 s; each repeat is counted in the report.
  const steady = client => {
    const call = client.call.bind(client);
    client.call = async (name, args) => {
      for (let i = 0; ; i++) {
        try { return await call(name, args); }
        catch (e) {
          if (i >= 5 || !/App is locked; retry later/.test(e.message)) throw e;
          report.test_client_lock_retries++;
          await new Promise(done => setTimeout(done, 200 * 2 ** i));
        }
      }
    };
    return client;
  };
  async function host(run, opts = {}) {
    const h = await startDayline({run, ...opts});
    hosts.push(h);
    const agent = steady(new Client('dayline', 'agent', run, h.stateDir, 'dayline-browser-independent-reader', {registry: h.registry}));
    await agent.initialize(); clients.push(agent);
    report.runs[run] = {profile: opts.profile || 'sandbox', data: opts.data || 'evaluation', state_dir: path.basename(h.stateDir)};
    return {...h, agent};
  }
  // Every console message of type error or warning, every page error, every failed request and every
  // HTTP error response is recorded; only those a sequence provokes on purpose are marked expected. When the test
  // itself reloads or closes the tab (page.leaving is 'old'), the browser cancels the requests the old page still has
  // in flight (net::ERR_ABORTED). Such a request is recorded as cancelled, not as a failure, only if it belongs to
  // the page being left: once the new document has committed (page.leaving is 'new'), every request is tagged with
  // the number of this leave (page.leaves), and a request of the new page that fails is a failure. A request tagged
  // at an earlier reload belongs to the page a later reload or close leaves.
  const answered = [];
  function watch(page, run) {
    page.setDefaultTimeout(15000);
    page.expected = []; page.expectedNet = []; page.provoked = new Set(); // requests the test itself answers or aborts
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({run, sequence: seq?.id || null, type: m.type(), text: m.text(), path: m.location()?.url ? new URL(m.location().url).pathname : null, expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => report.console.push({run, type: 'pageerror', text: e.message, expected: false}));
    const net = (entry, url, request) => report.network.push({run, sequence: seq?.id || null, path: new URL(url).pathname, ...entry,
      expected: page.provoked.has(request) || page.expectedNet.some(r => r.test(new URL(url).pathname))});
    page.on('framenavigated', f => { if (f === page.mainFrame() && page.leaving === 'old') page.leaving = 'new'; });
    page.on('request', r => { if (page.leaving === 'new') r.newPageOf = page.leaves; });
    page.on('requestfailed', r => {
      const failure = r.failure()?.errorText || 'failed';
      if (page.leaving && failure === 'net::ERR_ABORTED' && r.newPageOf !== page.leaves && r.resourceType() !== 'document')
        report.network.push({run, sequence: seq?.id || null, path: new URL(r.url()).pathname, resource_type: r.resourceType(), failure,
          cancelled_by: 'the test\'s own reload or tab close (a request of the page being left)', expected: true,
          ...(page.closing ? {recovered: 'none needed: the tab was closed'} : {})});
      else net({failure}, r.url(), r);
    });
    // Each answered call is kept (in memory) to tell whether a failed call was repeated and then succeeded; a failed
    // request is recorded with the tool it called and the start of the body the Host answered.
    page.on('response', async r => {
      const call = r.request().method() === 'POST' ? r.request().postData() : null, at = Date.now();
      if (call) answered.push({run, call, status: r.status(), at});
      if (r.status() < 400) return;
      let body = '';
      try { body = (await r.text()).slice(0, 200); } catch { /* the body may be gone after a navigation */ }
      let tool = null;
      try { tool = JSON.parse(call || '{}').name || null; } catch { /* not a business call */ }
      net({status: r.status(), body, tool, call, at}, r.url(), r.request());
    });
    return page;
  }
  async function open(h, viewport = DESKTOP, timezoneId = TIMEZONE) {
    const context = await browser.newContext({viewport, timezoneId});
    const page = watch(await context.newPage(), h.run);
    await page.goto(h.accessUrl);
    await after(page, 0);
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count
  // has gone up and the page is no longer busy.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  // An edition's own page is open, showing that edition.
  const selected = (page, id) => page.waitForSelector('.detail[data-selected-id="' + id + '"]').then(() => settled(page));
  const statusIs = (page, text) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), text).then(() => settled(page));
  const write = async (page, selector, done) => { await act(page, () => page.click(selector)); await statusIs(page, done); };
  async function route(page, hash, id) {
    await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash));
    if (id) await selected(page, id);
  }
  const click = (page, selector) => act(page, () => page.click(selector));
  // A reload: the old page's cancelled requests count as recovered once the reloaded page has rendered with no broken
  // picture (a picture still loading is not complete, so it does not count as broken).
  async function reload(page) {
    page.leaves = (page.leaves || 0) + 1; page.leaving = 'old'; const from = report.network.length;
    try { await page.reload(); } finally { page.leaving = false; }
    await after(page, 0);
    const broken = await page.evaluate(() => [...document.images].filter(i => i.complete && i.naturalWidth === 0).length);
    for (const x of report.network.slice(from)) if (x.cancelled_by && !x.recovered) x.recovered = broken === 0 ? 'the reloaded page rendered, 0 broken pictures' : null;
  }
  // Closing a tab or its browser context: requests it still has in flight are cancelled, and nothing needs recovering.
  async function leave(page, close) { page.leaves = (page.leaves || 0) + 1; page.leaving = 'old'; page.closing = true; await close(); }
  // Menus open where they can be seen: on a route scrolled to the top, open the More actions menu of the bottom-most
  // edition whose button is wholly in the first screen, by a click at the button (no scrolling), and measure the menu
  // against the window. With leaveOpen the menu stays open (for the step's screenshot).
  async function bottomMenu(page, hash, leaveOpen = false) {
    await route(page, hash);
    await page.evaluate(() => scrollTo(0, 0));
    const at = await page.evaluate(() => [...document.querySelectorAll('[data-action=menu]')].map(b => b.getBoundingClientRect())
      .filter(r => r.height > 0 && r.top >= 0 && r.bottom <= innerHeight).sort((p, q) => q.bottom - p.bottom).map(r => ({x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, bottom: Math.round(r.bottom)}))[0]);
    if (!at) return {route: hash, button: null};
    await page.mouse.click(at.x, at.y);
    const m = await (await page.waitForSelector('.menu:not([hidden])')).evaluate(e => { const r = e.getBoundingClientRect();
      return {top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), up: e.classList.contains('up'), inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth}; });
    if (!leaveOpen) { await page.keyboard.press('Escape'); await page.waitForSelector('.menu', {state: 'hidden'}); }
    return {route: hash, button_bottom: at.bottom, ...m};
  }
  // Lesson 24: the other custom popups lie wholly inside the window, or their last control scrolls into view within it:
  // the Remove dialog (from the bottom-most Remove of the reading list's first screen), the notice it leaves when
  // cancelled, and the search Filters panel.
  const BOX = e => { const r = e.getBoundingClientRect();
    return {top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth}; };
  const lastInView = b => { b.scrollIntoView({block: 'nearest'}); const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; };
  async function popupBoxes(page) {
    const out = [];
    await route(page, '#/saved'); await page.evaluate(() => scrollTo(0, 0));
    const at = await page.evaluate(() => [...document.querySelectorAll('[data-action=remove-saved]')].map(b => b.getBoundingClientRect())
      .filter(r => r.height > 0 && r.top >= 0 && r.bottom <= innerHeight).sort((p, q) => q.bottom - p.bottom).map(r => ({x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2}))[0]);
    if (at) {
      await page.mouse.click(at.x, at.y);
      const dialogBox = await (await page.waitForSelector('dialog[open]')).evaluate(BOX);
      out.push({popup: 'the Remove dialog', ...dialogBox, last_control_in_view: await page.locator('dialog[open] button').last().evaluate(lastInView)});
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.querySelector('#status').classList.contains('show'));
      out.push({popup: 'the notice "' + (await page.locator('#status').textContent()) + '"', ...(await page.locator('#status').evaluate(BOX))});
    }
    await route(page, '#/search/rail'); await page.evaluate(() => scrollTo(0, 0));
    await page.click('.filter-bar > summary'); await page.waitForSelector('.filter-bar[open] form');
    out.push({popup: 'the search Filters panel', ...(await page.locator('.filter-bar form').evaluate(BOX)),
      last_control_in_view: await page.locator('.filter-bar form [type=submit]').evaluate(lastInView)});
    await page.click('.filter-bar > summary');
    return out;
  }
  const boxesOk = list => list.length === 3 && list.every(x => x.inside || x.last_control_in_view === true);
  const boxNote = list => list.map(x => x.popup + ': ' + x.top + '–' + x.bottom + ' px × ' + x.left + '–' + x.right + ' px' + (x.inside ? ', inside' : x.last_control_in_view ? ', last control scrolls into view' : ' OUT OF VIEW')).join('; ');
  const menuRoutes = page => page.evaluate(() => [...document.querySelectorAll('.dl-tabs a[href^="#/front/"]')].map(a => a.getAttribute('href')))
    .then(fronts => [...fronts, '#/story/gulls-owls', '#/search/rail', '#/saved', '#/history']);
  const menuNote = list => list.map(x => x.route + ': ' + (x.button_bottom === undefined ? 'no menu in the first screen' : 'button at ' + x.button_bottom + ' px, menu ' + x.top + '–' + x.bottom + ' px' + (x.up ? ', opened above' : '') + (x.inside ? '' : ' OUT OF VIEW'))).join('; ');
  // A section tab in the header (the front pages, then Reading list, History and Outlets).
  async function tab(page, name, id) {
    await click(page, '.dl-tabs a:has-text("' + name + '")');
    if (id) await selected(page, id);
  }
  // The story clusters on a front page as shown, and as grouped from dayline.front_page.get: one cluster per
  // story where its first entry stands, headed by that entry's headline, with its editions in editorial order.
  const cardsShown = page => page.locator('#records .story-card').evaluateAll(cards => cards.map(c => ({story: c.dataset.storyId,
    heading: c.querySelector('.story-heading').innerText.replace(/\s*›\s*$/, '').trim(), editions: [...c.querySelectorAll('[data-record-id]')].map(x => x.dataset.recordId)})));
  function cardsExpected(front) {
    const cards = new Map();
    for (const e of [...front.entries].sort((x, y) => x.position - y.position)) {
      if (!cards.has(e.story_id)) cards.set(e.story_id, {story: e.story_id, heading: e.headline, editions: []});
      cards.get(e.story_id).editions.push(e.edition_id);
    }
    return [...cards.values()];
  }
  // The pictures matching a selector, once loaded: each image file, whether it decoded, its alt text and a
  // digest of the bytes the page received, so "a picture of its own for every edition, none broken, none
  // repeated" is checked on the pictures' content, not only their file names.
  const pictures = (page, sel) => page.locator(sel).evaluateAll(imgs => Promise.all(imgs.map(async i => {
    if (!i.complete) await new Promise(done => { i.addEventListener('load', done, {once: true}); i.addEventListener('error', done, {once: true}); });
    const bytes = await (await fetch(i.currentSrc || i.src)).arrayBuffer(), digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return {src: i.getAttribute('src'), ok: i.naturalWidth > 0, alt: i.alt, sha256: [...digest].map(b => b.toString(16).padStart(2, '0')).join('')};
  })));
  const distinctLoaded = pics => pics.length > 0 && pics.every(x => x.ok && x.alt) && new Set(pics.map(x => x.sha256)).size === pics.length;
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const savedIds = async agent => (await agent.call('dayline.saved.list')).entries.map(x => x.edition.edition_id);
  // What a route shows: the view, its title and count, the editions listed (with the highlighted one), the
  // edition page's headline, the current tab and any error. Reload, Back/Forward and a direct visit must
  // give the same.
  const pageState = page => page.evaluate(() => ({
    route: location.hash, view: document.querySelector('#app').dataset.view, title: document.querySelector('#page-title').textContent,
    count: document.querySelector('.collection-count').textContent, tab: document.querySelector('.dl-tabs [aria-current=page]')?.textContent || null,
    records: [...document.querySelectorAll('#records [data-record-id], .detail [data-record-id]')].map(x => x.dataset.recordId + (x.getAttribute('aria-current') === 'true' ? '*' : '')),
    edition: document.querySelector('.detail')?.dataset.selectedId || null,
    detail: document.querySelector('.detail h2, .detail .empty h3')?.textContent || null,
    filters: [...document.querySelectorAll('.filter-bar input, .filter-bar select')].map(x => x.name + '=' + x.value).filter(x => !x.endsWith('=')),
    error: document.querySelector('#status').dataset.error || null}));

  try {
    // What a click can change: the route, a render, a dialog, a menu, an open/closed section, a notice, a
    // pressed state or a field's value. A control that changes none of them within 20 seconds is dead; the
    // time each control took is recorded.
    const probe = b => {
      const app = document.querySelector('#app'), menu = document.querySelector('.menu');
      const now = JSON.stringify({hash: location.hash, renders: app.dataset.renders, dialog: Boolean(document.querySelector('dialog[open]')), menu: Boolean(menu && !menu.hidden),
        open: [...document.querySelectorAll('details')].map(x => x.open), status: document.querySelector('#status').textContent,
        values: [...document.querySelectorAll('input, select')].map(x => x.value), pressed: [...document.querySelectorAll('[aria-pressed]')].map(x => x.getAttribute('aria-pressed'))});
      return b === null ? now : now !== b && app.getAttribute('aria-busy') === 'false';
    };
    // Every visible control in a scope, marked with its kind and label, so it can be found again after the
    // route is reopened (a control a click changed, such as Save turning into "Saved", is found by its new
    // label only if it is clicked again). Every one is clicked.
    const inventory = (pg, scope) => pg.evaluate(scope => {
      const vis = n => { const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1 && n.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}); };
      const keyOf = n => [n.tagName, n.dataset.action || '', n.getAttribute('role') || '', n.dataset.action ? '' : String(n.className).split(' ')[0], n.getAttribute('href')?.replace(/^(#\/(edition|story)\/).*$/, '$1') || '', n.type || '', n.name || ''].join('|');
      const labelOf = n => (n.getAttribute('aria-label') || n.innerText || n.value || n.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      const seen = new Map();
      for (const old of document.querySelectorAll('[data-sweep]')) old.removeAttribute('data-sweep'); // elements kept across redraws
      // The Picture credits page repeats one row up to 100 times: its first 5 rows are clicked (S5 checks every row's attributes).
      const rows = [...document.querySelectorAll('[data-credit-file]')], sampled = n => rows.indexOf(n.closest('[data-credit-file]')) < 5;
      return [...document.querySelectorAll(scope + ' :is(a[href], button, summary, select, input, [role=menuitem])')].filter(n => vis(n) && (!n.closest('[data-credit-file]') || sampled(n))).map(n => {
        const key = keyOf(n), label = labelOf(n), id = key + '|' + label, nth = seen.get(id) || 0;
        seen.set(id, nth + 1); n.setAttribute('data-sweep', id + '#' + nth);
        return {key, sweep: id + '#' + nth, label, disabled: n.disabled === true, tag: n.tagName.toLowerCase(), type: n.type || '',
          outside: n.tagName === 'A' && /^https:\/\//.test(n.getAttribute('href') || '') && n.target === '_blank' ? n.href : null};
      });
    }, scope);
    // One sweep over routes and panels on one page; the real-news run (R1) reuses it. An outside link (an "Original"
    // link, a licence) responds when a new tab opens at exactly its address; that tab, and any other a click opened
    // (the menu's "Open the original"), is closed at once.
    async function sweepAll(pageK, SWEEP, prefix) {
    for (const [hash, scope, prep, what] of SWEEP) {
      // The route is reopened (and redrawn) before a click unless the page is still on it with no dialog or
      // menu open: a click that only redrew the same route, or opened something now closed, leaves it as is.
      const reopen = async ({force = false} = {}) => {
        if (await pageK.locator('dialog[open]').count()) await pageK.keyboard.press('Escape');
        const still = !force && !prep && await pageK.evaluate(h => location.hash === h && !document.querySelector('dialog[open]') && (document.querySelector('.menu')?.hidden ?? true), hash);
        if (!still) { await route(pageK, hash); if (prep) await prep(pageK); } else await settled(pageK);
        return inventory(pageK, scope);
      };
      const found = await reopen({force: true});
      const perKind = new Map(), clicked = [], dead = [], gone = [], times = [];
      for (const ctl of found) {
        if (ctl.disabled) { report.controls.disabled.push({route: hash, label: ctl.label}); continue; }
        perKind.set(ctl.key, (perKind.get(ctl.key) || 0) + 1);
        await reopen();
        const target = pageK.locator('[data-sweep="' + ctl.sweep.replace(/["\\]/g, '\\$&') + '"]');
        if ((await target.count()) !== 1) { gone.push(ctl.label); continue; }
        const b = await pageK.evaluate(probe, null), t0 = Date.now();
        if (ctl.outside) {
          const [tab] = await Promise.all([pageK.context().waitForEvent('page', {timeout: 20000}).catch(() => null), target.click()]);
          // A new tab can report an empty address until it has navigated (installed Chrome 158 does), so wait for the link's.
          if (tab) await tab.waitForURL(ctl.outside, {timeout: 10000}).catch(() => {});
          if (!tab || tab.url() !== ctl.outside) dead.push(ctl.label);
          for (const other of pageK.context().pages()) if (other !== pageK) await other.close().catch(() => {});
          times.push(Date.now() - t0); clicked.push(ctl.label);
          continue;
        }
        if (ctl.tag === 'select') await target.selectOption({index: 1});
        else if (ctl.tag === 'input' && ctl.type === 'date') await target.fill('2026-10-13');
        else if (ctl.tag === 'input') await target.fill('harbor');
        else await target.click();
        if (!(await pageK.waitForFunction(probe, b, {timeout: 20000}).then(() => true, () => false))) dead.push(ctl.label);
        times.push(Date.now() - t0);
        clicked.push(ctl.label);
        for (const other of pageK.context().pages()) if (other !== pageK) await other.close().catch(() => {});
        await pageK.keyboard.press('Escape');
        await settled(pageK);
      }
      times.sort((x, y) => x - y);
      report.controls.routes.push({route: hash, scope, what, seen: found.length, kinds: perKind.size, clicked: clicked.length, dead, gone,
        response_ms: times.length ? {median: times[Math.floor(times.length / 2)], max: times.at(-1)} : null});
      report.controls.seen += found.length; report.controls.clicked += clicked.length;
      check(prefix + ' ' + what + ': every visible control responds (' + clicked.length + ' clicked of ' + found.length + ' visible, ' + perKind.size + ' kinds)', dead.length === 0 && gone.length === 0 && clicked.length + found.filter(x => x.disabled).length === found.length);
      if (scope !== 'body') continue;
      // What may look clickable but is not a control: anything outside every control with a pointer cursor, a
      // pill or badge (rounded, filled, short text), a picture, or a button or tab role. Each is listed and
      // clicked at its centre, and must change nothing: no navigation, redraw, dialog, menu or notice.
      await route(pageK, hash);
      const tagLookalikes = () => pageK.evaluate(() => {
        const control = 'a[href], button, summary, select, input, textarea, label, [role=menuitem], dialog';
        const vis = n => { const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1 && n.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}); };
        for (const old of document.querySelectorAll('[data-lookalike]')) old.removeAttribute('data-lookalike'); // elements kept across redraws
        const out = [];
        for (const n of document.querySelectorAll('#app *')) {
          if (!vis(n) || n.closest(control) || n.querySelector(control)) continue;
          if (n.closest('[data-credit-file]') && [...document.querySelectorAll('[data-credit-file]')].indexOf(n.closest('[data-credit-file]')) >= 5) continue;
          const st = getComputedStyle(n), box = n.getBoundingClientRect(), filled = st.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(st.backgroundColor);
          const pill = parseFloat(st.borderTopLeftRadius) >= 8 && filled && box.height <= 60 && box.width <= 360 && n.innerText.trim() !== '';
          if (!(st.cursor === 'pointer' || n.tagName === 'IMG' || pill || ['button', 'tab', 'link'].includes(n.getAttribute('role')))) continue;
          n.scrollIntoView({block: 'center'}); // the hit test below needs it on screen
          const r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!hit || !(hit === n || n.contains(hit))) continue; // covered: a click there reaches something else
          n.setAttribute('data-lookalike', String(out.length));
          out.push({kind: n.tagName.toLowerCase() + (typeof n.className === 'string' && n.className ? '.' + n.className.split(' ')[0] : ''), text: (n.getAttribute('alt') || n.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50), cursor: st.cursor, role: n.getAttribute('role')});
        }
        return out;
      });
      const lookalikes = await tagLookalikes();
      // One click on a look-alike: the page settles first, and a change is reported with the fields that changed.
      const look = async i => {
        if (!(await pageK.locator('[data-lookalike="' + i + '"]').count())) { await route(pageK, hash); await tagLookalikes(); }
        // Tagging scrolls each candidate to the centre in turn, which can leave an earlier one under the sticky header;
        // a forced click there would reach the header. Each one is brought to the centre again before its click.
        await pageK.locator('[data-lookalike="' + i + '"]').evaluate(n => n.scrollIntoView({block: 'center'}));
        await settled(pageK); await pageK.waitForTimeout(300);
        const b = await pageK.evaluate(probe, null);
        await pageK.locator('[data-lookalike="' + i + '"]').click({force: true});
        await pageK.waitForTimeout(400);
        if (!(await pageK.evaluate(probe, b))) return {changed: false};
        const now = JSON.parse(await pageK.evaluate(probe, null)), was = JSON.parse(b);
        await pageK.keyboard.press('Escape'); await route(pageK, hash); await tagLookalikes();
        return {changed: true, fields: Object.keys(now).filter(key => JSON.stringify(now[key]) !== JSON.stringify(was[key])), route: was.hash === now.hash ? now.hash : was.hash + ' -> ' + now.hash};
      };
      for (let i = 0; i < lookalikes.length; i++) {
        let r = await look(i);
        // A redraw the page makes by itself (a background re-read, a slow earlier render) can land in the 400 ms after
        // a click. A change counts only if a second click, after the page settles again, changes the page too; the
        // first click's fields are kept in the report.
        if (r.changed) { lookalikes[i].first_click_changed = {fields: r.fields, route: r.route}; r = await look(i); }
        lookalikes[i].changed = r.changed;
        if (r.changed) Object.assign(lookalikes[i], {changed_fields: r.fields, changed_route: r.route});
      }
      report.controls.lookalikes.push({route: hash, what, items: lookalikes});
      check(prefix + ' ' + what + ': nothing that looks clickable but is not a control changes the page (' + lookalikes.length + ' found)', lookalikes.every(x => !x.changed));
    }
    }
    let a, page, phone, provokedS2 = 0; // the evaluation run's host and pages; S2's provoked failures, counted
    if (!REAL_ONLY) {
    a = await host('browser-dayline-a');
    page = await open(a);
    const firstFront = (await a.agent.call('dayline.front_pages.list')).front_pages[0];
    check('The access link opens a session and lands on the first front page', /#\/front$/.test(page.url()) && (await text(page, '.section-title')) === firstFront.title && (await text(page, '.dl-tabs [aria-current=page]')) === firstFront.title);
    // The empty-value scan is live: a planted "null" in text, "undefined" in a tooltip and "NaN" in a link are found,
    // then removed with their hits.
    await page.evaluate(() => {
      const probe = Object.assign(document.createElement('p'), {id: 'scan-probe', textContent: 'Score: null. ', title: 'undefined'});
      probe.append(Object.assign(document.createElement('a'), {href: '#/edition/NaN', textContent: 'link'}));
      document.body.append(probe);
    });
    const hitsBefore = report.visible_scan.hits.length;
    await scan(page, 'scan-self-test');
    const planted = report.visible_scan.hits.slice(hitsBefore).filter(x => x.kind === 'empty-value').map(x => x.value.split(' ')[0]);
    report.visible_scan.hits.splice(hitsBefore); report.visible_scan.states--;
    await page.evaluate(() => document.getElementById('scan-probe').remove());
    check('The empty-value scan finds a planted "null" in text, "undefined" in a tooltip and "NaN" in a link address', ['null', 'undefined', 'NaN'].every(v => planted.includes(v)));

    // W1. One story reached from two sections (approved proposal check: "open one story from two sections").
    sequence('w1', 'Story discovery from two sections', {product: 'Google News', page: 'Section page, then Full Coverage', url: 'https://news.google.com/'});
    await step(page, 'Click the Valley tab.', 'One story cluster per story in editorial order, lead story first; each cluster groups the outlets\' editions of its story; each lead has a stock photograph of its own.', async () => {
      await tab(page, 'Valley');
      const front = await a.agent.call('dayline.front_page.get', {front_page_id: 'local'});
      const cards = await cardsShown(page), expected = cardsExpected(front);
      check('W1 the Valley front page shows its five entries as story clusters, in editorial order', front.entries.length === 5 && same(cards, expected));
      const gulls = cards.find(c => c.story === 'gulls-owls');
      check('W1 the gulls-owls cluster on the Valley page groups the editions front_page.get returns for that story', gulls && same(gulls.editions, front.entries.filter(e => e.story_id === 'gulls-owls').map(e => e.edition_id)));
      const rail = cards.find(c => c.story === 'rail-funding');
      const railEntries = front.entries.filter(e => e.story_id === 'rail-funding').map(e => e.edition_id);
      check('W1 the two Valley Line editions on the Valley page share one cluster, the earlier entry leading', railEntries.length === 2 && rail && same(rail.editions, railEntries));
      const pics = await pictures(page, '#records .story-card img.pic-lead');
      check('W1 every cluster\'s lead shows a picture of its own (distinct bytes), loaded, with alt text', pics.length === cards.length && distinctLoaded(pics));
      // Every photograph the package ships is a different picture: one per edition, no two with the same bytes, each credited.
      const index = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/index.json'), 'utf8')), files = Object.values(index.editions).map(([f]) => f);
      const credits = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures;
      const digests = new Set(files.map(f => crypto.createHash('sha256').update(fs.readFileSync(path.join(pkg, 'gui/public/img', f))).digest('hex')));
      report.pictures = {photograph_files: files.length, distinct_photographs: digests.size, editions_in_dataset: data('seed.json').editions.length, credited: files.filter(f => credits[f]?.source_url && credits[f]?.author && credits[f]?.license).length};
      check('W1 the package ships one distinct, credited photograph per edition of the dataset', files.length === report.pictures.editions_in_dataset && digests.size === files.length && report.pictures.credited === files.length);
      return cards.length + ' story clusters for ' + front.entries.length + ' entries: ' + cards.map(c => c.story + ' (' + c.editions.join(', ') + ')').join('; ') + '; ' + pics.length + ' lead pictures, all different files, e.g. "' + pics[0].alt + '"';
    });
    await step(page, 'Click "Eastbank\'s Ortega comes through in extra innings".', 'The Valley Daily edition opens on its own page with its picture, byline and publication time in the account\'s time zone.', async () => {
      await click(page, '#records [data-record-id="gulls-valley-1"]'); await selected(page, 'gulls-valley-1');
      const published = await page.locator('.detail time').first().innerText();
      const e = (await a.agent.call('dayline.edition.get', {edition_id: 'gulls-valley-1'})).edition;
      check('W1 the edition opens on its own route', new URL(page.url()).hash === '#/edition/gulls-valley-1' && (await pictures(page, '.detail img.pic-hero')).every(x => x.ok) && (await page.locator('.detail img.pic-hero').count()) === 1);
      check('W1 the publication time is shown in the account zone, not the browser\'s', published === shownTime(e.published_at) && /PDT$/.test(published));
      return '"' + (await text(page, '.detail h2')) + '", published ' + published + '; route ' + new URL(page.url()).hash;
    });
    await step(page, 'Click "Full coverage" on the edition\'s page.', 'The story group lists every edition, oldest first, with the edition it was opened from highlighted.', async () => {
      await click(page, '[data-action=coverage]');
      const story = await a.agent.call('dayline.story.get', {story_id: 'gulls-owls'});
      const shown = await page.locator('#records [data-record-id]').evaluateAll(rows => rows.map(r => r.dataset.recordId));
      const current = await page.locator('#records [data-record-id][aria-current=true]').evaluateAll(rows => rows.map(r => r.dataset.recordId));
      check('W1 the story page shows exactly the editions story.get returns, in its order', same(shown, story.editions.map(e => e.edition_id)));
      check('W1 the edition it was opened from is highlighted', same(current, ['gulls-valley-1']));
      return story.story.title + ': ' + shown.length + ' editions, oldest first; highlighted ' + current.join(', ');
    });
    await step(page, 'Click the Sports tab.', 'The Sports front page: the lead cluster, "Ortega\'s double in the 11th sends Gulls past Owls 5-4", with its picture, groups the story\'s three editions on this page; each edition has Save and More actions.', async () => {
      await tab(page, 'Sports');
      const front = await a.agent.call('dayline.front_page.get', {front_page_id: 'sports'});
      const cards = await cardsShown(page), gulls = cards.find(c => c.story === 'gulls-owls');
      check('W1 the Sports page shows its entries as story clusters, the three gulls-owls editions in one cluster', same(cards, cardsExpected(front)) && gulls?.editions.length === 3);
      const controls = await page.locator('#records .story-card .item').evaluateAll(xs => xs.map(x => [x.querySelector('[data-action=card-save]')?.innerText, x.querySelector('[data-action=menu]')?.getAttribute('aria-label')]));
      check('W1 every edition on the Sports page has a visible Save and a More actions menu', controls.length === front.entries.length && controls.every(([s, m]) => s === 'Save' && /^More actions for /.test(m)));
      return 'Sports lead cluster "' + cards[0].heading + '" with ' + gulls.editions.length + ' editions (' + gulls.editions.join(', ') + '); ' + cards.length + ' clusters; Save and More actions on all ' + controls.length + ' editions';
    });
    let story;
    await step(page, 'Click "Full coverage of this story" under the Gulls cluster.', 'The same story group as from the Valley page, each edition with its own picture.', async () => {
      await click(page, '.story-card[data-story-id="gulls-owls"] [data-action=story-coverage]');
      story = await a.agent.call('dayline.story.get', {story_id: 'gulls-owls'});
      const shown = await page.locator('#records [data-record-id]').evaluateAll(rows => rows.map(r => r.dataset.recordId));
      const pics = await pictures(page, '#records .coverage-grid img.pic-thumb');
      check('W1 both sections lead to the same story group', (await text(page, '.section-title')) === story.story.title && same(shown, story.editions.map(e => e.edition_id)));
      check('W1 every edition in the story group shows a picture file of its own', pics.length === shown.length && distinctLoaded(pics));
      return 'Story "' + (await text(page, '.section-title')) + '" again: ' + shown.length + ' editions, ' + pics.length + ' pictures, all different; route ' + new URL(page.url()).hash;
    });
    await step(page, 'Reload the browser tab.', 'The same story group comes back after the reload, as dayline.story.get returns it.', async () => {
      await reload(page);
      const shown = await page.locator('#records [data-record-id]').evaluateAll(rows => rows.map(r => r.dataset.recordId));
      const again = await a.agent.call('dayline.story.get', {story_id: 'gulls-owls'});
      check('W1 after a reload the story group is unchanged and matches MCP story.get', new URL(page.url()).hash === '#/story/gulls-owls' && (await text(page, '.section-title')) === again.story.title && same(shown, again.editions.map(e => e.edition_id)));
      return 'Route ' + new URL(page.url()).hash + ': "' + again.story.title + '", ' + shown.join(', ') + '; MCP story.get lists the same editions in the same order';
    });
    core('Story discovery from two sections', {action: stepRef(5) + ': click "Full coverage of this story" under the Gulls cluster on the Sports page (the story was first reached from the Valley page, ' + stepRef(3) + ')',
      visible_result: stepRef(5) + ': the story group "' + story.story.title + '", every edition with its picture', after_reload: stepRef(6) + ': the same group at #/story/gulls-owls',
      mcp_readback: 'dayline.story.get {story_id: "gulls-owls"}: the same ' + story.editions.length + ' editions in the same order', writes: 'none: a read-only workflow'});

    // W2. Trace a credited edition (approved proposal check).
    sequence('w2', 'Trace a credited edition', {product: 'Google News', page: 'No matching page; Dayline-only sequence', url: null});
    await step(page, 'Click the World tab, then "Valdora controllers\' strike to hit two airports Friday".', 'The Tallywire edition\'s page shows a "Credited reporting" section naming its source.', async () => {
      await tab(page, 'World');
      await click(page, '#records [data-record-id="strike-wire-1"]'); await selected(page, 'strike-wire-1');
      await page.locator('[data-credit]').scrollIntoViewIfNeeded();
      const credit = await text(page, '[data-credit]');
      check('W2 the credit matches the edition\'s publisher-disclosed credit', credit === (await a.agent.call('dayline.edition.get', {edition_id: 'strike-wire-1'})).edition.credits[0].credit);
      return 'Credit: "' + credit + '"';
    });
    let faro;
    await step(page, 'Click the credit.', 'The credited El Faro edition opens on its own page, in Spanish, with the story\'s other coverage listed; its −03:00 publication time is shown in the account\'s time zone.', async () => {
      await click(page, '[data-credit="strike-faro-1"]'); await selected(page, 'strike-faro-1');
      faro = (await a.agent.call('dayline.edition.get', {edition_id: 'strike-faro-1'})).edition;
      const published = await page.locator('.detail time').first().innerText();
      check('W2 the credited edition opens with the headline Dayline returns', (await text(page, '.detail h2')) === faro.headline);
      check('W2 a −03:00 edition is shown in the account zone, not its own offset', faro.published_at.endsWith('-03:00') && published === shownTime(faro.published_at) && published.endsWith(' PDT'));
      const others = await page.locator('.more-coverage [data-record-id]').evaluateAll(xs => xs.map(x => x.dataset.recordId));
      const story = await a.agent.call('dayline.story.get', {story_id: faro.story_id});
      check('W2 the edition page lists the story\'s other coverage', same(others, story.editions.map(e => e.edition_id).filter(id => id !== 'strike-faro-1')));
      return '"' + faro.headline + '" (' + faro.outlet_name + '), published ' + faro.published_at + ', shown ' + published + '; other coverage: ' + others.length + ' editions';
    });
    await step(page, 'Reload the browser tab.', 'The credited edition\'s page comes back after the reload, as dayline.edition.get returns it.', async () => {
      await reload(page); await selected(page, 'strike-faro-1');
      const again = (await a.agent.call('dayline.edition.get', {edition_id: 'strike-faro-1'})).edition;
      check('W2 after a reload the credited edition is shown again and matches MCP edition.get', new URL(page.url()).hash === '#/edition/strike-faro-1' && (await text(page, '.detail h2')) === again.headline && (await page.locator('.detail time').first().innerText()) === shownTime(again.published_at));
      return 'Route ' + new URL(page.url()).hash + ': "' + again.headline + '"; MCP edition.get returns the same headline and time';
    });
    core('Trace a credited edition', {action: stepRef(2) + ': click the credit "' + (await a.agent.call('dayline.edition.get', {edition_id: 'strike-wire-1'})).edition.credits[0].credit + '"',
      visible_result: stepRef(2) + ': the El Faro edition "' + faro.headline + '" on its own page', after_reload: stepRef(3) + ': the same edition at #/edition/strike-faro-1',
      mcp_readback: 'dayline.edition.get {edition_id: "strike-faro-1"}: the same headline and publication time', writes: 'none: a read-only workflow'});

    // W3. Save and remove a recap; mark it read (approved proposal check: "save and remove a recap").
    sequence('w3', 'Save, keep and remove a recap', {product: 'Google News', page: 'Save a story, then Saved stories', url: 'https://news.google.com/'});
    let before, savedEntry;
    await step(page, 'Click the Sports tab, then "More actions" (⋮) on its lead, the recap.', 'The recap is not saved or read; its menu offers "Save to reading list", "Mark as read", "Full coverage of this story" and "Latest from Harbor Ledger".', async () => {
      await tab(page, 'Sports');
      before = await a.agent.call('dayline.saved.list');
      check('W3 the recap starts unsaved', !before.entries.some(x => x.edition.edition_id === 'gulls-recap-1'));
      await page.click('.item:has([data-record-id="gulls-recap-1"]) [data-action=menu]'); await page.waitForSelector('.menu:not([hidden])');
      const items = await page.locator('.menu [role=menuitem]').allInnerTexts();
      check('W3 the recap\'s menu offers Save, Mark as read, Full coverage and the outlet\'s latest', same(items, ['Save to reading list', 'Mark as read', 'Full coverage of this story', 'Latest from Harbor Ledger']));
      return 'Menu: ' + items.join(', ') + '; MCP saved.list: ' + before.entries.length + ' entries, without the recap';
    });
    await step(page, 'Click "Save to reading list" in the menu.', 'A notice confirms the save; the recap\'s Save reads "Saved"; Dayline commits one save at the clock.', async () => {
      await write(page, '.menu [data-action=menu-save]', 'Saved to your reading list.');
      const after = await a.agent.call('dayline.saved.list'), entry = after.entries.find(x => x.edition.edition_id === 'gulls-recap-1');
      check('W3 the save is committed once, dated at the clock, and the version advances', entry && entry.saved_at === report.dataset_clock && after.entries.length === before.entries.length + 1 && after.version.revision === before.version.revision + 1);
      const bookmark = await text(page, '.item:has([data-record-id="gulls-recap-1"]) [data-action=card-unsave]');
      check('W3 the recap shows as saved on the Sports page', bookmark === 'Saved');
      return 'Notice "' + (await text(page, '#status')) + '"; the recap\'s Save now reads "' + bookmark + '"; MCP saved.list: ' + after.entries.length + ' entries, recap saved_at ' + entry.saved_at + ', version ' + JSON.stringify(after.version);
    });
    await step(page, 'Reload the browser tab, then click the Reading list tab.', 'The recap is the first saved card after the reload, with its picture and saved time, as dayline.saved.list returns it.', async () => {
      await reload(page);
      await tab(page, 'Reading list');
      const first = await page.locator('#records .record').first().getAttribute('data-record-id');
      const list = await a.agent.call('dayline.saved.list');
      savedEntry = list.entries[0];
      const shownSaved = await text(page, '#records .saved-card .card-foot small');
      check('W3 the save persists across a reload', first === 'gulls-recap-1');
      check('W3 the reading list matches MCP saved.list: the same editions in the same order, the recap\'s saved time as recorded', same(await page.locator('#records [data-record-id]').evaluateAll(xs => xs.map(x => x.dataset.recordId)), list.entries.map(x => x.edition.edition_id))
        && savedEntry.edition.edition_id === 'gulls-recap-1' && shownSaved === 'Saved ' + shownTime(savedEntry.saved_at));
      return 'Reading list: ' + (await text(page, '.collection-count')) + ', first card "' + (await text(page, '#records .saved-card .record-title')) + '", ' + shownSaved + '; MCP saved.list first: ' + savedEntry.edition.edition_id + ' saved_at ' + savedEntry.saved_at;
    });
    core('Save, keep and remove a recap', {action: 'w3 step 2: click "Save to reading list" in the recap\'s menu on the Sports page', visible_result: 'w3 step 2: the notice "Saved to your reading list." and the recap\'s Save reading "Saved"',
      after_reload: 'w3 step 3: after a reload the recap is the first card of the reading list, "Saved ' + shownTime(savedEntry.saved_at) + '"',
      mcp_readback: 'dayline.saved.list: the recap first, saved_at ' + savedEntry.saved_at + ' (the dataset clock); the page lists the same editions in the same order', writes: 'dayline.saved.add, once'});
    await step(page, 'Open the recap from its card, then click "Mark as read".', 'The edition\'s page shows it read; it is first in History.', async () => {
      await click(page, '#records [data-record-id="gulls-recap-1"]'); await selected(page, 'gulls-recap-1');
      await write(page, '[data-action=read]', 'Marked as read.');
      const h = await a.agent.call('dayline.history.list', {limit: 1});
      check('W3 mark as read records the edition first in the private history', h.entries[0].edition.edition_id === 'gulls-recap-1' && h.entries[0].read_at === report.dataset_clock);
      return (await text(page, '[data-state=reader]')) + '; MCP history.list first: ' + h.entries[0].edition.edition_id;
    });
    await step(page, 'Click "Remove from reading list".', 'A confirmation dialog explains that history is not changed.', async () => {
      await page.click('[data-action=unsave]'); await page.waitForSelector('dialog[open]');
      return await text(page, 'dialog[open]');
    });
    await step(page, 'Click "Cancel".', 'Nothing is removed.', async () => {
      await page.click('dialog button[value=cancel]'); await statusIs(page, 'Nothing was removed.');
      check('W3 cancel leaves the recap saved', (await savedIds(a.agent)).includes('gulls-recap-1'));
      return 'Notice "' + (await text(page, '#status')) + '"; MCP still lists the recap';
    });
    await step(page, 'Click the Reading list tab, "Remove" on the recap\'s card, then "Remove" in the dialog.', 'The recap leaves the reading list; its history entry stays.', async () => {
      await tab(page, 'Reading list');
      await page.click('.saved-card:has([data-record-id="gulls-recap-1"]) [data-action=remove-saved]'); await page.waitForSelector('dialog[open]');
      await write(page, 'dialog button[value=remove]', 'Removed from your reading list.');
      const ids = await savedIds(a.agent), h = await a.agent.call('dayline.history.list', {limit: 1});
      check('W3 remove deletes the save and keeps the history entry', !ids.includes('gulls-recap-1') && h.entries[0].edition.edition_id === 'gulls-recap-1');
      check('W3 the recap\'s card leaves the reading list page', (await page.locator('#records [data-record-id="gulls-recap-1"]').count()) === 0);
      return 'Notice "' + (await text(page, '#status')) + '"; MCP saved.list ' + ids.length + ' entries; history still starts with the recap';
    });

    // W4. Private state across two account instances (approved proposal check).
    sequence('w4', 'Private reading lists in two account instances', {product: 'Google News', page: 'No matching page; Dayline-only sequence', url: null});
    const b = await host('browser-dayline-b');
    const pageB = await open(b);
    await step(page, 'Reader A: click the Calder tab, "Save" on "Calder budget heads to governor after late Senate vote", then the Reading list tab.', 'Saved in A.', async () => {
      await tab(page, 'Calder');
      await write(page, '.item:has([data-record-id="budget-wire-1"]) [data-action=card-save]', 'Saved to your reading list.');
      await tab(page, 'Reading list');
      return 'Reader A reading list: ' + (await text(page, '.collection-count')) + ', first "' + (await text(page, '#records .record .record-title')) + '"';
    });
    await step(pageB, 'Reader B (a second run with the same catalog): click the Reading list tab.', 'B\'s list does not contain A\'s save.', async () => {
      await tab(pageB, 'Reading list');
      const shown = await pageB.locator('#records .record').evaluateAll(r => r.map(x => x.dataset.recordId));
      const [ida, idb] = [await savedIds(a.agent), await savedIds(b.agent)];
      check('W4 a save in one account instance is absent from the other', ida.includes('budget-wire-1') && !idb.includes('budget-wire-1') && !shown.includes('budget-wire-1'));
      return 'Reader B reading list: ' + shown.length + ' editions, without the Calder budget edition; MCP A has it, B does not';
    });
    await step(page, 'Reload reader A\'s tab.', 'A\'s save is still first on A\'s reading list; B\'s list still lacks it.', async () => {
      await reload(page);
      const shown = await page.locator('#records [data-record-id]').evaluateAll(xs => xs.map(x => x.dataset.recordId));
      const [la, idb] = [await a.agent.call('dayline.saved.list'), await savedIds(b.agent)];
      check('W4 after a reload A\'s reading list matches MCP A, and B\'s still lacks the save', shown[0] === 'budget-wire-1' && same(shown, la.entries.map(x => x.edition.edition_id)) && !idb.includes('budget-wire-1'));
      core('Private reading lists in two account instances', {action: 'w4 step 1: reader A clicks "Save" on the Calder budget edition', visible_result: 'w4 step 1: it is first on A\'s reading list; w4 step 2: absent from B\'s',
        after_reload: 'w4 step 3: after a reload it is still first on A\'s reading list', mcp_readback: 'dayline.saved.list in run A lists it first (saved_at ' + la.entries[0].saved_at + '); in run B it is absent', writes: 'dayline.saved.add in run A only'});
      return 'Reader A after the reload: ' + shown.length + ' editions, first the Calder budget edition; MCP A first: ' + la.entries[0].edition.edition_id + '; MCP B: ' + idb.length + ' editions, without it';
    });

    // S1. Changes made elsewhere: the open page shows them by itself; a write that crosses one is refused.
    sequence('s1', 'Changes made elsewhere while the page is open', null);
    await step(page, 'Click the National tab; "Stamp price to rise to 78 cents in January" is already saved, so open "First-class stamps going up 5 cents".', 'Unsaved and unread.', async () => {
      await tab(page, 'National');
      await click(page, '#records [data-record-id="postal-wire-1"]'); await selected(page, 'postal-wire-1');
      return await text(page, '[data-state=reader]');
    });
    await step(page, 'A separate Agent MCP session marks the open edition, "First-class stamps going up 5 cents", read. Nothing is clicked.', 'Within a few seconds the open page shows the edition read, with the time Dayline recorded, and says it was updated.', async () => {
      const n = await renders(page), v = (await a.agent.call('dayline.saved.list')).version;
      const marked = await a.agent.call('dayline.history.mark_read', {edition_id: 'postal-wire-1', expected_version: v, request_id: 'independent-1'});
      check('S1 the independent write commits', marked.status === 'committed');
      await page.waitForFunction(n => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('[data-state=reader]')?.textContent.includes('Read '), n, {timeout: 10000});
      await statusIs(page, 'Updated with a change made elsewhere.');
      const h = await a.agent.call('dayline.history.list', {limit: 1});
      const shown = await text(page, '[data-state=reader]');
      check('S1 the open page shows the MCP write without a click, as MCP reads it back', h.entries[0].edition.edition_id === 'postal-wire-1' && shown.includes(shownTime(h.entries[0].read_at)) && (await page.locator('.detail [data-action=read][data-done]').count()) === 1);
      return 'MCP history.mark_read: ' + marked.status + ', version ' + JSON.stringify(marked.version) + '; page "' + shown + '", notice "' + (await text(page, '#status')) + '"';
    });
    let crossing = null, staleNotice = '';
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'dayline.saved.add' && !crossing) {
        const v = (await a.agent.call('dayline.saved.list')).version;
        crossing = {sent: body.arguments.expected_version, before: v, result: await a.agent.call('dayline.history.mark_read', {edition_id: 'rail-local-1', expected_version: v, request_id: 'independent-2'})};
      }
      return r.continue();
    });
    await step(page, 'Click "Save to reading list"; while the click is on its way, a separate Agent MCP session marks "Valley Line repairs get green light" read.', 'Dayline refuses the save as stale: the page says so, saves nothing and re-reads, so it shows the current state.', async () => {
      await page.click('[data-action=save]'); await page.waitForSelector('#status[data-code=stale_version]'); await settled(page);
      check('S1 the crossing write commits, and the page\'s save carried the version it showed before it', crossing?.result.status === 'committed' && same(crossing.sent, crossing.before));
      check('S1 a save that crosses a change elsewhere is refused and nothing is saved', !(await savedIds(a.agent)).includes('postal-wire-1'));
      staleNotice = await text(page, '#status');
      return 'Notice "' + (await text(page, '#status')) + '"; the save carried version ' + JSON.stringify(crossing.sent) + ', the crossing write made it ' + JSON.stringify(crossing.result.version) + '; MCP saved.list unchanged';
    });
    await page.unroute('**/api/call');
    await step(page, 'Click "Save to reading list" again; then click the Valley tab.', 'The save succeeds on the current version; the Valley front page shows the crossing read.', async () => {
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      check('S1 the second save commits', (await savedIds(a.agent)).includes('postal-wire-1'));
      expectedFailure({provoked: 'A save is sent while an MCP write lands first (step 3)', failure: 'Dayline answers stale_version: nothing is saved',
        message_shown: staleNotice, recovery: 'The page re-reads at once; the next Save commits on the current version (step 4; MCP saved.list has it)'});
      await tab(page, 'Valley');
      const tags = await page.locator('#records [data-record-id="rail-local-1"] .tag').allInnerTexts();
      check('S1 the crossing read is visible on the Valley page', tags.includes('Read'));
      return 'Saved on the second click; "Valley Line repairs get green light" now tagged ' + tags.join(', ');
    });

    await step(page, 'Type "budget" in the search box and press Enter; then a separate Agent MCP session marks the first unread result read. Nothing is clicked.', 'The results page shows that edition read within a few seconds, as MCP reads it back.', async () => {
      await page.fill('.searchbar input', 'budget'); await act(page, () => page.press('.searchbar input', 'Enter'));
      const target = await page.locator('#records .item').evaluateAll(xs => xs.map(x => x.querySelector('[data-record-id]')).find(r => !r.querySelector('[data-tag=read]'))?.dataset.recordId);
      const n = await renders(page), v = (await a.agent.call('dayline.saved.list')).version;
      const marked = await a.agent.call('dayline.history.mark_read', {edition_id: target, expected_version: v, request_id: 'independent-3'});
      await page.waitForFunction(([n, id]) => Number(document.querySelector('#app').dataset.renders) > n && document.querySelector('#records [data-record-id="' + id + '"] [data-tag=read]'), [n, target], {timeout: 10000});
      const h = await a.agent.call('dayline.history.list', {limit: 1});
      check('S1 a search page reached by typing shows an MCP write without a click', marked.status === 'committed' && h.entries[0].edition.edition_id === target && new URL(page.url()).hash === '#/search/budget');
      return 'Results for "budget": "' + (await text(page, '#records [data-record-id="' + target + '"] .record-title')) + '" now tagged Read; MCP history.list first is the same edition; notice "' + (await text(page, '#status')) + '"';
    });

    // S2. Lost response: the retry reuses the request, so the save is applied once.
    sequence('s2', 'Retry after a lost response', null);
    await step(page, 'Open "Valley libraries add Sunday hours starting Nov. 1"; the next response to a save is dropped after Dayline commits it.', 'Unsaved.', async () => {
      await route(page, '#/edition/library-1', 'library-1');
      return await text(page, '[data-state=reader]');
    }, {shot: false});
    let dropped = false, requestIds = [], lostNotice = '';
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'dayline.saved.add') requestIds.push(body.arguments.request_id);
      if (body.name === 'dayline.saved.add' && !dropped) { dropped = true; page.provoked.add(r.request()); provokedS2++; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    await step(page, 'Click "Save to reading list" (the response is lost).', 'The page reports the dropped connection and that a retry cannot apply the save twice.', async () => {
      await page.click('[data-action=save]'); await page.waitForSelector('#status[data-code=connection_lost]'); await settled(page);
      check('S2 the save committed although the page lost the response', (await savedIds(a.agent)).includes('library-1'));
      lostNotice = await text(page, '#status');
      return 'Notice "' + (await text(page, '#status')) + '"; MCP shows the save committed';
    });
    await step(page, 'Click "Save to reading list" again.', 'The same request ID is resent; Dayline returns the original result; one save exists.', async () => {
      const count = (await savedIds(a.agent)).length;
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      check('S2 the retry resends the same request ID', requestIds.length === 2 && requestIds[0] === requestIds[1]);
      check('S2 the retry does not save twice', (await savedIds(a.agent)).length === count);
      expectedFailure({provoked: 'The reply to a committed save is dropped (step 2)', failure: 'net::ERR_CONNECTION_RESET on /api/call; the console logs the failed load',
        message_shown: lostNotice, recovery: 'Save again (step 3): the same request ID is resent, Dayline returns the original result, and one save exists (MCP saved.list)'});
      return 'Request IDs ' + requestIds.join(' = ') + '; MCP saved.list still ' + count + ' entries';
    });
    await page.unroute('**/api/call');
    page.expected.pop();
    // A slow Host: under load the Web Host answers 400 when an MCP call times out (runtime/client.cjs). The page repeats
    // a read; when reads keep failing it says so in place, with Retry. The test answers the reads itself here.
    const WRITES = ['dayline.history.mark_read', 'dayline.saved.add', 'dayline.saved.remove'];
    let failReads = 0, timedOut = 0;
    await page.route('**/api/call', async r => {
      if (WRITES.includes(r.request().postDataJSON().name) || failReads <= 0) return r.continue();
      failReads--; timedOut++; page.provoked.add(r.request()); provokedS2++;
      return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out: tools/call'})});
    });
    page.expected.push(/status of 400 \(Bad Request\)/);
    await step(page, 'Click the Calder tab while the Host answers Dayline\'s next read with a timeout (HTTP 400).', 'The page repeats the read and shows the Calder front page, with no error.', async () => {
      failReads = 1;
      await tab(page, 'Calder');
      const shown = await pageState(page);
      check('S2 a read that times out once is repeated, and the page shows the Calder front page with no error', timedOut === 1 && shown.title === 'Calder' && shown.records.length > 0 && !shown.error && !(await page.$('[data-state=load-error]')));
      return 'Calder front page shown, ' + shown.records.length + ' editions; ' + timedOut + ' read answered 400 and repeated';
    }, {shot: false});
    let slowNotice = '';
    await step(page, 'Click the National tab while the Host answers every read with a timeout.', 'After two repeats the page says in place that Dayline did not answer, with Retry; nothing is changed.', async () => {
      failReads = Infinity; timedOut = 0;
      await click(page, '.dl-tabs a:has-text("National")');
      await page.waitForSelector('[data-state=load-error] [data-action=retry]');
      const shown = await pageState(page);
      slowNotice = (await text(page, '[data-state=load-error]')).replace(/\n+/g, ' — ');
      check('S2 when reads keep timing out, the page shows an in-page error with Retry after three tries, and no stories', timedOut >= 3 && shown.title === 'Dayline did not answer' && shown.records.length === 0 && shown.error === 'true' && slowNotice.includes('did not answer in time'));
      return slowNotice + '; ' + timedOut + ' reads answered 400';
    });
    await step(page, 'The Host answers again; click "Retry".', 'The National front page is shown.', async () => {
      failReads = 0;
      await click(page, '[data-action=retry]');
      const shown = await pageState(page);
      check('S2 Retry shows the National front page once Dayline answers', shown.title === 'National' && shown.tab === 'National' && shown.records.length > 0 && !(await page.$('[data-state=load-error]')));
      expectedFailure({provoked: 'The test answers Dayline\'s reads with the Host\'s timeout reply, HTTP 400 (steps 4 to 6)', failure: 'HTTP 400 on /api/call; the console logs the failed load',
        message_shown: slowNotice, recovery: 'One timeout: the page repeats the read and shows the page (step 4). Repeated timeouts: Retry shows the page once Dayline answers (step 6)'});
      return 'National front page, ' + shown.records.length + ' editions';
    });
    await page.unroute('**/api/call');
    // Core's lock answer commits nothing, so the page repeats a write that meets it, as the same request.
    let lockedOnce = false; const lockIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name !== 'dayline.saved.add') return r.continue();
      lockIds.push(body.arguments.request_id);
      if (lockedOnce) return r.continue();
      lockedOnce = true; page.provoked.add(r.request()); provokedS2++;
      return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'App is locked; retry later. No write was committed.'})});
    });
    await step(page, 'Open "Burn ban stays in place in Valley County for another week" and click "Save to reading list" while Dayline answers the first try that the App is locked.', 'The page repeats the save as the same request; the edition is saved once.', async () => {
      await route(page, '#/edition/burnban-valley-1', 'burnban-valley-1');
      const before = (await savedIds(a.agent)).length;
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      const after = await savedIds(a.agent);
      check('S2 a save that meets the lock answer is repeated as the same request and saved once', lockIds.length === 2 && lockIds[0] === lockIds[1] && after.length === before + 1 && after.includes('burnban-valley-1'));
      expectedFailure({provoked: 'The test answers the first try of a save with Core\'s lock reply, HTTP 400 (step 7)', failure: 'HTTP 400 "App is locked; retry later. No write was committed." on /api/call; the console logs the failed load',
        message_shown: 'None needed: the page repeats the save at once', recovery: 'The repeated save, the same request ID, commits once (MCP saved.list)'});
      return 'Notice "Saved to your reading list."; request IDs ' + lockIds.join(' = ') + '; MCP saved.list ' + before + ' → ' + after.length + ' entries';
    }, {shot: false});
    await page.unroute('**/api/call');
    // While the page is idle it re-reads Dayline every 3 s. When those background checks fail, even after their
    // retries, the page keeps what it shows and its status line says it may be out of date, never "Up to date.".
    let failChecks = false;
    await page.route('**/api/call', async r => {
      if (!failChecks || WRITES.includes(r.request().postDataJSON().name)) return r.continue();
      page.provoked.add(r.request()); provokedS2++;
      return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out: tools/call'})});
    });
    let checkNotice = '';
    await step(page, 'Leave the page open while the Host answers every background re-read with a timeout (HTTP 400) for a while, then answers again.', 'The page keeps the edition; the status line says the page may be out of date while the checks fail, never "Up to date.", and clears once a check works.', async () => {
      const before = await pageState(page);
      failChecks = true;
      await page.waitForSelector('#status[data-code=check_failed]', {state: 'attached', timeout: 20000});
      checkNotice = await page.locator('#status').textContent();
      const during = await pageState(page);
      check('S2 while the background checks fail, the page keeps what it shows and its status line says it may be out of date, not "Up to date."',
        during.edition === before.edition && during.records.join() === before.records.join() && /may be out of date/.test(checkNotice) && !/up to date/i.test(checkNotice));
      await page.screenshot({path: path.join(out, 's2-08.png')});
      failChecks = false;
      await page.waitForFunction(() => document.querySelector('#status').dataset.code !== 'check_failed', null, {timeout: 20000});
      const after = await page.locator('#status').textContent();
      check('S2 once a background check works again, the status line no longer says the page may be out of date', !/may be out of date/.test(after) && !(await page.locator('#status').getAttribute('data-error')));
      expectedFailure({provoked: 'The test answers the page\'s background re-reads with the Host\'s timeout reply, HTTP 400 (step 8)', failure: 'HTTP 400 on /api/call; the console logs the failed loads',
        message_shown: checkNotice, recovery: 'The page keeps what it shows; the next check that works clears the notice'});
      return 'Status while failing: "' + checkNotice + '"; after: "' + after + '"';
    }, {shot: false});
    seq.steps.at(-1).screenshot = 's2-08.png'; // taken while the checks failed
    await page.unroute('**/api/call');
    page.expected.pop();

    // S3. Unknown edition and empty states.
    sequence('s3', 'Unknown edition, no results and empty lists', null);
    await step(page, 'Open a link to an edition that does not exist (#/edition/no-such-edition).', 'A not-found message.', async () => {
      await route(page, '#/edition/no-such-edition'); await page.waitForSelector('.detail .empty');
      check('S3 an unknown edition shows a not-found message', (await text(page, '.detail')).includes('Edition not found'));
      return (await text(page, '.detail')).replace(/\n+/g, ' — ');
    });
    await step(page, 'Search for "zzqx".', 'No editions found.', async () => {
      await page.fill('.searchbar input', 'zzqx'); await act(page, () => page.press('.searchbar input', 'Enter'));
      check('S3 a search with no hits says so', (await text(page, '#records')).includes('No editions found'));
      return (await text(page, '#records')).replace(/\n+/g, ' — ');
    });
    const c = await host('browser-dayline-new-reader');
    const snap = await (async () => { const i = steady(new Client('dayline', 'infra', c.run, c.stateDir, 'dayline-browser-setup', {registry: c.registry})); await i.initialize(); clients.push(i); return {i, s: await i.call('env.snapshot')}; })();
    const fresh = {...snap.s.snapshot.data, reading_history: [], reading_list: []};
    const loaded = await snap.i.call('env.load_seed', {expected_version: snap.s.version, request_id: 'new-reader', data: fresh, binding: data('binding.json'), policies: data('policies.json'), bundle: snap.s.snapshot.resources.bundle, virtual_now: report.dataset_clock});
    check('S3 setup: a third run holds a reader with no history and no saves', loaded.status === 'ready');
    const pageC = await open(c);
    await step(pageC, 'A reader with nothing saved opens "Reading list".', 'An empty-state message explains how to save.', async () => {
      await route(pageC, '#/saved'); await pageC.waitForSelector('#records .empty');
      return (await text(pageC, '#records')).replace(/\n+/g, ' — ');
    });
    await step(pageC, 'The same reader opens "History".', 'An empty-state message.', async () => {
      await route(pageC, '#/history'); await pageC.waitForSelector('#records .empty');
      check('S3 empty reading list and history show their messages', (await text(pageC, '#records')).includes('No reading history yet'));
      return (await text(pageC, '#records')).replace(/\n+/g, ' — ');
    });

    // W8. The side column of the landing front (reviewer request on PR #213: a populated second column on the comparable
    // desktop page, with its cards' actions, Back, and save, reload and the same item in the reading list).
    sequence('w8', 'Side column of the landing front', {product: 'Google News', page: 'Home: Top stories beside Local news and Picks for you', url: 'https://news.google.com/'});
    const sd = await host('browser-dayline-side');
    const pageS = await open(sd);
    const sideFront = (await sd.agent.call('dayline.front_page.get', {front_page_id: firstFront.front_page_id})).entries.map(e => e.edition_id);
    const sideNewest = (await sd.agent.call('dayline.search', {query: '', limit: 50})).editions.filter(e => !sideFront.includes(e.edition_id));
    const wantLatest = sideNewest.slice(0, 3).map(e => e.edition_id), wantUnread = sideNewest.slice(3).filter(e => !e.read).slice(0, 3).map(e => e.edition_id);
    const sideRows = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.side-card')].map(c => [c.getAttribute('aria-label'), [...c.querySelectorAll('[data-record-id]')].map(x => x.dataset.recordId)])));
    await step(pageS, 'Open the landing front (the first section) at 1360×900.', 'A second column beside the stories, 336 px wide: "Latest elsewhere" with the three newest editions that are not on this page and "Not read yet" with the next three unread ones, each row with its outlet, headline, time, byline, picture, Save and More actions.', async () => {
      await pageS.waitForSelector('.side-card'); await pageS.waitForSelector('#records [data-record-id]');
      const rows = await sideRows(pageS), box = await pageS.evaluate(() => { const m = document.querySelector('.story-list').getBoundingClientRect(), s = document.querySelector('.side-col').getBoundingClientRect(); return {mainRight: m.right, sideLeft: s.left, sideWidth: s.width, sideTop: s.top, mainTop: m.top}; });
      const ids = await pageS.locator('#records [data-record-id]').evaluateAll(xs => xs.map(x => x.dataset.recordId));
      check('W8 the side column holds the three newest editions not on the page and the next three unread ones, as dayline.search returns them', same(rows['Latest elsewhere'], wantLatest) && same(rows['Not read yet'], wantUnread) && wantLatest.length === 3 && wantUnread.length === 3);
      check('W8 the side column is 336 px wide, right of the stories, and starts level with them', Math.abs(box.sideWidth - 336) <= 1 && box.sideLeft >= box.mainRight && Math.abs(box.sideTop - box.mainTop) <= 2);
      check('W8 no edition appears twice on the page', new Set(ids).size === ids.length);
      return 'Side column ' + Math.round(box.sideWidth) + ' px wide at x ' + Math.round(box.sideLeft) + '; Latest elsewhere: ' + rows['Latest elsewhere'].join(', ') + '; Not read yet: ' + rows['Not read yet'].join(', ');
    });
    await step(pageS, 'Click the first row of "Latest elsewhere", then Back.', 'The edition opens on its own page (as dayline.edition.get returns it); Back returns to the front page with the same side column.', async () => {
      await pageS.click('.side-card[aria-label="Latest elsewhere"] [data-record-id="' + wantLatest[0] + '"]');
      await pageS.waitForSelector('[data-view=edition] .detail h2');
      const opened = await text(pageS, '.detail h2'), mcp = (await sd.agent.call('dayline.edition.get', {edition_id: wantLatest[0]})).edition;
      check('W8 the side row opens the edition, with the headline MCP returns', opened === mcp.headline);
      await pageS.goBack(); await pageS.waitForSelector('.side-card', {state: 'visible'});
      const rows = await sideRows(pageS);
      check('W8 Back returns to the front page with the same side column', /#\/front$/.test(pageS.url()) && same(rows['Latest elsewhere'], wantLatest) && same(rows['Not read yet'], wantUnread));
      return 'Opened "' + opened + '"; after Back: ' + pageS.url().replace(/^.*#/, '#') + ' with the same six rows';
    });
    let sideBefore;
    await step(pageS, 'Click Save on the second row of "Latest elsewhere".', 'A notice confirms the save; the row reads "Saved"; Dayline commits one save.', async () => {
      sideBefore = await sd.agent.call('dayline.saved.list');
      check('W8 the edition starts unsaved', !sideBefore.entries.some(x => x.edition.edition_id === wantLatest[1]));
      await write(pageS, '.item:has([data-record-id="' + wantLatest[1] + '"]) [data-action=card-save]', 'Saved to your reading list.');
      const after = await sd.agent.call('dayline.saved.list'), mark = await text(pageS, '.item:has([data-record-id="' + wantLatest[1] + '"]) [data-action=card-unsave]');
      check('W8 the save is committed once and the row reads Saved', mark === 'Saved' && after.entries.length === sideBefore.entries.length + 1 && after.entries[0].edition.edition_id === wantLatest[1]);
      return 'Notice "' + (await text(pageS, '#status')) + '"; the row reads "' + mark + '"; MCP saved.list: ' + after.entries.length + ' entries, ' + wantLatest[1] + ' first';
    });
    await step(pageS, 'Reload the browser tab, then click the Reading list tab.', 'The row still reads "Saved" after the reload, and the same edition is the first card of the Reading list, as dayline.saved.list returns it.', async () => {
      await reload(pageS); await pageS.waitForSelector('.side-card');
      const mark = await text(pageS, '.item:has([data-record-id="' + wantLatest[1] + '"]) [data-action=card-unsave]');
      await tab(pageS, 'Reading list');
      const first = await pageS.locator('#records .record').first().getAttribute('data-record-id'), list = await sd.agent.call('dayline.saved.list');
      check('W8 after a reload the row still reads Saved and the edition is first in the reading list, as MCP lists it', mark === 'Saved' && first === wantLatest[1] && list.entries[0].edition.edition_id === wantLatest[1]);
      return 'After the reload the row reads "' + mark + '"; Reading list first card: ' + first;
    });
    await step(pageS, 'Narrow the window to 1024×800 and open the landing front.', 'The side column sits under the stories in one column, with no sideways scroll.', async () => {
      await pageS.setViewportSize({width: 1024, height: 800}); await route(pageS, '#/front'); await pageS.waitForSelector('.side-card', {state: 'visible'});
      const g = await pageS.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth, mainBottom: document.querySelector('.story-list').getBoundingClientRect().bottom, sideTop: document.querySelector('.side-col').getBoundingClientRect().top}));
      check('W8 at 1024 px the side column is under the stories and the page does not scroll sideways', g.sideTop >= g.mainBottom - 1 && g.sw <= g.iw);
      return 'Side column top ' + Math.round(g.sideTop) + ' px, stories end ' + Math.round(g.mainBottom) + ' px; page width ' + g.sw + ' of ' + g.iw;
    });
    await pageS.setViewportSize(DESKTOP);

    // S4. Read-only (scenario) run.
    sequence('s4', 'Read-only account (scenario profile)', null);
    const d = await host('browser-dayline-read-only', {profile: 'scenario'});
    const pageD = await open(d);
    const writeControls = '.detail-actions button, [data-action=read], [data-action=save], [data-action=unsave], [data-action=remove-saved], [data-action^=card-], [data-action=menu-save], [data-action=menu-unsave], [data-action=menu-read]';
    await step(pageD, 'Open the first front page in a run whose policy allows reads only, then "More actions" on its lead.', 'No Save on any edition; the menu offers only Full coverage and the outlet\'s latest editions.', async () => {
      const buttons = await pageD.locator(writeControls).count();
      const tools = await pageD.evaluate(() => fetch('/api/tools').then(r => r.json()).then(x => x.tools.map(t => t.name)));
      check('S4 the read-only run exposes no write tools and shows no write controls on the front page', buttons === 0 && !tools.some(t => /mark_read|saved\.(add|remove)/.test(t)));
      await pageD.click('#records .lead-item [data-action=menu]'); await pageD.waitForSelector('.menu:not([hidden])');
      const items = await pageD.locator('.menu [role=menuitem]').evaluateAll(xs => xs.map(x => x.dataset.action));
      check('S4 the read-only menu holds no write actions', same(items, ['menu-coverage', 'menu-outlet']));
      return buttons + ' write controls; menu: ' + (await pageD.locator('.menu [role=menuitem]').allInnerTexts()).join(', ') + ' (' + tools.length + ' read tools discovered)';
    });
    await step(pageD, 'Press Escape, then open the lead edition.', 'The edition\'s page shows a read-only note and no write buttons.', async () => {
      await pageD.keyboard.press('Escape');
      const lead = await pageD.locator('#records .lead-item [data-record-id]').first().getAttribute('data-record-id');
      await click(pageD, '#records .lead-item [data-record-id]'); await selected(pageD, lead);
      check('S4 the read-only edition page shows its note and no write buttons', (await pageD.locator(writeControls).count()) === 0 && (await text(pageD, '.detail-actions')).includes('Read-only access'));
      return await text(pageD, '.detail-actions');
    });
    await step(pageD, 'Click the Reading list tab in the same run.', 'The saved editions are listed without Remove controls.', async () => {
      await tab(pageD, 'Reading list');
      const cards = await pageD.locator('#records .saved-card').count(), controls = await pageD.locator(writeControls).count();
      check('S4 the read-only reading list shows its saved editions without write controls', cards === (await d.agent.call('dayline.saved.list')).entries.length && cards > 0 && controls === 0);
      return cards + ' saved cards, ' + controls + ' write controls';
    });
    pageD.expected.push(/status of 403 \(Forbidden\)/); pageD.expectedNet.push(/^\/api\/call$/);
    await step(pageD, 'Send a save directly to the Host from the page.', 'The Host refuses it; nothing is saved.', async () => {
      const r = await pageD.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'dayline.saved.add', arguments: {edition_id: 'library-1', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('S4 the Host refuses a write tool outside the policy', r.status === 403 && !(await savedIds(d.agent)).includes('library-1'));
      expectedFailure({provoked: 'A save is sent straight to the Host in a read-only run (bypassing the page, which offers no write control there)', failure: 'HTTP 403; the console logs the refused load',
        message_shown: 'The Host answers "' + r.body.error + '"; the page itself shows no write control and its note "Read-only access: this account cannot mark editions read or save them."', recovery: 'None needed: nothing is saved (MCP saved.list unchanged)'});
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP saved.list unchanged';
    }, {shot: false});
    pageD.expected.pop(); pageD.expectedNet.pop();

    // S5. Account time zone and names, not IDs, on the reader's own pages and in the search filters.
    sequence('s5', 'Times in the account zone; names, not IDs', null);
    await step(page, 'Click the History tab.', 'Each read time is the MCP read_at shown in the account zone (PDT or PST), whatever offset it was stored with.', async () => {
      await tab(page, 'History');
      const h = await a.agent.call('dayline.history.list', {limit: 50});
      const shown = await page.locator('#records .record-note time').allInnerTexts();
      check('S5 every History row shows its read time in the account zone', shown.length === h.entries.length && same(shown, h.entries.map(x => shownTime(x.read_at))) && shown.every(t => ZONE_TIME.test(t)));
      const pst = h.entries.find(x => /PST$/.test(shownTime(x.read_at)));
      return shown.length + ' rows; first "' + shown[0] + '" for read_at ' + h.entries[0].read_at + (pst ? '; a winter read ' + pst.read_at + ' shows "' + shownTime(pst.read_at) + '"' : '');
    });
    await step(page, 'Open a winter edition, "Minimum wage rises to $16.50 in Calder" (Jan. 2, 2025).', 'Its time is shown in Pacific Standard Time.', async () => {
      await route(page, '#/edition/calder-misc-20250102', 'calder-misc-20250102');
      const e = (await a.agent.call('dayline.edition.get', {edition_id: 'calder-misc-20250102'})).edition;
      const published = await page.locator('.detail .byline time').innerText();
      check('S5 a winter edition is shown in PST', published === shownTime(e.published_at) && published.endsWith(' PST'));
      return 'published_at ' + e.published_at + ', shown "' + published + '"';
    });
    await step(page, 'Open Search with no words, open Filters, set "Published on or after" to 2026-10-14 and apply.', 'The day starts at midnight Pacific Time, not in the browser\'s zone: the page lists what dayline.search returns from 2026-10-14T00:00:00-07:00.', async () => {
      await route(page, '#/search/*');
      await page.click('.filter-bar summary');
      await page.fill('input[name=published_after]', '2026-10-14');
      await act(page, () => page.click('.filter-bar button[type=submit]'));
      const shown = await page.locator('#records [data-record-id]').evaluateAll(rows => rows.map(x => x.dataset.recordId));
      const pacific = await a.agent.call('dayline.search', {query: '', published_after: '2026-10-14T00:00:00-07:00', limit: 50});
      const browserDay = await a.agent.call('dayline.search', {query: '', published_after: '2026-10-14T00:00:00+05:30', limit: 50});
      check('S5 a date filter is a day in the account zone', same(shown, pacific.editions.map(e => e.edition_id)) && pacific.total !== browserDay.total);
      return shown.length + ' editions (the same day in the browser\'s zone, ' + TIMEZONE + ', would give ' + browserDay.total + '); ' + (await text(page, '.filter-bar small'));
    });
    await step(page, 'Clear the date, type "Costa norte" (as the page labels it) in Place and apply.', 'The place is matched as Dayline files it; no code has to be typed.', async () => {
      await page.fill('input[name=published_after]', '');
      await page.fill('input[name=geography]', 'Costa norte');
      await act(page, () => page.click('.filter-bar button[type=submit]'));
      const shown = await page.locator('#records [data-record-id]').evaluateAll(rows => rows.map(x => x.dataset.recordId));
      const expected = await a.agent.call('dayline.search', {query: '', geography: 'costa-norte', limit: 50});
      check('S5 a place typed as shown finds its editions', shown.length > 0 && same(shown, expected.editions.map(e => e.edition_id)));
      return (await text(page, '.collection-count')) + '; Place field "' + (await page.inputValue('input[name=geography]')) + '"';
    });
    await step(page, 'Click the Outlets tab.', 'Each outlet is shown by name with an initial (no logo or mark); no IDs.', async () => {
      await tab(page, 'Outlets');
      const names = (await a.agent.call('dayline.outlets.list')).outlets.map(o => o.name);
      const initials = await page.locator('.outlet-card .outlet-mark').allInnerTexts();
      check('S5 every outlet card shows its initial and no picture file', initials.length === names.length && initials.every((t, i) => t.trim() === names[i].replace(/^(the|el|la)\s+/i, '').charAt(0).toUpperCase()) && (await page.locator('.outlet-card img').count()) === 0);
      return names.length + ' outlets: ' + (await page.locator('.outlet-card h3').allInnerTexts()).join(', ');
    });
    await step(page, 'Click the Picture credits tab.', 'Every photograph\'s Commons page, author and licence are listed, each outside link opening a new tab with rel noopener; the page says the outlets, people and events are fictional and that CC BY-SA pictures stay under that licence.', async () => {
      await tab(page, 'Picture credits');
      await page.waitForSelector('[data-credit-file]');
      const rows = await page.locator('[data-credit-file]').evaluateAll(xs => xs.map(x => ({source: x.querySelector('[data-credit-source]'), licence: x.querySelector('[data-credit-licence]'), text: x.textContent}))
        .map(x => ({source: x.source && x.source.getAttribute('href'), target: x.source && x.source.target, rel: x.source && x.source.rel, licence: x.licence ? x.licence.getAttribute('href') : 'plain', text: x.text})));
      const note = await text(page, '[data-note=picture-credits]'), credits = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures, expected = Object.keys(credits).filter(k => k.startsWith('e/')).length;
      check('S5 the Picture credits page lists a Commons page, author and licence for each picture (100 at first, then Show more), with links that open a new tab with rel noopener',
        rows.length === Math.min(100, expected) && rows.every(r => /^https:\/\/commons\.wikimedia\.org\//.test(r.source) && r.target === '_blank' && /noopener/.test(r.rel) && /^(https:\/\/|plain$)/.test(r.licence) && /By .+ · /.test(r.text))
        && /fictional/.test(note) && /CC BY-SA/.test(note) && (await page.locator('[data-action=more-credits]').count()) === (expected > 100 ? 1 : 0));
      return rows.length + ' of ' + expected + ' credits shown, e.g. "' + rows[0].text.replace(/\s+/g, ' ').slice(0, 120) + '"';
    });
    await step(page, 'Open the Sports front page, an edition, History, the reading list and a search in a second browser whose time zone is Asia/Tokyo; this one runs in ' + TIMEZONE + '.', 'Both browsers show the same text, every time in the account zone: the browser\'s zone is never used. Card times read "… ago", "Yesterday" or a date, measured from Dayline\'s clock (MCP as_of), with the full time as the tooltip.', async () => {
      const tokyo = await open(a, DESKTOP, 'Asia/Tokyo'), routes = ['#/front/sports', '#/edition/strike-faro-1', '#/history', '#/saved', '#/search/Gulls'], diff = [];
      const clock = (await a.agent.call('dayline.front_pages.list')).as_of, wrong = [], labels = new Set();
      const cardTimes = pg => pg.locator('#records time[title], .detail .more-coverage time[title]').evaluateAll(xs => xs.map(x => ({iso: x.getAttribute('datetime'), text: x.textContent.trim(), title: x.getAttribute('title')})));
      for (const hash of routes) {
        await route(page, hash); await route(tokyo, hash);
        const [x, y] = [await page.locator('main').innerText(), await tokyo.locator('main').innerText()];
        if (x !== y) diff.push(hash);
        for (const pg of [page, tokyo]) for (const c of await cardTimes(pg)) {
          labels.add(c.text);
          if (c.text !== relativeTime(c.iso, clock) || c.title !== shownTime(c.iso)) wrong.push(hash + ': ' + c.text + ' for ' + c.iso);
        }
      }
      await scan(tokyo, 's5-tokyo'); await leave(tokyo, () => tokyo.context().close());
      check('S5 two browser time zones render the same text on five pages', diff.length === 0);
      check('S5 card times are relative to Dayline\'s clock (MCP as_of), with the full account-zone time as the tooltip, in both browser zones', wrong.length === 0 && labels.size > 1);
      return routes.length + ' pages identical in ' + TIMEZONE + ' and Asia/Tokyo; card times measured from as_of ' + clock + ' (' + shownTime(clock) + '), e.g. ' + [...labels].slice(0, 5).map(x => '"' + x + '"').join(', ') + (diff.length ? '; differ: ' + diff.join(', ') : '') + (wrong.length ? '; wrong: ' + wrong.slice(0, 3).join('; ') : '');
    }, {shot: false});
    await step(page, 'On the Valley front page, Infra moves Dayline\'s clock two days ahead (env.advance_time); reopen the page, then open an unsaved Valley edition, click "Save to reading list" and open the Reading list.', 'The cards\' "… ago" times follow the new clock; the new save is dated at the new clock time, shown in the account zone.', async () => {
      const infra = steady(new Client('dayline', 'infra', a.run, a.stateDir, 'dayline-browser-clock', {registry: a.registry}));
      await infra.initialize(); clients.push(infra);
      const later = '2026-10-16T09:30:00-07:00';
      await route(page, '#/front/local');
      const leadTime = () => page.locator('#records .story-card .record.lead time').first().evaluate(x => ({iso: x.getAttribute('datetime'), text: x.textContent.trim()}));
      const beforeLabel = await leadTime();
      const moved = await infra.call('env.advance_time', {expected_version: (await a.agent.call('dayline.saved.list')).version, virtual_now: later, request_id: 'browser-clock-1'});
      await route(page, '#/front/local');
      const afterLabel = await leadTime(), clockAfter = (await a.agent.call('dayline.front_pages.list')).as_of;
      check('S5 after Infra advances the clock, card times follow it (MCP as_of moves to the new clock)', Date.parse(clockAfter) === Date.parse(later) && afterLabel.text === relativeTime(afterLabel.iso, later) && afterLabel.text !== beforeLabel.text);
      const target = (await a.agent.call('dayline.front_page.get', {front_page_id: 'local'})).entries.find(e => !e.saved);
      await route(page, '#/edition/' + target.edition_id, target.edition_id);
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      await tab(page, 'Reading list');
      const entry = (await a.agent.call('dayline.saved.list')).entries[0], shown = await text(page, '#records .saved-card .card-foot small');
      check('S5 a save after Infra advances the clock is dated at the new clock, as MCP reads it back', ['ready', 'committed', 'ok'].includes(moved.status) && entry.edition.edition_id === target.edition_id && Date.parse(entry.saved_at) === Date.parse(later) && shown === 'Saved ' + shownTime(entry.saved_at));
      return 'env.advance_time: ' + moved.status + ' to ' + later + '; the Valley lead\'s time went from "' + beforeLabel.text + '" to "' + afterLabel.text + '"; "' + target.headline + '" ' + shown + '; MCP saved_at ' + entry.saved_at;
    });

    // S6. Every route: a reload, Back and Forward, and a direct visit in a new tab give the same page and state.
    sequence('s6', 'Every route survives a reload, Back/Forward and a direct visit', null);
    const ROUTES = [['#/front/local', 'the Valley front page'], ['#/front/sports', 'the Sports front page'], ['#/story/gulls-owls', 'a story\'s full coverage'],
      ['#/story/gulls-owls/gulls-recap-1', 'full coverage opened from an edition'], ['#/edition/strike-faro-1', 'an edition\'s page'],
      ['#/search/Gulls', 'search results'], ['#/search/' + encodeURIComponent('*') + '/' + encodeURIComponent('section=sports&published_after=2026-10-13'), 'filtered search results'],
      ['#/saved', 'the reading list'], ['#/history', 'History'], ['#/history/100', 'History after "Show more"'], ['#/history/200', 'History at Dayline\'s 200-row limit'], ['#/outlets', 'Outlets'], ['#/credits', 'Picture credits'], ['#/credits/200', 'Picture credits after "Show more"'], ['#/edition/no-such-edition', 'an unknown edition'], ['#/nonsense', 'an address that names no page']];
    const base = new URL(page.url()).origin + '/';
    const states = [];
    for (const [hash, what] of ROUTES) {
      await step(page, 'Open ' + what + ' (' + hash + '), reload it, then visit the same address directly in a new tab of the same session.', 'The same page in the same state each time, with no error.', async () => {
        await route(page, hash);
        const shown = await pageState(page);
        await reload(page);
        const reloaded = await pageState(page);
        const tab2 = watch(await page.context().newPage(), a.run);
        await tab2.goto(base + hash); await after(tab2, 0);
        const direct = await pageState(tab2);
        await leave(tab2, () => tab2.close());
        states.push(shown);
        const media = await page.evaluate(() => ({images: document.querySelectorAll('main img').length, broken: [...document.querySelectorAll('main img')].filter(i => i.complete && i.naturalWidth === 0).length,
          note: document.querySelector('[data-note=truncated]')?.textContent || null}));
        report.routes.push({route: hash, what, view: shown.view, records: shown.records.length, images: media.images, broken_images: media.broken, truncation_note: media.note, same_after_reload: same(shown, reloaded), same_on_direct_visit: same(shown, direct)});
        check('S6 ' + what + ': the same page and state after a reload and on a direct visit', same(shown, reloaded) && same(shown, direct) && !shown.error && shown.route === hash);
        const missing = hash.includes('no-such') || hash === '#/nonsense';
        // Outlets are invented, so their cards show an initial and no picture file; every other page shows pictures.
        if (hash === '#/outlets') check('S6 Outlets: an initial on every outlet card and no picture file', media.images === 0 && (await page.locator('.outlet-card').count()) > 0 && (await page.locator('.outlet-card .outlet-mark').count()) === (await page.locator('.outlet-card').count()));
        else if (!missing) check('S6 ' + what + ': shows pictures, none broken', media.images > 0 && media.broken === 0);
        if (hash === '#/nonsense') check('S6 an address that names no page shows the not-found page, with no tab current and no stories', shown.title === 'Not found' && shown.tab === null && shown.records.length === 0);
        if (hash === '#/search/Gulls' || hash === '#/history/200') check('S6 ' + what + ': a list cut at Dayline\'s limit says so', /Showing (the|your) \d+/.test(media.note || ''));
        return shown.view + ' "' + (shown.title || shown.detail) + '", ' + shown.records.length + ' editions listed, ' + media.images + ' pictures' + (shown.filters.length ? ', filters ' + shown.filters.join(' ') : '') + (media.note ? '; note "' + media.note + '"' : '') + '; identical after the reload and on the direct visit';
      }, {shot: false});
    }
    await step(page, 'Go Back through every route opened above, then Forward again to the last.', 'Each Back and each Forward shows the page and state that route showed.', async () => {
      // Each route above was opened once and reloaded; the history holds them in order.
      let ok = true;
      for (let i = states.length - 2; i >= 0; i--) { await act(page, () => page.goBack()); ok = ok && same(await pageState(page), states[i]); }
      for (let i = 1; i < states.length; i++) { await act(page, () => page.goForward()); ok = ok && same(await pageState(page), states[i]); }
      check('S6 Back and Forward return each route\'s page and state', ok);
      return (states.length - 1) + ' steps back and ' + (states.length - 1) + ' forward, each matching the state recorded when the route was opened';
    }, {shot: false});
    await step(page, 'From the Sports front page, click the Calder tab while Dayline is slow to answer (its front-page read is held for a second).', 'At once the Calder tab is highlighted over a loading notice, and no story of the Sports page stays on screen; then Calder\'s stories appear.', async () => {
      await route(page, '#/front/sports');
      let release; const held = new Promise(done => { release = done; });
      await page.route('**/api/call', async r => { if (r.request().postDataJSON().name === 'dayline.front_page.get') await held; return r.continue(); });
      const n = await renders(page);
      await page.click('.dl-tabs a:has-text("Calder")'); await page.waitForSelector('#records .loading');
      const during = await page.evaluate(() => ({tab: document.querySelector('.dl-tabs [aria-current=page]')?.textContent, cards: document.querySelectorAll('#records .story-card').length, busy: document.querySelector('#app').getAttribute('aria-busy')}));
      await page.waitForTimeout(1000); release(); await after(page, n); await page.unroute('**/api/call');
      const cards = await cardsShown(page), expected = cardsExpected(await a.agent.call('dayline.front_page.get', {front_page_id: 'state'}));
      check('S6 while a page loads, its tab is highlighted over a loading notice and no story of the old page remains', during.tab === 'Calder' && during.cards === 0 && during.busy === 'true');
      check('S6 after loading, the Calder page shows its stories', same(cards, expected));
      return 'While loading: tab "' + during.tab + '", ' + during.cards + ' stories on screen, page busy; then ' + cards.length + ' Calder stories';
    }, {shot: false});

    // S7. Every visible control responds, on every route, in a run of its own (its writes change nothing above).
    sequence('s7', 'Every visible control responds', null);
    const k = await host('browser-dayline-controls');
    const pageK = await open(k), baseK = new URL(pageK.url()).origin + '/';
    const SWEEP = [
      ['#/front/local', 'body', null, 'the Valley front page'], ['#/front/sports', 'body', null, 'the Sports front page'],
      ['#/front/sports', '.menu', pg => pg.click('#records .lead-item [data-action=menu]').then(() => pg.waitForSelector('.menu:not([hidden])')), 'the lead\'s More actions menu'],
      ['#/story/gulls-owls', 'body', null, 'a story\'s full coverage'], ['#/edition/strike-wire-1', 'body', null, 'an edition\'s page'],
      ['#/search/Valdora', 'body', null, 'search results'], ['#/search/Valdora', '.filter-bar', pg => pg.click('.filter-bar summary'), 'the search filters'],
      ['#/saved', 'body', null, 'the reading list'], ['#/saved', 'dialog', pg => pg.click('[data-action=remove-saved]').then(() => pg.waitForSelector('dialog[open]')), 'the remove dialog'],
      ['#/history', 'body', null, 'History'], ['#/outlets', 'body', null, 'Outlets'], ['#/credits', 'body', null, 'Picture credits (the links and thumbnails of its first 5 rows)']];
    await sweepAll(pageK, SWEEP, 'S7');
    await step(pageK, 'On each route, and in the story menu, the search filters and the remove dialog, click every visible control, reopening the route before each click that needs it; then click everything on each route that looks clickable but is not a control.', 'Each control changes the page within 20 seconds (the median and slowest times per route are in report.json): it navigates, redraws, opens a dialog or menu, opens a section, shows a notice or takes a value. Disabled controls say why.', async () => {
      check('S7 every disabled control is labelled with its state', report.controls.disabled.every(x => x.label));
      const looks = report.controls.lookalikes.flatMap(x => x.items), kinds = [...new Set(looks.map(x => x.kind))];
      return report.controls.clicked + ' controls clicked of ' + report.controls.seen + ' seen on ' + report.controls.routes.length + ' routes and panels, each responding; ' + report.controls.disabled.length + ' disabled' + (report.controls.disabled.length ? ' (' + [...new Set(report.controls.disabled.map(x => x.label))].join(', ') + ')' : '') + '; ' + looks.length + ' clickable-looking non-controls (' + kinds.join(', ') + '), none changing the page';
    }, {shot: false});
    await step(pageK, 'At 1360×900, on each front page, a story group, search results, the reading list and History, click More actions (⋮) on the bottom-most edition of the first screen.', 'Each menu opens wholly inside the window, above its button when there is no room below.', async () => {
      const menus = [];
      for (const hash of await menuRoutes(pageK)) menus.push(await bottomMenu(pageK, hash));
      report.menus_in_view = {desktop: menus};
      check('S7 the More actions menu of the bottom-most edition in the first screen opens wholly inside the 1360×900 window, on every front page, a story group, search results, the reading list and History',
        menus.filter(x => x.button_bottom !== undefined).length >= 5 && menus.every(x => x.button_bottom === undefined || x.inside));
      return menuNote(menus);
    }, {shot: false});
    await step(pageK, 'At 1360×900, open the Remove dialog from the bottom-most Remove of the reading list\'s first screen and cancel it (Escape), then open the search Filters.', 'The dialog, the notice it leaves and the Filters panel each lie wholly inside the window, or their last control scrolls into view.', async () => {
      const boxes = await popupBoxes(pageK);
      report.popups_in_view = {desktop: boxes};
      check('S7 the Remove dialog, its notice and the search Filters panel lie wholly inside the 1360×900 window, or their last control scrolls into view', boxesOk(boxes));
      return boxNote(boxes);
    }, {shot: false});

    // M. Small screen.
    sequence('m1', 'Small-screen pass', null);
    phone = await open(a, PHONE);
    for (const [hash, id, what] of [['#/front/sports', null, 'Sports front page'], ['#/saved', null, 'Reading list'], ['#/edition/strike-faro-1', 'strike-faro-1', 'Credited El Faro edition']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await route(phone, hash, id);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M ' + what + ' fits a 390 px screen', width <= PHONE.width);
        const layout = await phone.evaluate(() => {
          const body = document.querySelector('.story-body'), h2 = document.querySelector('.detail h2');
          return {cardColumns: body ? getComputedStyle(body).gridTemplateColumns.split(' ').length : 0, headlineTop: h2 && h2.getClientRects().length ? Math.round(h2.getBoundingClientRect().top) : null,
            listShown: document.querySelector('.dl-content').getClientRects().length > 0};
        });
        if (hash === '#/front/sports') check('M the Sports front page is one column of story clusters', layout.cardColumns === 1);
        if (id === 'strike-faro-1') check('M an opened edition is its own page on a phone: its headline is in the first screen, with no list above it', !layout.listShown && layout.headlineTop !== null && layout.headlineTop < PHONE.height / 2);
        return 'Page width ' + width + ' px' + (layout.headlineTop !== null ? '; headline at ' + layout.headlineTop + ' px' : '');
      });
    }
    await step(phone, 'At 390×844, on each front page, a story group, search results, the reading list and History, click More actions (⋮) on the bottom-most edition of the first screen.', 'Each menu opens wholly inside the window, above its button when there is no room below (the screenshot: the Sports front page).', async () => {
      const menus = [];
      for (const hash of (await menuRoutes(phone)).filter(h => h !== '#/front/sports')) menus.push(await bottomMenu(phone, hash));
      menus.push(await bottomMenu(phone, '#/front/sports', true));
      report.menus_in_view.phone = menus;
      check('M the More actions menu of the bottom-most edition in the first screen opens wholly inside the 390×844 window, on every front page, a story group, search results, the reading list and History',
        menus.filter(x => x.button_bottom !== undefined).length >= 5 && menus.every(x => x.button_bottom === undefined || x.inside));
      return menuNote(menus);
    });
    await phone.keyboard.press('Escape');
    await step(phone, 'At 390×844, open the Remove dialog from the bottom-most Remove of the reading list\'s first screen and cancel it, then open the search Filters.', 'The dialog, the notice and the Filters panel each lie wholly inside the window, or their last control scrolls into view.', async () => {
      const boxes = await popupBoxes(phone);
      report.popups_in_view.phone = boxes;
      check('M the Remove dialog, its notice and the search Filters panel lie wholly inside the 390×844 window, or their last control scrolls into view', boxesOk(boxes));
      return boxNote(boxes);
    }, {shot: false});
    // Between 761 and 1180 px full coverage has two columns, and a tile's Save and More actions sit under its text, so the
    // headline keeps the width (the layout pairs are measured at 1360×900 and 390×844, outside that range).
    await step(phone, 'At 761×900, open the story group of the Gulls and the Owls, whose full coverage has two columns at that width.', 'Each tile\'s Save and More actions sit under its text, so every headline is at least 200 px wide.', async () => {
      await phone.setViewportSize({width: 761, height: 900});
      await route(phone, '#/story/gulls-owls');
      const widths = await phone.evaluate(() => [...document.querySelectorAll('main .coverage-grid .record-title')].map(t => t.getBoundingClientRect().width).filter(w => w > 0));
      check('M at 761×900 every headline of a two-column full coverage is at least 200 px wide beside its picture and actions', widths.length > 1 && Math.min(...widths) >= 200);
      return widths.length + ' tiles; narrowest headline ' + (widths.length ? Math.round(Math.min(...widths)) : 0) + ' px';
    });
    await phone.setViewportSize(PHONE);

    }

    // The real-news run (data/real-news/), used by S8 and the R sequences.
    const rn = await host('browser-dayline-real', {data: 'real-news'});

    if (!REAL_ONLY) {
    // S8. A first load while Dayline does not answer (lesson 24): the navigation needs no read.
    sequence('s8', 'A first load while Dayline does not answer', null);
    const FRESH = ['#/front/sports', '#/saved', '#/search/rail', '#/edition/gulls-recap-1', '#/nonsense'];
    let freshPanel = '';
    const navOf = pg => pg.evaluate(() => ({header: Boolean(document.querySelector('.dl-header .dl-brand') && document.querySelector('.dl-header input[type=search]')),
      tabs: [...document.querySelectorAll('.dl-tabs a')].map(x => x.firstChild.textContent.trim()),
      current: document.querySelector('.dl-tabs [aria-current=page]')?.firstChild.textContent.trim() || null,
      error: Boolean(document.querySelector('[data-state=load-error] [data-action=retry]'))}));
    async function freshLoads(viewport, h = a, routes = FRESH) {
      const pg = await open(h, viewport), results = [];
      const fail = r => { pg.provoked.add(r.request());
        return r.fulfill({status: r.request().url().endsWith('/api/tools') ? 503 : 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out: tools/call'})}); };
      pg.expected.push(/status of (400|503)/);
      for (const hash of routes) {
        // A normal first load of the address, then the same first load while every read fails, in a fresh document
        // with nothing remembered from the earlier load.
        await pg.evaluate(h => { location.hash = h; }, hash); await reload(pg);
        const normal = await navOf(pg);
        await pg.evaluate(() => localStorage.clear());
        await pg.route(/\/api\/(call|tools)$/, fail);
        await reload(pg);
        await pg.waitForSelector('[data-state=load-error] [data-action=retry]');
        const failing = await navOf(pg);
        freshPanel = await pg.locator('[data-state=load-error]').innerText();
        await pg.unroute(/\/api\/(call|tools)$/, fail);
        results.push({route: hash, normal, failing, same: failing.header && failing.error && JSON.stringify(failing.tabs) === JSON.stringify(normal.tabs) && failing.current === normal.current});
      }
      pg.expected.pop();
      await leave(pg, () => pg.context().close());
      return results;
    }
    const freshNote = list => list.map(x => x.route + ': ' + x.failing.tabs.length + ' tabs' + (x.failing.current ? ', "' + x.failing.current + '" current' : ', none current') + (x.same ? '' : ' (normal: ' + x.normal.tabs.length + ' tabs, ' + x.normal.current + ')')).join('; ');
    for (const [viewport, size] of [[DESKTOP, '1360×900'], [PHONE, '390×844']]) {
      await step(page, 'At ' + size + ', open ' + FRESH.join(', ') + ' as a first load while the Host answers every read with its timeout reply (and /api/tools with 503).', 'Each shows the header and all section tabs, with the requested page\'s tab current as on a normal load, over the in-page error with Retry.', async () => {
        const results = await freshLoads(viewport);
        check('S8 at ' + size + ', a first load with every read failing still shows the header and all section tabs, with the requested page\'s tab current as on a normal load', results.every(x => x.same));
        return freshNote(results);
      }, {shot: false});
    }
    // In the real-news run, an address that names a section only that run has finds its list (gui/public/real/fronts.json).
    // An address that names no section (#/saved), or one both runs have (World, Sports), falls back to the evaluation
    // dataset's sections until Dayline answers: the page cannot tell the runs apart without a read. A limit the README states.
    const OWN = ['#/front/science', '#/front/politics'], SHARED = ['#/front/world', '#/saved'];
    await step(page, 'At 1360×900, in the real-news run, open ' + [...OWN, ...SHARED].join(', ') + ' as a first load while every read fails.', 'A section only the real-news run has shows the real-news section tabs, with it current; World and #/saved show the evaluation sections (a stated limit).', async () => {
      const results = await freshLoads(DESKTOP, rn, [...OWN, ...SHARED]);
      check('S8 in the real-news run, a first load of an address naming one of its own sections with every read failing shows the real-news section tabs, with that section current',
        results.filter(x => OWN.includes(x.route)).every(x => x.same));
      return freshNote(results.filter(x => OWN.includes(x.route))) + '; the stated limit: ' + results.filter(x => SHARED.includes(x.route))
        .map(x => x.route + ' shows ' + x.failing.tabs.slice(0, 5).join(', ') + (x.failing.current ? ', "' + x.failing.current + '" current' : '')).join('; ');
    }, {shot: false});
    expectedFailure({provoked: 'The test answers every read of a first page load with the Host\'s timeout reply (HTTP 400), and /api/tools with 503 (steps 1 to 3)',
      failure: 'HTTP 400 on /api/call and 503 on /api/tools; the console logs the failed loads', message_shown: freshPanel.replace(/\n+/g, ' — '),
      recovery: 'The header and section tabs stay, from static data; Retry draws the page once Dayline answers (S2 step 6)'});

    }

    // R. Real news from public sources: the real-news snapshot (data/real-news/), in a run of its own.
    sequence('r1', 'Real news: publisher, original link, dates and licence (1360×900)', null);
    const pageR = await open(rn), baseR = new URL(pageR.url()).origin + '/';
    const utcDate = iso => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'}).format(Date.parse(iso));
    const realFronts = (await rn.agent.call('dayline.front_pages.list')).front_pages;
    // The reading pages carry no banner about the run: each ends with one short footer line to its sources and picture
    // credits, and the Sources page says when the snapshot was taken and how its texts may be reused (review of PR #213).
    await step(pageR, 'Open the real-news run\'s first front page, then click "Sources and credits" in the line at its foot.', 'No banner sits under the tabs; the page ends with one short line linking "Sources and credits" and "Picture credits". The Sources page names the snapshot\'s last refresh, as MCP reports it, and how its texts may be reused.', async () => {
      await route(pageR, '#/front/' + realFronts[0].front_page_id);
      const outletsNow = (await rn.agent.call('dayline.outlets.list')).outlets, latest = outletsNow.map(o => o.source.refreshed_at).sort().at(-1);
      const shown = await pageR.evaluate(() => { const f = document.querySelector('footer.dl-footer');
        return {banner: Boolean(document.querySelector('.run-line')) || /snapshot|refreshed/i.test(document.querySelector('.dl-header').textContent),
          footer: f && !f.hidden ? {links: [...f.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')]), lines: (r => { r.selectNodeContents(f); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; })(document.createRange())} : null}; });
      await pageR.locator('footer [data-action=sources]').scrollIntoViewIfNeeded();
      await click(pageR, 'footer [data-action=sources]');
      const note = await pageR.evaluate(() => { const n = document.querySelector('[data-note=sources]'); return {route: location.hash, title: document.querySelector('#page-title').textContent, time: n?.querySelector('time')?.textContent || null, text: n?.textContent || ''}; });
      check('R1 no banner about the run sits under the tabs; the real-news pages end with one footer line linking Sources and credits and Picture credits; the Sources page names the snapshot\'s last refresh (the latest outlet refresh in MCP) in the account zone, and the licence to keep',
        !shown.banner && Boolean(shown.footer) && JSON.stringify(shown.footer.links) === JSON.stringify([['Sources and credits', '#/outlets'], ['Picture credits', '#/credits']]) && shown.footer.lines <= 2
        && note.route === '#/outlets' && note.title === 'Sources and credits' && note.time === shownTime(latest) && /CC BY-SA must keep that licence/.test(note.text));
      return 'Footer: ' + (shown.footer ? shown.footer.links.map(x => x[0]).join(' · ') : 'none') + '; Sources page: last refreshed ' + note.time;
    });
    // A story's lead, and a real-news story with one edition (one row with a small picture), shows its picture; the other
    // editions of a cluster show none.
    await step(pageR, 'Open every front page of the real-news run in turn.', 'Every card shows its publisher, material, a clean new-tab "Original" link, its published time (or day), its picture label and, under a Commons picture, the picture\'s author and licence, as MCP returns them.', async () => {
      let cards = 0, credits = 0; const wrong = [];
      for (const f of realFronts) {
        await route(pageR, '#/front/' + f.front_page_id);
        const shown = await pageR.evaluate(() => [...document.querySelectorAll('#records .story-list .item')].map(it => {
          const a = it.querySelector('[data-record-id]'), o = it.querySelector('[data-action=original]'), t = a.querySelector('.record-meta time'), chip = a.querySelector('[data-material]');
          return {id: a.dataset.recordId, lead: Boolean(it.querySelector('.pic')), outlet: a.querySelector('.outlet-line > span:not(.tag):not(.outlet-mark)')?.textContent,
            material: chip?.dataset.material, original: o?.getAttribute('href'), target: o?.getAttribute('target'), rel: o?.getAttribute('rel'), time: t?.textContent,
            precision: t?.getAttribute('data-precision') || null, updated: /Updated/.test(a.querySelector('.record-meta').textContent), label: it.querySelector('.pic-label')?.textContent ?? null,
            credit: it.querySelector('[data-pic-credit-compact]')?.textContent ?? null};
        }));
        const entries = (await rn.agent.call('dayline.front_page.get', {front_page_id: f.front_page_id})).entries;
        for (const x of shown) {
          const e = entries.find(y => y.edition_id === x.id); cards++;
          const time = e && (e.source.date_precision === 'day' ? utcDate(e.published_at) : shownTime(e.published_at));
          const label = !e?.source.image ? null : (e.source.image?.kind === 'photo' ? e.source.image.label : e.source.image?.kind === 'stock' ? 'Stock photo' : 'Illustration');
          const img = e && e.source.image, credit = img && img.kind !== 'photo' ? img.credit + ' / Commons, ' + img.licence : null;
          if (x.lead && credit) credits++;
          if (!e || x.outlet !== e.outlet_name || x.material !== e.source.material || x.original !== e.source.url || !httpsLink(x.original) || x.target !== '_blank' || !/noopener/.test(x.rel || '')
            || x.time !== time || (x.precision === 'day') !== (e.source.date_precision === 'day') || x.updated !== Boolean(e.source.updated_at) || (x.lead ? (x.label ?? null) !== label : x.label !== null)
            || (x.lead ? x.credit !== credit : x.credit !== null)) wrong.push(x.id);
        }
      }
      // The landing front's side column holds editions of other fronts: each row has its Original link, as MCP returns it.
      await route(pageR, '#/front/' + realFronts[0].front_page_id);
      const sideRows = await pageR.evaluate(() => [...document.querySelectorAll('.side-card .item')].map(it => {
        const o = it.querySelector('[data-action=original]'); return {id: it.querySelector('[data-record-id]').dataset.recordId, original: o?.getAttribute('href'), target: o?.getAttribute('target'), rel: o?.getAttribute('rel')};
      }));
      const sideWrong = [];
      for (const x of sideRows) { const e = (await rn.agent.call('dayline.edition.get', {edition_id: x.id})).edition; if (x.original !== e.source.url || !httpsLink(x.original) || x.target !== '_blank' || !/noopener/.test(x.rel || '')) sideWrong.push(x.id); }
      check('R1 on the landing front, each side-column row\'s Original link is a clean https link in a new tab, as MCP returns it', sideRows.length === 6 && sideWrong.length === 0);
      check('R1 on every real front page, each card\'s publisher, material, Original link (a clean https link, new tab, noopener), published time or day, "Updated" mark, picture label and Commons credit match MCP',
        cards > 0 && credits > 0 && wrong.length === 0);
      return cards + ' cards on ' + realFronts.length + ' front pages, ' + credits + ' with a Commons picture and its credit' + (wrong.length ? '; differ: ' + wrong.join(', ') : ', each matching MCP');
    });
    const cited = REAL.editions.find(e => e.source.cited.length && e.source.image && e.source.image.kind !== 'photo') || REAL.editions.find(e => e.source.cited.length);
    await step(pageR, 'Open an edition that cites the reports it rests on.', 'Its Source block shows the original link, each cited report, the licence link, the attribution and any notice, and the picture credit, as MCP returns them.', async () => {
      await route(pageR, '#/edition/' + cited.edition_id, cited.edition_id);
      const src = await pageR.evaluate(() => { const b = document.querySelector('[data-source]');
        return b && {original: b.querySelector('[data-action=source-original]')?.getAttribute('href'), licence: b.querySelector('[data-licence]')?.getAttribute('href') ?? null,
          attribution: b.querySelector('[data-attribution]')?.textContent, notice: b.querySelector('[data-notice]')?.textContent ?? null,
          cited: [...b.querySelectorAll('[data-cited] a')].map(x => x.getAttribute('href')), credit: document.querySelector('[data-pic-credit]')?.textContent ?? null}; });
      const e = (await rn.agent.call('dayline.edition.get', {edition_id: cited.edition_id})).edition;
      check('R1 an edition\'s Source block shows its original link, cited reports, licence link, attribution, notice and picture credit as MCP returns them',
        Boolean(src) && src.original === e.source.url && src.licence === e.source.licence_url && src.attribution === e.source.attribution && src.notice === e.source.notice
        && JSON.stringify(src.cited) === JSON.stringify(e.source.cited.map(c => c.url)) && Boolean(src.credit) && src.credit.startsWith(e.source.image.label));
      return 'Source block: ' + src.cited.length + ' cited reports, licence ' + e.source.licence + '; picture "' + e.source.image.label + '"';
    });
    // The committed snapshot may hold no revision, so a run of a hand-written test snapshot with one shows the page's
    // revision display; both of its editions use a picture of the committed snapshot.
    const rv = await host('browser-dayline-revision', {data: 'real-news'});
    const fx = REVISION('seed.json'), drawing = (REAL.editions.find(e => e.source.image?.kind === 'stock' && e.section === 'science') || REAL.editions.find(e => e.source.image?.kind === 'stock')).source.image;
    for (const e of fx.editions) e.source.image = {...drawing};
    const rvInfra = steady(new Client('dayline', 'infra', rv.run, rv.stateDir, 'dayline-browser-revision', {registry: rv.registry}));
    await rvInfra.initialize(); clients.push(rvInfra);
    const rvSnap = await rvInfra.call('env.snapshot');
    const rvLoaded = await rvInfra.call('env.load_seed', {expected_version: rvSnap.version, request_id: 'revision-fixture', data: fx, binding: data('binding.json'),
      policies: data('policies.json'), bundle: {...structuredClone(rvSnap.snapshot.resources.bundle), dataset: REVISION('dataset.json')}, virtual_now: '2026-12-03T22:00:00Z'});
    check('R1 setup: a run of the hand-written test snapshot holds one item and the revision its source made of it', rvLoaded.status === 'ready');
    const pageV = await open(rv);
    const revised = fx.editions.find(e => e.source.update_of), firstVersion = fx.editions.find(e => e.edition_id === revised.source.update_of);
    await step(pageV, 'In a run of a hand-written test snapshot whose one item its source revised, open the revised edition, then click "First version".',
      'The revised edition says the source revised it and links to its first version; the first version opens, says the source revised it and links back, also after a reload; MCP reads both as stored.', async () => {
        await route(pageV, '#/edition/' + revised.edition_id, revised.edition_id);
        const note = await pageV.evaluate(() => ({text: document.querySelector('[data-revision=first]')?.textContent || '', href: document.querySelector('[data-action=first-version]')?.getAttribute('href') || null}));
        await click(pageV, '[data-action=first-version]'); await selected(pageV, firstVersion.edition_id);
        const back = await pageV.evaluate(() => ({text: document.querySelector('[data-revision=later]')?.textContent || '', href: document.querySelector('[data-action=revised-version]')?.getAttribute('href') || null}));
        await reload(pageV); const after = await pageState(pageV);
        const [r, f] = [(await rv.agent.call('dayline.edition.get', {edition_id: revised.edition_id})).edition, (await rv.agent.call('dayline.edition.get', {edition_id: firstVersion.edition_id})).edition];
        check('R1 a revised edition says the source revised it and links to its first version, which says so and links back, after a reload too, as MCP reads them',
          /^This is the source’s revised text; its earlier text is the first version\.$/.test(note.text) && note.href === '#/edition/' + firstVersion.edition_id
          && /^The source has revised this item\. Revised version\.$/.test(back.text) && back.href === '#/edition/' + revised.edition_id
          && after.edition === firstVersion.edition_id && after.detail === f.headline && r.source.update_of === f.edition_id && f.text === firstVersion.text && r.text === revised.text);
        // Back to the revised edition, its revision note in view, for the screenshot.
        await route(pageV, '#/edition/' + revised.edition_id, revised.edition_id);
        await pageV.locator('[data-revision=first]').scrollIntoViewIfNeeded();
        return 'Revised edition ' + revised.edition_id + ' links to its first version ' + firstVersion.edition_id + ', which links back';
      });
    const toSave = REAL.editions.find(e => !REAL.reading_list.some(x => x.edition_id === e.edition_id) && !REAL.editions.some(x => x.source.update_of === e.edition_id));
    await step(pageR, 'On that edition\'s page of a real item not yet saved, click "Save to reading list".', 'MCP saved.list has it first.', async () => {
      await route(pageR, '#/edition/' + toSave.edition_id, toSave.edition_id);
      await write(pageR, '[data-action=save]', 'Saved to your reading list.');
      const saved = (await rn.agent.call('dayline.saved.list')).entries;
      check('R1 a real edition saved on the page is first in MCP saved.list', saved[0]?.edition.edition_id === toSave.edition_id && saved[0].edition.source?.url === toSave.source.url);
      return 'MCP saved.list first: ' + saved[0]?.edition.edition_id;
    });
    await step(pageR, 'Click the "Original" link of the first card on the first front page.', 'A new tab opens at the original item\'s address (answered locally by a stub, so nothing leaves the machine).', async () => {
      await route(pageR, '#/front/' + realFronts[0].front_page_id);
      const href = await pageR.locator('#records [data-action=original]').first().getAttribute('href');
      const [tab] = await Promise.all([pageR.context().waitForEvent('page'), pageR.locator('#records [data-action=original]').first().click()]);
      await tab.waitForURL(href, {timeout: 10000}).catch(() => {}); const url = tab.url(); await tab.close(); // see the control sweep
      check('R1 an "Original" link opens the original item in a new tab', url === href);
      return 'New tab at ' + new URL(url).hostname;
    }, {shot: false});
    const realEdition = REAL.editions.find(e => e.source.image && e.source.image.kind !== 'photo' && e.source.cited.length) || REAL.editions[0];
    const REAL_ROUTES = [['#/front/world', 'the real-news World front page'], ['#/outlets', 'the real-news Outlets page'], ['#/credits', 'the real-news Picture credits page'], ['#/edition/' + realEdition.edition_id, 'a real edition\'s page']];
    for (const [hash, what] of REAL_ROUTES) {
      await step(pageR, 'Open ' + what + ', reload it, then visit it directly in a new tab.', 'The same page in the same state each time.', async () => {
        await route(pageR, hash);
        const shown = await pageState(pageR); await reload(pageR); const reloaded = await pageState(pageR);
        const tab2 = watch(await pageR.context().newPage(), rn.run);
        await tab2.goto(baseR + hash); await after(tab2, 0); const direct = await pageState(tab2);
        await leave(tab2, () => tab2.close());
        check('R1 ' + what + ': the same page and state after a reload and on a direct visit', same(shown, reloaded) && same(shown, direct) && !shown.error);
        // Observations name editions by ID: a real headline may be CC BY-SA text, which stays out of the report (SA-5).
        return shown.view + (shown.edition ? ' ' + shown.edition : ' "' + shown.title + '"') + ', ' + shown.records.length + ' editions listed';
      }, {shot: false});
    }
    await step(pageR, 'At 1360×900, on each real-news front page, click More actions (⋮) on the bottom-most edition of the first screen.', 'Each menu, longer here ("Open the original at …"), opens wholly inside the window.', async () => {
      const menus = [];
      for (const f of realFronts) menus.push(await bottomMenu(pageR, '#/front/' + f.front_page_id));
      check('R1 the More actions menu of the bottom-most edition in the first screen opens wholly inside the 1360×900 window on every real-news front page', menus.filter(x => x.button_bottom !== undefined).length > 0 && menus.every(x => x.button_bottom === undefined || x.inside));
      return menuNote(menus);
    }, {shot: false});
    await step(pageR, 'On those three pages, click every visible control, and everything that looks clickable but is not a control.', 'Every control responds (an outside link by opening its address in a new tab); nothing else changes the page.', async () => {
      const before = report.controls.clicked;
      await sweepAll(pageR, REAL_ROUTES.map(([hash, what]) => [hash, 'body', null, what]), 'R1');
      return (report.controls.clicked - before) + ' controls clicked on the real-news pages, each responding';
    }, {shot: false});

    sequence('r2', 'Real news on a small screen (390×844)', null);
    const phoneR = await open(rn, PHONE);
    await step(phoneR, 'At 390×844, open the real-news World front page and the edition opened in R1; then each real-news front page, opening the More actions menu of the bottom-most edition in its first screen; then each front page again, the reading list, History and the search results for all editions; then, at 390×844 and again at 761×900, each front page, the reading list, History, the search results for all editions and the full coverage of the R1 edition. The screenshot shows that full coverage, back at 390×844.', 'No page is wider than the screen; the Source block, the Original link and the picture credit are within the first two screens of the edition page; each menu opens inside the window; every Commons picture carries its author and licence under it, the author\'s name never broken inside a word; every list leaves its headlines the width of the text column, and outlet names whole.', async () => {
      await route(phoneR, '#/front/world');
      const frontWidth = await phoneR.evaluate(() => document.documentElement.scrollWidth);
      await route(phoneR, '#/edition/' + cited.edition_id, cited.edition_id);
      const pos = await phoneR.evaluate(() => { scrollTo(0, 0); const y = q => { const n = document.querySelector(q); return n ? n.getBoundingClientRect().top : null; };
        return {width: document.documentElement.scrollWidth, source: y('[data-source]'), original: y('[data-action=source-original]'), credit: y('[data-pic-credit]')}; });
      const within = v => v !== null && v < 2 * PHONE.height;
      check('R2 at 390×844 no real-news page is wider than the screen, and the Source block, Original link and picture credit are within the first two screens',
        frontWidth <= PHONE.width && pos.width <= PHONE.width && within(pos.source) && within(pos.original) && within(pos.credit));
      const menus = [];
      for (const f of realFronts) menus.push(await bottomMenu(phoneR, '#/front/' + f.front_page_id));
      check('R2 the More actions menu of the bottom-most edition in the first screen opens wholly inside the 390×844 window on every real-news front page', menus.filter(x => x.button_bottom !== undefined).length > 0 && menus.every(x => x.button_bottom === undefined || x.inside));
      // Every Commons picture, on the front pages and in the lists (thumbnails), carries its author and licence under it,
      // inside the screen.
      const commonsCredit = new Map(REAL.editions.filter(e => e.source.image && e.source.image.kind !== 'photo')
        .map(e => ['/' + e.source.image.file, e.source.image.credit + ' / Commons, ' + e.source.image.licence]));
      let credited = 0; const uncredited = [];
      for (const hash of [...realFronts.map(f => '#/front/' + f.front_page_id), '#/saved', '#/history', '#/search/*']) {
        await route(phoneR, hash);
        const frames = await phoneR.evaluate(() => [...document.querySelectorAll('main .pic-frame')].filter(f => !f.classList.contains('pic-frame-hero')).map(f => {
          const c = f.querySelector('[data-pic-credit-compact]'), r = c && c.getBoundingClientRect(), name = c && c.querySelector('.pic-credit-name');
          // The text itself, not only its box, stays inside the screen; no word of the author's name spans two lines.
          const text = c && document.createRange(); if (text) text.selectNodeContents(c); const t = text && text.getBoundingClientRect();
          const split = name && name.firstChild ? [...name.textContent.matchAll(/\S+/g)].some(m => { const w = document.createRange(); w.setStart(name.firstChild, m.index); w.setEnd(name.firstChild, m.index + m[0].length);
            return new Set([...w.getClientRects()].map(x => Math.round(x.top))).size > 1; }) : false;
          return {src: f.querySelector('img')?.getAttribute('src'), credit: c ? c.textContent : null, inside: !c || (r.width > 0 && t.left >= 0 && t.right <= innerWidth), whole: !c || (!!name && !split)};
        }));
        for (const fr of frames) {
          const want = commonsCredit.get(fr.src) ?? null;
          if (want) credited++;
          if (fr.credit !== want || !fr.inside || !fr.whole) uncredited.push(hash + ' ' + fr.src + (fr.whole ? '' : ' (name broken)'));
        }
      }
      if (uncredited.length || !credited) console.error('R2 credit check:', credited, uncredited.slice(0, 5));
      check('R2 at 390×844 every Commons picture on the real-news front pages, reading list, History and search results carries its author and licence under it, inside the screen, with the author\'s name never broken inside a word, and no other picture does',
        credited > 0 && uncredited.length === 0);
      // A real-news row has Original ↗ besides Save and More actions; on a phone and in a full-coverage tile they sit
      // under its text, so no headline in a list is squeezed beside them and its picture (761 px: the narrowest window
      // with two full-coverage columns).
      const narrow = [];
      for (const size of [PHONE, {width: 761, height: 900}]) {
        await phoneR.setViewportSize(size);
        for (const hash of [...realFronts.map(f => '#/front/' + f.front_page_id), '#/saved', '#/history', '#/search/*', '#/story/' + cited.story_id]) {
          await route(phoneR, hash);
          const {widths, split} = await phoneR.evaluate(() => ({widths: [...document.querySelectorAll('main .record-title')].map(t => t.getBoundingClientRect().width).filter(w => w > 0),
            // an outlet's name broken inside a word (the shared Host style lets any span break anywhere)
            split: [...document.querySelectorAll('main .outlet-line > span:not(.tag)')].filter(s => s.firstChild && [...s.textContent.matchAll(/\S+/g)].some(m => {
              const r = document.createRange(); r.setStart(s.firstChild, m.index); r.setEnd(s.firstChild, m.index + m[0].length);
              return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1; })).map(s => s.textContent)}));
          if (!widths.length || Math.min(...widths) < 200) narrow.push(size.width + ' px ' + hash + ' ' + (widths.length ? Math.round(Math.min(...widths)) + ' px' : 'no rows'));
          if (split.length) narrow.push(size.width + ' px ' + hash + ' outlet name broken: ' + split[0]);
        }
      }
      await phoneR.setViewportSize(PHONE);
      check('R2 at 390×844 and 761×900 every headline in a real-news list (front pages, reading list, History, search results, full coverage) is at least 200 px wide beside its picture and actions, and no outlet name is broken inside a word',
        narrow.length === 0);
      return menuNote(menus) + '. Widths ' + frontWidth + ' and ' + pos.width + ' px; Source block at ' + Math.round(pos.source) + ' px, Original link at ' + Math.round(pos.original) + ' px, picture credit at ' + Math.round(pos.credit) + ' px; '
        + credited + ' Commons pictures credited under the picture' + (uncredited.length ? '; wrong: ' + uncredited.join(', ') : '') + (narrow.length ? '; narrow headlines: ' + narrow.join(', ') : '');
    });

    // R4. The archive: real editions from every month, January 2025 to December 2026 (reviewer request on PR #213).
    sequence('r4', 'Real news from January 2025 to December 2026 (1360×900)', null);
    const realSeed = require('../data/real-news/seed.json');
    const monthKey = iso => iso.slice(0, 7);
    const monthStart = key => key + '-01T00:00:00Z', nextMonth = key => { const [y, m] = key.split('-').map(Number); return (m === 12 ? y + 1 : y) + '-' + String(m === 12 ? 1 : m + 1).padStart(2, '0'); };
    // Both bounds of dayline.search are inclusive: a month ends one second before the next begins.
    const monthEnd = key => new Date(Date.parse(monthStart(nextMonth(key))) - 1000).toISOString().replace('.000Z', 'Z');
    const wantMonths = []; for (let y = 2025, m = 1; y < 2026 || m <= 12; m++) { if (m > 12) { y++; m = 1; } wantMonths.push(y + '-' + String(m).padStart(2, '0')); if (y === 2026 && m === 12) break; }
    await step(pageR, 'Ask Dayline (an Agent MCP client on the same run) how many editions were published in each month from January 2025 to December 2026.', 'Every month has editions, and each count equals the count in the seed the page loads (data/real-news/seed.json).', async () => {
      const got = {};
      for (const key of wantMonths) got[key] = (await rn.agent.call('dayline.search', {query: '', limit: 1, published_after: monthStart(key), published_before: monthEnd(key)})).total;
      const fromSeed = {}; for (const e of realSeed.editions) fromSeed[monthKey(e.published_at)] = (fromSeed[monthKey(e.published_at)] || 0) + 1;
      check('R4 every month from 2025-01 to 2026-12 has real editions, and MCP counts equal the seed\'s', wantMonths.length === 24 && wantMonths.every(k => got[k] >= 3 && got[k] === (fromSeed[k] || 0)));
      return wantMonths.map(k => k + ': ' + got[k]).join(', ') + ' (' + Object.values(got).reduce((a, b) => a + b, 0) + ' editions)';
    }, {shot: false});
    for (const [label, key, pick] of [['January 2025', '2025-01', (a, b) => a.published_at < b.published_at], ['December 2026', '2026-12', (a, b) => a.published_at > b.published_at]]) {
      await step(pageR, 'In the running App, open a ' + label + ' item: its section\'s front page, the card, then its page.', 'The edition shows its day in ' + label + ', its publisher and Source block with the original link (the Wikipedia day page or the agency\'s release), its licence and credit, as MCP returns it.', async () => {
        const month = (await rn.agent.call('dayline.search', {query: '', limit: 50, published_after: monthStart(key), published_before: monthEnd(key)})).editions;
        const e = [...month].sort((a, b) => pick(a, b) ? -1 : 1)[0], mcp = (await rn.agent.call('dayline.edition.get', {edition_id: e.edition_id})).edition;
        await route(pageR, '#/front/' + mcp.section);
        const card = pageR.locator('#records [data-record-id="' + e.edition_id + '"]');
        await card.scrollIntoViewIfNeeded();
        await card.click(); await pageR.waitForSelector('[data-view=edition] .detail h2');
        const shown = await pageR.evaluate(() => ({headline: document.querySelector('.detail h2').textContent, byline: document.querySelector('.byline')?.textContent, original: document.querySelector('[data-action=source-original]')?.getAttribute('href'),
          licence: document.querySelector('[data-licence]')?.textContent ?? [...document.querySelectorAll('.source-block p')].find(p => p.textContent.startsWith('Licence: '))?.textContent.slice(9), published: [...document.querySelectorAll('.source-dates dt')].find(d => d.textContent === 'Published')?.nextElementSibling.textContent}));
        const day = mcp.source.date_precision === 'day' ? utcDate(mcp.published_at) : shownTime(mcp.published_at);
        check('R4 the ' + label + ' item opens from its front page with its headline, original link, licence and publication day as MCP returns them',
          shown.headline === mcp.headline && shown.original === mcp.source.url && shown.licence.replace(/\s*↗$/, '') === mcp.source.licence && shown.published === day && mcp.published_at.startsWith(key));
        // No source text in the report (it would carry a CC BY-SA text): the edition's id, its dates and its links only.
        return label + ': edition ' + e.edition_id + ' (' + shown.headline.length + '-character headline as MCP returns it), published ' + shown.published + ', original ' + shown.original + ', licence ' + shown.licence;
      });
    }

    // R5. A click-through on the real-news run (review of PR #213): an edition from the side column, its page, Save, a
    // reload and the reading list; then the story two outlets reported (dev/real-news-sources.json, story_links), its full
    // coverage, an edition of the other outlet, Save, a reload and the reading list. At 1360×900, then at 390×844, where the
    // side column sits under the stories. Observations name editions by ID: a headline may be CC BY-SA text (SA-5).
    const LINKS = require('../dev/real-news-sources.json').story_links, LINK = LINKS[0];
    sequence('r5', 'Real news: side column, edition, Save, reload, Reading list; Full coverage across two outlets (1360×900 and 390×844)', {product: 'Google News', page: 'Home with its side column, an article, Full Coverage, Saved stories', url: 'https://news.google.com/'});
    const savedNow = async () => (await rn.agent.call('dayline.saved.list')).entries.map(x => x.edition.edition_id);
    // R1's control sweep clicks every Save on the landing front, side column included, and the desktop pass saves what the
    // phone pass then opens: an edition already on the reading list is first taken off it by a separate Agent MCP session,
    // so each pass saves it from the page.
    const unsave = async (id, tag) => { if (!(await savedNow()).includes(id)) return '';
      const v = (await rn.agent.call('dayline.saved.list')).version, r = await rn.agent.call('dayline.saved.remove', {edition_id: id, expected_version: v, request_id: 'r5-' + tag});
      check('R5 setup: an Agent MCP session takes an edition saved earlier off the reading list', r.status === 'committed');
      return ' (saved earlier in this run; an Agent MCP session took it off the reading list first)'; };
    for (const [viewport, size] of [[DESKTOP, '1360×900'], [PHONE, '390×844']]) {
      const pg = await open(rn, viewport);
      async function saveReloadList(id, label) {
        await write(pg, '[data-action=save]', 'Saved to your reading list.');
        await reload(pg); await selected(pg, id);
        const after = await pg.evaluate(() => ({unsave: Boolean(document.querySelector('[data-action=unsave]')), state: document.querySelector('[data-state=reader]')?.textContent || ''}));
        await tab(pg, 'Reading list');
        const shown = await pg.locator('#records [data-record-id="' + id + '"]').count(), saved = await savedNow();
        check('R5 at ' + size + ', ' + label + ' saved on its page stays saved after a reload and is on the Reading list once, as in MCP saved.list',
          after.unsave && / saved /.test(after.state) && shown === 1 && saved.filter(x => x === id).length === 1 && saved[0] === id);
        return 'saved ' + id + '; after the reload its page offers "Remove from reading list"; the Reading list shows it ' + shown + ' time, first of ' + saved.length + ' in MCP saved.list';
      }
      let sideId = null;
      await step(pg, 'At ' + size + ', open the landing front (' + realFronts[0].title + ') and click the first edition in its side column.', 'Its page opens with its outlet, kind of material, Source block and picture credit, as MCP returns it.', async () => {
        await route(pg, '#/front/' + realFronts[0].front_page_id);
        sideId = await pg.evaluate(() => document.querySelector('.side-card [data-record-id]')?.dataset.recordId || null);
        const setup = await unsave(sideId, 'side-' + viewport.width);
        await pg.locator('.side-card [data-record-id="' + sideId + '"]').scrollIntoViewIfNeeded();
        await click(pg, '.side-card [data-record-id="' + sideId + '"]'); await selected(pg, sideId);
        const shown = await pg.evaluate(() => ({material: document.querySelector('[data-material-note] [data-material]')?.dataset.material || null, source: Boolean(document.querySelector('[data-source]')), credit: Boolean(document.querySelector('[data-pic-credit]'))}));
        const e = (await rn.agent.call('dayline.edition.get', {edition_id: sideId})).edition;
        check('R5 at ' + size + ', an edition opened from the side column shows its kind of material, Source block and picture credit, as MCP returns it', Boolean(sideId) && shown.material === e.source.material && shown.source && shown.credit);
        return 'side-column edition ' + sideId + ' (' + e.outlet_name + ', ' + e.source.material + ')' + setup;
      });
      await step(pg, 'Click "Save to reading list", reload the page, then open the Reading list.', 'The page says it is saved, also after the reload; the Reading list shows it once, as MCP saved.list does.', () => saveReloadList(sideId, 'a side-column edition'));
      let tileId = null;
      await step(pg, 'Back on the landing front, click "Full coverage" on the story of the ' + LINK.title + ', which two outlets reported.', 'Full coverage lists every edition of the story, from at least two outlets, as MCP story.get returns them.', async () => {
        await route(pg, '#/front/' + realFronts[0].front_page_id);
        const chip = '.story-card[data-story-id="' + LINK.story_id + '"] [data-action=story-coverage]';
        await pg.locator(chip).scrollIntoViewIfNeeded(); await click(pg, chip);
        const tiles = await pg.evaluate(() => [...document.querySelectorAll('.coverage-grid [data-record-id]')].map(a => ({id: a.dataset.recordId, outlet: a.querySelector('.outlet-line > span:not(.tag):not(.outlet-mark)')?.textContent || null, material: a.querySelector('[data-material]')?.dataset.material || null})));
        const story = await rn.agent.call('dayline.story.get', {story_id: LINK.story_id}), count = await pg.locator('.collection-count').textContent();
        const outletsShown = [...new Set(tiles.map(t => t.outlet))];
        tileId = (tiles.find(t => t.material === 'encyclopedia_summary') || {}).id || null;
        check('R5 at ' + size + ', Full coverage of a story two outlets reported lists its editions from at least two outlets, each with its kind of material, as MCP story.get returns them',
          outletsShown.length >= 2 && JSON.stringify(tiles.map(t => t.id)) === JSON.stringify(story.editions.map(e => e.edition_id)) && tiles.every(t => t.material) && / from 2 outlets/.test(count) && Boolean(tileId));
        return tiles.length + ' editions from ' + outletsShown.join(' and ') + ' (' + tiles.map(t => t.id + ': ' + t.material).join(', ') + ')';
      });
      await step(pg, 'Open that coverage\'s first Wikipedia edition, click "Save to reading list", reload, then open the Reading list.', 'Its page names it a summary of the reports it cites and links them; after the reload it is still saved, and the Reading list shows it once, as MCP saved.list does.', async () => {
        const setup = await unsave(tileId, 'tile-' + viewport.width);
        await click(pg, '.coverage-grid [data-record-id="' + tileId + '"]'); await selected(pg, tileId);
        const e = (await rn.agent.call('dayline.edition.get', {edition_id: tileId})).edition;
        const cited = await pg.evaluate(() => [...document.querySelectorAll('[data-material-note] [data-cited-note]')].map(a => a.getAttribute('href')));
        check('R5 at ' + size + ', a Wikipedia edition\'s page names it a summary and links each report it cites, as MCP returns them', JSON.stringify(cited) === JSON.stringify(e.source.cited.map(c => c.url)));
        return cited.length + ' cited reports linked' + setup + '; ' + await saveReloadList(tileId, 'an edition opened from Full coverage');
      });
      // Every story group across outlets (dev/real-news-sources.json, story_links) shows its whole Full coverage, from at
      // least two outlets, each tile with its outlet, kind of material and picture credit, as MCP story.get returns it.
      await step(pg, 'At ' + size + ', open the Full coverage of every story group that spans outlets (' + LINKS.map(l => l.title).join('; ') + ').', 'Each lists all of its editions, from at least two outlets, each with its kind of material and its picture\'s credit, as MCP story.get returns them.', async () => {
        const seen = [];
        for (const l of LINKS) {
          await route(pg, '#/story/' + l.story_id);
          const shown = await pg.evaluate(() => ({title: document.querySelector('#page-title').textContent, width: document.documentElement.scrollWidth,
            tiles: [...document.querySelectorAll('.coverage-grid .item')].map(it => { const a = it.querySelector('[data-record-id]');
              return {id: a.dataset.recordId, outlet: a.querySelector('.outlet-line > span:not(.tag):not(.outlet-mark)')?.textContent || null, material: a.querySelector('[data-material]')?.dataset.material || null,
                credit: it.querySelector('[data-pic-credit-compact]')?.textContent || null}; })}));
          const story = await rn.agent.call('dayline.story.get', {story_id: l.story_id});
          const want = story.editions.map(e => ({id: e.edition_id, outlet: e.outlet_name, material: e.source.material, credit: e.source.image ? e.source.image.credit + ' / Commons, ' + e.source.image.licence : null}));
          seen.push({l, shown, ok: shown.title === l.title && shown.width <= viewport.width && JSON.stringify(shown.tiles) === JSON.stringify(want) && new Set(shown.tiles.map(t => t.outlet)).size >= 2});
        }
        check('R5 at ' + size + ', the Full coverage of every story group across outlets lists its editions from at least two outlets, each with its kind of material and picture credit, as MCP story.get returns them, no wider than the window',
          seen.length === LINKS.length && seen.length >= 3 && seen.every(x => x.ok));
        return seen.map(x => x.l.story_id + ': ' + x.shown.tiles.length + ' editions from ' + [...new Set(x.shown.tiles.map(t => t.outlet))].join(' and ') + (x.ok ? '' : ' (DIFFERS)')).join('; ');
      });
      await leave(pg, () => pg.context().close());
    }

    if (!REAL_ONLY) {
    sequence('r3', 'Every picture of the evaluation run says it is a stock photograph', null);
    const EVAL_PICTURES = ['#/front/sports', '#/story/gulls-owls', '#/edition/gulls-recap-1', '#/saved'];
    for (const [pg, size] of [[page, '1360×900'], [phone, '390×844']]) {
      await step(pg, 'At ' + size + ', open the Sports front page, a story group, an edition and the reading list of the evaluation run, then Outlets.', 'Every picture carries a visible "Stock photo" label; the footer links only to Picture credits; Outlets says the outlets, people and events are fictional.', async () => {
        let pictures = 0; const unlabelled = [];
        for (const hash of EVAL_PICTURES) {
          await route(pg, hash);
          const found = await pg.evaluate(() => [...document.querySelectorAll('img.pic')].map(img => { const l = img.parentElement.querySelector('.pic-label');
            return {src: img.getAttribute('src'), label: l && l.getClientRects().length ? l.textContent : null}; }));
          pictures += found.length; for (const x of found) if (x.label !== 'Stock photo') unlabelled.push(hash + ' ' + x.src);
        }
        await route(pg, '#/outlets');
        const note = await pg.evaluate(() => ({fiction: document.querySelector('[data-note=fictional]')?.textContent || null, footer: [...document.querySelectorAll('footer.dl-footer a')].map(a => a.textContent)}));
        check('R3 at ' + size + ', every picture of the evaluation run carries a visible "Stock photo" label, the footer links only to Picture credits (no real-news sources line), and Outlets says the run is fictional',
          pictures > 0 && unlabelled.length === 0 && JSON.stringify(note.footer) === '["Picture credits"]' && note.fiction === 'The outlets, people and events in this run are fictional.');
        return pictures + ' pictures, each labelled "Stock photo"; Outlets: "' + note.fiction + '"';
      }, {shot: size === '390×844'});
    }

    }

    // The Picture credits link is visible and works at every width, in both runs: at 390×844 and 800×900 the footer's link,
    // scrolled into view, lies inside the window and opens the Picture credits page with its rows (on a phone the tab of
    // the same name is at the far end of the tabs that scroll sideways).
    sequence('r6', 'The Picture credits link at every width, in both runs (390×844 and 800×900)', null);
    const creditLinks = [];
    for (const [h, run] of REAL_ONLY ? [[rn, 'real-news']] : [[a, 'evaluation'], [rn, 'real-news']]) {
      const pg = await open(h, PHONE);
      await step(pg, 'In the ' + run + ' run, at 800×900 and then at 390×844, open the first front page, scroll to the line at its foot and click "Picture credits"; then, at 390×844, show that line again.', 'The link is in the window and opens the Picture credits page with its rows, at both widths; the screenshot shows the line at the foot of the front page at 390×844.', async () => {
        const seen = [];
        for (const size of [{width: 800, height: 900}, PHONE]) {
          await pg.setViewportSize(size);
          await route(pg, '#/front');
          const at = await pg.evaluate(() => { const l = document.querySelector('footer.dl-footer [data-action=picture-credits]'); if (!l) return null; l.scrollIntoView({block: 'center'});
            const r = l.getBoundingClientRect(), st = getComputedStyle(l); return {left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: innerWidth, h: innerHeight, shown: st.visibility !== 'hidden' && st.display !== 'none' && r.width > 0}; });
          if (at) await click(pg, 'footer.dl-footer [data-action=picture-credits]');
          const page = await pg.evaluate(() => ({hash: location.hash, title: document.querySelector('#page-title')?.textContent, rows: document.querySelectorAll('[data-credit-file]').length}));
          seen.push({run, width: size.width, ok: Boolean(at) && at.shown && at.left >= 0 && at.right <= at.w && at.top >= 0 && at.bottom <= at.h && page.hash === '#/credits' && page.title === 'Picture credits' && page.rows > 0, rows: page.rows});
        }
        // Back to the front page at 390×844, its foot in view, for the screenshot.
        await route(pg, '#/front');
        await pg.evaluate(() => document.querySelector('footer.dl-footer').scrollIntoView({block: 'end'}));
        creditLinks.push(...seen);
        if (run === 'real-news') check('R6 at 390×844 and 800×900, in ' + (REAL_ONLY ? 'the real-news run' : 'the evaluation and the real-news runs') + ', the footer\'s Picture credits link lies inside the window and opens the Picture credits page with its rows', creditLinks.length === (REAL_ONLY ? 2 : 4) && creditLinks.every(x => x.ok));
        return seen.map(x => x.run + ' at ' + x.width + ' px: ' + (x.ok ? 'link inside the window, ' + x.rows + ' credit rows' : 'NOT OK')).join('; ');
      });
      await leave(pg, () => pg.context().close());
    }

    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone: no UTC, no Z-suffixed or raw ISO time, PST or PDT on every time', scanned.states >= (REAL_ONLY ? 20 : 30) && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows a Dayline ID (' + scanned.ids_watched + ' IDs watched) in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
    check('No page state shows "null", "undefined", "NaN" or "[object Object]" where a value belongs, in text, labels, placeholders, tooltips, alt text, options, inputs, or link and picture addresses', hits(['empty-value']).length === 0);
    // Unprovoked 400s. Under load the Host answers 400 with Core's lock reply or its own timeout. Such a failure is
    // expected only if the page made the same call again and that call was answered 200; each kind is listed with its
    // count. Every other failed request, and its console line, stays unexpected and fails the run.
    const KINDS = [['lock', /App is locked; retry later/, 'Core\'s reply "App is locked; retry later"'], ['timeout', /MCP request timed out/, 'the Host\'s reply "MCP request timed out"']];
    const recovered = {};
    for (const x of report.network) {
      if (x.expected || x.cancelled_by || x.status !== 400 || !x.call) continue;
      const kind = KINDS.find(([, re]) => re.test(x.body || ''));
      if (!kind || !answered.some(y => y.run === x.run && y.call === x.call && y.at > x.at && y.status === 200)) continue;
      x.expected = true; x.recovered = kind[0] + ': the same call was made again and answered 200';
      const key = kind[0] + '|' + (x.tool || x.path);
      recovered[key] = (recovered[key] || 0) + 1;
    }
    for (const run of new Set(report.network.filter(x => x.recovered && !x.cancelled_by).map(x => x.run))) {
      let left = report.network.filter(x => x.recovered && !x.cancelled_by && x.run === run).length;
      for (const c of report.console) if (left > 0 && !c.expected && c.run === run && c.path === '/api/call' && /status of 400/.test(c.text)) { c.expected = true; c.recovered = true; left--; }
    }
    for (const [key, count] of Object.entries(recovered)) {
      const [kind, tool] = key.split('|'), [, , reply] = KINDS.find(k => k[0] === kind);
      report.expected_failures.push({sequence: 'any', provoked: 'Not provoked: under load the Host answered ' + tool + ' with HTTP 400', failure: reply + ' on /api/call', count,
        message_shown: 'None: the page made the same call again', recovery: 'The repeated call was answered 200 and the page rendered'});
    }
    // Requests the browser cancelled because the test itself reloaded or closed the tab: one row, with their count.
    const cancelled = report.network.filter(x => x.cancelled_by);
    if (cancelled.length) report.expected_failures.push({sequence: 'any', provoked: 'The test reloads or closes a tab while the old page still has requests in flight',
      failure: 'net::ERR_ABORTED: the browser cancels the old page\'s requests', count: cancelled.length, message_shown: 'None: the old page is gone',
      recovery: 'The reloaded page rendered with 0 broken pictures; a closed tab needs none'});
    check('Every request the browser cancelled belonged to the page the test was leaving, and the page recovered', cancelled.every(x => x.recovered));
    for (const x of report.network) delete x.call; // the report keeps the tool name, not the request body
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    const failures = report.network.filter(x => !x.cancelled_by);
    if (!REAL_ONLY) {
    // S2 and S4 fail only as the test makes them fail: S2's failed requests are exactly the ones its route handlers
    // aborted or answered (each with the provoked reply, and one console line each), and S4's only one is its 403.
    const PROVOKED_REPLY = /^\{"error":"(MCP request timed out: tools\/call|App is locked; retry later\. No write was committed\.)"\}$/;
    // (An unprovoked lock or timeout reply that the page recovered from is classified above and left out of the count.)
    const s2 = failures.filter(x => x.sequence === 's2' && !x.recovered), s4 = failures.filter(x => x.sequence === 's4' && !x.recovered);
    const s2Recovered = failures.filter(x => x.sequence === 's2' && x.recovered).length;
    check('S2\'s failed requests are exactly the ones it provoked: one dropped connection, and timeout or lock replies',
      s2.length === provokedS2 && s2.filter(x => x.failure).length === 1 && s2.filter(x => x.failure).every(x => x.failure === 'net::ERR_CONNECTION_RESET')
      && s2.filter(x => x.status).every(x => x.status === 400 && PROVOKED_REPLY.test(x.body || ''))
      && report.console.filter(x => x.sequence === 's2' && x.expected).length === provokedS2 + s2Recovered);
    check('S4\'s only failed request is its refused write (HTTP 403 "Business operation not permitted")',
      s4.length === 1 && s4[0].status === 403 && /Business operation not permitted/.test(s4[0].body || '') && report.console.filter(x => x.sequence === 's4' && x.expected).length === 1);
    }
    // The counts stay out of the check names, so the names are the same on every run.
    report.failed_requests = {recorded: failures.length, provoked_by_s2: provokedS2, repeated_successfully: failures.filter(x => x.recovered).length, cancelled: cancelled.length};
    check('No failed request and no HTTP error response, other than the failures S2, S4 and S8 provoke and lock or timeout answers the page made again successfully', failures.every(x => x.expected && (x.recovered || ['s2', 's4', 's8'].includes(x.sequence))));
    // The network boundary: the page made no request outside the loopback Host; the only outside addresses opened were
    // the original items, licences, sources and picture credits the test clicked, top-level and answered locally by a stub.
    const CREDITS = Object.values(JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures).flatMap(c => [c.source_url, c.license_url]);
    const OUTSIDE = new Set([...CREDITS, ...REAL.editions.flatMap(e => [e.source.url, ...e.source.cited.map(c => c.url), e.source.licence_url, e.source.image?.licence_url, e.source.image?.source_url]),
      ...REAL.outlets.flatMap(o => [o.source.homepage_url, o.source.feed_url, o.source.licence_url])].filter(Boolean).map(u => new URL(u).href));
    // Share-alike (SA-5): the report names real editions by ID; no 40-character stretch of a CC BY-SA record is in it.
    const leaked = require('../dev/check-share-alike.cjs').inText(JSON.stringify(report), REAL);
    check('The report holds no CC BY-SA source text: no 40-character stretch of a Wikipedia-derived record', leaked === null);
    check('The page made no request outside the loopback Host: the only outside addresses opened were links the test clicked, each a top-level page answered locally',
      report.external_requests.every(x => x.navigation && x.resource_type === 'document' && OUTSIDE.has(new URL(x.url).href)));
    if (!REAL_ONLY) {
    check('Every required workflow has an ordered core interaction: action, visible result, the result after a reload, and the matching MCP readback', report.core_interactions.length === 4 && report.core_interactions.every(x => x.action && x.visible_result && x.after_reload && x.mcp_readback));
    check('Every provoked failure is recorded with the message shown and the recovery, and the only failed requests and console errors are theirs',
      report.expected_failures.filter(x => x.sequence !== 'any').length === 7 && report.expected_failures.every(x => x.message_shown && x.recovery)
      && failures.every(x => x.recovered || report.expected_failures.some(f => f.sequence === x.sequence)) && report.console.filter(x => x.expected && !x.recovered).every(x => ['browser-dayline-a', 'browser-dayline-read-only', 'browser-dayline-real'].includes(x.run)));
    }
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
  } finally {
    report.finished_at = new Date().toISOString();
    for (const c of clients) await c.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + (REAL_ONLY ? ' (partial, real-news sequences only)' : '') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();
