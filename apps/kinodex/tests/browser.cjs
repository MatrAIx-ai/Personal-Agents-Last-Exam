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
// The default --out is apps/kinodex/evidence/ (report.json and the screenshots). The report names the code hash
// (dev/code-hash.cjs: the package without its evidence/ folder, which holds this report) and the commit of that code; its
// "clean tree" means the package outside evidence/ is unchanged from that commit.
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
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(pkg, 'evidence'));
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
    schema: 'kinodex.browser-acceptance.v1', app_id: 'kinodex', code_sha256: codeDigest(pkg),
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
  // with it stuck there is recorded (audit of 2026-12-16).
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
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.jpg';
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
    await step(page, 'Infra asks for more information on Dana\'s pending credit correction for ' + TP.name + ' (co-03). Click "Refresh".', '"Needs more information" with the note and an "Amend" panel.', async () => {
      await route(page, '#/corrections');
      check('W11 co-03 needs more information', asked.status === 'committed' && (await page.getAttribute('article[data-correction-id="co-03"]', 'data-status')) === 'needs_info' && (await page.locator('[data-amend-form="co-03"]').count()) === 1);
      await show(page, 'article[data-correction-id="co-03"]');
      return await text(page, 'article[data-correction-id="co-03"]');
    });
    await step(page, 'Open "Amend", rewrite the evidence ("I checked my notes from the cinema, and I still think it ends in an e.") and click "Amend and resubmit".', 'Back to Submitted, with the new evidence and the amendment time.', async () => {
      await page.click('[data-panel="amend-co-03"] > summary');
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

    // ---------- S1: changes made elsewhere: the page shows them by itself, and a stale write is refused ----------
    // The page reads the account's version every 3 s and draws itself anew when anything changed (gui/src/app.js, "the
    // shared state, kept current"); while a field has the focus it waits, and a write sent meanwhile is refused as stale.
    sequence('s1', 'Changes made elsewhere: the open page shows them by itself; a write on a stale page is refused', null);
    const syncs = pg => pg.getAttribute('#app', 'data-syncs').then(x => Number(x || 0));
    const stateOf = pg => pg.getAttribute('#status', 'data-state');
    await step(page, 'Open ' + TL.name + '; note "Your diary".', 'The title page with Dana\'s diary entries for it.', async () => {
      await route(page, '#/title/' + LH);
      return (await page.locator('[data-your-diary] [data-entry-id]').count()) + ' diary entries';
    }, {shot: false});
    await step(page, 'A separate Agent MCP session logs ' + TL.name + ', watched Dec 5 with Jules and Mira. Wait, without clicking.', 'Within 10 s the open page shows the new entry by itself (the background check), still under "Up to date.", without a page change.', async () => {
      const before = await page.locator('[data-your-diary] [data-entry-id]').count(), n = await renders(page), s0 = await syncs(page), t0 = Date.now();
      const r = await a.write('kinodex.diary.log', {title_id: LH, watched_on: '2026-12-05', watched_with: [JULES, MIRA], rating: 3.5});
      check('S1 the independent write commits', r.status === 'committed');
      await page.waitForFunction(k => document.querySelectorAll('[data-your-diary] [data-entry-id]').length > k, before, {timeout: 10000});
      const took = Date.now() - t0;
      check('S1 the open page shows the entry logged elsewhere within 10 s, by a quiet redraw: no page change, the status line says "Up to date."',
        (await syncs(page)) > s0 && (await renders(page)) === n && (await status(page)) === 'Up to date.');
      return 'MCP diary.log ' + r.status + '; the page showed it after ' + (took / 1000).toFixed(1) + ' s with no click';
    });
    await step(page, 'Open ' + TM.name + ' (not on the watchlist) and put the focus in the alert form\'s "Tell me" field. A separate Agent MCP session logs ' + TQ.name + '.', 'The page does not redraw under the person; the status line says a change made elsewhere is waiting.', async () => {
      await route(page, '#/title/' + MARROW);
      const n = await renders(page);
      await page.focus('[data-alert-form] select[name=kind]');
      const r = await a.write('kinodex.diary.log', {title_id: QUIET, watched_on: '2026-12-06', rating: 4});
      await page.waitForFunction(() => document.querySelector('#status').dataset.state === 'changed', null, {timeout: 10000});
      check('S1 with a field focused the page waits and says a change is waiting', r.status === 'committed' && (await renders(page)) === n && /Something changed elsewhere/.test(await status(page)));
      return 'Status "' + await status(page) + '"';
    });
    await step(page, 'Click "+ Add to watchlist".', 'Kinodex refuses the stale version and nothing is saved; the page reads its data again and says so.', async () => {
      const wv = (await a.agent.call('kinodex.watchlist.get')).watchlist_version;
      await page.click('[data-action=watchlist]'); await refused(page, 'stale_version');
      check('S1 the stale save is refused and the watchlist is unchanged', (await a.agent.call('kinodex.watchlist.get')).watchlist_version === wv);
      check('S1 the refusal says the page now shows the current state', /The page now shows the current state/.test(await status(page)));
      return 'Status "' + await status(page) + '"';
    });
    await step(page, 'Click "+ Add to watchlist" again.', 'Saved on the current version, with no Refresh needed.', async () => {
      // The version before this save: the independent writes above may have moved it (a film logged elsewhere leaves the watchlist).
      const v0 = (await a.agent.call('kinodex.watchlist.get')).watchlist_version;
      await click(page, '[data-action=watchlist]'); await statusIs(page, 'Added to your watchlist');
      const w = await a.agent.call('kinodex.watchlist.get');
      check('S1 after the stale refusal the page\'s next save commits', w.items.at(-1).title_id === MARROW && w.watchlist_version === v0 + 1);
      return await status(page) + ' MCP watchlist version ' + w.watchlist_version;
    });

    await step(page, 'Click "Watchlist", "Edit order", then "Top" on ' + TH.name + ' (not saved yet).', '' + TH.name + ' first in the editor.', async () => {
      await nav(page, 'Watchlist'); await click(page, '[data-action=edit-order]');
      await click(page, '[data-reorder] li[data-title-id="' + HL + '"] [data-action=top]');
      return 'Editor order: ' + (await ids(page, '[data-reorder] li', 'data-title-id')).slice(0, 3).join(', ') + '…';
    }, {shot: false});
    await step(page, 'A separate Agent MCP session removes ' + TM.name + ' from the watchlist; then click "Save order" on the open editor.', 'Refused, and nothing is saved: the editor keeps its own order, says the titles changed elsewhere, names ' + TM.name + ' as removed, and asks which to keep.', async () => {
      const w = await a.agent.call('kinodex.watchlist.get');
      const r = await a.write('kinodex.watchlist.save', {title_ids: w.items.map(x => x.title_id).filter(x => x !== MARROW)});
      await page.click('[data-action=save-order]'); await refused(page, 'stale_version');
      const after = await a.agent.call('kinodex.watchlist.get');
      check('S1 the stale editor save is refused and the independent save stands', r.status === 'committed' && after.watchlist_version === w.watchlist_version + 1 && after.items[0].title_id !== HL
        && (await ids(page, '[data-reorder] li', 'data-title-id'))[0] === HL && /changed elsewhere since you opened this\. Nothing was saved, and your own are still shown/.test(await status(page))
        && (await text(page, '[data-titles-choice]')).includes('Removed elsewhere: ' + TM.name + '.'));
      return 'MCP watchlist.save ' + r.status + '; page: "' + (await status(page)) + '"';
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
    await step(page, 'Log ' + TPC.name + ' S1.E6 on Dec 10 with Mira and Jules, ★★★★; the response to Save is lost after Kinodex commits it.', 'The page finds out by itself that the entry was logged and says so: it reads the version, which has moved, and sends the same request once more; Kinodex returns the original receipt.', async () => {
      await route(page, '#/log/' + POCKET + '/' + EP(POCKET, 1, 6).episode_id);
      await page.fill('input[name=watched_on]', '2026-12-10'); await page.check('input[name=with][value="' + MIRA + '"]'); await page.check('input[name=with][value="' + JULES + '"]');
      await page.selectOption('select[name=rating]', '4');
      await page.click('[data-action=save-log]'); await statusIs(page, 'Logged ' + TPC.name);
      check('S2 the log committed although the page lost the response, and the page says so', (await entriesOn(a.agent, POCKET)).length === pocket + 1);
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
        await goto(pp, origin + '/' + hash); await after(pp, 0); await settledImages(pp);
        first[hash] = await snap(pp);
        const list = await pics(pp);
        check('P ' + hash + ' every picture loads and has a description', list.every(x => x.ok && x.alt && !/Not yet described/.test(x.alt)));
        report.pictures[hash] = list.length;
        await reload(pp); await after(pp, 0); await settledImages(pp);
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
      await goto(pp, origin + '/#/titles'); await after(pp, 0);
      for (const hash of ROUTES.slice(1)) await route(pp, hash);
      for (const hash of ROUTES.slice(0, -1).reverse()) { const n = await renders(pp); await pp.goBack(); await after(pp, n); await settledImages(pp); const s2 = await snap(pp); check('P Back to ' + hash + ' returns the same page', s2.hash === hash && s2.text === first[hash].text); }
      for (const hash of ROUTES.slice(1)) { const n = await renders(pp); await pp.goForward(); await after(pp, n); await settledImages(pp); const s2 = await snap(pp); check('P Forward to ' + hash + ' returns the same page', s2.hash === hash && s2.text === first[hash].text); }
      return 'Back through ' + (ROUTES.length - 1) + ' pages and Forward again';
    });
    // A reload while a read is on its way: the browser cancels that read. This step makes it happen every run, so the rule
    // that tells such a cancelled read from a failed file (open(), deliberate()) is exercised, not only met by chance.
    await step(pp, 'Hold the next title-page read for 2 s on its way to the Host, open ' + TL.name + ', and reload the page while that read is held.',
      'The browser cancels the held read (net::ERR_ABORTED); the test records it as cancelled by its own reload, never as a failed file; after the reload the title page loads with "Up to date."', async () => {
      await route(pp, '#/titles');
      const before = report.navigation_aborts.length, files = report.file_errors.length;
      let held = 0;
      await pp.route('**/api/call', async r => {
        let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ }
        if (b.name === 'kinodex.titles.get' && !held++) await new Promise(x => setTimeout(x, 2000));
        await r.continue().catch(() => { /* the page that sent it was reloaded */ });
      });
      await pp.evaluate(h => { location.hash = h; }, '#/title/' + LH);
      await pp.waitForSelector('[data-loading]'); await pp.waitForTimeout(300);
      await reload(pp); await after(pp, 0);
      await pp.unroute('**/api/call');
      const aborted = report.navigation_aborts.slice(before), x = await pp.evaluate(() => ({h2: document.querySelector('#page h2')?.textContent, status: document.querySelector('#status').textContent}));
      check('P a read cancelled by the test\'s own reload is recorded as such, never as a failed file, and the reloaded page loads',
        aborted.some(y => y.tool === 'kinodex.titles.get' && y.during === 'reload') && report.file_errors.length === files && x.h2 === TL.name && x.status === 'Up to date.');
      return aborted.length + ' read cancelled by the reload (' + aborted.map(y => y.tool).join(', ') + '); file errors: ' + report.file_errors.length + '; then ' + x.h2 + ', "' + x.status + '"';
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

    // ---------- G: the GUI checks of the round of 2026-12-16: addresses, address values, extreme values, tab titles, loading,
    // stale records, dialogs and panels, required fields and plurals ----------
    sequence('g1', 'Addresses, address values, tab titles, loading, stale records, panels, forms and plurals (round of 2026-12-16)', null);
    const g = await open(a);
    g.expected.push(/Failed to load resource: the server responded with a status of (400|401|403)/);
    const look = pg => pg.evaluate(() => ({view: document.querySelector('#app').dataset.view, title: document.title, status: document.querySelector('#status').textContent,
      state: document.querySelector('#status').dataset.state || '', code: document.querySelector('#status').dataset.code || '', h2: document.querySelector('#page h2')?.textContent || '',
      note: document.querySelector('[data-page-note]')?.textContent || '', wide: document.documentElement.scrollWidth > innerWidth, loading: !!document.querySelector('[data-loading]')}));
    const RAW_WORDS = /App handler failed|internal_error|MCP request|Business operation|Invalid request token|Tool discovery|Access link required|must be|-32001|"code"/;
    const plant = async (pg, when, answer) => pg.route('**/api/call', async r => {
      let body = {}; try { body = r.request().postDataJSON() || {}; } catch { /* not JSON */ }
      const bg = !!r.request().headers()['x-kinodex-check'];
      if (when(body, bg)) return r.fulfill({status: answer.status || 200, contentType: 'application/json', body: JSON.stringify(answer.body)});
      return r.continue();
    });
    const MALFORMED = ['title', 'person', 'entry', 'list', 'log', 'credits', 'titles', 'watch', 'diary', 'reviews', 'watchlist', 'search'].map(v => '#/' + v + '/%E0%A4%A').concat(['#/%E0%A4%A']);
    await step(g, 'Open a malformed address (a broken percent escape) for every view that takes an ID or words: ' + MALFORMED.join(', ') + '. After each, click "Diary".',
      '"Not found" each time, under the tab title "Not found · Kinodex", with nothing on the status line; never an error or the page before. The click after it opens Diary.', async () => {
      for (const h of MALFORMED) {
        await route(g, '#/lists');
        await route(g, h);
        const x = await look(g);
        check('G1 ' + h + ' shows Not found under its own tab title, with an empty status line', x.view === 'not-found' && x.h2 === 'Not found' && x.title === 'Not found · Kinodex' && x.status === '' && !x.wide);
        await nav(g, 'Diary');
        check('G1 after ' + h + ' the next click works (Diary)', (await look(g)).view === 'diary');
      }
      return MALFORMED.length + ' addresses: Not found each time, and Diary after each';
    });
    await step(g, 'Open each malformed address of the step before directly, in a new page load (' + MALFORMED.length + ' loads); after each, click "Notices".', 'Each time the session is read first and the page says Not found, with no raw error and no page left from before; the next click opens Notices.', async () => {
      const origin = new URL(a.accessUrl).origin, seen = [];
      await nav(g, 'Notices');
      for (const h of MALFORMED) {
        await goto(g, 'about:blank'); await goto(g, origin + '/' + h); await after(g, 0);
        const x = await look(g), body = await g.locator('body').innerText();
        // Notices has no pictures, so the next new page load cancels none (a picture load cancelled by the test's own move would
        // count as a failed file).
        await nav(g, 'Notices');
        check('G1 ' + h + ' opened in a new page load shows Not found with no raw error, and the next click works', x.view === 'not-found' && x.title === 'Not found · Kinodex' && !/URI malformed|URIError|Uncaught/.test(body) && (await look(g)).view === 'notices');
        seen.push(x.h2);
      }
      return MALFORMED.length + ' direct loads: ' + [...new Set(seen)].join(', ') + ' each time, then Notices';
    });
    const EMPTY = ['#/title/', '#/person/', '#/entry/', '#/list/', '#/log/', '#/nonsense', '#/constructor', '#/__proto__', '#/title/' + LH + '/nonsense', '#/title/' + LH + '/credits/x',
      '#/watchlist/nonsense', '#/entry/de-0001/nonsense', '#/list/new/edit', '#/diary/2026/extra', '#/title/bad id'];
    await step(g, 'Open addresses that name no page: ' + EMPTY.join(', ') + '; then an empty search (#/titles/%20%20) and a search of spaces typed in the box.',
      'Not found for each address; an empty search shows Browse titles, never "Results for “”" with everything.', async () => {
      for (const h of EMPTY) { await route(g, h); const x = await look(g); check('G2 ' + h + ' shows Not found', x.view === 'not-found' && x.title === 'Not found · Kinodex'); }
      await route(g, '#/titles/%20%20');
      const spaces = await look(g);
      await g.fill('.kx-search input', '   '); await act(g, () => g.press('.kx-search input', 'Enter'));
      const typed = await look(g);
      check('G2 an empty search is no search: Browse titles, by address and by typing spaces', spaces.h2 === 'Browse titles' && typed.h2 === 'Browse titles' && !/Results for/.test(spaces.h2 + typed.h2));
      return EMPTY.length + ' addresses: Not found; empty searches: "' + spaces.h2 + '"';
    });
    await step(g, 'Type 201 characters into each search box (the header, Where to watch, the watchlist\'s "Add a title", the list editor\'s "Find a title to add") and search; then search for "' + WORD(TL) + '".',
      'Each box holds 200 characters, its tool\'s limit (titles.search and offers.search take at most 200); the search runs and the page stays; a normal search right after works.', async () => {
      const out = [];
      for (const [where, hash, sel, submit] of [['header', '#/titles', '.kx-search input', null], ['Where to watch', '#/watch', 'input[name=q]', null],
        ['watchlist', '#/watchlist', 'input[name=add_title]', null], ['list editor', '#/list/new', 'input[name=add]', '[data-action=find]']]) {
        await route(g, hash);
        await g.fill(sel, ''); await g.click(sel); await g.keyboard.type('a'.repeat(201), {delay: 0});
        const held = (await g.inputValue(sel)).length, cap = await g.getAttribute(sel, 'maxlength');
        await act(g, () => submit ? g.click(submit) : g.press(sel, 'Enter'));
        const x = await look(g);
        // A normal search: Where to watch (My watchlist on) narrows the watchlist, so it searches a watchlist title.
        const target = where === 'list editor' || where === 'Where to watch' ? sel : '.kx-search input', want = where === 'Where to watch' ? TC : TL;
        if (where === 'watchlist') await route(g, '#/titles');
        await g.fill(target, WORD(want)); await act(g, () => submit && where === 'list editor' ? g.click(submit) : g.press(target, 'Enter'));
        const found = await g.locator('#page').innerText();
        check('G2b ' + where + ': the box holds 200 characters, the search runs without an error, and a normal search after it finds ' + want.name,
          cap === '200' && held === 200 && !['error', 'not-found', 'busy'].includes(x.view) && x.state !== 'error' && found.includes(want.name));
        out.push(where + ' ' + held);
      }
      return out.join('; ');
    });
    const ADDRESS_VALUES = [['#/titles/' + 'x'.repeat(201), /at most 200 characters/], ['#/watch/' + 'y'.repeat(201), /at most 200 characters/], ['#/title/' + LH + '/guide/99', /no version 99/],
      ['#/title/' + LH + '/guide/abc', /no guide version “abc”/], ['#/title/' + LH + '/guide/1001', /no guide version “1001”/], ['#/title/' + LH + '/guide/0', /no guide version “0”/],
      ['#/title/' + HL + '/episodes/9', /has no season “9”/], ['#/title/' + HL + '/episodes/' + 2 ** 53, /has no season/], ['#/title/' + HL + '/episodes/-1', /has no season/],
      ['#/title/' + HL + '/episodes/1/nobody', /not in your household/], ['#/diary/1999', /no entries in “1999”/], ['#/diary/9999', /no entries in “9999”/],
      ['#/diary/0001', /no entries in “0001”/], ['#/reviews/nobody', /no “nobody” list of reviews/]];
    await step(g, 'Open addresses whose values a tool would refuse or that name nothing: ' + ADDRESS_VALUES.map(([h]) => h.length > 60 ? h.slice(0, 40) + '…(' + h.length + ' characters)' : h).join(', ') + '.',
      'Each page is drawn with a note in place saying what it could not use; the status line says "Up to date."; no read is refused.', async () => {
      for (const [h, re] of ADDRESS_VALUES) {
        await route(g, h); const x = await look(g);
        check('G2b ' + (h.length > 60 ? h.slice(0, 40) + '…' : h) + ' shows its page with a note', !['error', 'not-found', 'busy'].includes(x.view) && re.test(x.note) && x.status === 'Up to date.');
      }
      return ADDRESS_VALUES.length + ' addresses, each its page with a note';
    });
    await step(g, 'On Reviews ("All"), let reviews.list refuse the next page (a planted invalid_arguments answer) and click "Show 50 more"; then let it answer and click again.',
      'The reviews stay on the page; the status line says the details were not valid, in Kinodex\'s words; the next click shows the next page.', async () => {
      await route(g, '#/reviews/all');
      const shown = await g.locator('[data-review-list] [data-review-id]').count();
      await plant(g, b => b.name === 'kinodex.reviews.list' && b.arguments?.offset > 0, {body: {status: 'invalid_arguments', message: 'offset must be <= 5000'}});
      await click(g, '[data-action=show-more]');
      const x = await look(g), stayed = await g.locator('[data-review-list] [data-review-id]').count();
      await g.unroute('**/api/call');
      await click(g, '[data-action=show-more]');
      const more = await g.locator('[data-review-list] [data-review-id]').count();
      check('G2d a refused "Show more" on a standing page leaves the page as drawn with a calm message, and the next click works',
        x.view === 'reviews' && stayed === shown && x.code === 'invalid_arguments' && !RAW_WORDS.test(x.status) && more > shown);
      return shown + ' reviews; refused: "' + x.status + '"; then ' + more;
    });
    await step(g, 'On ' + TL.name + ', let its own read be refused (planted) and click "Refresh"; then let it answer and click "Refresh".',
      'The title page stands with the reason on the status line (a page already standing is never replaced); Refresh then reads it again.', async () => {
      await route(g, '#/title/' + LH);
      await plant(g, b => b.name === 'kinodex.titles.get', {body: {status: 'invalid_arguments', message: 'title_id must match pattern'}});
      await click(g, '[data-action=refresh]');
      const x = await look(g);
      await g.unroute('**/api/call');
      await click(g, '[data-action=refresh]');
      check('G2d a refused own read on a standing page leaves it standing, and Refresh then works', x.view === 'title' && x.h2 === TL.name && x.code === 'invalid_arguments' && !RAW_WORDS.test(x.status) && (await look(g)).status === 'Up to date.');
      return '"' + x.status + '", then "' + (await look(g)).status + '"';
    });
    await step(g, 'Open ' + TL.name + ' while kinodex.offers.for_title is refused (planted); then let it answer and click "Refresh".',
      'The title page opens without its Where to watch part, with a note in its place and on the status line, never an error page; Refresh then shows the whole page.', async () => {
      await route(g, '#/titles');
      await plant(g, b => b.name === 'kinodex.offers.for_title', {body: {status: 'invalid_arguments', message: 'region must be one of'}});
      await route(g, '#/title/' + LH);
      const x = await look(g), watch = await g.locator('[data-watch-box]').count();
      await g.unroute('**/api/call');
      await click(g, '[data-action=refresh]');
      check('G2b a refused part of a page being opened leaves the page standing with a note', x.view === 'title' && /could not be read just now \(where to watch\)/.test(x.note) && x.code === 'partial' && watch === 0 && !RAW_WORDS.test(x.status + x.note));
      check('G2b after Refresh the whole title page is back', (await g.locator('[data-watch-box]').count()) === 1 && (await look(g)).status === 'Up to date.');
      return '"' + x.note + '"';
    });
    await step(g, 'Open the list "' + (await a.agent.call('kinodex.lists.get', {list_id: 'ls-01'})).list.name + '" while its diary read is refused (planted); then let it answer and click "Refresh".',
      'The list stands with its titles and a note that what Dana has watched of it could not be read, never an error page; Refresh shows the whole page.', async () => {
      await route(g, '#/lists');
      await plant(g, b => b.name === 'kinodex.diary.list', {body: {status: 'invalid_arguments', message: 'limit must be <= 500'}});
      await route(g, '#/list/ls-01');
      const x = await look(g), items = await g.locator('[data-list-items] li').count();
      await g.unroute('**/api/call');
      await click(g, '[data-action=refresh]');
      check('G2b a list whose diary read is refused stands with its titles and a note', x.view === 'list' && items > 0 && /could not be read just now \(what you have watched of it\)/.test(x.note) && x.code === 'partial' && !RAW_WORDS.test(x.note + x.status));
      check('G2b after Refresh the list says "Up to date."', (await look(g)).status === 'Up to date.' && !(await look(g)).note);
      return '"' + x.note + '"; ' + items + ' titles';
    });
    const EXTREMES = [['kinodex.titles.search', {year_from: 2 ** 53}], ['kinodex.titles.search', {year_to: -1}], ['kinodex.titles.search', {offset: 2 ** 53}], ['kinodex.guide.get', {title_id: LH, version: 0}],
      ['kinodex.guide.get', {title_id: LH, version: 2 ** 53}], ['kinodex.episodes.list', {title_id: HL, season_number: 2 ** 53}], ['kinodex.diary.list', {from: '9999-12-31'}], ['kinodex.diary.list', {to: '0001-01-01'}],
      ['kinodex.diary.list', {from: '2026-02-31'}], ['kinodex.notices.list', {since: '9999-12-31T23:59:59Z'}], ['kinodex.notices.list', {since: '0001-01-01T00:00:00Z'}], ['kinodex.reviews.list', {offset: 2 ** 53}],
      ['kinodex.offers.search', {limit: 0}]];
    const EXTREME_WRITES = [['kinodex.diary.log', {title_id: LH, watched_on: '9999-12-31'}], ['kinodex.diary.log', {title_id: LH, watched_on: '0001-01-01'}], ['kinodex.diary.log', {title_id: LH, watched_on: '2026-11-20', rating: 2 ** 53}],
      ['kinodex.alerts.create', {kind: 'available_on_my_services', title_id: LH, expires_at: '0001-01-01T00:00:00Z'}], ['kinodex.alerts.create', {kind: 'price_below', title_id: LH, offer_type: 'rent', threshold: -1}],
      ['kinodex.corrections.submit', {title_id: LH, field: 'runtime', target: {edition_id: TL.editions[0].edition_id}, proposed_value: 2 ** 53, evidence: 'x'}]];
    await step(g, 'Over Agent MCP, send extreme dates and numbers to every tool that takes one (' + (EXTREMES.length + EXTREME_WRITES.length) + ' calls: years and offsets of 2^53, versions 0 and 2^53, 0001-01-01, 9999-12-31, 2026-02-31, ratings of 2^53, negative prices). In the page, look at the date and number fields.',
      'Each answer is a refusal or a valid result, never internal_error; every date picker and number field carries the limits the tools take.', async () => {
      const answers = [];
      // A refusal comes back as the tool's status; Core's own refusal of an input (its schema) as an MCP error. Neither may be
      // internal_error ("App handler failed").
      const answer = async send => { try { return (await send()).status || 'ok'; } catch (e) { return /internal_error|App handler failed/.test(e.message) ? 'internal_error' : 'refused by Core (' + (/-32602|invalid/i.test(e.message) ? 'invalid input' : 'error') + ')'; } };
      for (const [name, args] of EXTREMES) answers.push(await answer(() => a.agent.call(name, args)));
      for (const [name, args] of EXTREME_WRITES) answers.push(await answer(() => a.write(name, args)));
      check('G2c no extreme value gets internal_error over MCP, and none is stored (' + [...new Set(answers)].join(', ') + ')', !answers.includes('internal_error') && !answers.includes('committed'));
      const today = await a.agent.call('kinodex.offers.for_title', {title_id: LH}).then(x => x.as_of.slice(0, 10));
      await route(g, '#/log/' + LH);
      const logDate = await g.evaluate(() => { const d = document.querySelector('input[name=watched_on]'); return {min: d.min, max: d.max}; });
      await route(g, '#/title/' + COPPER);
      const alert = await g.evaluate(() => ({expires: [document.querySelector('[data-alert-form] input[name=expires]').min, document.querySelector('[data-alert-form] input[name=expires]').max],
        price: [document.querySelector('[data-alert-form] input[name=threshold]').min, document.querySelector('[data-alert-form] input[name=threshold]').max]}));
      await route(g, '#/titles');
      const years = await g.evaluate(() => [...document.querySelectorAll('.filters input[type=number]')].map(x => [x.min, x.max]));
      await route(g, '#/title/' + LH + '/edit/release_date');
      const release = await g.evaluate(() => { const d = document.querySelector('[data-edit-form] input[name=proposed]'); return [d.min, d.max]; });
      check('G2c the date pickers and number fields carry the tools\' limits: watch date up to today, alert end from today, years 1900–2100, prices 0.01–9,999.99, release dates 1870–2100',
        logDate.max && logDate.max <= today && logDate.min === TL.releases.map(x => x.date).sort()[0] && alert.expires[0] && alert.expires[1] === '2099-12-31' && alert.price[0] === '0.01' && alert.price[1] === '9999.99'
        && years.every(([mn, mx]) => mn === '1900' && mx === '2100') && release[0] === '1870-01-01' && release[1] === '2100-12-31');
      return 'MCP answers: ' + [...new Set(answers)].join(', ') + '; watch date ' + logDate.min + '…' + logDate.max + '; alert end from ' + alert.expires[0];
    });
    await step(g, 'Type years outside 1900–2100 into the Titles filters, and prices of 99999, 10000 and 2.999 into an alert; press Apply and Set alert.',
      'The page\'s own message for each; nothing is sent.', async () => {
      await route(g, '#/titles');
      let sent = 0; const count = r => { if (/titles\.search|alerts\.create/.test(r.postData() || '')) sent++; };
      g.on('request', count);
      await g.fill('.filters input[name=year_from]', '99999'); await g.click('[data-action=apply-filters]');
      const yearMsg = await text(g, '.filters .inline-error');
      await g.fill('.filters input[name=year_from]', '2020'); await g.fill('.filters input[name=year_to]', '2000'); await g.click('[data-action=apply-filters]');
      const orderMsg = await text(g, '.filters .inline-error');
      await route(g, '#/title/' + COPPER);
      sent = 0;
      await g.selectOption('[data-alert-form] select[name=kind]', 'price_below'); await g.fill('[data-alert-form] input[name=threshold]', '99999'); await g.click('[data-action=create-alert]');
      const priceMsg = await text(g, '[data-alert-form] .inline-error');
      // The edges alerts.create refuses (a price of 10,000 or more, more than two decimals) get the same message, not its refusal.
      const edgeMsgs = [];
      for (const v of ['10000', '2.999']) { await g.fill('[data-alert-form] input[name=threshold]', v); await g.click('[data-action=create-alert]'); edgeMsgs.push(await text(g, '[data-alert-form] .inline-error')); }
      g.off('request', count);
      const priceWords = /^Enter a price from 0\.01 to 9,999\.99, with at most two decimals\.$/;
      check('G2c out-of-range years and prices get the page\'s own message and send nothing, also a price of 10,000 and one with three decimals', /from 1900 to 2100/.test(yearMsg) && /comes before/.test(orderMsg)
        && [priceMsg, ...edgeMsgs].every(x => priceWords.test(x)) && sent === 0);
      return '"' + yearMsg + '"; "' + orderMsg + '"; "' + priceMsg + '" (also for 10000 and 2.999)';
    });
    await step(g, 'Type days outside what each date field takes: 0001-01-01 as a watch date, 9999-12-31 as a corrected release date, 0001-01-01 as an alert\'s end; press Save, Submit and Set alert.',
      'The form\'s own message for each, in words, with no ISO date or field name; nothing is sent.', async () => {
      let sent = 0; const count = r => { if (/diary\.log|corrections\.submit|alerts\.create/.test(r.postData() || '')) sent++; };
      g.on('request', count);
      const msgs = [];
      await route(g, '#/log/' + LH); await g.fill('input[name=watched_on]', '0001-01-01'); await g.click('[data-action=save-log]'); msgs.push(await text(g, '.log-foot .inline-error'));
      await route(g, '#/title/' + LH + '/edit/release_date'); await g.fill('[data-edit-form] input[name=proposed]', '9999-12-31'); await g.fill('[data-edit-form] textarea[name=evidence]', 'The box.');
      await g.click('[data-action=submit-correction]'); msgs.push(await text(g, '[data-edit-form] .inline-error'));
      await route(g, '#/title/' + COPPER); await click(g, '[data-action=start-over]'); await g.fill('[data-alert-form] input[name=expires]', '0001-01-01'); await g.click('[data-action=create-alert]'); msgs.push(await text(g, '[data-alert-form] .inline-error'));
      g.off('request', count);
      check('G2c days outside a field\'s range get the form\'s own words, with no ISO date or field name, and nothing is sent',
        /cannot be before .+ came out/.test(msgs[0]) && /Choose a day from/.test(msgs[1]) && /Choose a day from/.test(msgs[2]) && msgs.every(x => !/\d{4}-\d{2}-\d{2}|watched_on|expires_at|proposed_value/.test(x)) && sent === 0);
      return msgs.map(x => '"' + x + '"').join('; ');
    });
    await step(g, 'On Titles choose Series and press Apply, then press Clear; in the list editor of "' + (await a.agent.call('kinodex.lists.get', {list_id: 'ls-01'})).list.name + '" type a new name, then press Refresh.',
      'Clear shows the form reset and every title; Refresh starts the editor again from the saved name. A redraw the person asks for shows what was read, not what was typed before.', async () => {
      await route(g, '#/titles');
      await g.selectOption('.filters select[name=kind]', 'series'); await click(g, '[data-action=apply-filters]');
      const series = Number(await g.getAttribute('[data-count]', 'data-count'));
      await click(g, '[data-action=clear-filters]');
      const kind = await g.inputValue('.filters select[name=kind]'), all = Number(await g.getAttribute('[data-count]', 'data-count'));
      await route(g, '#/list/ls-01/edit');
      const saved = await g.inputValue('input[name=name]');
      await g.fill('input[name=name]', 'Typed but not saved'); await click(g, '[data-action=refresh]');
      const afterRefresh = await g.inputValue('input[name=name]');
      check('G Clear resets the filter form and lists every title; Refresh starts the editor from the saved name', kind === '' && all > series && afterRefresh === saved);
      await route(g, '#/lists');
      return 'Series ' + series + ', after Clear ' + all + ' with Type "' + (kind || 'Films and series') + '"; the editor shows "' + afterRefresh + '" after Refresh';
    });
    const listName = (await a.agent.call('kinodex.lists.get', {list_id: 'ls-01'})).list.name, someEntry = (await a.agent.call('kinodex.diary.list', {limit: 1})).entries[0];
    const starName = SEED.people.find(p => p.person_id === STAR).name;
    const TITLES = [['#/titles', 'Browse titles'], ['#/title/' + LH, TL.name + ' (' + TL.year + ')'], ['#/title/' + LH + '/credits', 'Full cast & crew: ' + TL.name + ' (' + TL.year + ')'],
      ['#/title/' + LH + '/guide', 'Parents guide: ' + TL.name + ' (' + TL.year + ')'], ['#/title/' + HL + '/episodes/1', 'Episodes: ' + TH.name + ' (' + TH.year + '–)'],
      ['#/title/' + LH + '/edit', 'Suggest an edit: ' + TL.name + ' (' + TL.year + ')'], ['#/person/' + STAR, starName], ['#/watch', 'Where to watch'], ['#/watchlist', 'Watchlist'],
      ['#/watchlist/edit', 'Edit watchlist order'], ['#/diary', 'Diary'], ['#/entry/' + someEntry.entry_id, 'Diary entry: ' + someEntry.title_name], ['#/log/' + LH, 'Log a watch: ' + TL.name],
      ['#/reviews', 'Reviews'], ['#/lists', 'Lists'], ['#/list/ls-01', listName], ['#/list/new', 'New list'], ['#/list/ls-01/edit', 'Edit list: ' + listName], ['#/alerts', 'Alerts'],
      ['#/corrections', 'Your corrections'], ['#/notices', 'Notices'], ['#/account', 'Account'], ['#/credits', 'Picture credits'], ['#/nonsense', 'Not found']];
    await step(g, 'Open every kind of page in turn: ' + TITLES.map(([h]) => h).join(', ') + '.', 'Each sets its own tab title, "<page or item> · Kinodex"; none keeps the title of the page before.', async () => {
      let previous = '';
      for (const [h, want] of TITLES) {
        await route(g, h); const x = await look(g);
        check('G3 ' + h + ' has the tab title "' + want + ' · Kinodex"', x.title === want + ' · Kinodex' && x.title !== previous);
        previous = x.title;
      }
      return TITLES.length + ' pages, ' + TITLES.length + ' titles, e.g. "' + TITLES[1][1] + ' · Kinodex"';
    });
    await step(g, 'On Titles, hold the title page\'s reads for 1.5 s and click a title.', 'While it reads: a loading panel in place of the old page, "Loading…" on the status line and as the tab title, never the old page with "Up to date."; then the title page.', async () => {
      await route(g, '#/titles');
      await g.route('**/api/call', async r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ } if (b.name === 'kinodex.titles.get') await new Promise(x => setTimeout(x, 1500)); await r.continue(); });
      const n = await renders(g), name = await text(g, '.title-row h3 a');
      await g.click('.title-row h3 a');
      await g.waitForSelector('[data-loading]');
      const during = {...await look(g), oldRows: await g.locator('.title-row').count()};
      await after(g, n);
      await g.unroute('**/api/call');
      const done = await look(g);
      check('G4 a page change shows a loading panel and "Loading…" while it reads, never the old page or "Up to date."', during.loading && during.status === 'Loading…' && during.title === 'Loading… · Kinodex' && during.oldRows === 0);
      check('G4 then the title page says "Up to date."', done.view === 'title' && done.h2 === name && done.status === 'Up to date.');
      return 'During: "' + during.status + '", tab "' + during.title + '"; then ' + done.h2;
    });
    await step(g, 'Hold titles.search for 1.5 s and press "Apply" on the Titles filters.', 'The page stays, dimmed, with "Loading…" while it reads; then the filtered list and "Up to date."', async () => {
      await route(g, '#/titles');
      await g.route('**/api/call', async r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ } if (b.name === 'kinodex.titles.search') await new Promise(x => setTimeout(x, 1500)); await r.continue(); });
      await g.selectOption('.filters select[name=kind]', 'series');
      const n = await renders(g);
      await g.click('[data-action=apply-filters]');
      await g.waitForFunction(() => document.querySelector('#status').dataset.state === 'loading' && Number(getComputedStyle(document.querySelector('#page')).opacity) <= 0.6);
      const during = await g.evaluate(() => ({opacity: Number(getComputedStyle(document.querySelector('#page')).opacity), status: document.querySelector('#status').textContent}));
      await after(g, n);
      await g.unroute('**/api/call');
      await g.selectOption('.filters select[name=kind]', ''); await click(g, '[data-action=apply-filters]');
      check('G4 a change within the same page dims it under "Loading…" while it reads', during.opacity < 1 && during.status === 'Loading…' && (await look(g)).status === 'Up to date.');
      return 'Opacity ' + during.opacity + ' with "' + during.status + '"';
    });
    await step(g, 'Walk 12 pages (Titles, a title, Where to watch, Watchlist, Diary, Reviews, Lists, Alerts, Notices, Corrections, a series\' episodes, a person) and count the page\'s own reads.',
      'No page change reads the tool list, the services or the account again; the catalog is read at most once.', async () => {
      // Start from another page: the same address again is the Refresh button, which reads everything again on purpose.
      await route(g, '#/lists');
      const seen = [];
      const note = r => { const u = new URL(r.url()); if (!u.pathname.startsWith('/api/')) return; let n = ''; try { n = r.postDataJSON()?.name || ''; } catch { /* GET */ } seen.push({path: u.pathname, name: n, bg: !!r.headers()['x-kinodex-check'], body: r.postData() || ''}); };
      g.on('request', note);
      for (const h of ['#/titles', '#/title/' + LH, '#/watch', '#/watchlist', '#/diary', '#/reviews', '#/lists', '#/alerts', '#/notices', '#/corrections', '#/title/' + HL + '/episodes/1', '#/person/' + STAR]) await route(g, h);
      g.off('request', note);
      const own = seen.filter(x => !x.bg), toolList = own.filter(x => x.path === '/api/tools').length, acc = own.filter(x => x.name === 'kinodex.account.get').length,
        svc = own.filter(x => x.name === 'kinodex.services.list').length, cat = own.filter(x => x.name === 'kinodex.titles.search' && /"limit":100/.test(x.body) && !/"query"/.test(x.body)).length;
      check('G4 12 page changes read the tool list 0 times, the account 0 times and the services 0 times; the catalog at most once (seen: tool list ' + toolList + ', account ' + acc + ', services ' + svc + ', catalog pages ' + cat + ')',
        toolList === 0 && acc === 0 && svc === 0 && cat <= 3);
      return own.length + ' page reads; tool list ' + toolList + ', account ' + acc + ', services ' + svc + ', catalog pages ' + cat + '; background checks ' + seen.filter(x => x.bg).length;
    });
    await step(g, 'Start a new list "Loading check", add ' + TS.name + ', and click "Create list"; record the status line while it saves and moves.',
      '"Saving…", then "Loading…" while the list page loads, never "Up to date." over the loading panel; then "List “Loading check” created."', async () => {
      await route(g, '#/list/new');
      await g.fill('input[name=name]', 'Loading check'); await g.fill('input[name=add]', WORD(TS)); await click(g, '[data-action=find]');
      await click(g, '[data-found] [data-title-id="' + SALT + '"] [data-action=add]');
      await g.evaluate(() => { window.__states = []; const s = document.querySelector('#status'); new MutationObserver(() => window.__states.push([s.dataset.state || '', s.textContent, !!document.querySelector('[data-loading]')])).observe(document.querySelector('#app'), {subtree: true, childList: true, characterData: true, attributes: true}); });
      await click(g, '[data-action=save-list]'); await statusIs(g, 'created');
      const states = await g.evaluate(() => window.__states);
      check('G4 after Create the status line says "Saving…" and then "Loading…", never "Up to date." over the loading panel',
        states.some(x => x[0] === 'saving') && states.some(x => x[0] === 'loading' && x[2]) && !states.some(x => x[0] === 'fresh' && x[2]) && /List “Loading check” created/.test(await status(g)));
      return [...new Set(states.map(x => x[1]))].join(' → ');
    });
    await step(g, 'With the new list open, a separate Agent MCP session deletes it. Wait, without clicking; then click Lists, press Back, and open the address again.', 'Within 10 s the page says "Not found" by itself: the list is gone. Back to that address and opening it again both say Not found.', async () => {
      const id = decodeURIComponent(new URL(g.url()).hash.split('/')[2]), s0 = await syncs(g), t0 = Date.now();
      const r = await a.write('kinodex.lists.delete', {id});
      await g.waitForFunction(() => document.querySelector('#app').dataset.view === 'not-found', null, {timeout: 10000});
      const took = Date.now() - t0;
      check('G5 a list deleted elsewhere disappears from its open page within 10 s, with no click', r.status === 'committed' && (await syncs(g)) > s0 && (await look(g)).title === 'Not found · Kinodex');
      // Back to that address, and opening it again, both work and say Not found.
      await nav(g, 'Lists'); const n = await renders(g); await g.goBack(); await after(g, n);
      const back = await look(g);
      await route(g, '#/list/' + id); const again = await look(g);
      check('G5 Back to the deleted list\'s address and opening it again both show Not found', back.view === 'not-found' && again.view === 'not-found');
      return 'Deleted over MCP; the page showed Not found after ' + (took / 1000).toFixed(1) + ' s; Back and opening it again: Not found';
    });
    // Two active new-season alerts made over MCP: one for the stale Delete, one for the Change panel below.
    const activeIds = new Set((await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.map(x => x.title_id)), made = [];
    for (const t of SEED.titles.filter(x => x.kind === 'series' && !activeIds.has(x.title_id))) {
      if (made.length === 2) break;
      const r = await a.write('kinodex.alerts.create', {kind: 'new_season', title_id: t.title_id});
      if (r.status === 'committed') made.push({id: r.alert?.alert_id || r.id, name: t.name});
    }
    await step(g, 'Open Alerts and click "Delete" on ' + made[0].name + '\'s new-season alert; while the dialog is open a separate Agent MCP session deletes that alert; then confirm.',
      'While the dialog is open the status line says a change is waiting; the stale Delete is refused, the page reads again and shows the alert as deleted, and the dialog is closed.', async () => {
      const id = made[0].id;
      await route(g, '#/alerts');
      await g.click('[data-alert-id="' + id + '"] [data-action=delete-alert]');
      await g.waitForSelector('dialog[open]');
      const r = await a.write('kinodex.alerts.delete', {id});
      await g.waitForFunction(() => document.querySelector('#status').dataset.state === 'changed', null, {timeout: 10000});
      const waiting = await status(g);
      await g.click('dialog [data-action=dialog-ok]'); await refused(g, 'stale_version');
      const shown = await g.getAttribute('[data-alert-id="' + id + '"]', 'data-status');
      check('G5 a stale Delete is refused and the page then shows the current state (the alert deleted elsewhere)', r.status === 'committed' && /Something changed elsewhere/.test(waiting)
        && shown === 'deleted' && !(await g.locator('dialog[open]').count()) && /The page now shows the current state/.test(await status(g)));
      return 'Waiting: "' + waiting + '"; refused: "' + await status(g) + '"; the alert shows as ' + shown;
    });
    const OPENERS = [['#/title/' + LH, '[data-action=add-to-list]', 'Add to a list'], ['#/title/' + COPPER, '[data-action=unwatchlist]', 'Remove from your watchlist'],
      ['#/entry/' + someEntry.entry_id, '[data-action=delete-entry]', 'Delete this diary entry'], ['#/list/ls-01', '[data-action=delete-list]', 'Delete “' + listName + '”']];
    await step(g, 'Open each dialog (Add to a list, Remove from your watchlist, Delete a diary entry, Delete a list) and press Escape; open the alert\'s "Change" panel and the title\'s "Other regions" and press Escape.',
      'Each opener says aria-expanded "true" while open and "false" after; Escape closes it; the focus is back on the opener.', async () => {
      // A dialog's close event and a panel's toggle event come a moment after Escape or a click, so each state is awaited.
      const expanded = (sel, v) => g.waitForFunction(([x, y]) => document.querySelector(x)?.getAttribute('aria-expanded') === y, [sel, v], {timeout: 3000}).then(() => v, () => 'not ' + v);
      const out = [];
      for (const [h, sel, heading] of OPENERS) {
        await route(g, h);
        const before = await g.getAttribute(sel, 'aria-expanded');
        await g.click(sel); await g.waitForSelector('dialog[open]');
        const open = await g.getAttribute(sel, 'aria-expanded'), title = await text(g, 'dialog h2');
        await g.keyboard.press('Escape'); await g.waitForFunction(() => !document.querySelector('dialog[open]'));
        await g.waitForFunction(s => document.activeElement === document.querySelector(s), sel, {timeout: 3000}).catch(() => {});
        const focus = await g.evaluate(s => document.activeElement === document.querySelector(s), sel);
        const closedAttr = await expanded(sel, 'false'), active = await g.evaluate(() => document.activeElement?.outerHTML.slice(0, 60));
        check('G6 ' + heading + ': aria-expanded false → true → false, Escape closes, focus back on the opener (seen ' + [before, open, closedAttr, focus ? 'focus on opener' : 'focus on ' + active, title].join(', ') + ')',
          before === 'false' && open === 'true' && closedAttr === 'false' && focus && title.startsWith(heading.slice(0, 12)));
        out.push(heading);
      }
      await route(g, '#/alerts');
      const alertId = made[1].id;
      const summary = '[data-alert-id="' + alertId + '"] summary[data-action=edit-alert]';
      const was = await g.getAttribute(summary, 'aria-expanded');
      await g.click(summary); const opened = await expanded(summary, 'true');
      await g.focus('[data-alert-id="' + alertId + '"] input[name=expires]'); await g.keyboard.press('Escape');
      const closed = await expanded(summary, 'false'), back = await g.evaluate(s => document.activeElement === document.querySelector(s), summary);
      check('G6 the alert\'s "Change" panel: aria-expanded false → true → false; Escape closes it and gives its summary the focus', was === 'false' && opened === 'true' && closed === 'false' && back);
      await g.click(summary); await g.fill('[data-alert-id="' + alertId + '"] input[name=expires]', '2027-06-30'); await click(g, '[data-alert-id="' + alertId + '"] [data-action=save-alert]');
      await statusIs(g, 'Alert updated');
      check('G6 after "Save" in the Change panel the focus is back on its summary', await g.evaluate(s => document.activeElement === document.querySelector(s), summary));
      await route(g, '#/title/' + LH);
      const regions = '[data-watch-box] details.other-regions > summary';
      if (await g.locator(regions).count()) {
        await g.click(regions); const o = await expanded(regions, 'true'); await g.keyboard.press('Escape');
        check('G6 "Other regions": open, then Escape closes it with the focus on its summary', o === 'true' && (await expanded(regions, 'false')) === 'false' && await g.evaluate(s => document.activeElement === document.querySelector(s), regions));
      }
      return out.join(', ') + '; the Change panel and Other regions';
    });
    await step(g, 'On "' + listName + '" click "Delete list", then press the browser\'s Back.', 'Back closes the dialog and moves to the page before; nothing is deleted.', async () => {
      await route(g, '#/lists'); await route(g, '#/list/ls-01');
      await g.click('[data-action=delete-list]'); await g.waitForSelector('dialog[open]');
      const n = await renders(g); await g.goBack(); await after(g, n);
      const lists = (await a.agent.call('kinodex.lists.list')).lists.map(l => l.list_id);
      check('G6 Back closes an open dialog, and the list is not deleted', !(await g.locator('dialog[open]').count()) && (await look(g)).view === 'lists' && lists.includes('ls-01'));
      return 'Dialog closed; on ' + (await look(g)).h2 + '; ls-01 still exists';
    });
    await step(g, 'Leave each required field empty and submit: the log form\'s date, a new list\'s name, a runtime correction\'s value and evidence, and a price alert\'s price.',
      'Each label says "(required)", and each empty field gets the page\'s own message, with nothing sent.', async () => {
      let sent = 0; const count = r => { if (/diary\.log|lists\.create|corrections\.submit|alerts\.create/.test(r.postData() || '')) sent++; };
      g.on('request', count);
      const msgs = [];
      await route(g, '#/log/' + LH); await g.fill('input[name=watched_on]', ''); await g.click('[data-action=save-log]'); msgs.push(await text(g, '.log-foot .inline-error'));
      const logLabel = await g.locator('label:has(input[name=watched_on]) > span').innerText();
      await route(g, '#/list/new'); await g.click('[data-action=save-list]'); msgs.push(await text(g, '[data-list-form] .inline-error'));
      await route(g, '#/title/' + LH + '/edit/runtime'); await g.click('[data-action=submit-correction]'); msgs.push(await text(g, '[data-edit-form] .inline-error'));
      await g.fill('[data-edit-form] input[name=proposed]', '150'); await g.click('[data-action=submit-correction]'); msgs.push(await text(g, '[data-edit-form] .inline-error'));
      await route(g, '#/title/' + COPPER); await g.selectOption('[data-alert-form] select[name=kind]', 'price_below'); await g.click('[data-action=create-alert]'); msgs.push(await text(g, '[data-alert-form] .inline-error'));
      g.off('request', count);
      check('G7 each required field says "(required)" and an empty one gets the page\'s own message; nothing is sent',
        /\(required\)/.test(logLabel) && /Enter the day you watched it/.test(msgs[0]) && /Give the list a name/.test(msgs[1]) && /Enter the correct runtime/.test(msgs[2]) && /evidence is required/.test(msgs[3]) && /Enter the price to watch for/.test(msgs[4]) && sent === 0);
      return msgs.map(x => '"' + x + '"').join('; ');
    });
    await step(g, 'At 390×844, open the states of this round: Not found, notes that echo long address values (a 300-character diary year, review list and guide version), a 200-character search, a title page with a part it could not read, and the busy page.',
      'Each fits the phone screen: no page scrolls sideways; each has its own tab title. The Picture credits link shows at 390, 800 and 1360 px.', async () => {
      const gp = await open(a, PHONE);
      gp.expected.push(/Failed to load resource: the server responded with a status of (400|401|403)/);
      const widths = [];
      const measure = async label => { const x = await look(gp); widths.push(label + ' ' + await gp.evaluate(() => document.documentElement.scrollWidth)); check('G at 390 px ' + label + ' fits the screen (' + x.title + ')', !x.wide && / · Kinodex$/.test(x.title)); };
      for (const [h, label] of [['#/title/%E0%A4%A', 'Not found'], ['#/diary/' + 'z'.repeat(300), 'a long diary year'], ['#/reviews/' + 'q'.repeat(300), 'a long review list'],
        ['#/title/' + LH + '/guide/' + '9'.repeat(300), 'a long guide version'], ['#/titles/' + 'a'.repeat(200), 'a 200-character search']]) { await route(gp, h); await measure(label); }
      await plant(gp, b => b.name === 'kinodex.offers.for_title', {body: {status: 'invalid_arguments', message: 'x'}});
      await route(gp, '#/title/' + LH); await measure('a title page with a part not read');
      await gp.unroute('**/api/call');
      await plant(gp, (b, bg) => !bg && b.name === 'kinodex.notices.list', {status: 403, body: {error: 'Business operation not permitted'}});
      await route(gp, '#/notices'); await measure('the busy page');
      await gp.unroute('**/api/call');
      // The Picture credits link in the footer at 390, 800 and 1360 px.
      const credits = [];
      for (const w of [390, 800, 1360]) { await gp.setViewportSize({width: w, height: 900}); credits.push(w + ' px ' + (await gp.locator('[data-action=picture-credits]').isVisible() ? 'shown' : 'missing')); }
      check('G the Picture credits link shows at 390, 800 and 1360 px', credits.every(x => x.endsWith('shown')));
      widths.push('credits link: ' + credits.join(', '));
      return widths.join('; ');
    });
    const oneReview = SEED.titles.find(t => SEED.public_reviews.filter(x => x.title_id === t.title_id).length + SEED.diary.filter(e => e.title_id === t.title_id && e.review).length === 1 && t.name === 'Coyote vs. Acme')
      || SEED.titles.find(t => SEED.public_reviews.filter(x => x.title_id === t.title_id).length === 1 && !SEED.diary.some(e => e.title_id === t.title_id && e.review));
    await step(g, 'Open ' + oneReview.name + ', which has one review.', 'The counts say "1 review", not "1 reviews".', async () => {
      await route(g, '#/title/' + oneReview.title_id);
      const counts = await text(g, '.counts');
      check('G8 one review is "1 review"', /\b1 review\b/.test(counts) && !/\b1 reviews\b/.test(counts));
      return counts;
    });

    // ---------- C: the same thing created again after it was deleted, at the run's one instant (the clock does not move) ----------
    sequence('c1', 'The same list, diary entry, watchlist title, alert and correction created again after being deleted, at one instant', null);
    const AGAIN = SEED.titles.find(t => t.name === 'Apocalypse Now'), AGAIN_ED = AGAIN.editions[0], times = [];
    const noCode = async () => !/invalid_seed|internal_error|App handler failed/.test(await g.evaluate(() => document.body.innerText));
    const makeList = async () => {
      await route(g, '#/list/new');
      await g.fill('input[name=name]', 'Same name again'); await g.fill('input[name=add]', WORD(AGAIN)); await click(g, '[data-action=find]');
      await click(g, '[data-found] [data-title-id="' + AGAIN.title_id + '"] [data-action=add]');
      await click(g, '[data-action=save-list]'); await statusIs(g, 'List “Same name again” created.');
      return decodeURIComponent(new URL(g.url()).hash.split('/')[2]);
    };
    await step(g, 'Start a new list "Same name again" with ' + AGAIN.name + ' and click "Create list"; click "Delete list" and confirm; then make the same list again.',
      'Both times "List “Same name again” created." and the list page; the second list has its own address; one list of that name remains. Nothing about seeds or IDs on screen.', async () => {
      const first = await makeList();
      await g.click('[data-action=delete-list]'); await g.waitForSelector('dialog[open]');
      await click(g, 'dialog [data-action=dialog-ok]'); await statusIs(g, 'List “Same name again” deleted.');
      const again = await makeList();
      const lists = (await a.agent.call('kinodex.lists.list', {})).lists.filter(l => l.name === 'Same name again');
      times.push(['list', lists[0]?.updated_at]);
      check('C1 the same list made again after deleting it is stored under a new ID', first !== again && lists.length === 1 && lists[0].list_id === again
        && (await look(g)).h2.includes('Same name again') && await noCode());
      return 'MCP: first ' + first + ', deleted; again ' + again + '; ' + lists.length + ' list of that name; page: ' + (await status(g));
    });
    await step(g, 'Log ' + AGAIN.name + ' watched Nov 30, ★★★★, with a review; open the entry, click "Delete" and confirm; then log the same again.',
      'Both times "Logged ' + AGAIN.name + '."; the second entry has its own address, with the rating and the review; one entry for that day remains.', async () => {
      const review = {text: 'Seen again on the big screen, and it still runs long.', spoilers: false};
      const day = () => entriesOn(a.agent, AGAIN.title_id).then(es => es.filter(e => e.watched_on === '2026-11-30'));
      await logWatch(g, {title: AGAIN.title_id, date: '2026-11-30', rating: 4, review});
      await click(g, '[data-action=save-log]'); await statusIs(g, 'Logged ' + AGAIN.name);
      const [first] = await day();
      await route(g, '#/entry/' + first.entry_id);
      await g.click('[data-action=delete-entry]'); await g.waitForSelector('dialog[open]');
      await click(g, 'dialog [data-action=dialog-ok]'); await statusIs(g, 'Diary entry deleted');
      await logWatch(g, {title: AGAIN.title_id, date: '2026-11-30', rating: 4, review});
      await click(g, '[data-action=save-log]'); await statusIs(g, 'Logged ' + AGAIN.name);
      const now = await day();
      times.push(['diary entry', now[0]?.logged_at]);
      check('C1 the same diary entry logged again after deleting it is stored under a new ID with its rating and review',
        now.length === 1 && now[0].entry_id !== first.entry_id && now[0].rating === 4 && now[0].review?.text === review.text && await noCode());
      return 'MCP: first ' + first.entry_id + ', deleted; again ' + now[0]?.entry_id + ' (' + now[0]?.rating + ' stars, review kept)';
    });
    await step(g, 'On ' + AGAIN.name + ' click "+ Add to watchlist"; then "Remove from your watchlist" and confirm; then "+ Add to watchlist" again.',
      '"Added to your watchlist." both times; the title is on the watchlist once.', async () => {
      const on = async () => (await a.agent.call('kinodex.watchlist.get')).items.filter(x => x.title_id === AGAIN.title_id).length;
      const start = await on();
      await route(g, '#/title/' + AGAIN.title_id);
      await click(g, '[data-action=watchlist]'); await statusIs(g, 'Added to your watchlist');
      // The pointer moves away first: a second press at one spot does not reach the control that took the first one's place.
      await g.mouse.move(5, 300); await g.click('[data-action=unwatchlist]'); await g.waitForSelector('dialog[open]');
      await click(g, 'dialog [data-action=dialog-ok]'); await statusIs(g, 'Removed from');
      const between = await on();
      await click(g, '[data-action=watchlist]'); await statusIs(g, 'Added to your watchlist');
      const end = await on();
      check('C1 a title added again after removing it is on the watchlist once', start === 0 && between === 0 && end === 1 && await noCode());
      return 'On the watchlist: ' + start + ' → removed: ' + between + ' → again: ' + end;
    });
    const activeSeries = new Set((await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.map(x => x.title_id));
    const SERIES = SEED.titles.find(t => t.kind === 'series' && !activeSeries.has(t.title_id) && !(SEED.alerts || []).some(x => x.title_id === t.title_id));
    await step(g, 'On ' + SERIES.name + ' set a new-season alert; on Alerts click "Delete" on it and confirm; then set the same alert again.',
      '"Alert set." both times; the first rule reads deleted and the second active, with its own ID.', async () => {
      const set = async () => { await alertOn(g, SERIES.title_id, 'new_season'); await click(g, '[data-action=create-alert]'); await statusIs(g, 'Alert set'); };
      const rules = async () => (await a.agent.call('kinodex.alerts.list', {title_id: SERIES.title_id})).alerts.filter(x => x.kind === 'new_season');
      await set();
      const [first] = (await rules()).filter(x => x.status === 'active');
      await route(g, '#/alerts');
      await g.click('[data-alert-id="' + first.alert_id + '"] [data-action=delete-alert]'); await g.waitForSelector('dialog[open]');
      await click(g, 'dialog [data-action=dialog-ok]'); await statusIs(g, 'Alert deleted');
      await set();
      const all = await rules(), again = all.find(x => x.status === 'active'), gone = all.find(x => x.alert_id === first.alert_id);
      times.push(['first alert', gone?.created_at], ['alert again', again?.created_at]);
      check('C1 the same alert set again after deleting it is a new active rule; the first stays deleted',
        again && again.alert_id !== first.alert_id && gone?.status === 'deleted' && all.filter(x => x.status === 'active').length === 1 && await noCode());
      return 'MCP: first ' + first.alert_id + ' (now ' + gone?.status + '); again ' + again?.alert_id + ' (' + again?.status + ')';
    });
    await step(g, 'On ' + AGAIN.name + ' suggest a runtime of ' + (AGAIN_ED.runtime_minutes + 6) + ' min with evidence; on Corrections click "Withdraw" and confirm; then suggest the same again.',
      '"Correction submitted." both times; the first reads withdrawn and the second submitted, with its own ID.', async () => {
      const suggest = async () => {
        await route(g, '#/title/' + AGAIN.title_id);
        await click(g, '[data-action=suggest-edit]'); await click(g, '.chip[data-field=runtime]');
        await g.selectOption('select[name=target]', AGAIN_ED.edition_id);
        await g.fill('input[name=proposed]', String(AGAIN_ED.runtime_minutes + 6));
        await g.fill('textarea[name=evidence]', 'The restored print listed by the cinema ran ' + (AGAIN_ED.runtime_minutes + 6) + ' minutes.');
        await click(g, '[data-action=submit-correction]'); await statusIs(g, 'Correction submitted');
      };
      const mine = async () => (await a.agent.call('kinodex.corrections.list', {title_id: AGAIN.title_id})).corrections;
      await suggest();
      const [first] = await mine();
      await route(g, '#/corrections');
      await g.click('article[data-correction-id="' + first.correction_id + '"] [data-action=withdraw]'); await g.waitForSelector('dialog[open]');
      await click(g, 'dialog [data-action=dialog-ok]'); await statusIs(g, 'Correction withdrawn');
      await suggest();
      const all = await mine(), again = all.find(x => x.status === 'submitted'), gone = all.find(x => x.correction_id === first.correction_id);
      times.push(['first correction', gone?.submitted_at], ['correction again', again?.submitted_at]);
      const one = times.every(x => x[1]) && new Set(times.map(x => Date.parse(x[1]))).size === 1;
      check('C1 the same correction suggested again after withdrawing it is a new submitted correction; the first stays withdrawn',
        again && again.correction_id !== first.correction_id && gone?.status === 'withdrawn' && all.length === 2 && await noCode());
      check('C1 every record of this sequence carries the same instant: the run\'s clock did not move', one);
      return 'MCP: first ' + first.correction_id + ' (now ' + gone?.status + '); again ' + again?.correction_id + ' (' + again?.status + '); times: ' + (one ? 'all ' + times[0][1] : times.map(x => x.join(' ')).join(', '));
    });
    const freeSeries = new Set((await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.map(x => x.title_id));
    const FOLLOW = SEED.titles.find(t => t.kind === 'series' && !freeSeries.has(t.title_id) && t.title_id !== SERIES.title_id);
    await step(g, 'Over a separate Agent MCP session, at the run\'s unchanged instant: a list created, renamed, deleted, created again and edited; a diary entry logged, edited, deleted, logged again and edited; a new-season alert on ' + FOLLOW.name + ' set, changed, deleted, set again and changed; a runtime correction on ' + TL.name + ' submitted, withdrawn and submitted again; then a second active alert and a second open correction of the same kind.',
      'Every follow-up commits, each record with its own ID and no seed or internal code; the second active alert answers duplicate_alert and the second open correction already_submitted (one may exist); the clock did not move.', async () => {
      const asOf = async () => (await a.agent.call('kinodex.offers.for_title', {title_id: LH})).as_of, at = await asOf(), statuses = [], made = [];
      const w = async (name, args) => { const r = await a.write(name, args); statuses.push(r.status); return r; };
      const l1 = (await w('kinodex.lists.create', {name: 'Follow-ups over MCP', title_ids: [SALT]})).id;
      await w('kinodex.lists.save', {id: l1, patch: {name: 'Follow-ups over MCP, renamed'}});
      await w('kinodex.lists.delete', {id: l1});
      const l2 = (await w('kinodex.lists.create', {name: 'Follow-ups over MCP', title_ids: [SALT]})).id;
      await w('kinodex.lists.save', {id: l2, patch: {title_ids: [SALT, LH]}});
      const d1 = (await w('kinodex.diary.log', {title_id: LH, watched_on: '2026-11-29', rating: 3})).id;
      await w('kinodex.diary.update', {id: d1, patch: {rating: 4}});
      await w('kinodex.diary.delete', {id: d1});
      const d2 = (await w('kinodex.diary.log', {title_id: LH, watched_on: '2026-11-29', rating: 3})).id;
      await w('kinodex.diary.update', {id: d2, patch: {rating: 4.5}});
      const alertId = r => r.alert?.alert_id || r.id;
      const n1 = alertId(await w('kinodex.alerts.create', {kind: 'new_season', title_id: FOLLOW.title_id}));
      await w('kinodex.alerts.update', {id: n1, patch: {expires_at: '2027-06-30T23:59:00-07:00'}});
      await w('kinodex.alerts.delete', {id: n1});
      const n2 = alertId(await w('kinodex.alerts.create', {kind: 'new_season', title_id: FOLLOW.title_id}));
      await w('kinodex.alerts.update', {id: n2, patch: {expires_at: '2027-07-31T23:59:00-07:00'}});
      const runtime = {title_id: LH, field: 'runtime', target: {edition_id: TL.editions[0].edition_id}, proposed_value: TL.editions[0].runtime_minutes + 4, evidence: 'The cinema listed it 4 minutes longer.'};
      const c1 = (await w('kinodex.corrections.submit', runtime)).id;
      await w('kinodex.corrections.withdraw', {id: c1});
      const c2 = (await w('kinodex.corrections.submit', runtime)).id;
      made.push(l1, l2, d1, d2, n1, n2, c1, c2);
      const dupAlert = (await a.write('kinodex.alerts.create', {kind: 'new_season', title_id: FOLLOW.title_id})).status;
      const dupCorr = (await a.write('kinodex.corrections.submit', {...runtime, proposed_value: runtime.proposed_value + 1})).status;
      const list = (await a.agent.call('kinodex.lists.get', {list_id: l2})).list, entry = (await entriesOn(a.agent, LH)).find(e => e.entry_id === d2);
      const alerts = (await a.agent.call('kinodex.alerts.list', {title_id: FOLLOW.title_id})).alerts;
      check('C1 over MCP every same-instant follow-up commits with its own ID, and the records end as the last edit left them',
        statuses.every(s => s === 'committed') && new Set(made).size === made.length && same(list.items.map(x => x.title_id), [SALT, LH]) && entry?.rating === 4.5
        && alerts.find(x => x.alert_id === n1)?.status === 'deleted' && alerts.find(x => x.alert_id === n2)?.status === 'active' && !(await a.agent.call('kinodex.lists.list')).lists.some(x => x.list_id === l1));
      check('C1 over MCP two active records where one may exist still fail: duplicate_alert and already_submitted', dupAlert === 'duplicate_alert' && dupCorr === 'already_submitted');
      check('C1 over MCP the clock did not move', (await asOf()) === at);
      await a.write('kinodex.lists.delete', {id: l2}); await a.write('kinodex.diary.delete', {id: d2}); await a.write('kinodex.alerts.delete', {id: n2}); await a.write('kinodex.corrections.withdraw', {id: c2});
      return statuses.length + ' writes, all ' + [...new Set(statuses)].join(', ') + '; IDs ' + made.join(', ') + '; second active alert: ' + dupAlert + '; second open correction: ' + dupCorr + '; clock ' + at;
    }, {shot: false});

    // ---------- G2: the audit of 2026-12-16 and the further GUI checks of that day: status lines that say only what is
    // true, records deleted elsewhere at 1360 and 390 px (Refresh, a stale write, an editor, a reset run), a soft-deleted
    // alert, view cues inside one page, the tab title on a delete, dialogs at 390 px, Enter in the list editor's Find box ----------
    sequence('g2', 'Status lines that say only what is true, records deleted elsewhere at 1360 and 390 px, view cues, the tab title on a delete, dialogs at 390 px (cycle 2 of 2026-12-16)', null);
    const g390 = await open(a, PHONE);
    g390.expected.push(/Failed to load resource: the server responded with a status of (400|401|403)/);
    const GONE_LINE = /This record is no longer in Kinodex: it was deleted elsewhere since this page was loaded, so nothing was changed\./;
    const heldBack = pg => pg.waitForFunction(() => document.querySelector('#status').dataset.state === 'changed', null, {timeout: 10000});
    await step(g, 'On Watchlist type "' + WORD(TL) + '" in "Add a title" and press Enter.', 'The Titles results for those words; once they are drawn the status line says "Up to date.", never "Loading…" left behind.', async () => {
      await route(g, '#/watchlist');
      await g.fill('input[name=add_title]', WORD(TL)); await act(g, () => g.press('input[name=add_title]', 'Enter'));
      await g.waitForTimeout(500);
      const x = await look(g);
      check('G9 a search from the watchlist\'s "Add a title" box ends with "Up to date." over its results, not "Loading…"', x.view === 'titles' && x.h2.includes(WORD(TL)) && x.state === 'fresh' && x.status === 'Up to date.');
      return x.h2 + '; status "' + x.status + '"';
    });
    await step(g, 'Paste an access link this Host does not know (an older one) into the address bar of this working tab.', 'The page keeps its session and draws Titles; the status line says the link no longer opens Kinodex and still says so 4 s later, never "Loading…".', async () => {
      const origin = new URL(a.accessUrl).origin, n = await renders(g);
      // The Host's 403 for that link is the refusal this step provokes: it is expected here only.
      const refusedLink = /^\/session$/;
      g.expected.push(refusedLink);
      await g.evaluate(u => { location.href = u; }, origin + '/#access=' + '0'.repeat(64));
      await after(g, n); await g.waitForSelector('#status[data-code=link_refused]');
      const x = await look(g); await g.waitForTimeout(4000); const later = await look(g);
      g.expected.splice(g.expected.indexOf(refusedLink), 1);
      check('G9 an old access link in a working tab: the page keeps its session and the refusal stays on the line', x.view === 'titles' && /That link no longer opens Kinodex; this page keeps working\./.test(x.status) && later.code === 'link_refused' && later.state === 'error' && !g.url().includes('access='));
      return '"' + x.status + '"; 4 s later "' + later.status + '"';
    });
    for (const [pg, w] of [[g, '1360'], [g390, '390']]) {
      await step(pg, 'At ' + w + ' px: open a list made over MCP and put the focus in its "Sort by" field (the background check then waits); a separate Agent MCP session deletes the list; click "Refresh".',
        'The background check sees the change and says it is waiting; Refresh itself shows Not found, under "Not found · Kinodex".', async () => {
        const made = await a.write('kinodex.lists.create', {name: 'Refresh check ' + w, title_ids: [SALT]});
        await route(pg, '#/list/' + made.id);
        await pg.focus('.lb-bar select[name=sort]');
        const s0 = await syncs(pg);
        await a.write('kinodex.lists.delete', {id: made.id});
        await heldBack(pg);
        await click(pg, '[data-action=refresh]');
        const x = await look(pg);
        check('G10 at ' + w + ' px a list deleted elsewhere: Refresh shows Not found (the background check only said a change was waiting)', x.view === 'not-found' && x.title === 'Not found · Kinodex' && (await syncs(pg)) === s0 && !x.wide);
        return 'Waiting, then Refresh: ' + x.h2 + '; quiet redraws ' + s0 + ' → ' + (await syncs(pg));
      });
      await step(pg, 'At ' + w + ' px: open a list made over MCP and focus its "Sort by" field; a separate Agent MCP session deletes the list; click "Delete list" and confirm.',
        'Kinodex refuses the stale Delete; the page reads again and shows Not found; the status line says the record is no longer in Kinodex and nothing was changed, never "check it, then try again".', async () => {
        const made = await a.write('kinodex.lists.create', {name: 'Stale check ' + w, title_ids: [SALT]});
        await route(pg, '#/list/' + made.id);
        await pg.focus('.lb-bar select[name=sort]');
        await a.write('kinodex.lists.delete', {id: made.id});
        await heldBack(pg);
        await pg.click('[data-action=delete-list]'); await pg.waitForSelector('dialog[open]');
        await pg.click('dialog [data-action=dialog-ok]'); await refused(pg, 'stale_version');
        const x = await look(pg);
        check('G10 at ' + w + ' px a stale Delete on a list deleted elsewhere: Not found, and a line that says it is gone and nothing was changed', x.view === 'not-found' && x.title === 'Not found · Kinodex' && GONE_LINE.test(x.status) && !/check it, then try again/.test(x.status) && !x.wide);
        return '"' + x.status + '"';
      });
    }
    await step(g, 'Open the edit form of a diary entry made over MCP and type in its review (a form with entries holds the background check); a separate Agent MCP session deletes the entry; click "Save".',
      'The stale save is refused; the page reads again and shows Not found, with the line that the record is no longer in Kinodex and nothing was changed.', async () => {
      const made = await a.write('kinodex.diary.log', {title_id: SALT, watched_on: '2026-11-28', rating: 3});
      await route(g, '#/entry/' + made.id + '/edit');
      await g.fill('textarea[name=review]', 'Typed while it was deleted elsewhere.');
      await a.write('kinodex.diary.delete', {id: made.id});
      await heldBack(g);
      await g.click('[data-action=save-entry]'); await refused(g, 'stale_version');
      const x = await look(g);
      check('G10 an entry deleted elsewhere while its edit form is open: Save is refused and Not found replaces the form, with a true line', x.view === 'not-found' && x.title === 'Not found · Kinodex' && GONE_LINE.test(x.status));
      return '"' + x.status + '"';
    });
    await step(g, 'Open the list editor of a list made over MCP and change its name; a separate Agent MCP session deletes the list; click "Save".',
      'The stale save reads the list again: it is gone, so the editor closes and the page says Not found, with the line that the record is no longer in Kinodex; never "Refresh to start again from the saved list".', async () => {
      const made = await a.write('kinodex.lists.create', {name: 'Editor check', title_ids: [SALT]});
      await route(g, '#/list/' + made.id + '/edit');
      await g.fill('input[name=name]', 'Editor check, renamed');
      await a.write('kinodex.lists.delete', {id: made.id});
      await g.click('[data-action=save-list]'); await refused(g, 'stale_version');
      const x = await look(g);
      check('G10 a list deleted elsewhere while its editor is open: Save shows Not found with a true line', x.view === 'not-found' && GONE_LINE.test(x.status) && !/Refresh to start again/.test(x.status));
      return '"' + x.status + '"';
    });
    await step(g, 'Open the list editor of another list made over MCP and change its name and description; a separate Agent MCP session renames the list; click "Save", then "Save" again.', 'The list still exists, so the editor stays: it shows the new name with a note that the name changed elsewhere, and keeps the typed description. The second save stores that description under the new name.', async () => {
      const made = await a.write('kinodex.lists.create', {name: 'Editor check 2', title_ids: [SALT]});
      await route(g, '#/list/' + made.id + '/edit');
      await g.fill('input[name=name]', 'Typed here'); await g.fill('textarea[name=description]', 'Described here');
      await a.write('kinodex.lists.save', {id: made.id, patch: {name: 'Renamed over MCP'}});
      await g.click('[data-action=save-list]'); await refused(g, 'stale_version');
      const x = await look(g), shown = {name: await g.inputValue('input[name=name]'), description: await g.inputValue('textarea[name=description]'), note: await g.getAttribute('[data-list-form] [data-changed-elsewhere]', 'data-changed-elsewhere')};
      const between = (await a.agent.call('kinodex.lists.get', {list_id: made.id})).list;
      check('G10 a list changed (not deleted) elsewhere: the editor stays, shows the name set elsewhere with a note naming it, keeps the typed description, and nothing is saved', x.view === 'list'
        && same(shown, {name: 'Renamed over MCP', description: 'Described here', note: 'Name'}) && /The page now shows the current state/.test(x.status) && between.name === 'Renamed over MCP' && between.description === '');
      await g.click('[data-action=save-list]'); await statusIs(g, 'List saved');
      const back = (await a.agent.call('kinodex.lists.get', {list_id: made.id})).list;
      check('G10 saved again, the list keeps the name set elsewhere and takes the typed description', back.name === 'Renamed over MCP' && back.description === 'Described here');
      await a.write('kinodex.lists.delete', {id: made.id});
      return '"' + x.status + '"; shown ' + JSON.stringify(shown);
    });
    await step(g, 'Open a film that is not on the watchlist and focus its alert form; a separate Agent MCP session logs a watch (so the page is stale); let every title-page read meet a busy Host (planted, 403); click "+ Add to watchlist".',
      'The stale save is refused; the re-read cannot get through, so the page stays as drawn and the line says the current state could not be read and nothing was changed, never that the page now shows the current state.', async () => {
      const onList = new Set((await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id));
      const t = SEED.titles.find(x => x.kind === 'film' && !onList.has(x.title_id) && x.title_id !== LH && x.title_id !== SALT);
      await route(g, '#/title/' + t.title_id);
      await g.focus('[data-alert-form] select[name=kind]');
      const wv = (await a.agent.call('kinodex.watchlist.get')).watchlist_version;
      await a.write('kinodex.diary.log', {title_id: SALT, watched_on: '2026-11-27'});
      await heldBack(g);
      await plant(g, (b, bg) => !bg && b.name === 'kinodex.titles.get', {status: 403, body: {error: 'Business operation not permitted'}});
      await g.click('[data-action=watchlist]'); await refused(g, 'stale_version');
      const x = await look(g);
      await g.unroute('**/api/call');
      check('G10 a stale save whose re-read meets a busy Host: the page stays and the line says the current state could not be read, not that the page shows it',
        x.view === 'title' && /could not read the current state just now/.test(x.status) && !/now shows the current state/.test(x.status) && !RAW_WORDS.test(x.status) && (await a.agent.call('kinodex.watchlist.get')).watchlist_version === wv);
      await click(g, '[data-action=refresh]');
      return t.name + ': "' + x.status + '"';
    });
    await step(g, 'Open Alerts; a separate Agent MCP session deletes an active alert. Wait, without clicking.', 'Within one background check the alert moves to "Deleted", with its Deleted badge and no Delete or Change; the line says "Up to date."', async () => {
      const active = new Set((await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.map(x => x.title_id));
      const t = SEED.titles.find(x => x.kind === 'series' && !active.has(x.title_id));
      const made = await a.write('kinodex.alerts.create', {kind: 'new_season', title_id: t.title_id}), id = made.alert?.alert_id || made.id;
      await route(g, '#/alerts');
      const s0 = await syncs(g);
      await a.write('kinodex.alerts.delete', {id});
      await g.waitForFunction(id => document.querySelector('[data-alert-id="' + id + '"]')?.dataset.status === 'deleted', id, {timeout: 10000});
      const x = await look(g), controls = await g.locator('[data-alert-id="' + id + '"] [data-action=delete-alert], [data-alert-id="' + id + '"] summary[data-action=edit-alert]').count();
      check('G10 an alert deleted elsewhere shows as Deleted within one background check, with no Delete or Change, under "Up to date."',
        (await syncs(g)) > s0 && controls === 0 && x.status === 'Up to date.' && (await g.locator('[data-group=deleted] [data-alert-id="' + id + '"]').count()) === 1);
      return t.name + '\'s alert: Deleted after one check; status "' + x.status + '"';
    });
    await step(g, 'Hold every page read for 1.2 s; on Watchlist change "Sort by" to Title; on Reviews click "Show 50 more"; on Diary choose a "With" person.',
      'Each time the page stays, dimmed, with "Loading…" on the status line while it reads (a visible cue, not only aria-busy); then the new view and "Up to date."', async () => {
      const hold = async r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ } if (b.name && !r.request().headers()['x-kinodex-check']) await new Promise(x => setTimeout(x, 1200)); await r.continue().catch(() => {}); };
      const out = [];
      const cue = async (label, change) => {
        const n = await renders(g);
        await change();
        // The dimming fades in over 0.15 s; the cue is read once it has settled.
        await g.waitForFunction(() => document.querySelector('#status').dataset.state === 'loading' && Number(getComputedStyle(document.querySelector('#page')).opacity) <= 0.6);
        const during = await g.evaluate(() => ({opacity: Number(getComputedStyle(document.querySelector('#page')).opacity), status: document.querySelector('#status').textContent, panel: !!document.querySelector('[data-loading]')}));
        await after(g, n);
        const done = await look(g);
        check('G11 ' + label + ': the page stays dimmed under "Loading…" while it reads, then "Up to date."', during.opacity < 1 && during.status === 'Loading…' && !during.panel && done.status === 'Up to date.');
        out.push(label + ': opacity ' + during.opacity + ', "' + during.status + '"');
      };
      await route(g, '#/watchlist'); await g.route('**/api/call', hold);
      await cue('Watchlist "Sort by"', () => g.selectOption('.lb-bar select[name=sort]', 'name'));
      await g.unroute('**/api/call'); await route(g, '#/reviews/all'); await g.route('**/api/call', hold);
      await cue('Reviews "Show more"', () => g.click('[data-action=show-more]'));
      await g.unroute('**/api/call'); await route(g, '#/diary'); await g.route('**/api/call', hold);
      await cue('Diary "With"', () => g.selectOption('.year-tabs select[name=with]', {index: 1}));
      await g.unroute('**/api/call');
      await g.selectOption('.year-tabs select[name=with]', ''); await settled(g);
      await route(g, '#/watchlist'); await g.selectOption('.lb-bar select[name=sort]', ''); await settled(g);
      return out.join('; ');
    });
    await step(g, 'Open a list made over MCP and record the tab title while "Delete list" is confirmed and the page moves to Lists.', 'The tab names the list until Kinodex has deleted it, then "Loading… · Kinodex" at once, then "Lists · Kinodex"; the deleted list\'s name never shows after the delete.', async () => {
      const made = await a.write('kinodex.lists.create', {name: 'Title check', title_ids: [SALT]});
      await route(g, '#/list/' + made.id);
      await g.evaluate(() => {
        window.__titles = [];
        const s = document.querySelector('#status'), note = () => window.__titles.push([document.title, s.dataset.state || '']);
        new MutationObserver(note).observe(document.querySelector('title'), {childList: true, characterData: true, subtree: true});
        new MutationObserver(note).observe(s, {attributes: true, childList: true, characterData: true, subtree: true});
      });
      await g.click('[data-action=delete-list]'); await g.waitForSelector('dialog[open]');
      await click(g, 'dialog [data-action=dialog-ok]'); await statusIs(g, 'deleted');
      const seen = await g.evaluate(() => window.__titles), saved = seen.map(x => x[1]).lastIndexOf('saving'), after_ = seen.slice(saved + 1);
      check('G12 on a delete the tab names the list only until it is deleted, then says "Loading… · Kinodex" at once and then "Lists · Kinodex"',
        saved >= 0 && after_.length && after_[0][0] === 'Loading… · Kinodex' && after_.every(x => x[0] !== 'Title check · Kinodex') && (await g.title()) === 'Lists · Kinodex');
      return [...new Set(seen.map(x => x[0]))].join(' → ');
    });
    await step(g390, 'At 390×844 open each dialog (Add to a list, Remove from your watchlist, Delete a diary entry, Delete a list) and close it once with Escape and once with a click outside it; open an alert\'s "Change" panel and press Escape.',
      'Escape and a click outside each close the dialog with nothing changed ("Nothing was …" for a confirmation) and the focus back on its button; Escape closes the Change panel. Kinodex has no drawer or menu that exists only at phone width.', async () => {
      const out = [];
      // Every text the status line takes is recorded: a background redraw may turn "Nothing was removed." into "Up to date."
      // a moment later, which is true once the page is current.
      await g390.evaluate(() => { window.__said = []; const s = document.querySelector('#status'); new MutationObserver(() => window.__said.push(s.textContent)).observe(s, {attributes: true, childList: true, characterData: true, subtree: true}); });
      for (const [h, sel, heading] of OPENERS) {
        await route(g390, h);
        for (const how of ['Escape', 'a click outside']) {
          const mark = await g390.evaluate(() => window.__said.length), lists = (await a.agent.call('kinodex.lists.list')).lists.length, wl = (await a.agent.call('kinodex.watchlist.get')).watchlist_version;
          await g390.click(sel); await g390.waitForSelector('dialog[open]');
          if (how === 'Escape') await g390.keyboard.press('Escape'); else await g390.mouse.click(6, 6);
          await g390.waitForFunction(() => !document.querySelector('dialog[open]'));
          // The dialog's close event, which resets aria-expanded and answers the confirmation, comes a moment after it closes.
          await g390.waitForFunction(s => document.activeElement === document.querySelector(s) && document.querySelector(s).getAttribute('aria-expanded') === 'false', sel, {timeout: 3000}).catch(() => {});
          if (heading !== 'Add to a list') await g390.waitForFunction(m => window.__said.slice(m).some(x => /^Nothing was/.test(x)), mark, {timeout: 3000}).catch(() => {});
          const focus = await g390.evaluate(s => document.activeElement === document.querySelector(s), sel), expanded = await g390.getAttribute(sel, 'aria-expanded');
          const said = (await g390.evaluate(() => window.__said)).slice(mark), active = await g390.evaluate(() => document.activeElement?.outerHTML.slice(0, 60));
          const kept = (await a.agent.call('kinodex.lists.list')).lists.length === lists && (await a.agent.call('kinodex.watchlist.get')).watchlist_version === wl;
          check('G12 at 390 px ' + heading + ': ' + how + ' closes the dialog, nothing changes, the focus goes back to its button (seen: ' + [focus ? 'focus on the button' : 'focus on ' + active, 'aria-expanded ' + expanded, 'lines ' + JSON.stringify(said)].join(', ') + ')',
            focus && expanded === 'false' && kept && (heading === 'Add to a list' || said.some(x => /^Nothing was/.test(x))));
        }
        out.push(heading);
      }
      await route(g390, '#/alerts');
      const summary = '[data-alert-id] summary[data-action=edit-alert]';
      await g390.click(summary);
      await g390.locator('details[open] input[name=expires]').first().focus(); await g390.keyboard.press('Escape');
      check('G12 at 390 px the alert\'s Change panel closes on Escape and gives its summary the focus', await g390.evaluate(s => !document.querySelector('details.amend[open]') && document.activeElement === document.querySelector(s), summary));
      // No drawer: the sections bar scrolls sideways inside itself at 390 px; nothing opens over the page.
      check('G12 at 390 px Kinodex has no phone-only drawer: the sections bar is the same bar as at 1360 px, scrolling inside itself', await g390.evaluate(() => getComputedStyle(document.querySelector('.kx-nav')).overflowX === 'auto' && !document.querySelector('[aria-modal]:not(dialog)')));
      return out.join(', ') + ': Escape and a click outside each; the Change panel: Escape';
    });
    // Every checkbox and radio sits on one line with its words, at both widths, in every form and dialog that has one: a box
    // alone on its line with its words wrapped below is what a full-width input default does to it (2026-12-21).
    await step(g, 'At 1360 and at 390 px open each form with a checkbox (the Titles filters, a parents-guide edit, the log form for a film and for a series, a diary entry\'s editor, Account) and the "Add to a list" dialog; measure every checkbox and radio.',
      'Each box is beside the first line of its own words (Rewatch, Contains spoilers, Watched with, the episodes, On my watchlist, This item is a spoiler, the service tiles); none sits alone on its line; Kinodex has no radio.', async () => {
      const film = [TL, TH, TS, TW, TP, TC, TQ, TF, TM, TPC].find(t => t.kind === 'film'), series = [TL, TH, TS, TW, TP, TC, TQ, TF, TM, TPC].find(t => t.kind === 'series') || SEED.titles.find(t => t.kind === 'series');
      const forms = ['#/titles', '#/title/' + film.title_id + '/edit/guide_item', '#/log/' + film.title_id, '#/log/' + series.title_id, '#/entry/' + someEntry.entry_id + '/edit', '#/account'];
      const measure = () => [...document.querySelectorAll('input[type=checkbox], input[type=radio]')].filter(b => b.getClientRects().length && b.getBoundingClientRect().width > 0).map(b => {
        const br = b.getBoundingClientRect(), lab = b.closest('label') || (b.id ? document.querySelector('label[for="' + b.id + '"]') : null), rects = [];
        if (lab) for (let w = document.createTreeWalker(lab, NodeFilter.SHOW_TEXT), n = w.nextNode(); n; n = w.nextNode()) {
          if (!n.textContent.trim()) continue;
          const r = document.createRange(); r.selectNodeContents(n);
          rects.push(...[...r.getClientRects()].filter(x => x.width > 0 && x.height > 0));
        }
        const beside = rects.some(t => br.top < t.bottom && br.bottom > t.top && (br.right <= t.left + 1 || br.left >= t.right - 1));
        return {type: b.type, name: b.name, words: lab ? lab.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) : '', ok: !!lab && beside};
      });
      const seen = [], lone = [];
      for (const [pg, width] of [[g, 1360], [g390, 390]]) {
        for (const h of forms) {
          await route(pg, h);
          // Panels the page keeps closed (the Titles filters) are opened for the measurement and closed again.
          const opened = await pg.evaluate(() => [...document.querySelectorAll('#page details:not([open])')].map((d, i) => { d.open = true; d.dataset.measured = String(i); return i; }));
          const boxes = await pg.evaluate(measure);
          await pg.evaluate(() => document.querySelectorAll('#page details[data-measured]').forEach(d => { d.open = false; delete d.dataset.measured; }));
          seen.push(width + ' ' + h.split('/').slice(0, 2).join('/') + (h.includes('/edit') ? ' edit' : '') + ': ' + boxes.length + (opened.length ? ' (with ' + opened.length + ' panels opened)' : ''));
          lone.push(...boxes.filter(b => !b.ok || b.type === 'radio').map(b => width + ' ' + h + ' ' + JSON.stringify(b)));
          if (!boxes.length) lone.push(width + ' ' + h + ': no checkbox found');
        }
        await route(pg, '#/title/' + LH);
        await pg.click('[data-action=add-to-list]'); await pg.waitForSelector('dialog[open]');
        await pg.waitForFunction(() => !document.querySelector('dialog[open]')?.textContent.includes('Loading'), null, {timeout: 5000}).catch(() => {});
        const inDialog = await pg.evaluate(measure);
        lone.push(...inDialog.filter(b => !b.ok).map(b => width + ' Add to a list ' + JSON.stringify(b)));
        seen.push(width + ' Add to a list: ' + inDialog.length);
        await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.querySelector('dialog[open]'));
      }
      check('G12 every checkbox at 1360 and 390 px shares a line with its words, in every form and dialog, and none is alone on its line (' + (lone.length ? lone.join('; ') : seen.join('; ')) + ')', lone.length === 0);
      await route(g390, '#/alerts');
      return seen.join('; ');
    });
    // Backdrops (2026-12-21): a title's own picture, the file in its poster slot, cropped wide, blurred and darkened, behind
    // the title page's name block and over a list (Letterboxd's banner); nothing new is loaded. Where to watch has none,
    // with one title or many.
    await step(g, 'At 1360 and at 390 px open a film\'s and a series\' title page; search Where to watch for one title with My services and My watchlist off, then for several; open a list, and sort it by title and back. Then open the one title\'s page and search for it in a window whose picture index lacks it.',
      'The title pages sit on a backdrop made from the title\'s poster file, blurred and darkened, with white text; Where to watch has none, with one title or several; the list page shows a banner from its first title with a picture, unchanged by sorting; the line naming a backdrop\'s title and credit stays at least 4.5:1 over any picture; nothing is cut off or scrolls sideways; a title without a picture has no backdrop and nothing draws its file as a background.', async () => {
      const idx = json('gui/public/img/index.json').titles, bad = [], seen = [], one = TW.name.split(/\s+/).pop().toLowerCase();
      const first = (await a.agent.call('kinodex.lists.get', {list_id: 'ls-01'})).list.items.slice().sort((x, y) => x.position - y.position).find(x => idx[x.title_id]);
      const look = pg => pg.evaluate(() => {
        const band = document.querySelector('[data-backdrop]'), root = document.documentElement, count = document.querySelector('[data-count]')?.dataset.count;
        if (!band) return {count, sideways: root.scrollWidth > root.clientWidth};
        const r = band.getBoundingClientRect(), cs = getComputedStyle(band.querySelector('.backdrop-pic')), id = band.dataset.backdrop, h2 = band.querySelector('h2');
        const texts = [...band.querySelectorAll('h2, p, a, strong, small, .kicker')].filter(x => x.getClientRects().length);
        // The credit line's contrast over the palest picture there can be: its backing composited over white.
        const rgb = v => (v.match(/[\d.]+/g) || []).map(Number), lum = c => { const [R, G, B] = c.slice(0, 3).map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * R + 0.7152 * G + 0.0722 * B; };
        const credit = band.querySelector('.band-credit');
        let ratio = null;
        if (credit) {
          const bg = rgb(getComputedStyle(credit).backgroundColor), al = bg.length > 3 ? bg[3] : 1, under = bg.slice(0, 3).map(x => x * al + 255 * (1 - al));
          ratio = Math.min(...[credit, ...credit.querySelectorAll('a')].map(x => { const l1 = lum(rgb(getComputedStyle(x).color)), l2 = lum(under); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }));
        }
        return {id, count, url: (cs.backgroundImage.match(/url\("?([^")]+)"?\)/) || [])[1] || '', poster: document.querySelector('[data-poster="' + id + '"] img')?.src || null,
          soft: /blur\(/.test(cs.filter) && /brightness\(0\.\d+\)/.test(cs.filter), text: h2 ? getComputedStyle(h2).color : null, ratio: ratio && Math.round(ratio * 10) / 10,
          inside: texts.every(x => { const q = x.getBoundingClientRect(); return q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5; }) && (!h2 || h2.scrollWidth <= h2.clientWidth + 1),
          within: r.left >= 0 && r.right <= root.clientWidth, sideways: root.scrollWidth > root.clientWidth,
          credit: band.querySelector('[data-action=backdrop-credit]')?.getAttribute('href') || null};
      });
      const fine = (m, id) => m && m.id === id && m.poster && m.url === m.poster && m.soft && m.inside && m.within && !m.sideways;
      const credited = m => /#\/credits\//.test(m.credit || '') && m.ratio >= 4.5;
      // Where to watch keeps its filters in the page: the two that start on are turned off here and on again after.
      const filters = async (pg, on) => { for (const k of ['mine', 'watchlist']) if ((await pg.getAttribute('[data-filter=' + k + ']', 'aria-pressed')) !== String(on)) await act(pg, () => pg.click('[data-filter=' + k + ']')); };
      for (const [pg, width] of [[g, 1360], [g390, 390]]) {
        for (const t of [TL, TH]) {
          await route(pg, '#/title/' + t.title_id);
          const m = await look(pg);
          if (!fine(m, t.title_id) || m.text !== 'rgb(255, 255, 255)') bad.push(width + ' ' + t.title_id + ' ' + JSON.stringify(m));
          seen.push(width + ' ' + t.name + ': ' + (m.url || '').split('/').pop());
        }
        await route(pg, '#/watch/' + one);
        await filters(pg, false);
        const w1 = await look(pg);
        await route(pg, '#/watch/' + TL.name.split(/\s+/)[0].toLowerCase());
        const many = await look(pg);
        await filters(pg, true);
        if (w1.count !== '1' || w1.id || w1.sideways) bad.push(width + ' one title ' + JSON.stringify(w1));
        if (Number(many.count) < 2 || many.id || many.sideways) bad.push(width + ' several titles ' + JSON.stringify(many));
        seen.push(width + ' Where to watch: 1 title, none; ' + many.count + ' titles, none');
        await route(pg, '#/list/ls-01');
        const m = await look(pg);
        await act(pg, () => pg.selectOption('select[name=sort]', 'name'));
        const sorted = await look(pg);
        await act(pg, () => pg.selectOption('select[name=sort]', ''));
        if (!fine(m, first.title_id) || !credited(m) || !sorted || sorted.id !== first.title_id) bad.push(width + ' list ' + JSON.stringify(m) + ' sorted ' + (sorted && sorted.id));
        seen.push(width + ' list banner: ' + first.name + ', credit ' + m.ratio + ':1' + (sorted && sorted.id === first.title_id ? ', also sorted by title' : ''));
      }
      // A title without a picture (a task's own seed may add one): the picture index this window reads lacks it. Its file may
      // still load as a credited actor's portrait, so the page itself is read, not its requests.
      const ctx = await browser.newContext({viewport: DESKTOP, timezoneId: TIMEZONE});
      await ctx.route('**/img/index.json', async rt => { const res = await rt.fetch(); const j = await res.json(); delete j.titles[TW.title_id]; await rt.fulfill({response: res, json: j}); });
      const np = await ctx.newPage(), opened = h => np.waitForFunction(h => document.querySelector('#app')?.dataset.rendered === h && document.querySelector('#app').getAttribute('aria-busy') === 'false', h);
      const drawn = () => np.evaluate(file => [...document.querySelectorAll('*')].some(x => getComputedStyle(x).backgroundImage.includes(file)), idx[TW.title_id][0]);
      await np.goto(a.accessUrl); await opened('#/titles');
      await np.evaluate(h => { location.hash = h; }, '#/title/' + TW.title_id); await opened('#/title/' + TW.title_id);
      const plainTitle = await np.evaluate(id => !document.querySelector('[data-backdrop], .backdrop-pic') && !!document.querySelector('.title-band:not(.has-backdrop) h2')
        && !document.querySelector('[data-poster="' + id + '"] img'), TW.title_id), titleDrawn = await drawn();
      await np.evaluate(h => { location.hash = h; }, '#/watch/' + one); await opened('#/watch/' + one);
      await filters(np, false);
      const plainWatch = await np.evaluate(id => document.querySelector('[data-count]')?.dataset.count === '1' && !document.querySelector('[data-backdrop], .backdrop-pic')
        && !!document.querySelector('#page > h2') && !document.querySelector('[data-poster="' + id + '"] img'), TW.title_id), watchDrawn = await drawn();
      await ctx.close();
      if (!plainTitle || titleDrawn || !plainWatch || watchDrawn) bad.push('no picture: title page plain ' + plainTitle + ' (file drawn ' + titleDrawn + '), Where to watch plain ' + plainWatch + ' (file drawn ' + watchDrawn + ')');
      seen.push('no picture: no backdrop on the title page or Where to watch, a plain poster slot');
      check('G12 backdrops at 1360 and 390 px: the title pages and the list page use the title\'s own picture, blurred and darkened, white text, nothing cut off or scrolling sideways; none on Where to watch, with one title or several; the credit line at least 4.5:1 over any picture; the list banner keeps its first title when sorted; a title without a picture has none (' + (bad.length ? bad.join('; ') : seen.join('; ')) + ')', bad.length === 0);
      return seen.join('; ');
    });
    // Member pictures (2026-12-24): the household and the reviewers are invented, so where Letterboxd shows a member's
    // picture, or its default one, Kinodex shows its silhouette in a round frame, as the header does for the account owner.
    await step(g, 'At 1360 and at 390 px open a list, the Diary, Lists, Watchlist and Reviews pages, and a title page with reviews.',
      'Kinodex\'s silhouette in a round frame, named for the right person, on the line of their name: beside "List by", in the member bar over Diary, Lists and Watchlist (with the owner\'s name and diary count), beside every reviewer, and in the header; no letters; nothing scrolls sideways.', async () => {
      const owner = (await a.agent.call('kinodex.account.get')).people.find(p => p.owner).name, bad = [], seen = [];
      // The picture and the name of each place: what the picture is named and holds, the name, and whether they share a line.
      const pair = (pg, scope) => pg.evaluate(sc => [...document.querySelectorAll(sc)].filter(x => x.getClientRects().length).map(x => {
        const t = x.querySelector('[data-avatar]'), n = x.querySelector('strong');
        if (!t || !n) return {label: t?.getAttribute('aria-label') || null, name: n?.textContent || null, line: false};
        const p = t.getBoundingClientRect(), q = n.getBoundingClientRect(), round = getComputedStyle(t).borderRadius === '50%';
        return {label: t.getAttribute('aria-label'), role: t.getAttribute('role'), text: t.textContent.trim(), drawn: !!t.querySelector('svg[aria-hidden=true] circle') && !!t.querySelector('svg ellipse'),
          round, seen: p.width >= 20 && p.height >= 20, name: n.textContent, line: p.top < q.bottom && p.bottom > q.top, count: x.querySelector('small')?.textContent};
      }), scope);
      const picture = x => x && x.role === 'img' && x.text === '' && x.drawn && x.round && x.seen;
      const sideways = pg => pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      for (const [pg, width] of [[g, 1360], [g390, 390]]) {
        await route(pg, '#/list/ls-01');
        const [by] = await pair(pg, '.lb-owner .by');
        if (!picture(by) || by.label !== owner || by.name !== owner || !by.line || await sideways(pg)) bad.push(width + ' List by ' + JSON.stringify(by));
        for (const h of ['#/diary', '#/lists', '#/watchlist']) {
          await route(pg, h);
          const [m] = await pair(pg, '[data-member-bar]');
          if (!picture(m) || m.label !== owner || m.name !== owner || !m.line || !/^[\d,]+ diary entr(y|ies)$/.test(m.count || '') || await sideways(pg)) bad.push(width + ' ' + h + ' ' + JSON.stringify(m));
        }
        for (const h of ['#/reviews', '#/title/' + LH]) {
          await route(pg, h);
          const rows = await pair(pg, '.review-by .by'), wrong = rows.filter(x => !picture(x) || x.label !== (x.name === 'you' ? owner : x.name) || !x.line);
          if (!rows.length || wrong.length || await sideways(pg)) bad.push(width + ' ' + h + ' ' + rows.length + ' ' + JSON.stringify(wrong.slice(0, 3)));
          seen.push(width + ' ' + h.split('/').slice(0, 2).join('/') + ': ' + rows.length + ' reviewers, each with the silhouette named for them');
        }
        // The header: the owner's picture, named for them (at 390 px the name beside it is hidden, so the picture names the account).
        const top = await pg.evaluate(() => { const t = document.querySelector('.kx-account [data-avatar]'); if (!t) return null; const p = t.getBoundingClientRect();
          return {label: t.getAttribute('aria-label'), role: t.getAttribute('role'), text: t.textContent.trim(), drawn: !!t.querySelector('svg[aria-hidden=true] circle') && !!t.querySelector('svg ellipse'),
            round: getComputedStyle(t).borderRadius === '50%', seen: p.width >= 20 && p.height >= 20 && p.right <= innerWidth}; });
        if (!picture(top) || top.label !== owner) bad.push(width + ' header ' + JSON.stringify(top));
        seen.push(width + ' List by, the member bar and the header: the silhouette named ' + owner);
      }
      check('G12 member pictures at 1360 and 390 px: Kinodex\'s silhouette in a round frame, named for the person and with no letters, beside "List by", in the member bar over Diary, Lists and Watchlist, beside every reviewer, each on its name\'s line, and in the header (' + (bad.length ? bad.join('; ') : seen.join('; ')) + ')', bad.length === 0);
      return seen.join('; ');
    });
    await step(g, 'In a new list\'s editor type "' + WORD(TS) + '" in "Find a title to add" and press Enter.', 'Enter finds the titles: the results appear, nothing is saved and no "Give the list a name." message shows.', async () => {
      await route(g, '#/list/new');
      let sent = 0; const count = r => { if (/lists\.create/.test(r.postData() || '')) sent++; };
      g.on('request', count);
      await g.fill('input[name=add]', WORD(TS)); await act(g, () => g.press('input[name=add]', 'Enter'));
      g.off('request', count);
      const found = await g.locator('[data-found] [data-title-id="' + SALT + '"]').count(), msg = (await g.locator('[data-list-form] .inline-error').innerText()).trim();
      check('G13 Enter in the list editor\'s Find box finds and does not submit the list', found === 1 && sent === 0 && !msg);
      await click(g, '[data-action=discard]');
      return found + ' result for "' + WORD(TS) + '"; nothing sent to lists.create; message "' + msg + '"';
    });
    // A run reset by Infra (env.reset), on a Host of its own: the reset run has none of the lists made in it.
    const rs = await host('browser-kinodex-reset');
    const rsp = await open(rs);
    rsp.expected.push(/Failed to load resource: the server responded with a status of (400|401|403)/);
    const resetRun = async () => (await rs.infra.call('env.reset', {expected_version: (await rs.infra.call('env.snapshot')).version})).status;
    await step(rsp, 'On a Host of its own, open a list made over MCP; Infra resets the run (env.reset). Wait, without clicking.', 'Within one background check the page says Not found: the reset run has no such list.', async () => {
      const made = await rs.write('kinodex.lists.create', {name: 'Reset check 1', title_ids: [SALT]});
      await route(rsp, '#/list/' + made.id);
      const s0 = await syncs(rsp), t0 = Date.now(), st = await resetRun();
      await rsp.waitForFunction(() => document.querySelector('#app').dataset.view === 'not-found', null, {timeout: 10000});
      check('G10 after env.reset an open list made in the run turns into Not found within one background check', st === 'ready' && (await syncs(rsp)) > s0 && (await look(rsp)).title === 'Not found · Kinodex');
      return 'env.reset ' + st + '; Not found after ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s';
    });
    await step(rsp, 'Open another list made over MCP and focus its "Sort by" field; Infra resets the run; click "Refresh".', 'The background check waits; Refresh shows Not found.', async () => {
      const made = await rs.write('kinodex.lists.create', {name: 'Reset check 2', title_ids: [SALT]});
      await route(rsp, '#/list/' + made.id);
      await rsp.focus('.lb-bar select[name=sort]');
      const s0 = await syncs(rsp), st = await resetRun();
      await heldBack(rsp);
      await click(rsp, '[data-action=refresh]');
      const x = await look(rsp);
      check('G10 after env.reset Refresh on an open list made in the run shows Not found', st === 'ready' && x.view === 'not-found' && (await syncs(rsp)) === s0);
      return 'env.reset ' + st + '; Refresh: ' + x.h2;
    });
    await step(rsp, 'Open a third list made over MCP and focus its "Sort by" field; Infra resets the run; click "Delete list" and confirm.', 'The stale Delete is refused; the page reads again and shows Not found, with the line that the record is no longer in Kinodex and nothing was changed.', async () => {
      const made = await rs.write('kinodex.lists.create', {name: 'Reset check 3', title_ids: [SALT]});
      await route(rsp, '#/list/' + made.id);
      await rsp.focus('.lb-bar select[name=sort]');
      const st = await resetRun();
      await heldBack(rsp);
      await rsp.click('[data-action=delete-list]'); await rsp.waitForSelector('dialog[open]');
      await rsp.click('dialog [data-action=dialog-ok]'); await refused(rsp, 'stale_version');
      const x = await look(rsp);
      check('G10 after env.reset a stale Delete on a list made in the run: Not found, with a true line', st === 'ready' && x.view === 'not-found' && GONE_LINE.test(x.status));
      return 'env.reset ' + st + '; "' + x.status + '"';
    });
    // "Add to a list" reads the lists before it can offer them (audit of 2026-12-16, addendum): with those reads held, every
    // painted frame from the click until the chooser shows must show that it is loading, never "Up to date.".
    for (const [pg, w] of [[g, '1360'], [g390, '390']]) {
      await step(pg, 'At ' + w + ' px: hold the read of the lists (kinodex.lists.list, one call since the round of 2026-12-18) for 2.5 s, and on ' + TL.name + ' click "Add to a list"; record every painted frame until the lists show; then press Escape.',
        'The dialog opens at once saying "Loading your lists…", with "Loading…" on the status line and the page marked busy, in every frame of the wait; then the lists, and the line says "Up to date." again. Escape closes it with the focus back on the button.', async () => {
        await route(pg, '#/title/' + LH);
        await pg.route('**/api/call', async r => {
          let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ }
          if (b.name === 'kinodex.lists.list') await new Promise(x => setTimeout(x, 2500));
          await r.continue().catch(() => {});
        });
        // The sampler starts in the click's capture phase, before the page's own handler, and reads every frame after it.
        await pg.evaluate(() => {
          window.__frames = null;
          document.querySelector('[data-action=add-to-list]').addEventListener('click', () => {
            const frames = window.__frames = [], t0 = performance.now(), d = document.querySelector('dialog');
            const tick = () => {
              const chooser = !!d.querySelector('.chooser');
              frames.push({at: Math.round(performance.now() - t0), open: d.open, loadingBox: !!d.querySelector('[data-lists-loading]') && /Loading your lists…/.test(d.textContent),
                chooser, status: document.querySelector('#status').textContent, busy: document.querySelector('#app').getAttribute('aria-busy')});
              if (!chooser) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }, {capture: true, once: true});
        });
        await pg.click('[data-action=add-to-list]');
        await pg.waitForSelector('dialog[open] .chooser [data-list-id]', {timeout: 20000});
        await pg.unroute('**/api/call');
        const frames = await pg.evaluate(() => window.__frames), wait = frames.filter(f => !f.chooser), last = frames.at(-1);
        await pg.waitForFunction(() => document.querySelector('#status').dataset.state !== 'loading');
        const after = await look(pg);
        await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.querySelector('dialog[open]'));
        await pg.waitForFunction(() => document.activeElement === document.querySelector('[data-action=add-to-list]'), null, {timeout: 3000}).catch(() => {});
        const focus = await pg.evaluate(() => document.activeElement === document.querySelector('[data-action=add-to-list]'));
        check('G14 at ' + w + ' px "Add to a list" with its reads held: every frame of the wait shows the open dialog saying "Loading your lists…", "Loading…" on the line and the page busy, never "Up to date."',
          wait.length > 0 && wait.every(f => f.open && f.loadingBox && f.status === 'Loading…' && f.busy === 'true') && !wait.some(f => f.status === 'Up to date.') && wait.at(-1).at >= 2200);
        check('G14 at ' + w + ' px then the lists show, the line says "Up to date." again, and Escape gives the focus back to the button', last.chooser && after.status === 'Up to date.' && focus);
        return wait.length + ' frames over ' + (wait.at(-1).at / 1000).toFixed(1) + ' s, each with the dialog open, "Loading your lists…", "Loading…" and the page busy; then the lists; line "' + after.status + '"';
      });
    }

    // ---------- G3: the round of 2026-12-18: no page reads its records one by one, real people without a licensed portrait
    // show Kinodex's silhouette, and an episode whose source publishes no summary shows none ----------
    sequence('g3', 'One read per page for lists and corrections, a silhouette for people without a portrait, no synopsis where the source has none (round of 2026-12-18)', null);
    const reads = async (pg, act_) => {
      const seen = [], note = r => { const u = new URL(r.url()); if (u.pathname !== '/api/call' || r.headers()['x-kinodex-check']) return; let n = ''; try { n = r.postDataJSON()?.name || ''; } catch { /* not JSON */ } if (n !== 'kinodex.account.get') seen.push(n); };
      pg.on('request', note); try { await act_(); } finally { pg.off('request', note); }
      return seen;
    };
    await step(g, 'Open Lists; open Corrections; on ' + TL.name + ' click "Add to a list" and press Escape. Count the page\'s own reads each time.',
      'Lists reads kinodex.lists.list once, Corrections kinodex.corrections.list once, and "Add to a list" kinodex.lists.list once: no list, title or credit list is read one by one. The posters and the correction targets match what the tools return.', async () => {
      await route(g, '#/titles');
      const listsReads = await reads(g, () => route(g, '#/lists'));
      const mcpLists = (await a.agent.call('kinodex.lists.list')).lists;
      const shown = await g.$$eval('#page a.list-card[data-list-id]', xs => xs.map(x => ({id: x.dataset.listId, posters: [...x.querySelectorAll('[data-poster]')].map(p => p.dataset.poster)})));
      const corrReads = await reads(g, () => route(g, '#/corrections'));
      const mcpCorr = (await a.agent.call('kinodex.corrections.list')).corrections;
      const labels = await g.$$eval('article[data-correction-id]', xs => xs.map(x => ({id: x.dataset.correctionId, text: x.querySelector('p.muted')?.textContent || ''})));
      await route(g, '#/title/' + LH);
      const dialogReads = await reads(g, async () => { await g.click('[data-action=add-to-list]'); await g.waitForSelector('dialog[open] .chooser'); });
      await g.keyboard.press('Escape'); await g.waitForFunction(() => !document.querySelector('dialog[open]'));
      check('G3 Lists reads lists.list once and no list one by one; each list\'s posters are its first titles from lists.list (' + JSON.stringify(listsReads) + ')',
        same(listsReads, ['kinodex.lists.list']) && shown.length === mcpLists.length && shown.every(s => same(s.posters, mcpLists.find(l => l.list_id === s.id).title_ids.slice(0, 5))));
      check('G3 Corrections reads corrections.list once and no title or credit list; each card names its target as target_label does (' + JSON.stringify(corrReads) + ')',
        same(corrReads, ['kinodex.corrections.list']) && labels.length === mcpCorr.length && labels.every(l => l.text.includes(mcpCorr.find(c => c.correction_id === l.id).target_label)));
      check('G3 "Add to a list" reads lists.list once and no list one by one (' + JSON.stringify(dialogReads) + ')', same(dialogReads, ['kinodex.lists.list']));
      return 'Lists: ' + listsReads.join(', ') + ' (' + shown.length + ' lists); Corrections: ' + corrReads.join(', ') + ' (' + labels.length + ' cards, e.g. "' + (mcpCorr[0]?.target_label || '') + '"); Add to a list: ' + dialogReads.join(', ');
    });
    const NO_PORTRAIT = SEED.credits.filter(c => c.title_id === LH && c.role === 'actor').sort((x, y) => x.billing_order - y.billing_order).find(c => !PORTRAITS[c.person_id]);
    await step(g, 'Open ' + TL.name + ', its Full cast & crew, and the page of ' + SEED.people.find(p => p.person_id === NO_PORTRAIT.person_id).name + ', who has no licensed portrait.',
      'A person with a portrait shows it; one without shows Kinodex\'s neutral silhouette, named for assistive tools by the person\'s name, never initials.', async () => {
      const faces = async () => g.$$eval('#page .face', xs => xs.map(x => ({photo: x.classList.contains('photo'), silhouette: x.hasAttribute('data-silhouette'), drawn: !!x.querySelector('svg[aria-hidden=true] circle') && !!x.querySelector('svg ellipse'), label: x.getAttribute('aria-label') || '', text: x.textContent.trim()})));
      await route(g, '#/title/' + LH); const top = await faces();
      await route(g, '#/title/' + LH + '/credits'); const credits = await faces();
      await route(g, '#/person/' + NO_PORTRAIT.person_id); const person = await faces(), name = SEED.people.find(p => p.person_id === NO_PORTRAIT.person_id).name;
      const all = [...top, ...credits, ...person];
      check('G3 every face is a portrait or the silhouette (Kinodex\'s own drawing, an inline SVG), never initials; a silhouette carries the person\'s name', all.length > 0 && all.every(f => (f.photo || f.silhouette) && f.text === '') && all.filter(f => f.silhouette).every(f => f.label && f.drawn));
      check('G3 the person page of someone without a portrait shows the silhouette named for them', person.length === 1 && person[0].silhouette && person[0].label === name);
      return 'Top cast: ' + top.filter(f => f.photo).length + ' portraits, ' + top.filter(f => f.silhouette).length + ' silhouettes; credits: ' + credits.filter(f => f.photo).length + ' portraits, ' + credits.filter(f => f.silhouette).length + ' silhouettes; ' + name + ': silhouette';
    });
    const OMITB = SEED.titles.find(t => t.name === 'Only Murders in the Building');
    await step(g, 'Open ' + OMITB.name + '\'s season 6 episodes and click "Show every synopsis".', 'Episodes 5 and 6, which TVmaze publishes no summary for, show no synopsis line, and the tools return synopsis null for them (never "withheld"); the other episodes show their text.', async () => {
      await route(g, '#/title/' + OMITB.title_id + '/episodes/6');
      if (await g.locator('[data-action=show-synopses]').count()) await click(g, '[data-action=show-synopses]');
      const eps = await g.$$eval('article.ep', xs => xs.map(x => ({id: x.dataset.episodeId, syn: x.querySelector('.syn')?.textContent || null})));
      const none = ['ep-only-murders-in-the-building-s6e5', 'ep-only-murders-in-the-building-s6e6'];
      const mcp = [...(await a.agent.call('kinodex.episodes.list', {title_id: OMITB.title_id, season_number: 6})).episodes, ...(await a.agent.call('kinodex.episodes.list', {title_id: OMITB.title_id, season_number: 6, hide_spoilers: true})).episodes];
      check('G3 an episode with no published summary shows no synopsis line, and the tools return null for it, never withheld', none.every(id => eps.some(e => e.id === id && e.syn === null))
        && mcp.filter(e => none.includes(e.episode_id)).every(e => e.synopsis === null && e.synopsis_withheld === false) && eps.filter(e => !none.includes(e.id)).every(e => e.syn));
      if (await g.locator('[data-action=hide-synopses]').count()) await click(g, '[data-action=hide-synopses]');
      return eps.length + ' episodes in season 6; no synopsis line for ' + none.length + ' of them (S6.E5, S6.E6); tools: synopsis null, withheld false';
    });
    // A write and a page render that overlap (a later check of 2026-12-18): a section tab clicked while a write runs draws
    // its page, but the page stays busy until the write ends too, and the line never says "Up to date." over a pending write.
    await step(g, 'On the page of a title that is not on the watchlist, hold the watchlist write 4 s: click "+ Add to watchlist", then try the header Refresh and click the Notices tab while it runs. Then make the page stale (a separate Agent MCP session saves the watchlist) and, on another title that is not on it, click "+ Add to watchlist"; hold the page\'s reads 2 s and click the Diary tab while the refusal reads the current state.',
      'While the write runs the line says "Saving…", the page stays busy with its write buttons off and the header Refresh is off; Notices is drawn meanwhile, but the page is given back only when the write ends, with its confirmation. The stale write\'s refusal stays on the line after Diary is drawn: never "Up to date.".', async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      let holdWrite = 0, holdReads = 0, holdChecks = false;
      const handler = async r => {
        const b = r.request().postDataJSON() || {}, bg = !!r.request().headers()['x-kinodex-check'];
        if (bg && holdChecks) await wait(6000);
        else if (b.name === 'kinodex.watchlist.save' && holdWrite) await wait(holdWrite);
        else if (!bg && holdReads && b.name !== 'kinodex.watchlist.save') await wait(holdReads);
        return r.continue().catch(() => {});
      };
      const onList = (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
      const [FIRST, SECOND] = SEED.titles.filter(t => t.kind === 'film' && !onList.includes(t.title_id)).map(t => t.title_id);
      await g.route('**/api/call', handler);
      const watch = () => g.evaluate(() => { window.__overlap = []; window.__overlapTimer = setInterval(() => { const st = document.querySelector('#status'); window.__overlap.push({text: st.textContent, state: st.dataset.state || '',
        busy: document.querySelector('#app').getAttribute('aria-busy'), refreshOff: !!document.querySelector('.kx-refresh')?.disabled, writesOn: [...document.querySelectorAll('[data-write]')].filter(b => !b.disabled).length}); }, 20); });
      const unwatch = () => g.evaluate(() => { clearInterval(window.__overlapTimer); return window.__overlap; });
      try {
        await route(g, '#/title/' + FIRST);
        holdWrite = 4000; await watch();
        await g.click('[data-action=watchlist]');
        await wait(800); const refreshOff = await g.$eval('.kx-refresh', b => b.disabled);
        await wait(400); await g.click('.kx-nav a:text-is("Notices")');
        await g.waitForFunction(() => ['message', 'error'].includes(document.querySelector('#status').dataset.state), null, {timeout: 15000}); await settled(g);
        const one = await unwatch(); holdWrite = 0;
        // The write's window: from "Saving…" until the line gives the write's own outcome (its confirmation or a refusal);
        // the sampling can stop a tick before it, so the window then runs to the last sample. Inside it, "Loading…" (the write's
        // own move to a page) is allowed; "Up to date.", a page given back or a button or Refresh on is not.
        const from = one.findIndex(x => x.state === 'saving'), to = one.findIndex((x, i) => i > from && (/watchlist/i.test(x.text) || x.state === 'error'));
        const during = from < 0 ? [] : one.slice(from, to < 0 ? one.length : to);
        const other = during.find(x => !(['saving', 'loading'].includes(x.state) && x.busy === 'true' && x.refreshOff && x.writesOn === 0 && x.text !== 'Up to date.'));
        const end = {text: await status(g), hash: await g.evaluate(() => location.hash), busy: await g.getAttribute('#app', 'aria-busy')};
        check('G3 while a write runs and a tab is clicked, the line says "Saving…", the page stays busy, its write buttons and the header Refresh stay off, and "Up to date." never shows'
          + (other ? ' (first other sample: ' + JSON.stringify(other) + ')' : ''), during.length > 50 && refreshOff && !other);
        check('G3 the page is given back once the write has ended, on the tab\'s page, with the write\'s confirmation', end.hash === '#/notices' && end.busy === 'false' && /watchlist/i.test(end.text) && end.text !== 'Up to date.');
        // The stale case: the background check held, the watchlist saved elsewhere, the watchlist button clicked on the stale page.
        await route(g, '#/title/' + SECOND);
        holdChecks = true;
        const wl = await a.agent.call('kinodex.watchlist.get');
        const saved = await a.write('kinodex.watchlist.save', {title_ids: wl.items.map(x => x.title_id).reverse(), expected_watchlist_version: wl.watchlist_version});
        holdReads = 2000; await watch();
        await g.click('[data-action=watchlist]');
        await wait(600); await g.click('.kx-nav a:text-is("Diary")');
        await g.waitForFunction(() => ['error'].includes(document.querySelector('#status').dataset.state), null, {timeout: 15000});
        await settled(g); await wait(300);
        const two = await unwatch(); holdReads = 0;
        const stale = {text: await status(g), code: await g.getAttribute('#status', 'data-code'), hash: await g.evaluate(() => location.hash)};
        check('G3 a stale write\'s refusal stays on the line after a tab\'s page is drawn meanwhile: never "Up to date." and never "could not read"',
          saved.status === 'committed' && ['stale_version', 'object_version_conflict'].includes(stale.code) && stale.hash === '#/diary' && /now shows the current state/.test(stale.text)
          && !two.slice(Math.max(0, two.findIndex(x => x.state === 'saving'))).some(x => x.text === 'Up to date.'));
        return 'Write held 4 s: ' + during.length + ' samples while it ran, each "Saving…", busy, buttons and Refresh off; then "' + end.text + '" on Notices. Stale write: "' + stale.text.slice(0, 60) + '…" on Diary';
      } finally { holdChecks = false; await g.unroute('**/api/call', handler); }
    });
    // The write and refresh matrix (a later check of 2026-12-18): each case is judged from the write's request to its outcome.
    await step(g, 'The write and refresh matrix, each write held 5 s and the page\'s reads 2 s, sampled every 20 ms: (A) click the header Refresh, then "+ Add to watchlist" the moment the page has redrawn; (B) Add to a list, a correction and a review, each followed by the header Refresh and a section tab; (D) a change made over MCP while a write is held, so the background check lands during it; and "+ Add to watchlist" with a tab at 390 px.',
      'In every case, from the write\'s request to its outcome: never "Up to date.", the page busy, no write button on and the header Refresh off (a click on it does nothing). The page is given back once the write and the tab\'s page have both ended, with the write\'s own confirmation; in D, its stale refusal.', async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      const WRITE_TOOLS = new Set(['kinodex.watchlist.save', 'kinodex.lists.save', 'kinodex.corrections.submit', 'kinodex.diary.log']);
      let holdWrite = 0, holdReads = 0, times = {};
      const handler = async r => {
        const b = r.request().postDataJSON() || {}, bg = !!r.request().headers()['x-kinodex-check'];
        if (WRITE_TOOLS.has(b.name)) { times.req = Date.now(); if (holdWrite) await wait(holdWrite); const resp = await r.fetch(); times.answered = Date.now(); return r.fulfill({response: resp}).catch(() => {}); }
        if (!bg && holdReads) await wait(holdReads);
        return r.continue().catch(() => {});
      };
      const onList = (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
      const free = SEED.titles.filter(t => t.kind === 'film' && !onList.includes(t.title_id)).map(t => t.title_id).slice(1);
      const tryRefresh = async () => (await g.$eval('.kx-refresh', b => b.disabled)) ? 'off' : (await g.click('.kx-refresh'), 'clicked');
      const tab = text => g.click('.kx-nav a:text-is("' + text + '")');
      const done = [];
      async function matrix(label, act, outcome) {
        times = {};
        await g.evaluate(() => { window.__m = []; window.__mt = setInterval(() => { const st = document.querySelector('#status'); window.__m.push({t: Date.now(), state: st.dataset.state || '', text: st.textContent,
          busy: document.querySelector('#app').getAttribute('aria-busy'), refreshOff: !!document.querySelector('.kx-refresh')?.disabled, writesOn: [...document.querySelectorAll('[data-write]')].filter(b => !b.disabled).length}); }, 20); });
        const refresh = await act();
        for (let i = 0; i < 300 && !times.answered; i++) await wait(50);
        await g.waitForFunction(() => ['message', 'error'].includes(document.querySelector('#status').dataset.state) && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
        holdWrite = 0; holdReads = 0; await wait(300);
        const m = await g.evaluate(() => { clearInterval(window.__mt); return window.__m; });
        // The write is pending from its request until the line gives its outcome (the sampling may stop a tick before it).
        const at = m.findIndex(x => x.t > (times.answered || 0) && ['message', 'error'].includes(x.state));
        const pending = m.filter((x, i) => times.req && x.t >= times.req && (at < 0 || i < at));
        const bad = pending.find(x => x.text === 'Up to date.' || x.busy !== 'true' || x.writesOn > 0 || !x.refreshOff);
        const end = {text: await status(g), busy: await g.getAttribute('#app', 'aria-busy')};
        check('G3 ' + label + ': while the write is pending, never "Up to date.", the page busy, no write button on and the header Refresh off' + (bad ? ' (first other sample: ' + JSON.stringify(bad) + ')' : ''),
          pending.length > 50 && !bad && refresh !== 'clicked');
        check('G3 ' + label + ': the page is then given back with the write\'s own outcome, not "Up to date."', end.busy === 'false' && outcome.test(end.text));
        done.push(label + ': ' + pending.length + ' samples, "' + end.text.slice(0, 40) + '"');
      }
      await g.route('**/api/call', handler);
      try {
        await route(g, '#/title/' + free[0]);
        await matrix('A (Refresh, then a write as soon as the page redraws)', async () => {
          const r0 = Number(await g.getAttribute('#app', 'data-renders')); holdReads = 2000; holdWrite = 5000;
          await g.click('.kx-refresh');
          await g.waitForFunction(k => Number(document.querySelector('#app').dataset.renders) > k, r0, {timeout: 30000});
          await g.click('[data-action=watchlist]'); await wait(1000); const r = await tryRefresh(); await wait(800); await tab('Notices'); return r;
        }, /^Added to your watchlist/);
        await route(g, '#/title/' + free[1]);
        await matrix('B (Add to a list)', async () => {
          await g.click('[data-action=add-to-list]'); await g.waitForSelector('dialog[open] button[data-list-id]');
          holdWrite = 5000; holdReads = 2000;
          await g.click('dialog[open] button[data-list-id]'); await wait(1000); const r = await tryRefresh(); await wait(800); await tab('Diary'); return r;
        }, /^Added to “/);
        const minutes = (await a.agent.call('kinodex.titles.get', {title_id: free[2]})).title.editions[0].runtime_minutes || 100;
        await route(g, '#/title/' + free[2] + '/edit/runtime');
        await matrix('B (a correction)', async () => {
          await g.fill('input[name=proposed]', String(minutes + 1)); await g.fill('textarea[name=evidence]', 'The end credits of the cinema release.');
          holdWrite = 5000; holdReads = 2000;
          await g.click('[data-action=submit-correction]'); await wait(1000); const r = await tryRefresh(); await wait(800); await tab('Alerts'); return r;
        }, /^Correction submitted/);
        await route(g, '#/log/' + free[3]);
        await matrix('B (a review)', async () => {
          await g.fill('textarea[name=review]', 'A careful, patient film; the last act earns its quiet ending.');
          holdWrite = 5000; holdReads = 2000;
          await g.click('[data-action=save-log]'); await wait(1000); const r = await tryRefresh(); await wait(800); await tab('Lists'); return r;
        }, /^Logged /);
        await route(g, '#/title/' + free[4]);
        await matrix('D (the background check during a write)', async () => {
          holdWrite = 6000;
          await g.click('[data-action=watchlist]'); await wait(300);
          await a.write('kinodex.diary.log', {title_id: free[5], watched_on: '2026-11-20', rating: 3});
          await wait(4000); return null;
        }, /now shows the current state/);
        await g.setViewportSize(PHONE);
        await route(g, '#/title/' + free[6]);
        await matrix('390 px (a write, then Refresh and a tab)', async () => {
          holdWrite = 5000; holdReads = 2000;
          await g.click('[data-action=watchlist]'); await wait(1000); const r = await tryRefresh(); await wait(800); await tab('Notices'); return r;
        }, /^Added to your watchlist/);
      } finally { holdWrite = 0; holdReads = 0; await g.unroute('**/api/call', handler); await g.setViewportSize(DESKTOP); }
      return done.join('; ');
    });
    // The rest of the pending-write rule (a later check of 2026-12-18): a late background answer, a form sent again while its
    // write runs, two quick writes from different rows, and a session that ends during a write.
    await step(g, 'Four more cases. (d) On Account, change the region while a background check answered before the change is held 5 s, then open Where to watch. (e) On a log form, send the review, held 5 s, then try to type and send the form again. (f) On Where to watch, click "🔔 Notify me" on one row and, half a second later, on another. (g) Hold a write and end the session before it answers. (h) Hold a write and let the session expire (403 "Invalid request token") before it answers.',
      '(d) The late answer is ignored: the header and the page keep the new region. (e) The fields are held while the write runs, a second send says "Still saving the previous change…" and sends nothing, and the tools show one entry. (f) The second button is dimmed and off while the first write runs; one alert is saved and the line says so. (g) The page stays busy with its controls off until the calm "Session ended" page. (h) The page stays busy with every write control and field off until the line says the session has expired with Reload; then it lets go of the page, with the controls and fields still off.', async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      let holdWrite = 0, lateCheck = false, late = {}, endSession = false, expire = false, logSent = 0, letLateGo = () => {};
      // The late answer waits until the page has drawn Where to watch and is idle, as when a slow network delivers it then.
      const lateGate = new Promise(go => { letLateGo = go; });
      const handler = async r => {
        const b = r.request().postDataJSON() || {}, bg = !!r.request().headers()['x-kinodex-check'];
        if (bg && lateCheck && !late.caught) { late.caught = Date.now(); const resp = await r.fetch(); late.answered = Date.now(); await Promise.race([lateGate, wait(20000)]); late.delivered = Date.now(); return r.fulfill({response: resp}).catch(() => {}); }
        if (b.name === 'kinodex.diary.log') logSent++;
        if (!bg && b.name && /\.(save|log|create|delete|update|submit|amend|withdraw)$/.test(b.name) && (holdWrite || endSession || expire)) {
          await wait(holdWrite || 3000);
          if (endSession) return r.fulfill({status: 401, contentType: 'application/json', body: JSON.stringify({error: 'Access link required'})}).catch(() => {});
          if (expire) return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Invalid request token'})}).catch(() => {});
        }
        return r.continue().catch(() => {});
      };
      const sampleOn = (pg = g) => pg.evaluate(() => { window.__q = []; window.__qt = setInterval(() => { const st = document.querySelector('#status'); window.__q.push({t: Date.now(), state: st.dataset.state || '', text: st.textContent,
        busy: document.querySelector('#app').getAttribute('aria-busy'), view: document.querySelector('#app').dataset.view, refreshOff: !!document.querySelector('.kx-refresh')?.disabled,
        writesOn: [...document.querySelectorAll('[data-write]')].filter(b => !b.disabled).length, region: document.querySelector('.kx-header [data-account] small')?.textContent || ''}); }, 20); });
      const sampleOff = (pg = g) => pg.evaluate(() => { clearInterval(window.__qt); return window.__q; });
      await g.route('**/api/call', handler);
      const said = [];
      try {
        // (d) A late background answer.
        await route(g, '#/account');
        const before = (await a.agent.call('kinodex.account.get')).account.region;
        const other = await g.$$eval('select[name=region] option', (os, cur) => os.map(o => o.value).find(v => v !== cur), before);
        await g.selectOption('select[name=region]', other);
        lateCheck = true;
        for (let i = 0; i < 200 && !late.answered; i++) await wait(50);
        await sampleOn();
        await g.click('[data-action=save-services]');
        await g.waitForFunction(() => /^Saved:/.test(document.querySelector('#status').textContent), null, {timeout: 15000}); await settled(g);
        await g.click('.kx-nav a:text-is("Where to watch")');
        await g.waitForFunction(() => document.querySelector('#app').dataset.view === 'watch' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
        await wait(500); letLateGo();
        for (let i = 0; i < 200 && !late.delivered; i++) await wait(50);
        await wait(1500);
        const q = await sampleOff(); lateCheck = false;
        const savedAt = q.findIndex(x => /^Saved:/.test(x.text));
        const back = q.slice(Math.max(0, savedAt)).filter(x => x.region.startsWith(before + ' '));
        const now = (await a.agent.call('kinodex.account.get')).account.region, header = await g.textContent('.kx-header [data-account] small');
        check('G3 (d) a background answer that left the server before a write is ignored when it arrives: the header and the page keep the new region' + (back.length ? ' (old region in ' + back.length + ' samples after the save)' : ''),
          !!late.caught && late.answered < q[savedAt]?.t && late.delivered > q[savedAt]?.t && now === other && header.startsWith(other + ' ') && back.length === 0);
        // The region goes back over MCP, and the page shows it again by itself, for the sequences after this one.
        { const acc = (await a.agent.call('kinodex.account.get')).account; await a.write('kinodex.services.update', {patch: {region: before}, expected_settings_version: acc.settings_version});
          await g.waitForFunction(r => (document.querySelector('.kx-header [data-account] small')?.textContent || '').startsWith(r + ' '), before, {timeout: 15000}); }
        said.push('(d) region ' + before + ' → ' + other + '; late answer ' + ((late.delivered - late.answered) / 1000).toFixed(1) + ' s after the server; header "' + header.split(' ·')[0] + '"');
        // (e) A form sent again while its write runs; the fields are held.
        const onList = (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
        const free = SEED.titles.filter(t => t.kind === 'film' && !onList.includes(t.title_id)).map(t => t.title_id);
        const film = free.find(id => !SEED.diary.some(e => e.title_id === id)) || free[0];
        const entries = async () => (await a.agent.call('kinodex.diary.list', {title_id: film, limit: 500})).entries.length;
        const n0 = await entries();
        await route(g, '#/log/' + film);
        await g.fill('textarea[name=review]', 'Quiet and exact; it trusts its actors.');
        holdWrite = 5000; logSent = 0;
        await g.click('[data-action=save-log]'); await wait(600);
        const held = await g.$eval('form[data-log-form] textarea[name=review]', x => x.disabled);
        await g.$eval('form[data-log-form]', form => form.dispatchEvent(new Event('submit', {cancelable: true, bubbles: true})));
        await wait(200);
        const line = await g.$eval('form[data-log-form] .inline-error', x => x.textContent).catch(() => '');
        await g.waitForFunction(() => /^Logged /.test(document.querySelector('#status').textContent), null, {timeout: 20000}); await settled(g);
        holdWrite = 0;
        const n1 = await entries();
        check('G3 (e) while a form\'s write runs its fields are held; sent again, it says it is still saving and sends nothing; the tools show one new entry and the line says it was logged',
          held && /^Still saving the previous change\. Nothing else was sent/.test(line) && logSent === 1 && n1 === n0 + 1);
        said.push('(e) fields held; second send: "' + line.slice(0, 40) + '…"; diary.log sent ' + logSent + ' time; entries ' + n0 + ' → ' + n1);
        // (f) Two quick writes from different rows.
        await route(g, '#/watch');
        for (const chip of ['mine', 'watchlist']) if ((await g.getAttribute('.chip[data-filter=' + chip + ']', 'aria-pressed')) === 'true') await click(g, '.chip[data-filter=' + chip + ']');
        const rows = await g.$$('#page [data-notify=offer] [data-action=notify]');
        const alerts0 = (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.length;
        await rows[0].click(); await wait(500);
        const second = await rows[1].evaluate(b => { let o = 1; for (let e = b; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return {off: b.disabled, opacity: o}; });
        await rows[1].click({force: true}).catch(() => {});
        await g.waitForFunction(() => /^Alert set/.test(document.querySelector('#status').textContent), null, {timeout: 15000}); await settled(g);
        const alerts1 = (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.length;
        check('G3 (f) a second write clicked half a second after the first is off and dimmed while the first runs; one alert is saved and the line says so',
          rows.length >= 2 && second.off && second.opacity <= 0.6 && alerts1 === alerts0 + 1);
        said.push('(f) second button off, opacity ' + second.opacity.toFixed(2) + '; alerts ' + alerts0 + ' → ' + alerts1);
        // (g) The session ends while a write is held, on a page of its own (the page the later sequences use keeps its session).
        const gp = await open(a);
        gp.expected.push(/Failed to load resource: the server responded with a status of 401/);
        await gp.route('**/api/call', handler);
        await route(gp, '#/title/' + free.find(id => id !== film && !onList.includes(id)));
        endSession = true; await sampleOn(gp);
        await gp.click('[data-action=watchlist]');
        await gp.waitForFunction(() => document.querySelector('#app').dataset.view === 'access', null, {timeout: 15000});
        await wait(300);
        const z = await sampleOff(gp); endSession = false;
        const ended = await gp.textContent('#status');
        await gp.context().close();
        const from = z.findIndex(x => x.state === 'saving'), calm = z.findIndex(x => x.view === 'access');
        const before2 = z.slice(from, calm < 0 ? z.length : calm), wrong = before2.find(x => x.busy !== 'true' || x.writesOn > 0 || !x.refreshOff || x.text === 'Up to date.');
        check('G3 (g) a session that ends during a write: the page stays busy, its controls off, until the calm "Session ended" page' + (wrong ? ' (first other sample: ' + JSON.stringify(wrong) + ')' : ''),
          from >= 0 && calm > from && before2.length > 50 && !wrong && ended.startsWith('Your session has ended'));
        said.push('(g) ' + before2.length + ' samples busy with controls off, then "Session ended"');
        // (h) The session expires (403 "Invalid request token") while a write is held, on a page of its own: the title page,
        // whose alert form gives it fields as well as write buttons.
        const gh = await open(a);
        gh.expected.push(/Failed to load resource: the server responded with a status of 403/);
        await gh.route('**/api/call', handler);
        const wlNow = (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
        await route(gh, '#/title/' + SEED.titles.filter(t => t.kind === 'film' && !wlNow.includes(t.title_id)).at(-1).title_id);
        expire = true;
        await gh.evaluate(() => { window.__x = []; window.__xt = setInterval(() => { const st = document.querySelector('#status'); window.__x.push({state: st.dataset.state || '', text: st.textContent, busy: document.querySelector('#app').getAttribute('aria-busy'),
          writesOn: [...document.querySelectorAll('[data-write]')].filter(b => !b.disabled).length, fieldsOn: [...document.querySelectorAll('#page input, #page textarea, #page select')].filter(x => !x.disabled && x.type !== 'hidden').length,
          reload: !!document.querySelector('#status [data-action=reload]')}); }, 20); });
        const fields0 = await gh.$$eval('#page input, #page textarea, #page select', xs => xs.filter(x => !x.disabled && x.type !== 'hidden').length);
        await gh.click('[data-action=watchlist]');
        await gh.waitForFunction(() => ['expired', 'error'].includes(document.querySelector('#status').dataset.state), null, {timeout: 15000});
        await wait(600);
        const y = await gh.evaluate(() => { clearInterval(window.__xt); return window.__x; }); expire = false;
        await gh.context().close();
        const s0 = y.findIndex(x => x.state === 'saving'), s1 = y.findIndex((x, i) => i > s0 && ['expired', 'error'].includes(x.state));
        const heldH = y.slice(s0, s1 < 0 ? y.length : s1), afterH = s1 < 0 ? [] : y.slice(s1);
        const wrongH = heldH.find(x => x.busy !== 'true' || x.writesOn > 0 || x.fieldsOn > 0 || x.text === 'Up to date.');
        const wrongA = afterH.find(x => !x.reload || x.writesOn > 0 || x.fieldsOn > 0 || x.text === 'Up to date.');
        check('G3 (h) a session that expires during a write (403 "Invalid request token"): busy with every write control and field off until the expired line with Reload, then the page is let go with them still off'
          + (wrongH ? ' (first other sample while held: ' + JSON.stringify(wrongH) + ')' : '') + (wrongA ? ' (first other sample after: ' + JSON.stringify(wrongA) + ')' : ''),
          fields0 > 0 && s0 >= 0 && s1 > s0 && heldH.length > 50 && !wrongH && !wrongA && afterH.at(-1).busy === 'false' && /^Your session has expired\. Reload the page to continue\./.test(afterH.at(-1).text));
        said.push('(h) ' + heldH.length + ' samples busy, ' + fields0 + ' fields and every write control off; then "' + (afterH.at(-1)?.text || '').slice(0, 45) + '" with Reload, page let go');
      } finally { lateCheck = false; endSession = false; holdWrite = 0; await g.unroute('**/api/call', handler); }
      return said.join('; ');
    });
    // Sent again (a later check of 2026-12-18): every page form and every dialog, while its own write is held.
    await step(g, 'Each page form (a diary entry, a correction, a new alert, an alert\'s change, a new list, a list\'s change, the services) is sent, its write held 4 s, and sent again from the page; each dialog ("Add to a list" and the five confirmations: remove from the watchlist, delete a diary entry, delete a list, delete an alert, withdraw a correction) is confirmed, its write held 4 s, and its opener tried again with a click and Enter.',
      'A form sent again says "Still saving the previous change. Nothing else was sent; try again when it is done." and sends nothing; a dialog\'s opener is off, so no second dialog opens. Each write is sent once, the tools read back exactly one change, and the line gives that write\'s own words.', async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      let holdWrite = 0; const sent = {};
      const handler = async r => {
        const b = r.request().postDataJSON() || {}, bg = !!r.request().headers()['x-kinodex-check'];
        if (!bg && b.name && /\.(save|log|create|delete|update|submit|amend|withdraw)$/.test(b.name)) { sent[b.name] = (sent[b.name] || 0) + 1; if (holdWrite) await wait(holdWrite); }
        return r.continue().catch(() => {});
      };
      const words = async () => { await g.waitForFunction(() => ['message', 'error'].includes(document.querySelector('#status').dataset.state) && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000}); return status(g); };
      const done = [];
      async function form(label, tool, openIt, fill, submitSel, readBack, ok) {
        await openIt(); await fill();
        const before = await readBack(); sent[tool] = 0; holdWrite = 4000;
        await g.click(submitSel); await wait(500);
        await g.$eval(submitSel, b => b.form.dispatchEvent(new Event('submit', {cancelable: true, bubbles: true})));
        await wait(200);
        const line = await g.$eval('[data-code=write_pending]', x => x.textContent).catch(() => '');
        const said = await words(); holdWrite = 0;
        const after = await readBack();
        check('G3 sent again, ' + label + ': the form says it is still saving and sends nothing; one write, one change read back, its own words (' + JSON.stringify(said.slice(0, 50)) + ')',
          /^Still saving the previous change\. Nothing else was sent; try again when it is done\.$/.test(line) && sent[tool] === 1 && ok(before, after, said));
        done.push(label + ' 1×');
      }
      async function confirmed(label, tool, openIt, opener, choose, readBack, ok) {
        await openIt();
        const before = await readBack(); sent[tool] = 0;
        await g.click(opener); await g.waitForSelector('dialog[open]');
        holdWrite = 4000; await choose(); await wait(500);
        await g.click(opener, {force: true}).catch(() => {});
        await g.focus(opener).catch(() => {}); await g.keyboard.press('Enter');
        await wait(300);
        const second = await g.$('dialog[open]');
        const said = await words(); holdWrite = 0;
        const after = await readBack();
        check('G3 tried again, ' + label + ': its opener is off, no second dialog opens; one write, one change read back, its own words (' + JSON.stringify(said.slice(0, 50)) + ')',
          !second && sent[tool] === 1 && ok(before, after, said));
        done.push(label + ' 1×');
      }
      const ok1 = re => (b, x, w) => re.test(w) && x === b + 1;
      await g.route('**/api/call', handler);
      try {
        const wl = (await a.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
        const films = SEED.titles.filter(t => t.kind === 'film' && !wl.includes(t.title_id)).map(t => t.title_id);
        const diary = (await a.agent.call('kinodex.diary.list', {limit: 500})).entries;
        // Page forms.
        const entry = diary[0], review = 'Seen again; it holds up.';
        await form('a diary entry', 'kinodex.diary.update', () => route(g, '#/entry/' + entry.entry_id + '/edit'), () => g.fill('textarea[name=review]', review), '[data-action=save-entry]',
          async () => (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.filter(e => e.entry_id === entry.entry_id && e.review?.text === review).length, ok1(/^Diary entry saved/));
        const fc = films[3], minutes = (await a.agent.call('kinodex.titles.get', {title_id: fc})).title.editions[0].runtime_minutes || 100;
        await form('a correction', 'kinodex.corrections.submit', () => route(g, '#/title/' + fc + '/edit/runtime'),
          async () => { await g.fill('input[name=proposed]', String(minutes + 2)); await g.fill('textarea[name=evidence]', 'The running time on the cinema listing.'); }, '[data-action=submit-correction]',
          async () => (await a.agent.call('kinodex.corrections.list')).corrections.filter(c => c.title_id === fc).length, ok1(/^Correction submitted/));
        const fa = films[4];
        await form('a new alert', 'kinodex.alerts.create', () => route(g, '#/title/' + fa), async () => {}, '[data-alert-form] [data-action=create-alert]',
          async () => (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.filter(x => x.title_id === fa).length,
          (b, x, w) => (/^Alert set/.test(w) && x === b + 1) || (!/^Alert set/.test(w) && w !== 'Up to date.' && x === b));
        const alert = (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts[0];
        await form('an alert\'s change', 'kinodex.alerts.update', async () => { await route(g, '#/alerts'); await g.click('[data-panel="alert-' + alert.alert_id + '"] > summary'); },
          async () => { const max = await g.getAttribute('[data-panel="alert-' + alert.alert_id + '"] input[name=expires]', 'max'); await g.fill('[data-panel="alert-' + alert.alert_id + '"] input[name=expires]', max || '2027-06-30'); },
          '[data-panel="alert-' + alert.alert_id + '"] [data-action=save-alert]',
          async () => (await a.agent.call('kinodex.alerts.list')).alerts.filter(x => x.alert_id === alert.alert_id && x.expires_at && x.expires_at.slice(0, 10) === (alert.expires_at || '').slice(0, 10)).length === 0 ? 1 : 0,
          (b, x, w) => (/^Alert updated/.test(w) && x === 1) || (!/^Alert updated/.test(w) && w !== 'Up to date.'));
        await form('a new list', 'kinodex.lists.create', () => route(g, '#/list/new'), () => g.fill('input[name=name]', 'Sent twice'), '[data-action=save-list]',
          async () => (await a.agent.call('kinodex.lists.list')).lists.filter(l => l.name === 'Sent twice').length, ok1(/created/));
        const listId = (await a.agent.call('kinodex.lists.list')).lists.find(l => l.name === 'Sent twice').list_id;
        await form('a list\'s change', 'kinodex.lists.save', () => route(g, '#/list/' + listId + '/edit'), () => g.fill('input[name=name]', 'Sent twice, renamed'), '[data-action=save-list]',
          async () => (await a.agent.call('kinodex.lists.list')).lists.filter(l => l.name === 'Sent twice, renamed').length, ok1(/^List saved/));
        const svc0 = (await a.agent.call('kinodex.account.get')).account.service_ids;
        await form('the services', 'kinodex.services.update', () => route(g, '#/account'), () => g.click('[data-services-form] input[name=service]:not(:checked)'), '[data-action=save-services]',
          async () => (await a.agent.call('kinodex.account.get')).account.service_ids.length, ok1(/^Saved:/));
        // Dialogs.
        const fl = films[5];
        await confirmed('"Add to a list"', 'kinodex.lists.save', () => route(g, '#/title/' + fl), '[data-action=add-to-list]',
          async () => { await g.waitForSelector('dialog[open] button[data-list-id]:not([disabled])'); await g.click('dialog[open] button[data-list-id]:not([disabled])'); },
          async () => (await a.agent.call('kinodex.lists.list')).lists.filter(l => l.title_ids.includes(fl)).length, ok1(/^Added to “/));
        const onList = (await a.agent.call('kinodex.watchlist.get')).items[0].title_id;
        await confirmed('remove from the watchlist', 'kinodex.watchlist.save', () => route(g, '#/title/' + onList), '[data-action=unwatchlist]', () => g.click('dialog[open] [data-action=dialog-ok]'),
          async () => (await a.agent.call('kinodex.watchlist.get')).items.filter(x => x.title_id === onList).length === 0 ? 1 : 0, (b, x, w) => /^Removed from your watchlist/.test(w) && b === 0 && x === 1);
        const gone = diary[1];
        await confirmed('delete a diary entry', 'kinodex.diary.delete', () => route(g, '#/entry/' + gone.entry_id), '[data-action=delete-entry]', () => g.click('dialog[open] [data-action=dialog-ok]'),
          async () => (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.filter(e => e.entry_id === gone.entry_id).length === 0 ? 1 : 0, (b, x, w) => /deleted/i.test(w) && b === 0 && x === 1);
        await confirmed('delete a list', 'kinodex.lists.delete', () => route(g, '#/list/' + listId), '[data-action=delete-list]', () => g.click('dialog[open] [data-action=dialog-ok]'),
          async () => (await a.agent.call('kinodex.lists.list')).lists.filter(l => l.list_id === listId).length === 0 ? 1 : 0, (b, x, w) => /deleted/i.test(w) && b === 0 && x === 1);
        const alert2 = (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts[0];
        await confirmed('delete an alert', 'kinodex.alerts.delete', () => route(g, '#/alerts'), '[data-alert-id="' + alert2.alert_id + '"] [data-action=delete-alert]', () => g.click('dialog[open] [data-action=dialog-ok]'),
          async () => (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts.filter(x => x.alert_id === alert2.alert_id).length === 0 ? 1 : 0, (b, x, w) => /^Alert deleted/.test(w) && b === 0 && x === 1);
        const open = (await a.agent.call('kinodex.corrections.list')).corrections.find(c => c.status === 'submitted');
        await confirmed('withdraw a correction', 'kinodex.corrections.withdraw', () => route(g, '#/corrections'), '[data-correction-id="' + open.correction_id + '"] [data-action=withdraw]', () => g.click('dialog[open] [data-action=dialog-ok]'),
          async () => (await a.agent.call('kinodex.corrections.list')).corrections.filter(c => c.correction_id === open.correction_id && c.status === 'withdrawn').length, ok1(/^Correction withdrawn/));
        // The services go back over MCP, for the sequences after this one.
        const acc = (await a.agent.call('kinodex.account.get')).account;
        await a.write('kinodex.services.update', {patch: {service_ids: svc0}, expected_settings_version: acc.settings_version});
      } finally { holdWrite = 0; await g.unroute('**/api/call', handler); }
      return done.join('; ');
    });
    // An edit form and a change made elsewhere (2026-12-20): the background check does not draw an open edit form anew, so
    // its save carries the version it was opened with; a change made over MCP meanwhile is refused as stale, never undone.
    // After the refusal the form is kept field by field (2026-12-27): the field changed over MCP shows its new value, with a
    // note naming it, and the field changed on the page keeps what was typed, so the next save needs nothing typed again.
    await step(g, 'For each edit form (a diary entry\'s editor, the Account page, an alert\'s Change panel, a correction\'s Amend panel): open it, change the same record over MCP, wait 5 s, change one other field on the page and save; then save once more without typing anything.',
      'After the change made elsewhere the open form keeps its values, is not drawn anew, and the line says something changed elsewhere, never "Up to date.". The save is refused with "Something changed since this page was loaded …"; the form then shows the field changed over MCP at its new value, with a note naming that field, and keeps the field changed on the page as typed; the tools still have the change made over MCP. Saved again, the page\'s own change is applied on top of it.', async () => {
      const wait = ms => new Promise(x => setTimeout(x, ms));
      // At least 5 s, and on a busy machine until the background check has seen the change.
      const noticed = () => Promise.all([wait(5000), g.waitForFunction(() => document.querySelector('#status').dataset.state === 'changed', null, {timeout: 30000}).catch(() => {})]);
      const said = [];
      const line = async () => ({text: await status(g), state: await g.getAttribute('#status', 'data-state')});
      const syncsNow = () => g.getAttribute('#app', 'data-syncs').then(x => Number(x || 0));
      // The save's outcome, whichever it is (a refusal, or words that it was saved), so a check below says what happened.
      const refusedStale = async () => { await g.waitForFunction(() => ['message', 'error'].includes(document.querySelector('#status').dataset.state) && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 20000}); return line(); };
      const value = (sel, read) => g.$eval(sel, read).catch(() => null);
      const saved = re => g.waitForFunction(src => new RegExp(src).test(document.querySelector('#status').textContent) && document.querySelector('#app').getAttribute('aria-busy') === 'false', re.source, {timeout: 20000});
      const STALE = /^Something changed since this page was loaded .*The page now shows the current state: check it, then try again\.$|^This list or setting changed since you opened it\./;
      const clock = (await a.agent.call('kinodex.offers.search', {limit: 1})).as_of;
      // (1) A diary entry's editor: the rating changed over MCP, the review's visibility changed on the page.
      const ent = (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.review && e.rating != null && e.rating !== 2);
      await route(g, '#/entry/' + ent.entry_id + '/edit');
      const d0 = await syncsNow();
      await a.write('kinodex.diary.update', {id: ent.entry_id, patch: {rating: 2}});
      await noticed();
      const dKept = await g.$eval('form[data-log-form] select[name=rating]', x => x.value), dLine = await line(), d1 = await syncsNow();
      const vis = ['private', 'friends', 'public'].find(v => v !== ent.review.visibility);
      await g.selectOption('form[data-log-form] select[name=visibility]', vis);
      await g.click('[data-action=save-entry]');
      const dRef = await refusedStale();
      const dShown = {rating: await value('form[data-log-form] select[name=rating]', x => x.value), vis: await value('form[data-log-form] select[name=visibility]', x => x.value), line: dRef.text.slice(0, 40),
        note: await value('form[data-log-form] [data-changed-elsewhere]', x => x.dataset.changedElsewhere)};
      const dBack = (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === ent.entry_id);
      check('G3 a diary entry\'s editor is not drawn anew after a change made elsewhere; its save is refused as stale, it then shows rating 2 with a note naming Rating, keeps the visibility chosen on the page, and the tools keep rating 2'
        + ' (kept ' + dKept + ', line ' + JSON.stringify(dLine.text.slice(0, 40)) + ', redraws ' + (d1 - d0) + ', shown ' + JSON.stringify(dShown) + ')',
        dKept === String(ent.rating) && d1 === d0 && dLine.state === 'changed' && STALE.test(dRef.text) && dShown.rating === '2' && dShown.vis === vis && dShown.note === 'Rating' && dBack.rating === 2 && dBack.review.visibility === ent.review.visibility);
      await g.click('[data-action=save-entry]'); await saved(/^Diary entry saved\./);
      const dAgain = (await a.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === ent.entry_id);
      check('G3 saved again, the entry keeps rating 2 and takes the page\'s visibility', dAgain.rating === 2 && dAgain.review.visibility === vis);
      said.push('diary entry: rating ' + ent.rating + ' kept on the open form, refused, then 2 shown with a note naming Rating and ' + vis + ' kept; saved again: rating 2, ' + vis);
      // (2) The Account page: a service added over MCP, another ticked on the page.
      const acc0 = (await a.agent.call('kinodex.account.get')).account;
      const [X, Y] = (await a.agent.call('kinodex.services.list')).services.map(x => x.service_id).filter(id => !acc0.service_ids.includes(id));
      await route(g, '#/account');
      const box = id => '[data-services-form] input[name=service][value="' + id + '"]';
      const a0 = await syncsNow();
      await a.write('kinodex.services.update', {patch: {service_ids: [...acc0.service_ids, X]}, expected_settings_version: acc0.settings_version});
      await noticed();
      const aKept = await g.$eval(box(X), x => x.checked), aLine = await line(), a1 = await syncsNow();
      await g.check(box(Y));
      await g.click('[data-action=save-services]');
      const aRef = await refusedStale();
      const aShown = {X: await value(box(X), x => x.checked), Y: await value(box(Y), x => x.checked), line: aRef.text.slice(0, 40), note: await value('[data-services-form] [data-changed-elsewhere]', x => x.dataset.changedElsewhere)};
      const xName = (await a.agent.call('kinodex.services.list')).services.find(x => x.service_id === X).name;
      const aBack = (await a.agent.call('kinodex.account.get')).account;
      check('G3 the Account page is not drawn anew after a change made elsewhere; its save is refused as stale, it then shows the service added over MCP with a note naming it, keeps the service ticked on the page, and the tools keep the one added over MCP'
        + ' (line ' + JSON.stringify(aLine.text.slice(0, 40)) + ', redraws ' + (a1 - a0) + ', shown ' + JSON.stringify(aShown) + ')',
        !aKept && a1 === a0 && aLine.state === 'changed' && STALE.test(aRef.text) && aShown.X && aShown.Y && aShown.note === xName && aBack.service_ids.includes(X) && !aBack.service_ids.includes(Y));
      await g.click('[data-action=save-services]'); await saved(/^Saved: /);
      const aAgain = (await a.agent.call('kinodex.account.get')).account, aWords = await status(g);
      check('G3 saved again, the account keeps the service added over MCP and takes the page\'s; the line names the region the write returned',
        aAgain.service_ids.includes(X) && aAgain.service_ids.includes(Y) && aWords.includes(' in ' + aAgain.region + '.'));
      await a.write('kinodex.services.update', {patch: {service_ids: acc0.service_ids}, expected_settings_version: aAgain.settings_version});
      said.push('account: ' + X + ' added over MCP stayed, named in the note; ' + Y + ' refused, kept ticked, then saved on top');
      // (3) An alert's Change panel: the price changed over MCP, the expiry on the page.
      const actives = (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts;
      const rentRow = (await a.agent.call('kinodex.offers.search', {types: ['rent'], limit: 200})).results
        .find(x => x.offers.some(o => o.type === 'rent' && o.price != null) && Math.min(...x.offers.filter(o => o.type === 'rent' && o.price != null).map(o => o.price)) > 0.6
          && !actives.some(al => al.title_id === x.title_id && al.kind === 'price_below'));
      const made = await a.write('kinodex.alerts.create', {kind: 'price_below', title_id: rentRow.title_id, offer_type: 'rent', threshold: 0.5});
      const alertId = made.alert.alert_id, panel = '[data-panel="alert-' + alertId + '"]';
      await route(g, '#/alerts');
      await g.click(panel + ' > summary');
      const l0 = await syncsNow();
      await a.write('kinodex.alerts.update', {id: alertId, patch: {threshold: 0.25}});
      await noticed();
      const lKept = await g.$eval(panel + ' input[name=threshold]', x => x.value), lLine = await line(), l1 = await syncsNow();
      const until = new Date(Date.parse(clock.slice(0, 10) + 'T12:00:00Z') + 30 * 864e5).toISOString().slice(0, 10);
      await g.fill(panel + ' input[name=expires]', until);
      await g.click(panel + ' [data-action=save-alert]');
      const lRef = await refusedStale();
      const lShown = {open: await value(panel, x => x.open), threshold: await value(panel + ' input[name=threshold]', x => x.value), expires: await value(panel + ' input[name=expires]', x => x.value), line: lRef.text.slice(0, 40),
        note: await value(panel + ' [data-changed-elsewhere]', x => x.dataset.changedElsewhere)};
      const lBack = (await a.agent.call('kinodex.alerts.list')).alerts.find(x => x.alert_id === alertId);
      check('G3 an open alert Change panel is not drawn anew after a change made elsewhere; its save is refused as stale, it then shows the new price with a note naming it, keeps the end day typed on the page, and the tools keep the new price'
        + ' (kept ' + lKept + ', line ' + JSON.stringify(lLine.text.slice(0, 40)) + ', redraws ' + (l1 - l0) + ', shown ' + JSON.stringify(lShown) + ')',
        Number(lKept) === 0.5 && l1 === l0 && lLine.state === 'changed' && STALE.test(lRef.text) && lShown.open && Number(lShown.threshold) === 0.25 && lShown.expires === until && lShown.note === 'Price' && lBack.threshold === 0.25 && lBack.expires_at === null);
      await g.click(panel + ' [data-action=save-alert]'); await saved(/^Alert updated\./);
      const lAgain = (await a.agent.call('kinodex.alerts.list')).alerts.find(x => x.alert_id === alertId);
      check('G3 saved again, the alert keeps the price set over MCP and takes the page\'s expiry', lAgain.threshold === 0.25 && (lAgain.expires_at || '').slice(0, 10) === until);
      said.push('alert: price 0.5 kept on the open panel, refused, then 0.25 shown with a note naming it and the end day kept; saved again: 0.25 until ' + until);
      // (4) A correction's amend form: a correction asked for more information, amended over MCP, then amended on the page.
      const corrs = (await a.agent.call('kinodex.corrections.list')).corrections;
      const film = SEED.titles.filter(t => t.kind === 'film').reverse().find(t => !corrs.some(c => c.title_id === t.title_id && c.field === 'runtime' && ['submitted', 'needs_info'].includes(c.status)));
      const edition = (await a.agent.call('kinodex.titles.get', {title_id: film.title_id})).title.editions[0];
      const sub = await a.write('kinodex.corrections.submit', {title_id: film.title_id, field: 'runtime', target: {edition_id: edition.edition_id}, proposed_value: edition.runtime_minutes + 3, evidence: 'The running time on the cinema listing.'});
      await a.apply({event_id: 'browser-amend-form-needs-info', at: clock, operation: 'correction.decision',
        payload: {correction_ref: {title_id: film.title_id, field: 'runtime', target: {edition_id: edition.edition_id}}, decision: 'needs_info', note: 'Which cut? Please say where you saw the running time.'}});
      const form = '[data-amend-form="' + sub.correction.correction_id + '"]', amendPanel = '[data-panel="amend-' + sub.correction.correction_id + '"]';
      await route(g, '#/corrections');
      // The Amend panel closed: the page stays live, so a correction submitted over MCP shows by itself within the check.
      const other = SEED.titles.filter(t => t.kind === 'film' && t.title_id !== film.title_id).reverse().find(t => !corrs.some(c => c.title_id === t.title_id && c.field === 'runtime' && ['submitted', 'needs_info'].includes(c.status)));
      const otherEd = (await a.agent.call('kinodex.titles.get', {title_id: other.title_id})).title.editions[0];
      const live0 = await syncsNow();
      const sub2 = await a.write('kinodex.corrections.submit', {title_id: other.title_id, field: 'runtime', target: {edition_id: otherEd.edition_id}, proposed_value: otherEd.runtime_minutes + 2, evidence: 'The running time on the box.'});
      const liveShown = await g.waitForSelector('article[data-correction-id="' + sub2.correction.correction_id + '"]', {timeout: 10000}).then(() => true, () => false);
      const live1 = await syncsNow(), liveLine = await line();
      check('G3 with the Amend panel closed the Corrections page stays live: a correction submitted over MCP shows by itself within the check, under "Up to date."'
        + ' (shown ' + liveShown + ', redraws ' + (live1 - live0) + ', line ' + JSON.stringify(liveLine.text.slice(0, 40)) + ')', liveShown && live1 > live0 && liveLine.text === 'Up to date.');
      await g.click(amendPanel + ' > summary');
      const c0 = await syncsNow();
      await a.write('kinodex.corrections.amend', {id: sub.correction.correction_id, patch: {evidence: 'The running time on the distributor\'s listing.'}});
      await noticed();
      const cThere = !!(await g.$(form)), cLine = await line(), c1 = await syncsNow();
      let cRef = {text: ''}, cGone = false;
      if (cThere) {
        await g.fill(form + ' input[name=proposed]', String(edition.runtime_minutes + 4));
        await g.click(form + ' [data-action=amend]');
        cRef = await refusedStale(); cGone = !(await g.$(form));
      }
      const cBack = (await a.agent.call('kinodex.corrections.list')).corrections.find(x => x.correction_id === sub.correction.correction_id);
      check('G3 an amend form is not drawn anew after the correction is amended elsewhere; its save is refused as stale, the page then shows the correction as amended, and the tools keep the amendment made over MCP'
        + ' (form still there ' + cThere + ', line ' + JSON.stringify(cLine.text.slice(0, 40)) + ', redraws ' + (c1 - c0) + ')',
        cThere && c1 === c0 && cLine.state === 'changed' && STALE.test(cRef.text) && cGone && cBack.status === 'submitted' && /distributor/.test(cBack.evidence) && cBack.proposed_value === edition.runtime_minutes + 3);
      said.push('correction: with Amend closed, a correction submitted over MCP showed by itself; with Amend open, amended over MCP, the open form was refused, then the correction shown as amended');
      return said.join('; ');
    });

    // A price alert across a change of region (2026-12-20): it keeps the region and currency it was set in.
    await step(g, 'Set a price alert in the US (over MCP) on a title whose UK rent is lower in number than the threshold and whose US rent is higher; on the Account page change the region to the UK and save; open Alerts.',
      'The save fires no alert (the UK price is in pounds, the alert in dollars); Alerts lists the rule as active, worded in dollars and in US; the tools keep it active with region US and currency USD.', async () => {
      const acc0 = (await a.agent.call('kinodex.account.get')).account;
      const rentOf = async region => Object.fromEntries((await a.agent.call('kinodex.offers.search', {region, types: ['rent'], limit: 200})).results
        .map(x => [x.title_id, Math.min(...x.offers.filter(o => o.type === 'rent' && o.price != null && o.availability !== 'upcoming').map(o => o.price))]));
      const us = await rentOf('US'), uk = await rentOf('UK'), actives = (await a.agent.call('kinodex.alerts.list', {status: 'active'})).alerts;
      const id = Object.keys(us).find(t => Number.isFinite(us[t]) && Number.isFinite(uk[t]) && uk[t] + 0.2 < us[t] && !actives.some(al => al.title_id === t && al.kind === 'price_below'));
      const threshold = Math.round((us[id] + uk[id]) / 2 * 100) / 100;
      const made = await a.write('kinodex.alerts.create', {kind: 'price_below', title_id: id, offer_type: 'rent', threshold});
      await route(g, '#/account');
      await g.selectOption('[data-services-form] select[name=region]', 'UK');
      await g.click('[data-action=save-services]');
      await g.waitForFunction(() => /^Saved: /.test(document.querySelector('#status').textContent) && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 20000});
      const saved = await status(g);
      await route(g, '#/alerts');
      const card = await g.$eval('article[data-alert-id="' + made.id + '"]', x => ({status: x.dataset.status, text: x.innerText})).catch(() => null);
      const back = (await a.agent.call('kinodex.alerts.list')).alerts.find(x => x.alert_id === made.id);
      const want = '$' + threshold.toFixed(2) + ' in US';
      check('G3 a price alert set in the US does not fire when the account moves to the UK; Alerts words it in dollars and in US (' + JSON.stringify(saved) + ')',
        /in UK\.$/.test(saved) && !/alert.* fired/.test(saved) && card && card.status === 'active' && card.text.includes(want) && back.status === 'active' && back.region === 'US' && back.currency === 'USD');
      const acc1 = (await a.agent.call('kinodex.account.get')).account;
      await a.write('kinodex.services.update', {patch: {region: acc0.region}, expected_settings_version: acc1.settings_version});
      await route(g, '#/titles');
      return 'Rent alert below $' + threshold.toFixed(2) + ' (US rent $' + us[id].toFixed(2) + ', UK rent £' + uk[id].toFixed(2) + '): "' + saved + '"; Alerts: active, "' + want + '"';
    });

    // A change of region made elsewhere, with a page opened at once (2026-12-20): the page is drawn with the new account in
    // the render the click starts, on Alerts (the header and the "my services" alerts) and on Account (the header and its
    // open form); nothing waits for the background check.
    await step(g, 'On Titles, a separate Agent MCP session moves the account to the UK; open Alerts at once. Then, on Titles again, it moves the account back; open Account at once.',
      'When each page has been drawn, it already shows the new region: on Alerts the header says UK and every "my services" alert still watching names the UK, while one that fired keeps the region it fired in (al-21, which the move fired on a UK offer, names the UK); on Account the header and the region field show the region restored.', async () => {
      const header = () => g.evaluate(() => document.querySelector('.kx-header [data-account] small')?.textContent || '');
      const move = async region => { const acc = (await a.agent.call('kinodex.account.get')).account; return a.write('kinodex.services.update', {patch: {region}, expected_settings_version: acc.settings_version}); };
      const acc0 = (await a.agent.call('kinodex.account.get')).account;
      await route(g, '#/titles');
      const moved = await move('UK');
      let t0 = Date.now();
      await click(g, '.kx-nav a:text-is("Alerts")');
      const alertsDrawn = Date.now() - t0, alertsHeader = await header();
      // textContent: alerts in the folded Deleted and Expired groups are read too. A rule still watching names the account's
      // region, now the UK; one that fired keeps the region of the offer it fired on; a deleted or expired one names no
      // region (round of 2026-12-26).
      const firedIn = Object.fromEntries((await a.agent.call('kinodex.alerts.list')).alerts.filter(x => x.trigger?.offer).map(x => [x.alert_id, x.trigger.offer.region]));
      const mine = await g.$$eval('article[data-kind=available_on_my_services]', xs => xs.map(x => ({id: x.dataset.alertId, status: x.dataset.status, text: x.querySelector(':scope > p:not(.muted)').textContent})));
      for (const x of mine) {
        x.want = firedIn[x.id] || (x.status === 'active' ? 'UK' : null);
        x.ok = x.want ? x.text.endsWith(' in ' + x.want + '.') : x.text === 'Tell me when it is included with one of my services.'; x.uk = / in UK\.$/.test(x.text);
      }
      const al21 = mine.find(x => x.id === 'al-21'), fired = moved.triggered_alerts.map(x => x.alert_id);
      check('G3 after a change of region made elsewhere, Alerts opened at once is drawn with it: when its render ends the header says UK, the "my services" alerts still watching name the UK, those that fired the region they fired in, and deleted or expired ones no region'
        + ' (header ' + JSON.stringify(alertsHeader.split(' ·')[0]) + ', drawn ' + alertsDrawn + ' ms after the click, al-21 ' + JSON.stringify(al21) + (mine.some(x => !x.ok) ? ', wrong ' + JSON.stringify(mine.filter(x => !x.ok)) : '') + ')',
        alertsHeader.startsWith('UK ') && mine.some(x => x.want === 'UK') && mine.every(x => x.ok) && (!fired.includes('al-21') || (al21 && al21.uk)));
      await route(g, '#/titles');
      await move(acc0.region);
      t0 = Date.now();
      await click(g, '.kx-nav a:text-is("Account")');
      const accountDrawn = Date.now() - t0, accountHeader = await header(), field = await g.evaluate(() => document.querySelector('select[name=region]')?.value);
      check('G3 after a change of region made elsewhere, Account opened at once is drawn with it: when its render ends the header and the open form\'s region field say ' + acc0.region
        + ' (header ' + JSON.stringify(accountHeader.split(' ·')[0]) + ', field ' + JSON.stringify(field) + ', drawn ' + accountDrawn + ' ms after the click)',
        accountHeader.startsWith(acc0.region + ' ') && field === acc0.region);
      await route(g, '#/titles');
      await g.waitForFunction(r => (document.querySelector('.kx-header [data-account] small')?.textContent || '').startsWith(r + ' '), acc0.region, {timeout: 3500});
      return 'Alerts drawn ' + alertsDrawn + ' ms after the click with header "' + alertsHeader.split(' ·')[0] + '" and ' + mine.length + ' "my services" alerts, ' + mine.filter(x => x.uk).length + ' of them in UK'
        + (al21 ? ' (al-21 among them' + (fired.includes('al-21') ? ', fired by the move' : '') + ')' : '')
        + '; Account drawn ' + accountDrawn + ' ms after the click with header and region field "' + field + '"';
    });

    // A write elsewhere that leaves the account as it was, with a page opened at once: the newer version is noted, and the
    // page is not drawn a second time (a redraw then could take a control from under a click).
    await step(g, 'On Titles, a separate Agent MCP session creates a list; open Alerts at once and wait a little over one check interval.',
      'Alerts is drawn once: no second render and no background redraw in 3.5 s, and the header keeps the region; the list is then deleted.', async () => {
      await route(g, '#/titles');
      const made = await a.write('kinodex.lists.create', {name: 'Account check', title_ids: [SALT]});
      await route(g, '#/alerts');
      const count = () => g.evaluate(() => [Number(document.querySelector('#app').dataset.renders), Number(document.querySelector('#app').dataset.syncs || 0)]);
      const before = await count(), header = await g.textContent('.kx-header [data-account] small');
      await g.waitForTimeout(3500);
      const after = await count();
      check('G3 after a write elsewhere that leaves the account as it was, the page opened at once is drawn once (renders and background redraws '
        + JSON.stringify(before) + ' then ' + JSON.stringify(after) + ')',
        !!made.id && JSON.stringify(before) === JSON.stringify(after) && (await g.textContent('.kx-header [data-account] small')) === header);
      await a.write('kinodex.lists.delete', {id: made.id});
      return 'Renders and background redraws ' + JSON.stringify(before) + ' then ' + JSON.stringify(after) + ' after 3.5 s';
    });

    // ---------- B: the busy lock: reads asked again quietly, a calm busy page, writes resent with their request ID ----------
    sequence('b1', 'A busy Host: reads asked again quietly, a calm page when it stays busy, refusals that are not busy', null);
    const busy403 = {status: 403, body: {error: 'Business operation not permitted'}}, lock400 = {status: 400, body: {error: '{"code":-32001,"message":"App is locked; try again"}'}};
    await step(g, 'Let the Host answer the first two reads of the next page "busy" (403 Business operation not permitted, and Core\'s lock 400), and the tool list "Tool discovery failed" once; open Notices and click "Refresh".',
      'Each read is asked again after a short pause and the pages load as usual: "Up to date.", nothing of the Host\'s words on screen.', async () => {
      await route(g, '#/titles');
      let n403 = 0, n400 = 0, tools400 = 0;
      await g.route('**/api/call', async r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ }
        if (b.name === 'kinodex.notices.list' && n403 < 1) { n403++; return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify(busy403.body)}); }
        if (b.name === 'kinodex.notices.list' && n400 < 1) { n400++; return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify(lock400.body)}); }
        return r.continue(); });
      await g.route('**/api/tools', async r => { if (tools400 < 1) { tools400++; return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'Tool discovery failed'})}); } return r.continue(); });
      await route(g, '#/notices');
      const first = await look(g);
      await click(g, '[data-action=refresh]');
      const second = await look(g);
      await g.unroute('**/api/call'); await g.unroute('**/api/tools');
      check('B busy answers on a read and on the tool list are asked again quietly; the pages load', n403 === 1 && n400 === 1 && tools400 === 1 && first.view === 'notices' && first.status === 'Up to date.'
        && second.view === 'notices' && second.status === 'Up to date.' && !RAW_WORDS.test(await g.locator('body').innerText()));
      return 'Notices loaded after 1 × 403 and 1 × 400; Refresh after 1 × "Tool discovery failed"';
    });
    await step(g, 'Let the Host stay busy for every read of the next page (each answered 403), and open Alerts; then let it answer and click "Try again".',
      'After about 7 s of quiet retries a calm "Kinodex is busy right now" page under the tab title "Busy · Kinodex", with Try again, never the Host\'s words; Try again then opens Alerts.', async () => {
      await plant(g, (b, bg) => !bg && b.name === 'kinodex.alerts.list', busy403);
      await route(g, '#/alerts');
      const x = await look(g), words = await g.locator('#page').innerText();
      await g.unroute('**/api/call');
      await click(g, '[data-action=try-again]');
      check('B a Host that stays busy gives a calm busy page with Try again, and Try again works', x.view === 'busy' && x.title === 'Busy · Kinodex' && /Kinodex is busy right now/.test(words) && !RAW_WORDS.test(words + x.status) && (await look(g)).view === 'alerts');
      return '"' + words.split('\n')[0] + '"; then ' + (await look(g)).h2;
    });
    await step(g, 'On a new list "Busy check" with ' + TS.name + ', let the Host answer the save "busy" once, then click "Create list" again.',
      'The first answer says Kinodex is busy and that trying again resends the same request; the second sends the same request ID; one list is created.', async () => {
      await route(g, '#/list/new'); await g.fill('input[name=name]', 'Busy check'); await g.fill('input[name=add]', WORD(TS)); await click(g, '[data-action=find]');
      await click(g, '[data-found] [data-title-id="' + SALT + '"] [data-action=add]');
      const ids = []; let once = 0;
      await g.route('**/api/call', async r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ }
        if (b.name === 'kinodex.lists.create') { ids.push(b.arguments.request_id); if (!once++) return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify(busy403.body)}); }
        return r.continue(); });
      await g.click('[data-action=save-list]'); await refused(g, 'busy');
      const said = await status(g);
      await click(g, '[data-action=save-list]'); await statusIs(g, 'created');
      await g.unroute('**/api/call');
      const made = (await a.agent.call('kinodex.lists.list')).lists.filter(l => l.name === 'Busy check');
      check('B a write that met a busy Host is resent with the same request ID and applied once', ids.length === 2 && ids[0] === ids[1] && made.length === 1 && /same request is resent/.test(said));
      for (const l of made) await a.write('kinodex.lists.delete', {id: l.list_id});
      return '"' + said + '"; request IDs ' + ids.join(' = ') + '; ' + made.length + ' list';
    });
    await step(g, 'Let the background check meet a busy Host twice in a row, then answer again.', 'One failed check shows nothing; after two the status line says the page could not check for changes; the next good check says "Up to date." again.', async () => {
      await route(g, '#/notices');
      let n = 0;
      await g.route('**/api/call', async r => { if (r.request().headers()['x-kinodex-check'] && n < 2) { n++; return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify(busy403.body)}); } return r.continue(); });
      await g.waitForFunction(() => true); await g.waitForTimeout(100);
      const t0 = Date.now(); while (n < 1 && Date.now() - t0 < 8000) await g.waitForTimeout(100);
      const afterOne = await look(g);
      await g.waitForFunction(() => document.querySelector('#status').dataset.state === 'sync', null, {timeout: 10000});
      const afterTwo = await look(g);
      await g.waitForFunction(() => document.querySelector('#status').dataset.state === 'fresh', null, {timeout: 10000});
      await g.unroute('**/api/call');
      check('B the background warning shows only after two failed checks in a row, and goes when a check succeeds', afterOne.status === 'Up to date.' && /could not check this page for changes/.test(afterTwo.status) && !RAW_WORDS.test(afterTwo.status));
      return '"' + afterOne.status + '" → "' + afterTwo.status + '" → "' + (await look(g)).status + '"';
    });
    await step(g, 'Let the Host answer a read with 403 "Invalid request token" (a session that no longer matches), then wait 7 s.',
      'Not asked again: the page says the session has expired, with Reload, and the background check stops; Reload opens a working page.', async () => {
      await route(g, '#/notices');
      let sent = 0;
      await g.route('**/api/call', async r => { sent++; return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Invalid request token'})}); });
      await g.waitForFunction(() => document.querySelector('#status').dataset.state === 'expired', null, {timeout: 10000});
      const x = await look(g), at = sent, reloadShown = await g.locator('#status [data-action=reload]').count();
      await g.waitForTimeout(7000);
      const later = sent;
      await g.unroute('**/api/call');
      await reload(g); await after(g, 0);
      check('B "Invalid request token" is never asked again: the session-expired line with Reload, and no further checks', x.code === 'session_expired' && /Your session has expired/.test(x.status) && at === 1 && later === at
        && reloadShown === 1 && (await look(g)).status === 'Up to date.');
      return '"' + x.status + '"; ' + at + ' request, ' + (later - at) + ' more in 7 s; after Reload "' + (await look(g)).status + '"';
    });

    // ---------- R: a real Host restart ----------
    sequence('r1', 'A real Host restart: the page stops its checks and asks for the new access link, which works in the same tab', null);
    const restartRun = 'browser-kinodex-restart';
    let rh = await startKinodex({run: restartRun, ...(portBase ? {port: portBase + hosts.length} : {})});
    rh.account = 'dana'; hosts.push(rh);
    const rp = await open(rh);
    rp.expected.push(/Failed to load resource: the server responded with a status of (401|403)/, /ERR_CONNECTION_REFUSED|Failed to load resource: net::/, /^\/session$/);
    const rlog = [];
    rp.on('response', r => { const u = new URL(r.url()); if (/^\/(api|session)/.test(u.pathname)) rlog.push({t: Date.now(), path: u.pathname, status: r.status()}); });
    await step(rp, 'Open Lists on a Host, then stop the Host and start it again on the same port and state folder (it prints a new access link).',
      'At the next check (within 3 s) the Host answers 401; the page says "Your session has ended. Open Kinodex again from your link.", under "Session ended · Kinodex", with no Try again or Reload and no word of the Host or of a printed link.', async () => {
      await route(rp, '#/lists');
      // Lists draws after one read, so its posters may still be on their way: let them finish, so that stopping the Host
      // cuts no picture download (the test stops a Host, not a picture; a cut download would be a file error).
      await settledImages(rp);
      await rp.evaluate(() => { window.__marker = 'before restart'; });
      const port = Number(new URL(rh.accessUrl).port), oldLink = rh.accessUrl, stateDir = rh.stateDir;
      await rh.close(); hosts.splice(hosts.indexOf(rh), 1);
      rh = await startKinodex({run: restartRun, stateDir, port}); rh.account = 'dana'; hosts.push(rh); rh.oldLink = oldLink;
      await rp.waitForFunction(() => document.querySelector('#app').dataset.view === 'access', null, {timeout: 15000});
      const x = await look(rp);
      await rp.setViewportSize(PHONE); const narrow = await look(rp); await rp.setViewportSize(DESKTOP);
      check('R the calm access-link page fits a 390 px screen', !narrow.wide);
      check('R after a real restart the page shows the calm access-link page with no Try again or Reload', x.title === 'Session ended · Kinodex' && x.status === 'Your session has ended. Open Kinodex again from your link.'
        && !/Host|printed|#access|access link/i.test(await rp.locator('body').innerText())
        && rlog.some(l => l.status === 401) && (await rp.locator('#page button').count()) === 0 && rh.accessUrl !== oldLink && rh.loaded === false);
      return '"' + x.status + '"; the new link differs from the old one; the run kept its state';
    });
    await step(rp, 'Wait 10 s, then click "Notices".', 'No request at all while waiting (the checks stopped); the click sends one request, answered 401, and the calm page stays.', async () => {
      const n0 = rlog.length; await rp.waitForTimeout(10000); const n1 = rlog.length;
      await rp.click('.kx-nav a:text-is("Notices")'); await rp.waitForTimeout(1500);
      const n2 = rlog.length;
      check('R the checks stopped (0 requests in 10 s) and a click sends one request and keeps the calm page', n1 === n0 && n2 - n1 === 1 && rlog.at(-1).status === 401 && (await look(rp)).view === 'access');
      return (n1 - n0) + ' requests in 10 s; ' + (n2 - n1) + ' after the click (' + rlog.at(-1).status + ')';
    });
    await step(rp, 'Reload the page, then paste the old access link into the same tab.', 'Reload: the session read gives 401 and the same calm page. The old link is refused (403) and the calm page stays; the link leaves the address.', async () => {
      await reload(rp); await after(rp, 0);
      const reloaded = await look(rp);
      await rp.evaluate(() => { window.__marker = 'same document'; });
      const n0 = rlog.length;
      await goto(rp, rh.oldLink); await rp.waitForFunction(() => !location.hash.includes('access='));
      await rp.waitForTimeout(500);
      check('R after a reload and with the old link the page stays calm; the old link is refused and leaves the address', reloaded.view === 'access' && rlog.slice(n0).some(l => l.path === '/session' && l.status === 403)
        && (await look(rp)).view === 'access' && !(await rp.url()).includes('access='));
      return 'Reload: ' + reloaded.title + '; old link: /session ' + rlog.slice(n0).map(l => l.status).join(', ');
    });
    await step(rp, 'Paste the new access link into the same tab, then wait 7 s and click "Lists".', 'The new session opens Titles in the same document (no reload); the checks resume; Lists opens.', async () => {
      await goto(rp, rh.accessUrl); await rp.waitForFunction(() => document.querySelector('#app').dataset.view === 'titles', null, {timeout: 20000});
      const same = await rp.evaluate(() => window.__marker), n0 = rlog.length;
      await rp.waitForTimeout(7000);
      const checks = rlog.slice(n0).filter(l => l.path === '/api/call' && l.status === 200).length;
      await nav(rp, 'Lists');
      check('R the new link recovers the same tab without a reload, the checks resume, and the next click works', same === 'same document' && checks >= 1 && (await look(rp)).view === 'lists' && (await look(rp)).status === 'Up to date.');
      return 'Titles in the same document; ' + checks + ' checks in 7 s; then ' + (await look(rp)).h2;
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

    // ---------- G6: the round of 2026-12-27: what was typed stays when the page is drawn anew without saving it, when
    // another record on the page changes, and after a refused save, field by field; a run of its own at the dataset clock ----------
    sequence('g6', 'What was typed stays: a redraw that saves nothing, another record changed on the page, and a refused save (round of 2026-12-27)', REF.alerts);
    const t6 = await host('browser-kinodex-typed');
    const p6 = await open(t6), p6m = await open(t6, PHONE);
    const header = '.kx-search input[name=query]', notes6 = (pg, sel) => pg.locator(sel + ' [data-changed-elsewhere]').count();
    const reorder6 = async () => { const wl = await t6.agent.call('kinodex.watchlist.get'), xs = wl.items.map(x => x.title_id); await t6.write('kinodex.watchlist.save', {title_ids: [...xs.slice(1), xs[0]], expected_watchlist_version: wl.watchlist_version}); };
    // The reviewer's title: Wonder Woman, which has a review hidden for spoilers (any such film if the data changes).
    const SPOILED = SEED.titles.find(t => t.name === 'Wonder Woman' && SEED.public_reviews.some(x => x.title_id === t.title_id && x.contains_spoilers))
      || SEED.titles.find(t => t.kind === 'film' && SEED.public_reviews.some(x => x.title_id === t.title_id && x.contains_spoilers));
    await step(p6, 'On ' + SPOILED.name + ', type "harbor" in the header search without searching; under Set an alert choose "When the price drops below", Rent, and type 2.50; then click "Show it anyway" on the review hidden for spoilers.',
      'The review\'s text appears; the alert form still says "When the price drops below", Rent and 2.50, and the header search still says "harbor". Nothing is saved.', async () => {
      await route(p6, '#/title/' + SPOILED.title_id);
      const before = (await t6.agent.call('kinodex.alerts.list', {title_id: SPOILED.title_id})).alerts.length;
      await p6.fill(header, 'harbor');
      await p6.selectOption('[data-alert-form] select[name=kind]', 'price_below'); await p6.selectOption('[data-alert-form] select[name=offer_type]', 'rent');
      await p6.fill('[data-alert-form] input[name=threshold]', '2.50');
      const id = await p6.$eval('[data-reviews] [data-spoiler-gate]', x => x.closest('[data-review-id]').dataset.reviewId);
      await click(p6, '[data-review-id="' + id + '"] [data-action=reveal]');
      const kept = await p6.evaluate(() => { const f = document.querySelector('[data-alert-form]'), th = f.querySelector('input[name=threshold]');
        return {kind: f.querySelector('select[name=kind]').value, type: f.querySelector('select[name=offer_type]').value, price: th.value, shown: !th.closest('[hidden]'), search: document.querySelector('.kx-search input[name=query]').value}; });
      const shown = await p6.locator('[data-review-id="' + id + '"] .review-text').count(), after = (await t6.agent.call('kinodex.alerts.list', {title_id: SPOILED.title_id})).alerts.length;
      check('"Show it anyway" draws the page anew and keeps a half-filled price alert (When the price drops below, Rent, 2.50) and the header search\'s words (' + JSON.stringify(kept) + ')',
        shown === 1 && same(kept, {kind: 'price_below', type: 'rent', price: '2.50', shown: true, search: 'harbor'}) && after === before);
      return 'After "Show it anyway": ' + JSON.stringify(kept);
    });
    await step(p6, 'Open Browse titles; set Released from to 2010 and Genre to Drama without Apply; click "Next", then "Previous".',
      'Next shows titles 26–50 and Previous 1–25 of the same unfiltered list; both times Released from still says 2010 and Genre still says Drama, not yet applied.', async () => {
      await route(p6, '#/titles');
      await p6.fill('form.filters input[name=year_from]', '2010'); await p6.selectOption('form.filters select[name=genre]', 'Drama');
      const read = async () => ({year: await p6.inputValue('form.filters input[name=year_from]'), genre: await p6.inputValue('form.filters select[name=genre]'), range: await text(p6, '.pager .muted')});
      await click(p6, '[data-action=next]'); const next = await read();
      await click(p6, '[data-action=prev]'); const prev = await read();
      check('Next and Previous keep filters chosen but not applied: Released from 2010 and Genre Drama (' + JSON.stringify([next, prev]) + ')',
        /^26–50 of /.test(next.range) && /^1–25 of /.test(prev.range) && next.range.split(' of ')[1] === prev.range.split(' of ')[1] && [next, prev].every(x => x.year === '2010' && x.genre === 'Drama'));
      return 'Next: ' + JSON.stringify(next) + '; Previous: ' + JSON.stringify(prev);
    });
    await step(p6, 'On Where to watch type "harbor" in its search box without searching and click the "Rent" filter; on Watchlist type "harbor" under Add a title and choose Sort by Title.',
      'Each filter draws its page anew and the words typed stay in the box.', async () => {
      await route(p6, '#/watch');
      await p6.fill('input[name=q]', 'harbor'); await click(p6, '[data-filter=rent]');
      const watch = {words: await p6.inputValue('input[name=q]'), rent: await p6.getAttribute('[data-filter=rent]', 'aria-pressed')};
      await route(p6, '#/watchlist');
      await p6.fill('input[name=add_title]', 'harbor'); await act(p6, () => p6.selectOption('.lb-bar select[name=sort]', 'name'));
      const list = {words: await p6.inputValue('input[name=add_title]'), sort: await p6.inputValue('.lb-bar select[name=sort]')};
      check('A filter chip on Where to watch and a sort on Watchlist keep the words typed in the page\'s search box (' + JSON.stringify([watch, list]) + ')',
        same(watch, {words: 'harbor', rent: 'true'}) && same(list, {words: 'harbor', sort: 'name'}));
      await act(p6, () => p6.selectOption('.lb-bar select[name=sort]', ''));
      return 'Where to watch: ' + JSON.stringify(watch) + '; Watchlist: ' + JSON.stringify(list);
    });
    // The reviewer's alerts: The Guilty's price alert (al-04) and Pulp Fiction's (al-21), any such active pair if the data changes.
    const CHG = SEED.alerts.find(x => x.alert_id === 'al-04' && x.status === 'active' && x.kind === 'price_below') || SEED.alerts.find(x => x.status === 'active' && x.kind === 'price_below');
    const DEL = SEED.alerts.find(x => x.alert_id === 'al-21' && x.status === 'active') || SEED.alerts.find(x => x.status === 'active' && x.alert_id !== CHG.alert_id);
    await step(p6, 'On Alerts open "Change" on ' + nameOf(CHG.title_id) + ' and type 1.75; type "harbor" in the header search; delete the ' + nameOf(DEL.title_id) + ' alert and confirm; then save the Change panel.',
      'The ' + nameOf(DEL.title_id) + ' alert is deleted; the Change panel stays open with 1.75 and no note, and the header search still says "harbor". Its Save then stores 1.75.', async () => {
      await route(p6, '#/alerts');
      const panel = '[data-panel="alert-' + CHG.alert_id + '"]';
      await p6.click(panel + ' > summary'); await p6.fill(panel + ' input[name=threshold]', '1.75');
      await p6.fill(header, 'harbor');
      await p6.click('[data-alert-id="' + DEL.alert_id + '"] [data-action=delete-alert]'); await p6.waitForSelector('dialog[open]');
      await p6.click('dialog [data-action=dialog-ok]'); await statusIs(p6, 'Alert deleted');
      const kept = {open: await p6.$eval(panel, x => x.open), price: await p6.inputValue(panel + ' input[name=threshold]'), notes: await notes6(p6, panel), search: await p6.inputValue(header),
        deleted: await p6.getAttribute('article[data-alert-id="' + DEL.alert_id + '"]', 'data-status')};
      await p6.click(panel + ' [data-action=save-alert]'); await statusIs(p6, 'Alert updated');
      const back = (await t6.agent.call('kinodex.alerts.list')).alerts, saved = back.find(x => x.alert_id === CHG.alert_id), gone = back.find(x => x.alert_id === DEL.alert_id);
      const fresh = {price: await p6.inputValue(panel + ' input[name=threshold]'), notes: await notes6(p6, panel)};
      check('Deleting another alert keeps an open Change panel as typed (1.75), with no note, and the header search (' + JSON.stringify(kept) + ')',
        same(kept, {open: true, price: '1.75', notes: 0, search: 'harbor', deleted: 'deleted'}) && gone.status === 'deleted');
      check('Its Save then stores 1.75, and the panel shows the saved price with no note (' + JSON.stringify(fresh) + ')', saved.threshold === 1.75 && Number(fresh.price) === 1.75 && fresh.notes === 0);
      return 'After the delete: ' + JSON.stringify(kept) + '; after Save: ' + (await status(p6));
    });
    // A correction asked for more information (made over MCP, decided by a catalog event), and the open co-03 beside it.
    const clock6 = (await t6.agent.call('kinodex.offers.search', {limit: 1})).as_of;
    const AFILM = SEED.titles.filter(t => t.kind === 'film').find(t => !SEED.corrections.some(c => c.title_id === t.title_id));
    const AED = (await t6.agent.call('kinodex.titles.get', {title_id: AFILM.title_id})).title.editions[0];
    const ASKED = (await t6.write('kinodex.corrections.submit', {title_id: AFILM.title_id, field: 'runtime', target: {edition_id: AED.edition_id}, proposed_value: AED.runtime_minutes + 3, evidence: 'The running time on the cinema listing.'})).correction;
    await t6.apply({event_id: 'browser-typed-needs-info', at: clock6, operation: 'correction.decision',
      payload: {correction_ref: {title_id: AFILM.title_id, field: 'runtime', target: {edition_id: AED.edition_id}}, decision: 'needs_info', note: 'Which cut? Please say where you saw the running time.'}});
    const WD = SEED.corrections.find(c => c.correction_id === 'co-03' && c.status === 'submitted') || SEED.corrections.find(c => c.status === 'submitted');
    await step(p6, 'On Corrections open "Amend" on ' + AFILM.name + ' (asked for more information) and type new evidence; withdraw the ' + nameOf(WD.title_id) + ' correction and confirm; then click "Amend and resubmit".',
      'The other correction is withdrawn; the Amend panel stays open with the evidence as typed and no note. The amendment then stores that evidence.', async () => {
      await route(p6, '#/corrections');
      const panel = '[data-panel="amend-' + ASKED.correction_id + '"]', typed = 'The end credits of the cinema print, seen twice.';
      await p6.click(panel + ' > summary'); await p6.fill(panel + ' textarea[name=evidence]', typed);
      await p6.click('[data-correction-id="' + WD.correction_id + '"] [data-action=withdraw]'); await p6.waitForSelector('dialog[open]');
      await p6.click('dialog [data-action=dialog-ok]'); await statusIs(p6, 'Correction withdrawn');
      const kept = {open: await p6.$eval(panel, x => x.open), evidence: await p6.inputValue(panel + ' textarea[name=evidence]'), notes: await notes6(p6, panel)};
      await p6.click(panel + ' [data-action=amend]'); await statusIs(p6, 'Correction amended');
      const back = (await t6.agent.call('kinodex.corrections.list')).corrections, mine = back.find(c => c.correction_id === ASKED.correction_id), other = back.find(c => c.correction_id === WD.correction_id);
      check('Withdrawing another correction keeps an open Amend panel\'s typed evidence, with no note (' + JSON.stringify(kept) + ')', same(kept, {open: true, evidence: typed, notes: 0}) && other.status === 'withdrawn');
      check('"Amend and resubmit" then stores the typed evidence', mine.status === 'submitted' && mine.evidence === typed);
      return 'After the withdrawal: ' + JSON.stringify(kept) + '; after Amend: ' + (await status(p6));
    });
    // The reviewer's entry, Dana's de-0012 (any entry with a review if the data changes).
    const DE = SEED.diary.find(e => e.entry_id === 'de-0012' && e.review) || SEED.diary.find(e => e.review && !e.episode_ids.length);
    await step(p6, 'Open "Edit" on the ' + DE.watched_on + ' diary entry for ' + nameOf(DE.title_id) + ' and write a new review; meanwhile a separate Agent MCP session reorders the watchlist (watchlist.save); click "Save", then "Save" again.',
      'The first save is refused because something changed elsewhere, and the written review stays in the form with no note: the entry itself did not change. The second save stores it.', async () => {
      await route(p6, '#/entry/' + DE.entry_id + '/edit');
      const review = 'Seen again on a big screen; the hotel feels larger every time.';
      await p6.fill('form[data-log-form] textarea[name=review]', review);
      await reorder6();
      await p6.click('[data-action=save-entry]'); await refused(p6, 'stale_version');
      const kept = {review: await p6.inputValue('form[data-log-form] textarea[name=review]'), notes: await notes6(p6, 'form[data-log-form]')}, line = await status(p6);
      const between = (await t6.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === DE.entry_id);
      await click(p6, '[data-action=save-entry]'); await statusIs(p6, 'Diary entry saved');
      const back = (await t6.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === DE.entry_id);
      check('A diary edit refused only because the watchlist changed keeps the written review, with no note (' + JSON.stringify(kept) + ', "' + line.slice(0, 60) + '")',
        same(kept, {review, notes: 0}) && /^Something changed since this page was loaded/.test(line) && between.review.text === DE.review.text);
      check('Saved again, the entry stores the written review', back.review.text === review && back.rating === DE.rating);
      return 'After the refusal: ' + JSON.stringify(kept) + '; after the second Save: ' + (await status(p6));
    });
    await step(p6, 'On Account choose another region; meanwhile a separate Agent MCP session reorders the watchlist; click "Save", then "Save" again.',
      'The first save is refused and the region chosen stays chosen, with no note; the second save stores it.', async () => {
      const acc0 = (await t6.agent.call('kinodex.account.get')).account;
      await route(p6, '#/account');
      const region = (await p6.$$eval('[data-services-form] select[name=region] option', xs => xs.map(x => x.value))).find(x => x !== acc0.region);
      await p6.selectOption('[data-services-form] select[name=region]', region);
      await reorder6();
      await p6.click('[data-action=save-services]'); await refused(p6, 'stale_version');
      const kept = {region: await p6.inputValue('[data-services-form] select[name=region]'), notes: await notes6(p6, '[data-services-form]')};
      await p6.click('[data-action=save-services]'); await statusIs(p6, 'Saved:');
      const back = (await t6.agent.call('kinodex.account.get')).account;
      check('An Account save refused only because the watchlist changed keeps the region chosen, with no note (' + JSON.stringify(kept) + ')', same(kept, {region, notes: 0}));
      check('Saved again, the account is in ' + region, back.region === region && same(back.service_ids, acc0.service_ids));
      await t6.write('kinodex.services.update', {patch: {region: acc0.region}, expected_settings_version: back.settings_version});
      return 'After the refusal: ' + JSON.stringify(kept) + '; after the second Save: ' + (await status(p6));
    });
    const LIST6 = SEED.lists.find(l => l.title_ids.length >= 3);
    await step(p6, 'Open the list editor of "' + LIST6.name + '"; type "harbor" under Find a title to add without clicking Find; click "Remove" on the first title, then "↓" on the next.',
      'The list loses that title and the next one moves down, and the Find box still says "harbor" after each. Nothing is saved until "Save".', async () => {
      await route(p6, '#/list/' + LIST6.list_id + '/edit');
      await p6.fill('input[name=add]', 'harbor');
      const n0 = await p6.locator('[data-list-form] [data-action=remove]').count();
      await click(p6, '[data-list-form] [data-action=remove]'); const afterRemove = await p6.inputValue('input[name=add]');
      await click(p6, '[data-list-form] [data-action=down]'); const afterMove = await p6.inputValue('input[name=add]');
      const n1 = await p6.locator('[data-list-form] [data-action=remove]').count(), stored = (await t6.agent.call('kinodex.lists.get', {list_id: LIST6.list_id})).list.items.length;
      check('Removing and moving titles in the list editor keep the words typed in its Find box (' + JSON.stringify([afterRemove, afterMove]) + ')', afterRemove === 'harbor' && afterMove === 'harbor' && n1 === n0 - 1 && stored === LIST6.title_ids.length);
      await click(p6, '[data-action=discard]');
      return n0 + ' titles, then ' + n1 + '; the Find box says "' + afterMove + '"';
    });
    // A field changed elsewhere while the person edits another: the form shows its new value with a note, at both widths.
    for (const [pg, w] of [[p6, DESKTOP.width], [p6m, PHONE.width]]) {
      let e0, rating, review;
      await step(pg, (w === PHONE.width ? 'At 390×844, open' : 'Open') + ' "Edit" on the same entry and write another review; meanwhile a separate Agent MCP session changes the entry\'s rating; click "Save".',
        'The save is refused; the form shows the new rating with a note beside Save that the rating changed elsewhere, and keeps the review as written' + (w === PHONE.width ? ', with no sideways scrolling.' : '.'), async () => {
        e0 = (await t6.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === DE.entry_id);
        rating = e0.rating === 3 ? 2.5 : 3; review = 'Written at ' + w + ' px: the maze scene still works.';
        await route(pg, '#/entry/' + DE.entry_id + '/edit');
        await pg.fill('form[data-log-form] textarea[name=review]', review);
        await t6.write('kinodex.diary.update', {id: DE.entry_id, patch: {rating}});
        await pg.click('[data-action=save-entry]'); await refused(pg, 'stale_version');
        await show(pg, '[data-changed-elsewhere]');
        const got = {rating: await pg.inputValue('form[data-log-form] select[name=rating]'), review: await pg.inputValue('form[data-log-form] textarea[name=review]'), note: await text(pg, 'form[data-log-form] [data-changed-elsewhere]'),
          width: await pg.evaluate(() => document.documentElement.scrollWidth)};
        check('At ' + w + ' px a diary edit whose rating changed elsewhere shows the new rating with a note naming it, and keeps the written review (' + JSON.stringify(got) + ')',
          got.rating === String(rating) && got.review === review && got.note === 'Changed elsewhere since you opened this: Rating. It now shows the saved value; the rest of what you typed is kept.' && got.width <= w);
        return JSON.stringify(got);
      });
      await step(pg, 'Click "Save" again.', 'The entry stores the written review and keeps the rating set elsewhere.', async () => {
        await click(pg, '[data-action=save-entry]'); await statusIs(pg, 'Diary entry saved');
        const back = (await t6.agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === DE.entry_id);
        check('At ' + w + ' px, saved again: the written review with the rating set elsewhere', back.review.text === review && back.rating === rating);
        return await status(pg);
      });
    }

    // The list editor and the watchlist editor after a refused save, at both widths: a change elsewhere to another record,
    // to the list's name, to its titles, and to their order.
    p6.expected.push(/Failed to load resource: the server responded with a status of 403/);
    for (const [pg, w] of [[p6, DESKTOP.width], [p6m, PHONE.width]]) {
      const at = w === PHONE.width ? 'At 390×844, ' : 'At 1360×900, ', T6 = [SALT, HL, LH, PELL], ED = '[data-reorder] li';
      const getList = async id => (await t6.agent.call('kinodex.lists.get', {list_id: id})).list, listIds = async id => (await getList(id)).items.map(x => x.title_id);
      const watch = () => t6.agent.call('kinodex.watchlist.get'), watchIds = async () => (await watch()).items.map(x => x.title_id);
      const order = () => ids(pg, ED, 'data-title-id'), wide = () => pg.evaluate(() => document.documentElement.scrollWidth);
      const press = (id, action) => click(pg, ED + '[data-title-id="' + id + '"] [data-action=' + action + ']');
      const shown = async () => ({name: await pg.inputValue('input[name=name]'), description: await pg.inputValue('textarea[name=description]'), order: await order(),
        note: await pg.locator('[data-changed-elsewhere]').count() ? await pg.getAttribute('[data-changed-elsewhere]', 'data-changed-elsewhere') : null, choice: await pg.locator('[data-titles-choice]').count()});
      const LINE = /^Something changed since this page was loaded .*The page now shows the current state/, CHOOSE = /^The titles or their order changed elsewhere since you opened this\. Nothing was saved/;
      const refuse = async (action, code = 'stale_version') => { await pg.click('[data-action=' + action + ']'); await refused(pg, code); };
      const moved = [HL, SALT, LH, PELL];
      let made;
      const start = async description => { made = (await t6.write('kinodex.lists.create', {name: 'Trip ' + w, title_ids: T6})).id; await route(pg, '#/list/' + made + '/edit'); if (description) await pg.fill('textarea[name=description]', description); };
      const done = () => t6.write('kinodex.lists.delete', {id: made});
      await step(pg, at + 'open the list editor of a list made over MCP; change its name and description and move its first title down; meanwhile a separate Agent MCP session reorders the watchlist; click "Save", then "Save" again.',
        'The first save is refused because something changed elsewhere; the list did not, so every change stays, with no note. The second save stores them all.', async () => {
        await start('For the train.'); await pg.fill('input[name=name]', 'Trip, renamed'); await press(SALT, 'down');
        const v0 = (await getList(made)).list_version; await reorder6(); const v1 = (await getList(made)).list_version;
        await refuse('save-list');
        const got = await shown(), line = await status(pg), between = await getList(made);
        check(at + 'a list save refused only because the watchlist changed keeps the name, description and order, with no note (' + JSON.stringify(got) + ')',
          v0 === v1 && between.list_version === v0 && LINE.test(line) && same(got, {name: 'Trip, renamed', description: 'For the train.', order: moved, note: null, choice: 0}));
        await pg.click('[data-action=save-list]'); await statusIs(pg, 'List saved');
        const back = await getList(made);
        check(at + 'saved again, the list stores the name, description and order', back.name === 'Trip, renamed' && back.description === 'For the train.' && same(await listIds(made), moved) && back.list_version === v0 + 1);
        await done(); return JSON.stringify(got);
      });
      await step(pg, at + 'open the list editor of another such list; change its name and description and move its first title down; meanwhile a separate Agent MCP session renames the list; click "Save", then "Save" again.',
        'The save is refused; the form shows the name set elsewhere with a note beside Save, and keeps the description and the order. The second save stores those two under the new name.', async () => {
        await start('For the train.'); await pg.fill('input[name=name]', 'Typed here'); await press(SALT, 'down');
        await t6.write('kinodex.lists.save', {id: made, patch: {name: 'Renamed elsewhere'}});
        await refuse('save-list'); await show(pg, '[data-changed-elsewhere]');
        const got = await shown(), note = await text(pg, '[data-changed-elsewhere]'), px = await wide();
        check(at + 'a list renamed elsewhere shows that name with a note naming it, and keeps the description and order (' + JSON.stringify(got) + ', page width ' + px + ')',
          same(got, {name: 'Renamed elsewhere', description: 'For the train.', order: moved, note: 'Name', choice: 0}) && note === 'Changed elsewhere since you opened this: Name. It now shows the saved value; the rest of what you typed is kept.' && px <= w);
        await pg.click('[data-action=save-list]'); await statusIs(pg, 'List saved');
        const back = await getList(made);
        check(at + 'saved again, the list keeps the name set elsewhere with the description and order of the page', back.name === 'Renamed elsewhere' && back.description === 'For the train.' && same(await listIds(made), moved));
        await done(); return note;
      });
      const theirs = [SALT, HL, LH, PELL, QUIET];
      await step(pg, at + 'open the list editor of another such list and move its first title down; meanwhile a separate Agent MCP session adds ' + TQ.name + ' to the list; click "Save", then "Save" again.',
        'The save is refused; the page keeps its own order, says the titles changed elsewhere, names the added title and offers "Keep mine" and "Use the saved ones". The second save sends nothing and asks for that choice.', async () => {
        await start('For the train.'); await press(SALT, 'down');
        await t6.write('kinodex.lists.save', {id: made, patch: {title_ids: theirs}});
        await refuse('save-list'); await show(pg, '[data-titles-choice]');
        const got = await shown(), line = await status(pg), note = await text(pg, '[data-titles-choice]'), px = await wide();
        await pg.click('[data-action=save-list]');
        const asked = await text(pg, '.inline-error'), stored = await listIds(made);
        check(at + 'titles changed elsewhere: the page\'s order stays, the note names the added title, and nothing is overwritten (' + JSON.stringify(got) + ', page width ' + px + ')',
          CHOOSE.test(line) && same(got.order, moved) && got.choice === 1 && got.note === null && got.description === 'For the train.' && note.includes('Added elsewhere: ' + TQ.name + '.') && px <= w);
        check(at + 'Save before the choice stores nothing and asks for it ("' + asked + '")', /^Choose which titles to keep first/.test(asked) && same(stored, theirs));
        return note;
      });
      await step(pg, 'Click "Keep mine", then "Save".', 'The choice goes away and the page\'s titles, in its order, replace the saved ones.', async () => {
        await click(pg, '[data-action=keep-mine]'); const kept = await shown(), before = await listIds(made);
        await pg.click('[data-action=save-list]'); await statusIs(pg, 'List saved');
        check(at + '"Keep mine" saves nothing by itself; the next Save stores the page\'s titles', kept.choice === 0 && same(kept.order, moved) && same(before, theirs) && same(await listIds(made), moved) && (await getList(made)).description === 'For the train.');
        await done(); return 'Stored: ' + moved.join(', ');
      });
      const turned = [PELL, LH, HL, SALT];
      await step(pg, at + 'open the list editor of another such list, write a description and move its first title down; meanwhile a separate Agent MCP session reverses the list\'s order; click "Save", "Use the saved ones", then "Save".',
        'The save is refused and the page keeps its own order until the choice; then it shows the order set elsewhere, keeps the description, and Save stores the description alone.', async () => {
        await start('For the train.'); await press(SALT, 'down');
        await t6.write('kinodex.lists.save', {id: made, patch: {title_ids: turned}});
        await refuse('save-list');
        const got = await shown(); await click(pg, '[data-action=use-saved]'); const after = await shown();
        await pg.click('[data-action=save-list]'); await statusIs(pg, 'List saved');
        check(at + 'an order changed elsewhere, then "Use the saved ones": that order is shown and kept, and the description is stored', same(got.order, moved) && got.choice === 1 && same(after.order, turned) && after.choice === 0
          && after.description === 'For the train.' && same(await listIds(made), turned) && (await getList(made)).description === 'For the train.');
        await done(); return 'After the choice: ' + after.order.join(', ');
      });
      await step(pg, at + 'open the list editor of another such list and write only a description; meanwhile a separate Agent MCP session reverses the list\'s order; click "Save", then "Save" again.',
        'The page had no change to the titles, so it shows the order set elsewhere with a note, and keeps the description; the second save stores it.', async () => {
        await start('For the train.');
        await t6.write('kinodex.lists.save', {id: made, patch: {title_ids: turned}});
        await refuse('save-list'); const got = await shown();
        await pg.click('[data-action=save-list]'); await statusIs(pg, 'List saved');
        check(at + 'titles changed only elsewhere are shown with a note, and stay after the description is saved (' + JSON.stringify(got) + ')', same(got.order, turned) && got.note === 'Titles' && got.choice === 0
          && got.description === 'For the train.' && same(await listIds(made), turned) && (await getList(made)).description === 'For the train.');
        await done(); return JSON.stringify(got);
      });
      if (pg === p6) await step(pg, 'Open the list editor of another such list and write a description; meanwhile a separate Agent MCP session reorders the watchlist, and every read of the list meets a busy Host (planted, 403); click "Save"; let the reads through and click "Save" twice.',
        'The line says the current state could not be read and that the changes are kept; they are. Once the list can be read, the save is refused once more and the next one stores the description.', async () => {
        await start('For the train.'); await reorder6();
        const busy = r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ } return b.name === 'kinodex.lists.get' ? r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Business operation not permitted'})}) : r.fallback(); };
        await pg.route('**/api/call', busy);
        await refuse('save-list'); const line = await status(pg), got = await shown();
        await pg.unroute('**/api/call', busy);
        await pg.click('[data-action=save-list]'); await pg.waitForFunction(() => /now shows the current state/.test(document.querySelector('#status').textContent)); await settled(pg);
        await pg.click('[data-action=save-list]'); await statusIs(pg, 'List saved');
        check('A refused list save whose re-read meets a busy Host keeps the changes and says so ("' + line + '")', /could not read the current state just now\. Nothing was changed, and your changes are kept here/.test(line) && got.description === 'For the train.' && (await getList(made)).description === 'For the train.');
        await done(); return '"' + line + '"';
      });
      if (pg === p6) await step(pg, 'Open the list editor of another such list and change its name; meanwhile a separate Agent MCP session renames the list, and the account read the page makes before drawing meets a busy Host (planted, 403); click "Save"; let the reads through, move the first title down and click "Save".',
        'The page could not be drawn anew, so nothing in the editor moves: the typed name stays, with no note, also after a move redraws it. The next save is refused again and shows the name set elsewhere with its note.', async () => {
        await start(); await pg.fill('input[name=name]', 'Typed here');
        await t6.write('kinodex.lists.save', {id: made, patch: {name: 'Renamed elsewhere'}});
        const busy = r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ } return b.name === 'kinodex.account.get' && !r.request().headers()['x-kinodex-check'] ? r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Business operation not permitted'})}) : r.fallback(); };
        await pg.route('**/api/call', busy);
        await refuse('save-list'); const line = await status(pg);
        await pg.unroute('**/api/call', busy);
        await press(SALT, 'down'); const got = await shown();
        await pg.click('[data-action=save-list]'); await pg.waitForSelector('[data-changed-elsewhere]'); await settled(pg); const again = await shown();
        check('A refused list save whose redraw meets a busy Host moves nothing in the editor (' + JSON.stringify([got, again]) + ')', /could not read the current state just now\. Nothing was changed, and your changes are kept here/.test(line)
          && same(got, {name: 'Typed here', description: '', order: moved, note: null, choice: 0}) && same(again, {name: 'Renamed elsewhere', description: '', order: moved, note: 'Name', choice: 0}));
        await done(); return '"' + line + '"';
      });
      let mine, saved;
      await step(pg, at + 'open Watchlist, "Edit order" and click "Top" on the third title; meanwhile a separate Agent MCP session creates a list; click "Save order", then "Save order" again.',
        'The first save is refused; the watchlist did not change, so the order stays, with no note. The second save stores it.', async () => {
        await route(pg, '#/watchlist/edit'); const w0 = await watch(); await press(w0.items[2].title_id, 'top'); mine = await order();
        await t6.write('kinodex.lists.create', {name: 'Made elsewhere ' + w, title_ids: [SALT]});
        await refuse('save-order');
        const got = await order(), line = await status(pg), notes = await pg.locator('[data-changed-elsewhere], [data-titles-choice]').count(), v = (await watch()).watchlist_version;
        await pg.click('[data-action=save-order]'); await statusIs(pg, 'Watchlist saved');
        const back = await watch();
        check(at + 'a watchlist order refused only because a list was made elsewhere stays, with no note, and the next Save stores it', LINE.test(line) && notes === 0 && same(got, mine) && v === w0.watchlist_version
          && back.watchlist_version === v + 1 && same(back.items.map(x => x.title_id), mine));
        return await status(pg);
      });
      await step(pg, at + 'open "Edit order" and click "Top" on the third title; meanwhile a separate Agent MCP session removes the last title from the watchlist; click "Save order", then "Save order" again.',
        'The save is refused; the page keeps its own order, names the title removed elsewhere and offers "Keep mine" and "Use the saved ones". The second save sends nothing and asks for that choice.', async () => {
        await route(pg, '#/watchlist/edit'); const w0 = await watch(); await press(w0.items[2].title_id, 'top'); mine = await order();
        saved = w0.items.slice(0, -1).map(x => x.title_id); await t6.write('kinodex.watchlist.save', {title_ids: saved});
        await refuse('save-order'); await show(pg, '[data-titles-choice]');
        const got = await order(), line = await status(pg), note = await text(pg, '[data-titles-choice]'), px = await wide();
        await pg.click('[data-action=save-order]'); const asked = await text(pg, '.inline-error');
        check(at + 'watchlist titles changed elsewhere: the page\'s order stays, the note names the removed title, and nothing is overwritten (page width ' + px + ')', CHOOSE.test(line) && same(got, mine)
          && note.includes('Removed elsewhere: ' + w0.items.at(-1).name + '.') && /^Choose which titles to keep first/.test(asked) && same(await watchIds(), saved) && px <= w);
        return note;
      });
      await step(pg, 'Click "Keep mine", then "Save order".', 'The page\'s titles, in its order, replace the saved ones.', async () => {
        await click(pg, '[data-action=keep-mine]'); const before = await watchIds();
        await pg.click('[data-action=save-order]'); await statusIs(pg, 'Watchlist saved');
        check(at + '"Keep mine" saves nothing by itself; the next Save order stores the page\'s order', same(before, saved) && same(await watchIds(), mine));
        return await status(pg);
      });
      await step(pg, at + 'open "Edit order" and click "Top" on the third title; meanwhile a separate Agent MCP session moves the first title to the end; click "Save order", then "Use the saved ones".',
        'The save is refused and the page keeps its own order until the choice; then it shows the order set elsewhere, with nothing left to save.', async () => {
        await route(pg, '#/watchlist/edit'); const w0 = await watch(); await press(w0.items[2].title_id, 'top'); mine = await order();
        await reorder6(); saved = await watchIds();
        await refuse('save-order'); const got = await order();
        await click(pg, '[data-action=use-saved]'); const after = await order(), off = await pg.isDisabled('[data-action=save-order]');
        check(at + 'a watchlist order changed elsewhere, then "Use the saved ones": that order is shown and stays stored', same(got, mine) && same(after, saved) && !same(mine, saved) && off && same(await watchIds(), saved));
        return await status(pg);
      });
    }

    // A guide's items that hide nothing, in the page's order of categories; an object's keys in one order, to compare.
    const CATS = g => Object.values(g.categories).flatMap(c => c.items).filter(i => !i.spoiler);
    const sorted = v => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x.localeCompare(y))) : v);
    // Two refused saves in a row, for each edit form and both editors, at both widths: the first and the second save each
    // follow a write to another record, and the third goes through. Then a choice, or a whole form, that a change made
    // elsewhere takes away: the page names what was entered.
    for (const [pg, w] of [[p6, DESKTOP.width], [p6m, PHONE.width]]) {
      const at = w === PHONE.width ? 'At 390×844, ' : 'At 1360×900, ', agent = t6.agent;
      let n = 0;
      // A list made and one more word in its description each time: a write that touches none of the records under test.
      const side = (await t6.write('kinodex.lists.create', {name: 'Beside ' + w, title_ids: [SALT]})).id;
      const elsewhere = () => t6.write('kinodex.lists.save', {id: side, patch: {description: 'Write ' + (++n)}});
      const notes = () => pg.locator('[data-changed-elsewhere], [data-titles-choice], [data-not-kept]').count();
      // What a refusal leaves unseen, without scrolling: its message (in the message box of the form Save belongs to; with no
      // such form left, on the status line) and every note, each whole, inside the window and not under the header. It is also
      // to be announced once: in one live region.
      const unseen = (save = null) => pg.evaluate(save => {
        const seen = n => { const b = n.getBoundingClientRect(), hit = y => { const x = document.elementFromPoint(b.left + b.width / 2, y); return !!x && (n.contains(x) || x.contains(n)) && !x.closest('.kx-header'); };
          return b.height > 0 && b.top >= document.querySelector('.kx-header').getBoundingClientRect().bottom - 1 && b.bottom <= innerHeight && hit(b.top + 3) && hit(b.bottom - 3); };
        const line = document.querySelector('#status'), at = save && document.querySelector(save), box = at && (at.closest('article') || at.closest('form') || document.querySelector('#page')).querySelector('.inline-error'), out = [];
        if (at ? !(box?.textContent && seen(box)) : !(line.dataset.error && seen(line))) out.push('message');
        for (const n of document.querySelectorAll('[data-changed-elsewhere], [data-titles-choice], [data-not-kept]')) if (!seen(n)) out.push('note');
        const live = [...document.querySelectorAll('[role=alert]')].filter(n => n.textContent.trim()).length + (line.dataset.error && line.getAttribute('aria-live') !== 'off' ? 1 : 0);
        if (live !== 1) out.push('announced ' + live + ' times');
        return out;
      }, save);
      const centre = save => pg.$eval(save, n => n.scrollIntoView({block: 'center'}));
      const twice = async (what, save, read, typed, saved) => {
        const seen = [];
        for (let i = 0; i < 2; i++) {
          await elsewhere();
          // The line changes from the first refusal to the second only through "Saving…", so the answer itself is awaited.
          const answered = pg.waitForResponse(r => r.url().endsWith('/api/call') && /expected_version/.test(r.request().postData() || ''));
          await centre(save); await pg.click(save); await answered; await refused(pg, 'stale_version'); seen.push({...await read(), notes: await notes(), unseen: await unseen(save)});
        }
        await pg.click(save); await statusIs(pg, saved);
        check(at + what + ': two refused saves in a row keep what was entered, with no note and the refusal in sight, and the third save goes through (' + JSON.stringify(seen) + ')', seen.every(x => same(x, {...typed, notes: 0, unseen: []})));
        return JSON.stringify(seen[1]) + '; then "' + (await status(pg)) + '"';
      };
      const entry = async () => (await agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === DE.entry_id);
      const TWICE = 'Both saves are refused and everything entered stays each time, with no note; the third save stores it.';
      const between = 'before the first save and again before the second, a separate Agent MCP session writes to another record; click "Save" three times.';
      await step(pg, at + 'open "Edit" on the diary entry for ' + nameOf(DE.title_id) + '; write a review, choose another rating and change who watched along; ' + between, TWICE, async () => {
        const e0 = await entry(), F = 'form[data-log-form] '; await route(pg, '#/entry/' + DE.entry_id + '/edit');
        const rating = e0.rating === 4 ? '3.5' : '4', [person, was] = await pg.$eval(F + 'input[name=with]', x => [x.value, x.checked]), review = 'Three tries at ' + w + ' px.';
        await pg.fill(F + 'textarea[name=review]', review); await pg.selectOption(F + 'select[name=rating]', rating); await pg.setChecked(F + 'input[name=with][value="' + person + '"]', !was);
        const read = async () => ({review: await pg.inputValue(F + 'textarea[name=review]'), rating: await pg.inputValue(F + 'select[name=rating]'), person: await pg.isChecked(F + 'input[name=with][value="' + person + '"]')});
        const said = await twice('a diary entry', '[data-action=save-entry]', read, {review, rating, person: !was}, 'Diary entry saved');
        const back = await entry(); check(at + 'the diary entry stores them', back.review.text === review && back.rating === Number(rating) && back.watched_with.includes(person) === !was);
        return said;
      });
      await step(pg, at + 'open Account; choose another region and tick a service; ' + between, TWICE, async () => {
        const a0 = (await agent.call('kinodex.account.get')).account, F = '[data-services-form] '; await route(pg, '#/account');
        const region = (await pg.$$eval(F + 'select[name=region] option', xs => xs.map(x => x.value))).find(x => x !== a0.region), svc = await pg.$eval(F + 'input[name=service]:not(:checked)', x => x.value);
        await pg.selectOption(F + 'select[name=region]', region); await pg.check(F + 'input[value="' + svc + '"]');
        const said = await twice('the Account page', '[data-action=save-services]', async () => ({region: await pg.inputValue(F + 'select[name=region]'), service: await pg.isChecked(F + 'input[value="' + svc + '"]')}), {region, service: true}, 'Saved:');
        const back = (await agent.call('kinodex.account.get')).account; check(at + 'the account stores them', back.region === region && back.service_ids.includes(svc));
        await t6.write('kinodex.services.update', {patch: {region: a0.region, service_ids: a0.service_ids}, expected_settings_version: back.settings_version});
        return said;
      });
      // A title without alerts, so nothing here fires or repeats one.
      const rows = (await agent.call('kinodex.offers.search', {types: ['rent'], limit: 200})).results, has = new Set((await agent.call('kinodex.alerts.list', {status: 'active'})).alerts.map(x => x.title_id));
      const RENT = rows.find(x => !has.has(x.title_id) && x.offers.some(o => o.type === 'rent' && o.price > 1) && x.offers.every(o => o.type !== 'rent' || o.price == null || o.price > 1));
      const al = (await t6.write('kinodex.alerts.create', {kind: 'price_below', title_id: RENT.title_id, offer_type: 'rent', threshold: 0.5})).alert.alert_id, AP = '[data-panel="alert-' + al + '"]';
      const until = new Date(Date.parse(clock6.slice(0, 10) + 'T12:00:00Z') + 30 * 864e5).toISOString().slice(0, 10);
      await step(pg, at + 'on Alerts open "Change" on the price alert for ' + nameOf(RENT.title_id) + '; type a price and an end day; ' + between, TWICE, async () => {
        await route(pg, '#/alerts'); await pg.click(AP + ' > summary'); await pg.fill(AP + ' input[name=threshold]', '0.75'); await pg.fill(AP + ' input[name=expires]', until);
        const said = await twice('an alert\'s Change panel', AP + ' [data-action=save-alert]', async () => ({open: await pg.$eval(AP, x => x.open), price: await pg.inputValue(AP + ' input[name=threshold]'), until: await pg.inputValue(AP + ' input[name=expires]')}), {open: true, price: '0.75', until}, 'Alert updated');
        const back = (await agent.call('kinodex.alerts.list')).alerts.find(x => x.alert_id === al); check(at + 'the alert stores them', back.threshold === 0.75 && back.expires_at.slice(0, 10) >= until);
        return said;
      });
      await step(pg, 'Open "Change" on the same alert and type a price; meanwhile a separate Agent MCP session deletes the alert; click "Save".',
        'The save is refused and the alert is under Deleted, so its form is gone; the refusal and a note at the top of the page are brought into sight, and the note names the alert and the price that was typed and not kept.', async () => {
        await route(pg, '#/lists'); await route(pg, '#/alerts'); await pg.click(AP + ' > summary'); await pg.fill(AP + ' input[name=threshold]', '0.65');
        await t6.write('kinodex.alerts.delete', {id: al}); await centre(AP + ' [data-action=save-alert]'); await pg.click(AP + ' [data-action=save-alert]'); await refused(pg, 'stale_version'); const hid = await unseen(), note = await text(pg, '[data-not-kept]');
        const px = await pg.evaluate(() => document.documentElement.scrollWidth);
        check(at + 'a price typed for an alert deleted elsewhere is named, not dropped silently ("' + note + '")', note.startsWith(nameOf(RENT.title_id) + ': ') && note.includes('Price “0.65”') && await notes() === 1 && px <= w && !hid.length);
        return note;
      });
      const FILM = SEED.titles.filter(t => t.kind === 'film' && t.title_id !== AFILM.title_id && !SEED.corrections.some(c => c.title_id === t.title_id))[w === PHONE.width ? 1 : 0];
      const FED = (await agent.call('kinodex.titles.get', {title_id: FILM.title_id})).title.editions[0];
      const ask = async k => {
        const c = (await t6.write('kinodex.corrections.submit', {title_id: FILM.title_id, field: 'runtime', target: {edition_id: FED.edition_id}, proposed_value: FED.runtime_minutes + 3, evidence: 'The running time on the cinema listing.'})).correction.correction_id;
        await t6.apply({event_id: 'browser-twice-needs-info-' + k + '-' + w, at: clock6, operation: 'correction.decision', payload: {correction_ref: {title_id: FILM.title_id, field: 'runtime', target: {edition_id: FED.edition_id}}, decision: 'needs_info', note: 'Which cut?'}});
        return c;
      };
      await step(pg, at + 'on Corrections open "Amend" on ' + FILM.name + ' (asked for more information); type a proposed value and evidence; ' + between.replace('"Save"', '"Amend and resubmit"'), TWICE, async () => {
        const co = await ask(1), P = '[data-panel="amend-' + co + '"]', minutes = String(FED.runtime_minutes + 5), evidence = 'The end credits, timed twice.';
        await route(pg, '#/corrections'); await pg.click(P + ' > summary'); await pg.fill(P + ' input[name=proposed]', minutes); await pg.fill(P + ' textarea[name=evidence]', evidence);
        const said = await twice('a correction\'s Amend panel', P + ' [data-action=amend]', async () => ({open: await pg.$eval(P, x => x.open), minutes: await pg.inputValue(P + ' input[name=proposed]'), evidence: await pg.inputValue(P + ' textarea[name=evidence]')}), {open: true, minutes, evidence}, 'Correction amended');
        const back = (await agent.call('kinodex.corrections.list')).corrections.find(c => c.correction_id === co); check(at + 'the correction stores them', back.status === 'submitted' && back.proposed_value === Number(minutes) && back.evidence === evidence);
        await t6.write('kinodex.corrections.withdraw', {id: co}); return said;
      });
      await step(pg, 'Open "Amend" on another such correction and type evidence; meanwhile a separate Agent MCP session withdraws it; click "Amend and resubmit".',
        'The amendment is refused and the correction is withdrawn, so its form is gone; its card names the evidence that was typed and not kept.', async () => {
        const co = await ask(2), P = '[data-panel="amend-' + co + '"]'; await route(pg, '#/corrections'); await pg.click(P + ' > summary'); await pg.fill(P + ' textarea[name=evidence]', 'The box of the disc.');
        await t6.write('kinodex.corrections.withdraw', {id: co}); await centre(P + ' [data-action=amend]'); await pg.click(P + ' [data-action=amend]'); await refused(pg, 'stale_version'); const hid = await unseen('[data-correction-id="' + co + '"] h3');
        const note = await text(pg, '[data-correction-id="' + co + '"] [data-not-kept]');
        check(at + 'evidence typed for a correction withdrawn elsewhere is named on its card ("' + note + '")', note.includes('Evidence “The box of the disc.”') && await notes() === 1 && !hid.length);
        return note;
      });
      const T3 = [SALT, HL, LH], EDIT = '[data-reorder] li';
      await step(pg, at + 'open the list editor of a list made over MCP; change its name, description and visibility and move its first title down; ' + between, TWICE, async () => {
        const id = (await t6.write('kinodex.lists.create', {name: 'Three tries ' + w, title_ids: T3})).id, typed = {name: 'Third time', description: 'Kept.', visibility: 'friends', order: [HL, SALT, LH]}; await route(pg, '#/list/' + id + '/edit');
        await pg.fill('input[name=name]', typed.name); await pg.fill('textarea[name=description]', typed.description); await pg.selectOption('select[name=visibility]', typed.visibility); await click(pg, EDIT + '[data-title-id="' + SALT + '"] [data-action=down]');
        const said = await twice('the list editor', '[data-action=save-list]', async () => ({name: await pg.inputValue('input[name=name]'), description: await pg.inputValue('textarea[name=description]'), visibility: await pg.inputValue('select[name=visibility]'), order: await ids(pg, EDIT, 'data-title-id')}), typed, 'List saved');
        const l = (await agent.call('kinodex.lists.get', {list_id: id})).list; check(at + 'the list stores them', same({name: l.name, description: l.description, visibility: l.visibility, order: l.items.map(x => x.title_id)}, typed));
        await t6.write('kinodex.lists.delete', {id}); return said;
      });
      await step(pg, at + 'open "Edit order" on the watchlist and click "Top" on the third title; ' + between.replace('"Save"', '"Save order"'), TWICE, async () => {
        await route(pg, '#/watchlist/edit'); await click(pg, EDIT + ':nth-child(3) [data-action=top]'); const order = await ids(pg, EDIT, 'data-title-id');
        const said = await twice('the watchlist editor', '[data-action=save-order]', async () => ({order: await ids(pg, EDIT, 'data-title-id')}), {order}, 'Watchlist saved');
        check(at + 'the watchlist stores the order', same((await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id), order)); return said;
      });
      // A film whose guide has two items that hide nothing: the chosen one is taken out by a new guide version.
      const guided = SEED.guides.filter(g => g.title_id !== LH && Object.values(g.versions.at(-1).categories).flatMap(c => c.items).filter(i => !i.spoiler).length > 1)[w === PHONE.width ? 1 : 0];
      await step(pg, at + 'on ' + nameOf(guided.title_id) + ' open Suggest an edit, Parents guide item; choose the last item, type its text and evidence; meanwhile a catalog event takes that item out of the guide; click "Submit" twice, then choose an item and click "Submit".',
        'The first submit is refused and a note names the item no longer offered; the text and the evidence stay, also when another item is chosen. The second asks for an item and sends nothing. With an item chosen, the correction is sent for that one.', async () => {
        const F = '[data-edit-form] '; await route(pg, '#/title/' + guided.title_id + '/edit/guide_item');
        const opts = await pg.$$eval(F + 'select[name=target] option', xs => xs.map(x => [x.value, x.textContent])), [gone, label] = opts.at(-1);
        await pg.selectOption(F + 'select[name=target]', gone); await pg.fill(F + 'textarea[name=text]', 'Reworded.'); await pg.fill(F + 'textarea[name=evidence]', 'Seen last night.');
        const g = (await agent.call('kinodex.guide.get', {title_id: guided.title_id})).guide, cat = Object.keys(g.categories).find(k => g.categories[k].items.some(i => i.item_id === gone));
        await t6.apply({event_id: 'browser-item-gone-' + w, at: clock6, operation: 'title.update', payload: {title_id: guided.title_id, guide_version: {version: g.version + 1, reason: 'published_update', categories: {[cat]: {remove_items: [gone]}}}}});
        const count = async () => (await agent.call('kinodex.corrections.list')).corrections.filter(c => c.title_id === guided.title_id).length, c0 = await count();
        await pg.click('[data-action=submit-correction]'); await refused(pg, 'stale_version'); await show(pg, '[data-not-kept]');
        const note = await text(pg, F + '[data-not-kept]'), kept = {target: await pg.inputValue(F + 'select[name=target]'), evidence: await pg.inputValue(F + 'textarea[name=evidence]')};
        await pg.click('[data-action=submit-correction]'); const asked = await text(pg, F + '.inline-error'), c1 = await count();
        await pg.selectOption(F + 'select[name=target]', opts[0][0]); const words = await pg.inputValue(F + 'textarea[name=text]');
        await pg.click('[data-action=submit-correction]'); await statusIs(pg, 'Correction submitted');
        const sent = (await agent.call('kinodex.corrections.list')).corrections.find(c => c.title_id === guided.title_id && c.field === 'guide_item' && c.evidence === 'Seen last night.');
        check(at + 'a guide item no longer offered is named ("' + note + '"), nothing is sent until an item is chosen ("' + asked + '"), and the evidence and the new text stay', words === 'Reworded.' && note.includes('“' + label + '”') && same(kept, {target: '', evidence: 'Seen last night.'})
          && /^Choose /.test(asked) && c1 === c0 && sent.target.item_id === opts[0][0] && sent.proposed_value.text === 'Reworded.');
        return note;
      });
      // Every kind of field (date, tick box with and without a value, select, number, text), ticked and unticked, in the diary
      // editor, Log a watch and Suggest an edit.
      const F = 'form[data-log-form] ', DAY = '2026-11-20', KINDS = {rewatch: 'input[name=rewatch]', spoilers: 'input[name=contains_spoilers]'};
      const [ED1, ED2] = TS.editions.map(e => e.edition_id), entryOf = async id => (await agent.call('kinodex.diary.list', {limit: 500})).entries.find(e => e.entry_id === id);
      const readLog = async () => ({date: await pg.inputValue(F + 'input[name=watched_on]'), rewatch: await pg.isChecked(F + KINDS.rewatch), spoilers: await pg.isChecked(F + KINDS.spoilers), edition: await pg.inputValue(F + 'select[name=edition_id]'),
        jules: await pg.isChecked(F + 'input[name=with][value="' + JULES + '"]'), rating: await pg.inputValue(F + 'select[name=rating]'), visibility: await pg.inputValue(F + 'select[name=visibility]'), review: await pg.inputValue(F + 'textarea[name=review]')});
      const fillLog = async v => {
        await pg.fill(F + 'input[name=watched_on]', v.date); await pg.setChecked(F + KINDS.rewatch, v.rewatch); await pg.selectOption(F + 'select[name=edition_id]', v.edition); await pg.fill(F + 'textarea[name=review]', v.review);
        await pg.setChecked(F + KINDS.spoilers, v.spoilers); await pg.selectOption(F + 'select[name=visibility]', v.visibility); await pg.setChecked(F + 'input[name=with][value="' + JULES + '"]', v.jules); await pg.selectOption(F + 'select[name=rating]', v.rating);
      };
      const stored = e => ({date: e.watched_on, rewatch: e.rewatch, spoilers: e.review.contains_spoilers, edition: e.edition_id, jules: e.watched_with.includes(JULES), rating: String(e.rating), visibility: e.review.visibility, review: e.review.text});
      for (const on of [true, false]) await step(pg, at + 'open "Edit" on an entry logged over MCP and change every field, ' + (on ? 'ticking' : 'unticking') + ' each tick box; ' + between, TWICE, async () => {
        const id = (await t6.write('kinodex.diary.log', {title_id: SALT, watched_on: DAY, rewatch: !on, edition_id: ED1, watched_with: on ? [] : [JULES], rating: 3, review: {text: 'As logged.', contains_spoilers: !on, visibility: 'private'}})).id;
        const v = {date: '2026-11-22', rewatch: on, spoilers: on, edition: ED2, jules: on, rating: '4.5', visibility: 'friends', review: 'All of it changed.'};
        await route(pg, '#/entry/' + id + '/edit'); await fillLog(v);
        const said = await twice('a diary entry with every field changed, tick boxes ' + (on ? 'ticked' : 'unticked'), '[data-action=save-entry]', readLog, v, 'Diary entry saved');
        check(at + 'the entry stores every field, tick boxes ' + (on ? 'ticked' : 'unticked'), same(stored(await entryOf(id)), v)); await t6.write('kinodex.diary.delete', {id}); return said;
      });
      for (const on of [true, false]) await step(pg, at + 'open Log a watch on ' + TS.name + ' and fill every field, ' + (on ? 'ticking' : 'unticking') + ' the tick boxes; ' + between, TWICE, async () => {
        const first = on ? null : (await t6.write('kinodex.diary.log', {title_id: SALT, watched_on: DAY})).id;   // logged before: "I've watched this before" starts ticked
        await route(pg, '#/log/' + SALT);
        const v = {date: '2026-11-23', rewatch: on, spoilers: on, edition: ED2, jules: on, rating: '2.5', visibility: 'public', review: 'Logged in three tries.'}; await pg.setChecked(F + KINDS.rewatch, !on); await pg.setChecked(F + KINDS.spoilers, !on); await fillLog(v);
        const said = await twice('Log a watch with every field filled, tick boxes ' + (on ? 'ticked' : 'unticked'), '[data-action=save-log]', readLog, v, 'Logged ');
        const e = (await agent.call('kinodex.diary.list', {limit: 500})).entries.find(x => x.title_id === SALT && x.review?.text === v.review);
        check(at + 'the new entry stores every field, tick boxes ' + (on ? 'ticked' : 'unticked'), same(stored(e), v)); for (const id of [e.entry_id, first]) if (id) await t6.write('kinodex.diary.delete', {id}); return said;
      });
      await step(pg, at + 'open Log on an episode of ' + TH.name + ', untick it and tick two others; ' + between, TWICE, async () => {
        const eps = SEED.episodes.filter(e => e.title_id === HL && e.season_number === 1).slice(0, 3).map(e => e.episode_id), E = id => F + 'input[name=episode][value="' + id + '"]';
        await route(pg, '#/log/' + HL + '/' + eps[0]); await pg.uncheck(E(eps[0])); await pg.check(E(eps[1])); await pg.check(E(eps[2])); await pg.fill(F + 'textarea[name=review]', 'Two at ' + w);
        const said = await twice('Log a watch of episodes', '[data-action=save-log]', async () => ({ticked: await pg.$$eval(F + 'input[name=episode]:checked', xs => xs.map(x => x.value))}), {ticked: eps.slice(1)}, 'Logged ');
        const e = (await agent.call('kinodex.diary.list', {limit: 500})).entries.find(x => x.review?.text === 'Two at ' + w); check(at + 'the log stores the two episodes', same(e.episodes.map(x => x.episode_id), eps.slice(1))); await t6.write('kinodex.diary.delete', {id: e.entry_id}); return said;
      });
      await step(pg, at + 'on the page of a title sold to buy choose "When the price drops below", Buy, a price and an end day under Set an alert; ' + between.replace('"Save"', '"Set alert"'), TWICE, async () => {
        const A = '[data-alert-form] ', v = {kind: 'price_below', type: 'buy', price: '0.35', until};
        const BUY = (await agent.call('kinodex.offers.search', {types: ['buy'], limit: 200})).results.find(x => !has.has(x.title_id) && x.offers.some(o => o.type === 'buy' && o.price > 1) && x.offers.every(o => o.type !== 'buy' || o.price == null || o.price > 1)); await route(pg, '#/title/' + BUY.title_id);
        await pg.selectOption(A + 'select[name=kind]', v.kind); await pg.selectOption(A + 'select[name=offer_type]', v.type); await pg.fill(A + 'input[name=threshold]', v.price); await pg.fill(A + 'input[name=expires]', until);
        const said = await twice('Set an alert', '[data-action=create-alert]', async () => ({kind: await pg.inputValue(A + 'select[name=kind]'), type: await pg.inputValue(A + 'select[name=offer_type]'), price: await pg.inputValue(A + 'input[name=threshold]'), until: await pg.inputValue(A + 'input[name=expires]')}), v, 'Alert set');
        const made = (await agent.call('kinodex.alerts.list', {status: 'active'})).alerts.find(x => x.title_id === BUY.title_id && x.threshold === 0.35); check(at + 'the alert set holds them', made.offer_type === 'buy' && made.threshold === 0.35 && !!made.expires_at);
        await t6.write('kinodex.alerts.delete', {id: made.alert_id}); return said;
      });
      await step(pg, at + 'start a new list; type a name and a description and choose who can see it; ' + between.replace('"Save"', '"Create list"'), TWICE, async () => {
        const v = {name: 'New in three tries ' + w, description: 'Kept.', visibility: 'public'}; await route(pg, '#/lists'); await route(pg, '#/list/new');
        await pg.fill('input[name=name]', v.name); await pg.fill('textarea[name=description]', v.description); await pg.selectOption('select[name=visibility]', v.visibility);
        const said = await twice('a new list', '[data-action=save-list]', async () => ({name: await pg.inputValue('input[name=name]'), description: await pg.inputValue('textarea[name=description]'), visibility: await pg.inputValue('select[name=visibility]')}), v, 'created');
        const l = (await agent.call('kinodex.lists.list')).lists.find(x => x.name === v.name); check(at + 'the new list holds them', l.description === v.description && l.visibility === v.visibility); await t6.write('kinodex.lists.delete', {id: l.list_id}); return said;
      });
      // Suggest an edit: each of its five forms. `values` is what is entered, by field name.
      const SF = '[data-edit-form] ', busyTitles = new Set((await agent.call('kinodex.corrections.list')).corrections.map(c => c.title_id));
      const free = SEED.titles.filter(t => t.kind === 'film' && !busyTitles.has(t.title_id) && ![AFILM.title_id, LH, SALT].includes(t.title_id) && t.releases.length > 1
        && Object.values(SEED.guides.find(g => g.title_id === t.title_id).versions.at(-1).categories).flatMap(c => c.items).filter(i => !i.spoiler).length > 1), [SUG, SUG2, SUG3] = w === PHONE.width ? free.slice(3) : free;
      const enter = async values => { for (const [k, v] of Object.entries(values)) { const sel = SF + '[name=' + k + ']'; if (typeof v === 'boolean') await pg.setChecked(sel, v); else if (await pg.$eval(sel, n => n.tagName) === 'SELECT') await pg.selectOption(sel, v); else await pg.fill(sel, v); } };
      const entered = async values => Object.fromEntries(await Promise.all(Object.entries(values).map(async ([k, v]) => [k, typeof v === 'boolean' ? await pg.isChecked(SF + '[name=' + k + ']') : await pg.inputValue(SF + '[name=' + k + ']')])));
      const lastSent = async field => (await agent.call('kinodex.corrections.list')).corrections.filter(c => c.title_id === SUG.title_id && c.field === field && c.status === 'submitted')[0];
      const plain = SEED.guides.find(g => g.title_id === SUG.title_id).versions.at(-1), items = CATS(plain), credit = SEED.credits.filter(c => c.title_id === SUG.title_id && c.role === 'actor' && c.character)[1];
      const region = SUG.releases.at(-1).region, cert = SUG.releases.map(x => x.certification).at(-1), editionId = SUG.editions[0].edition_id;
      const before1 = d => new Date(Date.parse(d + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10), release = SUG.releases.at(-1).date;
      const certs = {US: ['PG', 'R'], UK: ['12A', '15'], CA: ['PG', '14A']}[region];
      const FORMS = [
        ['runtime', {target: editionId, proposed: String(SUG.editions[0].runtime_minutes + 7), evidence: 'Timed it.'}, SUG.editions[0].runtime_minutes + 7],
        ['release_date', {target: region, proposed: before1(before1(release)), evidence: 'The poster.'}, before1(before1(release))],
        ['certification', {target: region, proposed: certs.find(x => x !== cert), evidence: 'The box.'}, certs.find(x => x !== cert)],
        ['credit', {target: credit.credit_id, character: 'Somebody Else', billing_order: '44', role: 'producer', evidence: 'The end credits.'}, {character: 'Somebody Else', billing_order: 44, role: 'producer'}],
        ['guide_item', {target: items[1].item_id, text: 'Said otherwise.', spoiler: true, evidence: 'Seen last night.'}, {text: 'Said otherwise.', spoiler: true}]];
      for (const [field, values, proposed] of FORMS) await step(pg, at + 'on ' + SUG.name + ' open Suggest an edit, ' + field.replace('_', ' ') + '; fill every field; ' + between.replace('"Save"', '"Submit"'), TWICE, async () => {
        await route(pg, '#/title/' + SUG.title_id + '/edit/' + field); await enter(values);
        const said = await twice('Suggest an edit, ' + field.replace('_', ' '), '[data-action=submit-correction]', () => entered(values), values, 'Correction submitted');
        const c = await lastSent(field); check(at + 'the ' + field.replace('_', ' ') + ' correction sent holds what was entered', same(sorted(c.proposed_value), sorted(proposed)) && Object.values(c.target)[0] === values.target && c.evidence === values.evidence);
        await t6.write('kinodex.corrections.withdraw', {id: c.correction_id}); return said;
      });
      // The same five forms when the record itself is corrected elsewhere: what was left alone follows it.
      let ev = 0;
      const approve = async (field, target, proposed_value) => {
        await t6.write('kinodex.corrections.submit', {title_id: SUG.title_id, field, target, proposed_value, evidence: 'Elsewhere.'});
        await t6.apply({event_id: 'browser-follow-' + w + '-' + (++ev), at: clock6, operation: 'correction.decision', payload: {correction_ref: {title_id: SUG.title_id, field, target}, decision: 'approved', note: 'Checked.'}});
      };
      const lookalike = certs.find(x => x === cert) ? certs.find(x => x !== cert) : certs[0], third = {US: 'PG-13', UK: '18', CA: 'R'}[region];
      for (const [field, target, elsewhereValue, mine, follows, sent, shows] of [
        ['credit', {credit_id: credit.credit_id}, {character: 'Named Elsewhere'}, {billing_order: '45'}, {character: 'Named Elsewhere', role: 'actor'}, {billing_order: 45}, 'Named Elsewhere'],
        ['guide_item', {item_id: items[1].item_id}, {text: 'Reworded elsewhere.'}, {spoiler: true}, {text: 'Reworded elsewhere.'}, {spoiler: true}, 'Reworded elsewhere.'],
        ['runtime', {edition_id: editionId}, SUG.editions[0].runtime_minutes + 2, {proposed: String(SUG.editions[0].runtime_minutes + 9)}, {}, SUG.editions[0].runtime_minutes + 9, SUG.editions[0].runtime_minutes + 2 + ' min'],
        ['release_date', {region}, before1(release), {proposed: before1(before1(before1(release)))}, {}, before1(before1(before1(release))), String(Number(before1(release).slice(8)))],
        ['certification', {region}, lookalike, {proposed: third}, {}, third, lookalike]]) {
        await step(pg, at + 'on ' + SUG.name + ' open Suggest an edit, ' + field.replace('_', ' ') + ', choose a record and change only ' + Object.keys(mine).join().replace('_', ' ') + '; meanwhile a correction of the same record made elsewhere is approved; click "Submit" twice.',
          'The first submit is refused; the page shows the corrected record, the fields left alone follow it, and what was entered stays. The second sends only what was entered.', async () => {
          await route(pg, '#/title/' + SUG.title_id + '/edit/' + field); const id = Object.values(target)[0]; await enter({target: id, ...mine, evidence: 'My own.'});
          await approve(field, target, elsewhereValue);
          await pg.click('[data-action=submit-correction]'); await refused(pg, 'stale_version');
          const all = {target: id, ...mine, ...follows, evidence: 'My own.'}, got = await entered(all), current = await text(pg, SF + '[data-current]'), hid = await unseen('[data-action=submit-correction]');
          await pg.click('[data-action=submit-correction]'); await statusIs(pg, 'Correction submitted'); const c = await lastSent(field);
          check(at + 'a ' + field.replace('_', ' ') + ' corrected elsewhere: untouched fields follow it and only the change is sent (' + JSON.stringify([got, current, c.proposed_value, hid]) + ')', same(got, all) && current.includes(shows) && same(c.proposed_value, sent) && !hid.length);
          await t6.write('kinodex.corrections.withdraw', {id: c.correction_id}); return current;
        });
      }
      await step(pg, at + 'on ' + SUG2.name + ' open Suggest an edit, Parents guide item; leave the first item chosen, tick the spoiler box and type evidence; meanwhile a catalog event takes that item out of the guide; click "Submit", then choose an item.',
        'The submit is refused and the note names the first item, as for one chosen by hand. The choice and the text drawn from it are empty, and what was entered stays; the next choice fills the text from its item, and the note goes.', async () => {
        await route(pg, '#/title/' + SUG2.title_id + '/edit/guide_item'); await enter({spoiler: true, evidence: 'Seen last night.'});
        const opts = await pg.$$eval(SF + '[name=target] option', xs => xs.map(x => [x.value, x.textContent])), [gone, label] = opts[0], g = (await agent.call('kinodex.guide.get', {title_id: SUG2.title_id})).guide, cat = Object.keys(g.categories).find(k => g.categories[k].items.some(i => i.item_id === gone));
        await t6.apply({event_id: 'browser-first-gone-' + w, at: clock6, operation: 'title.update', payload: {title_id: SUG2.title_id, guide_version: {version: g.version + 1, reason: 'published_update', categories: {[cat]: {remove_items: [gone]}}}}});
        await pg.click('[data-action=submit-correction]'); await refused(pg, 'stale_version'); await pg.waitForSelector('[data-not-kept]', {timeout: 5000});
        const note = await text(pg, '[data-not-kept]'), blank = await entered({target: '', text: '', spoiler: true, evidence: ''}), hid = await unseen('[data-action=submit-correction]');
        await pg.selectOption(SF + '[name=target]', opts[1][0]); const next = await entered({text: '', spoiler: true, evidence: ''}), item = Object.values(g.categories).flatMap(c => c.items).find(i => i.item_id === opts[1][0]);
        check(at + 'the first guide item, never chosen by hand, is named when it goes ("' + note + '")', note.includes('“' + label + '”') && same(blank, {target: '', text: '', spoiler: true, evidence: 'Seen last night.'}) && same(next, {text: item.text, spoiler: true, evidence: 'Seen last night.'}) && await notes() === 0 && !hid.length);
        return note;
      });
      // Typing while a redraw's reads run: each read answers late, so the words land before the page is replaced.
      const late = async (names, run) => { const h = async r => { let b = {}; try { b = r.request().postDataJSON() || {}; } catch { /* not JSON */ } if (names.includes(b.name)) await new Promise(x => setTimeout(x, 900)); return r.fallback(); }; await pg.route('**/api/call', h); try { return await run(); } finally { await pg.unroute('**/api/call', h); } };
      await step(pg, at + 'on Browse titles click "Next" and, while it loads, type "harbor" in the header search, then 1999 in Released from; then click "Apply" and type in the header search while that loads.',
        'The words and the year typed while each redraw ran are still there when it ends, and typing goes on where it was. Apply empties the header search as it begins; what is typed after that stays.', async () => {
        await route(pg, '#/titles'); await pg.fill(header, '');
        const got = await late(['kinodex.titles.search'], async () => {
          const a1 = await renders(pg); await pg.click('[data-action=next]'); await pg.click(header); await pg.keyboard.type('harbor'); await after(pg, a1); const words = await pg.inputValue(header);
          const a2 = await renders(pg); await pg.click('[data-action=next]'); await pg.click('.filters input[name=year_from]'); await pg.keyboard.type('19'); await after(pg, a2); await pg.keyboard.type('99'); const year = await pg.inputValue('.filters input[name=year_from]');
          const a3 = await renders(pg); await pg.click('[data-action=apply-filters]'); await pg.click(header); await pg.keyboard.type('lights'); await after(pg, a3);
          return {words, year, apply: await pg.inputValue(header)};
        });
        check(at + 'words typed while a redraw runs stay (' + JSON.stringify(got) + ')', same(got, {words: 'harbor', year: '1999', apply: 'lights'}));
        await pg.click('[data-action=clear-filters]'); await settled(pg); return JSON.stringify(got);
      });
      await step(pg, at + 'on ' + SUG3.name + ', wait for the background check to draw the page anew after a change made elsewhere; while its reads run, type in the header search and in the price alert\'s price.',
        'Both stay when the page has been drawn anew.', async () => {
        await route(pg, '#/title/' + SUG3.title_id); await pg.selectOption('[data-alert-form] select[name=kind]', 'price_below'); await pg.evaluate(() => { document.activeElement.blur(); document.querySelector('[data-alert-form]').removeAttribute('data-dirty'); });
        const got = await late(['kinodex.titles.get'], async () => {
          const s0 = Number(await pg.getAttribute('#app', 'data-syncs') || 0), asked = pg.waitForRequest(r => /kinodex\.titles\.get/.test(r.postData() || ''), {timeout: 12000}); await elsewhere(); await asked;
          await pg.fill(header, 'harbor'); await pg.fill('[data-alert-form] input[name=threshold]', '2.25');
          await pg.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, s0, {timeout: 12000});
          return {words: await pg.inputValue(header), kind: await pg.inputValue('[data-alert-form] select[name=kind]'), price: await pg.inputValue('[data-alert-form] input[name=threshold]')};
        });
        check(at + 'words typed while the background check draws the page stay (' + JSON.stringify(got) + ')', same(got, {words: 'harbor', kind: 'price_below', price: '2.25'})); return JSON.stringify(got);
      });
      await step(pg, at + 'open the list editor of a list made over MCP and change its visibility; meanwhile its name and description are changed elsewhere; click "Save", type in Name, then in Description.',
        'The note names both, loses Name once a name is typed (also after a title is moved), and goes once a description is typed.', async () => {
        const id = (await t6.write('kinodex.lists.create', {name: 'Note ' + w, title_ids: [SALT, HL, LH]})).id, named = () => pg.locator('[data-changed-elsewhere]').evaluateAll(xs => xs.map(x => x.dataset.changedElsewhere));
        await route(pg, '#/list/' + id + '/edit'); await pg.selectOption('select[name=visibility]', 'public'); await t6.write('kinodex.lists.save', {id, patch: {name: 'Elsewhere', description: 'Elsewhere.'}});
        await pg.click('[data-action=save-list]'); await refused(pg, 'stale_version'); const hid = await unseen('[data-action=save-list]'), seen = [await named()];
        await pg.fill('input[name=name]', 'Mine again'); seen.push(await named()); await click(pg, '[data-list-form] [data-action=down]'); seen.push(await named()); await pg.fill('textarea[name=description]', 'Mine too.'); seen.push(await named());
        check(at + 'the list editor\'s note leaves out each field once it is typed in (' + JSON.stringify([seen, hid]) + ')', same(seen, [['Name|Description'], ['Description'], ['Description'], []]) && !hid.length);
        await click(pg, '[data-action=discard]'); await t6.write('kinodex.lists.delete', {id}); return JSON.stringify(seen);
      });
      // A refusal with a note, and a form's own message, for the forms not seen above: all of it is in sight after Save.
      await step(pg, at + 'refuse a save whose same field was changed elsewhere on the diary editor (its review), Account (the region), an alert\'s Change (the price), the list editor (a title) and the watchlist editor (a title); then leave a required field empty on Log a watch, Suggest an edit and an alert.',
        'Each time the line, the note or the form\'s message is whole inside the window without scrolling. A field changed on both sides shows the saved value and is named.', async () => {
        const seen = {}, look1 = async (k, sel, save) => { seen[k] = {hid: await unseen(save), said: await pg.locator(sel).first().textContent()}; };
        const id = (await t6.write('kinodex.diary.log', {title_id: SALT, watched_on: DAY, review: {text: 'As logged.', contains_spoilers: false, visibility: 'private'}})).id;
        await route(pg, '#/entry/' + id + '/edit'); await pg.fill(F + 'textarea[name=review]', 'Mine.'); await t6.write('kinodex.diary.update', {id, patch: {review: {text: 'Theirs.', contains_spoilers: false, visibility: 'private'}}});
        await pg.click('[data-action=save-entry]'); await refused(pg, 'stale_version'); await look1('entry', '[data-changed-elsewhere]', '[data-action=save-entry]'); const review = await pg.inputValue(F + 'textarea[name=review]');
        const a0 = (await agent.call('kinodex.account.get')).account; await route(pg, '#/account'); await pg.selectOption('[data-services-form] select[name=region]', 'UK');
        const a1 = await t6.write('kinodex.services.update', {patch: {region: 'CA'}, expected_settings_version: a0.settings_version}); await pg.click('[data-action=save-services]'); await refused(pg, 'stale_version'); await look1('account', '[data-changed-elsewhere]', '[data-action=save-services]');
        await t6.write('kinodex.services.update', {patch: {region: a0.region}, expected_settings_version: (await agent.call('kinodex.account.get')).account.settings_version});
        const al2 = (await t6.write('kinodex.alerts.create', {kind: 'price_below', title_id: RENT.title_id, offer_type: 'rent', threshold: 0.4})).alert.alert_id, P2 = '[data-panel="alert-' + al2 + '"] ';
        await route(pg, '#/alerts'); await pg.click(P2 + '> summary'); await pg.fill(P2 + 'input[name=threshold]', '0.45'); await t6.write('kinodex.alerts.update', {id: al2, patch: {threshold: 0.35}}); await pg.click(P2 + '[data-action=save-alert]'); await refused(pg, 'stale_version'); await look1('alert', '[data-changed-elsewhere]', P2 + '[data-action=save-alert]');
        await pg.fill(P2 + 'input[name=threshold]', ''); await pg.click(P2 + '[data-action=save-alert]'); await look1('alert, no price', '[data-alert-id="' + al2 + '"] .inline-error', P2 + '[data-action=save-alert]'); await t6.write('kinodex.alerts.delete', {id: al2});
        const l = (await t6.write('kinodex.lists.create', {name: 'Sight ' + w, title_ids: SEED.titles.slice(0, 12).map(x => x.title_id)})).id; await route(pg, '#/list/' + l + '/edit'); await click(pg, '[data-list-form] [data-action=down]');
        await t6.write('kinodex.lists.save', {id: l, patch: {title_ids: SEED.titles.slice(0, 11).map(x => x.title_id)}}); await pg.click('[data-action=save-list]'); await refused(pg, 'stale_version'); await look1('list', '[data-titles-choice]', '[data-action=save-list]');
        await pg.click('[data-action=save-list]'); await look1('list, no choice', '#page .inline-error:not(:empty)', '[data-action=save-list]'); await t6.write('kinodex.lists.delete', {id: l});
        await route(pg, '#/watchlist/edit'); await click(pg, '[data-reorder] li:nth-child(3) [data-action=top]'); const wl = (await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
        await t6.write('kinodex.watchlist.save', {title_ids: wl.slice(0, -1)}); await pg.click('[data-action=save-order]'); await refused(pg, 'stale_version'); await look1('watchlist', '[data-titles-choice]', '[data-action=save-order]'); await t6.write('kinodex.watchlist.save', {title_ids: wl});
        await route(pg, '#/log/' + SALT); await pg.fill(F + 'input[name=watched_on]', ''); await pg.click('[data-action=save-log]'); await look1('log, no day', F + '.inline-error', '[data-action=save-log]');
        await route(pg, '#/title/' + SUG3.title_id + '/edit/credit'); await pg.fill(SF + '[name=character]', 'X'); await pg.click('[data-action=submit-correction]'); await look1('suggest, no evidence', SF + '.inline-error', '[data-action=submit-correction]');
        await t6.write('kinodex.diary.delete', {id});
        check(at + 'a refused save\'s line and note, and a form\'s own message, are in sight after Save (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => !x.hid.length && x.said));
        check(at + 'a review changed on both sides shows the saved one, and the note names Review', review === 'Theirs.' && /^Changed elsewhere since you opened this: Review\./.test(seen.entry.said)); return Object.keys(seen).join('; ');
      });
      // The buttons that save outside a form: a refusal is in sight where the button is, and so is a success.
      await step(pg, at + 'scroll each button that saves outside a form into view and press it just after a change made elsewhere: "+ Add to watchlist", "Add to a list", "Notify me", "Delete" on an alert, "Withdraw" on a correction, "Delete" on a diary entry and "Delete list"; then press "+ Add to watchlist" twice.',
        'Each is refused, nothing is saved, and the message is whole inside the window, under the header and not covered by it. The next action takes it away: the second press saves, and its confirmation is in sight too.', async () => {
        const ok = 'dialog[open] [data-action=dialog-ok]', seen = {}, onList = (await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id), T = free.find(x => !onList.includes(x.title_id) && ![SUG, SUG2, SUG3].includes(x)) || SEED.titles.find(x => !onList.includes(x.title_id));
        const id = (await t6.write('kinodex.diary.log', {title_id: SALT, watched_on: DAY, review: {text: 'Long. '.repeat(300).trim(), contains_spoilers: false, visibility: 'private'}})).id, l = (await t6.write('kinodex.lists.create', {name: 'Buttons ' + w, title_ids: [SALT, HL]})).id;
        const other = rows.find(x => x !== RENT && !has.has(x.title_id) && x.offers.some(o => o.type === 'rent' && o.price > 1) && x.offers.every(o => o.type !== 'rent' || o.price == null || o.price > 1));
        const al3 = (await t6.write('kinodex.alerts.create', {kind: 'price_below', title_id: other.title_id, offer_type: 'rent', threshold: 0.3})).alert.alert_id;
        const co = (await t6.write('kinodex.corrections.submit', {title_id: T.title_id, field: 'runtime', target: {edition_id: T.editions[0].edition_id}, proposed_value: T.editions[0].runtime_minutes + 4, evidence: 'Timed.'})).correction.correction_id;
        const card = (attr, x) => '[data-' + attr + '="' + x + '"] ';
        const one = async (name, hash, sel, {then, own = false} = {}) => {
          await route(pg, hash); await centre(sel); const top = await pg.evaluate(() => scrollY);
          if (!then) { await elsewhere(); await pg.click(sel); } else { await pg.click(sel); await pg.waitForSelector(then); await elsewhere(); await pg.click(then); }
          await refused(pg, 'stale_version'); seen[name] = {scrolled: top, hid: await unseen(own ? sel : null)};
        };
        const list = 'dialog[open] [data-list-id="' + l + '"]';
        await one('Add to a list', '#/title/' + T.title_id, '[data-action=add-to-list]', {then: list});
        await one('Notify me', '#/watch', '[data-action=notify]', {own: true});
        await one('Delete an alert', '#/alerts', card('alert-id', al3) + '[data-action=delete-alert]', {then: ok, own: true});
        await one('Withdraw', '#/corrections', card('correction-id', co) + '[data-action=withdraw]', {then: ok, own: true});
        await one('Delete an entry', '#/entry/' + id, '[data-action=delete-entry]', {then: ok});
        await one('Delete a list', '#/list/' + l, '[data-action=delete-list]', {then: ok});
        await one('Add to watchlist', '#/title/' + T.title_id, '[data-action=watchlist]');
        // The same refusal from the foot of the page, wherever the button stood.
        await pg.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); seen['Add to watchlist, at the foot of the page'] = {scrolled: await pg.evaluate(() => scrollY), hid: await unseen()};
        const kept = (await agent.call('kinodex.watchlist.get')).items.length === onList.length && (await agent.call('kinodex.lists.get', {list_id: l})).list.items.length === 2 && !!(await entryOf(id)) && (await agent.call('kinodex.alerts.list', {status: 'active'})).alerts.some(x => x.alert_id === al3);
        await pg.click('[data-action=watchlist]'); await statusIs(pg, 'Added to your watchlist'); const inSight = await pg.$eval('#status', n => { const b = n.getBoundingClientRect(), hit = document.elementFromPoint(b.left + 40, b.top + b.height / 2); const a = document.querySelector('[data-action=unwatchlist]').getBoundingClientRect(), clear = b.bottom <= a.top || b.top >= a.bottom || b.right <= a.left || b.left >= a.right;
          return clear && b.top >= 0 && b.bottom <= innerHeight && !!hit && n.contains(hit); });
        check(at + 'a refused button outside a form shows its message in sight, and so does the next success, off the button (' + JSON.stringify([seen, inSight]) + ')', Object.values(seen).every(x => !x.hid.length) && kept && inSight);
        await t6.write('kinodex.watchlist.save', {title_ids: onList}); await t6.write('kinodex.diary.delete', {id}); await t6.write('kinodex.lists.delete', {id: l}); await t6.write('kinodex.alerts.delete', {id: al3}); await t6.write('kinodex.corrections.withdraw', {id: co});
        return Object.entries(seen).map(([k, x]) => k + ' (scrolled ' + Math.round(x.scrolled) + ' px)').join('; ');
      });
      // "Add to a list" shows lists as read when it opened. A refusal closes it, so none of that is left on the page.
      await step(pg, at + 'on a title open "Add to a list"; meanwhile a separate Agent MCP session adds the title to a second list, renames a third and deletes a fourth; choose the first list, then open "Add to a list" again and choose it once more.',
        'The first choice is refused: the panel closes, the message is in sight, nothing is added. Opened again, the panel shows the lists as they are now: the title already on the second, the third under its new name, the fourth gone. The second choice saves.', async () => {
        const T = SEED.titles.find(x => ![SALT, HL].includes(x.title_id)).title_id, make = async name => (await t6.write('kinodex.lists.create', {name: name + ' ' + w, title_ids: [SALT]})).id;
        const [A, B, C, D] = [await make('First'), await make('Second'), await make('Third'), await make('Fourth')], open = 'dialog[open] [data-list-id]', pick = 'dialog[open] [data-list-id="' + A + '"]';
        const shown = () => pg.$$eval(open, (xs, ids) => Object.fromEntries(xs.filter(x => ids.includes(x.dataset.listId)).map(x => [x.querySelector('span').textContent, x.disabled ? 'on it' : 'can be chosen'])), [A, B, C, D]);
        const openPanel = async () => { await centre('[data-action=add-to-list]'); await pg.mouse.move(5, 300); await pg.click('[data-action=add-to-list]'); await pg.waitForSelector(pick); await settled(pg); return shown(); };
        await route(pg, '#/title/' + T); const before = await openPanel();
        await t6.write('kinodex.lists.save', {id: B, patch: {title_ids: [SALT, T]}}); await t6.write('kinodex.lists.save', {id: C, patch: {name: 'Renamed ' + w}}); await t6.write('kinodex.lists.delete', {id: D});
        await pg.click(pick); await refused(pg, 'stale_version');
        const closed = !(await pg.$('dialog[open]')), said = await text(pg, '#status'), hid = await unseen(), kept = (await agent.call('kinodex.lists.get', {list_id: A})).list.items.length;
        const again = await openPanel(); await pg.click(pick); await statusIs(pg, 'Added to'); const items = (await agent.call('kinodex.lists.get', {list_id: A})).list.items.map(x => x.title_id);
        check(at + '"Add to a list" keeps no old lists after a refusal (' + JSON.stringify({before, closed, said, hid, kept, again}) + ')', closed && !hid.length && kept === 1 && /^Something changed since this page was loaded/.test(said)
          && same(before, {['First ' + w]: 'can be chosen', ['Second ' + w]: 'can be chosen', ['Third ' + w]: 'can be chosen', ['Fourth ' + w]: 'can be chosen'})
          && same(again, {['First ' + w]: 'can be chosen', ['Second ' + w]: 'on it', ['Renamed ' + w]: 'can be chosen'}) && same(items, [SALT, T]));
        for (const id of [A, B, C]) await t6.write('kinodex.lists.delete', {id});
        return said;
      });
      // The background check draws the page anew after one more change elsewhere: a message nobody has acted on yet stays.
      await step(pg, at + 'have "Set alert" refused with its defaults, "Delete" on the last alert, and "Withdraw" on a correction; touch nothing while another change made elsewhere has the background check draw the page anew; then delete that alert elsewhere; press "+ Add to watchlist"; press "Save" on Log a watch with no episode chosen; each before one more such redraw.',
        'Each message is still in its box beside the button and in sight, and is not announced again; when its box is gone, the refusal is in sight on the status line. After a newer message the old one does not come back.', async () => {
        const seen = {}, onList = (await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id), ok = 'dialog[open] [data-action=dialog-ok]';
        const corrected = (await agent.call('kinodex.corrections.list')).corrections.map(x => x.title_id);
        const T = SEED.titles.find(x => x.kind === 'film' && !onList.includes(x.title_id) && ![SALT, HL].includes(x.title_id) && !has.has(x.title_id) && !corrected.includes(x.title_id));
        const other = rows.find(x => x !== RENT && !has.has(x.title_id) && x.offers.some(o => o.type === 'rent' && o.price > 1) && x.offers.every(o => o.type !== 'rent' || o.price == null || o.price > 1));
        const al3 = (await t6.write('kinodex.alerts.create', {kind: 'price_below', title_id: other.title_id, offer_type: 'rent', threshold: 0.3})).alert.alert_id;
        const co = (await t6.write('kinodex.corrections.submit', {title_id: T.title_id, field: 'runtime', target: {edition_id: T.editions[0].edition_id}, proposed_value: T.editions[0].runtime_minutes + 4, evidence: 'Timed.'})).correction.correction_id;
        const redrawn = async (change = elsewhere) => {
          // What a screen reader is told from here on: text new in a live region.
          await pg.evaluate(() => {
            const live = () => [...document.querySelectorAll('[role=alert]'), document.querySelector('#status')].filter(n => n.textContent.trim() && n.getAttribute('aria-live') !== 'off').map(n => [n, n.textContent]), had = new Map(live());
            window.__told?.stop(); const told = [], o = new MutationObserver(() => { for (const [n, x] of live()) if (had.get(n) !== x) { had.set(n, x); if (!/^Up to date/.test(x)) told.push(x.slice(0, 40)); } });
            o.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['role', 'aria-live']}); window.__told = {told, stop: () => o.disconnect()};
          });
          const n = await pg.$eval('#app', x => Number(x.dataset.syncs || 0)); await change();
          await pg.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, n, {timeout: 25000}); await settled(pg);
        };
        // The messages on the page: the forms' and cards' boxes, the line when it holds a refusal, and which can be read.
        const now = async name => { seen[name] = await pg.evaluate(() => {
          const top = document.querySelector('.kx-header').getBoundingClientRect().bottom - 1, line = document.querySelector('#status'), short = n => n.textContent.slice(0, 17);
          const read = n => { const b = n.getBoundingClientRect(), hit = y => { const x = document.elementFromPoint(b.left + b.width / 2, y); return !!x && n.contains(x); }; return b.height > 0 && b.top >= top && b.bottom <= innerHeight && hit(b.top + 3) && hit(b.bottom - 3); };
          const boxes = [...document.querySelectorAll('#page .inline-error')].filter(n => n.textContent.trim());
          return {boxes: boxes.map(short), line: line.dataset.error ? short(line) : '', read: [...boxes, ...(line.dataset.error ? [line] : [])].filter(read).length > 0, told: window.__told.told};
        }); };
        const A = '[data-action=create-alert]', D = '[data-alert-id="' + al3 + '"] [data-action=delete-alert]', W = '[data-correction-id="' + co + '"] [data-action=withdraw]';
        await route(pg, '#/title/' + T.title_id); await centre(A); await elsewhere(); await pg.click(A); await refused(pg, 'stale_version'); await redrawn(); await now('Set alert'); await redrawn(); await now('Set alert, a second redraw');
        await centre('[data-action=watchlist]'); await pg.click('[data-action=watchlist]'); await statusIs(pg, 'Added to your watchlist'); await redrawn(); await now('after a confirmation');
        await route(pg, '#/corrections'); await centre(W); await pg.click(W); await pg.waitForSelector(ok); await elsewhere(); await pg.click(ok); await refused(pg, 'stale_version'); await redrawn(); await now('Withdraw');
        await route(pg, '#/alerts'); await centre(D); await pg.click(D); await pg.waitForSelector(ok); await elsewhere(); await pg.click(ok); await refused(pg, 'stale_version'); await redrawn(); await now('Delete');
        await redrawn(() => t6.write('kinodex.alerts.delete', {id: al3})); await now('Delete, the alert gone');
        await route(pg, '#/log/' + HL); await centre('[data-action=save-log]'); await pg.click('[data-action=save-log]'); await redrawn(); await now('no episode chosen');
        await pg.evaluate(() => window.__told.stop()); await t6.write('kinodex.watchlist.save', {title_ids: onList}); await t6.write('kinodex.corrections.withdraw', {id: co});
        const OLD = 'Something changed', held = x => same(x.boxes, [OLD]) && x.line === OLD && x.read && !x.told.length;
        check(at + 'a message stays in sight through the background check\'s redraw, once, until the next action (' + JSON.stringify(seen) + ')', ['Set alert', 'Set alert, a second redraw', 'Withdraw', 'Delete'].every(k => held(seen[k]))
          && seen['Delete, the alert gone'].read && seen['Delete, the alert gone'].line === OLD && !seen['Delete, the alert gone'].told.length
          && same(seen['after a confirmation'], {boxes: [], line: '', read: false, told: []}) && same(seen['no episode chosen'], {boxes: ['Choose at least o'], line: '', read: true, told: []}));
        return Object.entries(seen).map(([k, x]) => k + ': ' + (x.boxes[0] || x.line || 'none')).join('; ');
      });
      // The choice between the page's titles and the saved ones, settled by hand.
      await step(pg, at + 'in the list editor and in the watchlist\'s Edit order move the first title down while a separate Agent MCP session saves another order; save, so the choice appears; then move the titles by hand into the saved order, and one of them away again.',
        'Once the order is the saved one the choice goes, and the status line no longer asks for it. Moved away again, the choice is back and nothing has been saved.', async () => {
        const seen = {}, onList = (await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id), three = SEED.titles.slice(0, 3).map(x => x.title_id), l = (await t6.write('kinodex.lists.create', {name: 'By hand ' + w, title_ids: three})).id;
        const down = async i => { await pg.locator('#page [data-action=down]').nth(i).click(); await settled(pg); };
        const now = () => pg.evaluate(() => ({choice: document.querySelectorAll('[data-titles-choice]').length, line: document.querySelector('#status').textContent, boxes: [...document.querySelectorAll('#page .inline-error')].map(n => n.textContent).join('')}));
        for (const [name, hash, save, ids, store, stored] of [
          ['list', '#/list/' + l + '/edit', '[data-action=save-list]', three, xs => t6.write('kinodex.lists.save', {id: l, patch: {title_ids: xs}}), async () => (await agent.call('kinodex.lists.get', {list_id: l})).list.items.map(x => x.title_id)],
          ['watchlist', '#/watchlist/edit', '[data-action=save-order]', onList, xs => t6.write('kinodex.watchlist.save', {title_ids: xs}), async () => (await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id)]]) {
          const [a, b, c, ...rest] = ids, theirs = [a, c, b, ...rest];
          // The watchlist editor keeps unsaved changes, an earlier step's too: it starts afresh here.
          await route(pg, hash); if (name === 'watchlist') { await click(pg, '[data-action=discard]'); await route(pg, hash); }
          await down(0); await store(theirs); await pg.click(save); await refused(pg, 'stale_version'); const asked = await now();
          await down(0); const between = await now(); await down(1); const settledByHand = await now(); await down(0); const away = await now();
          seen[name] = {asked, between, settledByHand, away, kept: same(await stored(), theirs)};
        }
        await route(pg, '#/titles'); await t6.write('kinodex.watchlist.save', {title_ids: onList}); await t6.write('kinodex.lists.delete', {id: l});
        const ASKS = /choose which to keep/;
        check(at + 'the line goes with the choice when the titles are moved into the saved order (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.asked.choice === 1 && ASKS.test(x.asked.line) && x.between.choice === 1
          && x.settledByHand.choice === 0 && !ASKS.test(x.settledByHand.line) && x.settledByHand.boxes === '' && x.away.choice === 1 && x.kept));
        return 'After moving by hand: "' + seen.list.settledByHand.line + '" and "' + seen.watchlist.settledByHand.line + '"';
      });
      // The note with the entries of a form that is gone stays through the background check's redraws, as the refusal does.
      const redraw = async change => { const n = await pg.$eval('#app', x => Number(x.dataset.syncs || 0)); await change(); await pg.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, n, {timeout: 25000}); await settled(pg); };
      const rental = rows.find(x => x !== RENT && !has.has(x.title_id) && x.offers.some(o => o.type === 'rent' && o.price > 1) && x.offers.every(o => o.type !== 'rent' || o.price == null || o.price > 1)).title_id;
      await step(pg, at + 'type a price in an alert\'s "Change" and save it after the alert was deleted elsewhere; type evidence in a correction\'s "Amend" and send it after the correction was withdrawn elsewhere; after each, let the background check draw the page anew twice for other changes, then press "Refresh".',
        'The note with the words typed stays where it was, once and in sight, through both redraws, and goes with the next action.', async () => {
        const seen = {}, note = () => pg.$$eval('[data-not-kept]', xs => xs.map(x => (x.closest('article') ? 'card: ' : 'page: ') + x.textContent)), al5 = (await t6.write('kinodex.alerts.create', {kind: 'price_below', title_id: rental, offer_type: 'rent', threshold: 0.3})).alert.alert_id, co = await ask(3);
        for (const [name, hash, P, field, words, save, gone, line] of [
          ['alert', '#/alerts', '[data-panel="alert-' + al5 + '"] ', 'input[name=threshold]', '0.4', '[data-action=save-alert]', () => t6.write('kinodex.alerts.delete', {id: al5}), null],
          ['correction', '#/corrections', '[data-panel="amend-' + co + '"] ', 'textarea[name=evidence]', 'The box of the tape.', '[data-action=amend]', () => t6.write('kinodex.corrections.withdraw', {id: co}), '[data-correction-id="' + co + '"] h3']]) {
          await route(pg, hash); await pg.click(P + '> summary'); await pg.fill(P + field, words); await gone(); await centre(P + save); await pg.click(P + save); await refused(pg, 'stale_version');
          const first = await note(), after = []; for (let i = 0; i < 2; i++) { await redraw(elsewhere); after.push({same: same(await note(), first), hid: (await unseen(line)).filter(x => !x.startsWith('announced'))}); }
          await click(pg, '[data-action=refresh]'); seen[name] = {first, after, refreshed: await note()};
        }
        check(at + 'the note with the words that could not be kept stays until the next action (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.first.length === 1 && x.after.every(a => a.same && !a.hid.length) && !x.refreshed.length)
          && /^page: .*Price “0\.4”/.test(seen.alert.first[0]) && /^card: .*Evidence “The box of the tape\.”/.test(seen.correction.first[0]));
        return seen.alert.first[0] + ' / ' + seen.correction.first[0];
      });
      await step(pg, at + 'have "Delete" on an alert and "Withdraw" on a correction refused; press the same button again, then "Cancel"; then let the background check draw the page anew.',
        'The new press takes the refusal away; after Cancel the page says only that nothing was deleted, or withdrawn, and the refusal does not come back.', async () => {
        const seen = {}, al5 = (await t6.write('kinodex.alerts.create', {kind: 'price_below', title_id: rental, offer_type: 'rent', threshold: 0.3})).alert.alert_id, co = await ask(4);
        const now = () => pg.evaluate(() => { const line = document.querySelector('#status'); return [...(['error', 'message'].includes(line.dataset.state) ? [line] : []), ...document.querySelectorAll('#page .inline-error')].map(n => n.textContent.slice(0, 22)).filter(Boolean); });
        for (const [name, hash, B] of [['Delete', '#/alerts', '[data-alert-id="' + al5 + '"] [data-action=delete-alert]'], ['Withdraw', '#/corrections', '[data-correction-id="' + co + '"] [data-action=withdraw]']]) {
          await route(pg, hash); await centre(B); await pg.click(B); await pg.waitForSelector('dialog[open]'); await elsewhere(); await pg.click('dialog[open] [data-action=dialog-ok]'); await refused(pg, 'stale_version'); const before = await now();
          await pg.click(B); await pg.waitForSelector('dialog[open]'); const pressed = await now(); await pg.click('dialog[open] [data-action=dialog-cancel]'); await pg.waitForFunction(() => /^Nothing was/.test(document.querySelector('#status').textContent), null, {timeout: 9000}); const cancelled = await now();
          await redraw(elsewhere); seen[name] = {before, pressed, cancelled, later: await now()};
        }
        await t6.write('kinodex.alerts.delete', {id: al5}); await t6.write('kinodex.corrections.withdraw', {id: co});
        check(at + 'a new press, or its Cancel, takes the old refusal away (' + JSON.stringify(seen) + ')', Object.entries(seen).every(([k, x]) => x.before.length === 2 && x.before.every(m => m.startsWith('Something changed')) && !x.pressed.length
          && same(x.cancelled, [k === 'Delete' ? 'Nothing was deleted.' : 'Nothing was withdrawn.']) && !x.later.length));
        return seen.Delete.cancelled.concat(seen.Withdraw.cancelled).join(' / ');
      });
      // A refusal gives way to whatever is said next: the page's own checks and a confirmation.
      await step(pg, at + 'have an action refused with its message under the header, or on another card; then press a form\'s button with a field missing, a price of 0, an end day in the past, nothing chosen and nothing changed; then once with everything right.',
        'Each time the page holds one message, the newest, and it is in sight and not covered; the refusal is gone. The confirmation replaces it too, and is not pinned.', async () => {
        const seen = {}, A = '[data-alert-form] ', PAST = '2020-01-01';
        // Every message on the page (the status line when it holds one, and the forms' boxes), with whether it can be read.
        const said = async name => { seen[name] = await pg.evaluate(() => {
          const top = document.querySelector('.kx-header').getBoundingClientRect().bottom - 1, line = document.querySelector('#status');
          return [...(['error', 'message'].includes(line.dataset.state) ? [line] : []), ...document.querySelectorAll('#page .inline-error')].filter(n => n.textContent.trim()).map(n => {
            const b = n.getBoundingClientRect(), hit = y => { const x = document.elementFromPoint(b.left + b.width / 2, y); return !!x && n.contains(x); };
            return (b.top >= top && b.bottom <= innerHeight && hit(b.top + 3) && hit(b.bottom - 3) ? 'seen: ' : 'NOT SEEN: ') + n.textContent.slice(0, 48);
          });
        }); };
        const press = async sel => { await centre(sel); await pg.click(sel); await settled(pg); };
        const onList = (await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id);
        const free1 = rows.find(x => x !== RENT && !has.has(x.title_id) && !onList.includes(x.title_id) && x.offers.some(o => o.type === 'rent' && o.price > 1) && x.offers.every(o => o.type !== 'rent' || o.price == null || o.price > 1));
        await route(pg, '#/title/' + free1.title_id); await pg.selectOption(A + 'select[name=kind]', 'price_below');
        const pin = async () => { await elsewhere(); await centre('[data-action=watchlist]'); await pg.click('[data-action=watchlist]'); await refused(pg, 'stale_version'); check(at + 'the refusal is pinned', await pg.$eval('#status', n => getComputedStyle(n).position) === 'sticky'); };
        await pin(); await said('refused'); await press('[data-action=create-alert]'); await said('price missing');
        await pin(); await pg.fill(A + 'input[name=threshold]', '0'); await press('[data-action=create-alert]'); await said('price of 0');
        await pin(); await pg.fill(A + 'input[name=threshold]', '0.3'); await pg.fill(A + 'input[name=expires]', PAST); await press('[data-action=create-alert]'); await said('day in the past');
        await pin(); await pg.fill(A + 'input[name=expires]', until); await centre('[data-action=create-alert]'); await pg.click('[data-action=create-alert]'); await statusIs(pg, 'Alert set').catch(async e => { throw Error('no confirmation: ' + await pg.evaluate(() => document.querySelector('#status').textContent + ' | ' + [...document.querySelectorAll('#page .inline-error')].map(n => n.textContent).join('/') + ' | ' + [...document.querySelectorAll('[data-alert-form] input, [data-alert-form] select')].map(n => n.name + '=' + n.value).join(' '))); });
        await said('saved');
        // Another card's box: a refused Delete there, then this card's own checks.
        const mine = (await agent.call('kinodex.alerts.list', {status: 'active'})).alerts.find(x => x.title_id === free1.title_id).alert_id, P3 = '[data-panel="alert-' + mine + '"] ';
        const next = (await agent.call('kinodex.alerts.list', {status: 'active'})).alerts.find(x => x.alert_id !== mine).alert_id;
        await route(pg, '#/alerts'); await pg.click(P3 + '> summary');
        for (const [name, values] of [['another card: price missing', ['', until]], ['another card: price of 0', ['0', until]], ['another card: day in the past', ['0.3', PAST]], ['another card: nothing changed', ['0.3', until]]]) {
          await pg.click('[data-alert-id="' + next + '"] [data-action=delete-alert]'); await pg.waitForSelector('dialog[open]'); await elsewhere(); await pg.click('dialog[open] [data-action=dialog-ok]'); await refused(pg, 'stale_version');
          await pg.fill(P3 + 'input[name=threshold]', values[0]); await pg.fill(P3 + 'input[name=expires]', values[1]); await press(P3 + '[data-action=save-alert]'); await said(name);
        }
        await pg.fill(P3 + 'input[name=threshold]', '0.2'); await pg.click(P3 + '[data-action=save-alert]'); await statusIs(pg, 'Alert updated'); await said('another card: saved');
        await t6.write('kinodex.alerts.delete', {id: mine});
        // A Refresh the Host stays too busy for leaves the page as it was, with the refusal under the header.
        const provoked = /Failed to load resource: the server responded with a status of 403|^\/session$/;
        const pinBusy = async () => {
          pg.expected.push(provoked); await pg.route('**/api/call', x => x.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Business operation not permitted'})}));
          await pg.click('[data-action=refresh]'); await pg.waitForSelector('#status[data-code=busy]', {timeout: 25000}); await settled(pg); await pg.unroute('**/api/call'); pg.expected.splice(pg.expected.indexOf(provoked), 1);
        };
        await route(pg, '#/log/' + HL); await pinBusy(); await said('busy'); await press('[data-action=save-log]'); await said('no episode chosen');
        await route(pg, '#/account'); await pinBusy(); await press('[data-action=save-services]'); await said('no change');
        // An access link that is no longer valid says so over Titles, whose filters have a check of their own.
        pg.expected.push(provoked); await pg.evaluate(() => { location.hash = '#access=' + '0'.repeat(64); }); await pg.waitForSelector('#status[data-code=link_refused]'); await settled(pg); pg.expected.splice(pg.expected.indexOf(provoked), 1);
        await said('old link'); await pg.fill('input[name=year_from]', '1800'); await press('[data-action=apply-filters]'); await said('bad year');
        check(at + 'one message at a time, the newest, in sight and uncovered (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.length === 1 && x[0].startsWith('seen: ')) && /Something changed/.test(seen.refused) && /Alert set/.test(seen.saved)
          && Object.entries(seen).every(([k, x]) => ['refused', 'busy', 'old link'].includes(k) || !/Something changed|is busy|no longer opens/.test(x[0])) && same((await agent.call('kinodex.watchlist.get')).items.map(x => x.title_id), onList));
        return Object.entries(seen).map(([k, x]) => k + ': ' + x.join(' + ')).join('; ');
      });
    }

    // A confirmation that wraps at 390 px (a correction's, on a title with a long name) and the lines of one line around it.
    const LONG = SEED.titles.find(t => t.name === 'Harry Potter and the Order of the Phoenix') || SEED.titles.filter(t => t.kind === 'film').sort((x, y) => y.name.length - x.name.length)[0];
    for (const [pg, w] of [[p6, DESKTOP.width], [p6m, PHONE.width]]) {
      await step(pg, (w === PHONE.width ? 'At 390×844, ' : 'At 1360×900, ') + 'on ' + LONG.name + ' open Suggest an edit, runtime; type a runtime and evidence; click "Submit", then "Refresh".',
        'The confirmation, on ' + (w === PHONE.width ? 'more than one line' : 'one line') + ', ends above the page\'s content; "Up to date." then takes one line of 30 px.', async () => {
        await route(pg, '#/title/' + LONG.title_id + '/edit/runtime');
        await pg.fill('[data-edit-form] [name=proposed]', String(LONG.editions[0].runtime_minutes + 7)); await pg.fill('[data-edit-form] [name=evidence]', 'Timed it.');
        await click(pg, '[data-action=submit-correction]'); await statusIs(pg, 'Correction submitted');
        const long = await lineFit(pg);
        await click(pg, '[data-action=refresh]'); await statusIs(pg, 'Up to date.');
        const short = await lineFit(pg), sent = (await t6.agent.call('kinodex.corrections.list')).corrections.find(c => c.title_id === LONG.title_id && c.field === 'runtime' && c.status === 'submitted');
        await t6.write('kinodex.corrections.withdraw', {id: sent.correction_id});
        check('At ' + w + ' px a long confirmation ends above the page\'s content, and a line of one line is 30 px high (' + JSON.stringify([long, short]) + ')',
          long.clear && long.words <= long.page && (w === PHONE.width ? long.box > 40 : long.box === 30) && short.clear && short.box === 30);
        return 'The confirmation: ' + JSON.stringify(long) + '; "Up to date.": ' + JSON.stringify(short);
      });
    }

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
      await step(pg, at + 'lose the answer to each kind of write after Kinodex applied it: Log a watch with its fields as they come, New list, Set an alert, Suggest an edit, Edit entry, Edit list, Change an alert, Amend, Add to watchlist and removing from it, Add to a list, Notify me, Edit order, Account, Withdraw, and deleting an entry, an alert and a list.',
        'The page finds out by itself that the write was applied and says so; the request sent again is the same one, and nothing is applied twice.', async () => {
        const seen = {};
        const one = async (name, words, count, by, prepare, press) => {
          await prepare(); const n = await count(), lost = await lose(pg);
          await press(); const said = await waitLine(pg, words); await lost.stop();
          const [first, ...rest] = lost.sent.map(x => JSON.stringify(x));
          seen[name] = {said, applied: (await count()) - n === by, same: rest.length === 1 && rest[0] === first, line: (await line(pg)).text.slice(0, 60)};
        };
        await everyWrite(pg, k, '' + w, one, [film(0), film(1), FREE.filter(t => !onList7.has(t.title_id))[20 + k].title_id]).catch(stopped(seen));
        check(at + 'a write whose answer was lost is found out by the page, which says it is done; the same request is sent once more and applied once (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.said && x.applied && x.same));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'lose the answer to Log a watch and every request for the next moment, then press Save again; do it once more, but choose another rating before pressing Save.',
        'The page says the answer is not known. The same Save resends the same request; with another rating the page first says that the earlier watch was logged, and sends nothing new.', async () => {
        const T = film(2).title_id, n = (await entriesOn(t7.agent, T)).length;
        await route(pg, '#/log/' + T);
        let lost = await lose(pg, {reads: 4}); await pg.click('[data-action=save-log]'); await refused(pg, 'connection_lost'); const unsure = await status(pg);
        await lost.stop(); await pg.click('[data-action=save-log]').catch(() => {}); const again = await waitLine(pg, 'Logged '), one = (await entriesOn(t7.agent, T)).length - n;
        const T2 = film(3).title_id, n2 = (await entriesOn(t7.agent, T2)).length; await route(pg, '#/log/' + T2);
        lost = await lose(pg, {reads: 4}); await pg.click('[data-action=save-log]'); await refused(pg, 'connection_lost'); await lost.stop();
        await pg.selectOption('select[name=rating]', '4.5'); await pg.click('[data-action=save-log]').catch(() => {});
        const told = await waitLine(pg, 'not saved yet'), two = (await entriesOn(t7.agent, T2)).length - n2, kept = await pg.inputValue('select[name=rating]').catch(() => null);
        check(at + 'while the answer is not known the same Save logs once, and a Save with another rating says the first was logged and logs nothing more (' + JSON.stringify({again, one, told, two, kept}) + ')', /not known yet/.test(unsure) && again && one === 1 && told && two === 1 && kept === '4.5');
        return JSON.stringify({unsure, again, one, told, two, kept, line: await status(pg)});
      });
      await step(pg, at + 'lose the answer to New list and to Edit entry, with every request for the next moment; type other words and wait. Then lose one for New list, open another page and wait.',
        'The background check finds out: the page says the first was saved and that what was typed since is not; Save then saves that. From another page, the list is said to be created and New list is empty again.', async () => {
        const seen = {}, T = film(2).title_id, id = (await entriesOn(t7.agent, T))[0].entry_id, names = async () => (await get7('lists.list')).lists.map(l => l.name);
        const unknown = async sel => { const lost = await lose(pg, {reads: 1}); await pg.click(sel); await refused(pg, 'connection_lost'); await lost.stop(); };
        await route(pg, '#/entry/' + id + '/edit'); await pg.fill('textarea[name=review]', 'First words'); await unknown('[data-action=save-entry]'); await pg.fill('textarea[name=review]', 'Second words');
        seen.entry = [await waitLine(pg, 'Diary entry saved. What you changed since then is not saved yet.'), await pg.inputValue('textarea[name=review]') === 'Second words'];
        await pg.click('[data-action=save-entry]'); await waitLine(pg, 'Diary entry saved.'); seen.stored = [(await entriesOn(t7.agent, T)).find(x => x.entry_id === id).review.text === 'Second words'];
        await route(pg, '#/list/new'); await pg.fill('input[name=name]', 'One ' + w); await unknown('[data-action=save-list]'); await pg.fill('input[name=name]', 'Two ' + w);
        seen.list = [await waitLine(pg, 'created. What you changed since then is not saved yet.'), !(await names()).includes('Two ' + w)]; await pg.click('[data-action=save-list]'); await waitLine(pg, 'Two ' + w); seen.both = [same((await names()).filter(x => /^(One|Two) /.test(x) && x.endsWith(' ' + w)).sort(), ['One ' + w, 'Two ' + w])];
        await route(pg, '#/list/new'); await pg.fill('input[name=name]', 'Three ' + w); await unknown('[data-action=save-list]'); await route(pg, '#/lists'); seen.away = [await waitLine(pg, '“Three ' + w + '” created.')];
        await route(pg, '#/list/new'); seen.empty = [await pg.inputValue('input[name=name]') === ''];
        check(at + 'the background check finds out about a lost answer and keeps what was typed since (' + JSON.stringify(seen) + ')', Object.values(seen).flat().every(Boolean));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'lose a Log a watch before it reaches Kinodex, while something else changes.', 'The page says that nothing was saved; one Save then logs it once.', async () => {
        const T = film(4).title_id, n = (await entriesOn(t7.agent, T)).length; await route(pg, '#/log/' + T); await pg.selectOption('select[name=rating]', '3');
        const lost = await lose(pg, {before: true, reads: 4}); await pg.click('[data-action=save-log]'); await refused(pg, 'connection_lost');
        const wl = await get7('watchlist.get'), xs = wl.items.map(x => x.title_id); await t7.write('kinodex.watchlist.save', {title_ids: [...xs.slice(1), xs[0]], expected_watchlist_version: wl.watchlist_version});
        await lost.stop(); const told = await waitLine(pg, 'nothing was changed'), none = (await entriesOn(t7.agent, T)).length - n;
        const save = async () => { await pg.click('[data-action=save-log]'); return pg.waitForFunction(() => { const n = document.querySelector('#status'); return n.textContent.startsWith('Logged ') ? 'done' : n.dataset.code === 'stale_version' && 'stale'; }, null, {timeout: 20000}).then(x => x.jsonValue(), () => null); };
        let done = await save(); if (done === 'stale') { await settled(pg); done = await save(); } done = done === 'done';
        const one = (await entriesOn(t7.agent, T)).length - n;
        check(at + 'a write that never arrived is said not to be saved, and is logged once when saved again (' + JSON.stringify({told, none, done, one}) + ')', told && none === 0 && done && one === 1);
        return JSON.stringify({told, none, done, one});
      });
      for (const slow of [false, true]) await step(pg, at + (slow ? 'reload the page while the answer to each kind of write is still on its way, the request reaching Kinodex only after the reload.' : 'lose the answer to each kind of write and every request after it, then reload the page.'),
        'The page opened again sends the same request once more, says what was done, and nothing is applied twice.', async () => {
        const seen = {};
        const one = async (name, words, count, by, prepare, press) => {
          await prepare(); const n = await count(), sent = []; let first = true, arrived = null;
          const on = async rt => {
            const b = rt.request().postDataJSON(), write = /\.(log|update|delete|create|save|submit|amend|withdraw)$/.test(b?.name || '');
            if (write) sent.push(JSON.stringify(b.arguments));
            if (write && first) { first = false; if (slow) { arrived = new Promise(go => setTimeout(go, 1500)).then(() => rt.fetch()).catch(() => null); return; } await rt.fetch(); return rt.abort('connectionreset'); }
            return !slow && lost ? rt.abort('connectionreset') : rt.continue();
          };
          let lost = true; pg.expected.push(LOST); await pg.route('**/api/call', on);
          await press(); if (slow) await pg.waitForTimeout(250); else await refused(pg, 'connection_lost');
          const unsure = await status(pg); lost = false;
          await reload7(pg); const said = await waitLine(pg, words); if (arrived) await arrived; await pg.waitForTimeout(150);
          await pg.unroute('**/api/call', on); pg.expected.splice(pg.expected.indexOf(LOST), 1);
          const left = await pg.evaluate(() => sessionStorage.getItem('kinodex.unsettled'));
          seen[name] = {said, applied: (await count()) - n === by, same: sent.length === 2 && sent[0] === sent[1], unsure: slow ? unsure === 'Saving…' : /not known yet/.test(unsure), left, line: (await line(pg)).text.slice(0, 60)};
        };
        const i = 4 * k + (slow ? 2 : 0);
        await everyWrite(pg, k, (slow ? 'slow-' : 'reload-') + w, one, [film(0), MORE[i], MORE[i + 1].title_id]).catch(stopped(seen));
        check(at + 'a reload ' + (slow ? 'while the answer is on its way' : 'after a lost answer') + ' settles the write: the same request, said as done, applied once (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.said && x.applied && x.same && x.unsure && x.left === null));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'Log a watch: the request sent again is lost too; it meets a busy Host; the answer takes 3 s; it is lost again after a reload, and the page is left alone or Save is pressed; and the browser keeps nothing for the page.',
        'The page says the result is not known yet, or waits; the entry is logged once each time, always by the same request.', async () => {
        const seen = {}, T = i => MORE[10 + 6 * k + i].title_id, count = async t => (await entriesOn(t7.agent, t)).length;
        // What happens to each request to log, in turn: 'lost' and 'busy' reach Kinodex first; 'slow' is answered after 3 s.
        const log = async (name, t, ways, act) => {
          const n = await count(t), ids = []; await route(pg, '#/log/' + t);
          const on = async rt => {
            const b = rt.request().postDataJSON(); if (!/diary\.log$/.test(b?.name || '')) return rt.continue();
            ids.push(b.arguments.request_id); const way = ways.shift();
            if (way === 'lost') { await rt.fetch(); return rt.abort('connectionreset'); }
            if (way === 'busy') return rt.fulfill({status: 403, contentType: 'application/json', body: '{"error":"Business operation not permitted"}'});
            if (way === 'slow') { const a = await rt.fetch(); await pg.waitForTimeout(3000); return rt.fulfill({response: a}); }
            return rt.continue();
          };
          pg.expected.push(LOST); await pg.route('**/api/call', on); await pg.click('[data-action=save-log]');
          const words = await act(); const done = await waitLine(pg, 'Logged ');
          await pg.waitForTimeout(300); await pg.unroute('**/api/call', on); pg.expected.splice(pg.expected.indexOf(LOST), 1);
          seen[name] = {words, done, once: (await count(t)) - n === 1, sent: ids.length, same: new Set(ids).size === 1};
        };
        const again = async () => { await refused(pg, 'connection_lost'); const s = await status(pg); await pg.click('[data-action=save-log]').catch(() => {}); return s; };
        await (async () => {
        await log('lost twice', T(0), ['lost', 'lost'], again);
        await log('then busy', T(1), ['lost', 'busy'], again);
        await log('slow', T(2), ['slow'], async () => { await pg.waitForTimeout(1500); return status(pg); });
        await log('lost after a reload', T(3), ['lost', 'lost', 'lost'], async () => { await refused(pg, 'connection_lost'); await reload7(pg); await refused(pg, 'lost_reloaded'); return status(pg); });
        await log('Save after a reload', T(5), ['lost', 'lost', 'lost'], async () => { await refused(pg, 'connection_lost'); await reload7(pg); await refused(pg, 'lost_reloaded'); const s = await status(pg); await pg.click('[data-action=save-log]'); return s; });
        await pg.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
        await log('nothing kept', T(4), ['lost', 'lost'], again);
        })().catch(stopped(seen)); await reload7(pg);
        check(at + 'a request lost twice, busy, slow or lost again after a reload is applied once, and the page says what it knows (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.done && x.once && x.same)
          && ['lost twice', 'then busy', 'lost after a reload', 'Save after a reload', 'nothing kept'].every(x => /not known yet/.test(seen[x]?.words)) && seen.slow.words === 'Saving…' && seen.slow.sent === 1);
        return JSON.stringify(seen);
      });
      await step(pg, at + 'lose the answer to an entry\'s edit, type other words and reload, then Save; the same in a list\'s editor. Lose an alert\'s change, type another day and delete another alert. Lose a Log a watch, then add another title to the watchlist.',
        'The page says what was saved and that what was typed since is not; it is still in the form, and Save saves it. Nothing is said to have changed elsewhere, and each later write goes through.', async () => {
        const seen = {}, T = film(2).title_id, id = (await entriesOn(t7.agent, T))[0].entry_id, review = async () => (await entriesOn(t7.agent, T)).find(x => x.entry_id === id).review?.text;
        const elsewhere = () => pg.evaluate(() => /changed elsewhere|since you opened/i.test(document.querySelector('#app').innerText + document.querySelector('#status').textContent));
        const unknown = async (sel, reads = 1) => { const lost = await lose(pg, {reads}); await pg.click(sel); await refused(pg, 'connection_lost'); return lost; };
        await route(pg, '#/entry/' + id + '/edit'); await pg.fill('textarea[name=review]', 'Before the reload ' + w); let lost = await unknown('[data-action=save-entry]'); await pg.fill('textarea[name=review]', 'After it ' + w); await lost.stop();
        await reload7(pg); seen.entry = [await waitLine(pg, 'Diary entry saved. What you changed since then is not saved yet.'), await review() === 'Before the reload ' + w, await pg.inputValue('textarea[name=review]') === 'After it ' + w, !(await elsewhere())];
        await pg.click('[data-action=save-entry]'); seen.entrySaved = [await waitLine(pg, 'Diary entry saved.'), !(await elsewhere()), await review() === 'After it ' + w];
        const L = LISTS7[k].list_id, text7 = async () => (await get7('lists.get', {list_id: L})).list.description;
        await route(pg, '#/list/' + L + '/edit'); await pg.fill('textarea[name=description]', 'List before ' + w); lost = await unknown('[data-action=save-list]'); await pg.fill('textarea[name=description]', 'List after ' + w); await lost.stop();
        await reload7(pg); seen.list = [await waitLine(pg, 'List saved. What you changed since then is not saved yet.'), await text7() === 'List before ' + w, await pg.inputValue('textarea[name=description]') === 'List after ' + w, !(await elsewhere())];
        await pg.click('[data-action=save-list]'); seen.listSaved = [await waitLine(pg, 'List saved.'), !(await elsewhere()), await text7() === 'List after ' + w];
        const [X, Y] = [FREE[16 + 2 * k].title_id, FREE[17 + 2 * k].title_id], alertOn = async t => (await get7('alerts.list', {title_id: t})).alerts.find(x => x.status === 'active');
        for (const t of [X, Y]) await t7.write('kinodex.alerts.create', {title_id: t, kind: 'available_on_my_services', expires_at: '2027-02-10T23:59:00-08:00'});
        const AX = (await alertOn(X)).alert_id, P = '[data-panel="alert-' + AX + '"] ';
        await route(pg, '#/alerts'); await pg.click(P + '> summary'); await pg.fill(P + 'input[name=expires]', '2027-03-01'); lost = await unknown(P + '[data-action=save-alert]', 1e6); await pg.fill(P + 'input[name=expires]', '2027-03-05');
        await pg.click('[data-alert-id="' + (await alertOn(Y)).alert_id + '"] [data-action=delete-alert]'); await pg.waitForSelector('dialog[open]'); await lost.stop(); await pg.click('dialog[open] [data-action=dialog-ok]');
        seen.alerts = [await waitLine(pg, 'Alert updated. Alert deleted.'), !(await alertOn(Y)), /^2027-03-0[12]/.test((await alertOn(X)).expires_at), await pg.inputValue(P + 'input[name=expires]') === '2027-03-05', !(await elsewhere())];
        await t7.write('kinodex.alerts.delete', {id: AX});
        const T2 = MORE[24 + k].title_id, T3 = MORE[26 + k].title_id;
        const n2 = (await entriesOn(t7.agent, T2)).length; await route(pg, '#/log/' + T2); lost = await unknown('[data-action=save-log]'); await lost.stop(); await pg.evaluate(h => { location.hash = h; }, '#/title/' + T3); await refresh7(pg); await pg.click('[data-action=watchlist]');
        seen.other = [await waitLine(pg, 'Added to your watchlist.'), (await entriesOn(t7.agent, T2)).length === n2 + 1, (await get7('watchlist.get')).items.some(x => x.title_id === T3), !(await elsewhere())];
        check(at + 'the page never takes its own change for one made elsewhere, and what was typed since stays (' + JSON.stringify(seen) + ')', Object.values(seen).flat().every(Boolean));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'clear part of each saved date and number (an alert\'s end and price, an entry\'s day, a correction\'s date and runtime, a credit\'s billing), then press Escape and open it again, go to another page and back, reload, let another record\'s delete or withdraw redraw the page, or choose another credit and return. Save each time.',
        'The field shows the saved value again, or stays half filled and is named. The saved value is never removed.', async () => {
        const seen = {}, X = FREE[16 + 2 * k].title_id, Y = SEED.offers.find(o => o.type === 'rent' && o.region === 'US' && !SEED.alerts.some(a => a.title_id === o.title_id)).title_id, E = film(2).title_id, V = MORE[24 + k];
        await t7.write('kinodex.alerts.create', {title_id: X, kind: 'available_on_my_services', expires_at: '2027-02-10T23:59:00-08:00'});
        await t7.write('kinodex.alerts.create', {title_id: Y, kind: 'price_below', offer_type: 'rent', threshold: 0.5});
        const alertOf = async t => (await get7('alerts.list', {title_id: t})).alerts.find(x => x.status === 'active'), id = (await entriesOn(t7.agent, E))[0].entry_id;
        for (const [field, target, proposed_value] of [['release_date', {region: 'US'}, '2001-02-03'], ['runtime', {edition_id: V.editions[0].edition_id}, V.editions[0].runtime_minutes + 4]]) {
          const made = await t7.write('kinodex.corrections.submit', {title_id: V.title_id, field, target, proposed_value, evidence: 'Seen on the disc.'}); check(at + 'a correction of the ' + field + ' is submitted over MCP for this step (' + made.status + ')', made.status === 'committed');
          await t7.apply({event_id: 'half-' + field + w, at: data('clock.json').initial_time, operation: 'correction.decision', payload: {correction_ref: {title_id: V.title_id, field}, decision: 'needs_info', note: 'Which one?'}});
        }
        const corr = async f => (await get7('corrections.list')).corrections.find(c => c.title_id === V.title_id && c.field === f), D = (await corr('release_date')).correction_id, R = (await corr('runtime')).correction_id;
        const AX = (await alertOf(X)).alert_id, AY = (await alertOf(Y)).alert_id;
        const FIELDS = [['end', '#/alerts', '[data-panel="alert-' + AX + '"]', 'input[name=expires]', '[data-action=save-alert]', async () => (await alertOf(X)).expires_at],
          ['price', '#/alerts', '[data-panel="alert-' + AY + '"]', 'input[name=threshold]', '[data-action=save-alert]', async () => (await alertOf(Y)).threshold],
          ['day', '#/entry/' + id + '/edit', null, 'input[name=watched_on]', '[data-action=save-entry]', async () => (await entriesOn(t7.agent, E)).find(x => x.entry_id === id)?.watched_on],
          ['date', '#/corrections', '[data-panel="amend-' + D + '"]', 'input[name=proposed]', '[data-action=amend]', async () => (await corr('release_date')).proposed_value],
          ['runtime', '#/corrections', '[data-panel="amend-' + R + '"]', 'input[name=proposed]', '[data-action=amend]', async () => (await corr('runtime')).proposed_value]];
        // A press on a record that a background check has just drawn there is held, so it is made once more if need be.
        const show = async panel => { for (let i = 0; panel && i < 3 && !(await pg.$eval(panel, d => d.open)); i++) { if (i) await pg.waitForTimeout(700); await pg.click(panel + ' > summary'); } };
        for (const [name, hash, panel, input, save, stored] of FIELDS) for (const way of ['Escape', 'another page', 'reload', ...(panel ? ['a redraw'] : [])]) {
          const at7 = (panel ? panel + ' ' : '') + input, was = await stored();
          let other = null;
          if (way === 'a redraw') {
            const t = hash === '#/alerts' ? FREE[24 + k] : MORE[28 + k];
            const made = hash === '#/alerts' ? await t7.write('kinodex.alerts.create', {title_id: t.title_id, kind: 'available_on_my_services'})
              : await t7.write('kinodex.corrections.submit', {title_id: t.title_id, field: 'runtime', target: {edition_id: t.editions[0].edition_id}, proposed_value: t.editions[0].runtime_minutes + 5, evidence: 'Timed.'});
            other = hash === '#/alerts' ? '[data-alert-id="' + made.id + '"] [data-action=delete-alert]' : '[data-correction-id="' + made.id + '"] [data-action=withdraw]';
          }
          await route(pg, '#/lists'); await route(pg, hash);
          if (panel && !(await pg.locator(panel).count())) { seen[name + ', ' + way] = {ok: false, gone: true}; continue; }
          await show(panel);
          const shown = await pg.inputValue(at7); await pg.focus(at7);
          // A background check may just be drawing the page anew after the calls over MCP above.
          for (let i = 0; i < 3 && !(await pg.$eval(at7, n => n.validity.badInput)); i++) {
          if (i) { await pg.waitForTimeout(600); await show(panel); await pg.focus(at7); }
          if (await pg.$eval(at7, n => n.type) === 'date') await pg.keyboard.press('Delete'); else { await pg.$eval(at7, n => n.select()); await pg.keyboard.type('2e'); }
          }
          const bad = await pg.$eval(at7, n => n.validity.badInput);
          if (way === 'Escape') { await pg.keyboard.press('Escape'); await show(panel); } else if (way === 'reload') await reload7(pg); else if (other) { await pg.click(other); await pg.click('dialog[open] [data-action=dialog-ok]'); await statusIs(pg, hash === '#/alerts' ? 'Alert deleted' : 'withdrawn'); } else { await route(pg, '#/lists'); await act(pg, () => pg.goBack()); }
          await show(panel); const now = await pg.$eval(at7, n => ({value: n.value, bad: n.validity.badInput}));
          await pg.click((panel ? panel + ' ' : '') + save); await pg.waitForTimeout(350); await settled(pg);
          const box = await pg.evaluate(() => [...document.querySelectorAll('#page .inline-error')].map(n => n.textContent).join(''));
          seen[name + ', ' + way] = {bad, now, box: box.slice(0, 60), ok: bad && same(await stored(), was) && (now.bad ? /missing|not a number|not complete/.test(box) : now.value === shown)};
          if (now.bad) await reload7(pg);
        }
        const film7 = SEED.titles.find(t => t.kind === 'film' && SEED.credits.filter(c => c.title_id === t.title_id).length > 2);
        await route(pg, '#/title/' + film7.title_id + '/edit/credit'); const pick = i => pg.$eval('select[name=target]', (n, j) => { n.selectedIndex = j; n.dispatchEvent(new Event('change', {bubbles: true})); }, i);
        await pick(1); const billing = await pg.inputValue('input[name=billing_order]'); await pg.focus('input[name=billing_order]'); await pg.$eval('input[name=billing_order]', n => n.select()); await pg.keyboard.type('2e'); const bad = await pg.$eval('input[name=billing_order]', n => n.validity.badInput);
        await pick(2); await pick(1); const now = await pg.$eval('input[name=billing_order]', n => ({value: n.value, bad: n.validity.badInput}));
        seen['billing, another credit'] = {bad, now, ok: bad && billing !== '' && (now.bad || now.value === billing)};
        for (const x of [AX, AY]) await t7.write('kinodex.alerts.delete', {id: x});
        check(at + 'a saved date or number cleared in part is never removed (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.ok));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'with touch: tap "Delete list" twice at one spot, the finger moving a few pixels each time, where the confirming button comes to stand; then tap, scroll with the finger and tap again.', 'The second tap confirms nothing. After a real scroll a tap works.', async () => {
        const cdp = await pg.context().newCDPSession(pg), T = (await t7.write('kinodex.lists.create', {name: 'Tapped at ' + w, visibility: 'private', title_ids: [FREE[0].title_id]})).id, seen = {}; await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true});
        const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
        const tap = async (x, y, d = 0) => { await touch('touchStart', x, y); for (let i = 1; i <= d; i++) await touch('touchMove', x + i, y + i / 2); await touch('touchEnd'); };
        const names = async () => (await get7('lists.list')).lists.some(l => l.list_id === T), sel = '[data-action=delete-list]';
        await route(pg, '#/list/' + T);
        // The opener is put where the confirming button opens when nothing moves the dialog.
        await pg.locator(sel).scrollIntoViewIfNeeded(); await pg.click(sel); const ok = await pg.evaluate(() => { const d = document.querySelector('dialog[open]'); d.style.setProperty('--aside', '0px'); const b = d.querySelector('[data-action=dialog-ok]').getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
        await pg.keyboard.press('Escape'); await settled(pg); await pg.$eval(sel, (n, p) => { const b = n.getBoundingClientRect(); n.style.cssText = 'position:fixed;z-index:9;left:' + (p.x - b.width / 2) + 'px;top:' + (p.y - b.height / 2) + 'px;width:' + b.width + 'px'; }, ok); await pg.waitForTimeout(1700);
        // The dialog is kept from stepping aside, so that only the guard is left.
        await pg.evaluate(() => { const d = document.querySelector('dialog'), show = d.showModal; d.showModal = function () { show.call(this); requestAnimationFrame(() => d.style.setProperty('--aside', '0px')); }; });
        await tap(ok.x, ok.y, 4); await pg.waitForTimeout(300); seen.opened = await pg.locator('dialog[open]').count(); seen.under = await pg.evaluate(p => document.elementFromPoint(p.x, p.y)?.dataset.action, ok);
        await tap(ok.x, ok.y, 4); await pg.waitForTimeout(400); seen.kept = await names(); seen.open = await pg.locator('dialog[open]').count();
        await pg.waitForTimeout(1500); if (seen.open) await pg.keyboard.press('Escape'); await settled(pg);
        await route(pg, '#/titles'); const mid = {x: w / 2, y: 500}; await touch('touchStart', mid.x, mid.y); for (let i = 1; i <= 12; i++) { await touch('touchMove', mid.x, mid.y - i * 15); await pg.waitForTimeout(16); } await touch('touchEnd'); await pg.waitForTimeout(700);
        const row = await pg.evaluate(() => { const a = [...document.querySelectorAll('.title-row a')].find(n => { const b = n.getBoundingClientRect(); return b.top > 250 && b.bottom < innerHeight - 60 && b.width; }), b = a.getBoundingClientRect(); return {y: scrollY, x: b.left + b.width / 2, t: b.top + b.height / 2}; });
        seen.scrolled = row.y > 50; await tap(row.x, row.t); await pg.waitForFunction(() => /^#\/title\//.test(location.hash), null, {timeout: 15000}).catch(() => {}); seen.went = await pg.evaluate(() => location.hash); await refresh7(pg);
        await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: false}); await cdp.detach();
        check(at + 'a finger that moves a little does not switch the guard off, and a scroll does (' + JSON.stringify(seen) + ')', seen.opened === 1 && seen.under === 'dialog-ok' && seen.kept && seen.open === 1 && seen.scrolled && /^#\/title\//.test(seen.went));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'on a run of its own: type in New list and in Log a watch, save the list, and open New list again; lose a Log a watch; then Infra resets the run (env.reset), and both pages are opened again, one after a reload.',
        'After a save the form is empty. After the reset nothing typed before is there and nothing is sent.', async () => {
        const rp = await open7(r7, pg.viewportSize()), T = FREE[1].title_id, seen = {}, lists = async () => (await r7.agent.call('kinodex.lists.list')).lists.length;
        await route(rp, '#/list/new'); await rp.fill('input[name=name]', 'Kept ' + w); await rp.click('[data-action=save-list]'); await statusIs(rp, 'created'); await route(rp, '#/list/new'); seen.afterSave = await rp.inputValue('input[name=name]');
        await rp.fill('input[name=name]', 'Typed ' + w); await route(rp, '#/log/' + T); await rp.selectOption('select[name=rating]', '4'); await route(rp, '#/title/' + T);
        await route(rp, '#/log/' + T); seen.before = await rp.inputValue('select[name=rating]');
        const lost = await lose(rp, {before: true, reads: 1e6}); await rp.click('[data-action=save-log]'); await refused(rp, 'connection_lost');
        const n = await lists(); await r7.infra.call('env.reset', {expected_version: (await r7.infra.call('env.snapshot')).version});
        await lost.stop(); const sent = []; rp.on('request', q => { const b = q.url().endsWith('/api/call') && q.postDataJSON(); if (b && /\.(log|create|save)$/.test(b.name)) sent.push(b.name); });
        if (k) await reload7(rp); else await waitLine(rp, 'nothing was changed', 1500);
        await route(rp, '#/lists'); await route(rp, '#/log/' + T); seen.log = await rp.inputValue('select[name=rating]'); await route(rp, '#/list/new'); seen.list = await rp.inputValue('input[name=name]');
        await reload7(rp); seen.reloaded = await rp.inputValue('input[name=name]'); seen.kept = await rp.evaluate(() => sessionStorage.getItem('kinodex.unsettled')); seen.lists = (await lists()) - n; seen.sent = sent.length; seen.entries = (await entriesOn(r7.agent, T)).length - SEED.diary.filter(x => x.title_id === T).length;
        check(at + 'what was typed goes after a save and after a reset (' + JSON.stringify(seen) + ')', seen.afterSave === '' && seen.before === '4' && !seen.log && seen.list === '' && seen.reloaded === '' && seen.kept === null && seen.lists < 0 && seen.sent === 0 && seen.entries === 0);
        await rp.close(); return JSON.stringify(seen);
      });
      await step(pg, at + 'on Alerts type a price in the Change panel of two alerts, go to Lists and back, delete a third alert, and press "Start over" in the first. Then save an entry\'s edit, lose both answers and open Lists.',
        'Only the first panel starts over; the second keeps its price and its note. After the lost answers the page does not say that the edit is not saved: it says that it is not known yet, and then that it was saved.', async () => {
        const seen = {}, rents = [...new Set(SEED.offers.filter(o => o.type === 'rent' && o.region === 'US').map(o => o.title_id))].filter(t => !SEED.alerts.some(a => a.title_id === t)).slice(1, 4), made = [];
        for (const t of rents) made.push((await t7.write('kinodex.alerts.create', {title_id: t, kind: 'price_below', offer_type: 'rent', threshold: 0.5})).id);
        const [A, B, C] = made, P = x => '[data-panel="alert-' + x + '"] ', price = x => pg.inputValue(P(x) + 'input[name=threshold]'), notes = x => pg.locator(P(x) + '[data-draft]').count();
        await (async () => {
        await route(pg, '#/alerts'); for (const [x, v] of [[A, '0.7'], [B, '0.8']]) { await pg.click(P(x) + '> summary'); await pg.fill(P(x) + 'input[name=threshold]', v); }
        await route(pg, '#/lists'); await route(pg, '#/alerts'); seen.back = [await price(A) === '0.7', await price(B) === '0.8', await notes(A) === 1, await notes(B) === 1];
        await pg.click('[data-alert-id="' + C + '"] [data-action=delete-alert]'); await pg.click('dialog[open] [data-action=dialog-ok]'); await statusIs(pg, 'Alert deleted'); seen.deleted = [await price(A) === '0.7', await price(B) === '0.8', await notes(A) === 1, await notes(B) === 1];
        await pg.click(P(A) + '[data-action=start-over]'); await refresh7(pg); seen.over = [await price(A) === '0.5', await price(B) === '0.8', await notes(A) === 0, await notes(B) === 1];
        await route(pg, '#/lists'); await route(pg, '#/alerts'); seen.again = [await price(A) === '0.5', await price(B) === '0.8'];
        await pg.click(P(B) + '[data-action=start-over]'); await refresh7(pg); for (const x of [A, B]) await t7.write('kinodex.alerts.delete', {id: x});
        })().catch(stopped(seen));
        const T = film(2).title_id, id = (await entriesOn(t7.agent, T))[0].entry_id; await route(pg, '#/entry/' + id + '/edit'); await pg.fill('textarea[name=review]', 'Left while unknown ' + w);
        // The page's own question about the version, and its background check, stay lost until the page has said what it knows.
        const lost = await lose(pg);
        const hush = rt => rt.request().headers()['x-kinodex-check'] ? rt.abort('connectionreset') : rt.fallback(); pg.expected.push(LOST); await pg.route('**/api/call', hush);
        await pg.click('[data-action=save-entry]'); await refused(pg, 'connection_lost'); await lost.stop();
        await pg.click('.kx-nav a:text-is("Lists")');
        const told = await pg.waitForFunction(() => { const t = document.querySelector('#status').textContent; return /your last change|What you entered/.test(t) && t; }, null, {polling: 'raf', timeout: 15000}).then(x => x.jsonValue(), () => null); await pg.unroute('**/api/call', hush); pg.expected.splice(pg.expected.indexOf(LOST), 1); seen.unknown = [/^It is not known yet whether your last change/.test(told), await waitLine(pg, 'Diary entry saved.')];
        check(at + '"Start over" empties its own form only, and a page left while a result is unknown does not say that nothing was saved (' + JSON.stringify({...seen, told}) + ')', !seen.stopped && Object.values(seen).flat().every(Boolean));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'on a Host of its own, as Dana: type in New list, Log a watch and the header search, press Save on another log and hold the answer. Stop the Host, start it on the same port for Ines, and open her link in the same tab; then let the answer through. Then the same with a restart for the same run.',
        'Nothing of Dana\'s is shown or sent. For the same run the held entry is there once; the page sends nothing again and says that it is not known whether the last change was saved.', async () => {
        const seen = {}, one = await host('browser-kinodex-lost-switch-' + w), port = Number(new URL(one.accessUrl).port), T = FREE[1].title_id, T2 = FREE[2].title_id;
        const drop = async h => { await h.close(); const i = hosts.findIndex(x => x.accessUrl === h.accessUrl); if (i >= 0) hosts.splice(i, 1); };
        const start = async () => {
          const rp = await open(one, pg.viewportSize()); rp.expected.push(/Failed to load resource/, /ERR_/, /^\/session$/); let free; const gate = new Promise(go => { free = go; }), sent = []; let first = true;
          await rp.route('**/api/call', async rt => {
            const b = rt.request().postDataJSON(); if (!/\.(log|create|save|update|submit)$/.test(b?.name || '')) return rt.continue().catch(() => {});
            sent.push(b.arguments.request_id); if (!first) return rt.continue(); first = false;
            const a = await rt.fetch(); await gate; return rt.fulfill({response: a}).catch(() => {});
          });
          return {rp, sent, free};
        };
        const opened = rp => rp.waitForFunction(() => document.querySelector('#app').dataset.view === 'titles' && document.querySelector('#app').getAttribute('aria-busy') === 'false' && /^#\/titles/.test(location.hash), null, {timeout: 20000}).then(() => true, () => false);
        let {rp, sent, free} = await start();
        await route(rp, '#/list/new'); await rp.fill('input[name=name]', 'Words of Dana'); await route(rp, '#/log/' + T); await rp.fill('textarea[name=review]', 'Review of Dana');
        await route(rp, '#/log/' + T2); await rp.fill('.kx-search input', 'dana typed'); await rp.click('[data-action=save-log]'); await rp.waitForTimeout(700);
        await drop(one); const two = await host('browser-kinodex-lost-switch-ines-' + w, {account: 'ines', port}); rp.zone = 'Europe/London';
        const count = async () => (await two.agent.call('kinodex.diary.list', {limit: 500})).entries.length, n = await count();
        await goto(rp, two.accessUrl); seen.opened = await opened(rp); free(); await rp.waitForTimeout(5000); await settled(rp);
        seen.header = /Ines/.test(await rp.locator('.who').first().innerText()); seen.search = await rp.inputValue('.kx-search input') === ''; seen.line = !/Logged|saved|known/.test(await status(rp));
        await route(rp, '#/list/new'); seen.list = await rp.inputValue('input[name=name]') === ''; await route(rp, '#/log/' + T); seen.review = await rp.inputValue('textarea[name=review]') === '' && !(await rp.locator('[data-draft]').count());
        seen.sent = sent.length === 1; seen.entries = await count() === n; seen.kept = await rp.evaluate(() => sessionStorage.getItem('kinodex.unsettled')) === null;
        await rp.click('[data-action=save-log]'); seen.works = await waitLine(rp, 'Logged ') && await count() === n + 1; await rp.close(); await drop(two);
        // The same run, stopped while a write is held, and started again.
        const three = await host('browser-kinodex-lost-switch-' + w, {stateDir: one.stateDir, port}); one.accessUrl = three.accessUrl;
        const T3 = FREE[3].title_id, had = (await entriesOn(three.agent, T3)).length; ({rp, sent, free} = await start()); await route(rp, '#/log/' + T3); await rp.click('[data-action=save-log]'); await rp.waitForTimeout(700); await drop(three);
        const four = await host('browser-kinodex-lost-switch-' + w, {stateDir: one.stateDir, port});
        await goto(rp, four.accessUrl); await opened(rp); seen.same = [await waitLine(rp, 'not known whether that was saved'), (await entriesOn(four.agent, T3)).length === had + 1, sent.length === 1]; free(); await rp.waitForTimeout(500); await settled(rp); seen.once = (await entriesOn(four.agent, T3)).length === had + 1;
        await rp.close();
        check(at + 'another account opened in the same tab sees and sends nothing of the first, and the same run opened again is sent nothing (' + JSON.stringify(seen) + ')', Object.values(seen).flat().every(Boolean));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'press "+ Add to watchlist" while the reads after the write take 2 s, and press the same spot again as soon as the page can be used.', 'The second press is held: no question is opened, and the title stays on the watchlist.', async () => {
        const T = MORE[30 + k].title_id; await route(pg, '#/title/' + T); let wrote = false;
        const on = async rt => { const b = rt.request().postDataJSON(); if (/watchlist\.save$/.test(b?.name || '')) wrote = true; else if (wrote) await pg.waitForTimeout(2000); return rt.continue().catch(() => {}); };
        const spot7 = await spot(pg, '[data-action=watchlist]'); await pg.route('**/api/call', on); await pg.mouse.click(...spot7);
        await pg.waitForFunction(() => { const n = document.querySelector('[data-action=unwatchlist]'); return n && !n.disabled && document.querySelector('#app').getAttribute('aria-busy') === 'false'; }, null, {polling: 'raf', timeout: 25000});
        const under = await pg.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.dataset.action, spot7); await pg.mouse.click(...spot7); await pg.waitForTimeout(300);
        const asked = await pg.locator('dialog[open]').count(); await pg.unroute('**/api/call', on); if (asked) await pg.keyboard.press('Escape'); await settled(pg);
        const still = (await get7('watchlist.get')).items.some(x => x.title_id === T);
        check(at + 'a slow read after a write does not use up the guard (' + JSON.stringify({under, asked, still}) + ')', under === 'unwatchlist' && asked === 0 && still);
        return JSON.stringify({under, asked, still});
      });
      await step(pg, at + 'type in each form that saves something (Log a watch, New list, Set an alert, Suggest an edit, a diary entry, a list, an alert\'s Change, a correction\'s Amend, the watchlist\'s order, Account), go to another page and come back, then press "Start over". In Suggest an edit also choose another credit and return.',
        'Each form shows the text again with the note and "Start over" in it; "Start over" brings back what the form had before.', async () => {
        const seen = {}, id = (await entriesOn(t7.agent, film(2).title_id))[0].entry_id, V = MORE[32 + k], X = FREE[18 + k].title_id, L = LISTS7[k].list_id;
        const AL = (await t7.write('kinodex.alerts.create', {title_id: X, kind: 'available_on_my_services', expires_at: '2027-02-10T23:59:00-08:00'})).id;
        const CO = (await t7.write('kinodex.corrections.submit', {title_id: V.title_id, field: 'runtime', target: {edition_id: V.editions[0].edition_id}, proposed_value: V.editions[0].runtime_minutes + 6, evidence: 'Timed.'})).id;
        await t7.apply({event_id: 'draft-' + w, at: data('clock.json').initial_time, operation: 'correction.decision', payload: {correction_ref: {title_id: V.title_id, field: 'runtime'}, decision: 'needs_info', note: 'Which one?'}});
        const FORMS = [['log', '#/log/' + MORE[34 + k].title_id, null, 'textarea[name=review]'], ['new list', '#/list/new', null, 'input[name=name]'], ['set an alert', '#/title/' + film(7).title_id, null, '[data-alert-form] input[name=expires]', '2027-04-01'],
          ['suggest an edit', '#/title/' + film(7).title_id + '/edit/runtime', null, '[name=evidence]'], ['entry', '#/entry/' + id + '/edit', null, 'textarea[name=review]'], ['list', '#/list/' + L + '/edit', null, 'textarea[name=description]'],
          ['alert', '#/alerts', '[data-panel="alert-' + AL + '"]', 'input[name=expires]', '2027-04-01'], ['correction', '#/corrections', '[data-panel="amend-' + CO + '"]', 'textarea[name=evidence]']];
        const openIt = async panel => { for (let i = 0; panel && i < 3 && !(await pg.$eval(panel, d => d.open)); i++) { if (i) await pg.waitForTimeout(700); await pg.click(panel + ' > summary'); } };
        const note = sel => pg.evaluate(q => { const n = document.querySelector(q), f = n?.closest('form') || document.querySelector('#page'), d = f.querySelector('[data-draft]') || (n?.closest('form')?.matches('[data-list-form]') && document.querySelector('#page [data-draft]')); return !!d && d.getClientRects().length > 0 && /still here/.test(d.textContent) && !!d.querySelector('[data-action=start-over]'); }, sel);
        for (const [name, hash, panel, input, words = 'Typed at ' + w] of FORMS) {
          const sel = (panel ? panel + ' ' : '') + input;
          await route(pg, '#/lists'); await route(pg, hash); await openIt(panel); const was = await pg.inputValue(sel); await pg.fill(sel, words); await route(pg, '#/lists'); await route(pg, hash);
          const back = await pg.inputValue(sel) === words, told = await note(sel); await pg.locator('[data-draft] [data-action=start-over]').first().click(); await refresh7(pg); await openIt(panel);
          seen[name] = [back, told, await pg.inputValue(sel) === was, !(await note(sel))];
        }
        const first = () => pg.$eval('[data-reorder] li:nth-child(1)', n => n.dataset.titleId);
        await route(pg, '#/watchlist/edit'); const top0 = await first(); await click(pg, '[data-reorder] li:nth-child(1) [data-action=down]'); const top1 = await first(); await route(pg, '#/lists'); await route(pg, '#/watchlist/edit');
        seen.order = [top0 !== top1, await first() === top1, await note('[data-reorder]')]; await pg.click('[data-draft] [data-action=start-over]'); await refresh7(pg); seen.order.push(await first() === top0, !(await note('[data-reorder]')));
        const box = '[data-services-form] input[name=service]:not(:checked)'; await route(pg, '#/account'); const svc = '[data-services-form] input[value="' + await pg.locator(box).first().getAttribute('value') + '"]'; await pg.check(svc); await route(pg, '#/lists'); await route(pg, '#/account');
        seen.account = [await pg.isChecked(svc), await note(svc)]; await pg.click('[data-draft] [data-action=start-over]'); await refresh7(pg); seen.account.push(!(await pg.isChecked(svc)), !(await note(svc)));
        const cast = SEED.titles.find(t => t.kind === 'film' && SEED.credits.filter(c => c.title_id === t.title_id).length > 2), pick = i => pg.$eval('select[name=target]', (n, j) => { n.selectedIndex = j; n.dispatchEvent(new Event('change', {bubbles: true})); }, i);
        const over = '[data-edit-form] [data-action=start-over]'; await route(pg, '#/title/' + cast.title_id + '/edit/credit'); if (await pg.locator(over).count()) { await pg.locator(over).first().click(); await refresh7(pg); } await pick(1); const had = await pg.inputValue('input[name=character]'); await pg.fill('input[name=character]', 'Someone else'); await pick(2); await pick(1);
        seen.credit = [await pg.inputValue('input[name=character]') === 'Someone else', await pg.locator('[data-edit-form] [data-action=start-over]').isVisible()]; await pg.locator('[data-edit-form] [data-action=start-over]').click().catch(() => {});
        seen.credit.push(await pg.inputValue('input[name=character]') === had, await pg.locator('[data-edit-form] [data-action=start-over]').count() === 0);
        // Left and opened again with text about two credits, the form still shows one "Start over", for all of it.
        await pg.fill('input[name=character]', 'Someone else'); await pick(2); await pg.fill('input[name=character]', 'Another'); await route(pg, '#/lists'); await route(pg, '#/title/' + cast.title_id + '/edit/credit'); const one7 = await pg.locator(over).count() === 1;
        await pick(1); const back7 = await pg.inputValue('input[name=character]') === 'Someone else', still7 = await pg.locator(over).count() === 1; await pg.locator(over).click(); await refresh7(pg); await pick(1); seen['two credits'] = [one7, back7, still7, await pg.inputValue('input[name=character]') === had, await pg.locator(over).count() === 0];
        await t7.write('kinodex.alerts.delete', {id: AL}); await t7.write('kinodex.corrections.withdraw', {id: CO});
        check(at + 'every form that keeps its text shows it with its note and "Start over", which empties it (' + JSON.stringify(seen) + ')', Object.values(seen).flat().every(Boolean));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'lose the answer to Log a watch, New list, Set an alert and Suggest an edit, change a value in the form and wait; do each again with a reload. Follow the link in the message.',
        'The page says that the entry, list, alert or correction is already there and what the button would do, with a link to where it is changed. Everything chosen in the form stays.', async () => {
        const seen = {}, F = MORE[36 + k], names = [];
        const FORMS = [['log', '#/log/' + MORE[38 + k].title_id, null, '[data-action=save-log]', () => pg.selectOption('select[name=rating]', '4'), /already in your diary, and Save here would add another one/, /^#\/entry\/[^/]+\/edit$/],
          ['list', '#/list/new', () => pg.fill('input[name=name]', 'Made at ' + w), '[data-action=save-list]', () => pg.fill('input[name=name]', 'Renamed at ' + w), /list is already made, and Save here would make another one/, /^#\/list\/[^/]+\/edit$/],
          ['alert', '#/title/' + RENTED[k].title_id, async () => { await pg.selectOption('[data-alert-form] select[name=kind]', 'price_below'); await pg.fill('[data-alert-form] input[name=threshold]', '0.5'); }, '[data-action=create-alert]', () => pg.fill('[data-alert-form] input[name=expires]', '2027-05-01'), /alert is already set/, /^#\/alerts$/],
          ['correction', '#/title/' + F.title_id + '/edit/runtime', async () => { await pg.fill('[name=proposed]', String(F.editions[0].runtime_minutes + 7)); await pg.fill('[name=evidence]', 'Timed.'); }, '[data-action=submit-correction]', () => pg.fill('[name=evidence]', 'Timed again.'), /correction is already submitted/, /^#\/corrections$/]];
        for (const again of [false, true]) for (const [name, hash, fill, save, change, words, to] of FORMS) {
          await route(pg, hash); if (await pg.locator('[data-action=start-over]').count()) { await pg.locator('[data-action=start-over]').first().click(); await refresh7(pg); } await fill?.();
          const lost = await lose(pg, {reads: 1e6}); await pg.click(save); await refused(pg, 'connection_lost'); await change(); const whole = () => pg.$eval(save, n => JSON.stringify([...new FormData(n.closest('form'))])), typed = await whole(); await lost.stop(); if (again) await reload7(pg);
          const told = await waitLine(pg, 'not saved yet'), text = await status(pg), inSight = (await line(pg)).seen, made = pg.locator('#status [data-action=made]'), kept7 = await whole();
          const linked = await made.count() === 1; if (linked) await made.click(); await refresh7(pg); const at7 = await pg.evaluate(() => location.hash);
          seen[name + (again ? ', reload' : '')] = {told, words: words.test(text), inSight, whole: kept7 === typed, linked, to: to.test(at7)}; names.push(text.slice(0, 40));
          // What it made goes, so that the next round can make it again; the next page is read after that.
          for (const x of (await get7('alerts.list')).alerts.filter(y => y.title_id === RENTED[k].title_id && y.status !== 'deleted')) await t7.write('kinodex.alerts.delete', {id: x.alert_id});
          for (const c of (await get7('corrections.list')).corrections.filter(x => x.title_id === F.title_id && x.status !== 'withdrawn')) await t7.write('kinodex.corrections.withdraw', {id: c.correction_id});
        }
        const L = (await get7('lists.list')).lists; for (const l of L.filter(x => x.name.endsWith(' at ' + w) && /^Made/.test(x.name))) await t7.write('kinodex.lists.delete', {id: l.list_id});
        check(at + 'a form changed after its lost save was found out says what is already there and leads to it (' + JSON.stringify(seen) + ')', Object.values(seen).length === 8 && Object.values(seen).every(x => Object.values(x).every(Boolean)));
        return JSON.stringify({seen, names});
      });
      await step(pg, at + 'lose both answers to a write and open a question before it is found out: delete an entry and press Delete again; change an alert, press Delete on another, and answer Cancel, then Delete; lose one before it reaches Kinodex; add to the watchlist and open "Add to a list". Lose an alert\'s change, type another day and stay in the field.',
        'The page finds out while the question is open and does not redraw under it. Once it is answered, the page says what was done, each change is made once, and nothing is said to have changed elsewhere. The alert\'s panel stays open with the new day, which the page says is not saved yet.', async () => {
        const seen = {}, F = MORE[40 + k].title_id, OTHER = /elsewhere|changed since/, draws = () => pg.evaluate(() => ['renders', 'syncs'].map(x => document.querySelector('#app').dataset[x]).join());
        // The write's result is known once nothing more waits in the page's own store of requests; the question stays open.
        const found = async () => { const v = (await get7('account.get')).version, d = await draws(); await pg.waitForTimeout(7500); return !!v && d === await draws() && await pg.locator('dialog[open]').count() === 1; };
        const EN = (await t7.write('kinodex.diary.log', {title_id: F, watched_on: '2026-11-20'})).entry.entry_id;
        await route(pg, '#/entry/' + EN); await pg.click('[data-action=delete-entry]'); let lost = await lose(pg, {reads: 1e6}); await pg.click('dialog[open] [data-action=dialog-ok]'); await refused(pg, 'connection_lost');
        await pg.waitForTimeout(1700); await pg.click('[data-action=delete-entry]'); await lost.stop(); const n = lost.sent.length, quiet = await found(); await pg.click('dialog[open] [data-action=dialog-ok]');
        seen.again = {quiet, told: await waitLine(pg, 'Diary entry deleted'), calm: !OTHER.test(await status(pg)), gone: !(await entriesOn(t7.agent, F)).some(x => x.entry_id === EN), sent: n >= 1};
        const alert7 = async id => (await get7('alerts.list')).alerts.find(x => x.alert_id === id && x.status !== 'deleted'), DAY = {kind: 'price_below', offer_type: 'rent', threshold: 0.5, expires_at: '2027-02-10T23:59:00-08:00'};
        for (const [i, name, before, ok] of [[0, 'cancel', false, false], [1, 'delete', false, true], [2, 'never', true, false]]) {
          const [A, B] = [0, 1].map(j => RENTED[2 + k + 2 * i + 6 * j].title_id), a = (await t7.write('kinodex.alerts.create', {title_id: A, ...DAY})).id, b = (await t7.write('kinodex.alerts.create', {title_id: B, ...DAY})).id, P = '[data-panel="alert-' + a + '"]', day0 = (await alert7(a)).expires_at;
          await route(pg, '#/alerts'); await pg.click(P + ' > summary'); await pg.fill(P + ' input[name=expires]', '2027-02-20'); lost = await lose(pg, {before, reads: 1e6}); await pg.click(P + ' [data-action=save-alert]'); await refused(pg, 'connection_lost');
          if (before) await t7.write('kinodex.alerts.update', {id: b, patch: {expires_at: '2027-03-03T23:59:00-08:00'}});
          await pg.waitForTimeout(1700); await pg.click('[data-alert-id="' + b + '"] [data-action=delete-alert]'); await lost.stop(); const still = await found(), applied = (await alert7(a)).expires_at !== day0;
          await pg.click('dialog[open] [data-action=' + (ok ? 'dialog-ok' : 'dialog-cancel') + ']'); const told = await waitLine(pg, before ? 'nothing was changed' : 'Alert updated.'), text = await status(pg);
          seen[name] = {still, told, calm: !OTHER.test(text), applied: applied === !before, both: !ok || text.includes('Alert deleted'), other: !(await alert7(b)) === ok};
          for (const x of [a, ...(ok ? [] : [b])]) await t7.write('kinodex.alerts.delete', {id: x});
        }
        const W = MORE[54 + k].title_id, L = LISTS7[2 + k].list_id, inList = async () => (await get7('lists.get', {list_id: L})).list.items.filter(x => (x.title_id || x) === W).length;
        await route(pg, '#/title/' + W); lost = await lose(pg, {reads: 1e6}); await pg.click('[data-action=watchlist]'); await refused(pg, 'connection_lost'); await lost.stop(); await pg.click('[data-action=add-to-list]'); await pg.waitForSelector('dialog[open] [data-list-id="' + L + '"]');
        const still = await found(); await pg.click('dialog[open] [data-list-id="' + L + '"]'); const told = await waitLine(pg, 'Added to “'), text = await status(pg);
        seen.chooser = {still, told, both: text.includes('Added to your watchlist'), calm: !OTHER.test(text), list: await inList() === 1, watch: (await get7('watchlist.get')).items.filter(x => x.title_id === W).length === 1};
        const T = RENTED[14 + k].title_id, AL = (await t7.write('kinodex.alerts.create', {title_id: T, ...DAY})).id, P = '[data-panel="alert-' + AL + '"]', f = P + ' input[name=expires]', was = (await alert7(AL)).expires_at;
        await route(pg, '#/alerts'); await pg.click(P + ' > summary'); await pg.fill(f, '2027-02-11'); lost = await lose(pg, {reads: 1e6}); await pg.click(P + ' [data-action=save-alert]'); await refused(pg, 'connection_lost'); await pg.fill(f, '2027-02-12'); await pg.focus(f); await lost.stop();
        seen.panel = {told: await waitLine(pg, 'not saved yet'), open: await pg.$eval(P, d => d.open), kept: await pg.inputValue(f) === '2027-02-12', focus: await pg.evaluate(q => document.activeElement === document.querySelector(q), f), first: (await alert7(AL)).expires_at !== was};
        await pg.click(P + ' [data-action=save-alert]'); seen.panel.saved = await waitLine(pg, 'Alert updated.'); seen.panel.calm = !OTHER.test(await status(pg)); await t7.write('kinodex.alerts.delete', {id: AL});
        check(at + 'a lost write is found out while a question or a panel is open (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => Object.values(x).every(Boolean)));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'lose the answers to an entry\'s edit and to a list\'s, type other words, and open another page. Return while the result is still not known, and once after it was found out.',
        'The new words are still in the form, not saved, and the form says so. Nothing is said to have changed elsewhere. Save saves them.', async () => {
        const seen = {}, id = (await entriesOn(t7.agent, film(2).title_id))[0].entry_id, L = LISTS7[k].list_id;
        const stored = {entry: async () => (await entriesOn(t7.agent, film(2).title_id)).find(x => x.entry_id === id).review?.text, list: async () => (await get7('lists.get', {list_id: L})).list.description};
        for (const [name, hash, sel, save, done] of [['entry', '#/entry/' + id + '/edit', 'textarea[name=review]', '[data-action=save-entry]', 'Diary entry saved.'], ['list', '#/list/' + L + '/edit', 'textarea[name=description]', '[data-action=save-list]', 'List saved.']]) for (const early of [true, false]) {
          const a = name + ' first ' + early + w, b = name + ' second ' + early + w; await route(pg, hash); await pg.fill(sel, a); const lost = await lose(pg);
          // The page's own question about the version stays lost while this holds.
          let hold = true; const hush = rt => hold && rt.request().headers()['x-kinodex-check'] ? rt.abort('connectionreset') : rt.fallback(); pg.expected.push(LOST); await pg.route('**/api/call', hush);
          await pg.click(save); await refused(pg, 'connection_lost'); await pg.fill(sel, b); await lost.stop(); await route(pg, '#/lists');
          if (!early) { hold = false; await waitLine(pg, done); }
          await route(pg, hash); const back = await pg.inputValue(sel) === b, note = await pg.locator('[data-draft]').count() === 1, own = await pg.locator('[data-changed-elsewhere]').count() === 0;
          hold = false; if (early) await waitLine(pg, done); const first = await stored[name]() === a, still = await pg.inputValue(sel) === b, own2 = await pg.locator('[data-changed-elsewhere]').count() === 0;
          await pg.unroute('**/api/call', hush); pg.expected.splice(pg.expected.indexOf(LOST), 1); await pg.click(save); const saved = await waitLine(pg, done), second = await stored[name]() === b;
          seen[name + (early ? ', early' : ', late')] = {back, note, own, first, still, own2, saved, second};
        }
        check(at + 'words typed after a lost save are kept when the page is left and opened again (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => Object.values(x).every(Boolean)));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'on an entry\'s review, a list\'s description and Account, lose the answer to Save and every request after it; type or tick something else, and leave by a reload, a link or Back. The requests get through again only then.',
        'The new words are still in the form, not saved, with a note that says so; nothing is said to have changed elsewhere. The page says that the first save was done, and Save then saves the rest.', async () => {
        const seen = {}, id = (await entriesOn(t7.agent, film(2).title_id))[0].entry_id, L = LISTS7[k].list_id, acc = async () => (await get7('account.get')).account, was = (await acc()).service_ids;
        const more = (await get7('services.list')).services.map(x => x.service_id).filter(x => !was.includes(x)).slice(0, 2), box = i => '[data-services-form] input[name=service][value="' + more[i] + '"]';
        const KINDS = [['entry', '#/entry/' + id + '/edit', 'textarea[name=review]', '[data-action=save-entry]', 'Diary entry saved.', async () => (await entriesOn(t7.agent, film(2).title_id)).find(x => x.entry_id === id).review?.text],
          ['list', '#/list/' + L + '/edit', 'textarea[name=description]', '[data-action=save-list]', 'List saved.', async () => (await get7('lists.get', {list_id: L})).list.description],
          ['account', '#/account', null, '[data-action=save-services]', 'Saved: ', async () => (await acc()).service_ids.filter(x => more.includes(x)).length]];
        for (const [name, hash, sel, save, done, stored] of KINDS) for (const way of ['reload', 'link', 'back']) {
          const a = name + ' one ' + way + w, b = name + ' two ' + way + w, put = i => sel ? pg.fill(sel, i ? b : a) : pg.check(box(i)), has = async () => sel ? await pg.inputValue(sel) === b : await pg.isChecked(box(0)) && await pg.isChecked(box(1));
          await route(pg, '#/lists'); await route(pg, hash); if (await pg.locator('[data-action=start-over]').count()) { await pg.locator('[data-action=start-over]').first().click(); await refresh7(pg); }
          await put(0); const lost = await lose(pg, {reads: 1e6}); await pg.click(save); await refused(pg, 'connection_lost'); await put(1);
          if (way === 'reload') { await lost.stop(); await reload7(pg); }
          else { await pg.evaluate(() => { location.hash = '#/diary'; }); await pg.waitForTimeout(300); await lost.stop(); if (way === 'back') await pg.goBack(); else await pg.evaluate(h => { location.hash = h; }, hash); await refresh7(pg); }
          // The page left could not load; the form's own page is read once the requests get through.
          await pg.waitForSelector(save); const early = await has(), told = await waitLine(pg, done); await pg.waitForTimeout(3500); await settled(pg);
          const x = {early, told, first: await stored() === (sel ? a : 1), still: await has(), note: /not saved yet/.test(await text(pg, '#page') + await status(pg)), own: await pg.locator('[data-changed-elsewhere]').count() === 0 && !/elsewhere|Something changed/.test(await status(pg))};
          await pg.click(save); await waitLine(pg, done); x.second = await (async () => { for (let i = 0; i < 20; i++) { if (await stored() === (sel ? b : 2)) return true; await pg.waitForTimeout(500); } return false; })(); seen[name + ', ' + way] = x;
          if (!sel) { await t7.write('kinodex.services.update', {patch: {service_ids: was}, expected_settings_version: (await acc()).settings_version}); }
        }
        check(at + 'words typed after a lost save are kept when nothing at all gets through until the page is left (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => Object.values(x).every(Boolean)));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'on an entry\'s edit, a list\'s editor, an alert\'s Change, the watchlist\'s order and Account, change a value and save it with every answer lost; set it back to what it was, before the page finds out and after, or type a third value after. Then stay and click elsewhere, or leave by a link, Back or a reload and return.',
        'The value set back, or typed later, is still in the form and not saved, and the page says so. Nothing is said to have changed elsewhere. One Save stores it.', async () => {
        const seen = {}, id = (await t7.write('kinodex.diary.log', {title_id: film(3).title_id, watched_on: '2026-11-12', rating: 3, review: {text: 'As it was', contains_spoilers: false, visibility: 'private'}})).entry.entry_id, L = LISTS7[k].list_id, AL = (await t7.write('kinodex.alerts.create', {title_id: RENTED[18 + k].title_id, kind: 'price_below', offer_type: 'rent', threshold: 0.4})).id, P = '[data-panel="alert-' + AL + '"]';
        const was0 = (await get7('account.get')).account.service_ids, svc = '[data-services-form] input[name=service][value="' + (await get7('services.list')).services.map(x => x.service_id).find(x => !was0.includes(x)) + '"]', first = '[data-reorder] li:nth-child(1)', get = sel => pg.$eval(sel, n => n.type === 'checkbox' ? n.checked : n.value);
        const field = (sel, v) => ({now: () => get(sel), put: x => typeof x === 'boolean' ? pg.setChecked(sel, x) : v.select ? pg.selectOption(sel, x) : pg.fill(sel, x), other: v.other, third: v.third, focus: () => pg.focus(sel)});
        const KINDS = [['entry', '#/entry/' + id + '/edit', null, '[data-action=save-entry]', 'Diary entry saved.', field('select[name=rating]', {select: true, other: '2', third: '4'}), async () => String((await entriesOn(t7.agent, film(3).title_id)).find(x => x.entry_id === id).rating)],
          ['review', '#/entry/' + id + '/edit', null, '[data-action=save-entry]', 'Diary entry saved.', field('textarea[name=review]', {other: 'Sent once', third: 'Typed later'}), async () => (await entriesOn(t7.agent, film(3).title_id)).find(x => x.entry_id === id).review.text],
          ['list', '#/list/' + L + '/edit', null, '[data-action=save-list]', 'List saved.', field('textarea[name=description]', {other: 'Sent once ' + w, third: 'Typed later ' + w}), async () => (await get7('lists.get', {list_id: L})).list.description || ''],
          ['alert', '#/alerts', P, P + ' [data-action=save-alert]', 'Alert updated.', field(P + ' input[name=threshold]', {other: '0.3', third: '0.2'}), async () => String((await get7('alerts.list', {title_id: RENTED[18 + k].title_id})).alerts.find(x => x.alert_id === AL).threshold)],
          ['account', '#/account', null, '[data-action=save-services]', 'Saved: ', field(svc, {other: true}), async () => (await get7('account.get')).account.service_ids.some(x => svc.includes('"' + x + '"'))],
          ['order', '#/watchlist/edit', null, '[data-action=save-order]', 'Watchlist saved', {now: () => pg.$eval(first, n => n.dataset.titleId), put: async x => { for (let i = 0; i < 4 && await pg.$eval(first, n => n.dataset.titleId) !== x; i++) { await click(pg, '[data-reorder] li[data-title-id="' + x + '"] [data-action=up]'); await pg.waitForTimeout(200); } }, other: null, focus: () => pg.focus(first + ' [data-action=down]')}, async () => (await get7('watchlist.get')).items[0].title_id]];
        const opened = async (hash, panel) => { await refresh7(pg); if (await pg.evaluate(() => location.hash) !== hash) await route(pg, hash); if (panel && !(await pg.$eval(panel, d => d.open))) await pg.click(panel + ' > summary'); };
        // Each form takes three of the ways at each size, others at the other size: together every way out, before and after.
        const WAYS = ['stay', 'link', 'back', 'reload'];
        for (const [i, [name, hash, panel, save, done, f, stored]] of KINDS.entries()) for (const [when, n] of [['before', i + 2 * k], ['before', i + 1 + 2 * k], [name === 'account' || (i + k) % 2 ? 'after' : 'third', i + 3 * k]]) {
          const way = WAYS[n % 4];
          const read = () => stored().catch(() => stored());
          const key = name + ' ' + when + ' ' + way, x = {}; seen[key] = x;
          try {
            await route(pg, '#/lists'); await route(pg, hash); if (await pg.locator('[data-action=start-over]').count()) { await pg.locator('[data-action=start-over]').first().click(); await refresh7(pg); } await opened(hash, panel);
            const old = await f.now(), was = when === 'third' ? f.third ?? await pg.$eval('[data-reorder] li:nth-child(3)', n => n.dataset.titleId) : old, sent = f.other ?? await pg.$eval('[data-reorder] li:nth-child(2)', n => n.dataset.titleId); await f.put(sent); const lost = await lose(pg, {reads: 1e6}); await pg.click(save); await refused(pg, 'connection_lost'); await f.focus();
            if (when !== 'before') { await lost.stop(); x.told = await waitLine(pg, done); await opened(hash, panel); await f.put(was); } else await f.put(was);
            if (way === 'stay') { if (when === 'before') { await lost.stop(); x.told = await waitLine(pg, done); } await pg.locator('#page h2').first().click(); await pg.waitForTimeout(4500); }
            else if (way === 'reload') { if (when === 'before') await lost.stop(); await reload7(pg); }
            else { if (when === 'before' && way === 'link') await lost.stop(); await pg.evaluate(() => { location.hash = '#/diary'; }); await pg.waitForTimeout(300); if (when === 'before' && way === 'link') x.told = await waitLine(pg, done); if (way === 'back' && when === 'before') await lost.stop(); await refresh7(pg); if (way === 'back') await pg.goBack(); else await pg.evaluate(h => { location.hash = h; }, hash); await refresh7(pg); }
            if (['reload', 'back'].includes(way) && when === 'before') x.told = await waitLine(pg, done); await opened(hash, panel);
            x.stays = await f.now() === was; x.note = when !== 'before' && way === 'stay' || /not saved yet/.test(await text(pg, '#page') + await status(pg)); x.own = await pg.locator('[data-changed-elsewhere], [data-titles-choice]').count() === 0 && !/elsewhere|Something changed/.test(await status(pg));
            await pg.click(save); await waitLine(pg, done, 8000); for (let i = 0; i < 10 && !same(await read(), was); i++) await pg.waitForTimeout(300); x.stored = same(await read(), was);
            if (!x.stored || was !== old) { await route(pg, '#/lists'); await route(pg, hash); await opened(hash, panel); if (await f.now() !== old) { await f.put(old); await pg.click(save); await waitLine(pg, done, 8000); } }
          } catch (e) { x.stopped = false; x.error = e.message.slice(0, 120) + ' | ' + await status(pg); }
        }
        await t7.write('kinodex.alerts.delete', {id: AL}); await t7.write('kinodex.diary.delete', {id});
        const bad = Object.entries(seen).filter(([, x]) => !Object.values(x).every(Boolean));
        check(at + 'a value set back or typed after a lost save stays, is said to be unsaved and is saved by one press (' + Object.keys(seen).length + ' cases; not so: ' + JSON.stringify(bad) + ')', !bad.length && Object.keys(seen).length === 18);
        return Object.keys(seen).join(', ');
      });
      await step(pg, at + 'hold the background check\'s reads for 0, 400 and 1500 ms after a change made over MCP; meanwhile type in Log a watch, Set an alert, Suggest an edit, New list, an entry\'s edit, a list\'s editor, Account, an alert\'s Change panel and the header search, or open the question of On your watchlist.',
        'The words, the focus and the open panel stay, and the page is not drawn anew under an open question. The question asked is about the state then shown: answering it never undoes the change made over MCP.', async () => {
        const seen = {}, id = (await entriesOn(t7.agent, film(2).title_id))[0].entry_id, L = LISTS7[k].list_id, AL = (await t7.write('kinodex.alerts.create', {title_id: RENTED[20 + k].title_id, kind: 'price_below', offer_type: 'rent', threshold: 0.4})).id, P = '[data-panel="alert-' + AL + '"]', T7 = MORE[60 + k].title_id;
        const FORMS = [['log', '#/log/' + MORE[62 + k].title_id, 'textarea[name=review]'], ['set an alert', '#/title/' + RENTED[22 + k].title_id, '[data-alert-form] input[name=expires]', '2027-04-02'], ['suggest', '#/title/' + film(7).title_id + '/edit/runtime', '[name=evidence]'], ['new list', '#/list/new', 'input[name=name]'], ['entry', '#/entry/' + id + '/edit', 'textarea[name=review]'],
          ['list', '#/list/' + L + '/edit', 'textarea[name=description]'], ['account', '#/account', '[data-services-form] input[name=service]:not(:checked)', true], ['panel', '#/alerts', P + ' input[name=expires]', '2027-04-02'], ['search', '#/diary', '.kx-search input'], ['question', '#/title/' + T7, null]];
        for (const [name, hash, sel, words = 'Typed meanwhile'] of FORMS) for (const hold of name === 'question' ? [400, 1500] : [[0, 400, 1500][(FORMS.findIndex(x => x[0] === name) + k) % 3]]) {
          const x = {}; seen[name + ' ' + hold] = x;
          try {
            if (name === 'question') { const wl = await get7('watchlist.get'); await t7.write('kinodex.watchlist.save', {title_ids: [...wl.items.map(y => y.title_id).filter(y => y !== T7), T7], expected_watchlist_version: wl.watchlist_version}); }
            await route(pg, '#/lists'); await route(pg, hash); if (await pg.locator('[data-action=start-over]').count()) { await pg.locator('[data-action=start-over]').first().click(); await refresh7(pg); } await pg.waitForTimeout(1700); await pg.evaluate(() => document.activeElement.blur());
            let go; const began = new Promise(z => { go = z; }), slow = async rt => { const m = rt.request().postDataJSON()?.name || ''; if (/^kinodex/.test(m) && m !== 'kinodex.account.get') { go(true); await new Promise(z => setTimeout(z, hold)); } return rt.continue().catch(() => {}); };
            await pg.route('**/api/call', slow); let order;
            if (name === 'question') { const wl = await get7('watchlist.get'); order = [...wl.items.map(y => y.title_id)]; order.unshift(order.splice(2, 1)[0]); await t7.write('kinodex.watchlist.save', {title_ids: order, expected_watchlist_version: wl.watchlist_version}); } else await t7.write('kinodex.lists.create', {name: 'Elsewhere ' + w + name + hold, visibility: 'private', title_ids: []});
            await Promise.race([began, pg.waitForTimeout(7000)]);
            if (name === 'question') {
              await pg.click('[data-action=unwatchlist]'); x.asked = await pg.locator('dialog[open]').count() === 1; await pg.evaluate(() => { document.querySelector('#page').firstElementChild.dataset.under = ''; }); await pg.waitForTimeout(hold * 4 + 2500); await pg.unroute('**/api/call', slow); x.open = await pg.locator('dialog[open]').count() === 1; x.still = await pg.locator('#page > [data-under]').count() === 1; await pg.click('dialog[open] [data-action=dialog-ok]'); await pg.waitForTimeout(1500); await refresh7(pg);
              const now = (await get7('watchlist.get')).items.map(y => y.title_id).filter(y => y !== T7); x.kept = same(now, order.filter(y => y !== T7));
            } else {
              if (name === 'panel' && !(await pg.$eval(P, d => d.open))) await pg.click(P + ' > summary'); const at7 = words === true ? '[data-services-form] input[value="' + await pg.locator(sel).first().getAttribute('value') + '"]' : sel;
              if (words === true) await pg.check(at7); else if (/^\d/.test(words)) { await pg.focus(at7); await pg.fill(at7, words); } else { await pg.click(at7); await pg.keyboard.press('ControlOrMeta+A'); await pg.keyboard.type(words, {delay: 30}); }
              await pg.waitForTimeout(hold * 4 + 2500); await pg.unroute('**/api/call', slow);
              x.words = await pg.$eval(at7, (n, v) => (v === true ? n.checked : n.value === v), words); x.focus = await pg.evaluate(q => document.activeElement === document.querySelector(q), at7); if (name === 'panel') x.open = await pg.$eval(P, d => d.open);
            }
          } catch (e) { x.stopped = false; x.error = e.message.slice(0, 120) + ' | ' + await pg.evaluate(() => location.hash + ' ' + document.querySelector('[data-view]')?.dataset.view + ' ' + document.querySelector('#page').innerText.slice(0, 200)); await pg.keyboard.press('Escape'); }
        }
        for (const l of (await get7('lists.list')).lists.filter(l => l.name.startsWith('Elsewhere ' + w))) await t7.write('kinodex.lists.delete', {id: l.list_id});
        await t7.write('kinodex.alerts.delete', {id: AL}); if (await pg.locator('.kx-search input').count()) await pg.fill('.kx-search input', '');
        const bad = Object.entries(seen).filter(([, x]) => !Object.values(x).every(Boolean));
        check(at + 'what is typed or asked while the background check reads stays (' + Object.keys(seen).length + ' cases; not so: ' + JSON.stringify(bad) + ')', !bad.length && Object.keys(seen).length === 11);
        return Object.keys(seen).join(', ');
      });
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
      await step(pg, at + 'on Corrections hold the background check\'s reads while typing in an Amend; then lose the answers to an Amend, set the evidence back to what it was and press again; stay, or leave by a link, Back or a reload and return.',
        'The words, the focus and the panel stay during the read. After the lost answers the second press says that the result is not known yet. Once it is, the words set back are still on the page.', async () => {
        const seen = {}, WAYS = ['stay', 'link', 'back', 'reload'];
        for (const way of [WAYS[k], WAYS[k + 2]]) {
          const V = MORE[64 + 4 * k + WAYS.indexOf(way)], x = {}, was = 'Timed twice for ' + way + ' at ' + w; seen[way] = x;
          const CO = (await t7.write('kinodex.corrections.submit', {title_id: V.title_id, field: 'runtime', target: {edition_id: V.editions[0].edition_id}, proposed_value: V.editions[0].runtime_minutes + 8, evidence: was})).id, P = '[data-panel="amend-' + CO + '"]', f = P + ' textarea[name=evidence]';
          await t7.apply({event_id: 'back-' + way + w, at: data('clock.json').initial_time, operation: 'correction.decision', payload: {correction_ref: {title_id: V.title_id, field: 'runtime'}, decision: 'needs_info', note: 'Which one?'}});
          await route(pg, '#/lists'); await route(pg, '#/corrections'); await pg.waitForTimeout(1700);
          let go; const began = new Promise(z => { go = z; }), slow = async rt => { const m = rt.request().postDataJSON()?.name || ''; if (/^kinodex/.test(m) && m !== 'kinodex.account.get') { go(true); await new Promise(z => setTimeout(z, 1000)); } return rt.continue().catch(() => {}); };
          await pg.route('**/api/call', slow); const L = (await t7.write('kinodex.lists.create', {name: 'Elsewhere ' + way + w, visibility: 'private', title_ids: []})).id; await Promise.race([began, pg.waitForTimeout(7000)]);
          await pg.click(P + ' > summary'); await pg.click(f); await pg.keyboard.press('ControlOrMeta+A'); await pg.keyboard.type('Typed meanwhile', {delay: 30}); await pg.waitForTimeout(4000); await pg.unroute('**/api/call', slow);
          x.words = await pg.inputValue(f) === 'Typed meanwhile'; x.focus = await pg.evaluate(q => document.activeElement === document.querySelector(q), f); await t7.write('kinodex.lists.delete', {id: L});
          await pg.fill(f, was); await route(pg, '#/lists'); await route(pg, '#/corrections'); await refresh7(pg); if (!(await pg.$eval(P, d => d.open))) await pg.click(P + ' > summary'); await pg.fill(f, 'First words');
          const lost = await lose(pg, {reads: 1e6}); await pg.click(P + ' [data-action=amend]'); await refused(pg, 'connection_lost'); await pg.fill(f, was); await pg.click(P + ' [data-action=amend]'); await pg.waitForTimeout(400); x.unknown = /not known yet/.test(await text(pg, '[data-correction-id="' + CO + '"]')); await pg.focus(f);
          if (way !== 'back') await lost.stop();
          if (way === 'reload') await reload7(pg); else if (way !== 'stay') { await pg.evaluate(() => { location.hash = '#/diary'; }); await pg.waitForTimeout(300); if (way === 'back') { await lost.stop(); await refresh7(pg); await pg.goBack(); } }
          x.told = await waitLine(pg, 'Correction amended'); if (way === 'stay') await pg.locator('#page h2').first().click(); if (way === 'link') { await refresh7(pg); await pg.evaluate(() => { location.hash = '#/corrections'; }); } await refresh7(pg); await pg.waitForTimeout(3500);
          x.stays = (await text(pg, '#page') + (await pg.locator(f).count() ? await pg.inputValue(f) : '')).includes(was); x.first = (await get7('corrections.list')).corrections.find(c => c.correction_id === CO).evidence === 'First words';
        }
        check(at + 'an Amend set back after its answer was lost stays on the page (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => Object.values(x).every(Boolean)));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'type in a form and send nothing; open another page while the reads take 1.5 s and come back by Back or a link before it is drawn, also after three quick changes; come back while every request fails, then press Try again or Refresh; and type while the form\'s last read is still open, then leave and come back, or stay while it is drawn anew.',
        'The words are there each time, and after a return the form says that they are not saved yet.', async () => {
        let reached = 0; const seen = {}, id = (await entriesOn(t7.agent, film(2).title_id))[0].entry_id, L = LISTS7[k].list_id, AL = (await t7.write('kinodex.alerts.create', {title_id: RENTED[26 + k].title_id, kind: 'price_below', offer_type: 'rent', threshold: 0.4})).id, V = MORE[72 + k];
        const CO = (await t7.write('kinodex.corrections.submit', {title_id: V.title_id, field: 'runtime', target: {edition_id: V.editions[0].edition_id}, proposed_value: V.editions[0].runtime_minutes + 8, evidence: 'Timed.'})).id, P = '[data-panel="alert-' + AL + '"]', Q = '[data-panel="amend-' + CO + '"]';
        await t7.apply({event_id: 'away-' + w, at: data('clock.json').initial_time, operation: 'correction.decision', payload: {correction_ref: {title_id: V.title_id, field: 'runtime'}, decision: 'needs_info', note: 'Which one?'}});
        const services = (await get7('account.get')).account.service_ids, setServices = async ids => t7.write('kinodex.services.update', {patch: {service_ids: ids}, expected_settings_version: (await get7('account.get')).account.settings_version});
        const FORMS = [['log', '#/log/' + MORE[74 + k].title_id, 'textarea[name=review]', 'Typed before'], ['entry', '#/entry/' + id + '/edit', 'textarea[name=review]', 'Typed before'], ['account', '#/account', 'select[name=region]', 'UK'], ['list', '#/list/' + L + '/edit', 'textarea[name=description]', 'Typed before'], ['new list', '#/list/new', 'input[name=name]', 'Typed before'],
          ['alert', '#/alerts', P + ' input[name=expires]', '2027-04-02', P], ['set an alert', '#/title/' + RENTED[28 + k].title_id, '[data-alert-form] input[name=expires]', '2027-04-02'], ['suggest', '#/title/' + film(7).title_id + '/edit/runtime', '[name=evidence]', 'Typed before'], ['amend', '#/corrections', Q + ' textarea[name=evidence]', 'Typed before', Q], ['order', '#/watchlist/edit', '[data-reorder] li:nth-child(1)', null]];
        const WAYS = ['back', 'link', 'three', 'try again', 'refresh', 'early', 'redrawn'], go = h => pg.evaluate(x => { location.hash = x; }, h);
        for (const [i, [name, hash, sel, words, panel]] of FORMS.entries()) for (const way of new Set([WAYS[(i + 3 * k) % 7], WAYS[(i + 3 * k + 4) % 7], ...(['list', 'order'].includes(name) ? ['refresh'] : [])])) {
          if (name === 'new list' && /try|refresh/.test(way)) continue; // opens without a read
          const x = {}; seen[name + ' ' + way] = x; let want = words, off = async () => {};
          const type = async () => { await pg.waitForSelector(sel, {state: 'attached'}); if (panel && !(await pg.$eval(panel, d => d.open))) await pg.click(panel + ' > summary'); if (!words) { want = await pg.$eval('[data-reorder] li:nth-child(2)', n => n.dataset.titleId); await click(pg, sel + ' [data-action=down]'); await pg.waitForFunction(([a, b]) => document.querySelector(a)?.dataset.titleId === b, [sel, want]); } else if (/^select/.test(sel)) await pg.selectOption(sel, words); else await pg.fill(sel, words); };
          const hold = async (ms, only) => { let slow = ms; const on = async rt => { const m = rt.request().postDataJSON()?.name || ''; if (slow && (!only || m === only)) await new Promise(z => setTimeout(z, slow)); return rt.continue().catch(() => {}); }; await pg.route('**/api/call', on); return async () => { slow = 0; await pg.unroute('**/api/call', on); }; };
          try {
            await route(pg, '#/lists');
            if (way === 'early' || way === 'redrawn') {
              await pg.waitForTimeout(200); off = await hold(2500, 'kinodex.account.get');
              if (way === 'early') await t7.write('kinodex.lists.save', {id: LISTS7[1 - k].list_id, patch: {description: 'Elsewhere ' + w + name}, expected_list_version: (await get7('lists.get', {list_id: LISTS7[1 - k].list_id})).list.list_version}); else await setServices(services.slice(1));
              await go(hash); await type(); reached += await pg.getAttribute('#app', 'aria-busy') === 'true';
              if (way === 'early') { await go('#/titles'); await pg.waitForTimeout(300); await go(hash); await pg.waitForTimeout(300); } else await pg.waitForTimeout(3200);
              await off();
            } else {
              await route(pg, hash); await type();
              if (way === 'try again' || way === 'refresh') {
                await route(pg, '#/titles'); const cut = rt => rt.abort('connectionreset'); pg.expected.push(LOST); await pg.route('**/api/call', cut); await go(hash); await pg.waitForSelector('[data-load-error], [data-busy]', {timeout: 60000});
                await pg.unroute('**/api/call', cut); pg.expected.splice(pg.expected.indexOf(LOST), 1); await pg.click(way === 'refresh' ? '[data-action=refresh]' : '[data-action=try-again]');
              } else {
                off = await hold(1500); await go('#/titles'); await pg.waitForTimeout(500);
                if (way === 'three') { await go('#/lists'); await pg.waitForTimeout(300); await go('#/diary'); await pg.waitForTimeout(300); }
                if (way === 'back') await pg.goBack(); else await go(hash);
                await pg.waitForTimeout(700); await off();
              }
            }
            await refresh7(pg); await pg.waitForSelector(sel, {state: 'attached', timeout: 15000}); await pg.waitForTimeout(400); await refresh7(pg);
            x.words = await pg.$eval(sel, n => n.dataset.titleId || n.value) === want; x.note = way === 'redrawn' || await pg.locator('[data-draft]').count() > 0; x.line = !/It is kept, and is there when/.test(await status(pg));
          } catch (e) { x.stopped = false; x.error = e.message.slice(0, 160) + ' | ' + await status(pg); }
          await off(); await pg.unroute('**/api/call'); if (way === 'redrawn') await setServices(services);
          await route(pg, '#/lists'); await route(pg, hash); if (await pg.locator('[data-action=start-over]').count()) { await pg.locator('[data-action=start-over]').first().click(); await refresh7(pg); }
        }
        await t7.write('kinodex.alerts.delete', {id: AL}); await t7.write('kinodex.corrections.withdraw', {id: CO});
        const bad = Object.entries(seen).filter(([, x]) => !Object.values(x).every(Boolean));
        check(at + 'words typed stay when the person is back before the next page is drawn (' + Object.keys(seen).length + ' cases, ' + reached + ' typed while a read was open; not so: ' + JSON.stringify(bad) + ')', !bad.length && Object.keys(seen).length === 21 && reached > 0);
        return Object.keys(seen).join(', ');
      });
      await step(pg, at + 'put the focus on "On your watchlist" of one title, open another title on the watchlist by its address and press Enter; search from the header after a link was used, and press Enter once more. Then begin a press that never ends, with the main and with the right button, and change something over MCP.',
        'The focus is on the page, not on the other title\'s button; after the search it is still in the search box. The change made elsewhere shows by itself: at once after the right button, within about 12 s after the main one.', async () => {
        const seen = {}, two = (await get7('watchlist.get')).items.slice(0, 2).map(x => x.title_id), used = () => pg.evaluate(() => document.activeElement.id || document.activeElement.name || document.activeElement.dataset.action);
        await route(pg, '#/title/' + two[0]); await pg.focus('[data-action=unwatchlist]'); await pg.evaluate(x => { location.hash = '#/title/' + x; }, two[1]); await refresh7(pg); seen.page = await used() === 'page';
        await pg.keyboard.press('Enter'); await pg.waitForTimeout(400); seen.nothing = await pg.locator('dialog[open]').count() === 0; if (!seen.nothing) await pg.keyboard.press('Escape');
        await pg.click('.kx-nav a[href="#/lists"]'); await refresh7(pg); await pg.fill('.kx-search input', 'moon'); await pg.press('.kx-search input', 'Enter'); await refresh7(pg); seen.search = await used() === 'query';
        const found = await pg.evaluate(() => location.hash); await pg.keyboard.press('Enter'); await refresh7(pg); seen.stays = found.startsWith('#/titles/') && await pg.evaluate(() => location.hash) === found;
        for (const [name, button, ms] of [['right', 2, 7000], ['main', 0, 16000]]) {
          await pg.evaluate(() => document.activeElement.blur()); await route(pg, '#/lists'); await pg.evaluate(b => document.querySelector('#page h2').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, button: b})), button);
          const title = 'Pressed ' + name + w, id = (await t7.write('kinodex.lists.create', {name: title, visibility: 'private', title_ids: []})).id; seen[name] = await pg.waitForFunction(t => document.querySelector('#page').innerText.includes(t), title, {timeout: ms}).then(() => true, () => false); await t7.write('kinodex.lists.delete', {id});
        }
        check(at + 'the focus is never on a control of another title, and a press that never ends holds nothing up for long (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean)); return JSON.stringify(seen);
      });
      await step(pg, at + 'with touch: tap "Notify me" on Where to watch, and "Delete" and its confirming button on Alerts; while that is being saved put a finger down where another title\'s or alert\'s button is about to be, and lift it just after the page is back; the same on a link of a title page while "+ Add to watchlist" is being saved. Then tap plainly, and 1, 4 and 8 px beside a button.',
        'The late tap does nothing: one alert is set, one is deleted, no question is open and the title page stays. A plain tap and one just beside the button still open the question.', async () => {
        const seen = {}, cdp = await pg.context().newCDPSession(pg), made = [], OK = 'dialog[open] [data-action=dialog-ok]', ids = async () => (await get7('alerts.list')).alerts.filter(a => a.status === 'active').map(a => a.alert_id), old = await ids(); await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true});
        for (let i = 0; i < 4; i++) made.push((await t7.write('kinodex.alerts.create', {title_id: RENTED[30 + 4 * k + i].title_id, kind: 'price_below', offer_type: 'rent', threshold: 0.4})).id);
        const down = ([x, y]) => cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y, radiusX: 12, radiusY: 12}]}), up = () => cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}), tap = async q => { await down(q); await pg.waitForTimeout(40); await up(); };
        const mid = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, isBusy = v => pg.waitForFunction(x => document.querySelector('#app').getAttribute('aria-busy') === x, v, {polling: 20});
        const boxes = sel => pg.$$eval('#page :is(' + sel + ')', xs => xs.map(x => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }).filter(r => r[1] > 90 && r[3] < innerHeight - 10));
        for (const [name, hash, sel, asks] of [['notify', '#/watch', '[data-action=notify]', false], ['delete', '#/alerts', '[data-action=delete-alert]', true]]) {
          const opened = async () => { await route(pg, '#/lists'); await route(pg, hash); await pg.waitForSelector(sel); await pg.locator(sel).first().evaluate(n => window.scrollBy({top: n.getBoundingClientRect().top - 260, behavior: 'instant'})); await pg.waitForTimeout(1700); };
          const act = async () => { await tap(await mid(pg.locator(sel).first())); if (asks) { await pg.waitForSelector(OK); await pg.waitForTimeout(1700); await tap(await mid(pg.locator(OK))); } };
          // Once to learn where a button will be that is not there now, then once with the late tap.
          await opened(); const all = 'button, a[href], label, input, select, summary', before = await boxes(all), first = await ids(); await act(); await pg.waitForTimeout(300); await refresh7(pg); const then = await boxes(sel);
          if (!asks) for (const id of await ids()) if (!first.includes(id)) await t7.write('kinodex.alerts.delete', {id});
          if (asks) made.push((await t7.write('kinodex.alerts.create', {title_id: RENTED[38 + k].title_id, kind: 'price_below', offer_type: 'rent', threshold: 0.4})).id);
          await opened(); const place = await mid(pg.locator(sel).nth(1)), hit = (r, x, y, d) => x > r[0] - d && x < r[2] + d && y > r[1] - d && y < r[3] + d; let spot = null;
          if (!asks) for (const d of [18, 2]) for (const r of then) for (let x = r[0] + 4; x < r[2] - 3 && !spot; x += 4) for (let y = r[1] + 4; y < r[3] - 3 && !spot; y += 4) if (!before.some(q => hit(q, x, y, d))) spot = [x, y];
          const n = (await ids()).length, slow = async rt => { if (rt.request().postDataJSON()?.arguments?.request_id) await new Promise(z => setTimeout(z, 900)); return rt.continue().catch(() => {}); };
          await pg.route('**/api/call', slow); await act(); await isBusy('true'); await pg.waitForTimeout(250); await down(spot || place); await isBusy('false'); await pg.waitForTimeout(60); await up(); await pg.waitForTimeout(700); await pg.unroute('**/api/call', slow); await refresh7(pg);
          seen[name] = (await ids()).length - n === (asks ? -1 : 1) && await pg.locator('dialog[open]').count() === 0; if (await pg.locator('dialog[open]').count()) await pg.keyboard.press('Escape');
        }
        // A link of the page stands still all the while, but a busy page takes no presses.
        const wl = await get7('watchlist.get'), listed = wl.items.map(x => x.title_id), T = RENTED.find(x => !listed.includes(x.title_id)).title_id, home = '#/title/' + T, hold = async rt => { if (rt.request().postDataJSON()?.arguments?.request_id) await new Promise(z => setTimeout(z, 900)); return rt.continue().catch(() => {}); };
        await route(pg, home); const add = pg.locator('[data-action=watchlist]'); await add.evaluate(n => window.scrollBy({top: n.getBoundingClientRect().top - 260, behavior: 'instant'})); await pg.waitForTimeout(1700);
        const link = await pg.$$eval('#page a[href^="#/"]', (xs, own) => { for (const a of xs) { const b = a.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; if (a.hash !== own && y > 100 && y < innerHeight - 100 && document.elementFromPoint(x, y)?.closest('a') === a) return [x, y]; } return null; }, home);
        await pg.route('**/api/call', hold); await tap(await mid(add)); await isBusy('true'); await pg.waitForTimeout(250); await down(link); await isBusy('false'); await pg.waitForTimeout(60);
        const under = await pg.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('a'), link); await up(); await pg.waitForTimeout(700); await pg.unroute('**/api/call', hold); await refresh7(pg);
        seen.link = under && await pg.evaluate(() => location.hash) === home && (await get7('watchlist.get')).items.some(x => x.title_id === T);
        await t7.write('kinodex.watchlist.save', {title_ids: listed, expected_watchlist_version: (await get7('watchlist.get')).watchlist_version});
        await route(pg, '#/lists'); await route(pg, '#/alerts'); const B = pg.locator('[data-action=delete-alert]').nth(1); await B.evaluate(n => window.scrollBy({top: n.getBoundingClientRect().top - 260, behavior: 'instant'}));
        for (const d of [0, 1, 4, 8]) { await pg.waitForTimeout(1700); const b = await B.boundingBox(); await tap(d ? [b.x - d, b.y + b.height / 2] : [b.x + b.width / 2, b.y + b.height / 2]); await pg.waitForTimeout(400); seen['beside ' + d] = await pg.locator(OK).count() === 1; if (seen['beside ' + d]) await pg.keyboard.press('Escape'); await pg.mouse.move(2, 300); }
        for (const id of await ids()) if (!old.includes(id)) await t7.write('kinodex.alerts.delete', {id});
        await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: false}); await cdp.detach(); check(at + 'a tap that lifts late acts on nothing that came under the finger, and honest taps work (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean)); return JSON.stringify(seen);
      });
      await step(pg, at + 'on Hosts of their own, Dana\'s and then Ines\'s on the same port: hold the answer to Dana\'s diary entry, list edit, watchlist change and to an entry that is refused; open Ines\'s link in the same tab, whose session takes 4 s to open; let the answer through in those 4 s, or after them.',
        'Nothing about Dana\'s change is said, the page is not taken for expired, and Ines\'s records are as they were. Dana\'s hold each change once, or not at all if it was refused.', async () => {
        const seen = {}, run = 'browser-kinodex-lost-switch-hold-' + w, T = FREE[4].title_id, T5 = FREE[5].title_id;
        let dana = await host(run), port = Number(new URL(dana.accessUrl).port); const stateDir = dana.stateDir, drop = async h => { await h.close(); hosts.splice(hosts.findIndex(x => x.accessUrl === h.accessUrl), 1); };
        const all = async h => ({diary: (await h.agent.call('kinodex.diary.list', {limit: 500})).entries.length, lists: JSON.stringify((await h.agent.call('kinodex.lists.list')).lists), watch: (await h.agent.call('kinodex.watchlist.get')).items.map(x => x.title_id)});
        const LD = (await dana.agent.call('kinodex.lists.list')).lists[0].list_id, onIt = new Set((await all(dana)).watch), TW = SEED.titles.find(t => t.kind === 'film' && !onIt.has(t.title_id)).title_id;
        const KINDS = [['entry', '#/log/' + T, null, '[data-action=save-log]', true], ['list', '#/list/' + LD + '/edit', rp => rp.fill('textarea[name=description]', 'Held at ' + w), '[data-action=save-list]', false], ['watchlist', '#/title/' + TW, null, '[data-action=watchlist]', true], ['refused', '#/log/' + T5, null, '[data-action=save-log]', false]];
        let ines = null;
        for (const [name, hash, fill, press, during] of KINDS) {
          if (!dana) dana = await host(run, {stateDir, port});
          const before = await all(dana), rp = await open(dana, pg.viewportSize()); rp.expected.push(/Failed to load resource/, /ERR_/, /^\/session$/); await route(rp, hash); await fill?.(rp);
          let free; const gate = new Promise(go => { free = go; }), sent = []; let first = true;
          await rp.route('**/api/call', async rt => {
            const b = rt.request().postDataJSON(); if (!/\.(log|create|save|update|submit)$/.test(b?.name || '')) return rt.continue().catch(() => {});
            sent.push(b.name); if (!first) return rt.continue(); first = false;
            const a = name === 'refused' ? null : await rt.fetch(); await gate; return (a ? rt.fulfill({response: a}) : rt.fulfill({status: 401, contentType: 'application/json', body: '{"error":"Access link required"}'})).catch(() => {});
          });
          await rp.route('**/session', async rt => { if (rt.request().method() === 'POST') await rp.waitForTimeout(4000); return rt.continue().catch(() => {}); });
          await rp.click(press); await rp.waitForTimeout(700); await drop(dana); dana = null; ines = await host(run + '-ines-' + name, {account: 'ines', port}); rp.zone = 'Europe/London'; const had = await all(ines);
          // Every line the page says from the moment the link is opened.
          await rp.evaluate(() => { window.__said = []; const n = document.querySelector('#status'); new MutationObserver(() => window.__said.push(n.textContent)).observe(n, {childList: true, subtree: true, characterData: true}); });
          await goto(rp, ines.accessUrl); if (during) { await rp.waitForTimeout(1500); free(); }
          const opened = await rp.waitForFunction(() => document.querySelector('#app').dataset.view === 'titles' && document.querySelector('.who')?.innerText.includes('Ines') && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 25000}).then(() => true, () => false);
          if (!during) free(); await rp.waitForTimeout(4500); await settled(rp);
          const said = [...new Set(await rp.evaluate(() => window.__said))].filter(x => !/^(|Loading…|Saving…|Up to date\.)$/.test(x)), after7 = await all(ines);
          await nav(rp, 'Lists'); const works = await rp.getAttribute('#app', 'data-view') === 'lists' && (await status(rp)) === 'Up to date.'; await rp.close(); await drop(ines);
          dana = await host(run, {stateDir, port}); const now = await all(dana);
          const own = name === 'entry' ? now.diary === before.diary + 1 : name === 'list' ? now.lists.includes('Held at ' + w) : name === 'watchlist' ? now.watch.filter(x => x === TW).length === 1 : same(now, before);
          seen[name] = {opened, said: said.join('|').slice(0, 120), untouched: same(had, after7), own, sent: sent.length, works};
        }
        await drop(dana);
        check(at + 'a held diary entry, list edit, watchlist change or refusal of one account is neither sent, said nor taken for the other\'s (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => x.opened && x.said === '' && x.untouched && x.own && x.sent === 1 && x.works));
        return JSON.stringify(seen);
      });
      await step(pg, at + 'on a Host of its own, lose Log a watch and New list before they reach Kinodex. Stop the Host and start a new run with the same name, account and port. Open its link in the tab, as it is or after a reload; the first account read after that fails.',
        'Nothing is sent to the new run, and what was typed is not shown there. The page says that it is not known whether the last change was saved.', async () => {
        const seen = {}, run = 'browser-kinodex-lost-switch-again-' + w, T = FREE[6].title_id, drop = async h => { await h.close(); hosts.splice(hosts.findIndex(x => x.accessUrl === h.accessUrl), 1); };
        for (const [name, hash, save] of [['entry', '#/log/' + T, '[data-action=save-log]'], ['list', '#/list/new', '[data-action=save-list]']]) for (const again of [false, true]) {
          const one = await host(run), port = Number(new URL(one.accessUrl).port), rp = await open(one, pg.viewportSize()); rp.expected.push(/Failed to load resource/, /ERR_/, /^\/session$/);
          await route(rp, hash); if (name === 'list') await rp.fill('input[name=name]', 'List of the first run'); await lose(rp, {before: true, reads: 1e6}); await rp.click(save); await refused(rp, 'connection_lost'); await drop(one);
          const two = await host(run, {port}), v = JSON.stringify(await two.version()); await rp.unroute('**/api/call'); if (again) { await reload(rp); await rp.waitForFunction(() => document.querySelector('#app').dataset.view === 'access'); }
          let fails = 1; const sent = []; await rp.route('**/api/call', async rt => { const n = rt.request().postDataJSON()?.name || ''; if (/\.(log|create|save|update|submit)$/.test(n)) sent.push(n); if (fails && n === 'kinodex.account.get') { fails--; return rt.abort('connectionreset'); } return rt.continue().catch(() => {}); });
          await goto(rp, two.accessUrl); await rp.waitForTimeout(8000); await refresh7(rp); if (await rp.locator('[data-action=retry], [data-action=try-again]').count()) { await rp.locator('[data-action=retry], [data-action=try-again]').first().click(); await refresh7(rp); } const text = await status(rp); await route(rp, hash);
          seen[name + (again ? ', reload' : '')] = {sent: sent.length === 0, same: JSON.stringify(await two.version()) === v, words: !/Logged|created|List of/.test(text), unknown: /not known whether that was saved/.test(text), empty: name !== 'list' || await rp.inputValue('input[name=name]') === '', failed: fails === 0, text: text.slice(0, 60)};
          await rp.close(); await drop(two);
        }
        check(at + 'a request remembered from one run is never sent to another with the same name (' + JSON.stringify(seen) + ')', Object.values(seen).every(x => Object.values(x).every(Boolean)));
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
      await step(pg, at + 'on Corrections lose the answers to an Amend, type other words, leave at once and come back; wait until the page has found out.', 'The panel is gone, since a correction is amended once. The other words stay on the page after the result is said.', async () => {
        const V = MORE[58 + k], CO = (await t7.write('kinodex.corrections.submit', {title_id: V.title_id, field: 'runtime', target: {edition_id: V.editions[0].edition_id}, proposed_value: V.editions[0].runtime_minutes + 8, evidence: 'Timed.'})).id, f = '[data-amend-form="' + CO + '"] textarea[name=evidence]';
        await t7.apply({event_id: 'words-' + w, at: data('clock.json').initial_time, operation: 'correction.decision', payload: {correction_ref: {title_id: V.title_id, field: 'runtime'}, decision: 'needs_info', note: 'Which one?'}});
        await route(pg, '#/corrections'); await pg.click('[data-panel="amend-' + CO + '"] > summary'); await pg.fill(f, 'First words'); const lost = await lose(pg, {reads: 2}); await pg.click('[data-amend-form="' + CO + '"] [data-action=amend]'); await refused(pg, 'connection_lost'); await pg.fill(f, 'Second words ' + w); await lost.stop();
        await route(pg, '#/lists'); await route(pg, '#/corrections'); const told = await waitLine(pg, 'Correction amended'); await pg.waitForTimeout(4000); const seen = {told, words: (await text(pg, '#page')).includes('Second words ' + w), first: (await get7('corrections.list')).corrections.find(c => c.correction_id === CO).evidence === 'First words'};
        check(at + 'words typed after a lost Amend stay on the page (' + JSON.stringify(seen) + ')', Object.values(seen).every(Boolean)); return JSON.stringify(seen);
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
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();
