#!/usr/bin/env node
'use strict';
// A shorter run of Kinodex's browser test, made for code commit ccdcb3b8, which changes one line of tests/browser.cjs.
// It is not the whole test. It holds these parts of tests/browser.cjs, word for word: the opening checks, the sequences
// W13, G4, G5 and M1, twelve steps of G7 at 1360 and at 390 px, and all the checks at the end. Pages of two more runs
// stay open meanwhile. Fewer pages are open than at the end of the whole test, so it does not show that load.
// Differences from the whole test: this header, the setup of two pages and one name, the two pages left open, the
// report's name and two fields, the names of the screenshots, where they go, and the words of one comment.
// Needs Playwright, as tests/browser.cjs does (`npm ci` at the repository root).
// Usage, from the repository root: node apps/kinodex/evidence/browser-ccdcb3b8.cjs [--out DIR] [--port FIRST_PORT] [--channel chrome]
// The default --out is .artifacts/kinodex-browser-ccdcb3b8/, so the evidence of the whole run is not touched.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startKinodex} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {codeDigest} = require('../dev/code-hash.cjs');
const outIndex = process.argv.indexOf('--out');
const portIndex = process.argv.indexOf('--port'), portBase = portIndex > 0 ? Number(process.argv[portIndex + 1]) : 0;   // each Host takes the next port from here; 0 lets the system choose
const channelIndex = process.argv.indexOf('--channel'), channel = channelIndex > 0 ? process.argv[channelIndex + 1] : null;
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/kinodex-browser-ccdcb3b8'));
const json = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const data = file => json('data/evaluation/' + file);
const SCENARIO = json('examples/scenario.json');
const EVENT = id => json('examples/events/' + id + '.json');
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
// The titles that play the approved scenarios' parts are real (data/real/ marks each with its role); their IDs, names,
// runtimes and episodes are read from the data, so the steps follow whichever real title plays a part.
const REAL = [...json('data/real/films.json').films, ...json('data/real/series.json').series], SEED = data('seed.json');
// The people who have a licensed portrait (the rest show Kinodex's silhouette).
const PORTRAITS = json('gui/public/img/index.json').people;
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
  // Only the step screenshots of an earlier run are removed (w1-01.jpg …); evidence/'s other files stay.
  for (const f of fs.readdirSync(out)) if (/^[a-z]+\d*-\d{2}\.(png|jpg)$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch(channel ? {channel, headless: true} : {headless: true});
  const pwVersion = require('playwright/package.json').version;
  const browserName = channel === 'chrome' ? 'Google Chrome ' + browser.version() : channel ? channel + ' ' + browser.version() : 'Chromium ' + browser.version() + ' (Playwright ' + pwVersion + ')';
  const report = {
    schema: 'kinodex.browser-acceptance.v1', whole_test: false, covers: 'The opening checks, W13, G4, G5, twelve steps of G7 at each width, M1, and the checks at the end. The screenshots named here are not kept in the package.', app_id: 'kinodex', code_sha256: codeDigest(pkg),
    code_commit: git(['log', '-1', '--format=%H', '--', '.', ':(exclude)evidence']), code_tree_clean: git(['status', '--porcelain', '--', '.', ':(exclude)evidence']) === '',
    node: process.version, playwright: pwVersion, browser: browserName, browser_channel: channel || 'bundled chromium',
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    accounts: {dana: data('seed.json').account_id, ines: json('examples/task-data/seed.json').account_id}, started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], http_errors: [], file_errors: [], expected_failures: [], navigation_aborts: [], pictures: {}, routes: {}, passed: false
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
  // A count and its noun agree ("1 review", "1 star", never "1 reviews" or "1 stars"), in visible text and in labels such
  // as a rating's aria-label (round of 2026-12-16).
  const PLURAL = /\b1 (?:reviews|stars|titles|entries|diary entries|seasons|episodes|lists|alerts|photographs|portraits|pictures|spoilers|items|public reviews|minutes|hours|days|years|services|people|corrections|notices|versions|credits|offers|results|changes|requests)\b/g;
  // The status line never says "Loading…" or "Saving…" once the page has finished (aria-busy false): a step that ends
  // with it stuck there is recorded (round of 2026-12-16).
  // The App's own words (the status line, the session, busy, error and Not found pages, the header and footer) never name the
  // system behind the page or tell a person to find a printed link (round of 2026-12-18). Catalog and review text are left
  // out: a film synopsis may well say "agent" or "environment". A film's runtime is a running time, so that word is not here.
  // Banners, alerts and the dialog's own headings and sentences are read too, and so are "this run", "the run" and "run was
  // reset" (a later check of 2026-12-18). A name the App quotes (“…”: a list, a title) is the person's or the catalog's, not
  // the App's, so it is left out; so are the dialog's choices, which are list names.
  const SYSTEM_WORDS = /\b(?:Host|Core|MCP|tools?|seeds?|fixtures?|datasets?|Infra|instances?|synthetic|demo|fictional|invented|stands? in|environment|agents?|access link|printed|this run|the run|run was reset)\b/gi;
  const OWN_TEXT = '#status, [data-access], [data-busy], [data-load-error], [data-not-found], .kx-header, .kx-foot, .banner, [role=alert], .inline-error, dialog[open] :is(h2, h3, p)';
  // A value a record lacks for the account's region or for one record (a certificate outside the US, a price, a date, a
  // rating) is left out: no "null", "undefined" or "NaN", and no line of facts with an empty slot or a dot at either end or
  // beside another dot (round of 2026-12-24). The catalog's own texts hold none of these words.
  const EMPTY_WORDS = /\b(?:null|undefined|NaN)\b/g;
  report.text_scan = {pages: 0, ids: [], utc: [], unzoned: [], plural: [], stuck_status: [], system_words: [], empty: [], status_overlap: []};
  report.favicon = [];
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
    // The plural check reads the attributes too: aria-label and title (in readable()) and every picture's alt text.
    const alts = await page.evaluate(() => [...document.querySelectorAll('[alt]')].map(x => x.getAttribute('alt')).join('\n'));
    for (const m of (body + '\n' + alts).match(PLURAL) || []) report.text_scan.plural.push(where + ': ' + m);
    for (const m of (body + '\n' + alts).match(EMPTY_WORDS) || []) report.text_scan.empty.push(where + ': ' + m);
    const gaps = await page.evaluate(() => [...document.querySelectorAll('.dot')].filter(d => d.getClientRects().length).filter(d => {
      const p = d.previousElementSibling, n = d.nextElementSibling;
      return !p || !n || p.classList.contains('dot') || n.classList.contains('dot') || !p.textContent.trim() || !n.textContent.trim();
    }).map(d => d.parentElement.innerText.trim().replace(/\s+/g, ' ').slice(0, 80)));
    for (const m of [...gaps, ...body.split('\n').map(l => l.trim()).filter(l => l !== '·' && /·\s*·|·$/.test(l))]) report.text_scan.empty.push(where + ': "' + m + '"');
    const own = await page.evaluate(sel => [...document.querySelectorAll(sel)].map(x => x.innerText).join('\n'), OWN_TEXT);
    for (const m of own.replace(/“[^”]*”/g, '“…”').match(SYSTEM_WORDS) || []) report.text_scan.system_words.push(where + ': ' + m);
    const line = await page.evaluate(() => ({busy: document.querySelector('#app')?.getAttribute('aria-busy'), state: document.querySelector('#status')?.dataset.state || '', text: document.querySelector('#status')?.textContent || ''}));
    if (line.busy === 'false' && ['loading', 'saving'].includes(line.state)) report.text_scan.stuck_status.push(where + ': "' + line.text + '"');
    const fit = await lineFit(page);
    if (!fit.clear) report.text_scan.status_overlap.push(where + ': "' + line.text + '" ' + JSON.stringify(fit));
  }
  // Where the status line's words end, and where its own box ends and the page's content starts (round of 2026-12-27): the
  // words stay in the box and above the content. A pinned line lies over a scrolled page on purpose, so there only the box counts.
  const lineFit = page => page.evaluate(() => {
    const line = document.querySelector('#status'), main = document.querySelector('#page');
    if (!line || !main) return {clear: true};
    const range = document.createRange(); range.selectNodeContents(line);
    const words = range.getBoundingClientRect(), box = line.getBoundingClientRect(), top = main.getBoundingClientRect().top, up = x => Math.round((x - box.top) * 100) / 100;
    return {words: up(words.bottom), box: up(box.bottom), page: up(top), clear: !words.height || (words.bottom <= box.bottom + 0.5 && ('pinned' in line.dataset || words.bottom <= top + 0.5))};
  });
  async function step(page, action, expected, observe, {shot = true, full = false} = {}) {
    const observed = await observe();
    await scan(page, seq.id + ' step ' + (seq.steps.length + 1));
    const n = seq.steps.length + 1, file = 'delta-' + seq.id + '-' + String(n).padStart(2, '0') + '.jpg';
    if (shot) await page.screenshot({path: path.join(out, file), fullPage: full, type: 'jpeg', quality: 80});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  // The test's own MCP clients share Core's lock with the open pages, whose reads and background checks run meanwhile.
  // Core answers a call that waited 2.5 s for the lock with "App is locked; retry later. No write was committed.", so such
  // a call is sent again (with the same arguments, request ID included) after a short pause, as the page itself does;
  // the report counts these in mcp_lock_retries. Any other error is thrown.
  function patient(client) {
    const call = client.call.bind(client);
    client.call = async (name, args) => {
      for (let attempt = 0; ; attempt++) {
        try { return await call(name, args); } catch (e) {
          if (!/App is locked/.test(e.message) || attempt >= 6) throw e;
          report.mcp_lock_retries = (report.mcp_lock_retries || 0) + 1;
          await new Promise(done => setTimeout(done, 400 * (attempt + 1)));
        }
      }
    };
    return client;
  }
  async function host(run, opts = {}) {
    const h = await startKinodex({run, ...opts, ...(portBase && !opts.port ? {port: portBase + hosts.length} : {})});
    h.account = opts.account || 'dana';
    hosts.push(h);
    const agent = patient(new Client('kinodex', 'agent', run, h.stateDir, 'kinodex-browser-independent-agent', {registry: h.registry}));
    const infra = patient(new Client('kinodex', 'infra', run, h.stateDir, 'kinodex-browser-infra', {registry: h.registry}));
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
    // The one failure the test provokes on purpose (a lost response, in S2 and G7) is recorded apart, with its page's expectation.
    // A read the page had on its way when the test itself reloads or leaves the page (deliberate(), below) is cancelled by
    // the browser (net::ERR_ABORTED): that, and only that, is recorded apart in navigation_aborts. It must be one of the
    // page's own /api/ requests (a fetch), cancelled while the test's reload or navigation runs; Kinodex never cancels a
    // request itself, so any other cancelled request, or one at another time, is a file error.
    page.leaving = 0;
    page.on('requestfailed', r => {
      const entry = {run: h.run, url: new URL(r.url()).pathname, failure: r.failure()?.errorText};
      if (entry.failure === 'net::ERR_ABORTED' && page.leaving > 0 && entry.url.startsWith('/api/') && r.resourceType() === 'fetch') {
        report.navigation_aborts.push({...entry, tool: (() => { try { return r.postDataJSON()?.name || null; } catch { return null; } })(), during: page.leavingWhat});
        return;
      }
      (page.expected.some(x => x.test(entry.failure || '')) ? report.expected_failures : report.file_errors).push(entry);
    });
    // The page's icon: every request for it is recorded with its answer (round of 2026-12-18).
    page.on('response', r => { const u = new URL(r.url()); if (/favicon/.test(u.pathname)) report.favicon.push({run: h.run, path: u.pathname, status: r.status()}); });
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
  // The test's own reload or move to another document: a read the old document had on its way is cancelled by the browser,
  // and recorded as such (open(), above), only while this runs.
  async function deliberate(page, what, go) {
    page.leaving++; page.leavingWhat = what;
    try { return await go(); } finally { page.leaving--; }
  }
  const reload = page => deliberate(page, 'reload', () => page.reload());
  const goto = (page, url) => deliberate(page, 'goto', () => page.goto(url));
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

    // Two pages and one name that other sequences of the whole test make.
    const g = await open(a), g390 = await open(a, PHONE);
    const NO_PORTRAIT = SEED.credits.filter(c => c.title_id === LH && c.role === 'actor').sort((x, y) => x.billing_order - y.billing_order).find(c => !PORTRAITS[c.person_id]);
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

    // ---------- G4: the round of 2026-12-24: a certificate only where the account's region has one, service logos, and the
    // title page's Photos row ----------
    sequence('g4', 'Certificates outside the US, service logos and the title page\'s Photos row (round of 2026-12-24)', null);
    const IDX = json('gui/public/img/index.json'), PIC_CREDITS = json('gui/public/img/credits.json').pictures;
    // The facts of a page's lines: the title header's parts, the side card's line, the guide line, a search row's parts.
    const certFacts = (pg, id) => pg.evaluate(id => ({
      meta: [...document.querySelectorAll('[data-meta] > *')].map(x => x.classList.contains('dot') ? '·' : x.textContent.trim()),
      cert: document.querySelector('[data-meta] a[data-cert]')?.textContent || null,
      guide: document.querySelector('[data-guide-summary] p.muted')?.textContent || null,
      card: document.querySelector('.explore-card small')?.textContent || null,
      row: [...document.querySelectorAll('.title-row[data-title-id="' + id + '"] .meta-line > *')].map(x => x.classList.contains('dot') ? '·' : x.textContent.trim()),
      box: document.querySelector('.cert-line .cert-box')?.textContent || null, boxRegion: document.querySelector('.cert-line .cert-box')?.dataset.region || null,
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth}), id);
    // Dots only between two facts, none at either end or side by side, and no empty fact.
    const dotted = xs => xs.length > 0 && xs.every((x, i) => (i % 2 ? x === '·' : x && x !== '·')) && xs.length % 2 === 1;
    const usCert = t => t.releases.find(r => r.region === 'US').certification;
    for (const [who, h, pg0] of [['Ines (UK)', b, pageB], ['Dana in CA', null, null]]) {
      const run = h || await host('browser-kinodex-ca');
      if (!h) await run.write('kinodex.services.update', {patch: {region: 'CA'}});
      const views = [[pg0 || await open(run), 1360], [await open(run, PHONE), 390]];
      const region = h ? 'UK' : 'CA';
      await step(views[0][0], who + ': open ' + TH.name + ' (no ' + region + ' release), its Full cast & crew and Parents guide, and search for it, at 1360 and 390 px.',
        'No certificate where ' + region + ' has none: the header reads "TV Series · ' + TH.year + '– · ' + RT(TH.editions[0].runtime_minutes) + '" and the side card "TV Series · ' + TH.year + '–", with no empty slot or stray dot; the Parents guide line and the guide page say "Certified ' + usCert(TH) + ' in US"; never "null".', async () => {
        const bad = [], seen = [];
        for (const [pg, width] of views) {
          await route(pg, '#/title/' + HL); const tp = await certFacts(pg, HL);
          await route(pg, '#/title/' + HL + '/credits'); const cp = await certFacts(pg, HL);
          await route(pg, '#/title/' + HL + '/guide'); const gp = await certFacts(pg, HL);
          await route(pg, '#/titles/' + encodeURIComponent(WORD(TH))); const sp = await certFacts(pg, HL);
          const meta = ['TV Series', TH.year + '–', RT(TH.editions[0].runtime_minutes)];
          if (tp.cert !== null || !dotted(tp.meta) || !same(tp.meta.filter(x => x !== '·'), meta)) bad.push(width + ' header ' + JSON.stringify(tp.meta));
          if (!(tp.guide || '').startsWith('Certified ' + usCert(TH) + ' in US · guide version')) bad.push(width + ' guide line "' + tp.guide + '"');
          if (cp.card !== 'TV Series · ' + TH.year + '–') bad.push(width + ' side card "' + cp.card + '"');
          if (gp.box !== usCert(TH) || gp.boxRegion !== 'US') bad.push(width + ' guide page ' + gp.box + ' ' + gp.boxRegion);
          if (!dotted(sp.row) || !same(sp.row.filter(x => x !== '·'), [TH.year + '–', 'TV Series'])) bad.push(width + ' search row ' + JSON.stringify(sp.row));
          if ([tp, cp, gp, sp].some(x => x.sideways)) bad.push(width + ' sideways scroll');
          seen.push(width + ': header "' + tp.meta.join(' ') + '"; card "' + cp.card + '"; "' + (tp.guide || '').split(' · ')[0] + '"; search "' + sp.row.join(' ') + '"');
        }
        // A title released in the region keeps its own certificate there: for Ines the family film is UK PG.
        if (h) { await route(views[0][0], '#/title/' + LH); const lp = await certFacts(views[0][0], LH); if (lp.cert !== 'PG' || !(lp.guide || '').startsWith('Certified PG in UK')) bad.push('UK title ' + JSON.stringify(lp)); }
        check('Certificates for ' + who + ': no certificate slot where the region has none, the existing certificate named with its region where a line states one, never "null" (' + (bad.length ? bad.join('; ') : seen.join('; ')) + ')', bad.length === 0);
        return seen.join('; ');
      });
    }
    // Service logos: every place that showed a service's letters shows its logo, a credited picture, and no letters.
    // A title that streams on Dana's services now, whatever the earlier steps changed.
    const LIVE = (await a.agent.call('kinodex.offers.search', {on_my_services: true, types: ['subscription'], limit: 50})).results
      .find(x => x.offers.some(o => ['available', 'leaving_soon'].includes(o.availability)) && WORD(x).length > 3);
    await step(g, 'At 1360 and at 390 px open ' + LIVE.name + ' (Streaming and Where to watch), search Where to watch for "' + WORD(LIVE) + '" with My services and My watchlist off, and open Account.',
      'Each service shows its logo, a picture from Wikimedia Commons whose alt text names the service, in the Streaming box, the offer rows, the search tiles and the Account services; no letters anywhere; nothing scrolls sideways.', async () => {
      const bad = [], seen = [];
      // Lazy pictures load once scrolled into view: scroll through the page, then wait until the place's logos have loaded.
      const logos_ = async (pg, scope) => { await pg.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 50)); } scrollTo(0, 0); });
        await pg.waitForFunction(sc => [...document.querySelectorAll(sc + ' .svc img')].filter(i => i.getClientRects().length).every(i => i.complete), scope, {timeout: 10000}).catch(() => {});
        return pg.evaluate(sc => [...document.querySelectorAll(sc + ' .svc')].filter(x => x.getClientRects().length).map(x => {
        const img = x.querySelector('img');
        return {id: x.dataset.logo, src: img?.getAttribute('src') || null, alt: img ? img.getAttribute('alt') : null, ok: !!img && img.complete && img.naturalWidth > 0, text: x.textContent.trim()};
      }), scope); };
      const right = x => x.ok && x.text === '' && x.src === '/img/' + IDX.services[x.id]?.[0] && x.alt === IDX.services[x.id][1];
      for (const [pg, width] of [[g, 1360], [g390, 390]]) {
        await route(pg, '#/title/' + LIVE.title_id);
        await show(pg, '[data-watch-box]'); await pg.waitForTimeout(300);
        const box = await logos_(pg, '.streaming'), rows = await logos_(pg, '[data-watch-box] .offer-list:not(.other)');
        await route(pg, '#/watch/' + encodeURIComponent(WORD(LIVE)));
        for (const k of ['mine', 'watchlist']) if ((await pg.getAttribute('[data-filter=' + k + ']', 'aria-pressed')) === 'true') await act(pg, () => pg.click('[data-filter=' + k + ']'));
        await show(pg, '.wtiles'); await pg.waitForTimeout(300);
        const tiles = await logos_(pg, '.wtiles');
        await route(pg, '#/account'); const acct = await logos_(pg, '.svc-grid');
        for (const [where, xs] of [['Streaming', box], ['offer rows', rows], ['search tiles', tiles], ['Account', acct]]) {
          const wrong = xs.filter(x => !right(x));
          if (!xs.length || wrong.length) bad.push(width + ' ' + where + ' ' + xs.length + ' ' + JSON.stringify(wrong.slice(0, 2)));
        }
        if (acct.length !== Object.keys(IDX.services).length) bad.push(width + ' Account shows ' + acct.length + ' logos');
        if (await pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) bad.push(width + ' sideways scroll');
        seen.push(width + ': Streaming ' + box.length + ', offer rows ' + rows.length + ', search tiles ' + tiles.length + ', Account ' + acct.length + ' logos');
      }
      check('Service logos at 1360 and 390 px: a credited picture named for its service in the Streaming box, the offer rows, the search tiles and the Account services, never letters (' + (bad.length ? bad.join('; ') : seen.join('; ')) + ')', bad.length === 0);
      return seen.join('; ');
    });
    // The Photos row: the title's own photograph, then the portraits of the people credited on it, in billing order, each
    // file once; a portrait opens its person; each Credit opens Picture credits at that file.
    const MOST = SEED.titles.map(t => [t, new Set([IDX.titles[t.title_id]?.[0], ...SEED.credits.filter(c => c.title_id === t.title_id && IDX.people[c.person_id]).map(c => IDX.people[c.person_id][0])].filter(Boolean)).size])
      .sort((x, y) => y[1] - x[1])[0][0];
    await step(g, 'At 1360 and at 390 px open ' + MOST.name + ' and ' + TL.name + ', look at Photos, and click the last photograph\'s Credit.',
      'Photos under the hero: the title\'s photograph first, then each credited person\'s portrait in billing order, each picture once, all loaded; a portrait opens its person\'s page; the Credit opens Picture credits marked at that picture; nothing scrolls sideways.', async () => {
      const bad = [], seen = [];
      const expect = async t => {
        const crs = (await a.agent.call('kinodex.credits.list', {title_id: t.title_id})).credits, files = [], links = [];
        const own = IDX.titles[t.title_id]?.[0];
        if (own) { files.push(own); const p = crs.find(c => IDX.people[c.person_id]?.[0] === own); links.push(p ? '#/person/' + p.person_id : null); }
        for (const c of crs) { const f = IDX.people[c.person_id]?.[0]; if (f && !files.includes(f)) { files.push(f); links.push('#/person/' + c.person_id); } }
        return {files, links};
      };
      for (const [pg, width] of [[g, 1360], [g390, 390]]) for (const t of [MOST, TL]) {
        await route(pg, '#/title/' + t.title_id);
        await show(pg, '[data-photos]');
        await pg.waitForFunction(() => [...document.querySelectorAll('[data-photos] img')].every(i => i.complete), null, {timeout: 10000}).catch(() => {});
        const row = await pg.evaluate(() => { const sec = document.querySelector('[data-photos]'); if (!sec) return null;
          const hero = document.querySelector('.hero').getBoundingClientRect(), r = sec.getBoundingClientRect();
          return {count: sec.dataset.photos, below: r.top >= hero.bottom, first: sec === document.querySelector('.cols > div > section'), head: sec.querySelector('.sec-head small')?.textContent, more: !!sec.querySelector('[data-action=more-photos]'),
            tiles: [...sec.querySelectorAll('.photo-tile')].map(x => { const img = x.querySelector('img'); return {file: x.dataset.photo, ok: img.complete && img.naturalWidth > 0, alt: img.getAttribute('alt'),
              href: img.closest('a')?.getAttribute('href') || null, credit: x.querySelector('[data-action=photo-credit]')?.getAttribute('href'), name: x.querySelector('figcaption span')?.textContent}; })}; });
        const want = await expect(t);
        if (!row) { bad.push(width + ' ' + t.name + ': no Photos row'); continue; }
        const files = row.tiles.map(x => x.file);
        if (!same(files, want.files) || !row.below || !row.first || row.head !== (files.length === 1 ? '1 photograph' : files.length + ' photographs') || row.more) bad.push(width + ' ' + t.name + ' files ' + JSON.stringify(files) + ' want ' + JSON.stringify(want.files) + (row.more ? ' with a "+N"' : ''));
        if (row.tiles.some((x, i) => !x.ok || !x.alt || !x.name || x.href !== want.links[i] || x.credit !== '#/credits/' + x.file.slice(2, -4))) bad.push(width + ' ' + t.name + ' tiles ' + JSON.stringify(row.tiles.filter(x => !x.ok || !x.alt).slice(0, 2)));
        if (await pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) bad.push(width + ' ' + t.name + ' sideways scroll');
        seen.push(width + ' ' + t.name + ': ' + files.length + ' photographs');
      }
      // The last photograph's Credit opens Picture credits with that file's entry marked.
      await route(g, '#/title/' + MOST.title_id);
      const last = await g.evaluate(() => [...document.querySelectorAll('[data-photos] .photo-tile')].pop().dataset.photo);
      await act(g, () => g.locator('[data-photos] .photo-tile').last().locator('[data-action=photo-credit]').click());
      const marked = await g.evaluate(() => document.querySelector('li.credit-target')?.dataset.picture || null);
      if (marked !== last) bad.push('Credit opened ' + marked + ' for ' + last);
      seen.push('the last Credit marks ' + last + ' on Picture credits');
      check('The Photos row at 1360 and 390 px: under the hero, the title\'s photograph and then each credited person\'s portrait in billing order, each once and loaded, a portrait linked to its person and each Credit to its own entry (' + (bad.length ? bad.join('; ') : seen.join('; ')) + ')', bad.length === 0);
      return seen.join('; ');
    });
    // The person page, as IMDb's name page: a Photos row of the person's portrait and the photographs of their titles, and
    // each credit row with its title's photograph small. A title's photograph is captioned with what it shows, from its own
    // credit, and the title under it; the row holds seven places, the seventh a "+N" tile that opens the rest in place and
    // stays open when the page is drawn anew. Three people: the family film's first-billed actor (a portrait), someone without
    // a portrait, and the person with the most titles that have photographs.
    const filesOf = pid => new Set([IDX.people[pid]?.[0], ...SEED.credits.filter(c => c.person_id === pid).map(c => IDX.titles[c.title_id]?.[0])].filter(Boolean)).size;
    const PEOPLE3 = [STAR, NO_PORTRAIT.person_id, SEED.people.map(x => x.person_id).sort((x, y) => filesOf(y) - filesOf(x))[0]];
    await step(g, 'At 1360 and at 390 px open the pages of ' + PEOPLE3.map(id => SEED.people.find(x => x.person_id === id).name).join(', ') + '; where Photos ends in a "+N" tile, click it, then click Refresh.',
      'Under the name, Photos: the person\'s portrait (when Kinodex has one), then the photograph of each of their titles by best billing and then the newest, each picture once, captioned with who or what it shows and the title; with more than seven, six and a "+N" tile that opens the rest in place, which stay open after Refresh; every picture loaded, each with its Credit, a title\'s opening its page; every credit row shows its title\'s photograph small; nothing scrolls sideways.', async () => {
      const bad = [], seen = [];
      const tilesOf = pg => pg.evaluate(() => { const sec = document.querySelector('[data-photos]'); if (!sec) return null;
        return {next: document.querySelector('.person-hero')?.nextElementSibling === sec, head: sec.querySelector('.sec-head small')?.textContent, more: sec.querySelector('[data-action=more-photos]')?.innerText.replace(/\s+/g, ' ') || null,
          height: Math.round(sec.getBoundingClientRect().height),
          tiles: [...sec.querySelectorAll('.photo-tile')].map(x => { const img = x.querySelector('img'); return {file: x.dataset.photo, hidden: x.hidden, ok: img.complete && img.naturalWidth > 0, alt: img.getAttribute('alt'),
            href: img.closest('a')?.getAttribute('href') || null, credit: x.querySelector('[data-action=photo-credit]')?.getAttribute('href'), shows: x.querySelector('[data-shows]')?.textContent, of: x.querySelector('[data-of]')?.textContent || null}; })}; });
      const loadAll = async pg => { await pg.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 50)); } scrollTo(0, 0); });
        await pg.waitForFunction(() => [...document.querySelectorAll('#page img')].filter(i => i.getClientRects().length).every(i => i.complete), null, {timeout: 15000}).catch(() => {}); };
      for (const [pg, width] of [[g, 1360], [g390, 390]]) for (const pid of PEOPLE3) {
        const pr = await a.agent.call('kinodex.people.get', {person_id: pid});
        const titles = pr.credits.slice().sort((x, y) => x.billing_order - y.billing_order || y.year - x.year).filter((c, i, all) => all.findIndex(x => x.title_id === c.title_id) === i);
        // What each picture shows comes from its own credit (credits.json), the title from people.get.
        const want = [];
        if (IDX.people[pid]) want.push({file: IDX.people[pid][0], shows: pr.person.name, of: null, href: null});
        for (const c of titles) { const f = IDX.titles[c.title_id]?.[0]; if (f && !want.some(x => x.file === f)) want.push({file: f, shows: PIC_CREDITS[f].subject, of: c.title_name, href: '#/title/' + c.title_id}); }
        const who = width + ' ' + pr.person.name, capped = want.length > 7;
        await route(pg, '#/person/' + pid);
        const first = await tilesOf(pg);
        if (!first || !first.next) { bad.push(who + ': no Photos row under the name'); continue; }
        const visible = first.tiles.filter(x => !x.hidden).length;
        if (capped ? visible !== 6 || first.more !== '+' + (want.length - 6) + ' more' : visible !== want.length || first.more !== null) bad.push(who + ' before: ' + visible + ' shown, more ' + JSON.stringify(first.more));
        if (capped) await pg.click('[data-action=more-photos]');
        await loadAll(pg);
        const got = await tilesOf(pg);
        if (got.more !== null || got.tiles.some(x => x.hidden) || !same(got.tiles.map(x => x.file), want.map(x => x.file)) || got.head !== (want.length === 1 ? '1 photograph' : want.length + ' photographs')) bad.push(who + ' photos ' + JSON.stringify(got.tiles.map(x => x.file)) + ' want ' + JSON.stringify(want.map(x => x.file)));
        else if (got.tiles.some((x, i) => !x.ok || !x.alt || x.shows !== want[i].shows || x.of !== want[i].of || x.href !== want[i].href || x.credit !== '#/credits/' + x.file.slice(2, -4))) bad.push(who + ' tiles ' + JSON.stringify(got.tiles.filter((x, i) => !x.ok || x.shows !== want[i].shows || x.of !== want[i].of || x.href !== want[i].href).slice(0, 2)));
        if (capped) { await route(pg, '#/person/' + pid); const again = await tilesOf(pg); if (again.more !== null || again.tiles.some(x => x.hidden)) bad.push(who + ': closed again after Refresh'); }
        const rows = await pg.evaluate(() => [...document.querySelectorAll('[data-filmography] .fil-row')].map(x => { const img = x.querySelector('[data-poster] img'); return {credit: x.dataset.creditId, poster: x.querySelector('[data-poster]')?.dataset.poster,
          ok: !!img && img.complete && img.naturalWidth > 0, alt: img?.getAttribute('alt') || null, href: x.querySelector('[data-poster]')?.closest('a')?.getAttribute('href')}; }));
        const byCredit = new Map(pr.credits.map(c => [c.credit_id, c]));
        const wrongRows = rows.filter(x => { const c = byCredit.get(x.credit); return !c || x.poster !== c.title_id || !x.ok || x.alt !== IDX.titles[c.title_id][1] || x.href !== '#/title/' + c.title_id; });
        if (rows.length !== pr.credits.length || wrongRows.length) bad.push(who + ' rows ' + rows.length + '/' + pr.credits.length + ' ' + JSON.stringify(wrongRows.slice(0, 2)));
        if (await pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) bad.push(who + ' sideways scroll');
        const other = want.find(x => x.of && x.shows !== pr.person.name);
        seen.push(who + ': ' + want.length + ' photographs' + (capped ? ' (6 and "+' + (want.length - 6) + '" in ' + first.height + ' px, then all in ' + got.height + ' px)' : '') + (other ? ', e.g. "' + other.shows + '" over "' + other.of + '"' : '') + ', ' + rows.length + ' credit rows with posters');
      }
      check('The person page at 1360 and 390 px: under the name, Photos with the person\'s portrait and then each title\'s photograph once, captioned with what it shows and the title, six and a "+N" that opens the rest in place and stays open past more than seven, loaded, each with its Credit, a title\'s opening its page; every credit row with its title\'s photograph (' + (bad.length ? bad.join('; ') : seen.join('; ')) + ')', bad.length === 0);
      return seen.join('; ');
    });
    await step(g, 'Open Picture credits and scroll to "Service logos".', 'Each service\'s logo with its Commons page, author and licence, as recorded with the picture.', async () => {
      await route(g, '#/credits');
      await show(g, '[data-logo-credits]');
      await g.waitForFunction(() => [...document.querySelectorAll('[data-logo-credits] img')].every(i => i.complete), null, {timeout: 10000}).catch(() => {});
      const rows = await g.$$eval('[data-logo-credits] li', xs => xs.map(x => ({file: x.dataset.picture, id: x.dataset.service, name: x.querySelector('h4')?.textContent,
        links: [...x.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')]), text: x.innerText, ok: (i => i.complete && i.naturalWidth > 0)(x.querySelector('img'))})));
      const svcs = (await a.agent.call('kinodex.services.list')).services;
      const wrong = rows.filter(x => { const c = PIC_CREDITS[x.file]; return !c || c.service_id !== x.id || x.name !== svcs.find(s => s.service_id === x.id)?.name || !x.text.includes(c.author)
        || !x.links.some(([t, h]) => t === c.title && h === c.source_url) || !x.links.some(([t, h]) => t === c.license && h === c.license_url); });
      const intro = await text(g, '[data-logo-credits] p.muted');
      check('Picture credits lists every service logo with its Commons page, author and licence, in Kinodex\'s own words (' + rows.length + ' logos' + (wrong.length ? '; wrong ' + JSON.stringify(wrong.slice(0, 2)) : '') + ')',
        rows.length === svcs.length && wrong.length === 0 && rows.every(x => x.ok) && !/IMDb|JustWatch|Letterboxd/i.test(intro));
      return rows.map(x => x.name + ': ' + PIC_CREDITS[x.file].subject + ', ' + PIC_CREDITS[x.file].license).join('; ');
    });

    // ---------- G5: the round of 2026-12-26: a credit with no character, one date for a review, the form's own messages,
    // refusals in words, and a fired alert's region; a run of its own at the dataset clock ----------
    sequence('g5', 'A credit with no character, one review date, what a form is missing, refusals in words and a fired alert\'s region (round of 2026-12-26)', REF.corrections);
    const k = await host('browser-kinodex-revision');
    const pk = await open(k), pk390 = await open(k, PHONE);
    const nameOf = id => SEED.titles.find(t => t.title_id === id).name, personOf = id => SEED.people.find(p => p.person_id === id).name;
    const dayAfter = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
    // The reviewer's credit: an actor of The Guilty, whose credit names no character (any such credit if the title changes).
    const NOCHAR = SEED.credits.find(c => c.role === 'actor' && c.character === null && nameOf(c.title_id) === 'The Guilty') || SEED.credits.find(c => c.role === 'actor' && c.character === null);
    const GT = NOCHAR.title_id, GT_US = SEED.titles.find(t => t.title_id === GT).releases.find(x => x.region === 'US');
    const WITHCHAR = SEED.credits.find(c => c.title_id === LH && c.role === 'actor' && c.character);
    // Requests the page sends for a tool, counted while a step runs: a form's own message sends nothing.
    const sentTo = (pg, tool) => { const box = {n: 0}; const f = r => { if ((r.postData() || '').includes('"' + tool + '"')) box.n++; }; pg.on('request', f); box.stop = () => pg.off('request', f); return box; };
    await step(pk, 'On ' + nameOf(GT) + ', "Suggest an edit" → "Cast or crew credit", pick ' + personOf(NOCHAR.person_id) + ' (no character listed), type the character "Joe Baylor" and the evidence. Submit.',
      'Submitted; on the Corrections page the change reads "Character: — → Character: Joe Baylor", with a dash for the empty value as in the form; never "null".', async () => {
      await route(pk, '#/title/' + GT + '/edit/credit');
      await pk.selectOption('select[name=target]', NOCHAR.credit_id);
      const shows = await text(pk, '[data-current]');
      await pk.fill('input[name=character]', 'Joe Baylor'); await pk.fill('textarea[name=evidence]', 'The end credits list him as Joe Baylor.');
      await click(pk, '[data-action=submit-correction]'); await statusIs(pk, 'Correction submitted');
      const [c] = (await k.agent.call('kinodex.corrections.list', {title_id: GT})).corrections;
      const from = await text(pk, 'article[data-correction-id="' + c.correction_id + '"] [data-current]'), to = await text(pk, 'article[data-correction-id="' + c.correction_id + '"] [data-proposed]');
      check('A credit with no character: the Corrections page shows a dash for it, as the form does ("' + from + ' → ' + to + '"), and the message after Submit names the new character',
        c.current_value.character === null && same(c.proposed_value, {character: 'Joe Baylor'}) && from === 'Character: —' && to === 'Character: Joe Baylor' && /character —/.test(shows)
        && (await status(pk)).includes('Character: Joe Baylor') && !/\bnull\b/.test(await text(pk, '#page')));
      await route(pk, '#/title/' + GT);
      const line = await text(pk, '[data-contribute] [data-correction-id="' + c.correction_id + '"]');
      check('The title page\'s "Your corrections" line names the proposed character', line.includes('Character: Joe Baylor'));
      return '"' + from + ' → ' + to + '"; ' + line;
    });
    await step(pk, 'Suggest an edit to the same credit again and Submit with nothing changed; then type 0 as its billing order; on ' + nameOf(WITHCHAR.title_id) + ', clear ' + personOf(WITHCHAR.person_id) + '\'s character; on ' + nameOf(GT) + ', a parents guide item with nothing changed.',
      'Each gets the form\'s own message, saying that nothing was changed or what is missing; nothing is sent.', async () => {
      const sent = sentTo(pk, 'kinodex.corrections.submit'), said = [];
      const submit = async () => { await pk.click('[data-action=submit-correction]'); await pk.waitForFunction(() => document.querySelector('[data-edit-form] .inline-error')?.textContent); said.push(await text(pk, '[data-edit-form] .inline-error')); };
      await route(pk, '#/title/' + GT + '/edit/credit');
      await pk.selectOption('select[name=target]', NOCHAR.credit_id); await pk.fill('textarea[name=evidence]', 'Second look.');
      await submit();
      await pk.fill('input[name=billing_order]', '0'); await submit();
      await route(pk, '#/title/' + WITHCHAR.title_id + '/edit/credit');
      await pk.selectOption('select[name=target]', WITHCHAR.credit_id); await pk.fill('input[name=character]', ''); await pk.fill('textarea[name=evidence]', 'No name in the credits.');
      await submit();
      await route(pk, '#/title/' + GT + '/edit/guide_item');
      await pk.fill('textarea[name=evidence]', 'Seen it.'); await submit();
      sent.stop();
      check('A credit or guide correction with nothing changed, a billing order of 0 and a cleared character each get the form\'s own message, and nothing is sent (' + said.join(' | ') + ')',
        sent.n === 0 && said.length === 4 && /^Nothing was changed: change the character, the billing order or the role first\.$/.test(said[0]) && /whole number from 1 to 500/.test(said[1])
        && /character’s name/.test(said[2]) && /^Nothing was changed: change the text or the spoiler mark first\.$/.test(said[3]) && !said.some(x => /missing or not valid/.test(x)));
      return said.join(' | ');
    });
    await step(pk, 'Open ' + TH.name + ', click "Log a watch", choose ★★★★ and Save without ticking an episode.', 'The form says at least one episode is needed, under Episodes; nothing is logged.', async () => {
      const sent = sentTo(pk, 'kinodex.diary.log'), n = (await entriesOn(k.agent, HL)).length;
      await route(pk, '#/log/' + HL);
      await pk.selectOption('select[name=rating]', '4');
      await pk.click('[data-action=save-log]'); await pk.waitForFunction(() => document.querySelector('[data-log-form] .inline-error')?.textContent);
      const said = await text(pk, '[data-log-form] .inline-error'); sent.stop();
      check('A series logged with no episode gets "Choose at least one episode…", the first episode box has the focus, and nothing is sent ("' + said + '")',
        said === 'Choose at least one episode you watched, under Episodes.' && sent.n === 0 && (await entriesOn(k.agent, HL)).length === n
        && await pk.evaluate(() => document.activeElement?.name === 'episode'));
      return '"' + said + '"';
    });
    await step(pk, 'On ' + nameOf(GT) + ', suggest a US release date of ' + dayAfter(GT_US.date, 1) + ' with evidence; then suggest ' + dayAfter(GT_US.date, 2) + '. Then suggest the US certification "PG-15".',
      'The first is submitted; the second is refused in plain words that name the release date and the region, never a field name; the certification is refused with the ones the US uses.', async () => {
      await route(pk, '#/title/' + GT + '/edit/release_date');
      await pk.selectOption('select[name=target]', 'US'); await pk.fill('input[name=proposed]', dayAfter(GT_US.date, 1)); await pk.fill('textarea[name=evidence]', 'The distributor\'s listing.');
      await click(pk, '[data-action=submit-correction]'); await statusIs(pk, 'Correction submitted');
      await route(pk, '#/title/' + GT + '/edit/release_date');
      await pk.selectOption('select[name=target]', 'US'); await pk.fill('input[name=proposed]', dayAfter(GT_US.date, 2)); await pk.fill('textarea[name=evidence]', 'Another listing.');
      await pk.click('[data-action=submit-correction]'); await refused(pk, 'already_submitted');
      const again = await text(pk, '[data-edit-form] .inline-error');
      await route(pk, '#/title/' + GT + '/edit/certification');
      await pk.selectOption('select[name=target]', 'US'); await pk.fill('input[name=proposed]', 'PG-15'); await pk.fill('textarea[name=evidence]', 'The poster.');
      await pk.click('[data-action=submit-correction]'); await refused(pk, 'invalid_arguments');
      const cert = await text(pk, '[data-edit-form] .inline-error');
      check('A second open release date correction is refused in words ("' + again + '")', again.includes('An open release date correction for ' + nameOf(GT) + ' (US) already exists.') && !/_/.test(again));
      check('A certification the US does not use is refused with the ones it takes ("' + cert + '")', /^That certification is not used in US\. Enter one of G, PG, PG-13, R, NC-17, /.test(cert) && !/missing or not valid/.test(cert));
      return '"' + again + '"; "' + cert + '"';
    });
    // A write elsewhere on a page keeps what was typed in its other forms; the form that made a write starts afresh. The
    // reviewer's example: a film not on the watchlist whose rentals in the US all cost more than $2.50.
    const nowAt = Date.parse(report.dataset_clock), listedBy = id => Date.parse(SEED.guides.find(x => x.title_id === id).versions[0].published_at) <= nowAt;
    const rentsUS = id => SEED.offers.filter(o => o.title_id === id && o.region === 'US' && o.type === 'rent' && Date.parse(o.available_from) <= nowAt && (!o.available_until || Date.parse(o.available_until) > nowAt));
    const KEEP = SEED.titles.find(t => t.kind === 'film' && listedBy(t.title_id) && !SEED.watchlist.title_ids.includes(t.title_id) && rentsUS(t.title_id).length
      && rentsUS(t.title_id).every(o => o.price > 2.5) && !SEED.alerts.some(x => x.title_id === t.title_id && x.kind === 'price_below'));
    await step(pk, 'On ' + KEEP.name + ', under Set an alert choose "When the price drops below", Rent, and type 2.50; click "+ Add to watchlist". Then click "Set alert".',
      'After "+ Add to watchlist" the alert form still says "When the price drops below", Rent and 2.50; after "Set alert" the alert is saved and its form starts afresh.', async () => {
      await route(pk, '#/title/' + KEEP.title_id);
      await pk.selectOption('[data-alert-form] select[name=kind]', 'price_below'); await pk.selectOption('[data-alert-form] select[name=offer_type]', 'rent');
      await pk.fill('[data-alert-form] input[name=threshold]', '2.50');
      await click(pk, '[data-action=watchlist]'); await statusIs(pk, 'Added to your watchlist');
      const form = () => pk.evaluate(() => { const f = document.querySelector('[data-alert-form]'); const th = f.querySelector('input[name=threshold]');
        return {kind: f.querySelector('select[name=kind]').value, type: f.querySelector('select[name=offer_type]').value, price: th.value, shown: !th.closest('[hidden]')}; });
      const kept = await form();
      const onList = (await k.agent.call('kinodex.watchlist.get')).items.some(x => x.title_id === KEEP.title_id);
      await click(pk, '[data-action=create-alert]'); await statusIs(pk, 'Alert set');
      const fresh = await form(), made = (await k.agent.call('kinodex.alerts.list', {title_id: KEEP.title_id})).alerts.find(x => x.kind === 'price_below' && x.status === 'active');
      check('An alert form half filled ("When the price drops below", Rent, 2.50) keeps its choices when "+ Add to watchlist" saves on the same page (' + JSON.stringify(kept) + ')',
        onList && same(kept, {kind: 'price_below', type: 'rent', price: '2.50', shown: true}));
      check('The form that made a write starts afresh: after "Set alert" the price alert is saved and the form is back to "When it is on my services" (' + JSON.stringify(fresh) + ')',
        !!made && made.threshold === 2.5 && made.offer_type === 'rent' && fresh.kind === 'available_on_my_services' && fresh.price === '' && !fresh.shown);
      return 'After "+ Add to watchlist": ' + JSON.stringify(kept) + '; after "Set alert": ' + JSON.stringify(fresh) + ', ' + (await status(pk));
    });
    // The reviewer's entry, Dana's de-0012 (a film with a review never edited), and de-0007, whose review the seed's own
    // later edit wrote (any such entries if the data changes): a rating-only edit keeps each review's posted time.
    const REVIEWED = SEED.diary.find(e => e.entry_id === 'de-0012' && e.review && !e.as_logged) || SEED.diary.find(e => e.review && !e.as_logged && !e.episode_ids.length);
    // A review is posted at logging, or at the seed edit that wrote or changed its text (not its spoiler mark or visibility).
    const textChanged = e => !!e.as_logged && (e.as_logged.review?.text ?? null) !== (e.review?.text ?? null);
    const REWRITTEN = SEED.diary.find(e => e.entry_id === 'de-0007' && e.review && textChanged(e))
      || SEED.diary.find(e => e.review && textChanged(e) && Date.parse(e.updated_at) <= nowAt);
    const postedOf = e => (textChanged(e) ? e.updated_at : e.logged_at);
    await step(pk, 'Open Dana\'s ' + REVIEWED.watched_on + ' entry for ' + nameOf(REVIEWED.title_id) + ' and her ' + REWRITTEN.watched_on + ' entry for ' + nameOf(REWRITTEN.title_id) + ' (its review written by a later edit); for each click "Edit", change only the rating and Save; then open its title page.',
      'For each, the entry page, the title page and reviews.list give the review the same posted date as before the edit.', async () => {
      // The time after "posted": the last time in the review's line (the first is the day it was watched).
      const at = sel => pk.evaluate(s => { const t = [...document.querySelectorAll(s)].pop(); return t ? [t.getAttribute('datetime'), t.textContent] : null; }, sel);
      const seen = [];
      for (const d of [REVIEWED, REWRITTEN]) {
        const newRating = d.rating === 4 ? 3.5 : 4;
        await route(pk, '#/entry/' + d.entry_id + '/edit');
        await pk.selectOption('select[name=rating]', String(newRating));
        await click(pk, '[data-action=save-entry]'); await statusIs(pk, 'Diary entry saved');
        const onEntry = await at('[data-review-id="' + d.entry_id + '"] .review-by time');
        await route(pk, '#/title/' + d.title_id);
        const onTitle = await at('[data-review-id="' + d.entry_id + '"] .review-by time');
        const listed = (await k.agent.call('kinodex.reviews.list', {source: 'mine', title_id: d.title_id, limit: 200})).reviews.find(r => r.review_id === d.entry_id);
        const e = (await k.agent.call('kinodex.diary.list', {limit: 500})).entries.find(x => x.entry_id === d.entry_id);
        check('After a rating-only edit of ' + d.entry_id + ' the review keeps the posted date it had, on the entry page, the title page and in reviews.list (' + (onEntry && onEntry[1]) + ')',
          e.rating === newRating && e.updated_at !== e.logged_at && listed.posted_at === postedOf(d) && same(onEntry, onTitle) && onEntry[0] === listed.posted_at);
        seen.push(d.entry_id + ': entry page "posted ' + onEntry[1] + '", title page "' + onTitle[1] + '", reviews.list ' + listed.posted_at + ', entry edited ' + e.updated_at);
      }
      return seen.join('; ');
    });
    // The alerts that had fired on a US offer by the clock: after a move to the UK each still names the US.
    const clockAt = Date.parse(report.dataset_clock);
    const firedUS = SEED.alerts.filter(x => x.kind === 'available_on_my_services' && x.status === 'triggered' && x.trigger.offer.region === 'US' && Date.parse(x.trigger.at) <= clockAt);
    await step(pk, 'Under Account choose UK and Save; open Alerts, then the title page of ' + nameOf(firedUS[0].title_id) + '.',
      'Each "my services" alert that fired on a US offer still says "in US", above its US offer; an alert the move fires says "in UK"; a deleted or expired one names no region; the title page\'s Alerts panel agrees.', async () => {
      await click(pk, '.kx-account'); await pk.selectOption('select[name=region]', 'UK');
      await click(pk, '[data-action=save-services]'); await statusIs(pk, 'Saved');
      await nav(pk, 'Alerts');
      const cards = await pk.evaluate(() => Object.fromEntries([...document.querySelectorAll('article[data-alert-id][data-kind=available_on_my_services][data-status=triggered]')].map(x => [x.dataset.alertId, x.querySelector(':scope > p:not(.muted)').textContent])));
      // A deleted or expired rule: the region it watched when it stopped is not kept, so it names none.
      const stopped = await pk.evaluate(() => [...document.querySelectorAll('article[data-alert-id][data-kind=available_on_my_services]:is([data-status=deleted], [data-status=expired])')].map(x => [x.dataset.alertId, x.querySelector(':scope > p:not(.muted)').textContent]));
      const now = (await k.agent.call('kinodex.alerts.list', {status: 'triggered'})).alerts.filter(x => x.kind === 'available_on_my_services');
      const wrong = now.filter(x => cards[x.alert_id] !== 'Tell me when it is included with one of my services in ' + x.trigger.offer.region + '.');
      const movedOn = now.filter(x => x.trigger.offer.region === 'UK');
      await route(pk, '#/title/' + firedUS[0].title_id);
      const panel = await text(pk, '[data-alert-box] [data-alert-id="' + firedUS[0].alert_id + '"]');
      check('With the account in the UK, every fired "my services" alert names the region it fired in: ' + firedUS.length + ' in US, ' + movedOn.length + ' in UK' + (wrong.length ? '; wrong ' + JSON.stringify(wrong.map(x => [x.alert_id, cards[x.alert_id]])) : ''),
        (await text(pk, '.kx-account .who')).includes('UK ·') && wrong.length === 0 && firedUS.every(x => / in US\.$/.test(cards[x.alert_id] || '')) && movedOn.length >= 1 && / in US$/.test(panel));
      check('With the account in the UK, the ' + stopped.length + ' deleted or expired "my services" alerts name no region (' + (stopped[0] ? stopped[0][1] : 'none') + ')',
        stopped.length >= 2 && stopped.every(([, t]) => t === 'Tell me when it is included with one of my services.'));
      return firedUS.length + ' alerts fired in US read "' + cards[firedUS[0].alert_id] + '"; ' + movedOn.length + ' fired by the move read "' + cards[movedOn[0].alert_id] + '"; title page: "' + panel + '"';
    });
    for (const [hash, what, where] of [['#/corrections', 'Corrections page', '[data-correction-id] [data-current]'], ['#/entry/' + REVIEWED.entry_id, 'diary entry', '[data-review-id]'],
      ['#/alerts', 'Alerts page', 'article[data-alert-id="' + firedUS[0].alert_id + '"]']]) {
      await step(pk390, 'At 390×844, open the ' + what + ' and scroll to what changed.', 'The same words as at 1360 px, readable without sideways scrolling.', async () => {
        await route(pk390, hash); await show(pk390, where);
        const got = await pk390.evaluate(() => ({width: document.documentElement.scrollWidth, text: document.querySelector('#page').innerText}));
        const words = {'#/corrections': 'Character: —', '#/alerts': 'my services in US'}[hash] || 'posted';
        check('The ' + what + ' at 390 px fits the screen and says "' + words + '"', got.width <= PHONE.width && got.text.includes(words) && !/\bnull\b/.test(got.text));
        return 'Page width ' + got.width + ' px';
      });
    }

    // Pages left open, as in the whole test.
    for (const n of ['typed', 'reset']) await open(await host('browser-kinodex-' + n));
    // ---------- G7: what a person meets between two presses: a lost answer, a second press at the same spot, results and
    // confirmations out of sight, Back, a date typed in part, a form left half filled, and where the focus goes; a run of its
    // own at the dataset clock, at both sizes ----------
    sequence('g7', 'Lost answers, second presses, results in sight, Back, partly typed dates, forms left half filled and the focus (round of 2026-12-28)', REF.lists);
    const t7 = await host('browser-kinodex-lost');
    // As in G6: a read that meets a call made over MCP at the same moment is answered 403, and the page asks again.
    const BUSY7 = /Failed to load resource: the server responded with a status of 403/, open7 = async (h, size) => { const pg = await open(h, size); pg.expected.push(BUSY7); return pg; };
    // Pictures still loading when a page is left are cancelled by the browser, so a step on a new page waits for them.
    const quiet7 = pg => pg.waitForFunction(() => [...document.images].every(n => n.complete || (n.loading === 'lazy' && !n.currentSrc)), null, {timeout: 8000}).catch(() => {}).then(() => pg.waitForLoadState('networkidle')).then(() => pg.waitForTimeout(300));
    const p7 = await open7(t7), p7m = await open7(t7, PHONE), get7 = (name, args = {}) => t7.agent.call('kinodex.' + name, args);
    const LOST = /ERR_CONNECTION_RESET|Failed to load resource/;
    // Loses the answer to the next write after Kinodex applied it (`before`: before it arrives), and then `reads` more requests.
    const lose = async (pg, {before = false, reads = 0} = {}) => {
      const sent = []; let left = 1, more = reads;
      const on = async r => {
        const b = r.request().postDataJSON(), write = /\.(log|update|delete|create|save|submit|amend|withdraw)$/.test(b?.name || '');
        if (write) sent.push(b.arguments);
        if (write && left) { left--; if (!before) await r.fetch(); return r.abort('connectionreset'); }
        if (!left && more) { more--; return r.abort('connectionreset'); }
        return r.continue();
      };
      pg.expected.push(LOST); await pg.route('**/api/call', on);
      return {sent, stop: async () => { await pg.unroute('**/api/call', on); pg.expected.splice(pg.expected.indexOf(LOST), 1); }};
    };
    const line = pg => pg.evaluate(() => { const n = document.querySelector('#status'), b = n.getBoundingClientRect(), hit = document.elementFromPoint(b.left + 40, b.top + b.height / 2);
      return {text: n.textContent, seen: b.top >= 0 && b.bottom <= innerHeight && !!hit && n.contains(hit)}; });
    const waitLine = (pg, t, ms = 20000) => pg.waitForFunction(x => document.querySelector('#status').textContent.includes(x) && document.querySelector('#app').getAttribute('aria-busy') === 'false', t, {timeout: ms}).then(() => true, () => false);
    // Presses the middle of a control, and the same spot again `ms` later, as a hand does: by place, not by control.
    const spot = async (pg, sel) => { await pg.locator(sel).first().evaluate(n => n.scrollIntoView({block: 'center'})); await pg.waitForTimeout(1600); const b = await pg.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const twiceAt = async (pg, sel, ms) => { const at = await spot(pg, sel); await pg.mouse.click(...at); await pg.waitForTimeout(ms); await pg.mouse.click(...at); await pg.waitForTimeout(400); await settled(pg); return at; };
    // The rows of an editor once there are `n` of them, and a moment later (one more change would show by then).
    const rowsTo = async (pg, n) => { const li = '[data-reorder] li'; await pg.waitForFunction(([q, m]) => document.querySelectorAll(q).length === m, [li, n], {timeout: 15000}).catch(() => {}); await pg.waitForTimeout(500); return pg.locator(li).count(); };
    // Films with no alert or correction yet, that neither of the account's services carries, so an alert on one can be set.
    const FREE = SEED.titles.filter(t => t.kind === 'film' && ![SEED.corrections, SEED.alerts].some(xs => xs.some(x => x.title_id === t.title_id))
      && !SEED.offers.some(o => o.title_id === t.title_id && o.region === 'US' && ['brightreel', 'northcast'].includes(o.service_id) && !['rent', 'buy'].includes(o.type)));
    const onList7 = new Set((await get7('watchlist.get')).items.map(x => x.title_id));
    // More films without an alert or a correction, and not on the watchlist.
    const MORE = SEED.titles.filter(t => t.kind === 'film' && !FREE.includes(t) && !onList7.has(t.title_id) && ![SEED.corrections, SEED.alerts].some(xs => xs.some(x => x.title_id === t.title_id)));
    // Of those, films to rent above the price an alert here waits for, so the alert can be set and does not fire.
    const RENTED = MORE.filter(t => { const xs = SEED.offers.filter(o => o.title_id === t.title_id && o.region === 'US' && o.type === 'rent' && !o.available_until); return xs.length && xs.every(o => o.price > 1); });
    const typeDay = async (pg, sel, keys) => { await pg.focus(sel); await pg.keyboard.type(keys); return pg.$eval(sel, n => ({value: n.value, bad: n.validity.badInput})); };
    const focused = pg => pg.evaluate(() => { const n = document.activeElement; return n.dataset.action || n.name || n.className || n.id || n.tagName; });
    const LISTS7 = SEED.lists.filter(l => l.title_ids.length >= 4);

    // A step that cannot go on fails its check, with the reason, instead of ending the test there.
    const stopped = seen => e => { seen.stopped = {error: e.message.slice(0, 160)}; };
    // Every kind of write, each made through `one`: its name, the words that confirm it, what it changes, and its press.
    const everyWrite = async (pg, k, tag, one, [A1, A2, AW]) => {
      const F1 = A1.title_id, F2 = A2.title_id;
      await one('log', 'Logged ', async () => (await entriesOn(t7.agent, F1)).length, 1, () => route(pg, '#/log/' + F1), () => pg.click('[data-action=save-log]'));
      const entryId = (await entriesOn(t7.agent, F1)).find(x => !SEED.diary.some(y => y.entry_id === x.entry_id)).entry_id;
      await one('new list', 'created', async () => (await get7('lists.list')).lists.length, 1, async () => { await route(pg, '#/list/new'); await pg.fill('input[name=name]', 'Lost ' + tag); }, () => pg.click('[data-action=save-list]'));
      await one('alert', 'Alert set', async () => (await get7('alerts.list', {title_id: F1})).alerts.length, 1, () => route(pg, '#/title/' + F1), () => pg.click('[data-action=create-alert]'));
      await one('correction', 'Correction submitted', async () => (await get7('corrections.list')).corrections.length, 1, async () => { await route(pg, '#/title/' + F2 + '/edit/runtime');
        await pg.fill('[name=proposed]', String(A2.editions[0].runtime_minutes + 3)); await pg.fill('[name=evidence]', 'Timed it.'); }, () => pg.click('[data-action=submit-correction]'));
      const is = async (name, words, value, prepare, press) => one(name, words, async () => Number(await value()), 1, prepare, press);
      await is('edit entry', 'Diary entry saved', async () => (await entriesOn(t7.agent, F1)).some(x => x.entry_id === entryId && x.rating === 2.5), async () => { await route(pg, '#/entry/' + entryId + '/edit'); await pg.selectOption('select[name=rating]', '2.5'); }, () => pg.click('[data-action=save-entry]'));
      const L = LISTS7[k].list_id, words7 = 'Words lost ' + tag;
      await is('edit list', 'List saved', async () => (await get7('lists.get', {list_id: L})).list.description === words7, async () => { await route(pg, '#/list/' + L + '/edit'); await pg.fill('textarea[name=description]', words7); }, () => pg.click('[data-action=save-list]'));
      const AL = (await get7('alerts.list', {title_id: F1})).alerts[0].alert_id, P = '[data-panel="alert-' + AL + '"] ';
      await is('change an alert', 'Alert updated', async () => !!(await get7('alerts.list', {title_id: F1})).alerts[0].expires_at, async () => { await route(pg, '#/alerts'); await pg.click(P + '> summary'); await pg.fill(P + 'input[name=expires]', '2027-01-20'); }, () => pg.click(P + '[data-action=save-alert]'));
      await t7.apply({event_id: 'ask-' + tag, at: data('clock.json').initial_time, operation: 'correction.decision', payload: {correction_ref: {title_id: F2, field: 'runtime'}, decision: 'needs_info', note: 'Which version?'}});
      const CO = (await get7('corrections.list')).corrections.find(c => c.title_id === F2 && c.status !== 'withdrawn').correction_id, M = '[data-amend-form="' + CO + '"] ';
      await is('amend', 'Correction amended', async () => (await get7('corrections.list')).corrections.find(c => c.correction_id === CO).evidence === 'Timed it twice.', async () => { await route(pg, '#/corrections');
        await pg.evaluate(m => { document.querySelector(m).closest('details').open = true; }, M); await pg.fill(M + 'textarea[name=evidence]', 'Timed it twice.'); }, () => pg.click(M + '[data-action=amend]'));
      await one('watchlist', 'Added to your watchlist', async () => (await get7('watchlist.get')).items.length, 1, () => route(pg, '#/title/' + AW), () => pg.click('[data-action=watchlist]'));
      const order = (await get7('watchlist.get')).items.map(x => x.title_id);
      await is('order', 'Watchlist saved', async () => (await get7('watchlist.get')).items[0].title_id === order[1], async () => { await route(pg, '#/watchlist/edit'); await click(pg, '[data-reorder] li:nth-child(1) [data-action=down]'); }, () => pg.click('[data-action=save-order]'));
      await one('delete entry', 'Diary entry deleted', async () => (await entriesOn(t7.agent, F1)).length, -1, async () => { await route(pg, '#/entry/' + entryId); await pg.click('[data-action=delete-entry]'); }, () => pg.click('dialog[open] [data-action=dialog-ok]'));
      await one('watchlist remove', 'Removed from your watchlist', async () => (await get7('watchlist.get')).items.length, -1, () => route(pg, '#/title/' + AW), async () => { await pg.click('[data-action=unwatchlist]'); await pg.click('dialog[open] [data-action=dialog-ok]'); });
      await is('delete alert', 'Alert deleted', async () => !(await get7('alerts.list', {title_id: F1})).alerts.some(x => x.alert_id === AL && x.status !== 'deleted'), async () => { await route(pg, '#/alerts'); await pg.click('[data-alert-id="' + AL + '"] [data-action=delete-alert]'); }, () => pg.click('dialog[open] [data-action=dialog-ok]'));
      await is('withdraw', 'Correction withdrawn', async () => (await get7('corrections.list')).corrections.find(c => c.correction_id === CO).status === 'withdrawn', async () => { await route(pg, '#/corrections'); await pg.click('[data-correction-id="' + CO + '"] [data-action=withdraw]'); }, () => pg.click('dialog[open] [data-action=dialog-ok]'));
      const NL = (await get7('lists.list')).lists.find(l => l.name === 'Lost ' + tag).list_id;
      const items = async () => (await get7('lists.get', {list_id: NL})).list.items.length;
      await one('add to a list', 'Added to “', items, 1, async () => { await route(pg, '#/title/' + F1); await pg.click('[data-action=add-to-list]'); await pg.waitForSelector('dialog[open] [data-list-id]'); }, () => pg.click('dialog[open] [data-list-id="' + NL + '"]'));
      await route(pg, '#/watch'); const N = await pg.locator('.result:has([data-action=notify])').first().getAttribute('data-title-id'), bell = async () => (await get7('alerts.list', {title_id: N})).alerts.filter(x => x.status === 'active');
      await one('notify me', 'Alert set: Kinodex will tell you', async () => (await bell()).length, 1, () => route(pg, '#/watch'), () => pg.click('.result[data-title-id="' + N + '"] [data-action=notify]'));
      for (const x of await bell()) await t7.write('kinodex.alerts.delete', {id: x.alert_id});
      await one('delete list', 'deleted', async () => (await get7('lists.list')).lists.length, -1, async () => { await route(pg, '#/list/' + NL); await pg.click('[data-action=delete-list]'); }, () => pg.click('dialog[open] [data-action=dialog-ok]'));
      const mine = async () => (await get7('account.get')).account, was = (await mine()).service_ids;
      await is('services', 'Saved: ', async () => (await mine()).service_ids.length === was.length + 1, async () => { await route(pg, '#/account'); await pg.locator('[data-services-form] input[name=service]:not(:checked)').first().check(); }, () => pg.click('[data-action=save-services]'));
      await t7.write('kinodex.services.update', {patch: {service_ids: was}, expected_settings_version: (await mine()).settings_version}); await waitLine(pg, 'Updated', 5000);
    };
    // A run of its own for the resets.
    const r7 = await host('browser-kinodex-lost-reset');
    const refresh7 = async pg => { await settled(pg); await pg.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && !document.querySelector('[data-loading]')); };
    // Reloads the page, as F5 does.
    const reload7 = async pg => { await reload(pg); await refresh7(pg); };

    for (const [pg, w, k] of [[p7, DESKTOP.width, 0], [p7m, PHONE.width, 1]]) {
      const at = 'At ' + w + ' px ', film = n => FREE[k * 8 + n];
      await step(pg, at + 'on a run of its own, lose a change before it reaches Kinodex, then Infra resets the run (env.reset). From the page still open press something else, at once and after 8 s: the watchlist\'s order, a list\'s editor, an alert\'s Change, Log a watch, and the question of On your watchlist, open all the while.',
        'Nothing of the old page is stored: the data stays as the reset left it. The page says why the press was not done.', async () => {
        const h = await host('browser-kinodex-lost-reset-press-' + w), seen = {}, get = (n, a = {}) => h.agent.call('kinodex.' + n, a), RT = RENTED[24].title_id, L = LISTS7[k].list_id, first = '[data-reorder] li:nth-child(1)';
        const all = async () => JSON.stringify([(await get('watchlist.get')).items.map(x => x.title_id), (await get('lists.list')).lists, (await get('alerts.list')).alerts, (await get('diary.list', {limit: 500})).entries, (await get('account.get')).account.service_ids]);
        for (const [i, name] of ['order', 'list', 'alert', 'log', 'question'].entries()) { const late = (i + k) % 2 === 1;
          const x = {}; seen[name + (late ? ' late' : '')] = x; let rp;
          try {
            const wl = await get('watchlist.get'), ids = wl.items.map(y => y.title_id); await h.write('kinodex.watchlist.save', {title_ids: [...ids].reverse(), expected_watchlist_version: wl.watchlist_version});
            const AL = (await get('alerts.list')).alerts.find(y => y.status === 'active').alert_id, P = '[data-panel="alert-' + AL + '"]', T = ids[1];
            rp = await open7(h, pg.viewportSize()); let press;
            if (name === 'order') { await route(rp, '#/watchlist/edit'); await click(rp, first + ' [data-action=down]'); press = '[data-action=save-order]'; }
            else if (name === 'list') { await route(rp, '#/list/' + L + '/edit'); await rp.fill('textarea[name=description]', 'Before the reset'); press = '[data-action=save-list]'; }
            else if (name === 'alert') { await route(rp, '#/alerts'); await rp.click(P + ' > summary'); await rp.fill(P + ' input[name=expires]', '2027-03-01'); press = P + ' [data-action=save-alert]'; }
            else if (name === 'log') { await route(rp, '#/log/' + T); press = '[data-action=save-log]'; }
            else { await route(rp, '#/title/' + T); press = '[data-action=create-alert]'; }
            const lost = await lose(rp, {before: true, reads: 1e6}); await rp.click(press); await refused(rp, 'connection_lost'); await rp.waitForTimeout(1700);
            const second = async () => { if (name === 'order') { await click(rp, '[data-reorder] li:nth-child(3) [data-action=down]'); } else if (name === 'list') await rp.fill('textarea[name=description]', 'After the reset'); else if (name === 'alert') await rp.fill(P + ' input[name=expires]', '2027-03-02'); else if (name === 'log') await rp.selectOption('select[name=rating]', '4'); };
            if (name === 'question') await rp.click('[data-action=unwatchlist]'); else if (late) await second();
            await h.infra.call('env.reset', {expected_version: (await h.infra.call('env.snapshot')).version}); const clean = await all(); await lost.stop(); if (late) await rp.waitForTimeout(8000);
            if (name === 'question') await rp.click('dialog[open] [data-action=dialog-ok]'); else { if (!late) await second().catch(() => {}); if (await rp.locator(press).count()) await rp.click(press, {timeout: 4000}).catch(() => {}); }
            await rp.waitForTimeout(2500); await refresh7(rp); x.same = await all() === clean; const say = await status(rp) + ' ' + (await rp.locator('.inline-error').allInnerTexts()).join(' '); x.told = /changed|started over|not saved/.test(say); x.line = say.slice(0, 110);
          } catch (e) { x.stopped = false; x.error = e.message.slice(0, 160); }
          await rp?.close();
        }
        const bad = Object.entries(seen).filter(([, x]) => !Object.values(x).every(Boolean));
        check(at + 'a press on a page older than a reset stores nothing (' + JSON.stringify(seen) + ')', !bad.length && Object.keys(seen).length === 5);
        return JSON.stringify(seen);
      });
      await step(pg, at + 'save a Log a watch, a list\'s edit and + Add to watchlist while the reads after the write take 3 s, and reload before the page has said anything.', 'The page opened again says what was done. Each is applied once.', async () => {
        const seen = {}, T = MORE[56 + k].title_id, L = LISTS7[k].list_id, n = (await entriesOn(t7.agent, T)).length;
        for (const [name, hash, fill, save, words] of [['log', '#/log/' + T, null, '[data-action=save-log]', 'Logged '], ['list', '#/list/' + L + '/edit', () => pg.fill('textarea[name=description]', 'Reloaded at ' + w), '[data-action=save-list]', 'List saved.'], ['watchlist', '#/title/' + T, null, '[data-action=watchlist]', 'Added to your watchlist']]) {
          await route(pg, hash); if (name === 'list' && await pg.locator('[data-action=start-over]').count()) { await pg.locator('[data-action=start-over]').first().click(); await refresh7(pg); } await fill?.(); let wrote = false;
          const on = async rt => { const m = rt.request().postDataJSON()?.name || ''; if (/\.(log|save)$/.test(m)) { const a = await rt.fetch(); wrote = true; return rt.fulfill({response: a}).catch(() => {}); } if (wrote) await pg.waitForTimeout(3000); return rt.continue().catch(() => {}); };
          await pg.route('**/api/call', on); await pg.click(save); await pg.waitForTimeout(900); const early = await status(pg); const back = pg.unroute('**/api/call', on); await reload7(pg); await back;
          seen[name] = {early: /Saving|Loading/.test(early), told: await waitLine(pg, words)};
        }
        seen.once = [(await entriesOn(t7.agent, T)).length === n + 1, (await get7('watchlist.get')).items.filter(x => x.title_id === T).length === 1, (await get7('lists.get', {list_id: L})).list.description === 'Reloaded at ' + w];
        check(at + 'a reload before the result is said does not lose it (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => Object.values(x).every(Boolean)));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'as Ines, lose both answers to Log a watch, change the rating, reload; leave New list half filled and come back.', 'The entry is logged once and the page says so; the rating and the name are still there.', async () => {
        const h = k ? await host('browser-kinodex-lost-ines-390', {account: 'ines'}) : await host('browser-kinodex-lost-ines', {account: 'ines'}), rp = await open7(h, pg.viewportSize()), T = SEED.titles.find(t => t.kind === 'film' && t.releases.some(x => x.region === 'UK' && x.date < '2020')).title_id, seen = {};
        const n = (await entriesOn(h.agent, T)).length; await route(rp, '#/log/' + T); await quiet7(rp); const lost = await lose(rp, {reads: 1e6}); await rp.click('[data-action=save-log]'); await refused(rp, 'connection_lost'); await rp.selectOption('select[name=rating]', '3.5'); await lost.stop(); await reload7(rp);
        seen.said = await waitLine(rp, 'already in your diary'); seen.once = (await entriesOn(h.agent, T)).length === n + 1; seen.rating = await rp.inputValue('select[name=rating]') === '3.5';
        await route(rp, '#/list/new'); await rp.fill('input[name=name]', 'Ines at ' + w); await route(rp, '#/diary'); await route(rp, '#/list/new'); seen.name = await rp.inputValue('input[name=name]') === 'Ines at ' + w && await rp.locator('[data-draft]').isVisible();
        await quiet7(rp); await rp.close(); check(at + 'Ines\'s account behaves the same (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean)); return JSON.stringify(seen);
      });
      await step(pg, at + 'in a run that allows reads only: scroll down Titles, open a title and go Back, reload a list, and open its edit address.', 'Back returns to the place; no form, note about kept text or remembered request appears, and nothing is sent.', async () => {
        const h = await host('browser-kinodex-lost-reads-' + w, {profile: 'scenario'}), rp = await open7(h, pg.viewportSize()), sent = []; rp.on('request', q => { const b = q.url().endsWith('/api/call') && q.postDataJSON(); if (b && /\.(log|create|save|update|delete|submit|amend|withdraw)$/.test(b.name)) sent.push(b.name); });
        await route(rp, '#/titles'); await quiet7(rp); await rp.evaluate(() => scrollTo(0, 1000)); await rp.waitForTimeout(100); await quiet7(rp);
        await act(rp, () => rp.evaluate(() => [...document.querySelectorAll('#page a[href^="#/title/"]')].find(a => { const b = a.getBoundingClientRect(); return b.top > 200 && b.bottom < innerHeight && b.width; }).click())); await quiet7(rp); await act(rp, () => rp.goBack()); await rp.waitForTimeout(100);
        const seen = {place: Math.abs(await rp.evaluate(() => scrollY) - 1000) <= 2}; await quiet7(rp); await route(rp, '#/list/' + SEED.lists[0].list_id); await quiet7(rp); await reload7(rp); seen.list = await rp.getAttribute('#app', 'data-view') === 'list';
        await route(rp, '#/list/' + SEED.lists[0].list_id + '/edit'); seen.edit = await rp.locator('[data-read-only]').count() === 1 && await rp.locator('[data-draft], [data-write]').count() === 0; seen.nothing = sent.length === 0 && await rp.evaluate(() => sessionStorage.getItem('kinodex.unsettled')) === null;
        await quiet7(rp); await rp.close(); check(at + 'the read-only run returns to its place and sends nothing (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean)); return JSON.stringify(seen);
      });
      await step(pg, at + 'press twice at the same spot, 300 and 900 ms apart: On your watchlist, Delete list, Add to a list, Log a watch on a series, Remove in the watchlist\'s order, Remove and Add in a list\'s editor, and Notify me.',
        'The second press confirms nothing, ticks nothing and reaches no other title; the control it met is outlined. A press after moving away works.', async () => {
        const seen = {}, reach = {}, L = LISTS7[k].list_id;
        // Pressed twice where its confirmation's own button comes to stand, or as near to that as the control and the page's scroll allow.
        const aimed = async (sel, ms) => {
          await pg.locator(sel).first().scrollIntoViewIfNeeded(); await pg.mouse.move(5, 300); await pg.waitForTimeout(1600); await pg.click(sel); await pg.waitForSelector('dialog[open]');
          const ok = await pg.evaluate(() => { const d = document.querySelector('dialog[open]'); d.style.setProperty('--aside', '0px'); const b = d.querySelector('[data-action=dialog-ok]').getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2, l: b.left, r: b.right, t: b.top, b: b.bottom}; });
          await pg.keyboard.press('Escape'); await settled(pg);
          await pg.$eval(sel, (n, y) => { const b = n.getBoundingClientRect(); window.scrollBy(0, b.top + b.height / 2 - y); }, ok.y); await pg.mouse.move(5, 300); await pg.waitForTimeout(1600);
          const b = await pg.locator(sel).first().boundingBox(), into = (v, lo, hi) => Math.max(lo + 3, Math.min(hi - 3, v)), x = into(ok.x, b.x, b.x + b.width), y = into(ok.y, b.y, b.y + b.height);
          await pg.mouse.click(x, y); await pg.waitForTimeout(ms); await pg.mouse.click(x, y); await pg.waitForTimeout(400); await settled(pg);
          return x > ok.l && x < ok.r && y > ok.t && y < ok.b;
        };
        const wl = (await get7('watchlist.get')).items.map(x => x.title_id), series = SEED.titles.find(t => t.kind === 'series').title_id;
        for (const ms of [300, 900]) {
          const mine = wl[ms === 300 ? 0 : 1]; await route(pg, '#/title/' + mine); reach['watchlist ' + ms] = await aimed('[data-action=unwatchlist]', ms);
          seen['watchlist ' + ms] = (await get7('watchlist.get')).items.some(x => x.title_id === mine); await pg.keyboard.press('Escape'); await settled(pg);
          const D7 = (await t7.write('kinodex.lists.create', {name: 'Press ' + w + ' ' + ms, title_ids: FREE.slice(0, 12).map(t => t.title_id)})).id; await route(pg, '#/list/' + D7); reach['delete list ' + ms] = await aimed('[data-action=delete-list]', ms);
          seen['delete list ' + ms] = (await get7('lists.list')).lists.some(x => x.list_id === D7); await pg.keyboard.press('Escape'); await settled(pg);
          // Add to a list, pressed where one of the lists comes to stand.
          const added = async () => (await get7('lists.list')).lists.reduce((n, l) => n + l.title_ids.length, 0), before = await added(), AD = '[data-action=add-to-list]';
          for (const place of [320, 420, 520]) { await route(pg, '#/title/' + film(6).title_id); await pg.$eval(AD, (n, y) => { const b = n.getBoundingClientRect(); window.scrollBy(0, b.top + b.height / 2 - y); }, place); await twiceAt(pg, AD, ms); await pg.keyboard.press('Escape'); await settled(pg); }
          seen['add to a list ' + ms] = await added() === before;
          await route(pg, '#/watchlist/edit'); const WE = '[data-reorder] li', rows7 = await pg.locator(WE).count(); await twiceAt(pg, WE + ':nth-child(2) [data-action=remove]', ms); seen['watchlist order ' + ms] = await rowsTo(pg, rows7 - 1) === rows7 - 1; await click(pg, '[data-action=discard]');
          // Wherever on the screen the button stands when it is pressed.
          const ticks = [];
          for (const place of [200, 300, 400, 500, 600]) {
            await route(pg, '#/title/' + series); const b = '[data-action=log]';
            await pg.$eval(b, (n, y) => { const r = n.getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - y); }, place); await twiceAt(pg, b, ms);
            if (await pg.locator('[data-log-form]').count()) ticks.push(...await pg.$$eval('[data-log-form] input[type=checkbox]', xs => xs.filter(x => x.checked !== x.defaultChecked).map(x => x.name)));
          }
          seen['log ' + ms] = !ticks.length;
          await route(pg, '#/list/' + L + '/edit'); const EDIT = '[data-reorder] li', n = await pg.locator(EDIT).count();
          await twiceAt(pg, EDIT + ':nth-child(2) [data-action=remove]', ms); const less = await rowsTo(pg, n - 1);
          await pg.fill('input[name=add]', 'star'); await click(pg, '[data-action=find]'); await twiceAt(pg, '[data-found] [data-action=add] >> nth=2', ms);
          const more = await rowsTo(pg, less + 1); seen['list editor ' + ms] = n - less === 1 && more - less === 1; await click(pg, '[data-action=refresh]');
        }
        await route(pg, '#/watch'); const before = (await get7('alerts.list')).alerts.length;
        const far = pg.locator('[data-action=notify]').last(); await far.evaluate(n => { n.scrollIntoView({block: 'center'}); });
        await pg.waitForTimeout(1600); const nb = await far.boundingBox(); for (const wait of [300, 0]) { await pg.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2); await pg.waitForTimeout(wait); }
        await waitLine(pg, 'Alert set'); seen['notify in sight'] = (await line(pg)).seen; seen.notify = (await get7('alerts.list')).alerts.length - before === 1;
        // The outline, and a press that is meant.
        await route(pg, '#/list/' + L + '/edit'); const n = await pg.locator('[data-reorder] li').count(), spotAt = await spot(pg, '[data-reorder] li:nth-child(1) [data-action=remove]');
        await pg.mouse.click(...spotAt); await pg.waitForTimeout(250); await pg.mouse.click(...spotAt); seen.outlined = await pg.locator('[data-press-again]').count() === 1;
        await rowsTo(pg, n - 1); await pg.mouse.move(5, 300); await pg.mouse.click(...spotAt); seen.meant = await rowsTo(pg, n - 2) === n - 2;
        await pg.keyboard.press('Enter'); seen.keyboard = await rowsTo(pg, n - 3) === n - 3; await click(pg, '[data-action=refresh]');
        check(at + 'a second press at the same spot does nothing the person has not seen, and is outlined; a press that is meant and the keyboard work (' + JSON.stringify(seen) + '); pressed under the confirming button: ' + JSON.stringify(reach), Object.values(seen).every(Boolean) && (w !== PHONE.width || reach['watchlist 300']));
        return JSON.stringify({seen, reach});
      });
      await step(pg, at + 'press "Next" at the end of Browse titles, then "Previous"; find a title in a list\'s editor.', 'The start of the page opened, and the titles found, are in sight.', async () => {
        const top = sel => pg.$eval(sel, n => { const b = n.getBoundingClientRect(); return {top: Math.round(b.top), seen: b.top >= document.querySelector('.kx-header').getBoundingClientRect().bottom && b.bottom <= innerHeight}; });
        await route(pg, '#/titles'); await click(pg, '[data-action=next]'); const next = await top('.title-row'), focus = await focused(pg);
        await click(pg, '[data-action=prev]'); const prev = await top('.title-row');
        await route(pg, '#/list/' + LISTS7[k].list_id + '/edit'); await pg.fill('input[name=add]', 'star'); await click(pg, '[data-action=find]'); const found = await top('[data-found] > div');
        check(at + 'Next, Previous and Find show the start of what they bring (' + JSON.stringify({next, prev, found, focus}) + ')', next.seen && prev.seen && found.seen && focus === 'next');
        return JSON.stringify({next, prev, found});
      });
      await step(pg, at + 'scroll down Titles, Diary, Watchlist, Reviews and Alerts (with a closed group open), follow a link there and go Back.', 'Each page is where it was, with the same parts open.', async () => {
        const seen = {};
        for (const [hash, y] of [['#/titles', 1200], ['#/diary', 1500], ['#/watchlist', 350], ['#/reviews', 1800], ['#/alerts', 900]]) {
          await route(pg, hash); await pg.evaluate(() => document.querySelectorAll('#page details[data-panel]:not([data-panel^=alert])').forEach(d => { d.open = true; })); await pg.waitForTimeout(150);
          await pg.evaluate(v => scrollTo(0, v), y); await pg.waitForTimeout(100);
          const was = await pg.evaluate(() => [Math.round(scrollY), document.querySelectorAll('#page details[open]').length]);
          await act(pg, () => pg.evaluate(() => [...document.querySelectorAll('#page a[href^="#/title/"], #page a[href^="#/entry/"]')].find(a => { const b = a.getBoundingClientRect(); return b.top > 200 && b.bottom < innerHeight && b.width; }).click()));
          const there = await pg.evaluate(() => Math.round(scrollY)); await act(pg, () => pg.goBack()); await pg.waitForTimeout(100);
          const now = await pg.evaluate(() => [Math.round(scrollY), document.querySelectorAll('#page details[open]').length]);
          seen[hash] = {was, now, there}; }
        check(at + 'Back returns to the same place with the same parts open, and a new page starts at its top (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.was[0] > 100 && Math.abs(x.was[0] - x.now[0]) <= 2 && x.was[1] === x.now[1] && x.there === 0));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'from far down the page set an alert, delete the last alert and save Account with no services.', 'Each confirmation is in sight at once, does not cover the control used, and takes the place of the one before.', async () => {
        const T = film(5).title_id, seen = {}; await route(pg, '#/title/' + T);
        const clearOf = sel => pg.evaluate(q => { const a = document.querySelector('#status').getBoundingClientRect(), b = document.querySelector(q).getBoundingClientRect(); return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right; }, sel);
        const down = sel => pg.$eval(sel, n => { const r = n.getBoundingClientRect(); window.scrollBy(0, r.top - 300); });
        await down('[data-action=create-alert]'); await pg.click('[data-action=create-alert]'); await statusIs(pg, 'Alert set'); seen.alert = {...await line(pg), clear: await clearOf('[data-action=create-alert]')};
        await route(pg, '#/alerts'); const last = '[data-action=delete-alert] >> nth=-1'; await pg.locator(last).scrollIntoViewIfNeeded(); await pg.click(last); await pg.click('dialog[open] [data-action=dialog-ok]'); await statusIs(pg, 'Alert deleted'); seen.deleted = {...await line(pg), clear: true};
        const services = (await get7('account.get')).account.service_ids; await route(pg, '#/account');
        for (const b of await pg.$$('[data-services-form] input[name=service]:checked')) await b.uncheck();
        await pg.locator('[data-action=save-services]').scrollIntoViewIfNeeded(); await click(pg, '[data-action=save-services]'); await statusIs(pg, 'Saved'); seen.account = {...await line(pg), clear: await clearOf('[data-action=save-services]')};
        const back = await t7.write('kinodex.services.update', {patch: {service_ids: services}, expected_settings_version: (await get7('account.get')).account.settings_version});
        check(at + 'the services are put back over MCP for the next steps', back.status === 'committed'); await waitLine(pg, 'Updated');
        check(at + 'a confirmation is in sight without scrolling, and Account with no services reads as a sentence (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.seen && x.clear) && /^Alert deleted\./.test(seen.deleted.text) && /^Saved: no streaming services in US\./.test(seen.account.text));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'type only the day and month in "Stop watching after" of an alert that has an end, in Set an alert and in Watched on; type "20e" in Released from.', 'The field is named, nothing is sent, and the alert keeps its end.', async () => {
        const seen = {}, T = film(6).title_id; await t7.write('kinodex.alerts.create', {title_id: T, kind: 'available_on_my_services', expires_at: '2027-02-10T23:59:00-08:00'});
        const own7 = async () => (await get7('alerts.list', {title_id: T})).alerts, A = (await own7())[0].alert_id, P = '[data-panel="alert-' + A + '"] ';
        const box = sel => pg.$$eval(sel + ' .inline-error', xs => xs.map(x => x.textContent).join(''));
        await route(pg, '#/alerts'); await pg.click(P + '> summary');
        await pg.focus(P + 'input[name=expires]'); await pg.keyboard.press('Delete');
        const part = await pg.$eval(P + 'input[name=expires]', n => ({value: n.value, bad: n.validity.badInput}));
        await pg.click(P + '[data-action=save-alert]'); await pg.waitForTimeout(500); await settled(pg); seen.change = [part, await box('[data-alert-id="' + A + '"]'), (await own7())[0].expires_at];
        const T2 = film(7).title_id, n2 = (await entriesOn(t7.agent, T2)).length; await route(pg, '#/title/' + T2); const p2 = await typeDay(pg, '[data-alert-form] input[name=expires]', '0310'); await pg.click('[data-action=create-alert]'); await pg.waitForTimeout(500); await settled(pg);
        seen.set = [p2, await box('[data-alert-form]'), (await get7('alerts.list', {title_id: T2})).alerts.length];
        await route(pg, '#/log/' + T2); await pg.fill('input[name=watched_on]', ''); const p3 = await typeDay(pg, 'input[name=watched_on]', '1120'); await pg.click('[data-action=save-log]'); await pg.waitForTimeout(300); seen.log = [p3, await box('[data-log-form]'), (await entriesOn(t7.agent, T2)).length - n2];
        await route(pg, '#/titles'); const p4 = await typeDay(pg, 'input[name=year_from]', '20e'); await pg.click('[data-action=apply-filters]'); await pg.waitForTimeout(300); seen.year = [p4, await pg.locator('#page .inline-error').evaluateAll(xs => xs.map(x => x.textContent).join('')), 0];
        check(at + 'a date typed in part and a year that is no number are named and nothing is sent (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x[0].bad) && /Stop watching after.*missing/.test(seen.change[1]) && !!seen.change[2]
          && /Stop watching after.*missing/.test(seen.set[1]) && seen.set[2] === 0 && /Watched on.*missing/.test(seen.log[1]) && seen.log[2] === 0 && /Released from.*not a number/.test(seen.year[1]));
        await t7.write('kinodex.alerts.delete', {id: A}); await waitLine(pg, 'Updated', 5000);
        return JSON.stringify(seen);
      });
      await step(pg, at + 'type in Log a watch and leave with Cancel; in Suggest an edit and go Back; in one list\'s editor and open another\'s; in Account and open another section; then return to each. Open and leave an untouched form too. Reload once.',
        'Everything typed is there again and marked as not saved; "Start over" clears it; an untouched form says nothing.', async () => {
        const seen = {}, T = film(5).title_id, [L1, L2] = LISTS7.map(l => l.list_id);
        await route(pg, '#/log/' + T); await pg.fill('textarea[name=review]', 'Half a review'); await click(pg, '[data-action=cancel-log], [data-log-form] a:text-is("Cancel")'); seen.told = /kept/.test(await status(pg));
        await route(pg, '#/log/' + T); seen.log = await pg.inputValue('textarea[name=review]') === 'Half a review' && await pg.locator('[data-draft]').count() === 1;
        await deliberate(pg, 'reload', () => pg.reload()); await after(pg, 0); seen.reload = await pg.inputValue('textarea[name=review]') === 'Half a review';
        if (await pg.locator('[data-action=start-over]').count()) await click(pg, '[data-action=start-over]'); seen.over = await pg.inputValue('textarea[name=review]') === '' && await pg.locator('[data-draft]').count() === 0;
        await route(pg, '#/titles'); seen.untouched = !/kept/.test(await status(pg));
        await route(pg, '#/title/' + T + '/edit/runtime'); await pg.fill('[name=evidence]', 'Half a reason'); await act(pg, () => pg.goBack()); await act(pg, () => pg.goForward()); seen.edit = await pg.inputValue('[name=evidence]') === 'Half a reason';
        await route(pg, '#/list/' + L1 + '/edit'); await pg.fill('textarea[name=description]', 'Half a line'); await route(pg, '#/list/' + L2 + '/edit'); await route(pg, '#/list/' + L1 + '/edit'); seen.list = await pg.inputValue('textarea[name=description]') === 'Half a line'; await click(pg, '[data-action=refresh]');
        await route(pg, '#/account'); await pg.selectOption('select[name=region]', 'UK'); await route(pg, '#/titles'); await route(pg, '#/account'); seen.account = await pg.inputValue('select[name=region]') === 'UK'; await click(pg, '[data-action=refresh]');
        check(at + 'what was typed and not sent is there again after leaving the page, and an untouched form says nothing (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'with the keyboard press "Show it anyway", Add to watchlist, Show synopses and a parents guide\'s "Show spoilers"; move a title to the top and remove one in the watchlist\'s order.', 'The focus stays on the control, on the one that takes its place, or on what it showed.', async () => {
        const seen = {}, key = async sel => { await pg.focus(sel); await act(pg, () => pg.keyboard.press('Enter')); return focused(pg); };
        await route(pg, '#/reviews'); seen.reveal = await key('[data-action=reveal]');
        await route(pg, '#/title/' + FREE.filter(t => !onList7.has(t.title_id))[24 + k].title_id); seen.add = await key('[data-action=watchlist]');
        const S7 = SEED.titles.filter(t => t.kind === 'series');
        for (const t of S7) { await route(pg, '#/title/' + t.title_id + '/episodes/1'); if (await pg.locator('[data-action=show-synopses]').count()) break; } seen.synopses = await key('[data-action=show-synopses]');
        const g7 = SEED.guides.map(x => x.title_id); for (const t of g7) { await route(pg, '#/title/' + t + '/guide'); if (await pg.locator('[data-action=show-spoilers]').count()) break; } seen.spoilers = await key('[data-action=show-spoilers]');
        await route(pg, '#/watchlist/edit'); seen.top = await key('[data-reorder] li:nth-child(3) [data-action=top]'); seen.remove = await key('[data-reorder] li:nth-child(2) [data-action=remove]'); await click(pg, '[data-action=discard]');
        check(at + 'the focus stays where the person is after each press (' + JSON.stringify(seen) + ')', same(seen, {reveal: 'review-text', add: 'unwatchlist', synopses: 'hide-synopses', spoilers: 'hide-spoilers', top: 'down', remove: 'remove'}));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'open an address for a picture, an episode and an edit field that do not exist.', 'Each page says so in one line.', async () => {
        const seen = {}, s = SEED.titles.find(t => t.kind === 'series').title_id;
        for (const [what, hash, words] of [['picture', '#/credits/tt-nothing-here', 'There is no picture here'], ['episode', '#/log/' + s + '/ep-nothing', 'has no such episode'], ['field', '#/title/' + film(5).title_id + '/edit/nonsense', 'There is nothing called “nonsense”']]) { await route(pg, hash); seen[what] = (await text(pg, '#page')).includes(words); }
        check(at + 'an address for a picture, an episode or an edit field that does not exist says so (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean));
        return JSON.stringify(seen);
      });
    }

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

    // Checked again at the end: the moves to another document and the reloads after P (G1, B1, R1) are covered too.
    check('No picture or other file failed to load on any page of any run, to the end of the run', report.file_errors.length === 0);
    check('Every request the browser cancelled (' + report.navigation_aborts.length + ') was one of the page\'s own requests, cancelled while the test itself reloaded or left the page',
      report.navigation_aborts.length >= 1 && report.navigation_aborts.every(x => x.url.startsWith('/api/') && ['reload', 'goto'].includes(x.during)));
    check('Every other failed request was provoked on purpose: the lost responses of S2 and G7, and the Host stopped for its restart in R1',
      report.expected_failures.every(x => (['browser-kinodex-a', 'browser-kinodex-lost', 'browser-kinodex-lost-reset', 'browser-kinodex-lost-reset-press-1360', 'browser-kinodex-lost-reset-press-390', 'browser-kinodex-lost-ines', 'browser-kinodex-lost-ines-390'].includes(x.run) && /ERR_CONNECTION_RESET/.test(x.failure)) || /^browser-kinodex-(restart$|lost-switch-)/.test(x.run)));
    check('Every request for the page\'s icon (' + report.favicon.length + ') is answered 200, and none asks for /favicon.ico', report.favicon.length > 0 && report.favicon.every(x => x.status === 200 && x.path === '/favicon.svg'));
    check('Across ' + report.text_scan.pages + ' pages: the App\'s own words (status line, panels, banners, alerts, dialogs, header and footer) never name the system behind the page, a printed link or a run', report.text_scan.system_words.length === 0);
    // Not every message can be provoked in a run (a tool the profile leaves out, for one), so the message table itself is read.
    const table = /const MESSAGES = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8'))[1];
    const sentences = [...table.matchAll(/^\s*\w+: '((?:[^'\\]|\\.)*)',?$/gm)].map(m => m[1]);
    const named = sentences.filter(x => new RegExp(SYSTEM_WORDS.source, 'i').test(x));
    check('All ' + sentences.length + ' sentences of the GUI\'s message table use plain words: none names the system, a printed link or a run', sentences.length >= 20 && named.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: the status line never stays on "Loading…" or "Saving…" once the page has finished', report.text_scan.stuck_status.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: the status line\'s words stay in its box and above the page\'s content (' + (report.text_scan.status_overlap.slice(0, 5).join('; ') || 'none over it') + ')', report.text_scan.status_overlap.length === 0);
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: no Kinodex ID in visible text, fields, labels or tooltips', report.text_scan.ids.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: no UTC or "Z" time, and every time carries the account\'s zone abbreviation', report.text_scan.utc.length === 0 && report.text_scan.unzoned.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: every count agrees with its noun ("1 review", never "1 reviews")', report.text_scan.plural.length === 0);
    check('Across ' + report.text_scan.pages + ' pages: no "null", "undefined" or "NaN", and no line of facts with an empty slot or a stray dot (' + (report.text_scan.empty.slice(0, 5).join('; ') || 'none') + ')', report.text_scan.empty.length === 0);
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
    fs.writeFileSync(path.join(out, 'report-ccdcb3b8.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report-ccdcb3b8.json'));
    if (report.error) console.error(report.error);
  }
})();
