#!/usr/bin/env node
'use strict';
// Browser acceptance for Ridgelog's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on the same
// run. Agency updates and time passing (an alert, a lottery draw, a hold running out) are applied through a
// separate Infra MCP client, the independent update path; the page itself never calls Infra. Writes an ordered,
// annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root,
// then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/ridgelog/tests/browser.cjs [--out DIR] [--channel chrome]
// --channel chrome runs installed Google Chrome (which reviewers use, and which asks for an icon) instead of
// Playwright's Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startRidgelog} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/ridgelog-web'));
const channelIndex = process.argv.indexOf('--channel'), CHANNEL = channelIndex > 0 ? process.argv[channelIndex + 1] : null;
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
const EVENTS = (x => x.events || x)(JSON.parse(fs.readFileSync(path.join(pkg, 'examples/events.json'), 'utf8')));
const SCENARIO = JSON.parse(fs.readFileSync(path.join(pkg, 'examples/scenario.json'), 'utf8'));
const event = id => EVENTS.find(e => e.event_id === id);
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const LOOP = 'trail-larkspur-lakes-loop', OVERNIGHT = 'pt-larkspur-overnight', HOLLIS = 'permit-hollis-0717', ROSA = 'rpt-larkspur-rosa-0714';
const SOUTH = ['seg-larkspur-approach', 'seg-cutoff-north', 'seg-cutoff-south', 'seg-lakes-climb', 'seg-lakes-climb', 'seg-cutoff-south', 'seg-cutoff-north', 'seg-larkspur-approach'];
const ARJUN_SEES = 'permit-e1428d5b60fd', ASHBY_AWARD = 'app-96b58dedb9c1';
const REF = {
  trail: {product: 'AllTrails', page: 'Trail page: breadcrumb, name, alerts link, rating, difficulty, agency, tabs; stats; Alerts dialog',
    captures: ['alltrails-w1-01-trail.jpg', 'alltrails-w1-02-stats.jpg', 'alltrails-w2-01-alerts.jpg'], url: 'https://www.alltrails.com/trail/us/california/mount-whitney-via-mount-whitney-trail'},
  alerts: {product: 'NPS', page: 'Current Conditions: alerts grouped by type, date posted, summary', captures: ['nps-w2-01-alerts.jpg', 'nps-w2-02-alerts-info.jpg'],
    url: 'https://www.nps.gov/yose/planyourvisit/conditions.htm'},
  reviews: {product: 'AllTrails', page: 'Reviews (rating summary, a review with its date and Conditions tags) and Conditions',
    captures: ['alltrails-w2-03-review.jpg', 'alltrails-w2-02-conditions.jpg'], url: 'https://www.alltrails.com/trail/us/california/mount-whitney-via-mount-whitney-trail'},
  lists: {product: 'AllTrails', page: 'Help: save a trail to a list (save icon, list chooser, filled icon)', captures: ['alltrails-w3-01-lists-help.jpg', 'alltrails-w3-02-lists-steps.jpg'],
    url: 'https://support.alltrails.com/hc/en-us/articles/360018931172-How-to-add-items-to-your-favorites-or-a-custom-list'},
  plans: {product: null, page: 'No captured reference; Ridgelog\'s planner (date, times, party, route in walking order, alert warnings)', captures: [], url: null},
  permit: {product: 'Recreation.gov', page: 'Permit page with the Available Permits panel, availability calendar and Fees & Cancellations',
    captures: ['recgov-w4-01-permit.jpg', 'recgov-w4-02-availability.jpg', 'recgov-w4-03-fees.jpg'], url: 'https://www.recreation.gov/permits/233261'},
  change: {product: 'Recreation.gov', page: 'Cancellation & Change Policies', captures: ['recgov-w4-04-cancel-change.jpg'], url: 'https://www.recreation.gov/permits/233261'},
  alternate: {product: null, page: 'No captured reference; Ridgelog\'s permit page for another account\'s permit', captures: [], url: null},
  lottery: {product: 'Recreation.gov', page: 'Important Dates and Lottery Information', captures: ['recgov-w4-05-lottery-dates.jpg', 'recgov-w4-06-lottery-terms.jpg'],
    url: 'https://www.recreation.gov/permits/445860'}
};
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// Ridgelog's account read carries no time zone; the evaluation dataset declares the account's (each area also
// carries it), and the page shows every time there, formatted as below. The browser runs in another zone.
const ACCOUNT_ZONE = data('dataset.json').sources.map(x => x.generation?.parameters?.time_zone).find(Boolean);
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const shownTime = iso => { const p = Object.fromEntries(zoned.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName; };
const ZONE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) (PST|PDT)$/;
// Ridgelog's IDs all start with their record kind (trail-, seg-, al-, permit-, app-, person- and so on, as in the
// seed and the IDs Ridgelog creates); none may appear in the page's text, labels, placeholders or inputs.
const ID_PATTERN = /(?<![A-Za-z0-9-])((?:ridgelog|person|area|jct|seg|trail|th|ws|zone|pt|slot|rule|lot|mem|al|rpt|list|plan|permit|app|draw|notice)-[a-z0-9]+(?:-[a-z0-9]+)*)(?![A-Za-z0-9-])/;

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch({headless: true, ...(CHANNEL ? {channel: CHANNEL} : {})});
  const report = {
    schema: 'ridgelog.browser-acceptance.v1', app_id: 'ridgelog', package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: (CHANNEL === 'chrome' ? 'Google Chrome ' : CHANNEL ? CHANNEL + ' ' : 'Chromium ') + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    accounts: {maya: data('seed.json').account_id, arjun: data('arjun/seed.json').account_id}, started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], calls_per_page: [], account_time_zone: ACCOUNT_ZONE, visible_scan: {states: 0, times_seen: 0, hits: []}, passed: false
  };
  const hosts = [], clients = [], pages = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and text input
  // values must hold no UTC or Z-suffixed or raw ISO time and no Ridgelog ID; every shown <time> that carries a
  // clock time must be in the account zone's format, and no clock time on the page may lack PST or PDT.
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      const texts = [document.body.innerText];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(n.getAttribute(a));
      for (const n of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea')) texts.push(n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent);
      const page = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) if (n.parentElement && shown(n.parentElement)) page.push(n.data);
      for (const n of document.querySelectorAll('option')) page.push(n.textContent);
      // Controls, headings and pictures that are shown with no text to name them.
      const unnamed = [...document.querySelectorAll('button, a[href], label, th, summary, h1, h2, h3, h4, option, img')].filter(n => (n.tagName === 'OPTION' || shown(n))
        && !(n.tagName === 'IMG' ? (n.getAttribute('alt') || '').trim() : (n.textContent.trim() || n.getAttribute('aria-label') || n.getAttribute('title') || '').trim()))
        .map(n => n.tagName.toLowerCase() + (n.className ? '.' + String(n.className).split(' ')[0] : '') + (n.dataset.action ? '[' + n.dataset.action + ']' : ''));
      // Lines built with separators, each read whole from the element that holds it (one with its own text, or with
      // separator elements): a flex row such as .meta-line puts each item on its own line in innerText.
      const lines = [];
      for (const n of document.querySelectorAll('#app *:not(script):not(style):not(.dot)')) {
        if (!shown(n) || !([...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) || n.querySelector(':scope > .dot'))) continue;
        const line = n.textContent.replace(/\s+/g, ' ').trim();
        if (line && line !== '·') lines.push(line);
      }
      return {texts, page, unnamed, lines: [...new Set(lines)], times: [...document.querySelectorAll('time')].filter(shown).map(t => t.textContent.trim()).filter(t => /\d:\d\d/.test(t))};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
    // A time may also open a range that ends in the zone: "11:00 AM–12:00 PM PDT".
    for (const t of seen.page) for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)(?!–\d{1,2}:\d{2} (?:AM|PM) (?:PST|PDT)\b)/g)) hit('time-without-zone', m[0] + ' in "' + t.trim().slice(0, 80) + '"');
    for (const t of seen.times) if (!ZONE_TIME.test(t)) hit('time-format', t);
    // An empty value shown where a value belongs (lesson 11), and a control or heading with nothing to name it.
    for (const t of seen.texts) for (const m of t.matchAll(/\b(?:null|undefined|NaN)\b|\[object Object\]/g)) hit('empty-value', m[0] + ' in "' + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '"');
    for (const u of seen.unnamed) hit('empty-label', u);
    // An empty slot in a line built with separators: "· ·", a line that starts or ends with "·", ": ,", ", ," or "()";
    // in the page's lines and in labels, placeholders, tooltips, alt texts, options and inputs.
    for (const line of [...seen.lines, ...seen.texts.slice(1).map(x => x.trim())]) for (const m of line.matchAll(/·\s*·|^·|·$|:\s*,|,\s*,|\(\s*\)/g)) hit('empty-slot', m[0] + ' in "' + line.slice(0, 120) + '"');
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length;
  }
  // full: the whole page, for a step whose claim runs below the window (the trail page's drawn band comes first).
  // clip: the element that holds the claim (a CSS selector, or a function giving one after the step; every match counts). The page scrolls just enough to show it
  // whole between the sticky header and the floating status line, and the picture is cut from the top of the window to
  // the claim's lower edge, so the status line, which floats over the page's lower left, is not in it. If the claim
  // reaches that far, an idle status ("Up to date.") is left to fade first. The step checks that the claim lies inside
  // the picture and that no status line is in it.
  async function step(page, action, expected, observe, {shot = true, full = false, clip = null} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    await scan(page, seq.id + '-' + n);
    let region = null;
    if (shot && clip) region = await clipTo(page, typeof clip === 'function' ? clip() : clip, file);
    else if (shot && full) await page.evaluate(() => window.scrollTo(0, 0)); // the sticky header belongs at the top of a whole-page picture
    if (shot) await page.screenshot({path: path.join(out, file), ...(region ? {clip: region} : {fullPage: full})});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  async function clipTo(page, selector, file) {
    const r = await page.evaluate(sel => {
      const box = () => {
        const b = [...document.querySelectorAll(sel)].filter(n => n.getClientRects().length).map(n => n.getBoundingClientRect());
        return b.length ? {top: Math.min(...b.map(x => x.top)), bottom: Math.max(...b.map(x => x.bottom)), left: Math.min(...b.map(x => x.left)), right: Math.max(...b.map(x => x.right))} : null;
      };
      const head = document.querySelector('.rl-header').getBoundingClientRect().bottom, limit = innerHeight - 72; // the status line's band
      for (let i = 0; i < 6; i++) {
        const b = box(); if (!b) return null;
        const d = b.top < head + 8 ? b.top - head - 8 : b.bottom > limit ? Math.min(b.bottom - limit, b.top - head - 8) : 0;
        const y = scrollY;
        if (Math.abs(d) < 1) break;
        window.scrollTo({top: y + d, behavior: 'instant'});
        if (Math.abs(scrollY - y) < 1) break; // a sticky element, or the page's end
      }
      return {...box(), head, width: innerWidth, height: innerHeight};
    }, selector);
    if (!r) { check('Screenshot ' + file + ' finds its claim (' + selector + ')', false); return null; }
    const region = {x: 0, y: 0, width: r.width, height: Math.min(r.height, Math.ceil(r.bottom) + 16)};
    const statusIn = () => page.evaluate(h => { const s = document.querySelector('#status'), b = s.getBoundingClientRect();
      return !!s.textContent.trim() && getComputedStyle(s).opacity !== '0' && b.top < h ? {idle: s.hasAttribute('data-idle')} : null; }, region.height);
    const seen = await statusIn();
    if (seen?.idle) await page.waitForFunction(() => getComputedStyle(document.querySelector('#status')).opacity === '0', null, {timeout: 8000}).catch(() => {});
    check('Screenshot ' + file + ' holds the whole claim (' + selector + ') below the header, with no status line in the picture',
      r.top >= r.head - 1 && r.left >= 0 && r.right <= r.width && r.bottom <= region.height && !(await statusIn()));
    return region;
  }
  async function host(run, opts = {}) {
    const h = await startRidgelog({run, ...opts});
    hosts.push(h);
    const agent = new Client('ridgelog', 'agent', run, h.stateDir, 'ridgelog-browser-independent-agent', {registry: h.registry});
    const infra = new Client('ridgelog', 'infra', run, h.stateDir, 'ridgelog-browser-infra', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    report.runs[run] = {account: opts.account || 'maya', profile: opts.profile || 'sandbox', clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    const version = async () => (await agent.call('ridgelog.account.get')).version;
    let n = 0;
    return {...h, agent, infra, version,
      apply: async e => infra.call('env.apply_event', {expected_version: await version(), event: e}),
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++n)}),
      write: async (name, args) => agent.call(name, {...args, expected_version: await version(), request_id: run + '-agent-' + (++n)})};
  }
  async function open(h, viewport = DESKTOP) {
    const context = await browser.newContext({viewport, timezoneId: TIMEZONE});
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.expected = [];
    // Every Agent call the page sends, in order, so a check can count what one navigation costs.
    page.calls = [];
    page.on('request', r => { if (r.url().endsWith('/api/call') && r.method() === 'POST') { const b = r.postDataJSON(); page.calls.push({name: b.name, args: b.arguments}); } });
    pages.push(page);
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({run: h.run, type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => report.console.push({run: h.run, type: 'pageerror', text: e.message, expected: false}));
    await page.goto(h.accessUrl);
    await after(page, 0);
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up
  // and the page is no longer busy. A refused write does not re-render: the status line carries Ridgelog's code.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  const statusIs = (page, t) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), t).then(() => settled(page));
  const refused = async (page, code) => { await page.waitForSelector('#status[data-code="' + code + '"]'); await settled(page); };
  async function route(page, hash) { await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash)); }
  const click = (page, selector) => act(page, () => page.click(selector));
  const nav = (page, name) => click(page, '.rl-nav a:has-text("' + name + '")');
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  // The page re-reads Ridgelog every 3 s (one ridgelog.notices.list with limit 1) and redraws when the run changed. A
  // step that shows a stale write being refused holds those re-reads back, as if the write raced the other change; the
  // held re-read goes through when the step ends.
  const isRecheck = b => b?.name === 'ridgelog.notices.list' && JSON.stringify(b.arguments) === '{"limit":1}';
  async function holdRechecks(pg) {
    const held = [], h = r => { if (isRecheck(r.request().postDataJSON())) held.push(r); else r.fallback(); };
    await pg.route('**/api/call', h);
    // Wait until a re-read is held, so none is already on its way to Ridgelog (none comes while a form field has focus).
    for (let i = 0; i < 40 && !held.length; i++) await pg.waitForTimeout(100);
    return async () => { await pg.unroute('**/api/call', h); for (const r of held) await r.continue().catch(() => {}); };
  }
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const ids = (page, sel, attr) => page.locator(sel).evaluateAll((xs, a) => xs.map(x => x.getAttribute(a)), attr);
  // The plan builder: segments are added in walking order from one trail at a time.
  async function buildRoute(page, steps) {
    for (const s of steps) {
      if (s.from) await act(page, () => page.selectOption('select[name=source]', {label: s.from}));
      else if (s === 'back') await page.click('[data-action=way-back]');
      else await page.click('[data-add-segment="' + s + '"]');
    }
  }
  async function book(page, {zone, group, date}) {
    await route(page, '#/permit-type/' + OVERNIGHT);
    if (zone) await act(page, () => page.selectOption('select[name=zone_id]', zone));
    while (Number(await page.getAttribute('[data-group]', 'data-group')) < group) await click(page, '[data-action=group-up]');
    while (Number(await page.getAttribute('[data-group]', 'data-group')) > group) await click(page, '[data-action=group-down]');
    if (date) await click(page, '.cal [data-date="' + date + '"]');
  }

  try {
    // ================= Run A: Maya's household at the dataset clock =================
    const a = await host('browser-ridgelog-a');
    const page = await open(a);
    const acc = (await a.agent.call('ridgelog.account.get')).account;
    const headerText = await text(page, '.rl-account .who');
    check('The access link opens a session on Explore, with the bound account holder and household in the header',
      /#\/explore$/.test(page.url()) && headerText.includes(acc.owner.name) && acc.household.filter(p => !p.owner).every(p => headerText.includes(p.name)));
    // Installed Chrome asks for an icon; the page declares its own, which the Host serves (gui.json "icon").
    const icon = await page.evaluate(async () => { const href = document.querySelector('link[rel=icon]')?.getAttribute('href'); const r = href ? await fetch(href) : null;
      return {href, status: r?.status, type: r?.headers.get('content-type'), svg: r ? (await r.text()).startsWith('<svg') : false}; });
    check('The page declares its icon and the Host serves it', icon.href === '/favicon.svg' && icon.status === 200 && /^image\/svg\+xml/.test(icon.type) && icon.svg);

    // W1. Search, the trail page, its stats and segments, and the alerts chip.
    sequence('w1', 'Find the Larkspur Lakes Loop and read its trail page', REF.trail);
    await step(page, 'Type "Larkspur" in the search box and press Enter.', 'Trail cards for the trails that match, in the order trails.search returns them.', async () => {
      await page.fill('.rl-search input', 'Larkspur'); await act(page, () => page.press('.rl-search input', 'Enter'));
      const shown = await ids(page, '#page [data-trail-id]', 'data-trail-id');
      const mcp = (await a.agent.call('ridgelog.trails.search', {query: 'Larkspur', limit: 50})).trails.map(t => t.trail_id);
      check('W1 the search shows the trails trails.search returns, in its order, the Larkspur Lakes Loop among them', same(shown, mcp) && shown.includes(LOOP));
      return shown.length + ' trail cards, first "' + await text(page, '#page .trail-card h3') + '"';
    });
    await step(page, 'Click the "Larkspur Lakes Loop" card.', 'The trail page: breadcrumb, name, alerts chip, rating, difficulty and agency; stats; six segments in order that sum to 11.2 mi.', async () => {
      await click(page, '#page [data-trail-id="' + LOOP + '"]');
      const {trail} = await a.agent.call('ridgelog.trails.get', {trail_id: LOOP});
      const segs = await ids(page, '.seg-list [data-segment-id]', 'data-segment-id'), sum = Number(await page.getAttribute('[data-segment-sum]', 'data-segment-sum'));
      check('W1 the trail page shows the trail\'s length, gain, high point and route type', (await text(page, '[data-stats]')).includes('11.2') && (await text(page, '[data-stats]')).includes('2,490') && (await text(page, '[data-stats]')).includes('Loop'));
      check('W1 the segments are trails.get\'s, in order, and their distances sum to the trail\'s 11.2 mi', same(segs, trail.segments.map(s => s.segment_id)) && sum === 11.2 && trail.distance_mi === 11.2);
      return (await text(page, '.meta-line')) + '; stats ' + (await text(page, '[data-stats]')) + '; segments ' + segs.join(', ') + ' = ' + sum + ' mi';
    }, {full: true});
    await step(page, 'Click the alerts chip under the name.', 'The Alerts dialog lists the trail\'s current alerts, each with its version and issue time.', async () => {
      await page.click('[data-action=alerts]'); await page.waitForSelector('dialog[open] .alert-item');
      const shown = await ids(page, 'dialog[open] .alert-item', 'data-alert-id');
      const mcp = (await a.agent.call('ridgelog.alerts.list', {trail_id: LOOP, status: ['active', 'scheduled']})).alerts.map(x => x.alert_id);
      check('W1 the alerts chip opens the trail\'s current alerts, as alerts.list returns them', same(shown, mcp) && shown.includes('al-millcreek-bridge') && (await text(page, '[data-action=alerts]')).includes(mcp.length + ' alerts'));
      return 'Chip "' + await text(page, '[data-action=alerts]') + '"; dialog: ' + shown.join(', ');
    });
    await page.keyboard.press('Escape');

    // W2. Write Maya's report; a future date and someone else's report are refused.
    sequence('w2-write', 'Write a trip report; a future date and another member\'s report are refused', REF.reviews);
    const mineBefore = (await a.agent.call('ridgelog.reports.list', {mine: true, limit: 100})).total;
    await step(page, 'Open the Reports tab and click "Write a report".', 'A form with the hike date, rating, text and the trail\'s six segments with condition tags.', async () => {
      await click(page, '.tabbar .tabs a:has-text("Reports")');
      await click(page, '[data-action=write-report]');
      check('W2 the report form lists the trail\'s segments with their condition tags', (await page.locator('form [data-segment-id]').count()) === 6);
      return await text(page, 'h2');
    });
    const fillReport = async date => {
      await page.fill('input[name=hiked_on]', date);
      await page.selectOption('select[name=rating]', '4');
      await page.fill('textarea[name=text]', 'Snow above 9,400 ft on the north side of Larkspur Pass; microspikes were enough. The Mill Creek footbridge is closed, so we went up the North Fork and came back the same way.');
      await page.check('input[name=hiked][value=seg-larkspur-approach]'); await page.check('input[name="tag-seg-larkspur-approach"][value=clear]');
      await page.check('input[name=hiked][value=seg-pass-north]'); await page.check('input[name="tag-seg-pass-north"][value=snow]');
    };
    await step(page, 'Fill the form with a hike date of Monday, July 20, 2026 and click "Post report".', 'Ridgelog refuses the future date (invalid_date); the form says so in plain words and nothing is posted.', async () => {
      await fillReport('2026-07-20'); await page.click('[data-action=save-report]'); await refused(page, 'invalid_date');
      const msg = await text(page, '.inline-error');
      check('W2 a future hiked_on is refused with invalid_date, shown in the form, and nothing is posted',
        /can’t be in the future/.test(msg) && (await a.agent.call('ridgelog.reports.list', {mine: true, limit: 100})).total === mineBefore);
      return 'Inline: "' + msg + '"';
    });
    let posted;
    await step(page, 'Change the hike date to Tuesday, July 14 and click "Post report".', 'The report is posted and listed with Maya\'s name, Hiked Tue, Jul 14 and Posted Jul 15, 9:00 AM PDT side by side.', async () => {
      await page.fill('input[name=hiked_on]', '2026-07-14');
      await act(page, () => page.click('[data-action=save-report]')); await statusIs(page, 'Report posted');
      const mine = (await a.agent.call('ridgelog.reports.list', {mine: true, limit: 100}));
      posted = mine.reports.find(x => x.text.startsWith('Snow above 9,400 ft'));
      const card = '[data-report-id="' + posted.report_id + '"]';
      check('W2 the posted report is Maya\'s, with its hike date and posting time', mine.total === mineBefore + 1 && posted.author.person_id === 'person-maya' && posted.hiked_on === '2026-07-14' && posted.posted_at === '2026-07-15T09:00:00-07:00');
      check('W2 the page lists it with both dates', (await text(page, card + ' [data-hiked]')).includes('Tue, Jul 14, 2026') && (await text(page, card + ' [data-posted]')).includes('Jul 15, 2026, 9:00 AM PDT') && (await text(page, card)).includes('Maya Raman'));
      return (await text(page, card + ' .report-head')) + ' · ' + (await text(page, card + ' .report-dates'));
    });
    await step(page, 'Open a direct link to the edit form of Rosa T.\'s report (#/report/' + ROSA + '/edit), change its text and click "Save changes".', 'Ridgelog refuses (forbidden): only the author can edit a report. Rosa\'s report is unchanged.', async () => {
      const before = (await a.agent.call('ridgelog.reports.get', {report_id: ROSA})).report;
      await route(page, '#/report/' + ROSA + '/edit');
      await page.fill('textarea[name=text]', 'Overwritten by someone else.'); await page.click('[data-action=save-report]'); await refused(page, 'forbidden');
      const msg = await text(page, '.inline-error'), now = (await a.agent.call('ridgelog.reports.get', {report_id: ROSA})).report;
      check('W2 editing another member\'s report is refused with forbidden, shown in the form, and the report is unchanged', /only the author/i.test(msg) && msg.includes('Rosa T.') && same(now, before));
      return 'Inline: "' + msg + '"';
    });

    // W3. Save to a list, reload, open Lists; a stale list version shows the conflict.
    sequence('w3-lists', 'Save the Larkspur Lakes Loop to a list', REF.lists);
    await step(page, 'Open the Larkspur Lakes Loop and click Save.', 'A list chooser with the household\'s lists; lists holding the trail are marked saved.', async () => {
      await route(page, '#/trail/' + LOOP);
      await page.click('[data-action=save]'); await page.waitForSelector('dialog[open] [data-list-id]');
      const lists = (await a.agent.call('ridgelog.lists.list')).lists;
      check('W3 the chooser lists every list, marking those that hold the trail', same(await ids(page, 'dialog[open] [data-list-id]', 'data-list-id'), lists.map(l => l.list_id))
        && (await page.locator('dialog[open] [data-action=unsave-list]').count()) === lists.filter(l => l.trail_ids.includes(LOOP)).length);
      return (await page.locator('dialog[open] [data-list-id]').count()) + ' lists in the chooser';
    });
    await step(page, 'Type "Larkspur weekend" and click "Create list and save".', 'A new list holding the trail; the save icon stays filled.', async () => {
      await page.fill('dialog input[name=name]', 'Larkspur weekend');
      await act(page, () => page.click('[data-action=new-list]')); await statusIs(page, 'Saved to the new list');
      const list = (await a.agent.call('ridgelog.lists.list')).lists.find(l => l.name === 'Larkspur weekend');
      check('W3 the new list holds the Larkspur Lakes Loop and the save icon is filled', same(list?.trail_ids, [LOOP]) && (await page.getAttribute('[data-action=save]', 'data-saved')) === 'true');
      return 'Status "' + await text(page, '#status') + '"; MCP list ' + list.list_id;
    });
    await step(page, 'Reload the page, then click Lists.', 'After the reload the trail is still saved; Lists shows "Larkspur weekend" with the trail.', async () => {
      await page.reload(); await after(page, 0);
      check('W3 after a reload the save icon is still filled', (await page.getAttribute('[data-action=save]', 'data-saved')) === 'true');
      await nav(page, 'Lists');
      const lists = (await a.agent.call('ridgelog.lists.list')).lists, shown = await ids(page, '#page [data-list-id]', 'data-list-id');
      const card = page.locator('[data-list-id]', {hasText: 'Larkspur weekend'});
      check('W3 Lists shows the lists lists.list returns, the new one with the trail', same(shown, lists.map(l => l.list_id)) && (await card.locator('[data-trail-id]').getAttribute('data-trail-id')) === LOOP);
      return shown.length + ' lists; "Larkspur weekend": ' + (await card.locator('.list-trails').innerText()).replace(/\s+/g, ' ');
    });
    let releaseW3;
    await step(page, 'With the page\'s 3-second re-read held back (as if the rename raced the other session), a separate Agent MCP session renames "Larkspur weekend" to "Larkspur weekend (Theo)". On the open page, click Rename on that list, type "Larkspur long weekend" and save.', 'Ridgelog refuses the stale version and the page says so; the other rename stands.', async () => {
      releaseW3 = await holdRechecks(page);
      const l = (await a.agent.call('ridgelog.lists.list')).lists.find(x => x.name === 'Larkspur weekend');
      const r = await a.write('ridgelog.lists.save', {id: l.list_id, patch: {name: 'Larkspur weekend (Theo)', trail_ids: l.trail_ids}});
      const card = '[data-list-id="' + l.list_id + '"]';
      await page.click(card + ' [data-action=rename]'); await page.fill(card + ' [data-rename] input', 'Larkspur long weekend');
      await page.click(card + ' [data-rename] button'); await refused(page, 'stale_version');
      const now = (await a.agent.call('ridgelog.lists.list')).lists.find(x => x.list_id === l.list_id);
      check('W3 a stale list rename is refused, the page keeps its old view, and the other rename stands', r.status === 'committed' && now.name === 'Larkspur weekend (Theo)' && (await text(page, card + ' h3')) === 'Larkspur weekend');
      return 'Status "' + await text(page, '#status') + '"; MCP name "' + now.name + '"';
    });
    await releaseW3();

    sequence('w3-plans', 'Plan hikes on the Larkspur Lakes Loop', REF.plans);
    const plansBefore = (await a.agent.call('ridgelog.plans.list')).plans.length;
    await step(page, 'Click "Plan a hike" on the trail page. Build the south-side route: Larkspur Creek approach, then from the Cutoff Trail its north and south segments, then the Larkspur Lakes climb, then "Add the way back". Set Saturday, July 18, start 7:00, turn around by 12:30.', 'The route lists eight segments in walking order.', async () => {
      await route(page, '#/trail/' + LOOP); await click(page, '[data-action=plan]');
      await buildRoute(page, ['seg-larkspur-approach', {from: 'Cutoff Trail'}, 'seg-cutoff-north', 'seg-cutoff-south', {from: 'Larkspur Lakes Loop'}, 'seg-lakes-climb', 'back']);
      await page.fill('input[name=date]', '2026-07-18'); await page.fill('input[name=start_time]', '07:00'); await page.fill('input[name=turnaround_time]', '12:30');
      const route_ = await ids(page, '[data-route] li', 'data-segment-id');
      check('W3 the builder holds the south-side route in walking order', same(route_, SOUTH));
      return route_.join(' → ');
    });
    await step(page, 'Click "Save planned hike".', 'Saved with no warning: no alert covers the south-side route.', async () => {
      await act(page, () => page.click('[data-action=save-plan]')); await statusIs(page, 'No alert covers the route');
      const plans = (await a.agent.call('ridgelog.plans.list')).plans, p = plans.find(x => same(x.segment_ids, SOUTH) && x.date === '2026-07-18');
      check('W3 the south-side plan saves with no warnings', plans.length === plansBefore + 1 && p && p.warnings.length === 0 && (await page.locator('[data-warning]').count()) === 0);
      return 'Status "' + await text(page, '#status') + '"; MCP plan ' + p.plan_id + ', ' + p.distance_mi + ' mi';
    });
    await step(page, 'Plan the same day over the bridge: Larkspur Creek approach, Mill Creek footbridge, Larkspur Lakes climb and the way back; save.', 'Saved, with a warning naming the Mill Creek alert and its version.', async () => {
      await route(page, '#/plan/new/' + LOOP);
      await buildRoute(page, ['seg-larkspur-approach', 'seg-millcreek-crossing', 'seg-lakes-climb', 'back']);
      await page.fill('input[name=date]', '2026-07-18');
      await act(page, () => page.click('[data-action=save-plan]')); await statusIs(page, 'saved with a warning');
      const p = (await a.agent.call('ridgelog.plans.list')).plans.find(x => x.segment_ids.includes('seg-millcreek-crossing') && x.date === '2026-07-18');
      check('W3 a route over the closed bridge saves with a warning naming al-millcreek-bridge version 1', p.warnings.some(w => w.alert_id === 'al-millcreek-bridge' && w.version === 1)
        && (await page.locator('[data-warning="al-millcreek-bridge"][data-alert-version="1"]').count()) > 0);
      return await text(page, '[data-warning="al-millcreek-bridge"]');
    });
    await step(page, 'Plan a route that skips from the Larkspur Creek approach to Larkspur Pass, south side; save.', 'Ridgelog refuses it (invalid_route): the segments do not connect. Nothing is saved.', async () => {
      const count = (await a.agent.call('ridgelog.plans.list')).plans.length;
      await route(page, '#/plan/new/' + LOOP);
      await buildRoute(page, ['seg-larkspur-approach', 'seg-pass-south']);
      await page.fill('input[name=date]', '2026-07-18');
      await page.click('[data-action=save-plan]'); await refused(page, 'invalid_route');
      check('W3 an unconnected route is refused with invalid_route and nothing is saved', (await a.agent.call('ridgelog.plans.list')).plans.length === count && /do not connect/.test(await text(page, '.inline-error')));
      return 'Inline: "' + await text(page, '.inline-error') + '"';
    });

    // W4, example 2: Copper Lakes for five with Arjun as alternate leader; Granite Basin refusals.
    sequence('w4-book', 'Book Copper Lakes for five (example 2)', REF.permit);
    const permitsBefore = (await a.agent.call('ridgelog.permits.list')).permits.length;
    await step(page, 'Open My permits and choose "Larkspur Wilderness overnight permit". In Available Permits choose Copper Lakes, set the group to 5 and pick Friday, July 17.', 'The panel shows the zone, "Group Members (8 max)" and the July calendar marked from permits.search; the 17th is selected.', async () => {
      await nav(page, 'My permits'); await click(page, '#page a.chip:has-text("Larkspur Wilderness overnight permit")');
      await book(page, {zone: 'zone-copper-lakes', group: 5, date: '2026-07-17'});
      // The page has no clock: days before the newest trail report in the area count as past.
      const recent = (await a.agent.call('ridgelog.reports.list', {area_id: 'area-larkspur-wilderness', sort: 'posted_at', limit: 1})).reports[0].posted_at.slice(0, 10);
      const search = (await a.agent.call('ridgelog.permits.search', {permit_type_id: OVERNIGHT, zone_id: 'zone-copper-lakes', from_date: '2026-07-01', to_date: '2026-07-31'})).availability;
      const open = search.filter(x => x.date >= recent && !x.closed_by.length && !x.lottery_id && x.remaining >= 5).map(x => x.date);
      const shown = await ids(page, '.cal [data-state=available]', 'data-date');
      check('W4 the calendar marks available exactly the days permits.search has room for five, from the newest report\'s date (' + recent + ') on', same(shown, open) && shown.includes('2026-07-17'));
      check('W4 the panel shows Copper Lakes\' cap and the chosen day', (await text(page, '[data-group]')).includes('8 max') && (await page.getAttribute('[data-selected-date]', 'data-selected-date')) === '2026-07-17');
      return 'July 2026, ' + shown.length + ' available days; ' + (await text(page, '[data-group]')) + '; selected ' + await text(page, '[data-selected-date]');
    }, {clip: '[data-panel]'}); // the claim is below the page's band of pictures
    await step(page, 'Click the "Fees & Cancellations" tab.', 'Ridgelog\'s fees and refund rule: $6.00 reservation fee, $5.00 per person, refunds and changes until two days before entry, free changes for an affected permit.', async () => {
      await click(page, '.subtabs a:has-text("Fees & Cancellations")');
      const t = await text(page, '[data-policy]');
      check('W4 the fees tab states the permit type\'s fees and Ridgelog\'s refund and change rule', t.includes('$6.00') && t.includes('$5.00') && t.includes('2 days before the entry date') && t.includes('at no charge'));
      return t.slice(0, 220) + '…';
    });
    let copper;
    await step(page, 'Click "Book Now".', 'A 15-minute hold: the reservation page shows the countdown, the hold\'s end time and the fee preview ($31.00).', async () => {
      await act(page, () => page.click('[data-action=book]')); await statusIs(page, 'Held until');
      copper = (await a.agent.call('ridgelog.permits.list')).permits.find(p => p.zone_id === 'zone-copper-lakes' && p.entry_date === '2026-07-17' && p.status === 'held');
      check('W4 Book Now places a held permit for five with a 15-minute hold', copper && copper.group_size === 5 && copper.hold_expires_at === '2026-07-15T09:15:00-07:00');
      check('W4 the reservation page shows the 15:00 countdown and the $31.00 preview', (await text(page, '[data-countdown]')) === '15:00' && (await page.getAttribute('[data-total]', 'data-total')) === '3100');
      return (await text(page, '[data-hold]')) + '; fees ' + await text(page, '[data-fees] .total');
    });
    await step(page, 'Tick Arjun Raman as an alternate leader and click "Confirm reservation".', 'Confirmed; the fee is charged once ($31.00) and Arjun is an alternate leader.', async () => {
      await page.check('input[name=alt][value=person-arjun]');
      await act(page, () => page.click('[data-action=confirm]')); await statusIs(page, 'Charged $31.00 once');
      const p = (await a.agent.call('ridgelog.permits.get', {permit_id: copper.permit_id})).permit;
      check('W4 the permit is confirmed with Arjun as alternate leader and $31.00 charged once', p.status === 'confirmed' && same(p.alternate_leaders.map(x => x.person_id), ['person-arjun']) && p.fees.charged_cents === 3100);
      return 'Status "' + await text(page, '#status') + '"; MCP ' + p.status + ', charged ' + p.fees.charged_cents + ' cents';
    });
    await step(page, 'Back on the permit page, set the group to 5 with Copper Lakes, switch the zone to Granite Basin, pick Friday, July 17 and click "Book Now".', 'Refused (group_too_large): Granite Basin allows at most four. No permit is made.', async () => {
      await book(page, {zone: 'zone-copper-lakes', group: 5});
      await act(page, () => page.selectOption('select[name=zone_id]', 'zone-granite-basin')); await click(page, '.cal [data-date="2026-07-17"]');
      await page.click('[data-action=book]'); await refused(page, 'group_too_large');
      check('W4 five in Granite Basin is refused with group_too_large and no permit is made', /at most 4 people; this request is for 5/.test(await text(page, '.inline-error')) && (await a.agent.call('ridgelog.permits.list')).permits.length === permitsBefore + 1);
      return 'Inline: "' + await text(page, '.inline-error') + '"';
    });
    await step(page, 'Lower the group to 4 and click "Book Now" again.', 'Refused (duplicate_party): the message names the permit that blocks the night, the household\'s Copper Lakes permit for Friday, July 17, not the Granite Basin zone requested.', async () => {
      await click(page, '[data-action=group-down]'); await page.click('[data-action=book]'); await refused(page, 'duplicate_party');
      const msg = await text(page, '.inline-error');
      check('W4 a second permit for the same night is refused with duplicate_party, naming the blocking Copper Lakes permit in words and no ID, and no permit is made',
        msg.includes('already has a permit for that night: Copper Lakes, Fri, Jul 17, 2026, 1 night (Larkspur Wilderness overnight permit, confirmed).') && msg.includes('so Granite Basin can’t be booked for it')
        && !ID_PATTERN.test(msg) && (await a.agent.call('ridgelog.permits.list')).permits.length === permitsBefore + 1);
      return 'Inline: "' + msg + '"';
    });
    // A second overnight permit on a later night with room for two, in Larkspur Lakes (W4-EXPIRY books Granite Basin).
    let other = null, second = null;
    for (const zone of ['zone-larkspur-lakes']) {
      if (other) break;
      const day = (await a.agent.call('ridgelog.permits.search', {permit_type_id: OVERNIGHT, zone_id: zone, from_date: '2026-07-18', to_date: '2026-07-31'})).availability
        .find(x => !x.closed_by.length && !x.lottery_id && x.remaining >= 2);
      if (day) other = {zone, date: day.date};
    }
    if (!other) throw Error('no night after July 17 has room for two in Larkspur Lakes');
    const otherZone = 'Larkspur Lakes';
    const otherDay = new Date(other.date + 'T12:00:00Z').toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC'});
    await step(page, 'A separate Agent MCP session books ' + otherZone + ' for two for ' + otherDay + '. On the page, open that permit, click Modify, set the entry date to Friday, July 17 and click "Preview change".', 'The preview refuses the change (duplicate_party) and names the permit that holds the night, the household\'s Copper Lakes permit for Friday, July 17, in words; "Confirm change" is off. Ridgelog\'s own refusal of the change names the same permit.', async () => {
      const held = await a.write('ridgelog.permits.hold', {permit_type_id: OVERNIGHT, entry_date: other.date, nights: 1, zone_id: other.zone, group_size: 2});
      if (!held.receipt) throw Error('the hold of ' + otherZone + ' was refused: ' + JSON.stringify(held).slice(0, 300));
      const granite = second = held.receipt.object_id, confirmed = await a.write('ridgelog.permits.confirm', {id: granite});
      await route(page, '#/permit/' + granite); await click(page, '[data-action=modify]');
      await page.fill('input[name=entry_date]', '2026-07-17'); await click(page, '[data-action=preview-change]');
      const msg = await text(page, '[data-problems]'), refusal = await a.write('ridgelog.permits.modify', {id: granite, patch: {entry_date: '2026-07-17'}});
      check('W4 a change onto a night another permit holds previews as duplicate_party, naming that permit in words as Ridgelog\'s refusal does, with Confirm off and nothing changed',
        confirmed.status === 'committed' && (await page.getAttribute('[data-problems]', 'data-problems')).split(' ').includes('duplicate_party')
        && msg.includes('already has a permit for that night: Copper Lakes, Fri, Jul 17, 2026, 1 night (Larkspur Wilderness overnight permit, confirmed).') && !ID_PATTERN.test(msg)
        && refusal.status === 'duplicate_party' && JSON.stringify(refusal).includes(copper.permit_id) && (await page.locator('[data-action=confirm-change][disabled]').count()) === 1
        && (await a.agent.call('ridgelog.permits.get', {permit_id: granite})).permit.entry_date === other.date);
      return 'Inline: "' + msg + '"; Ridgelog\'s refusal of permits.modify: ' + refusal.status;
    }, {clip: '[data-modify]'});
    // The second permit is cancelled again, so the run's later sequences (W4-EXPIRY books the next free night) start as before.
    const undone = await a.write('ridgelog.permits.cancel', {id: second});
    if (undone.status !== 'committed') throw Error('the second permit could not be cancelled: ' + JSON.stringify(undone).slice(0, 300));

    // S1. A stale page after an independent Agent write; Cancel in the confirmation keeps the plan.
    sequence('s1', 'Stale page after an independent update, then Refresh', null);
    const south = (await a.agent.call('ridgelog.plans.list')).plans.find(x => same(x.segment_ids, SOUTH));
    const southCard = '[data-plan-id="' + south.plan_id + '"]';
    await step(page, 'Open Planned hikes, click "Cancel hike" on the south-side hike, then click Cancel in the confirmation.', 'The confirmation closes and the hike is kept.', async () => {
      await nav(page, 'Planned hikes');
      await page.click(southCard + ' [data-action=cancel-plan]'); await page.waitForSelector('dialog[open]');
      await page.click('dialog [data-action=dialog-cancel]'); await statusIs(page, 'was kept');
      check('S1 Cancel in the confirmation keeps the planned hike', (await a.agent.call('ridgelog.plans.list')).plans.find(x => x.plan_id === south.plan_id).status === 'planned');
      return 'Status "' + await text(page, '#status') + '"';
    });
    let theirs;
    let releaseS1;
    await step(page, 'With the page\'s 3-second re-read held back (as if the next click raced the other session), a separate Agent MCP session plans Hollis Falls for Sunday, July 19.', 'Committed; the open page still shows what it read.', async () => {
      releaseS1 = await holdRechecks(page);
      const r = await a.write('ridgelog.plans.create', {trail_id: 'trail-hollis-falls', date: '2026-07-19', start_time: '08:00', turnaround_time: '11:00', segment_ids: ['seg-hollis-lower', 'seg-hollis-lower'], party_person_ids: ['person-theo']});
      theirs = r.receipt?.object_id;
      check('S1 the independent plan commits', r.status === 'committed');
      return 'MCP plans.create: ' + r.status + ' ' + theirs;
    }, {shot: false});
    await step(page, 'On the open page click "Cancel hike" on the south-side hike and confirm.', 'Ridgelog refuses the stale version; the page says so and cancels nothing.', async () => {
      await page.click(southCard + ' [data-action=cancel-plan]'); await page.click('dialog [data-action=dialog-ok]'); await refused(page, 'stale_version');
      check('S1 a stale cancel is refused and the hike stays planned', (await a.agent.call('ridgelog.plans.list')).plans.find(x => x.plan_id === south.plan_id).status === 'planned' && (await page.locator('[data-plan-id="' + theirs + '"]').count()) === 0);
      return 'Status "' + await text(page, '#status') + '"';
    });
    await step(page, 'Click Refresh, then "Cancel hike" and confirm.', 'After Refresh the independent plan is listed and the cancel commits.', async () => {
      await releaseS1();
      await click(page, '[data-action=refresh]');
      check('S1 after Refresh the independent plan is shown', (await page.locator('[data-plan-id="' + theirs + '"]').count()) === 1);
      await page.click(southCard + ' [data-action=cancel-plan]'); await act(page, () => page.click('dialog [data-action=dialog-ok]')); await statusIs(page, 'Planned hike cancelled');
      check('S1 after Refresh the cancel commits', (await a.agent.call('ridgelog.plans.list')).plans.find(x => x.plan_id === south.plan_id).status === 'cancelled');
      return 'Status "' + await text(page, '#status') + '"; ' + await text(page, southCard + ' .badge');
    });

    // S2. Lost response: the retry reuses the request, so the list is created once.
    sequence('s2', 'Retry after a lost response', null);
    let dropped = false; const requestIds = [];
    await nav(page, 'Lists');
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'ridgelog.lists.save') requestIds.push(body.arguments.request_id);
      if (body.name === 'ridgelog.lists.save' && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const named = async () => (await a.agent.call('ridgelog.lists.list')).lists.filter(l => l.name === 'Granite Basin trip').length;
    await step(page, 'On Lists, type "Granite Basin trip" and click "Create list" (the response is lost after Ridgelog commits).', 'The page reports the dropped connection and that a retry cannot apply the write twice.', async () => {
      await page.fill('input[aria-label="New list name"]', 'Granite Basin trip'); await page.click('[data-action=create-list]'); await refused(page, 'connection_lost');
      check('S2 the list was created although the page lost the response', (await named()) === 1);
      return 'Status "' + await text(page, '#status') + '"';
    });
    await step(page, 'Click "Create list" again.', 'The same request ID is resent; Ridgelog returns the original result; one list exists.', async () => {
      await act(page, () => page.click('[data-action=create-list]')); await statusIs(page, 'created');
      check('S2 the retry resends the same request ID and creates nothing new', requestIds.length === 2 && requestIds[0] === requestIds[1] && (await named()) === 1);
      return 'Request IDs ' + requestIds.join(' = ') + '; MCP: one "Granite Basin trip"';
    });
    await page.unroute('**/api/call'); page.expected.pop();

    // S3. Not found.
    sequence('s3', 'Links to records that do not exist', null);
    for (const [hash, what] of [['#/trail/no-such-trail', 'trail'], ['#/permit/no-such-permit', 'permit'], ['#/nonsense', 'page']]) {
      await step(page, 'Open a link to a ' + what + ' that does not exist (' + hash + ').', 'A not-found message and a way back to Explore.', async () => {
        await route(page, hash);
        check('S3 an unknown ' + what + ' shows a not-found message', (await page.locator('[data-not-found]').count()) === 1 && (await text(page, '[data-not-found]')).includes('no such'));
        return await text(page, '[data-not-found]');
      });
    }
    await step(page, 'Open an address that names no trail (#/trail/).', 'Not found, as for an unknown trail, with a way back to Explore; not a load error with Retry.', async () => {
      await route(page, '#/trail/');
      check('S3 an address with an empty record ID shows Not found, not a load error', (await page.locator('[data-not-found]').count()) === 1 && (await page.locator('[data-load-error]').count()) === 0);
      return await text(page, '[data-not-found]');
    });

    // C1. What a page costs (review 7395035835, point 2): a page reads only the places it names. The bound for each
    // page is its fixed reads plus what its records name, counted here from a separate Agent MCP session: for the
    // named segments of other trails, two calls (trails.search by segment, then trails.get of a new trail that carries
    // one) for each trail that can carry them, but never more than for each segment; one areas.get for zone or
    // trailhead names; for each covered trailhead the map places, its trailheads.get and a trail from it; one
    // trails.get per plan trail.
    sequence('c1', 'Agent calls per page: only the places a page names are read', null);
    const segsOf = alerts => alerts.map(x => x.current).flatMap(v => [...v.covers.segments, ...(v.detour?.via_segments || [])]);
    const carriers = async segs => { const ts = new Set(); for (const sg of new Set(segs)) for (const t of (await a.agent.call('ridgelog.trails.search', {segment_id: sg, limit: 50})).trails) ts.add(t.trail_id); return ts; };
    const loopTrail = (await a.agent.call('ridgelog.trails.get', {trail_id: LOOP})).trail;
    const loopAlerts = (await a.agent.call('ridgelog.alerts.list', {trail_id: LOOP, status: ['active', 'scheduled'], limit: 50})).alerts;
    const ownSegs = new Set(loopTrail.segments.map(x => x.segment_id)), ownHeads = new Set(loopTrail.trailheads.map(x => x.trailhead_id));
    const foreign = new Set(segsOf(loopAlerts).filter(x => !ownSegs.has(x)));
    const areaRead = loopAlerts.some(x => x.current.covers.zones.length || x.current.covers.trailheads.some(t => !ownHeads.has(t))) ? 1 : 0;
    const loopCarriers = await carriers([...foreign]), loopMay = new Set([LOOP, ...loopCarriers]);
    const larkspur = (await a.agent.call('ridgelog.areas.search', {})).areas.find(x => x.area_id === 'area-larkspur-wilderness');
    const areaAlerts = (await a.agent.call('ridgelog.alerts.list', {area_id: larkspur.area_id, status: ['scheduled', 'active'], limit: 100})).alerts;
    const areaSegs = new Set(segsOf(areaAlerts)), areaHeads = new Set(areaAlerts.flatMap(x => x.current.covers.trailheads)), areaCarriers = await carriers([...areaSegs]);
    const areaMay = new Set([...areaCarriers]);
    for (const th of areaHeads) for (const t of (await a.agent.call('ridgelog.trailheads.get', {trailhead_id: th})).trailhead.trails) areaMay.add(t.trail_id);
    const loopExtra = 2 * Math.min(foreign.size, loopCarriers.size), areaExtra = 2 * Math.min(areaSegs.size, areaCarriers.size) + 2 * areaHeads.size;
    const plansNow = (await a.agent.call('ridgelog.plans.list')).plans, planTrails = new Set(plansNow.map(x => x.trail_id).filter(Boolean));
    const offTrail = new Set();
    for (const t of planTrails) {
      const segIds = new Set((await a.agent.call('ridgelog.trails.get', {trail_id: t})).trail.segments.map(x => x.segment_id));
      for (const x of plansNow.filter(y => y.trail_id === t)) for (const sg of [...x.segment_ids, ...x.warnings.flatMap(w => w.segment_ids)]) if (!segIds.has(sg)) offTrail.add(sg);
    }
    const upcoming = plansNow.find(x => x.status === 'planned');
    const pagesToCount = [
      ['#/trail/' + LOOP, 'the trail page (Overview)', 6 + areaRead + loopExtra, loopMay],
      ['#/trail/' + LOOP + '/conditions', 'the trail page\'s Conditions tab', 7 + areaRead + loopExtra, loopMay],
      ['#/trail/' + LOOP + '/reports', 'the trail page\'s Reports tab', 6 + areaRead + loopExtra, loopMay],
      ['#/trail/' + LOOP + '/permits', 'the trail page\'s Permits tab', 6 + areaRead + loopExtra, loopMay],
      ['#/alerts/' + larkspur.area_id, 'Current Conditions for Larkspur Wilderness', 5 + areaExtra, areaMay],
      ['#/plans', 'Planned hikes', 3 + planTrails.size + 2 * offTrail.size, null],
      ['#/plan/new/' + LOOP, 'Plan a hike', 4, new Set([LOOP])],
      ['#/plan/' + upcoming.plan_id + '/edit', 'a planned hike being edited', 5, new Set([upcoming.trail_id])],
      ['#/explore', 'Explore', 6, new Set()], ['#/lists', 'Lists', 6, new Set()], ['#/permit-type/' + OVERNIGHT, 'the permit page', 6, new Set()],
      ['#/permit-type/pt-hollis-timed', 'a day-use permit page (its band names its trails, from one areas.get)', 7, new Set()],
      ['#/permits', 'My permits', 6, new Set()], ['#/lottery', 'Lottery', 6, new Set()], ['#/notices', 'Notices', 6, new Set()]];
    for (const [hash, what, bound, may] of pagesToCount) {
      await step(page, 'Open ' + what + ' and count the Agent calls it sends.', 'At most ' + bound + ' calls (its fixed reads plus what its records name), none sent twice' + (may ? ', and no trail read that does not carry a place the page names.' : '.'), async () => {
        await route(page, '#/notices'); page.calls.length = 0;
        const t0 = Date.now(); await route(page, hash); const ms = Date.now() - t0;
        const sent = page.calls.filter(c => !isRecheck({name: c.name, arguments: c.args})), keys = sent.map(c => c.name + ' ' + JSON.stringify(c.args)), byTool = {};
        for (const c of sent) byTool[c.name] = (byTool[c.name] || 0) + 1;
        const trailsRead = sent.filter(c => c.name === 'ridgelog.trails.get').map(c => c.args.trail_id);
        report.calls_per_page.push({route: hash, page: what, calls: sent.length, bound, by_tool: byTool, ms});
        check('C1 ' + what + ' sends at most the Agent calls its records name, none twice' + (may ? ', and reads no trail beyond them' : ''),
          sent.length <= bound && new Set(keys).size === keys.length && (!may || trailsRead.every(t => may.has(t))) && (!may || may.size === 0 || trailsRead.length < larkspur.trail_count));
        return sent.length + ' calls (bound ' + bound + '): ' + Object.entries(byTool).map(([k, n]) => k.replace('ridgelog.', '') + ' ' + n).join(', ');
      }, {shot: false});
    }

    // The names the pages show for the places an alert covers are the catalog's, read here by the separate session
    // (a slug made from an ID would pass the ID scan, so it is checked here).
    const segName = new Map(), areaInfo = (await a.agent.call('ridgelog.areas.get', {area_id: larkspur.area_id})).area;
    for (const sg of new Set([...segsOf(areaAlerts), ...segsOf(loopAlerts)])) if (!segName.has(sg)) {
      const t = (await a.agent.call('ridgelog.trails.search', {segment_id: sg, limit: 1})).trails[0];
      for (const x of (await a.agent.call('ridgelog.trails.get', {trail_id: t.trail_id})).trail.segments) segName.set(x.segment_id, x.name);
    }
    const thName = new Map(areaInfo.trailheads.map(x => [x.trailhead_id, x.name])), zoneName = new Map(areaInfo.zones.map(x => [x.zone_id, x.name]));
    const coversText = v => [['Segments', v.covers.segments.map(x => segName.get(x))], ['Trailheads', v.covers.trailheads.map(x => thName.get(x))], ['Zones', v.covers.zones.map(x => zoneName.get(x))]]
      .filter(([, xs]) => xs.length).map(([k, xs]) => k + ': ' + xs.join(', ')).join(' · ');
    for (const [hash, what, alerts] of [['#/trail/' + LOOP + '/conditions', 'the trail page\'s Conditions tab, which names segments of other trails', loopAlerts], ['#/alerts/' + larkspur.area_id, 'Current Conditions', areaAlerts]]) {
      await step(page, 'Open ' + what + ' and read what each alert covers.', 'Each alert names the segments, trailheads and zones it covers by their catalog names.', async () => {
        await route(page, hash);
        const shown = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#page .alert-item')].map(x => [x.dataset.alertId, x.querySelector('.covers')?.innerText.replace(/\s+/g, ' ').trim()])));
        const wrong = alerts.filter(x => shown[x.alert_id] !== coversText(x.current));
        check('C1 ' + what + ' names every covered place as the catalog does', wrong.length === 0 && alerts.length > 0
          && (what === 'Current Conditions' ? alerts.some(x => x.current.covers.trailheads.length) && alerts.some(x => x.current.covers.zones.length) : foreign.size > 0));
        return alerts.length + ' alerts, every covered place named as in the catalog' + (wrong.length ? '; differs: ' + wrong.map(x => shown[x.alert_id]).join(' | ') : '') + '. For example: "' + shown[alerts.find(x => segsOf([x]).some(sg => foreign.has(sg)))?.alert_id || alerts[0].alert_id] + '"';
      }, {shot: false});
    }

    // V1. A list needs a name (review 7395035835, point 3).
    sequence('v1', 'Create a list with no name', REF.lists);
    await route(page, '#/lists');
    const listCount = async () => (await a.agent.call('ridgelog.lists.list')).lists.length, listsBefore = await listCount();
    for (const [typed, how] of [['', 'empty'], ['   ', 'only spaces']]) {
      await step(page, 'On Lists, leave the name box ' + (typed ? 'holding only spaces' : 'empty') + ' and click "Create list".', 'Nothing is sent; the page says to give the list a name, beside the box and on the status line.', async () => {
        await page.fill('input[aria-label="New list name"]', typed); const sentBefore = page.calls.length;
        await page.click('[data-action=create-list]'); await page.waitForSelector('#status[data-code=no_name]'); await settled(page);
        const st = await page.evaluate(() => { const x = document.querySelector('#status'); return {text: x.textContent, inline: x.hasAttribute('data-inline'), error: x.dataset.error}; });
        const inline = await text(page, '#page .inline-error[data-code=no_name]');
        check('V1 "Create list" with a name that is ' + how + ' sends nothing and says why beside the box and on the status line',
          inline === 'Give the list a name first.' && st.text === inline && !st.inline && st.error === 'true' && (await page.getAttribute('input[aria-label="New list name"]', 'required')) !== null
          && page.calls.slice(sentBefore).every(c => c.name !== 'ridgelog.lists.save') && (await listCount()) === listsBefore);
        return 'Beside the box: "' + inline + '"; status line: "' + st.text + '"; MCP lists.list unchanged (' + listsBefore + ')';
      });
    }

    // L1. A page being loaded, and a page that cannot be loaded (review 7395035835, point 2; lessons 16 and 24).
    sequence('l1', 'A page being loaded: its section is highlighted at once, and a failed load says so', null);
    const held = async r => { await new Promise(res => setTimeout(res, 1500)); await r.continue().catch(() => {}); };
    const timedOut = r => r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out'})});
    let before_ = 0;
    await step(page, 'Hold every Agent call back for 1.5 s, then click "Planned hikes" in the header while Lists is shown.', 'At once: "Planned hikes" is highlighted, the Lists page is gone, the page shows that it is loading and the status line reads "Loading…", not "Up to date."', async () => {
      await page.route('**/api/call', held); before_ = await renders(page);
      await page.click('.rl-nav a:has-text("Planned hikes")'); await page.waitForSelector('#page [data-loading]');
      const mid = await page.evaluate(() => ({nav: [...document.querySelectorAll('.rl-nav a[aria-current=page]')].map(x => x.textContent), lists: document.querySelectorAll('#page [data-list-id]').length,
        status: document.querySelector('#status').textContent, busy: document.querySelector('#app').getAttribute('aria-busy'), title: document.querySelector('#page [data-loading] h2')?.textContent}));
      check('L1 while Planned hikes loads, its section is highlighted at once, the Lists page is gone and the status line says "Loading…"',
        same(mid.nav, ['Planned hikes']) && mid.lists === 0 && mid.status === 'Loading…' && mid.busy === 'true' && mid.title === 'Planned hikes');
      return 'Highlighted: ' + mid.nav.join(', ') + '; page: "' + mid.title + ' Loading…"; status line: "' + mid.status + '"';
    });
    await step(page, 'Wait for the page.', 'Planned hikes is shown and the status line says "Up to date."', async () => {
      await after(page, before_); await page.unroute('**/api/call', held);
      check('L1 the planned hikes then replace the loading state', (await page.locator('#page [data-plan-id]').count()) > 0 && (await page.locator('#page [data-loading]').count()) === 0 && (await text(page, '#status')) === 'Up to date.');
      return (await page.locator('#page [data-plan-id]').count()) + ' planned hikes; status "' + await text(page, '#status') + '"';
    }, {shot: false});
    await route(page, '#/trail/' + LOOP);
    await step(page, 'With every Agent call held back again, click the trail page\'s "Conditions" tab.', 'At once the Conditions tab is highlighted and the trail page dims while it is read; the status line reads "Loading…".', async () => {
      await page.route('**/api/call', held); before_ = await renders(page);
      await page.click('.tabbar .tabs a:has-text("Conditions")'); await page.waitForSelector('#page[data-stale]');
      const mid = await page.evaluate(() => ({tab: [...document.querySelectorAll('.tabbar .tabs a[aria-current=page]')].map(x => x.textContent), status: document.querySelector('#status').textContent,
        nav: [...document.querySelectorAll('.rl-nav a[aria-current=page]')].map(x => x.textContent)}));
      check('L1 a tab of the same trail is highlighted at once and the page says it is loading', same(mid.tab, ['Conditions']) && same(mid.nav, ['Explore']) && mid.status === 'Loading…');
      await after(page, before_); await page.unroute('**/api/call', held);
      return 'Tab: ' + mid.tab.join(', ') + '; status line: "' + mid.status + '"';
    }, {shot: false});
    await step(page, 'Make every Agent call fail as the Host does when Ridgelog times out, then load the page afresh at Planned hikes.', 'The navigation is drawn with "Planned hikes" highlighted; the page says it could not be loaded and offers Retry; the status line shows the error, not "Up to date."', async () => {
      await page.route('**/api/call', timedOut); page.expected.push(/status of 400/);
      // A new document, not a hash change: nothing from the earlier page is left to draw the navigation from.
      const origin = new URL(page.url()).origin; await page.goto('about:blank'); await page.goto(origin + '/#/plans');
      await page.waitForSelector('#page [data-load-error]'); await settled(page);
      const st = await page.evaluate(() => ({nav: [...document.querySelectorAll('.rl-nav a[aria-current=page]')].map(x => x.textContent), links: document.querySelectorAll('.rl-nav a').length,
        status: document.querySelector('#status').textContent, error: document.querySelector('#status').dataset.error, retry: !!document.querySelector('[data-load-error] [data-action=retry]'),
        renders: document.querySelector('#app').dataset.renders || null}));
      check('L1 a fresh load whose reads all fail keeps the navigation with Planned hikes highlighted, offers Retry, and the status line shows the failure in plain words',
        st.renders === null && same(st.nav, ['Planned hikes']) && st.links === 7 && st.retry && st.error === 'true' && !/up to date/i.test(st.status) && st.status.startsWith('Ridgelog did not answer in time'));
      return 'Highlighted: ' + st.nav.join(', ') + '; page: "' + await text(page, '[data-load-error] p') + '"; status line: "' + st.status + '"';
    });
    await step(page, 'Let the calls through again and click Retry.', 'Planned hikes loads; the status line says "Up to date."', async () => {
      await page.unroute('**/api/call', timedOut);
      await act(page, () => page.click('[data-load-error] [data-action=retry]'));
      check('L1 Retry loads the page once Ridgelog answers again', (await page.locator('#page [data-plan-id]').count()) > 0 && (await text(page, '#status')) === 'Up to date.');
      return (await page.locator('#page [data-plan-id]').count()) + ' planned hikes; status "' + await text(page, '#status') + '"';
    }, {shot: false});
    await step(page, 'Make every Agent call fail again and click Refresh on Planned hikes.', 'The page keeps the planned hikes it shows; the status line shows the failure, not "Up to date."', async () => {
      await page.route('**/api/call', timedOut);
      await page.click('[data-action=refresh]'); await page.waitForSelector('#status[data-error=true]'); await settled(page);
      const during = await text(page, '#status');
      check('L1 a failed re-read keeps the page as it was and the status line shows the failure instead of "Up to date."',
        (await page.locator('#page [data-plan-id]').count()) > 0 && (await page.locator('#page [data-load-error], #page[data-stale]').count()) === 0 && !/up to date/i.test(during));
      await page.unroute('**/api/call', timedOut);
      await click(page, '[data-action=refresh]'); page.expected.pop();
      return 'Status line during the failure: "' + during + '"; after Refresh with Ridgelog answering again: "' + (await page.evaluate(() => document.querySelector('#status').textContent)) + '"';
    }, {shot: false});

    // I1. Pictures (checklist 1.3 to 1.5): where the reference pages show photos, Ridgelog shows real photographs
    // (Wikimedia Commons, collected by dev/collect-pictures.cjs into gui/public/img), served by the Host, each with alt text
    // that says it stands in for the record. People are shown by initials.
    sequence('i1', 'Pictures are photograph files, one per record, with credits', null);
    const shownPictures = pg => pg.evaluate(async () => {
      const imgs = [...document.querySelectorAll('#band img, #page img')];
      for (const i of imgs) i.loading = 'eager';
      await Promise.all(imgs.map(i => i.decode().catch(() => null)));
      return imgs.map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, alt: i.alt, cls: i.className, band: !!i.closest('[data-photo-band]')}));
    });
    const count = sel => page.locator(sel).count();
    for (const [hash, what, expect] of [
      ['#/explore', 'Explore: a picture on every trail card', async xs => xs.filter(x => x.cls === 'card-photo').length === await count('#page .trail-card') && new Set(xs.map(x => x.src)).size === xs.length],
      ['#/trail/' + LOOP, 'the trail page: a photograph and a closer view in the gallery, and its elevation profile drawn as a chart', async xs => ['/img/trail/' + LOOP + '.jpg', '/img/view/' + LOOP + '.jpg'].every(src => xs.some(x => x.src === src)) && xs.every(x => x.alt.startsWith('Photograph standing in for')) && await count('#page canvas[aria-label^="Elevation profile"]') === 1],
      ['#/trail/' + LOOP + '/reports', 'the Reports tab: each author shown by initials, no picture file', async xs => xs.every(x => /^\/img\/(trail|view)\//.test(x.src)) && await count('#page .report .avatar-dot') === await count('#page .report') && await count('#page .report') > 0 && (await page.locator('#page .report .avatar-dot').allTextContents()).every(t => /^\p{L}{1,2}$/u.test(t))],
      ['#/lists', 'Lists: a picture on every saved trail', async xs => xs.filter(x => x.cls === 'row-photo').length === await count('#page .list-trails li') && await count('#page .list-trails li') > 0],
      ['#/alerts/area-larkspur-wilderness', 'Current Conditions: a view of the area', xs => xs.some(x => x.src === '/img/place/area-larkspur-wilderness.jpg')],
      ['#/permit-type/' + OVERNIGHT, 'the permit page: a band of three pictures of its zones and area', xs => xs.filter(x => x.band).length === 3 && new Set(xs.filter(x => x.band).map(x => x.src)).size === 3],
      ['#/permit-type/' + OVERNIGHT + '/fees', 'Fees & Cancellations: the same band', xs => xs.filter(x => x.band).length === 3],
      ['#/permit-type/pt-hollis-timed', 'a day-use permit page: its trail, the area and a closer view', xs => xs.filter(x => x.band).length === 3 && new Set(xs.filter(x => x.band).map(x => x.src)).size === 3],
      ['#/lottery', 'Lottery: the band of the first lottery\'s permit', xs => xs.filter(x => x.band).length === 3]]) {
      await step(page, 'Open ' + what.split(':')[0] + '.', what[0].toUpperCase() + what.slice(1) + ': each one an image file that loads, with alt text from the record.', async () => {
        await route(page, hash);
        const xs = await shownPictures(page);
        const files = xs.every(x => x.ok && /^\/img\/(trail|view|place)\/[^/]+\.jpg$/.test(x.src) && x.alt.startsWith('Photograph standing in for'));
        check('I1 ' + what + ', as photograph files that load, with alt text that says they stand in for the record', files && await expect(xs));
        return xs.length + ' pictures, all loaded' + (xs.length ? '; for example "' + xs[0].alt + '"' : '');
      }, {shot: ['#/permit-type/' + OVERNIGHT, '#/explore'].includes(hash)});
    }
    await step(page, 'Fetch the Explore pictures from the Host.', 'Each is a JPEG photograph of its own: no two trails share a file.', async () => {
      await route(page, '#/explore');
      const got = await page.evaluate(async () => Promise.all([...document.querySelectorAll('.card-photo')].map(async i => { const r = await fetch(i.getAttribute('src')), b = new Uint8Array(await r.arrayBuffer()); return {type: r.headers.get('content-type'), jpeg: b[0] === 0xff && b[1] === 0xd8, size: b.length, key: b.length + ':' + [...b.slice(0, 4096)].join(',')}; })));
      check('I1 every trail\'s picture is its own JPEG file, served as an image', got.length === await count('#page .trail-card') && got.length > 20 && got.every(x => /^image\/jpeg/.test(x.type) && x.jpeg && x.size > 10000) && new Set(got.map(x => x.key)).size === got.length);
      return got.length + ' files, ' + new Set(got.map(x => x.key)).size + ' different';
    }, {shot: false});
    await step(page, 'Open the Picture credits page from the link under every page.', 'Every photograph is listed with its Commons page, author and licence; the Commons and licence links open in a new tab with rel=noopener.', async () => {
      await route(page, '#/explore');
      await click(page, '.rl-foot a[data-action=credits]');
      await page.waitForSelector('#page [data-credit]');
      const credits = await page.evaluate(async () => {
        const rows = [...document.querySelectorAll('#page [data-credit]')], json = (await (await fetch('/img/credits.json')).json()).pictures;
        const links = rows.flatMap(r => [...r.querySelectorAll('a')]);
        return {rows: rows.length, files: Object.keys(json).length, hash: location.hash, links: links.length, safe: links.every(a => /^https:\/\//.test(a.href) && a.target === '_blank' && /noopener/.test(a.rel)),
          commons: rows.every(r => /^https:\/\/commons\.wikimedia\.org\//.test(r.querySelector('a')?.href || '')), licences: rows.every(r => r.querySelectorAll('a').length === (json[r.dataset.credit].license_url ? 2 : 1) && r.textContent.includes(json[r.dataset.credit].license))};
      });
      check('I1 the Picture credits page lists every photograph with its Commons page, author and licence, and its external links open safely',
        credits.hash === '#/credits' && credits.rows === credits.files && credits.rows === 92 && credits.safe && credits.commons && credits.licences);
      return credits.rows + ' credits (' + credits.files + ' files in credits.json), ' + credits.links + ' external links, all with target=_blank and rel=noopener';
    });

    // R1. The open page follows changes made elsewhere (checklist 1.8 and 7.1): it re-reads every 3 s and redraws in
    // place. A failed re-read keeps the page and says so (lesson 16); a read that times out once is sent again (lesson 13).
    sequence('r1', 'The open page follows changes made elsewhere', null);
    await route(page, '#/lists');
    const timedOutBody = {status: 400, contentType: 'application/json', body: JSON.stringify({error: 'MCP request timed out'})};
    await step(page, 'On Lists, scroll down a little and put the keyboard focus on the second list\'s Rename button. A separate Agent MCP session renames the first list. Then wait, without clicking.', 'Within a few seconds the page shows the new name, redrawn in place: the same scroll position, the Rename button still focused, no loading state and no new navigation.', async () => {
      const [first, second] = (await a.agent.call('ridgelog.lists.list')).lists;
      await page.evaluate(() => window.scrollTo(0, 240));
      await page.focus('[data-list-id="' + second.list_id + '"] [data-action=rename]');
      const state = () => page.evaluate(() => ({y: Math.round(window.scrollY), renders: document.querySelector('#app').dataset.renders, redraws: Number(document.querySelector('#app').dataset.redraws || 0),
        focus: document.activeElement?.closest('[data-list-id]')?.dataset.listId || null, action: document.activeElement?.dataset.action || null, status: document.querySelector('#status').textContent}));
      const before = await state(), name = first.name + ' (renamed by the assistant)';
      const r = await a.write('ridgelog.lists.save', {id: first.list_id, patch: {name, trail_ids: first.trail_ids}});
      await page.waitForFunction(([id, n]) => document.querySelector('[data-list-id="' + id + '"] h3')?.textContent === n, [first.list_id, name], {timeout: 20000});
      const after = await state();
      check('R1 a change made through MCP shows on the open page within seconds, redrawn in place with the scroll position and focus kept and no navigation',
        r.status === 'committed' && Math.abs(after.y - before.y) <= 2 && after.y > 0 && after.renders === before.renders && after.redraws > before.redraws
        && after.focus === second.list_id && after.action === 'rename' && after.status !== 'Loading…');
      return 'Shown "' + name + '" with no click; scroll ' + before.y + ' → ' + after.y + ' px; focus on the second list\'s Rename button; ' + (after.redraws - before.redraws) + ' redraw in place, no navigation';
    });
    const failRechecks = r => isRecheck(r.request().postDataJSON()) ? r.fulfill(timedOutBody) : r.fallback();
    await step(page, 'Make every re-read fail, as the Host answers a timed-out call, and wait.', 'The page keeps what it shows; the status line says the check failed and will be tried again, not "Up to date."', async () => {
      page.expected.push(/status of 400/);
      await page.route('**/api/call', failRechecks);
      await page.waitForSelector('#status[data-code=recheck_failed]', {timeout: 30000});
      const st = await page.evaluate(() => ({text: document.querySelector('#status').textContent, lists: document.querySelectorAll('#page [data-list-id]').length}));
      check('R1 a failed re-read keeps the page and the status line says the check failed, not "Up to date." (lesson 16)', st.lists > 0 && st.text.startsWith('Couldn’t check Ridgelog for changes') && !/up to date/i.test(st.text));
      return 'Status line: "' + st.text + '"; ' + st.lists + ' lists still shown';
    });
    await step(page, 'Let the re-reads through again and wait.', 'The next re-read succeeds and the status line says "Up to date." again.', async () => {
      await page.unroute('**/api/call', failRechecks);
      await page.waitForFunction(() => document.querySelector('#status').textContent === 'Up to date.', null, {timeout: 20000});
      check('R1 after a good re-read the status line says "Up to date." again', (await text(page, '#status')) === 'Up to date.');
      return 'Status line: "' + await text(page, '#status') + '"';
    }, {shot: false});
    await step(page, 'Make the next read of the saved lists fail once, as the Host answers a timed-out call, and click Refresh.', 'The page sends the read again and shows the lists, with no error; the status line says "Up to date."', async () => {
      let failed = 0;
      const once = r => { const body = r.request().postDataJSON(); if (body?.name === 'ridgelog.lists.list' && !failed) { failed++; return r.fulfill(timedOutBody); } return r.fallback(); };
      await page.route('**/api/call', once);
      const start = page.calls.length;
      await click(page, '[data-action=refresh]');
      const sent = page.calls.slice(start).filter(c => c.name === 'ridgelog.lists.list').length;
      await page.unroute('**/api/call', once); page.expected.pop();
      check('R1 a read that times out once is sent again and the page renders without an error (lesson 13)', failed === 1 && sent === 2
        && (await page.locator('#page [data-list-id]').count()) > 0 && (await page.locator('#page [data-load-error]').count()) === 0 && (await text(page, '#status')) === 'Up to date.');
      return 'ridgelog.lists.list sent ' + sent + ' times (the first answered 400, timed out); ' + (await page.locator('#page [data-list-id]').count()) + ' lists shown; status "' + await text(page, '#status') + '"';
    }, {shot: false});

    // W4, a hold running out: the clock moves on (Infra), Confirm is stale, then Ridgelog says hold_expired.
    sequence('w4-expiry', 'Let a hold run out (example 2 control)', REF.permit);
    let granite;
    await step(page, 'Choose Granite Basin for four, pick the first available day after Friday, July 17, and click "Book Now".', 'The reservation page with a 15-minute countdown.', async () => {
      await book(page, {zone: 'zone-granite-basin', group: 4});
      const date = await page.locator('.cal [data-state=available]').evaluateAll(xs => xs.map(x => x.dataset.date).find(d => d > '2026-07-17'));
      await click(page, '.cal [data-date="' + date + '"]');
      await act(page, () => page.click('[data-action=book]')); await statusIs(page, 'Held until');
      granite = (await a.agent.call('ridgelog.permits.list')).permits.find(p => p.zone_id === 'zone-granite-basin' && p.entry_date === date);
      check('W4 the Granite Basin hold is placed', granite?.status === 'held');
      return 'Held for ' + date + ': ' + await text(page, '[data-hold]');
    });
    let releaseExpiry;
    await step(page, 'With the page\'s 3-second re-read held back (as if the next click raced the clock), sixteen minutes pass: Infra advances the run\'s clock to 9:16 AM.', 'The clock moves; the open page still shows what it read.', async () => {
      releaseExpiry = await holdRechecks(page);
      const r = await a.advance('2026-07-15T09:16:00-07:00');
      check('W4 the clock advances past the hold', r.status === 'committed' && r.advanced === true);
      return 'MCP env.advance_time: ' + r.previous_virtual_now + ' → ' + r.virtual_now;
    }, {shot: false});
    await step(page, 'Click "Confirm reservation" on the open page.', 'Refused as stale: the run changed since the page was read (time passed).', async () => {
      await page.click('[data-action=confirm]'); await refused(page, 'stale_version');
      check('W4 a confirm from the page read before the clock moved is refused as stale', (await a.agent.call('ridgelog.permits.get', {permit_id: granite.permit_id})).permit.status === 'expired');
      return 'Status "' + await text(page, '#status') + '"';
    });
    await step(page, 'Click Refresh, then "Confirm reservation".', 'The page shows the hold time ran out; Ridgelog refuses the confirmation (hold_expired) and nothing is charged.', async () => {
      await releaseExpiry();
      await click(page, '[data-action=refresh]');
      check('W4 after Refresh the page shows the hold ran out', (await page.getAttribute('[data-hold]', 'data-hold')) === 'expired');
      await page.click('[data-action=confirm]'); await refused(page, 'hold_expired');
      const p = (await a.agent.call('ridgelog.permits.get', {permit_id: granite.permit_id})).permit;
      check('W4 confirming an expired hold is refused with hold_expired, in plain words, and nothing is charged', /ran out at Jul 15, 2026, 9:15 AM PDT/.test(await text(page, '.inline-error')) && p.status === 'expired' && p.fees.charged_cents === 0);
      return 'Inline: "' + await text(page, '.inline-error') + '"';
    });

    // ================= Run B: agency updates, Thursday, and the lottery =================
    const b = await host('browser-ridgelog-b');
    const pageB = await open(b);
    sequence('w4-change', 'An alert closes Hollis Falls on Friday; change the permit for free (example 3)', REF.change);
    await step(pageB, 'Open My permits and the Hollis Falls permit for Friday, July 17, 8:00 AM.', 'Confirmed, with Modify and Cancel.', async () => {
      await nav(pageB, 'My permits'); await click(pageB, '[data-permit-id="' + HOLLIS + '"]');
      check('W4 the Friday permit is confirmed with no alert', (await pageB.locator('[data-affected-by]').count()) === 0 && (await b.agent.call('ridgelog.permits.get', {permit_id: HOLLIS})).permit.status === 'confirmed');
      return await text(pageB, '.meta-line');
    });
    await step(pageB, 'Infra applies alert.publish al-hollis-fire (Hollis Falls Trail closed Friday and Saturday).', 'Applied through Infra.', async () => {
      const r = await b.apply(event('alert-hollis-fire-v1'));
      check('W4 the closure event commits', r.status === 'committed');
      return 'MCP env.apply_event: ' + r.status + ' ' + r.event_id;
    }, {shot: false});
    await step(pageB, 'Wait, without clicking anything.', 'Within a few seconds the open page re-reads Ridgelog and redraws in place: an "Affected by an alert" banner names the alert and its version and offers a free change.', async () => {
      const n = await renders(pageB);
      await pageB.waitForSelector('[data-affected-by="al-hollis-fire"]', {timeout: 20000}); await settled(pageB);
      check('W4 the open page shows the closure by itself, with no click and no new navigation', (await renders(pageB)) === n && Number(await pageB.getAttribute('#app', 'data-redraws')) > 0);
      const p = (await b.agent.call('ridgelog.permits.get', {permit_id: HOLLIS})).permit;
      check('W4 after Refresh the permit shows Affected with the alert banner', p.status === 'affected' && (await pageB.locator('[data-affected-by="al-hollis-fire"]').count()) === 1 && (await text(pageB, '.meta-line .badge')) === 'Affected');
      return await text(pageB, '[data-affected-by]');
    });
    let before;
    await step(pageB, 'Click "Change for free", set the entry date to Sunday, July 19 (8:00 AM) and click "Preview change".', 'The preview shows a $0.00 change fee and places left.', async () => {
      await click(pageB, '[data-action=free-change]');
      await pageB.fill('input[name=entry_date]', '2026-07-19'); await pageB.selectOption('select[name=slot_id]', 'slot-0800');
      await click(pageB, '[data-action=preview-change]');
      const q = (await b.agent.call('ridgelog.permits.preview', {action: 'modify', permit_id: HOLLIS, patch: {entry_date: '2026-07-19'}})).quote;
      check('W4 the free change previews at $0.00, as permits.preview says', (await pageB.getAttribute('[data-charge]', 'data-charge')) === '0' && q.charge_cents === 0);
      before = (await b.agent.call('ridgelog.permits.search', {permit_type_id: 'pt-hollis-timed', from_date: '2026-07-17', to_date: '2026-07-17'})).availability.find(x => x.slot_id === 'slot-0800').remaining;
      return await text(pageB, '[data-quote] table');
    });
    await step(pageB, 'Click "Confirm change".', 'The permit is now Sunday 8:00 AM; nothing more is charged and the Friday 8:00 AM places are released.', async () => {
      await act(pageB, () => pageB.click('[data-action=confirm-change]')); await statusIs(pageB, 'Permit changed');
      const p = (await b.agent.call('ridgelog.permits.get', {permit_id: HOLLIS})).permit;
      const now = (await b.agent.call('ridgelog.permits.search', {permit_type_id: 'pt-hollis-timed', from_date: '2026-07-17', to_date: '2026-07-17'})).availability.find(x => x.slot_id === 'slot-0800').remaining;
      check('W4 the change commits to Sunday 8:00 AM at no charge and releases the Friday slot', p.entry_date === '2026-07-19' && p.slot_id === 'slot-0800' && p.fees.charged_cents === 1200 && p.changes.at(-1).charged_cents === 0 && now === before + p.group_size);
      return 'Status "' + await text(pageB, '#status') + '"; Friday 8:00 AM remaining ' + before + ' → ' + now;
    });

    sequence('w2-alerts', 'Current conditions: Mill Creek version 2 and its earlier version', REF.alerts);
    await step(pageB, 'Infra applies example 1\'s update to the Mill Creek alert (version 2, a detour).', 'Applied through Infra; the page is not open on alerts.', async () => {
      const r = await b.apply(SCENARIO);
      check('W2 the Mill Creek version 2 event commits', r.status === 'committed');
      return 'MCP env.apply_event: ' + r.status + ' ' + r.event_id;
    }, {shot: false});
    await step(pageB, 'Click Alerts (Larkspur Wilderness).', 'Alerts grouped by type; under Detour, the Mill Creek alert shows "Version 2 · Issued Jul 15, 2026, 4:00 PM PDT", its window, what it covers and the 1.4 mi detour.', async () => {
      await nav(pageB, 'Alerts');
      const item = '[data-alert-id="al-millcreek-bridge"]', mcp = (await b.agent.call('ridgelog.alerts.list', {segment_id: 'seg-millcreek-crossing'})).alerts[0];
      const groups = await ids(pageB, '.alert-group', 'data-type');
      check('W2 alerts are grouped by type in the order closure, detour, fire restriction, road, advisory', same(groups, ['closure', 'detour', 'fire_restriction', 'road', 'advisory'].filter(t => groups.includes(t))));
      check('W2 Mill Creek shows version 2 by default, as alerts.list returns it', mcp.current.version === 2 && (await pageB.getAttribute(item, 'data-version')) === '2'
        && (await text(pageB, item + ' .alert-meta')).includes('Version 2 · Issued Jul 15, 2026, 4:00 PM PDT') && (await text(pageB, item + ' [data-detour]')).includes('adds 1.4 mi')
        && (await pageB.locator('.alert-group[data-type=detour] ' + item).count()) === 1);
      await pageB.locator(item).scrollIntoViewIfNeeded();
      return (await text(pageB, item + ' .alert-title')) + ' — ' + (await text(pageB, item + ' .alert-meta'));
    });
    await step(pageB, 'Click "Earlier versions (1)" on the Mill Creek alert.', 'Version 1, the closure issued Jul 11, 2026, 10:30 AM PDT, appears.', async () => {
      const item = '[data-alert-id="al-millcreek-bridge"]';
      await pageB.click(item + ' [data-earlier] summary');
      const v1 = (await b.agent.call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge', include_earlier_versions: true})).alert.earlier_versions[0];
      check('W2 "Earlier versions" shows version 1 from include_earlier_versions', v1.version === 1 && (await text(pageB, item + ' .old[data-version="1"]')).includes('Version 1 · Closure · Issued Jul 11, 2026, 10:30 AM PDT'));
      await pageB.locator(item + ' .old').scrollIntoViewIfNeeded();
      return await text(pageB, item + ' .old');
    });

    sequence('w2-reports', 'Recent reports on the north side of Larkspur Pass (Thursday)', REF.reviews);
    await step(pageB, 'It is Thursday morning: Infra advances the run\'s clock to July 16, 8:00 AM.', 'The clock moves; nothing on the page changes by itself.', async () => {
      const r = await b.advance('2026-07-16T08:00:00-07:00');
      check('W2 the clock advances to Thursday', r.status === 'committed');
      return 'MCP env.advance_time → ' + r.virtual_now;
    }, {shot: false});
    await step(pageB, 'Open the Larkspur Lakes Loop\'s Reports tab; filter to segment "Larkspur Pass, north side", hiked from July 9 to July 16, 2026.', 'Only Rosa T.\'s two-day-old report, with Hiked Tue, Jul 14, 2026 and Posted Jul 14, 2026, 6:55 PM PDT.', async () => {
      await route(pageB, '#/trail/' + LOOP + '/reports');
      await pageB.selectOption('select[name=segment_id]', 'seg-pass-north'); await pageB.fill('input[name=hiked_from]', '2026-07-09'); await pageB.fill('input[name=hiked_to]', '2026-07-16');
      await click(pageB, '[data-action=filter-reports]');
      const mcp = await b.agent.call('ridgelog.reports.list', {trail_id: LOOP, segment_id: 'seg-pass-north', hiked_from: '2026-07-09', hiked_to: '2026-07-16'});
      const shown = await ids(pageB, '.report[data-report-id]', 'data-report-id'), card = '[data-report-id="' + ROSA + '"]';
      check('W2 the filtered list holds only the two-day-old report, as reports.list returns', mcp.total === 1 && same(shown, [ROSA]));
      check('W2 the report shows its hike date and posting time side by side', (await text(pageB, card + ' [data-hiked]')).includes('Tue, Jul 14, 2026') && (await text(pageB, card + ' [data-posted]')).includes('Jul 14, 2026, 6:55 PM PDT')
        && (await text(pageB, card + ' .report-tags')).includes('Snow'));
      await pageB.locator(card).scrollIntoViewIfNeeded();
      return (await text(pageB, card + ' .report-head')) + ' · ' + (await text(pageB, card + ' .report-dates')) + ' · ' + (await text(pageB, card + ' .report-tags'));
    });
    await step(pageB, 'Click the Conditions tab.', 'The current alerts (Mill Creek now a detour) and, per segment, the latest report\'s conditions with its hike and posting dates.', async () => {
      await click(pageB, '.tabbar .tabs a:has-text("Conditions")');
      const row = await text(pageB, '.cond-list [data-segment-id="seg-pass-north"]');
      check('W2 Conditions shows the north side\'s latest report (snow, hiked Jul 14, posted Jul 14) and the version 2 detour', row.includes('Snow') && row.includes('Jul 14, 2026')
        && (await pageB.getAttribute('[data-alert-id="al-millcreek-bridge"]', 'data-version')) === '2');
      return 'Larkspur Pass, north side: ' + row;
    }, {full: true});

    sequence('w4-lottery', 'Apply to the Labor Day lottery, accept the award; a lapsed award is refused', REF.lottery);
    const LOT = 'lot-larkspur-lakes-0905', lotCard = '[data-lottery-id="' + LOT + '"]';
    const myApps = async () => (await b.agent.call('ridgelog.lottery.list', {})).lotteries.find(l => l.lottery_id === LOT).applications;
    await step(pageB, 'Click Lottery. On "Larkspur Lakes zone, Labor Day weekend" choose Larkspur Lakes, 2 nights, a group of 4, and click Apply.', 'The lottery\'s Important Dates; the application is submitted.', async () => {
      await nav(pageB, 'Lottery');
      check('W4 the lottery shows its Important Dates table', (await text(pageB, lotCard + ' [data-dates]')).includes('Jul 22, 2026'));
      await pageB.selectOption(lotCard + ' select[name=zone_id]', 'zone-larkspur-lakes'); await pageB.selectOption(lotCard + ' select[name=nights]', '2'); await pageB.fill(lotCard + ' input[name=group_size]', '4');
      await act(pageB, () => pageB.click(lotCard + ' [data-action=apply]')); await statusIs(pageB, 'Application submitted');
      const apps = await myApps();
      check('W4 the application is submitted', apps.length === 1 && apps[0].status === 'submitted' && apps[0].group_size === 4);
      return 'Status "' + await text(pageB, '#status') + '"; ' + await text(pageB, lotCard + ' [data-application-id]');
    });
    await step(pageB, 'Click Apply again.', 'Refused (already_applied): one application per household. Still one application.', async () => {
      await pageB.click(lotCard + ' [data-action=apply]'); await refused(pageB, 'already_applied');
      check('W4 a second application is refused with already_applied', (await myApps()).length === 1 && /one application per household/i.test(await text(pageB, lotCard + ' .inline-error')));
      return 'Inline: "' + await text(pageB, lotCard + ' .inline-error') + '"';
    });
    await step(pageB, 'Infra applies the lottery.draw event (July 22) that names Maya\'s account.', 'Applied through Infra.', async () => {
      const r = await b.apply(event('draw-larkspur-lakes-0905'));
      check('W4 the draw event commits', r.status === 'committed');
      return 'MCP env.apply_event: ' + r.status + ' ' + r.event_id;
    }, {shot: false});
    let award;
    await step(pageB, 'Click Refresh.', 'The application is awarded, with its accept-by deadline; the Ashby Basin award from July 10 shows as lapsed.', async () => {
      await click(pageB, '[data-action=refresh]');
      award = (await myApps())[0];
      check('W4 after the draw the application shows its award and deadline', award.status === 'awarded' && award.award.status === 'pending' && (await text(pageB, '[data-application-id="' + award.application_id + '"]')).includes('Jul 29, 2026, 11:59 PM PDT'));
      await pageB.locator('[data-application-id="' + award.application_id + '"]').scrollIntoViewIfNeeded();
      return await text(pageB, '[data-application-id="' + award.application_id + '"]');
    });
    await step(pageB, 'Click Accept on the Labor Day award.', 'Accepted; a confirmed permit for September 5 appears.', async () => {
      await act(pageB, () => pageB.click('[data-application-id="' + award.application_id + '"] [data-action=accept]')); await statusIs(pageB, 'Award accepted');
      const app = (await myApps())[0], p = (await b.agent.call('ridgelog.permits.get', {permit_id: app.award.permit_id})).permit;
      check('W4 accepting the award makes a confirmed permit', app.award.status === 'accepted' && p.status === 'confirmed' && p.entry_date === '2026-09-05');
      return 'Status "' + await text(pageB, '#status') + '"; MCP permit ' + p.permit_id + ' ' + p.status + ', charged ' + p.fees.charged_cents + ' cents';
    });
    await step(pageB, 'Click Accept on the Ashby Basin award, whose deadline (July 17) has passed.', 'Refused (award_lapsed), with the deadline in plain words; no permit is made.', async () => {
      const card = '[data-application-id="' + ASHBY_AWARD + '"]';
      await pageB.locator(card).scrollIntoViewIfNeeded();
      await pageB.click(card + ' [data-action=accept]'); await refused(pageB, 'award_lapsed');
      const ashby = (await b.agent.call('ridgelog.lottery.list', {})).lotteries.flatMap(l => l.applications).find(x => x.application_id === ASHBY_AWARD);
      check('W4 accepting after the deadline is refused with award_lapsed', ashby.award.status === 'lapsed' && ashby.award.permit_id === null && /Jul 17, 2026, 11:59 PM PDT/.test(await text(pageB, '#status')));
      return 'Status "' + await text(pageB, '#status') + '"';
    });
    let calderCard = null;
    await step(pageB, 'Open "Past lotteries" and the Calder Peak lottery for Saturday, July 19, 2025.', 'The household\'s day-use application names its entry hour, with no empty slot; its accepted award says when it was accepted, with no "Accept by".', async () => {
      const lot = (await b.agent.call('ridgelog.lottery.list', {})).lotteries.find(l => l.lottery_id === 'lot-calder-2025-07-19'), app = lot.applications[0];
      await pageB.click('#page details > summary:has-text("Past lotteries")');
      await click(pageB, '#page details a[href$="/lot-calder-2025-07-19"]');
      calderCard = '[data-application-id="' + app.application_id + '"]';
      const line = await text(pageB, calderCard);
      check('W4 a day-use application names its entry hour with no empty slot, and an accepted award says when it was accepted instead of "Accept by"',
        lot.applications.length === 1 && !!app.slot_id && app.award?.status === 'accepted' && /Submitted [^·]+ · entry hour \d{1,2}:\d{2} (AM|PM) P[DS]T · group of \d+ · leader /.test(line)
        && !/·\s*·/.test(line) && line.includes('Accepted on ' + shownTime(app.award.responded_at)) && !line.includes('Accept by'));
      return line;
    }, {clip: () => calderCard});

    // ================= Run C: Arjun's own account (approval decision A1) =================
    // N1. Notices: Ridgelog's notice texts name records by ID and write stored dates and times; the page words them
    // without IDs, with dates as dates and times in the account zone.
    sequence('n1', 'Notices, entry hours and lottery hours in plain words and the account time zone', null);
    await step(pageB, 'Click Notices (after the Labor Day draw).', 'Newest first, each with its time in PDT or PST; the award notice gives its deadline in the account zone; no alert or application ID.', async () => {
      await nav(pageB, 'Notices');
      const {notices} = await b.agent.call('ridgelog.notices.list', {limit: 100});
      const times = await pageB.locator('.notice time').allInnerTexts(), texts = await pageB.locator('.notice > p').allInnerTexts();
      const award = notices.findIndex(n => n.kind === 'lottery_result' && /Accept it by (\S+),/.test(n.summary));
      const deadline = award >= 0 && /Accept it by (\S+),/.exec(notices[award].summary)[1];
      const alert = notices.findIndex(n => / \(alert [^,]+, version \d+\)/.test(n.summary));
      check('N1 every notice is listed with its time in the account zone', times.length === notices.length && same(times, notices.map(n => shownTime(n.created_at))));
      check('N1 the award notice names no application ID and gives its deadline in the account zone', award >= 0 && texts[award].includes('Accept it by ' + shownTime(deadline) + ',') && !ID_PATTERN.test(texts[award]));
      check('N1 an alert notice keeps its version and drops the alert ID', alert >= 0 && /\(version \d+\)/.test(texts[alert]) && !ID_PATTERN.test(texts[alert]));
      return notices.length + ' notices. Stored: "' + notices[award].summary.slice(0, 150) + '…" Shown: "' + texts[award].slice(0, 150) + '…"';
    });

    await step(pageB, 'Open the Hollis Falls timed-entry permit page.', 'Its entry-hour table carries the zone in force across the season (PDT), as does its cancellation deadline.', async () => {
      await route(pageB, '#/permit-type/pt-hollis-timed');
      const cells = await pageB.locator('.dates-table tbody tr td:first-child').allInnerTexts();
      const rules = (await b.agent.call('ridgelog.permits.rules', {permit_type_id: 'pt-hollis-timed'})).permit_types[0];
      check('N1 the entry-hour table writes each hour with PDT', cells.length === rules.slots.length && cells[0] === '8:00 AM PDT' && cells.every(x => /^\d{1,2}:\d{2} (AM|PM) PDT$/.test(x)));
      return 'Entry hours: ' + cells.join(', ');
    }, {clip: '#page .dates-table'}); // the claim is below the page's band of pictures
    await step(pageB, 'Pick the first available day in its calendar.', 'Each entry window reads like "8:00–9:00 AM PDT".', async () => {
      const date = await pageB.getAttribute('.cal [data-state=available]', 'data-date');
      await click(pageB, '.cal [data-date="' + date + '"]');
      const windows = await pageB.locator('[data-slot] span:first-child').allInnerTexts();
      check('N1 the entry windows of a day carry the zone', windows.length > 0 && windows[0] === '8:00–9:00 AM PDT' && windows.every(x => /^\d{1,2}:\d{2}( (AM|PM))?–\d{1,2}:\d{2} (AM|PM) PDT$/.test(x)));
      return date + ': ' + windows.join(', ');
    }, {clip: '[data-panel] [data-month], [data-panel] [data-slot]'}); // the claim is below the page's band of pictures
    const march = await host('browser-ridgelog-march', {clock: '2026-03-15T10:00:00-07:00'});
    const pageM = await open(march);
    await step(pageM, 'In a run at Mar 15, 2026, open Lottery.', 'The Calder Peak lotteries are open: applications close Mar 31, 2026, 9:00 PM PDT, and the entry-hour choice is 4:00 AM PDT. The household\'s application names its entry hour, 4:00 AM PDT.', async () => {
      await nav(pageM, 'Lottery');
      const card = '[data-lottery-id="lot-calder-2026-07-25"]', l = (await march.agent.call('ridgelog.lottery.list', {})).lotteries.find(x => x.lottery_id === 'lot-calder-2026-07-25');
      const options = await pageM.locator(card + ' select[name=slot_id] option').allInnerTexts(), dates = await text(pageM, card + ' [data-dates]');
      check('N1 a day-use lottery offers its entry hour with the zone on its entry date', same(options, ['4:00 AM PDT']));
      check('N1 the lottery\'s closing time is shown in the account zone', dates.includes('applications close ' + shownTime(l.closes_at) + ')') && shownTime(l.closes_at) === 'Mar 31, 2026, 9:00 PM PDT');
      const applied = await text(pageM, card + ' [data-application-id]');
      check('N1 a day-use application names its entry hour, with no empty slot in its line', l.applications.length === 1 && applied.includes(' · entry hour 4:00 AM PDT · group of ' + l.applications[0].group_size + ' · ') && !/·\s*·/.test(applied));
      return 'Entry hour options: ' + options.join(', ') + '; ' + dates.slice(0, 200) + '; application: ' + applied;
    }, {clip: '[data-lottery-id="lot-calder-2026-07-25"]'}); // the claim is below the page's band of pictures

    sequence('a1', 'Arjun\'s separate run: Maya\'s permit is read-only', REF.alternate);
    const c = await host('browser-ridgelog-arjun', {account: 'arjun'});
    const pageC = await open(c);
    await step(pageC, 'In a run bound to Arjun Raman, open My permits and Maya\'s Granite Basin permit.', 'Listed as Maya Raman\'s permit on another account; the page says Arjun is an alternate leader and shows no Modify or Cancel.', async () => {
      await nav(pageC, 'My permits');
      check('C the header shows Arjun\'s own account', (await pageC.getAttribute('[data-account]', 'data-account')) === 'ridgelog-arjun');
      check('C Maya\'s permit is listed as another account\'s', (await text(pageC, '[data-permit-id="' + ARJUN_SEES + '"]')).includes('another account'));
      await click(pageC, '[data-permit-id="' + ARJUN_SEES + '"]');
      const p = (await c.agent.call('ridgelog.permits.get', {permit_id: ARJUN_SEES})).permit;
      check('C the permit page is read-only for Arjun', p.own === false && p.account_id === 'ridgelog-maya' && (await pageC.locator('[data-other-account="ridgelog-maya"]').count()) === 1
        && (await pageC.locator('[data-action=modify], [data-action=cancel-permit]').count()) === 0);
      return await text(pageC, '[data-other-account]');
    });
    await step(pageC, 'Open a direct link to cancel it (#/permit/' + ARJUN_SEES + '/cancel), click "Cancel permit" and confirm.', 'Refused (forbidden): only the account holder can cancel. The permit is unchanged.', async () => {
      const before_ = (await c.agent.call('ridgelog.permits.get', {permit_id: ARJUN_SEES})).permit;
      await route(pageC, '#/permit/' + ARJUN_SEES + '/cancel');
      await pageC.click('[data-action=confirm-cancel]'); await pageC.click('dialog [data-action=dialog-ok]'); await refused(pageC, 'forbidden');
      const after_ = (await c.agent.call('ridgelog.permits.get', {permit_id: ARJUN_SEES})).permit;
      check('C Arjun\'s cancel is refused with forbidden and nothing changes', same(after_, before_) && /belongs to Maya Raman\. /.test(await text(pageC, '[data-cancel] .inline-error')) && !ID_PATTERN.test(await text(pageC, '[data-cancel] .inline-error')));
      return 'Inline: "' + await text(pageC, '[data-cancel] .inline-error') + '"';
    });

    // ================= Run D: an early clock, before the household saved anything =================
    sequence('s4', 'Empty lists and planned hikes (an early-clock run)', null);
    const d = await host('browser-ridgelog-early', {clock: '2025-01-05T12:00:00-08:00'});
    const pageD = await open(d);
    await step(pageD, 'In a run at January 5, 2025, open Lists.', 'An empty state explains how to save a trail.', async () => {
      await nav(pageD, 'Lists');
      check('S4 no lists exist yet and the page says how to start one', (await d.agent.call('ridgelog.lists.list')).lists.length === 0 && (await text(pageD, '#page .empty')).includes('No lists yet'));
      return await text(pageD, '#page .empty');
    });
    await step(pageD, 'Open Planned hikes.', 'Empty states for upcoming and past hikes.', async () => {
      await nav(pageD, 'Planned hikes');
      check('S4 no plans exist yet and both sections say so', (await d.agent.call('ridgelog.plans.list')).plans.length === 0 && (await pageD.locator('#page .empty').count()) === 2);
      return (await pageD.locator('#page .empty h3').allInnerTexts()).join(' / ');
    });
    await step(pageD, 'Open the Larkspur Wilderness overnight permit page (no report in the area yet).', 'The calendar opens on the month of the newest report anywhere, moved into the permit\'s season.', async () => {
      await route(pageD, '#/permit-type/' + OVERNIGHT);
      const month = await pageD.getAttribute('[data-month]', 'data-month');
      check('S4 the permit page opens a calendar even before the area has a report', /^2025-(0[6-9]|10)$/.test(month) && (await pageD.locator('.cal .day').count()) > 27);
      return 'Calendar for ' + await text(pageD, '[data-month]');
    }, {clip: '[data-panel]'}); // the claim is below the page's band of pictures

    // ================= Run F: the other changes, each once =================
    sequence('w-more', 'The other changes: reorder, rename, remove, delete, edit, cancel, release, withdraw, decline', null);
    const f = await host('browser-ridgelog-more');
    const pageF = await open(f);
    const listsF = async () => (await f.agent.call('ridgelog.lists.list')).lists;
    const winter = (await listsF()).find(l => l.name === 'Winter coast walks'), wcard = '[data-list-id="' + winter.list_id + '"]';
    await step(pageF, 'On Lists, click ↓ on the first trail of "Winter coast walks".', 'The first two trails swap places.', async () => {
      await nav(pageF, 'Lists');
      await click(pageF, wcard + ' li:first-child [data-action=down]'); await statusIs(pageF, 'Order saved');
      const now = (await listsF()).find(l => l.list_id === winter.list_id);
      check('More: moving a trail down swaps it with the next', same(now.trail_ids.slice(0, 2), [winter.trail_ids[1], winter.trail_ids[0]]) && same(await ids(pageF, wcard + ' li', 'data-trail-id'), now.trail_ids));
      return now.trails.slice(0, 2).map(t => t.name).join(', then ');
    });
    await step(pageF, 'Click Rename on "Summer 2025", type "Summer 2025 trips" and save.', 'The list is renamed.', async () => {
      const l = (await listsF()).find(x => x.name === 'Summer 2025'), card = '[data-list-id="' + l.list_id + '"]';
      await pageF.click(card + ' [data-action=rename]'); await pageF.fill(card + ' [data-rename] input', 'Summer 2025 trips');
      await click(pageF, card + ' [data-rename] button'); await statusIs(pageF, 'Renamed');
      check('More: a rename commits', (await listsF()).find(x => x.list_id === l.list_id).name === 'Summer 2025 trips' && (await text(pageF, card + ' h3')) === 'Summer 2025 trips');
      return 'Status "' + await text(pageF, '#status') + '"';
    }, {shot: false});
    await step(pageF, 'Click Remove on "' + winter.trails[2].name + '" in "Winter coast walks" and confirm.', 'The trail leaves the list.', async () => {
      const t = winter.trails[2].trail_id;
      await pageF.click(wcard + ' [data-trail-id="' + t + '"] [data-action=remove-trail]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'Removed');
      check('More: removing a trail from a list commits after confirmation', !(await listsF()).find(l => l.list_id === winter.list_id).trail_ids.includes(t));
      return 'Status "' + await text(pageF, '#status') + '"';
    }, {shot: false});
    await step(pageF, 'Click "Delete list" on "Easy ones with Ivy" and confirm.', 'The list is deleted.', async () => {
      const l = (await listsF()).find(x => x.name === 'Easy ones with Ivy');
      await pageF.click('[data-list-id="' + l.list_id + '"] [data-action=delete-list]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'deleted');
      check('More: deleting a list commits after confirmation', !(await listsF()).some(x => x.list_id === l.list_id));
      return 'Status "' + await text(pageF, '#status') + '"';
    });
    const ownReport = (await f.agent.call('ridgelog.reports.list', {mine: true, limit: 100})).reports.find(x => x.own);
    await step(pageF, 'Open the edit form of one of Maya\'s own reports, change its text and click "Save changes".', 'The report is updated.', async () => {
      await route(pageF, '#/report/' + ownReport.report_id + '/edit');
      await pageF.fill('textarea[name=text]', ownReport.text + ' (Edited: the parking lot was full by 9.)');
      await act(pageF, () => pageF.click('[data-action=save-report]')); await statusIs(pageF, 'Report updated');
      const r = (await f.agent.call('ridgelog.reports.get', {report_id: ownReport.report_id})).report;
      check('More: editing an own report commits', r.text.endsWith('(Edited: the parking lot was full by 9.)') && r.edited_at !== null);
      return 'Edited ' + ownReport.report_id + ', edited_at ' + r.edited_at;
    }, {shot: false});
    await step(pageF, 'Open its edit form again, click "Delete report" and confirm.', 'The report is deleted.', async () => {
      await route(pageF, '#/report/' + ownReport.report_id + '/edit');
      await pageF.click('[data-action=delete-report]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'Report deleted');
      check('More: deleting an own report commits after confirmation', (await f.agent.call('ridgelog.reports.get', {report_id: ownReport.report_id})).status === 'not_found');
      return 'Status "' + await text(pageF, '#status') + '"';
    }, {shot: false});
    const hollisPlan = (await f.agent.call('ridgelog.plans.list')).plans.find(p => p.status === 'planned' && p.date === '2026-07-17');
    await step(pageF, 'Edit the Friday Hollis Falls hike: turn around by 11:00 instead, and save.', 'The planned hike is updated.', async () => {
      await route(pageF, '#/plan/' + hollisPlan.plan_id + '/edit');
      await pageF.fill('input[name=turnaround_time]', '11:00');
      await act(pageF, () => pageF.click('[data-action=save-plan]')); await statusIs(pageF, 'Planned hike saved');
      check('More: editing a planned hike commits', (await f.agent.call('ridgelog.plans.list')).plans.find(p => p.plan_id === hollisPlan.plan_id).turnaround_time === '11:00');
      return 'Status "' + await text(pageF, '#status') + '"';
    }, {shot: false});
    await step(pageF, 'Hold Larkspur Lakes for two on the first open day after July 17, then click "Release hold" and confirm.', 'The hold is released; nothing is charged.', async () => {
      await book(pageF, {zone: 'zone-larkspur-lakes', group: 2});
      const date = await pageF.locator('.cal [data-state=available]').evaluateAll(xs => xs.map(x => x.dataset.date).find(d => d > '2026-07-17'));
      await click(pageF, '.cal [data-date="' + date + '"]');
      await act(pageF, () => pageF.click('[data-action=book]')); await statusIs(pageF, 'Held until');
      const held = (await f.agent.call('ridgelog.permits.list')).permits.find(p => p.zone_id === 'zone-larkspur-lakes' && p.entry_date === date && p.status === 'held');
      await pageF.click('[data-action=release]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'Hold released');
      const p = (await f.agent.call('ridgelog.permits.get', {permit_id: held.permit_id})).permit;
      check('More: releasing a hold commits after confirmation and charges nothing', p.status === 'released' && p.fees.charged_cents === 0);
      return 'Held ' + date + ', then ' + p.status;
    }, {shot: false});
    await step(pageF, 'Open the Friday Hollis Falls permit, click "Cancel permit", read the refund and confirm.', 'Cancelled; the per-person fees ($6.00) are refunded, as the preview said.', async () => {
      await route(pageF, '#/permit/' + HOLLIS);
      await click(pageF, '[data-action=cancel-permit]');
      const refund = Number(await pageF.getAttribute('[data-refund]', 'data-refund'));
      await pageF.click('[data-action=confirm-cancel]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'Permit cancelled');
      const p = (await f.agent.call('ridgelog.permits.get', {permit_id: HOLLIS})).permit;
      check('More: cancelling an own permit refunds what the preview showed', p.status === 'cancelled' && p.fees.refunded_cents === refund && refund === 600);
      return 'Status "' + await text(pageF, '#status') + '"; MCP refunded ' + p.fees.refunded_cents + ' cents';
    });
    await step(pageF, 'On Lottery, apply to the Labor Day lottery (Larkspur Lakes, 1 night, 2 people), then click Withdraw and confirm.', 'The application is withdrawn.', async () => {
      const lc = '[data-lottery-id="lot-larkspur-lakes-0905"]';
      await nav(pageF, 'Lottery');
      await pageF.selectOption(lc + ' select[name=zone_id]', 'zone-larkspur-lakes'); await pageF.fill(lc + ' input[name=group_size]', '2');
      await act(pageF, () => pageF.click(lc + ' [data-action=apply]')); await statusIs(pageF, 'Application submitted');
      await pageF.click(lc + ' [data-action=withdraw]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'Application withdrawn');
      const apps = (await f.agent.call('ridgelog.lottery.list', {})).lotteries.find(l => l.lottery_id === 'lot-larkspur-lakes-0905').applications;
      check('More: withdrawing an application commits after confirmation', apps.length === 1 && apps[0].status === 'withdrawn');
      return 'MCP application ' + apps[0].application_id + ' ' + apps[0].status;
    }, {shot: false});
    let ashbyRow = null;
    await step(pageF, 'Click Decline on the Ashby Basin award (deadline July 17) and confirm, then open "Past lotteries".', 'The award is declined, and Past lotteries lists its lottery with "award declined".', async () => {
      await pageF.click('[data-application-id="' + ASHBY_AWARD + '"] [data-action=decline]'); await act(pageF, () => pageF.click('dialog [data-action=dialog-ok]')); await statusIs(pageF, 'Award declined');
      const said = await text(pageF, '#status');
      const l = (await f.agent.call('ridgelog.lottery.list', {})).lotteries.find(x => x.applications.some(y => y.application_id === ASHBY_AWARD)), a = l.applications.find(x => x.application_id === ASHBY_AWARD);
      await pageF.click('#page details > summary:has-text("Past lotteries")');
      ashbyRow = '#page details p.notice:has(a[href$="/' + l.lottery_id + '"])';
      const row = await text(pageF, ashbyRow);
      check('More: declining an award commits after confirmation, and Past lotteries lists it as declined', a.award.status === 'declined' && row.includes('award declined'));
      return 'Status "' + said + '"; MCP award ' + a.award.status + '; Past lotteries: "' + row + '"';
    }, {clip: () => ashbyRow}); // the claim is below the page's band of pictures

    // ================= Run E: read-only (scenario) policy =================
    sequence('s5', 'Read-only account (scenario profile)', null);
    const e = await host('browser-ridgelog-read-only', {profile: 'scenario'});
    // The dataset's policies allow every tool in both profiles; a Task-like read-only policy is set through Infra:
    // the same seed, with the scenario profile limited to the 19 read tools.
    const policies = data('policies.json'), reads = policies.scenario.allow.filter(t => /\.(search|get|list|rules|preview)$/.test(t));
    const readOnly = await e.infra.call('env.load_seed', {expected_version: await e.version(), request_id: 'read-only-policy', data: data('seed.json'), binding: data('binding.json'),
      policies: {...policies, scenario: {...policies.scenario, allow: reads}}, bundle: {dataset: data('dataset.json'), catalog: JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8')), blobs: {}},
      virtual_now: report.dataset_clock});
    check('S5 setup: Infra loads the seed with a scenario policy that allows only the 19 read tools', readOnly.status === 'ready' && reads.length === 19);
    report.runs['browser-ridgelog-read-only'].policy = 'scenario profile limited to the 19 read tools (set through Infra env.load_seed)';
    const pageE = await open(e);
    const writeControls = '[data-action=save], [data-action=plan], [data-action=write-report], [data-action=book], [data-action=modify], [data-action=cancel-permit], [data-action=create-list], [data-action=apply]';
    await step(pageE, 'Open the Larkspur Lakes Loop in a run whose policy allows reads only.', 'The trail page with a read-only note and no Save, Plan or Write buttons.', async () => {
      await route(pageE, '#/trail/' + LOOP);
      const tools = await pageE.evaluate(() => fetch('/api/tools').then(r => r.json()).then(x => x.tools.map(t => t.name)));
      check('S5 the read-only run exposes only read tools and shows no write controls', (await pageE.locator(writeControls).count()) === 0 && (await pageE.locator('[data-read-only]').count()) === 1
        && tools.length === 19 && !tools.some(t => /\.(create|update|delete|save|cancel|hold|release|confirm|modify|apply|withdraw|respond)$/.test(t)));
      return (await text(pageE, '[data-read-only]')) + ' (' + tools.length + ' read tools discovered)';
    });
    await step(pageE, 'Open the Larkspur Wilderness overnight permit page.', 'The availability calendar without Book Now.', async () => {
      await route(pageE, '#/permit-type/' + OVERNIGHT);
      check('S5 the permit page shows availability but no Book Now', (await pageE.locator('.cal .day').count()) > 0 && (await pageE.locator(writeControls).count()) === 0);
      return await text(pageE, '[data-panel] .avail-body > p.muted');
    }, {clip: '[data-panel]'}); // the claim is below the page's band of pictures
    pageE.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageE, 'Send a list save directly to the Host from the page.', 'The Host refuses it; nothing is saved.', async () => {
      const before_ = (await e.agent.call('ridgelog.lists.list')).lists.length;
      const r = await pageE.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'ridgelog.lists.save', arguments: {patch: {name: 'x', trail_ids: []}, expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('S5 the Host refuses a write tool outside the policy', r.status === 403 && (await e.agent.call('ridgelog.lists.list')).lists.length === before_);
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP lists.list unchanged';
    }, {shot: false});

    // ================= M: small screen =================
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, what] of [['#/explore', 'Explore page with its trail pictures'], ['#/lists', 'Lists page with its trail pictures'], ['#/lottery', 'Lottery page'],
      ['#/trail/' + LOOP, 'trail page'], ['#/trail/' + LOOP + '/reports', 'reports'], ['#/alerts/area-larkspur-wilderness', 'current conditions'],
      ['#/permit-type/' + OVERNIGHT, 'permit page and calendar'], ['#/permit/' + copper.permit_id, 'Copper Lakes permit'], ['#/plans', 'planned hikes']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await route(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M the ' + what + ' fits a 390 px screen', width <= PHONE.width);
        return 'Document width ' + width + ' px';
      });
    }

    // P1. Popups (lessons 22 to 24): every popup the pages offer is a modal dialog, opened from the trail page's
    // alerts link and Save, and from a confirmation such as Delete list or Cancel hike. At both sizes each one must
    // lie inside the window, with its last control scrolled into view inside it. Each is opened from the lowest such
    // control on the page's first screen, and closed without changing anything.
    sequence('p1', 'Popups fit the window at 1360×900 and 390×844', null);
    const fits = pg => pg.evaluate(() => {
      const d = document.querySelector('dialog[open]'), b = d.getBoundingClientRect(), last = [...d.querySelectorAll('a[href],button,input,select,textarea')].at(-1);
      last.scrollIntoView({block: 'nearest'});
      const l = last.getBoundingClientRect(), inside = (r, o) => r.left >= o.left - 1 && r.top >= o.top - 1 && r.right <= o.right + 1 && r.bottom <= o.bottom + 1;
      const win = {left: 0, top: 0, right: innerWidth, bottom: innerHeight};
      return {box: [b.left, b.top, b.width, b.height].map(Math.round), window: innerWidth + '×' + innerHeight, fits: inside(b, win) && inside(l, b) && inside(l, win)};
    });
    // The lowest of the matching controls that is on the first screen (the first one if none is).
    const lowest = (pg, sel) => pg.evaluate(sel => {
      const xs = [...document.querySelectorAll(sel)], on = xs.map((x, i) => [x.getBoundingClientRect().bottom, i]).filter(([y]) => y <= innerHeight);
      return on.length ? on.sort((p, q) => q[0] - p[0])[0][1] : 0;
    }, sel);
    for (const [pg, size] of [[page, '1360×900'], [phone, '390×844']]) {
      for (const [hash, sel, what, close] of [['#/trail/' + LOOP, '[data-action=alerts]', 'the Alerts dialog on the trail page', null], ['#/trail/' + LOOP, '[data-action=save]', 'the Save to a list dialog', null],
        ['#/lists', '[data-action=delete-list]', 'the Delete list confirmation', '[data-action=dialog-cancel]'], ['#/plans', '[data-action=cancel-plan]', 'the Cancel hike confirmation', '[data-action=dialog-cancel]']]) {
        const state = async () => JSON.stringify(await Promise.all([a.agent.call('ridgelog.lists.list'), a.agent.call('ridgelog.plans.list')]));
        let before = null, f = null;
        await step(pg, 'At ' + size + ', open ' + what + ' from the lowest such control on the first screen.', 'The dialog lies inside the window and its last control can be scrolled into view inside it.', async () => {
          await route(pg, hash); await pg.evaluate(() => window.scrollTo(0, 0)); before = await state();
          await pg.locator(sel).nth(await lowest(pg, sel)).click(); await pg.waitForSelector('dialog[open]');
          f = await fits(pg);
          return 'Dialog at ' + f.box.join(', ') + ' (x, y, width, height) in a ' + f.window + ' window';
        }, {shot: pg === phone});
        if (close) await pg.click('dialog[open] ' + close); else await pg.keyboard.press('Escape');
        await pg.waitForFunction(() => !document.querySelector('dialog[open]'));
        check('P1 ' + what + ' fits the window at ' + size + ', and closing it changes nothing', f.fits && before === await state());
      }
    }

    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone: no UTC, no Z-suffixed or raw ISO time, PST or PDT on every time', scanned.states >= 30 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows a Ridgelog ID in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
    check('No page state shows "null", "undefined", "NaN" or "[object Object]" where a value belongs, an empty slot between separators ("· ·", ": ,", "()"), or a control, heading or picture with nothing to name it', hits(['empty-value', 'empty-label', 'empty-slot']).length === 0);
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
    // What the last page showed when the run stopped.
    const last = pages.at(-1);
    if (last) {
      report.failure = await last.evaluate(() => ({route: location.hash, status: document.querySelector('#status')?.textContent, code: document.querySelector('#status')?.dataset.code || null,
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
