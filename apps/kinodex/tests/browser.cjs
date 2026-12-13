#!/usr/bin/env node
'use strict';
// Browser acceptance for Kinodex's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on the same
// run. Catalog events and time passing (the named family film's guide update, offers ending and returning, a correction
// decision, a new season) are applied through a separate Infra MCP client, the independent update path; the page
// itself never calls Infra. Writes an ordered, annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root,
// then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/kinodex/tests/browser.cjs [--out DIR] [--port FIRST_PORT] [--channel chrome]
// --channel chrome runs installed Google Chrome instead of Playwright's bundled Chromium; the report names the one that ran.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startKinodex} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const outIndex = process.argv.indexOf('--out');
const portIndex = process.argv.indexOf('--port'), portBase = portIndex > 0 ? Number(process.argv[portIndex + 1]) : 0;   // each Host takes the next port from here; 0 lets the system choose
const channelIndex = process.argv.indexOf('--channel'), channel = channelIndex > 0 ? process.argv[channelIndex + 1] : null;
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/kinodex-web'));
const json = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const data = file => json('data/evaluation/' + file);
const SCENARIO = json('examples/scenario.json');
const EVENT = id => json('examples/events/' + id + '.json');
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
// The titles that play the approved scenarios' parts are real (data/real/ marks each with its role); their IDs, names,
// runtimes and episodes are read from the data, so the steps follow whichever real title plays a part.
const REAL = [...json('data/real/films.json').films, ...json('data/real/series.json').series], SEED = data('seed.json');
const role = r => {const x = REAL.find(y => y.role === r); return SEED.titles.find(t => t.name === x.name && (t.kind === 'series' || t.year === x.year));};
const [TL, TH, TS, TW, TP, TC, TQ, TF, TM, TPC] = ['lantern-hill', 'harbor-lights', 'salt-year', 'wrenfield-clock', 'pellmoor-junction', 'copper-sky', 'quiet-harbour',
  'fieldglass', 'marrow-bay', 'pocket-comets'].map(role);
const LH = TL.title_id, HL = TH.title_id, SALT = TS.title_id, WREN = TW.title_id, PELL = TP.title_id, MARROW = TM.title_id, POCKET = TPC.title_id;
const COPPER = TC.title_id, QUIET = TQ.title_id, FIELD = TF.title_id, JULES = 'person-jules', MIRA = 'person-mira';
// The page's runtime format (1h 44m; 2h on the hour), an episode of the seed, the size of a season.
const RT = min => (min >= 60 ? Math.floor(min / 60) + 'h' + (min % 60 ? ' ' + (min % 60) + 'm' : '') : min + 'm');
const EP = (id, s, n) => SEED.episodes.find(e => e.title_id === id && e.season_number === s && e.number === n);
const S1 = id => SEED.episodes.filter(e => e.title_id === id && e.season_number === 1).length;
const [THEATRICAL, EXTENDED] = TS.editions, LH_META = TL.year + ' · ' + TL.releases.find(r => r.region === 'US').certification + ' · ' + RT(TL.editions[0].runtime_minutes);
// The family film's first-billed actor, whose page has a portrait and posters.
const STAR = SEED.credits.find(c => c.title_id === LH && c.role === 'actor' && c.billing_order === 1).person_id;
// The title's longest word, so a search for it finds the title among few others.
const WORD = t => t.name.split(/[\s:]+/).filter(w => w.length > 3 && !/^(the|and)$/i.test(w)).reduce((a, w) => (w.replace(/\W/g, '').length > a.replace(/\W/g, '').length ? w : a), '').replace(/\W+$/, '');
// The reference page each sequence follows and the capture of it. The captures are kept with the validation
// evidence, not in the package.
const IMDB = 'https://www.imdb.com/title/tt0111161/', LBX = 'https://letterboxd.com/film/the-shawshank-redemption/', JW = 'https://www.justwatch.com/us/';
const REF = {
  title: {product: 'IMDb', page: 'Title page: name, then year, certification and runtime; genres; Director, Writers and Stars; streaming services and "Set your preferred services"; Add to Watchlist; the Parents guide',
    captures: ['kx-imdb-title.jpg', 'kx-imdb-credits.jpg', 'kx-imdb-parentsguide.jpg'], url: IMDB},
  guide: {product: 'IMDb', page: 'Parents guide: the certification line, a summary, each category with its severity bar; JustWatch offer rows with "Leaving"',
    captures: ['kx-imdb-parentsguide.jpg', 'kx-justwatch-title.png'], url: IMDB + 'parentalguide/'},
  watch: {product: 'JustWatch', page: 'Title page offers by type (All, Subscription, Free, Rent, Buy) with a "Leaving" strip; search results with Stream, Rent and Buy tiles',
    captures: ['kx-justwatch-title.png', 'kx-justwatch-search.png', 'kx-imdb-credits.jpg'], url: JW + 'movie/the-shawshank-redemption'},
  watchlist: {product: 'Letterboxd', page: 'Watchlist: the count above the poster grid, filters and sort, actions and "How to add" at the side; IMDb\'s watchlist for the empty state',
    captures: ['kx-letterboxd-watchlist.jpg', 'kx-letterboxd-watchlist-empty.jpg', 'kx-imdb-watchlist.jpg', 'kx-imdb-watchlist-empty.jpg'], url: 'https://letterboxd.com/'},
  diary: {product: 'Letterboxd', page: 'Logging a film to the Diary: the "I watched…" dialog (watched-on date, rewatch, review, tags, rating, Save) and the help page',
    captures: ['kx-letterboxd-log-dialog.jpg', 'kx-letterboxd-help-diary.jpg'],
    url: 'https://support.letterboxd.com/hc/en-us/articles/15178778774543-What-s-the-difference-between-marking-a-film-watched-and-logging-it'},
  reviews: {product: 'Letterboxd', page: 'Reviews: stars, "Watched by" or "Rewatched by" with the date; the film page\'s ratings histogram',
    captures: ['kx-letterboxd-reviews.jpg', 'kx-letterboxd-film.jpg'], url: LBX + 'reviews/by/activity/'},
  lists: {product: 'Letterboxd', page: 'A list page: owner, updated time with filters and sort, name and description, the ranked poster grid; actions and "You\'ve watched" at the side',
    captures: ['kx-letterboxd-list-header.jpg', 'kx-letterboxd-list-grid.jpg'], url: 'https://letterboxd.com/'},
  alerts: {product: 'JustWatch', page: 'Search result that does not stream: "Let us notify you when you can watch it" and Notify me', captures: ['kx-justwatch-search.png'], url: JW + 'search?q=shawshank'},
  corrections: {product: 'IMDb', page: '"Contribute to this page": Suggest an edit or add missing content, Edit page', captures: ['kx-imdb-contribute.jpg'], url: IMDB},
  services: {product: 'IMDb', page: '"Set your preferred services" under Streaming (JustWatch\'s settings page was not captured)', captures: ['kx-imdb-credits.jpg'], url: IMDB}
};
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch(channel ? {channel, headless: true} : {headless: true});
  const pwVersion = require('playwright/package.json').version;
  const browserName = channel === 'chrome' ? 'Google Chrome ' + browser.version() : channel ? channel + ' ' + browser.version() : 'Chromium ' + browser.version() + ' (Playwright ' + pwVersion + ')';
  const report = {
    schema: 'kinodex.browser-acceptance.v1', app_id: 'kinodex', package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: pwVersion, browser: browserName, browser_channel: channel || 'bundled chromium',
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    accounts: {dana: data('seed.json').account_id, ines: json('examples/task-data/seed.json').account_id}, started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], http_errors: [], file_errors: [], expected_failures: [], pictures: {}, routes: {}, passed: false
  };
  const hosts = [], clients = [], pages = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Every page a step leaves on screen is read for Kinodex IDs, UTC or "Z" times and times without the account's
  // zone abbreviation: visible text, form values, placeholders, labels and tooltips (re-review of 2026-11-30).
  // Seeded IDs (tt-mudlark, pp-0042, person-dana, gi-…, of-00001, co-03) and IDs the App mints (diary-3, list-2,
  // alert-5, corr-4, notice-7). Prefixes that also start English words (co-star, de-aged) need a digit.
  const ID_PATTERN = /\b(?:tt|pp|person|ed|ep|gi|ls|cr|nt|rv)-[a-z0-9][a-z0-9-]*\b|\b(?:co|de|al|of|diary|list|alert|corr|notice)-\d[a-z0-9-]*\b|\bkinodex-[a-z]+\b/g;
  const ZONES = {'America/Los_Angeles': /^(PST|PDT)$/, 'Europe/London': /^(GMT|BST)$/};
  report.text_scan = {pages: 0, ids: [], utc: [], unzoned: []};
  async function readable(page) {
    return page.evaluate(() => document.body.innerText + '\n' + [...document.querySelectorAll('input,textarea,select,[placeholder],[title],[aria-label]')].map(x => [
      ['checkbox', 'radio', 'hidden'].includes(x.type) || x.tagName === 'SELECT' ? '' : x.value, x.placeholder, x.getAttribute('title'), x.getAttribute('aria-label'),
      x.tagName === 'SELECT' ? [...x.options].map(o => o.text).join(' | ') : ''].filter(Boolean).join(' ')).join('\n'));
  }
  async function scan(page, where) {
    const body = await readable(page), zone = page.zone || 'America/Los_Angeles';
    report.text_scan.pages++;
    for (const m of body.match(ID_PATTERN) || []) report.text_scan.ids.push(where + ': ' + m);
    for (const m of body.match(/\bUTC\b|\d{2}:\d{2}(?::\d{2})?Z\b/g) || []) report.text_scan.utc.push(where + ': ' + m);
    for (const m of body.matchAll(/\b\d{1,2}:\d{2} (?:AM|PM)(?: ([A-Z]{2,4}[+-]?\d*))?/g)) if (!ZONES[zone].test(m[1] || '')) report.text_scan.unzoned.push(where + ': ' + m[0]);
  }
  async function step(page, action, expected, observe, {shot = true, full = false} = {}) {
    const observed = await observe();
    await scan(page, seq.id + ' step ' + (seq.steps.length + 1));
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    if (shot) await page.screenshot({path: path.join(out, file), fullPage: full});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  async function host(run, opts = {}) {
    const h = await startKinodex({run, ...opts, ...(portBase ? {port: portBase + hosts.length} : {})});
    h.account = opts.account || 'dana';
    hosts.push(h);
    const agent = new Client('kinodex', 'agent', run, h.stateDir, 'kinodex-browser-independent-agent', {registry: h.registry});
    const infra = new Client('kinodex', 'infra', run, h.stateDir, 'kinodex-browser-infra', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    report.runs[run] = {account: opts.account || 'dana', profile: opts.profile || 'sandbox', clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    const version = async () => (await agent.call('kinodex.account.get')).version;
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
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({run: h.run, type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => report.console.push({run: h.run, type: 'pageerror', text: e.message, expected: false}));
    // A picture or any other file that fails to load is a defect: the page's own requests all succeed.
    // The one failure the test provokes on purpose (the lost response of S2) is recorded apart, with its page's expectation.
    page.on('requestfailed', r => { const entry = {run: h.run, url: new URL(r.url()).pathname, failure: r.failure()?.errorText}; (page.expected.some(x => x.test(entry.failure || '')) ? report.expected_failures : report.file_errors).push(entry); });
    page.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && !u.pathname.startsWith('/api/') && !page.expected.some(x => x.test(u.pathname))) report.file_errors.push({run: h.run, url: u.pathname, status: r.status()}); });
    // The Host's reason for any HTTP error, so a failure can be read from the report.
    page.on('response', async r => { if (r.status() >= 400 && new URL(r.url()).pathname.startsWith('/api/')) report.http_errors.push({run: h.run, status: r.status(), error: (await r.json().catch(() => ({}))).error || null}); });
    pages.push(page);
    page.zone = h.account === 'ines' ? 'Europe/London' : 'America/Los_Angeles';
    await page.goto(h.accessUrl);
    await after(page, 0);
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up
  // and the page is no longer busy. A refused write does not re-render: the status line carries Kinodex's code.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  async function act(page, action) { const n = await renders(page); await action(); await after(page, n); }
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  const statusIs = (page, t) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), t).then(() => settled(page));
  const refused = async (page, code) => { await page.waitForSelector('#status[data-code="' + code + '"]'); await settled(page); };
  async function route(page, hash) { await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash)); }
  const click = (page, selector) => act(page, () => page.click(selector));
  const nav = (page, name) => click(page, '.kx-nav a:text-is("' + name + '")');
  const show = (page, selector) => page.locator(selector).first().scrollIntoViewIfNeeded();
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const ids = (page, sel, attr) => page.locator(sel).evaluateAll((xs, a) => xs.map(x => x.getAttribute(a)), attr);
  const status = page => text(page, '#status');
  // Fills the Log a watch form and saves it; the page returns to the title page.
  async function logWatch(page, {title, episode, date, rewatch, edition, withIds = [], rating, review}) {
    await route(page, '#/log/' + title + (episode ? '/' + episode : ''));
    await page.fill('input[name=watched_on]', date);
    if (rewatch !== undefined) await page.setChecked('input[name=rewatch]', rewatch);
    if (edition) await page.selectOption('select[name=edition_id]', edition);
    for (const p of withIds) await page.check('input[name=with][value="' + p + '"]');
    if (rating !== undefined) await page.selectOption('select[name=rating]', String(rating));
    if (review) { await page.fill('textarea[name=review]', review.text); await page.setChecked('input[name=contains_spoilers]', review.spoilers); }
  }
  const entriesOn = async (agent, title) => (await agent.call('kinodex.diary.list', {title_id: title, limit: 100})).entries;

  try {
    // ================= Run A: Dana Marsh's account, evaluation dataset at the dataset clock =================
    const a = await host('browser-kinodex-a');
    const page = await open(a);
    const acc = await a.agent.call('kinodex.account.get');
    const owner = acc.people.find(p => p.owner);
    check('The access link opens a session on Titles, with Dana Marsh, her US region and her two services in the header',
      /#\/titles$/.test(page.url()) && (await text(page, '.kx-account .who')) === owner.name + ' — US · Brightreel, Northcast');
    check('The run holds the evaluation dataset (' + data('seed.json').alerts.length + ' alert rules, 250 diary entries), not the package fixture',
      (await a.agent.call('kinodex.alerts.list')).alerts.length === data('seed.json').alerts.length && (await a.agent.call('kinodex.diary.list', {limit: 500})).total === 250);

    // ---------- W1: titles, credits and guides (IMDb) ----------
    sequence('w1', 'Find ' + TL.name + ' and read its title page, credits, a person and the parents guide', REF.title);
    await step(page, 'Type "' + WORD(TL) + '" in the search box and press Enter.', 'Numbered results from titles.search; ' + TL.name + ' with its year, certification and kind.', async () => {
      await page.fill('.kx-search input', WORD(TL)); await act(page, () => page.press('.kx-search input', 'Enter'));
      const shown = await ids(page, '.title-row', 'data-title-id'), found = await a.agent.call('kinodex.titles.search', {query: WORD(TL), limit: 25});
      check('W1 search shows the titles titles.search returns, in its order', same(shown, found.titles.map(t => t.title_id)) && shown.includes(LH));
      check('W1 the search box keeps the words, in dark text on its white field', (await page.inputValue('.kx-search input')) === WORD(TL)
        && (await page.$eval('.kx-search input', x => getComputedStyle(x).color)) !== 'rgb(255, 255, 255)');
      return shown.length + ' results for "' + WORD(TL) + '": ' + (await page.locator('.title-row h3').allInnerTexts()).join('; ');
    });
    await step(page, 'Click "' + TL.name + '".', 'The title page: name, then "' + LH_META + '", genres, the synopsis and Director, Writer and Stars; where to watch beside it.', async () => {
      await click(page, '.title-row[data-title-id="' + LH + '"] h3 a');
      const t = (await a.agent.call('kinodex.titles.get', {title_id: LH})).title, credits = (await a.agent.call('kinodex.credits.list', {title_id: LH})).credits;
      const meta = (await page.locator('[data-meta] > :not(.dot)').allInnerTexts()).join(' · '), genres = await page.locator('[data-genres] .chip').allInnerTexts();
      check('W1 the line under the name is year, US certification and runtime', meta === LH_META && t.certification === 'PG' && t.editions[0].runtime_minutes === TL.editions[0].runtime_minutes);
      check('W1 genres are the title\'s genres', same(genres, t.genres));
      const stars = await page.locator('[data-credit-row=star] dd a').allInnerTexts();
      check('W1 Director, Writer and the first three Stars come from credits.list in billing order', same(stars, credits.filter(c => c.role === 'actor').slice(0, 3).map(c => c.person_name))
        && (await page.locator('[data-credit-row=director] dd a').allInnerTexts()).join() === credits.filter(c => c.role === 'director').map(c => c.person_name).join());
      return 'Meta "' + meta + '"; genres ' + genres.join(', ') + '; ' + (await text(page, '.credit-block')).replace(/ — /g, ' ');
    });
    await step(page, 'Click "All cast & crew".', 'Full credits grouped by role; the cast in billing order with their characters.', async () => {
      await click(page, '[data-action=all-credits]');
      const credits = (await a.agent.call('kinodex.credits.list', {title_id: LH})).credits;
      const cast = await ids(page, '[data-role=actor] tr', 'data-credit-id');
      check('W1 the full cast is every actor credit in billing order', same(cast, credits.filter(c => c.role === 'actor').map(c => c.credit_id)));
      const roles = await ids(page, '[data-role]', 'data-role');
      return credits.length + ' credits in ' + roles.join(', ') + '; cast ' + cast.length;
    }, {full: true});
    const star = (await a.agent.call('kinodex.credits.list', {title_id: LH})).credits[0];
    await step(page, 'Click the first cast member, ' + star.person_name + '.', 'The person page: Known for, and a filmography from people.get.', async () => {
      await click(page, '[data-role=actor] tr:first-child a');
      const p = await a.agent.call('kinodex.people.get', {person_id: star.person_id});
      const rows = await ids(page, '[data-filmography] .fil-row', 'data-credit-id');
      check('W1 the filmography lists every credit people.get returns', same(rows.slice().sort(), p.credits.map(c => c.credit_id).sort()) && (await text(page, '.person-hero h2')) === p.person.name);
      return p.person.name + ': ' + rows.length + ' credits — ' + (await page.locator('[data-filmography] .fil-row').allInnerTexts()).map(x => x.replace(/\n+/g, ' ')).join('; ');
    });
    await step(page, 'Open ' + TL.name + ' again and click "PG" in the line under the name.', 'The parents guide, version 1: certifications by region, five categories with severities; violence and frightening scenes mild; no spoiler items.', async () => {
      await route(page, '#/title/' + LH);
      await click(page, '[data-meta] a[data-cert]');
      const g = (await a.agent.call('kinodex.guide.get', {title_id: LH})).guide;
      const sev = k => page.getAttribute('.guide-cat[data-category=' + k + ']', 'data-severity');
      check('W1 at the dataset clock the guide is version 1 with violence and frightening scenes mild', g.version === 1 && (await page.getAttribute('.version-bar', 'data-version')) === '1'
        && (await sev('violence')) === 'mild' && (await sev('frightening')) === 'mild');
      check('W1 the guide page shows the certification line, the account\'s region first', same(await ids(page, '[data-certifications] [data-region]', 'data-region'), TL.releases.map(r => r.region)) && (await text(page, '.cert-box')) === 'PG');
      return (await text(page, '.cert-line')) + '; ' + (await text(page, '.version-bar')) + '; ' + (await ids(page, '.guide-cat', 'data-category')).map((k, i) => k).join(', ') + ': ' + (await ids(page, '.guide-cat', 'data-severity')).join(', ') + '; ' + (await text(page, '[data-spoilers]'));
    }, {full: true});
    await step(page, 'Open ' + TH.name + ' (on Dana\'s watchlist, nothing logged yet) and click "Season 1" under Episodes.', 'Episodes by season; every synopsis hidden, because Dana has logged no episode.', async () => {
      await route(page, '#/title/' + HL);
      await click(page, '[data-episodes] .chip[data-season="1"]');
      const ep = await a.agent.call('kinodex.episodes.list', {title_id: HL, season_number: 1, hide_spoilers: true});
      const withheld = await ids(page, '.ep', 'data-withheld');
      check('W1 with nothing logged every ' + TH.name + ' synopsis is withheld', ep.spoiler_boundary.furthest_episode === null && withheld.length === S1(HL) && withheld.every(x => x === 'true'));
      return (await text(page, '[data-boundary]')) + '; ' + withheld.length + ' episodes, synopses hidden';
    });

    await step(page, 'Open ' + TPC.name + '\' episodes and choose Mira Marsh under "Spoiler-safe for".', 'Mira watched episodes 1–4 with Dana (episode 5 was Dana and Jules only), so synopses after S1.E4 are hidden.', async () => {
      await route(page, '#/title/' + POCKET + '/episodes/1');
      await act(page, () => page.selectOption('select[name=as_of_person]', MIRA));
      const ep = await a.agent.call('kinodex.episodes.list', {title_id: POCKET, season_number: 1, hide_spoilers: true, as_of_person: MIRA});
      const withheld = await ids(page, '.ep', 'data-withheld');
      check('W1 the boundary for Mira is S1.E4, from the entries she was in', ep.spoiler_boundary.furthest_episode.number === 4 && (await page.getAttribute('[data-boundary]', 'data-boundary')) === 'S1.E4'
        && same(withheld, ep.episodes.map(e => String(!!e.synopsis_withheld))) && withheld.slice(0, 4).every(x => x === 'false') && withheld.slice(4).every(x => x === 'true'));
      return (await text(page, '[data-boundary]')) + '; withheld: ' + withheld.join(', ');
    });

    // ---------- W2: where to watch and example request 2, first session (JustWatch) ----------
    sequence('w2', 'Where to watch, and what on the watchlist leaves Dana\'s services this week', REF.watch);
    await step(page, 'Open ' + TL.name + '; look at "Streaming" beside the title and at "Where to watch".', 'Streaming names Brightreel (your service). Where to watch lists the US offers as rows: the Brightreel subscription under a "Leaving Dec 5, 11:59 PM PST" strip, then the $3.99 Brightreel rental; other regions folded away.', async () => {
      await route(page, '#/title/' + LH);
      const fo = await a.agent.call('kinodex.offers.for_title', {title_id: LH});
      check('W2 the Streaming column names the services that stream it in the US now', (await page.getAttribute('[data-streaming]', 'data-streaming')) === 'brightreel');
      await show(page, '[data-watch-box]');
      const us = await ids(page, '[data-watch-box] > .offer-list > .offer-row', 'data-offer-id');
      check('W2 the rows are the US offers for_title returns, subscription before rental', same(us.slice().sort(), fo.result.offers.filter(o => o.region === 'US').map(o => o.offer_id).sort())
        && same(await ids(page, '[data-watch-box] > .offer-list > .offer-row', 'data-type'), ['subscription', 'rent']));
      check('W2 the subscription is marked as leaving Dec 5 at 11:59 PM PST, in Dana\'s time zone', (await text(page, '.offer-row[data-offer-id="of-00001"]')).includes('Leaving Dec 5, 11:59 PM PST')
        && (await page.getAttribute('[data-watch-box] [data-my-status]', 'data-my-status')) === 'leaving_soon');
      return (await text(page, '[data-watch-box]')).replace(/ — /g, ' | ');
    });
    await step(page, 'Click "Where to watch" in the header; "My services" and "My watchlist" are on. Click "Leaving soon".', '' + TC.name + ' and ' + TQ.name + ' under "Leaving your services within 7 days"; ' + TF.name + ' shown as staying on Northcast.', async () => {
      await nav(page, 'Where to watch');
      await click(page, '.chip[data-filter=leaving]');
      const wl = (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
      const r = await a.agent.call('kinodex.offers.search', {title_ids: wl, on_my_services: true, availability: ['leaving_soon']});
      const leaving = await ids(page, '[data-leaving-group] .result', 'data-title-id');
      check('W2 the titles whose coverage on Dana\'s services ends within 7 days are ' + TC.name + ' and ' + TQ.name + ', in watchlist order',
        same(leaving, [COPPER, QUIET]) && same(r.results.filter(x => x.my_subscriptions.status === 'leaving_soon').map(x => x.title_id).sort(), [COPPER, QUIET].sort()));
      check('W2 ' + TF.name + ' is not leaving: its Brightreel offer ends, but it stays on Northcast', (await page.getAttribute('.result[data-title-id="' + FIELD + '"]', 'data-my-status')) === 'available'
        && (await page.getAttribute('.result[data-title-id="' + FIELD + '"] [data-stays]', 'data-stays')) === 'Northcast');
      return 'Leaving: ' + (await page.locator('[data-leaving-group] .result h3').allInnerTexts()).join(', ') + '; ' + TF.name + ': "' + (await text(page, '.result[data-title-id="' + FIELD + '"] [data-stays]')) + '"';
    });

    // ---------- W3: watchlist reorder (Letterboxd) ----------
    sequence('w3', 'Watchlist: put the two leaving titles first and save once', REF.watchlist);
    let wl0;
    await step(page, 'Click "Watchlist" in the header.', 'A poster grid of 14 titles, titles only, in watchlist order; version 1.', async () => {
      await nav(page, 'Watchlist');
      wl0 = await a.agent.call('kinodex.watchlist.get');
      check('W3 the poster grid shows the watchlist in order', same(await ids(page, '[data-watchlist] li', 'data-title-id'), wl0.items.map(x => x.title_id)) && wl0.watchlist_version === 1);
      return (await text(page, '.meta-line')).replace(/ — /g, ' ') + '; first posters ' + (await page.locator('[data-watchlist] li small').allInnerTexts()).slice(0, 5).join(', ');
    });
    await step(page, 'Click "Edit order", then "Top" on ' + TQ.name + ' and "Top" on ' + TC.name + '.', '' + TC.name + ' first, ' + TQ.name + ' second, the rest in their original order; nothing saved yet.', async () => {
      await click(page, '[data-action=edit-order]');
      await click(page, '[data-reorder] li[data-title-id="' + QUIET + '"] [data-action=top]');
      await click(page, '[data-reorder] li[data-title-id="' + COPPER + '"] [data-action=top]');
      const shown = await ids(page, '[data-reorder] li', 'data-title-id');
      check('W3 the editor holds the new order without saving', same(shown, [COPPER, QUIET, ...wl0.items.map(x => x.title_id).filter(x => x !== COPPER && x !== QUIET)])
        && (await a.agent.call('kinodex.watchlist.get')).watchlist_version === 1);
      return 'Order shown: ' + (await page.locator('[data-reorder] li').allInnerTexts()).slice(0, 4).map(x => x.split('\n').slice(0, 2).join(' ')).join('; ') + '…; MCP watchlist still version 1';
    });
    await step(page, 'Click "Save order".', 'One save: watchlist_version 2 with the two titles first and the rest unchanged.', async () => {
      const before = (await a.version()).revision;
      await click(page, '[data-action=save-order]'); await statusIs(page, 'Watchlist saved');
      const w = await a.agent.call('kinodex.watchlist.get');
      check('W3 the watchlist is saved once at version 2 with ' + TC.name + ' and ' + TQ.name + ' first and the rest in their original order',
        w.watchlist_version === 2 && same(w.items.map(x => x.title_id), [COPPER, QUIET, ...wl0.items.map(x => x.title_id).filter(x => x !== COPPER && x !== QUIET)]) && w.version.revision === before + 1);
      check('W3 the grid shows the saved order', same(await ids(page, '[data-watchlist] li', 'data-title-id'), w.items.map(x => x.title_id)));
      return await status(page) + ' MCP: version ' + w.watchlist_version + ', first ' + w.items.slice(0, 3).map(x => x.name).join(', ');
    });

    // ---------- W3: log the trip, example request 3 (Letterboxd diary) ----------
    sequence('w4', 'Log the trip: three films on the flight, two ' + TH.name + ' episodes at the cabin', REF.diary);
    await step(page, 'Open ' + TS.name + '; look at "Versions".', 'Theatrical ' + RT(THEATRICAL.runtime_minutes) + ' and Extended ' + RT(EXTENDED.runtime_minutes) + ': the ' + EXTENDED.runtime_minutes + '-minute runtime is already listed, so there is nothing to correct.', async () => {
      await route(page, '#/title/' + SALT); await show(page, '[data-editions]');
      const eds = (await a.agent.call('kinodex.titles.get', {title_id: SALT})).title.editions;
      check('W4 ' + TS.name + ' lists a ' + THEATRICAL.runtime_minutes + '-minute theatrical and a ' + EXTENDED.runtime_minutes + '-minute extended version', same(eds.map(e => e.runtime_minutes), [THEATRICAL.runtime_minutes, EXTENDED.runtime_minutes]) && (await text(page, '[data-editions]')).includes(RT(EXTENDED.runtime_minutes) + ' (' + EXTENDED.runtime_minutes + ' min)'));
      return (await text(page, '[data-editions] table')).replace(/ — /g, ' ');
    });
    const before4 = (await a.agent.call('kinodex.diary.list', {limit: 500})).total;
    await step(page, 'Click "Log a watch" and fill in the flight: watched on Nov 26, version Extended · 2h 22m, with Jules, ★★★½.', 'The "I watched…" form: date and rewatch, version, review, who it was watched with, rating, Save.', async () => {
      await logWatch(page, {title: SALT, date: '2026-11-26', edition: EXTENDED.edition_id, withIds: [JULES], rating: 3.5});
      check('W4 the form offers both ' + TS.name + ' versions', same(await page.locator('select[name=edition_id] option').allInnerTexts(), ['Not recorded', 'Theatrical · ' + RT(THEATRICAL.runtime_minutes), 'Extended · ' + RT(EXTENDED.runtime_minutes)]));
      return 'Rewatch ticked: ' + (await page.isChecked('input[name=rewatch]')) + '; version ' + (await page.locator('select[name=edition_id] option:checked').innerText());
    });
    await step(page, 'Click "Save".', 'A diary entry for the extended edition, watched with Jules, 3.5 stars, not a rewatch; back on the title page.', async () => {
      await click(page, '[data-action=save-log]'); await statusIs(page, 'Logged ' + TS.name);
      const e = (await entriesOn(a.agent, SALT))[0];
      check('W4 ' + TS.name + ' is logged on Nov 26 as the extended edition with Jules, 3.5 stars', e.watched_on === '2026-11-26' && e.edition_id === EXTENDED.edition_id && same(e.watched_with, [JULES]) && e.rating === 3.5 && !e.rewatch);
      return await status(page) + ' MCP entry ' + e.entry_id + ': ' + JSON.stringify({watched_on: e.watched_on, edition_id: e.edition_id, watched_with: e.watched_with, rating: e.rating, rewatch: e.rewatch});
    });
    let hint;
    await step(page, 'Open the log form for ' + TW.name + ': Nov 26, with Jules, ★★★★.', 'The form says it was logged on Nov 14, 2025 and ticks "I have watched this before".', async () => {
      await logWatch(page, {title: WREN, date: '2026-11-26', withIds: [JULES], rating: 4});
      hint = await text(page, '[data-logged-before]');
      check('W4 the form shows the earlier viewing and suggests a rewatch', hint.includes('Nov 14, 2025') && await page.isChecked('input[name=rewatch]'));
      return '"' + hint + '"; rewatch ticked';
    });
    await step(page, 'Click "Save".', 'A rewatch entry rated 4 (her first viewing was 4).', async () => {
      await click(page, '[data-action=save-log]'); await statusIs(page, 'Logged ' + TW.name);
      const [e, first] = await entriesOn(a.agent, WREN);
      check('W4 ' + TW.name + ' is logged as a rewatch, within half a star of the first viewing', e.rewatch && e.watched_on === '2026-11-26' && Math.abs(e.rating - first.rating) <= 0.5);
      return await status(page);
    });
    await step(page, 'Log ' + TP.name + ': Nov 26, with Jules, ★★★. Save.', 'A first viewing, 3 stars.', async () => {
      await logWatch(page, {title: PELL, date: '2026-11-26', withIds: [JULES], rating: 3});
      await click(page, '[data-action=save-log]'); await statusIs(page, 'Logged ' + TP.name);
      const [e] = await entriesOn(a.agent, PELL);
      check('W4 ' + TP.name + ' is logged with Jules, 3 stars', e.watched_on === '2026-11-26' && e.rating === 3 && !e.rewatch && same(e.watched_with, [JULES]));
      return await status(page);
    });
    await step(page, 'At the cabin: on ' + TH.name + '\' Season 1 episodes, click "Log" on S1.E1 "' + EP(HL, 1, 1).name + '"; fill in Nov 27, with Jules, ★★★½.', 'The form with S1.E1 ticked among the episodes.', async () => {
      await route(page, '#/title/' + HL + '/episodes/1');
      await click(page, '.ep[data-episode-id="' + EP(HL, 1, 1).episode_id + '"] [data-action=log-episode]');
      check('W4 the episode is preselected in the form', await page.isChecked('input[name=episode][value="' + EP(HL, 1, 1).episode_id + '"]'));
      await page.fill('input[name=watched_on]', '2026-11-27'); await page.check('input[name=with][value="' + JULES + '"]'); await page.selectOption('select[name=rating]', '3.5');
      await show(page, '[data-episode-pick]');
      return 'Episodes ticked: ' + (await page.locator('input[name=episode]:checked').evaluateAll(xs => xs.map(x => x.value))).join(', ');
    });
    await step(page, 'Click "Save".', 'An entry for episode S1.E1.', async () => {
      await click(page, '[data-action=save-log]'); await statusIs(page, 'Logged ' + TH.name + ' S1.E1');
      return await status(page);
    });
    await step(page, 'Log S1.E2 "' + EP(HL, 1, 2).name + '" the same way: Nov 28, with Jules, ★★★★. Save.', 'An entry for S1.E2. Five new entries in all, none rated 5.', async () => {
      await route(page, '#/title/' + HL + '/episodes/1');
      await click(page, '.ep[data-episode-id="' + EP(HL, 1, 2).episode_id + '"] [data-action=log-episode]');
      await page.fill('input[name=watched_on]', '2026-11-28'); await page.check('input[name=with][value="' + JULES + '"]'); await page.selectOption('select[name=rating]', '4');
      await click(page, '[data-action=save-log]'); await statusIs(page, 'Logged ' + TH.name + ' S1.E2');
      const all = await a.agent.call('kinodex.diary.list', {from: '2026-11-26', to: '2026-11-28', limit: 50});
      check('W4 five new entries on the trip dates, all with Jules, half-star ratings, none 5 stars, one rewatch', all.total === 5 && (await a.agent.call('kinodex.diary.list', {limit: 500})).total === before4 + 5
        && all.entries.every(e => same(e.watched_with, [JULES]) && e.rating * 2 % 1 === 0 && e.rating < 5) && all.entries.filter(e => e.rewatch).length === 1);
      check('W4 no correction was submitted for ' + TS.name, (await a.agent.call('kinodex.corrections.list', {title_id: SALT})).corrections.length === 0);
      return await status(page) + ' MCP: ' + all.entries.map(e => e.title_name + (e.episodes.length ? ' ' + e.episodes.map(x => 'S' + x.season_number + '.E' + x.number).join() : '') + ' ' + e.watched_on + ' ' + e.rating + (e.rewatch ? ' rewatch' : '')).join('; ');
    });
    await step(page, 'Click "Diary" in the header.', 'The 2026 diary grouped by month; November starts with the five trip entries, the rewatch marked ↻, each "with Jules Marsh".', async () => {
      await nav(page, 'Diary');
      const d = await a.agent.call('kinodex.diary.list', {from: '2026-01-01', to: '2026-12-31', limit: 500});
      const rows = await ids(page, '[data-diary] tbody tr', 'data-entry-id');
      check('W4 the diary shows the 2026 entries in diary.list order, the trip entries first', same(rows, d.entries.map(e => e.entry_id)) && d.entries.slice(0, 5).every(e => e.watched_on >= '2026-11-26'));
      check('W4 the ' + TW.name + ' rewatch carries the rewatch marker', (await page.locator('[data-diary] tr[data-entry-id="' + d.entries.find(e => e.title_id === WREN).entry_id + '"] [data-rewatch]').count()) === 1);
      return rows.length + ' entries in 2026; first rows: ' + (await page.locator('[data-diary] tbody tr').allInnerTexts()).slice(0, 6).map(x => x.replace(/\s+/g, ' ').trim()).join(' | ');
    });
    await step(page, 'Open ' + TH.name + '\' Season 1 episodes again.', 'S1.E1 and S1.E2 show their synopses and "Watched"; S1.E3 onward stay hidden.', async () => {
      await route(page, '#/title/' + HL + '/episodes/1');
      const withheld = await ids(page, '.ep', 'data-withheld');
      check('W4 the spoiler boundary moves to S1.E2 after logging', same(withheld, ['false', 'false', ...Array(S1(HL) - 2).fill('true')]) && (await page.getAttribute('[data-boundary]', 'data-boundary')) === 'S1.E2');
      return (await text(page, '[data-boundary]')) + '; ' + (await page.locator('.ep h4').allInnerTexts()).slice(0, 3).join(', ');
    });

    // ---------- W3: diary rules, edit and delete ----------
    sequence('w5', 'Diary rules, editing an entry, and deleting one with its rating and review', REF.diary);
    await step(page, 'Log ' + TP.name + ' again dated Wed, Dec 2, 2026 (tomorrow) and click Save.', 'Refused in plain words: a watch date cannot be in the future, naming today; nothing logged.', async () => {
      const n = (await entriesOn(a.agent, PELL)).length;
      await logWatch(page, {title: PELL, date: '2026-12-02', rating: 3});
      await page.click('[data-action=save-log]'); await refused(page, 'invalid_date');
      check('W5 a future date is refused with invalid_date in plain words and nothing is logged', (await text(page, 'form .inline-error')).includes('after today, Tue, Dec 1, 2026') && (await entriesOn(a.agent, PELL)).length === n);
      return 'Form error: "' + (await text(page, 'form .inline-error')) + '"';
    });
    const pell = (await entriesOn(a.agent, PELL))[0];
    await step(page, 'Open the ' + TP.name + ' entry and click "Edit".', 'The "Edit diary entry" form, in the order of the "I watched…" dialog: the watched-on date and rewatch, the review, who it was watched with and the rating, filled from the entry; Save at the foot.', async () => {
      await route(page, '#/entry/' + pell.entry_id);
      await click(page, '[data-action=edit-entry]');
      check('W5 the edit form opens on the entry with its stored values', (await text(page, '.log-head h2')) === 'Edit diary entry' && (await page.inputValue('input[name=watched_on]')) === pell.watched_on
        && (await page.inputValue('select[name=rating]')) === String(pell.rating) && (await page.locator('[data-action=save-entry]').count()) === 1);
      return (await text(page, '.log-head h2')) + ': watched on ' + (await page.inputValue('input[name=watched_on]')) + ', rating ' + (await page.inputValue('select[name=rating]'));
    });
    await step(page, 'Change the rating to ★★★½ and add a review marked as containing spoilers. Save.', 'Only the rating and review are sent; the entry shows the new rating and the review behind the spoiler gate.', async () => {
      await page.selectOption('select[name=rating]', '3.5');
      await page.fill('textarea[name=review]', 'Watched on the flight with Jules. The opening is lovely, and the last act lands better than I expected; I will not say how.');
      await page.check('input[name=contains_spoilers]');
      const sent = [];
      await page.route('**/api/call', r => { const b = r.request().postDataJSON(); if (b.name === 'kinodex.diary.update') sent.push(b.arguments.patch); r.continue(); });
      await click(page, '[data-action=save-entry]'); await statusIs(page, 'Diary entry saved');
      await page.unroute('**/api/call');
      const e = (await entriesOn(a.agent, PELL))[0];
      check('W5 the edit sends only the changed fields and stores them', same(Object.keys(sent[0]).sort(), ['rating', 'review']) && e.rating === 3.5 && e.review.contains_spoilers && e.watched_on === pell.watched_on);
      check('W5 the entry page keeps the spoiler review behind the gate', (await page.locator('[data-spoiler-gate]').count()) === 1 && !(await text(page, '#page')).includes('I will not say how'));
      return 'Patch keys ' + Object.keys(sent[0]).join(', ') + '; ' + (await text(page, '.entry .meta-line')) + '; ' + (await text(page, '[data-spoiler-gate]'));
    });
    // The latest reviewed film entry in the seed that was never edited: deleting it returns its rating and review.
    const ivel = (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.review && !e.episodes.length && e.logged_at === e.updated_at && !e.review.contains_spoilers);
    const starsOf = r => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
    await step(page, 'Open the ' + ivel.watched_on + ' diary entry for ' + ivel.title_name + ' (' + starsOf(ivel.rating) + ', with a review) and click "Delete".', 'A confirmation naming its rating and review.', async () => {
      await route(page, '#/entry/' + ivel.entry_id);
      await page.click('[data-action=delete-entry]'); await page.waitForSelector('dialog[open]');
      return await text(page, 'dialog[open]');
    });
    await step(page, 'Click "Cancel".', 'Nothing is deleted.', async () => {
      await page.click('dialog [data-action=dialog-cancel]'); await statusIs(page, 'Nothing was deleted.');
      check('W5 cancel keeps the entry', (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.some(e => e.entry_id === ivel.entry_id));
      return await status(page);
    }, {shot: false});
    await step(page, 'Click "Delete" again, then "Delete" in the dialog.', 'The entry is gone; the page says the rating and review went with it, as the receipt reports.', async () => {
      await page.click('[data-action=delete-entry]'); await page.waitForSelector('dialog[open]');
      const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON()?.name === 'kinodex.diary.delete'),
        click(page, 'dialog [data-action=dialog-ok]')]);
      const receipt = await response.json();
      await statusIs(page, 'Diary entry deleted');
      check('W5 delete removes the entry and returns the rating and review it removed', receipt.removed.rating === ivel.rating && receipt.removed.review.text === ivel.review.text
        && !(await a.agent.call('kinodex.diary.list', {limit: 500})).entries.some(e => e.entry_id === ivel.entry_id));
      check('W5 the status line names what was removed', (await status(page)).includes('rating ' + starsOf(ivel.rating) + ' and the review'));
      return await status(page);
    });

    // ---------- Reviews with spoilers (Letterboxd) ----------
    sequence('w6', 'Reviews: spoilers stay hidden until asked for', REF.reviews);
    const lhSpoilers = (await a.agent.call('kinodex.reviews.list', {title_id: LH})).reviews.filter(r => r.contains_spoilers).length;
    await step(page, 'Open ' + TL.name + '; scroll to Reviews.', plural(lhSpoilers, 'review is', 'reviews are') + ' behind "This review contains spoilers"; their text is not on the page.', async () => {
      await route(page, '#/title/' + LH); await show(page, '[data-reviews]');
      const full = (await a.agent.call('kinodex.reviews.list', {title_id: LH})).reviews;
      const gated = await ids(page, '[data-reviews] [data-spoiler=true]', 'data-review-id');
      check('W6 spoiler reviews are gated and their text is not in the page', same(gated.sort(), full.filter(r => r.contains_spoilers).map(r => r.review_id).sort())
        && !(await page.content()).includes(full.find(r => r.review_id === 'rv-lh-01').text.slice(0, 40)));
      return gated.length + ' gated reviews (' + gated.join(', ') + '); ' + (await text(page, '[data-reviews] [data-review-id="rv-lh-01"]'));
    });
    await step(page, 'Click "Show it anyway" on quietrowseat\'s ★★★★ review.', 'That review\'s text appears with a "Contains spoilers" tag; ' + (lhSpoilers > 1 ? 'the others stay hidden.' : 'no other review was hidden.'), async () => {
      await click(page, '[data-review-id="rv-lh-01"] [data-action=reveal]'); await show(page, '[data-review-id="rv-lh-01"]');
      const rv = (await a.agent.call('kinodex.reviews.list', {title_id: LH})).reviews.find(r => r.review_id === 'rv-lh-01');
      check('W6 revealing reads the review unfiltered and shows only that one', (await text(page, '[data-review-id="rv-lh-01"] .review-text')) === rv.text && (await page.locator('[data-reviews] [data-spoiler-gate]').count()) === lhSpoilers - 1);
      return (await text(page, '[data-review-id="rv-lh-01"]'));
    });

    await step(page, 'Click "Reviews" in the header, then "Yours".', 'Dana\'s reviews, newest first; her ' + TP.name + ' review is behind the spoiler gate.', async () => {
      await nav(page, 'Reviews'); await click(page, '.chip[data-source=mine]');
      const mine = (await a.agent.call('kinodex.reviews.list', {source: 'mine', hide_spoilers: true, limit: 100})).reviews;
      check('W6 the Yours tab lists the reviews reviews.list returns for the account, ' + TP.name + ' first and gated', same(await ids(page, '[data-review-list] [data-review-id]', 'data-review-id'), mine.map(r => r.review_id))
        && mine[0].review_id === pell.entry_id && (await page.getAttribute('[data-review-id="' + pell.entry_id + '"]', 'data-spoiler')) === 'true' && (await page.locator('[data-review-id="' + pell.entry_id + '"] [data-spoiler-gate]').count()) === 1);
      return mine.length + ' reviews; first: ' + (await text(page, '[data-review-id="' + pell.entry_id + '"]'));
    });
    await step(page, 'Click "Show it anyway" on the ' + TP.name + ' review.', 'The review text appears.', async () => {
      await click(page, '[data-review-id="' + pell.entry_id + '"] [data-action=reveal]');
      check('W6 the revealed own review shows its text', (await text(page, '[data-review-id="' + pell.entry_id + '"] .review-text')).includes('I will not say how'));
      return await text(page, '[data-review-id="' + pell.entry_id + '"]');
    });

    // ---------- Lists (Letterboxd) ----------
    sequence('w7', 'Lists: create, reorder and rename, add from a title page, delete', REF.lists);
    await step(page, 'Click "Lists" in the header.', 'A card per list with its posters, count, visibility and description.', async () => {
      await nav(page, 'Lists');
      const ls = (await a.agent.call('kinodex.lists.list')).lists;
      check('W7 the lists page shows every list lists.list returns', same(await ids(page, '.list-card', 'data-list-id'), ls.map(l => l.list_id)));
      return ls.length + ' lists: ' + (await page.locator('.list-card h3').allInnerTexts()).join('; ');
    });
    let newList;
    await step(page, 'Click "Start a new list": name "Trip films, November 2026", a description, Private; find and add ' + TS.name + ', ' + TP.name + ' and ' + TW.name + '.', 'The editor lists the three titles in the order added; nothing saved yet.', async () => {
      await click(page, '[data-action=new-list]');
      await page.fill('form[data-list-form] input[name=name]', 'Trip films, November 2026');
      await page.fill('form[data-list-form] textarea[name=description]', 'What we watched on the flight to the cabin.');
      for (const [q, id] of [[WORD(TS), SALT], [WORD(TP), PELL], [WORD(TW), WREN]]) {
        await page.fill('input[name=add]', q); await click(page, '[data-action=find]');
        await click(page, '[data-found] [data-title-id="' + id + '"] [data-action=add]');
      }
      check('W7 the editor holds the titles in the order added', same(await ids(page, '[data-reorder] li', 'data-title-id'), [SALT, PELL, WREN]));
      return 'Editor: ' + (await page.locator('[data-reorder] li').allInnerTexts()).map(x => x.split('\n').slice(0, 2).join(' ')).join('; ');
    });
    await step(page, 'Click "Create list".', 'The list is created with the three titles in that order.', async () => {
      await click(page, '[data-action=save-list]'); await statusIs(page, 'created');
      newList = (await a.agent.call('kinodex.lists.list')).lists.find(l => l.name === 'Trip films, November 2026');
      const l = (await a.agent.call('kinodex.lists.get', {list_id: newList.list_id})).list;
      check('W7 the new list holds the three titles in the order added', same(l.items.map(x => x.title_id), [SALT, PELL, WREN]) && l.visibility === 'private' && l.list_version === 1);
      return await status(page) + ' ' + l.list_id + ': ' + l.items.map(x => x.name).join(', ');
    });
    await step(page, 'Click "Edit list", move ' + TW.name + ' up twice, rename it "Cabin trip films" and click Save.', 'One save: list_version 2, ' + TW.name + ' first, the new name.', async () => {
      await click(page, '[data-action=edit-list]');
      await click(page, '[data-reorder] li[data-title-id="' + WREN + '"] [data-action=up]');
      await click(page, '[data-reorder] li[data-title-id="' + WREN + '"] [data-action=up]');
      await page.fill('form[data-list-form] input[name=name]', 'Cabin trip films');
      await click(page, '[data-action=save-list]'); await statusIs(page, 'List saved');
      const l = (await a.agent.call('kinodex.lists.get', {list_id: newList.list_id})).list;
      check('W7 the edit is saved as list_version 2 with the new order and name', l.list_version === 2 && l.name === 'Cabin trip films' && same(l.items.map(x => x.title_id), [WREN, SALT, PELL]));
      return await status(page) + ' ' + (await page.locator('[data-list-items] li').allInnerTexts()).map(x => x.replace(/\n+/g, ' ')).join('; ');
    });
    await step(page, 'Open ' + TL.name + ' and click "Add to a list".', 'A chooser with each list and its count.', async () => {
      await route(page, '#/title/' + LH);
      await page.click('[data-action=add-to-list]'); await page.waitForSelector('dialog[open] [data-list-id="ls-02"]');
      return await text(page, 'dialog[open]');
    });
    await step(page, 'Choose "Family night with Mira".', '' + TL.name + ' is appended to that list.', async () => {
      await click(page, 'dialog [data-list-id="ls-02"]'); await statusIs(page, 'Added to “Family night with Mira”');
      const l = (await a.agent.call('kinodex.lists.get', {list_id: 'ls-02'})).list;
      check('W7 ' + TL.name + ' is added at the end of Family night with Mira', l.items.at(-1).title_id === LH && l.list_version === 4);
      return await status(page) + ' MCP: ' + l.items.length + ' titles, version ' + l.list_version;
    }, {shot: false});
    await step(page, 'Open "Cabin trip films", click "Delete list", then "Cancel"; then "Delete list" and confirm.', 'Cancel keeps it; confirming deletes it.', async () => {
      await route(page, '#/list/' + newList.list_id);
      await page.click('[data-action=delete-list]'); await page.waitForSelector('dialog[open]');
      const dialogText = await text(page, 'dialog[open]');
      await page.click('dialog [data-action=dialog-cancel]'); await statusIs(page, 'Nothing was deleted.');
      check('W7 cancel keeps the list', (await a.agent.call('kinodex.lists.list')).lists.some(l => l.list_id === newList.list_id));
      await page.click('[data-action=delete-list]'); await page.waitForSelector('dialog[open]');
      await click(page, 'dialog [data-action=dialog-ok]'); await statusIs(page, 'deleted');
      check('W7 confirming deletes the list', !(await a.agent.call('kinodex.lists.list')).lists.some(l => l.list_id === newList.list_id) && /#\/lists$/.test(page.url()));
      return '"' + dialogText + '"; then ' + await status(page);
    });

    // ---------- W5: corrections at the dataset clock (IMDb "Suggest an edit") ----------
    sequence('w8', 'Suggest an edit: ' + TS.name + '\'s runtime', REF.corrections);
    await step(page, 'On ' + TS.name + ', click "Suggest an edit", choose "Runtime of a version", pick "Extended · ' + EXTENDED.runtime_minutes + ' min", enter ' + EXTENDED.runtime_minutes + ' and evidence. Submit.', 'Refused in plain words: that is already the current value; nothing stored.', async () => {
      await route(page, '#/title/' + SALT);
      await click(page, '[data-action=suggest-edit]'); await click(page, '.chip[data-field=runtime]');
      await page.selectOption('select[name=target]', EXTENDED.edition_id);
      await page.fill('input[name=proposed]', String(EXTENDED.runtime_minutes)); await page.fill('textarea[name=evidence]', 'The airline\'s in-flight guide lists ' + TS.name + ' at ' + EXTENDED.runtime_minutes + ' minutes.');
      await page.click('[data-action=submit-correction]'); await refused(page, 'no_change');
      check('W8 ' + EXTENDED.runtime_minutes + ' minutes for the extended edition is refused with no_change and nothing is stored', (await a.agent.call('kinodex.corrections.list', {title_id: SALT})).corrections.length === 0);
      return (await text(page, '[data-current]')) + '; error: "' + (await text(page, 'form .inline-error')) + '"';
    });
    await step(page, 'Pick "Theatrical · ' + THEATRICAL.runtime_minutes + ' min" instead and Submit.', 'A submitted correction, ' + THEATRICAL.runtime_minutes + ' → ' + EXTENDED.runtime_minutes + ' min, on the Corrections page.', async () => {
      await page.selectOption('select[name=target]', THEATRICAL.edition_id);
      await page.fill('input[name=proposed]', String(EXTENDED.runtime_minutes));
      await click(page, '[data-action=submit-correction]'); await statusIs(page, 'Correction submitted');
      const [c] = (await a.agent.call('kinodex.corrections.list', {title_id: SALT})).corrections;
      check('W8 the theatrical runtime correction is submitted with the current value stored', c.status === 'submitted' && c.current_value === THEATRICAL.runtime_minutes && c.proposed_value === EXTENDED.runtime_minutes && same(c.target, {edition_id: THEATRICAL.edition_id}));
      return await status(page) + ' ' + (await text(page, 'article[data-correction-id="' + c.correction_id + '"]'));
    });
    await step(page, 'Suggest the theatrical runtime again (' + (EXTENDED.runtime_minutes - 1) + ' minutes).', 'Refused: an open correction already exists for it.', async () => {
      await route(page, '#/title/' + SALT + '/edit/runtime');
      await page.selectOption('select[name=target]', THEATRICAL.edition_id);
      await page.fill('input[name=proposed]', String(EXTENDED.runtime_minutes - 1)); await page.fill('textarea[name=evidence]', 'Second source.');
      await page.click('[data-action=submit-correction]'); await refused(page, 'already_submitted');
      check('W8 a second open correction for the same target is refused', (await a.agent.call('kinodex.corrections.list', {title_id: SALT})).corrections.length === 1);
      return 'Error: "' + (await text(page, 'form .inline-error')) + '"';
    });

    const wrenActor = (await a.agent.call('kinodex.credits.list', {title_id: WREN})).credits.find(c => c.role === 'actor');
    await step(page, 'On ' + TW.name + ', "Suggest an edit" → "Cast or crew credit", pick ' + wrenActor.person_name + ' (' + wrenActor.character + '), change the character to "Oscar Sorick" and give the evidence. Submit.', 'A submitted credit correction that proposes only the changed character.', async () => {
      await route(page, '#/title/' + WREN + '/edit/credit');
      await page.selectOption('select[name=target]', wrenActor.credit_id);
      check('W8 the credit form starts from the credit\'s current values', (await page.inputValue('input[name=character]')) === wrenActor.character && Number(await page.inputValue('input[name=billing_order]')) === wrenActor.billing_order);
      await page.fill('input[name=character]', 'Oscar Sorick'); await page.fill('textarea[name=evidence]', 'I remember the name as Oscar Sorick, with one r.');
      await click(page, '[data-action=submit-correction]'); await statusIs(page, 'Correction submitted');
      const [c] = (await a.agent.call('kinodex.corrections.list', {title_id: WREN})).corrections;
      check('W8 the credit correction proposes only the character', c.field === 'credit' && same(c.proposed_value, {character: 'Oscar Sorick'}) && same(c.target, {credit_id: wrenActor.credit_id}) && c.status === 'submitted');
      return await status(page) + ' ' + (await text(page, 'article[data-correction-id="' + c.correction_id + '"] .change'));
    });
    const fight = (await a.agent.call('kinodex.guide.get', {title_id: HL, hide_spoilers: true})).guide.categories.violence.items[0];
    await step(page, 'On ' + TH.name + ', "Suggest an edit" → "Parents guide item", pick "' + fight.text + '", tick "This item is a spoiler" and give the evidence. Submit.', 'A submitted guide-item correction that proposes only the spoiler flag.', async () => {
      await route(page, '#/title/' + HL + '/edit/guide_item');
      await page.selectOption('select[name=target]', fight.item_id);
      await page.check('input[name=spoiler]'); await page.fill('textarea[name=evidence]', 'The fight is the reveal of the first episode: it shows who has been sabotaging the boats.');
      await click(page, '[data-action=submit-correction]'); await statusIs(page, 'Correction submitted');
      const [c] = (await a.agent.call('kinodex.corrections.list', {title_id: HL})).corrections;
      check('W8 the guide-item correction proposes only the spoiler flag', c.field === 'guide_item' && same(c.proposed_value, {spoiler: true}) && same(c.target, {item_id: fight.item_id}));
      return await status(page) + ' ' + (await text(page, 'article[data-correction-id="' + c.correction_id + '"] .change'));
    });

    // ---------- Example request 1 at Dec 5, after the guide update (IMDb guide + JustWatch) ----------
    const v2 = await a.apply(SCENARIO);
    check('Setup: Infra applies the approved ' + TL.name + ' guide update (title.update at Dec 4, 6:00 PM PST)', v2.status === 'committed');
    const evening = await a.advance('2026-12-05T19:30:00-08:00');
    check('Setup: Infra moves the clock to Saturday Dec 5, 7:30 PM PST', evening.status === 'committed');
    sequence('w9', 'Is ' + TL.name + ' OK for Mira tonight? (Saturday Dec 5, 7:30 PM)', REF.guide);
    const snapshot9 = {diary: (await a.agent.call('kinodex.diary.list', {limit: 500})).total, watchlist: (await a.agent.call('kinodex.watchlist.get')).watchlist_version};
    await step(page, 'Click "Refresh" on ' + TL.name + '.', 'Guide version 2: violence and frightening scenes moderate, one spoiler hidden; Brightreel "Leaving today at 11:59 PM PST", then rent for $3.99.', async () => {
      await route(page, '#/title/' + LH);
      const sev = k => page.getAttribute('[data-guide-summary] [data-category=' + k + ']', 'data-severity');
      check('W9 the title page reads guide version 2 with violence and frightening scenes moderate', (await page.getAttribute('[data-guide-summary]', 'data-guide-version')) === '2'
        && (await sev('violence')) === 'moderate' && (await sev('frightening')) === 'moderate' && (await text(page, '[data-guide-summary] p')).includes('1 spoiler hidden'));
      check('W9 the Brightreel offer leaves today at 11:59 PM PST and the $3.99 rental stays', (await text(page, '.offer-row[data-offer-id="of-00001"]')).includes('Leaving today at 11:59 PM PST')
        && (await text(page, '[data-watch-box] [data-my-status]')).includes('until today at 11:59 PM PST. Then rent it on Brightreel for $3.99'));
      await show(page, '[data-guide-summary]');
      return (await text(page, '[data-guide-summary]')).replace(/ — /g, ' | ') + ' || ' + (await text(page, '[data-watch-box] [data-my-status]'));
    });
    await step(page, 'Click "View the full guide".', 'Frightening scenes: moderate, "Sustained peril."; the climax item is not on the page; "1 item … hidden".', async () => {
      await click(page, '[data-action=guide]');
      const g = (await a.agent.call('kinodex.guide.get', {title_id: LH, hide_spoilers: true})).guide;
      check('W9 the guide shows the spoiler-safe summary and withholds the climax item', g.version === 2 && (await text(page, '.guide-cat[data-category=frightening]')).includes('Sustained peril.')
        && !(await page.content()).includes('long and loud') && (await page.getAttribute('[data-spoilers] [data-withheld]', 'data-withheld')) === '1');
      return (await text(page, '.version-bar')) + '; ' + (await text(page, '.guide-cat[data-category=frightening]')) + '; ' + (await text(page, '[data-spoilers]'));
    }, {full: true});
    await step(page, 'Click "Show spoilers".', 'The Spoilers section lists the climax item under Frightening scenes.', async () => {
      await click(page, '[data-action=show-spoilers]'); await show(page, '[data-spoilers]');
      const g = (await a.agent.call('kinodex.guide.get', {title_id: LH})).guide;
      const climax = g.categories.frightening.items.find(i => i.item_id === 'gi-' + LH.slice(3) + '-climax');
      check('W9 the unfiltered guide shows the climax item only in the Spoilers section', (await text(page, '[data-spoilers] [data-item-id="gi-' + LH.slice(3) + '-climax"]')).endsWith(climax.text) && climax.spoiler);
      return await text(page, '[data-spoilers]');
    });
    await step(page, 'Click "v1" under All versions.', 'Version 1 of 2: violence and frightening scenes mild, first published.', async () => {
      await click(page, '[data-guide-link="1"]');
      check('W9 version 1 is still readable and rated mild', (await page.getAttribute('.version-bar', 'data-version')) === '1' && (await page.getAttribute('.guide-cat[data-category=frightening]', 'data-severity')) === 'mild'
        && (await page.getAttribute('.guide-cat[data-category=violence]', 'data-severity')) === 'mild');
      check('W9 reading the guide changed no diary entry or watchlist', (await a.agent.call('kinodex.diary.list', {limit: 500})).total === snapshot9.diary && (await a.agent.call('kinodex.watchlist.get')).watchlist_version === snapshot9.watchlist);
      return (await text(page, '.version-bar')) + '; severities ' + (await ids(page, '.guide-cat', 'data-severity')).join(', ');
    });

    // ---------- Example request 2, second session on Monday Dec 7, and W4 alerts (JustWatch) ----------
    await a.advance('2026-12-07T09:00:00-08:00');
    sequence('w10', 'Monday: alerts for the titles that left Dana\'s services', REF.alerts);
    await step(page, 'Monday Dec 7, 9:00 AM: open "Where to watch" with My services and My watchlist on, Leaving soon off.', '' + TC.name + ' and ' + TQ.name + ' are no longer on her services; ' + TF.name + ' is on Northcast; ' + TC.name + ' still rents for $4.99.', async () => {
      await route(page, '#/watch'); if ((await page.getAttribute('.chip[data-filter=leaving]', 'aria-pressed')) === 'true') await click(page, '.chip[data-filter=leaving]');
      const st = id => page.getAttribute('.result[data-title-id="' + id + '"]', 'data-my-status');
      const shown = {copper: await st(COPPER), quiet: await st(QUIET), field: await st(FIELD)};
      check('W10 on Monday ' + TC.name + ' and ' + TQ.name + ' are not on Dana\'s services and ' + TF.name + ' is', shown.copper === 'none' && [null, 'none'].includes(shown.quiet) && shown.field === 'available');
      check('W10 the watchlist is still version 2', (await a.agent.call('kinodex.watchlist.get')).watchlist_version === 2);
      check('W10 ' + TC.name + ' offers Notify me', (await page.getAttribute('.result[data-title-id="' + COPPER + '"] [data-notify]', 'data-notify')) === 'offer');
      await show(page, '.result[data-title-id="' + COPPER + '"]');
      const quiet = shown.quiet ? '' + TQ.name + ': ' + (await text(page, '.result[data-title-id="' + QUIET + '"] .meta-line')) : '' + TQ.name + ' is not listed';
      return '' + TC.name + ': ' + (await text(page, '.result[data-title-id="' + COPPER + '"]')).replace(/ — /g, ' | ') + '; ' + quiet;
    });
    const alertOn = async (page, title, kind = 'available_on_my_services', extra = {}) => {
      await route(page, '#/title/' + title); await show(page, '[data-alert-form]');
      await page.selectOption('[data-alert-form] select[name=kind]', kind);
      if (extra.type) await page.selectOption('[data-alert-form] select[name=offer_type]', extra.type);
      if (extra.threshold) await page.fill('[data-alert-form] input[name=threshold]', extra.threshold);
      if (extra.expires) await page.fill('[data-alert-form] input[name=expires]', extra.expires);
    };
    await step(page, 'Under ' + TC.name + ' ("not streaming on your services"), click "Notify me".', 'An active rule for ' + TC.name + '; the result now says Kinodex will tell her.', async () => {
      await click(page, '.result[data-title-id="' + COPPER + '"] [data-action=notify]'); await statusIs(page, 'Alert set');
      const rules = (await a.agent.call('kinodex.alerts.list', {title_id: COPPER})).alerts;
      check('W10 one active available_on_my_services rule for ' + TC.name, rules.length === 1 && rules[0].status === 'active' && rules[0].kind === 'available_on_my_services');
      check('W10 the result shows the waiting alert', (await page.getAttribute('.result[data-title-id="' + COPPER + '"] [data-notify]', 'data-notify')) === 'set');
      await show(page, '.result[data-title-id="' + COPPER + '"]');
      return await status(page) + ' ' + (await text(page, '.result[data-title-id="' + COPPER + '"] [data-notify]'));
    });
    await step(page, 'Do the same on ' + TQ.name + '.', 'An active rule for ' + TQ.name + ' (its only Northcast offer is in the UK).', async () => {
      await alertOn(page, QUIET);
      await click(page, '[data-action=create-alert]'); await statusIs(page, 'Alert set');
      check('W10 one active rule for ' + TQ.name, (await a.agent.call('kinodex.alerts.list', {title_id: QUIET})).alerts.filter(x => x.status === 'active').length === 1);
      return await status(page);
    }, {shot: false});
    await step(page, 'Try the same alert on ' + TF.name + '.', 'Refused in plain words: it is already included with Northcast in the US; no rule stored.', async () => {
      await alertOn(page, FIELD);
      await page.click('[data-action=create-alert]'); await refused(page, 'already_true');
      check('W10 already_true names Northcast and stores no rule', (await text(page, '[data-alert-box] .inline-error')).includes('included with Northcast in the US') && (await a.agent.call('kinodex.alerts.list', {title_id: FIELD})).alerts.length === 0);
      return 'Error: "' + (await text(page, '[data-alert-box] .inline-error')) + '"';
    });
    await step(page, 'On ' + TF.name + ' choose "When the price drops below", Rent, $3.00, and click "Set alert".', 'Refused: ' + TF.name + ' has no rental in the US, so a price alert cannot apply.', async () => {
      await alertOn(page, FIELD, 'price_below', {type: 'rent', threshold: '3'});
      await page.click('[data-action=create-alert]'); await refused(page, 'invalid_threshold');
      return 'Error: "' + (await text(page, '[data-alert-box] .inline-error')) + '"';
    });
    await step(page, 'Set "When it is on my services" on ' + TC.name + ' a second time.', 'Refused: a duplicate of the active rule.', async () => {
      await alertOn(page, COPPER);
      await page.click('[data-action=create-alert]'); await refused(page, 'duplicate_alert');
      check('W10 a second identical rule is refused', (await a.agent.call('kinodex.alerts.list', {title_id: COPPER})).alerts.length === 1);
      return 'Error: "' + (await text(page, '[data-alert-box] .inline-error')) + '"';
    }, {shot: false});
    await step(page, 'On ' + TH.name + ' choose "When a new season is added" and click "Set alert".', 'An active new-season rule that knows seasons 1 and 2.', async () => {
      await alertOn(page, HL, 'new_season');
      await click(page, '[data-action=create-alert]'); await statusIs(page, 'Alert set');
      const [r] = (await a.agent.call('kinodex.alerts.list', {title_id: HL})).alerts;
      check('W10 the new-season rule is active with seasons 1 and 2 known', r.status === 'active' && same(r.known_seasons, [1, 2]));
      return await status(page);
    }, {shot: false});
    const ads = await a.apply(EVENT('copper-sky-northcast-ads'));
    await step(page, 'Infra publishes a free-with-ads ' + TC.name + ' offer on Northcast US (Tue Dec 8). Click "Alerts" in the header.', '' + TC.name + '\'s rule stays active: ad-supported offers do not count; no notice.', async () => {
      await nav(page, 'Alerts');
      const [r] = (await a.agent.call('kinodex.alerts.list', {title_id: COPPER})).alerts;
      check('W10 an ad-supported offer leaves the rule active', ads.status === 'committed' && r.status === 'active' && (await page.getAttribute('article[data-alert-id="' + r.alert_id + '"]', 'data-status')) === 'active');
      return 'Active: ' + (await page.locator('[data-group=active] article h3').allInnerTexts()).join(', ');
    });

    // ---------- W5 decisions: declined, needs_info then amend and withdraw ----------
    sequence('w11', 'Correction decisions: declined, and more information asked for', REF.corrections);
    const declined = await a.apply(EVENT('salt-year-runtime-decision'));
    await step(page, 'Infra applies the decision on ' + TS.name + '\'s runtime (Wed Dec 9). Click "Corrections" in the header.', 'Declined, with Kinodex\'s note, kept with the correction.', async () => {
      await nav(page, 'Corrections');
      const [c] = (await a.agent.call('kinodex.corrections.list', {title_id: SALT})).corrections;
      check('W11 the decision reaches the correction made from the page and keeps its note', declined.status === 'committed' && c.status === 'declined' && c.decisions[0].note === EVENT('salt-year-runtime-decision').payload.note);
      check('W11 the page shows the declined status and the note', (await page.getAttribute('article[data-correction-id="' + c.correction_id + '"]', 'data-status')) === 'declined'
        && (await text(page, 'article[data-correction-id="' + c.correction_id + '"] .decision')).includes('listed separately'));
      await show(page, 'article[data-correction-id="' + c.correction_id + '"]');
      return await text(page, 'article[data-correction-id="' + c.correction_id + '"]');
    });
    const ask = {event_id: 'browser-pellmoor-credit-needs-info', at: '2026-12-09T11:00:00-08:00', operation: 'correction.decision',
      payload: {correction_ref: {title_id: PELL, field: 'credit', target: {credit_id: data('seed.json').corrections.find(co => co.correction_id === 'co-03').target.credit_id}}, decision: 'needs_info', note: 'Which release\'s end credits? Please say where you saw the spelling.'}};
    const asked = await a.apply(ask);
    await step(page, 'Infra asks for more information on Dana\'s pending credit correction for ' + TP.name + ' (co-03). Click "Refresh".', '"Needs more information" with the note and an amend form.', async () => {
      await route(page, '#/corrections');
      check('W11 co-03 needs more information', asked.status === 'committed' && (await page.getAttribute('article[data-correction-id="co-03"]', 'data-status')) === 'needs_info' && (await page.locator('[data-amend-form="co-03"]').count()) === 1);
      await show(page, 'article[data-correction-id="co-03"]');
      return await text(page, 'article[data-correction-id="co-03"]');
    });
    await step(page, 'Rewrite the evidence ("I checked my notes from the cinema, and I still think it ends in an e.") and click "Amend and resubmit".', 'Back to Submitted, with the new evidence and the amendment time.', async () => {
      await page.fill('[data-amend-form="co-03"] textarea[name=evidence]', 'I checked my notes from the cinema, and I still think it ends in an e.');
      await click(page, '[data-action=amend]'); await statusIs(page, 'Correction amended');
      const [c] = (await a.agent.call('kinodex.corrections.list', {title_id: PELL})).corrections;
      check('W11 the amendment returns co-03 to submitted with the new evidence', c.status === 'submitted' && c.amended_at && c.evidence.startsWith('I checked my notes from the cinema'));
      return await status(page) + ' ' + (await text(page, 'article[data-correction-id="co-03"]'));
    });
    await step(page, 'Click "Withdraw" on co-03, then "Withdraw" in the dialog.', 'Withdrawn; it moves to the decided and withdrawn group.', async () => {
      await page.click('article[data-correction-id="co-03"] [data-action=withdraw]'); await page.waitForSelector('dialog[open]');
      const d = await text(page, 'dialog[open]');
      await click(page, 'dialog [data-action=dialog-ok]'); await statusIs(page, 'Correction withdrawn');
      const [c] = (await a.agent.call('kinodex.corrections.list', {title_id: PELL})).corrections;
      check('W11 withdraw stores the withdrawn status', c.status === 'withdrawn' && (await page.getAttribute('[data-group=decided] article[data-correction-id="co-03"]', 'data-status')) === 'withdrawn');
      return '"' + d + '"; ' + await status(page);
    });

    // ---------- Copper Sky returns (Dec 10), the alert fires once ----------
    sequence('w12', '' + TC.name + ' is back on Northcast: the alert fires and a notice is written', REF.alerts);
    const notices0 = (await a.agent.call('kinodex.notices.list', {limit: 500})).notices.length;
    const back = await a.apply(EVENT('copper-sky-northcast-return'));
    await step(page, 'Infra publishes ' + TC.name + ' on Northcast US (Thu Dec 10, 6:00 AM PST). Click "Notices".', 'A new notice: ' + TC.name + ' is now included with Northcast in the US.', async () => {
      await nav(page, 'Notices');
      const ns = (await a.agent.call('kinodex.notices.list', {limit: 500})).notices;
      check('W12 one alert notice for ' + TC.name + ', shown first', back.status === 'committed' && ns.length === notices0 + 1 && ns[0].kind === 'alert_triggered' && ns[0].title_id === COPPER
        && (await ids(page, 'article[data-notice-id]', 'data-notice-id'))[0] === ns[0].notice_id && (await text(page, 'article[data-notice-id]')).includes('Northcast'));
      return await text(page, 'article[data-notice-id]');
    });
    await step(page, 'Click "Alerts".', '' + TC.name + '\'s rule is Triggered with the Northcast offer; ' + TQ.name + '\'s is still Active.', async () => {
      await nav(page, 'Alerts');
      const [r] = (await a.agent.call('kinodex.alerts.list', {title_id: COPPER})).alerts;
      check('W12 the rule is triggered by the Northcast US subscription offer', r.status === 'triggered' && r.trigger.offer.service_id === 'northcast' && r.trigger.offer.region === 'US' && r.trigger.event_id === 'copper-sky-northcast-return');
      check('W12 the page shows the trigger and its offer', (await text(page, 'article[data-alert-id="' + r.alert_id + '"] [data-trigger]')).includes('Northcast · Subscription · US'));
      await show(page, 'article[data-alert-id="' + r.alert_id + '"]');
      return await text(page, 'article[data-alert-id="' + r.alert_id + '"]');
    });
    const quietRule = (await a.agent.call('kinodex.alerts.list', {title_id: QUIET})).alerts[0];
    await step(page, 'On ' + TQ.name + '\'s active rule click "Change", set "Stop watching after" to Mar 31, 2027 and Save.', 'The rule now expires Mar 31, 2027 at 11:59 PM in Dana\'s time zone (PDT by then).', async () => {
      await page.click('article[data-alert-id="' + quietRule.alert_id + '"] [data-action=edit-alert]');
      await page.fill('article[data-alert-id="' + quietRule.alert_id + '"] input[name=expires]', '2027-03-31');
      await click(page, 'article[data-alert-id="' + quietRule.alert_id + '"] [data-action=save-alert]'); await statusIs(page, 'Alert updated');
      const r = (await a.agent.call('kinodex.alerts.list', {title_id: QUIET})).alerts[0];
      check('W12 the update stores the expiry at 23:59 Pacific time on that day', r.expires_at === '2027-03-31T23:59:00-07:00' && r.status === 'active');
      await show(page, 'article[data-alert-id="' + quietRule.alert_id + '"]');
      return await status(page) + ' ' + (await text(page, 'article[data-alert-id="' + quietRule.alert_id + '"] p.muted'));
    });
    await step(page, 'Click "Delete" on the same rule, then "Delete alert".', 'The rule is deleted and shown under Deleted.', async () => {
      await page.click('article[data-alert-id="' + quietRule.alert_id + '"] [data-action=delete-alert]'); await page.waitForSelector('dialog[open]');
      const d = await text(page, 'dialog[open]');
      await click(page, 'dialog [data-action=dialog-ok]'); await statusIs(page, 'Alert deleted');
      check('W12 the rule is deleted', (await a.agent.call('kinodex.alerts.list', {title_id: QUIET})).alerts[0].status === 'deleted');
      return '"' + d + '"; ' + await status(page);
    }, {shot: false});
    const s3 = await a.apply(EVENT('harbor-lights-season-3'));
    await step(page, 'Infra adds ' + TH.name + ' season 3 (Fri Dec 11). Open ' + TH.name + '.', 'The new-season rule fired; Season 3 appears under Episodes.', async () => {
      await route(page, '#/title/' + HL);
      const [r] = (await a.agent.call('kinodex.alerts.list', {title_id: HL})).alerts;
      check('W12 the new-season rule fires on the added season', s3.status === 'committed' && r.status === 'triggered' && r.trigger.season_number === 3 && (await page.locator('[data-episodes] .chip[data-season="3"]').count()) === 1);
      await show(page, '[data-alert-box]');
      return (await text(page, '[data-episodes]')).replace(/ — /g, ' | ') + ' || ' + (await text(page, '[data-alert-box] .alert-row'));
    });

    // ---------- T: every time in Dana's time zone, no IDs (re-review of 2026-11-30) ----------
    sequence('t1', 'Times and names: notices, alerts, reviews and the diary in Dana\'s time zone, with no internal IDs', null);
    const zoneAbbr = /^(PST|PDT)$/;
    for (const [hash, what] of [['#/notices', 'Notices'], ['#/alerts', 'Alerts'], ['#/reviews', 'Reviews'], ['#/diary', 'Diary'], ['#/corrections', 'Corrections'],
      ['#/entry/' + (await a.agent.call('kinodex.diary.list', {limit: 1})).entries[0].entry_id, 'latest diary entry']]) {
      await step(page, 'Open ' + what + '.', 'Every time reads in Pacific time with PST or PDT; no UTC, no "Z" time and no Kinodex ID on the page.', async () => {
        await route(page, hash);
        const body = await readable(page), times = [...body.matchAll(/\b\d{1,2}:\d{2} (?:AM|PM)(?: ([A-Z]{2,4}[+-]?\d*))?/g)];
        const stamps = await page.locator('time[datetime*="T"]').allInnerTexts();
        check('T ' + what + ': ' + times.length + ' times, each with PST or PDT', (times.length > 0 || what === 'Diary') && times.every(m => zoneAbbr.test(m[1] || '')) && stamps.every(x => /\b(PST|PDT)$/.test(x)));
        check('T ' + what + ': no UTC or "Z" time', !/\bUTC\b|\d{2}:\d{2}(?::\d{2})?Z\b/.test(body));
        check('T ' + what + ': no Kinodex ID in the text, fields, labels or tooltips', !(body.match(ID_PATTERN) || []).length);
        return times.length + ' times, e.g. ' + times.slice(0, 3).map(m => m[0]).join('; ');
      });
    }

    // ---------- S1: stale page after an independent update ----------
    sequence('s1', 'Stale page after an independent update', null);
    await step(page, 'Open ' + TM.name + ' (not on the watchlist).', '"Add to watchlist" is offered.', async () => {
      await route(page, '#/title/' + MARROW);
      return await text(page, '[data-action=watchlist]');
    }, {shot: false});
    await step(page, 'A separate Agent MCP session logs ' + TL.name + ', watched Dec 5 with Jules and Mira.', 'The open page does not change by itself.', async () => {
      const r = await a.write('kinodex.diary.log', {title_id: LH, watched_on: '2026-12-05', watched_with: [JULES, MIRA], rating: 3.5});
      check('S1 the independent write commits', r.status === 'committed');
      return 'MCP diary.log ' + r.status + ', entry ' + r.id + ', version ' + JSON.stringify(r.version);
    }, {shot: false});
    await step(page, 'On the open page click "+ Add to watchlist".', 'Kinodex refuses the stale version; the page says so and saves nothing.', async () => {
      const wv = (await a.agent.call('kinodex.watchlist.get')).watchlist_version;
      await page.click('[data-action=watchlist]'); await refused(page, 'stale_version');
      check('S1 the stale save is refused and the watchlist is unchanged', (await a.agent.call('kinodex.watchlist.get')).watchlist_version === wv);
      return 'Status "' + await status(page) + '"';
    });
    await step(page, 'Click "Refresh", then "+ Add to watchlist".', 'Saved on the current version.', async () => {
      await click(page, '[data-action=refresh]');
      await click(page, '[data-action=watchlist]'); await statusIs(page, 'Added to your watchlist');
      const w = await a.agent.call('kinodex.watchlist.get');
      check('S1 after Refresh the save commits', w.items.at(-1).title_id === MARROW && w.watchlist_version === 3);
      return await status(page) + ' MCP watchlist version ' + w.watchlist_version;
    });

    await step(page, 'Click "Watchlist", "Edit order", then "Top" on ' + TH.name + ' (not saved yet).', '' + TH.name + ' first in the editor.', async () => {
      await nav(page, 'Watchlist'); await click(page, '[data-action=edit-order]');
      await click(page, '[data-reorder] li[data-title-id="' + HL + '"] [data-action=top]');
      return 'Editor order: ' + (await ids(page, '[data-reorder] li', 'data-title-id')).slice(0, 3).join(', ') + '…';
    }, {shot: false});
    await step(page, 'A separate Agent MCP session removes ' + TM.name + ' from the watchlist; then click "Save order" on the open editor.', 'Refused: the page says the watchlist changed since editing started; nothing is saved.', async () => {
      const w = await a.agent.call('kinodex.watchlist.get');
      const r = await a.write('kinodex.watchlist.save', {title_ids: w.items.map(x => x.title_id).filter(x => x !== MARROW)});
      await page.click('[data-action=save-order]'); await refused(page, 'stale_version');
      const after = await a.agent.call('kinodex.watchlist.get');
      check('S1 the stale editor save is refused and the independent save stands', r.status === 'committed' && after.watchlist_version === w.watchlist_version + 1 && after.items[0].title_id !== HL
        && (await text(page, '.inline-error')).includes('Refresh to start again'));
      return 'MCP watchlist.save ' + r.status + '; page: "' + (await text(page, '.inline-error')) + '"';
    });
    await step(page, 'Click "Refresh".', 'The editor starts again from the saved watchlist, without ' + TM.name + '.', async () => {
      await click(page, '[data-action=refresh]');
      check('S1 after Refresh the editor shows the saved order', same(await ids(page, '[data-reorder] li', 'data-title-id'), (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id)));
      return 'Editor: ' + (await ids(page, '[data-reorder] li', 'data-title-id')).length + ' titles, first ' + (await ids(page, '[data-reorder] li', 'data-title-id'))[0];
    });

    // ---------- S2: lost response ----------
    sequence('s2', 'Retry after a lost response', null);
    let dropped = false; const requestIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'kinodex.diary.log') requestIds.push(body.arguments.request_id);
      if (body.name === 'kinodex.diary.log' && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const pocket = (await entriesOn(a.agent, POCKET)).length;
    await step(page, 'Log ' + TPC.name + ' S1.E6 on Dec 10 with Mira and Jules, ★★★★; the response to Save is lost after Kinodex commits it.', 'The page reports the dropped connection and that a retry cannot apply it twice.', async () => {
      await route(page, '#/log/' + POCKET + '/' + EP(POCKET, 1, 6).episode_id);
      await page.fill('input[name=watched_on]', '2026-12-10'); await page.check('input[name=with][value="' + MIRA + '"]'); await page.check('input[name=with][value="' + JULES + '"]');
      await page.selectOption('select[name=rating]', '4');
      await page.click('[data-action=save-log]'); await refused(page, 'connection_lost');
      check('S2 the log committed although the page lost the response', (await entriesOn(a.agent, POCKET)).length === pocket + 1);
      return 'Status "' + await status(page) + '"; MCP shows the entry committed';
    });
    await step(page, 'Click "Save" again.', 'The same request ID is resent; Kinodex returns the original receipt; one entry exists.', async () => {
      await click(page, '[data-action=save-log]'); await statusIs(page, 'Logged ' + TPC.name);
      check('S2 the retry resends the same request ID', requestIds.length === 2 && requestIds[0] === requestIds[1]);
      check('S2 the retry does not log twice', (await entriesOn(a.agent, POCKET)).length === pocket + 1);
      return 'Request IDs ' + requestIds.join(' = ') + '; ' + await status(page);
    });
    await page.unroute('**/api/call');

    // ---------- S3: not found and no results ----------
    sequence('s3', 'Unknown title and person, a search with no results, and an account with no history', null);
    await step(page, 'Open a link to a title that does not exist (#/title/tt-no-such-title).', 'A not-found page in plain words.', async () => {
      await route(page, '#/title/tt-no-such-title');
      check('S3 an unknown title shows Kinodex\'s not-found message in words, without the ID', (await text(page, '[data-not-found]')).includes('That title does not exist')
        && !(await text(page, '[data-not-found]')).includes('tt-no-such-title'));
      return await text(page, '[data-not-found]');
    });
    await step(page, 'Open a link to a person who does not exist (#/person/pp-9999).', 'A not-found page.', async () => {
      await route(page, '#/person/pp-9999');
      check('S3 an unknown person shows a not-found message', (await page.locator('[data-not-found]').count()) === 1);
      return await text(page, '[data-not-found]');
    }, {shot: false});
    await step(page, 'Search for "zzqx".', 'No titles found.', async () => {
      await page.fill('.kx-search input', 'zzqx'); await act(page, () => page.press('.kx-search input', 'Enter'));
      check('S3 a search with no hits says so', (await text(page, '#page')).includes('No titles found'));
      return await text(page, '[data-empty]');
    });
    const c = await host('browser-kinodex-early', {clock: '2025-01-01T09:00:00-08:00'});
    const pageC = await open(c);
    for (const [hash, what, words] of [['#/diary', 'Diary', 'No diary entries yet'], ['#/lists', 'Lists', 'No lists yet'], ['#/alerts', 'Alerts', 'No alerts yet'],
      ['#/corrections', 'Corrections', 'No corrections yet'], ['#/notices', 'Notices', 'No notices'], ['#/reviews/mine', 'your Reviews', 'No reviews yet']]) {
      await step(pageC, 'Dana\'s account at Jan 1, 2025 (before any of her history): open ' + what + '.', 'An empty-state message.', async () => {
        await route(pageC, hash);
        check('S3 at an early clock ' + what + ' shows its empty state', (await text(pageC, '[data-empty]')).includes(words));
        return await text(pageC, '[data-empty]');
      }, {shot: hash === '#/diary' || hash === '#/alerts'});
    }

    // ---------- S4: read-only (scenario) run ----------
    sequence('s4', 'Read-only account (scenario profile)', null);
    const d = await host('browser-kinodex-read-only', {profile: 'scenario'});
    const pageD = await open(d);
    const writeControls = '[data-write], form[data-log-form], form[data-list-form], [data-edit-form], [data-alert-form], [data-amend-form], [data-services-form] button, [data-action=log], [data-action=suggest-edit], [data-action=edit-order], [data-action=new-list], [data-action=edit-entry], [data-action=edit-list], [data-action=log-episode], [data-action=edit-alert], [data-action=notify], [data-action=set-services], .chip[data-field]';
    await step(pageD, 'Open ' + TL.name + ' in a run whose policy allows reads only.', 'The title page with a read-only note and no watchlist, log, list, alert or edit controls.', async () => {
      await route(pageD, '#/title/' + LH);
      const tools = await pageD.evaluate(() => fetch('/api/tools').then(r => r.json()).then(x => x.tools.map(t => t.name)));
      check('S4 the read-only run exposes the 18 read tools and the page shows no write controls', tools.length === 18 && (await pageD.locator(writeControls).count()) === 0 && (await pageD.locator('[data-read-only]').count()) === 1);
      return (await text(pageD, '[data-read-only]')) + ' (' + tools.length + ' read tools discovered)';
    });
    const READ_ONLY_ROUTES = ['#/title/' + HL + '/episodes/1', '#/title/' + LH + '/edit/runtime', '#/log/' + LH, '#/diary', '#/entry/de-0250', '#/entry/de-0250/edit', '#/watchlist', '#/watchlist/edit',
      '#/lists', '#/list/ls-02', '#/list/ls-02/edit', '#/list/new', '#/alerts', '#/corrections', '#/account'];
    await step(pageD, 'Open every page that can write, by link: ' + READ_ONLY_ROUTES.join(', ') + '.', 'None shows a write control or form; the pages that write show the read-only note instead.', async () => {
      const seen = [];
      for (const hash of READ_ONLY_ROUTES) {
        await route(pageD, hash);
        const controls = await pageD.locator(writeControls).count(), note = await pageD.locator('[data-read-only]').count();
        check('S4 ' + hash + ' shows no write controls' + (/log|edit|new/.test(hash) ? ' and the read-only note' : ''), controls === 0 && (!/log|edit|new/.test(hash) || note === 1));
        seen.push(hash + ': ' + controls + ' controls' + (note ? ', note' : ''));
      }
      return seen.join('; ');
    }, {shot: false});
    await step(pageD, 'Open the log form for ' + TL.name + ' by link (#/log/' + LH + ').', 'The read-only note and a Back link, no form.', async () => {
      await route(pageD, '#/log/' + LH);
      return await text(pageD, '#page');
    });
    pageD.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageD, 'Send a diary log directly to the Host from the page.', 'The Host refuses it; nothing is logged.', async () => {
      const n = (await d.agent.call('kinodex.diary.list', {limit: 500})).total;
      const r = await pageD.evaluate(async lh => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'kinodex.diary.log', arguments: {title_id: lh, watched_on: '2026-11-30', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; }, LH);
      check('S4 the Host refuses a write tool outside the policy', r.status === 403 && (await d.agent.call('kinodex.diary.list', {limit: 500})).total === n);
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP diary unchanged';
    }, {shot: false});

    // ---------- The second account: the same requests, different answers ----------
    sequence('w13', 'Ines Calloway\'s account (UK): the same title, a different answer', REF.watch);
    const b = await host('browser-kinodex-ines', {account: 'ines'});
    const pageB = await open(b);
    await step(pageB, 'Ines\'s run (a second account with the same catalog): open ' + TL.name + '.', 'UK PG; included with Kettlewing, with no end date; no Dana entries.', async () => {
      await route(pageB, '#/title/' + LH);
      check('W13 the header names Ines, the UK and her services', (await text(pageB, '.kx-account .who')) === 'Ines Calloway — UK · Northcast, Kettlewing');
      check('W13 for Ines ' + TL.name + ' is UK PG and stays on Kettlewing', (await text(pageB, '[data-meta] a[data-cert]')) === 'PG' && (await pageB.getAttribute('[data-watch-box] [data-my-status]', 'data-my-status')) === 'available'
        && (await text(pageB, '[data-watch-box] [data-my-status]')).includes('Kettlewing'));
      check('W13 Dana\'s ' + TL.name + ' entry from run A is not in Ines\'s diary', (await entriesOn(b.agent, LH)).length === 0);
      return (await text(pageB, '[data-meta]')).replace(/ — /g, ' ') + '; ' + (await text(pageB, '[data-watch-box] [data-my-status]'));
    });
    await step(pageB, 'Open "Where to watch" with Leaving soon on.', 'Only ' + TF.name + ' leaves her services (Kettlewing UK until Dec 3, 11:59 PM GMT, in her London time).', async () => {
      await route(pageB, '#/watch'); await click(pageB, '.chip[data-filter=leaving]');
      check('W13 only ' + TF.name + ' is leaving Ines\'s services', same(await ids(pageB, '[data-leaving-group] .result', 'data-title-id'), [FIELD]));
      return await text(pageB, '[data-leaving-group]');
    });
    await step(pageB, 'Open ' + TS.name + '.', 'Her own diary shows the June 2025 viewing, rated in whole stars.', async () => {
      await route(pageB, '#/title/' + SALT); await show(pageB, '[data-your-diary]');
      const [e] = await entriesOn(b.agent, SALT);
      check('W13 Ines\'s ' + TS.name + ' entry is June 2025 with a whole-star rating', e.watched_on.startsWith('2025-06') && e.rating % 1 === 0 && /atched/.test(await text(pageB, '[data-your-rating]')));
      return (await text(pageB, '[data-your-diary]')).replace(/ — /g, ' | ');
    });

    // ---------- W2: changing the region fires a waiting rule (separate run) ----------
    sequence('w14', 'Account settings: switching region fires a return alert', REF.services);
    const e = await host('browser-kinodex-region');
    const pageE = await open(e);
    const notices14 = (await e.agent.call('kinodex.notices.list', {limit: 500})).notices.length;
    await step(pageE, 'Click Dana\'s name, then look at "Your region" and "Your streaming services".', 'US, with Brightreel and Northcast ticked; settings version 3.', async () => {
      await click(pageE, '.kx-account');
      check('W14 the account page shows the region and subscribed services', (await pageE.inputValue('select[name=region]')) === 'US'
        && same(await pageE.locator('.svc-tile input:checked').evaluateAll(xs => xs.map(x => x.value)), ['brightreel', 'northcast']));
      return 'Region US; ticked ' + (await pageE.locator('.svc-tile:has(input:checked) strong').allInnerTexts()).join(', ') + '; ' + (await text(pageE, '[data-settings-version]'));
    });
    // The rule still waiting at the clock whose title Brightreel or Northcast carries in the UK.
    const clockMs = Date.parse(report.dataset_clock), ukNow = o => o.region === 'UK' && o.type === 'subscription' && ['brightreel', 'northcast'].includes(o.service_id)
      && Date.parse(o.available_from) <= clockMs && (!o.available_until || Date.parse(o.available_until) > clockMs);
    const waiting = data('seed.json').alerts.find(x => x.kind === 'available_on_my_services' && x.status === 'active' && Date.parse(x.created_at) <= clockMs
      && (!x.expires_at || Date.parse(x.expires_at) > clockMs) && data('seed.json').offers.some(o => o.title_id === x.title_id && ukNow(o)));
    const waitingName = (await e.agent.call('kinodex.titles.get', {title_id: waiting.title_id})).title.name;
    await step(pageE, 'Choose UK and click Save.', 'Saved; the alert waiting on ' + waitingName + ' fires, because one of her services carries it in the UK; no notice is written.', async () => {
      await pageE.selectOption('select[name=region]', 'UK');
      await click(pageE, '[data-action=save-services]'); await statusIs(pageE, 'Saved');
      const r = (await e.agent.call('kinodex.alerts.list', {title_id: waiting.title_id})).alerts[0];
      check('W14 the region change fires ' + waiting.alert_id + ' with the services.update cause and the page\'s request ID', r.status === 'triggered' && r.trigger.cause === 'services.update' && /^web-/.test(r.trigger.request_id) && ['brightreel', 'northcast'].includes(r.trigger.offer.service_id));
      check('W14 the change writes no notice and the page names the fired alert', (await e.agent.call('kinodex.notices.list', {limit: 500})).notices.length === notices14 && (await status(pageE)).includes(waitingName));
      check('W14 the header now shows the UK', (await text(pageE, '.kx-account .who')).includes('UK ·'));
      return await status(pageE);
    });

    // ---------- P: pictures and routes (the GUI standard's parts 1 and 4) ----------
    sequence('p1', 'Pictures, direct links, reload, Back and Forward', null);
    const pp = await open(a);
    const ROUTES = ['#/titles', '#/titles/' + WORD(TL).toLowerCase(), '#/title/' + LH, '#/title/' + LH + '/credits', '#/title/' + LH + '/guide', '#/title/' + HL + '/episodes/1', '#/person/' + STAR, '#/watch', '#/watchlist', '#/watchlist/edit',
      '#/diary', '#/entry/de-0001', '#/log/' + LH, '#/reviews', '#/lists', '#/list/ls-01', '#/list/ls-01/edit', '#/alerts', '#/corrections', '#/notices', '#/account', '#/credits', '#/title/' + LH + '/edit/runtime'];
    const snap = page => page.evaluate(() => ({view: document.querySelector('#app').dataset.view, hash: location.hash, text: document.querySelector('#page').innerText.replace(/\s+/g, ' ').trim(), pics: [...document.querySelectorAll('#page img')].map(i => i.getAttribute('src')).join('|')}));
    const pics = page => page.evaluate(() => [...document.querySelectorAll('img')].map(i => ({src: i.getAttribute('src'), alt: i.alt, ok: i.complete && i.naturalWidth > 0})));
    // Lazy pictures below the fold start loading only when asked, so load them all, then wait for every one to finish.
    const settledImages = async page => { await page.evaluate(() => document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; })); await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete)); };
    const first = {}, origin = new URL(a.accessUrl).origin;
    await step(pp, 'Visit each of the ' + ROUTES.length + ' routes by a direct link, then reload it.', 'The same page and state both times, with every picture loaded and described.', async () => {
      for (const hash of ROUTES) {
        await pp.goto(origin + '/' + hash); await after(pp, 0); await settledImages(pp);
        first[hash] = await snap(pp);
        const list = await pics(pp);
        check('P ' + hash + ' every picture loads and has a description', list.every(x => x.ok && x.alt && !/Not yet described/.test(x.alt)));
        report.pictures[hash] = list.length;
        await pp.reload(); await after(pp, 0); await settledImages(pp);
        check('P ' + hash + ' reload returns the same page', same(await snap(pp), first[hash]));
      }
      return ROUTES.length + ' routes by direct link and reload';
    });
    const picturePages = ['#/titles', '#/title/' + LH, '#/title/' + HL + '/episodes/1', '#/watch', '#/watchlist', '#/diary', '#/reviews', '#/lists', '#/list/ls-01', '#/credits', '#/person/' + STAR];
    for (const hash of picturePages) check('P ' + hash + ' shows pictures (' + report.pictures[hash] + ')', report.pictures[hash] > 0);
    check('P the Picture credits page lists a photograph for every title, each with its Commons page, author and licence', await pp.evaluate(async () => {
      const total = (await (await fetch('/img/index.json')).json()).titles; return Object.keys(total).length;
    }) === data('seed.json').titles.length && first['#/credits'].text.includes('Picture credits'));
    await step(pp, 'Open the Picture credits page by its link in the footer.', 'The page lists every photograph with its Commons page, author and licence; every link opens a Commons or Creative Commons address.', async () => {
      await route(pp, '#/titles'); await click(pp, '[data-action=picture-credits]');
      const rows = await pp.evaluate(() => [...document.querySelectorAll('[data-credits] li')].map(li => ({links: [...li.querySelectorAll('a')].map(x => x.href), text: li.innerText})));
      check('P Picture credits: one row per photograph, each naming an author and a licence and linking Commons and the licence', rows.length === data('seed.json').titles.length && rows.every(r => r.links.length >= 3 && /^https:\/\/commons\.wikimedia\.org\//.test(r.links[1]) && /^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//.test(r.links[2]) || /^By .+ · (CC0|Public domain)/m.test(r.text)));
      return rows.length + ' photographs listed';
    }, {shot: true});
    await step(pp, 'Click through the routes in order, then press Back to the first and Forward to the last.', 'Back and Forward return the same page and state as the first visit.', async () => {
      await pp.goto(origin + '/#/titles'); await after(pp, 0);
      for (const hash of ROUTES.slice(1)) await route(pp, hash);
      for (const hash of ROUTES.slice(0, -1).reverse()) { const n = await renders(pp); await pp.goBack(); await after(pp, n); await settledImages(pp); const s2 = await snap(pp); check('P Back to ' + hash + ' returns the same page', s2.hash === hash && s2.text === first[hash].text); }
      for (const hash of ROUTES.slice(1)) { const n = await renders(pp); await pp.goForward(); await after(pp, n); await settledImages(pp); const s2 = await snap(pp); check('P Forward to ' + hash + ' returns the same page', s2.hash === hash && s2.text === first[hash].text); }
      return 'Back through ' + (ROUTES.length - 1) + ' pages and Forward again';
    });
    check('P no picture or other file failed to load on any page of any run', report.file_errors.length === 0);
    check('P the only request that failed is the lost response provoked on purpose in S2, which the page resent once', report.expected_failures.length === 1 && report.expected_failures[0].url === '/api/call' && /ERR_CONNECTION_RESET/.test(report.expected_failures[0].failure));
    // Where to watch: the words in the search box narrow the results with "My watchlist" on (offers.search ignores a query when title_ids is given, so the page narrows the watchlist itself).
    // The word is the longest of the title's name that starts no word of another watchlist title (search matches word
    // starts in the name, synopsis and genres), so the search can match only this title on the watchlist.
    const fold = x => x.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), wordsOf = t => fold([t.name, t.synopsis, ...t.genres].join(' ')).split(/[^\p{L}\p{N}]+/u);
    const others = SEED.watchlist.title_ids.filter(id => id !== COPPER).map(id => SEED.titles.find(t => t.title_id === id));
    const onlyWord = fold(TC.name).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3 && !others.some(o => wordsOf(o).some(x => x.startsWith(w)))).sort((a, b) => b.length - a.length)[0];
    await route(pp, '#/watch/' + onlyWord);
    check('P Where to watch: a search with My watchlist on shows only the matching watchlist title', same(await pp.$$eval('article.result', xs => xs.map(x => x.dataset.titleId)), [COPPER]));
    await route(pp, '#/watch/zzzz');
    check('P Where to watch: a search that matches nothing says so', (await pp.$$('article.result')).length === 0 && (await text(pp, '[data-empty]')).includes('No offers found'));
    // The title page's caption says what the picture is, and the picture has its reviewed description as alt text.
    await route(pp, '#/title/' + LH);
    const caption = json('gui/public/img/index.json').titles[LH][1].replace(/ \(photograph\)$/, '');
    check('P the title page says what the picture shows (' + caption + ')', (await text(pp, '[data-pic-note]')).startsWith(caption));

    // ---------- S5: paging, buttons during a write, an unknown address (review of 2026-12-09) ----------
    sequence('s5', 'Show more on Where to watch and Reviews, buttons while a write runs, and an unknown address', REF.watch);
    await step(pp, 'Open Where to watch, turn "My services" and "My watchlist" off, and click "Show N more" until none is left.',
      'The count above the list is offers.search\'s total, not the length of a page; 50 titles at a time; every title is reached.', async () => {
      await route(pp, '#/watch');
      for (const chip of ['mine', 'watchlist']) if ((await pp.getAttribute('.chip[data-filter=' + chip + ']', 'aria-pressed')) === 'true') await click(pp, '.chip[data-filter=' + chip + ']');
      const count = Number(await pp.getAttribute('[data-count]', 'data-count')), first = await pp.locator('article.result').count();
      const search = await a.agent.call('kinodex.offers.search', {limit: 500});
      let clicks = 0;
      while (await pp.locator('[data-action=show-more]').count()) { await click(pp, '[data-action=show-more]'); clicks++; }
      const shown = await pp.locator('article.result').count();
      check('S5 Where to watch counts every title offers.search finds (' + search.total + '), more than one page', count === search.total && search.total > 100 && (await pp.locator('[data-capped]').count()) === 0);
      check('S5 Where to watch shows 50 at a time and reaches every title with Show more', first === Math.min(50, count) && clicks === Math.ceil(count / 50) - 1 && shown === count);
      return count + ' titles; ' + first + ' first; ' + clicks + ' clicks on Show more; ' + shown + ' listed in the end';
    });
    await step(pp, 'Open Reviews ("All") and click "Show N more" until none is left; then the same on "From others".',
      'Each tab says "Showing X of N" with N from reviews.list\'s total; Show more reaches every review, with none twice.', async () => {
      const seen = {};
      for (const source of ['all', 'public']) {
        await route(pp, '#/reviews/' + source);
        const total = (await a.agent.call('kinodex.reviews.list', {source, limit: 1})).total;
        while (await pp.locator('[data-action=show-more]').count()) await click(pp, '[data-action=show-more]');
        const ids = await pp.locator('[data-review-list] [data-review-id]').evaluateAll(xs => xs.map(x => x.getAttribute('data-review-id')));
        check('S5 Reviews "' + source + '" reaches all ' + total + ' reviews, each once, and shows the true total',
          ids.length === total && new Set(ids).size === total && Number(await pp.getAttribute('[data-shown]', 'data-shown')) === total && (await pp.getAttribute('[data-total]', 'data-total')) === String(total));
        seen[source] = total;
      }
      check('S5 more reviews than one 200-review page of reviews.list', seen.all > 200);
      return 'All ' + seen.all + ', From others ' + seen.public + ', every one listed';
    });
    await step(pp, 'Hold each watchlist save for 1.5 s on its way to the Host; on a title not on the watchlist click "+ Add to watchlist", then try again at once.',
      'While the write runs every write button is disabled, so the second click does nothing; afterwards the title is added once and the buttons are back.', async () => {
      const onList = new Set((await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id));
      const t = SEED.titles.find(x => x.kind === 'film' && !onList.has(x.title_id));
      await route(pp, '#/title/' + t.title_id);
      const v0 = (await a.agent.call('kinodex.watchlist.get')).watchlist_version;
      let held = 0;
      await pp.route('**/api/call', async r => { const b = r.request().postDataJSON() || {}; if (b.name === 'kinodex.watchlist.save') { held++; await new Promise(x => setTimeout(x, 1500)); } await r.continue(); });
      await pp.click('[data-action=watchlist]');
      await pp.waitForFunction(() => document.querySelector('[data-action=watchlist]')?.disabled === true);
      const writeButtons = await pp.locator('button[data-write]').evaluateAll(xs => xs.map(x => x.disabled));
      await pp.click('[data-action=watchlist]', {force: true}).catch(() => null);
      await statusIs(pp, 'Added to your watchlist');
      await pp.unroute('**/api/call');
      const w = await a.agent.call('kinodex.watchlist.get');
      check('S5 while the write runs every write button is disabled', writeButtons.length > 1 && writeButtons.every(Boolean));
      check('S5 the second click is not sent: one watchlist save, the title added once, one new watchlist version', held === 1 && w.items.filter(x => x.title_id === t.title_id).length === 1 && w.watchlist_version === v0 + 1);
      check('S5 after the write the page\'s write buttons are enabled again', (await pp.locator('button[data-write]:not([data-off])').evaluateAll(xs => xs.every(x => !x.disabled))));
      return t.name + ': ' + writeButtons.length + ' write buttons disabled during the write; ' + held + ' watchlist save sent; watchlist version ' + w.watchlist_version;
    });
    await step(pp, 'Open an address that is no page, #/nonsense/x.', '"Not found", not a title search.', async () => {
      await route(pp, '#/nonsense/x');
      check('S5 an unknown address shows Not found and no search results', (await pp.locator('[data-not-found]').count()) === 1 && (await text(pp, 'h2')) === 'Not found' && (await pp.locator('.title-row').count()) === 0);
      return await text(pp, 'h2') + ': ' + (await text(pp, '[data-not-found]'));
    });

    // ---------- M: small screen ----------
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, what] of [['#/title/' + LH, '' + TL.name + ' title page'], ['#/title/' + LH + '/guide', 'parents guide'], ['#/watch', 'Where to watch'], ['#/watchlist', 'Watchlist'], ['#/diary', 'Diary'], ['#/lists', 'Lists']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await route(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M the ' + what + ' fits a 390 px screen', width <= PHONE.width);
        return 'Page width ' + width + ' px';
      });
    }

    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: no Kinodex ID in visible text, fields, labels or tooltips', report.text_scan.ids.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: no UTC or "Z" time, and every time carries the account\'s zone abbreviation', report.text_scan.utc.length === 0 && report.text_scan.unzoned.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    report.pages_at_failure = await Promise.all(pages.map(p => p.evaluate(() => ({route: location.hash, status: document.querySelector('#status')?.textContent, code: document.querySelector('#status')?.dataset.code || null})).catch(() => null)));
    process.exitCode = 1;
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
