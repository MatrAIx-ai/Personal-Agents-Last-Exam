#!/usr/bin/env node
'use strict';
// Browser acceptance for Wirewalk's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on
// the same run. Writes an ordered, annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the
// repository root, then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/wirewalk/tests/browser.cjs [--out DIR]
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
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/wirewalk-web'));
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
const task = file => JSON.parse(fs.readFileSync(path.join(pkg, 'examples/task-data', file), 'utf8'));
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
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
  for (const f of fs.readdirSync(out)) if (/^(w|s|m)\d.*\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch({headless: true});
  const report = {
    schema: 'wirewalk.browser-acceptance.v1', app_id: 'wirewalk', package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: 'Chromium ' + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    reader_account: data('seed.json').account_id, started_at: new Date().toISOString(), runs: {}, checks: [], sequences: [], console: [],
    account_time_zone: ACCOUNT_ZONE, visible_scan: {states: 0, ids_watched: IDS.length, times_seen: 0, hits: []}, passed: false
  };
  const hosts = [], clients = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference, note) => { seq = {id, title, reference, ...(note ? {note} : {}), steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and
  // input values must hold no UTC or Z-suffixed or raw ISO time and no internal ID; every shown <time>
  // must be in the account zone's format, and no clock time the page writes may lack PST or PDT. (What
  // people wrote, post text, quotes, link cards, image descriptions and bios, is theirs: an image
  // description quoting a departure board's "11:40 PM" is not a time the page shows.)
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
      return {texts, page, times: [...document.querySelectorAll('time')].filter(shown).map(t => t.textContent.trim())};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
    for (const t of seen.page) for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)/g)) hit('time-without-zone', m[0]);
    for (const t of seen.times) if (!ZONE_TIME.test(t)) hit('time-format', t);
    report.visible_scan.states++; report.visible_scan.times_seen += seen.times.length;
  }
  async function step(page, action, expected, observe, {shot = true} = {}) {
    const observed = await observe();
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    await scan(page, seq.id + '-' + n);
    if (shot) await page.screenshot({path: path.join(out, file)});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
  }
  const mcp = async (role, run, stateDir, registry, name) => {
    const c = new Client('wirewalk', role, run, stateDir, name, {registry});
    await c.initialize(); clients.push(c); return c;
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
  async function open(h, viewport = DESKTOP) {
    const context = await browser.newContext({viewport, timezoneId: TIMEZONE});
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.expected = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({run: h.run, type: m.type(), text: m.text(), expected: page.expected.some(r => r.test(m.text()))}); });
    page.on('pageerror', e => report.console.push({run: h.run, type: 'pageerror', text: e.message, expected: false}));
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
  // The post page shows one post in focus (.ww-focal); the chain above and the replies below are post cells.
  const focal = '.ww-focal';
  const selected = (page, id) => page.waitForSelector(focal + '[data-post-id="' + id + '"]').then(() => settled(page));
  const statusIs = (page, text) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), text).then(() => settled(page));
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

    // W1. Feed to post (approved proposal check: open a conversation from the feed).
    sequence('w1', 'Feed to post', {product: 'X', page: 'Home timeline, then a post with its replies', url: 'https://x.com/home'});
    let feed;
    await step(page, 'Open Home from the left navigation.', 'The public feed under the "Home" header, newest first, starting with Pine Hollow Neighbors\' "Smoke over the ridge north of Pine Hollow tonight…".', async () => {
      await click(page, 'nav a:has-text("Home")');
      feed = await a.agent.call('wirewalk.feed.list', {limit: 20});
      check('W1 Home shows the first feed page in feed.list order, newest first', same(await shown(page), ids(feed.posts)));
      check('W1 card times are shown in the account zone in a non-Pacific browser', (await text(page, card('p18') + ' .ww-time')) === 'Oct 10, 2026, 9:10 PM PDT');
      check('W1 the Home header is the first thing in the timeline column and stays at the top while scrolling',
        (await page.$eval('.ww-main > .ww-head', h => getComputedStyle(h).position)) === 'sticky' && (await text(page, '.ww-head .section-title')) === 'Home');
      return (await text(page, '.collection-count')) + '; first ' + (await shown(page)).length + ' shown, newest ' + (await who(page, 'p18')) + ' at ' + (await text(page, card('p18') + ' .ww-time'));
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
      await page.reload(); await after(page, 0); await selected(page, 'p10');
      const thread = await a.agent.call('wirewalk.thread.get', {id: 'p10'}), list = await shown(page);
      check('W1 the conversation shows thread.get\'s posts in its order: ancestor, the post, the later reply',
        same(list, ids(thread.posts)) && same(thread.posts.map(p => p.relation), ['ancestor', 'focus', 'reply']));
      check('W1 after a reload the post page keeps its header (back arrow and "Post") and joins the post it replies to with a thread line',
        !!(await page.$('.ww-head [data-action=back]')) && (await text(page, '.ww-head .section-title')) === 'Post' &&
        !!(await page.$(card('p05') + '.chain')) && !!(await page.$(focal + '.chained')));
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
      await page.reload(); await after(page, 0);
      await click(page, 'nav a:has-text("Bookmarks")');
      check('W3 the bookmark persists across a reload, most recent first', (await shown(page))[0] === 'p18');
      return 'Bookmarks: ' + (await text(page, '.collection-count')) + ', first ' + (await who(page, 'p18')) + ' — ' + (await text(page, card('p18') + ' [data-state=saved]'));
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
      await page.reload(); await after(page, 0);
      await route(page, '#/bookmarks');
      const list = await shown(page);
      check('W4 a bookmark in one account is absent from the other', (await marks(d.agent))[0] === 'p18' && !(await marks(a.agent)).includes('p18') && !list.includes('p18') && list[0] === 'p05');
      return 'Priya\'s Bookmarks: ' + (await text(page, '.collection-count')) + ', first ' + (await who(page, 'p05')) + ', no p18; MCP: Dario has p18, Priya does not';
    });

    // S1. Stale page after an independent update through the public interface, then Refresh.
    sequence('s1', 'Stale page after an independent update', null);
    await step(page, 'Open Tessa Lu\'s reply "Which direction? The photo cuts off the destination column."', 'Not bookmarked.', async () => {
      await route(page, '#/post/p10', 'p10');
      return await text(page, focal + ' [data-state=bookmark]');
    });
    let independent;
    await step(page, 'A separate Agent MCP session bookmarks Tessa Lu\'s "@green-line-ops Is the last Green Line train canceled tonight?…"', 'The open page is not changed by itself.', async () => {
      const v = (await a.agent.call('wirewalk.bookmarks.list')).version;
      independent = await a.agent.call('wirewalk.bookmarks.add', {id: 'p12', expected_version: v, request_id: 'independent-1'});
      check('S1 the independent write commits', independent.status === 'committed');
      return 'MCP bookmarks.add p12: ' + independent.status + ', version ' + JSON.stringify(independent.version);
    }, {shot: false});
    await step(page, 'On the open page, click "Bookmark".', 'Wirewalk refuses the stale version; a message at the bottom of the page says so and nothing is bookmarked.', async () => {
      const count = (await marks(a.agent)).length;
      await page.click(focal + ' [data-action=bookmark]'); await page.waitForSelector('#status[data-code=stale_version]'); await settled(page);
      const now = await marks(a.agent);
      check('S1 a stale bookmark is refused and nothing changes', !now.includes('p10') && now.length === count);
      return 'Status "' + (await text(page, '#status')) + '"; MCP bookmarks.list unchanged (' + now.length + ')';
    });
    await step(page, 'Click "Refresh" in the header, then "Bookmark".', 'The bookmark succeeds on the current version; Bookmarks now also shows the independent bookmark.', async () => {
      await click(page, '[data-action=refresh]');
      await write(page, focal + ' [data-action=bookmark]', 'Bookmarked.');
      check('S1 after Refresh the bookmark commits', (await marks(a.agent))[0] === 'p10');
      await route(page, '#/bookmarks');
      const list = await shown(page);
      check('S1 the independent bookmark is visible after Refresh', list[0] === 'p10' && list[1] === 'p12');
      return 'Bookmarks: first ' + (await who(page, 'p10')) + ' (this page), then ' + (await who(page, 'p12')) + ' (the other session)';
    });

    // S2. Lost response: the retry reuses the request, so the bookmark is applied once.
    sequence('s2', 'Retry after a lost response', null,
      'Wirewalk offers Bookmark only on a post that is not bookmarked, so a repeated add can only come from a retry: bookmarking twice or removing a missing bookmark (changed: false) cannot be reached from the page. The test drops the response to the first add after Wirewalk commits it; the page keeps the request ID, and Wirewalk answers the identical retry with the original result.');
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
    page.expected.push(aborted);
    await step(page, 'Click "Bookmark" (the response is lost).', 'The page reports the dropped connection and that a retry cannot apply the bookmark twice.', async () => {
      await page.click(focal + ' [data-action=bookmark]'); await page.waitForSelector('#status[data-code=connection_lost]'); await settled(page);
      check('S2 the bookmark committed although the page lost the response', (await marks(a.agent)).includes('p16'));
      return 'Status "' + (await text(page, '#status')) + '"; MCP shows the bookmark committed';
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
    page.expected.splice(page.expected.indexOf(aborted), 1);

    // S3. Unknown post, no results and empty lists.
    sequence('s3', 'Unknown post, no results, no bookmarks and the end of the feed', null,
      'Steps 3 and 4 use a run at ' + EARLY_CLOCK + ': the evaluation dataset with its clock before the reader\'s first bookmark, so three posts are public and none is bookmarked.');
    await step(page, 'Open a link to a post that does not exist (#/post/no-such-post).', 'A not-found message; no post is open.', async () => {
      await route(page, '#/post/no-such-post'); await page.waitForSelector('#status[data-code=not_found]');
      check('S3 an unknown post shows a not-found message', (await text(page, '#records')).includes('Post not found') && !(await page.$(focal)));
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
    pageR.expected.push(/status of 403 \(Forbidden\)/); // only the deliberate direct write
    await step(pageR, 'Send a bookmark directly to the Host from the page.', 'The Host refuses it; nothing is bookmarked.', async () => {
      const before = await marks(r.agent);
      const res = await pageR.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'wirewalk.bookmarks.add', arguments: {id: 'p18', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('S4 the Host refuses a write tool outside the policy', res.status === 403 && same(await marks(r.agent), before));
      return 'HTTP ' + res.status + ' "' + res.body.error + '"; MCP bookmarks.list unchanged';
    }, {shot: false});

    // M. Small screen.
    // S5. Times in the account zone, whatever offset a record carries; names, not IDs.
    sequence('s5', 'Times in the account zone; names, not IDs', null,
      'A run of the evaluation dataset in which three records carry their instants at other offsets: post p18 in UTC (Z), reply p10 at +05:30 and the bookmark of p01 saved in UTC. The page must show the same Pacific times as for the shipped data.');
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
    await step(pageZ, 'Open Home in that run.', 'Pine Hollow Neighbors\' post, stored in UTC, shows the same Pacific time as before: Oct 10, 2026, 9:10 PM PDT.', async () => {
      await click(pageZ, 'nav a:has-text("Home")');
      const t = await text(pageZ, card('p18') + ' .ww-time');
      check('S5 a post stored in UTC is shown in the account zone', t === shownTime(orig.p18) && t === 'Oct 10, 2026, 9:10 PM PDT');
      return 'p18 published_at ' + moved.p18 + ', shown "' + t + '"';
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

    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone: no UTC, no Z-suffixed or raw ISO time, PST or PDT on every time', scanned.states >= 30 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows an internal ID (' + scanned.ids_watched + ' post, image, account and person IDs watched) in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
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
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + report.checks.length + ' checks, ' + report.sequences.reduce((n, s) => n + s.steps.length, 0) + ' steps in ' + report.sequences.length + ' sequences. Report: ' + path.join(out, 'report.json'));
    if (report.error) console.error(report.error);
  }
})();
